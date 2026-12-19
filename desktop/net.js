// All networking of the PC app. The game page never touches the network itself: it calls these functions through
// preload.js (window.__XB_NET) and gets events back. Nothing here runs until the MULTIPLAYER screen asks for it.
//
//   Room codes:  both players connect to the relay (../relay), which passes their messages on and hides their IPs.
//   On network:  the host's app listens on TCP 47777 and answers "any games?" questions on UDP 47777.
//   By address:  the same connection as on the network, to an address the player typed.
//
// Frames that start with '!' are from the relay (or the host's app), not from the other player:
//   !{"k":"code","code"}   !{"k":"peer"}   !{"k":"bye","why","reset"}
'use strict';
const crypto = require('crypto');
const dgram = require('dgram');
const http = require('http');
const os = require('os');
const { WebSocket, WebSocketServer } = require('ws');

const RELAY_URL = 'https://xenobrood-relay.xenobrood-relay.workers.dev'; // what "npx wrangler deploy" printed, see ../relay/README.md. Empty: room codes are off.
const PORT = 47777;

const PORTS_TRIED = 10;
const STATUS_MS = 4500, RELAY_MS = 10000, ADDR_MS = 5000; // how long to wait for an answer
const PING_MS = 5000, PINGS_MISSED = 4; // a connection that is silent this long is dead
const ASK_MS = 1000, FORGET_MS = 3500; // asking for games on the network, and dropping the ones that stopped answering
const QUESTION = 'XBQ1', ANSWER = 'XBA1';
const MAX_FRAME = 1024 * 1024;

const control = o => '!' + JSON.stringify(o);
const OFF = { ok: false, why: 'off' };

function parse(s) {
  try { const o = JSON.parse(s); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
}

/** 'host' or 'host:port', as a person types it; null if it cannot be one. */
function cleanAddr(s, port) {
  const m = /^([A-Za-z0-9](?:[A-Za-z0-9.-]{0,252}))(?::(\d{1,5}))?$/.exec(String(s === null || s === undefined ? '' : s).trim());
  if (!m) return null;
  const p = m[2] === undefined ? port : +m[2];
  return p >= 1 && p <= 65535 ? m[1] + ':' + p : null;
}

function myAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')) out.push(i);
  }
  return out;
}

function broadcastOf({ address, netmask }) {
  const m = netmask.split('.');
  return address.split('.').map((n, i) => (+n | (~+m[i] & 255))).join('.');
}

/**
 * emit(type, data) gets: 'peer' (the other player is here), 'msg' (a string they sent), 'closed' ({why, reset}: the
 * connection is over and not because of close()), 'lan' (the games on the network, whenever the list changes).
 * bind: listen and look only on this address (tests use 127.0.0.1).
 */
