import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMITS, Meter, Room, cleanCode, makeCode } from '../src/core.js';

// ---------- codes ----------
test('cleanCode takes a code as people type it and refuses anything else', () => {
  assert.equal(cleanCode(' k7q-m2p '), 'K7QM2P');
  assert.equal(cleanCode('K7QM2P\r\n'), 'K7QM2P');
  for (const bad of ['', 'K7QM2', 'K7QM2PX', 'K7QM20', 'OILKKK', null, undefined, 123456]) assert.equal(cleanCode(bad), null, String(bad));
});

test('makeCode uses only characters that cannot be confused', () => {
  for (let i = 0; i < 500; i++) assert.match(makeCode(Math.random), /^[A-HJKMNP-Z2-9]{6}$/);
  assert.equal(makeCode(() => 0), 'AAAAAA');
  assert.equal(makeCode(() => 0.999999), '999999');
});

// ---------- the daily meter ----------
const EVENING = Date.UTC(2026, 11, 18, 20), MIDNIGHT = Date.UTC(2026, 11, 19);

test('every started match fits under 90% of the day', () => {
  const m = new Meter(LIMITS);
  let n = 0;
  while (m.reserve('r' + n, EVENING).open) n++;
  assert.equal(n, 11);
  assert.deepEqual(m.status(EVENING), { open: false, why: 'busy', reset: MIDNIGHT });
});

test('a finished match gives back what it did not use', () => {
  const m = new Meter(LIMITS);
  for (let i = 0; i < 11; i++) m.reserve('r' + i, EVENING);
  m.settle('r0', { requests: 1800, gbs: 230 }, EVENING);
  assert.deepEqual(m.status(EVENING), { open: true, why: '', reset: MIDNIGHT });
});

test('closed for the day when no further match can fit, open again after midnight UTC', () => {
  const m = new Meter(LIMITS), late = Date.UTC(2026, 11, 18, 23, 59);
  m.count(83000, late); // under 90%, but no room for one more full match
  assert.deepEqual(m.status(late), { open: false, why: 'day', reset: MIDNIGHT });
  assert.equal(m.reserve('x', late).open, false);
  assert.equal(m.status(MIDNIGHT).open, true);
});

test('run time closes the day as well as requests do', () => {
  const m = new Meter(LIMITS);
  m.reserve('a', EVENING);
  m.settle('a', { requests: 10, gbs: 11000 }, EVENING);
  assert.equal(m.status(EVENING).why, 'day');
});

test('a room that vanishes without a word holds its place for one match, not all day, and counts as a full match', () => {
  const m = new Meter(LIMITS), used = () => m.status(EVENING) && m.used.requests;
  m.reserve('gone', EVENING);
  assert.equal(m.status(EVENING + LIMITS.roomMs).open && m.held.size, 1);
  assert.equal(m.status(EVENING + LIMITS.roomMs + 5 * 60e3).open && m.held.size, 0);
  assert.equal(used(), m.one.requests);
  assert.equal(m.used.gbs, 900);
});

test('matches that run across midnight still count until they end', () => {
  const m = new Meter(LIMITS);
  for (let i = 0; i < 11; i++) m.reserve('r' + i, MIDNIGHT - 60e3);
  assert.equal(m.status(MIDNIGHT + 1000).why, 'busy');
  const back = new Meter(LIMITS, JSON.parse(JSON.stringify(m)));
  assert.equal(back.status(MIDNIGHT + 1000).why, 'busy');
  m.settle('r0', { requests: 100, gbs: 10 }, MIDNIGHT + 2000);
  assert.equal(m.status(MIDNIGHT + 3000).open, true);
});

test('a place given back costs nothing', () => {
  const m = new Meter(LIMITS);
  for (let i = 0; i < 100; i++) { assert.equal(m.reserve('r' + i, EVENING).open, true); m.release('r' + i, EVENING); }
  assert.deepEqual([m.held.size, m.used], [0, { requests: 0, gbs: 0 }]);
});

test('a match from before midnight settles without harm', () => {
  const m = new Meter(LIMITS);
  m.reserve('a', EVENING);
  m.settle('a', { requests: 5000, gbs: 600 }, MIDNIGHT + 1000);
  m.settle('never-reserved', { requests: 5, gbs: 1 }, MIDNIGHT + 1000);
  let n = 0;
  while (m.reserve('n' + n, MIDNIGHT + 2000).open) n++;
  assert.equal(n, 10, 'matches that fit');
});

test('asking the meter once a minute all day takes 2% of the day, not the day', () => {
  const m = new Meter(LIMITS), start = Date.UTC(2026, 11, 18);
  for (let i = 0; i < 1440; i++) m.count(1, start + i * 60e3);
  assert.equal(m.used.requests, 1440);
  assert.ok(m.used.gbs > 0 && m.used.gbs < 0.02 * LIMITS.gbs, 'run time ' + m.used.gbs);
});

