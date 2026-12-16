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
  // ---- smooth zoom: two-finger pinch (CDP touch points), buttons, keys, wheel ----
  const zs = () => p.evaluate(() => XBT.run(String(() => ({ k: +ZM.k.toFixed(3), hd: ZM.hd, R: ZM.R }))));
  const w2s = (x, y) => p.evaluate(([x, y]) => XBT.run(String((x, y) => { const r = cv.getBoundingClientRect(), ux = (x - r.left) * W / r.width, uy = (y - r.top) * H / r.height; return [s2wx(ux), s2wy(uy)] }), [x, y]), [x, y]);
  await p.evaluate(() => XBT.run(String(() => { SCR = ''; G.tp = 0; G.spd = 1; selectOnly([]); const h = G.heart; centerOn(h.x, h.y + 20); setZoomK(Math.round(ZM.R)) })));
  await p.waitForTimeout(100);
  const cdp = await ctx.newCDPSession(p), z0 = await zs(), pc = [195, 380], tp = d => [{ x: pc[0] - d / 2, y: pc[1], id: 0 }, { x: pc[0] + d / 2, y: pc[1], id: 1 }];
  const wa = await w2s(pc[0], pc[1]);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(100) });
  const ks = []; for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(100 + i * 3) }); await p.waitForTimeout(16); ks.push((await zs()).k) }
  const wb = await w2s(pc[0], pc[1]), frac = ks.filter(k => Math.abs(k - Math.round(k)) > .04).length;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(350);
  const z1 = await zs();
  console.log('pinch: k', z0.k, '->', ks[ks.length - 1], 'fractional mid-pinch', frac + '/' + ks.length, 'anchor drift', Math.hypot(wa[0] - wb[0], wa[1] - wb[1]).toFixed(2), 'settled k', z1.k, z1.hd ? '(HD)' : '(whole)');
  // lift one finger mid-pinch: the other keeps panning, zoom stays put
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(120) });
  for (let i = 1; i <= 5; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(120 - i * 4) }); await p.waitForTimeout(16) }
  const kl = (await zs()).k, c0 = await p.evaluate(() => XBT.run(String(() => [CAM.x, CAM.y])));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [tp(100)[0]] });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: pc[0] + 50, y: pc[1] - i * 8, id: 1 }] }); await p.waitForTimeout(16) }
  const kl2 = (await zs()).k, c1 = await p.evaluate(() => XBT.run(String(() => [CAM.x, CAM.y])));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(350);
  console.log('lift one finger: k', kl, '->', kl2, 'camera y moved', (c1[1] - c0[1]).toFixed(1), 'settled k', (await zs()).k);
  // + button eases (fractional while animating), 1X resets, keys and wheel too
  await p.evaluate(() => XBT.run(String(() => { CAM.vx = CAM.vy = 0; setZoomK(Math.round(ZM.R)) })));
  const zb = (await p.evaluate(() => XBT.btns())).find(x => x.act === 'zin'), zp = await p.evaluate(([x, y]) => XBT.toScreen(x, y), [zb.x + zb.w / 2, zb.y + zb.h / 2]);
  await p.touchscreen.tap(zp[0], zp[1]); await p.waitForTimeout(60); const ka = (await zs()).k; await p.waitForTimeout(300); const kb = (await zs()).k;
  await p.keyboard.press('Equal'); await p.waitForTimeout(300); const kc = (await zs()).k; await p.keyboard.press('Digit0'); await p.waitForTimeout(300); const kd = (await zs()).k;
  const wm = await w2s(120, 300); await p.mouse.move(120, 300); await p.mouse.wheel(0, -120); await p.waitForTimeout(350); const we = await w2s(120, 300), ke = (await zs()).k;
  console.log('+ button: k mid', ka, 'end', kb, '| key + ->', kc, '| key 0 ->', kd, '| wheel at cursor ->', ke, 'cursor drift', Math.hypot(wm[0] - we[0], wm[1] - we[1]).toFixed(2));
  // taps hit the right unit at a fractional HD zoom
  await p.evaluate(() => XBT.run(String(() => { selectOnly([]); const h = G.heart; centerOn(h.x, h.y + 20); setZoomK(ZM.R * 1.63) })));
  await p.waitForTimeout(100);
  const ue = await p.evaluate(() => XBT.run(String(() => { const e = ENTS.find(o => o.type === 'spitter' || o.type === 'skitter'); return [e.id, e.x, e.y - e.r, +ZM.k.toFixed(3)] })));
  const us = await p.evaluate(([x, y]) => XBT.world(x, y), [ue[1], ue[2]]); await p.touchscreen.tap(us[0], us[1]); await p.waitForTimeout(80);
  console.log('tap at fractional k', ue[3], '-> selected the unit:', await p.evaluate(id => XBT.run(String(id => SEL.length === 1 && SEL[0].id === id), [id]), ue[0]));
  await p.evaluate(() => XBT.run(String(() => setZoomK(Math.round(ZM.R)))));
  // desktop + small phone layouts
  for (const [w, h, n] of [[1280, 800, 'desk'], [320, 568, 'se1'], [430, 932, 'max']]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250);
    const v = await p.evaluate(() => XBT.view()); console.log(n, 'W', v.W, 'H', v.H, 'S', v.S, 'btnH', v.L.btnH, 'btn pt', (v.L.btnH * v.S / v.DPR).toFixed(1));
    await p.screenshot({ path: ROOT + '/test/shots/lay_' + n + '.png' });
  }
  console.log('errors:', errs.join(' | ') || 'none');
  await b.close();
})();
