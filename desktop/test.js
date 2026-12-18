// Checks the PC app end to end. Runs from source (npm test) or the built app (npm run test:dist, after npm run dist).
// Each run uses a throwaway save folder, so real saves are never touched, and the updater is off (test-update.js covers
// it). Screenshots go to desktop/test-shots/.
'use strict';
const { _electron: electron } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const os = require('os');
const WebSocket = require('ws');

const PACKAGED = process.argv.includes('--packaged');
const EXE = process.env.XB_EXE || path.join(__dirname, 'dist', 'win-unpacked', 'XENOBROOD.exe');
const SHOTS = path.join(__dirname, 'test-shots');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'xenobrood-test-'));
const SAVES = path.join(DATA, 'saves');
const NET_PORT = 20000 + Math.floor(Math.random() * 20000);
fs.mkdirSync(SHOTS, { recursive: true });

let fails = 0;
function check(name, ok, detail) {
  if (!ok) fails++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail === undefined ? '' : '  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail))));
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const readSave = k => { try { return fs.readFileSync(path.join(SAVES, k + '.json'), 'utf8'); } catch (e) { return null; } };
async function until(fn, ms) { const t = Date.now() + (ms || 5000); while (Date.now() < t) { if (await fn()) return true; await sleep(100); } return !!(await fn()); }

async function launch() {
  const opts = { env: Object.assign({}, process.env, { XB_USER_DATA: DATA, XB_NO_UPDATE: '1', XB_NET_BIND: '127.0.0.1', XB_NET_PORT: String(NET_PORT), XB_NET_UDP: String(NET_PORT) }), timeout: 60000 };
  if (PACKAGED) opts.executablePath = EXE; else opts.args = [__dirname];
  const app = await electron.launch(opts);
  const page = await app.firstWindow();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.waitForFunction(() => window.__xbFrames, null, { timeout: 30000 });
  await until(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible()));
  const game = (src) => page.evaluate(s => window.XBT.run(s), src);
  const winState = () => app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0];
    return { visible: w.isVisible(), max: w.isMaximized(), fs: w.isFullScreen(), menu: w.isMenuBarVisible(), title: w.getTitle(), windows: BrowserWindow.getAllWindows().length };
  });
  // a key press as Windows delivers it (through the app's before-input-event, unlike page.keyboard)
  const press = (keyCode, modifiers) => app.evaluate(({ BrowserWindow }, a) => {
    const wc = BrowserWindow.getAllWindows()[0].webContents;
    wc.sendInputEvent({ type: 'keyDown', keyCode: a.k, modifiers: a.m });
    wc.sendInputEvent({ type: 'keyUp', keyCode: a.k, modifiers: a.m });
  }, { k: keyCode, m: modifiers || [] });
  return { app, page, errs, game, winState, press };
}