function createNet({ relayUrl = RELAY_URL, port = PORT, udpPort = PORT, bind, emit }) {
  relayUrl = relayUrl.replace(/\/+$/, '');
  let link = null; // the one connection: { ws, paired, stop: [functions that end it] }
  let finder = null; // asking for games on the network

  // ---------- the connection ----------
  function close() {
    const l = link;
    link = null;
    if (l) for (const f of l.stop) f();
  }
  function newLink() {
    close();
    return (link = { ws: null, paired: false, stop: [] });
  }
  /** The connection is over, and the player did not ask for it. */
  function lost(l, why) {
    if (l !== link) return;
    close();
    emit('closed', why);
  }
  function peer(l) {
    l.paired = true;
    emit('peer');
  }

  /** Watches one WebSocket: onFrame(text) for every message, onEnd(closed by the other side?) once. */
  function watch(l, ws, onFrame, onEnd) {
    let missed = 0, open = false;
    l.ws = ws;
    const beat = setInterval(() => {
      if (!open) return;
      if (missed++ >= PINGS_MISSED) ws.terminate(); else ws.ping();
    }, PING_MS);
    ws.on('open', () => { open = true; });
    if (ws.readyState === WebSocket.OPEN) open = true;
    ws.on('pong', () => { missed = 0; });
    ws.on('message', (data, binary) => { missed = 0; if (l === link && !binary) onFrame(data.toString()); });
    ws.on('error', () => { /* 'close' follows */ });
    ws.on('close', code => { clearInterval(beat); onEnd(code !== 1006); });
    l.stop.push(() => {
      clearInterval(beat);
      if (ws.readyState === WebSocket.CONNECTING) return ws.terminate();
      ws.close(1000);
      setTimeout(() => ws.terminate(), 1000).unref();
    });
  }

  /** Connects to the relay or to a host, and resolves with the first thing it says. */
  function connect(url, ms, failed) {
    const l = newLink();
    return new Promise(resolve => {
      let told = false;
      const tell = r => { if (told) return; told = true; clearTimeout(timer); resolve(r); };
      const fail = r => { tell(r); if (l === link) close(); };
      const timer = setTimeout(() => fail(failed), ms);
      l.stop.push(() => tell({ ok: false, why: 'cancel' }));
      let ws;
      try { ws = new WebSocket(url, { maxPayload: MAX_FRAME, perMessageDeflate: false }); } catch (e) { return fail(failed); }
      watch(l, ws, text => {
        if (text[0] !== '!') { if (l.paired) emit('msg', text); return; }
        const m = parse(text.slice(1));
        if (m.k === 'code') tell({ ok: true, code: String(m.code) });
        if (m.k === 'peer' && !l.paired) { peer(l); tell({ ok: true }); }
        if (m.k === 'bye') {
          const bye = { why: String(m.why) };
          if (m.reset) bye.reset = +m.reset;
          if (told) lost(l, bye); else fail({ ok: false, ...bye });
        }
      }, clean => { if (told) lost(l, { why: clean && l.paired ? 'left' : 'lost' }); else fail(failed); });
    });
  }

  // ---------- room codes ----------
  async function status() {
    const off = { open: false, why: 'off', reset: 0 };
    if (!relayUrl) return off;
    try {
      const r = await fetch(relayUrl + '/status', { signal: AbortSignal.timeout(STATUS_MS) }), s = await r.json();
      return r.ok && typeof s.open === 'boolean' ? { open: s.open, why: String(s.why), reset: +s.reset } : off;
    } catch (e) {
      return off;
    }
  }
  const relay = path => (relayUrl ? connect(relayUrl.replace(/^http/, 'ws') + path, RELAY_MS, OFF) : Promise.resolve(OFF));
  const hostCode = () => relay('/host');
  const joinCode = code => relay('/join/' + encodeURIComponent(String(code)));

  // ---------- on the network ----------
  async function listen(server) {
    for (let p = port; p < port + PORTS_TRIED; p++) {
      const ok = await new Promise(res => {
        const end = ok => { server.off('error', no); server.off('listening', yes); res(ok); }, no = () => end(false), yes = () => end(true);
        server.on('error', no);
        server.on('listening', yes);
        server.listen({ port: p, host: bind, exclusive: true });
      });
      if (ok) return p;
    }
    return 0;
  }

  async function hostLan(info) {
    const l = newLink();
    const server = http.createServer((req, res) => { res.statusCode = 426; res.end(); });
    const at = await listen(server);
    if (l !== link) { server.close(); return { ok: false, why: 'cancel' }; }
    if (!at) { close(); return { ok: false, why: 'port' }; }
    server.on('error', () => { /* a single connection failed */ });

    // A web page always sends an Origin header; the game never does. So no web page can reach the game.
    const wss = new WebSocketServer({ server, maxPayload: MAX_FRAME, perMessageDeflate: false, verifyClient: i => !i.req.headers.origin });
    wss.on('error', () => {});
    wss.on('connection', ws => {
      if (l !== link || l.ws) {
        ws.on('error', () => {});
        ws.send(control({ k: 'bye', why: 'full' }));
        return ws.close(1000);
      }
      watch(l, ws, text => { if (text[0] !== '!') emit('msg', text); }, clean => lost(l, { why: clean ? 'left' : 'lost' }));
      ws.send(control({ k: 'peer' }));
      peer(l);
    });

    // Answers to "any games?": the username, side and map size, never this PC's name.
    const id = crypto.randomBytes(6).toString('hex'), udp = dgram.createSocket('udp4');
    const { name, side, size } = info || {};
    udp.on('error', () => { try { udp.close(); } catch (e) { /* closed already */ } }); // joining by address still works
    udp.on('message', (m, from) => {
      if (m.toString() === QUESTION && !l.ws) udp.send(ANSWER + JSON.stringify({ id, name, side, size, port: at }), from.port, from.address, () => {});
    });
    udp.bind(udpPort, bind);

    l.stop.push(() => {
      server.close();
      server.closeIdleConnections();
      try { udp.close(); } catch (e) { /* closed already */ }
    });
    return { ok: true, addrs: (bind ? [bind] : myAddresses().map(i => i.address)).map(a => a + ':' + at) };
  }

  function joinAddr(addr) {
    const a = cleanAddr(addr, port);
    return a ? connect('ws://' + a, ADDR_MS, { ok: false, why: 'none' }) : Promise.resolve({ ok: false, why: 'addr' });
  }

  /** Starts or stops asking for games. The PC that looks only asks; it never listens for strangers. */
  function findLan(on) {
    if (!on === !finder) return;
    if (!on) {
      clearInterval(finder.timer);
      try { finder.udp.close(); } catch (e) { /* closed already */ }
      finder = null;
      return;
    }
    const f = finder = { udp: dgram.createSocket('udp4'), games: new Map(), timer: null }, udp = f.udp;
    let last = '[]';
    const show = () => {
      for (const [id, g] of f.games) if (Date.now() - g.seen > FORGET_MS) f.games.delete(id);
      const list = [...f.games.values()].map(g => g.game), s = JSON.stringify(list);
      if (s !== last && f === finder) { last = s; emit('lan', list); }
    };
    const ask = () => {
      show();
      const to = bind ? [bind] : ['255.255.255.255', ...myAddresses().map(broadcastOf)];
      for (const a of new Set(to)) udp.send(QUESTION, udpPort, a, () => { /* that network is not reachable */ });
    };
    udp.on('error', () => findLan(false));
    udp.on('message', (m, from) => {
      const text = m.toString();
      if (!text.startsWith(ANSWER) || text.length > 300) return;
      const { id, name, side, size, port: p } = parse(text.slice(ANSWER.length)), int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
      if (typeof id !== 'string' || typeof name !== 'string' || !int(side, 0, 1) || !int(size, 0, 9) || !int(p, 1, 65535)) return;
      const was = f.games.get(id); // a PC with two network cards answers twice: keep the first address
      if (!was && f.games.size >= 20) return;
      f.games.set(id, { seen: Date.now(), game: { name: name.slice(0, 16), side, size, addr: was ? was.game.addr : from.address + ':' + p } });
      show();
    });
    udp.bind(0, bind, () => { if (!bind) udp.setBroadcast(true); ask(); });
    f.timer = setInterval(ask, ASK_MS);
  }

  function send(text) {
    if (link && link.paired && link.ws.readyState === WebSocket.OPEN) link.ws.send(String(text));
  }

  return { status, hostCode, hostLan, joinCode, joinAddr, findLan, send, close, active: () => !!link };
}

module.exports = { createNet };
