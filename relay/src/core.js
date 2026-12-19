// The relay's rules, with no Cloudflare or Node calls in them: room codes, one room, and the daily meter.
// worker.js runs them on Cloudflare; ../local.js runs them on Node for the tests.

// No I, L, O, 0 or 1: they get mixed up when a code is read out loud.
export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LEN = 6;

// Cloudflare's free plan, per day (00:00 UTC to 00:00 UTC), and how the relay stays inside it.
export const LIMITS = {
  requests: 100000, // Durable Object requests; 20 incoming WebSocket messages count as one
  gbs: 13000, // Durable Object run time, in GB-seconds
  share: 0.9, // stop starting matches at this share of either limit
  roomMs: 2 * 3600e3, // a match ends after this long
  waitMs: 30 * 60e3, // a room nobody joins closes after this long
  perSecond: 22, // the messages a room may pass on: 10 turns a second from each player, pings, chat
  burst: 1500, // and this many on top: handing over the battle, catching up after a bad moment
};

const MSGS_PER_REQUEST = 20, GB = 0.125; // 128 MB per object
const MAX_FRAME = 256 * 1024;
const CALL = 0.1; // seconds of run time per call of the meter, rounded up. An idle object costs nothing
const LATE = 60e3; // a match that has not reported this long after its time limit never will
const DAY = 86400e3;

export function makeCode(rand) {
  let s = '';
  for (let i = 0; i < CODE_LEN; i++) s += CODE_CHARS[Math.floor(rand() * CODE_CHARS.length)];
  return s;
}

export function cleanCode(s) {
  if (typeof s !== 'string') return null;
  const c = s.replace(/[\s-]/g, '').toUpperCase();
  return c.length === CODE_LEN && [...c].every(ch => CODE_CHARS.includes(ch)) ? c : null;
}

/** Counts what the relay uses today, and holds back room for every running match to finish. */
export class Meter {
  constructor(limits, saved) {
    const was = saved || {}, used = was.used || {}; // an earlier version of the relay may have saved less
    this.limits = limits;
    this.day = Number.isInteger(was.day) ? was.day : -1;
    this.used = { requests: +used.requests || 0, gbs: +used.gbs || 0 };
    this.held = new Map((was.held || []).filter(Array.isArray)); // the matches that are running: id, when it began
    const s = limits.roomMs / 1000;
    this.one = { requests: requestsFor(limits.burst + s * limits.perSecond), gbs: s * GB }; // the most one match can use
  }

  roll(now) {
    const d = Math.floor(now / DAY);
    if (d !== this.day) {
      this.day = d;
      this.used = { requests: 0, gbs: 0 };
    }
    for (const [id, at] of this.held) if (now > at + this.limits.roomMs + LATE) this.settle(id, this.one, now);
  }

  fits(matches) {
    const { limits: l, used: u, one } = this;
    return u.requests + matches * one.requests <= l.requests * l.share && u.gbs + matches * one.gbs <= l.gbs * l.share;
  }

  /** 'day': no match fits any more today. 'busy': one fits as soon as a running match ends. */
  status(now) {
    this.roll(now);
    const why = !this.fits(1) ? 'day' : !this.fits(this.held.size + 1) ? 'busy' : '';
    return { open: !why, why, reset: (this.day + 1) * DAY };
  }

  reserve(id, now) {
    const s = this.status(now);
    if (s.open) this.held.set(id, now);
    return s;
  }

  /** The match did not begin after all. */
  release(id) {
    this.held.delete(id);
  }

  settle(id, used, now) {
    this.held.delete(id);
    this.roll(now);
    this.used.requests += used.requests;
    this.used.gbs += used.gbs;
  }

  /** The meter's own use: n calls. */
  count(n, now) {
    this.roll(now);
    this.used.requests += n;
    this.used.gbs += n * CALL * GB;
  }

  toJSON() {
    return { day: this.day, used: this.used, held: [...this.held] };
  }
}

function requestsFor(messages) {
  return Math.ceil(messages / MSGS_PER_REQUEST) + 4; // + connecting, closing, the timer
}

const control = o => '!' + JSON.stringify(o);

function end(sock, bye) {
  try { sock.send(control({ k: 'bye', ...bye })); } catch (e) { /* already gone */ }
  try { sock.close(1000); } catch (e) { /* already gone */ }
}

/**
 * Two players and everything they send each other. A socket has send(string) and close().
 * saved = { host, guest, startedAt, messages } rebuilds a room that slept (see worker.js).
 */
export class Room {
  constructor({ limits, now, saved }) {
    this.limits = limits;
    this.now = now;
    this.h = saved && saved.host || null;
    this.g = saved && saved.guest || null;
    this.joining = null; // the guest being let in
    this.startedAt = saved && saved.startedAt || 0; // when the match began, 0: it has not
    this.messages = saved && saved.messages || 0;
  }

  host(sock) {
    if (this.h) return false;
    this.h = sock;
    return true;
  }

  /** meter.reserve() takes a place in the day for this match, meter.release() gives it back. */
  async guest(sock, meter) {
    if (!this.h) return end(sock, { why: 'none' });
    if (this.g || this.joining) return end(sock, { why: 'full' });
    this.joining = sock;
    const s = await meter.reserve();
    const here = this.joining === sock;
    this.joining = null;
    if (!s.open) {
      const bye = { why: s.why, reset: s.reset }, h = this.h;
      this.h = null;
      if (h) end(h, bye);
      return end(sock, bye);
    }
    if (!here || !this.h) { // one of them went in the meantime. Without the guest, the host keeps waiting
      if (here) end(sock, { why: 'left' });
      return meter.release();
    }
    this.startedAt = this.now();
    this.g = sock;
    this.h.send(control({ k: 'peer' }));
    this.g.send(control({ k: 'peer' }));
  }

  message(sock, data) {
    if (sock !== this.h && sock !== this.g && sock !== this.joining) return;
    if (++this.messages > this.allowed()) return this.finish('flood');
    const to = sock === this.h ? this.g : sock === this.g ? this.h : null;
    if (!to || typeof data !== 'string' || data[0] === '!' || data.length > MAX_FRAME) return;
    try { to.send(data); } catch (e) { /* it is closing; closed() follows */ }
  }

  /** The most messages there can be by now. More is no match but a flood, and would use up the day for everyone. */
  allowed() {
    const { burst, perSecond } = this.limits;
    return burst + (this.startedAt ? (this.now() - this.startedAt) / 1000 * perSecond : 0);
  }

  /** clean: the player closed the connection. Otherwise it was cut, as when the game crashes. */
  closed(sock, clean) {
    if (sock === this.joining) this.joining = null;
    if (sock !== this.h && sock !== this.g) return;
    const other = sock === this.h ? this.g : this.h;
    this.h = this.g = null;
    if (other) end(other, { why: clean ? 'left' : 'lost' });
  }

  expire() { this.finish('time'); }

  finish(why) {
    const all = [this.h, this.g, this.joining];
    this.h = this.g = this.joining = null;
    for (const s of all) if (s) end(s, { why });
  }

  /** What the match used, or null if none was started. */
  usage() {
    if (!this.startedAt) return null;
    return { requests: requestsFor(this.messages), gbs: (this.now() - this.startedAt) / 1000 * GB };
  }
}
