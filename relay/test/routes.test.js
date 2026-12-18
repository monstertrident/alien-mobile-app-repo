// The relay over real WebSockets. Runs against the local Node copy, or against any relay in RELAY_URL
// (npx wrangler dev, or the deployed one): then only the shared checks run.
import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { LIMITS } from '../src/core.js';

const REMOTE = process.env.RELAY_URL || '';
const { startLocalRelay } = REMOTE ? {} : await import('../local.js');

const opened = []; // closed at the end even when a test fails, or the run would never finish

/** A player's connection: got = every frame, ctl() = what the relay itself said. */
function connect(base, path) {
  const ws = new WebSocket(base.replace(/^http/, 'ws') + path);
  opened.push(ws);
  const c = { ws, got: [], closed: false, waits: [] };
  const wake = () => { c.waits = c.waits.filter(w => !w()); };
  ws.on('message', (d, bin) => { c.got.push(bin ? d : d.toString()); wake(); });
  ws.on('close', () => { c.closed = true; wake(); });
  ws.on('error', e => { c.error = e.message; });
  c.ctl = () => c.got.filter(m => m[0] === '!').map(m => JSON.parse(m.slice(1)));
  c.until = (ok, what) => new Promise((res, rej) => {
    const timer = setTimeout(() => rej(new Error('waited 60 s for ' + what + '; got ' + JSON.stringify(c.got.slice(-3)) + ' ' + (c.error || ''))), 60000);
    const w = () => { if (!ok()) return false; clearTimeout(timer); res(); return true; };
    if (!w()) c.waits.push(w);
  });
  c.say = k => c.until(() => c.ctl().some(m => m.k === k), k).then(() => c.ctl().find(m => m.k === k));
  // the relay has hung up. Cloudflare leaves the last step of closing to the player's side, so the game hangs up too.
  c.gone = async () => { for (let i = 0; i < 600 && ws.readyState < WebSocket.CLOSING; i++) await new Promise(r => setTimeout(r, 100)); assert.ok(ws.readyState >= WebSocket.CLOSING, 'still connected'); ws.terminate(); };
  return c;
}
async function host(base) {
  const h = connect(base, '/host');
  return { h, code: (await h.say('code')).code };
}
async function match(base) {
  const { h, code } = await host(base), g = connect(base, '/join/' + code);
  await Promise.all([h.say('peer'), g.say('peer')]);
  return { h, g, code };
}

let shared = null;
const base = async () => REMOTE || (shared = shared || await startLocalRelay()).url;
test.after(async () => { for (const ws of opened) ws.terminate(); if (shared) await shared.close(); });

test('status', async () => {
  const r = await fetch(await base() + '/status'), s = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual([s.open, s.why], [true, '']);
  assert.ok(s.reset > Date.now() && s.reset <= Date.now() + 86400e3 && s.reset % 86400e3 === 0, 'reset ' + s.reset);
});

test('anything else is 404, and a room path without a WebSocket is refused', async () => {
  const b = await base();
  assert.equal((await fetch(b + '/nope')).status, 404);
  assert.equal((await fetch(b + '/host')).status, 426);
});

test('600 messages each way arrive complete and in order', async () => {
  const { h, g, code } = await match(await base());
  assert.match(code, /^[A-HJKMNP-Z2-9]{6}$/);
  for (let i = 0; i < 600; i++) { h.ws.send('h' + i); g.ws.send('g' + i); }
  const plain = c => c.got.filter(m => m[0] !== '!');
  await Promise.all([h.until(() => plain(h).length >= 600, '600 from guest'), g.until(() => plain(g).length >= 600, '600 from host')]);
  assert.deepEqual(plain(h), Array.from({ length: 600 }, (_, i) => 'g' + i));
  assert.deepEqual(plain(g), Array.from({ length: 600 }, (_, i) => 'h' + i));
  h.ws.close(); g.ws.close();
});

test('a big piece of a battle gets through', async () => {
  const { h, g } = await match(await base()), big = 'b'.repeat(200 * 1024);
  h.ws.send(big);
  await g.until(() => g.got.at(-1) === big, 'the big frame');
  h.ws.close(); g.ws.close();
});

test('a third player hears "full" and the match goes on', async () => {
  const b = await base(), { h, g, code } = await match(b), x = connect(b, '/join/' + code);
  assert.equal((await x.say('bye')).why, 'full');
  await x.gone();
  h.ws.send('still here');
  await g.until(() => g.got.at(-1) === 'still here', 'the message after the third player');
  h.ws.close(); g.ws.close();
});

