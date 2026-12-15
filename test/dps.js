const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  const r = await p.evaluate(() => XBT.run(String(() => {
    const out = {};
    const pairs = [['skitter', 'marine'], ['spitter', 'marine'], ['brute', 'marine'], ['queen', 'marine'], ['marine', 'skitter'], ['flamer', 'skitter'], ['flamer', 'spitter'], ['flamer', 'brute'], ['sniper', 'brute'], ['sniper', 'skitter'], ['marine', 'brute'], ['mech', 'skitter'], ['gunship', 'skitter'], ['turret', 'skitter']];
    for (const [a, d] of pairs) {
      XBT.start(1, 5, 0); G.dir.hold = 1; G.dir.tm = 9999; for (const e of ENTS) e.dead = 1; update(1 / 60); G.queen = null; G.heart = null;
      const A = spawn(a, 140, 220), T = spawn(d, 140 + (DEF[a].rng || 4) * .6 + 4, 220); T.hp = T.mhp = 1e6; T.s = Object.assign({}, T.s, { noatk: 1, spd: 0, hp: 1e6, heal: 0 });
      if (a === 'queen') G.queen = A;
      A.ord = 'amove'; A.tx = T.x; A.ty = T.y; A.ptx = NaN; let t = 0; for (; t < 20; t += 1 / 60) { T.x = 140 + (DEF[a].rng || 4) * .6 + 4; T.y = 220; T.vx = T.vy = 0; update(1 / 60) }
      out[a + '>' + d] = Math.round((1e6 - T.hp) / 20 * 10) / 10;
    }
    return out;
  })));
  console.log(JSON.stringify(r, null, 0));
  await b.close();
})();
