const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
const SHOT = ROOT + '/test/shots/';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  await p.evaluate(() => XBT.start(1, 11, 1));
  const focus = () => p.evaluate(() => XBT.run(String(() => { let x = 0, y = 0, n = 0; for (const e of ENTS) if (!e.dead && e.t === 1 && !e.d.bld && e.type !== 'mother') { x += e.x; y += e.y; n++ } if (n) centerOn(x / n, y / n); return n })));
  // 1: wave 6 invasion
  for (let i = 0; i < 400; i++) { const s = await p.evaluate(() => XBT.sim(1, 1 / 30)); if (s.wave >= 6 && s.ph === 'active' && s.humans >= 10) break }
  await focus(); await p.waitForTimeout(700); await focus(); await p.waitForTimeout(250);
  await p.screenshot({ path: SHOT + 'v_wave.png' });
  // 2: summary screen
  await p.evaluate(() => XBT.run(String(() => { G.bot = 0 })));
  for (let i = 0; i < 300; i++) { const s = await p.evaluate(() => XBT.state()); if (s.mode === 'summary') break; await p.evaluate(() => XBT.run(String(() => { for (let k = 0; k < 30; k++) { if (MODE !== 'game') break; update(1 / 30); botTick(1 / 30) } }))) }
  await p.waitForTimeout(1500); await p.screenshot({ path: SHOT + 'v_summary.png' });
  // 3: mothership
  await p.evaluate(() => XBT.run(String(() => { MODE = 'game'; SCR = ''; G.bot = 1 })));
  for (let i = 0; i < 900; i++) { const s = await p.evaluate(() => XBT.sim(2, 1 / 30)); if (s.wave >= 20 && s.ph === 'active') break; if (s.over) break }
  await p.evaluate(() => XBT.sim(14, 1 / 30));
  await p.evaluate(() => XBT.run(String(() => { const m = ENTS.find(e => e.type === 'mother'); if (m) centerOn(m.x, m.y - m.z + 30) })));
  await p.waitForTimeout(600); await p.screenshot({ path: SHOT + 'v_mother.png' });
  // 4: game over
  await p.evaluate(() => XBT.run(String(() => { G.bot = 0; MODE = 'game'; SCR = ''; killE(G.queen, null) })));
  await p.waitForTimeout(3600); await p.screenshot({ path: SHOT + 'v_over.png' });
  // 5: victory
  await p.evaluate(() => XBT.run(String(() => { G.over = 0; victory() })));
  await p.waitForTimeout(1500); await p.screenshot({ path: SHOT + 'v_victory.png' });
  console.log('errors:', errs.join('\n') || 'none');
  await b.close();
})();
