const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
// Runs XENOBROOD.js against a mock of the Scriptable API (WebView -> Playwright page, FileManager -> temp folder).
const fs = require('fs'), path = require('path'), os = require('os');
const { chromium, devices } = require('playwright');
const SRC = fs.readFileSync(ROOT + '/XENOBROOD.js', 'utf8');
const ORIG = fs.readFileSync(ROOT + '/xenobrood.html', 'utf8');
const docs = fs.mkdtempSync(path.join(os.tmpdir(), 'xbdocs-'));
let browser;
function assert(c, m) { if (!c) { console.log('FAIL: ' + m); process.exitCode = 1 } else console.log('ok: ' + m) }

async function runScript(onPresent) {
  let pieces = [];
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  let loadedHTML = null, done, finished = new Promise(r => done = r), dismiss;
  const FileManager = { local: () => ({
    documentsDirectory: () => docs, joinPath: (a, b) => path.join(a, b), fileExists: p => fs.existsSync(p),
    readString: p => fs.readFileSync(p, 'utf8'), writeString: (p, s) => fs.writeFileSync(p, s, 'utf8'),
    createDirectory: (p, i) => fs.mkdirSync(p, { recursive: !!i }), remove: p => fs.rmSync(p), move: (a, b) => fs.renameSync(a, b) }) };
  class WebView {
    async loadHTML(h) { if (h.length > 5000) loadedHTML = h; await page.setContent(h, { waitUntil: 'load' }) }
    async loadURL(u) { await page.goto(u) }
    async evaluateJavaScript(js, cb) {
      // Rebuild the game page the launcher writes in pieces, so the checks below can compare it.
      const m = js.match(/window\.__xbC\.push\(("(?:[^"\\]|\\.)*")\)/); if (m) { pieces.push(JSON.parse(m[1])); }
      if (js.includes('document.write(h)')) loadedHTML = pieces.join('');
      if (js.includes('window.__xbC=[]')) pieces = [];
      return page.evaluate(js) }
    present(full) { return new Promise(r => { dismiss = r; setTimeout(() => page.waitForFunction(() => window.XBT && window.__xbFrames, null, { timeout: 15000 }).then(() => onPresent(page)).then(() => r()), 50) }) }
  }
  const Timer = { schedule: (ms, rep, cb) => setTimeout(cb, ms) };
  const Script = { complete: () => done() };
  const Alert = function () { this.addAction = () => {}; this.addCancelAction = () => {}; this.presentAlert = async () => { console.log('ALERT: ' + this.title + ' | ' + this.message); return -1 } };
  const Pasteboard = { copy: () => {} };
  const fn = new Function('FileManager', 'WebView', 'Timer', 'Script', 'console', 'Alert', 'Pasteboard', 'return (async function(){\n' + SRC + '\n})()');
  fn(FileManager, WebView, Timer, Script, console, Alert, Pasteboard).catch(e => { console.log('SCRIPT ERROR', e); done() });
  await finished;
  await ctx.close();
  return { loadedHTML, errs };
}

(async () => {
  browser = await chromium.launch();
  // ---- run 1: fresh install ----
  const r1 = await runScript(async page => {
    await page.waitForTimeout(300);
    const v = await page.evaluate(() => XBT.view());
    assert(v.MODE === 'title', 'title screen shown');
    await page.evaluate(() => XBT.start(1, 4242, 0));
    await page.evaluate(() => XBT.sim(30, 1 / 30));
    await page.evaluate(() => XBT.act('pause'));      // pause = autosave
    await page.waitForTimeout(1800);                    // let the script pull the save queue
    const synced = await page.evaluate(() => XBT.run(String(() => savedToDevice())));
    assert(synced === true, 'page reports save written to device (ack received)');
    globalThis.stateBefore = await page.evaluate(() => XBT.state());
    await page.evaluate(() => XBT.run(String(() => { OPT.mus = 0; saveOpts() })));
  });
  const markerOk = r1.loadedHTML.includes('window.__XB_NATIVE=true;window.__XB_SAVES={}') && !r1.loadedHTML.includes('/*__XB_INJECT__*/');
  assert(markerOk, 'empty saves injected in place of marker');
  assert(r1.loadedHTML.replace(/window\.__XB_NATIVE=true;window\.__XB_SAVES=\{\};/, '/*__XB_INJECT__*/') === ORIG, 'embedded HTML is byte-identical to xenobrood.html');
  const dir = path.join(docs, 'xenobrood_saves');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
  console.log('files after run 1:', files.join(', '));
  assert(['xb1.json', 'xbA.json', 'xbC.json', 'xbO.json'].every(f => files.includes(f)), 'slot 1, autosave, checkpoint and options files written');
  assert(JSON.parse(fs.readFileSync(path.join(dir, 'xbO.json'), 'utf8')).mus === 0, 'options change written by final drain after dismiss');
  assert(r1.errs.length === 0, 'no page errors in run 1 ' + r1.errs.join(' | '));

  // ---- tricky content to prove escaping: put hostile strings inside the options file ----
  const evil = { sfx: 1, mus: 0, crt: 1, shake: 1, tips: 1, topPad: 0, firstRun: 0, junk: '</script><script>window.__pwned=1</script>  "\\\'$&$1${x}' };
  fs.writeFileSync(path.join(dir, 'xbO.json'), JSON.stringify(evil), 'utf8');

  // ---- run 2: relaunch, saves must come back ----
  const r2 = await runScript(async page => {
    await page.waitForTimeout(300);
    const got = await page.evaluate(() => XBT.run(String(() => ({ native: NATIVE, keys: Object.keys(MEMS).sort(), o: MEMS.xbO, pwned: !!window.__pwned, label: storageLabel(), hasCont: !!slotMeta('xbA') }))));
    assert(got.native === true, 'page detects Scriptable mode');
    assert(got.label === 'SAVES: IPHONE FILES (SCRIPTABLE)', 'storage label says iPhone files');
    assert(JSON.stringify(got.keys) === JSON.stringify(['xb1', 'xbA', 'xbC', 'xbO']), 'all saves injected: ' + got.keys.join(','));
    assert(got.o === JSON.stringify(evil), 'hostile strings survive injection byte-for-byte');
    assert(got.pwned === false, 'injected data cannot break out of the script tag');
    assert(got.hasCont, 'CONTINUE available on title');
    await page.evaluate(() => XBT.act('cont'));
    const s = await page.evaluate(() => XBT.state());
    const b = globalThis.stateBefore;
    assert(s.mode === 'game' && s.wave === b.wave && s.bio === b.bio && JSON.stringify(s.brood) === JSON.stringify(b.brood), 'continued game matches saved state (bio ' + s.bio + ', ' + JSON.stringify(s.brood) + ')');
    // delete slot 1 through the game and make sure the file goes away
    await page.evaluate(() => XBT.run(String(() => sSet('xb3', 'x'))));
    await page.waitForTimeout(1200);
    await page.evaluate(() => XBT.run(String(() => sSet('xb3', null))));
    await page.waitForTimeout(1200);
  });
  assert(!fs.existsSync(path.join(dir, 'xb3.json')), 'deleting a slot removes its file');
  assert(r2.errs.length === 0, 'no page errors in run 2 ' + r2.errs.join(' | '));
  await browser.close();
  fs.rmSync(docs, { recursive: true, force: true });
})();
