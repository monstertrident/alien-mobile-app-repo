// Two games play each other through a stand-in for the PC app's network pipe (pairGames in lib/browser.js).
//   node test/mp.js battle [seed] [vertx|brood]   bots play a whole battle; the side is the host's. equal bots can fight for hours, so vertx: the
//       Brood's bot stops after 4 minutes; brood: VERTX surrenders after 30
//   node test/mp.js again|away|smooth|lag|resync|leave|saves|junk
// Run several at once in separate processes; each takes one to four minutes.
'use strict';
const { launch, pairGames, diff, check, finish, crash } = require('./lib/browser.js');
const { drive } = require('./lib/player.js');
const [what = 'battle', a1, a2] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const both = (g, fn, ...a) => Promise.all([g.A, g.B].map(p => p.game(fn, ...a)));

/** Waits until fn(...a) is truthy in the game of every page given. */
async function until(pages, label, fn, ms = 120000, ...a) {
  const end = Date.now() + ms;
  for (;;) {
    const r = await Promise.all(pages.map(p => p.game(fn, ...a)));
    if (r.every(Boolean)) return r;
    if (Date.now() > end) {
      const st = await Promise.all(pages.map(p => p.game(() => ({ st: MP.st, n: MP.n, hold: MP.hold, err: MP.err, mode: MODE, scr: SCR, over: G && G.over, quiet: MP.quiet, errMsg }))));
      throw new Error(label + ': waited ' + ms / 1000 + ' s; ' + JSON.stringify(st) + ' errors ' + JSON.stringify(pages.flatMap(p => p.errs).slice(0, 4)));
    }
    await sleep(50);
  }
}

/** Every turn message that crosses the pipe: how many orders each side gave, and whether the checksums of one turn are equal. */
function watchWire() {
  const w = { orders: [0, 0], names: [new Set(), new Set()], sums: [new Map(), new Map()], kinds: {}, longest: 0 };
  w.tap = (i, text) => {
    w.longest = Math.max(w.longest, text.length);
    let m; try { m = JSON.parse(text); } catch (e) { return; }
    w.kinds[m.k] = (w.kinds[m.k] || 0) + 1;
    if (m.k !== 't') return;
    w.orders[i] += m.o.length;
    for (const o of m.o) if (Array.isArray(o)) w.names[i].add(o[0]);
    if (m.c) w.sums[i].set(m.e + ':' + m.c[0], m.c[1]);
  };
  w.compare = (epoch = 1) => {
    let same = 0; const bad = [];
    for (const [k, v] of w.sums[0]) if (+k.split(':')[0] >= epoch && w.sums[1].has(k)) if (w.sums[1].get(k) === v) same++; else bad.push(k);
    return { same, bad };
  };
  return w;
}

/** Page 0 is A. The host opens a code, the other joins, START, and both are in the battle. */
async function begin(g, { host = 0, side = 1, size = 'small', seed = 11 } = {}) {
  const H = host ? g.B : g.A, J = host ? g.A : g.B;
  await H.game((side, size) => { mpHost('code', side, size); }, side, size);
  await until([H], 'the code', () => MP.st === 'open' && MP.code === 'K7QM2P');
  await J.game(() => { mpJoinCode('K7QM2P'); });
  await until([H, J], 'the lobby', () => MP.st === 'lobby');
  await H.game(seed => { const r = Math.random; Math.random = mulberry32(seed); mpStart(); Math.random = r; }, seed);
  await until([H, J], 'the battle', () => MP.st === 'play', 180000);
}

