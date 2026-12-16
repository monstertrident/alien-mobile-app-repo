const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
const SHOT = ROOT + '/test/shots/';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  await p.evaluate(() => XBT.start(1, 11, 1));
  const focus = () => p.evaluate(() => XBT.run(String(() => { let x = 0, y = 0, n = 0; for (const e of ENTS) if (!e.dead && e.t === 1 && !e.d.bld && e.type !== 'mother') { x += e.x; y += e.y; n++ } if (n) centerOn(x / n, y / n); return n })));
  // 1: VERTX has landed and the fight is on
  for (let i = 0; i < 400; i++) { const s = await p.evaluate(() => XBT.sim(2, 1 / 30)); if (s.vxOn && s.humans >= 10 && s.kills + s.lost > 0) break; if (s.over) break }
  await focus(); await p.waitForTimeout(700); await focus(); await p.waitForTimeout(250);
  await p.screenshot({ path: SHOT + 'v_fight.png' });
  // 2: the mothership space view (VERTX SHIP screen)
  await p.evaluate(() => XBT.startH(1, 11, 0)); await p.evaluate(() => XBT.act('ship')); await p.waitForTimeout(500);
  await p.screenshot({ path: SHOT + 'v_ship.png' }); await p.evaluate(() => XBT.act('back'));
  // 3: battle lost (VERTX player: the mothership dies)
  await p.evaluate(() => XBT.run(String(() => { killE(G.ms, null) })));
  await p.waitForTimeout(3600); await p.screenshot({ path: SHOT + 'v_over.png' });
  // 4: battle won (brood player: the mothership dies)
  await p.evaluate(() => XBT.run(String(() => { XBT.start(1, 12, 0); vxArrive(); killE(G.ms, null) })));
  await p.waitForTimeout(3600); await p.screenshot({ path: SHOT + 'v_victory.png' });
  console.log('errors:', errs.join('\n') || 'none');
  await b.close();
})();
