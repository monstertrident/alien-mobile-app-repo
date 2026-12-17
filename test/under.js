// The underhive (v4, DESIGN 2.10 + 2.10b): founding the great mound, digging (queen levels, cost growth, the space limit),
// chambers and defences, vine barriers (VERTX only), burrows as tunnel exits (small brood only), healing x1.5 below, the
// royal guard modes, hivelings (cap, perk, cocoon, jobs, acid burst, they never leave), the egg room and egg carrying,
// VERTX darkness vs brood sight, the view toggle (button, key, controller, minimap, auto-switch, raid alarm), layer
// separation, both AIs (AI vs AI: the hive founds and defends, the VERTX AI raids, the match ends), save/load mid-raid,
// the campaign base snapshot, and the buttons at 320x568 and 568x320.
// usage: node test/under.js [quick]   (quick: skip the long AI match; exit 1 on a failed check; shots in test/shots/under_*.png)
const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
const SHOT = ROOT + '/test/shots/', QUICK = process.argv[2] === 'quick';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++ };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | '))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.addInitScript(() => { const pad = { connected: true, id: 'test pad', buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] };
    window.__pad = pad; window.__padOn = false; Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => window.__padOn ? [pad] : [] }) });
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  const R = (f, a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a || []]);
  const sim = (s, dt) => p.evaluate(([s, dt]) => XBT.sim(s, dt || 1 / 30), [s, dt]);
  const btn = async (act, arg) => (await p.evaluate(() => XBT.btns())).find(x => x.act === act && (arg === undefined || x.arg === arg));
  async function tap(act, arg) {
    const bt = await btn(act, arg); if (!bt) throw new Error('no button ' + act + ' ' + arg);
    const [sx, sy] = await p.evaluate(([x, y]) => XBT.toScreen(x, y), [bt.x + bt.w / 2, bt.y + bt.h / 2]);
    await p.touchscreen.tap(sx, sy); await p.waitForTimeout(90);
  }
  const tapWorldAt = async (wx, wy) => { const [sx, sy] = await p.evaluate(([x, y]) => XBT.world(x, y), [wx, wy]); await p.touchscreen.tap(sx, sy); await p.waitForTimeout(90) };
  const press = async (...bs) => { await R(bs => { for (const i of bs) { window.__pad.buttons[i].pressed = true; window.__pad.buttons[i].value = 1 } }, [bs.slice(0, 1)]); await p.waitForTimeout(70);
    await R(bs => { for (const i of bs) { window.__pad.buttons[i].pressed = true; window.__pad.buttons[i].value = 1 } }, [bs]); await p.waitForTimeout(80);
    await R(bs => { for (const i of bs) { window.__pad.buttons[i].pressed = false; window.__pad.buttons[i].value = 0 } }, [bs]); await p.waitForTimeout(80) };
  async function drawn() {
    await R(() => { window.__T = []; const o = txt; window.__txt0 = o; txt = function (s, x, y) { window.__T.push([String(s), x, y]); return o.apply(this, arguments) } });
    await p.waitForTimeout(140); return R(() => { txt = window.__txt0; return window.__T.slice(-600).map(t => t[0]) })
  }
  // a brood match: VERTX held back, plenty of biomass, the camera on the heart
  const setup = (seed, o) => p.evaluate(([s, o]) => { XBT.start(1, s, 0, o); XBT.run(String(() => { G.vxHold = 1; G.bio = 5000; G.tut = -1; UI.toasts.length = 0; const h = G.heart; centerOn(h.x, h.y + 20) })) }, [seed, o || {}]);
  // ... with the underhive already open (queen level lv), the queen and her royals in the hall, no free hivelings yet
  const founded = async (seed, o, lv) => { await setup(seed, o); return R(lv => { G.lv = lv || 3; ugFound(1); ugFoundDone(1); G.ug.hl = 0; const q = G.queen, hm = ugQueenHome();
    q.x = hm[0]; q.y = hm[1]; q.ord = 'idle'; q.gx = q.x; q.gy = q.y; q.ptx = NaN; for (const e of ENTS) if (e.type === 'royal') { e.x = q.x + rr(-6, 6); e.y = q.y + 3; e.ptx = NaN } return UG.nd }, [lv]) };
  // dig cells (dx, dy from the hall centre) at once
  const dig = list => R(list => { const u = G.ug; for (const [dx, dy] of list) { const i = (u.r0 + 1 + dy) * UG.cw + u.c0 + dx; if (UG.D[i] !== 1) ugDigDone(i) } navEnsure(); return UG.nd }, [list]);
  const box = (x0, y0, x1, y1) => { const l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) l.push([x, y]); return l };

  // ================= 1. founding: the heart becomes the great mound, the queen goes down, 3 hivelings latch off =================
  await setup(101);
  let r = await R(() => { selectOnly([G.heart]); return ugCanFound() }); await p.waitForTimeout(150);
  let fb = await btn('ugfound');
  ok(r === 'QUEEN LEVEL 2 NEEDED' && fb && (fb.fl & 1), 'queen level 1: the heart panel shows UNDER, disabled (' + r + ')');
  await R(() => { G.lv = 2; G.bio = 1000 }); await p.waitForTimeout(150);
  await tap('ugfound');
  r = await R(() => ({ f: G.ug && G.ug.f, bio: G.bio, on: G.ug && G.ug.on }));
  ok(r.f > 29 && r.f <= 30 && Math.round(r.bio) === 850 && !r.on, 'the UNDER button starts the founding: 150 biomass, 30 s (' + Math.round(r.f) + ' s, bio ' + Math.round(r.bio) + ')');
  ok(await R(() => ugCanFound()) === 'THE BROOD IS DIGGING', 'no second founding while digging');
  await sim(30.5);
  r = await R(() => { const h = G.heart; return { on: G.ug.on, gm: h.gm, spr: h.spr, r: h.r, nd: UG.nd, again: ugCanFound(), hl: G.ug.hl } });
  ok(r.on === 1 && r.gm === 1 && r.spr === 'gmound' && r.r === 12, 'after 30 s the heart is the GREAT MOUND (' + r.spr + ', r ' + r.r + ')');
  ok(r.nd === 9, 'a 3x3 hall is dug under it (' + r.nd + ' cells)');
  ok(r.again === 'THE UNDERHIVE IS OPEN', 'one great mound per brood: "' + r.again + '"');
  await sim(16);
  r = await R(() => ({ qy: G.queen.y, under: G.queen.y > UGB, hiv: ENTS.filter(e => !e.dead && e.type === 'hiveling').length, hy: ENTS.filter(e => !e.dead && e.type === 'hiveling').every(e => e.y > UGB) }));
  ok(r.under, 'the queen walked down into the underhive (y ' + Math.round(r.qy) + ')');
  ok(r.hiv === 3 && r.hy, '3 hivelings latched off her, below (' + r.hiv + ')');
  await R(() => { const q = G.queen; centerOn(q.x, q.y); UI.toasts.length = 0 }); await p.waitForTimeout(200); await p.screenshot({ path: SHOT + 'under_founded_p.png' });

  // ================= 2. digging: queen levels by material, cost growth, the space limit, only hivelings dig =================
  await founded(102, {}, 2);
  r = await R(() => { const find = m => { for (let i = 0; i < UG.n; i++) { const x = i % UG.cw, y = (i / UG.cw) | 0; if (x > 0 && y > 0 && x < UG.cw - 1 && y < UG.ch - 1 && UG.M[i] === m && !UG.D[i]) return i } return -1 };
    const o = {}; for (let m = 0; m < 4; m++) o['m' + m] = ugCanDig(find(m)); G.lv = 3; o.clay3 = ugCanDig(find(1)); G.lv = 5; o.stone5 = ugCanDig(find(2)); o.deep5 = ugCanDig(find(3)); G.lv = 7; o.deep7 = ugCanDig(find(3)); G.lv = 2; return o });
  ok(r.m1 === 'CLAY NEEDS QUEEN LEVEL 3' && r.m2 === 'STONE NEEDS QUEEN LEVEL 5' && r.m3 === 'DEEP STONE NEEDS QUEEN LEVEL 7', 'queen level 2: clay, stone and deep stone are refused (' + [r.m1, r.m2, r.m3].join(' / ') + ')');
  ok(!/QUEEN LEVEL/.test(r.m0) && !/QUEEN LEVEL/.test(r.clay3) && !/QUEEN LEVEL/.test(r.stone5) && /QUEEN LEVEL 7/.test(r.deep5) && !/QUEEN LEVEL/.test(r.deep7), 'each material opens at its queen level (dirt 2, clay 3, stone 5, deep 7)');
  r = await R(() => { const u = G.ug, i = (u.r0 + 1) * UG.cw + u.c0 + 2, o = { w: ugCanDig(i), c0: ugDigCost(i), used0: ugUsed(), mat: UG.M[i] }; const b0 = G.bio; ugMark(i, 1); o.paid = b0 - G.bio;
    const j = (u.r0 + 1) * UG.cw + u.c0 + 3; o.c1 = ugDigCost(j); G.lv = 7; o.far = ugCanDig((u.r0 + 1) * UG.cw + u.c0 + 6); G.lv = 2; return o });
  ok(r.w === '' && r.mat === 0 && r.c0 === Math.round(4 * (1 + r.used0 / 30)) && r.paid === r.c0, 'a dirt cell by the hall costs 4 x (1 + dug/30) = ' + r.c0 + ' and is paid when marked');
  ok(r.far === 'DIG NEXT TO THE TUNNELS', 'a cell away from the tunnels is refused ("' + r.far + '")');
  r = await R(() => { G.lv = 7; G.bio = 1e5; const u = G.ug; let n = 0, w = '', cost = []; for (let k = 0; k < 200 && !w; k++) { let best = -1;
      for (let i = 0; i < UG.n; i++) { const e = ugCanDig(i); if (!e) { best = i; break } if (/NO SPACE/.test(e)) { w = e; break } } if (best < 0) break; cost.push(ugDigCost(best)); ugMark(best, 1); n++ }
    return { n, w, used: ugUsed(), sp: ugSpace(), c0: cost[0], c9: cost[cost.length - 1] } });
  ok(r.used === 36 && r.sp === 36 && /NO SPACE LEFT/.test(r.w), 'space is limited: 36 cells dug + marked, then "' + r.w + '"');
  ok(r.c9 > r.c0, 'digging grows dearer with the space used (' + r.c0 + ' -> ' + r.c9 + ')');
  r = await R(() => { const o = { w: ugCanUp('sp'), c: ugUpCost('sp') }; G.heart.prog = 1; ugUpgrade('sp', 1); o.uk = G.ug.uk; return o });
  await sim(21);
  r = await R(() => ({ sp: ugSpace(), lv: G.ug.up.sp, w: ugCanDig(Object.keys(G.ug.mk).map(Number)[0]) }));
  ok(r.sp === 60 && r.lv === 1, 'the great mound SPACE upgrade adds 24 cells (' + r.sp + ')');
  // only hivelings dig: drones next to a marked cell do nothing
  r = await R(() => { for (const k in G.ug.mk) delete G.ug.mk[k]; const u = G.ug, i = (u.r0 + 1) * UG.cw + u.c0 - 2; G.lv = 2; ugMark(i, 1); const x = ugCX(i) + 10, y = ugCY(i);
    for (let k = 0; k < 3; k++) { const d = spawn('drone', x + k, y + 2); d.st = 'idle' } window.__ci = i; return G.ug.mk[i] ? 1 : 0 });
  await sim(8);
  r = await R(() => ({ prog: G.ug.mk[window.__ci] ? G.ug.mk[window.__ci][1] : -1, dug: UG.D[window.__ci] }));
  ok(r.prog === 0 && r.dug === 0, 'drones do not dig (progress ' + r.prog + ')');
  await R(() => { const U = ugHall(); ugHivSpawn(U[0], U[1] + 6, 3) }); await sim(12);
  r = await R(() => ({ dug: UG.D[window.__ci], mk: Object.keys(G.ug.mk).length }));
  ok(r.dug === 1 && r.mk === 0, 'hivelings dig the marked cell (dug ' + r.dug + ')');
  // the DIG mode through the real buttons: tap DIG, tap earth by the tunnels, DONE
  await R(() => { selectOnly([]); const U = ugHall(); centerOn(U[0], U[1] + 10); G.bio = 5000 }); await p.waitForTimeout(150);
  await tap('ugdig'); r = await R(() => UG.m);
  const tc = await R(() => { const u = G.ug, i = (u.r0 + 2) * UG.cw + u.c0 + 2; return [ugCX(i), ugCY(i), i] });
  await tapWorldAt(tc[0], tc[1]);
  let r2 = await R(i => ({ m: UG.m, mk: !!G.ug.mk[i] }), [tc[2]]);
  ok(r === 'dig' && r2.mk, 'DIG button, then a tap on earth by the tunnels marks it (mode ' + r + ')');
  await p.waitForTimeout(100); await p.screenshot({ path: SHOT + 'under_dig_p.png' });
  await tap('ugdone'); ok(await R(() => UG.m) === '', 'DONE leaves the dig mode');

  // ================= 3. chambers and defences =================
  await founded(103, {}, 3);
  await dig(box(-4, -1, 4, 6));
  r = await R(() => { const U = ugHall(); const o = { undug: ugCanBuild('nursery', 20, UGY + UGH - 20), m0: brLarvaMax() };
    const sp = ugSpot('nursery', U[0] + 40, U[1] + 60); o.sp = !!sp; o.ok = ugStartBuild('nursery', sp[0], sp[1]); const n = ENTS.find(e => e.type === 'nursery'); o.site = n && n.prog < 1 && n.y > UGB; window.__n = n; return o });
  ok(r.undug === false, 'chambers need dug space');
  ok(r.ok && r.site, 'a NURSERY site is placed in dug space below');
  await R(() => { const U = ugHall(); ugHivSpawn(U[0], U[1] + 10, 3) }); await sim(14);
  r = await R(() => ({ prog: window.__n.prog, bl: ENTS.filter(e => e.type === 'hiveling' && e.hj === 'bld').length }));
  ok(r.prog > .2, 'hivelings build it (' + Math.round(r.prog * 100) + '% after 14 s, ' + r.bl + ' builders)');
  await R(() => { const n = window.__n; if (n.prog < 1) { n.prog = 1; completeBld(n) } ugScan(1) });
  r = await R(() => ({ m: brLarvaMax(), done: window.__n.prog >= 1 }));
  ok(r.done && r.m === 13, 'a finished nursery adds 3 larva slots (' + r.m + ')');
  // keeping the way open: a solid chamber may not cut the tunnels in two
  await dig([[5, 1], [6, 1], [7, 1], [8, 0], [8, 1], [8, 2], [9, 0], [9, 1], [9, 2], [10, 0], [10, 1], [10, 2]]);
  r = await R(() => { const u = G.ug, cx = (u.c0 + 6) * 16 + 8, cy = UGY + (u.r0 + 2) * 16 + 8, rx = (u.c0 + 9) * 16 + 8; return { corridor: ugKeepsWay(cx, cy, 9), room: ugKeepsWay(rx, cy, 6) } });
  ok(r.corridor === false && r.room === true, 'a chamber that would cut the only tunnel to a room is refused, one inside the room is fine');
  // garden, vent, sump, royal hall
  r = await R(() => { const U = ugHall(), mk = (t, x, y) => { const sp = ugSpot(t, x, y); if (!sp) return null; const b = ugPlace(t, sp[0], sp[1]); b.prog = 1; completeBld(b); return b };
    const g = mk('garden', U[0] - 40, U[1] + 70), v = mk('svent', U[0] + 30, U[1] + 40), s = mk('sump', U[0] - 30, U[1] + 40), h = mk('rhall', U[0], U[1] + 80); ugScan(1);
    window.__v = v; window.__s = s; return { g: !!g, v: !!v, s: !!s, h: !!h, gard: UG.gard, home: ugQueenHome(), hy: h ? h.y : 0 } });
  ok(r.g && r.v && r.s && r.h && r.gard === 1, 'a fungus garden, a spore vent, an acid sump and the royal hall stand below');
  ok(Math.abs(r.home[1] - r.hy) < 20, 'the queen lives by the royal hall now');
  r = await R(() => { for (const e of ENTS) if (e.type === 'drone') e.dead = 1; const b0 = G.bio; ugUpdate(10); return G.bio - b0 });
  ok(Math.abs(r - 5) < .01, 'the garden grows 0.5 biomass a second (' + r.toFixed(2) + ' in 10 s)');
  r = await R(() => { const v = window.__v, m = spawn('marine', v.x + 14, v.y), s = window.__s, m2 = spawn('marine', s.x + 4, s.y + 2), sk = spawn('skitter', s.x - 3, s.y);
    for (const e of [m, m2]) { e.ord = 'hold'; e.stun = 9 } sk.ord = 'hold'; window.__m = [m, m2, sk]; return [m.hp, m2.hp, sk.hp] });
  await sim(3);
  r2 = await R(() => { const [m, m2, sk] = window.__m; return { m: m.dead ? 0 : m.hp, m2: m2.dead ? 0 : m2.hp, sk: sk.hp, sl: m2.slow > 0, vt: window.__v.tgt === m || m.dead } });
  ok(r2.m < r[0], 'the spore vent shoots a marine below (' + Math.round(r[0]) + ' -> ' + Math.round(r2.m) + ')');
  ok(r2.m2 < r[1] && r2.sl, 'the acid sump burns and slows VERTX on foot (' + Math.round(r[1]) + ' -> ' + Math.round(r2.m2) + ')');
  ok(r2.sk >= r[2], 'the sump does not hurt the brood');
  await R(() => { for (const e of window.__m) e.dead = 1 });

  // ================= 4. vine barriers: the brood passes, VERTX must cut or burn them =================
  await founded(104, {}, 3);
  await dig([[2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [7, 1], [8, 0], [8, 1]]);
  r = await R(() => { const u = G.ug, x = (u.c0 + 4) * 16 + 8, y = UGY + (u.r0 + 1) * 16 + 8; const ok0 = ugCanBuild('vine', x, y); const v = spawn('vine', x, y); v.prog = 1; completeBld(v); ugScan(1); navEnsure(); navInvalidate(x - 20, y - 20, x + 20, y + 20); navEnsure();
    window.__vine = v; return { ok0, b0: navBlocked(x, y, 0), b1: navBlocked(x, y, 1) } });
  ok(r.ok0 && !r.b0 && r.b1, 'a vine barrier: blocked for VERTX, open for the brood (brood ' + r.b0 + ', VERTX ' + r.b1 + ')');
  r = await R(() => { const v = window.__vine, U = ugHall(), tx = v.x + 50, ty = v.y; const sk = spawn('skitter', U[0], U[1] + 4), m = spawn('marine', U[0] + 4, U[1] + 6); m.hp = m.mhp = 1e5; m.stun = 0; for (const e of ENTS) if (e.type === 'royal' || e.type === 'queen') { e.x = U[0] - 30; e.y = U[1] + 4; e.stun = 30 }
    navOrder([sk], tx, ty, 'move', 1); navOrder([m], tx, ty, 'move', 1); window.__vm = [sk, m, tx]; return 1 });
  await sim(9);
  r = await R(() => { const [sk, m, tx] = window.__vm, v = window.__vine; return { sk: sk.x, m: m.x, v: v.x } });
  ok(r.sk > r.v + 20 && r.m < r.v, 'a skitter walks through the vine, a marine on a move order stays out (skitter x ' + Math.round(r.sk) + ', marine x ' + Math.round(r.m) + ', vine x ' + Math.round(r.v) + ')');
  r = await R(() => { const v = window.__vine, f = spawn('flamer', 0, UGY + 9), a = spawn('arc', 0, UGY + 9), m = window.__vm[1]; const o = { f: ugHurt(v, 10, f), a: ugHurt(v, 10, a), m: ugHurt(v, 10, m) }; f.dead = 1; a.dead = 1; return o });
  ok(r.f === 20 && r.a === 15 && r.m === 10, 'flamers burn vines x2, arc troopers x1.5 (' + r.f + ', ' + r.a + ', ' + r.m + ')');
  r = await R(() => { const m = window.__vm[1], v = window.__vine; m.ord = 'idle'; m.vx = m.vy = 0; m.tgt = null; m.la = 0; ugLight(); if (!canHit(m, v)) return -1; m.ord = 'attack'; m.tgt = v; m.otg = null; m.brk = null; m.tx = v.x; m.ty = v.y; m.ptx = NaN; m.gx = v.x; m.gy = v.y; return v.hp });
  await sim(6);
  r2 = await R(() => ({ hp: window.__vine.dead ? 0 : window.__vine.hp }));
  ok(r2.hp < r, 'a marine ordered to attack cuts the vine (' + Math.round(r) + ' -> ' + Math.round(r2.hp) + ')');

  // ================= 5. burrows are tunnel exits for small brood only =================
  await founded(105, {}, 3);
  r = await R(() => { const h = G.heart, b1 = spawn('burrow', clamp(h.x + 140, 20, WW - 20), clamp(h.y - 120, 20, WH - 20)), b2 = spawn('burrow', clamp(h.x - 120, 20, WW - 20), clamp(h.y + 90, 20, WH - 20)); b1.prog = b2.prog = 1; completeBld(b1); completeBld(b2); ugScan(1);
    const U = ugHall(), mk = t => spawn(t, b1.x + 6, b1.y + b1.r + 8), sk = mk('skitter'), br = mk('brute'), dr = mk('drone'), ry = mk('royal'), q = G.queen;
    const o = { sk: ugPortal(sk, U[0], U[1] + 10, true)[2], br: ugPortal(br, U[0], U[1] + 10, true)[2], dr: ugPortal(dr, U[0], U[1] + 10, true)[2], ry: ugPortal(ry, U[0], U[1] + 10, true)[2] };
    const qq = spawn('skitter', U[0], U[1] + 6); o.up = ugPortal(qq, b1.x + 10, b1.y + 20, false)[2]; o.qup = ugPortal(q, b1.x + 10, b1.y + 20, false)[2];
    ry.dead = 1; dr.dead = 1; qq.dead = 1; navOrder([sk], U[0] + 4, U[1] + 12, 'move', 1); navOrder([br], U[0] - 4, U[1] + 12, 'move', 1); window.__bt = [sk, br, b1]; return o });
  ok(r.sk === 'b' && r.dr === 'b', 'skitters and drones next to a burrow go down through it');
  ok(r.br === 'm' && r.ry === 'm', 'brutes and royals must walk to the great mound');
  ok(r.up === 'b' && r.qup === 'm', 'coming up: a skitter leaves by the burrow nearest its target, the queen by the mound');
  await sim(1.2); r = await R(() => { const [sk] = window.__bt; return { hid: sk.hid, hidT: sk.hidT, y: sk.y } });
  ok(r.hid && r.hidT > 1, 'the burrow trip takes a moment underground (' + (r.hidT || 0).toFixed(1) + ' s left)');
  await sim(5); r = await R(() => { const [sk, br] = window.__bt; return { sk: sk.y > UGB, br: br.y > UGB, bry: br.y } });
  ok(r.sk, 'the skitter arrived in the underhive');

  // ================= 6. healing below is x1.5 of creep healing =================
  await founded(106, {}, 3);
  r = await R(() => { const h = G.heart, U = ugHall(); const a = spawn('skitter', h.x + 18, h.y + 6), b = spawn('skitter', U[0] + 10, U[1] + 6); a.hp = b.hp = 5; a.ord = b.ord = 'hold'; window.__hl = [a, b]; return onCreep(a.x, a.y) });
  await sim(4);
  r2 = await R(() => { const [a, b] = window.__hl; return [a.hp - 5, b.hp - 5] });
  ok(r && Math.abs(r2[1] / r2[0] - 1.5) < .08, 'a skitter heals ' + r2[0].toFixed(1) + ' on creep, ' + r2[1].toFixed(1) + ' below (x' + (r2[1] / r2[0]).toFixed(2) + ')');
  // the mound feeds the underhive: with it dead, healing below is normal and vents and sumps sleep
  r = await R(() => { const U = ugHall(), b = window.__hl[1]; b.hp = 5; const v = ugPlace('svent', ...ugSpot('svent', U[0] + 20, U[1] + 20)); v.prog = 1; completeBld(v);
    const m = spawn('marine', v.x + 10, v.y); m.hp = m.mhp = 1e5; m.ord = 'hold'; m.stun = 99; G.heart.hp = 0; G.heart.dead = 1; window.__vm = m; window.__vd = 0; window.__vv = v; const oh = hurt; window.__oh = oh; hurt = function (t, a, src) { if (src === window.__vv) window.__vd += a; return oh.apply(this, arguments) }; return 1 });
  await sim(4);
  r2 = await R(() => { const b = window.__hl[1], m = window.__vm; const o = { heal: b.hp - 5, hit: window.__vd }; hurt = window.__oh; m.dead = 1; return o });
  ok(Math.abs(r2.heal / 4 - 1) < .1 && r2.hit === 0, 'mound dead: healing below drops to x1 (' + r2.heal.toFixed(1) + ' in 4 s) and the spore vent sleeps (' + r2.hit + ' dmg)');

  // ================= 7. royal guard modes: button, key T, controller LT+LB =================
  await founded(107, {}, 3);
  await R(() => { selectOnly(ENTS.filter(e => e.type === 'royal')); G.ugRm = 0 }); await p.waitForTimeout(150);
  await tap('ugguard'); const m1 = await R(() => G.ugRm);
  await p.keyboard.press('KeyT'); await p.waitForTimeout(80); const m2 = await R(() => G.ugRm);
  await R(() => { window.__padOn = true; PAD.fk = ''; PAD.b = [] }); await p.waitForTimeout(80);
  await press(6, 4); const m3 = await R(() => G.ugRm); await R(() => { window.__padOn = false; PAD.fk = '' });
  ok(m1 === 1 && m2 === 0 && m3 === 1, 'GUARD button, key T and controller LT+LB toggle QUEEN / GATE (' + [m1, m2, m3].join(' ') + ')');
  await R(() => { const q = G.queen, hm = ugQueenHome(); q.x = hm[0] + 40; q.y = hm[1] + 30; if (!ugDugAt(q.x, q.y)) { q.x = hm[0]; q.y = hm[1] } }); await sim(10);
  r = await R(() => { const U = ugHall(), a = ugAnchor(); return { a: !!a, d: Math.max(...ENTS.filter(e => e.type === 'royal' && !e.dead).map(e => Math.hypot(e.x - U[0], e.y - U[1] - 8))) } });
  ok(r.a && r.d < 46, 'GUARD GATE: the royals hold the hall under the mound (farthest ' + Math.round(r.d) + ' px)');
  await R(() => ugSetGuard(0, 1)); await sim(10);
  r = await R(() => { const q = G.queen; return Math.max(...ENTS.filter(e => e.type === 'royal' && !e.dead).map(e => Math.hypot(e.x - q.x, e.y - q.y))) });
  ok(r < 70, 'GUARD QUEEN: they stay by the queen (' + Math.round(r) + ' px)');

  // ================= 8. hivelings: cap, perk, cocoon, jobs, acid burst, they never leave =================
  await founded(108, {}, 3);
  r = await R(() => { const o = { c: ugHivCap() }; G.lv = QMAX; o.top = ugHivCap(); G.lv = 3; return o });
  await founded(108, { perks: { 0: { hivel: 1 } } }, 3);
  r2 = await R(() => { const o = { c: ugHivCap() }; G.lv = QMAX; o.top = ugHivCap(); G.lv = 3; return o });
  ok(r.c === 5 && r.top === 6 && r2.c === 6 && r2.top === 7, 'hiveling cap 5, +1 at the top queen level, +1 from the perk: max 7 (' + [r.c, r.top, r2.c, r2.top].join(' ') + ')');
  r = await R(() => { const d = ENTS.find(e => e.type === 'drone'), o = { up: ugCanCocoon(d), sup0: supUsed() }; const U = ugHall(); d.x = U[0] + 10; d.y = U[1] + 8; d.st = 'idle'; G.lv = 1; o.lv1 = ugCanCocoon(d); G.lv = 3; window.__d = d; selectOnly([d]); return o });
  await p.waitForTimeout(150);
  ok(r.up === 'BRING THE DRONE INTO THE UNDERHIVE' && r.lv1 === 'QUEEN LEVEL 2 NEEDED', 'cocooning needs the drone below and queen level 2');
  r = await R(() => G.bio); await tap('ughiv');
  r2 = await R(() => ({ t: window.__d.type, into: window.__d.into, tm: window.__d.tm, bio: G.bio }));
  ok(r2.t === 'cocoon' && r2.into === 'hiveling' && Math.round(r - r2.bio) === 60 && Math.round(r2.tm) === 20, 'HIVEL: the drone spins a hiveling cocoon (60 biomass, 20 s)');
  await sim(21); r = await R(() => ({ n: ENTS.filter(e => !e.dead && e.type === 'hiveling').length, sup: supUsed() }));
  ok(r.n === 1, 'a hiveling hatched from it (' + r.n + ')');
  r = await R(() => { const U = ugHall(); ugHivSpawn(U[0], U[1] + 8, ugHivCap() - ugHivN()); const d = spawn('drone', U[0] + 6, U[1] + 10); return ugCanCocoon(d) });
  ok(/HIVELINGS AT MAX \(6\)/.test(r), 'at the cap a drone may not cocoon ("' + r + '")');
  r = await R(() => { const h = ENTS.find(e => e.type === 'hiveling'); return [DEF.hiveling.hp, h.mhp, DEF.hiveling.sup] });
  ok(r[0] === 20 && r[2] === 0, 'hivelings: 20 hp, no supply');
  // they cannot leave: an order up is refused, one put on the surface goes back
  r = await R(() => { const h = ENTS.find(e => !e.dead && e.type === 'hiveling'), H = G.heart; navOrder([h], H.x + 20, H.y + 30, 'move', 1); window.__h = h; return 1 });
  await sim(4); r = await R(() => window.__h.y > UGB);
  await R(() => { const h = window.__h, H = G.heart; h.x = H.x + 20; h.y = H.y + 30 }); await sim(.2);
  r2 = await R(() => window.__h.y > UGB);
  ok(r && r2, 'hivelings never leave the underhive (ordered up: stays; put up top: back below)');
  // defend: a marine near the queen, lit, draws the hivelings
  r = await R(() => { const q = G.queen, m = spawn('marine', q.x + 16, q.y); m.ord = 'hold'; m.stun = 9; m.hp = m.mhp = 5000; window.__dm = m; return 1 });
  await sim(1.5); r = await R(() => ENTS.filter(e => !e.dead && e.type === 'hiveling' && e.hj === 'def').length);
  ok(r >= 3, 'VERTX by the queen: the hivelings defend her (' + r + ' fighting)');
  // acid burst on death: VERTX only
  r = await R(() => { const h = ENTS.find(e => !e.dead && e.type === 'hiveling'), m = window.__dm; for (const e of ENTS) if (e.type === 'hiveling' && e !== h) e.dead = 1; m.dead = 1;
    const m2 = spawn('marine', h.x + 10, h.y), sk = spawn('skitter', h.x - 8, h.y); m2.ord = 'hold'; m2.stun = 9; sk.ord = 'hold'; window.__ab = [m2, sk]; killE(h, null); return { ac: G.ug.ac.length, m: m2.hp, sk: sk.hp } });
  await sim(3); r2 = await R(() => { const [m, sk] = window.__ab; return { m: m.hp, sk: sk.hp, ac: G.ug.ac.length } });
  ok(r.ac === 1 && r2.m < r.m - 10 && r2.sk >= r.sk, 'a dying hiveling bursts into acid: VERTX burn (' + Math.round(r.m) + ' -> ' + Math.round(r2.m) + '), the brood does not');
  await sim(2); ok(await R(() => G.ug.ac.length) === 0, 'the acid pool is gone after 4 s');

  // ================= 9. the egg room: tidy rows, faster hatching, other brood helps carry =================
  await founded(109, {}, 3);
  await dig(box(-3, 2, 3, 6));
  await R(() => { selectOnly([]); const U = ugHall(); centerOn(U[0], U[1] + 50) }); await p.waitForTimeout(150);
  await tap('ugegg'); r = await R(() => UG.m);
  const ec = await R(() => { const u = G.ug; return [(u.c0 - 2) * 16 + 8, UGY + (u.r0 + 5) * 16 + 8] });
  await tapWorldAt(ec[0], ec[1]);
  r2 = await R(() => ({ er: G.ug.er, slots: ugSlots().length }));
  ok(r === 'egg' && r2.er && r2.slots >= 12, 'EGGRM, then a tap: an egg room with ' + r2.slots + ' spots (' + JSON.stringify(r2.er) + ')');
  await tap('ugdone');
  r = await R(() => { const U = ugHall(); ugHivSpawn(U[0], U[1] + 6, 3); const out = []; for (let k = 0; k < 5; k++) { const e = spawn('egg', U[0] + 20 + k * 4, U[1] + 44); e.tm = 60; out.push(e) } window.__eg = out; return out.length });
  await sim(25);
  r = await R(() => { const L = window.__eg, S = ugSlots(); return { placed: L.filter(e => ugEggPlaced(e)).length, rows: L.every(e => Math.round(e.x) % 6 === 0 && Math.round(e.y - UGY) % 6 === 0), tm: L.map(e => e.tm) } });
  ok(r.placed === 5 && r.rows, 'hivelings carried all 5 eggs into the egg room, in rows on the 6 px lattice (' + r.placed + ')');
  r = await R(() => { const L = window.__eg, U = ugHall(), e = spawn('egg', U[0] + 30, U[1] + 44); e.tm = 60; const a = L[0].tm, b = e.tm; for (const h of ENTS) if (h.type === 'hiveling') h.dead = 1; ugUpdate(.01); XBT.sim(2); return { a: a - L[0].tm, b: b - e.tm } });
  ok(Math.abs(r.a / r.b - 1.1) < .03, 'eggs in the egg room hatch 10% faster (' + r.a.toFixed(2) + ' vs ' + r.b.toFixed(2) + ' s in 2 s)');
  // no hivelings: an idle drone below carries an egg; royals and larvae do not
  r = await R(() => { const U = ugHall(); const d = spawn('drone', U[0] - 10, U[1] + 10); d.st = 'idle'; const ry = ENTS.find(e => e.type === 'royal'), l = spawn('larva', U[0] - 10, U[1] + 12); const e = spawn('egg', U[0] + 28, U[1] + 40); e.tm = 60; window.__ce = [d, e, ry, l]; return 1 });
  await sim(14);
  r = await R(() => { const [d, e, ry, l] = window.__ce; return { placed: ugEggPlaced(e), dst: d.st, other: !!(d.ec && d.ec !== e), ry: !!ry.ec, l: !!l.ec } });
  ok(r.placed && (r.dst !== 'ugc' || r.other) && !r.ry && !r.l, 'with no free hivelings an idle drone carries the egg in, royals and larvae do not (' + JSON.stringify(r) + ')');
  await R(() => { const U = ugHall(); centerOn(U[0], U[1] + 50); UI.toasts.length = 0 }); await p.waitForTimeout(150); await p.screenshot({ path: SHOT + 'under_eggroom_p.png' });

  // ================= 10. VERTX see only their lights; the brood sees everything below =================
  await p.evaluate(() => XBT.startH(1, 110, 0));
  r = await R(() => { G.vxHold = 1; for (const e of ENTS) if (e.t === 0 && !e.d.bld && e.type !== 'queen' && e.type !== 'royal') e.dead = 1; G.lv = Math.max(G.lv, 3); if (!ugOn()) { ugFound(1); ugFoundDone(1) } G.ug.hl = 0;
    const U = ugHall(); for (let dx = -6; dx <= 6; dx++)for (let dy = 0; dy <= 2; dy++) { const i = (G.ug.r0 + 1 + dy) * UG.cw + G.ug.c0 + dx; if (UG.D[i] !== 1) ugDigDone(i) }
    const sk = spawn('skitter', U[0] + 80, U[1] + 16), m = spawn('marine', U[0] - 70, U[1] + 16); sk.ord = 'hold'; m.ord = 'hold'; m.face = -1; m.la = Math.PI; sk.vxHold = 1; window.__dk = [sk, m]; ugLight(); return 1 });
  r = await R(() => { const [sk, m] = window.__dk; return { see: fogVisE(1, sk), hit: canHit(m, sk), brood: fogVisE(0, m) } });
  ok(!r.see && !r.hit, 'a skitter in the dark: VERTX cannot see or shoot it');
  ok(r.brood, 'the brood sees a marine anywhere below, far from any brood unit');
  r = await R(() => { const [sk, m] = window.__dk; m.x = sk.x - 12; m.y = sk.y; m.la = 0; ugLight(); return { see: fogVisE(1, sk), hit: canHit(m, sk) } });
  ok(r.see && r.hit, 'in a marine light it is seen and can be shot');
  r = await R(() => { const [sk, m] = window.__dk, cnt = () => { let n = 0; for (const v of UG.L) if (v > .25) n++; return n }; m.x = ugHall()[0]; m.y = ugHall()[1] + 16; m.la = 0; ugLight(); const a = cnt(); m.type = 'flamer'; ugLight(); const b = cnt(); m.type = 'marine'; return { a, b } });
  ok(r.b > r.a, 'a flamer lights more of the tunnels than a marine (' + r.a + ' vs ' + r.b + ' light cells)');
  await R(() => { G.ug.vk = 1; const [sk, m] = window.__dk; m.x = sk.x - 30; centerOn(m.x, m.y); UI.toasts.length = 0 }); await sim(.4); await p.waitForTimeout(250);
  r = await R(() => ({ dk: !!UG.dk, fv: fogView(), view: ugIsView() }));
  ok(r.dk && r.fv === 1 && r.view, 'the VERTX view below is covered by the darkness layer');
  await p.screenshot({ path: SHOT + 'under_vertx_dark_p.png' });

  // ================= 11. the view toggle: button, key, controller, minimap, auto-switch, raid alarm =================
  await founded(111, {}, 3);
  await R(() => { selectOnly([]); centerOn(G.heart.x, G.heart.y) }); await p.waitForTimeout(150);
  const vb = await btn('ugview'); r = await R(() => ugIsView());
  await tap('ugview'); r2 = await R(() => ugIsView());
  ok(vb && !r && r2, 'the DOWN button takes the view into the underhive');
  let T = await drawn(); ok(T.includes('UNDER') && T.includes('UP'), 'the minimap shows the underhive (UNDER) and the button now says UP');
  await p.keyboard.press('KeyU'); await p.waitForTimeout(80); const k1 = await R(() => ugIsView());
  await R(() => { window.__padOn = true; PAD.fk = ''; PAD.b = [] }); await p.waitForTimeout(80); await press(6, 5); const k2 = await R(() => ugIsView()); await R(() => { window.__padOn = false });
  ok(k1 === false && k2 === true, 'key U goes up, controller LT+RB goes down again');
  r = await R(() => { const U = ugHall(); const vw = L.viewR / ZM.z, cy = CAM.y + (L.viewT + L.viewB) / 2 / ZM.z; return { cy, top: UGY, bot: UGY + UGH } });
  ok(r.cy > r.top && r.cy < r.bot, 'the camera is held inside the underhive band');
  r = await R(() => { selectOnly([G.heart]); const a = ugIsView(); selectOnly([G.queen]); return [a, ugIsView()] });
  ok(r[0] === false && r[1] === true, 'selecting something on the other layer switches the view');
  await R(() => { centerOn(G.heart.x, G.heart.y); const U = ugHall(); const m = spawn('marine', U[0] + 20, U[1] + 10); m.ord = 'hold'; ugScan(1) }); await p.waitForTimeout(120);
  T = await drawn(); ok(T.some(s => /^RAID \d/.test(s)), 'VERTX below: the view button shows RAID from up top');

  // ================= 12. layer separation =================
  r = await R(() => { const U = ugHall(), m = ENTS.find(e => e.type === 'marine' && !e.dead), sk = spawn('skitter', m.x, WH - 4); const o = { hit: canHit(m, sk) || canHit(sk, m) };
    const h0 = m.hp; blast(m.x, WH - 4, 400, 50, 0, sk); o.blast = m.hp === h0; o.orb = vxOrb('strike', U[0], U[1]); o.fog = ugSees(1, U[0] + 100, U[1] + 40);
    const g = spawn('skitter', 30, WH - 6); o.sees = fogSees(1, 30, UGY + 6); o.ft = findTarget(sk, 400) === m; return o });
  ok(!r.hit && r.blast && !r.ft, 'no targeting or splash across the layers');
  ok(r.orb === false, 'no orbital strikes into the underhive');
  ok(!r.fog && !r.sees, 'VERTX up top see nothing below');
  r = await R(() => { const L = []; for (const e of ENTS) if (!e.dead && e.d.bld && e.y < UGB && e.y > WH) L.push(e.type); return L });
  ok(!r.length, 'nothing stands in the rock between the layers');

  // ================= 12b. win rules: VERTX must reach the queen below; a dead mound regrows only from under it =================
  await founded(116, {}, 4); await dig(box(-3, 2, 3, 6));
  r = await R(() => { const U = ugHall(), sp = ugSpot('rhall', U[0], U[1] + 80), b = ugPlace('rhall', sp[0], sp[1]); b.prog = 1; completeBld(b); ugScan(1);
    const q = G.queen, hm = ugQueenHome(); q.x = hm[0]; q.y = hm[1]; q.ptx = NaN; const h = G.heart; h.hp = 0; h.dead = 1; matchCheck(); const o = { over1: G.over | 0 };
    o.w = brCanRegrow(); o.home = hm; q.x = U[0]; q.y = U[1] + 4; o.w2 = brCanRegrow(); o.ok = brRegrowHeart(undefined, undefined, 1); const g = G.heart;
    o.at = g && !g.dead && Math.abs(g.x - G.ug.hx) < 2 && Math.abs(g.y - G.ug.hy) < 2 && g.rg === 1;
    g.dead = 1; g.hp = 0; matchCheck(); o.over2 = G.over | 0; q.hp = 0; q.dead = 1; matchCheck(); o.over3 = G.over | 0; o.won = G.won; return o });
  ok(r.over1 === 0, 'the mound falls but the queen lives below: the match goes on');
  ok(r.w === 'THE QUEEN MUST STAND UNDER THE MOUND' && r.w2 === '' && r.ok && r.at, 'a new mound grows only when the queen stands under it, and it grows on the old spot (' + r.w + ')');
  ok(r.over2 === 0 && r.over3 === 1 && r.won === 0, 'mound and queen both dead: VERTX win');
  await p.evaluate(() => { XBT.start(1, 117, 0) });

  // ================= 13. save and load in the middle of a raid; an old save without an underhive =================
  await founded(113, {}, 4);
  await dig(box(-3, 2, 3, 5));
  r = await R(() => { const U = ugHall(); ugHivSpawn(U[0], U[1] + 6, 4); const v = ugPlace('vine', ...ugSpot('vine', U[0] + 20, U[1] + 40)); v.prog = 1; completeBld(v); ugSetRoom(G.ug.c0 - 2, G.ug.r0 + 4, G.ug.c0 - 1, G.ug.r0 + 5, 1);
    for (let k = 0; k < 3; k++) { const m = spawn('marine', U[0] + k * 4, U[1] + 4); navOrder([m], G.queen.x, G.queen.y, 'amove', 1) } ugMark((G.ug.r0 + 1) * UG.cw + G.ug.c0 + 4, 1); G.ugRm = 1; return { dg: G.ug.dg, nd: UG.nd } });
  await sim(1);
  const pre = await R(() => ({ dg: G.ug.dg, nd: UG.nd, hiv: ENTS.filter(e => !e.dead && e.type === 'hiveling').length, mar: ENTS.filter(e => !e.dead && e.type === 'marine' && e.y > UGB).length, er: JSON.stringify(G.ug.er), mk: Object.keys(G.ug.mk).length, rm: G.ugRm, vine: countType('vine', 0) }));
  await p.evaluate(() => XBT.save('xbu')); await p.evaluate(() => XBT.start(1, 5, 0)); await p.evaluate(() => XBT.load('xbu'));
  const post = await R(() => ({ dg: G.ug.dg, nd: UG.nd, hiv: ENTS.filter(e => !e.dead && e.type === 'hiveling').length, mar: ENTS.filter(e => !e.dead && e.type === 'marine' && e.y > UGB).length, er: JSON.stringify(G.ug.er), mk: Object.keys(G.ug.mk).length, rm: G.ugRm, vine: countType('vine', 0),
    nav: !navBlocked(ugHall()[0], ugHall()[1] + 4, 0) && navBlocked(ugHall()[0], UGY + UGH - 8, 0) }));
  ok(pre.dg === post.dg && pre.nd === post.nd && post.nav, 'the dug layout and the path grid come back after a load (' + post.nd + ' cells)');
  ok(pre.hiv === post.hiv && pre.mar === post.mar && pre.er === post.er && pre.mk === post.mk && pre.rm === post.rm && pre.vine === post.vine, 'hivelings, VERTX below, the egg room, dig marks, the guard mode and the vine all load (' + JSON.stringify(Object.assign({}, pre, { dg: 0 })) + ' / ' + JSON.stringify(Object.assign({}, post, { dg: 0 })) + ')');
  await sim(4); ok(!errs.length, 'the raid plays on after the load');
  await p.evaluate(() => XBT.start(1, 6, 0)); r = await R(() => { delete G.ug; delete G.ugRm; return 1 }); await p.evaluate(() => XBT.save('xbo')); await p.evaluate(() => XBT.load('xbo')); await sim(2);
  r = await R(() => ({ on: ugOn(), view: ugIsView() })); ok(!r.on && !r.view && !errs.length, 'an old save without an underhive loads and plays');

  // ================= 14. campaign: the dug layout and chambers are part of the base snapshot =================
  await founded(114, {}, 4);
  await dig(box(-3, 2, 3, 5));
  r = await R(() => { const U = ugHall(); for (const t of ['nursery', 'svent', 'garden']) { const sp = ugSpot(t, U[0], U[1] + 50); const b = ugPlace(t, sp[0], sp[1]); b.prog = 1; completeBld(b) } G.ug.up.sp = 1; ugGateAct(1); UG.gate.prog = 1;
    const base = cmpSnapBase(0); window.__base = base; return { has: !!base.ug, dg: G.ug.dg, n: base.ug && base.ug.b.length } });
  ok(r.has && r.n === 3, 'cmpSnapBase(0) holds the underhive with its 3 chambers');
  const dg0 = r.dg;
  await p.evaluate(() => XBT.start(1, 114, 0)); r = await R(() => { G.vxHold = 1; cmpRestore(0, window.__base); return { on: ugOn(), dg: G.ug && G.ug.dg, ch: ['nursery', 'svent', 'garden'].map(t => countType(t, 0)).join(''), sp: G.ug && G.ug.up.sp, gate: !!UG.gate, q: G.queen.y > UGB, hv: ugHivN() } });
  ok(r.on && r.dg === dg0 && r.ch === '111' && r.sp === 1 && r.gate && r.q && r.hv >= 3, 'cmpRestore rebuilds it: layout, chambers, upgrades, gate, the queen below, hivelings (' + JSON.stringify(r) + ')');
  r = await R(() => { const L = []; let n = 0; for (const e of ENTS) if (!e.dead && e.d.ug) { n++; if (!ugDugAt(e.x, e.y)) L.push(e.type) } return { n, bad: L } });
  ok(r.n === 3 && !r.bad.length, 'restored chambers stand in dug space');
  // the WORLD VIEW (2.13) shows a restored base with time frozen: the view toggle and the underhive art need no ticks
  r = await R(() => { SCR = 'pause'; window.__gt = G.t; window.__dg = 0; const o = ugDrawGround; window.__dg0 = o; ugDrawGround = function () { window.__dg++; return o.apply(this, arguments) };
    const a = ugToggleView(); return { a, v: ugIsView() } });
  await p.waitForTimeout(200);
  r = Object.assign(r, await R(() => { const o = { dg: window.__dg, t: G.t === window.__gt }; ugToggleView(); o.back = !ugIsView(); ugDrawGround = window.__dg0; SCR = ''; return o }));
  ok(r.a && r.v && r.dg > 0 && r.t && r.back && !errs.length, 'with time frozen the view toggle goes down and back and the underhive draws (' + JSON.stringify(r) + ')');

  // ================= 15. the panel fits 320x568 and 568x320 =================
  for (const [w, h, n] of [[320, 568, 'se'], [568, 320, 'land']]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250);
    await founded(115, {}, 4); await dig(box(-3, 2, 3, 4));
    const fit = async lab => { const v = await p.evaluate(() => XBT.view()), bs = (await p.evaluate(() => XBT.btns())).filter(x => x.y >= v.L.panelY - 2 || /^ug/.test(x.act));
      const out = bs.filter(x => x.x < 0 || x.y < 0 || x.x + x.w > v.W || x.y + x.h > v.H); let ov = 0;
      for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], c = bs[j]; if (a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h) ov++ }
      ok(bs.length >= 3 && !out.length && !ov, lab + ' ' + n + ': ' + bs.length + ' buttons inside ' + v.W + 'x' + v.H + ', none overlap (min width ' + Math.min(...bs.map(x => x.w)) + ')') };
    await R(() => { selectOnly([]); const U = ugHall(); centerOn(U[0], U[1] + 20) }); await p.waitForTimeout(200); await fit('underground panel'); await p.screenshot({ path: SHOT + 'under_panel_' + n + '.png' });
    await R(() => { selectOnly([G.heart]) }); await p.waitForTimeout(200); await fit('great mound panel'); await p.screenshot({ path: SHOT + 'under_mound_' + n + '.png' });
    await R(() => { const U = ugHall(); ugHivSpawn(U[0], U[1] + 6, 3); selectOnly(ENTS.filter(e => e.type === 'hiveling')) }); await p.waitForTimeout(200); await fit('hiveling jobs');
    await R(() => { selectOnly([]); doAct('ugbm') }); await p.waitForTimeout(200); await fit('chamber menu'); await R(() => { UI.menu = '' });
    await R(() => { doAct('ugdig') }); await p.waitForTimeout(200); await fit('dig mode'); await R(() => doAct('ugdone'));
  }
  await p.setViewportSize({ width: 390, height: 844 });

  // ================= 16. screenshots: a living nest (portrait, landscape, HD zoom), both sides =================
  const nest = async (seed, side) => { if (side) await p.evaluate(s => XBT.startH(1, s, 0), seed); else await setup(seed);
    return R(() => { G.vxHold = 1; G.lv = Math.max(G.lv, 5); G.bio = 9000; if (!ugOn()) { ugFound(1); ugFoundDone(1) } G.ug.hl = 0; const u = G.ug;
      for (let k = 0; k < 400 && ugUsed() < 70; k++) { const c = ugHiveCell(); if (c < 0) break; ugDigDone(c); if (ugUsed() >= ugSpace()) u.up.sp++ } const U = ugHall();
      for (const t of ['rhall', 'nursery', 'garden', 'svent', 'vine', 'sump', 'garden']) { const sp = t === 'vine' ? ugVineSpot() : ugSpot(t, U[0] + rr(-40, 40), U[1] + 60); if (sp) { const b = ugPlace(t, sp[0], sp[1]); if (b) { b.prog = 1; completeBld(b) } } }
      ugScan(1); const hm = ugQueenHome(), q = G.queen; q.x = hm[0]; q.y = hm[1]; q.ord = 'idle'; ugHivSpawn(U[0], U[1] + 8, 5); for (let k = 0; k < 4; k++) spawn('skitter', U[0] + rr(-30, 30), U[1] + rr(10, 40));
      for (let k = 0; k < 4; k++) spawn('larva', hm[0] + rr(-20, 20), hm[1] + rr(-8, 8)); const r = u.er || ugSetRoom(u.c0 - 2, u.r0 + 3, u.c0 + 1, u.r0 + 5, 1); for (let k = 0; k < 8; k++) { const e = spawn('egg', U[0] + rr(-20, 20), U[1] + rr(8, 20)); e.tm = 99 }
      ugGateAct(1); if (UG.gate) UG.gate.prog = 1; G.ug.vk = 1; return UG.nd }) };
  const raid = () => R(() => { const U = ugHall(); for (const t of ['marine', 'flamer', 'arc', 'marine', 'mech', 'sniper']) { const m = spawn(t, U[0] + rr(-10, 10), U[1] + rr(0, 8)); navOrder([m], G.queen.x, G.queen.y, 'amove', 1) } });
  for (const [w, h, tag] of [[390, 844, 'p'], [844, 390, 'l']]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(200);
    await nest(116, 0); await sim(8);
    await R(() => { selectOnly([]); const q = G.queen; centerOn(q.x, q.y - 30); UI.toasts.length = 0; ZM.hd = 0 }); await p.waitForTimeout(250); await p.screenshot({ path: SHOT + 'under_nest_brood_' + tag + '.png' });
    await raid(); await sim(3); await R(() => { const q = G.queen; centerOn(q.x, q.y - 40); UI.toasts.length = 0 }); await p.waitForTimeout(250); await p.screenshot({ path: SHOT + 'under_raid_brood_' + tag + '.png' });
    await nest(116, 1); await raid(); await sim(3);
    await R(() => { const L = ENTS.filter(e => !e.dead && e.t === 1 && e.y > UGB), c = centroid(L); centerOn(c[0], c[1]); UI.toasts.length = 0 }); await p.waitForTimeout(250); await p.screenshot({ path: SHOT + 'under_raid_vertx_' + tag + '.png' });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await nest(117, 0); await R(() => { selectOnly([]); const q = G.queen; centerOn(q.x, q.y - 20); UI.toasts.length = 0; OPT.hd = 1; zoomStep(1); zoomStep(1); zoomStep(1) });
  for (let k = 0; k < 40 && !(await R(() => UG.hdOK)); k++) await p.waitForTimeout(100);
  ok(await R(() => UG.hdOK === 1), 'the HD underhive layer is painted (in slices)');
  await p.waitForTimeout(300); await p.screenshot({ path: SHOT + 'under_nest_hd_p.png' }); await R(() => { zoomReset && zoomReset() });

  // ================= 17. the AIs: the hive founds and furnishes, the VERTX AI raids, the match ends =================
  if (!QUICK) {
    await p.evaluate(() => { XBT.startH(1, 23, 2); XBT.run('()=>{G.vxd=1}') });
    let st, maxDown = 0, info = null;
    for (let i = 0; i < 45 * 4; i++) { st = await sim(15); const d = await R(() => ENTS.filter(e => !e.dead && e.t === 1 && e.y > UGB).length); maxDown = Math.max(maxDown, d);
      if (i === 40) info = await R(() => ({ on: ugOn(), nd: UG.nd, ch: ENTS.filter(e => !e.dead && e.d.ug).length, hv: ugHivN(), gate: !!UG.gate, er: !!(G.ug && G.ug.er), q: G.queen && G.queen.y > UGB }));
      if (st.over) break }
    ok(info && info.on && info.nd > 20 && info.ch >= 4 && info.hv >= 3 && info.q, 'hive AI after 10 min: underhive open, ' + (info && info.nd) + ' cells, ' + (info && info.ch) + ' chambers, ' + (info && info.hv) + ' hivelings, the queen below, egg room ' + (info && info.er));
    ok(maxDown >= 4, 'the VERTX AI raided the underhive (' + maxDown + ' troops below at once)');
    ok(st.over === 1, 'the AI match ended (' + (st.over ? (st.won ? 'VERTX' : 'BROOD') + ' won' : 'still running') + ' at ' + st.clock + ' s)');
  }

  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 4).join(' || ') : ''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