test('a saved meter loads the same', () => {
  const m = new Meter(LIMITS);
  for (let i = 0; i < 5; i++) m.reserve('r' + i, EVENING);
  m.count(40000, EVENING);
  const back = new Meter(LIMITS, JSON.parse(JSON.stringify(m)));
  assert.deepEqual(back.status(EVENING), m.status(EVENING));
  let a = 0, b = 0;
  while (m.reserve('x' + a, EVENING).open) a++;
  while (back.reserve('x' + b, EVENING).open) b++;
  assert.equal(a, b);
});

test('a meter saved by an earlier version of the relay still opens', () => {
  const day = Math.floor(EVENING / 86400e3);
  for (const saved of [{}, { day }, { day, used: { requests: 40 } }, { day, used: { requests: 40, gbs: 2 }, held: [] }, { day, used: { requests: null, gbs: 'x' } }]) {
    const m = new Meter(LIMITS, saved);
    m.count(1, EVENING);
    assert.equal(m.status(EVENING).open, true, JSON.stringify(saved));
  }
});

// ---------- a room ----------
function sock() {
  const s = { got: [], open: true, send(m) { assert.ok(s.open, 'sent to a closed socket'); s.got.push(m); }, close() { s.open = false; } };
  return s;
}
const ctl = s => s.got.filter(m => m[0] === '!').map(m => JSON.parse(m.slice(1)));
const OPEN = { reserve: async () => ({ open: true, why: '', reset: MIDNIGHT }), release: async () => {} };
/** The meter's answer takes a moment, and something happens meanwhile. back: how often the place was given back. */
const slowly = meanwhile => { const m = { back: 0, reserve: async () => { meanwhile(); return OPEN.reserve(); }, release: async () => { m.back++; } }; return m; };
async function pair(now = () => EVENING) {
  const r = new Room({ limits: LIMITS, now }), h = sock(), g = sock();
  assert.equal(r.host(h), true);
  await r.guest(g, OPEN);
  return { r, h, g };
}

test('a room pairs two players and forwards both ways', async () => {
  const { r, h, g } = await pair();
  assert.deepEqual([ctl(h), ctl(g)], [[{ k: 'peer' }], [{ k: 'peer' }]]);
  r.message(h, 'from host');
  r.message(g, 'from guest');
  assert.deepEqual([h.got.at(-1), g.got.at(-1)], ['from guest', 'from host']);
  assert.deepEqual([h.got.length, g.got.length], [2, 2]);
});

test('a room has one host', () => {
  const r = new Room({ limits: LIMITS, now: () => EVENING });
  assert.equal(r.host(sock()), true);
  assert.equal(r.host(sock()), false);
});

test('a third player is told the room is full', async () => {
  const { r, h, g } = await pair(), x = sock();
  await r.guest(x, OPEN);
  assert.deepEqual([ctl(x), x.open], [[{ k: 'bye', why: 'full' }], false]);
  assert.deepEqual([h.open, g.open], [true, true]);
});

test('two guests at the same moment: one gets in, one is told full', async () => {
  const r = new Room({ limits: LIMITS, now: () => EVENING }), h = sock(), a = sock(), b = sock();
  r.host(h);
  await Promise.all([r.guest(a, OPEN), r.guest(b, OPEN)]);
  assert.deepEqual([ctl(a), ctl(b)], [[{ k: 'peer' }], [{ k: 'bye', why: 'full' }]]);
});

test('joining a room that does not exist', async () => {
  const r = new Room({ limits: LIMITS, now: () => EVENING }), g = sock();
  await r.guest(g, OPEN);
  assert.deepEqual([ctl(g), g.open], [[{ k: 'bye', why: 'none' }], false]);
});

for (const why of ['day', 'busy']) {
  test('codes closed between hosting and joining: both hear "' + why + '"', async () => {
    const r = new Room({ limits: LIMITS, now: () => EVENING }), h = sock(), g = sock();
    r.host(h);
    await r.guest(g, { reserve: async () => ({ open: false, why, reset: MIDNIGHT }), release: async () => assert.fail('nothing was taken') });
    const bye = [{ k: 'bye', why, reset: MIDNIGHT }];
    assert.deepEqual([ctl(h), ctl(g), h.open, g.open], [bye, bye, false, false]);
  });
}

