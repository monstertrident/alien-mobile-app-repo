// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-purple; icon-glyph: bug;

// XENOBROOD - a retro sci-fi strategy game. You are the alien queen.
// Runs fully offline. Your saves are files in Scriptable's own folder:
// Files app > On My iPhone > Scriptable > xenobrood_saves
// The whole game is inside the HTML below. Do not edit those lines.

const HTML = [
/*__HTML_LINES__*/
].join("\n");

const fm = FileManager.local();
const DIR = fm.joinPath(fm.documentsDirectory(), "xenobrood_saves");
const KEYS = ["xb1", "xb2", "xb3", "xbA", "xbC", "xbO"];

function ensureDir() {
  try { if (!fm.fileExists(DIR)) fm.createDirectory(DIR, true); } catch (e) { console.error("save folder: " + e); }
}

function pathFor(k) { return fm.joinPath(DIR, k + ".json"); }

function readSaves() {
  const out = {};
  ensureDir();
  for (const k of KEYS) {
    for (const p of [pathFor(k), pathFor(k) + ".tmp"]) {
      try {
        if (fm.fileExists(p)) {
          const s = fm.readString(p);
          if (typeof s === "string" && s.length > 1) { out[k] = s; break; }
        }
      } catch (e) { console.error("read " + k + ": " + e); }
    }
  }
  return out;
}

function writeSave(k, v) {
  if (KEYS.indexOf(k) < 0) return;
  ensureDir();
  const p = pathFor(k), tmp = p + ".tmp";
  try {
    if (v === null) {
      if (fm.fileExists(p)) fm.remove(p);
      if (fm.fileExists(tmp)) fm.remove(tmp);
      return;
    }
    if (typeof v !== "string") return;
    fm.writeString(tmp, v);
    if (fm.fileExists(p)) fm.remove(p);
    fm.move(tmp, p);
  } catch (e) {
    console.error("write " + k + ": " + e);
    try { fm.writeString(p, v); } catch (e2) { console.error("write fallback " + k + ": " + e2); }
  }
}

