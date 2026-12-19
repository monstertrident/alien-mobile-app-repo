// Checks net.js, the PC app's networking, without Electron: room codes (through the local relay), hosting on the
// network, the list of games on the network, and joining by address. Everything stays on 127.0.0.1.
'use strict';
const tcp = require('net');
const path = require('path');
const { pathToFileURL } = require('url');
const WebSocket = require('ws');
const { createNet } = require('./net.js');

let fails = 0;
function check(name, ok, detail) {
  if (!ok) fails++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail === undefined ? '' : '  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail))));
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms) { const t = Date.now() + (ms || 15000); while (Date.now() < t) { if (await fn()) return true; await sleep(25); } return !!(await fn()); }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// a free block of ports, so two test runs on this PC do not meet
const BASE = 20000 + Math.floor(Math.random() * 20000);
const tryConnect = port => new Promise(res => {
  const s = tcp.connect(port, '127.0.0.1', () => { s.destroy(); res('open'); });
  s.on('error', e => res(e.code));
});

const nets = [];
/** One player's networking: ev = every event the game would get. */
function player(opts) {
  const ev = [];
  const n = createNet({ relayUrl: '', port: BASE, udpPort: BASE, bind: '127.0.0.1', emit: (type, data) => ev.push({ type, data }), ...opts });
  nets.push(n);
  n.ev = ev;
  n.msgs = () => ev.filter(e => e.type === 'msg').map(e => e.data);
  n.saw = type => ev.find(e => e.type === type);
  n.lan = () => { const l = ev.filter(e => e.type === 'lan'); return l.length ? l[l.length - 1].data : []; };
  return n;
}

async function passMessages(name, a, b) {
  for (let i = 0; i < 500; i++) { a.send('a' + i); b.send('b' + i); }
  await until(() => a.msgs().length >= 500 && b.msgs().length >= 500, 60000);
  const want = p => Array.from({ length: 500 }, (_, i) => p + i);
  check(name + ': 500 messages each way, in order', same(a.msgs(), want('b')) && same(b.msgs(), want('a')), a.msgs().length + ' and ' + b.msgs().length);
}

