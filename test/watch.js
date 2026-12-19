// WATCH TOWERS, FORWARD OUTPOSTS, THE JEEP and FREE BLISTER SKITTERS (src/07j_watch.js). usage: node test/watch.js [balance=1]
// Placement (cleared ground only, never in a command post ring, the minimum distance, the heart), the build menu and the
// real buttons, the garrison (no troop limit), the searchlight (fog and SPOTTED), MK II (refit, limit, perk, build ring with
// free walls), outposts with and without the FORWARD OUTPOSTS perk, the jeep (buy on the ship, landing, load / unload by
// tap, right-click, buttons, keys and controller, capacity, passengers safe but counted, death eject, MK II turret),
// blister skitters (supply-free, withering, selling never bursts), save/load with troops on board, the panels at 320x568
// and 568x320, the help pages, and small balance fights. Exit code 1 on a failure or a page error.
const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
const BAL = process.argv[2] !== '0';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++ };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')));
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  const run = (f, ...a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a]);
  const live = () => run(() => { if (SCR === 'pause') SCR = ''; MODE = 'game'; lastTs = 0; G.tp = 1 });
  const btn = async (act, arg) => (await p.evaluate(() => XBT.btns())).find(x => x.act === act && (arg === undefined || x.arg === arg) && !(x.fl & 256));
  const tapBtn = async (act, arg) => { await live(); await p.waitForTimeout(60); const t = await btn(act, arg); if (!t) return false; const s = await p.evaluate(([x, y]) => XBT.toScreen(x, y), [t.x + t.w / 2, t.y + t.h / 2]);
    await p.touchscreen.tap(s[0], s[1]); await p.waitForTimeout(90); return true };
  const shot = n => p.screenshot({ path: ROOT + '/test/shots/' + n + '.png' });
  // a VERTX match with a command post on cleared ground (A) and a second cleared zone (B) about 180 px away
  const base = (o) => run((o) => {
    XBT.startH(1, o.seed || 4242, 0, { perks: { 0: {}, 1: o.perks || {} } }); G.vxHold = 1; SCR = ''; const hs = G.h, lz = hs.lz || { x: WW / 2, y: 60 };
    const zone = (x, y) => { const z = { id: ++hs.zid, x: x, y: y, r: VXZR, p: 1, s: 4, n: 0, nb: 0, t: G.t }; hs.zones.push(z); return z };
    let a = hFindSpot('hq', lz.x, lz.y + 30, 1) || [lz.x, lz.y + 30]; zone(a[0], a[1]); const c = spawn('hq', a[0], a[1]); c.prog = 1; G.blkDirty = 1; vxCPCache(); vxHQ();
    let bb = null; for (let k = 0; k < 120 && !bb; k++) { const an = k * .7, rr2 = 185 + (k % 3) * 30, s = hFindSpot('hq', a[0] + Math.cos(an) * rr2, a[1] + Math.sin(an) * rr2, 1); if (s && dd(s[0], s[1], a[0], a[1]) > 170 * 170 && (!G.heart || dd(s[0], s[1], G.heart.x, G.heart.y) > (k < 60 ? 260 : 215) ** 2)) bb = s }
    const zb = zone(bb[0], bb[1]); hs.tech = 4; hs.cr = 5000; const eng = spawn('engineer', c.x, c.y + c.r + 8);
    return { cp: { id: c.id, x: c.x, y: c.y, r: vxCPR(c) }, zb: { x: zb.x, y: zb.y }, eng: eng.id };
  }, o || {});

  // ================= placement =================
  let B = await base();
  let r = await run((B) => {
    const h = G.heart, far = (() => { for (let k = 0; k < 60; k++) { const x = 40 + (k * 97) % (WW - 80), y = 40 + (k * 53) % (WH - 80); if (!vxZoneAt(x, y) && !onCreep(x, y) && !vxInCPRange(x, y) && !blockedAt(x, y, 1) && (!h || dd(x, y, h.x, h.y) > 300 * 300)) return [x, y] } return null })();
    const hz = { id: ++G.h.zid, x: h.x + 120, y: h.y, r: VXZR, p: 1, s: 4, n: 0, nb: 0, t: G.t }; G.h.zones.push(hz);
    return { ok: watchWhy(B.zb.x, B.zb.y), can: watchCanPlace(B.zb.x, B.zb.y), inCP: watchWhy(B.cp.x + 20, B.cp.y + 6), raw: far ? watchWhy(far[0], far[1]) : 'NEEDS CLEARED GROUND',
      heart: watchRule(hz.x, hz.y), spots: watchSpots(3).length, sp0: watchSpots(1)[0] }
  }, B);
  ok(r.ok === '' && r.can, 'a watch tower may go up on cleared ground outside the command post rings: "' + r.ok + '"');
  ok(r.inCP === 'INSIDE A COMMAND POST RING', 'never inside a command post ring: ' + r.inCP);
  ok(r.raw === 'NEEDS CLEARED GROUND', 'never on ground that was not purged: ' + r.raw);
  ok(r.heart === 'TOO CLOSE TO THE HIVE', 'not within 200 of the hive heart: ' + r.heart);
  ok(r.spots >= 1 && r.sp0 && Math.hypot(r.sp0[0] - B.zb.x, r.sp0[1] - B.zb.y) < 40, 'watchSpots finds the cleared zone: ' + JSON.stringify(r.sp0));
  // build it through the real buttons: BUILD > WATCH > PLACE
  r = await run((B) => { const e = byId(B.eng); selectOnly([e]); centerOn(B.zb.x, B.zb.y); return 1 }, B);
  ok(await tapBtn('build'), 'BUILD opens the build menu');
  r = await run(() => { const bs = XBT.btns().filter(x => !(x.fl & 256) && x.act !== 'horb' && x.y > L.panelY + L.infoH + L.btnH); return { n: bs.length, acts: bs.map(x => x.act + ':' + x.arg).join(',') } });
  ok(r.n === 7 && r.acts.indexOf('bpick:watch') >= 0 && r.acts.indexOf('bpick:fence') >= 0 && r.acts.indexOf('bpick:gate') < 0, 'build menu (under the orbital powers): 7 buttons, WATCH added, FENCE and GATE share WALL: ' + r.acts);
  const cr0 = await run(() => G.h.cr);
  ok(await tapBtn('bpick', 'watch'), 'WATCH picks the tower');
  r = await run((B) => ({ place: UI.place, pok: UI.pok, px: UI.px, py: UI.py, d: Math.hypot(UI.px - B.zb.x, UI.py - B.zb.y) }), B);
  ok(r.place === 'watch' && r.pok && r.d < 40, 'the cursor starts on the cleared zone, a good spot: ' + JSON.stringify(r));
  await live(); await p.waitForTimeout(80); await shot('watch_place');
  ok(await tapBtn('bok'), 'PLACE');
  r = await run(() => { const s = ENTS.find(e => e.type === 'watch' && !e.dead); return s ? { prog: s.prog, cr: G.h.cr, eng: ENTS.some(e => e.type === 'engineer' && e.site === s) } : null });
  ok(r && r.prog < 1 && cr0 - r.cr === 260 && r.eng, 'the site is paid (260 CR) and an engineer goes to build it: ' + JSON.stringify(r) + ' cr0 ' + cr0);
  r = await run(() => { G.tp = 0; const s = ENTS.find(e => e.type === 'watch' && !e.dead), en = ENTS.find(e => e.site === s); en.x = s.x - s.r - 6; en.y = s.y + 2; let t = 0; while (s.prog < 1 && t < 60) { XBT.sim(1); t++ } return { t, prog: s.prog, id: s.id } });
  ok(r.prog >= 1 && r.t >= 28 && r.t <= 34, 'one engineer builds it in about 30 s: ' + r.t + ' s');
  const T1 = r.id;
  r = await run((B, id) => { const t = byId(id), sx = t.x < WW / 2 ? 1 : -1, sy = t.y < WH / 2 ? 1 : -1, z3 = { id: ++G.h.zid, x: t.x + 70 * sx, y: t.y + 40 * sy, r: VXZR, p: 1, s: 4, n: 0, nb: 0, t: G.t }; G.h.zones.push(z3); return { near: watchWhy(z3.x, z3.y), lowtech: (G.h.tech = 3, vxBuildAt('watch', B.zb.x + 400, B.zb.y, [byId(B.eng)])), zx: z3.x, zy: z3.y } }, B, T1);
  await run(() => { G.h.tech = 4 });
  ok(r.near === 'TOO CLOSE TO ANOTHER WATCH TOWER', 'at least 120 between towers: ' + r.near);
  ok(r.lowtech === null, 'ship level III cannot build a watch tower');
  const Z3 = [r.zx, r.zy];

  // ================= garrison and searchlight =================
  r = await run((id) => {
    const t = byId(id), clear = (x, y) => x > 10 && y > 10 && x < WW - 10 && y < WH - 10 && !ENTS.some(e => !e.dead && e.t === 1 && e !== t && !e.hid && !e.sp && dd(e.x, e.y, x, y) < ((e.s.sight || 40) + 24) ** 2) && !FOG.v[1][fogCell(x, y)];
    // only the tower and the buildings see: no units, no raider trails, no strike reveals
    for (const e of ENTS) if (e.t === 1 && !e.d.bld && !e.sp) e.dead = 1;
    XBT.sim(.1); FOG.lin.fill(0); FOG.tmp.length = 0; fogUpd(); const pop0 = hPop(), cap0 = hCap();
    let a = 0, D = 140, found = 0; for (const d of [140, 125, 155, 112, 170]) { for (let dt = 1.2; dt < 4.6; dt += .2) { a = watchAng(t, G.t + dt); if (clear(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d)) { D = d; found = 1; break } } if (found) break }
    // a skitter in the tower sight, a brute out in the dark where the beam will pass in 1.2-4.6 s
    const s = spawn('skitter', t.x + 60, t.y); s.ord = 'hold'; const bx = t.x + Math.cos(a) * D, by = t.y + Math.sin(a) * D, br = spawn('brute', bx, by); br.ord = 'hold'; br.stun = 30;
    const seen0 = fogVisE(1, br); let seenAt = -1, spotAt = -1, lit = 0, hp0 = br.hp;
    for (let i = 0; i < 240; i++) { XBT.sim(1 / 30); if (seenAt < 0 && fogVisE(1, br)) seenAt = i; if (spotAt < 0 && br.spot > G.t) spotAt = i; if (FOG.v[1][fogCell(bx, by)]) lit++ }
    return { found, D, pop0, pop: hPop(), cap0, cap: hCap(), skDead: s.dead, gcd: t.gcd.length, seen0, seenAt, spotAt, lit, brHit: hp0 - (br.dead ? 0 : br.hp), spot: Math.round((br.spot - G.t) * 10) / 10 }
  }, T1);
  ok(r.pop === r.pop0 && r.cap === r.cap0 && r.gcd === 2, 'the 2 garrison snipers take no troop limit: pop ' + r.pop0 + ' -> ' + r.pop);
  ok(r.skDead, 'the snipers shoot a skitter in sight');
  ok(!r.seen0 && r.seenAt > 0 && r.spotAt > 0, 'the searchlight reveals a brute in the dark (' + (r.found ? r.D + ' px out' : 'NO DARK SPOT FOUND') + ', seen at tick ' + r.seenAt + ', spotted at ' + r.spotAt + ')');
  ok(r.lit > 0 && r.lit < 60, 'the beam lights its cell for a moment, not the whole time: ' + r.lit + '/240 ticks');
  ok(r.brHit > 0, 'the snipers shoot what the beam shows: brute lost ' + Math.round(r.brHit)); 
  r = await run((id) => { const t = byId(id), K = []; for (const d of [150, 130, 110]) for (let k = 0; k <= 2.6; k += .2) K.push([k, d], [-k, d]); for (const [k, d] of K) { const a = watchAng(t, G.t) + Math.PI + k, x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d; if (x < 8 || y < 8 || x > WW - 8 || y > WH - 8 || ENTS.some(e => !e.dead && e.t === 1 && e !== t && !e.hid && !e.sp && dd(e.x, e.y, x, y) < ((e.s.sight || 40) + 24) ** 2)) continue; fogUpd(); return FOG.v[1][fogCell(x, y)] } return -1 }, T1);
  ok(r === 0, 'behind the beam, out of the tower sight, stays dark: ' + r);

  // ================= MK II =================
  r = await run((id) => {
    const t = byId(id); G.h.tech = 3; const w3 = watchUpWhy(t); G.h.tech = 4; const cr = G.h.cr; selectOnly([t]); UI.selT = 0;
    return { w3, w4: watchUpWhy(t), cr }
  }, T1);
  ok(r.w3 === 'NEEDS SHIP LEVEL IV' && r.w4 === '', 'MK II needs ship level IV: ' + r.w3);
  await live(); await p.waitForTimeout(80); let ub = await btn('wup');
  ok(ub && !(ub.fl & 1) && (await btn('bsell')) && (await btn('bfix')), 'a selected tower shows UPGRD, FIX and SELL');
  await shot('watch_tower_panel');
  ok(await tapBtn('wup'), 'tap UPGRD');
  r = await run((id, cr) => { const t = byId(id); return { wbu: t.wbu, paid: cr - G.h.cr, upc: t.upc } }, T1, r.cr);
  ok(r.wbu > 19 && r.paid === 180 && r.upc === 180, 'the refit starts: 180 CR, 20 s: ' + JSON.stringify(r));
  r = await run((id) => { const t = byId(id), m0 = t.mhp; XBT.sim(21); return { lv: t.wlv, m0, m: t.mhp, g: t.gcd.length, nm: t.d.nm, spr: t.spr, info: watchSelInfo(t) } }, T1);
  ok(r.lv === 2 && r.m === Math.round(r.m0 * 1.25) && r.g === 4 && r.nm === 'WATCH TOWER MK II', 'MK II: 4 snipers, +25% health: ' + JSON.stringify(r));
  // the build ring: 2 buildings, fences and gates free
  r = await run((id) => {
    const t = byId(id), sx = t.x < WW / 2 ? 1 : -1, sy = t.y < WH / 2 ? 1 : -1, q = (dx, dy) => [t.x + dx * sx, t.y + dy * sy], P = [q(34, -14), q(-30, 12), q(26, 30)], out = q(78, 30);
    const w0 = vxPlaceWhy('turret', P[0][0], P[0][1]); const a = spawn('turret', P[0][0], P[0][1]); a.prog = 1; const b2 = spawn('outpost', P[1][0], P[1][1]); b2.prog = 1; G.blkDirty = 1;
    const w2 = vxPlaceWhy('turret', P[2][0], P[2][1]), wf = vxPlaceWhy('fence', t.x - 20, t.y + 34), wo = vxPlaceWhy('turret', out[0], out[1]), sl = watchSlots(t);
    a.dead = 1; b2.dead = 1; return { w0, w2, wf, wo, sl, ring: !!watchRing(t.x + 30, t.y) }
  }, T1);
  ok(r.ring && r.w0 === '', 'a turret may go up in the MK II ring, outside any command post ring: "' + r.w0 + '"');
  ok(r.sl === 0 && r.w2 === 'WATCH TOWER RING FULL (2 BUILDINGS)', 'only 2 buildings per ring: ' + r.w2);
  ok(r.wf === '', 'fences in a full ring are still free: "' + r.wf + '"');
  ok(r.wo === 'OUTSIDE COMMAND POST RANGE', 'outside the ring the old rule holds: ' + r.wo);
  // at most 3 MK II, +1 with the perk
  r = await run((id) => {
    const t = byId(id), L = []; for (let i = 0; i < 3; i++) { const e = spawn('watch', 30 + i * 140, WH - 40); e.prog = 1; L.push(e) } L[0].wlv = 2; L[1].wlv = 2;
    const why = watchUpWhy(L[2]); G.perks[1].watch = 1; const why2 = watchUpWhy(L[2]); G.perks[1].watch = 0; for (const e of L) e.dead = 1; return { why, why2, n: watchMk2N() }
  }, T1);
  ok(r.why === 'AT MOST 3 WATCH TOWERS MK II' && r.why2 === '', 'at most 3 MK II towers, 4 with WATCH NETWORK: ' + r.why + ' / "' + r.why2 + '"');

  // ================= forward outposts =================
  r = await run((z) => {
    const w0 = vxPlaceWhy('outpost', z[0], z[1]); G.perks[1].fwdop = 1; const w1 = vxPlaceWhy('outpost', z[0], z[1]), f = fwdOK(z[0], z[1]);
    let raw = null; for (let k = 0; k < 80 && !raw; k++) { const x = 40 + (k * 131) % (WW - 80), y = 40 + (k * 71) % (WH - 80); if (!vxZoneAt(x, y) && !onCreep(x, y) && !vxInCPRange(x, y) && !watchRing(x, y) && !blockedAt(x, y, 1)) raw = [x, y] }
    const w2 = raw ? vxPlaceWhy('outpost', raw[0], raw[1]) : 'OUTSIDE COMMAND POST RANGE', w3 = vxPlaceWhy('turret', z[0], z[1]); G.perks[1].fwdop = 0; return { w0, w1, f, w2, w3 }
  }, Z3);
  ok(r.w0 === 'OUTSIDE COMMAND POST RANGE', 'without FORWARD OUTPOSTS an outpost needs a command post ring: ' + r.w0);
  ok(r.w1 === '' && r.f, 'with FORWARD OUTPOSTS it may go up on any cleared ground: "' + r.w1 + '"');
  ok(r.w2 === 'OUTSIDE COMMAND POST RANGE' && r.w3 === 'OUTSIDE COMMAND POST RANGE', 'still not on raw ground, and only outposts: ' + r.w2 + ' / ' + r.w3);
  r = await run(() => { const T = CTREE[1], f = T.find(n => n.k === 'fwdop'), w = T.find(n => n.k === 'watch'); return { f: f && f.t + '/' + f.mx, w: w && w.t + '/' + w.mx, v: CMP_VAL.jeep } });
  ok(r.f === '2/1' && r.w === '3/1' && r.v > 0, 'VERTX tree: FORWARD OUTPOSTS (tier 2) and WATCH NETWORK (tier 3): ' + JSON.stringify(r));

  // ================= the jeep: buy, land =================
  B = await base();
  r = await run(() => {
    const hs = G.h; hs.tech = 2; const cr0 = hs.cr; doAct('hbuy', 'jeep'); const lock = hs.man.length === 0 && hs.cr === cr0; hs.tech = 3; const pop0 = hPop(), ld0 = hLoad();
    doAct('hbuy', 'jeep'); return { lock, paid: cr0 - hs.cr, ld: hLoad() - ld0, pop: hPop() - pop0, man: hs.man.slice() }
  });
  ok(r.lock, 'ship level II cannot buy a jeep');
  ok(r.paid === 140 && r.ld === 2 && r.pop === 2 && r.man.join() === 'jeep', 'the jeep: 140 CR, 2 manifest seats, 2 troop limit: ' + JSON.stringify(r));
  r = await run(() => { doAct('hlaunch'); let t = 0; while (!ENTS.some(e => e.type === 'jeep' && !e.dead) && t < 40) { XBT.sim(.5); t += .5 } const j = ENTS.find(e => e.type === 'jeep' && !e.dead); return j ? { t, id: j.id, hp: j.hp, mhp: j.mhp, spd: j.s.spd, mar: EFF.marine.spd } : { t } });
  ok(r.id && r.mhp === 220 && r.spd >= r.mar * 1.9, 'the dropship lands the jeep: 220 health, speed ' + r.spd + ' (marine ' + r.mar + ')');
  let J = r.id;
  // ================= loading =================
  r = await run((J) => {
    const j = byId(J); j.ord = 'idle'; XBT.sim(3); const I = []; for (const u of ['marine', 'marine', 'medic', 'sniper', 'flamer']) { const e = spawn(u, j.x - 30 - I.length * 4, j.y + 12); I.push(e) } XBT.sim(.1); selectOnly(I); centerOn(j.x, j.y);
    return { ids: I.map(e => e.id), x: j.x, y: j.y - j.r * .6, pop: hPop() }
  }, J);
  const I5 = r.ids, pop5 = r.pop;
  await live(); await p.waitForTimeout(80);
  let s = await p.evaluate(([x, y]) => XBT.world(x, y), [r.x, r.y]); await p.touchscreen.tap(s[0], s[1]); await p.waitForTimeout(100);
  r = await run((J, ids) => { const j = byId(J), going = ids.filter(i => byId(i).jb === j).length; G.tp = 0; XBT.sim(4); const P = jeepPass(j); return { going, n: P.length, hid: P.every(e => e.hid), pop: hPop(), sel: SEL.length, info: watchSelInfo(j) } }, J, I5);
  ok(r.going === 5, 'tapping the jeep with 5 infantry selected sends them aboard: ' + r.going);
  ok(r.n === 5 && r.hid, 'they board: 5 passengers, hidden: ' + JSON.stringify(r));
  ok(r.pop === pop5, 'passengers still count in the troop limit: ' + r.pop + ' = ' + pop5);
  ok(/5\/6 ABOARD/.test(r.info), 'the info line shows the load: ' + r.info);
  r = await run((J) => { const j = byId(J), P = jeepPass(j); for (const e of P) hurt(e, 999, null, 1); blast(j.x, j.y, 30, 5, 0); return P.every(e => !e.dead && e.hp === e.mhp) }, J);
  ok(r, 'passengers are safe inside (no damage from hits or blasts)');
  // panel at the default phone, then LOAD with the jeep alone calls the infantry near it (capacity 6)
  r = await run((J) => { const j = byId(J); for (let i = 0; i < 3; i++) spawn('marine', j.x + 16 + i * 5, j.y + 14); XBT.sim(.1); selectOnly([j]); UI.selT = 0; return 1 }, J);
  await live(); await p.waitForTimeout(100); await shot('watch_jeep_panel');
  const lb = await btn('jload'), ul = await btn('junload');
  ok(lb && ul && !(ul.fl & 1), 'a selected jeep shows LOAD and UNLOAD');
  ok(await tapBtn('jload'), 'tap LOAD');
  r = await run((J) => { G.tp = 0; XBT.sim(3); const j = byId(J); return { n: jeepPass(j).length, free: jeepFree(j), left: ENTS.filter(e => e.type === 'marine' && !e.dead && !e.hid && dd(e.x, e.y, j.x, j.y) < 60 * 60).length } }, J);
  ok(r.n === 6 && r.free === 0 && r.left >= 2, 'LOAD on a lone jeep calls the infantry near it, 6 at most: ' + JSON.stringify(r));
  // unload with key J, one by one, on free ground next to the jeep
  await live(); await p.keyboard.press('KeyJ'); await p.waitForTimeout(60);
  r = await run((J, I5) => { const j = byId(J), a = jeepPass(j).length; G.tp = 0; XBT.sim(.15); const b2 = jeepPass(j).length; XBT.sim(1); const out = I5.map(byId).filter(e => e && !e.hid); return { a, b2, c: jeepPass(j).length, ok: out.length > 0 && out.every(e => !blockedAt(e.x, e.y, 1) && dd(e.x, e.y, j.x, j.y) < 30 * 30) } }, J, I5);
  ok(r.a === 6 && r.b2 > 0 && r.b2 < 6 && r.c === 0 && r.ok, 'key J unloads them one by one next to the jeep: ' + JSON.stringify(r));
  // key L: infantry find the nearest jeep with room
  r = await run((ids) => { selectOnly(ids.map(byId).filter(e => !e.dead)); return SEL.length }, I5);
  await live(); await p.keyboard.press('KeyL'); await p.waitForTimeout(60);
  r = await run((J) => { G.tp = 0; XBT.sim(3); return jeepPass(byId(J)).length }, J);
  ok(r === 5, 'key L sends the selected infantry into the nearest jeep: ' + r);
  // the controller: LT + Y unloads a selected jeep, LT + Y with infantry selected loads them
  r = await run((J) => {
    const j = byId(J), bt = []; for (let i = 0; i < 17; i++) bt.push({ pressed: false, value: 0 }); const gp = { connected: true, buttons: bt, axes: [0, 0, 0, 0] }, og = navigator.getGamepads;
    navigator.getGamepads = () => [gp]; MODE = 'game'; SCR = ''; selectOnly([j]); padTick(1 / 60); bt[6].pressed = true; bt[6].value = 1; padTick(1 / 60); bt[3].pressed = true; padTick(1 / 60); bt[3].pressed = false; padTick(1 / 60);
    XBT.sim(1); const out = jeepPass(j).length, selJ = SEL.length === 1 && SEL[0] === j; bt[6].pressed = false; bt[6].value = 0; padTick(1 / 60); const kept = SEL.length;
    const I = ENTS.filter(e => !e.dead && !e.hid && WJOK[e.type] && dd(e.x, e.y, j.x, j.y) < 40 * 40); selectOnly(I); bt[6].pressed = true; bt[6].value = 1; padTick(1 / 60); bt[3].pressed = true; padTick(1 / 60); bt[3].pressed = false; padTick(1 / 60);
    bt[6].pressed = false; bt[6].value = 0; padTick(1 / 60); navigator.getGamepads = og; UI.pad = 0; XBT.sim(3); return { out, selJ, kept, back: jeepPass(j).length, armySel: 0 }
  }, J);
  ok(r.out === 0 && r.selJ && r.kept === 1, 'controller LT + Y unloads the selected jeep (and LT release keeps the selection): ' + JSON.stringify(r));
  ok(r.back >= 5, 'controller LT + Y with infantry selected loads them: ' + r.back);
  // right-click on the jeep with infantry selected
  r = await run((J) => { const j = byId(J); jeepUnload(j); XBT.sim(1.2); const I = ENTS.filter(e => !e.dead && !e.hid && WJOK[e.type] && dd(e.x, e.y, j.x, j.y) < 40 * 40).slice(0, 3); selectOnly(I); centerOn(j.x, j.y); return { x: j.x, y: j.y - 3, n: I.length } }, J);
  await live(); await p.waitForTimeout(60); s = await p.evaluate(([x, y]) => XBT.world(x, y), [r.x, r.y]); await p.mouse.click(s[0], s[1], { button: 'right' }); await p.waitForTimeout(60);
  r = await run((J) => { G.tp = 0; XBT.sim(3); return jeepPass(byId(J)).length }, J);
  ok(r === 3, 'right-click on the jeep loads the selected infantry: ' + r);
  // the jeep drives with them; a new order calls boarding off
  r = await run((J) => {
    const j = byId(J); selectOnly([j]); cmdMove(j.x + 80, j.y + 10, 'move'); const x0 = j.x; XBT.sim(2); const P = jeepPass(j), with_ = P.every(e => Math.abs(e.x - j.x) < .01 && Math.abs(e.y - j.y) < .01);
    const m = spawn('marine', j.x - 40, j.y); jeepLoad(j, [m]); XBT.sim(.2); const going = m.jb === j; selectOnly([m]); cmdMove(m.x - 40, m.y, 'move'); XBT.sim(.2); return { moved: j.x - x0, with_, going, off: !m.jb }
  }, J);
  ok(r.moved > 50 && r.with_, 'passengers ride along: the jeep drove ' + Math.round(r.moved) + ' px in 2 s');
  ok(r.going && r.off, 'a new order calls boarding off');
  // death: the passengers are thrown out and hurt
  r = await run((J) => { const j = byId(J), P = jeepPass(j); hurt(j, 9999, null, 1); XBT.sim(.1); return { n: P.length, out: P.every(e => !e.hid && !e.jp), hurt: P.every(e => e.dead || Math.abs(e.hp - e.mhp * .7) < 1.5), spread: P.every(e => !blockedAt(e.x, e.y, 1)) } }, J);
  ok(r.n === 3 && r.out && r.hurt && r.spread, 'a dying jeep throws its passengers out with 30% damage: ' + JSON.stringify(r));
  // ================= JEEP MK II =================
  r = await run((B) => {
    const hs = G.h, j = spawn('jeep', B.zb.x, B.zb.y); XBT.sim(.1); hs.tech = 4; const far = jeepUpWhy(j); j.x = B.cp.x + 30; j.y = B.cp.y + 20; hs.tech = 3; const lv3 = jeepUpWhy(j); hs.tech = 4; const cr = hs.cr;
    selectOnly([j]); UI.selT = 0; return { id: j.id, far, lv3, cr }
  }, B);
  ok(r.far === 'BRING THE JEEP INTO A COMMAND POST RING' && r.lv3 === 'NEEDS SHIP LEVEL IV', 'JEEP MK II: near a command post, ship level IV: ' + r.far + ' / ' + r.lv3);
  J = r.id; const crJ = r.cr;
  await live(); await p.waitForTimeout(80); ub = await btn('wup'); ok(ub && !(ub.fl & 1), 'a lone jeep in a command post ring shows UPGRD');
  ok(await tapBtn('wup'), 'tap UPGRD on the jeep');
  r = await run((J, cr) => { const j = byId(J), paid = cr - G.h.cr, x0 = j.x; cmdMove(j.x + 60, j.y, 'move'); G.tp = 0; XBT.sim(16); return { paid, lv: j.wlv, mhp: j.mhp, still: Math.abs(j.x - x0) < 2 || j.jbu > 0, nm: j.d.nm } }, J, crJ);
  ok(r.paid === 110 && r.lv === 2 && r.mhp === 264 && r.nm === 'JEEP MK II', 'JEEP MK II: 110 CR, 15 s, +20% health: ' + JSON.stringify(r));
  r = await run((J) => {
    // seeded; the jeep drives toward the map middle (open ground) past a line of skitters 25 px off its road, so they stay
    // in turret range while it moves
    Math.random = mulberry32(4711); G.tp = 1; const j = byId(J), d = j.x < WW / 2 ? 1 : -1, L = [];
    for (let i = 0; i < 4; i++) { const k = spawn('skitter', j.x + d * (35 + i * 35), j.y + 25); k.ord = 'hold'; k.vxHold = 1; L.push(k) } j.ord = 'idle'; selectOnly([j]); cmdMove(j.x + d * 200, j.y, 'move');
    let x0 = j.x; XBT.sim(3); const dmg = L.reduce((a, k) => a + (k.dead ? k.mhp : k.mhp - k.hp), 0); return { dmg: Math.round(dmg), moved: Math.round((j.x - x0) * d), kill: L.filter(k => k.dead).length }
  }, J);
  ok(r.dmg > 30 && r.moved > 60, 'the robot turret fires while the jeep drives: ' + JSON.stringify(r));

  // ================= blister skitters =================
  r = await run(() => {
    XBT.start(1, 777, 0); G.vxHold = 1; SCR = ''; const o = MAP.rocks.find(k => !k.ovg && !k.off && terName(k) && k.r < TERC.bnR && G.heart && dd(k.x, k.y, G.heart.x, G.heart.y) > 120 * 120) || MAP.rocks.find(k => !k.ovg && !k.off);
    terMakeBlister(o, { c: 60, t: 0 }); const be = TER.bl.get(o.i); G.bio = 0; let n = 0; while (supUsed() < supCap() && n < 60) { spawn('skitter', G.heart.x + 20, G.heart.y + 20); n++ } G.sup = supUsed();
    const full = supUsed() >= supCap(), sup0 = supUsed(), bs = o.bs; hurt(be, 99999, null, 1); XBT.sim(.3);
    const out = ENTS.filter(e => e.type === 'skitter' && e.free && !e.dead);
    return { full, bs, n: out.length, sup: supUsed() - sup0, wth: out.length ? Math.round(out[0].wth) : 0, ids: out.map(e => e.id), info: out.length ? watchSelInfo(out[0]) : '' }
  });
  ok(r.full && r.n === r.bs && r.n >= 2 && r.sup === 0, 'with the supply full, all ' + r.bs + ' blister skitters burst out and take no supply: ' + JSON.stringify(r));
  ok(r.wth >= 74 && /FREE.*WITHERS IN/.test(r.info), 'they wither in 75 s: ' + r.info);
  r = await run((ids) => { XBT.sim(70); const a = ids.map(byId).filter(e => e && !e.dead).length; XBT.sim(6); return { a, b: ids.map(byId).filter(e => e && !e.dead).length } }, r.ids);
  ok(r.a > 0 && r.b === 0, 'they are gone after 75 s: ' + JSON.stringify(r));
  r = await run(() => {
    const o = MAP.rocks.find(k => !k.ovg && !k.off); terMakeBlister(o, { c: 60, t: 0 }); const be = TER.bl.get(o.i), bio0 = G.bio, n0 = ENTS.filter(e => e.type === 'skitter' && !e.dead).length;
    G.pt = 0; selectOnly([be]); const v = bldSellValue(be); bldSell(be); const bio1 = G.bio; XBT.sim(.5); const n1 = ENTS.filter(e => e.type === 'skitter' && !e.dead).length; G.pt = 1; return { v, got: Math.round(bio1 - bio0), n0, n1, off: o.off === 1, bl: TER.bl.has(o.i) }
  });
  ok(r.v === 30 && r.got === 30 && r.n1 === r.n0 && r.off && !r.bl, 'selling a blister dissolves it (50% back), no skitters burst out: ' + JSON.stringify(r));

  // ================= save / load with troops on board =================
  B = await base({ seed: 99 });
  r = await run((B) => {
    const j = spawn('jeep', B.zb.x, B.zb.y + 20), P = []; for (const u of ['marine', 'medic', 'engineer']) { const e = spawn(u, j.x, j.y); jeepBoard(e, j); P.push(e) }
    const m = spawn('marine', j.x + (j.x < WW / 2 ? 130 : -130), j.y); jeepLoad(j, [m]); const t = spawn('watch', B.zb.x, B.zb.y - 10); t.prog = 1; hBuildDone(t); watchUp(t); XBT.sim(1);
    // the free skitter stands far from every VERTX unit (the MK II tower's snipers would shoot one close by before the save)
    let kp = null, kd = -1; for (let i = 0; i < 120; i++) { const x = 30 + (i * 131) % (WW - 60), y = 30 + (i * 71) % (WH - 60); if (blockedAt(x, y, 1)) continue; let m = 1e9; for (const e of ENTS) if (!e.dead && e.t === 1) m = Math.min(m, dd(x, y, e.x, e.y)); if (m > kd) { kd = m; kp = [x, y] } }
    const k = spawn('skitter', kp[0], kp[1]); watchFreeSkitter(k); k.ord = 'hold'; XBT.sim(.1);
    const st = { pas: jeepPass(j).map(e => e.id).sort(), brd: m.jb === j, wbu: Math.round(t.wbu), wth: Math.round(k.wth), j: j.id, m: m.id, t: t.id, k: k.id };
    XBT.save('xbw'); XBT.load('xbw'); MODE = 'game'; SCR = ''; const j2 = byId(st.j), m2 = byId(st.m), t2 = byId(st.t), k2 = byId(st.k);
    const after = { pas: jeepPass(j2).map(e => e.id).sort(), hid: jeepPass(j2).every(e => e.hid && e.hidT > 1e8), brd: m2.jb === j2, wbu: Math.round(t2.wbu), wth: Math.round(k2.wth), free: k2.free };
    XBT.sim(9); after.pas2 = jeepPass(j2).length; after.lv = t2.wlv; XBT.sim(12); after.lv2 = t2.wlv; return { st, after }
  }, B);
  ok(JSON.stringify(r.st.pas) === JSON.stringify(r.after.pas) && r.after.hid, 'save/load keeps the passengers aboard: ' + JSON.stringify(r.after.pas));
  ok(r.st.brd && r.after.brd && r.after.pas2 === 4, 'a troop on its way to the jeep still boards after loading: ' + r.after.pas2);
  ok(r.after.wbu === r.st.wbu && r.after.lv2 === 2, 'a tower refit carries on after loading: ' + r.after.wbu + ' s left, MK ' + r.after.lv2);
  ok(r.after.free === 1 && r.after.wth === r.st.wth, 'a free skitter keeps its wither time: ' + r.after.wth);

  // ================= panels and help at 320x568 and 568x320 =================
  for (const [w, h, n] of [[320, 568, 'se'], [568, 320, 'land']]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250);
    B = await base();
    const inside = async (acts, lab) => { const v = await p.evaluate(() => XBT.view()); const bs = (await p.evaluate(() => XBT.btns())).filter(x => !(x.fl & 256) && acts.includes(x.act));
      const out = bs.filter(x => x.x < 0 || x.y < 0 || x.x + x.w > v.W || x.y + x.h > v.H); ok(bs.length >= acts.length - 1 && !out.length, lab + ' ' + n + ': ' + bs.length + ' buttons inside ' + v.W + 'x' + v.H); return bs };
    // the words on every button drawn this frame fit inside it (the label and the sub-label, as drawn by button())
    await run(() => { if (window._qaLB) return; window._qaLB = {}; const ob = button; button = function (x, y, w, h, label, act, arg, fl, sub) { const r = ob.apply(this, arguments); _qaLB[act + ':' + arg] = [label || '', sub || '']; return r; }; });
    const labelsFit = () => run(() => { const bad = []; for (let i = 0; i < nB; i++) { const b2 = BTN[i]; if (b2.fl & 256) continue; const q = _qaLB[b2.act + ':' + b2.arg]; if (!q) continue;
      const lw = Math.max(tw('' + q[0]), q[1] ? tw('' + q[1]) : 0); if (lw > b2.w - 2) bad.push(b2.act + ':' + b2.arg + ' ' + q[0] + ' ' + lw + '>' + b2.w); } return bad });
    await run((B) => { const j = spawn('jeep', B.zb.x, B.zb.y + 20); for (const u of ['marine', 'medic', 'sniper', 'engineer']) jeepBoard(spawn(u, j.x, j.y), j); const m = spawn('marine', j.x - 14, j.y); XBT.sim(.1); selectOnly([j, m]); centerOn(j.x, j.y); UI.selT = 0; UI.banner = null; UI.toasts.length = 0 }, B);
    await live(); await p.waitForTimeout(150); await shot('watch_jeep_' + n);
    await inside(['jload', 'junload', 'stop', 'hold', 'retreat', 'clear'], 'jeep panel');
    await run((B) => { const t = spawn('watch', B.zb.x + (B.zb.x > WW / 2 ? -50 : 50), B.zb.y + (B.zb.y > WH / 2 ? -40 : 40)); t.prog = 1; hBuildDone(t); selectOnly([t]); centerOn(t.x, t.y); UI.selT = 0; UI.banner = null; UI.toasts.length = 0 }, B);
    await live(); await p.waitForTimeout(150); await shot('watch_tower_' + n);
    await inside(['wup', 'bfix', 'build', 'bsell', 'clear'], 'tower panel');
    await run((B) => { const e = byId(B.eng); selectOnly([e]); UI.menu = 'build'; UI.place = '' }, B);
    await live(); await p.waitForTimeout(150); await shot('watch_buildmenu_' + n);
    const bm = await inside(['bpick', 'bx'], 'build menu');
    r = await run(() => { const L2 = []; for (let i = 0; i < nB; i++) { const b2 = BTN[i]; if (b2.act === 'bpick' || b2.act === 'bx') L2.push(b2.w) } return Math.min(...L2) });
    const lf = await labelsFit();
    ok(bm.length === 7 && r >= 23 && !lf.length, 'build menu ' + n + ': 7 buttons, labels fit (narrowest ' + r + ' px' + (lf.length ? ', too narrow: ' + lf.join(', ') : '') + ')');
    await run(() => { doAct('bpick', 'fence') }); await live(); await p.waitForTimeout(120);
    await inside(['bok', 'wrot', 'wgate', 'bx'], 'wall cursor');
    await p.keyboard.press('KeyI'); await p.waitForTimeout(60); r = await run(() => UI.place); ok(r === 'gate', 'key I switches the wall cursor to a gate: ' + r);
    await run(() => { UI.place = ''; UI.menu = '' });
    // help: the WATCH TOWER and THE JEEP pages and the glossary pages fit without scrolling
    r = await run(() => { const L2 = []; HELPS.forEach((S, i) => S.p.forEach((pg, k) => { if (i === 3 || pg.t === 'WATCH TOWER' || pg.t === 'THE JEEP') L2.push([i, k, pg.t]) })); return L2 });
    const bad = [];
    for (const [i, k, t] of r) { await run((i, k) => { MODE = 'title'; SCR = 'help'; UI.helpT = i; UI.helpS = i; UI.helpPg = k; UI.sy = 0 }, i, k); await p.waitForTimeout(70);
      const q = await run(() => { const b2 = XBT.btns().find(x => x.act === 'hpg'); return b2 && b2.y === ((H - SAFE.b - bH() - 10) | 0) + BOY }); if (!q) bad.push(t); if (i === 3 && k < 2) await shot('watch_help_' + n + '_' + k) }
    ok(r.length >= 8 && !bad.length, 'help ' + n + ': ' + r.length + ' new pages fit without scrolling ' + bad.join(','));
    await run(() => { MODE = 'title'; SCR = 'help'; UI.helpS = -1; UI.helpT = 3 }); await p.waitForTimeout(80); await shot('watch_helpmenu_' + n);
    r = await run(() => XBT.btns().filter(x => x.act === 'hsec').length); ok(r === 4, 'HOW TO PLAY has 4 sections (GLOSSARY added): ' + r);
    await p.keyboard.press('Digit4'); await p.waitForTimeout(40); r = await run(() => UI.helpT); ok(r === 3, 'key 4 picks the GLOSSARY: ' + r);
  }
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200);

  // ================= the AI helpers =================
  B = await base();
  r = await run((B) => {
    const f = ['watchCanPlace', 'watchWhy', 'watchSpots', 'watchBuild', 'watchUp', 'watchUpWhy', 'jeepLoad', 'jeepCall', 'jeepUnload', 'jeepPass', 'jeepFree', 'jeepUp', 'jeepUpWhy', 'fwdOK', 'watchRing', 'watchSlots'].filter(k => typeof window[k] !== 'function' && typeof eval(k) !== 'function');
    const sp = watchSpots(2)[0], site = sp ? watchBuild(sp[0], sp[1]) : null, j = spawn('jeep', B.cp.x + 20, B.cp.y + 30), L = []; for (let i = 0; i < 3; i++) L.push(spawn('marine', j.x - 20, j.y + i * 5));
    const n = jeepLoad(null, L); XBT.sim(3); const a = jeepPass(j).length, u = jeepUnload(j); XBT.sim(1); return { f, site: !!site, eng: site && ENTS.some(e => e.site === site), n, a, u, b: jeepPass(j).length }
  }, B);
  ok(!r.f.length, 'the AI helpers exist ' + r.f.join(','));
  ok(r.site && r.eng && r.n === 3 && r.a === 3 && r.u === 3 && r.b === 0, 'watchBuild starts a tower with the nearest engineer, jeepLoad / jeepUnload work for the AI: ' + JSON.stringify(r));

  // ================= art: normal and HD =================
  await run((B) => { const X = clamp(B.zb.x, 90, WW - 90), Y = clamp(B.zb.y, 90, WH - 90); for (const e of ENTS) if (!e.dead && (e.type === 'watch' || e.type === 'jeep' || (e.t === 1 && !e.d.bld && dd(e.x, e.y, X, Y) < 70 * 70))) e.dead = 1; XBT.sim(.1);
    const t = spawn('watch', X - 20, Y); t.prog = 1; hBuildDone(t); const t2 = spawn('watch', X + 22, Y + 4); t2.prog = 1; t2.wlv = 2; hBuildDone(t2);
    const j = spawn('jeep', X - 16, Y + 30), j2 = spawn('jeep', X + 18, Y + 32); j2.wlv = 2; j2.face = -1; for (const u of ['marine', 'medic', 'engineer', 'flamer']) jeepBoard(spawn(u, j.x, j.y), j);
    XBT.sim(.4); selectOnly([]); UI.banner = null; UI.toasts.length = 0; window.__wc = [X, Y + 14] }, B);
  for (const hd of [0, 1]) { await run((hd) => { OPT.hd = hd; setZoomK(ZM.R * 2); centerOn(window.__wc[0], window.__wc[1]); G.tp = 1; SCR = ''; MODE = 'game'; lastTs = 0 }, hd); await p.waitForTimeout(700);
    await run(() => { SCR = ''; centerOn(window.__wc[0], window.__wc[1]); UI.toasts.length = 0 }); await p.waitForTimeout(150); await shot('watch_art_' + (hd ? 'hd' : 'px')) }
  await run(() => { OPT.hd = 0; setZoomK(Math.round(ZM.R)) });

  // ================= balance =================
  if (BAL) {
    // a lone tower (MK I / MK II, no troops) against a brood wave on open ground (kept on the tower: the hive AI would pull them back)
    const wave = (lv, n, k) => run((lv, n, k) => {
      XBT.startH(1, 31, 0); G.vxHold = 1; const hs = G.h, h = G.heart, x = h.x < WW / 2 ? WW - 110 : 110, y = h.y < WH / 2 ? WH - 120 : 120;
      hs.zones.push({ id: ++hs.zid, x, y, r: VXZR, p: 1, s: 4, n: 0, nb: 0, t: G.t }); const t = spawn('watch', x, y); t.prog = 1; hBuildDone(t); if (lv > 1) { t.wlv = 2; XBT.sim(.1); t.mhp = Math.round(t.mhp * 1.25); t.hp = t.mhp }
      const L = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, e = spawn(i % 4 === 3 ? 'spitter' : k || 'skitter', x + Math.cos(a) * 170, y + Math.sin(a) * 170); e.ord = 'amove'; e.tx = x; e.ty = y; e.gx = x; e.gy = y; e.ptx = NaN; L.push(e) }
      let tt = 0; while (!t.dead && tt < 90 && L.some(e => !e.dead)) { XBT.sim(.5); for (const e of L) if (!e.dead && e.ord !== 'attack' && (e.ord !== 'amove' || e.tx !== x || e.ty !== y)) { e.ord = 'amove'; e.tx = x; e.ty = y; e.gx = x; e.gy = y; e.ptx = NaN } tt += .5 }
      return { lv, n, t: tt, alive: !t.dead, hp: Math.round(t.dead ? 0 : t.hp), kills: L.filter(e => e.dead).length }
    }, lv, n, k);
    const w1 = await wave(1, 12), w2 = await wave(2, 12), w3 = await wave(1, 24), w4 = await wave(2, 24);
    console.log('  tower vs wave', JSON.stringify([w1, w2, w3, w4]));
    ok(w1.kills >= 4 && w1.kills < 12 + 1, 'a lone MK I tower thins a wave of 12 (no troops): ' + w1.kills + ' kills, ' + (w1.alive ? 'stands ' + w1.hp : 'falls after ' + w1.t + ' s'));
    ok(w2.kills > w1.kills || w2.alive, 'MK II holds better: ' + w2.kills + ' kills');
    ok(!w3.alive || w3.kills < 24, 'a lone tower does not beat a wave of 24 alone: ' + w3.kills + ' kills, ' + (w3.alive ? 'stands' : 'falls after ' + w3.t + ' s'));
    // the jeep against skitters: it gets away, with damage
    r = await run(() => {
      XBT.startH(1, 31, 0); G.vxHold = 1; const h = G.heart, x = h.x < WW / 2 ? WW - 80 : 80, y = WH / 2, j = spawn('jeep', x, y), L = [];
      for (let i = 0; i < 8; i++) { const e = spawn('skitter', x + (x < WW / 2 ? 1 : -1) * (14 + i * 3), y + (i % 3 - 1) * 6); e.ord = 'attack'; e.tgt = j; L.push(e) } selectOnly([j]);
      const gy = y > WH / 2 ? 40 : WH - 40; cmdMove(x, gy, 'move'); let t = 0; while (t < 12 && !j.dead) { XBT.sim(.5); t += .5 } const d = Math.abs(j.y - y);
      return { alive: !j.dead, hp: Math.round(j.hp), d: Math.round(d), t }
    });
    console.log('  jeep vs 8 skitters', JSON.stringify(r));
    ok(r.alive && r.hp < 220 && r.d > 200, 'a jeep runs from 8 skitters and gets away hurt: ' + JSON.stringify(r));
    r = await run(() => {
      XBT.startH(1, 31, 0); G.vxHold = 1; const h = G.heart, x = h.x < WW / 2 ? WW - 80 : 80, y = WH / 2, j = spawn('jeep', x, y), L = [];
      for (let i = 0; i < 6; i++) { const e = spawn('skitter', x + (x < WW / 2 ? 1 : -1) * (10 + i * 2), y + (i % 3 - 1) * 4); e.ord = 'attack'; e.tgt = j; L.push(e) } let t = 0; while (t < 30 && !j.dead) { XBT.sim(.5); t += .5 }
      return { dead: !!j.dead, t }
    });
    console.log('  parked jeep vs 6 skitters', JSON.stringify(r));
    ok(r.dead && r.t >= 6, 'a parked jeep (no gun) dies to 6 skitters, but not at once: ' + r.t + ' s');
  }

  const ge = await p.evaluate(() => XBT.err());
  ok(!errs.length && !ge, 'no page errors ' + errs.join(' / ') + (ge || ''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
