// v4.1 universe map: the LOG button opens the update log at 4 screen sizes and ESC comes back; W A S D pick a world
// like the arrows and L opens the log. Reuses the campaign4 helpers (new brood universe, the opener decided at once).
// Run: python3 build.py && node test/maplog.js   (exit code 1 on any failed check)
const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium } = require('playwright');
const SHOT = ROOT + '/test/shots/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  async function open(w, h, dpr) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr || 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(400);
    await p.evaluate(() => XBT.run(String(() => { OPT.seenV = UL_VERSION; SCR = 'main'; })));
    await p.waitForTimeout(100);
    return p;
  }
  let p = await open(393, 852, 2);
  const R = (f, ...a) => p.evaluate(([f, a]) => XBT.run(f, a), [String(f), a]);
  const scr = () => R(() => SCR);
  const wait = ms => p.waitForTimeout(ms);
  // tap the topmost visible button with that action (and arg); opt.inv: also invisible ones
  async function tap(act, arg, opt) {
    opt = opt || {}; await wait(60);
    const bs = await p.evaluate(() => XBT.btns());
    const m = bs.filter(x => x.act === act && (arg === undefined || x.arg === arg) && (opt.inv || !(x.fl & 256)));
    const bt = m.pop();
    if (!bt) throw new Error('no button ' + act + ' ' + arg + ' on ' + (await scr()) + ' have: ' + bs.filter(x => !(x.fl & 256)).map(x => x.act + ':' + x.arg).join(','));
    if ((bt.fl & 1) && !opt.dis) throw new Error('button ' + act + ' ' + arg + ' is disabled');
    const [sx, sy] = await p.evaluate(([x, y]) => XBT.toScreen(x, y), [bt.x + bt.w / 2, bt.y + bt.h / 2]);
    await p.touchscreen.tap(sx, sy); await wait(opt.w || 130);
    return bt;
  }
  async function btn(act, arg) { const bs = await p.evaluate(() => XBT.btns()); return bs.filter(x => x.act === act && (arg === undefined || x.arg === arg)).pop() || null; }
  async function waitBtn(act, arg, ms) { const t0 = Date.now(); while (Date.now() - t0 < (ms || 6000)) { if (await btn(act, arg)) return true; await wait(100); } return false; }
  // select a world on the map by tapping it (worlds orbit: retry until the tap lands on it)
  async function tapWorld(i) {
    for (let k = 0; k < 8; k++) { await tap('cmpsel', i, { inv: 1, w: 90 }); if ((await R(() => CMP.sel)) === i) return true; await wait(250); }
    return false;
  }
  // the launch animation -> the battle (VERTX: the head start pre-sim is run at once)
  async function toBattle() {
    if ((await scr()) === 'carry') await tap('cmpcgo');
    if ((await scr()) === 'launch') await tap('cmpskip', undefined, { inv: 1 });
    for (let k = 0; k < 40 && (await R(() => MODE)) !== 'game'; k++) await wait(100);
    await R(() => { if (G.pre) { while (G.pre) preRun(1e9); MODE = 'game'; SCR = ''; } });
    return R(() => MODE === 'game' && G && G.cmp ? JSON.parse(JSON.stringify(G.cmp)) : null);
  }
  // decide the running battle: won = the player wins; died = {team:1} kills that side's special unit at its Dreadcrown
  async function endBattle(won, died) {
    await R((won, died) => {
      if (G.fr && G.fr.ph === 'fort' && typeof frontFortDone === 'function') frontFortDone(0); // FORTIFY: START first (time is frozen)
      if (G.fr && G.fr.met) for (let k = 0; k < 200 && G.fr.met.ph !== 'done'; k++) frontTick(.25); // meteors land first
      if (died) G.cmp.died = died;
      const broodWins = (G.pt === 0) === !!won;
      if (broodWins) G.msDead = 1; else { G.heart.hp = 0; G.heart.dead = 1; G.queen.dead = 1; G.qT = -1; }
      update(1 / 30); G.overT = 0;
    }, won, died || null);
    ok(await waitBtn('endcont', undefined, 5000), 'battle end screen shows CONTINUE');
    await tap('endcont'); await wait(250);
  }
  await tap('new'); await tap('nmode', 'brood'); await tap('diff', 1); await tap('tut', 0); await tap('slot', 1); await tap('begin');
  if (await btn('cyes')) await tap('cyes');
  await wait(200); await tap('cmpgo'); await wait(200); await toBattle(); await endBattle(1);
  if ((await scr()) === 'tree') { const soil = await R(() => CTREE[0].findIndex(n => n.k === 'soil')); await tap('cmptn', soil); await tap('cmptake'); await wait(300); }
  if ((await scr()) === 'roll') await rollOk();
  console.log('screen ' + (await scr()));
  { const s0 = await R(() => CMP.sel); await p.keyboard.press('KeyD'); await wait(150); const s1 = await R(() => CMP.sel); await p.keyboard.press('KeyA'); await wait(150); const s2 = await R(() => CMP.sel);
    ok(s1 !== s0 && s2 === s0, 'D picks the next world, A goes back (' + s0 + ' ' + s1 + ' ' + s2 + ')');
    await p.keyboard.press('KeyL'); await wait(200); ok((await scr()) === 'ulog', 'L opens the update log on the map'); await p.keyboard.press('Escape'); await wait(200); ok((await scr()) === 'sysmap', 'ESC back to the map'); }
  for (const [w, h] of [[320, 568], [568, 320], [393, 852], [1280, 800]]) {
    await p.setViewportSize({ width: w, height: h }); await wait(300);
    const lb = await btn('ulog'); ok(!!lb, 'LOG button on the map at ' + w + 'x' + h);
    await p.screenshot({ path: SHOT + 'maplog_map_' + w + 'x' + h + '.png' });
    await tap('ulog'); await wait(250); ok((await scr()) === 'ulog', 'log opens from the map ' + w + 'x' + h);
    await p.screenshot({ path: SHOT + 'maplog_log_' + w + 'x' + h + '.png' });
    await p.keyboard.press('Escape'); await wait(250); ok((await scr()) === 'sysmap', 'ESC goes back to the map');
  }
  // the controller: the first D-pad press lands on the map's own actions, not the LOG corner; LOG is still in reach going up
  { const r = await R(() => { PAD.fk = ''; padMove([0, 1]); const first = PAD.fk; const path = [first];
      for (let k = 0; k < 8 && PAD.fk !== 'ulog|0'; k++) { padMove([0, -1]); path.push(PAD.fk) } return { first, path, end: PAD.fk } });
    ok(!/^ulog/.test(r.first) && r.end === 'ulog|0', 'D-pad: the first press skips LOG, up reaches it (' + r.path.join(' > ') + ')'); }
  console.log(errs.length ? 'ERRS ' + errs.join(' | ') : 'no page errors'); await b.close(); process.exit(fails ? 1 : 0);
})();
