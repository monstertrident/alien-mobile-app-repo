// XENOBROOD for Windows: an Electron window around ../xenobrood.html.
//
// Saves use the same bridge as the iPhone (Scriptable) version: preload.js hands the game its saves before
// it starts (window.__XB_NATIVE / __XB_SAVES), the game queues every write, and pump() below pulls the queue
// out of the page and writes one file per save key in %APPDATA%\XENOBROOD\saves.
'use strict';
const { app, BrowserWindow, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { createNet } = require('./net.js');

// Tests point the app at a throwaway folder so they never touch real saves.
if (process.env.XB_USER_DATA) app.setPath('userData', process.env.XB_USER_DATA);

// Packaged: electron-builder copies the game and icon into game/ (see "files" in package.json).
// From source (npm start): they are read straight from the repo.
const GAME_HTML = app.isPackaged ? path.join(__dirname, 'game', 'xenobrood.html') : path.join(__dirname, '..', 'xenobrood.html');
const ICON = app.isPackaged ? path.join(__dirname, 'game', 'xenobrood.ico') : path.join(__dirname, '..', 'icons', 'xenobrood.ico');

const KEY_OK = /^xb[A-Za-z0-9_]{1,24}$/;
const saveDir = () => path.join(app.getPath('userData'), 'saves');
const settingsFile = () => path.join(app.getPath('userData'), 'window.json');

function log(m) { if (process.env.XB_LOG) console.log('[xenobrood] ' + m); }

// ---------- save files ----------
function readSaves() {
  const out = {};
  let names = [];
  try { names = fs.readdirSync(saveDir()); } catch (e) { return out; }
  // a finished file wins over a .tmp left by a write that was cut off
  const keys = new Set(names.map(n => n.replace(/\.json(\.tmp)?$/, '')).filter(k => KEY_OK.test(k)));
  for (const k of keys) {
    for (const p of [path.join(saveDir(), k + '.json'), path.join(saveDir(), k + '.json.tmp')]) {
      try {
        const s = fs.readFileSync(p, 'utf8');
        if (s.length > 1) { out[k] = s; break; }
      } catch (e) { /* missing */ }
    }
  }
  return out;
}

function writeSave(k, v) {
  if (!KEY_OK.test(k)) return;
  const p = path.join(saveDir(), k + '.json'), tmp = p + '.tmp';
  try {
    fs.mkdirSync(saveDir(), { recursive: true });
    if (v === null) {
      fs.rmSync(p, { force: true });
      fs.rmSync(tmp, { force: true });
      return;
    }
    if (typeof v !== 'string') return;
    fs.writeFileSync(tmp, v, 'utf8');
    fs.renameSync(tmp, p); // replaces the old file in one step
  } catch (e) {
    console.error('save ' + k + ': ' + e);
    try { fs.writeFileSync(p, v, 'utf8'); } catch (e2) { console.error('save fallback ' + k + ': ' + e2); }
  }
}

ipcMain.on('xb:read-saves', e => { e.returnValue = readSaves(); });

// ---------- multiplayer (net.js does the work; the game reaches it through preload.js) ----------
const env = process.env;
const net = createNet({
  relayUrl: env.XB_RELAY_URL, // these four are for tests
  port: +env.XB_NET_PORT || undefined,
  udpPort: +env.XB_NET_UDP || undefined,
  bind: env.XB_NET_BIND || undefined,
  emit: (type, data) => {
    if (win && !win.isDestroyed()) win.webContents.send('xb:net-event', type, data);
    keepAwake();
  },
});
// A connected game must keep running while its window is minimized, or the other player would wait for it. Alone, the
// game pauses as it always did.
function keepAwake() {
  if (win && !win.isDestroyed()) win.webContents.setBackgroundThrottling(!net.active());
}
const ours = e => !!win && !win.isDestroyed() && e.sender === win.webContents;
const NET_OPS = ['status', 'hostCode', 'hostLan', 'joinCode', 'joinAddr', 'findLan', 'close'];
ipcMain.handle('xb:net', async (e, op, arg) => {
  if (!ours(e) || !NET_OPS.includes(op)) return null;
  const r = net[op](arg);
  keepAwake();
  try { return await r; } finally { keepAwake(); }
});
ipcMain.on('xb:net-send', (e, text) => { if (ours(e) && typeof text === 'string') net.send(text); });

// Both players must run the same rules: the same game file, in the same JavaScript engine (some maths functions may
// round differently between engine versions).
ipcMain.on('xb:game-version', e => {
  e.returnValue = crypto.createHash('sha256').update(fs.readFileSync(GAME_HTML)).update(process.versions.v8).digest('hex').slice(0, 16);
});

// ---------- window settings (fullscreen is remembered between runs) ----------
function readSettings() {
  try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) || {}; } catch (e) { return {}; }
}
function writeSettings(o) {
  try { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(o)); } catch (e) { /* not important */ }
}

// ---------- the window ----------
let win = null, pumping = false, closing = false, pumpTimer = null;

