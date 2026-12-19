// HI-BIT interface art (design 2.14, agent aui): screenshots of every screen at phone and landscape sizes, and a layout
// guard: every button rectangle (XBT.btns()) must sit exactly where the BASE build puts it on the same screen.
// The base build is made from a git revision (default: the merge base with the integration branch; env BASE_REV or
// --base REV to pick another) in a temp folder. Math.random is seeded and the clock (NOW) frozen for the compared frame, so
// both builds lay out the same state. It also times the UI draw (HUD + panel + toasts) in both builds.
// Run: python3 build.py && node test/art_ui.js [--base REV] [--noshots] [--quick]
// Screenshots: test/shots/ui_<screen>_<w>x<h>.png (this build) and test/shots/uibase_<screen>_<w>x<h>.png (base build).
const ROOT = require('path').resolve(__dirname, '..');
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
fs.mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium } = require('playwright');
const SHOT = ROOT + '/test/shots/';
const argv = process.argv.slice(2);
const opt = k => { const i = argv.indexOf(k); return i >= 0 ? (argv[i + 1] || '') : null; };
const QUICK = argv.includes('--quick'), NOSHOTS = argv.includes('--noshots'), NOBASESHOTS = argv.includes('--nobaseshots');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++; };

// ---------- the base build ----------
function sh(cmd, cwd) { return cp.execSync(cmd, { cwd: cwd || ROOT, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim(); }
function baseBuild() {
  let rev = opt('--base') || process.env.BASE_REV || '';
  if (!rev) { try { rev = sh('git merge-base HEAD claude/xenobrood-v4-1797456157'); } catch (e) { rev = 'HEAD'; } }
  const full = sh('git rev-parse ' + rev), dir = path.join(os.tmpdir(), 'xb_artui_base_' + full.slice(0, 10));
  if (!fs.existsSync(path.join(dir, 'xenobrood.html'))) {
    fs.mkdirSync(path.join(dir, 'test'), { recursive: true });
    sh('git archive ' + full + ' src build.py xenobrood-icon.png | tar -x -C ' + JSON.stringify(dir));
    sh('python3 build.py', dir);
  }
  console.log('base build: ' + full.slice(0, 10) + (full === sh('git rev-parse HEAD') ? ' (same as HEAD)' : ''));
  return path.join(dir, 'xenobrood.html');
}

// ---------- the screens: [name, setup run in the page (state only), side note] ----------
// setups run with Math.random seeded; they must not depend on time
const SCREENS = [
  ['title', () => { OPT.seenV = UL_VERSION; UI.conf = null; MODE = 'title'; SCR = 'main'; }],
  ['new', () => { MODE = 'title'; SCR = 'new'; UI.newMode = 'human'; UI.newDiff = 1; UI.newTut = 1; UI.newSlot = 1; }],
  ['newbrood', () => { MODE = 'title'; SCR = 'new'; UI.newMode = 'brood'; UI.newDiff = 3; UI.newTut = 0; UI.newSlot = 2; }],
  ['options', () => { MODE = 'title'; SCR = 'options'; }],
  ['load', () => { MODE = 'title'; SCR = 'load'; }],
  ['help', () => { MODE = 'title'; SCR = 'help'; UI.helpS = -1; UI.helpT = 1; }],
  ['helpvx', () => { MODE = 'title'; SCR = 'help'; UI.helpS = 0; UI.helpPg = 0; }],
  ['helpbr', () => { MODE = 'title'; SCR = 'help'; UI.helpS = 1; UI.helpPg = 6; }],
  ['helptier', () => { MODE = 'title'; SCR = 'help'; UI.helpS = 2; UI.helpPg = 7; }],
  ['helpgl', () => { MODE = 'title'; SCR = 'help'; UI.helpS = 3; UI.helpPg = 0; }],
  ['ulog', () => { MODE = 'title'; SCR = 'ulog'; UL.pg = 0; UL.back = 'main'; }],
  ['confirm', () => { MODE = 'title'; SCR = 'load'; confirmBox('DELETE SLOT 1?', 'THE UNIVERSE IN THIS SLOT IS LOST FOR GOOD.', () => 0, 'DELETE', 1); }],
  ['brood', () => { UI.conf = null; XBT.start(1, 7, 0); G.vxT = 300; UI.banner = null; UI.toasts.length = 0; toast('TIP: HOLD A UNIT TO ADD IT TO THE GROUP', UIC.cy); toast('NEED 75 BIOMASS', UIC.wa); }],
  ['broodsel', () => { selectOnly(ENTS.filter(e => !e.dead && e.type === 'drone')); }],
  ['broodbuild', () => { selectOnly(ENTS.filter(e => !e.dead && e.type === 'drone')); UI.menu = 'build'; }],
  ['pause', () => { SCR = 'pause'; }],
  ['vertx', () => { SCR = ''; XBT.startH(1, 7, 0); UI.banner = null; UI.toasts.length = 0; }],
  ['vertxsel', () => { SCR = ''; G.tp = 0; selectOnly(ENTS.filter(e => !e.dead && e.t === 1 && e.type === 'marine')); }],
  ['ship', () => { doAct('ship'); }],
  ['mapbrood', () => { SCR = ''; cmpNewGame(0, 1, 1, 0); const u = CMP.u; u.st = 'map'; u.turn = 0; u.tn = 2; u.pend = null; u.tut = 0; CMP.sel = cmpOwnList(u, 0)[0]; CMP.mode = ''; cmpGo('sysmap', 1); }],
  ['wview', () => { wvOpen(cmpOwnList(CMP.u, 0)[0]); }],
  ['mapvertx', () => { if (MODE === 'view') wvClose(1); cmpNewGame(1, 3, 2, 0); const u = CMP.u; u.st = 'map'; u.turn = 1; u.tn = 2; u.pend = null; u.tut = 0;
    if (!cmpOwnList(u, 1).length) cmpConquer(u, cmpFree(u)[0], 1); CMP.sel = cmpOwnList(u, 0)[0]; CMP.mode = ''; cmpGo('sysmap', 1); }],
  ['tree', () => { const u = CMP.u; u.pend = { perk: 1 }; cmpGo('tree', 1); }],
  // v4.1 screens the base build does not have (no comparison: every button inside the screen, none overlapping)
  ['keys', () => { if (MODE === 'view') wvClose(1); MODE = 'title'; SCR = 'options'; doAct('kbopen'); KBS.tab = 0; KBS.cur = -1; UI.sy = 0; }, 'new'],
  ['keysvx', () => { KBS.tab = 1; KBS.wait = 'ship'; }, 'new'],
  ['keysbr', () => { KBS.wait = ''; KBS.tab = 2; kbMsg('SHIP NOW ON P. SWAPPED: ENGINEERS NOW ON T', UIC.wa); }, 'new'],
];
// layouts this branch changes on purpose. On these screens the buttons may move from where the base build has them, but
// the same buttons must be there, every one inside the screen and none on top of another.
// add: buttons the branch adds on purpose (act:arg); the other buttons must be the same ones
const MOVED = {
  ulog: 'the update log keeps its page buttons and GOT IT on screen (the base build drew them below the screen on short screens)',
  options: ['v4.1: KEYBINDS and UPDATE LOG under CRT / SHAKE, now two buttons a row', ['kbopen:0', 'ulog:0']],
  pause: ['v4.1: KEYBINDS and UPDATE LOG; the two SAVE buttons share a row so the menu still fits', ['kbopen:0', 'ulog:0']],
  // v4.2: the powers keep their place under the selection row, whatever is selected or open
  brood: 'v4.2: the powers keep one fixed row',
  broodsel: ['v4.2: the powers stay with a selection', ['scream:0', 'frenzy:0']],
  broodbuild: ['v4.2: the powers stay with the build menu open', ['egg:0', 'scream:0', 'frenzy:0']],
  vertx: 'v4.2: the orbital powers keep one fixed row',
  vertxsel: 'v4.2: the orbital powers keep one fixed row',
};
const VIEWS = QUICK ? [[390, 844, 3]] : [[320, 568, 2], [390, 844, 3], [568, 320, 2], [844, 390, 3]];

(async () => {
  const baseHtml = baseBuild(), newHtml = ROOT + '/xenobrood.html';
  const b = await chromium.launch();
  const out = {};
  for (const [which, file] of [['base', baseHtml], ['new', newHtml]]) {
    out[which] = {};
    for (const [w, h, dpr] of VIEWS) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true });
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      await p.goto('file://' + file); await p.waitForTimeout(500);
      // long synchronous setups (the VERTX head start) must not read as time away (that opens the pause menu)
      await p.evaluate(() => XBT.run(String(() => { bgPause = function () { }; })));
      const key = w + 'x' + h, R = out[which][key] = {};
      for (const [name, setup, isNew] of SCREENS) {
        if (isNew && which === 'base') continue;
        const r = await p.evaluate(([src]) => XBT.run(String(src => {
          const seed = mulberry32(4242); Math.random = seed;
          try { eval('(' + src + ')')(); } catch (e) { return { err: String(e && e.message || e) }; }
          NOW = 77.7; lastTs = 0; tick(0);
          return { btns: XBT.btns().map(b => [b.x, b.y, b.w, b.h, b.act, String(b.arg)]), mode: MODE, scr: SCR, err: errMsg, W, H };
        }), [src]), [String(setup)]);
        R[name] = r;
        if (r.err) ok(false, which + ' ' + key + ' ' + name + ': ' + r.err);
        if (!NOSHOTS && !(which === 'base' && NOBASESHOTS)) {
          await p.waitForTimeout(name.startsWith('map') || name === 'wview' ? 900 : 350);
          await p.screenshot({ path: SHOT + (which === 'base' ? 'uibase_' : 'ui_') + name + '_' + key + '.png' });
        }
      }
      // UI draw cost: the battle HUD (top bar, panel, toasts) drawn 200 times
      const perf = await p.evaluate(() => XBT.run(String(() => {
        Math.random = mulberry32(7); XBT.start(1, 7, 0); selectOnly(ENTS.filter(e => !e.dead && e.type === 'drone')); toast('A TOAST', UIC.wa);
        for (let i = 0; i < 20; i++) { nB = 0; ctx.clearRect(0, 0, W, H); drawHUD(); drawPanel(); drawToasts(0); }
        const t0 = performance.now(); for (let i = 0; i < 200; i++) { nB = 0; ctx.clearRect(0, 0, W, H); drawHUD(); drawPanel(); drawToasts(1 / 60); } const t1 = performance.now();
        MODE = 'title'; SCR = 'main'; for (let i = 0; i < 10; i++) { nB = 0; tick(1 / 60); }
        const t2 = performance.now(); for (let i = 0; i < 100; i++) { nB = 0; tick(1 / 60); } const t3 = performance.now();
        return { hud: (t1 - t0) / 200, title: (t3 - t2) / 100 };
      })));
      R._perf = perf;
      console.log(which + ' ' + key + ': UI draw ' + perf.hud.toFixed(3) + ' ms (battle HUD), ' + perf.title.toFixed(3) + ' ms (title frame)');
      ok(!errs.length, which + ' ' + key + ': no page errors' + (errs.length ? ' (' + errs.slice(0, 3).join(' | ') + ')' : ''));
      await ctx.close();
    }
  }
  // ---------- compare the button rectangles ----------
  for (const [w, h] of VIEWS) {
    const key = w + 'x' + h;
    for (const [name, , isNew] of SCREENS) {
      const A = out.base[key][name], B = out.new[key][name];
      // a menu that scrolls in the base build (landscape OPTIONS) may reach as far down as it did there, no further
      const bot = A && A.btns ? Math.max(B.H, ...A.btns.map(x => x[1] + x[3])) : B.H;
      const inside = L => L.filter(x => x[2] > 0 && (x[0] < 0 || x[1] < 0 || x[0] + x[2] > B.W || x[1] + x[3] > bot)).map(x => x.join());
      const overlap = L => { const bs = L.filter(x => x[2] > 0), ov = []; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const u = bs[i], v = bs[j]; if (u[0] < v[0] + v[2] && v[0] < u[0] + u[2] && u[1] < v[1] + v[3] && v[1] < u[1] + u[3]) ov.push(u[4] + ':' + u[5] + '/' + v[4] + ':' + v[5]); } return ov; };
      if (isNew) {
        if (!B || B.err) { ok(false, key + ' ' + name + ': no result'); continue; }
        const out = inside(B.btns), ov = overlap(B.btns);
        ok(B.btns.length > 3 && !out.length && !ov.length, key + ' ' + name + ' (new screen ' + B.scr + '): ' + B.btns.length + ' buttons inside ' + B.W + 'x' + B.H + ', none overlapping' + (out.length ? ' OUTSIDE: ' + out.join(' ; ') : '') + (ov.length ? ' OVERLAP: ' + ov.join(' ') : ''));
        continue;
      }
      if (!A || !B || A.err || B.err) { ok(false, key + ' ' + name + ': no result'); continue; }
      ok(A.mode === B.mode && A.scr === B.scr, key + ' ' + name + ': same screen (' + B.mode + '/' + B.scr + ')');
      const sa = A.btns.map(x => x.join()), sb = B.btns.map(x => x.join());
      const diff = []; for (let i = 0; i < Math.max(sa.length, sb.length); i++) if (sa[i] !== sb[i]) diff.push((sa[i] || '-') + ' => ' + (sb[i] || '-'));
      if (diff.length && MOVED[name]) {
        const why = [].concat(MOVED[name])[0], add = [].concat(MOVED[name])[1] || [];
        const ids = L => L.map(x => x[4] + ':' + x[5]).filter(i => add.indexOf(i) < 0).sort().join(), got = B.btns.map(x => x[4] + ':' + x[5]);
        const out = inside(B.btns), ov = overlap(B.btns), miss = add.filter(i => got.indexOf(i) < 0);
        ok(ids(A.btns) === ids(B.btns) && !miss.length && !out.length && !ov.length, key + ' ' + name + ': changed on purpose (' + why + '): the same buttons' + (add.length ? ' plus ' + add.join(' ') : '') + ', ' + sb.length + ' inside ' + B.W + 'x' + B.H + ', none overlapping' +
          (miss.length ? ' MISSING: ' + miss.join(' ') : '') + (out.length ? ' OUTSIDE: ' + out.join(' ; ') : '') + (ov.length ? ' OVERLAP: ' + ov.join(' ') : ''));
        continue;
      }
      ok(!diff.length && sa.length > 0, key + ' ' + name + ': ' + sb.length + ' button rects unchanged' + (diff.length ? ' DIFF: ' + diff.slice(0, 4).join(' ; ') : ''));
    }
    const pa = out.base[key]._perf, pb = out.new[key]._perf;
    console.log('perf ' + key + ': battle HUD ' + pa.hud.toFixed(3) + ' -> ' + pb.hud.toFixed(3) + ' ms, title ' + pa.title.toFixed(3) + ' -> ' + pb.title.toFixed(3) + ' ms');
  }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
