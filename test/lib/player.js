// What a player does, for the multiplayer tests: real clicks and key presses on a game page, reading what the screen says,
// and a bot that plays a whole battle. A page has game(fn, ...args), which runs fn inside the game's scope.
'use strict';
const { check } = require('./browser.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const btns = p => p.evaluate(() => XBT.btns());
const find = async (p, act, arg) => (await btns(p)).find(b => b.act === act && (arg === undefined || String(b.arg) === String(arg)));
/** Waits for a button and clicks it. */
async function click(p, act, arg) {
  for (let i = 0; i < 200; i++) {
    const b = await find(p, act, arg);
    if (b) { const [x, y] = await p.evaluate(b => XBT.toScreen(b.x + b.w / 2, b.y + b.h / 2), b); await p.mouse.click(x, y); await sleep(60); return b; }
    await sleep(50);
  }
  throw new Error('no button ' + act + ' ' + arg + '; there are ' + (await btns(p)).map(b => b.act + ':' + b.arg).join(' ') + ' on ' + await p.game(() => MODE + '/' + SCR));
}
/** Every text drawn on the screen during one frame, joined. */
const screen = p => p.game(() => new Promise(done => {
  const t = txt0, seen = []; txt0 = function (s, ...a) { seen.push(String(s)); return t.call(this, s, ...a); };
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => { txt0 = t; done([...new Set(seen)].join(' | ').toUpperCase()); })));
}));
async function shows(p, name, re, ms = 8000) {
  const end = Date.now() + ms; let s;
  do { s = await screen(p); if (re.test(s)) return check(name, true); await sleep(100); } while (Date.now() < end);
  return check(name, false, s.slice(0, 600));
}
const hides = async (p, name, re) => { const s = await screen(p); return check(name, !re.test(s), re.test(s) ? s.slice(0, 600) : undefined); };
async function until(p, label, fn, ms = 60000) {
  const end = Date.now() + ms;
  while (!await p.game(fn)) { if (Date.now() > end) throw new Error(label + ': ' + JSON.stringify(await p.game(() => ({ st: MP.st, mode: MODE, scr: SCR, err: MP.err, errMsg }))) + ' ' + p.errs.slice(0, 3)); await sleep(50); }
}
const type = async (p, s) => { await p.keyboard.type(s); await sleep(60); };
const key = async (p, k) => { await p.keyboard.press(k); await sleep(60); };

// ---------- inside the game ----------
/**
 * The test bot plays this page's side, and the steps run as fast as the other page's turns arrive. Two bots of equal strength
 * can fight for hours, so the Brood's can stop (loser 0): after stopAt minutes it gives no more orders. Not VERTX's: the hive
 * grows by killing, and without an enemy it never gets strong enough to reach the mothership.
 */
function drive(seed, loser = -1, stopAt = 0) {
  const R = mulberry32(seed), ch = new MessageChannel();
  let next = 0, ep = 0;
  window.__drive = 1;
  ch.port1.onmessage = () => {
    if (!window.__drive) return;
    const t = performance.now();
    while (MP.st === 'play' && MP.on && !G.over && performance.now() - t < 40) {
      if (MP.ep !== ep) { ep = MP.ep; next = 0; }
      if (MP.n >= next && !MP.hold) { next = MP.n + 5; if (G.pt !== loser || G.stats.time < stopAt * 60) mpBot(G.pt, .5, R); }
      if (!mpFrame(10 * STEP)) break;
    }
    if (MP.st === 'play') setTimeout(() => ch.port2.postMessage(0), MP.wait > 0 ? 1 : 0);
  };
  ch.port2.postMessage(0);
}

module.exports = { btns, find, click, screen, shows, hides, until, type, key, drive };
