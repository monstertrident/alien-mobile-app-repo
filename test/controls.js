// CONTROLS (v4): every v4 action has a keyboard key and a controller binding, they do what they say, and HOW TO PLAY lists
// them. The key maps after both sides' modules registered; build menu keys 1-9 (VERTX WATCH TOWER, brood buildings) and the
// controller focus ring on them; VERTX key I (gate while a wall is placed, else the underhive view) and LT + RB; key Y
// (upgrade the selected structure, reinforcements in the campaign with nothing selected); the universe map keys (U tree,
// C claim, V view, Escape) and controller X; the update log at 320x568 and 568x320: scroll by touch drag, mouse wheel,
// keys, D-pad and right stick, and GOT IT in reach and working by touch, mouse, keyboard and controller.
// usage: node test/controls.js   (exit 1 on a failed check or a page error)
const ROOT = require('path').resolve(__dirname, '..');
const { chromium, devices } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++ };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  let p, ctx;
  async function open(w, h) {
    if (ctx) await ctx.close();
    ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: h } }); p = await ctx.newPage();
    p.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
    // a fake controller the test drives (navigator.getGamepads)
    await p.addInitScript(() => { const pad = { connected: true, id: 'test pad', buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] };
      window.__pad = pad; window.__padOn = false; Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => window.__padOn ? [pad] : [] }) });
    await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
    // set-up evaluates block for a while: that must not read as the app sleeping (the pause menu)
    await R(() => { bgPause = function () { } });
  }
  const R = (f, ...a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a]);
  const wait = ms => p.waitForTimeout(ms);
  const until = async (f, ms, ...a) => { const t0 = Date.now(); let v; while (Date.now() - t0 < (ms || 3000)) { v = await R(f, ...a); if (v) return v; await wait(50) } return v };
  const btns = () => p.evaluate(() => XBT.btns());
  const btn = async (act, arg) => (await btns()).find(x => x.act === act && (arg === undefined || x.arg === arg) && !(x.fl & 256));
  const scr = (x, y) => p.evaluate(([x, y]) => XBT.toScreen(x, y), [x, y]);
  async function tap(act, arg) { const t = await btn(act, arg); if (!t) return false; const s = await scr(t.x + t.w / 2, t.y + t.h / 2); await p.touchscreen.tap(s[0], s[1]); await wait(110); return true }
  const key = async c => { await p.keyboard.press(c); await wait(70) };
  // controller: hold the buttons bs (the first one a frame earlier, so LT + X reads as a combo), then let go
  const pad = async (...bs) => { await R(() => { window.__padOn = true });
    await R(bs => { for (const i of bs) { window.__pad.buttons[i].pressed = true; window.__pad.buttons[i].value = 1 } }, bs.slice(0, 1)); await wait(70);
    await R(bs => { for (const i of bs) { window.__pad.buttons[i].pressed = true; window.__pad.buttons[i].value = 1 } }, bs); await wait(80);
    await R(bs => { for (const i of bs) { window.__pad.buttons[i].pressed = false; window.__pad.buttons[i].value = 0 } }, bs); await wait(80) };
  const padOff = () => R(() => { window.__padOn = false; for (const x of window.__pad.buttons) { x.pressed = false; x.value = 0 } window.__pad.axes = [0, 0, 0, 0]; PAD.fk = '' });
  // D-pad presses (one at a time) until the focus ring is on act|arg
  async function focus(act, arg, dir, n) { for (let k = 0; k < (n || 14); k++) { if ((await R(() => PAD.fk)) === act + '|' + arg) return true; await pad(dir) } return (await R(() => PAD.fk)) === act + '|' + arg }

  await open(390, 844);
  // ================= 1. the key maps once both sides' modules registered =================
  await R(() => { OPT.seenV = UL_VERSION; Math.random = mulberry32(5); XBT.start(1, 5, 0); G.vxHold = 1; G.tp = 1; SCR = '' }); await wait(200);
  await R(() => { Math.random = mulberry32(6); XBT.startH(1, 6, 0); G.vxHold = 1; G.tp = 1; SCR = '' }); await wait(200);
  // DOMINION (07i) and the settling keys (07v) register when an Empress or a settling screen first shows up
  // the keys (v4.1: the keybinds table, 09f_keys; W A S D pan for both sides) as onKey resolves them, per side and context:
  // '' battle, 'wall' while a fence is placed, 'phase' in a campaign build phase
  let r = await R(() => { if (typeof elReg === 'function') elReg(); if (typeof frActs === 'function') frActs();
    const res = c => { const o = kbFind(c); return o ? (o.pan ? 'pan' : o.act + (o.arg !== undefined ? ':' + o.arg : '')) : undefined };
    const at = (pt, cx, l) => { const g = G.pt, pl = UI.place, fr = G.fr; G.pt = pt; UI.place = cx === 'wall' ? 'fence' : ''; G.fr = cx === 'phase' ? { ph: 'settle' } : null;
      const o = {}; for (const c of l) o[c] = res(c); G.pt = g; UI.place = pl; G.fr = fr; return o };
    const L = ['KeyO', 'KeyG', 'KeyU', 'KeyT', 'KeyK', 'KeyY', 'KeyI', 'KeyA', 'KeyC', 'KeyD', 'KeyW', 'KeyS', 'KeyL', 'KeyJ', 'Backspace', 'Delete', 'KeyB', 'KeyV', 'KeyE', 'KeyN', 'Enter'];
    return { b: at(0, '', L), h: at(1, '', L), hw: at(1, 'wall', L), ph: at(0, 'phase', L) } });
  const WANT = {
    b: { KeyO: 'tovg', KeyG: 'dominion', KeyU: 'ugview', KeyT: 'ugguard', KeyK: 'sky', KeyY: 'bup', KeyI: 'autolay', KeyC: 'drone', Backspace: 'bsell:key', Delete: 'bsell:key', KeyB: 'build', KeyV: 'evolve', KeyE: 'egg',
      KeyW: 'pan', KeyA: 'pan', KeyS: 'pan', KeyD: 'pan', KeyN: undefined, Enter: undefined },
    h: { KeyO: 'tdem', KeyL: 'jload', KeyJ: 'junload', KeyI: 'ugview', KeyK: 'sky', KeyY: 'bup', Backspace: 'bsell:key', Delete: 'bsell:key', KeyU: 'vclear', KeyB: 'build', KeyT: 'ship',
      KeyW: 'pan', KeyA: 'pan', KeyS: 'pan', KeyD: 'pan' },
    hw: { KeyO: 'wrot', KeyI: 'wgate', Enter: 'bok', KeyW: 'pan', KeyD: 'pan' },
    ph: { KeyN: 'frauto', Enter: 'frok', KeyW: 'pan' } };
  for (const side of ['b', 'h', 'hw', 'ph']) { const bad = Object.keys(WANT[side]).filter(k => r[side][k] !== WANT[side][k]).map(k => k + '=' + r[side][k]);
    ok(!bad.length, { b: 'brood', h: 'VERTX', hw: 'VERTX placing a wall', ph: 'campaign build phase' }[side] + ' keys run every v4 action, W A S D pan' + (bad.length ? ': ' + bad.join(' ') : '')) }
  r = await R(() => KBA.filter(o => !o.pan && /^Key[WASD]$/.test(KB.k[o.id])).map(o => o.id));
  ok(!r.length, 'no action is on W, A, S or D by default (' + r + ')');
  r = await R(() => Object.keys(ACTS).filter(a => ['tovg', 'tdem', 'dominion', 'ugview', 'ugguard', 'jload', 'junload', 'wgate', 'bup', 'bsell', 'sky', 'frauto', 'frok'].includes(a)).length);
  ok(r === 13, 'every keyed v4 action has a handler (' + r + '/13)');
  // HOW TO PLAY lists them (KEYBOARD and CONTROLLER pages of BOTH SIDES)
  r = await R(() => { const S = HELPS.find(s => s.nm === 'BOTH SIDES'), pg = t => S.p.find(o => o.t === t).l.map(l => kbFmt(l[1])).join(' '); return { k: pg('KEYBOARD'), c: pg('CONTROLLER'), sell: keyName('sell') } });
  const KDOC = ['O DEMOLISH', 'I UNDERHIVE VIEW', 'O ROTATES IT', 'I MAKES IT A GATE', 'L LOAD AND J UNLOAD A JEEP', 'O OVERGROW', 'U UNDERHIVE VIEW', 'T ROYAL GUARD MODE', 'G DOMINION', 'I AUTO-LAY', 'C DRONES',
    'ARROWS OR W A S D PAN', 'Y UPGRADES', r.sell + ' SELLS', '1-9 PICK A BUILDING', 'H HOLDS', 'C CLAIMS', 'U UPGRADE TREE', 'V VIEWS A WORLD', 'N AUTO', 'K SKY', 'Y CALLS REINFORCEMENTS', 'OPTIONS > KEYBINDS'];
  const CDOC = ['R3 SHIP (VERTX) OR DOMINION (BROOD)', 'X TWICE TO SELL', 'Y TO LOAD OR UNLOAD A JEEP', 'RB FOR THE UNDERHIVE VIEW', 'LB FOR THE ROYAL GUARD MODE', 'X VIEWS THE PICKED WORLD', 'D-PAD MOVES A FOCUS RING', 'RIGHT STICK SCROLLS'];
  let miss = KDOC.filter(s => !r.k.includes(s)); ok(!miss.length, 'the KEYBOARD page lists the v4 keys' + (miss.length ? ' (missing: ' + miss.join(', ') + ')' : ''));
  miss = CDOC.filter(s => !r.c.includes(s)); ok(!miss.length, 'the CONTROLLER page lists the v4 buttons' + (miss.length ? ' (missing: ' + miss.join(', ') + ')' : ''));

  // ================= 2. the build menu: keys 1-9 and the controller focus ring =================
  await R(() => { G.h.tech = 4; G.h.cr = 5000; G.spd = 1; const lz = G.h.lz || { x: WW / 2, y: 60 }, e = ENTS.find(o => !o.dead && o.type === 'engineer') || spawn('engineer', lz.x, lz.y + 20); selectOnly([e]); UI.menu = ''; UI.place = '' }); await wait(120);
  await key('KeyB'); r = await R(() => UI.menu); ok(r === 'build', 'VERTX: key B opens the build menu (' + r + ')');
  r = await R(() => { const l = []; for (let i = 0; i < nB; i++) if (BTN[i].act === 'bpick') l.push(BTN[i].arg); return l });
  const wi = r.indexOf('watch') + 1; ok(wi > 0, 'the build menu has the WATCH TOWER (' + r.join(',') + ')');
  await key('Digit' + wi); r = await R(() => ({ pl: UI.place, spd: G.spd })); ok(r.pl === 'watch' && r.spd === 1, 'VERTX: key ' + wi + ' in the build menu places a WATCH TOWER, the speed stays 1X (' + JSON.stringify(r) + ')');
  await key('Escape'); await key('KeyB'); await key('Digit2'); r = await R(() => UI.place); ok(r === 'turret', 'VERTX: B then 2 places a TURRET (' + r + ')');
  await key('Escape'); r = await R(() => ({ pl: UI.place, m: UI.menu })); ok(!r.pl && !r.m, 'Escape cancels the placement');
  // controller: open the build menu with the focus ring, walk it to WATCH and press A
  await R(() => { UI.menu = 'build'; PAD.fk = '' }); await wait(120);
  let f = await focus('bpick', 'watch', 13, 2); if (!f) f = await focus('bpick', 'watch', 15, 12);
  if (!f) f = await focus('bpick', 'watch', 14, 12);
  ok(f, 'controller: the D-pad focus ring reaches the WATCH TOWER button');
  await pad(0); r = await R(() => UI.place); ok(r === 'watch', 'controller: A on it places a WATCH TOWER (' + r + ')'); await padOff(); await key('Escape');
  // the brood
  await R(() => { Math.random = mulberry32(7); XBT.start(1, 7, 0); G.vxHold = 1; G.tp = 1; SCR = ''; G.bio = 5000; G.spd = 1; selectOnly([ENTS.find(o => !o.dead && o.type === 'drone')]) }); await wait(150);
  await key('KeyB'); await key('Digit1'); r = await R(() => ({ pl: UI.place, first: BLDS[0], spd: G.spd })); ok(r.pl === r.first && r.spd === 1, 'brood: B then 1 places the first building, ' + r.first + ' (' + r.pl + ')');
  await key('Escape');

  // ================= 3. VERTX key I: the underhive view (the gate key while a wall is placed) =================
  await R(() => { Math.random = mulberry32(110); XBT.startH(1, 110, 0); G.vxHold = 1; G.tp = 1; SCR = ''; G.lv = Math.max(G.lv, 3); if (!ugOn()) { ugFound(1); ugFoundDone(1) } G.ug.hl = 0; G.ug.vk = 1; selectOnly([]); UI.place = ''; UI.menu = ''; centerOn(G.heart.x, G.heart.y) }); await wait(150);
  const v0 = await R(() => ugIsView()); await key('KeyI'); const v1 = await R(() => ugIsView()); await key('KeyI'); const v2 = await R(() => ugIsView());
  ok(v0 === false && v1 === true && v2 === false, 'VERTX: key I goes down to the underhive view and back up (' + [v0, v1, v2] + ')');
  await R(() => { G.h.cr = 5000; G.h.tech = 4; UI.place = 'fence' }); await key('KeyI'); r = await R(() => ({ pl: UI.place, v: ugIsView() }));
  ok(r.pl === 'gate' && !r.v, 'VERTX: key I while placing a fence switches to a gate, the view stays (' + JSON.stringify(r) + ')');
  await key('Escape'); await R(() => { UI.place = ''; PAD.fk = '' });
  await pad(6, 5); const v3 = await R(() => ugIsView()); await pad(6, 5); const v4 = await R(() => ugIsView()); await padOff();
  ok(v3 === true && v4 === false, 'VERTX: controller LT + RB goes down and up');

  // ================= 4. key Y: upgrade, or reinforcements in the campaign =================
  r = await R(() => {
    const log = []; const rf = ACTS.rfcall, cc = window.cmpCall; ACTS.rfcall = () => { log.push('rf') };
    const ev = c => onKey({ code: c, type: 'keydown', preventDefault() { } }), up = c => onKey({ code: c, type: 'keyup', preventDefault() { } });
    Math.random = mulberry32(8); XBT.startH(1, 8, 0, { perks: { 0: {}, 1: { turret: 2 } } }); G.vxHold = 1; G.tp = 1; SCR = ''; G.h.cr = 5000; G.h.tech = 4;
    const hs = G.h, lz = hs.lz || { x: WW / 2, y: 60 }, a = hFindSpot('hq', lz.x, lz.y + 30, 1) || [lz.x, lz.y + 30];
    hs.zones.push({ id: ++hs.zid, x: a[0], y: a[1], r: VXZR, p: 1, s: 4, n: 0, nb: 0, t: G.t }); const c = spawn('hq', a[0], a[1]); c.prog = 1; G.blkDirty = 1; vxCPCache(); vxHQ();
    const t = spawn('turret', c.x + 30, c.y); t.prog = 1; completeBld(t);
    const fy = kbFind('KeyY'), o = { key: fy && fy.act };
    G.cmp = { uid: -1 }; selectOnly([]); ev('KeyY'); up('KeyY'); o.none = log.slice();
    log.length = 0; selectOnly([t]); ev('KeyY'); up('KeyY'); o.sel = log.slice(); o.bu = t.bu | 0; o.toast = UI.toasts.map(x => x.s).slice(-1)[0] || '';
    G.cmp = null; ACTS.rfcall = rf; return o });
  ok(r.key === 'bup', 'key Y is the upgrade key (' + r.key + ')');
  ok(r.none.length === 1, 'campaign, nothing selected: key Y calls reinforcements (' + r.none + ')');
  ok(!r.sel.length && r.bu === 2, 'campaign, a turret selected: key Y starts its refit to MK II instead of calling reinforcements (' + JSON.stringify(r) + ')');

  // ================= 5. the universe map keys and controller =================
  await R(() => { if (MODE === 'view') wvClose(1); SCR = ''; cmpNewGame(0, 1, 1, 0); const u = CMP.u; u.st = 'map'; u.turn = 0; u.tn = 2; u.pend = null; u.tut = 0; CMP.sel = cmpOwnList(u, 0)[0]; CMP.mode = ''; cmpGo('sysmap', 1) }); await wait(600);
  await key('KeyU'); r = await R(() => SCR); ok(r === 'upg' || r === 'tree', 'map: key U opens the upgrade tree (' + r + ')');
  await key('Escape'); r = await R(() => SCR); ok(r === 'sysmap', 'Escape goes back to the map (' + r + ')');
  r = await R(() => { const u = CMP.u, fr = u.planets.findIndex(P => cmpSideOf(P) < 0); CMP.sel = fr; return fr }); await wait(200);
  await key('KeyC'); r = await R(() => SCR); ok(r === 'claim', 'map: key C on a free world opens CLAIM (' + r + ')');
  await key('Escape'); await R(() => { CMP.sel = cmpOwnList(CMP.u, 0)[0] }); await wait(300);
  await key('KeyV'); r = await until(() => MODE === 'view' && MODE, 3000); ok(r === 'view', 'map: key V views your world (' + r + ')');
  await key('Escape'); await until(() => MODE === 'title' && SCR === 'sysmap', 3000); await wait(300);
  await pad(2); r = await until(() => MODE === 'view' && MODE, 3000); ok(r === 'view', 'map: controller X views your world (' + r + ')');
  await pad(1); r = await until(() => MODE === 'title' && SCR, 3000); ok(r === 'sysmap', 'controller B goes back to the map (' + r + ')'); await padOff();
  await R(() => { SCR = 'main'; CMP.u = null });

  // ================= 6. the update log: scrolling and GOT IT on small screens =================
  for (const [w, h] of [[320, 568], [568, 320]]) {
    await open(w, h); const tag = w + 'x' + h + ': ';
    const ulOpenAuto = async () => { await R(() => { OPT.seenV = ''; UL.chk = 0; MODE = 'title'; SCR = 'main'; UI.sy = 0 }); return until(() => SCR === 'ulog' && UL.auto, 3000) };
    r = await ulOpenAuto(); ok(!!r, tag + 'the update log opens by itself for a new version');
    // a page that scrolls (the first that does)
    r = await R(() => { for (let i = 0; i < UL_LOG.length; i++) { UL.pg = i; UI.sy = 0; nB = 0; tick(0); tick(0); if (UI.smax > 8) return { pg: i, smax: UI.smax } } return null });
    ok(!!r, tag + 'a v4 page is taller than the screen and scrolls (' + JSON.stringify(r) + ')');
    if (!r) continue;
    const S = () => R(() => Math.round(UI.sy)), SM = r.smax;
    const inReach = async () => { const t = await btn('ulclose'); return !!t && t.y >= 0 && t.y + t.h <= (await R(() => H - SAFE.b)) && !!(await R(() => { const b = hitBtn(XBT.btns().find(x => x.act === 'ulclose').x + 4, XBT.btns().find(x => x.act === 'ulclose').y + 4); return b && b.act === 'ulclose' })) };
    ok(await inReach(), tag + 'GOT IT is on screen and tappable at the top of the page');
    // mouse wheel over the panel
    await p.mouse.move(w / 2, h * .4); await p.mouse.wheel(0, 300); await wait(150); const s1 = await S(); ok(s1 > 0, tag + 'the mouse wheel scrolls (' + s1 + '/' + SM + ')');
    // keys
    await key('Home'); const s2 = await S(); await key('ArrowDown'); const s3 = await S(); await key('End'); const s4 = await S();
    ok(s2 === 0 && s3 > 0 && s4 === SM, tag + 'Home, ArrowDown and End scroll (' + [s2, s3, s4] + ')');
    ok(await inReach(), tag + 'GOT IT stays on screen and tappable at the bottom of the page');
    // touch drag (a real touch sequence) up the panel
    await key('Home'); const cdp = await ctx.newCDPSession(p), x0 = Math.round(w / 2), y0 = Math.round(h * .55);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    for (let k = 1; k <= 8; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0, y: y0 - k * 12 }] }); await wait(16) }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(120);
    const s5 = await S(); ok(s5 > 0 && (await R(() => SCR)) === 'ulog', tag + 'a touch drag scrolls and does not close the log (' + s5 + ')');
    // controller: D-pad down scrolls, the right stick scrolls
    await key('Home'); await pad(13); const s6 = await S(); ok(s6 > 0, tag + 'controller D-pad down scrolls (' + s6 + ')'); await padOff();
    await key('Home'); await R(() => { window.__padOn = true; window.__pad.axes = [0, 0, 0, .9] }); await wait(400); const s7 = await S(); await padOff();
    ok(s7 > 0, tag + 'controller right stick scrolls (' + s7 + ')');
    // GOT IT: touch
    await key('End'); await tap('ulclose'); r = await R(() => ({ s: SCR, seen: OPT.seenV === UL_VERSION })); ok(r.s === 'main' && r.seen, tag + 'tapping GOT IT at the bottom closes the log and marks it seen (' + JSON.stringify(r) + ')');
    // keyboard Enter
    await ulOpenAuto(); await key('End'); await key('Enter'); r = await R(() => SCR); ok(r === 'main', tag + 'Enter closes the log (' + r + ')');
    // mouse click
    await ulOpenAuto(); await key('End'); let t = await btn('ulclose'); let s = await scr(t.x + t.w / 2, t.y + t.h / 2); await p.mouse.click(s[0], s[1]); await wait(120);
    r = await R(() => SCR); ok(r === 'main', tag + 'a mouse click on GOT IT closes the log (' + r + ')');
    // controller: walk the focus to GOT IT, press A
    await ulOpenAuto(); await R(() => { PAD.fk = '' }); f = await focus('ulclose', '0', 15, 3); if (!f) f = await focus('ulclose', '0', 14, 3);
    await pad(0); r = await R(() => SCR); ok(f && r === 'main', tag + 'controller: the focus ring reaches GOT IT and A closes the log (' + f + ' ' + r + ')'); await padOff();
    // the page buttons: arrows and the controller
    await R(() => { SCR = 'ulog'; UL.pg = 0; UL.back = 'main' }); await wait(80); await key('ArrowRight'); r = await R(() => UL.pg); ok(r === 1, tag + 'ArrowRight turns the page (' + r + ')');
    // controller B and Escape close it too
    await ulOpenAuto(); await pad(1); r = await R(() => SCR); ok(r === 'main', tag + 'controller B closes the log (' + r + ')'); await padOff();
    await ulOpenAuto(); await key('Escape'); r = await R(() => SCR); ok(r === 'main', tag + 'Escape closes the log (' + r + ')');
  }

  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 4).join(' || ') : ''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
