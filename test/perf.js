const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  await p.evaluate(() => XBT.start(1, 11, 1));
  for (let i = 0; i < 900; i++) { const s = await p.evaluate(() => XBT.sim(2, 1 / 30)); if (s.wave >= 12 && s.ph === "active" && s.humans > 28) { console.log("at", JSON.stringify(s)); break } if (s.over) { console.log("over"); break } }
  const r = await p.evaluate(() => XBT.run(String(() => {
    let hu = 0; for (const e of ENTS) if (!e.dead && e.t === 1) hu++;
    // centre camera on the biggest fight
    let bx = 0, by = 0, n = 0; for (const e of ENTS) if (!e.dead && e.t === 1 && !e.d.bld) { bx += e.x; by += e.y; n++ } if (n) centerOn(bx / n, by / n);
    const t0 = performance.now(); for (let i = 0; i < 300; i++) update(1 / 60); const t1 = performance.now();
    for (let i = 0; i < 120; i++) { nB = 0; renderWorld(1 / 60); drawHUD(); drawPanel(); drawToasts(1 / 60) } const t2 = performance.now();
    return { ents: ENTS.length, humans: hu, updMs: ((t1 - t0) / 300).toFixed(3), renderMs: ((t2 - t1) / 120).toFixed(3), wave: G.dir.wave };
  })));
  console.log(JSON.stringify(r));
  await p.screenshot({ path: ROOT + '/test/shots/battle.png' });
  await b.close();
})();
