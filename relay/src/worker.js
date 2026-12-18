// The relay on Cloudflare: one Durable Object per room, and one meter that counts the day's use for all of them.
// The rules are in core.js. Nothing is logged and nothing a player sends is stored.
import { DurableObject } from 'cloudflare:workers';
import { Meter, Room, cleanCode, makeCode } from './core.js';

const limitsOf = env => ({
  requests: +env.REQUESTS_PER_DAY,
  gbs: +env.GB_SECONDS_PER_DAY,
  share: +env.SHARE,
  roomMs: env.ROOM_MINUTES * 60e3,
  waitMs: env.WAIT_MINUTES * 60e3,
});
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
    if (path === '/status') return Response.json(await meterOf(env).status());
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

  settle(id, used) { return this.save(this.meter.settle(id, used, Date.now())); }
}

// Cloudflare may put a quiet room to sleep and rebuild it when a message comes. The sockets survive that (with their
// host or guest tag); the code and the start time are in storage.
export class RoomObject extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.saved = await ctx.storage.get('room') || null; // { code, startedAt }
      const live = tag => ctx.getWebSockets(tag).find(ws => ws.readyState === 1) || null;
      this.room = new Room({
        limits: limitsOf(env),
        now: Date.now,
        saved: this.saved && { host: live('host'), guest: live('guest'), startedAt: this.saved.startedAt },
      });
      this.woke = !!(this.saved && this.saved.startedAt); // a match was running: its message count is lost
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
    await this.room.guest(server, () => meterOf(this.env).reserve(code));
    if (this.room.g === server) {
      this.saved = { code, startedAt: this.room.startedAt };
      await this.ctx.storage.put('room', this.saved);
      await this.ctx.storage.setAlarm(Date.now() + limits.roomMs);
    } else if (!this.room.h) await this.over();
    return answer;
  }

  webSocketMessage(ws, data) { this.room.message(ws, data); }

  async webSocketClose(ws) {
    this.room.closed(ws);
    try { ws.close(); } catch (e) { /* closed both ways already */ }
    if (!this.room.h) await this.over();
  }

  webSocketError(ws) { return this.webSocketClose(ws); }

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
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    // without a true message count the full reservation stays until the daily reset: the safe side
    if (used && !this.woke) await meterOf(this.env).settle(s.code, used);
    this.woke = false;
  }
}
