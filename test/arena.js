const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  const tests = JSON.parse(process.argv[2]);
  for (const t of tests) {
    const r = await p.evaluate(([src, args]) => XBT.run(src, args), [String((A, Hh, lv, muts) => {
      const res = { win: 0, aL: 0, hL: 0, t: 0 }; const N = 6;
      for (let k = 0; k < N; k++) {
        XBT.start(1, 100 + k, 0); G.dir.hold = 1; G.dir.tm = 9999; G.lv = lv || 1; G.mut = muts || {}; recalcEff();
        for (const e of ENTS) e.dead = 1; update(1 / 60); G.queen = null; G.heart = null;
        const al = [], hu = [];
        for (const [ty, n] of Object.entries(A)) for (let i = 0; i < n; i++) { const e = spawn(ty, 120 + (i % 6) * 6, 300 + Math.floor(i / 6) * 6); al.push(e) }
        for (const [ty, n] of Object.entries(Hh)) for (let i = 0; i < n; i++) { const e = spawn(ty, 130 + (i % 5) * 7, 190 + Math.floor(i / 5) * 7); hu.push(e) }
        for (const e of al) { e.ord = 'amove'; e.tx = 140; e.ty = 190; e.ptx = NaN }
        for (const e of hu) { e.ord = 'amove'; e.tx = 140; e.ty = 300; e.ptx = NaN }
        let t = 0; for (; t < 90; t += 1 / 30) { update(1 / 30); if (!al.some(e => !e.dead) || !hu.some(e => !e.dead)) break }
        const aa = al.filter(e => !e.dead).length, hh = hu.filter(e => !e.dead).length;
        if (aa > 0 && hh === 0) res.win++; res.aL += al.length - aa; res.hL += hu.length - hh; res.t += t;
      }
      res.aL /= N; res.hL /= N; res.t = Math.round(res.t / N); return res;
    }), [t.a, t.h, t.lv, t.m]]);
    console.log(JSON.stringify(t.a), 'vs', JSON.stringify(t.h), '=>', JSON.stringify(r));
  }
  await b.close();
})();
