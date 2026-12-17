// HI-BIT brood art: contact sheets of every brood sprite (plain, every hi frame facing right and left, hit flash) at q=2,3,6
// into test/shots/brood_q*.png, plus in-game shots of a brood battle (default zoom and zoomed in, portrait and landscape),
// of the underhive (hivelings at work) and of the great mound on the surface.
// Fails on a page error, a painting that throws, or a painting that comes out empty.
// node test/art_brood.js [nogame]   (nogame: sheets only)
const ROOT = require('path').resolve(__dirname, '..'); const fs = require('fs'); fs.mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
const SHOT = ROOT + '/test/shots/';
const sheetsOnly = process.argv.includes('nogame');
const onlyA = process.argv.find(a => a.startsWith('only=')), ONLY = onlyA ? onlyA.slice(5).split(',') : null;
const qA = process.argv.find(a => a.startsWith('q=')), QS = qA ? qA.slice(2).split(',').map(Number) : [2, 3, 6];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 900, height: 700 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()) });
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(400);
  let fail = 0;
  const info = await p.evaluate(() => XBT.run(String(() => {
    const bad = [], st = [];
    // paint every frame at q=2..6 straight through the painter (hiPaint swallows errors: call hiF directly here)
    for (const n of HB_NAMES) { const s = SPR[n]; const c = s.f[0], D = cx2d(c).getImageData(0, 0, c.width, c.height).data; let pa = 0; for (let i = 3; i < D.length; i += 4) if (D[i]) pa++;
      for (const q of [2, 3, 4, 6]) for (let f = 0; f < s.hiN; f++) { const P = new HP(s.w * q, s.h * q); P.q = q;
        try { s.hiF(P, f) } catch (e) { bad.push(n + ' q' + q + ' f' + f + ' THROWS ' + e.message); continue }
        let o = 0; for (let i = 3; i < P.d.length; i += 4) if (P.d[i] > 200) o++;
        const r = o / (pa * q * q); if (r < .35) bad.push(n + ' q' + q + ' f' + f + ' nearly empty (' + r.toFixed(2) + ' of the plain area)');
        if (q === 3 && f === 0) st.push(n + ' ' + s.w + 'x' + s.h + ' x' + s.hiN + ' fill ' + r.toFixed(2)) } }
    // time to paint all brood sprites at q=3 (what hiWarm does at the default zoom)
    const t0 = performance.now(); let nf = 0; for (const n of HB_NAMES) { const s = SPR[n]; s.hq = {}; for (let f = 0; f < s.hiN; f++) { hiPaint(s, 3, f); nf++ } } const ms3 = performance.now() - t0;
    const t1 = performance.now(); for (const n of HB_NAMES) { const s = SPR[n]; for (let f = 0; f < s.hiN; f++) hiPaint(s, 6, f) } const ms6 = performance.now() - t1;
    return { bad, st, ms3: ms3.toFixed(1), ms6: ms6.toFixed(1), frames: nf, names: HB_NAMES.slice() };
  })));
  console.log('brood hi sprites:', info.names.length, 'frames:', info.frames, 'paint all at q=3:', info.ms3, 'ms, q=6:', info.ms6, 'ms');
  for (const s of info.st) console.log('  ' + s);
  if (info.bad.length) { fail = 1; console.log('BAD:\n' + info.bad.join('\n')) }
  // contact sheets
  for (const q of QS) {
    const url = await p.evaluate(([q, only]) => XBT.run(String((q, only) => {
      const G2 = 4 * q, rows = [], font = Math.max(9, q * 3);
      for (const n of (only || HB_NAMES)) { const s = SPR[n], cells = [];
        // plain (nearest-scaled), then hi frames right, hi frames left, hit flash
        const pl = mkCv(s.w * q, s.h * q), px = cx2d(pl); px.drawImage(s.f[0], 0, 0, s.w * q, s.h * q); cells.push(pl);
        const C = { f: [], l: [] }; for (let f = 0; f < s.hiN; f++) { const c = hiPaint(s, q, f); C.f.push(c); C.l.push(flipC(c)) }
        cells.push(null); for (const c of C.f) cells.push(c); cells.push(null); for (const c of C.l) cells.push(c); cells.push(null); cells.push(tintC(C.f[0], '#ffffff'));
        let w = 0; for (const c of cells) w += (c ? c.width : G2) + q; rows.push({ n, cells, w, h: s.h * q });
      }
      const W = Math.max(...rows.map(r => r.w)) + 140, H = rows.reduce((a, r) => a + r.h + 2 * q + 6, 0) + 10, cv = mkCv(W, H), x = cv.getContext('2d');
      x.fillStyle = '#0a0610'; x.fillRect(0, 0, W, H); let y = 6;
      rows.forEach((r, i) => { x.fillStyle = i % 2 ? '#2a2230' : '#33283a'; x.fillRect(0, y - 3, W, r.h + 2 * q + 6); x.fillStyle = '#4a3c40'; x.fillRect(130, y - 3, W - 130, r.h + 2 * q + 6);
        x.fillStyle = '#d8c9a0'; x.font = font + 'px monospace'; x.fillText(r.n, 4, y + font); let cx = 136;
        for (const c of r.cells) { if (!c) { cx += G2; continue } x.drawImage(c, cx, y + q); cx += c.width + q } y += r.h + 2 * q + 6 });
      return cv.toDataURL('image/png');
    }), [q, only]), [q, ONLY]);
    fs.writeFileSync(SHOT + (ONLY ? 'focus_q' : 'brood_q') + q + '.png', Buffer.from(url.split(',')[1], 'base64')); console.log('sheet', SHOT + (ONLY ? 'focus_q' : 'brood_q') + q + '.png');
  }
  if (!sheetsOnly) {
    // in-game: a brood army (every caste and mutation, royals, flyers) against VERTX troops
    const setup = String(() => {
      XBT.start(1, 21, 0); G.lv = 8; G.vxT = 0; if (typeof vxArrive === 'function') vxArrive(); G.mut = { skitter: 'razor', brute: 'jugg', spitter: 'mortar' }; recalcEff();
      const q = G.queen, x0 = q.x, y0 = q.y; const kinds = ['drone', 'skitter', 'spitter', 'brute', 'borer', 'skitter', 'drone', 'spitter', 'skitter']; let k = 0;
      for (let i = 0; i < 27; i++) { const c = kinds[i % kinds.length]; const e = spawn(c, x0 - 44 + (i % 9) * 11, y0 + 24 + Math.floor(i / 9) * 12); e.ord = 'hold'; e.gx = e.x; e.gy = e.y; if (i % 3 === 1) { e.vx = 9; e.ord = 'move'; e.tx = e.x + 200; e.ty = e.y } }
      for (let i = 0; i < 4; i++) spawn('egg', x0 - 22 + i * 6, y0 - 14); for (let i = 0; i < 3; i++) spawn('larva', x0 + 14 + i * 6, y0 - 12); const co = spawn('cocoon', x0 + 34, y0 - 8); co.into = 'brute'; co.tm = 9;
      spawn('royal', x0 - 22, y0 + 4); spawn('royal', x0 + 24, y0 + 6); spawn('reaver', x0 + 4, y0 - 30); spawn('lancer', x0 + 30, y0 - 26); spawn('ultra', x0 - 30, y0 - 34);
      for (let i = 0; i < 8; i++) spawn('marine', x0 + 56 + (i % 4) * 7, y0 + 10 + (i >> 2) * 8);
      centerOn(x0, y0 + 6); return ENTS.length });
    const shots = [['portrait', { width: 390, height: 844 }], ['landscape', { width: 844, height: 390 }]];
    for (const [nm, vp] of shots) {
      const c2 = await b.newContext({ ...devices['iPhone 13'], viewport: vp }); const p2 = await c2.newPage();
      p2.on('pageerror', e => errs.push('pageerror: ' + e.message));
      await p2.goto('file://' + ROOT + '/xenobrood.html'); await p2.waitForTimeout(300);
      await p2.evaluate((s) => XBT.run(s), setup); await p2.evaluate(() => XBT.sim(0.6, 1 / 30)); await p2.evaluate(() => XBT.run(String(() => { const q = G.queen; UI.banner = null; UI.toasts.length = 0; centerOn(q.x, q.y + 6) })));
      await p2.waitForTimeout(900); await p2.screenshot({ path: SHOT + 'brood_game_' + nm + '.png' });
      await p2.evaluate(() => XBT.run(String(() => { const q = G.queen; UI.banner = null; UI.toasts.length = 0; setZoomK(ZM.k * 2.2); centerOn(q.x, q.y + 6) }))); await p2.waitForTimeout(1200);
      await p2.screenshot({ path: SHOT + 'brood_game_' + nm + '_zoom.png' }); console.log('game', SHOT + 'brood_game_' + nm + '.png');
      await c2.close();
    }
    // the underhive: the hall dug out, hivelings at work, drones and royals below; then the great mound on the surface
    const under = String(() => {
      XBT.start(1, 22, 0); G.vxHold = 1; G.bio = 5000; G.tut = -1; G.lv = 4; ugFound(1); ugFoundDone(1); G.ug.hl = 0;
      for (let dx = -7; dx <= 7; dx++) for (let dy = -1; dy <= 3; dy++) { const i = (G.ug.r0 + 1 + dy) * UG.cw + G.ug.c0 + dx; if (i >= 0 && UG.D[i] !== 1) ugDigDone(i) } navEnsure();
      const U = ugHall(), q = G.queen; q.x = U[0]; q.y = U[1] + 4; q.ord = 'idle'; q.gx = q.x; q.gy = q.y; q.ptx = NaN;
      ugHivSpawn(U[0] - 20, U[1] + 10, 5); for (let i = 0; i < 4; i++) { const e = spawn(['drone', 'skitter', 'spitter', 'royal'][i], U[0] + 14 + i * 9, U[1] + 14); e.ord = 'hold'; e.gx = e.x; e.gy = e.y }
      for (let i = 0; i < 3; i++) spawn('egg', U[0] - 30 + i * 6, U[1] + 20); UI.banner = null; UI.toasts.length = 0; centerOn(U[0], U[1] + 8); return 1 });
    for (const [nm, vp] of shots) {
      const c2 = await b.newContext({ ...devices['iPhone 13'], viewport: vp }); const p2 = await c2.newPage();
      p2.on('pageerror', e => errs.push('pageerror: ' + e.message));
      await p2.goto('file://' + ROOT + '/xenobrood.html'); await p2.waitForTimeout(300);
      await p2.evaluate((s) => XBT.run(s), under); await p2.evaluate(() => XBT.sim(0.5, 1 / 30));
      await p2.evaluate(() => XBT.run(String(() => { const U = ugHall(); UI.banner = null; UI.toasts.length = 0; centerOn(U[0], U[1] + 8) }))); await p2.waitForTimeout(900);
      await p2.screenshot({ path: SHOT + 'brood_under_' + nm + '.png' });
      await p2.evaluate(() => XBT.run(String(() => { const U = ugHall(); UI.banner = null; UI.toasts.length = 0; setZoomK(ZM.k * 2.2); centerOn(U[0], U[1] + 8) }))); await p2.waitForTimeout(1200);
      await p2.screenshot({ path: SHOT + 'brood_under_' + nm + '_zoom.png' });
      await p2.evaluate(() => XBT.run(String(() => { const h = G.heart; UI.banner = null; UI.toasts.length = 0; centerOn(h.x, h.y) }))); await p2.waitForTimeout(1200);
      await p2.screenshot({ path: SHOT + 'brood_mound_' + nm + '_zoom.png' }); console.log('game', SHOT + 'brood_under_' + nm + '.png');
      await c2.close();
    }
  }
  if (errs.length) { fail = 1; console.log('ERRORS:\n' + errs.join('\n')) }
  await b.close(); process.exit(fail);
})();
