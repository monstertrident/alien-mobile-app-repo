// Two PC apps play each other over a real connection on this PC: the whole way from the title screen to the end of a battle.
//   node test-mp.js            all three, one after the other
//   node test-mp.js code       with a room code, through the relay (relay/local.js, the same rules as the one online)
//   node test-mp.js lan        by address, straight from one app to the other
//   node test-mp.js window     one window minimized, then closed; a single-player battle still pauses when minimized
//   node test-mp.js live       with a room code, through the relay that is online (only when asked: it uses up some of the free day)
// Every app gets its own throwaway folders, so real saves are never touched. The windows are muted. Screenshots go to
// desktop/test-shots/.
'use strict';
const { _electron: electron } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');
const { spawnSync } = require('child_process');
const { check, finish, crash } = require('../test/lib/browser.js');
const { click, find, shows, until, type, key, drive } = require('../test/lib/player.js');

const SHOTS = path.join(__dirname, 'test-shots');
const PORT = 20000 + Math.floor(Math.random() * 20000);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const temp = [];
fs.mkdirSync(SHOTS, { recursive: true });

/** Starts the app as a player called name. i: 0 or 1, for its port and its place on the screen. relayUrl: LIVE keeps the app's own. */
const LIVE = 'live';
async function player(name, i, relayUrl) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xenobrood-mp-')), saves = path.join(dir, 'data', 'saves');
  temp.push(dir);
  fs.mkdirSync(path.join(dir, 'local'));
  const env = Object.assign({}, process.env, {
    XB_USER_DATA: path.join(dir, 'data'), LOCALAPPDATA: path.join(dir, 'local'), XB_NO_UPDATE: '1', XB_RELAY_URL: relayUrl || 'http://127.0.0.1:9',
    XB_NET_BIND: '127.0.0.1', XB_NET_PORT: String(PORT + i), XB_NET_UDP: String(PORT + 10),
  });
  if (relayUrl === LIVE) delete env.XB_RELAY_URL;
  const app = await electron.launch({ args: [__dirname], timeout: 120000, env });
  const page = await app.firstWindow();
  page.setDefaultTimeout(120000);
  page.errs = [];
  page.on('console', m => { if (m.type() === 'error') page.errs.push('console: ' + m.text()); });
  page.on('pageerror', e => page.errs.push('page error: ' + e.message));
  page.game = (fn, ...args) => page.evaluate(([s, a]) => window.XBT.run(s, a), [String(fn), args]);
  await page.waitForFunction(() => window.__xbFrames && window.XBT, null, { timeout: 120000 });
  // the test tool tells every page that it is visible and in front; here the page must hear the truth from Windows
  await (await page.context().newCDPSession(page)).send('Emulation.setFocusEmulationEnabled', { enabled: false });
  const win = (what, ...a) => app.evaluate(({ BrowserWindow }, [what, a]) => { const w = BrowserWindow.getAllWindows()[0]; return w ? w[what](...a) : null; }, [what, a]);
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.setAudioMuted(true));
  for (let t = 0; t < 100 && !await win('isVisible'); t++) await sleep(100);
  await win('unmaximize'); await win('setBounds', { x: 40 + i * 700, y: 60, width: 900, height: 640 });
  for (let t = 0; t < 200 && !await find(page, 'mp'); t++) { await page.game(() => { OPT.seenV = UL_VERSION; if (SCR === 'ulog') ulClose(); }); await sleep(50); } // no update log in the way
  // what this player sends: how many orders, and the checksum of every tenth turn
  await page.game(() => { const f = mpSend, w = window.__sent = { all: 0, orders: 0, sums: {} }; mpSend = m => { w.all++; if (m.k === 't') { w.orders += m.o.length; if (m.c) w.sums[m.e + ':' + m.c[0]] = m.c[1]; } return f(m); }; });
  return {
    name, page, app, win,
    saved: () => { try { return fs.readdirSync(saves).sort(); } catch (e) { return []; } },
    shot: n => page.screenshot({ path: path.join(SHOTS, 'mp-' + n + '.png') }),
    close: () => win('close').catch(() => {}),
  };
}