test('the host leaves while the guest is being let in', async () => {
  const r = new Room({ limits: LIMITS, now: () => EVENING }), h = sock(), g = sock();
  r.host(h);
  const m = slowly(() => { h.open = false; r.closed(h, true); });
  await r.guest(g, m);
  assert.deepEqual([ctl(g), g.open], [[{ k: 'bye', why: 'left' }], false]);
  assert.deepEqual([m.back, r.usage()], [1, null], 'the place in the day is given back');
});

test('a guest who leaves while being let in does not take the place', async () => {
  const r = new Room({ limits: LIMITS, now: () => EVENING }), h = sock(), g = sock(), next = sock();
  r.host(h);
  const m = slowly(() => { g.open = false; r.closed(g, true); });
  await r.guest(g, m);
  assert.deepEqual([ctl(h), h.open], [[], true]);
  assert.deepEqual([m.back, r.usage()], [1, null], 'the place in the day is given back');
  await r.guest(next, OPEN);
  assert.deepEqual([ctl(h), ctl(next)], [[{ k: 'peer' }], [{ k: 'peer' }]]);
  r.message(next, 'hi');
  assert.equal(h.got.at(-1), 'hi');
});

test('when one side goes, the other hears whether it left or its line was cut', async () => {
  for (const who of ['h', 'g']) {
    for (const [clean, why] of [[true, 'left'], [false, 'lost']]) {
      const p = await pair(), gone = p[who], stays = p[who === 'h' ? 'g' : 'h'];
      gone.open = false;
      p.r.closed(gone, clean);
      assert.deepEqual([ctl(stays).at(-1), stays.open], [{ k: 'bye', why }, false]);
    }
  }
});

test('a refused third player leaving does not end the match', async () => {
  const { r, h, g } = await pair(), x = sock();
  await r.guest(x, OPEN);
  r.closed(x, true);
  assert.deepEqual([h.open, g.open], [true, true]);
});

test('time up closes both', async () => {
  const { r, h, g } = await pair();
  r.expire();
  assert.deepEqual([ctl(h).at(-1), ctl(g).at(-1), h.open, g.open], [{ k: 'bye', why: 'time' }, { k: 'bye', why: 'time' }, false, false]);
});

test('players cannot speak as the relay, or send binary or huge frames', async () => {
  const { r, h, g } = await pair();
  r.message(h, '!{"k":"bye","why":"time"}');
  r.message(h, new ArrayBuffer(8));
  r.message(h, 'x'.repeat(300 * 1024));
  assert.equal(g.got.length, 1);
  r.message(h, 'x'.repeat(200 * 1024));
  assert.equal(g.got.length, 2);
});

test('nothing is forwarded before the guest is in', () => {
  const r = new Room({ limits: LIMITS, now: () => EVENING }), h = sock();
  r.host(h);
  r.message(h, 'hello?');
  assert.deepEqual(h.got, []);
});

test('usage counts messages at 20 to 1 and time at 128 MB', async () => {
  let t = EVENING;
  const { r, h, g } = await pair(() => t);
  for (let i = 0; i < 400; i++) r.message(i % 2 ? h : g, 'm');
  t += 1800e3;
  const u = r.usage();
  assert.ok(u.requests >= 20 && u.requests <= 30, 'requests ' + u.requests);
  assert.equal(u.gbs, 225);
});

// what a match sends: 10 turns a second from each side, a ping and its answer from each every 3 seconds, some chat
test('a full match at its normal pace is never cut off, and stays inside what was reserved for it', async () => {
  let t = EVENING;
  const { r, h, g } = await pair(() => t), s = LIMITS.roomMs / 1000;
  for (let i = 0; i < s; i++, t += 1000) for (let k = 0; k < (i % 3 ? 20 : 24) + (i % 4 ? 0 : 1); k++) r.message(k % 2 ? h : g, 'm');
  assert.deepEqual([h.open, g.open], [true, true]);
  const u = r.usage(), one = new Meter(LIMITS).one;
  assert.ok(u.requests <= one.requests && u.gbs <= one.gbs, JSON.stringify([u, one]));
});

test('a flood closes the room before it uses more than was reserved', async () => {
  for (const paired of [true, false]) {
    const r = new Room({ limits: LIMITS, now: () => EVENING }), h = sock(), g = sock();
    r.host(h);
    if (paired) await r.guest(g, OPEN);
    let n = 0;
    while (h.open && n < 1e5) { r.message(h, 'm'); n++; }
    assert.ok(n > 1000 && n < 2000, 'messages let through: ' + n);
    assert.deepEqual([ctl(h).at(-1), r.h, r.g], [{ k: 'bye', why: 'flood' }, null, null]);
    assert.equal(g.open, !paired);
  }
});

test('a room that never paired has nothing to settle', () => {
  const r = new Room({ limits: LIMITS, now: () => EVENING });
  r.host(sock());
  assert.equal(r.usage(), null);
});
