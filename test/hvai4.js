// The hive AI uses the v4 features (by the same rules and buttons as a brood player): hive blisters (OVERGROW), selling a
// doomed structure before it is hit (never under fire), spore tower II/III with the VENOM STRAINS perk, DOMINION with the
// Empress (difficulty sets how big a catch it waits for), FILL before a fight, the tier capacity bonus, meteor invasions
// (holds at the seed, towers at once, the fungus by the seed is its near fungus), group orders that do not re-order units
// that already have them, the campaign's brood turn (meteors from its best-tier world), and VERTX watch towers and jeeps.
// v4.1 SIEGE: the BILE TITAN (button, key J, shelling out of reach), the siege plan (staging out of reach, titans by the
// TITAN rules, the wave), stepping out of strike markers, charging snipers, and the bank (extra towers and sacs).
// usage: node test/hvai4.js   (exit 1 on a failed check)
const ROOT = require('path').resolve(__dirname, '..');
const BRTI_COST = 150;// BRTI.cost in src/07d_brood.js
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'ok: ' : 'FAIL: ') + m + (x !== undefined ? '  ' + JSON.stringify(x) : '')); if (!c) fails++ };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | '))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  const R = (f, a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a || []]);
  // record every sale and terrain order the hive makes, with the rule check at that moment
  const spy = () => R(() => { window.__S = { sell: [], ovg: [], up: [], dom: [], lay: {} }; if (window.__spy) return 1; window.__spy = 1;
    const l0 = brSetAutoLay; brSetAutoLay = function (m) { const r = l0(m); __S.lay[r] = (__S.lay[r] | 0) + 1; return r };
    const s0 = bldSell; bldSell = function (e) { const w = bldSellWhy(e), hit = e.hurt; const v = s0(e); if (e.t === 0) __S.sell.push({ ty: e.type, why: w, hurt: +(hit || 0).toFixed(2), v: v, t: Math.round(G.t) }); return v };
    const o0 = terOrder; terOrder = function (u, tg, k) { const bio = G.bio, j = o0(u, tg, k); if (k === 'ovg' && j && TER.newJob) __S.ovg.push({ paid: Math.round(bio - G.bio), c: terCost(tg, 'ovg'), drones: u.every(e => e.type === 'drone' && e.t === 0) }); return j };
    const u0 = bldTurretUp; bldTurretUp = function (e) { const lv = bldLevel(e), w = bldTurretUpOK(e), r = u0(e); if (r && e.t === 0) __S.up.push({ lv: lv + 1, why: w }); return r };
    const d0 = eliteDominion; eliteDominion = function () { const T = eliteDominionTargets(), w = T.w, n = d0(); if (n) __S.dom.push({ w: w, n: n, cd: Math.round(G.el.dcd), t: Math.round(G.t), hv: (new Error()).stack.indexOf('hv4Empress') >= 0 }); return n }; return 1 });

  // ---------- 1. an AI-vs-AI match (HARD, VENOM STRAINS II): blisters, tower levels, auto-lay, sales by the rules ----------
  {
    await spy(); await p.evaluate(() => XBT.startH(2, 11, 2, { perks: { 0: { tower: 2 } } })); await R(() => { G.vxd = 2; return 1 });// spy first: the head start counts too
    let ovgSt = 0;
    for (let i = 0; i < 30; i++) { const s = await R(() => { XBT.sim(30, 1 / 30); return { o: G.ter.st.ovg, over: G.over } }); ovgSt = s.o; if (s.over) break }
    const r = await R(() => ({ S: __S, i: hv4Intel(), bl: countType('blister', 0) }));
    ok(r.S.ovg.length >= 2 && ovgSt >= 2, 'HARD match: the hive overgrows rocks/trees into blisters (' + r.S.ovg.length + ' orders, ' + ovgSt + ' grown)', r.i);
    ok(r.S.ovg.every(o => o.paid === o.c && o.drones), 'every blister was paid in full when ordered, with drones only (like the OVGRW button)', r.S.ovg.slice(0, 4));
    ok(r.S.up.length >= 2 && r.S.up.some(u => u.lv === 3), 'VENOM STRAINS II: towers evolve to SPORE TOWER II and III (' + r.S.up.map(u => u.lv).join(',') + ')', r.i.tw);
    ok(r.S.up.every(u => u.why === ''), 'every tower evolve passed the same check as the EVOLVE button');
    ok((r.S.lay[1] | 0) >= 2, 'auto-lay AUTO is switched on and off as the bank needs it', r.S.lay);
    ok(r.S.sell.every(s => s.why === ''), 'no sale while under fire or of a never-sell structure (' + r.S.sell.length + ' sales)', r.S.sell.slice(0, 4));
  }
  // ---------- 2. without the perk the towers stay level I ----------
  {
    await p.evaluate(() => XBT.startH(2, 12, 2)); await R(() => { G.vxd = 2; return 1 }); await spy();
    for (let i = 0; i < 16; i++) { const o = await R(() => { XBT.sim(30, 1 / 30); return G.over }); if (o) break }
    const r = await R(() => ({ S: __S, i: hv4Intel() }));
    ok(r.S.up.length === 0 && r.i.tw[1] === 0 && r.i.tw[2] === 0, 'no VENOM STRAINS perk: no tower evolves', r.i.tw);
  }
  // ---------- 3. SELL: a remote gut pit with a big VERTX force walking in is dissolved before the first hit ----------
  {
    await p.evaluate(() => XBT.startH(1, 13, 0)); await spy();
    const r = await R(() => { const h = G.heart; let best = null, bs = 0; for (const f of MAP.fields) { const d = dd(f.x, f.y, h.x, h.y); if (d > bs && !f.near) { bs = d; best = f } }
      const sp = findBuildSpot('pit', Math.round(best.x), Math.round(best.y)); const pit = spawn('pit', sp[0], sp[1]); pit.prog = 1; pit.cr = DEF.pit.creep; creepMarkE(pit, pit.cr); creepFlush(); G.blkDirty = 1;
      const a = Math.atan2(h.y - pit.y, h.x - pit.x), M = [], ts = findBuildSpot('tower', Math.round(pit.x - Math.cos(a) * 22), Math.round(pit.y - Math.sin(a) * 22)); if (ts) { const tw = spawn('tower', ts[0], ts[1]); tw.prog = 1; tw.cr = DEF.tower.creep; creepMarkE(tw, tw.cr); creepFlush() } for (let i = 0; i < 36; i++) { const k = i < 30 ? 'marine' : 'mech', u = spawn(k, clamp(pit.x - Math.cos(a) * 95 + rr(-12, 12), 8, WW - 8), clamp(pit.y - Math.sin(a) * 95 + rr(-12, 12), 8, WH - 8)); u.ord = 'amove'; u.tx = u.gx = pit.x; u.ty = u.gy = pit.y; u.ptx = NaN; M.push(u) }
      let sold = 0, hitFirst = 0, t = 0; for (let i = 0; i < 30 * 40; i++) { update(1 / 30); t += 1 / 30; if (pit.sold) { sold = 1; break } if (pit.hurt > 0 && !sold) hitFirst = 1; if (pit.dead) break }
      return { sold: sold, hitFirst: hitFirst, dead: pit.dead ? 1 : 0, t: Math.round(t), S: __S.sell, i: hv4Intel() } });
    ok(r.sold === 1 && r.hitFirst === 0, 'SELL: the remote gut pit is sold before VERTX hit it (' + r.t + ' s)', r);
    ok(r.S.length >= 1 && r.S.every(s => s.why === '' && s.v > 0), 'the sale went through the rules (bldSellWhy empty) and paid a refund', r.S);
  }
  // ---------- 4. DOMINION: the Empress casts on a big catch; EASY casts on less, HARD waits for more ----------
  for (const d of [0, 2]) {
    await p.evaluate((d) => XBT.startH(d, 14, 0, { front: { hold: 0, tier: 'b', tmin: 0, home: 1, elite: { 0: true } } }), d); await spy();
    const r = await R((d) => { const q = eliteEmpress(); if (!q) return { emp: 0 };
      // 3 marines by her (a small catch), wait; then 5 more (a big one)
      const put = (k, n) => { for (let i = 0; i < n; i++) { const u = spawn(k, clamp(q.x + rr(-30, 30), 8, WW - 8), clY(q.y - 44 + rr(-10, 10), 8)); u.ord = 'hold'; u.gx = u.x; u.gy = u.y; u.hp = u.mhp = 5000 } };// they last until the slowest AI thinks
      put('marine', 3); for (let i = 0; i < 30 * 16 && !__S.dom.length; i++) update(1 / 30); const small = __S.dom.length;// EASY looks slowly
      put('marine', 3); put('mech', 1); for (let i = 0; i < 30 * 8; i++) update(1 / 30);
      return { emp: 1, small: small, dom: __S.dom, dn: G.el.dn | 0, i: hv4Intel() } }, [d]);
    ok(r.emp === 1, 'Dreadcrown battle: the hive AI has the Empress (diff ' + d + ')');
    if (d === 0) ok(r.small >= 1, 'EASY: casts DOMINION on a small catch (3 troops)', r.dom);
    else ok(r.small === 0 && r.dom.length >= 1 && r.dom[0].w >= 5, 'HARD: waits through a small catch, casts on a big one (weight ' + (r.dom[0] && r.dom[0].w) + ', a walker counts 2)', r.dom);
    ok(r.dom.length >= 1 && r.dom.every(x => x.hv && x.cd >= 90), 'cast by the hive AI (not elAI), with the full cooldown', r.dom);
  }
  // ---------- 5. FILL: a fight at the hive with the supply full and the larva slots taken ----------
  {
    await p.evaluate(() => XBT.startH(2, 15, 0)); await spy();
    const r = await R(() => { const h = G.heart, q = G.queen; G.bio = Math.max(G.bio, 1500);
      while (supCap() - supUsed() > 2) { const u = spawn('skitter', clamp(h.x + rr(-30, 30), 8, WW - 8), clamp(h.y + 30 + rr(-8, 8), 8, WH - 8)); u.gx = u.x; u.gy = u.y }
      while (brLarvaCount() < brLarvaMax()) { const l = spawn('larva', clamp(q.x + rr(-14, 14), 8, WW - 8), clamp(q.y + rr(4, 14), 8, WH - 8)); l.gx = l.x; l.gy = l.y }
      const a = Math.atan2(HVA.front[1], HVA.front[0]); for (let i = 0; i < 10; i++) { const u = spawn('marine', clamp(h.x + Math.cos(a) * 60 + rr(-10, 10), 8, WW - 8), clamp(h.y + Math.sin(a) * 60 + rr(-10, 10), 8, WH - 8)); u.ord = 'amove'; u.tx = u.gx = h.x; u.ty = u.gy = h.y; u.ptx = NaN; u.hp = u.mhp = 3000 }
      for (const e of ENTS) if (!e.dead && e.t === 0 && !e.d.bld) e.hp = e.mhp = Math.max(e.mhp, 3000);// a long fight that frees no supply
      let fill = 0, wait = 0; for (let i = 0; i < 30 * 25; i++) { update(1 / 30); if (G.brAuto === 2) fill = 1; const c = brCounts(); if (c.wt > 0) wait = Math.max(wait, c.wt) }
      return { fill: fill, wait: wait, i: hv4Intel() } });
    ok(r.fill === 1 && r.i.fill >= 1, 'FILL: the hive switches auto-lay to FILL for a fight with full supply and larva slots', r);
    ok(r.wait >= 1, 'FILL: eggs wait ready for a larva slot (' + r.wait + ' waiting at most)');
  }
  // ---------- 6. tier capacity: a RED world adds +25 to the supply it plans with ----------
  {
    await p.evaluate(() => XBT.startH(1, 16, 0, { front: { hold: 0, tier: 'r', tmin: 0 } }));
    const r = await R(() => { for (let i = 0; i < 30 * 3; i++) update(1 / 30); return { cap: HVA.cap, real: supCap(), bonus: frontCap(0), capMax: hvCapMax(hvQ()) } });
    ok(r.bonus === 25 && r.cap === r.real, 'RED world: the hive AI plans with the real supply cap (+25)', r);
  }
  // ---------- 7. meteor invasion: holds at the seed, towers at once, near fungus by the seed, then strikes ----------
  {
    await p.evaluate(() => XBT.startH(1, 17, 2, { front: { hold: 1, tier: 'g', tmin: 4, src: 'o' } })); await R(() => { G.vxd = 1; return 1 });
    const r = await R(() => { let land = 0, early = 0, tw = 0, near = -1, maxT = 0;
      for (let i = 0; i < 30 * 60 * 9 && !G.over; i++) { update(1 / 30); const V = G.hv && G.hv.v4;
        if (!land && V && V.mL) { land = V.mL; let n = 0; for (const f of MAP.fields) if (f.near && dd(f.x, f.y, G.heart.x, G.heart.y) < 70 * 70) n++; near = n; for (const f of MAP.fields) if (f.near && dd(f.x, f.y, G.heart.x, G.heart.y) >= 70 * 70) near = -9 }
        if (land && G.t - land < hvQ4().metHold - 2 && G.hv.st === 'push') early = 1;
        if (land && !tw && G.t - land < 60 && countType('tower', 0) >= 1) tw = Math.round(G.t - land) }
      return { land: Math.round(land), early: early, tw: tw, near: near, pushes: G.hv.pushes | 0, hold: hvQ4().metHold, i: hv4Intel(), over: G.over } });
    ok(r.land > 0 && r.near >= 0, 'meteors: the hive AI lands; only the fungus by the seed counts as near (' + r.near + ' fields)', r);
    ok(r.early === 0, 'meteors: no push at the landing zone while it holds at the seed (' + r.hold + ' s)');
    ok(r.tw > 0 && r.i.mt >= 1, 'meteors: a spore tower is started by the seed within a minute (' + r.tw + ' s after landing)');
  }
  // ---------- 8. orders: a unit that already has the group order is not re-ordered ----------
  {
    await p.evaluate(() => XBT.startH(1, 18, 0));
    const r = await R(() => { const A = G.hv, L = HVA.army.filter(e => !e.hvr).slice(0, 12); if (L.length < 4) return { n: L.length }; const h = HVA.heart, x = clamp(h.x - HVA.front[0] * 130, 20, WW - 20), y = clamp(h.y - HVA.front[1] * 130, 20, WH - 20); A.ordT = 1e9;// the AI's own army orders wait
      A.ap = 99; const n1 = hvGo(A, L, x, y, 'amove'); for (let i = 0; i < 20; i++) update(1 / 30); A.ap = 99; const n2 = hvGo(A, L.filter(e => !e.hvr), x, y, 'amove');// (a scout picked meanwhile has its own orders)
      for (let i = 0; i < 30 * 20; i++) update(1 / 30); A.ap = 99; const n3 = hvGo(A, L.filter(e => !e.dead && !e.hvr), x, y, 'amove');
      return { n: L.length, n1: n1, n2: n2, n3: n3 } });
    ok(r.n >= 4 && r.n1 === r.n && r.n2 === 0 && r.n3 <= 1, 'group orders: the second identical order re-orders nobody, nor once they arrived', r);
  }
  // ---------- 9. campaign: the brood launches its meteors from its best-tier world ----------
  {
    const r = await R(() => { const u = cmpNewUniverse(1, 2, 3, 77); u.st = 'map'; const fr = cmpFree(u).slice(); const P = u.planets;
      for (const q of P) if (cmpSideOf(q) === 0) { q.gm = 18 } // grown seed worlds
      const wo = fr.pop(); cmpConquer(u, wo, 0); P[wo].tier = 'o'; P[wo].tm = 3; P[wo].gm = 0; u.dc[0] = -1;
      const v = fr.pop(); cmpConquer(u, v, 1); P[v].tier = 'g'; P[v].tm = 0; P[v].gm = 0; u.dc[1] = -1;
      let src = -1, n = 0; for (let k = 0; k < 40; k++) { const dd0 = cmpAIDecide(u, 0); if (dd0.a === 'attack') { n++; if (src < 0) src = dd0.src; else if (src !== dd0.src) src = -2 } }
      return { n: n, src: src, wo: wo, srcTier: src >= 0 ? cmpTierOf(P[src]) : null } });
    ok(r.n > 0 && r.src === r.wo, 'campaign: the brood AI attacks from its ORANGE world (more meteors, a higher queen) over grown GREEN seeds', r);
  }
  // ---------- 10. WATCH TOWER: a raid target, and its snipers' reach counts where the hive weighs VERTX strength ----------
  {
    await p.evaluate(() => XBT.startH(1, 19, 0));
    const r = await R(() => { const h = G.heart, a = Math.atan2(HVA.front[1], HVA.front[0]); let w = null;
      for (let d = 230; d < 330 && !w; d += 10) { const x = Math.round(h.x + Math.cos(a) * d), y = Math.round(h.y + Math.sin(a) * d); if (x > 20 && y > 20 && x < WW - 20 && y < WH - 20) { w = spawn('watch', x, y); w.prog = 1 } }
      if (!w) return { w: 0 };
      // brood walk by it, so the hive has seen it (fog: it knows what a player would)
      for (let i = 0; i < 3; i++) { const u = spawn('skitter', w.x + rr(-20, 20), w.y + 40); u.gx = u.x; u.gy = u.y }
      for (let i = 0; i < 30 * 3; i++) update(1 / 30);
      const A = G.hv; let mem = null; for (const k in A.iv.b) if (A.iv.b[k][0] === 'watch') mem = A.iv.b[k];
      const T = hvTargets(A).filter(t => t[3] === 'b' && A.iv.b[t[4]] && A.iv.b[t[4]][0] === 'watch'), dx = Math.cos(a), dy = Math.sin(a);
      return { w: 1, mem: !!mem, v: T.length ? T[0][2] : 0, far: Math.round(hvPowAt(A, w.x - dx * 125, w.y - dy * 125, 20) * 10) / 10, out: Math.round(hvPowAt(A, w.x - dx * 175, w.y - dy * 175, 20) * 10) / 10 } });
    ok(r.w === 1 && r.mem && r.v >= 5, 'WATCH TOWER: the hive remembers it and lists it as a raid target worth more than a turret', r);
    ok(r.far >= 4 && r.out < r.far, 'WATCH TOWER: its snipers count 125 px out (range 150), not beyond', r);
  }
  // ---------- 11. JEEP: a jeep full of marines raids the hive; the brood by it focus it and the passengers fall out ----------
  {
    await p.evaluate(() => XBT.startH(2, 20, 0)); await spy();
    const r = await R(() => { const h = G.heart, a = Math.atan2(HVA.front[1], HVA.front[0]), x = Math.round(h.x + Math.cos(a) * 60), y = Math.round(h.y + Math.sin(a) * 60);
      for (let i = 0; i < 8; i++) { const u = spawn('skitter', clamp(h.x + rr(-20, 20), 8, WW - 8), clamp(h.y + 20 + rr(-6, 6), 8, WH - 8)); u.gx = u.x; u.gy = u.y }
      const j = spawn('jeep', x, y), M = []; for (let i = 0; i < 6; i++) { const u = spawn('marine', x + rr(-4, 4), y + rr(-4, 4)); M.push(u) } jeepLoad(j, M);
      for (let i = 0; i < 30 && jeepPass(j).length < 6; i++) update(1 / 30); const inside = jeepPass(j).length;
      let foc = 0, t = 0; for (let i = 0; i < 30 * 25 && !j.dead; i++) { update(1 / 30); t += 1 / 30; let n = 0; for (const e of HVA.army) if (e.tgt === j) n++; foc = Math.max(foc, n) }
      return { inside: inside, foc: foc, dead: j.dead ? 1 : 0, t: Math.round(t), out: M.filter(e => !e.dead && !e.hid).length + M.filter(e => e.dead).length, i: hv4Intel() } });
    ok(r.inside >= 4 && r.foc >= 3 && r.i.jk >= 1, 'JEEP: the brood at the hive focus the jeep (' + r.foc + ' at once)', r);
    ok(r.dead === 1 && r.out === 6, 'JEEP: it is shot down and its passengers are out (' + r.t + ' s)', r);
  }
  // ---------- 12. BILE TITAN (v4.1): the TITAN button and key J swell brutes; a titan shells a turret out of its reach ----------
  {
    await p.evaluate(() => XBT.start(1, 21, 0));
    const r0 = await R(() => { G.vxHold = 1; G.lv = 4; G.bio = 2000; G.tut = -1; recalcEff(); const q = G.queen; for (let i = 0; i < 6; i++) spawn('sac', q.x - 60 + i * 14, q.y - 40).prog = 1;
      const B = []; for (let i = 0; i < 3; i++) { const e = spawn('brute', q.x + 10 + i * 12, q.y + 30); e.ord = 'idle'; e.gx = e.x; e.gy = e.y; B.push(e) } selectOnly(B); SCR = ''; UI.banner = null; return { bio: G.bio } });
    await p.waitForTimeout(400); r0.btn = await p.evaluate(() => XBT.btns().some(x => x.act === 'titan') ? 1 : 0);
    await p.keyboard.press('KeyJ'); await p.waitForTimeout(150);
    const r = await R(() => { const sw = ENTS.filter(e => !e.dead && e.type === 'tswell').length, bio = G.bio; XBT.sim(13, 1 / 30);
      const T = ENTS.filter(e => !e.dead && e.type === 'titan'); if (!T.length) return { sw: sw, bio: bio, ti: 0 }; const t0 = T[0];
      for (const e of T) { e.ord = 'idle'; e.gx = e.x; e.gy = e.y }
      const tu = spawn('turret', clamp(t0.x + 84, 20, WW - 20), t0.y); tu.prog = 1; G.blkDirty = 1; fogReveal(0, tu.x, tu.y, 12, 30);
      const h0 = tu.hp, ti0 = T.map(e => e.hp); XBT.sim(12, 1 / 30);
      const safe = T.every((e, i) => !e.dead && e.hp >= ti0[i] - 1), lobs = G.brTiS | 0;
      // buildings only: a marine in reach (no building near) draws no bile
      if (!tu.dead) killE(tu); const m = spawn('marine', clamp(t0.x + 70, 20, WW - 20), t0.y); m.ord = 'hold'; m.gx = m.x; m.gy = m.y; fogReveal(0, m.x, m.y, 12, 30); XBT.sim(8, 1 / 30);
      return { sw: sw, bio: bio, ti: T.length, hit: Math.round(h0 - (tu.dead ? 0 : tu.hp)), dead: tu.dead ? 1 : 0, safe: safe, lobs: lobs, troopLobs: (G.brTiS | 0) - lobs, i: brState().titan } });
    ok(r0.btn === 1, 'TITAN: the button shows with brutes selected at queen lv4', r0);
    ok(r.sw === 3 && Math.round(r0.bio - r.bio) === 3 * BRTI_COST, 'TITAN: key J swells the 3 selected brutes and takes ' + BRTI_COST + ' biomass each', r);
    ok(r.ti === 3 && r.lobs >= 3 && (r.hit > 100 || r.dead), 'TITAN: after the swell the titans shell a turret 84 px away', r);
    ok(r.safe, 'TITAN: the turret (reach 44) cannot answer the titans', r);
    ok(r.troopLobs === 0, 'TITAN: it shells buildings only (no bile at a marine in reach)', r);
  }
  // ---------- 13. SIEGE (v4.1): a fortified base the hive has seen: staging out of reach, titans, a wave; by the rules ----------
  {
    await p.evaluate(() => XBT.startH(1, 23, 2)); await R(() => { G.vxd = 1; return 1 });
    const r = await R(() => { window.__SW = []; const s0 = brSwell; brSwell = function (e, q) { const w = brCanSwell(e), b = G.bio, v = s0(e, q); __SW.push({ w: w, v: v ? 1 : 0, paid: Math.round(b - G.bio) }); return v };
      const v0 = vxAI; vxAI = function () { };// VERTX stands still: this checks the hive's plan
      const h = G.heart, a = Math.atan2(HVA.front[1], HVA.front[0]); let bx = 0, by = 0;
      for (let d = 260; d > 180 && !bx; d -= 10) { const x = Math.round(h.x + Math.cos(a) * d), y = Math.round(h.y + Math.sin(a) * d); if (x > 50 && y > 50 && x < WW - 50 && y < WH - 50 && !inPool(x, y)) { bx = x; by = y } }
      const D = []; const add = (t, x, y) => { const e = spawn(t, x, y); e.prog = 1; D.push(e); return e };
      add('hq', bx, by); for (let k = 0; k < 8; k++) add('turret', Math.round(bx + Math.cos(k * TAU / 8) * 34), Math.round(by + Math.sin(k * TAU / 8) * 30)); add('pylon', bx - 16, by + 44); add('pylon', bx + 16, by - 44); G.blkDirty = 1; if (G.h) { vxHQ(); vxCPCache() }
      G.lv = 5; G.bio = 3000; recalcEff(); for (let i = 0; i < 6; i++) { const e = spawn('sac', h.x - 50 + i * 14, h.y - 34); e.prog = 1 }
      const R0 = hvRally(); for (let i = 0; i < 18; i++) { const e = spawn(i < 6 ? 'brute' : 'spitter', R0[0] + rr(-20, 20), R0[1] + rr(-20, 20)); e.gx = e.x; e.gy = e.y }
      fogReveal(0, bx, by, 60, 3); G.stats.time = Math.max(G.stats.time, 900);
      let st = null, cov = 99, wave = 0, swell = 0;
      for (let i = 0; i < 30 * 240 && !G.over; i++) { update(1 / 30); const S = G.hv.v5;
        if (S && S.ph && S.sx && !st) { st = [S.sx, S.sy]; for (const e of D) { const m = Math.sqrt(dd(S.sx, S.sy, e.x, e.y)) - (e.type === 'hq' ? 70 : 58); cov = Math.min(cov, m) } }
        if (S && S.ph === 'wave') wave = 1; if (S) swell = S.n.swell; if (wave && swell) break }
      vxAI = v0; brSwell = s0; return { st: st, cov: Math.round(cov), wave: wave, swell: swell, sw: __SW, i: hv5Intel(), t: Math.round(G.t) } });
    ok(r.st && r.cov >= 20, 'SIEGE: the army masses at a staging point out of reach of every defence it saw (' + r.cov + ' px spare)', r.i);
    ok(r.swell >= 1 && r.sw.length >= 1 && r.sw.every(x => x.w === '' && x.v === 1 && x.paid === BRTI_COST), 'SIEGE: brutes swell into titans through the TITAN rules, paid in full', r.sw.slice(0, 4));
    ok(r.wave === 1, 'SIEGE: the wave goes in (' + r.t + ' s)', r.i);
  }
  // ---------- 14. a strike marker on the army: the broods in it step out; a sniper out of their sight: they charge it ----------
  {
    await p.evaluate(() => XBT.startH(1, 24, 2)); await R(() => { G.vxd = 1; return 1 });
    const r = await R(() => { const v0 = vxAI; vxAI = function () { }; const R0 = hvRally(), U = [];
      for (let i = 0; i < 8; i++) { const e = spawn('spitter', R0[0] + rr(-8, 8), R0[1] + rr(-8, 8)); e.gx = e.x; e.gy = e.y; U.push(e) }
      for (let i = 0; i < 30; i++) update(1 / 30);
      const c = hvCen(U); G.dir.strikes.push({ x: c[0], y: c[1], t: 2.2, r: 18, m: 1 }); let inS = 99;
      for (let i = 0; i < 66; i++) { update(1 / 30); const s = G.dir.strikes[0]; if (s && s.t < .25) { inS = 0; for (const e of U) if (!e.dead && dd(e.x, e.y, c[0], c[1]) < (18 + e.r) * (18 + e.r)) inS++ } }
      const dg = hv5Intel().n.dodge | 0;
      // a sniper 66 px from a fresh brood group (their sight is 52, its reach 72): it shoots, they charge
      const R1 = [clamp(G.heart.x + HVA.front[0] * 130, 30, WW - 100), clamp(G.heart.y + HVA.front[1] * 130, 30, WH - 30)], g = []; for (let i = 0; i < 6; i++) { const e = spawn('spitter', R1[0] + rr(-2, 2), R1[1] + rr(-2, 2)); e.gx = e.x; e.gy = e.y; g.push(e) }
      for (let i = 0; i < 15; i++) update(1 / 30); let mx = -1e9; for (const e of g) mx = Math.max(mx, e.x);
      const sn = spawn('sniper', clamp(mx + 66, 10, WW - 10), R1[1]); sn.ord = 'hold'; sn.gx = sn.x; sn.gy = sn.y;
      let t = 0; for (; t < 20 && !sn.dead; t += 1 / 30) update(1 / 30);
      vxAI = v0; return { inS: inS, dodge: dg, fire: hv5Intel().n.fire | 0, snDead: sn.dead ? 1 : 0, t: Math.round(t) } });
    ok(r.dodge >= 1 && r.inS <= 2, 'DODGE: the broods in a visible strike marker step out before it lands (' + r.inS + ' of 8 still in)', r);
    ok(r.fire >= 1 && r.snDead === 1, 'FIRE: broods shot from beyond their sight charge the sniper and kill it (' + r.t + ' s)', r);
  }
  // ---------- 15. the bank: spare biomass buys extra spore towers and brood sacs (NORMAL), none on EASY ----------
  {
    await p.evaluate(() => XBT.startH(1, 25, 2));
    const r = await R(() => { const o = G.bio; G.bio = 6000; const n = { tw: hv5TwB(), sac: hv5SacB() }; G.bio = o; return n });
    const e = await R(() => { const o = G.bio, d = G.hvd; G.bio = 6000; G.hvd = 0; const n = { tw: hv5TwB(), sac: hv5SacB() }; G.bio = o; G.hvd = d; return n });
    ok(r.tw >= 2 && r.sac >= 2, 'BANK: 6000 banked biomass plans extra spore towers and brood sacs on NORMAL', r);
    ok(e.tw === 0 && e.sac === 0, 'BANK: EASY lets the bank sit (a careless opponent)', e);
  }
  ok(errs.length === 0, 'no page errors', errs.slice(0, 3));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
