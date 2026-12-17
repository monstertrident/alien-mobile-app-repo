// WORLD ART test: renders every planet look, obstacle state and FX type into screenshots (default zoom and zoomed in,
// portrait and landscape) and fails on page errors. Also measures the cost of a world frame per scene.
// usage: node test/art_world.js [outdir=test/shots] [filter]   (after python3 build.py)
const ROOT = require('path').resolve(__dirname, '..');
const OUT = require('path').resolve(process.argv[2] || (ROOT + '/test/shots')); require('fs').mkdirSync(OUT, { recursive: true });
const FILTER = process.argv[3] || '';
const { chromium, devices } = require('playwright');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++ };
const LOOKS = ['rock', 'jungle', 'ice', 'desert', 'ash', 'ocean'];
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const orients = [['p', { width: 390, height: 844 }], ['l', { width: 844, height: 390 }]];
  const cost = {};
  for (const [on, vp] of orients) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: vp }); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
    await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(400);
    const run = (f, ...a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a]);
    // freeze the game loop: every frame below is drawn on purpose (tick(0) draws the world and the HUD, no update)
    await run(() => { tmode = 1; cancelAnimationFrame(rafId) });
    const shot = async (name, zoomIn, setup) => {
      if (FILTER && name.indexOf(FILTER) < 0) return;
      for (const zi of zoomIn) {
        const ms = await run((zi) => {
          const k0 = Math.round(ZM.R); setZoomK(zi ? Math.max(k0 + 2, ZM.R * 2.5) : k0);
          if (G.camX !== undefined) centerOn(G.camX, G.camY); G.bot = G.noFog ? 2 : 0;
          if (typeof hwFinish === 'function') hwFinish(); while (!HDT.done) hdJob(); if (HDC.dirty) { HDC.dirty = [0, 0, WW - 1, WH - 1]; hdCreepFlush() }
          for (let i = 0; i < 3; i++) tick(0);
          if (typeof hiWarm === 'function') hiWarm(2000);
          for (let i = 0; i < 3; i++) tick(0);
          UX.ft = 0; tick(0); UX.ft = 0;
          // steady state: let the lazily painted obstacle sprites, zoom tiles and creep catch up before timing; each timed frame
          // ends with a 1-pixel read so the raster work is counted, not just the JS
          for (let i = 0; i < 40; i++) { renderWorld(0); UX.ft = 0 }
          const t0 = performance.now(); for (let i = 0; i < 20; i++) { renderWorld(0); wctx.getImageData(0, 0, 1, 1) } const ms = (performance.now() - t0) / 20; UX.ft = 0; renderWorld(0); return ms
        }, zi);
        cost[name + '_' + on + (zi ? '_zoom' : '')] = +ms.toFixed(2);
        await p.screenshot({ path: OUT + '/aw_' + name + '_' + on + (zi ? '_zoom' : '') + '.png' });
      }
    };
    // ---------------- planet looks: ground, obstacles in every state, creep edge, fungus, pools, crystals ----------------
    for (const lk of LOOKS) {
      if (FILTER && ('look_' + lk).indexOf(FILTER) < 0 && FILTER.indexOf('look') < 0) continue;
      await run((lk) => {
        XBT.start(1, 2024, 0, { look: lk }); MODE = 'game'; SCR = ''; UI.banner = null; G.vxHold = 1; G.tp = 0; UI.toasts.length = 0;
        // let the hive creep grow out to its edge
        for (const e of ENTS) if (e.d.bld && e.t === 0) { e.cr = e.d.creep || e.cr; creepMarkE(e, e.cr) } creepFlush();
        const h = G.heart; let best = null, bs = -1;
        // camera: between the creep edge and the busiest obstacle cluster near the hive
        for (let a = 0; a < 24; a++) { const ang = a / 24 * Math.PI * 2, x = h.x + Math.cos(ang) * 95, y = h.y + Math.sin(ang) * 95; let n = 0; for (const o of MAP.obj) if (dd(o.x, o.y, x, y) < 60 * 60) n++; if (n > bs) { bs = n; best = [x, y] } }
        G.camX = (best[0] + h.x) / 2; G.camY = (best[1] + h.y) / 2;
        // obstacle states: a blister, rubble, saplings next to the standing ones
        const near = MAP.obj.slice().sort((a, b) => dd(a.x, a.y, best[0], best[1]) - dd(b.x, b.y, best[0], best[1]));
        const fl = near.filter(o => o.k === 'tree' || o.k === 'plant'), rk = near.filter(o => o.k === 'rock' || o.k === 'spire');
        if (near[0]) terMakeBlister(near[0]);
        if (rk[1]) terRemove(rk[1]);
        if (fl[1]) { terRemove(fl[1]); fl[1].rg = .2 } if (fl[2]) { terRemove(fl[2]); fl[2].rg = .75 } if (fl[3]) terRemove(fl[3]);
        partsUpd(5); for (const d of DEC) d.t = 0; fxReset(); G.noFog = 1;
      }, lk);
      await shot('look_' + lk, [0, 1]);
    }
    // ---------------- FX: explosions in stages, splats, blood, sparks, projectiles, beams, flames, muzzle flashes ----------------
    const fx = async (lk) => {
      await run((lk) => {
        XBT.start(1, 77, 0, { look: lk }); MODE = 'game'; SCR = ''; UI.banner = null; G.vxHold = 1; UI.toasts.length = 0; fxReset();
        const h = G.heart, cx = h.x, cy = h.y - 40; G.camX = cx; G.camY = cy;
        const step = (s) => { for (let i = 0; i < Math.round(s * 60); i++) { partsUpd(1 / 60); projUpd(1 / 60); fxUpd(1 / 60); decUpd(1 / 60); } };
        const m = spawn('marine', cx - 30, cy + 10), m2 = spawn('flamer', cx - 34, cy + 24), sn = spawn('sniper', cx - 40, cy - 6), me = spawn('mech', cx - 20, cy + 40);
        const s1 = spawn('spitter', cx + 30, cy + 10), s2 = spawn('skitter', cx + 26, cy + 26), q = spawn('brute', cx + 34, cy - 10);
        for (const e of [m, m2, sn, me]) { e.face = 1; e.ord = 'hold' } for (const e of [s1, s2, q]) { e.face = -1; e.ord = 'hold' }
        decal(cx - 10, cy + 30, 0, true); decal(cx + 10, cy + 34, 1, true); decal(cx - 26, cy + 36, 2, true); decal(cx + 20, cy + 46, 3, false); decal(cx - 4, cy + 48, 0, false);
        fxBoom(cx - 50, cy - 40, 8); step(.45);
        fxBigSplat(cx + 50, cy + 40, 5); fxHumanDeath(spawn('marine', cx - 54, cy + 60)); step(.2);
        fxBoom(cx + 40, cy - 40, 10); step(.18);
        fxBoom(cx, cy - 60, 6); fxAcidSplash(cx + 6, cy + 60, 10); fxSplat(cx - 6, cy - 20, 4); step(.07);
        fireProj(m, s1, 'bullet', 1, 0); fireProj(s1, m, 'acid', 1, 0); fireProj(q, me, 'glob', 1, 12); fireProj(s2, sn, 'dart', 1, 0); fireProj(me, s2, 'shell', 1, 10); fireProj(s1, me, 'spore', 1, 6);
        step(.12); fireProj(m, s2, 'bullet', 1, 0); fireProj(sn, q, 'bullet', 1, 0); fxMuzzle(m); fxMuzzle(me); fxMuzzle(sn);
        fxBeam(sn.x + 3, sn.y - 4, q.x, q.y - 4, '#4fe3ff', .3); fxFlame(m2.x + 4, m2.y - 3, 0, 10); fxFlame(m2.x + 4, m2.y - 3, 0, 10); fxRing(cx, cy + 70, 2, 14, .4, '#7cff4f');
        fxSlash(s2.x - 3, s2.y - 3, -1, 0); fxHatch(cx + 60, cy); fxMorph(cx + 60, cy + 16); fxTunnel(cx - 60, cy + 10); fxShieldHit(me); fxDust(cx - 60, cy - 10);
        G.dir.strikes.push({ x: cx + 10, y: cy - 90, t: 1.2, r: 18, m: 1 }); step(.06);
      }, lk);
      await shot('fx_' + lk, [0, 1]);
    };
    await fx('rock'); await fx('desert');
    // ---------------- FX stages side by side (no fog): explosions at 5 ages, splashes, sparks, decals, projectiles ----------------
    if (!FILTER || 'fx_stage'.indexOf(FILTER) >= 0) {
      await run(() => {
        XBT.start(1, 77, 0, { look: 'rock' }); MODE = 'game'; SCR = ''; UI.banner = null; G.vxHold = 1; UI.toasts.length = 0; fxReset(); G.noFog = 1;
        const h = G.heart, cx = h.x + 70, cy = h.y + 70; G.camX = cx; G.camY = cy;
        for (const e of ENTS) if (e.t === 0 && !e.d.bld && dd(e.x, e.y, cx, cy) < 90 * 90) { e.x = h.x - 40; e.y = h.y }
        const step = (s) => { for (let i = 0; i < Math.round(s * 60); i++) { partsUpd(1 / 60); projUpd(1 / 60); fxUpd(1 / 60); decUpd(1 / 60) } };
        // decals: 4 kinds x 3 sizes in a grid
        for (let k = 0; k < 4; k++) for (let v = 0; v < 3; v++) { decal(cx - 44 + v * 14, cy + 50 + k * 12, k, v === 2); DEC[(dHead + DEC.length - 1) % DEC.length].k = k * 3 + v }
        fxAcidSplash(cx + 30, cy + 50, 10); fxSplat(cx + 46, cy + 52, 4); fxBigSplat(cx + 30, cy + 70, 5); step(.08);
        const m = spawn('marine', cx - 50, cy + 10), s1 = spawn('spitter', cx + 50, cy + 10), me = spawn('mech', cx - 50, cy + 28), q = spawn('brute', cx + 50, cy + 30);
        for (const e of [m, me]) { e.face = 1; e.ord = 'hold' } for (const e of [s1, q]) { e.face = -1; e.ord = 'hold' }
        for (const k of ['bullet', 'acid', 'glob', 'dart', 'shell', 'spore']) { const a = (k === 'bullet' || k === 'shell') ? m : s1, b = a === m ? s1 : m; fireProj(a, b, k, 1, 0) }
        step(.25); fxMuzzle(m); fxMuzzle(me); fxBeam(cx - 50, cy - 10, cx + 50, cy - 6, '#4fe3ff', .3); fxRing(cx, cy + 20, 2, 14, .4, '#7cff4f');
        G.dir.strikes.push({ x: cx + 60, y: cy - 90, t: 1.2, r: 18, m: 1 }); strikeHit({ x: cx - 60, y: cy - 95, r: 18, m: 1 }); step(.03);
        // explosions in a row at ages .8 .5 .3 .16 .07 .02 s (left to right)
        const ages = [.8, .5, .3, .16, .07, .02];
        for (let i = 0; i < ages.length; i++) { fxBoom(cx - 65 + i * 26, cy - 40, 10); step(i < ages.length - 1 ? ages[i] - ages[i + 1] : ages[i]) }
      });
      await shot('fx_stage', [0, 1]);
    }
    // ---------------- orbital strike hit, meteors (shower, falling, impact craters) ----------------
    await run(() => {
      XBT.startH(1, 64, 0, { front: { hold: 1, tier: 'g', tmin: 0, src: 'o' } }); MODE = 'game'; SCR = ''; UI.banner = null; UI.toasts.length = 0; fxReset();
      const M = G.fr.met; M.ph = 'fall'; M.ft = 0; frMetAim(M); const big = M.list.find(m => m.big); G.camX = big.x; G.camY = big.y - 30;
      for (const m of M.list) m.at = 1 + Math.random() * 3; big.at = 2.2; M.ft = 1.6;
      const sm = M.list.find(m => !m.big); if (sm) { sm.x = big.x + 40; sm.y = big.y + 20; sm.at = 1.6; frImpact(sm); sm.hit = 1 }
      frCrater(big.x - 50, big.y + 60, 6); strikeHit({ x: big.x - 40, y: big.y - 50, r: 18, m: 1 });
      for (let i = 0; i < 12; i++) { partsUpd(1 / 60); fxUpd(1 / 60); } G.noFog = 1;
    });
    await shot('meteor', [0, 1]);
    await run(() => { const M = G.fr.met; M.ph = 'warn'; M.t = 3; G.t += 1 });
    await shot('shower', [0]);
    // ---------------- watch tower searchlight (night-dark ash world) ----------------
    await run(() => {
      XBT.startH(1, 65, 0, { look: 'ash' }); MODE = 'game'; SCR = ''; UI.banner = null; UI.toasts.length = 0; G.bot = 0;
      const c = ENTS.find(e => e.type === 'hq' && e.t === 1) || { x: WW / 2, y: 120 }; const w = spawn('watch', c.x + 30, c.y + 40); w.prog = 1; G.camX = w.x; G.camY = w.y + 20;
      const w2 = spawn('watch', c.x - 40, c.y + 60); w2.prog = 1; w2.wlv = 2;
    });
    await shot('watch', [0, 1]);
    // ---------------- the Empress world: whole-planet creep, DOMINION ----------------
    await run(() => {
      elTestStart({ side: 0, diff: 1, seed: 8, size: 'medium', cit: 0 }); MODE = 'game'; SCR = ''; UI.banner = null; UI.toasts.length = 0; G.vxHold = 1;
      creepFlush(); const q = G.queen; G.camX = q.x + 20; G.camY = q.y + 10;
      for (let i = 0; i < 4; i++) { const m = spawn('marine', q.x + 26 + i * 7, q.y + 10 + (i % 2) * 6); m.ord = 'hold' } G.el.dcd = 0; eliteDominion();
      for (let i = 0; i < 30; i++) { partsUpd(1 / 60); fxUpd(1 / 60) }
    });
    await shot('empress', [0, 1]);
    // ---------------- purge zones (clearing) and a cleared zone ----------------
    await run(() => {
      XBT.startH(1, 66, 0); MODE = 'game'; SCR = ''; UI.banner = null; UI.toasts.length = 0; G.bot = 0;
      const hs = G.h, h = G.heart; const x = h.x + 150, y = h.y - 60; hs.zones.push({ id: 91, x: x, y: y, r: 40, p: .55, s: 1, n: 3, nb: 0, t: G.t }); hs.zones.push({ id: 92, x: x - 30, y: y + 90, r: 40, p: 1, s: 4, n: 0, nb: 0, t: G.t });
      G.camX = x - 10; G.camY = y + 40; for (let i = 0; i < 40; i++) { vxZoneFx(); partsUpd(1 / 60) }
    });
    await shot('purge', [0]);
    await ctx.close();
  }
  console.log('world frame ms per scene: ' + JSON.stringify(cost));
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
