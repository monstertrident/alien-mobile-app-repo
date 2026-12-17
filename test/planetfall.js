// PLANETFALL (07y_planetfall.js): the brood aims its meteors from orbit (real buttons, taps and the key, portrait and
// landscape), the aim rule, the locked rings, a strike that breaks a meteor, the seed nest (no damage, cracks, eruption),
// the heavy black meteors (bombardment, bloom fungus that survives a save), war brood without supply, the hive AI aiming
// with the same rule, the VERTX AI answering, and a black armor splash that reflects once.
// Screenshots go to test/shots/planetfall_*.png.  Run: node test/planetfall.js   (exit code 1 when a check fails)
const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium } = require('playwright');
let fails = 0, n = 0;
function ok(c, msg, extra) { n++; if (!c) { fails++; console.log('FAIL', msg, extra === undefined ? '' : JSON.stringify(extra)) } else console.log('ok  ', msg) }
(async () => {
  const b = await chromium.launch();
  const errs = [];
  async function page(w, h) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 2).join(' | ')));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()) });
    await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(400); return p;
  }
  const run = (p, f, ...a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a]);
  const live = (p) => run(p, () => { if (SCR === 'pause') SCR = ''; MODE = 'game'; lastTs = 0; UI.busy = performance.now() });
  const btn = async (p, act, arg) => (await p.evaluate(() => XBT.btns())).find(x => x.act === act && (arg === undefined || x.arg === arg) && !(x.fl & 256));
  const tapBtn = async (p, act, arg) => { await live(p); await p.waitForTimeout(80); const t = await btn(p, act, arg); if (!t) return false;
    const s = await p.evaluate(([x, y]) => XBT.toScreen(x, y), [t.x + t.w / 2, t.y + t.h / 2]); await p.touchscreen.tap(s[0], s[1]); await p.waitForTimeout(90); return true };
  const tapWorldAt = async (p, wx, wy) => { await run(p, (x, y) => { centerOn(x, y) }, wx, wy); await live(p); await p.waitForTimeout(80);
    const s = await p.evaluate(([x, y]) => XBT.world(x, y), [wx, wy]); await p.touchscreen.tap(s[0], s[1]); await p.waitForTimeout(90) };
  const keepAim = (p) => run(p, () => { const M = G.fr.met; if (M && M.ph === 'warn' && !pfS().lk) M.t = Math.max(M.t, 24) });
  // a brood player in orbit over a black VERTX world with a base (the survey has run)
  const orbit = (p, seed) => run(p, (seed) => { XBT.start(1, seed, 0, { front: { hold: 1, tier: 'b', tmin: 0, src: 'b' } }); frontAutoBuild(1, 10, 0); G.fr.intro = 1;
    for (let i = 0; i < 30 * 6; i++) update(1 / 30); UI.banner = null; UI.toasts.length = 0; return { open: pfKbOn(), known: pfKnown().length, t: G.fr.met.t } }, seed);

  // ---------- the brood aims from orbit, through the panel, taps and the key (portrait 320x568, landscape 568x320) ----------
  for (const [w, h, tag] of [[320, 568, 'p'], [568, 320, 'l']]) {
    const p = await page(w, h);
    const o = await orbit(p, 90);
    ok(o.open && o.known >= 5, tag + ': in orbit the brood aims; the orbital survey shows the VERTX base (' + o.known + ' buildings)', o);
    await live(p); await p.waitForTimeout(120);
    const L = await run(p, () => { const B = []; for (let i = 0; i < nB; i++) { const q = BTN[i]; if (q.fl & 256) continue; B.push({ act: q.act, arg: q.arg, x: q.x, y: q.y, w: q.w, h: q.h }) }
      return { B, W, H, sl: SAFE.l, sb: SAFE.b } });
    const ps = L.B.filter(q => q.act === 'pfsel'), inside = ps.every(q => q.x >= 0 && q.y >= 0 && q.x + q.w <= L.W && q.y + q.h <= L.H);
    const over = ps.some(q => L.B.some(r => r !== q && r.act !== 'pfsel' && q.x < r.x + r.w && r.x < q.x + q.w && q.y < r.y + r.h && r.y < q.y + q.h));
    ok(ps.length === 2 && inside && !over && ps.every(q => q.w >= 40 && q.h >= 14), tag + ': SEED and WAR buttons fit the screen and overlap nothing (the D-pad focus ring reaches them)', ps);
    // WAR by button, then a tap on the VERTX base (the warning clock is topped up between steps: on a busy machine the
    // real-time taps could otherwise outlast the 20 s aiming window and meet the lock)
    await keepAim(p); ok(await tapBtn(p, 'pfsel', 'w'), tag + ': WAR button tapped');
    const war = await run(p, () => ({ sel: pfS().sel, w: pfPickWar(pfKnown()) }));
    ok(war.sel === 'w' && war.w, tag + ': WAR is selected', war);
    await tapWorldAt(p, war.w[0], war.w[1]);
    const a1 = await run(p, () => ({ wx: pfS().wx, wy: pfS().wy }));
    ok(Math.abs(a1.wx - war.w[0]) <= 3 && Math.abs(a1.wy - war.w[1]) <= 3, tag + ': a tap on the map aims the war meteors there', { a1, w: war.w });
    // the key switches back to SEED; a spot VERTX sees is refused, a hidden one is taken
    await keepAim(p); await live(p); await p.keyboard.press('KeyN'); await p.waitForTimeout(60);
    const s0 = await run(p, () => { let seen = null, hid = null; for (const e of ENTS) { if (seen) break; if (e.dead || e.t !== 1 || !e.d.bld || e.sp) continue;
        for (let k = 0; k < 24 && !seen; k++) { const a = k * TAU / 12, d = e.r + 22 + (k >= 12 ? 14 : 0), x = Math.round(e.x + Math.cos(a) * d), y = Math.round(e.y + Math.sin(a) * d);
          if (fogSees(1, x, y) && brHeartOK(x, y) && x > 90 && x < WW - 90 && y > 90 && y < WH - 90) seen = [x, y] } }
      hid = pfPickSeed(pfKnown()); return { sel: pfS().sel, seen, hid, why: seen ? pfWhy('s', seen[0], seen[1]) : '' } });
    ok(s0.sel === 's' && s0.seen && s0.why === 'VERTX SEES THAT SPOT', tag + ': key ' + 'N switches to SEED; the rule refuses a spot VERTX sees', s0);
    await tapWorldAt(p, s0.seen[0], s0.seen[1]);
    const s1 = await run(p, () => ({ sx: pfS().sx, toast: (UI.toasts.find(t => /VERTX SEES/.test(t.s)) || {}).s || '' }));
    ok(s1.sx === -1 && s1.toast, tag + ': tapping a seen spot leaves the seed unaimed and says why', s1);
    await keepAim(p); await tapWorldAt(p, s0.hid[0], s0.hid[1]);
    const s2 = await run(p, () => ({ sx: pfS().sx, sy: pfS().sy }));
    ok(Math.abs(s2.sx - s0.hid[0]) <= 3 && Math.abs(s2.sy - s0.hid[1]) <= 3, tag + ': a hidden spot takes the seed', { s2, hid: s0.hid });
    await run(p, () => { UI.toasts.length = 0 }); await live(p); await p.waitForTimeout(150);
    await p.screenshot({ path: ROOT + '/test/shots/planetfall_orbit_' + tag + '.png' });
    // the aim locks PFC.lock s before the fall: every meteor falls where it was aimed, war meteors never inside a building
    const lk = await run(p, () => { const M = G.fr.met, S = pfS(); for (let i = 0; i < 30 * 30 && !S.lk; i++) update(1 / 30);
      const big = M.list.find(m => m.big), sm = M.list.filter(m => !m.big);
      return { lk: S.lk, t: M.t, open: pfKbOn(), big: [big.x, big.y], s: [S.sx, S.sy], d: Math.max(...sm.map(m => Math.hypot(m.x - S.wx, m.y - S.wy))),
        inb: sm.some(m => ENTS.some(e => !e.dead && e.d.bld && !e.sp && dd(m.x, m.y, e.x, e.y) < e.r * e.r)), why: pfWhy('s', S.sx, S.sy), pan: (() => { let k = 0; for (let i = 0; i < nB; i++)if (BTN[i].act === 'pfsel') k++; return k })() } });
    ok(lk.lk && lk.t <= 10 && lk.t > 9 && !lk.open && lk.why === 'THE AIM IS LOCKED', tag + ': the aim locks 10 s before the fall', lk);
    ok(lk.big[0] === lk.s[0] && lk.big[1] === lk.s[1] && lk.d <= 60 && !lk.inb, tag + ': the seed falls on its aim, the war meteors around theirs, never inside a building', lk);
    await p.close();
  }

  // ---------- the landing: nest, heavy meteors, war brood, strikes, save, eruption (a brood player, black source) ----------
  {
    const p = await page(390, 844);
    await orbit(p, 91);
    const r = await run(p, () => { const S = pfS(), K = pfKnown(), s = pfPickSeed(K), w = pfPickWar(K); pfAim('s', s[0], s[1]); pfAim('w', w[0], w[1]);
      const vb0 = ENTS.filter(e => !e.dead && e.t === 1 && e.d.bld && !e.sp).length, f0 = G.fungus.length;
      for (let i = 0; i < 30 * 40 && G.fr.met.ph !== 'done'; i++) update(1 / 30);
      const h = G.heart, war = ENTS.filter(e => !e.dead && e.t === 0 && e.free).length;
      let used = 0; for (const e of ENTS) if (!e.dead && e.t === 0 && !e.d.bld && !e.free) used += e.d.sup || 0;
      return { ph: G.fr.met.ph, nest: !!h && h.pfN === 1 && h.untarg === 1, nT: S.nT, nM: S.nM, vb0, vb1: ENTS.filter(e => !e.dead && e.t === 1 && e.d.bld && !e.sp).length,
        bl: (S.bl || []).length, f0, f1: G.fungus.length, war, sup: supUsed(), used, asc: S.asc } });
    ok(r.ph === 'done' && r.nest && r.nM === 300 && r.nT > 290, 'landing: the black seed nests for 5:00, the heart cannot be targeted', r);
    ok(r.vb1 < r.vb0, 'landing: heavy war meteors flatten VERTX buildings (' + r.vb0 + ' -> ' + r.vb1 + ')', r);
    ok(r.bl === 2 && r.f1 === r.f0 + 6, 'landing: the seed blooms 2 fungus patches (6 nodes) by its crater', r);
    ok(r.war >= 20 && r.sup === r.used, 'landing: the war brood take no supply (' + r.war + ' of them)', r);
    const d = await run(p, () => { const h = G.heart, S = pfS(), hp = h.hp, m = spawn('marine', h.x + 20, h.y); hurt(h, 900, m); hurt(h, 900, null, 1);
      const can = canHit(m, h); const t0 = S.nT; vxStrike(h.x, h.y, 0); for (let i = 0; i < 30 * 3; i++) update(1 / 30);
      return { hp0: hp, hp1: h.hp, can, t0, t1: S.nT } });
    ok(d.hp1 === d.hp0 && !d.can, 'nest: no damage, troops cannot target it', d);
    ok(d.t1 <= d.t0 - 3 - 19, 'nest: an orbital strike cracks it (20 s off)', d);
    // save and load keep the nest, its timer and the bloom fungus with what was eaten
    const sv = await run(p, () => { const S = pfS(); const k = G.fungus.length - 1; G.fungus[k].amt = 123; const a = { nT: Math.round(S.nT), n: G.fungus.length, amt: G.fungus[k].amt, pfN: G.heart.pfN, id: G.heart.id };
      deserialize(serialize()); const h = ENTS.find(e => e.id === a.id), S2 = G.fr.pf;
      return { a, b: { nT: Math.round(S2.nT), n: G.fungus.length, amt: G.fungus[G.fungus.length - 1].amt, pfN: h && h.pfN, un: h && h.untarg, f: MAP.fields[G.fungus[G.fungus.length - 1].f].pf } } });
    ok(sv.a.nT === sv.b.nT && sv.a.n === sv.b.n && sv.b.amt === 123 && sv.b.pfN === 1 && sv.b.un === 1 && sv.b.f === 1, 'save/load: the nest, its timer and the bloom fungus survive', sv);
    // the eruption: a shockwave on VERTX nearby, then the heart can be hurt
    const e = await run(p, () => { const h = G.heart, S = pfS(), m = spawn('marine', h.x + 24, h.y + 4), mh = m.hp; S.nT = .05; update(1 / 30); update(1 / 30);
      const hp = h.hp; hurt(h, 50, m); return { pfN: h.pfN | 0, un: h.untarg | 0, mar: mh - (m.dead ? 0 : m.hp), hurt: hp - h.hp, nT: S.nT } });
    ok(e.pfN === 0 && e.un === 0 && e.mar > 0 && e.hurt > 0 && e.nT === 0, 'eruption: the shockwave hits VERTX near it, then the heart is open', e);
    await p.screenshot({ path: ROOT + '/test/shots/planetfall_nest.png' });
    await p.close();
  }

  // ---------- VERTX: the rings, a strike that breaks a war meteor (real STRIKE button and tap); the hive AI aims ----------
  {
    const p = await page(390, 844);
    const a = await run(p, () => { XBT.startH(1, 92, 0, { front: { hold: 1, tier: 'r', tmin: 0, src: 'r' } }); frontAutoBuild(1, 10, 0); G.fr.intro = 1;
      const S = pfS(), seen = []; for (let i = 0; i < 30 * 12; i++) { update(1 / 30); if (S.sx >= 0 && !seen.length) seen.push(G.t, fogSees(1, S.sx, S.sy) ? 1 : 0) }
      return { sx: S.sx, wx: S.wx, seen, rule: S.sx >= 0 ? pfRule('s', S.sx, S.sy) : 'none', far: S.sx >= 0 ? Math.round(Math.min(...ENTS.filter(e => !e.dead && e.t === 1 && e.d.bld && !e.sp).map(e => Math.hypot(e.x - S.sx, e.y - S.sy)))) : 0 } });
    ok(a.sx >= 0 && a.wx >= 0 && a.seen[1] === 0, 'hive AI: aims the seed (hidden) and the war meteors after a look at the survey', a);
    ok(a.far >= 150, 'hive AI: the seed lands far from the VERTX base (' + a.far + ' px)', a);
    const k = await run(p, () => { const M = G.fr.met; for (let i = 0; i < 30 * 30 && !M.lk; i++) update(1 / 30); G.h.cr = 500; G.h.cd.strike = 0; UI.toasts.length = 0;
      let b = null, bs = -1; for (const m of M.list) { if (m.big) continue; const s = Math.min(m.x, WW - m.x, m.y, WH - m.y); if (s > bs) { bs = s; b = m } } return { lk: M.lk, t: M.t, x: b.x, y: b.y, n: b.u.length, i: M.list.indexOf(b) } });
    ok(k.lk === 1, 'rings: locked and shown to VERTX', k);
    await run(p, (x, y) => { centerOn(x, y) }, k.x, k.y); await live(p); await p.waitForTimeout(150);
    await p.screenshot({ path: ROOT + '/test/shots/planetfall_rings.png' });
    ok(await tapBtn(p, 'horb', 'strike'), 'VERTX: STRIKE button');
    await tapWorldAt(p, k.x, k.y);
    ok(await tapBtn(p, 'hfire'), 'VERTX: FIRE on the ring');
    const s = await run(p, (i) => { const M = G.fr.met, m = M.list[i]; G.tp = 1; for (let j = 0; j < 30 * 3; j++) update(1 / 30); return { shot: m.shot | 0, n: m.u.length, hit: m.hit, cd: G.h.cd.strike } }, k.i);
    ok(s.shot === 1 && s.n === k.n - Math.floor(k.n * 0.5) && !s.hit, 'intercept: a strike on a war ring breaks the meteor (half its brood burn)', { k, s });
    await p.close();
  }

  // ---------- AI vs AI: the VERTX AI strikes rings or the nest, the hive AI takes the sky path when it lands at level 5 ----------
  {
    const p = await page(390, 844);
    const v = await run(p, () => { XBT.startH(1, 93, 2, { front: { hold: 1, tier: 'b', tmin: 25, src: 'b' } }); G.vxd = 2;
      // the pool can fall to a HARD VERTX raid before 150 s (the heart is buried, the pool is not): watch for it all along
      let pool = 0, pAsc = 0, poolT = -1, ascT = -1; for (let i = 0; i < 150 && !G.over; i++) { XBT.sim(1, 1 / 30); const q = brPool();
        if (q && !pool) { pool = 1; poolT = Math.round(G.t) } if (q && (q.bAsc || q.bAscT > 0) && !pAsc) { pAsc = 1; ascT = Math.round(G.t) } }
      const S = pfS(), S4 = G.vai && G.vai.v4;
      return { sx: S.sx, wx: S.wx, asc: S.asc, nM: S.nM, nT: Math.round(S.nT), pool, poolT, pAsc, ascT, strikes: S4 ? S4.n.strike : -1, metG: S4 ? S4.n.metG : -1, vs: S.vs, over: G.over } });
    ok(v.sx >= 0 && v.wx >= 0 && v.asc === 1, 'AI vs AI: the hive aims both and lands at the ascension level', v);
    ok(v.pool && v.pAsc, 'AI vs AI: the hive builds its gene pool and starts its ascension early', v);
    ok(v.nT > 0 && v.nT <= v.nM - 100, 'AI vs AI: the nest timer runs', v);
    ok(v.strikes >= 1 && v.metG >= 1, 'AI vs AI (HARD VERTX): it met the war rings (' + v.metG + ') and struck rings or the nest (' + v.strikes + ')', v);
    await p.close();
  }

  // ---------- BLACK armor: a splash reflects once (its primary target), a single hit as before ----------
  {
    const p = await page(390, 844);
    const r = await run(p, () => { XBT.startH(1, 94, 0, { front: { hold: 1, tier: 'b', tmin: 0, inv: 'drop' } });
      const ti = spawn('titan', 300, 260), M = [spawn('marine', 300, 300), spawn('marine', 306, 302), spawn('marine', 294, 303)], h0 = ti.hp;
      gridBuild(); brBombHit({ x: 300, y: 300, r: 14, d: 40, vb: 1, sid: ti.id }); const ab = M.map(m => m.armM - m.arm), lost = h0 - ti.hp;
      update(1 / 30); const br = spawn('brute', 400, 300), m2 = spawn('marine', 405, 300), b0 = br.hp; hurt(m2, 10, br);
      return { ab, lost, max: Math.max(...ab), sum: ab.reduce((a, b) => a + b, 0), single: b0 - br.hp } });
    ok(r.ab.filter(x => x > 0).length >= 2 && Math.abs(r.lost - r.max) < 0.01 && r.lost < r.sum, 'armor: a bile bomb on several troops reflects once, what the primary target absorbed', r);
    ok(Math.abs(r.single - 10) < 0.01, 'armor: a single hit still reflects in full', r);
    await p.close();
  }

  // ---------- How to Play and the key table ----------
  {
    const p = await page(390, 844);
    const h = await run(p, () => { const B = HELPS.find(s => s.nm === 'THE BROOD') || HELPS[1], V = HELPS.find(s => s.nm === 'VERTX');
      const pf = HELPS.flatMap(s => s.p).find(o => o.t === 'PLANETFALL'), md = HELPS.flatMap(s => s.p).find(o => o.t === 'METEOR DEFENCE');
      const txt = [pf, md].map(o => o ? o.l.map(l => kbFmt(l[1])).join(' ') : '').join(' ');
      return { pf: !!pf, md: !!md, key: KB.k.pfaim, txt, bad: /[^A-Z0-9 .,:!?\-+/%()"<>=#*_\[\]^{}|~]/.test(txt), dollar: txt.indexOf('$') >= 0, clash: KBA.filter(o => o.id !== 'pfaim' && KB.k[o.id] === 'KeyN' && kbClash(o.id, 'pfaim')).map(o => o.id) } });
    ok(h.pf && h.md && h.key === 'KeyN' && !h.dollar && !h.bad && !h.clash.length, 'How to Play: PLANETFALL (brood) and METEOR DEFENCE (VERTX) pages, live key N, pixel font only', h);
    await p.close();
  }

  ok(errs.length === 0, 'no page errors', errs.slice(0, 5));
  await b.close();
  console.log(fails ? fails + ' of ' + n + ' checks FAILED' : n + '/' + n + ' checks passed');
  process.exit(fails ? 1 : 0);
})();
