// HI-BIT VERTX art check: contact sheets of every VERTX unit/vehicle sprite (plain vs hi, every frame, both facings, hit
// flash) at q = 2, 3 and 6 into test/shots/art_vx_q*.png, plus in-game shots of a VERTX army at the default zoom and zoomed
// in (portrait and landscape). Fails on page errors, on paintings that throw, and on empty paintings.
// node test/art_vx.js [nosheet|noscene]
const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const fs = require('fs');
const { chromium, devices } = require('playwright');
const SHOT = ROOT + '/test/shots/';
const arg = process.argv[2] || '';
(async () => {
  const b = await chromium.launch();
  let fail = 0;
  const errs = [];
  // ---------------- contact sheets ----------------
  if (arg !== 'nosheet') {
    const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
    p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()) });
    await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
    for (const q of [2, 3, 6]) {
      const only = (process.env.HVX_ONLY || '').split(',').filter(Boolean);
      const r = await p.evaluate(([q, only]) => XBT.run(String((q, only) => {
        typeof elArtOK === 'function' && elArtOK();
        const names = (typeof HVX_LIST !== 'undefined' ? HVX_LIST : ['marine', 'medic', 'engineer', 'raider', 'flamer', 'arc', 'sniper', 'commander', 'mech', 'jeep', 'jeep2', 'probe', 'gunship', 'warhawk', 'dropship', 'aegis', 'mother']).filter(n => SPR[n] && (!only.length || only.indexOf(n) >= 0));
        const bad = [], info = [];
        // paint every frame, catching errors; measure coverage against the plain sprite
        const rows = [];
        for (const n of names) {
          const s = SPR[n], pf = s.hiF || s.hvxP, nf = s.hiF ? s.hiN : s.hvxP ? s.hvxN : s.f.length, fr = [];
          let plainOn = 0; { const c = s.f[0], D = cx2d(c).getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < D.length; i += 4) if (D[i]) plainOn++ }
          for (let i = 0; i < nf; i++) {
            let hi = null;
            if (pf) {
              const P = new HP(s.w * q, s.h * q); P.q = q;
              try { pf(P, i) } catch (e) { bad.push(n + ' fr' + i + ' throws: ' + e.message) }
              let on = 0; for (let k = 3; k < P.d.length; k += 4) if (P.d[k]) on++;
              if (on < plainOn * q * q * .35) bad.push(n + ' fr' + i + ' nearly empty (' + on + ' px vs plain ' + plainOn * q * q + ')');
              hi = P.cv();
            }
            fr.push(hi);
          }
          info.push(n + ' ' + s.w + 'x' + s.h + ' plain ' + s.f.length + 'f hi ' + (pf ? nf + 'f' : 'NONE'));
          rows.push({ n, s, fr });
        }
        // layout: label | plain frames | hi right | hi left | hi flash (first frame)
        const pad = 6, lab = 70; let W2 = 0, H2 = pad;
        for (const R of rows) { const w = R.s.w * q, h = R.s.h * q; const cells = R.s.f.length + R.fr.length * 2 + 1; W2 = Math.max(W2, lab + cells * (w + pad) + pad); H2 += h + pad + 4 }
        const C = mkCv(Math.min(W2, 16000), H2), x = cx2d(C); x.fillStyle = '#3a3f2a'; x.fillRect(0, 0, C.width, C.height);
        let y = pad;
        for (const R of rows) {
          const s = R.s, w = s.w * q, h = s.h * q; let xx = lab;
          // ground strip so the sprites read like they do in the world
          x.fillStyle = '#4a4a34'; x.fillRect(0, y - 2, C.width, h + 4);
          const ctx0 = ctx; ctx = x; txt(R.n.toUpperCase(), 4, y + 2, '#ffffff', 1); ctx = ctx0;
          for (let i = 0; i < s.f.length; i++) { x.drawImage(s.f[i], xx, y, w, h); xx += w + pad }
          xx += pad;
          for (const c of R.fr) { if (c) x.drawImage(c, xx, y); xx += w + pad }
          for (const c of R.fr) { if (c) x.drawImage(flipC(c), xx, y); xx += w + pad }
          if (R.fr[0]) x.drawImage(tintC(R.fr[0], '#ffffff'), xx, y);
          y += h + pad + 4;
        }
        return { url: C.toDataURL('image/png'), bad, info };
      }), [q, only]), [q, only]);
      fs.writeFileSync(SHOT + 'art_vx_q' + q + (only.length ? '_' + only.join('_') : '') + '.png', Buffer.from(r.url.split(',')[1], 'base64'));
      if (q === 3) console.log(r.info.join('\n'));
      if (r.bad.length) { fail = 1; console.log('BAD q' + q + ':\n' + r.bad.join('\n')) }
    }
    await p.close();
  }
  // ---------------- in-game scenes ----------------
  if (arg !== 'noscene') {
    for (const vp of [{ n: 'port', w: 390, h: 844 }, { n: 'land', w: 844, h: 390 }]) {
      const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: vp.w, height: vp.h } }); const p = await ctx.newPage();
      p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()) });
      await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
      await p.evaluate(() => XBT.startH(1, 5, 0));
      await p.evaluate(() => XBT.run(String(() => {
        // a VERTX army parade near the command post: every unit type, some walking, some shooting, one jeep of each mark
        // a clear spot far from the hive: the brood near it is removed, the banner hidden
        const h = G.heart || { x: WW / 2, y: WH / 2 }; let best = null, bs = -1e9;
        for (let i = 0; i < 400; i++) { const x = 60 + Math.random() * (WW - 160), y = 60 + Math.random() * (WH - 160); if (dd(x, y, h.x, h.y) < 160 * 160) continue; let c = 0; for (const o of (MAP.obj || MAP.rocks || [])) if (dd(o.x, o.y, x + 40, y + 40) < 70 * 70) c++; const sc = -c; if (sc > bs) { bs = sc; best = [x, y] } }
        const hq = { x: best[0] + 40, y: best[1] - 34 }; UI.banner = null;
        for (const o of ENTS) if (!o.dead && o.t === 0 && dd(o.x, o.y, hq.x, hq.y + 60) < 140 * 140) { o.dead = 1; o.gone = 1 }
        const x0 = hq.x - 40, y0 = hq.y + 34, types = ['marine', 'medic', 'engineer', 'raider', 'flamer', 'arc', 'sniper', 'commander', 'mech', 'jeep', 'jeep', 'probe', 'gunship', 'warhawk', 'dropship'];
        for (const o of ENTS) if (!o.dead && o.t === 0 && !o.d.bld && Math.abs(o.x - hq.x) < 120 && Math.abs(o.y - hq.y) < 120) o.dead = 1;
        let i = 0; const L = [];
        for (const t of types) {
          if (!DEF[t] && t !== 'jeep') continue;
          const e = spawn(t, x0 + (i % 5) * 20, y0 + Math.floor(i / 5) * 22); e.face = i % 3 === 1 ? -1 : 1;
          if (t === 'jeep' && i % 2) e.wlv = 2;
          if (t === 'jeep' && typeof jeepBoard === 'function') for (let k = 0; k < (i % 2 ? 2 : 4); k++) jeepBoard(spawn(['marine', 'medic', 'engineer', 'sniper'][k], e.x, e.y), e);
          if (DEF[t] && DEF[t].fly) e.z = 10;
          if (t === 'commander') { e.elD = 1 }
          L.push(e); i++
        }
        // a few marines walking in a column
        for (let k = 0; k < 6; k++) { const e = spawn(['marine', 'marine', 'raider', 'flamer', 'arc', 'medic'][k], x0 - 10 + k * 9, y0 + 74 + (k % 2) * 4); e.ord = 'move'; e.tx = e.x + 300; e.ty = e.y; e.gx = e.tx; e.gy = e.ty; e.ptx = NaN; L.push(e) }
        G.hvTest = L; centerOn(x0 + 40, y0 + 40); return L.length
      })));
      for (const zk of ['def', 'zoom']) {
        await p.evaluate((zk) => XBT.run(String((zk) => { const k = zk === 'def' ? Math.round(ZM.R) : Math.round(ZM.R * 2); uxSetK(k); SCR = ''; const L = G.hvTest; let x = 0, y = 0; for (const e of L) { x += e.x; y += e.y } centerOn(x / L.length, y / L.length) }), [zk]), zk);
        for (let s = 0; s < 4; s++) { await p.evaluate(() => XBT.run(String(() => { for (const e of G.hvTest) { if (e.type === 'marine' || e.type === 'raider') e.vx = e.vx || 0 } }))); await p.waitForTimeout(250) }
        await p.evaluate(() => XBT.run(String(() => { SCR = ''; UI.banner = null })));await p.waitForTimeout(120);
        await p.screenshot({ path: SHOT + 'art_vx_' + vp.n + '_' + zk + '.png' });
      }
      await ctx.close();
    }
  }
  if (errs.length) { fail = 1; console.log('errors:\n' + errs.join('\n')) }
  console.log(fail ? 'ART_VX FAIL' : 'ART_VX OK');
  await b.close(); process.exit(fail);
})();
