// World view (design 2.13): VIEW one of your worlds from the universe map. A read-only copy of the world (its saved base, or
// what the planner would build there: PROJECTED), alive on screen but frozen for the game; pan, zoom, inspect, tabs; BACK
// leaves the universe exactly as it was (the save bytes do not change, nothing autosaves). Enemy worlds: the INTEL card,
// only what the player's side saw there. Brood and VERTX universes, touch, keys and a controller, 20 visits in a row,
// portrait and landscape at DPR 2 and 3. Screenshots go to test/shots/wview_*.png.
// Run: python3 build.py && node test/wview.js   (exit code 1 on any failed check)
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
  let p;
  const R = (f, ...a) => p.evaluate(([f, a]) => XBT.run(f, a), [String(f), a]);
  const scr = () => R(() => SCR);
  const mode = () => R(() => MODE);
  const wait = ms => p.waitForTimeout(ms);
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
  async function btn(act, arg) { const bs = await p.evaluate(() => XBT.btns()); return bs.filter(x => x.act === act && (arg === undefined || x.arg === arg) && !(x.fl & 256)).pop() || null; }
  async function waitBtn(act, arg, ms) { const t0 = Date.now(); while (Date.now() - t0 < (ms || 6000)) { if (await btn(act, arg)) return true; await wait(100); } return false; }
  async function tapWorld(i) {
    for (let k = 0; k < 8; k++) { await tap('cmpsel', i, { inv: 1, w: 90 }); if ((await R(() => CMP.sel)) === i) { await wait(500); return true; } await wait(250); }
    return false;
  }
  async function toBattle() {
    if ((await scr()) === 'carry') await tap('cmpcgo');
    if ((await scr()) === 'launch') await tap('cmpskip', undefined, { inv: 1 });
    for (let k = 0; k < 40 && (await mode()) !== 'game'; k++) await wait(100);
    await R(() => { if (G.pre) { while (G.pre) preRun(1e9); MODE = 'game'; SCR = ''; } });
    return R(() => MODE === 'game' && G && G.cmp ? JSON.parse(JSON.stringify(G.cmp)) : null);
  }
  async function endBattle(won) {
    await R((won) => {
      if (G.fr && G.fr.ph === 'fort' && typeof frontFortDone === 'function') frontFortDone(0);
      if (G.fr && G.fr.met) for (let k = 0; k < 200 && G.fr.met.ph !== 'done'; k++) frontTick(.25);
      for (let k = 0; k < 90; k++) update(1 / 30); // a few seconds of battle: the fog and the sightings run
      const broodWins = (G.pt === 0) === !!won;
      if (broodWins) G.msDead = 1; else { G.heart.hp = 0; G.heart.dead = 1; G.queen.dead = 1; G.qT = -1; }
      update(1 / 30); G.overT = 0;
    }, won);
    ok(await waitBtn('endcont', undefined, 5000), 'battle end screen shows CONTINUE');
    await tap('endcont'); await wait(250);
  }
  async function rollOk() { if ((await scr()) !== 'roll') return false; await tap('cmprollok', 0); await wait(150); if ((await scr()) === 'roll') await tap('cmprollok', 0); await wait(150); return true; }
  // the slot bytes, and counters on every save path (a write would show here)
  const bytes = () => R(() => [sGet('xb1'), sGet('xb2'), sGet('xb3'), sGet('xbA')].map(s => s || '').join('\n#\n'));
  // what a visit built: buildings where they stand, units by type (units mill, so not their positions)
  // a point on the heart that pickAt gives to the heart: inside its pick circle, clear of every other pick circle
  const spotDef = () => R(() => { window.heartSpot = () => { const h = G.heart, cx = h.x, cy = h.y - h.r * .6 - h.z, rr = h.r + 3; let best = [cx, cy], bv = -1e9;
    for (const f of [0, .3, .55, .8]) for (let a = 0; a < (f ? 16 : 1); a++) { const x = cx + Math.cos(a * TAU / 16) * rr * f, y = cy + Math.sin(a * TAU / 16) * rr * f; let m = 1e9;
      for (const e of ENTS) { if (e === h || e.dead || e.hid || e.gone || e.sp) continue; const ey = e.y - (e.d.bld ? e.r * .6 : e.r) - e.z, er = e.d.bld ? e.r + 3 : Math.max(8, e.r + 5); m = Math.min(m, Math.hypot(x - e.x, y - ey) - er); }
      if (m >= 6) return [x, y]; if (m > bv) { bv = m; best = [x, y]; } }
    return best; }; });
  const sigDef = () => R(() => { window.wvSig = () => ENTS.filter(e => !e.dead && e.d.bld).map(e => e.type + Math.round(e.x) + ',' + Math.round(e.y)).join() + '|' + ENTS.filter(e => !e.dead && !e.d.bld).map(e => e.type).sort().join(); });
  const spy = () => R(() => { if (window._spy) return; window._spy = { w: [], as: 0, cp: 0, us: 0 }; const S = window._spy;
    const o1 = sSet; sSet = function (k) { S.w.push(k); return o1.apply(this, arguments); };
    const o2 = autosave; autosave = function () { S.as++; return o2.apply(this, arguments); };
    const o3 = checkpoint; checkpoint = function () { S.cp++; return o3.apply(this, arguments); };
    const o4 = uniSave; uniSave = function () { S.us++; return o4.apply(this, arguments); }; });
  const spyGet = () => R(() => { const S = window._spy; return { w: S.w.slice(), as: S.as, cp: S.cp, us: S.us }; });
  const spyClr = () => R(() => { const S = window._spy; S.w.length = 0; S.as = S.cp = S.us = 0; });
  const uniState = () => R(() => JSON.stringify({ sel: CMP.sel, mode: CMP.mode, src: CMP.src, turn: CMP.u.turn, tn: CMP.u.tn, st: CMP.u.st, pend: CMP.u.pend, u: CMP.u }));
  const mapMid = () => R(() => { const o = WV.lay; return XBT.toScreen(o.mx1 / 2, (o.tb + o.my1) / 2); });
  // every button inside the screen, the tabs side by side, nothing on top of the top bar buttons
  const fit = () => R(() => { const bs = BTN.slice(0, nB).filter(b => !(b.fl & 256)), out = bs.filter(b => b.x < 0 || b.y < 0 || b.x + b.w > W || b.y + b.h > H).map(b => b.act + ':' + b.arg);
    const ov = []; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], c = bs[j]; if (a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h) ov.push(a.act + '/' + c.act); }
    const lab = bs.filter(b => b.act.indexOf('wv') === 0).filter(b => { const l = ({ wvtab: WVTABS[b.arg] })[b.act]; return l && tw(l) > b.w - 4; }).map(b => b.act + ':' + b.arg);
    return { W, H, out, ov, lab, n: bs.length }; });

  // ================= 1. BROOD universe: the opener on O-187 won, O-187 keeps a saved base =================
  p = await open(320, 568, 2);
  await tap('new'); await tap('nmode', 'brood'); await tap('diff', 1); await tap('tut', 0); await tap('slot', 1); await tap('begin');
  if (await btn('cyes')) await tap('cyes');
  await wait(200); await tap('cmpgo'); await wait(200);
  let c = await toBattle(); ok(c && c.pi === 0 && c.hold === 0, 'opener on O-187');
  await endBattle(1);
  if ((await scr()) === 'tree') { const soil = await R(() => CTREE[0].findIndex(n => n.k === 'soil')); await tap('cmptn', soil); await tap('cmptake'); }
  ok((await scr()) === 'sysmap', 'on the universe map after the opener');
  let r = await R(() => { const p0 = CMP.u.planets[0]; return { base: !!(p0.base && p0.base.s === 0), nb: p0.base ? p0.base.b.length : 0, wi: p0.wi || null }; });
  ok(r.base, 'O-187 has a brood base snapshot (' + r.nb + ' buildings)');
  ok(r.wi && r.wi.s === 0 && typeof r.wi.u === 'object', 'the battle end recorded what the brood saw there (p.wi ' + JSON.stringify(r.wi) + ')');
  // a seed world grown 12 minutes (never fought on) and an enemy VERTX world, saved before the checks start
  const own = await R(() => cmpOwnList(CMP.u, 0));
  const ej = await R(() => { const u = CMP.u, j = cmpFree(u)[0], q = u.planets[j]; q.owner = 'vertx'; q.cq = 1; q.tier = 'o'; q.tm = 3; q.gm = 4;
    q.base = { s: 1, b: [['pylon', 100, 100]], u: { walker: 9 }, x: null }; u.planets[cmpOwnList(u, 0)[1]].gm = 12; uniSave(); return j; });
  await tapWorld(0);
  await spy(); await sigDef(); await spotDef(); const B0 = await bytes(), U0 = await uniState(); await spyClr();
  // ----- the VIEW button on your world -----
  let vb = await btn('wvview'); ok(vb && !(vb.fl & 1), 'your world: the main button is VIEW');
  await p.screenshot({ path: SHOT + 'wview_map_p.png' });
  await tap('wvview'); await wait(300);
  r = await R(() => ({ MODE, SCR, wv: G.wv, bot: G.bot, pt: G.pt, proj: WV.proj, ms: WV.ms, b: ENTS.filter(e => !e.dead && e.t === 0 && e.d.bld && e.type !== 'heart').length,
    nb: CMP.u.planets[0].base.b.filter(it => DEF[it[0]] && it[0] !== 'heart').length, heart: !!(G.heart && !G.heart.dead), cmp: G.cmp, t: G.t, time: G.stats.time, bio: G.bio, hp: ENTS.map(e => e.hp).join() }));
  ok(r.MODE === 'view' && r.SCR === 'wview' && r.wv === 1 && r.bot === 2 && r.pt === 0 && r.cmp === null, 'VIEW opens the world view (a throwaway copy: bot 2, no campaign battle)');
  ok(r.proj === 0 && r.heart && r.b === r.nb, 'it shows the saved base: the heart and ' + r.b + '/' + r.nb + ' buildings');
  ok(r.ms < 1000, 'entering took ' + r.ms + ' ms');
  await p.screenshot({ path: SHOT + 'wview_brood_p.png' });
  // ----- alive but frozen -----
  const a0 = await R(() => ENTS.filter(e => !e.dead && !e.d.bld).map(e => [e.id, Math.round(e.x * 10), Math.round(e.y * 10)]));
  await wait(2500);
  const a1 = await R(() => ({ pos: ENTS.filter(e => !e.dead && !e.d.bld).map(e => [e.id, Math.round(e.x * 10), Math.round(e.y * 10)]), t: G.t, time: G.stats.time, bio: G.bio, hp: ENTS.map(e => e.hp).join() }));
  const moved = a1.pos.filter(q => { const o = a0.find(z => z[0] === q[0]); return o && (o[1] !== q[1] || o[2] !== q[2]); }).length;
  ok(a1.t > r.t + 1.5 && moved > 0, 'the world is alive: animation time runs (' + a1.t.toFixed(1) + ' s), ' + moved + ' units milled around');
  ok(a1.time === r.time && a1.bio === r.bio && a1.hp === r.hp, 'the game state is frozen (no battle time, economy or damage)');
  // ----- pan: touch drag, keys, wheel; zoom: pinch, wheel, keys -----
  const cdp = await p.context().newCDPSession(p);
  const mm = await mapMid();
  let cam0 = await R(() => [CAM.x, CAM.y]);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: mm[0], y: mm[1], id: 0 }] });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: mm[0] - i * 6, y: mm[1] - i * 8, id: 0 }] }); await wait(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(300);
  let cam1 = await R(() => [CAM.x, CAM.y, WV.sel ? 1 : 0]);
  ok(cam1[0] > cam0[0] + 5 && cam1[1] > cam0[1] + 5 && !cam1[2], 'touch drag pans the map (no tap on the way)');
  let k0 = await R(() => ZM.k);
  const tp = d => [{ x: mm[0] - d / 2, y: mm[1], id: 0 }, { x: mm[0] + d / 2, y: mm[1], id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(60) });
  for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(60 + i * 10) }); await wait(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(400);
  let k1 = await R(() => ZM.k);
  ok(k1 > k0, 'pinch zooms in (' + k0 + ' -> ' + k1 + ')');
  await R(() => zoomReset()); await wait(300); k0 = await R(() => uxZoomTarget());
  await p.mouse.move(mm[0], mm[1]); await p.mouse.wheel(0, -120); await wait(300);
  k1 = await R(() => uxZoomTarget()); ok(k1 > k0, 'mouse wheel zooms (' + k0 + ' -> ' + k1 + ')');
  await p.keyboard.press('Minus'); await wait(300); const k2 = await R(() => uxZoomTarget()); ok(k2 < k1, 'key - zooms out');
  cam0 = await R(() => [CAM.x, CAM.y]);
  await p.keyboard.down('ArrowRight'); await wait(350); await p.keyboard.up('ArrowRight'); await p.keyboard.down('KeyS'); await wait(350); await p.keyboard.up('KeyS');
  cam1 = await R(() => [CAM.x, CAM.y]); ok(cam1[0] > cam0[0] + 5 && cam1[1] > cam0[1] + 5, 'arrow keys and WASD pan');
  // ----- tap to inspect -----
  // the world is alive: drones mill over the heart, and a tap picks a unit before a building. Tap a spot on the heart
  // that no unit's pick circle covers (pickAt's own circles, a few pixels to spare); once more if one walked onto it.
  await R(() => { const h = G.heart; centerOn(h.x, h.y); zoomReset(); }); await wait(300);
  let tries = 0;
  for (; tries < 2; tries++) {
    const hs = await R(() => { const s = heartSpot(); return XBT.world(s[0], s[1]); });
    await p.touchscreen.tap(hs[0], hs[1]); await wait(200);
    r = await R(() => ({ sel: WV.sel && WV.sel.type, info: UI.info === WV.sel, d: WV.sel ? wvDesc(WV.sel.type) : '' }));
    if (r.sel === 'heart') break;
    await R(() => { WV.sel = null; UI.info = null; });
  }
  ok(r.sel === 'heart' && r.info && /HIVE HEART/.test(r.d), 'tap the heart: its card (' + r.d.slice(0, 40) + '...)' + (tries ? ' (a drone walked onto the first spot)' : ''));
  ok(!!(await btn('wvx')), 'the card has a close button');
  await p.screenshot({ path: SHOT + 'wview_inspect_p.png' });
  r = await R(() => { const t = {}; for (const e of ENTS) if (!e.dead && !t[e.type]) t[e.type] = wvDesc(e.type) ? 1 : 0; return t; });
  ok(Object.keys(r).every(k => r[k]), 'every type on the world has a description: ' + JSON.stringify(r));
  await tap('wvx'); ok(!(await R(() => WV.sel)), 'X closes the card');
  // ----- tabs, HIDE -----
  for (let t = 1; t < 4; t++) { await tap('wvtab', t); ok((await R(() => WV.tab)) === t, 'tab ' + t + ' (' + ['BASE', 'ARMY', 'WORLD', 'THREAT'][t] + ')'); await p.screenshot({ path: SHOT + 'wview_tab' + t + '_p.png' }); }
  r = await R(() => ({ th: WV.o.th.length, thH: WV.o.thH.map(x => x[0]).join(' | '), lv: WV.o.lv.map(x => x[0]).join(' | ') }));
  ok(r.th === 1 && /MOTHERSHIP/.test(r.thH), 'THREAT: the VERTX world and the motherships (' + r.thH + ')');
  ok(/QUEEN LEVEL \d/.test(r.lv), 'WORLD: queen level and upgrades (' + r.lv + ')');
  await tap('wvhide'); r = await R(() => [WV.hide, L.viewB, H]); ok(r[0] === 1 && r[1] === r[2], 'HIDE gives the whole screen to the map');
  await tap('wvhide'); ok((await R(() => WV.hide)) === 0, 'INFO brings the panel back');
  // ----- BACK: the universe exactly as it was -----
  await tap('wvback'); await wait(200);
  r = await R(() => ({ MODE, SCR, G: G ? (G.wv ? 'view' : 'other') : null, ents: ENTS.length }));
  ok(r.MODE === 'title' && r.SCR === 'sysmap' && r.G !== 'view', 'BACK returns to the universe map (' + JSON.stringify(r) + ')');
  ok((await uniState()) === U0, 'the universe in memory is unchanged (selection, turn, pending, worlds)');
  ok((await bytes()) === B0, 'the saves are byte-for-byte the same');
  let S = await spyGet(); ok(!S.w.length && !S.as && !S.cp && !S.us, 'nothing was saved: ' + JSON.stringify(S));
  // ----- keys V / Enter / Escape / Backspace -----
  await p.keyboard.press('KeyV'); await wait(150); ok((await mode()) === 'view', 'key V opens the view');
  await R(() => bgPause()); ok((await mode()) === 'view', 'going to the background does not leave or save');
  await p.keyboard.press('Escape'); await wait(150); ok((await scr()) === 'sysmap' && (await mode()) === 'title', 'Escape goes back');
  await p.keyboard.press('Enter'); await wait(150); ok((await mode()) === 'view', 'Enter on your world opens the view');
  await p.keyboard.press('Digit3'); ok((await R(() => WV.tab)) === 2, 'key 3 picks the WORLD tab');
  await p.keyboard.press('Backspace'); await wait(150); ok((await scr()) === 'sysmap', 'Backspace goes back');
  // ----- the controller: X on the map, sticks, A, B; the D-pad focus comes back to VIEW -----
  await R(() => { const bt = []; for (let i = 0; i < 17; i++) bt.push({ pressed: false, value: 0 }); window._gp = { connected: true, buttons: bt, axes: [0, 0, 0, 0] }; window._og = navigator.getGamepads; navigator.getGamepads = () => [window._gp]; });
  const press = async i => { await R(i => { _gp.buttons[i].pressed = true; }, i); await wait(120); await R(i => { _gp.buttons[i].pressed = false; }, i); await wait(120); };
  await wait(100); await press(2); ok((await mode()) === 'view', 'controller X on your world opens the view');
  cam0 = await R(() => [CAM.x, CAM.y, ZM.k]); await R(() => { _gp.axes[0] = 1; _gp.axes[3] = -1; }); await wait(350); await R(() => { _gp.axes[0] = 0; _gp.axes[3] = 0; }); await wait(400);
  cam1 = await R(() => [CAM.x, CAM.y, ZM.k]); ok(cam1[0] > cam0[0] + 5 && cam1[2] > cam0[2], 'left stick pans, right stick zooms');
  let asel = null;
  for (let k = 0; k < 2 && asel !== 'heart'; k++) {
    await R(() => { WV.sel = null; UI.info = null; const s = heartSpot(); centerOn(s[0], s[1]); }); await wait(100); await press(0);
    asel = await R(() => WV.sel && WV.sel.type);
  }
  ok(asel === 'heart', 'A inspects what is under the cross');
  await press(2); ok((await R(() => WV.tab)) === 1 && !(await R(() => WV.sel)), 'X steps to the next tab');
  await p.screenshot({ path: SHOT + 'wview_pad_p.png' });
  await press(1); ok((await scr()) === 'sysmap' && (await mode()) === 'title', 'B goes back');
  await R(() => { PAD.fk = ''; });
  for (let k = 0; k < 14 && (await R(() => PAD.fk)) !== 'wvview|0'; k++) await press(k < 7 ? 13 : 15);
  ok((await R(() => PAD.fk)) === 'wvview|0', 'the D-pad reaches VIEW');
  await press(0); ok((await mode()) === 'view', 'A on VIEW opens it');
  await press(1); r = await R(() => [MODE, SCR, PAD.fk]); ok(r.join() === 'title,sysmap,wvview|0', 'B goes back with the focus on VIEW again (' + r.join() + ')');
  await R(() => { navigator.getGamepads = window._og; UI.pad = 0; PAD.fk = ''; });
  // ----- 20 visits in a row: no errors, no growth -----
  await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage');
  const heap0 = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  const sig = [], ents = [], ms = []; const e0 = errs.length;
  for (let k = 0; k < 20; k++) {
    await R(() => doAct('wvview')); await wait(50);
    const v = await R(() => ({ m: MODE, n: ENTS.length, ms: WV.ms, sig: wvSig() }));
    sig.push(v.sig); ms.push(v.ms);
    await R(() => doAct('wvback')); await wait(30); ents.push(await R(() => ENTS.length));
  }
  await cdp.send('HeapProfiler.collectGarbage'); const heap1 = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  ok(errs.length === e0, '20 visits without errors');
  ok(sig.every(s => s === sig[0]) && ents.every(n => n === 0), 'every visit builds the same world; nothing stays behind after BACK');
  ok(heap1 - heap0 < 6e6, 'memory after 20 visits: ' + Math.round(heap0 / 1e6) + ' -> ' + Math.round(heap1 / 1e6) + ' MB');
  console.log('  enter ms: ' + ms.join(' '));
  ok(Math.max(...ms) < 1000, 'every entry under 1 s (max ' + Math.max(...ms) + ' ms)');
  ok((await bytes()) === B0 && (await uniState()) === U0, 'still the same saves and universe after all that');
  S = await spyGet(); ok(!S.w.length && !S.as && !S.cp && !S.us, 'still nothing saved: ' + JSON.stringify(S));
  // ----- a world never fought on: PROJECTED -----
  ok(await tapWorld(own[1]), 'select the seed world (12 min, no base)');
  await tap('wvview'); await wait(200);
  r = await R(() => ({ proj: WV.proj, b: ENTS.filter(e => !e.dead && e.t === 0 && e.d.bld).length, tmin: WV.o.tmin, sig: wvSig() }));
  ok(r.proj === 1 && r.tmin === 12 && r.b > 2, 'PROJECTED: the planner built ' + r.b + ' buildings for ' + r.tmin + ' min');
  await p.screenshot({ path: SHOT + 'wview_proj_p.png' });
  await tap('wvback'); await tap('wvview'); await wait(150);
  ok((await R(() => wvSig())) === r.sig, 'the projection is the same every time');
  await tap('wvback');
  // ----- an enemy world: the INTEL card, only what you saw -----
  ok(await tapWorld(ej), 'select the VERTX world'); await p.screenshot({ path: SHOT + 'wview_map_enemy_p.png' });
  ok(!(await btn('wvview')) && !!(await btn('cmpatk')), 'an enemy world has no VIEW (ATTACK stays the main button)');
  await tap('wvintel'); ok((await scr()) === 'wvintel', 'the INTEL tag opens the card');
  r = await R(j => wvIntel(j), ej); ok(r.wi === 0 && !r.b.length && !r.u.length, 'never fought there: NO INTEL (its base snapshot stays hidden)');
  await p.screenshot({ path: SHOT + 'wview_intel0_p.png' });
  await tap('wvback'); ok((await scr()) === 'sysmap', 'BACK closes the card');
  await p.keyboard.press('KeyV'); ok((await scr()) === 'wvintel', 'key V on an enemy world opens INTEL'); await p.keyboard.press('Escape'); ok((await scr()) === 'sysmap', 'Escape closes it');
  ok((await bytes()) === B0, 'the saves are still the same');
  S = await spyGet(); ok(!S.w.length && !S.as && !S.cp && !S.us, 'still nothing saved: ' + JSON.stringify(S));
  await R(j => { CMP.u.planets[j].wi = { s: 0, tn: 3, bn: 4, b: { turret: 2, hq: 1 }, u: { marine: 5, sniper: 1 } }; CMP.u.planets[j].base.s = 1; }, ej);
  r = await R(j => wvIntel(j), ej);
  ok(r.wi === 1 && r.tn === 3 && JSON.stringify(r.b) === '[["turret",2],["hq",1]]' && JSON.stringify(r.u) === '[["marine",5],["sniper",1]]' && !JSON.stringify(r).includes('pylon') && !JSON.stringify(r).includes('walker'), 'INTEL lists what you saw, nothing from the enemy base: ' + JSON.stringify(r));
  await R(() => { SCR = 'wvintel'; }); await wait(200); await p.screenshot({ path: SHOT + 'wview_intel_p.png' });
  r = await fit(); ok(!r.out.length && !r.ov.length, 'INTEL card fits 320x568: ' + JSON.stringify(r));
  await R(() => { SCR = 'sysmap'; });
  // ----- portrait and landscape fit, DPR 2 and 3 (the same universe loaded from its slot) -----
  await R(() => uniSave()); const slot1 = await R(() => sGet('xb1'));
  for (const [w, h, d] of [[320, 568, 2], [320, 568, 3], [568, 320, 2], [568, 320, 3], [390, 844, 3]]) {
    p = await open(w, h, d);
    await R(s => { sSet('xb1', s); startLoaded('xb1'); }, slot1); await wait(300);
    await tapWorld(0); await R(() => { if (CMP.u.turn !== CMP.u.side) CMP.u.turn = CMP.u.side; }); await wait(150);
    const nm = w + 'x' + h + '_' + d;
    r = await fit(); ok(!r.out.length && !!(await btn('wvview')), 'map with VIEW fits ' + nm + ': ' + JSON.stringify(r.out));
    await p.screenshot({ path: SHOT + 'wview_map_' + nm + '.png' });
    await tap('wvview'); await wait(400);
    r = await fit(); ok((await mode()) === 'view' && !r.out.length && !r.ov.length && !r.lab.length, 'view fits ' + nm + ': ' + JSON.stringify(r));
    r = await R(() => { const o = WV.lay; return { mapH: o.my1 - o.tb, mapW: o.mx1, H, W }; }); ok(r.mapH > r.H * .4 && r.mapW > r.W * .55, 'the map keeps most of the screen ' + JSON.stringify(r));
    await p.screenshot({ path: SHOT + 'wview_' + nm + '.png' });
    await tap('wvtab', 3); await p.screenshot({ path: SHOT + 'wview_threat_' + nm + '.png' });
    await tap('wvback');
    await tapWorld(ej); await p.screenshot({ path: SHOT + 'wview_map_enemy_' + nm + '.png' }); await tap('wvintel'); await wait(150); r = await fit(); ok(!r.out.length && !r.ov.length, 'INTEL fits ' + nm);
    await p.screenshot({ path: SHOT + 'wview_intel_' + nm + '.png' }); await tap('wvback');
    await p.context().close();
  }

  // ================= 2. VERTX universe: the opener won, O-187 is the VERTX Dreadcrown =================
  p = await open(568, 320, 2);
  await tap('new'); await tap('nmode', 'human'); await tap('diff', 1); await tap('slot', 2); await tap('begin'); if (await btn('cyes')) await tap('cyes');
  await wait(200); await tap('cmpgo'); c = await toBattle(); ok(c && c.att === 1 && c.hold === 0, 'VERTX opener: attack O-187');
  await endBattle(1); await rollOk();
  if ((await scr()) === 'tree') { const bi = await R(() => CTREE[1].findIndex(n => n.k === 'bonus')); await tap('cmptn', bi); await tap('cmptake'); }
  ok((await scr()) === 'sysmap', 'on the map');
  r = await R(() => { const u = CMP.u, p0 = u.planets[0]; return { dc: u.dc[1], s: p0.base && p0.base.s, wi: p0.wi || null }; });
  ok(r.dc === 0 && r.s === 1, 'O-187 is the VERTX Dreadcrown with a VERTX base');
  ok(r.wi && r.wi.s === 1, 'the VERTX player saw: ' + JSON.stringify(r.wi));
  // a VERTX world never fought on, 15 minutes: the planner builds posts and turrets there
  const vj = await R(() => { const u = CMP.u, j = cmpFree(u)[0], q = u.planets[j]; q.owner = 'vertx'; q.cq = 1; q.tier = 'r'; q.tm = 8; q.gm = 7; uniSave(); return j; });
  await tapWorld(0); await spy(); const B1 = await bytes(), U1 = await uniState(); await spyClr();
  await tap('wvview'); await wait(300);
  r = await R(() => ({ MODE, pt: G.pt, vxOn: G.vxOn, cit: ENTS.filter(e => !e.dead && e.type === 'citadel').length, home: WV.o.home, sp: WV.o.sp, b: WV.o.b, u: WV.o.u, th: WV.o.th.map(t => t.nm + ':' + t.t + ':' + t.n),  thH: WV.o.thH[0][0] }));
  ok(r.MODE === 'view' && r.pt === 1 && r.vxOn === 1, 'VERTX world view (the VERTX side on the planet)');
  ok(r.home === 1 && r.cit === 1 && /CITADEL|COMMANDER/.test(r.sp), 'the Dreadcrown: the Command Citadel stands (' + r.sp + ')');
  ok(/METEORS/.test(r.thH) && r.th.length === (await R(() => cmpOwnList(CMP.u, 0).length)), 'THREAT: every brood world that can send meteors (' + r.th.join(' ') + ')');
  console.log('  VERTX base: ' + JSON.stringify(r.b) + ' units ' + JSON.stringify(r.u));
  await p.screenshot({ path: SHOT + 'wview_vertx_l.png' });
  await tap('wvtab', 2); await p.screenshot({ path: SHOT + 'wview_vertx_world_l.png' });
  await tap('wvtab', 3); await p.screenshot({ path: SHOT + 'wview_vertx_threat_l.png' });
  await p.keyboard.press('Escape'); await wait(150);
  ok((await bytes()) === B1 && (await uniState()) === U1 && (await scr()) === 'sysmap', 'VERTX: back on the map, the saves and the universe unchanged');
  ok(await tapWorld(vj), 'select the projected VERTX world');
  const B2 = await bytes(), U2 = await uniState();
  await tap('wvview'); await wait(300);
  r = await R(() => ({ proj: WV.proj, b: WV.o.b.map(x => x.join(':')).join(' '), tur: ENTS.filter(e => !e.dead && e.type === 'turret').length, a: ENTS.filter(e => !e.dead && e.type === 'turret').map(e => e.tgt ? Math.atan2(e.tgt.y - e.y, e.tgt.x - e.x).toFixed(2) : 'x').join() }));
  ok(r.proj === 1 && /hq/.test(r.b) && r.tur > 0, 'PROJECTED VERTX world: ' + r.b);
  await wait(800);
  const a2 = await R(() => ENTS.filter(e => !e.dead && e.type === 'turret').map(e => e.tgt ? Math.atan2(e.tgt.y - e.y, e.tgt.x - e.x).toFixed(2) : 'x').join());
  ok(a2 !== r.a && !a2.includes('x'), 'the turrets sweep their guns');
  await R(() => { const t = ENTS.find(e => !e.dead && e.type === 'hq'); centerOn(t.x, t.y); }); await wait(200);
  await p.screenshot({ path: SHOT + 'wview_vertx_proj_l.png' });
  await tap('wvback');
  { const u1 = await uniState(), b1 = await bytes(); let d = ''; if (u1 !== U2) { let i = 0; while (i < u1.length && u1[i] === U2[i]) i++; d = U2.slice(Math.max(0, i - 80), i + 80) + ' ||| ' + u1.slice(Math.max(0, i - 80), i + 80); }
    ok(b1 === B2 && u1 === U2, 'VERTX: the saves and the universe are unchanged ' + d); }
  S = await spyGet(); ok(!S.w.length && !S.as && !S.cp && !S.us, 'VERTX: nothing was saved: ' + JSON.stringify(S));
  await p.context().close();

  // ================= 3. what INTEL records is only what the player's side saw =================
  p = await open(390, 844, 2);
  r = await R(() => {
    XBT.start(1, 99, 0); G.vxHold = 1; G.cmp = { uid: 'x', pi: 0 }; const h = G.heart;
    const near = spawn('marine', h.x + 25, h.y + 10), far = spawn('sniper', 12, 12), tn = spawn('turret', h.x - 30, h.y + 5), tf = spawn('turret', WW - 14, WH - 14);
    for (const e of [near, far, tn, tf]) { e.ord = 'hold'; e.prog = 1; e.hp = e.mhp = 1e6; }
    for (let k = 0; k < 120; k++) update(1 / 30);
    const fakeU = { side: 0, tn: 7, bn: 9 }, fakeP = {}; wvIntelEnd(fakeU, fakeP);
    const out = { wi: fakeP.wi, sawNear: fogVisE(0, near), sawFar: fogVisE(0, far), farAlive: !far.dead };
    G.cmp = null; MODE = 'title'; SCR = 'main'; return out;
  });
  ok(r.sawNear && !r.sawFar && r.farAlive, 'setup: one marine and one turret in sight of the hive, a sniper and a turret far off in the fog');
  ok(r.wi && r.wi.s === 0 && r.wi.tn === 7 && r.wi.u.marine === 1 && !r.wi.u.sniper && r.wi.b.turret === 1, 'p.wi has only what the brood saw: ' + JSON.stringify(r.wi));
  await p.context().close();

  if (errs.length) console.log(errs.join('\n'));
  ok(!errs.length, 'no page errors');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