(async () => {
  console.log((PACKAGED ? 'packaged app: ' + EXE : 'from source') + '\nsave folder: ' + DATA);

  // ---------- first run ----------
  let r = await launch();
  await sleep(1200);
  let w = await r.winState();
  check('window shows, maximized, no menu bar', w.visible && w.max && !w.menu && !w.fs, w);
  check('window title', w.title === 'XENOBROOD', w.title);
  const host = await r.page.evaluate(() => ({ native: window.__XB_NATIVE, host: window.__XB_HOST, saves: typeof window.__XB_SAVES, errs: window.__xbErrs.length }));
  check('game knows it is the PC app', host.native === true && host.host === 'pc' && host.saves === 'object' && host.errs === 0, host);
  const g = await r.game("function(){return {pc:PCAPP,label:storageLabel(),audio:AU.ctx?AU.ctx.state:'none',mode:MODE,scr:SCR}}");
  check('title screen credit', (await r.game('function(){return CREDITS}')) === 'MADE BY MONSTERTRIDENT');
  check('title screen says saves go to this PC', g.pc === true && g.label === 'SAVES: FILES ON THIS PC' && g.mode === 'title', g);
  check('sound runs without a click', g.audio === 'running', g.audio);
  await r.page.screenshot({ path: path.join(SHOTS, 'title.png') });

  // fullscreen keys (handled by the app, before the game: the update log that opens on a first run stays open)
  const scr0 = await r.game('function(){return MODE+"/"+SCR}');
  await r.press('F11');
  check('F11 turns fullscreen on', await until(async () => (await r.winState()).fs, 3000));
  await r.press('F11');
  check('F11 turns fullscreen off', await until(async () => !(await r.winState()).fs, 3000));
  await r.press('Enter', ['alt']);
  check('Alt+Enter turns fullscreen on', await until(async () => (await r.winState()).fs, 3000));
  await sleep(600);
  await r.page.screenshot({ path: path.join(SHOTS, 'title-fullscreen.png') });
  check('Alt+Enter did not press anything in the game', (await r.game('function(){return MODE+"/"+SCR}')) === scr0, scr0);

  // web links: the app hands them to the normal browser (stubbed here) and opens no window of its own
  await r.app.evaluate(({ shell }) => { global.__opened = []; shell.openExternal = async u => { global.__opened.push(u); }; });
  await r.page.evaluate(() => { window.open('https://example.com/xenobrood'); });
  await sleep(500);
  const opened = await r.app.evaluate(() => global.__opened);
  w = await r.winState();
  check('web link goes to the normal browser', opened.length === 1 && opened[0] === 'https://example.com/xenobrood' && w.windows === 1, { opened, windows: w.windows });

  // saves: options and a battle slot are written to files
  await r.game('function(){OPT.musVol=3;saveOpts();return 1}');
  check('options save to a file', await until(() => (readSave('xbO') || '').includes('"musVol":3'), 4000), readSave('xbO') ? 'xbO.json written' : 'no file');
  await r.game('function(){XBT.start(1,1234,0);MODE="game";SCR="";lastTs=0;return 1}');
  await sleep(1500);
  await r.page.screenshot({ path: path.join(SHOTS, 'battle.png') });
  const saved = await r.game('function(){return XBT.save("xb2")}');
  check('battle saves to slot 2', await until(() => (readSave('xb2') || '').length > 100, 4000), { saved, bytes: (readSave('xb2') || '').length });
  check('save screen label', (await r.game("function(){return savedToDevice()}")) === true);

  // multiplayer pipe: the game page hosts on the network, and a player (here a plain WebSocket) connects
  const sleeps = () => r.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getBackgroundThrottling());
  const pipe = await r.page.evaluate(async () => {
    window.__ev = [];
    if (!window.__XB_NET) return null;
    window.__XB_NET.on((type, data) => window.__ev.push([type, data]));
    return { version: window.__XB_NET.version, host: await window.__XB_NET.hostLan({ name: 'ASH', side: 0, size: 1 }) };
  });
  check('the game can host on the network', !!pipe && /^[0-9a-f]{16}$/.test(pipe.version) && pipe.host.ok && pipe.host.addrs[0] === '127.0.0.1:' + NET_PORT, pipe);
  check('a connected game keeps running while minimized', (await sleeps()) === false);
  const guest = new WebSocket('ws://127.0.0.1:' + NET_PORT), heard = [];
  guest.on('error', () => {});
  guest.on('message', m => heard.push(m.toString()));
  await until(() => heard.length > 0);
  guest.send('hello');
  await until(async () => (await r.page.evaluate(() => window.__ev.length)) >= 2);
  await r.page.evaluate(() => window.__XB_NET && window.__XB_NET.send('hi yourself'));
  await until(() => heard.length > 1);
  guest.close();
  await until(async () => (await r.page.evaluate(() => window.__ev.length)) >= 3);
  const ev = await r.page.evaluate(() => window.__ev);
  check('messages go both ways, and the game hears the player leave', JSON.stringify([ev, heard]) === '[[["peer",null],["msg","hello"],["closed",{"why":"left"}]],["!{\\"k\\":\\"peer\\"}","hi yourself"]]', [ev, heard]);
  check('a game on its own pauses while minimized, as before', (await sleeps()) === true);
  check('no errors in the first run', r.errs.length === 0, r.errs);

  // closing during a battle autosaves it
  fs.rmSync(path.join(SAVES, 'xbA.json'), { force: true });
  await r.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await until(async () => { try { return (await r.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)) === 0; } catch (e) { return true; } }, 6000);
  await r.app.close().catch(() => {});
  check('closing during a battle autosaves it', (readSave('xbA') || '').length > 100, (readSave('xbA') || '').length + ' bytes');
  const ws = JSON.parse(fs.readFileSync(path.join(DATA, 'window.json'), 'utf8'));
  check('fullscreen choice is remembered', ws.fullscreen === true, ws);

  // ---------- second run: everything comes back ----------
  r = await launch();
  await sleep(1200);
  w = await r.winState();
  check('reopens in fullscreen', w.fs === true, w);
  const back = await r.game("function(){const a=slotMeta('xbA'),b=slotMeta('xb2');return {mus:OPT.musVol,auto:!!(a&&!a.bad&&!a.old),slot2:!!(b&&!b.bad&&!b.old),main:SCR}}");
  check('options come back after restart', back.mus === 3, back);
  check('autosave and slot 2 load after restart', back.auto && back.slot2, back);
  await r.page.screenshot({ path: path.join(SHOTS, 'title-continue.png') });
  await r.game('function(){startLoaded("xb2");return 1}');
  await sleep(1200);
  const st = await r.game('function(){return {mode:MODE,err:errMsg||""}}');
  check('slot 2 battle loads', st.mode === 'game' && !st.err, st);
  await r.page.screenshot({ path: path.join(SHOTS, 'battle-loaded.png') });
  await r.press('F11');
  check('F11 leaves fullscreen again', await until(async () => !(await r.winState()).fs, 3000));
  check('no errors in the second run', r.errs.length === 0, r.errs);
  await r.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await sleep(1500);
  await r.app.close().catch(() => {});

  fs.rmSync(DATA, { recursive: true, force: true });
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('TEST CRASHED: ' + (e && e.stack || e)); process.exit(1); });