// Saves are handed to the page before it loads, as a JS object literal.
// "<" and the two JS line separators are escaped so the data can never close the script tag.
function safeJSON(o) {
  return JSON.stringify(o).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

function sleep(ms) { return new Promise(resolve => Timer.schedule(ms, false, resolve)); }

const inject = "window.__XB_NATIVE=true;window.__XB_SAVES=" + safeJSON(readSaves()) + ";";
const page = HTML.replace("/*__XB_INJECT__*/", () => inject);

const wv = new WebView();
let open = true, gameRan = false;
const T0 = Date.now(), LOG = [];
function note(t) { const l = ((Date.now() - T0) / 1000).toFixed(1) + "s " + t; LOG.push(l); console.log("XENOBROOD " + l); }
function within(p, ms, v) { return Promise.race([p, sleep(ms).then(() => v)]); }
async function js(code, ms) {
  try { const r = await within(wv.evaluateJavaScript(code, false), ms || 3000, "timeout"); return r == null ? "null" : String(r); }
  catch (e) { return "error " + e; }
}

// A tiny loading screen, shown first so something is on screen at once.
const SPLASH = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
  '<style>html,body{margin:0;height:100%;background:#1a0a2e;color:#b9a6d6;font:bold 15px/1.6 Menlo,Courier,monospace;text-align:center}' +
  'body{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;white-space:pre-wrap}' +
  'h1{color:#7cff4f;font-size:30px;letter-spacing:5px;margin:0 0 14px;text-shadow:0 3px 0 #1d5a17}</style></head>' +
  '<body><h1>XENOBROOD</h1><div id="m">WAKING THE HIVE...</div></body></html>';

// The game queues every save; this pulls the queue out of the page and writes the files.
async function pump() {
  const s = await js("(function(){try{return window.__xbBridge?window.__xbBridge.drain():''}catch(e){return ''}})()", 2500);
  if (s && s[0] === "{") {
    try {
      const o = JSON.parse(s);
      for (const k of Object.keys(o)) writeSave(k, o[k]);
      await js("(function(){try{return window.__xbBridge.ack()}catch(e){return 0}})()", 2500);
    } catch (e) { note("save error " + e); }
  }
}

// Asks the game to check it is sized to the screen and drawing; it restarts its own loop if frames stalled.
async function kick(log) {
  const s = await js("(function(){try{return window.__xbKick?window.__xbKick():'no game'}catch(e){return 'check failed: '+e}})()", 2500);
  try { if (JSON.parse(s).booted === 1) gameRan = true; } catch (e) {}
  if (log) note("status " + s);
  return s;
}

// Writes the game into the page that is already on screen, in pieces, showing progress.
async function injectGame() {
  const CH = 50000, n = Math.ceil(page.length / CH);
  let r = await js("(function(){window.__xbC=[];return 'ok'})()", 3000);
  if (r !== "ok") return "start " + r;
  for (let i = 0; i < n; i++) {
    r = await js("(function(){window.__xbC.push(" + JSON.stringify(page.slice(i * CH, (i + 1) * CH)) + ");var m=document.getElementById('m');if(m)m.textContent='LOADING THE HIVE " + (i + 1) + "/" + n + "';return 'ok'})()", 5000);
    if (r !== "ok") return "piece " + (i + 1) + " " + r;
  }
  r = await js("(function(){var h=window.__xbC.join('');window.__xbC=null;document.open();document.write(h);document.close();return 'ok'})()", 10000);
  return r === "ok" ? "ok" : "write " + r;
}

note("start, game " + Math.round(page.length / 1024) + " KB");
note("splash " + await within(wv.loadHTML(SPLASH).then(() => "loaded", e => "error " + e), 3000, "timeout"));
const shown = wv.present(true).then(() => { open = false; }, () => { open = false; });
await sleep(400);
let alive = await js("(function(){return document.getElementById('m')?'yes':'no'})()", 2500);
note("splash alive " + alive);
if (alive !== "yes") {
  // loadHTML gave no page: start from a blank page and write the loading screen into it.
  note("blank " + await within(wv.loadURL("about:blank").then(() => "loaded", e => "error " + e), 3000, "timeout"));
  alive = await js("(function(){document.open();document.write(" + JSON.stringify(SPLASH) + ");document.close();return document.getElementById('m')?'yes':'no'})()", 3000);
  note("splash written " + alive);
}
note("inject " + await injectGame());
await sleep(700);
await kick(true);
if (!gameRan && open) {
  // Second way in: load the whole game page directly, now that the view is on screen.
  note("loadHTML " + await within(wv.loadHTML(page).then(() => "loaded", e => "error " + e), 8000, "timeout"));
  await sleep(700);
  await kick(true);
}
if (!gameRan && open) {
  await js("(function(){var m=document.getElementById('m');if(m)m.textContent='THE HIVE COULD NOT WAKE.\\nTAP X. A MESSAGE WILL EXPLAIN.';return 1})()", 2000);
}
let ticks = 0;
while (open) {
  if (ticks < 12) await kick(ticks === 1 || ticks === 4 || ticks === 11);
  await pump();
  await Promise.race([sleep(700), shown]);
  ticks++;
}
await within(pump(), 1500, null);
note(gameRan ? "closed, saves written" : "closed, game never started");
try { ensureDir(); fm.writeString(fm.joinPath(DIR, "last_launch.txt"), LOG.join("\n")); } catch (e) {}
if (!gameRan) {
  const a = new Alert();
  a.title = "XENOBROOD could not start";
  a.message = "Try: swipe Scriptable away in the app switcher, open it again and run XENOBROOD. If it still fails, tap Copy details and send them to Claude.\n\n" + LOG.slice(-8).join("\n");
  a.addAction("Copy details");
  a.addCancelAction("Close");
  try { if (await a.presentAlert() === 0) Pasteboard.copy(LOG.join("\n")); } catch (e) {}
}
Script.complete();