/** Something that happens on both PCs at the very same step: fn runs inside the game before the first step of turn n. */
function atTurn(n, fn) {
  const f = eval('(' + fn + ')'), u = update;
  let done = 0;
  update = dt => { if (!done && MP.n === n && MP.s === 0 && MP.on) { done = 1; f(); } u(dt); };
}
const broodDies = () => { G.heart.hp = 0; G.heart.dead = 1; G.queen.dead = 1; G.qT = -1; };
const vertxDies = () => { G.msDead = 1; };
const dumpNow = () => { window.__dump = mpDump(); };
const result = () => ({ over: G.over, won: G.won, pt: G.pt, mode: MODE, st: MP.st, t: Math.round(G.stats.time) });
const keys = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'xbO') o[k] = localStorage.getItem(k); } return o; };
const noErrors = g => check('no errors', !g.A.errs.length && !g.B.errs.length, [...g.A.errs, ...g.B.errs].slice(0, 5));
const sameSums = (w, n, epoch) => { const r = w.compare(epoch); return check('every checksum equal', !r.bad.length && r.same >= n, r); };

const SCENES = {
  // a whole battle between the bots
  async battle(browser) {
    const seed = +a1 || 11, side = a2 === 'brood' ? 0 : 1, w = watchWire();
    const g = await pairGames(browser, { tap: w.tap });
    await begin(g, { side, seed });
    const sides = await both(g, () => [G.pt, MP.side, MP.peer.name, G.mp, human(0) && human(1), G.tut, G.spd, SEL.length]);
    check('the host picked the side, the guest has the other', JSON.stringify(sides) === JSON.stringify([[side, side, 'BOB', 1, true, -1, 1, 0], [1 - side, 1 - side, 'ALICE', 1, true, -1, 1, 0]]), sides);
    check('the battle starts at VERTX\'s arrival, after the hive\'s head start', (await both(g, () => G.vxOn === 1 && G.stats.time < 5 && ENTS.filter(e => e.t === 0 && !e.dead).length > 15)).every(Boolean));
    const t0 = Date.now();
    await Promise.all([g.A, g.B].map((p, i) => p.game(drive, seed + i, side ? 0 : -1, 4)));
    for (let last = 0; ;) {
      const [a, b] = await both(g, () => [G.over, MP.st, Math.round(G.stats.time)]);
      if (a[0] && b[0]) break;
      if (a[1] === 'lost' || b[1] === 'lost') break;
      if (!side && a[2] > 30 * 60) await g.B.game(() => mpSurrender());
      if (a[2] > 60 * 60) { console.log('  60 minutes without a winner'); break; }
      if (a[2] - last >= 180) { last = a[2]; console.log(`  ${Math.round(last / 60)} min of battle, ${Math.round((Date.now() - t0) / 1000)} s`); }
      await sleep(300);
    }
    const [a, b] = await both(g, result);
    check('the battle was fought to the end on both PCs', a.over && b.over && a.st === 'end' && b.st === 'end', [a, b]);
    check('one side won, the other lost', a.won + b.won === 1 && Math.abs(a.t - b.t) <= (side ? 0 : 1), [a, b]);
    check('never out of sync', (await both(g, () => MP.syncs)).join() === '0,0');
    sameSums(w, 100);
    check('both players gave more than 100 orders', w.orders[0] > 100 && w.orders[1] > 100, { orders: w.orders, kinds: w.names.map(s => [...s].join(' ')) });
    await until([g.A, g.B], 'the end screens', () => MODE === (G.won ? 'victory' : 'over'), 30000);
    check('nothing was saved', (await both(g, keys)).every(o => !Object.keys(o).length), await both(g, keys));
    noErrors(g);
  },

  // two battles after each other with the sides swapped, then a single-player battle
  async again(browser) {
    const w = watchWire(), g = await pairGames(browser, { tap: w.tap });
    await begin(g, { side: 1, seed: 5 });
    await both(g, atTurn, 60, String(broodDies));
    await Promise.all([g.A.game(drive, 1), g.B.game(drive, 2)]);
    await until([g.A, g.B], 'the first battle\'s end', () => MODE === 'victory' || MODE === 'over');
    const r1 = await both(g, result);
    check('the first battle: VERTX won', r1[0].won === 1 && r1[0].pt === 1 && r1[1].won === 0, r1);
    sameSums(w, 5);
    await both(g, () => { mpLeave(); });
    const back = await both(g, () => [MODE, MP.st, MP.on, G === null, MP.out.length, saveTo('xb3')]);
    check('both are back at the title with nothing left of the battle', back.every(x => JSON.stringify(x) === '["title","",0,true,0,false]'), back);

    const w2 = watchWire(); g.tap = w2.tap;
    await begin(g, { host: 1, side: 1, seed: 6, size: 'medium' });
    const s2 = await both(g, () => [G.pt, G.size, MP.ep, MP.n < 100, MP.syncs, MP.log.length]);
    check('the second battle has the sides swapped and starts clean', JSON.stringify(s2) === '[[0,"medium",1,true,0,0],[1,"medium",1,true,0,0]]', s2);
    await both(g, atTurn, 150, String(vertxDies));
    await Promise.all([g.A.game(drive, 3), g.B.game(drive, 4)]);
    await until([g.A, g.B], 'the second battle\'s end', () => MODE === 'victory' || MODE === 'over');
    const r2 = await both(g, result);
    check('the second battle: the Brood won', r2[0].won === 1 && r2[0].pt === 0 && r2[1].won === 0, r2);
    sameSums(w2, 14);
    await both(g, () => { mpLeave(); });

    const sp = await g.A.game(() => {
      newMatch({ side: 0, diff: 1, size: 'small', slot: 2 });
      const ai = [human(0), human(1)], d = G.queen; selectOnly([d]);
      cmdMove(d.x + 40, d.y, 'move');
      return { ai, mp: G.mp | 0, on: MP.on, out: MP.out.length, ord: d.ord, saved: Object.keys(localStorage).filter(k => k !== 'xbO').sort().join() };
    });
    check('then a single-player battle runs and saves as always', JSON.stringify(sp) === '{"ai":[true,false],"mp":0,"on":0,"out":0,"ord":"move","saved":"xb2,xbA,xbC"}', sp);
    const t1 = await g.A.game(() => G.t); await sleep(1500);
    check('its clock runs, and the pause menu stops it', (await g.A.game(() => { const t = G.t; SCR = 'pause'; return t; })) > t1);
    const t2 = await g.A.game(() => G.t); await sleep(500);
    check('paused', (await g.A.game(() => G.t)) === t2);
    noErrors(g);
  },

  // Windows draws a minimized window about once a second; the match must not slow down for it
  async away(browser) {
    const g = await pairGames(browser); await begin(g, { seed: 3 }); await sleep(1500);
    const speed = async s => { const t = Date.now(), a = await both(g, () => MP.n); await sleep(s * 1000); const b = await both(g, () => MP.n), d = (Date.now() - t) / 1000; return b.map((v, i) => +((v - a[i]) / d).toFixed(1)); };
    const seen = await speed(5);
    await g.B.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 1000); });
    await sleep(2500); const away = await speed(8);
    check('one frame a second on one PC does not slow the battle down', away.every((r, i) => r > seen[i] * .75 && r > 2), { turnsPerSecond: { before: seen, minimized: away } });
    await g.B.evaluate(() => { window.requestAnimationFrame = window.__raf; }); await sleep(3000);
    check('frames take over again', (await g.B.game(() => tmode)) === 0 && (await g.B.game(() => MP.st)) === 'play');
    const back = await speed(5); check('and the speed stays', back.every((r, i) => r > seen[i] * .75), back);
    noErrors(g);
  },

  // after one PC has stood still for a moment, both must run smoothly again: no waiting for the other in every turn
  async smooth(browser) {
    const g = await pairGames(browser, { delay: 60, jitter: 10 }); await begin(g, { seed: 8 });
    await both(g, () => { let w = 0; window.__waits = []; const f = () => { if (MP.wait > 0) w = MP.wait; else { if (w > .04) window.__waits.push(Math.round(w * 1000)); w = 0; } requestAnimationFrame(f); }; f(); });
    for (const p of [g.B, g.A, g.B]) { await sleep(1000); await p.game(() => { const t = performance.now(); while (performance.now() - t < 500); }); }
    await sleep(3000);
    const n0 = await both(g, () => { window.__waits.length = 0; return MP.n; }), t0 = Date.now(); await sleep(10000);
    const n1 = await both(g, () => MP.n), s = (Date.now() - t0) / 1000, waits = await both(g, () => window.__waits);
    check('hardly a turn has to wait for the other PC', waits.every((w, i) => w.length <= (n1[i] - n0[i]) * .1), { turns: n1.map((v, i) => v - n0[i]), waits: waits.map(w => w.length), longest: waits.map(w => Math.max(0, ...w)) });
    check('the battle keeps its speed, 10 turns a second', n1.every((v, i) => (v - n0[i]) / s > 9.5), n1.map((v, i) => +((v - n0[i]) / s).toFixed(2)));
    check('never out of sync', (await both(g, () => MP.syncs)).join() === '0,0');
    noErrors(g);
  },

  // a bad connection and a slow PC
  async lag(browser) {
    const w = watchWire(), g = await pairGames(browser, { tap: w.tap, delay: 300, jitter: 100 });
    const cdp = await g.B.context().newCDPSession(g.B);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await begin(g, { side: 1, seed: 21 });
    const d = await both(g, () => MP.d);
    check('a slow connection gets a longer order delay, the same on both PCs', d[0] === d[1] && d[0] >= 5 && d[0] <= 6, d);
    const menu = await both(g, () => { SCR = 'pause'; return MP.n; }); // a menu does not stop a multiplayer battle
    await sleep(4000);
    const later = await both(g, () => { const n = MP.n; SCR = ''; return n; });
    check('the battle runs on behind an open menu', later[0] > menu[0] + 10 && later[1] > menu[1] + 10, [menu, later]);
    await Promise.all([g.A.game(drive, 1), g.B.game(drive, 2)]);
    const t0 = Date.now();
    await until([g.A, g.B], '3 minutes of battle', () => G.stats.time > 180 || G.over, 600000);
    console.log('  3 minutes of battle in ' + Math.round((Date.now() - t0) / 1000) + ' s');
    check('never out of sync', (await both(g, () => MP.syncs)).join() === '0,0');
    sameSums(w, 150);
    noErrors(g);
  },

  // the two battles drift apart
  async resync(browser) {
    const w = watchWire(), g = await pairGames(browser, { tap: w.tap });
    await begin(g, { side: 1, seed: 31 });
    await Promise.all([g.A.game(drive, 1), g.B.game(drive, 2)]);
    await until([g.A, g.B], 'some battle', () => MP.n > 60);
    await g.B.game(() => { window.__drive = 0; CAM.x = 50; CAM.y = 60; clampCam(); window.__cam = [CAM.x, CAM.y]; const l = ENTS.filter(e => e.t === 0 && e.type === 'drone' && !e.dead); selectOnly(l.slice(0, 3)); window.__sel = SEL.map(e => e.id); });
    await g.A.game(() => { window.__drive = 0; });
    const hurt = () => { const e = ENTS.find(e => e.t === 0 && !e.dead && e.hp > 10); e.hp -= 5; };
    await g.B.game(hurt);
    await until([g.A, g.B], 'the first resync', () => MP.syncs === 1 && MP.ep === 2 && !MP.hold && MP.n > 3);
    const kept = await g.B.game(() => ({ cam: CAM.x === window.__cam[0] && CAM.y === window.__cam[1], sel: SEL.map(e => e.id).join() === window.__sel.join(), live: SEL.every(e => ENTS.includes(e)), pt: G.pt, st: MP.st }));
    check('the view, the selection and the side stay', JSON.stringify(kept) === '{"cam":true,"sel":true,"live":true,"pt":0,"st":"play"}', kept);
    // an order given just before a resync is not lost
    await g.B.game(() => { selectOnly([G.queen]); window.__d = G.queen.id; });
    await g.B.game(hurt);
    for (let i = 0; i < 400 && (await g.B.game(() => MP.syncs)) < 2; i++) { await g.B.game(() => { if (!MP.hold) cmdMove(100 + MP.n % 7, 120, 'move'); window.__n = MP.n; }); }
    await until([g.A, g.B], 'the second resync', () => MP.syncs === 2 && !MP.hold && MP.n > 12);
    const at = await Promise.all([g.A, g.B].map(async p => p.game(id => { const e = ENTS.find(e => e.id === id); return e && [Math.round(e.gx), Math.round(e.gy), e.gy > 100 && e.gy < 140]; }, await g.B.game(() => window.__d))));
    check('an order given during a resync still runs on both PCs', JSON.stringify(at[0]) === JSON.stringify(at[1]) && at[0] && at[0][2], at);
    const n = Math.max(...await both(g, () => MP.n)) + 20;
    await both(g, atTurn, n, String(dumpNow));
    await until([g.A, g.B], 'both dumps', () => window.__dump);
    const dumps = await both(g, () => window.__dump), dd = diff(dumps[0], dumps[1]);
    check('the same battle in every field again', !dd.length, dd);
    w.sums.forEach(m => [...m.keys()].forEach(k => { if (!k.startsWith('3:')) m.delete(k); }));
    await until([g.A, g.B], 'more battle', () => MP.n > 80);
    sameSums(w, 5, 3);
    await g.B.game(hurt);
    await until([g.A, g.B], 'the third resync', () => MP.syncs === 3 && !MP.hold && MP.n > 3);
    await g.B.game(hurt);
    await until([g.A, g.B], 'the end', () => MP.st === 'lost');
    const end = await both(g, () => MP.err.why);
    check('the fourth time the match ends and says why', end.join() === 'sync,sync', end);
    noErrors(g);
  },

  // ways to end a match early
  async leave(browser) {
    let g = await pairGames(browser);
    const fight = async o => { await begin(g, o); await until([g.A, g.B], 'some battle', () => MP.n > 10); };
    const home = async () => { await both(g, () => { mpLeave(); }); await until([g.A, g.B], 'the title', () => MODE === 'title' && !MP.st); };
    await fight({ side: 1, seed: 41 });
    await g.B.game(() => { mpSurrender(); });
    await until([g.A, g.B], 'the end', () => MP.st === 'end');
    check('surrender: the other side wins', JSON.stringify(await both(g, () => [G.won, MP.how])) === '[[1,"sur"],[0,"sur"]]', await both(g, () => [G.won, MP.how]));
    await home();

    await fight({ side: 0, seed: 42 });
    await g.A.game(() => { mpLeave(); });
    await until([g.B], 'the end', () => MP.st === 'end');
    const left = [await g.A.game(() => [MODE, MP.st]), await g.B.game(() => [G.won, MP.how])];
    check('leaving: back to the title, and the other side wins', JSON.stringify(left) === '[["title",""],[1,"left"]]', left);
    await home();

    // the lobby and the head start
    await g.A.game(() => { mpHost('code', 1, 'small'); }); await until([g.A], 'the code', () => MP.code);
    await g.B.game(() => { mpJoinCode('K7QM2P'); }); await until([g.A, g.B], 'the lobby', () => MP.st === 'lobby');
    await g.B.game(() => { mpLeave(); });
    await until([g.A], 'the lobby to close', () => !MP.st);
    check('leaving the lobby closes it for both', JSON.stringify(await g.A.game(() => [MP.err.why, MP.err.name, MODE])) === '["left","BOB","title"]', await g.A.game(() => MP.err));
    await g.A.game(() => { mpHost('code', 1, 'small'); }); await until([g.A], 'the code', () => MP.code);
    await g.B.game(() => { mpJoinCode('K7QM2P'); }); await until([g.A, g.B], 'the lobby', () => MP.st === 'lobby');
    await g.A.game(() => { mpStart(); }); await until([g.A, g.B], 'the head start', () => MP.st === 'scan');
    await g.B.game(() => { mpLeave(); });
    await until([g.A], 'the title', () => MODE === 'title' && !MP.st);
    check('leaving during the head start saves nothing', (await g.A.game(() => [MP.err.why, localStorage.length].join())) === 'left,1');

    // the line is cut: 20 s, then a choice
    await fight({ side: 1, seed: 43 });
    g.cut();
    await until([g.A, g.B], 'the waiting line', () => MP.wait > 1.5, 20000);
    check('still waiting before 20 s', (await both(g, () => MP.st)).join() === 'play,play');
    const t0 = Date.now();
    await until([g.A, g.B], 'the line counted as lost', () => MP.st === 'lost', 60000);
    check('lost after about 20 s without a word', (await both(g, () => MP.err.why)).join() === 'lost,lost', Math.round((Date.now() - t0) / 1000) + ' s more');
    const before = await g.A.game(() => { mpKeepAI(); return { mp: G.mp, on: MP.on, st: MP.st, human: [human(0), human(1)], saved: saveTo('xb1'), foe: ENTS.filter(e => e.t === 0 && !e.dead).map(e => e.id), bio: G.bio }; });
    check('keep playing: the computer takes the other side, and nothing is saved', JSON.stringify([before.mp, before.on, before.st, before.human, before.saved]) === '[2,0,"",[false,true],false]', before);
    const after = await g.A.game(ids => { for (let i = 0; i < 3600 && !G.over; i++) update(STEP); return { fresh: ENTS.filter(e => e.t === 0 && !e.dead && !ids.includes(e.id)).length, over: G.over }; }, before.foe);
    check('within a minute the computer builds up the hive', after.fresh > 0, after);
    const p0 = await g.A.game(() => { G.spd = 2; SCR = 'pause'; return G.t; }); await sleep(400);
    check('pause works again', (await g.A.game(() => { const t = G.t; SCR = ''; return t; })) - p0 < .1);
    await g.B.game(() => { mpLeave(); });
    check('quit: back to the title', (await g.B.game(() => MODE + MP.st)) === 'title');
    noErrors(g);
    await g.close();

    // the VERTX side played on by the computer
    g = await pairGames(browser);
    await fight({ side: 0, seed: 44 });
    g.emit(0, 'closed', { why: 'lost' });
    await until([g.A], 'the choice', () => MP.st === 'lost', 5000);
    check('a line that is gone for certain asks at once', true);
    const vx = await g.A.game(() => { mpKeepAI(); const ids = ENTS.filter(e => e.t === 1).map(e => e.id), cr = G.h.cr; for (let i = 0; i < 3600 && !G.over; i++) update(STEP); return { fresh: ENTS.filter(e => e.t === 1 && !e.dead && !ids.includes(e.id)).length, cr, now: G.h.cr }; });
    check('within a minute the computer builds up VERTX', vx.fresh > 0, vx);
    await g.close();

    // the winner leaves before the loser's slower line has shown the end
    g = await pairGames(browser, { delay: 400 });
    await fight({ side: 1, seed: 45 });
    await both(g, atTurn, Math.max(...await both(g, () => MP.n)) + 15, String(broodDies));
    await until([g.A], 'the winner\'s end', () => G.over);
    await g.A.game(() => { mpLeave(); });
    await until([g.B], 'the loser\'s end', () => MP.st === 'end');
    check('the loser still sees the defeat', (await g.B.game(() => G.won + MP.how)) === '0', await g.B.game(() => [G.won, MP.how]));
    noErrors(g);
  },

  // a multiplayer battle never touches the saves
  async saves(browser) {
    const g = await pairGames(browser);
    await g.A.game(() => { newMatch({ side: 0, diff: 2, size: 'small', slot: 1, seed: 777 }); for (let i = 0; i < 600; i++) update(STEP); autosave(); saveTo('xb3'); goTitle(); });
    const was = await g.A.game(keys);
    check('there are saves to protect', ['xb1', 'xb3', 'xbA', 'xbC'].every(k => was[k]), Object.keys(was));
    await begin(g, { side: 1, seed: 51 });
    await both(g, atTurn, 40, String(broodDies));
    await g.A.game(() => { autosave(); checkpoint(); bgPause(); window.dispatchEvent(new Event('pagehide')); });
    // 'pagehide' says goodbye to the other player, so this battle goes to the guest
    await until([g.B], 'the end', () => MP.st === 'end');
    await g.A.game(() => { mpLeave(); });
    await begin(g, { side: 1, seed: 52 }).catch(async () => { await both(g, () => { mpLeave(); }); await begin(g, { side: 1, seed: 52 }); });
    await both(g, atTurn, 40, String(broodDies));
    await until([g.A, g.B], 'the end screens', () => MODE === 'victory' || MODE === 'over');
    await both(g, () => { mpLeave(); });
    const now = await g.A.game(keys);
    check('every save is byte for byte the same', JSON.stringify(now) === JSON.stringify(was), Object.keys(now));
    const back = await g.A.game(() => { startLoaded('xbA'); return [MODE, G.seed, G.mp | 0, G.pt, G.diff, human(1)]; });
    check('CONTINUE opens the old battle', JSON.stringify(back) === '["game",777,0,0,2,false]', back);
    noErrors(g);
  },

  // a broken or hostile program at the other end
  async junk(browser) {
    const w = watchWire();
    let g = await pairGames(browser, { tap: w.tap });
    await begin(g, { side: 1, seed: 61 });
    await Promise.all([g.A.game(drive, 1), g.B.game(drive, 2)]);
    const pings = () => Object.entries(w.kinds).reduce((a, [k, n]) => a + (k === 't' ? 0 : n), 0), p0 = pings(), t0 = Date.now();
    await sleep(12000);
    const pace = 20 + (pings() - p0) / (Date.now() - t0) * 1000; // these pages run faster than the clock, so the 20 turns a second are added
    check('the battle sends fewer messages than the relay lets through, 22 a second', pace > 20 && pace < 21.9, pace.toFixed(2));
    const [ep, n] = await g.A.game(() => [MP.ep, MP.n]);
    const bad = ['', '{', 'null', '5', '"t"', '[]', '{}', '{"k":"nope"}', '{"k":"constructor"}', '{"k":"__proto__"}', '{"k":5}', '{"k":"t"}', '{"k":"t","e":1,"n":"x","o":[]}', '{"k":"t","e":1,"n":-5,"o":[]}',
      `{"k":"t","e":${ep},"n":1e9,"o":[]}`, `{"k":"t","e":${ep - 1},"n":${n + 2},"o":[["cmdStop",[],[1]]]}`, `{"k":"t","e":${ep + 5},"n":${n + 2},"o":[]}`, `{"k":"t","e":${ep},"n":${n + 500},"o":7}`,
      '{"k":"st","e":9,"i":0,"n":1,"s":"{}"}', '{"k":"st","e":2,"i":0,"n":1,"s":"not json"}', '{"k":"rd","e":77}', '{"k":"run","e":77}', '{"k":"run","e":1,"d":99}', '{"k":"set","side":0,"size":"big"}', '{"k":"go","d":99}', '{"k":"pr","f":"x"}', '{"k":"po"}', '{"k":"po","t":"x"}',
      '{"k":"c"}', '{"k":"c","s":{"a":1}}', '{"k":"hi"}', '{"k":"hi","v":"v1","n":{}}', JSON.stringify({ k: 'c', s: 'x'.repeat(5000) }), 'x'.repeat(900000)];
    for (const t of bad) g.emit(0, 'msg', t); // to the host
    g.emit(0, 'what', 5); g.emit(0, 'lan', null);
    for (const t of bad.filter(t => !/"k":"(st|go|set|run)"/.test(t))) g.emit(1, 'msg', t); // the guest takes battles and settings from its host
    g.emit(1, 'msg', '{"k":"st","e":1,"i":0,"n":1,"s":"{}"}');
    // thousands of orders at once, orders for the other side's units, and nonsense orders: both PCs judge them alike
    await g.B.game(() => { const foe = Array.from({ length: 900 }, (x, i) => 1000 + i); for (let i = 0; i < 1500; i++) MP.out.push(['cmdStop', [], foe]); MP.out.push(['nope', [], []], 5, null, ['vxBuy', ['marine'], []], ['cmdMove', [NaN, 1e300, 'move'], foe], ['cmdMove', [{}, [], {}], [{}]]); });
    await sleep(200);
    await until([g.A, g.B], 'more battle', n => MP.n > n + 150, 120000, n);
    check('the battle goes on', (await both(g, () => MP.st + MP.syncs)).join() === 'play0,play0', await both(g, () => [MP.st, MP.syncs, MP.err]));
    check('the long chat line was cut', (await g.A.game(() => Math.max(0, ...MP.log.map(l => l.s.length)))) <= 80);
    check('no message is bigger than the relay lets through', w.longest < 256 * 1024, w.longest);
    sameSums(w, 10);

    // the battle the guest takes from its host: what a changed copy of the game could put in it
    const judged = await g.A.game(() => {
      const good = JSON.stringify(mpState()), out = { good: mpStateOK(JSON.parse(good)), parts: Math.ceil(good.length / MPCUT) };
      const bad = {
        nothing: () => null, text: () => 'x', empty: () => ({}), 'no battle': o => { delete o.state.g; }, 'no units': o => { o.state.e = {}; }, 'old save': o => { o.state.v = 1; },
        'huge map': o => { o.state.g.ww = o.state.g.wh = 100000; }, 'another map size': o => { [o.state.g.ww, o.state.g.wh] = MAPSZ.big; }, 'no map size': o => { delete o.state.g.ww; },
        'far too many units': o => { o.state.e = Array.from({ length: 50000 }, () => o.state.e[0]); }, 'a unit nowhere': o => { o.state.e[0].x = null; }, 'a unit that is no object': o => { o.state.e[0] = 5; },
        'a unit with a word for a place': o => { o.state.e[0].y = 'abc'; }, 'units without health': o => { o.state.e[0].h = 'x'; }, 'explored map missing': o => { o.fog = null; }, 'explored map of something else': o => { o.fog = [5, {}]; }, 'random state': o => { o.rs = 'x'; },
      };
      for (const k in bad) { const o = JSON.parse(good), r = bad[k](o); let v; try { v = mpStateOK(r === undefined ? o : r); } catch (e) { v = 'threw ' + e.message; } if (v !== false) out[k] = v; }
      return out;
    });
    check('a battle from the host is checked before it is loaded', JSON.stringify(Object.keys(judged)) === '["good","parts"]' && judged.good === true, judged);
    const huge = await g.A.game(() => { const o = mpState(); o.state.g.ww = o.state.g.wh = 100000; return [MP.ep + 1, JSON.stringify(o)]; });
    const cut = 60000, parts = Math.ceil(huge[1].length / cut);
    for (let i = 0; i < parts; i++) g.emit(1, 'msg', JSON.stringify({ k: 'st', e: huge[0], i, n: parts, t: 0, s: huge[1].substr(i * cut, cut) }));
    await until([g.B], 'the guest to refuse it', () => MP.st === 'lost' && MP.err.why === 'sync', 10000);
    check('a battle on a giant map is refused, and the game goes on', (await g.B.game(() => { mpKeepAI(); const t = G.t; for (let i = 0; i < 60; i++) update(STEP); return WW < 1000 && G.t > t; })));
    noErrors(g);
    await g.close();

    g = await pairGames(browser, { versions: ['v1', 'v2'] });
    await g.A.game(() => { mpHost('code', 1, 'small'); }); await until([g.A], 'the code', () => MP.code);
    await g.B.game(() => { mpJoinCode('K7QM2P'); });
    await until([g.A, g.B], 'the refusal', () => !MP.st && MP.err);
    check('another version of the game is refused', (await both(g, () => MP.err.why)).join() === 'version,version');
    noErrors(g);
  },
};

(async () => {
  const f = SCENES[what];
  if (!f) throw new Error('unknown scenario ' + what + '; one of ' + Object.keys(SCENES).join(', '));
  const browser = await launch();
  await f(browser);
  await browser.close();
  finish();
})().catch(crash);
