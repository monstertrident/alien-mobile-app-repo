// Dreadcrown units (src/07i_elite.js). usage: node test/elite.js [aiMinutes=40] [aiSeeds=41,42]
// The Brood Empress (stats, whole-planet hive, faster eggs, save/load, death), DOMINION (API, key G, panel button, controller
// RS, weight cap, the turned troops fight their friends, collapse, cooldown), royals, the Command Citadel (size, guns,
// whole-planet buildable), the fall -> the Commander -> RALLY -> his death loses the battle, the COMMANDER DISCOUNT (prices,
// e.paid, reset), short balance fights, and AI-vs-AI matches on Dreadcrown worlds. Exit code 1 on a failure or page error.
const ROOT = require('path').resolve(__dirname, '..');
const { chromium, devices } = require('playwright');
const mins = +(process.argv[2] || 40), seeds = (process.argv[3] || '41,42').split(',').map(Number);
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | '))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  const R = (f, a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a || []]);
  const live = () => R(() => { lastTs = 0; SCR = ''; MODE = 'game' });
  // helper in the page: VERTX troops next to the Empress
  const troops = (n, mech) => R((n, mech) => { const q = G.queen, L = []; for (let i = 0; i < n; i++) { const o = spawn('marine', q.x + 30 + (i % 4) * 6, q.y + 6 + Math.floor(i / 4) * 6); o.ord = 'hold'; L.push(o.id) } if (mech) { const m = spawn('mech', q.x + 24, q.y + 24); m.ord = 'hold'; L.push(m.id) } return L }, [n, mech ? 1 : 0]);
  const turned = () => R(() => ENTS.filter(e => e.dom > 0 && !e.dead).length);

  // ---------------- the Brood Empress ----------------
  let r = await R(() => {
    const st = elTestStart({ side: 0, diff: 1, seed: 7, size: 'medium', cit: 0 }); XBT.sim(.1); const q = G.queen, h = G.heart, c = (x, y) => CREEP[(y | 0) * WW + (x | 0)];
    return { st, emp: q.emp, isD: q.d === DEF.empress, mhp: q.mhp, r: q.r, ultra: DEF.ultra.hp, qr: DEF.queen.r, alive: eliteAlive(0), far: [c(6, 6), c(WW - 6, WH - 6), c(WW / 2, 6), c(6, WH / 2)], base: c(h.x, h.y + h.r + 3), boss: DEF.empress.boss }
  });
  ok(r.emp === 1 && r.isD && r.alive && r.st[0].alive === 1, 'the queen is crowned the BROOD EMPRESS (eliteAlive, eliteState)');
  ok(r.mhp >= r.ultra * 1.4 && r.r >= r.qr * 2, 'Empress is huge: health ' + r.mhp + ' (ultra ' + r.ultra + '), radius ' + r.r);
  ok(r.far.every(v => v === 2), 'whole planet is hive: the far edges carry Empress creep (2): ' + r.far);
  ok(r.base === 1, 'hive-structure creep stays type 1 by the heart');
  r = await R(() => { G.bio = 999; G.layCd = 0; layEgg(); const raw = G.layCd; XBT.sim(1 / 30); return { raw, after: G.layCd } });
  ok(r.raw > 0 && r.after < r.raw * .6, 'the Empress lays faster: egg cooldown ' + r.raw.toFixed(2) + ' -> ' + r.after.toFixed(2));

  // ---------------- DOMINION ----------------
  r = await R(() => {
    const q = G.queen, x = q.x + 30, y = q.y + 6, L = [];
    for (let i = 0; i < 5; i++) L.push(spawn('marine', x + i * 6, y + (i % 2) * 6)); L.push(spawn('mech', x + 6, y + 16)); L.push(spawn('sniper', x - 2, y + 14));
    const far = spawn('marine', q.x + 220, q.y); L.push(far); for (const o of L) o.ord = 'hold';
    const why0 = eliteDominionWhy(), T = eliteDominionTargets(), w = T.w, n = T.n, ids = T.list.map(o => o.id);
    const cast = eliteDominion(), tr = ENTS.filter(e => e.dom > 0);
    return { why0, w, n, cast, nt: tr.length, t0: tr.every(e => e.t === 0), farT: far.t, cd: Math.round(G.el.dcd), why1: eliteDominionWhy(), same: tr.every(e => ids.includes(e.id)) }
  });
  ok(r.why0 === '' && r.cast === r.n && r.nt === r.n && r.n >= 4, 'DOMINION turns ' + r.n + ' troops (weight ' + r.w + ')');
  ok(r.w <= 6 && r.t0 && r.same && r.farT === 1, 'weight cap 6 (a walker weighs 2), turned troops are brood, a far marine is untouched');
  ok(r.cd === 100 && /RECHARGES/.test(r.why1), 'cooldown 100 s: ' + r.why1);
  r = await R(() => {
    let hitFriend = 0, hitBrood = 0; const T = ENTS.filter(e => e.dom > 0), V = ENTS.filter(e => e.t === 1 && !e.dead && !e.d.bld && !(e.dom > 0) && dd(e.x, e.y, G.queen.x, G.queen.y) < 120 * 120);
    for (let i = 0; i < 30; i++) { XBT.sim(.25); for (const o of T) if (!o.dead && o.tgt && !o.tgt.dead) { if (o.tgt.t === 1) hitFriend = 1; if (o.tgt.t === 0) hitBrood = 1 } }
    return { hitFriend, hitBrood, vxHurt: V.some(e => e.dead || e.hp < e.mhp), left: T.filter(o => !o.dead).length }
  });
  ok(r.hitFriend && !r.hitBrood && r.vxHurt, 'turned troops fight their friends (and never the brood) ' + JSON.stringify(r));
  r = await R(() => { XBT.sim(14); return { left: ENTS.filter(e => e.dom > 0 && !e.dead).length, dn: G.el.dn } });
  ok(r.left === 0 && r.dn >= 4, 'turned troops collapse after 20 s');
  // key G (keyboard), the DOMIN panel button (touch), the RS button (controller)
  await R(() => { G.el.dcd = 0 }); await troops(3); await live(); await p.waitForTimeout(120);
  let t0 = await turned(); await p.keyboard.press('KeyG'); await p.waitForTimeout(60);
  ok(await turned() > t0, 'key G casts DOMINION');
  await R(() => { G.el.dcd = 0; for (const e of ENTS) if (e.dom > 0) { elDomKill(e); e.dead = 1 } }); await troops(3); await live(); await p.waitForTimeout(150);
  for (const [w, h] of [[390, 844], [320, 568], [568, 320]]) {
    await p.setViewportSize({ width: w, height: h }); await live(); await p.waitForTimeout(200);
    const s = await R(() => { const B = XBT.btns(), d = B.find(x => x.act === 'dominion'); return { d, W, H } });
    ok(s.d && !(s.d.fl & 1) && s.d.x >= 0 && s.d.y >= 0 && s.d.x + s.d.w <= s.W && s.d.y + s.d.h <= s.H, 'DOMIN button on screen and ready at ' + w + 'x' + h + (s.d ? ' (' + [s.d.x, s.d.y, s.d.w, s.d.h] + ' of ' + s.W + 'x' + s.H + ')' : ''));
  }
  await p.setViewportSize({ width: 390, height: 844 }); await live(); await p.waitForTimeout(200);
  t0 = await turned();
  const bt = (await R(() => XBT.btns())).find(x => x.act === 'dominion'); const sp = await R((x, y) => XBT.toScreen(x, y), [bt.x + bt.w / 2, bt.y + bt.h / 2]);
  await p.mouse.click(sp[0], sp[1]); await p.waitForTimeout(80);
  ok(await turned() > t0, 'tapping DOMIN casts it');
  r = await R(() => {
    G.el.dcd = 0; for (const e of ENTS) if (e.dom > 0) { elDomKill(e); e.dead = 1 } const q = G.queen; for (let i = 0; i < 3; i++) spawn('marine', q.x + 30 + i * 6, q.y + 8).ord = 'hold';
    const bt = []; for (let i = 0; i < 17; i++) bt.push({ pressed: false, value: 0 }); const gp = { connected: true, buttons: bt, axes: [0, 0, 0, 0] }, og = navigator.getGamepads;
    navigator.getGamepads = () => [gp]; MODE = 'game'; SCR = ''; padTick(1 / 60); bt[11].pressed = true; padTick(1 / 60); navigator.getGamepads = og; UI.pad = 0;
    return ENTS.filter(e => e.dom > 0 && !e.dead).length
  });
  ok(r > 0, 'controller RS casts DOMINION (' + r + ' turned)');
  r = await R(() => { G.el.dcd = 0; for (const e of ENTS) if (e.dom > 0) { elDomKill(e); e.dead = 1 } XBT.sim(.1); const why = eliteDominionWhy(); doAct('dominion'); return { why, n: ENTS.filter(e => e.dom > 0 && !e.dead).length, cd: G.el.dcd } });
  ok(r.why === 'NO VERTX TROOPS NEAR THE EMPRESS' && r.n === 0 && r.cd === 0, 'DOMINION refuses with no troops near (no cooldown spent): ' + r.why);

  // ---------------- royals ----------------
  r = await R(() => { const n0 = countType('royal', 0), a = eliteRoyals(3), n1 = countType('royal', 0), b = eliteRoyals(4), n2 = countType('royal', 0), c = eliteRoyals(2); return { n0, n1, n2, a, b, c } });
  ok(r.n1 === r.n0 + 1 && r.n2 === r.n1 + 2 && r.a === 1 && r.b === 2 && r.c === 0, 'eliteRoyals(3) adds a 3rd royal, eliteRoyals(4) two more (' + r.n0 + ' -> ' + r.n1 + ' -> ' + r.n2 + ')');

  // ---------------- save / load (mid DOMINION) ----------------
  r = await R(() => {
    G.el.dcd = 0; const q = G.queen; for (let i = 0; i < 3; i++) spawn('marine', q.x + 30 + i * 6, q.y + 8).ord = 'hold'; eliteDominion();
    const nt = ENTS.filter(e => e.dom > 0 && !e.dead).length, s = serialize(); elTestStart({ side: 0, diff: 1, seed: 8, size: 'medium', emp: 0, cit: 0 }); const off = eliteAlive(0);
    deserialize(s); XBT.sim(.1); const Q = G.queen, T = ENTS.filter(e => e.dom > 0 && !e.dead);
    return { nt, off, emp: Q.emp, isD: Q.d === DEF.empress, alive: eliteAlive(0), far: CREEP[(WH - 6) * WW + 6], n: T.length, t0: T.every(e => e.t === 0), cd: /RECHARGES/.test(eliteDominionWhy()) }
  });
  ok(!r.off && r.emp === 1 && r.isD && r.alive && r.far === 2, 'save/load keeps the Empress and her creep');
  ok(r.n === r.nt && r.t0 && r.cd, 'save/load keeps the turned troops (' + r.n + ') and the cooldown');

  // ---------------- the Empress dies ----------------
  // the creep recedes at the next creep pass (every 0.2 s of game time, whatever its phase): step until then, 1.5 s at most
  r = await R(() => { killE(G.queen, null); let t = 0; while (t < 1.5 && CREEP[(WH - 6) * WW + 6] !== 0) { XBT.sim(.05); t += .05 } const s = eliteState();
    return { dead: s[0].dead, alive: eliteAlive(0), far: CREEP[(WH - 6) * WW + 6], t: +t.toFixed(2), over: G.over, why: eliteDominionWhy() } });
  ok(r.dead === 1 && !r.alive && r.far === 0 && r.t <= .5 && !r.over, 'the Empress dies: eliteState dead, her creep withers at once, queen rules (the heart still stands) ' + JSON.stringify(r));
  r = await R(() => { XBT.sim(80); const q = G.queen; return { q: !!(q && !q.dead), emp: q ? q.emp | 0 : -1, dead: eliteState()[0].dead } });
  ok(r.q && r.emp === 0 && r.dead === 1, 'a queen reborn after her is a normal queen');

  // ---------------- the Command Citadel ----------------
  r = await R(() => { const st = elTestStart({ side: 1, diff: 1, seed: 21, size: 'medium', emp: 0 }); XBT.sim(2); const c = eliteCitadel(); return { c: !!c, type: c && c.type, mhp: c && c.mhp, r: c && c.r, st: eliteState()[1], hq: [DEF.hq.r, DEF.hq.hp], boss: DEF.citadel.boss && DEF.commander.boss } });
  ok(r.c && r.type === 'citadel' && r.st.cit === 1 && r.st.alive === 1, 'the COMMAND CITADEL stands once VERTX lands');
  ok(r.r >= r.hq[0] * 1.7 && r.mhp >= r.hq[1] * 4 && r.boss, 'citadel is huge: radius ' + r.r + ' (CP ' + r.hq[0] + '), health ' + r.mhp + ' (CP ' + r.hq[1] + '), never sold (boss)');
  r = await R(() => {
    const c = eliteCitadel(); let spot = null;
    for (let y = 30; y < WH - 30 && !spot; y += 20) for (let x = 30; x < WW - 30 && !spot; x += 20) if (!vxInCPRange(x, y) && dd(x, y, c.x, c.y) > 200 * 200 && vxPlaceWhy('turret', x, y) === '' && vxRuleWhy('hq', x, y) === '') spot = [x, y];
    return spot
  });
  ok(!!r, 'whole planet buildable while the citadel stands (a turret and a CP far from any command post / cleared zone' + (r ? ' at ' + r : '') + ')');
  const spot = r;
  r = await R(() => { const s = eliteState(), c = eliteCitadel(), i0 = hIncome(); killE(c, null); XBT.sim(.5); const m = eliteCommander(), st = eliteState()[1]; return { m: !!m, type: m && m.type, mhp: m && m.mhp, st, over: G.over, inc: i0 - hIncome(), any: eliteBuildAny() } });
  ok(r.m && r.type === 'commander' && r.st.cmd === 1 && r.st.alive === 1 && !r.over, 'the citadel falls: the COMMANDER walks out (health ' + r.mhp + ')');
  ok(!r.any && Math.abs(r.inc - 1) < .01, 'its income (+1/s) and the whole-planet building end with it');
  r = await R((sx, sy) => ({ t: vxPlaceWhy('turret', sx, sy), h: vxRuleWhy('hq', sx, sy) }), spot || [0, 0]);
  ok(r.t === 'OUTSIDE COMMAND POST RANGE' && r.h === 'NEEDS CLEARED GROUND', 'normal building rules after the fall: ' + r.t + ' / ' + r.h);
  r = await R(() => {
    const m = eliteCommander(), a = spawn('marine', m.x + 12, m.y), f = spawn('marine', m.x + 160, m.y); a.ord = f.ord = 'hold'; XBT.sim(.5);
    const t = G.queen || G.heart, m1 = dmgMul(a, t), ar = a.rly; a.rly = 0; const m0 = dmgMul(a, t); a.rly = ar; return { a: a.rly, f: f.rly || 0, k: m1 / m0 }
  });
  ok(r.a === 1.2 && r.f === 0 && Math.abs(r.k - 1.2) < .01, 'RALLY: troops near the Commander deal x' + r.k.toFixed(2) + ' damage');
  r = await R(() => { killE(eliteCommander(), null); XBT.sim(.2); const s = eliteState()[1]; return { over: G.over, won: G.won, dead: s.dead, alive: eliteAlive(1) } });
  ok(r.over && !r.won && r.dead === 1 && !r.alive, 'the Commander dies: VERTX lose the battle');
  r = await R(() => {
    // on the brood-player side nobody re-orders the brutes (the hive AI would pull them back)
    elTestStart({ side: 0, diff: 1, seed: 21, size: 'medium', emp: 0, citNow: 1 }); G.vxHold = 1; XBT.sim(.1);
    const c = eliteCitadel(), x = c.x, y = c.y + 70, L = []; for (let i = 0; i < 6; i++) L.push(spawn('brute', x - 15 + i * 6, y)); for (const o of L) o.ord = 'hold';
    let guns = 0; for (let i = 0; i < 16; i++) { XBT.sim(.25); if (c.gt0 || c.gt1) guns = 1 } return { lost: L.reduce((a, o) => a + (o.dead ? o.mhp : o.mhp - o.hp), 0), guns, dead: L.filter(o => o.dead).length }
  });
  ok(r.lost > 200 && r.guns, 'citadel guns (main gun + 2 cannons) fire: ' + Math.round(r.lost) + ' damage to 6 brutes in 4 s (' + r.dead + ' dead)');

  // ---------------- COMMANDER DISCOUNT ----------------
  r = await R(() => {
    elTestStart({ side: 1, diff: 1, seed: 22, size: 'medium', emp: 0 }); XBT.sim(1); const p0 = HBLD.hq.cost; eliteDiscount(1); const on = [HBLD.hq.cost, HBLD.turret.cost, HBLD.fence.cost], st = eliteState().disc;
    const c = eliteCitadel(), tu = spawn('turret', c.x + 60, c.y + 40); tu.prog = 1; eliteDiscount(0); const paid = tu.paid, off = HBLD.hq.cost; eliteDiscount(1);
    const s = serialize(); elTestStart({ side: 1, diff: 1, seed: 23, size: 'medium', emp: 0 }); const fresh = HBLD.hq.cost; deserialize(s); XBT.sim(.1);
    return { p0, on, st, paid, off, fresh, load: HBLD.hq.cost, cit: !!eliteCitadel() }
  });
  ok(r.p0 === 300 && r.on.join() === '180,36,9' && r.st === 1, 'COMMANDER DISCOUNT: every VERTX building 40% cheaper (' + r.on + ')');
  ok(r.paid === 36 && r.off === 300, 'a structure bought at the discount keeps e.paid = 36 when prices change');
  ok(r.fresh === 300 && r.load === 180 && r.cit, 'prices reset on a new battle; save/load keeps the discount and the citadel');

  // ---------------- balance fights (VERTX a-move onto the Empress / a brood wave onto the citadel) ----------------
  const fight = (A, roy) => R((A, roy) => {
    let win = 0, hp = 0; for (let k = 0; k < 3; k++) {
      elTestStart({ side: 0, diff: 1, seed: 100 + k, size: 'medium', cit: 0 }); G.vxHold = 1; const q = G.queen, cx = WW / 2, cy = WH / 2;
      for (const e of ENTS) if (e !== q) e.dead = 1; update(1 / 60); q.x = cx; q.y = cy; const go = (e, x, y) => { e.ord = 'amove'; e.tx = e.gx = x; e.ty = e.gy = y; e.ptx = NaN };
      go(q, cx, cy + 120); for (let i = 0; i < roy; i++) { const r = spawn('royal', cx - 12 + i * 24, cy + 10); r.dfl = BRC.rdfl; go(r, cx, cy + 120) }
      const al = []; let i = 0; for (const ty in A) for (let j = 0; j < A[ty]; j++, i++) { const e = spawn(ty, cx - 40 + (i % 10) * 8, cy + 120 + Math.floor(i / 10) * 8); go(e, cx, cy); al.push(e) }
      for (let t = 0; t < 150; t += 1 / 30) { update(1 / 30); if (G.el.dcd <= 0) { const T = eliteDominionTargets(); if (T.w >= 4) eliteDominion() } if (q.dead || !al.some(e => !e.dead && !(e.dom > 0))) break }
      if (!q.dead) { win++; hp += q.hp / q.mhp }
    } return { win, hp: +(hp / 3).toFixed(2) }
  }, [A, roy]);
  r = await fight({ marine: 12, sniper: 6, medic: 2 }, 0); console.log('  Empress vs 670 CR (12 marine 6 sniper 2 medic):', JSON.stringify(r));
  ok(r.win === 3, 'the Empress beats a 670 CR squad');
  r = await fight({ marine: 20, sniper: 14, mech: 5, medic: 4 }, 0); console.log('  Empress vs 1940 CR:', JSON.stringify(r));
  const up = await R(() => {
    let win = 0; for (let k = 0; k < 3; k++) {
      elTestStart({ side: 0, diff: 1, seed: 110 + k, size: 'medium', cit: 0 }); G.vxHold = 1; G.h.arm.wpn = 2; G.h.arm.arm = 2; recalcEff(); const q = G.queen, cx = WW / 2, cy = WH / 2;
      for (const e of ENTS) if (e !== q) e.dead = 1; update(1 / 60); q.x = cx; q.y = cy; const go = (e, x, y) => { e.ord = 'amove'; e.tx = e.gx = x; e.ty = e.gy = y; e.ptx = NaN }; go(q, cx, cy + 120);
      const A = { marine: 20, sniper: 14, mech: 5, medic: 4 }, al = []; let i = 0; for (const ty in A) for (let j = 0; j < A[ty]; j++, i++) { const e = spawn(ty, cx - 40 + (i % 10) * 8, cy + 120 + Math.floor(i / 10) * 8); go(e, cx, cy); al.push(e) }
      for (let t = 0; t < 150; t += 1 / 30) { update(1 / 30); if (G.el.dcd <= 0) { const T = eliteDominionTargets(); if (T.w >= 4) eliteDominion() } if (q.dead || !al.some(e => !e.dead && !(e.dom > 0))) break }
      if (!q.dead) win++
    } return { win }
  });
  console.log('  Empress vs 1940 CR with +2 armory:', JSON.stringify(up));
  ok(up.win <= 1, 'the Empress is beatable: an upgraded 1940 CR army wins ' + (3 - up.win) + '/3');
  const wave = H => R(H => {
    let win = 0, hp = 0; for (let k = 0; k < 3; k++) {
      elTestStart({ side: 1, diff: 1, seed: 200 + k, size: 'medium', emp: 0, citNow: 1 }); G.vxHold = 1; G.lv = 6; recalcEff(); const c = eliteCitadel(), cx = WW / 2, cy = WH / 2;
      for (const e of ENTS) if (e !== c && e !== G.ms) e.dead = 1; update(1 / 60); c.x = cx; c.y = cy; const hu = []; let i = 0;
      for (const ty in H) for (let j = 0; j < H[ty]; j++, i++) { const e = spawn(ty, cx - 40 + (i % 10) * 8, cy + 150 + Math.floor(i / 10) * 8); e.ord = 'amove'; e.tx = e.gx = cx; e.ty = e.gy = cy; e.ptx = NaN; e.tgt = c; hu.push(e) }
      for (let t = 0; t < 240; t += 1 / 30) { update(1 / 30); if (c.dead || !hu.some(e => !e.dead)) break }
      if (!c.dead) { win++; hp += c.hp / c.mhp }
    } return { win, hp: +(hp / 3).toFixed(2) }
  }, [H]);
  r = await wave({ skitter: 8, spitter: 6, brute: 2, borer: 1 }); console.log('  citadel vs a 570 bio wave:', JSON.stringify(r));
  ok(r.win === 3, 'the citadel holds against a 570 bio wave (a command post falls to it)');
  r = await wave({ skitter: 20, spitter: 16, brute: 8, borer: 6 }); console.log('  citadel vs a 1880 bio wave:', JSON.stringify(r));
  ok(r.win === 0, 'the citadel is breakable: a 1880 bio wave takes it');

  // ---------------- AI vs AI on Dreadcrown worlds ----------------
  const res = [];
  for (const s of seeds) for (const [em, ci, label] of [[1, 0, 'EMPRESS'], [0, 1, 'CITADEL'], [1, 1, 'BOTH']]) {
    // seeded, and held in tactical pause between the steps (the page loop would otherwise play on in real time while the
    // test waits): every run plays the same match
    await R((s, em, ci) => { Math.random = mulberry32(s * 977 + em * 13 + ci); elTestStart({ side: 1, bot: 2, seed: s, diff: 1, size: 'medium', emp: em, cit: ci }); G.tp = 1 }, [s, em, ci]);
    let st; for (let i = 0; i < mins * 2; i++) {
      st = await R(() => { G.tp = 1; XBT.sim(30, 1 / 30); G.tp = 1; const e = eliteState(); return { over: G.over, won: G.won, t: Math.round(G.stats.time), e0: e[0], e1: e[1], dn: e.dom, wc: e.wc, ms: !!(G.ms && !G.ms.dead), heart: !!(G.heart && !G.heart.dead) } });
      if (st.over || errs.length) break
    }
    const who = st.over ? (st.won ? 'VERTX' : 'BROOD') : 'RUNNING', line = `${label} seed ${s}: ${who} at ${Math.floor(st.t / 60)}:${String(st.t % 60).padStart(2, '0')} DOMINION troops ${st.dn} empress ${st.e0.on ? (st.e0.dead ? 'DEAD' : 'ALIVE ' + st.e0.hp) : '-'} citadel ${st.e1.on ? (st.e1.cit ? 'STANDS ' + st.e1.hp : st.e1.cmd ? 'FELL, COMMANDER OUT' : st.e1.dead ? 'COMMANDER DEAD' : '?') : '-'}`;
    console.log('  ' + line); res.push(st);
    ok((!st.e1.on || st.e1.alive || (st.over && !st.won)) && (!st.e0.on || st.e0.on === 1), 'AI match consistent (' + label + ' seed ' + s + ')');
    if (em) ok(st.e0.on === 1 && st.wc === (st.e0.alive ? 1 : 0), 'the Empress creep lives exactly as long as she does (' + label + ' seed ' + s + ')');
  }
  ok(res.filter(s => s.dn > 0).length >= 1, 'the brood AI casts DOMINION in AI-vs-AI matches');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' / ') : ''));
  console.log(fails ? 'ELITE: ' + fails + ' FAILED' : 'ELITE: ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
