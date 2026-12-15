const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  await p.evaluate(() => XBT.start(1, 77, 0));
  // give the hive 6 skitters + 2 larvae
  await p.evaluate(() => XBT.run(String(() => { G.dir.hold = 1; G.bio = 500; const h = G.heart; for (let i = 0; i < 6; i++) spawn('skitter', h.x - 20 + i * 6, h.y + 30); for (let i = 0; i < 2; i++) spawn('larva', h.x + 15, h.y + 10 + i * 4); centerOn(h.x, h.y + 20) })));
  await p.waitForTimeout(100);
  const sel = () => p.evaluate(() => XBT.run(String(() => SEL.map(e => e.type).join(','))));
  const scr = (x, y) => p.evaluate(([x, y]) => XBT.world(x, y), [x, y]);
  const hp = await p.evaluate(() => XBT.run(String(() => [G.heart.x, G.heart.y])));
  // box select: hold, then drag (mouse pointer)
  const a = await scr(hp[0] - 30, hp[1] + 22), c = await scr(hp[0] + 20, hp[1] + 38);
  await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.waitForTimeout(420); await p.mouse.move(c[0], c[1], { steps: 6 }); await p.mouse.up();
  console.log('box select ->', await sel());
  // drag pan
  const cam0 = await p.evaluate(() => XBT.run(String(() => [CAM.x, CAM.y])));
  await p.mouse.move(200, 400); await p.mouse.down(); await p.mouse.move(150, 300, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(300);
  const cam1 = await p.evaluate(() => XBT.run(String(() => [CAM.x, CAM.y])));
  console.log('pan moved camera', cam0.map(Math.round), '->', cam1.map(Math.round));
  // long-press a caste button to toggle auto-morph
  await p.evaluate(() => XBT.act('larva')); await p.waitForTimeout(80);
  const bt = (await p.evaluate(() => XBT.btns())).find(x => x.act === 'morph' && x.arg === 'skitter');
  const bp = await p.evaluate(([x, y]) => XBT.toScreen(x, y), [bt.x + bt.w / 2, bt.y + bt.h / 2]);
  await p.mouse.move(bp[0], bp[1]); await p.mouse.down(); await p.waitForTimeout(650); await p.mouse.up();
  console.log('auto-morph after long press ->', await p.evaluate(() => XBT.run(String(() => G.autoM))), ' larvae left untouched:', await p.evaluate(() => XBT.run(String(() => ENTS.filter(e => e.type === 'larva' && !e.dead).length))));
  // keyboard
  await p.keyboard.press('KeyE'); const eggs = await p.evaluate(() => XBT.run(String(() => ENTS.filter(e => e.type === 'egg').length)));
  await p.keyboard.press('Digit3'); const spd = await p.evaluate(() => XBT.run(String(() => G.spd)));
  await p.keyboard.press('Space'); const sc = await p.evaluate(() => XBT.view().SCR);
  await p.keyboard.press('Escape'); const sc2 = await p.evaluate(() => XBT.view().SCR);
  console.log('keys: E eggs=' + eggs + ' 3->spd ' + spd + ' space->' + sc + ' esc->"' + sc2 + '"');
  // desktop + small phone layouts
  for (const [w, h, n] of [[1280, 800, 'desk'], [320, 568, 'se1'], [430, 932, 'max']]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250);
    const v = await p.evaluate(() => XBT.view()); console.log(n, 'W', v.W, 'H', v.H, 'S', v.S, 'btnH', v.L.btnH, 'btn pt', (v.L.btnH * v.S / v.DPR).toFixed(1));
    await p.screenshot({ path: ROOT + '/test/shots/lay_' + n + '.png' });
  }
  console.log('errors:', errs.join(' | ') || 'none');
  await b.close();
})();
