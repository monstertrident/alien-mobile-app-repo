// MEMORY: the total canvas backing store (width x height x 4 bytes of every canvas the game still holds, after a GC)
// through a phone session: title, a brood battle, zoom in and out, the underhive, a VERTX battle, the universe map, the
// world view, back to the title and a new battle. Default options and SCREEN QUALITY: BATTERY.
// Budgets at 390x844 (DPR 3): peak under 200 MB with default options; BATTERY under 100 MB and at most 80% of that.
// (Measured for v4: 91.5 MB default, 65.5 MB BATTERY; before the v4 memory pass 116.3 and 105.9 MB.)
// usage: node test/mem.js [w h]   (prints every stage and the biggest canvases; exit 1 over budget or on a page error)
const ROOT = require('path').resolve(__dirname, '..');
const { chromium, devices } = require('playwright');
const VW = +process.argv[2] || 390, VH = +process.argv[3] || 844;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++ };
(async () => {
  const b = await chromium.launch({ args: ['--js-flags=--expose-gc'] });
  const errs = [], peaks = {};
  for (const [tag, hq] of [['default', 1], ['battery', 0]]) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: VW, height: VH } }); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    // every canvas the page makes (weakly held, so a dropped cache counts as freed after a GC)
    await p.addInitScript(hq => {
      window.__cvs = []; const ce = Document.prototype.createElement;
      Document.prototype.createElement = function (t, ...a) { const e = ce.call(this, t, ...a); if (String(t).toLowerCase() === 'canvas') window.__cvs.push(new WeakRef(e)); return e };
      window.__hq = hq;
    }, hq);
    await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(400);
    const R = (f, ...a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a]);
    await R(() => { bgPause = function () { }; OPT.seenV = UL_VERSION; OPT.hq = window.__hq; resize(); SCR = 'main' }); await p.waitForTimeout(600);
    const mem = async (stage) => {
      await p.evaluate(() => { window.gc && window.gc() }); await p.waitForTimeout(60); await p.evaluate(() => { window.gc && window.gc() });
      const m = await p.evaluate(() => { const seen = new Set(); let s = 0; const big = [];
        const add = c => { if (!c || seen.has(c)) return; seen.add(c); const by = c.width * c.height * 4; s += by; if (by > 1.5e6) big.push(c.width + 'x' + c.height + '=' + (by / 1048576).toFixed(1)) };
        for (const r of window.__cvs) add(r.deref()); for (const c of document.querySelectorAll('canvas')) add(c);
        big.sort((a, b) => parseFloat(b.split('=')[1]) - parseFloat(a.split('=')[1]));
        return { mb: s / 1048576, n: seen.size, big: big.slice(0, 8) } });
      console.log(tag + ' ' + stage.padEnd(14) + m.mb.toFixed(1).padStart(7) + ' MB in ' + m.n + ' canvases; biggest: ' + m.big.join(' '));
      peaks[tag] = Math.max(peaks[tag] || 0, m.mb); return m.mb };
    const live = ms => p.waitForTimeout(ms || 700);
    await mem('title');
    await R(() => { Math.random = mulberry32(11); XBT.start(1, 11, 0); G.vxHold = 1; G.tp = 0; SCR = ''; centerOn(G.heart.x, G.heart.y) }); await live(); await mem('brood battle');
    for (let i = 0; i < 4; i++) { await R(() => zoomStep(1)); await live(250) } await live(); await mem('zoomed in');
    for (let i = 0; i < 8; i++) { await R(() => zoomStep(-1)); await live(250) } await live(); await mem('zoomed out');
    await R(() => zoomReset()); await live(300);
    await R(() => { G.lv = Math.max(G.lv, 3); G.bio = 5000; if (!ugOn()) { ugFound(1); ugFoundDone(1) } G.ug.hl = 0; if (!ugIsView()) ugToggleView() }); await live(); await mem('underhive');
    await R(() => { if (ugIsView()) ugToggleView() }); await live(300);
    await R(() => { Math.random = mulberry32(12); XBT.startH(1, 12, 0); G.vxHold = 1; SCR = '' }); await live(); await mem('vertx battle');
    for (let i = 0; i < 4; i++) { await R(() => zoomStep(1)); await live(250) } await live(); await mem('vertx zoomed');
    await R(() => { MODE = 'title'; SCR = 'main'; G = null }); await live(); await mem('title again');
    await R(() => { cmpNewGame(0, 1, 1, 0); const u = CMP.u; u.st = 'map'; u.turn = 0; u.tn = 2; u.pend = null; u.tut = 0; CMP.sel = cmpOwnList(u, 0)[0]; CMP.mode = ''; cmpGo('sysmap', 1) }); await live(900); await mem('universe map');
    await R(() => { wvOpen(cmpOwnList(CMP.u, 0)[0]) }); await live(900); await mem('world view');
    await R(() => { if (MODE === 'view') wvClose(1); SCR = 'main'; MODE = 'title'; CMP.u = null }); await live(); await mem('title 3');
    await R(() => { Math.random = mulberry32(13); XBT.start(1, 13, 0); G.vxHold = 1; SCR = '' }); await live(); await mem('new battle');
    await ctx.close();
  }
  console.log('PEAK default ' + peaks.default.toFixed(1) + ' MB, battery ' + peaks.battery.toFixed(1) + ' MB');
  if (VW === 390 && VH === 844) { ok(peaks.default < 200, 'default options: peak canvas memory under 200 MB'); ok(peaks.battery < 100 && peaks.battery <= peaks.default * .8, 'BATTERY: peak canvas memory under 100 MB and at most 80% of the default') }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
