const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  const r = await p.evaluate(() => XBT.run(String(() => {
    const out = [];
    for (const nd of [3, 6, 10, 16]) {
      XBT.start(1, 7, 0); G.dir.hold = 1; G.dir.tm = 9999;
      for (let i = 3; i < nd; i++) { const d = spawn('drone', G.heart.x + rr(-10, 10), G.heart.y + 14); d.st = 'gather'; d.node = nearestNode(d.x, d.y) }
      const b0 = G.stats.bio, g0 = G.bio; const st = {};
      for (let t = 0; t < 120; t += 1 / 30) { update(1 / 30); if (Math.abs(t - 60) < .02) for (const e of ENTS) if (e.type === 'drone') st[e.st] = (st[e.st] || 0) + 1 }
      out.push({ drones: nd, statsBio: Math.round(G.stats.bio - b0), bank: Math.round(G.bio - g0), perDroneMin: Math.round((G.bio - g0) / nd / 2), states: st });
    }
    const n = G.fungus.map(n => [Math.round(dd(n.x, n.y, G.heart.x, G.heart.y) ** .5), Math.round(n.amt)]);
    out.push({ nodes: JSON.stringify(n) });
    return out;
  })));
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