/** MULTIPLAYER, then the first-time question for a username. */
async function toMenu(p) {
  await click(p.page, 'mp');
  await until(p.page, 'the screen', () => SCR === 'mp' || SCR === 'mpname');
  if (await p.page.game(() => SCR === 'mpname')) { await p.page.keyboard.press('Control+A'); await type(p.page, p.name); await click(p.page, 'mpnameok'); }
  await until(p.page, 'the MULTIPLAYER screen', () => SCR === 'mp' && OPT.name.length > 2);
}
async function start(H, J, side, seed = 7) {
  for (const p of [H, J]) await until(p.page, 'the lobby', () => MP.st === 'lobby');
  await shows(H.page, 'the host reads who joined', new RegExp(J.name.toUpperCase() + ' JOINED'));
  await H.page.game(seed => { window.__rnd = Math.random; Math.random = mulberry32(seed); }, seed); // the same battle every time
  await click(H.page, 'mpstart'); await until(H.page, 'the head start', () => MP.st !== 'lobby'); await H.page.game(() => { Math.random = window.__rnd; });
  for (const p of [H, J]) await until(p.page, 'the battle', () => MP.st === 'play', 240000);
  check('each plays the side picked by the host', (await H.page.game(() => G.pt)) === side && (await J.page.game(() => G.pt)) === 1 - side);
}
async function chat(from, to, s) {
  await from.page.game(() => { UI.menu = UI.place = ''; });
  await key(from.page, 'Enter'); await type(from.page, s); await key(from.page, 'Enter');
  await until(to.page, 'the chat line', new Function('return MP.log.some(l=>l.s===' + JSON.stringify(s.toUpperCase()) + ')'));
  check(from.name + ' writes, ' + to.name + ' reads it', true, s);
}
function equalSums(a, b, least) {
  const A = a.sums, B = b.sums, both = Object.keys(A).filter(k => k in B), bad = both.filter(k => A[k] !== B[k]);
  check('every checksum equal', !bad.length && both.length >= least, { same: both.length - bad.length, bad: bad.slice(0, 5) });
}
const noErrors = (...ps) => { const e = ps.flatMap(p => p.page.errs); check('no errors', !e.length, e.slice(0, 5)); };

/**
 * The bots play to the end. Equal bots can fight for hours, so either the Brood's stops giving orders after stop minutes, or
 * VERTX's player surrenders through the menu after giveUp minutes.
 */
async function wholeBattle(H, J, { seed, stop, giveUp }) {
  const t0 = Date.now(), ps = [H, J]; let gave = false;
  await Promise.all(ps.map((p, i) => p.page.game(drive, seed + i, stop ? 0 : -1, stop || 0)));
  for (let last = 0; ;) {
    const s = await Promise.all(ps.map(p => p.page.game(() => ({ over: G.over, st: MP.st, t: Math.round(G.stats.time), side: G.pt }))));
    if (s.every(v => v.over) || s.some(v => v.st === 'lost')) break;
    if (s[0].t > 60 * 60) { console.log('  60 minutes without a winner'); break; }
    if (giveUp && !gave && s[0].t > giveUp * 60) {
      gave = true; const v = ps[s.findIndex(x => x.side === 1)].page;
      await click(v, 'menu'); await click(v, 'mpsur'); await click(v, 'cyes');
    }
    if (s[0].t - last >= 300) { last = s[0].t; console.log(`  ${Math.round(last / 60)} min of battle, ${Math.round((Date.now() - t0) / 1000)} s`); }
    await sleep(400);
  }
  const r = await Promise.all(ps.map(p => p.page.game(() => ({ over: G.over, won: G.won, side: G.pt, st: MP.st, syncs: MP.syncs, t: Math.round(G.stats.time), lost: G.stats.lost, kills: G.stats.kills }))));
  check('fought to the end on both PCs', r.every(v => v.over && v.st === 'end'), r);
  check('one won, the other lost, at the same moment', r[0].won + r[1].won === 1 && Math.abs(r[0].t - r[1].t) <= (gave ? 1 : 0)); // a surrender reaches the other PC a little later
  check('never out of sync', r.every(v => !v.syncs));
  const [a, b] = await Promise.all(ps.map(p => p.page.evaluate(() => window.__sent)));
  equalSums(a, b, 60);
  check('both gave orders', a.orders > 50 && b.orders > 50, [a.orders, b.orders]);
  for (const p of ps) await until(p.page, 'the end screen', () => MODE === (G.won ? 'victory' : 'over'), 60000);
  await Promise.all(ps.map((p, i) => p.shot('end-' + i)));
  const w = r[0].won ? H : J, l = r[0].won ? J : H;
  await shows(w.page, 'the winner reads it', new RegExp('VICTORY OVER ' + l.name.toUpperCase())); await shows(l.page, 'the loser too', new RegExp('DEFEATED BY ' + w.name.toUpperCase()));
  await sleep(1500);
  check('no save file from a multiplayer battle', ps.every(p => p.saved().join() === 'xbO.json'), ps.map(p => p.saved()));
}