test('a wrong code hears "none"', async () => {
  const b = await base();
  for (const c of ['ZZZZZZ', 'zzz-zzz', 'abc', '%20']) {
    const x = connect(b, '/join/' + c);
    assert.deepEqual(await x.say('bye'), { k: 'bye', why: 'none' }, c);
    await x.gone();
  }
});

test('a code typed untidily still joins', async () => {
  const b = await base(), { h, code } = await host(b);
  const g = connect(b, '/join/' + code.slice(0, 3).toLowerCase() + '-' + code.slice(3));
  await g.say('peer');
  h.ws.close(); g.ws.close();
});

for (const [how, cut, why] of [['closes the game', ws => ws.close(1000), 'left'], ['crashes', ws => ws.terminate(), 'lost']]) {
  test('when one side ' + how + ', the other hears "' + why + '"', async () => {
    const { h, g } = await match(await base());
    cut(h.ws);
    assert.equal((await g.say('bye')).why, why);
    await g.gone();
  });
}

test('a flood closes the room', async () => {
  const { h, g } = await match(await base());
  for (let i = 0; i < 4000; i++) h.ws.send('x');
  assert.deepEqual([(await h.say('bye')).why, (await g.say('bye')).why], ['flood', 'flood']);
});

test('a code stops working when its host leaves', async () => {
  const b = await base(), { h, code } = await host(b);
  h.ws.close();
  await h.gone();
  await new Promise(r => setTimeout(r, 300));
  assert.equal((await connect(b, '/join/' + code).say('bye')).why, 'none');
});

// ---------- the daily limit: needs small limits and a clock the test moves ----------
async function own(t, opts) {
  const r = await startLocalRelay(opts);
  t.after(() => r.close());
  return r;
}
const local = (name, fn) => test(name, { skip: REMOTE ? 'local copy only' : false }, fn);
const NOON = Date.UTC(2026, 11, 18, 12);

local('one match at a time fits: the second pair hears "busy", the running match goes on, then it opens again', async t => {
  const r = await own(t, { limits: { ...LIMITS, requests: 9000 }, now: () => NOON });
  const second = await host(r.url), first = await match(r.url);
  const st = async () => (await fetch(r.url + '/status')).json();
  assert.deepEqual(await st(), { open: false, why: 'busy', reset: Date.UTC(2026, 11, 19) });
  const g2 = connect(r.url, '/join/' + second.code);
  assert.deepEqual([(await second.h.say('bye')).why, (await g2.say('bye')).why], ['busy', 'busy']);
  assert.equal((await connect(r.url, '/host').say('bye')).why, 'busy');
  first.h.ws.send('still playing');
  await first.g.until(() => first.g.got.at(-1) === 'still playing', 'a message while closed');
  first.h.ws.close();
  await first.g.gone();
  assert.equal((await st()).open, true);
});

local('leaving while the other is being let in does not use up the day', async t => {
  const r = await own(t, { meterMs: 60 });
  for (let i = 0; i < 4; i++) {
    const { h, code } = await host(r.url), g = connect(r.url, '/join/' + code);
    await new Promise(res => g.ws.on('open', res));
    (i % 2 ? h : g).ws.close();
    await new Promise(res => setTimeout(res, 150));
    h.ws.close();
  }
  assert.deepEqual([r.meter.held.size, r.meter.status(Date.now()).open], [0, true]);
});

local('closed for the day says when it opens, and opens then', async t => {
  let now = NOON;
  const r = await own(t, { now: () => now });
  r.meter.count(95000, now);
  const bye = await connect(r.url, '/host').say('bye');
  assert.deepEqual(bye, { k: 'bye', why: 'day', reset: Date.UTC(2026, 11, 19) });
  now = bye.reset;
  const { h } = await host(r.url);
  h.ws.close();
});

local('rooms end by themselves: unjoined, and at the time limit', async t => {
  const r = await own(t, { limits: { ...LIMITS, waitMs: 1500, roomMs: 4000 } });
  const alone = await host(r.url), m = await match(r.url);
  assert.equal((await alone.h.say('bye')).why, 'time');
  assert.equal(m.h.closed, false);
  assert.deepEqual([(await m.h.say('bye')).why, (await m.g.say('bye')).why], ['time', 'time']);
  assert.equal(r.rooms.size, 0);
});
