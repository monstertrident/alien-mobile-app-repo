// Shared by the multiplayer tests: a browser with the game in it. Uses Edge (installed on every Windows PC) when
// Playwright's own Chromium is missing.
'use strict';
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const ROOT = path.resolve(__dirname, '..', '..');
const HTML = path.join(ROOT, 'xenobrood.html');

function playwright() {
  for (const m of ['playwright', 'playwright-core', path.join(ROOT, 'desktop', 'node_modules', 'playwright-core')]) {
    try { return require(m); } catch (e) { /* try the next one */ }
  }
  throw new Error('Playwright is missing: run npm install in desktop/');
}

async function launch() {
  const { chromium } = playwright();
  if (fs.existsSync(chromium.executablePath() || '')) return chromium.launch();
  return chromium.launch({ channel: 'msedge' });
}

/**
 * Opens the game in its own context (its own saves and, in practice, its own process).
 * init: a function or {fn, arg} that runs before the game's scripts. page.game(fn, ...args) runs fn inside the game's scope.
 * Any page error or console error is collected in page.errs.
 */
async function openGame(browser, { viewport = { width: 1280, height: 800 }, init, ctx } = {}) {
  ctx = ctx || await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  page.errs = [];
  page.on('pageerror', e => page.errs.push('page error: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') page.errs.push('console: ' + m.text()); });
  if (init) await (init.fn ? page.addInitScript(init.fn, init.arg) : page.addInitScript(init));
  await page.goto(pathToFileURL(HTML).href);
  await page.waitForFunction(() => window.__xbFrames && window.XBT);
  page.game = (fn, ...args) => page.evaluate(([s, a]) => window.XBT.run(s, a), [String(fn), args]);
  return page;
}

/** The first n paths where two plain objects differ, as 'path: a | b'. */
function diff(a, b, n = 10, at = '', out = []) {
  if (out.length >= n || Object.is(a, b)) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diff(a[k], b[k], n, at ? at + '.' + k : k, out);
  } else out.push(`${at}: ${JSON.stringify(a)} | ${JSON.stringify(b)}`.slice(0, 200));
  return out;
}

/**
 * Two games joined by a pipe that stands in for the PC app's network (window.__XB_NET in desktop/preload.js): same calls,
 * same events, messages in order. Returns {A, B, emit(i, type, data), cut(), heal(), close(), tap}; A (0) and B (1) are pages
 * from openGame. delay, jitter: milliseconds each way. names: usernames (null: none yet). versions, saves: [A's, B's].
 * status: what the relay answers (g.status changes it). tap(i, text): sees every message that page i sends.
 */
async function pairGames(browser, { delay = 0, jitter = 0, names = ['ALICE', 'BOB'], versions = ['v1', 'v1'], status = { open: true, why: '', reset: 0 }, viewport = { width: 480, height: 360 }, saves = [null, null], tap = null } = {}) {
  const ends = [], wire = { cut: false, joined: false }, g = { tap, status };
  const emit = (i, type, data) => ends[i].deliver([type, data]);
  function end(i) {
    const e = { page: null, queue: [], busy: false, last: 0 };
    const pump = async () => { // one call into the page at a time keeps the order
      if (e.busy) return; e.busy = true;
      while (e.queue.length) { const l = e.queue.splice(0); try { await e.page.evaluate(l => { for (const [t, d] of l) window.__emit(t, d); }, l); } catch (err) { /* the page is gone */ } }
      e.busy = false;
    };
    e.deliver = ev => {
      const at = Math.max(e.last, Date.now() + delay + Math.random() * jitter); e.last = at;
      const go = () => { e.queue.push(ev); pump(); };
      if (delay || jitter) setTimeout(go, at - Date.now()); else go();
    };
    e.call = (op, arg) => {
      const other = 1 - i;
      if (op === 'send') { if (g.tap) g.tap(i, arg); if (wire.joined && !wire.cut) emit(other, 'msg', arg); return null; }
      if (op === 'status') return g.status;
      if (op === 'hostCode') { if (!g.status.open) return { ok: false, why: g.status.why, reset: g.status.reset }; wire.host = i; return { ok: true, code: 'K7QM2P' }; }
      if (op === 'hostLan') { wire.host = i; wire.info = arg; return { ok: true, addrs: ['192.168.1.20:47777'] }; }
      if (op === 'joinCode' || op === 'joinAddr') {
        if (wire.host === undefined || wire.host === i || (op === 'joinCode' && String(arg).replace(/[^A-Z0-9]/g, '') !== 'K7QM2P')) return { ok: false, why: op === 'joinCode' ? 'none' : 'addr' };
        if (wire.joined) return { ok: false, why: 'full' };
        wire.joined = true; setTimeout(() => { if (wire.joined) { emit(i, 'peer'); emit(other, 'peer'); } }, 5); return { ok: true };
      }
      if (op === 'close') { if (wire.host === i) wire.host = undefined; if (wire.joined) { wire.joined = false; if (!wire.cut) emit(other, 'closed', { why: 'left' }); } return null; }
      return null;
    };
    ends[i] = e; return e;
  }
  const pages = await Promise.all([0, 1].map(async i => {
    const e = end(i), ctx = await browser.newContext({ viewport });
    await ctx.exposeFunction('__call', (op, arg) => e.call(op, arg));
    const page = await openGame(browser, { ctx, init: { fn: ({ version, name, saves }) => {
      let on = null; window.__calls = [];
      window.__emit = (t, d) => { if (on) on(t, d); };
      const c = op => arg => { window.__calls.push(op); return window.__call(op, arg); };
      window.__XB_NET = { version, status: c('status'), hostCode: c('hostCode'), hostLan: c('hostLan'), joinCode: c('joinCode'), joinAddr: c('joinAddr'), findLan: c('findLan'), send: t => { window.__call('send', t); }, close: c('close'), on: f => { on = f; } };
      window.__XB_HOST = 'pc';
      try { if (saves) for (const k in saves) if (localStorage.getItem(k) === null) localStorage.setItem(k, saves[k]); if (name && !localStorage.getItem('xbO')) localStorage.setItem('xbO', JSON.stringify({ name })); } catch (err) { /* no storage */ }
    }, arg: { version: versions[i], name: names[i], saves: saves[i] } } });
    await page.game(() => { OPT.seenV = UL_VERSION; saveOpts(); if (SCR === 'ulog') ulClose(); }); // no update log in the way
    e.page = page; return page;
  }));
  return Object.assign(g, { A: pages[0], B: pages[1], wire, emit, cut() { wire.cut = true; }, heal() { wire.cut = false; }, close: () => Promise.all(pages.map(p => p.context().close())) });
}

let fails = 0;
function check(name, ok, detail) {
  if (!ok) fails++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail === undefined || detail === null ? '' : '  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail))));
  return !!ok;
}
function finish() {
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
}
const crash = e => { console.error('TEST CRASHED: ' + (e && e.stack || e)); process.exit(1); };

module.exports = { ROOT, launch, openGame, pairGames, diff, check, finish, crash };