const SCENES = {
  async code() {
    const load = f => import(pathToFileURL(path.join(__dirname, '..', 'relay', f)).href), { startLocalRelay } = await load('local.js'), { LIMITS } = await load('src/core.js');
    const relay = await startLocalRelay({ limits: { ...LIMITS, requests: 1e9, perSecond: 1e4 } }); // the bots play far faster than the clock ('window' checks the real pace)
    const [H, J] = await Promise.all([player('Ash', 0, relay.url), player('Queen_1', 1, relay.url)]);
    await toMenu(H); await toMenu(J);
    await click(H.page, 'mpside', 1); await click(H.page, 'mpsize', 'small'); await click(H.page, 'mphost', 'code');
    await until(H.page, 'a room code', () => MP.st === 'open' && !!MP.code);
    const code = await H.page.game(() => MP.code); await H.shot('code');
    await click(J.page, 'mpcode'); await type(J.page, code.toLowerCase()); await click(J.page, 'mpjoin');
    await start(H, J, 1, 15); await chat(H, J, 'good luck'); await chat(J, H, 'you too');
    await wholeBattle(H, J, { seed: 15, stop: 4 }); await chat(H, J, 'good game');
    noErrors(H, J); await H.close(); await J.close(); await relay.close();
  },

  async live() {
    const [H, J] = await Promise.all([player('Ash', 0, LIVE), player('Queen_1', 1, LIVE)]);
    await toMenu(H); await toMenu(J);
    await click(H.page, 'mpside', 1); await click(H.page, 'mpsize', 'small'); await click(H.page, 'mphost', 'code');
    await until(H.page, 'a room code from the relay', () => MP.st === 'open' && !!MP.code);
    const code = await H.page.game(() => MP.code);
    await click(J.page, 'mpcode'); await type(J.page, code.toLowerCase()); await click(J.page, 'mpjoin');
    await start(H, J, 1, 15); await chat(H, J, 'good luck'); await chat(J, H, 'you too');
    // the battle runs at its normal speed here; the bots only give orders, twice a second
    await Promise.all([H, J].map((p, i) => p.page.game(seed => { const R = mulberry32(seed); let next = 0; window.__bot = setInterval(() => { if (MP.st === 'play' && !MP.hold && MP.n >= next) { next = MP.n + 5; mpBot(G.pt, .5, R); } }, 50); }, 15 + i)));
    // frames: how long each stood still by itself (this PC was busy). waits: how long a turn waited for the other player
    await Promise.all([H, J].map(p => p.page.game(() => { const o = window.__still = { frames: 0, waits: [] }; let w = 0, l = performance.now(); const f = () => { const t = performance.now(); if (t - l > 120) o.frames += Math.round(t - l); l = t; if (MP.wait > 0) w = MP.wait; else { if (w > .04) o.waits.push(Math.round(w * 1000)); w = 0; } requestAnimationFrame(f); }; f(); })));
    const turns = () => Promise.all([H, J].map(p => p.page.game(() => MP.n))), t = Date.now(), a = await turns(); await sleep(45000); const b = await turns(), s = (Date.now() - t) / 1000;
    const pace = b.map((v, i) => +((v - a[i]) / s).toFixed(1)); check('over the internet the battle keeps its speed, 10 turns a second', pace.every(v => v > 9), pace); // a busy PC costs some
    const still = await Promise.all([H, J].map(p => p.page.evaluate(() => window.__still))); check('hardly a turn waits for the other player', still.every((o, i) => o.waits.length < (b[i] - a[i]) * .1), still.map(o => ({ msThisPcStoodStill: o.frames, waits: o.waits.length, longest: Math.max(0, ...o.waits) })));
    const net = await Promise.all([H, J].map(p => p.page.game(() => ({ delay: MP.d, ping: Math.round(Math.max(...MP.rtt)), syncs: MP.syncs })))); check('never out of sync', net.every(v => !v.syncs), net);
    await click(H.page, 'menu'); await click(H.page, 'mpsur'); await click(H.page, 'cyes');
    for (const p of [H, J]) await until(p.page, 'the end screen', () => MODE === (G.won ? 'victory' : 'over'), 60000);
    await shows(J.page, 'the winner reads it', /VICTORY OVER ASH/); await shows(H.page, 'the loser too', /DEFEATED BY QUEEN_1/);
    const [x, y] = await Promise.all([H, J].map(p => p.page.evaluate(() => window.__sent))); equalSums(x, y, 30); check('both gave orders', x.orders > 10 && y.orders > 10, [x.orders, y.orders]);
    noErrors(H, J); await H.close(); await J.close();
  },

  async lan() {
    const [H, J] = await Promise.all([player('Ripley', 0), player('Drone', 1)]);
    await toMenu(H); await toMenu(J);
    await click(H.page, 'mpside', 0); await click(H.page, 'mpsize', 'small'); await click(H.page, 'mphost', 'lan');
    await until(H.page, 'the address', () => MP.addrs.length > 0);
    const addr = await H.page.game(() => MP.addrs[0]); check('the host sees its address', addr === '127.0.0.1:' + PORT, addr); await H.shot('lan');
    await click(J.page, 'mpaddr'); await type(J.page, addr); await click(J.page, 'mpaddrok');
    await start(H, J, 0, 13); await chat(J, H, 'hi'); await chat(H, J, 'hello there');
    await wholeBattle(H, J, { seed: 13, giveUp: 25 });
    noErrors(H, J); await H.close(); await J.close();
  },

  async window() {
    const [H, J] = await Promise.all([player('Anna', 0), player('Ben', 1)]);
    await toMenu(H); await toMenu(J);
    await click(H.page, 'mpside', 1); await click(H.page, 'mpsize', 'small'); await click(H.page, 'mphost', 'lan');
    await until(H.page, 'the address', () => MP.addrs.length > 0);
    await click(J.page, 'mpaddr'); await type(J.page, '127.0.0.1:' + PORT); await click(J.page, 'mpaddrok');
    await start(H, J, 1); await Promise.all([H.shot('battle-0'), J.shot('battle-1')]);

    // turns per second on both, over some seconds. 10 is full speed; a busy PC is slower, so minimized is compared with visible
    const speed = async s => {
      const n = () => Promise.all([H, J].map(p => p.page.game(() => MP.n))), t = Date.now(), a = await n(); await sleep(s * 1000);
      const b = await n(), d = (Date.now() - t) / 1000; return b.map((v, i) => +((v - a[i]) / d).toFixed(1));
    };
    await sleep(3000); const seen = await speed(10);
    await J.win('minimize'); check('one window is minimized', await J.win('isMinimized')); await sleep(1500);
    const sent = () => Promise.all([H, J].map(p => p.page.evaluate(() => window.__sent.all))), t = Date.now(), s0 = await sent();
    const away = await speed(30), s1 = await sent(), rate = (s1[0] + s1[1] - s0[0] - s0[1]) / (Date.now() - t) * 1000;
    check('both together send less than the 22 messages a second the relay lets through', rate > 1 && rate < 21.9, rate.toFixed(2));
    check('the battle runs on at the same speed for both', away.every((r, i) => r > seen[i] * .75 && r > 1), { turnsPerSecond: { visible: seen, minimized: away }, full: 10 });
    check('and nobody sees a lost connection', await H.page.game(() => MP.st) === 'play' && await J.page.game(() => MP.st) === 'play');
    await J.win('restore');

    await J.close(); await until(H.page, 'the end screen', () => MODE === 'victory', 60000);
    await shows(H.page, 'closing the window ends the battle for the other', /VICTORY OVER BEN/); await shows(H.page, 'who reads why', /BEN LEFT/);
    await click(H.page, 'endcont'); await until(H.page, 'the MULTIPLAYER screen', () => SCR === 'mp'); await click(H.page, 'mpback');

    noErrors(H); await H.close();

    // A single-player battle after a match, in the app alone: the test tool changes how minimized windows behave
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xenobrood-mp-')); temp.push(dir); fs.mkdirSync(path.join(dir, 'local'));
    const r = spawnSync(require('electron'), [__filename], { encoding: 'utf8', timeout: 90000, env: Object.assign({}, process.env, { XB_USER_DATA: path.join(dir, 'data'), LOCALAPPDATA: path.join(dir, 'local'), XB_NO_UPDATE: '1', XB_NET_BIND: '127.0.0.1', XB_NET_PORT: String(PORT + 2), XB_NET_UDP: String(PORT + 10) }) });
    const m = /ALONE (.*)/.exec(r.stdout || ''), o = m ? JSON.parse(m[1]) : null;
    check('a single-player battle after a match still pauses when minimized', !!o && o.seen === 'hidden' && o.scr === 'pause' && o.moved === 0, o || String(r.stderr || r.error).slice(0, 300));
  },
};

