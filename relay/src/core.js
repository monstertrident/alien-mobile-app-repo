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
};

const MSGS_PER_REQUEST = 20, GB = 0.125; // 128 MB per object
const MSGS_PER_SECOND = 20; // two players, 10 turns a second each
const MAX_FRAME = 256 * 1024;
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
    this.limits = limits;
    this.day = saved ? saved.day : -1;
    this.used = saved ? { ...saved.used } : { requests: 0, gbs: 0 };
    this.held = new Set(saved ? saved.held : []); // ids of the matches that are running
    const s = limits.roomMs / 1000;
    this.one = { requests: s * MSGS_PER_SECOND / MSGS_PER_REQUEST, gbs: s * GB }; // the most one match can use
  }

  roll(now) {
    const d = Math.floor(now / DAY);
    if (d === this.day) return;
    this.day = d;
    this.used = { requests: 0, gbs: 0 };
    this.held.clear();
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
    if (s.open) this.held.add(id);
    return s;
  }

  settle(id, used, now) {
    this.roll(now);
    this.held.delete(id);
    this.used.requests += used.requests;
    this.used.gbs += used.gbs;
  }

  count(n, now) {
    this.roll(now);
    this.used.requests += n;
  }

  toJSON() {
    return { day: this.day, used: this.used, held: [...this.held] };
  }
}

const control = o => '!' + JSON.stringify(o);

function end(sock, bye) {
  try { sock.send(control({ k: 'bye', ...bye })); } catch (e) { /* already gone */ }
  try { sock.close(); } catch (e) { /* already gone */ }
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
    this.joining = false;
    this.startedAt = saved && saved.startedAt || 0;
    this.messages = saved && saved.messages || 0;
  }

  host(sock) {
    if (this.h) return false;
    this.h = sock;
    return true;
  }

  async guest(sock, reserve) {
    if (!this.h) return end(sock, { why: 'none' });
    if (this.g || this.joining) return end(sock, { why: 'full' });
    this.joining = true;
    const s = await reserve();
    this.joining = false;
    if (!s.open) {
      const bye = { why: s.why, reset: s.reset }, h = this.h;
      this.h = null;
      if (h) end(h, bye);
      return end(sock, bye);
    }
    this.startedAt = this.now();
    if (!this.h) return end(sock, { why: 'left' });
    this.g = sock;
    this.h.send(control({ k: 'peer' }));
    this.g.send(control({ k: 'peer' }));
  }

  message(sock, data) {
    const to = sock === this.h ? this.g : sock === this.g ? this.h : null;
    if (!to) return;
    this.messages++;
    if (typeof data !== 'string' || data[0] === '!' || data.length > MAX_FRAME) return;
    try { to.send(data); } catch (e) { /* it is closing; closed() follows */ }
  }

  closed(sock) {
    if (sock !== this.h && sock !== this.g) return;
    const other = sock === this.h ? this.g : this.h;
    this.h = this.g = null;
    if (other) end(other, { why: 'left' });
  }

  expire() {
    const both = [this.h, this.g];
    this.h = this.g = null;
    for (const s of both) if (s) end(s, { why: 'time' });
  }

  /** What the match used, or null if none was started. */
  usage() {
    if (!this.startedAt) return null;
    return {
      requests: Math.ceil(this.messages / MSGS_PER_REQUEST) + 4, // + connecting, closing, the timer
      gbs: (this.now() - this.startedAt) / 1000 * GB,
    };
  }
}
