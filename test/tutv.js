// The guided first VERTX battle (VTUT, src/09_ui.js) played to the end with real input, plus the NEW GAME side order and
// HOW TO PLAY navigation (src/11_screens.js).
//  run 1  portrait 390x844   touch: every step by tapping the highlighted button or the map
//  run 2  landscape 844x390  keyboard keys where the game has one (T Z U E B R, Enter, Escape), taps for the rest
//  run 3  portrait 320x568   a controller (a fake Gamepad API pad): A on the button the guide focuses, LT+A, the crosshair
// Checks: NEW GAME shows VERTX first (left, selected); HOW TO PLAY opens on the contents, its 3 tabs and every topic list
// open by tap and by key; each guide step completes on its real action; the hive AI waits while the guide runs and wakes
// up after GOT IT; no page errors. Waiting (credits, landing, the purge) uses XBT time steps, the actions never do.
const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium } = require('playwright');
const SHOT = ROOT + '/test/shots/';
let fails = 0;
function ok(c, m) { if (!c) { fails++; console.log('  FAIL', m) } return c }

async function run(name, vw, vh, dpr, mode) {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true });
  if (mode === 'pad') await ctx.addInitScript(() => {
    const bt = []; for (let i = 0; i < 17; i++) bt.push({ pressed: false, value: 0 });
    window.__gp = { id: 'test pad', index: 0, connected: true, mapping: 'standard', buttons: bt, axes: [0, 0, 0, 0], timestamp: 0 };
    Object.defineProperty(Navigator.prototype, 'getGamepads', { value: () => [window.__gp], configurable: true });
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()) });
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(500);
  const R = (f, a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a || []]);
  const view = () => p.evaluate(() => XBT.view());
  const btns = () => p.evaluate(() => XBT.btns());
  const frames = (n) => p.waitForTimeout(n * 40);
  // the button that a tap at its centre reaches (hitBtn takes the last drawn button first)
  const topAt = (bs, x, y) => { for (let i = bs.length - 1; i >= 0; i--) { const q = bs[i]; if (x >= q.x && y >= q.y && x < q.x + q.w && y < q.y + q.h) return q } return null };
  async function find(act, arg) { const bs = await btns(), m = x => x.act === act && (arg === undefined || String(x.arg) === String(arg)); const bt = bs.find(x => m(x) && !(x.fl & 256)) || bs.find(m); return { bt, bs } }
  // scroll a menu with the mouse wheel until the button is on screen and not under the guide box
  async function reveal(act, arg) {
    for (let i = 0; i < 12; i++) {
      const { bt, bs } = await find(act, arg); if (!bt) return null; const v = await view();
      const cx = bt.x + bt.w / 2, cy = bt.y + bt.h / 2, t = topAt(bs, cx, cy);
      if (cy > 4 && cy < v.H - 4 && t === bt) return bt;
      const [sx, sy] = await p.evaluate(([x, y]) => XBT.toScreen(x, y), [v.W / 2, v.H / 2]); await p.mouse.move(sx, sy);
      await p.mouse.wheel(0, cy >= v.H - 4 ? 120 : -120); await frames(3);
    }
    return (await find(act, arg)).bt;
  }
  async function tap(act, arg, opt) {
    const bt = await reveal(act, arg);
    if (!bt) throw new Error(name + ': no button ' + act + ':' + arg + ' have ' + (await btns()).map(x => x.act + ':' + x.arg).join(','));
    if (opt && opt.hl) ok(bt.fl & 2, name + ': ' + act + ':' + arg + ' should be highlighted by the guide');
    const [sx, sy] = await p.evaluate(([x, y]) => XBT.toScreen(x, y), [bt.x + bt.w / 2, bt.y + bt.h / 2]);
    await p.touchscreen.tap(sx, sy); await frames(3);
  }
  async function key(k) { await p.keyboard.press(k); await frames(3) }
  async function pad(i, hold) { await p.evaluate(i => { const b = window.__gp.buttons[i]; b.pressed = true; b.value = 1 }, i); await frames(3); if (hold) return; await p.evaluate(i => { const b = window.__gp.buttons[i]; b.pressed = false; b.value = 0 }, i); await frames(3) }
  async function padUp(i) { await p.evaluate(i => { const b = window.__gp.buttons[i]; b.pressed = false; b.value = 0 }, i); await frames(3) }
  const tut = () => R(() => G ? G.tut : -2);
  // time passes in the battle (the same update() the game loop runs) until a condition holds; returns the seconds
  const simUntil = (cond, max) => R((c, m) => { const f = eval('(' + c + ')'); let t = 0; while (t < m && !f() && !G.over) { update(1 / 30); t += 1 / 30 } return Math.round(t) }, [String(cond), max]);
  async function waitStep(n, what) { for (let i = 0; i < 40; i++) { if (await tut() === n) return true; await frames(2) } return ok(false, name + ': step ' + n + ' (' + what + ') not reached, at ' + await tut()) }
  // press the guide's highlighted button (touch: tap it, keys: its key, pad: A on the focus the guide moved there)
  const KEYS = { 'ship': 'KeyT', 'army': 'KeyZ', 'vclear': 'KeyU', 'hsel:eng': 'KeyE', 'build': 'KeyB', 'horb:strike': 'KeyR', 'back': 'Escape', 'bok': 'Enter', 'clear': 'Escape' };
  async function press(act, arg) {
    let { bt, bs } = await find(act, arg); for (let i = 0; i < 6 && !(bt && (bt.fl & 2)); i++) { await frames(2); ({ bt, bs } = await find(act, arg)) } ok(bt && (bt.fl & 2), name + ': ' + act + ':' + arg + ' should be highlighted by the guide' + (bt && (bt.fl & 2) ? '' : ' (' + bs.filter(x => x.act === act).map(x => x.act + ':' + x.arg + '/' + x.fl).join(' ') + ', guide ' + ')'));
    if (mode === 'pad') { const fk = await p.evaluate(() => XBT.run('()=>PAD.fk')); ok(fk === act + '|' + (arg === undefined ? (bt ? bt.arg : 0) : arg), name + ': pad focus on ' + act + ' (have ' + fk + ')'); await pad(0); return }
    const k = mode === 'keys' && (KEYS[act + ':' + arg] || KEYS[act]); if (k) { await key(k); return }
    await tap(act, arg, { hl: 1 });
  }
  // aim at a world point: touch taps it, the pad centres the camera on it (the left stick pans) and uses the crosshair
  async function worldPoint(wx, wy) { if (mode === 'pad') { await R((x, y) => centerOn(x, y), [wx, wy]); await frames(2); return null } await R((x, y) => centerOn(x, y), [wx, wy]); await frames(2); return p.evaluate(([x, y]) => XBT.world(x, y), [wx, wy]) }
  async function actAt(wx, wy) { const s = await worldPoint(wx, wy); if (mode === 'pad') await pad(0); else { await p.touchscreen.tap(s[0], s[1]); await frames(3) } }
  // empty ground near (x,y): no unit there and no button over it once the camera is centred on it
  const freeGround = (x, y, r) => R((x, y, r, pad) => { const onBtn = (sx, sy) => { for (let i = 0; i < nB; i++) { const b = BTN[i]; if (sx >= b.x - 2 && sy >= b.y - 2 && sx < b.x + b.w + 2 && sy < b.y + b.h + 2) return true } return false };
    for (let k = 0; k < 96; k++) { const a = k * 2.4, d = r + (k >> 3) * 12, wx = clamp(x + Math.cos(a) * d, 40, WW - 40), wy = clamp(y + Math.sin(a) * d, 40, WH - 40);
    if (blockedAt(wx, wy, 1) || blockedAt(wx + 6, wy, 1) || blockedAt(wx - 6, wy, 1)) continue; centerOn(wx, wy); const sx = (wx - CAM.x) * ZM.z, sy = (wy - CAM.y) * ZM.z;
    if (pad ? Math.abs(sx - L.viewR / 2) > 2 || Math.abs(sy - (L.viewT + L.viewB) / 2) > 2 : sx < 8 || sx > L.viewR - 8 || sy < L.viewT + 8 || sy > L.viewB - 8 || onBtn(sx, sy)) continue;
    if (pickAt(wx, wy)) continue; return [Math.round(wx), Math.round(wy)] } return null }, [x, y, r, mode === 'pad']);

  // a unit of this type that a tap (or the crosshair) at its screen spot would pick: [world x, world y] to aim at
  const unitSpot = (type) => R((type, pad) => { const onBtn = (sx, sy) => { for (let i = 0; i < nB; i++) { const b = BTN[i]; if (sx >= b.x - 2 && sy >= b.y - 2 && sx < b.x + b.w + 2 && sy < b.y + b.h + 2) return true } return false };
    for (const e of ENTS) { if (e.dead || e.t !== 1 || e.type !== type || e.sp) continue; for (const oy of [0, -2, -4, 2]) { const wx = e.x, wy = e.y - e.r + oy; centerOn(wx, wy); const sx = (wx - CAM.x) * ZM.z, sy = (wy - CAM.y) * ZM.z;
      if (pad) { const c = padCur(); if (selCand(c[0], c[1]) === e) return [wx, wy]; continue }
      if (sx < 8 || sx > L.viewR - 8 || sy < L.viewT + 8 || sy > L.viewB - 8 || onBtn(sx, sy)) continue;
      if (selCand(sx, sy) === e) return [wx, wy] } } return null }, [type, mode === 'pad']);
  console.log('== ' + name + ' (' + vw + 'x' + vh + ', ' + mode + ')');
  let v = await view(); if (v.SCR === 'ulog') { if (mode === 'pad') await pad(1); else await tap('ulclose'); }
  v = await view(); ok(v.SCR === 'main', name + ': title after the update log, have ' + v.SCR);
  // ---- HOW TO PLAY from the title: contents, tabs, topics, pages, back ----
  if (mode !== 'pad') {
    await tap('help'); let h = await R(() => ({ s: UI.helpS, t: UI.helpT | 0, n: HELPS.map(S => S.p.length), nm: HELPS.map(S => S.nm) }));
    ok(h.s === -1, name + ': help opens on the contents'); ok(h.nm.join() === 'VERTX,XENOBROOD,BOTH SIDES,GLOSSARY', name + ': help sections ' + h.nm.join());
    let bs = await btns(); const tabs = [0, 1, 2].map(i => bs.find(x => x.act === 'hsec' && x.arg === i));
    ok(tabs.every(Boolean) && tabs[0].x < tabs[1].x && tabs[1].x < tabs[2].x, name + ': tabs VERTX, XENOBROOD, BOTH SIDES from the left');
    for (let s = 0; s < 3; s++) {
      if (mode === 'keys') await key('Digit' + (s + 1)); else await tap('hsec', s);
      bs = await btns(); const tp = bs.filter(x => x.act === 'hopen');
      ok((await R(() => UI.helpT)) === s && tp.length === h.n[s], name + ': tab ' + s + ' lists ' + tp.length + '/' + h.n[s] + ' topics');
      const pick = Math.min(2, h.n[s] - 1); await tap('hopen', pick);
      let st = await R(() => [UI.helpS, UI.helpPg]); ok(st[0] === s && st[1] === pick, name + ': topic opens ' + st);
      if (mode === 'keys') await key('ArrowRight'); else await tap('hpg', 1);
      st = await R(() => UI.helpPg); ok(st === pick + 1, name + ': next page ' + st);
      for (let i = 0; i < h.n[s] + 2; i++) await key('ArrowRight');
      st = await R(() => UI.helpPg); ok(st === h.n[s] - 1, name + ': pages stop at the last ' + st);
      await p.screenshot({ path: SHOT + 'tutv_' + name + '_help' + s + '.png' });
      if (mode === 'keys') await key('Escape'); else await tap('back');
      st = await R(() => [UI.helpS, UI.helpT]); ok(st[0] === -1 && st[1] === s, name + ': back returns to the contents of the same tab ' + st);
    }
    if (mode === 'keys') { await key('Digit1'); await key('Enter'); ok((await R(() => [UI.helpS, UI.helpPg]).then(a => a.join())) === '0,0', name + ': Enter opens the first topic'); await key('Escape'); await key('Escape') }
    else await tap('back');
    ok((await view()).SCR === 'main', name + ': help closes to the title');
  }
  // ---- NEW GAME: VERTX first (left) and selected, tutorial on ----
  if (mode === 'pad') { await p.evaluate(() => XBT.act('new')); await frames(3) } else await tap('new');
  for (let i = 0; i < 25 && !(await btns()).some(x => x.act === 'nmode'); i++) await frames(3);// the first frame of a screen can be slow
  { const bs = await btns(), hv = bs.find(x => x.act === 'nmode' && x.arg === 'human'), br = bs.find(x => x.act === 'nmode' && x.arg === 'brood');
    ok(hv && br && hv.x < br.x && Math.abs(hv.y - br.y) < 2, name + ': VERTX left of THE BROOD'); ok(hv && (hv.fl & 4) && !(br.fl & 4), name + ': VERTX selected by default');
    ok(bs.findIndex(x => x.act === 'nmode' && x.arg === 'human') < bs.findIndex(x => x.act === 'nmode' && x.arg === 'brood'), name + ': VERTX listed first') }
  await p.screenshot({ path: SHOT + 'tutv_' + name + '_new.png' });
  if (mode === 'pad') { await p.evaluate(() => { XBT.act('tut', 1); XBT.act('begin') }); await frames(4); await p.evaluate(() => XBT.act('cmpgo')); await frames(6); await p.evaluate(() => XBT.act('cmpskip')) }
  else { await tap('tut', 1); await tap('begin'); await tap('cmpgo'); await frames(6); await tap('cmpskip') }
  await p.waitForFunction(() => { const v = XBT.view(); return v.MODE === 'game' && XBT.run('()=>!G.pre') }, null, { timeout: 60000 });
  await frames(4);
  // a slow first battle frame (> 1.2 s, the canvas warming up in a headless browser) counts as the app going to the background
  // and opens the pause menu (runFrame in 12_main.js); resume it the way a player would
  for (let i = 0; i < 30 && (await view()).SCR !== 'pause'; i++) await frames(2);
  if ((await view()).SCR === 'pause') { console.log('  note: the battle opened paused (slow first frame), resuming'); if (mode === 'pad') await pad(1); else await tap('resume') }
  let s0 = await R(() => ({ pt: G.pt, tut: G.tut, hold: tutHoldAI(), n: VTUT.length }));
  ok(s0.pt === 1 && s0.tut === 0, name + ': a VERTX battle with the guide at step 1 ' + JSON.stringify(s0)); ok(s0.hold, name + ': the hive AI waits during the guide');
  const N = s0.n;
  await p.screenshot({ path: SHOT + 'tutv_' + name + '_0.png' });
  // 0 SHIP
  if (mode === 'pad') await press('ship', 0); else await press('ship', 0);
  await waitStep(1, 'ship opened'); ok((await view()).SCR === 'ship', name + ': ship screen open');
  await frames(2); await p.screenshot({ path: SHOT + 'tutv_' + name + '_1.png' });
  // 1 BUY a raider and a marine
  await press('hbuy', 'raider'); await frames(2); await press('hbuy', 'marine');
  await waitStep(2, 'troops bought');
  // 2 LAUNCH
  await frames(2); await p.screenshot({ path: SHOT + 'tutv_' + name + '_2.png' });
  { const { bt } = await find('hlaunch'); ok(bt && (bt.fl & 2), name + ': LAUNCH highlighted'); const pk = await find('hpick'); ok(pk.bt && (pk.bt.fl & 2), name + ': PICK SPOT highlighted') }
  await press('hlaunch'); await waitStep(3, 'dropship launched');
  // 3 BACK TO BATTLE, wait for the first squad, ARMY
  await press('back'); ok(!(await view()).SCR, name + ': back in the battle');
  await simUntil(() => ENTS.some(e => isArmy(e) && e.t === 1), 60); await frames(3);
  await press('army'); await waitStep(4, 'army selected');
  ok(await R(() => tutHoldAI()), name + ': the hive AI still waits');
  // 4 MOVE: tap empty ground near the squad
  await p.screenshot({ path: SHOT + 'tutv_' + name + '_4.png' });
  { const c = await R(() => { const a = ENTS.filter(e => !e.dead && e.t === 1 && isArmy(e)); let x = 0, y = 0; for (const e of a) { x += e.x; y += e.y } return [x / a.length, y / a.length] });
    const g = await freeGround(c[0], c[1] - 20, 30); await actAt(g[0], g[1]) }
  await waitStep(5, 'move order');
  // 5 GROUPS: hold a troop (touch), LT + A on it (pad), shift-free long press with the mouse in the keys run
  await simUntil(() => false, 8);// they walk there
  { const u0 = await unitSpot('marine'); ok(u0, name + ': a marine to hold'); const u = [0, u0[0], u0[1]];
    if (mode === 'pad') { await worldPoint(u[1], u[2]); await pad(6, 1); await pad(0); await padUp(6) }
    else { const s = await worldPoint(u[1], u[2]); await p.mouse.move(s[0], s[1]); await p.mouse.down(); await p.waitForTimeout(600); await p.mouse.up(); await frames(3) } }
  await waitStep(6, 'group toggle');
  // 6 CLEAR: armed troops selected, CLEAR, then PURGE
  await p.screenshot({ path: SHOT + 'tutv_' + name + '_6.png' });
  for (let i = 0; i < 4 && await tut() === 6; i++) {
    const hl = await R(() => { tutHLC(); return TUTH.l[0] || '' }); const [a, g] = hl.split(':');
    await press(a, g);
  }
  await waitStep(7, 'purge zone placed');
  // 7 HOLD the zone until it burns clean
  const tz = await simUntil(() => G.h.zones.some(z => z.p >= 1), 150); console.log('  zone cleared after', tz, 's');
  await frames(3); await waitStep(8, 'zone cleared');
  // 8 COMMAND POST: ENGNR (when needed), BUILD, CP, PLACE
  await simUntil(() => G.h.cr >= HBLD.hq.cost, 120); await frames(3);
  await p.screenshot({ path: SHOT + 'tutv_' + name + '_8.png' });
  for (let i = 0; i < 6 && await tut() === 8; i++) {
    const hl = await R(() => { tutHLC(); return TUTH.l[0] || '' }); if (!hl) { await frames(3); continue } const [a, g] = hl.split(':');
    await press(a, g);
  }
  await waitStep(9, 'command post placed');
  // 9 SCOUT: select the raider, send it into the fog
  await simUntil(() => !!tutRaid(), 60); await frames(3);
  { const r = await unitSpot('raider');
    if (!r && mode === 'pad') { console.log('  note: the raider is at the map edge, out of the crosshair reach: Y selects the army'); await pad(3) }
    else { ok(r, name + ': a raider to tap'); await actAt(r[0], r[1]) }
    ok(await R(() => !!tutRaid(1)), name + ': raider selected');
    const far = await R(() => { const e = tutRaid(); const h = G.heart && !G.heart.dead ? G.heart : { x: WW / 2, y: WH / 2 }; const dx = h.x - e.x, dy = h.y - e.y, d = Math.hypot(dx, dy) || 1; return [e.x + dx / d * 90, e.y + dy / d * 90] });
    const g = await freeGround(far[0], far[1], 0); await actAt(g[0], g[1]) }
  await waitStep(10, 'raider sent');
  // 10 ORBITAL STRIKE: STRIKE, aim near the own forces (v4.2: too far away FIRE stays grey and the guide points at no button), FIRE
  await simUntil(() => G.h.cr >= HORB.strike.cost && G.h.cd.strike <= 0, 120); await frames(3);
  ok(await R(() => vxOrbLv('strike')) === '', name + ': the guide lends the strike before ship level III');
  for (let i = 0; i < 8 && await tut() === 10; i++) {
    const hl = await R(() => { tutHLC(); return TUTH.l[0] || '' });
    if (!hl) {
      if (await R(() => UI.strike === 1 && !UI.sok)) { const c = await R(() => { const e = ENTS.find(e => !e.dead && e.t === 1 && isArmy(e) && !e.sp) || ENTS.find(e => !e.dead && e.type === 'hq'); return [e.x, e.y] }); const g = await freeGround(c[0], c[1], 20); await actAt(g[0], g[1]) }
      await frames(3); continue }
    const [a, g] = hl.split(':'); await press(a, g);
  }
  await waitStep(11, 'strike fired');
  await p.screenshot({ path: SHOT + 'tutv_' + name + '_11.png' });
  // 11 GOT IT
  await press('tutok');
  const fin = await R(() => ({ tut: G.tut, hold: tutHoldAI(), vxHold: G.vxHold | 0, over: G.over, t: Math.round(G.stats.time) }));
  ok(fin.tut === -1 && !fin.hold && !fin.vxHold, name + ': guide closed and the hive AI wakes up ' + JSON.stringify(fin));
  ok(N === 12, name + ': 12 guide steps');
  // the hive acts again: its AI runs (the brood lays and morphs) after GOT IT
  const ai = await R(() => { let n0 = 0; for (const e of ENTS) if (!e.dead && e.t === 0) n0++; const b0 = G.bio; for (let i = 0; i < 30 * 40; i++) update(1 / 30); let n1 = 0; for (const e of ENTS) if (!e.dead && e.t === 0) n1++; return { n0, n1, b0: Math.round(b0), b1: Math.round(G.bio) } });
  ok(ai.n1 !== ai.n0 || ai.b1 !== ai.b0, name + ': the hive acts after the guide ' + JSON.stringify(ai));
  // in battle, HOW TO PLAY opens on the side you play
  if (mode !== 'pad') { await tap('menu'); await tap('help'); ok((await R(() => [UI.helpS, UI.helpT]).then(a => a.join())) === '-1,0', name + ': in a VERTX battle help opens on the VERTX tab'); await p.screenshot({ path: SHOT + 'tutv_' + name + '_help_game.png' }); await tap('back'); await tap('resume') }
  const ge = await p.evaluate(() => XBT.err());
  ok(!errs.length && !ge, name + ': no errors ' + errs.join(' | ') + ' ' + (ge || ''));
  console.log('  ' + name + ' done, battle time ' + fin.t + ' s');
  await b.close();
}

(async () => {
  const only = process.argv[2];
  const R = [['portrait', 390, 844, 3, 'touch'], ['landscape', 844, 390, 3, 'keys'], ['pad', 320, 568, 2, 'pad']];
  for (const r of R) if (!only || only === r[0]) { try { await run(...r) } catch (e) { fails++; console.log('  FAIL', r[0], e.message.split('\n')[0]) } }
  console.log(fails ? 'tutv: ' + fails + ' FAILED' : 'tutv: all passed');
  process.exit(fails ? 1 : 0);
})();