/** Run by Electron itself (see 'window'): the real app, a match that ends, then a single-player battle that gets minimized. */
function alone() {
  const { app, BrowserWindow } = require('electron');
  require('./main.js');
  app.whenReady().then(async () => {
    let w; while (!(w = BrowserWindow.getAllWindows()[0]) || !w.isVisible()) await sleep(200);
    await sleep(1500); w.webContents.setAudioMuted(true);
    const js = s => w.webContents.executeJavaScript(s, true);
    await js("__XB_NET.hostLan({ name: 'ASH', side: 0, size: 1 })"); const on = w.webContents.getBackgroundThrottling(); await js('__XB_NET.close()');
    await js("XBT.run('()=>{XBT.start(1,1234,0);MODE=\"game\";SCR=\"\";lastTs=0}');1"); await sleep(1500);
    w.minimize(); await sleep(1500);
    const look = () => js("XBT.run('()=>[G.t,SCR,document.visibilityState]')"), a = await look(); await sleep(3000); const b = await look();
    console.log('ALONE ' + JSON.stringify({ duringMatch: on, t: b[0], moved: b[0] - a[0], scr: b[1], seen: b[2] }));
    app.exit(0);
  }).catch(e => { console.error(e); app.exit(1); });
}

if (process.versions.electron) alone();
else (async () => {
  const which = process.argv[2];
  if (which && !SCENES[which]) throw new Error('unknown: ' + which + '; one of ' + Object.keys(SCENES).join(', '));
  for (const k of which ? [which] : Object.keys(SCENES).filter(k => k !== 'live')) { console.log('---------- ' + k); await SCENES[k](); }
  await sleep(1500);
  for (const d of temp) try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { /* an app is still closing; the system clears it */ }
  finish();
})().catch(crash);
