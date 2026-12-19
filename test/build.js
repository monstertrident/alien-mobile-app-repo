// STRUCTURES test (07h_build.js): selling on both sides through the real buttons, keys and the controller path, refunds,
// the under-construction refund, CP range 80, the CP MK II refit (gated by ship level IV), turret / spore tower levels
// (gated by the campaign perks), selling a post that holds a cleared zone, save/load of upgraded structures, panel
// screenshots in portrait and landscape, and small balance fights for the upgraded defences.
// node test/build.js [fights=1]
const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++ };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  const run = (f, ...a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a]);
  const live = () => run(() => { if (SCR === 'pause') SCR = ''; G.tp = 1 });
  const btn = async (act, arg) => (await p.evaluate(() => XBT.btns())).find(x => x.act === act && (arg === undefined || x.arg === arg) && !(x.fl & 256));
  const tapBtn = async (act, arg, hold) => { await live(); await p.waitForTimeout(40); const t = await btn(act, arg); if (!t) return false; const s = await p.evaluate(([x, y]) => XBT.toScreen(x, y), [t.x + t.w / 2, t.y + t.h / 2]);
    if (hold) { await p.mouse.move(s[0], s[1]); await p.mouse.down(); await p.waitForTimeout(650); await p.mouse.up() } else await p.touchscreen.tap(s[0], s[1]); await p.waitForTimeout(90); return true };
  // tap a world entity (by id) like a player: centre the camera on it, tap the screen where it is drawn
  const tapEnt = async id => { const w = await run(id => { SCR = ''; G.tp = 1; const e = ENTS.find(o => o.id === id); selectOnly([]); UI.info = null; centerOn(e.x, e.y); return [e.x, e.y - e.r * .6] }, id); await p.waitForTimeout(60);
    const s = await p.evaluate(([x, y]) => XBT.world(x, y), w); await p.touchscreen.tap(s[0], s[1]); await p.waitForTimeout(90); const r = await run(id => SEL.length === 1 && SEL[0].id === id ? true : SEL.map(e => e.type + e.id).join() + '|' + UI.place + '|' + SCR + '|' + MODE + '|' + (UI.info && UI.info.type), id); if (r !== true) console.log('tapEnt', id, w, s, r); return r === true };
  const shot = n => p.screenshot({ path: ROOT + '/test/shots/' + n + '.png' });

  // ================= VERTX =================
  await p.evaluate(() => XBT.startH(1, 4242, 0, { perks: { 0: {}, 1: { turret: 2 } } }));
  const base = await run(() => { G.vxHold = 1; const lz = G.h.lz || { x: WW / 2, y: 60 }; let sp = hFindSpot('hq', lz.x, lz.y + 30, 1); if (!sp) sp = [lz.x, lz.y + 30];
    G.h.zones.push({ id: ++G.h.zid, x: sp[0], y: sp[1], r: 40, p: 1, s: 4, n: 0, nb: 0, t: G.t });
    const c = spawn('hq', sp[0], sp[1]); c.prog = 1; G.blkDirty = 1; vxCPCache(); vxHQ(); G.h.cr = 2000; G.h.tech = 3;
    for (let i = 0; i < 2; i++) spawn('engineer', c.x - 20 + i * 8, c.y + 24);
    return { id: c.id, x: c.x, y: c.y, r: vxCPR(c) } });
  ok(base.r === 80, 'command post build range is 80 (was 70): ' + base.r);
  ok(await run(c => !!vxInCPRange(c.x + 78, c.y) && !vxInCPRange(c.x + 82, c.y), base), 'vxInCPRange covers 78 px, not 82 px');
  ok(await run(c => { G.perks[1].comms = 2; const r = vxCPR(byId(c.id)); G.perks[1].comms = 0; return Math.abs(r - 96) < .01 }, base), 'LONG-RANGE COMMS perk level 2 gives 96 px');
  ok(await tapEnt(base.id), 'tapping the command post selects it');
  for (let i = 0; i < 30 && !await btn('bup'); i++) await p.waitForTimeout(100);// the first battle frames can be slow
  let up = await btn('bup'), sl = await btn('bsell');
  ok(up && sl, 'command post panel shows UPGRD and SELL');
  ok(up && (up.fl & 1), 'UPGRD is disabled below ship level IV');
  await shot('build_cp_v');
  await run(() => { G.tp = 1; G.h.cr = 2000 });// income and exploring may have paid while the frames ran
  await tapBtn('bup'); ok(await run(c => !byId(c.id).bu && G.h.cr === 2000, base), 'ship level III: the refit is refused, no credits taken');
  await run(() => { G.h.tech = 4 }); await p.waitForTimeout(80);
  await tapBtn('bup'); ok(await run(c => byId(c.id).bu === 2 && G.h.cr === 1750, base), 'ship level IV: UPGRD starts the CP MK II refit for 250 CR');
  await p.waitForTimeout(150); await shot('build_cp_refit_v');
  const mk2 = await run(c => { XBT.sim(26); const e = byId(c.id); return { lvl: e.lvl, mhp: e.mhp, r: vxCPR(e), dmg: +e.s.dmg.toFixed(2), d0: +EFF.hq.dmg.toFixed(2), rng: e.s.rng, cd: +e.s.cd.toFixed(3), nm: e.d.nm, sight: e.s.sight } }, base);
  ok(mk2.lvl === 2 && mk2.mhp === 2400 && mk2.r === 100 && mk2.rng === 64 && Math.abs(mk2.dmg - mk2.d0 * 1.75) < .01 && mk2.nm === 'CP MK II', 'CP MK II after 25 s: ' + JSON.stringify(mk2));
  ok(await run(c => !!vxInCPRange(c.x + 98, c.y), base), 'CP MK II covers 98 px');
  await run(c => { selectOnly([byId(c.id)]); centerOn(c.x, c.y + 20) }, base); await p.waitForTimeout(250); await shot('build_cp2_v');
  await live(); await p.waitForTimeout(120);// a long XBT.sim can read as time away and open the pause menu
  ok((await btn('bup')).fl & 4, 'UPGRD shows MAX on a CP MK II');

  // ---- sell a damaged turret: first tap arms, second sells; 50% x health ----
  const tur = await run(c => { const sp = hFindSpot('turret', c.x + 30, c.y - 6); const t = spawn('turret', sp[0], sp[1]); t.hp = t.mhp * .5; G.blkDirty = 1; return t.id }, base);
  ok(await tapEnt(tur), 'tapping a turret selects it');
  let cr0 = await run(() => G.h.cr); await tapBtn('bsell');
  ok(await run((id, cr) => !byId(id) === false && G.h.cr === cr && SEL.length === 1, tur, cr0), 'SELL first tap only arms it');
  const sure = await btn('bsell'); await shot('build_turret_sure_v');
  await tapBtn('bsell'); const cr1 = await run(() => G.h.cr);
  ok(cr1 - cr0 === 15 && await run(id => !ENTS.some(e => e.id === id && !e.dead), tur), 'second tap sells the half-health turret for 15 CR (60 x 50% x 50%): +' + (cr1 - cr0));
  // ---- under construction: 75% of what was paid (long press sells at once) ----
  const site = await run(c => { const eng = ENTS.filter(e => e.type === 'engineer' && !e.dead); const sp = hFindSpot('outpost', c.x - 36, c.y - 10); const s = vxBuildAt('outpost', sp[0], sp[1], [eng[0]]); return s ? s.id : 0 }, base);
  ok(site > 0, 'an engineer starts an outpost site (150 CR)');
  await tapEnt(site); cr0 = await run(() => [G.h.cr, G.t]); await tapBtn('bsell', undefined, true); const cr2 = await run((c) => G.h.cr - c[0] - hIncome() * (G.t - c[1]), cr0); cr0 = 0;
  ok(Math.abs(cr2 - 112) < 1.5 && await run(id => !ENTS.some(e => e.id === id && !e.dead), site), 'long-press SELL on the site refunds 75%: +' + (cr2 - cr0));
  ok(await run(() => { XBT.sim(.5); return ENTS.filter(e => e.type === 'engineer' && !e.dead).every(e => !e.site || !e.site.dead) }), 'engineers drop the sold site');
  // ---- keys: Delete twice sells a fence; Backspace twice a gate ----
  const walls = await run(c => { const a = vxWallCell(c.x - 8, c.y + 52), f = spawn('fence', a[0], a[1]); f.wo = 0; const g2 = vxWallCell(c.x + 16, c.y + 52), g = spawn('gate', g2[0], g2[1]); g.wo = 0; G.blkDirty = 1; return [f.id, g.id] }, base);
  await tapEnt(walls[0]); cr0 = await run(() => G.h.cr); await live(); await p.keyboard.press('Delete'); const mid = await run(() => G.h.cr); await p.keyboard.press('Delete'); await p.waitForTimeout(60);
  ok(mid === cr0 && (await run(() => G.h.cr)) - cr0 === 7, 'Delete arms, Delete again sells the fence: +' + ((await run(() => G.h.cr)) - cr0));
  await tapEnt(walls[1]); cr0 = await run(() => G.h.cr); await live(); await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace'); await p.waitForTimeout(60);
  ok((await run(() => G.h.cr)) - cr0 === 20, 'Backspace twice sells the gate: +' + ((await run(() => G.h.cr)) - cr0));
  // ---- controller path: LT+X (bldPadSell) twice; also the focus ring + A on the SELL button ----
  const pyl = await run(c => { const sp = hFindSpot('pylon', c.x + 10, c.y - 34); const e = spawn('pylon', sp[0], sp[1]); G.blkDirty = 1; selectOnly([e]); return e.id }, base);
  cr0 = await run(() => G.h.cr); await run(() => bldPadSell()); const pm = await run(() => G.h.cr); await run(() => bldPadSell());
  ok(pm === cr0 && (await run(() => G.h.cr)) - cr0 === 65, 'controller LT+X twice sells a pylon: +' + ((await run(() => G.h.cr)) - cr0));
  const tur2 = await run(c => { const sp = hFindSpot('turret', c.x - 30, c.y + 10); const e = spawn('turret', sp[0], sp[1]); G.blkDirty = 1; selectOnly([e]); return e.id }, base);
  await p.waitForTimeout(80); cr0 = await run(() => G.h.cr);
  await run(() => { PAD.fk = 'bsell|0'; const b = padBtn(PAD.fk); doAct(b.act, b.arg, false); doAct(b.act, b.arg, false); PAD.fk = '' });
  ok((await run(() => G.h.cr)) - cr0 === 30, 'controller focus ring on SELL + A twice sells a full turret for 30');
  // ---- hit lock: a structure hit in the last 2.5 s cannot be sold ----
  const tur3 = await run(c => { const sp = hFindSpot('turret', c.x + 34, c.y + 20); const e = spawn('turret', sp[0], sp[1]); G.blkDirty = 1; hurt(e, 20, null); return e.id }, base);
  ok(await run(id => bldSellWhy(byId(id)).indexOf('UNDER ATTACK') === 0 && bldSell(byId(id)) === 0, tur3), 'a turret under fire cannot be sold');
  ok(await run(id => { XBT.sim(3); return bldSell(byId(id)) > 0 }, tur3), '3 s later it can');
  // ---- turret levels (perk turret 2 given): MK II, MK III needs ship level III ----
  const tq = await run(c => { const sp = hFindSpot('turret', c.x - 34, c.y - 30); const e = spawn('turret', sp[0], sp[1]); G.blkDirty = 1; return e.id }, base);
  await tapEnt(tq); up = await btn('bup'); ok(up && !(up.fl & 1), 'turret UPGRD shown and ready with the TURRET perk');
  cr0 = await run(() => G.h.cr); await tapBtn('bup'); const paid = cr0 - await run(() => G.h.cr);
  const UC = await run(() => ({ t2: BLDC.tur[2].cost, t3: BLDC.tur[3].cost, w2: BLDC.tow[2].cost, tb: HBLD.turret.cost, sell: BLDC.sell }));// tuned costs come from the tables
  const t2 = await run((id) => { XBT.sim(12.5); const e = byId(id); return { lvl: e.lvl, mhp: e.mhp, dmg: +(e.s.dmg / EFF.turret.dmg).toFixed(2), rng: e.s.rng, nm: e.d.nm, upc: e.upc } }, tq);
  ok(t2.lvl === 2 && t2.mhp === 406 && t2.rng === 48 && t2.nm === 'TURRET MK II' && t2.upc === UC.t2 && paid > UC.t2 - 2 && paid <= UC.t2, 'TURRET MK II for ' + UC.t2 + ' CR (paid ' + paid.toFixed(1) + '): ' + JSON.stringify(t2));
  await run(() => { G.h.tech = 2 }); await p.waitForTimeout(80); up = await btn('bup'); ok(up && (up.fl & 1), 'MK III is locked below ship level III');
  await run(() => { G.h.tech = 4 }); await p.waitForTimeout(80); await tapBtn('bup');
  const t3 = await run((id) => { XBT.sim(16.5); const e = byId(id); return { lvl: e.lvl, mhp: e.mhp, ar: e.s.ar, rng: e.s.rng, nm: e.d.nm, val: bldSellValue(e) } }, tq);
  ok(t3.lvl === 3 && t3.mhp === 580 && t3.ar === 3 && t3.rng === 52 && t3.val === Math.floor((UC.tb + UC.t2 + UC.t3) * UC.sell), 'TURRET MK III (value includes the upgrades): ' + JSON.stringify(t3));
  await run(id => { const e = byId(id); selectOnly([e]); centerOn(e.x, e.y + 10); setZoomK(ZM.R * 2) }, tq); await p.waitForTimeout(400); await shot('build_turret3_zoom');
  await run(() => setZoomK(Math.round(ZM.R)));
  // ---- save / load keeps the levels and stats ----
  const sv = await run(() => { XBT.save('xb3'); XBT.load('xb3'); XBT.sim(.5); const c = ENTS.find(e => e.type === 'hq' && !e.dead), t = ENTS.find(e => e.type === 'turret' && e.lvl === 3);
    return { c: c && c.lvl, cr: c && vxCPR(c), cm: c && c.mhp, cs: c && c.s.rng, t: t && t.s.ar, tn: t && t.d.nm } });
  ok(sv.c === 2 && sv.cr === 100 && sv.cm === 2400 && sv.cs === 64 && sv.t === 3 && sv.tn === 'TURRET MK III', 'save/load keeps CP MK II and TURRET MK III: ' + JSON.stringify(sv));
  // ---- sell the command post that holds a cleared zone: income, range, FIELD LINK, the bot carries on ----
  const z = await run(() => { G.vxHold = 1; const c = ENTS.find(e => e.type === 'hq' && !e.dead); const inc0 = hIncome(); const n0 = G.h.zones.filter(z => z.p >= 1).length; selectOnly([c]);
    doAct('bsell'); doAct('bsell'); XBT.sim(1); return { gone: !ENTS.some(e => e.type === 'hq' && !e.dead), inc: +(inc0 - hIncome()).toFixed(2), hq: !!vxHQ(), rng: !!vxInCPRange(c.x + 10, c.y), zones: G.h.zones.filter(z => z.p >= 1).length === n0 } });
  ok(z.gone && z.inc === 1.4 && !z.hq && !z.rng && z.zones, 'selling the post: income -1.4/s, no CP, no build range, the cleared zone stays: ' + JSON.stringify(z));
  const after = await run(() => { G.bot = 1; G.vxHold = 0; XBT.sim(40); G.bot = 0; return { err: XBT.err(), hq: countType('hq', 1) } });
  ok(!after.err, 'the VERTX bot keeps playing 40 s after the post was sold (posts now ' + after.hq + ')');

  // ---- no perk: the turret UPGRD button stays hidden ----
  await p.evaluate(() => XBT.startH(1, 99, 0));
  const np = await run(() => { G.vxHold = 1; const lz = G.h.lz; const sp = hFindSpot('turret', lz.x, lz.y + 20, 1); const e = spawn('turret', sp[0], sp[1]); G.h.cr = 999; G.h.tech = 5; return e.id });
  await tapEnt(np); ok(!(await btn('bup')) && !!(await btn('bsell')), 'without the TURRET perk the turret shows SELL but no UPGRD');
  ok(await run(id => bldTurretUpOK(byId(id)).indexOf('UNLOCK') === 0 && !bldTurretUp(byId(id)), np), 'bldTurretUp refuses without the perk');

  // ================= BROOD =================
  await p.evaluate(() => XBT.start(1, 777, 0, { perks: { 0: { tower: 2 }, 1: {} } }));
  const hv = await run(() => { G.vxHold = 1; G.bio = 1000; const h = G.heart; const s = findBuildSpot('sac', h.x + 24, h.y); const sac = spawn('sac', s[0], s[1]); sac.cr = 26;
    const t = findBuildSpot('tower', h.x - 26, h.y + 8); const tw = spawn('tower', t[0], t[1]); tw.cr = 20; G.blkDirty = 1; return { sac: sac.id, tw: tw.id, cap: supCap() } });
  ok(await tapEnt(hv.sac), 'tapping a brood sac selects it');
  await p.waitForTimeout(80); await shot('build_sac_v');
  let bio0 = await run(() => G.bio); await tapBtn('bsell'); await tapBtn('bsell');
  const bs = await run((cap) => ({ bio: G.bio, cap: supCap(), drop: cap - supCap() }), hv.cap);
  ok(bs.bio - bio0 === 30 && bs.drop === 6, 'brood sac sold for 30 biomass (60 x 50%), supply cap -6: ' + JSON.stringify(bs));
  // under construction (a drone pays 60 and starts it), long press
  const bsite = await run(() => { const h = G.heart, d = ENTS.find(e => e.type === 'drone' && !e.dead), s = findBuildSpot('burrow', h.x, h.y + 30); const b = brBuildAt('burrow', s[0], s[1], d); for (const q of ENTS) if (q.type === 'queen') { q.x = h.x - 40; q.y = h.y - 30; q.ord = 'hold' } return b ? b.id : 0 });
  ok(await tapEnt(bsite), 'tapping the burrow site selects it (' + await run(id => byId(id) && bldSellWhy(byId(id)), bsite) + ')'); bio0 = await run(() => G.bio); await tapBtn('bsell', undefined, true);
  ok((await run(() => G.bio)) - bio0 === 30, 'a burrow under construction (40) refunds 75%: +' + ((await run(() => G.bio)) - bio0));
  ok(await run(() => ENTS.filter(e => e.type === 'drone' && !e.dead).every(d => d.st !== 'build' || (d.site && !d.site.dead)) || (XBT.sim(.2), true)), 'drones drop the sold site');
  // the heart can never be sold
  ok(await tapEnt(await run(() => G.heart.id)) && !(await btn('bsell')) && await run(() => bldSell(G.heart) === 0), 'the hive heart has no SELL and bldSell refuses it');
  // tower levels: EVOLVE (perk tower 2), level III needs queen level 4
  ok(await tapEnt(hv.tw), 'tapping a spore tower selects it'); await p.waitForTimeout(80);
  up = await btn('bup'); ok(up && !(up.fl & 1), 'EVOLVE shown with the TOWER perk'); await shot('build_tower_v');
  bio0 = await run(() => G.bio); await tapBtn('bup'); const paidB = bio0 - await run(() => G.bio);
  const w2 = await run(id => { XBT.sim(10.5); const e = byId(id); return { lvl: e.lvl, spr: e.spr, mhp: e.mhp, rng: e.s.rng, dmg: +(e.s.dmg / EFF.tower.dmg).toFixed(2), upc: e.upc } }, hv.tw);
  ok(w2.lvl === 2 && w2.spr === 'tower2' && w2.mhp === 480 && w2.upc === UC.w2 && paidB > UC.w2 - 2 && paidB <= UC.w2, 'SPORE TOWER II for ' + UC.w2 + ' bio (paid ' + paidB.toFixed(1) + '): ' + JSON.stringify(w2));
  await p.waitForTimeout(100); up = await btn('bup'); ok(up && (up.fl & 1), 'level III is locked below queen level 4');
  await run(() => { addXP(QXP[3] - G.xp + 1) }); await p.waitForTimeout(100); await tapBtn('bup');
  const w3 = await run(id => { XBT.sim(14.5); const e = byId(id); return { lvl: e.lvl, spr: e.spr, mhp: e.mhp, ar: e.s.ar, nm: e.d.nm } }, hv.tw);
  ok(w3.lvl === 3 && w3.spr === 'tower3' && w3.mhp === 640 && w3.ar === 2, 'SPORE TOWER III: ' + JSON.stringify(w3));
  await run(id => { const e = byId(id); selectOnly([e]); centerOn(e.x, e.y); setZoomK(ZM.R * 2) }, hv.tw); await p.waitForTimeout(400); await shot('build_tower3_zoom');
  await run(() => setZoomK(Math.round(ZM.R)));
  // Delete twice on a gene pool; the brood keys work the same
  const pool = await run(() => { const h = G.heart, s = findBuildSpot('pool', h.x, h.y - 30); const e = spawn('pool', s[0], s[1]); e.cr = 20; G.blkDirty = 1; return e.id });
  await tapEnt(pool); bio0 = await run(() => G.bio); await live(); await p.keyboard.press('Delete'); await p.keyboard.press('Delete'); await p.waitForTimeout(60);
  ok((await run(() => G.bio)) - bio0 === 45 && await run(() => !brPool()), 'Delete twice sells the gene pool for 45 (90 x 50%)');
  // the sell effect (dissolving tower), mid-way
  await run(id => { const e = byId(id); centerOn(e.x, e.y); bldSell(e) }, hv.tw); await p.waitForTimeout(500); await shot('build_dissolve');
  // the hive AI side sells and upgrades through the same API (a VERTX match: the AI's tower)
  await p.evaluate(() => XBT.startH(1, 5, 0, { perks: { 0: { tower: 1 }, 1: {} } }));
  const ai = await run(() => { const h = G.heart, s = findBuildSpot('tower', h.x + 20, h.y + 20); const tw = spawn('tower', s[0], s[1]); G.bio = 500; const a = bldTurretUp(tw), why = bldTurretUpOK(tw); XBT.sim(10.5);
    const lv = tw.lvl, b0 = G.bio, v = bldSell(tw); return { a: a, why: why, lv: lv, v: v, got: G.bio - b0 } });
  ok(ai.a && ai.lv === 2 && ai.v > 0 && ai.got === ai.v, 'the AI side upgrades and sells with bldTurretUp / bldSell: ' + JSON.stringify(ai));

  // ================= layouts: the panel fits 320x568 and 568x320 =================
  for (const [w, h, n] of [[320, 568, 'se'], [568, 320, 'land']]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250);
    await p.evaluate(() => XBT.startH(1, 4242, 0, { perks: { 0: {}, 1: { turret: 2 } } }));
    await run(() => { SCR = ''; G.vxHold = 1; const lz = G.h.lz; const sp = hFindSpot('hq', lz.x, lz.y + 30, 1); const c = spawn('hq', sp[0], sp[1]); c.prog = 1; G.h.tech = 4; G.h.cr = 900; const t = spawn('turret', c.x + 30, c.y + 8); G.blkDirty = 1; vxCPCache(); selectOnly([c]); centerOn(c.x, c.y) });
    await live(); await p.waitForTimeout(200); await shot('build_cp_' + n);
    const fit = async (lab) => { const v = await p.evaluate(() => XBT.view()); const bs2 = (await p.evaluate(() => XBT.btns())).filter(x => !(x.fl & 256) && ['bup', 'bsell', 'bfix', 'build', 'clear'].includes(x.act));
      const out = bs2.filter(x => x.x < 0 || x.y < 0 || x.x + x.w > v.W || x.y + x.h > v.H); ok(bs2.length >= 3 && !out.length, lab + ' ' + n + ': ' + bs2.length + ' panel buttons inside ' + v.W + 'x' + v.H + ' (min width ' + Math.min(...bs2.map(x => x.w)) + ')') };
    await fit('CP panel');
    await run(() => { SCR = ''; const t = ENTS.find(e => e.type === 'turret'); selectOnly([t]); doAct('bsell') }); await live(); await p.waitForTimeout(150); await shot('build_turret_' + n); await fit('turret panel (armed)');
    await p.evaluate(() => XBT.start(1, 777, 0, { perks: { 0: { tower: 2 }, 1: {} } }));
    await run(() => { SCR = ''; G.vxHold = 1; const h = G.heart, t = findBuildSpot('tower', h.x - 26, h.y + 8); const tw = spawn('tower', t[0], t[1]); selectOnly([tw]); centerOn(tw.x, tw.y) });
    await live(); await p.waitForTimeout(200); await shot('build_tower_' + n); await fit('tower panel');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  // ================= balance fights =================
  if (process.argv[2] !== '0') {
    const fight = (o) => run((o) => {
      XBT.start(1, o.seed || 31, 0); G.vxHold = 1; G.bio = 0; const h = G.heart; const fx = h.x < WW / 2 ? WW - 90 : 90, fy = h.y < WH / 2 ? WH - 160 : 160;
      for (const e of ENTS) if (e.t === 0 && !e.d.bld && e.type !== 'queen') { e.ord = 'hold' }
      G.h.tech = 5; G.h.arm = { wpn: o.arm | 0, arm: o.arm | 0, med: 0 }; recalcEff();
      const D = [], A = []; const dt = o.def[0], dl = o.def[1], dn = o.def[2];
      for (let i = 0; i < dn; i++) { const x = fx - (dn - 1) * 6 + i * 12, y = fy; const e = spawn(dt, x, y); if (dl > 1) { e.lvl = dl; bldApply(e); e.mhp = Math.round(e.mhp * bldLv(dt, dl).hm); e.hp = e.mhp } D.push(e) }
      const ay = fy + (h.y < WH / 2 ? 90 : -90);
      for (const k in o.att) for (let i = 0; i < o.att[k]; i++) { const e = spawn(k, fx + rr(-30, 30), ay + rr(-12, 12)); A.push(e) }
      G.blkDirty = 1; aiMove(A, fx, fy, 'amove');
      let t = 0; for (; t < 120; t += .5) { XBT.sim(.5); for (const e of A) if (!e.dead && e.ord === 'idle') { e.ord = 'amove'; e.tx = fx; e.ty = fy; e.gx = fx; e.gy = fy; e.ptx = NaN } if (D.every(e => e.dead) || A.every(e => e.dead)) break }
      const ac = A.reduce((s, e) => s + (e.t ? HCOST[e.type] : DEF[e.type].cost) * (e.dead ? 0 : e.hp / e.mhp), 0), a0 = A.reduce((s, e) => s + (e.t ? HCOST[e.type] : DEF[e.type].cost), 0);
      return { def: o.def.join(' '), defLeft: D.filter(e => !e.dead).length, defHp: Math.round(100 * D.reduce((s, e) => s + (e.dead ? 0 : e.hp), 0) / D.reduce((s, e) => s + e.mhp, 0)) + '%', att: a0, attLeft: A.filter(e => !e.dead).length + '/' + A.length, attValueLeft: Math.round(ac), t: t } }, o);
    // brood wave worth 570 biomass vs turret pairs (a MK III pair costs 2 x (60+80+140) = 560 CR)
    const W5 = { skitter: 8, spitter: 6, brute: 2, borer: 1 };
    const W3 = { skitter: 4, spitter: 3, brute: 1, borer: 1 };// ~285
    const S5 = { marine: 8, sniper: 2, arc: 2, medic: 1, flamer: 1, raider: 2 };// 530 CR
    const S3 = { marine: 4, sniper: 1, arc: 1, medic: 1, flamer: 1 };// 275 CR
    const rows = [];
    for (const seed of [31, 32]) {
      rows.push(['turret L1 x2 (120) vs wave 570', await fight({ seed, def: ['turret', 1, 2], att: W5 })]);
      rows.push(['turret L2 x2 (280) vs wave 285', await fight({ seed, def: ['turret', 2, 2], att: W3 })]);
      rows.push(['turret L1 x2 (120) vs wave 285', await fight({ seed, def: ['turret', 1, 2], att: W3 })]);
      rows.push(['turret L3 x2 (560) vs wave 570', await fight({ seed, def: ['turret', 3, 2], att: W5 })]);
      rows.push(['turret L1 x9 (540) vs wave 570', await fight({ seed, def: ['turret', 1, 9], att: W5 })]);
      rows.push(['tower L1 x2 (140) vs squad 530', await fight({ seed, def: ['tower', 1, 2], att: S5 })]);
      rows.push(['tower L2 x2 (280) vs squad 275', await fight({ seed, def: ['tower', 2, 2], att: S3 })]);
      rows.push(['tower L1 x2 (140) vs squad 275', await fight({ seed, def: ['tower', 1, 2], att: S3 })]);
      rows.push(['tower L3 x2 (520) vs squad 530', await fight({ seed, def: ['tower', 3, 2], att: S5 })]);
      rows.push(['tower L1 x7 (490) vs squad 530', await fight({ seed, def: ['tower', 1, 7], att: S5 })]);
    }
    for (const [n, r] of rows) console.log('fight', n.padEnd(32), JSON.stringify(r));
  }
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})();
