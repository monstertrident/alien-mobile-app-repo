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
async function openGame(browser, { viewport = { width: 1280, height: 800 }, init } = {}) {
  const ctx = await browser.newContext({ viewport }), page = await ctx.newPage();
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

module.exports = { ROOT, launch, openGame, diff, check, finish, crash };
