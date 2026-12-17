// KEYBINDS (v4.1): W A S D pan the camera for both sides (battle, underhive, sky view, world view) and no action is on
// them by default; OPTIONS > KEYBINDS (also in the pause menu) rebinds every battle key: pick an action, press a key; a key
// another action uses swaps the two; Esc cancels, the arrows are refused; RESET DEFAULTS asks first; the keys persist
// across a reload (options 'xbO') and old options load the defaults; How to Play, hints, the sell toast, the hover tag and
// the guide show the live key; the screen fits 320x568 and 568x320 at DPR 2 and 3 (nothing overlaps or leaves the screen)
// and works by keyboard alone, by touch (tap, drag scroll), mouse wheel and a controller (D-pad, A, B, right stick); the
// update log opens from the pause menu and the options and goes back to them.
// usage: node test/keybinds.js   (exit 1 on a failed check or a page error)
const ROOT = require('path').resolve(__dirname, '..');
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++ };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  let p, ctx;
  async function open(w, h, dpr, keep) {
    if (ctx && !keep) await ctx.close();
    ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr || 2, hasTouch: true, isMobile: true });
    p = await ctx.newPage();
    p.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
    // a fake controller the test drives (navigator.getGamepads)
    await p.addInitScript(() => { const pad = { connected: true, id: 'test pad', buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] };
      window.__pad = pad; window.__padOn = false; Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => window.__padOn ? [pad] : [] }) });
    await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
    await R(() => { bgPause = function () { }; OPT.seenV = UL_VERSION });
  }
  const R = (f, ...a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a]);
  const wait = ms => p.waitForTimeout(ms);
  const btns = () => p.evaluate(() => XBT.btns());
  const btn = async (act, arg) => (await btns()).find(x => x.act === act && (arg === undefined || String(x.arg) === String(arg)) && !(x.fl & 256));
  const scr = (x, y) => p.evaluate(([x, y]) => XBT.toScreen(x, y), [x, y]);
  async function tap(act, arg) { const t = await btn(act, arg); if (!t) return false; const s = await scr(t.x + t.w / 2, t.y + t.h / 2); await p.touchscreen.tap(s[0], s[1]); await wait(120); return true }
  const key = async c => { await p.keyboard.press(c); await wait(70) };
  const hold = async (c, ms) => { await p.keyboard.down(c); await wait(ms); await p.keyboard.up(c); await wait(40) };
  const pad = async (...bs) => { await R(() => { window.__padOn = true });
    await R(bs => { for (const i of bs) { window.__pad.buttons[i].pressed = true; window.__pad.buttons[i].value = 1 } }, bs); await wait(90);
    await R(bs => { for (const i of bs) { window.__pad.buttons[i].pressed = false; window.__pad.buttons[i].value = 0 } }, bs); await wait(90) };
  const padOff = () => R(() => { window.__padOn = false; for (const x of window.__pad.buttons) { x.pressed = false; x.value = 0 } window.__pad.axes = [0, 0, 0, 0]; PAD.fk = '' });
  // no two actions that can run together share a key
  const clashes = () => R(() => { const l = []; for (const a of KBA) for (const o of KBA) if (a.id < o.id && KB.k[a.id] && KB.k[a.id] === KB.k[o.id] && kbClash(a.id, o.id)) l.push(a.id + '/' + o.id + '=' + KB.k[a.id]); return l });
  // text drawn in one frame (txt0), for checks on what the player reads
  const frameText = () => R(() => { const o0 = txt0, l = []; txt0 = function (s) { l.push(String(s)); return o0.apply(this, arguments) }; try { nB = 0; tick(0) } finally { txt0 = o0 } return l });

  await open(320, 568, 2);
  // ================= 1. defaults: W A S D pan, no action on them, no clashes =================
  let r = await R(() => ({ wasd: KBA.filter(o => /^Key[WASD]$/.test(KB.k[o.id])).map(o => o.id + '=' + KB.k[o.id]), n: KBA.length, opt: OPT.kb }));
  ok(r.wasd.sort().join() === 'pand=KeyS,panl=KeyA,panr=KeyD,panu=KeyW', 'by default only the camera pans are on W A S D (' + r.wasd.join(' ') + ')');
  ok(r.opt === null && r.n > 40, 'fresh options: every one of ' + r.n + ' actions on its default key');
  r = await clashes(); ok(!r.length, 'no two actions share a key by default' + (r.length ? ': ' + r.join(' ') : ''));
  r = await R(() => ({ dem: KB.k.demol, al: KB.k.autolay, dr: KB.k.drone, ovg: KB.k.ovg, wrot: KB.k.wrot }));
  ok(r.dem === 'KeyO' && r.al === 'KeyI' && r.dr === 'KeyC' && r.ovg === 'KeyO' && r.wrot === 'KeyO', 'moved off W A S D: VERTX DEMOLISH on O, BROOD AUTO-LAY on I, DRONES on C (' + JSON.stringify(r) + ')');

  // ================= 2. W A S D pan the camera, both sides, also the underhive and the sky view =================
  for (const side of [0, 1]) {
    await R(side => { Math.random = mulberry32(31 + side); if (side) XBT.startH(1, 31, 0); else XBT.start(1, 32, 0); G.vxHold = 1; G.tp = 1; SCR = ''; UI.banner = null; selectOnly([]); centerOn(WW / 2, WH / 2) }, side); await wait(150);
    const nm = side ? 'VERTX' : 'brood', mv = {};
    for (const [k, ax, sg] of [['KeyD', 'x', 1], ['KeyA', 'x', -1], ['KeyS', 'y', 1], ['KeyW', 'y', -1]]) {
      const c0 = await R(() => [CAM.x, CAM.y]); await hold(k, 260); const c1 = await R(() => [CAM.x, CAM.y]);
      const d = (c1[ax === 'x' ? 0 : 1] - c0[ax === 'x' ? 0 : 1]) * sg; mv[k] = Math.round(d);
    }
    ok(Object.values(mv).every(d => d > 8), nm + ': W A S D pan the camera up, left, down, right (' + JSON.stringify(mv) + ')');
    r = await R(() => ({ menu: UI.menu, sel: SEL.length, scr: SCR, auto: G.brAuto | 0, drone: 0 }));
    ok(!r.menu && !r.sel && !r.scr && !r.auto, nm + ': and nothing else happens (' + JSON.stringify(r) + ')');
  }
  // the underhive view pans the same way (brood)
  await R(() => { Math.random = mulberry32(110); XBT.start(1, 110, 0); G.vxHold = 1; G.tp = 1; SCR = ''; G.lv = Math.max(G.lv, 3); G.bio = 5000; if (!ugOn()) { ugFound(1); ugFoundDone(1) } selectOnly([]); if (!ugIsView()) ugToggleView() }); await wait(150);
  r = await R(() => [CAM.x, ugIsView()]); await hold('KeyA', 200); await hold('KeyD', 450); let r2 = await R(() => CAM.x);
  ok(r[1] && r2 > r[0] + 5, 'underhive view: A / D pan (' + Math.round(r[0]) + ' -> ' + Math.round(r2) + ')');
  // the sky view (VERTX with a mothership)
  await R(() => { Math.random = mulberry32(33); XBT.startH(1, 33, 0); G.vxHold = 1; G.tp = 1; SCR = ''; selectOnly([]) }); await wait(100);
  await key('KeyK'); r = await R(() => ({ scr: SCR, ox: SKYC.ox }));
  if (r.scr === 'sky') {
    await hold('KeyD', 260); r2 = await R(() => ({ ox: SKYC.ox, scr: SCR }));
    ok(r2.ox > r.ox + 3 && r2.scr === 'sky', 'sky view: D pans it (' + Math.round(r.ox) + ' -> ' + Math.round(r2.ox) + ')');
    await key('KeyK'); ok((await R(() => SCR)) === '', 'sky view: the SKY key goes back');
  } else ok(false, 'key K opens the sky view (' + r.scr + ')');
  // CMD / CTRL shortcuts are not game keys, and a lost focus lets go of held keys (macOS sends no keyup under CMD)
  r = await R(() => { UI.menu = ''; SEL.length = 0; onKey({ code: 'KeyB', type: 'keydown', metaKey: true, preventDefault() { } }); const m1 = UI.menu;
    onKey({ code: 'KeyD', type: 'keydown', preventDefault() { } }); const h1 = KEYS.KeyD; window.dispatchEvent(new Event('blur')); return { m1, h1, h2: KEYS.KeyD } });
  ok(r.m1 === '' && r.h1 === 1 && !r.h2, 'CMD+B is left to the browser, a lost focus clears held keys (' + JSON.stringify(r) + ')');
  // VERTX O: rotates a wall while one is placed, does nothing while another building is placed, else aims DEMOLISH
  r = await R(() => { const k = (c, cx) => { onKey({ code: c, type: 'keydown', preventDefault() { } }); onKey({ code: c, type: 'keyup', preventDefault() { } }) };
    G.h.cr = 5000; G.h.tech = 4; const e = spawn('engineer', CAM.x, CAM.y); selectOnly([e]); UI.menu = ''; UI.place = 'turret'; k('KeyO'); const o = { pl: UI.place, m: UI.menu };
    UI.place = 'fence'; const w0 = UI.wo | 0; k('KeyO'); o.rot = (UI.wo | 0) !== w0; o.pl2 = UI.place; UI.place = ''; UI.menu = ''; k('KeyO'); o.m2 = UI.menu; UI.menu = ''; selectOnly([]); return o });
  ok(r.pl === 'turret' && !r.m && r.rot && r.pl2 === 'fence' && r.m2 === 'tdem', 'VERTX O: rotates a fence being placed, nothing while a turret is placed, else DEMOLISH (' + JSON.stringify(r) + ')');

  // ================= 3. the KEYBINDS screen by keyboard alone (from the pause menu) =================
  await R(() => { SCR = ''; UI.conf = null; doAct('menu') }); await wait(120);
  ok(!!(await btn('kbopen')) && !!(await btn('ulog')), 'the pause menu has KEYBINDS and UPDATE LOG');
  await tap('kbopen'); r = await R(() => ({ scr: SCR, back: KBS.back })); ok(r.scr === 'keys' && r.back === 'pause', 'KEYBINDS opens from the pause menu (' + JSON.stringify(r) + ')');
  await R(() => { KBS.tab = 0; KBS.cur = -1; UI.sy = 0 });
  await key('ArrowRight'); r = await R(() => KBS.tab); ok(r === 1, 'keyboard: right on the tabs picks the VERTX tab (' + r + ')');
  await key('ArrowDown'); await key('Enter'); r = await R(() => ({ w: KBS.wait, c: KBS.cur }));
  ok(r.w === 'ship', 'keyboard: down + Enter picks SHIP and waits for a key (' + JSON.stringify(r) + ')');
  let tx = await frameText(); ok(tx.some(s => /PRESS A KEY FOR SHIP/.test(s)), 'the screen says PRESS A KEY FOR SHIP');
  await key('Escape'); r = await R(() => ({ w: KBS.wait, k: KB.k.ship, scr: SCR })); ok(!r.w && r.k === 'KeyT' && r.scr === 'keys', 'Esc while waiting cancels, SHIP stays on T (' + JSON.stringify(r) + ')');
  await key('Enter'); await key('ArrowUp'); r = await R(() => ({ w: KBS.wait, k: KB.k.ship, m: KBS.msg })); ok(r.w === 'ship' && r.k === 'KeyT' && /ARROWS/.test(r.m), 'an arrow key is refused with a reason, still waiting (' + JSON.stringify(r) + ')');
  await key('KeyP'); r = await R(() => ({ w: KBS.wait, k: KB.k.ship, m: KBS.msg, o: OPT.kb, s: JSON.parse(localStorage.getItem('xbO') || '{}').kb }));
  ok(!r.w && r.k === 'KeyP' && /SHIP NOW ON P/.test(r.m), 'P binds SHIP to P (' + r.m + ')');
  ok(r.o && r.o.ship === 'KeyP' && r.s && r.s.ship === 'KeyP' && Object.keys(r.o).length === 1, 'the options keep only the changed key (' + JSON.stringify(r.s) + ')');
  // a key another action uses: swap
  await key('ArrowDown'); await key('Enter'); r = await R(() => KBS.wait); ok(r === 'eng', 'down + Enter picks ENGINEERS (' + r + ')');
  await key('KeyP'); r = await R(() => ({ e: KB.k.eng, s: KB.k.ship, m: KBS.msg }));
  ok(r.e === 'KeyP' && r.s === 'KeyE' && /SWAPPED: SHIP NOW ON E/.test(r.m), 'binding P (SHIP) to ENGINEERS swaps: SHIP takes E (' + r.m + ')');
  r = await clashes(); ok(!r.length, 'still no clashes' + (r.length ? ': ' + r.join(' ') : ''));
  // GENERAL against both sides: ARMY onto T takes T from VERTX nothing (SHIP moved) and from the brood ROYAL GUARD
  r = await R(() => { const mv = kbBind('ship', 'KeyZ'); return { mv, ship: KB.k.ship, army: KB.k.army, guard: KB.k.guard } });
  ok(r.ship === 'KeyZ' && r.army === 'KeyE' && r.guard === 'KeyT', 'SHIP onto Z (ARMY): ARMY takes E, the brood keeps T for the guard (' + JSON.stringify(r) + ')');
  r = await R(() => { const mv = kbBind('army', 'KeyT'); return { mv, army: KB.k.army, guard: KB.k.guard, ship: KB.k.ship } });
  ok(r.army === 'KeyT' && r.guard === 'KeyE' && r.mv.indexOf('guard') >= 0, 'GENERAL ARMY onto T: the brood ROYAL GUARD takes E (' + JSON.stringify(r) + ')');
  r = await R(() => { kbBind('army', 'KeyZ'); return { army: KB.k.army, ship: KB.k.ship, guard: KB.k.guard } });
  r2 = await clashes(); ok(!r2.length, 'a 3-way move leaves no clashes (' + JSON.stringify(r) + ')' + (r2.length ? ': ' + r2.join(' ') : ''));
  await R(() => { kbBind('ship', 'KeyP'); kbBind('eng', 'KeyE'); kbBind('army', 'KeyZ'); kbBind('guard', 'KeyT') });
  r = await R(() => ({ o: OPT.kb, ship: KB.k.ship })); ok(r.ship === 'KeyP' && JSON.stringify(r.o) === '{"ship":"KeyP"}', 'back to one change: SHIP on P (' + JSON.stringify(r.o) + ')');
  // Tab switches tabs, PageDown scrolls, Escape goes back to the pause menu
  await key('Tab'); r = await R(() => KBS.tab); ok(r === 2, 'Tab: the BROOD tab (' + r + ')');
  await key('PageDown'); r = await R(() => ({ sy: UI.sy, sm: UI.smax })); ok(r.sy > 0 && r.sm > 0, 'PageDown scrolls the list (' + JSON.stringify(r) + ')');
  await key('Escape'); r = await R(() => SCR); ok(r === 'pause', 'Esc goes back to the pause menu (' + r + ')');
  // the rebound key works in battle; the old one does not; P (a spare pause key) is the ship key now for VERTX only
  await R(() => { SCR = ''; G.tp = 0 }); await key('KeyP'); r = await R(() => ({ scr: SCR, tp: G.tp })); ok(r.scr === 'ship' && !r.tp, 'VERTX battle: P opens the ship now, no pause (' + JSON.stringify(r) + ')');
  await R(() => { SCR = '' }); await key('KeyT'); r = await R(() => SCR); ok(r === '', 'T does nothing for VERTX now (' + r + ')');
  await R(() => { Math.random = mulberry32(34); XBT.start(1, 34, 0); G.vxHold = 1; G.tp = 0; SCR = '' }); await key('KeyP'); r = await R(() => G.tp); ok(r === 1, 'brood battle: P still pauses (spare key, unbound there)');
  await key('KeyP');
  // How to Play and the troop card read the live key
  r = await R(() => { const S = HELPS.find(s => s.nm === 'VERTX'), i = S.p.findIndex(o => o.t === 'THE SHIP'); return { i, s: kbFmt(S.p[i].l[0][1]) } });
  ok(/TAP SHIP \(KEY P\)/.test(r.s), 'How to Play: THE SHIP says KEY P (' + r.s.slice(0, 40) + ')');
  await R(i => { MODE = 'title'; SCR = 'help'; UI.helpS = 0; UI.helpT = 0; UI.helpPg = i; UI.sy = 0 }, r.i); tx = (await frameText()).join(' ');
  ok(/KEY P\)/.test(tx) && !/KEY T\)/.test(tx), 'the drawn How to Play page shows KEY P, not KEY T');
  r = await R(() => { const S = HELPS.find(s => s.nm === 'BOTH SIDES'); return S.p.find(o => o.t === 'KEYBOARD').l.map(l => kbFmt(l[1])).join(' ') });
  ok(/P SHIP, E ENGINEERS/.test(r) && /ARROWS OR W A S D PAN/.test(r) && r.indexOf('$') < 0, 'the KEYBOARD page lists the live keys');
  r = await R(() => kbFmt(HROLE.jeep[1])); ok(/LOAD, KEY L\)\. UNLOAD: KEY J/.test(r), 'the jeep card names L and J');

  // ================= 4. persistence: a reload keeps the keys; old options load the defaults =================
  await p.reload(); await wait(300); await R(() => { bgPause = function () { } });
  r = await R(() => ({ ship: KB.k.ship, eng: KB.k.eng, o: OPT.kb })); ok(r.ship === 'KeyP' && r.eng === 'KeyE', 'after a reload SHIP is still on P (' + JSON.stringify(r.o) + ')');
  await R(() => { const o = JSON.parse(localStorage.getItem('xbO')); delete o.kb; localStorage.setItem('xbO', JSON.stringify(o)) }); await p.reload(); await wait(300);
  r = await R(() => ({ ship: KB.k.ship, o: OPT.kb, sfx: OPT.sfx })); ok(r.ship === 'KeyT' && r.o === null, 'options saved before v4.1 (no keys) load the defaults');
  // a saved key that clashes with a default (a later default): the saved choice keeps it, the other action loses it
  await R(() => { const o = JSON.parse(localStorage.getItem('xbO')); o.kb = { ship: 'KeyZ', bogus: 'KeyQ', eng: 'Escape' }; localStorage.setItem('xbO', JSON.stringify(o)) }); await p.reload(); await wait(300);
  r = await R(() => ({ ship: KB.k.ship, army: KB.k.army, eng: KB.k.eng })); r2 = await clashes();
  ok(r.ship === 'KeyZ' && r.army === '' && r.eng === 'KeyE' && !r2.length, 'a clashing saved key wins, bad entries are dropped (' + JSON.stringify(r) + ')');
  r = await R(() => keyName('army')); ok(r === 'NONE', 'an unbound action shows NONE (' + r + ')');

  // ================= 5. RESET DEFAULTS (touch), with a question first =================
  await R(() => { bgPause = function () { }; OPT.seenV = UL_VERSION; MODE = 'title'; SCR = 'options' }); await wait(120);
  ok(await tap('kbopen'), 'title OPTIONS has KEYBINDS'); r = await R(() => SCR); ok(r === 'keys', 'it opens the screen (' + r + ')');
  await tap('kbreset'); r = await R(() => ({ c: !!UI.conf, z: KB.k.ship })); ok(r.c && r.z === 'KeyZ', 'RESET DEFAULTS asks first, nothing changed yet');
  await key('Escape'); r = await R(() => ({ c: !!UI.conf, z: KB.k.ship, scr: SCR })); ok(!r.c && r.z === 'KeyZ' && r.scr === 'keys', 'Esc: NO, the keys stay');
  await tap('kbreset'); await tap('cyes'); r = await R(() => ({ ship: KB.k.ship, army: KB.k.army, o: OPT.kb, s: JSON.parse(localStorage.getItem('xbO')).kb }));
  ok(r.ship === 'KeyT' && r.army === 'KeyZ' && r.o === null && r.s === null, 'YES: every key back to its default, saved (' + JSON.stringify(r) + ')');
  // touch: tap a row, press a key (a keyboard paired to a tablet)
  await R(() => { KBS.tab = 0; UI.sy = 0 }); await wait(80); await tap('kbtab', 2); r = await R(() => KBS.tab); ok(r === 2, 'touch: tap BROOD (' + r + ')');
  await tap('kbrow', 'queen'); r = await R(() => KBS.wait); ok(r === 'queen', 'touch: tap QUEEN waits for a key (' + r + ')');
  await tap('kbrow', 'queen'); r = await R(() => KBS.wait); ok(r === '', 'tap it again: stop waiting');
  // touch drag and the mouse wheel scroll the list
  const lb = await R(() => [KBS.lt, KBS.lb, W]); const a = await scr(lb[2] / 2, lb[1] - 8), z = await scr(lb[2] / 2, lb[0] + 8);
  await R(() => { UI.sy = 0 }); await p.mouse.move(a[0], a[1]);
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a[0], y: a[1] }] });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a[0], y: a[1] + (z[1] - a[1]) * i / 8 }] }); await wait(16) }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(100);
  r = await R(() => ({ sy: UI.sy, w: KBS.wait })); ok(r.sy > 20 && !r.w, 'touch drag scrolls the list, picks nothing (' + JSON.stringify(r) + ')');
  await R(() => { UI.sy = 0 }); await p.mouse.wheel(0, 300); await wait(100); r = await R(() => UI.sy); ok(r > 20, 'the mouse wheel scrolls the list (' + Math.round(r) + ')');
  await tap('back'); r = await R(() => SCR); ok(r === 'options', 'BACK returns to OPTIONS (' + r + ')');
  // the update log from OPTIONS goes back to OPTIONS
  await tap('ulog'); r = await R(() => SCR); ok(r === 'ulog', 'OPTIONS opens the UPDATE LOG');
  await key('Escape'); r = await R(() => SCR); ok(r === 'options', 'and goes back to OPTIONS (' + r + ')');
  // in battle: pause > UPDATE LOG > back to the pause menu; pause > OPTIONS > KEYBINDS > back > back > pause
  await R(() => { Math.random = mulberry32(35); XBT.startH(1, 35, 0); G.vxHold = 1; G.tp = 1; SCR = 'pause' }); await wait(100);
  await tap('ulog'); r = await R(() => SCR); ok(r === 'ulog', 'the pause menu opens the UPDATE LOG');
  await tap('ulclose'); r = await R(() => SCR); ok(r === 'pause', 'GOT IT goes back to the pause menu (' + r + ')');
  await tap('opts'); await tap('kbopen'); await tap('back'); r = await R(() => SCR); ok(r === 'options', 'pause > OPTIONS > KEYBINDS > BACK: OPTIONS (' + r + ')');
  await tap('back'); r = await R(() => SCR); ok(r === 'pause', 'and BACK: the pause menu (' + r + ')');

  // ================= 6. a controller: D-pad, A, B and the right stick =================
  await R(() => { SCR = 'pause'; PAD.fk = '' }); await wait(60);
  await R(() => { doAct('kbopen'); KBS.tab = 0; KBS.cur = -1 }); await wait(120);
  await pad(15); r = await R(() => KBS.tab); ok(r === 1, 'controller: D-pad right picks the VERTX tab (' + r + ')');
  await pad(13); await wait(60); r = await R(() => ({ c: KBS.cur, fk: PAD.fk })); ok(r.c === 0 && r.fk === 'kbrow|ship', 'D-pad down: the focus ring on SHIP (' + JSON.stringify(r) + ')');
  await pad(0); r = await R(() => KBS.wait); ok(r === 'ship', 'A picks it (' + r + ')');
  await pad(1); r = await R(() => ({ w: KBS.wait, scr: SCR })); ok(!r.w && r.scr === 'keys', 'B stops waiting, stays on the screen (' + JSON.stringify(r) + ')');
  for (let i = 0; i < 14; i++) await pad(13);
  r = await R(() => { const p = KBS.pos[KBS.cur]; if (!p) return { c: KBS.cur, fk: PAD.fk }; const top = KBS.lt + p[0] - UI.sy; return { c: KBS.cur, top, bot: top + p[1], lt: KBS.lt, lb: KBS.lb, fk: PAD.fk } });
  ok(r.c >= 10 && r.top >= r.lt - 0.5 && r.bot <= r.lb + 0.5 && r.fk === 'kbrow|' + (await R(c => kbRows(1)[c].id, r.c)), 'D-pad down through the list scrolls the focused row into view (' + JSON.stringify(r) + ')');
  await R(() => { UI.sy = 0; window.__padOn = true; window.__pad.axes[3] = 0.9 }); await wait(300); await R(() => { window.__pad.axes[3] = 0 });
  r = await R(() => UI.sy); ok(r > 20, 'the right stick scrolls the list (' + Math.round(r) + ')');
  await pad(1); r = await R(() => SCR); ok(r === 'pause', 'B goes back to the pause menu (' + r + ')'); await padOff();

  // ================= 7. the live key in the toasts, the hover tag and the guide =================
  r = await R(() => { Math.random = mulberry32(36); XBT.start(1, 36, 0); G.vxHold = 1; G.tp = 1; SCR = ''; G.bio = 5000; bldReg(); const h = G.heart, s = spawn('sac', h.x - 30, h.y); s.prog = 1; selectOnly([s]); UI.toasts.length = 0;
    onKey({ code: 'Backspace', type: 'keydown', preventDefault() { } }); onKey({ code: 'Backspace', type: 'keyup', preventDefault() { } }); const t1 = (UI.toasts[UI.toasts.length - 1] || {}).s || '';
    UI.bsA = null; UI.toasts.length = 0; onKey({ code: 'Delete', type: 'keydown', preventDefault() { } }); onKey({ code: 'Delete', type: 'keyup', preventDefault() { } }); const t2 = (UI.toasts[UI.toasts.length - 1] || {}).s || '';
    return { t1, t2, n1: kbCodeName('Backspace'), n2: kbCodeName('Delete') } });
  ok(r.t1.indexOf('PRESS ' + r.n1 + ' AGAIN') === 0 && r.t2.indexOf('PRESS ' + r.n2 + ' AGAIN') === 0, 'the sell toast names the key pressed (' + r.t1.slice(0, 26) + ' / ' + r.t2.slice(0, 24) + ')');
  // hover: the mouse rests on ARMY
  await R(() => { selectOnly([]); UI.toasts.length = 0 }); await wait(60);
  const ab = await btn('army'); const as = await scr(ab.x + ab.w / 2, ab.y + ab.h / 2); await p.mouse.move(as[0], as[1]); await wait(500);
  tx = await frameText(); ok(tx.indexOf('KEY Z') >= 0, 'the mouse resting on ARMY shows KEY Z');
  await R(() => kbBind('army', 'KeyN')); await wait(80); tx = await frameText(); ok(tx.indexOf('KEY N') >= 0, 'after rebinding it shows KEY N'); await R(() => kbReset());
  // the guide names the key of the button it points at once the keyboard is used
  await R(() => { Math.random = mulberry32(5); newMatch({ side: 1, diff: 1, seed: 5, slot: 1, sync: 1, tut: 1 }); MODE = 'game'; SCR = ''; lastTs = 0; KBS.kb = 1 }); await wait(300);
  tx = await frameText(); ok(tx.some(s => /^GUIDE /.test(s)) && tx.indexOf('KEY T') >= 0, 'the guide shows KEY T next to GUIDE 1/N (the SHIP step)');
  await R(() => kbBind('ship', 'KeyP')); tx = await frameText(); ok(tx.indexOf('KEY P') >= 0, 'and KEY P after rebinding SHIP'); await R(() => { kbReset(); KBS.kb = 0 });
  // the brood hint line that names a key follows the binding
  r = await R(() => { ugReg(); const i = HINTS.findIndex(s => /TO SWITCH BETWEEN THE SURFACE AND THE UNDERHIVE/.test(s)); const a = HINTS[i]; kbBind('bug', 'KeyJ'); const b2 = HINTS[i]; kbReset(); return { a, b: b2, c: HINTS[i] } });
  ok(/^PRESS U /.test(r.a) && /^PRESS J /.test(r.b) && /^PRESS U /.test(r.c), 'the underhive hint says PRESS U, then PRESS J after rebinding (' + r.b.slice(0, 12) + ')');

  // ================= 8. the screen fits phones and landscape (DPR 2 and 3) =================
  for (const [w, h, d] of [[320, 568, 2], [320, 568, 3], [568, 320, 2], [568, 320, 3]]) {
    await open(w, h, d);
    for (const where of ['title', 'game']) {
      if (where === 'game') await R(() => { Math.random = mulberry32(37); XBT.startH(1, 37, 0); G.vxHold = 1; G.tp = 1; SCR = 'pause' });
      else await R(() => { MODE = 'title'; SCR = 'options' });
      await wait(80); await R(() => doAct('kbopen')); await wait(80);
      for (let t = 0; t < 3; t++) for (const st of ['top', 'end', 'wait', 'msg']) {
        r = await R(([t, st]) => {
          KBS.tab = t; KBS.wait = st === 'wait' ? kbRows(t)[0].id : ''; KBS.msgT = 0; if (st === 'msg') kbMsg('UPGRADE / REINFORCE NOW ON BACKSPACE. SWAPPED: SELL (PRESS TWICE) NOW ON Y', UIC.wa);
          nB = 0; tick(0); UI.sy = st === 'end' ? UI.smax : 0;
          const T = []; const o0 = txt0; txt0 = function (s, x, y, c, sc) { const M = ctx.getTransform(); T.push([String(s), (M.a * x + M.e) / M.a, (M.a * (x + tw(s, sc || 1)) + M.e) / M.a, (M.d * y + M.f) / M.d]); return o0.apply(this, arguments) };
          try { nB = 0; tick(0) } finally { txt0 = o0 }
          const B = []; for (let i = 0; i < nB; i++) { const b = BTN[i]; if (!(b.fl & 256)) B.push([b.act, String(b.arg), b.x, b.y, b.w, b.h]) }
          // a row: its name ends before the key cap, the controller label after it
          const rows = KBA.filter(o => o.s === KBTABS[t].s), wl = Math.max(150, Math.min(W - 12 - SAFE.l - SAFE.r, L.land ? 330 : 240)), fit = rows.filter(o => 6 + tw(o.nm) > wl - KBCOL.pw - KBCOL.kw - 6 - 3 || tw(o.pd) > KBCOL.pw - 6).map(o => o.id);
          return { W, H, B, T, smax: UI.smax, n: rows.length, fit, lt: KBS.lt, lb: KBS.lb, scr: SCR }
        }, [t, st]);
        const tag = w + 'x' + h + '@' + d + ' ' + where + ' tab ' + t + ' ' + st;
        const out = r.B.filter(x => x[2] < -0.5 || x[3] < -0.5 || x[2] + x[4] > r.W + 0.5 || x[3] + x[5] > r.H + 0.5).map(x => x.slice(0, 2).join(':'));
        const ov = []; for (let i = 0; i < r.B.length; i++) for (let j = i + 1; j < r.B.length; j++) { const u = r.B[i], v = r.B[j]; if (u[2] < v[2] + v[4] - 1 && v[2] < u[2] + u[4] - 1 && u[3] < v[3] + v[5] - 1 && v[3] < u[3] + u[5] - 1) ov.push(u[1] + '/' + v[1]) }
        const toff = r.T.filter(x => x[1] < -0.5 || x[2] > r.W + 0.5).map(x => x[0]);
        const FONT = "0123456789 ABCDEFGHIJKLMNOPQRSTUVWXYZ.,:!?-+/%()\"<>=#*_[]^{}|~", glyph = r.T.filter(x => [...x[0].toUpperCase()].some(ch => FONT.indexOf(ch) < 0)).map(x => x[0]);
        const rowsIn = r.B.filter(x => x[0] === 'kbrow');
        const good = r.scr === 'keys' && !out.length && !ov.length && !toff.length && !glyph.length && !r.fit.length && rowsIn.length >= 3 && rowsIn.every(x => x[3] >= r.lt - 0.5 && x[3] + x[5] <= r.lb + 0.5) && r.B.some(x => x[0] === 'back') && r.B.some(x => x[0] === 'kbreset');
        if (!good || (t === 0 && st === 'top')) ok(good, tag + ': ' + rowsIn.length + ' rows in view, ' + r.B.length + ' buttons inside ' + r.W + 'x' + r.H + ', none overlapping, text on screen' +
          (out.length ? ' OUTSIDE ' + out.join(' ') : '') + (ov.length ? ' OVERLAP ' + ov.join(' ') : '') + (toff.length ? ' TEXT OFF ' + toff.slice(0, 3).join(' | ') : '') + (glyph.length ? ' GLYPH ' + glyph.slice(0, 2).join(' | ') : '') + (r.fit.length ? ' ROW TOO TIGHT ' + r.fit.join(' ') : ''));
      }
      await R(() => { KBS.msgT = 0; KBS.wait = '' });
      // the list reaches its last row and notes when scrolled to the end
      r = await R(() => { KBS.tab = 0; nB = 0; tick(0); UI.sy = UI.smax; nB = 0; tick(0); const l = []; for (let i = 0; i < nB; i++) if (BTN[i].act === 'kbrow') l.push(BTN[i].arg); return l });
      ok(r.indexOf('frok') >= 0, w + 'x' + h + '@' + d + ' ' + where + ': scrolled to the end the last GENERAL row is in view (' + r.slice(-2).join(',') + ')');
      // the pause menu still fits with KEYBINDS and UPDATE LOG
      if (where === 'game') {
        r = await R(() => { SCR = 'pause'; UI.sy = 0; nB = 0; tick(0); const B = []; for (let i = 0; i < nB; i++) { const b = BTN[i]; if (!(b.fl & 256)) B.push([b.act, b.x, b.y, b.w, b.h]) } return { B, H } });
        const need = ['resume', 'save', 'saveas', 'kbopen', 'ulog', 'opts', 'help', 'quit'].filter(a => !r.B.some(x => x[0] === a)), below = r.B.filter(x => x[2] + x[4] > r.H).map(x => x[0]);
        ok(!need.length && !below.length, w + 'x' + h + '@' + d + ': the pause menu shows every button without scrolling (' + (need.join(',') || below.join(',') || 'all in') + ')');
      }
    }
  }
  await ctx.close(); await b.close();
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
