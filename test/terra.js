// TERRA test: trees and rocks as obstacles, BROOD OVERGROW, VERTX DEMOLISH, regrowth, fungus, saves, costs.
// The orders go through the real buttons, keys and taps. Run: node test/terra.js (after python3 build.py)
const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++ };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  const run = (f, ...a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a]);
  const btn = async (act, arg) => { const bt = (await p.evaluate(() => XBT.btns())).find(x => x.act === act && (arg === undefined || x.arg === arg)); return bt || null };
  const press = async (act, arg) => { const bt = await btn(act, arg); if (!bt) return false; const c = await p.evaluate(([x, y]) => XBT.toScreen(x, y), [bt.x + bt.w / 2, bt.y + bt.h / 2]); await p.mouse.click(c[0], c[1]); await p.waitForTimeout(60); return true };
  const tapW = async (x, y) => { const c = await p.evaluate(([x, y]) => XBT.world(x, y), [x, y]); await p.mouse.click(c[0], c[1]); await p.waitForTimeout(60) };
  const frame = () => p.waitForTimeout(80);

  // ---------------- generation: looks, density, clear zones ----------------
  const gen = await run(() => { const r = {}; for (const lk of ['rock', 'jungle', 'ice', 'desert', 'ash', 'ocean']) { XBT.start(1, 4242, 0, { look: lk }); const o = MAP.obj, c = {}; for (const k of o) c[k.k] = (c[k.k] || 0) + 1;
    let nearHive = 0; for (const k of o) if (dd(k.x, k.y, MAP.hx, MAP.hy) < 74 * 74) nearHive++;
    let onLz = 0; for (const z of Object.values(MAP.lz || {})) for (const k of o) if (dd(k.x, k.y, z.x, z.y) < 30 * 30) onLz++;
    r[lk] = { look: MAP.look, n: o.length, c, nearHive, onLz, idx: o.every((k, i) => k.i === i), rocksStand: MAP.rocks.length === o.length } } return r });
  for (const lk in gen) console.log('   ', lk, JSON.stringify(gen[lk].c));
  ok(gen.jungle.c.tree > 3 * (gen.desert.c.tree || 0) && gen.jungle.c.tree > 3 * (gen.ash.c.tree || 0), 'jungle has many more trees than desert and ash');
  ok((gen.ice.c.spire || 0) > 5 && !gen.jungle.c.spire, 'ice has ice spires, jungle none');
  ok(!gen.rock.c.tree || gen.rock.c.tree < gen.jungle.c.tree, 'plain rock planets keep few trees');
  ok(Object.values(gen).every(g => g.nearHive === 0 && g.onLz === 0), 'hive spot and landing zones stay clear');
  ok(Object.values(gen).every(g => g.idx && g.rocksStand), 'MAP.obj indexed, MAP.rocks = standing obstacles');
  const det = await run(() => { XBT.start(1, 999, 0, { look: 'jungle' }); const a = JSON.stringify(MAP.obj.map(o => [o.k, o.x, o.y, o.r])); XBT.start(1, 999, 0, { look: 'jungle' }); return a === JSON.stringify(MAP.obj.map(o => [o.k, o.x, o.y, o.r])) });
  ok(det, 'same seed + look = same obstacles');

  // ---------------- costs ----------------
  const cst = await run(() => { const sm = { k: 'rock', r: 3.5 }, bg = { k: 'tree', r: 9.5 }, md = { k: 'rock', r: 6.5 };
    return { o: [terCost(sm, 'ovg'), terCost(md, 'ovg'), terCost(bg, 'ovg')], d: [terCost(sm, 'dem'), terCost(md, 'dem'), terCost(bg, 'dem')], b: terCost({ amt: 800, max: 800 }, 'dem'), g: [terGain({ amt: 800, max: 800 }), terGain({ amt: 400, max: 800 }), terGain(bg)], t: [terWorkT(sm, 'ovg'), terWorkT(bg, 'ovg'), terWorkT(sm, 'dem'), terWorkT(bg, 'dem')] } });
  console.log('    costs', JSON.stringify(cst));
  ok(cst.o[0] === 15 + 24 && cst.o[2] === 40 + 36 && cst.o[1] > 39 && cst.o[1] < 76, 'overgrow costs 15..40 biomass + 12 per stored skitter (2 small, 3 big): ' + cst.o.join(','));
  ok(cst.d[0] === 20 && cst.d[2] === 50 && cst.d[1] > 20 && cst.d[1] < 50, 'demolish costs 20 (small) .. 50 (big) credits');
  ok(cst.b === 0 && cst.g.join() === '40,20,0', 'burning fungus is free and pays by the amount burnt (40 for a full patch), a rock pays nothing: ' + cst.g);
  ok(cst.t[0] >= 3 && cst.t[1] <= 10 && cst.t[2] >= 2 && cst.t[3] <= 8, 'work takes a few seconds');

  // ---------------- BROOD: OVERGROW with the real buttons ----------------
  await run(() => { XBT.start(1, 1234, 0, { look: 'jungle' }); SCR = ''; MODE = 'game'; UI.banner = null; G.vxHold = 1; G.bio = 300; G.tp = 0 });
  const tg = await run(() => { const h = G.heart; let best = null, bs = 1e18; for (const o of MAP.rocks) { if (o.k !== 'tree') continue; const s = dd(o.x, o.y, h.x, h.y); if (s < bs) { bs = s; best = o } }
    centerOn(best.x, best.y); setZoomK(Math.round(ZM.R)); return { i: best.i, x: best.x, y: best.y, r: best.r, cost: terCost(best, 'ovg') } });
  await frame(); await run(() => { SCR = '' }); await frame();
  ok(!(await btn('tovg')), 'no OVGRW button with nothing selected');
  await press('drone'); await frame();
  ok(!!(await btn('tovg')), 'OVGRW button in the drone row');
  await press('tovg'); await frame();
  const aim = await run(() => ({ m: UI.menu, info: terInfo() && terInfo()[0] }));
  ok(aim.m === 'tovg' && /OVERGROW/.test(aim.info || ''), 'OVGRW starts aiming (' + aim.info + ')');
  ok(!!(await btn('bx')), 'aiming row has CANCEL');
  await press('bx'); await frame();
  ok((await run(() => UI.menu)) === '', 'CANCEL ends aiming');
  await p.keyboard.press('KeyO'); await frame();
  ok((await run(() => UI.menu)) === 'tovg', 'key O aims OVERGROW');
  await p.keyboard.press('Escape'); await frame();
  ok((await run(() => UI.menu)) === '', 'Escape cancels aiming');
  await p.keyboard.press('KeyO'); await frame();
  const bio0 = await run(() => G.bio);
  await tapW(tg.x, tg.y - 2); await frame();
  const j1 = await run(() => ({ m: UI.menu, j: G.ter.j.map(j => [j.k, j.o, j.t]), bio: G.bio, w: SEL.filter(e => e.tj).length }));
  ok(j1.m === '' && j1.j.length === 1 && j1.j[0][0] === 'ovg' && j1.j[0][1] === tg.i, 'tap on the tree starts the overgrow job');
  ok(Math.abs(bio0 - j1.bio - tg.cost) < .01, 'paid ' + tg.cost + ' biomass at the order');
  ok(j1.w === 3, 'all 3 selected drones work on it');
  await press('tovg'); await tapW(tg.x, tg.y - 2); await frame();
  ok((await run(() => G.ter.j.length + ':' + G.bio)) === '1:' + j1.bio, 'ordering the same target again joins the job for free');
  const ov = await run(i => { const o = MAP.obj[i]; let t = 0; while (t < 40 && !o.ovg) { XBT.sim(.5); t += .5 } const be = ENTS.find(e => !e.dead && e.type === 'blister' && e.toi === i); return { t, ovg: o.ovg, bs: o.bs, want: terBn(o), be: !!be, ber: be ? be.r : 0, r: o.r, hp: be ? be.hp : 0, inRocks: MAP.rocks.includes(o), b0: blockedAt(o.x, o.y, 0), b1: blockedAt(o.x, o.y, 1), b2: blockedAt(o.x, o.y, 2), st: SEL.map(e => e.st).join(',') } }, tg.i);
  console.log('    overgrow took', ov.t, 's', ov.st);
  ok(ov.ovg === 1 && ov.t > 1 && ov.t < 20, 'drones turn the tree into a hive blister in a few seconds');
  ok(ov.bs === ov.want && ov.be && ov.ber === ov.r && ov.hp >= 180, 'the blister holds ' + ov.bs + ' skitters and has ' + ov.hp + ' hit points');
  ok(ov.inRocks && !ov.b0 && !ov.b2 && !!ov.b1, 'blister: walkable for the brood, still blocks VERTX');
  ok(/gather/.test(ov.st), 'drones go back to gathering');
  const pth = await run(i => { const o = MAP.obj[i], R = o.r + 14, a = findPath(o.x - R, o.y, o.x + R, o.y, 0, 0), b = findPath(o.x - R, o.y, o.x + R, o.y, 0, 1);
    const len = P => { if (!P) return 2 * R; let L = 0, px = o.x - R, py = o.y; for (let k = 0; k < P.length; k += 2) { L += Math.hypot(P[k] - px, P[k + 1] - py); px = P[k]; py = P[k + 1] } return L };
    const through = P => { if (!P) return false; for (let k = 0; k < P.length; k += 2)if (dd(P[k], P[k + 1], o.x, o.y) < o.r * o.r) return true; return lineClear(o.x - R, o.y, o.x + R, o.y, 2, 0) };
    return { la: len(a), lb: len(b), d: 2 * R, thr: through(a), lc0: lineClear(o.x - R, o.y, o.x + R, o.y, 2, 0), lc1: lineClear(o.x - R, o.y, o.x + R, o.y, 2, 1) } }, tg.i);
  console.log('    path brood', pth.la.toFixed(1), 'vertx', pth.lb.toFixed(1), 'straight', pth.d.toFixed(1));
  ok(pth.lc0 && !pth.lc1, 'line through the blister: clear for brood, blocked for VERTX');
  ok(pth.la <= pth.d + 6 && pth.lb > pth.la + 2, 'brood path goes straight through, VERTX walks around');
  // a skitter really walks over it
  const walk = await run(i => { const o = MAP.obj[i], e = spawn('skitter', o.x - o.r - 10, o.y); e.ord = 'move'; e.tx = o.x + o.r + 10; e.ty = o.y; e.gx = e.tx; e.gy = e.ty; e.ptx = NaN; let minD = 1e9;
    for (let k = 0; k < 120; k++) { XBT.sim(1 / 30); minD = Math.min(minD, Math.hypot(e.x - o.x, e.y - o.y)) } const r = { minD, end: Math.hypot(e.x - e.tx, e.y - e.ty), r: o.r }; e.dead = 1; return r }, tg.i);
  ok(walk.minD < walk.r && walk.end < 6, 'a skitter walks across the blister (closest ' + walk.minD.toFixed(1) + ')');
  // not enough biomass / wrong targets
  const why = await run(i => { G.bio = 5; selDrones(); const a = terOrder(SEL, MAP.rocks.find(o => !o.ovg && !o.off), 'ovg'); const w1 = TER.why; G.bio = 300; const b = terOrder(SEL, MAP.obj[i], 'ovg'); const w2 = TER.why;
    const c = terOrder(SEL, MAP.rocks.find(o => !o.ovg), 'dem'); return [a, w1, b, w2, c, TER.why] }, tg.i);
  ok(!why[0] && /NEED/.test(why[1]) && !why[2] && /BLISTER/.test(why[3]) && !why[4], 'refusals: ' + why[1] + ' / ' + why[3] + ' / ' + why[5]);
  await p.screenshot({ path: ROOT + '/test/shots/terra_blister.png' });

  // ---------------- save / load (brood) ----------------
  const sv = await run(i => { const o = MAP.obj[i]; selDrones(); const k = MAP.rocks.find(q => !q.ovg && dd(q.x, q.y, G.heart.x, G.heart.y) < 200 * 200); terOrder(SEL, k, 'ovg'); XBT.sim(1); const pj = G.ter.j[0] ? G.ter.j[0].p : -1;
    XBT.save('xbt_terra'); const st = { ovg: MAP.obj.filter(q => q.ovg).length, rocks: MAP.rocks.length, pj, jk: k.i };
    XBT.start(1, 1234, 0, { look: 'rock' }); const mid = MAP.look; XBT.load('xbt_terra');
    return { st, mid, look: MAP.look, ovg: MAP.obj.filter(q => q.ovg).length, mound: MAP.obj[i].ovg, bl: TER.bl.size, ble: ENTS.filter(e => !e.dead && e.type === 'blister').length, rocks: MAP.rocks.length, j: G.ter.j.length, pj2: G.ter.j[0] ? G.ter.j[0].p : -1, b: blockedAt(o.x, o.y, 0) + ':' + blockedAt(o.x, o.y, 1), tj: ENTS.filter(e => e.tj).length } }, tg.i);
  console.log('    save', JSON.stringify(sv));
  ok(sv.mid === 'rock' && sv.look === 'jungle', 'loading restores the planet look');
  ok(sv.ovg === sv.st.ovg && sv.mound === 1 && sv.bl === 1 && sv.ble === 1 && sv.rocks === sv.st.rocks && sv.b === '0:2', 'loading restores the hive blister and the path grid');
  ok(sv.j === 1 && Math.abs(sv.pj2 - sv.st.pj) < 1e-6 && sv.tj > 0, 'loading restores the running job and its workers');
  const fin = await run(() => { let t = 0; while (t < 30 && G.ter.j.length) { XBT.sim(.5); t += .5 } return { t, ovg: MAP.obj.filter(q => q.ovg).length } });
  ok(fin.ovg === sv.ovg + 1, 'the loaded job finishes');

  // ---------------- VERTX: DEMOLISH with the real buttons ----------------
  await run(() => { XBT.startH(1, 1234, 0, { look: 'jungle' }); XBT.sim(25); UI.banner = null; G.h.cr = 600; G.tp = 0; SCR = '' });
  const vt = await run(() => { const en = ENTS.filter(e => !e.dead && e.t === 1 && e.type === 'engineer'); const c = en[0]; let best = null, bs = 1e18;
    for (const o of MAP.rocks) { if (o.k !== 'tree' || o.ovg) continue; const s = dd(o.x, o.y, c.x, c.y); if (s < bs) { bs = s; best = o } }
    centerOn(best.x, best.y); setZoomK(Math.round(ZM.R)); return { n: en.length, i: best.i, x: best.x, y: best.y, r: best.r, cost: terCost(best, 'dem'), d: Math.sqrt(bs) } });
  console.log('    engineers', vt.n, 'tree at', Math.round(vt.d), 'px');
  await frame(); await run(() => { SCR = '' }); await frame();// a long simulation step makes the next frame open the pause screen (bgPause)
  await press('hsel', 'eng'); await frame();
  ok(!!(await btn('tdem')), 'DEMOL button in the engineer row');
  ok(!(await btn('tovg')), 'no OVGRW for VERTX');
  await press('tdem'); await frame();
  ok((await run(() => UI.menu)) === 'tdem', 'DEMOL starts aiming');
  await p.keyboard.press('Escape'); await frame();
  const dk = await run(() => KB.k.demol);// v4.1: O (D pans the camera)
  await p.keyboard.press(dk); await frame();
  ok((await run(() => UI.menu)) === 'tdem', 'key ' + dk + ' aims DEMOLISH');
  const cr0 = await run(() => G.h.cr);
  await tapW(vt.x, vt.y - 3); await frame();
  const vj = await run(() => ({ m: UI.menu, j: G.ter.j.map(j => [j.k, j.o, j.t]), cr: G.h.cr }));
  ok(vj.j.length === 1 && vj.j[0][0] === 'dem' && vj.j[0][1] === vt.i, 'tap on the tree starts the demolish job');
  ok((await run(() => G.ter.j[0].c)) === vt.cost && cr0 - vj.cr > vt.cost - 3, 'paid ' + vt.cost + ' credits at the order');
  const dm = await run(i => { const o = MAP.obj[i]; let t = 0, fuse = -1, charges = 0; while (t < 60 && !o.off) { XBT.sim(.25); t += .25; const j = G.ter.j[0]; if (j && j.f >= 0 && fuse < 0) fuse = t; if (j && j.p > .5) charges = 1 }
    const en = ENTS.filter(e => !e.dead && e.type === 'engineer'), dmin = Math.min(...en.map(e => Math.hypot(e.x - o.x, e.y - o.y)));
    return { t, fuse, off: o.off, rg: o.rg, rgT: o.rgT, inRocks: MAP.rocks.includes(o), b0: blockedAt(o.x, o.y, 0), b1: blockedAt(o.x, o.y, 1), dmin, r: o.r, cd: terCode(o) } }, vt.i);
  console.log('    demolish: charges set at', dm.fuse, 's, boom at', dm.t, 's; engineers now', dm.dmin.toFixed(1), 'px away');
  ok(dm.off === 1 && dm.fuse > 0 && dm.t - dm.fuse > 2 && dm.t < 30, 'engineers plant charges, a fuse runs, then the tree is gone');
  ok(!dm.inRocks && !dm.b0 && !dm.b1 && dm.cd === 2, 'rubble: walkable for everyone, out of MAP.rocks');
  ok(dm.rg === -1 && dm.rgT > 0, 'a demolished tree waits to regrow');
  ok(dm.dmin > dm.r + 6, 'engineers stood clear of the blast');
  await p.screenshot({ path: ROOT + '/test/shots/terra_rubble.png' });
  // VERTX blocked by a blister, then demolishes it: the skitters inside burst out
  const vm = await run(() => { const en = ENTS.filter(e => !e.dead && e.type === 'engineer'); const c = en[0]; let k = null, bs = 1e18; for (const o of MAP.rocks) { if (o.ovg) continue; const s = dd(o.x, o.y, c.x, c.y); if (s < bs) { bs = s; k = o } }
    terMakeBlister(k); const nIn = k.bs, sk0 = ENTS.filter(e => !e.dead && e.type === 'skitter').length; window.SUPC = supCap; supCap = () => supUsed() + 10; const R = k.r + 14, P = findPath(k.x - R, k.y, k.x + R, k.y, 0, 1); let thr = false; if (P) for (let q = 0; q < P.length; q += 2)if (dd(P[q], P[q + 1], k.x, k.y) < k.r * k.r) thr = true;
    const cr = G.h.cr; const j = terOrder(en, k, 'dem'); const paid = cr - G.h.cr; let t = 0; while (t < 60 && !k.off) { XBT.sim(.5); t += .5 } const sk = ENTS.filter(e => !e.dead && e.type === 'skitter' && dd(e.x, e.y, k.x, k.y) < 40 * 40).length; supCap = SUPC; return { thr, paid, cost: terCost(k, 'dem'), j: !!j, off: k.off, wm: k.wm, t, rg: k.rg, nIn, sk, sk0, bl: TER.bl.has(k.i), be: ENTS.some(e => !e.dead && e.type === 'blister' && e.toi === k.i) } });
  ok(!vm.thr, 'VERTX paths go around a hive blister');
  ok(vm.j && vm.off === 1 && vm.wm === 1 && vm.paid === 0 && !vm.bl && !vm.be, 'engineers demolish a hive blister (' + vm.t + ' s, ' + vm.paid + ' CR)');
  ok(vm.sk >= 1 && vm.sk <= vm.nIn, 'skitters burst out of the demolished blister (' + vm.sk + ' of ' + vm.nIn + ' near it)');
  // shooting a blister: marines kill the entity, the blister bursts
  const sh = await run(() => { const c = ENTS.find(e => !e.dead && e.type === 'engineer') || ENTS.find(e => !e.dead && e.t === 1 && !e.d.fly && !e.d.bld); let k = null, bs = 1e18;
    for (const o of MAP.rocks) { if (o.ovg) continue; const s = dd(o.x, o.y, c.x, c.y); if (s < bs && s > 30 * 30) { bs = s; k = o } }
    terMakeBlister(k); const be = TER.bl.get(k.i), nIn = k.bs, ms = []; for (let i = 0; i < 4; i++) { const m = spawn('marine', k.x - k.r - 22 + i * 3, k.y + k.r + 16); m.ord = 'attack'; m.tgt = be; m.tx = be.x; m.ty = be.y; m.gx = m.x; m.gy = m.y; ms.push(m) }
    const before = new Set(ENTS.filter(e => e.type === 'skitter').map(e => e.id)); supCap = () => supUsed() + 10; let t = 0; while (t < 60 && !k.off) { XBT.sim(.25); t += .25 } supCap = SUPC;
    const out = ENTS.filter(e => e.type === 'skitter' && !before.has(e.id)).length; return { t, off: k.off, wm: k.wm, dead: be.dead, nIn, out, bl: TER.bl.has(k.i) } });
  ok(sh.dead && sh.off === 1 && sh.wm === 1 && !sh.bl && sh.out === sh.nIn, 'marines shoot a blister down (' + sh.t + ' s): it bursts and ' + sh.out + ' skitters come out');
  // no supply room needed: all the stored skitters burst out, free (no supply), and wither later
  const ss = await run(() => { const k = MAP.rocks.find(o => !o.ovg && !o.off && o.r >= TERC.bnR) || MAP.rocks.find(o => !o.ovg && !o.off); terMakeBlister(k); const nIn = k.bs, cap = supCap;
    supCap = () => supUsed(); const u0 = supUsed(), L = terBurst(k), u1 = supUsed(); supCap = cap; return { nIn, out: L.length, free: L.every(e => e.free && e.wth > 0), u0, u1 } });
  ok(ss.nIn > 0 && ss.out === ss.nIn && ss.free && ss.u1 === ss.u0, 'blister skitters need no supply room: ' + ss.out + ' of ' + ss.nIn + ' out with none free, supply ' + ss.u0 + ' -> ' + ss.u1);
  // not enough credits
  const nc = await run(() => { G.h.cr = 3; const en = ENTS.filter(e => !e.dead && e.type === 'engineer'); const r = terOrder(en, MAP.rocks.find(o => !o.ovg), 'dem'); const w = TER.why; G.h.cr = 600; return [r, w] });
  ok(!nc[0] && /NEED/.test(nc[1]), 'demolish refused without credits: ' + nc[1]);

  // ---------------- regrowth ----------------
  const rg = await run(i => { const o = MAP.obj[i]; for (const e of ENTS) if (!e.dead && e.t === 1 && !e.d.bld && dd(e.x, e.y, o.x, o.y) < 120 * 120) { e.x = clamp(o.x + 150, 10, WW - 10); e.y = clamp(o.y, 10, WH - 10); e.ord = 'hold'; e.gx = e.x; e.gy = e.y }
    const cr = onCreep(o.x, o.y), w = TERC.rgWait.tree / (cr ? TERC.rgCreep : 1), g = TERC.rgGrow.tree / (cr ? TERC.rgCreep : 1);
    o.rgT = TERC.rgWait.tree; o.rg = -1; let t = 0, sap = -1, full = -1; while (t < 400 && full < 0) { terRegrow(.5); t += .5; if (sap < 0 && o.rg >= 0) sap = t; if (!o.off) full = t }
    return { cr, w, g, sap, full, code: terCode(o), inRocks: MAP.rocks.includes(o), b: blockedAt(o.x, o.y, 1) } }, vt.i);
  console.log('    regrow: sprout at', rg.sap, 's (want', rg.w, '), standing at', rg.full, 's (want', rg.w + rg.g, ')');
  ok(Math.abs(rg.sap - rg.w) <= 1 && Math.abs(rg.full - rg.w - rg.g) <= 1.5, 'tree regrows: sapling after the wait, full after the growth');
  ok(rg.code === 0 && rg.inRocks && !!rg.b, 'a regrown tree blocks again');
  const rv = await run(() => { const o = MAP.obj.find(q => q.k === 'tree' && !q.off && !q.ovg); terRemove(o); const e = spawn('marine', o.x + 8, o.y); e.ord = 'hold'; gridBuild();
    for (let k = 0; k < 200; k++) terRegrow(.5); const a = o.rgT; e.dead = 1; ENTS.splice(ENTS.indexOf(e), 1); gridBuild(); terRegrow(.5); return { held: a === TERC.rgWait.tree, moved: o.rgT < a } });
  ok(rv.held && rv.moved, 'no regrowth with a VERTX unit near');
  const rc = await run(() => { const o = MAP.obj.find(q => q.k === 'tree' && !q.off && !q.ovg); terRemove(o); const on = onCreep; onCreep = () => true; let t = 0; while (o.rg < 0 && t < 200) { terRegrow(.5); t += .5 } onCreep = on; return { t, w: TERC.rgWait.tree / TERC.rgCreep, w0: TERC.rgWait.tree } });
  ok(Math.abs(rc.t - rc.w) < 1 && rc.w < rc.w0, 'regrowth on creep is faster (' + rc.t + ' s instead of ' + rc.w0 + ')');
  const rk = await run(() => { const o = MAP.obj.find(q => q.k === 'rock' && !q.off); terRemove(o); for (let k = 0; k < 2000; k++) terRegrow(.5); return { off: o.off, rg: o.rg } });
  ok(rk.off === 1 && rk.rg === -2, 'rocks never regrow');

  // ---------------- fungus regrowth and burning ----------------
  const fg = await run(() => { const n = G.fungus.find(q => !onCreep(q.x, q.y)); for (const e of ENTS) if (!e.dead && e.t === 1 && dd(e.x, e.y, n.x, n.y) < 40 * 40) e.x += 80; gridBuild(); n.amt = 0; terFungus(10); const a = n.amt;
    const on = onCreep; onCreep = () => true; n.amt = 0; terFungus(10); const c = n.amt; onCreep = on;
    const e = spawn('marine', n.x + 4, n.y); gridBuild(); n.amt = 0; terFungus(10); const v = n.amt; e.dead = 1; ENTS.splice(ENTS.indexOf(e), 1); gridBuild(); n.amt = n.max; return { a, c, v } });
  ok(Math.abs(fg.a - 1.2) < .01 && Math.abs(fg.c - 2.4) < .01 && fg.v === 0, 'fungus regrows (1.2 per 10 s, 2.4 on creep, none with VERTX on top)');
  await run(() => { centerOn(G.fungus[0].x, G.fungus[0].y) }); await frame();
  const fb = await run(() => { const en = ENTS.filter(e => !e.dead && e.type === 'engineer'), c = en[0], n = G.fungus.slice().sort((a, b) => dd(a.x, a.y, c.x, c.y) - dd(b.x, b.y, c.x, c.y))[0]; const a0 = n.amt, cr = G.h.cr; const j = terOrder(en, n, 'dem'), paid = cr - G.h.cr; let t = 0; while (t < 60 && n.amt > 0) { XBT.sim(.5); t += .5 }
    const b = G.ter.fb[G.fungus.indexOf(n)]; terFungus(TERC.burnScorch - 1); const s1 = n.amt; for (let k = 0; k < 4; k++) terFungus(10); return { j: !!j, paid, a0, t, amt: s1, b: !!b, back: n.amt } });
  ok(fb.j && fb.paid === 0 && fb.b && fb.amt === 0 && fb.back > 0, 'engineers burn a fungus node: scorched, then it grows back (' + JSON.stringify(fb) + ')');

  // ---------------- save / load (VERTX) ----------------
  const sv2 = await run(() => { const offs = MAP.obj.filter(o => o.off).map(o => o.i + ':' + o.rg + ':' + o.wm).join(','); XBT.save('xbt_terra2'); XBT.startH(1, 77, 0); XBT.load('xbt_terra2');
    return { a: offs, b: MAP.obj.filter(o => o.off).map(o => o.i + ':' + o.rg + ':' + o.wm).join(','), stand: MAP.rocks.every(o => !o.off), fb: Object.keys(G.ter.fb).length } });
  ok(sv2.a === sv2.b && sv2.stand && sv2.fb > 0, 'VERTX save/load keeps rubble, regrowth and burnt fungus');

  // ---------------- AI helpers ----------------
  const ai = await run(() => { const c = ENTS.find(e => !e.dead && e.t === 1 && !e.d.fly); const ts = terTargets(1, 'dem', c.x, c.y, 200);
    return { n: ts.length, sorted: ts.every((o, k) => !k || dd(o.x, o.y, c.x, c.y) >= dd(ts[k - 1].x, ts[k - 1].y, c.x, c.y)), can: ts.length ? terCanDemolish(1, ts[0]) : false, no: terCanDemolish(0, ts[0]), ovg: terTargets(1, 'ovg').length } });
  ok(ai.n > 0 && ai.sorted && ai.can && !ai.no && ai.ovg === 0, 'terTargets / terCanDemolish for the AIs');

  ok(errs.length === 0 && !(await p.evaluate(() => XBT.err())), 'no page errors ' + errs.join(' | '));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
