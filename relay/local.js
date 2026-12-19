// The relay on plain Node, for tests: the same rules as worker.js (src/core.js), bound to this PC only.
// node local.js [port] runs one by hand.
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { LIMITS, Meter, Room, cleanCode, makeCode } from './src/core.js';

/** meterMs: how long the meter takes to answer, as it may on Cloudflare. */
export async function startLocalRelay({ port = 0, limits = LIMITS, now = Date.now, meterMs = 0 } = {}) {
  const meter = new Meter(limits), rooms = new Map();

  const server = http.createServer((req, res) => {
    if (req.url === '/status') {
      res.setHeader('content-type', 'application/json');
      return res.end(JSON.stringify(meter.status(now())));
    }
    res.statusCode = req.url === '/host' || req.url.startsWith('/join/') ? 426 : 404;
    res.end();
  });
  const sockets = new Set();
  server.on('connection', s => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
  const wss = new WebSocketServer({ server, maxPayload: 1024 * 1024 });

  function refuse(ws, bye) {
    ws.send('!' + JSON.stringify({ k: 'bye', ...bye }));
    ws.close();
  }
  function drop(code, r) { // the room is over: settle it and forget it
    if (rooms.get(code) !== r) return;
    rooms.delete(code);
    clearTimeout(r.timer);
    const u = r.room.usage();
    if (u) meter.settle(code, u, now());
  }
  function attach(ws, code, r) {
    ws.on('message', (data, binary) => { r.room.message(ws, binary ? data : data.toString()); if (!r.room.h) drop(code, r); });
    ws.on('close', how => { r.room.closed(ws, how !== 1006); if (!r.room.h) drop(code, r); });
    ws.on('error', () => { /* close follows */ });
  }
  const timer = (code, r, ms) => {
    clearTimeout(r.timer);
    r.timer = setTimeout(() => { r.room.expire(); drop(code, r); }, ms);
    r.timer.unref(); // a waiting room must not keep a finished test run alive
  };

  wss.on('connection', async (ws, req) => {
    if (req.url === '/host') {
      const s = meter.status(now());
      if (!s.open) return refuse(ws, { why: s.why, reset: s.reset });
      let code;
      do code = makeCode(Math.random); while (rooms.has(code));
      const r = { room: new Room({ limits, now }), timer: null };
      rooms.set(code, r);
      r.room.host(ws);
      attach(ws, code, r);
      timer(code, r, limits.waitMs);
      return ws.send('!' + JSON.stringify({ k: 'code', code }));
    }
    const code = cleanCode(decodeURIComponent(req.url.replace('/join/', ''))), r = rooms.get(code);
    if (!r) return refuse(ws, { why: 'none' });
    attach(ws, code, r);
    await r.room.guest(ws, {
      async reserve() { if (meterMs) await new Promise(res => setTimeout(res, meterMs)); return meter.reserve(code, now()); },
      async release() { meter.release(code); },
    });
    if (r.room.g === ws) timer(code, r, limits.roomMs);
    else if (!r.room.h) drop(code, r);
  });

  await new Promise(res => server.listen(port, '127.0.0.1', res));
  return {
    url: 'http://127.0.0.1:' + server.address().port,
    meter,
    rooms,
    async close() {
      for (const r of rooms.values()) clearTimeout(r.timer);
      const closed = new Promise(res => server.close(res));
      for (const s of sockets) s.destroy();
      await closed;
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = await startLocalRelay({ port: +process.argv[2] || 8799 });
  console.log('relay at ' + r.url);
}
