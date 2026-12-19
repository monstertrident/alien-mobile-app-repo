// Two copies of one battle, one for each player, must compute exactly the same thing: multiplayer sends only orders.
//   node test/mp_twin.js [seed] [small|medium|big] [minutes]     the usual three: 12 small 25, 21 medium 12, 16 big 10
// The two pages differ on purpose: window size, zoom, camera, graphics options, an open menu, saves at other times.
'use strict';
const { launch, openGame, diff, check, finish, crash } = require('./lib/browser.js');
const [seed, size, minutes] = [+process.argv[2] || 21, process.argv[3] || 'medium', +process.argv[4] || 12];
const BATCH = 60, STEPS = minutes * 3600;

// runs inside the game: n steps, both sides played by the test bots; returns the checksum after every step
function play(from, n, seed) {
  const out = [];
  for (let i = from + 1; i <= from + n && !G.over; i++) {
    if (i % 30 === 0) for (const side of [0, 1]) mpBot(side, .5, mulberry32(seed * 7919 + i * 2 + side));
    mpStep();
    out.push(mpHash());
  }
  if (G.over) window.__end = window.__end || mpDump(); // the page's own clock runs on after the end
  lastTs = 0;
  return out;
}

(async () => {
  const browser = await launch();
  const [A, B] = await Promise.all([openGame(browser, { viewport: { width: 1400, height: 800 } }), openGame(browser, { viewport: { width: 700, height: 900 } })]);

  // page A is the host: it runs the hive's head start, then both load the battle, each as its own side
  const state = await A.game((seed, size) => {
    Math.random = mulberry32(seed); // the same run every time, so a failure can be repeated
    newMatch({ side: 1, diff: 1, size, sync: 1, seed });
    return JSON.stringify(mpState());
  }, seed, size);
  console.log('battle ' + seed + ' ' + size + ', ' + minutes + ' min; start state ' + Math.round(state.length / 1024) + ' KB');
  const load = () => Promise.all([A, B].map((p, i) => p.game((s, side) => {
    const o = JSON.parse(s);
    mpLoad(o.state, side, { fog: o.fog, rs: o.rs });
    G.tp = 1; // the page's own clock stands still; the test makes the steps
    if (side) { OPT.hd = 1; OPT.shake = 1 } else { OPT.hd = 0; OPT.crt = 0; OPT.shake = 0; applyCRT(); SCR = 'pause'; CAM.x = 200; CAM.y = 300; clampCam() }
    return 1;
  }, state, i ? 0 : 1)));
  await load();

  const sides = await Promise.all([A, B].map(p => p.game(() => [G.pt, fogView(), human(0) && human(1) && !vxaOwnsSpace() && !hvOwnsSpace() && !ugVxAI()])));
  check('each page is its own side, and no computer player is left', JSON.stringify(sides) === '[[1,1,true],[0,0,true]]', sides);
  const start = await Promise.all([A, B].map(p => p.game(() => [mpHash(), mpDump()])));
  check('the same battle after loading', start[0][0] === start[1][0] && !diff(start[0][1], start[1][1]).length, diff(start[0][1], start[1][1]));

  const t0 = Date.now();
  let bad = 0, step = 0, over = 0;
  while (step < STEPS && !bad && !over) {
    const [a, b] = await Promise.all([A, B].map(p => p.game(play, step, BATCH, seed)));
    for (let i = 0; i < Math.max(a.length, b.length) && !bad; i++) if (a[i] !== b[i]) bad = step + i + 1;
    over = a.length < BATCH;
    step += a.length;
    // things that happen on one PC only
    if (step % 1500 === 0) await A.game(() => { serialize(); return 1 });
    if (step % 2100 === 0) await B.game(() => { serialize(); SCR = SCR ? '' : 'pause'; return 1 });
    if (step % 18000 === 0) console.log('  ' + step / 3600 + ' min of battle, ' + Math.round((Date.now() - t0) / 1000) + ' s');
  }
  let why = null;
  if (bad) { // again, up to the step before, then one step with everything compared
    await load();
    const look = async () => { const d = await Promise.all([A, B].map(p => p.game(() => mpDump()))); return diff(d[0], d[1], 25); };
    for (let s = 0; s < bad - 1; s += BATCH) await Promise.all([A, B].map(p => p.game(play, s, Math.min(BATCH, bad - 1 - s), seed)));
    const before = await look();
    await Promise.all([A, B].map(p => p.game(play, bad - 1, 1, seed)));
    why = { step: bad, time: (bad / 60).toFixed(1) + ' s', before, after: await look() };
  }
  check('the same battle on both PCs', !bad, why ? '\n' + JSON.stringify(why, null, 1) : step + ' steps');
  if (!bad) {
    const end = await Promise.all([A, B].map(p => p.game(() => window.__end || mpDump())));
    check('every field the same at the end', !diff(end[0], end[1]).length, diff(end[0], end[1]));
    // lost, as each side counts its own
    const st = await Promise.all([A, B].map(p => p.game(() => ({ kills: G.stats.kills, lost: G.stats.lost, over: G.over, won: G.won, t: Math.round(G.t) }))));
    check('a real battle: at least 35 units died on each side', st[0].lost >= 35 && st[1].lost >= 35, st); // (battles are shorter since 4.2: the first flyers come earlier)
    if (st[0].over) check('one side won', st[0].won + st[1].won === 1, st);
  }
  const errs = [...A.errs, ...B.errs];
  check('no errors', !errs.length, errs.slice(0, 5));

  // single player is untouched by the new switches
  const sp = await B.game(() => { SCR = ''; XBT.start(1, 5, 0); const r = [G.mp, human(0), human(1), vxaOwnsSpace(), hvOwnsSpace(), ugVxAI()]; XBT.startH(1, 5, 0); return [...r, G.mp, human(0), human(1), vxaOwnsSpace(), hvOwnsSpace(), ugVxAI()] });
  check('single player keeps its computer opponent', JSON.stringify(sp) === '[0,true,false,true,false,true,0,false,true,false,true,false]', sp);
  await browser.close();
  finish();
})().catch(crash);