(async () => {
  const { startLocalRelay } = await import(pathToFileURL(path.join(__dirname, '..', 'relay', 'local.js')).href);
  const relay = await startLocalRelay();

  // ---------- room codes ----------
  {
    const a = player({ relayUrl: relay.url }), b = player({ relayUrl: relay.url }), c = player({ relayUrl: relay.url });
    const st = await a.status();
    check('codes are open', st.open === true && st.why === '' && st.reset > Date.now(), st);
    check('not connected at first', a.active() === false);
    const h = await a.hostCode();
    check('host with code gives a code', h.ok && /^[A-HJKMNP-Z2-9]{6}$/.test(h.code), h);
    check('host with code opens no port on this PC', (await tryConnect(BASE)) === 'ECONNREFUSED');
    check('a wrong code says so', same(await c.joinCode('ZZZZZZ'), { ok: false, why: 'none' }));
    const j = await b.joinCode(h.code.toLowerCase());
    await until(() => a.saw('peer'));
    check('join with the code', j.ok === true && !!a.saw('peer') && a.active() && b.active(), j);
    check('a third player hears the room is full', same(await c.joinCode(h.code), { ok: false, why: 'full' }));
    await passMessages('codes', a, b);
    b.close();
    await until(() => a.saw('closed'));
    check('codes: when one side goes, the other hears it', same(a.saw('closed'), { type: 'closed', data: { why: 'left' } }), a.saw('closed'));
    const d = player({ relayUrl: relay.url }), dead = new WebSocket(relay.url.replace('http', 'ws') + '/join/' + (await d.hostCode()).code);
    await until(() => d.saw('peer'));
    dead.terminate(); // as when the other PC loses its line or the game crashes
    await until(() => d.saw('closed'));
    check('codes: a lost line is not "left"', same(d.saw('closed'), { type: 'closed', data: { why: 'lost' } }), d.saw('closed'));
    check('and is no longer connected', a.active() === false && b.active() === false);
    check('the one who left hears nothing', !b.saw('closed'));
  }
  {
    const a = player({ relayUrl: relay.url }), b = player({ relayUrl: relay.url });
    const first = await a.hostCode(), second = await a.hostCode();
    check('hosting again closes the first room', second.ok && same(await b.joinCode(first.code), { ok: false, why: 'none' }) && !a.saw('closed'));
    relay.meter.count(95000, Date.now());
    const st = await b.status(), h = await b.hostCode();
    check('closed for today: status and host both say so', !st.open && st.why === 'day' && h.ok === false && h.why === 'day' && h.reset === st.reset, h);
    const j = await player({ relayUrl: relay.url }).joinCode(second.code);
    await until(() => a.saw('closed'));
    check('closed for today: both sides of a join hear it', j.why === 'day' && j.reset === st.reset && a.saw('closed').data.why === 'day' && a.saw('closed').data.reset === st.reset, a.saw('closed'));
  }

  // ---------- no relay ----------
  for (const [name, url] of [['no relay address built in', ''], ['relay not running', 'http://127.0.0.1:' + (BASE + 90)], ['relay never answers', 'silent']]) {
    let silent = null, u = url;
    if (url === 'silent') { silent = tcp.createServer(() => {}); await new Promise(r => silent.listen(BASE + 91, '127.0.0.1', r)); u = 'http://127.0.0.1:' + (BASE + 91); }
    const a = player({ relayUrl: u }), t = Date.now(), st = await a.status(), ms = Date.now() - t;
    check(name + ': codes are off within 5 s', same(st, { open: false, why: 'off', reset: 0 }) && ms < 7000, ms + ' ms');
    if (!silent) check(name + ': host and join say the same', same([await a.hostCode(), await a.joinCode('K7QM2P')], [{ ok: false, why: 'off' }, { ok: false, why: 'off' }]));
    if (silent) {
      let gone = false;
      silent.on('connection', s => { s.on('close', () => { gone = true; }); s.on('error', () => {}); s.resume(); });
      const p = a.hostCode();
      await sleep(300);
      a.close();
      check('closing while still connecting ends the attempt and leaves nothing open', (await p).ok === false && await until(() => gone, 5000) && !a.active());
      silent.close();
    }
  }

  // ---------- hosting on the network, joining by address ----------
  {
    const a = player({}), b = player({}), c = player({}), d = player({});
    let h = await a.hostLan({ name: 'ASH', side: 0, size: 2 });
    check('host on network gives an address', same(h, { ok: true, addrs: ['127.0.0.1:' + BASE] }), h);

    d.findLan(true);
    check('the game shows in the network list', await until(() => d.lan().length === 1) && same(d.lan()[0], { name: 'ASH', side: 0, size: 2, addr: '127.0.0.1:' + BASE }), d.lan());

    // a web page must not be able to reach the game: browsers always send an Origin header
    const page = await new Promise(res => {
      const w = new WebSocket('ws://127.0.0.1:' + BASE, { origin: 'https://example.com' });
      w.on('open', () => { w.close(); res('let in'); });
      w.on('error', e => res(e.message));
    });
    check('a web page cannot connect to the game', /40\d/.test(page) && !a.saw('peer'), page);

    const h2 = await c.hostLan({ name: 'ROOK', side: 1, size: 0 });
    check('the next port is used when the first is taken', same(h2.addrs, ['127.0.0.1:' + (BASE + 1)]), h2);
    c.close();
    a.close();
    const t = Date.now();
    check('a closed game leaves the list within 5 s', await until(() => d.lan().length === 0, 10000) && Date.now() - t < 7000, (Date.now() - t) + ' ms');
    h = await a.hostLan({ name: 'ASH', side: 1, size: 0 });
    check('hosting again right away: same address, and listed with the new setup', h.addrs[0] === '127.0.0.1:' + BASE && await until(() => d.lan().length === 1) && d.lan()[0].side === 1 && d.lan()[0].size === 0, d.lan());

    const j = await b.joinAddr('127.0.0.1:' + BASE);
    await until(() => a.saw('peer'));
    check('join by address', j.ok === true && !!a.saw('peer'), j);
    check('join by address: the usual port can be left out', same(await c.joinAddr(' 127.0.0.1 '), { ok: false, why: 'full' }));
    check('a full game leaves the list', await until(() => d.lan().length === 0, 10000));
    d.findLan(false);
    await passMessages('network', a, b);
    b.send('!{"k":"bye","why":"time"}'); // a player cannot speak as the host's app
    b.send('after');
    await until(() => a.msgs().includes('after'));
    check('control messages from a player are ignored', a.active() && !a.msgs().some(m => m[0] === '!') && !a.saw('closed'));
    a.close();
    await until(() => b.saw('closed'));
    check('network: when one side goes, the other hears it', same(b.saw('closed'), { type: 'closed', data: { why: 'left' } }), b.saw('closed'));
    check('closing frees the port', await until(async () => (await tryConnect(BASE)) === 'ECONNREFUSED'));
  }
  {
    const a = player({});
    const bad = ['', '   ', 'a b', '1.2.3.4:99999', '1.2.3.4:0', 'http://1.2.3.4', '1.2.3.4:', ':47777', null, 'x'.repeat(400)];
    const got = [];
    for (const b of bad) got.push(JSON.stringify(await a.joinAddr(b)));
    check('bad addresses are refused without trying them', got.every(g => g === '{"ok":false,"why":"addr"}') && !a.active(), bad.filter((b, i) => got[i] !== '{"ok":false,"why":"addr"}'));
    let t = Date.now();
    check('an address where nothing listens says so', same(await a.joinAddr('127.0.0.1:' + (BASE + 95)), { ok: false, why: 'none' }) && Date.now() - t < 8000, (Date.now() - t) + ' ms');
    const silent = tcp.createServer(() => {});
    await new Promise(r => silent.listen(BASE + 96, '127.0.0.1', r));
    t = Date.now();
    check('something that never answers says so too', same(await a.joinAddr('127.0.0.1:' + (BASE + 96)), { ok: false, why: 'none' }) && Date.now() - t < 8000, (Date.now() - t) + ' ms');
    silent.close();
    check('sending while not connected does nothing', a.send('x') === undefined && a.close() === undefined);
  }
  {
    const taken = [];
    for (let i = 0; i < 10; i++) { const s = tcp.createServer(); await new Promise(r => s.listen(BASE + 40 + i, '127.0.0.1', r)); taken.push(s); }
    check('no free port says so', same(await player({ port: BASE + 40 }).hostLan({ name: 'ASH', side: 0, size: 1 }), { ok: false, why: 'port' }));
    for (const s of taken) s.close();
  }

  for (const n of nets) { n.findLan(false); n.close(); }
  await relay.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exitCode = fails ? 1 : 0;
  setTimeout(() => { console.log('FAIL something is still open: ' + process.getActiveResourcesInfo().join()); process.exit(1); }, 5000).unref();
})().catch(e => { console.error('TEST CRASHED: ' + (e && e.stack || e)); process.exit(1); });
