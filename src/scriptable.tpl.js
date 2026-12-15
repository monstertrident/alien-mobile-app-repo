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
let open = true;

// The game queues every save; this pulls the queue out of the page and writes the files.
async function pump() {
  try {
    const s = await wv.evaluateJavaScript("(function(){try{return window.__xbBridge?window.__xbBridge.drain():''}catch(e){return ''}})()", false);
    if (typeof s === "string" && s.length) {
      const o = JSON.parse(s);
      for (const k of Object.keys(o)) writeSave(k, o[k]);
      await wv.evaluateJavaScript("(function(){try{return window.__xbBridge.ack()}catch(e){return 0}})()", false);
    }
  } catch (e) { /* the page may be busy or closing */ }
}

// Asks the game to check it is sized to the screen and drawing; it restarts its own loop if frames stalled.
async function kick(log) {
  try {
    const s = await wv.evaluateJavaScript("(function(){try{return window.__xbKick?window.__xbKick():'game not started yet'}catch(e){return 'check failed: '+e}})()", false);
    if (log) console.log("XENOBROOD status: " + s);
  } catch (e) { if (log) console.log("XENOBROOD status check: " + e); }
}

console.log("XENOBROOD: loading the game (" + Math.round(page.length / 1024) + " KB)");
// Never wait forever for the page: after a few seconds it is shown anyway and finishes loading on screen.
const loaded = wv.loadHTML(page).then(() => "loaded", e => "load error: " + e);
const first = await Promise.race([loaded, sleep(4000).then(() => "still loading")]);
console.log("XENOBROOD: " + first + ", opening the game");
const shown = wv.present(true).then(() => { open = false; }, () => { open = false; });
let ticks = 0;
while (open) {
  if (ticks < 12) await kick(ticks === 1 || ticks === 4 || ticks === 11);
  await pump();
  await Promise.race([sleep(700), shown]);
  ticks++;
}
await Promise.race([pump(), sleep(1500)]);
console.log("XENOBROOD: closed, saves are written");
Script.complete();
