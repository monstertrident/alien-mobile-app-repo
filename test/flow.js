const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
const SHOT = ROOT + '/test/shots/';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto('file://' + ROOT + '/xenobrood.html');
  await p.waitForTimeout(500);
  async function tapBtn(act, arg, opt) {
    const bs = await p.evaluate(() => XBT.btns());
    const bt = bs.find(x => x.act === act && (arg === undefined || x.arg === arg));
    if (!bt) { throw new Error('no button ' + act + ' ' + arg + ' have: ' + bs.map(x => x.act + ':' + x.arg).join(',')); }
    const [sx, sy] = await p.evaluate(([x, y]) => XBT.toScreen(x, y), [bt.x + bt.w / 2, bt.y + bt.h / 2]);
    if (opt && opt.hold) { await p.mouse.move(sx, sy); await p.mouse.down(); await p.waitForTimeout(opt.hold); await p.mouse.up(); }
    else await p.touchscreen.tap(sx, sy);
    await p.waitForTimeout(120);
  }
  async function tapWorld(wx, wy) { const [sx, sy] = await p.evaluate(([x, y]) => XBT.world(x, y), [wx, wy]); await p.touchscreen.tap(sx, sy); await p.waitForTimeout(120); }
  const st = () => p.evaluate(() => XBT.state());
  // first launch: the update log opens over the title; page through it, close it, reopen it from the title button
  const v0 = await p.evaluate(() => XBT.view()); console.log('first launch screen', v0.SCR);
  if (v0.SCR === 'ulog') {
    await p.screenshot({ path: SHOT + 'ulog.png' });
    await tapBtn('ulpg', 1); await tapBtn('ulpg', 1); await tapBtn('ulclose');
    await tapBtn('ulog'); await p.keyboard.press('Escape'); await p.waitForTimeout(120);
    console.log('update log closed ->', (await p.evaluate(() => XBT.view())).SCR, 'seen', await p.evaluate(() => XBT.run(String(() => OPT.seenV))));
  }
  await tapBtn('new'); await p.screenshot({ path: SHOT + 'new.png' });
  await tapBtn('nmode', 'brood'); await tapBtn('diff', 1); await tapBtn('tut', 1); await tapBtn('begin');
  // NEW GAME creates a universe: the seedstone intro, then the launch animation (tap to skip), then the battle on O-187
  console.log('universe', JSON.stringify(await p.evaluate(() => XBT.run(String(() => ({ scr: SCR, sys: CMP.u.sys, worlds: CMP.u.planets.length, slot: CMP.u.slot }))))));
  await p.screenshot({ path: SHOT + 'intro.png' });
  await tapBtn('cmpgo'); await p.waitForTimeout(300); await tapBtn('cmpskip'); await p.waitForTimeout(700);
  console.log('after begin', JSON.stringify(await st()));
  await tapBtn('egg');
  console.log('egg tapped', (await st()).brood);
  await p.evaluate(() => XBT.sim(15, 1 / 60));// eggs hatch in 9.6 s x 0.65-1.5
  console.log('after hatch', (await st()).brood);
  await tapBtn('larva'); await tapBtn('morph', 'drone');
  console.log('morph', (await st()).brood, 'tut', await p.evaluate(() => 0));
  await p.screenshot({ path: SHOT + 'tut.png' });
  // lay more and make skitters
  for (let i = 0; i < 4; i++) { await p.evaluate(() => { XBT.act('egg'); XBT.sim(2, 1 / 60) }); }
  await p.evaluate(() => XBT.sim(15, 1 / 60));
  await tapBtn('larva'); for (let i = 0; i < 4; i++) await tapBtn('morph', 'skitter');
  await p.evaluate(() => XBT.sim(8, 1 / 60));
  console.log('skitters', (await st()).brood);
  await tapBtn('army'); const s1 = await st(); console.log('army sel');
  await tapWorld(150, 200);
  await p.waitForTimeout(300);
  await p.screenshot({ path: SHOT + 'army.png' });
  // drone build menu
  await tapBtn('drone'); await tapBtn('build'); await p.screenshot({ path: SHOT + 'buildmenu.png' });
  await p.evaluate(() => { XBT.sim(1, 1/60) });
  await tapBtn('bx');
  // pause + save + options
  await tapBtn('menu'); await p.screenshot({ path: SHOT + 'pause.png' });
  await tapBtn('save'); await tapBtn('opts'); await p.screenshot({ path: SHOT + 'options.png' });
  await tapBtn('opt', 'crt'); await tapBtn('opt', 'crt'); await tapBtn('back'); await tapBtn('help'); await p.screenshot({ path: SHOT + 'help0.png' });
  // HOW TO PLAY opens on its contents (the side you play is picked): open the first topic, page on, back to the contents, back
  await tapBtn('hopen', 0); await p.screenshot({ path: SHOT + 'help1.png' });
  await tapBtn('hpg', 1); await tapBtn('hpg', 1); await p.screenshot({ path: SHOT + 'help3.png' });
  console.log('help', JSON.stringify(await p.evaluate(() => XBT.run(String(() => ({ sec: HELPS[UI.helpS].nm, pg: UI.helpPg + 1, of: HELPS[UI.helpS].p.length }))))));
  await tapBtn('back'); await tapBtn('back');
  await tapBtn('resume');
  const before = await st();
  // reload
  await p.reload(); await p.waitForTimeout(500);
  console.log('after reload screen', (await p.evaluate(() => XBT.view())).SCR, '(update log only shows once)');
  await p.screenshot({ path: SHOT + 'title2.png' });
  await tapBtn('cont');
  const after = await st();
  console.log('before', JSON.stringify({ t: before.t, bio: before.bio, brood: before.brood }));
  console.log('after ', JSON.stringify({ t: after.t, bio: after.bio, brood: after.brood }));
  await p.waitForTimeout(400);
  await p.screenshot({ path: SHOT + 'resumed.png' });
  // evolve screen
  await p.evaluate(() => { XBT.act('evolve') }); await p.waitForTimeout(100);
  await tapBtn('evsel', 'skitter:0'); await p.screenshot({ path: SHOT + 'evolve.png' }); await tapBtn('back');
  // load screen
  await tapBtn('menu'); await tapBtn('quit'); await tapBtn('load'); await p.screenshot({ path: SHOT + 'load.png' });
  await tapBtn('exp', 'xb1'); await p.waitForTimeout(100); await p.screenshot({ path: SHOT + 'export.png' });
  const code = await p.evaluate(() => document.getElementById('dlgX').value);
  console.log('export code len', code.length, code.slice(0, 30));
  await p.click('#dlgB');
  await tapBtn('import'); await p.fill('#dlgX', code); await p.click('#dlgC');
  console.log('slot3 meta after import', await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('xb3')).meta } catch (e) { return String(e) } }));
  await p.screenshot({ path: SHOT + 'load2.png' });
  console.log('errors:', errs.length ? errs.join('\n') : 'none', 'game err:', await p.evaluate(() => XBT.err()));
  await b.close();
})();
