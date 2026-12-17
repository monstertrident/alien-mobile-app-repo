// HI-BIT STRUCTURE ART (src/01f_hi_bld.js): contact sheets of every structure painting (all frames, levels, both sides,
// turret heads) at q = 2, 3 and 6 next to the plain sprite, and in-game screenshots of a built-up VERTX base and a big hive
// (default zoom and zoomed in, portrait and landscape; construction sites and damaged structures included).
// Fails (exit 1) on a page error, a painting that throws, an empty painting, a structure sprite without hi art, or a
// hook that throws. Timing: how long painting every structure frame takes at q = 3 (hiWarm budget).
// usage: node test/art_bld.js [sheets=1] [scenes=1] [names=all, comma separated]
const ROOT = require('path').resolve(__dirname, '..'); const fs = require('fs'); fs.mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
const SHEETS = process.argv[2] !== '0', SCENES = process.argv[3] !== '0', ONLY = process.argv[4] ? process.argv[4].split(',') : null;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++ };
const save = (url, n) => fs.writeFileSync(ROOT + '/test/shots/' + n + '.png', Buffer.from(url.split(',')[1], 'base64'));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()) });
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(400);
  const run = (f, ...a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a]);
  const names = await run((only) => HB_LIST.map(r => r[0]).filter(n => !only || only.indexOf(n) >= 0), ONLY);
  ok(names.length > 0, names.length + ' structure paintings registered: ' + names.join(' '));
  // every structure sprite has hi art
  const miss = await run(() => { const want = ['hq', 'hq2', 'citadel', 'turret', 'turret2', 'turret3', 'outpost', 'pylon', 'fence_h', 'fence_v', 'gate_c', 'gate_o', 'gate_cv', 'gate_ov', 'watch', 'watch2',
    'heart', 'heart_asc', 'sac', 'pit', 'tower', 'tower2', 'tower3', 'pool', 'pool_asc', 'burrow']; return want.filter(n => !SPR[n] || !SPR[n].hiF) });
  if (!ONLY) ok(!miss.length, 'every structure sprite has hi art' + (miss.length ? ' - missing: ' + miss.join(' ') : ''));
  if (SHEETS) for (const q of [2, 3, 6]) {
    const r = await run((names, q) => {
      const bad = [], cells = [];
      for (const n of names) {
        const s = SPR[n]; const row = { n: n, c: [] };
        row.c.push(hpBase(n, 0, q).cv());
        for (let f = 0; f < s.hiN; f++) {
          const P = new HP(s.w * q, s.h * q); P.q = q; let err = null; try { s.hiF(P, f) } catch (e) { err = e }
          if (err) { bad.push(n + ' fr ' + f + ' threw ' + err.message); continue }
          let a = 0; for (let i = 3; i < P.d.length; i += 4) if (P.d[i]) a++; if (a < s.w * s.h * q * q * .05) bad.push(n + ' fr ' + f + ' nearly empty (' + a + ' px)');
          row.c.push(P.cv())
        }
        cells.push(row)
      }
      const W = 1500, pad = 6; let x = pad, y = pad, rh = 0; const pos = [];
      for (const row of cells) for (let i = 0; i < row.c.length; i++) { const c = row.c[i]; if (x + c.width + pad > W) { x = pad; y += rh + 14; rh = 0 } pos.push([c, x, y, i === 0 ? row.n + ' (plain)' : (i === 1 ? row.n + ' ' : '') + (i - 1)]); x += Math.max(c.width, i === 0 ? 70 : 14) + pad; rh = Math.max(rh, c.height) }
      const cv = document.createElement('canvas'); cv.width = W; cv.height = y + rh + 20; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
      // two ground tones (cleared dirt / creep) in alternating bands so outlines read against both
      for (let yy = 0; yy < cv.height; yy += 40) { g.fillStyle = (yy / 40) % 2 ? '#2b2230' : '#352a26'; g.fillRect(0, yy, W, 40) }
      g.font = '9px monospace'; for (const p of pos) { g.drawImage(p[0], p[1], p[2]); g.fillStyle = '#e8e0ff'; g.fillText(p[3], p[1], p[2] + p[0].height + 10) }
      return { url: cv.toDataURL(), bad: bad }
    }, names, q);
    save(r.url, 'art_bld_q' + q); ok(!r.bad.length, 'q=' + q + ' sheet: every painting draws' + (r.bad.length ? ' - ' + r.bad.join('; ') : ''));
  }
  // painting time for every structure frame at q = 3 (what hiWarm spends when the zoom lands on 3)
  const tm = await run((names) => { const out = {}; let tot = 0; for (const n of names) { const s = SPR[n]; const t0 = performance.now(); for (let f = 0; f < s.hiN; f++) hiPaint(s, 3, f); const d = performance.now() - t0; out[n] = +d.toFixed(1); tot += d }
    return { tot: +tot.toFixed(1), per: out } }, names);
  console.log('paint ms at q=3 (cold cache would be about this plus the base bodies):', JSON.stringify(tm));
  if (SCENES) {
    // a VERTX base and a hive, both built up, viewed portrait and landscape at the default zoom and zoomed in
    const scene = (side) => run((side) => {
      XBT.startH(1, 777, 0, { perks: { 0: { tower: 2 }, 1: { turret: 2 } } }); G.vxHold = 1; SCR = ''; MODE = 'game'; G.tp = 1;
      const hs = G.h; hs.tech = 4; hs.cr = 9999; const lz = hs.lz || { x: WW / 2, y: 80 };
      const zone = (x, y) => { const z = { id: ++hs.zid, x: x, y: y, r: VXZR, p: 1, s: 4, n: 0, nb: 0, t: G.t }; hs.zones.push(z); return z };
      const put = (type, x, y, f) => { const e = spawn(type, x, y); e.prog = 1; if (f) f(e); G.blkDirty = 1; return e };
      const sp = hFindSpot('hq', lz.x, lz.y + 40, 1) || [lz.x, lz.y + 40]; const bx = sp[0], by = sp[1]; zone(bx, by); zone(bx + 60, by + 10); zone(bx - 60, by + 10);
      const cp = put('hq', bx, by); vxCPCache(); vxHQ();
      const cp2 = put('hq', bx + 56, by + 6, e => { e.lvl = 2; bldApply(e) });
      put('turret', bx - 30, by + 26); put('turret', bx - 14, by + 34, e => { e.lvl = 2; bldApply(e) }); put('turret', bx + 6, by + 36, e => { e.lvl = 3; bldApply(e) });
      put('outpost', bx - 52, by + 2); put('pylon', bx + 26, by + 30); put('pylon', bx - 34, by - 14);
      const w = put('watch', bx + 30, by - 22); const w2 = put('watch', bx - 76, by + 34, e => { e.wlv = 2; e.spr = 'watch2'; if (typeof WTD2 !== 'undefined') e.d = WTD2 });
      for (let i = 0; i < 6; i++) put(i === 3 ? 'gate' : 'fence', bx - 28 + i * 8 + 4, by + 52, e => { e.wo = 0; if (i === 3) e.gop = 0 });
      for (let i = 0; i < 4; i++) put('fence', bx + 36, by + 48 - i * 8, e => { e.wo = 1 });
      put('gate', bx + 44, by + 52, e => { e.wo = 0; e.gop = 1 }); put('gate', bx + 36, by + 16, e => { e.wo = 1; e.gop = 1 }); put('gate', bx + 36, by + 8, e => { e.wo = 1; e.gop = 0 });
      const site = put('turret', bx + 22, by + 48); site.prog = .45; const site2 = put('outpost', bx + 80, by + 40); site2.prog = .7;
      const hurt = put('turret', bx - 44, by + 44); hurt.hp = hurt.mhp * .3; cp2.hp = cp2.mhp * .45;
      for (const t of ['marine', 'marine', 'engineer', 'medic']) spawn(t, bx + rr(-30, 30), by + rr(16, 44));
      if (typeof eliteSetup === 'function') eliteSetup(1, { now: 1 });
      // the hive: grow it out around the heart
      const h = G.heart; const hx = h.x, hy = h.y; G.lv = 6;
      const bput = (type, dx, dy, f) => { const s = findBuildSpot(type, Math.round(hx + dx), Math.round(hy + dy)) || [hx + dx, hy + dy]; const e = spawn(type, s[0], s[1]); e.prog = 1; if (f) f(e); if (e.d.creep) creepMarkE && creepMarkE(e, e.d.creep); G.blkDirty = 1; return e };
      bput('sac', -30, -10); bput('sac', 30, -12); bput('pit', -36, 18); bput('pool', 34, 16); bput('burrow', 0, 34);
      bput('tower', -16, -30); bput('tower', 16, -32, e => { e.lvl = 2; bldApply(e) }); bput('tower', 0, -44, e => { e.lvl = 3; bldApply(e) });
      bput('pool', 60, -20, e => { e.spr = 'pool_asc'; e.bAsc = 1 }); const hs2 = bput('sac', -58, -24); hs2.prog = .5; const ht = bput('tower', 50, 40); ht.prog = .3; const hd = bput('sac', -60, 10); hd.hp = hd.mhp * .35;
      h.spr = 'heart'; G.brHA = 0;
      if (typeof fogReset === 'function') try { fogReset() } catch (e) { }
      return { vx: [bx, by + 12], hive: [hx, hy], cit: G.el && EL.cit ? [EL.cit.x, EL.cit.y] : null }
    }, side);
    const sc = await scene(1);
    const look = async (tag, at, k) => {
      await run((at, k) => { MODE = 'game'; SCR = ''; G.tp = 1; G.bot = 2; UI.toasts.length = 0; UI.banner = null; setZoomK(k * ZM.R); centerOn(at[0], at[1]); lastTs = 0; for (let i = 0; i < 40; i++) hiWarm(1e9) }, at, k);
      await p.waitForTimeout(250);
      // check the draw hooks run without throwing at this zoom
      const e = await run(() => XBT.err()); if (e) errs.push('errMsg: ' + e);
      await p.screenshot({ path: ROOT + '/test/shots/art_bld_' + tag + '.png' })
    };
    for (const orient of ['port', 'land']) {
      if (orient === 'land') { await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(300) }
      await look('vx_' + orient, sc.vx, 1); await look('vx_' + orient + '_zoom', sc.vx, 2.4);
      await look('hive_' + orient, sc.hive, 1); await look('hive_' + orient + '_zoom', sc.hive, 2.4);
      if (sc.cit) await look('cit_' + orient, sc.cit, 1.6);
    }
  }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 5).join(' || ') : ''));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
