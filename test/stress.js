const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  const r = await p.evaluate(() => XBT.run(String(() => {
    XBT.start(1, 11, 0); G.dir.hold = 1; G.dir.tm = 9999; G.lv = 6; recalcEff();
    const h = G.heart, al = ['skitter', 'spitter', 'brute', 'flyer'], hu = ['marine', 'flamer', 'sniper', 'medic', 'mech', 'gunship'];
    for (let i = 0; i < 110; i++) { const e = spawn(al[i % 4], h.x + rr(-40, 40), h.y + rr(10, 50)); e.ord = 'amove'; e.tx = h.x; e.ty = h.y - 70; e.ptx = NaN }
    for (let i = 0; i < 70; i++) { const e = spawn(hu[i % 6], h.x + rr(-50, 50), h.y - rr(60, 110)); e.wave = 1; e.ord = 'amove'; e.tx = h.x; e.ty = h.y; e.ptx = NaN }
    centerOn(h.x, h.y - 30);
    const res = [];
    for (let k = 0; k < 4; k++) {
      let n = 0; for (const e of ENTS) if (!e.dead) n++;
      const t0 = performance.now(); for (let i = 0; i < 60; i++) update(1 / 60); const t1 = performance.now();
      for (let i = 0; i < 30; i++) { nB = 0; renderWorld(1 / 60); drawHUD(); drawPanel(); drawToasts(1 / 60) } const t2 = performance.now();
      res.push({ alive: n, updMs: +((t1 - t0) / 60).toFixed(3), renderMs: +((t2 - t1) / 30).toFixed(3) });
    }
    return res;
  })));
  console.log(JSON.stringify(r));
  await p.waitForTimeout(100);
  await p.screenshot({ path: ROOT + '/test/shots/battle.png' });
  await b.close();
})();
