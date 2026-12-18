// The relay on Cloudflare: one Durable Object per room, and one meter that counts the day's use for all of them.
// The rules are in core.js. Nothing is logged and nothing a player sends is stored.
import { DurableObject } from 'cloudflare:workers';
import { LIMITS, Meter, Room, cleanCode, makeCode } from './core.js';

const limitsOf = env => ({
  ...LIMITS,
  requests: +env.REQUESTS_PER_DAY,
  gbs: +env.GB_SECONDS_PER_DAY,
  share: +env.SHARE,
  roomMs: env.ROOM_MINUTES * 60e3,
  waitMs: env.WAIT_MINUTES * 60e3,
});
const STATUS_MS = 60e3; // how long an answer to /status is good for. Hosting and joining always ask the meter itself
const KEEP = 200; // a room writes down its message count this often
let status = null; // { at, s }: the last answer to /status

const meterOf = env => env.METER.get(env.METER.idFromName('meter'));
const roomOf = (env, code) => env.ROOMS.get(env.ROOMS.idFromName(code));

/** A refused player still gets a WebSocket, so the game hears why. */
function refuse(bye) {
  const { 0: client, 1: server } = new WebSocketPair();
  server.accept();
  server.send('!' + JSON.stringify({ k: 'bye', ...bye }));
  server.close(1000);
  return new Response(null, { status: 101, webSocket: client });
}

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === '/status') {
      if (!status || Date.now() - status.at > STATUS_MS) status = { at: Date.now(), s: await meterOf(env).status() };
      return Response.json(status.s);
    }
    const join = path.startsWith('/join/');
    if (path !== '/host' && !join) return new Response(null, { status: 404 });
    if (req.headers.get('upgrade') !== 'websocket') return new Response(null, { status: 426 });

    if (join) {
      let code = null;
      try { code = cleanCode(decodeURIComponent(path.slice(6))); } catch (e) { /* not a code */ }
      return code ? roomOf(env, code).fetch(new Request('https://room/join/' + code, req)) : refuse({ why: 'none' });
    }
    const s = await meterOf(env).status();
    if (!s.open) return refuse({ why: s.why, reset: s.reset });
    for (let i = 0; i < 5; i++) { // a code in use is one in a billion, but then another is tried
      const code = makeCode(() => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32);
      const res = await roomOf(env, code).fetch(new Request('https://room/host/' + code, req));
      if (res.status === 101) return res;
    }
    return new Response(null, { status: 503 });
  },
};

export class MeterObject extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => { this.meter = new Meter(limitsOf(env), await ctx.storage.get('m')); });
  }

  async save(result) {
    this.meter.count(1, Date.now()); // this call
    await this.ctx.storage.put('m', this.meter.toJSON());
    return result;
  }

  status() { return this.save(this.meter.status(Date.now())); }

  reserve(id) { return this.save(this.meter.reserve(id, Date.now())); }

  release(id) { return this.save(this.meter.release(id)); }

  settle(id, used) { return this.save(this.meter.settle(id, used, Date.now())); }
}

// Cloudflare may put a quiet room to sleep and rebuild it when a message comes. The sockets survive that (with their
// host or guest tag); the code, the start time and the message count are in storage.
export class RoomObject extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.saved = await ctx.storage.get('room') || null; // { code, startedAt }
      const n = await ctx.storage.get('messages') || 0;
      const live = tag => ctx.getWebSockets(tag).find(ws => ws.readyState === 1) || null;
      this.room = new Room({
        limits: limitsOf(env),
        now: Date.now,
        // up to KEEP messages came after the last count
        saved: this.saved && { host: live('host'), guest: live('guest'), startedAt: this.saved.startedAt, messages: n || this.saved.startedAt ? n + KEEP : 0 },
      });
      this.kept = this.room.messages;
    });
  }

  async fetch(req) {
    const [, role, code] = new URL(req.url).pathname.split('/');
    const { 0: client, 1: server } = new WebSocketPair();
    const answer = new Response(null, { status: 101, webSocket: client }), limits = limitsOf(this.env);
    if (role === 'host') {
      if (this.room.h || this.saved) return new Response(null, { status: 409 });
      this.saved = { code, startedAt: 0 };
      this.ctx.acceptWebSocket(server, ['host']);
      this.room.host(server);
      await this.ctx.storage.put('room', this.saved);
      await this.ctx.storage.setAlarm(Date.now() + limits.waitMs);
      server.send('!' + JSON.stringify({ k: 'code', code }));
      return answer;
    }
    if (!this.room.h) return refuse({ why: 'none' });
    if (this.room.g || this.room.joining) return refuse({ why: 'full' });
    this.ctx.acceptWebSocket(server, ['guest']);
    const meter = meterOf(this.env);
    await this.room.guest(server, { reserve: () => meter.reserve(code), release: () => meter.release(code) });
    if (this.room.g === server) {
      this.saved = { code, startedAt: this.room.startedAt };
      await this.ctx.storage.put('room', this.saved);
      await this.ctx.storage.setAlarm(Date.now() + limits.roomMs);
    } else if (!this.room.h) await this.over();
    return answer;
  }

  async webSocketMessage(ws, data) {
    this.room.message(ws, data);
    if (!this.room.h) return this.over(); // a flood
    if (this.room.messages >= this.kept + KEEP) {
      this.kept = this.room.messages;
      this.ctx.storage.put('messages', this.kept, { allowUnconfirmed: true }); // the players' messages do not wait for it
    }
  }

  async webSocketClose(ws, code, reason, clean) {
    this.room.closed(ws, clean && code !== 1006);
    try { ws.close(); } catch (e) { /* closed both ways already */ }
    if (!this.room.h) await this.over();
  }

  webSocketError(ws) { return this.webSocketClose(ws, 1006, '', false); }

  async alarm() {
    this.room.expire();
    await this.over();
  }

  /** The room is done: tell the meter what it used and forget it, so the code can be used again. */
  async over() {
    const s = this.saved, used = this.room.usage();
    if (!s) return;
    this.saved = null;
    this.room = new Room({ limits: limitsOf(this.env), now: Date.now });
    this.kept = 0;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    if (used) await meterOf(this.env).settle(s.code, used);
  }
}