async function js(code) {
  if (!win || win.isDestroyed()) return null;
  try { return await win.webContents.executeJavaScript(code, true); } catch (e) { return null; }
}

// The game queues every save; this pulls the queue out of the page and writes the files.
async function pump() {
  if (pumping) return;
  pumping = true;
  try {
    const s = await js("(function(){try{return window.__xbBridge?window.__xbBridge.drain():''}catch(e){return ''}})()");
    if (typeof s === 'string' && s[0] === '{') {
      const o = JSON.parse(s);
      for (const k of Object.keys(o)) writeSave(k, o[k]);
      log('saved ' + Object.keys(o).join(','));
      await js('(function(){try{return window.__xbBridge.ack()}catch(e){return 0}})()');
    }
  } catch (e) {
    console.error('pump: ' + e);
  } finally {
    pumping = false;
  }
}

function openOutside(url) {
  if (/^(https?:|mailto:)/i.test(url)) shell.openExternal(url).catch(() => {});
}

function toggleFullscreen() {
  if (!win) return;
  const on = !win.isFullScreen();
  win.setFullScreen(on);
  writeSettings(Object.assign(readSettings(), { fullscreen: on }));
}

function createWindow() {
  const st = readSettings();
  win = new BrowserWindow({
    title: 'XENOBROOD',
    icon: ICON,
    width: 1280,
    height: 800,
    minWidth: 480,
    minHeight: 360,
    show: false,
    backgroundColor: '#07030b',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      autoplayPolicy: 'no-user-gesture-required', // music and sound start without a click
    },
  });
  win.removeMenu();

  win.once('ready-to-show', () => {
    win.maximize();
    if (st.fullscreen) win.setFullScreen(true);
    win.show();
    win.focus();
  });

  // F11 or Alt+Enter: fullscreen on/off. Handled here so the game never sees them.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
      event.preventDefault();
      if (!input.isAutoRepeat) toggleFullscreen();
    }
  });

  // Web links open in the normal browser; the window itself never leaves the game.
  win.webContents.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (event, url) => {
    if (url !== win.webContents.getURL()) { event.preventDefault(); openOutside(url); }
  });

  // Closing: let the game autosave a running battle (its pagehide handler), write the files, then close.
  win.on('close', event => {
    if (closing) return;
    event.preventDefault();
    closing = true;
    const done = () => { if (win && !win.isDestroyed()) win.destroy(); };
    const timeout = setTimeout(done, 3000);
    js("(function(){try{window.dispatchEvent(new Event('pagehide'))}catch(e){}return 1})()")
      .then(() => pump())
      .finally(() => {
        clearTimeout(timeout);
        const online = net.active();
        net.close();
        setTimeout(done, online ? 200 : 0); // time for the goodbye to reach the other player
      });
  });
  win.on('closed', () => { win = null; net.findLan(false); net.close(); if (pumpTimer) clearInterval(pumpTimer); });

  win.webContents.on('render-process-gone', (e, d) => console.error('game process ended: ' + d.reason));
  win.webContents.on('did-start-navigation', d => { if (d.isMainFrame && !d.isSameDocument) { net.findLan(false); net.close(); keepAwake(); } }); // a reload leaves the match
  win.loadFile(GAME_HTML);
  pumpTimer = setInterval(pump, 700);
}

// ---------- auto-update ----------
// The installed app checks the repo's GitHub Releases ("publish" in package.json) a few seconds after it starts and
// every 6 hours. A newer version downloads in the background, Windows shows a notification, and it installs when the
// game is closed; the next start is the new version. Saves are in %APPDATA%, so updates never touch them.
// XB_NO_UPDATE turns it off (tests); XB_UPDATE_URL points it at a local folder of releases (the updater test).
function startUpdater() {
  if (!app.isPackaged || process.env.XB_NO_UPDATE) return;
  let autoUpdater;
  try { ({ autoUpdater } = require('electron-updater')); } catch (e) { console.error('updater: ' + e); return; }
  if (process.env.XB_UPDATE_URL) autoUpdater.setFeedURL({ provider: 'generic', url: process.env.XB_UPDATE_URL });
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('error', e => log('update check failed: ' + (e && e.message || e)));
  autoUpdater.on('update-available', i => log('update available ' + i.version));
  autoUpdater.on('update-not-available', i => log('up to date ' + i.version));
  autoUpdater.on('update-downloaded', i => log('update ready ' + i.version));
  // the test feed skips the Windows notification
  const check = () => (process.env.XB_UPDATE_URL ? autoUpdater.checkForUpdates() : autoUpdater.checkForUpdatesAndNotify({
    title: 'XENOBROOD update ready',
    body: 'Version {version} installs when you close the game.',
  })).catch(e => log('update check failed: ' + (e && e.message || e)));
  setTimeout(check, 4000);
  setInterval(check, 6 * 60 * 60 * 1000);
}

// One copy at a time, so two windows never write the same save files.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  Menu.setApplicationMenu(null);
  app.whenReady().then(() => { createWindow(); startUpdater(); });
  app.on('window-all-closed', () => app.quit());
}
