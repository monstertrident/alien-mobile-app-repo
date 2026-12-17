// Visual QA sweep: screenshots of every screen and many battle states at 5 viewports, plus automatic layout checks.
// usage: node test/qa_visual.js [viewports=p390,p320,l844,l568,d1440] [only=regex] [noshots]
// Shots: test/shots/qa/<viewport>/<nn>_<name>.png (CSS-pixel size) and a contact sheet per viewport (sheet_*.png, needs
// ImageMagick montage). Checks on every shot (exit 1 on a failure):
//  - every glyph drawn exists in the pixel font, and no apostrophe or ampersand is drawn
//  - no UI text runs off the left or right edge of the screen
//  - no button label or sub-label is wider than its button
//  - no visible button lies outside the screen sideways, or below what the screen can scroll to
//  - visible buttons do not overlap
//  - no page errors
const ROOT = require('path').resolve(__dirname, '..');
const fs = require('fs'), cp = require('child_process');
const { chromium, devices } = require('playwright');
const VPS = {
  p390: { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } },
  p320: { ...devices['iPhone 13'], viewport: { width: 320, height: 568 } },
  l844: { ...devices['iPhone 13'], viewport: { width: 844, height: 390 } },
  l568: { ...devices['iPhone 13'], viewport: { width: 568, height: 320 } },
  d1440: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const want = (process.argv[2] || Object.keys(VPS).join(',')).split(',');
const only = process.argv[3] && process.argv[3] !== 'all' ? new RegExp(process.argv[3]) : null;
const noshots = process.argv.includes('noshots');
let fails = 0; const issues = [];
const bad = (vp, name, m) => { fails++; issues.push(vp + ' ' + name + ': ' + m); console.log('FAIL ' + vp + ' ' + name + ': ' + m) };

// installed once per page: records text and buttons drawn on the UI canvas during one tick
const HOOK = String(() => {
  if (window.__Q) return; const Q = window.__Q = { on: 0, t: [], b: [] };
  // set-up code runs for seconds inside page.evaluate: the frame after it must not read that as the app sleeping
  bgPause = function () { };
  const o0 = txt0; txt0 = function (s, x, y, col, sc) {
    // the info line scrolls long hints inside a clip rectangle: not an overflow
    if (Q.on && ctx.canvas === cv && HINTS.indexOf(s) < 0 && HHINTS.indexOf(s) < 0) { const T = ctx.getTransform(); sc = sc || 1; const w = tw(s, sc); Q.t.push([s, (T.a * x + T.e) / T.a, (T.a * (x + w) + T.e) / T.a, (T.d * y + T.f) / T.d]) }
    return o0.apply(this, arguments)
  };
  const ob = button; button = function (x, y, w, h, label, act, arg, fl, sub) {
    // indexed like BTN: an overlay that clears the HUD buttons (nB=0) overwrites them here too
    const r = ob.apply(this, arguments); if (Q.on) Q.b[nB - 1] = { x: r.x, y: r.y, w: r.w, h: r.h, act, arg, label: label || '', sub: sub || '', fl: fl | 0 }; return r
  };
});
const FONT = "0123456789 ABCDEFGHIJKLMNOPQRSTUVWXYZ.,:!?-+/%()\"<>=#*_[]^{}|~";

(async () => {
  const b = await chromium.launch();
  for (const vp of want) {
    const dir = ROOT + '/test/shots/qa/' + vp + '/'; fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) if (/\.png$/.test(f)) fs.unlinkSync(dir + f);
    const ctx = await b.newContext(VPS[vp]); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()) });
    await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(700);
    const R = (f, ...a) => p.evaluate(([f, a]) => XBT.run(f, a), [String(f), a]);
    await R(HOOK);
    let n = 0; const shots = [];
    // one checked frame, then the screenshot
    async function shot(name, o) {
      o = o || {}; n++; if (only && !only.test(name)) return;
      await p.waitForTimeout(o.ms || 160);
      const r = await R(() => {
        const Q = __Q; Q.t = []; Q.b = []; Q.on = 1; try { tick(0) } finally { Q.on = 0 }
        return { t: Q.t, b: Q.b.slice(0, nB).filter(x => x), W, H, smax: UI.smax || 0, sy: UI.sy || 0, MODE, SCR }
      });
      const nm = String(n).padStart(3, '0') + '_' + name, W = r.W, H = r.H;
      const glyph = new Set(), off = new Set();
      for (const [s, x0, x1, y] of r.t) {
        for (const ch of s.toUpperCase()) if (FONT.indexOf(ch) < 0) glyph.add(JSON.stringify(ch) + ' in "' + s + '"');
        if ((x0 < -0.5 || x1 > W + 0.5) && y > -8 && y < H + r.smax + 8) off.add('"' + s + '" x ' + Math.round(x0) + '..' + Math.round(x1));
      }
      for (const g of glyph) bad(vp, nm, 'glyph not in the font ' + g);
      if (!o.offOk) for (const g of off) bad(vp, nm, 'text off screen ' + g);
      const vis = r.b.filter(x => !(x.fl & 256));
      for (const x of vis) {
        const lw = x.label ? (x.label.length * 4 - 1) : 0, sw = x.sub ? (x.sub.length * 4 - 1) : 0;
        if (lw > x.w - 2) bad(vp, nm, 'label wider than its button: "' + x.label + '" ' + lw + ' > ' + x.w + ' (' + x.act + ')');
        if (sw > x.w - 2) bad(vp, nm, 'sub-label wider than its button: "' + x.sub + '" ' + sw + ' > ' + x.w + ' (' + x.act + ')');
        if (!o.offOk && (x.x < -0.5 || x.x + x.w > W + 0.5 || x.y + x.h > H + r.smax + 1 || x.y < -r.sy - 1)) bad(vp, nm, 'button outside the screen: ' + x.act + ':' + x.arg + ' "' + x.label + '" at ' + [x.x, x.y, x.w, x.h] + ' of ' + W + 'x' + H + ' scroll ' + r.smax);
      }
      if (!o.ovOk) for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
        const a = vis[i], c = vis[j]; if (a.x < c.x + c.w - 1 && c.x < a.x + a.w - 1 && a.y < c.y + c.h - 1 && c.y < a.y + a.h - 1) bad(vp, nm, 'buttons overlap: ' + a.act + ':' + a.arg + ' "' + a.label + '" / ' + c.act + ':' + c.arg + ' "' + c.label + '"');
      }
      if (errs.length) { bad(vp, nm, errs.join(' | ')); errs.length = 0 }
      if (!noshots) { await p.screenshot({ path: dir + nm + '.png', scale: 'css' }); shots.push(nm) }
      // a long screen: also the bottom
      if (r.smax > 4 && !o.noBottom) {
        await R(() => { UI.sy = UI.smax }); await p.waitForTimeout(120);
        if (!noshots) { await p.screenshot({ path: dir + nm + '_end.png', scale: 'css' }); shots.push(nm + '_end') }
        await R(() => { UI.sy = 0 });
      }
    }
    const act = (a, arg) => R((a, arg) => doAct(a, arg, false), a, arg);

    // ================= TITLE AND MENUS =================
    await R(() => { OPT.seenV = ''; UL.chk = 0; MODE = 'title'; SCR = 'main' }); await p.waitForTimeout(250);
    const ulN = await R(() => UL_LOG.length);
    for (let i = 0; i < ulN; i++) { await R(i => { UL.pg = i; UI.sy = 0 }, i); await shot('ulog_auto_p' + i) }
    await R(() => { ulClose(); UL.pg = 0 }); await shot('title');
    await act('opts'); await shot('options');
    // KEYBINDS (v4.1): every tab, waiting for a key, a swap message, a changed key (gold cap)
    await act('kbopen'); for (let t = 0; t < 3; t++) { await R(t => { KBS.tab = t; KBS.cur = -1; UI.sy = 0 }, t); await shot('keys_tab' + t) }
    await R(() => { KBS.tab = 1; KBS.wait = 'ship'; UI.sy = 0 }); await shot('keys_wait', { noBottom: 1 });
    await R(() => { KBS.wait = ''; kbBind('ship', 'KeyE'); kbMsg('SHIP NOW ON E. SWAPPED: ENGINEERS NOW ON T', UIC.wa) }); await shot('keys_swap', { noBottom: 1 });
    await R(() => { kbReset(); KBS.msgT = 0 }); await act('back'); await act('back');
    await act('new'); await R(() => { UI.newMode = 'vertx' }); await shot('new_vertx');
    await R(() => { UI.newMode = 'brood' }); await shot('new_brood'); await act('back');
    await act('load'); await shot('load_empty'); await act('back');
    await act('ulog'); await shot('ulog_menu'); await act('ulclose');
    // HOW TO PLAY: the contents of every tab, then every page of every section
    await act('help'); const HS = await R(() => HELPS.map(s => s.p.length));
    for (let s = 0; s < HS.length; s++) { await act('hsec', s); await shot('help_tab' + s) }
    for (let s = 0; s < HS.length; s++) { await act('hsec', s); for (let pg = 0; pg < HS[s]; pg++) { await R((s, pg) => { UI.helpS = s; UI.helpT = s; UI.helpPg = pg; UI.sy = 0 }, s, pg); await shot('help_s' + s + '_p' + String(pg).padStart(2, '0')) } }
    await R(() => { UI.helpS = -1; SCR = 'main' });

    // ================= VERTX QUICK BATTLE =================
    await R(() => {
      Math.random = mulberry32(4242); XBT.startH(1, 4242, 0, { perks: { 0: {}, 1: { turret: 2, watch: 1, fwdop: 1 } } }); G.vxHold = 1; SCR = ''; const hs = G.h, lz = hs.lz || { x: WW / 2, y: 60 };
      const zone = (x, y) => { const z = { id: ++hs.zid, x: x, y: y, r: VXZR, p: 1, s: 4, n: 0, nb: 0, t: G.t }; hs.zones.push(z); return z };
      const a = hFindSpot('hq', lz.x, lz.y + 30, 1) || [lz.x, lz.y + 30]; zone(a[0], a[1]); const c = spawn('hq', a[0], a[1]); c.prog = 1; G.blkDirty = 1; vxCPCache(); vxHQ();
      hs.tech = 5; hs.cr = 5000; for (const t of ['marine', 'marine', 'marine', 'medic', 'engineer', 'engineer', 'sniper', 'flamer', 'arc', 'raider', 'mech']) spawn(t, c.x + rr(-30, 30), c.y + 30 + rr(0, 20));
      const tu = spawn('turret', c.x + 40, c.y - 10); tu.prog = 1; const t2 = spawn('turret', c.x - 40, c.y - 10); t2.prog = 1;
      const zb = zone(c.x, Math.min(WH - 60, c.y + 200)); const wt = spawn('watch', zb.x, zb.y); wt.prog = 1; hBuildDone(wt);
      const j = spawn('jeep', c.x + 20, c.y + 60); for (const u of ['marine', 'medic', 'engineer']) jeepBoard(spawn(u, j.x, j.y), j);
      window.__V = { c: c.id, tu: tu.id, wt: wt.id, j: j.id }; centerOn(c.x, c.y + 30); MODE = 'game'; lastTs = 0
    });
    await R(() => XBT.sim(1)); await shot('vx_hud');
    await act('army'); await shot('vx_army_sel');
    await R(() => { selectOnly(ENTS.filter(e => !e.dead && e.type === 'engineer' && !e.hid)) }); await shot('vx_eng_sel');
    await act('build'); await shot('vx_build_menu'); await act('bx');
    await R(() => { selectOnly([byId(__V.c)]) }); await shot('vx_cp_sel');
    await R(() => { selectOnly([byId(__V.tu)]) }); await shot('vx_turret_sel');
    await R(() => { selectOnly([byId(__V.wt)]); centerOn(byId(__V.wt).x, byId(__V.wt).y) }); await shot('vx_watch_sel');
    await R(() => { const j = byId(__V.j); selectOnly([j]); centerOn(j.x, j.y) }); await shot('vx_jeep_sel');
    await R(() => { selectOnly([]); zoomStep(1); zoomStep(1) }); await p.waitForTimeout(500); await shot('vx_zoom', { ms: 400 });
    await R(() => { zoomReset() });
    await act('ship'); await shot('vx_ship'); await R(() => { UI.shipTab = 'tech' }); await shot('vx_ship_tech'); await R(() => { UI.shipTab = 'fleet' }); await shot('vx_ship_fleet'); await act('back');
    await act('menu'); await shot('vx_pause'); await act('kbopen'); await shot('vx_keys', { noBottom: 1 }); await act('back'); await act('resume');
    await R(() => { SCR = 'sky' }); await shot('vx_sky'); await R(() => { SCR = '' });
    await R(() => { selectOnly([]); zoomReset(); UI.toasts.length = 0 });

    // ================= BROOD QUICK BATTLE =================
    await R(() => {
      Math.random = mulberry32(777); XBT.start(1, 777, 0, { perks: { 0: { tower: 2 }, 1: {} } }); G.vxHold = 1; SCR = ''; MODE = 'game'; G.bio = 3000; G.dna = 500; G.lv = 5; recalcEff();
      const h = G.heart; for (const t of ['drone', 'drone', 'drone', 'skitter', 'skitter', 'spitter', 'brute', 'borer']) spawn(t, h.x + rr(-30, 30), h.y + 30 + rr(0, 20));
      for (let i = 0; i < 4; i++) spawn('egg', h.x - 20 + i * 6, h.y + 22); spawn('larva', h.x + 10, h.y + 26); spawn('larva', h.x + 16, h.y + 26);
      const tw = spawn('tower', h.x + 34, h.y - 4); tw.prog = 1; tw.cr = tw.d.creep || 0; const sc = spawn('sac', h.x - 34, h.y - 4); sc.prog = 1;
      window.__B = { tw: tw.id }; centerOn(h.x, h.y + 20); lastTs = 0
    });
    await R(() => XBT.sim(1)); await shot('br_hud');
    await act('army'); await shot('br_army_sel');
    await act('drone'); await shot('br_drone_sel');
    await act('build'); await shot('br_build_menu'); await act('bx');
    await act('larva'); await shot('br_larva_sel');
    await act('queen'); await shot('br_queen_sel');
    await R(() => { selectOnly([G.heart]) }); await shot('br_heart_sel');
    await R(() => { selectOnly([byId(__B.tw)]) }); await shot('br_tower_sel');
    await act('evolve'); await shot('br_evolve'); await act('back');
    // the underhive: a living nest (the under.js nest), then a VERTX raid below
    await R(() => {
      selectOnly([]); G.lv = Math.max(G.lv, 5); G.bio = 9000; if (!ugOn()) { ugFound(1); ugFoundDone(1) } G.ug.hl = 0; const u = G.ug;
      for (let k = 0; k < 400 && ugUsed() < 70; k++) { const c = ugHiveCell(); if (c < 0) break; ugDigDone(c); if (ugUsed() >= ugSpace()) u.up.sp++ } const U = ugHall();
      for (const t of ['rhall', 'nursery', 'garden', 'svent', 'vine', 'sump', 'garden']) { const sp = t === 'vine' ? ugVineSpot() : ugSpot(t, U[0] + rr(-40, 40), U[1] + 60); if (sp) { const b = ugPlace(t, sp[0], sp[1]); if (b) { b.prog = 1; completeBld(b) } } }
      ugScan(1); const hm = ugQueenHome(), q = G.queen; q.x = hm[0]; q.y = hm[1]; q.ord = 'idle'; ugHivSpawn(U[0], U[1] + 8, 5); for (let k = 0; k < 4; k++) spawn('skitter', U[0] + rr(-30, 30), U[1] + rr(10, 40));
      for (let k = 0; k < 4; k++) spawn('larva', hm[0] + rr(-20, 20), hm[1] + rr(-8, 8)); u.er || ugSetRoom(u.c0 - 2, u.r0 + 3, u.c0 + 1, u.r0 + 5, 1); for (let k = 0; k < 8; k++) { const e = spawn('egg', U[0] + rr(-20, 20), U[1] + rr(8, 20)); e.tm = 99 }
      ugGateAct(1); if (UG.gate) UG.gate.prog = 1; G.ug.vk = 1; XBT.sim(6); UI.toasts.length = 0; if (!ugIsView()) ugToggleView(); centerOn(q.x, q.y - 30)
    });
    await shot('br_under', { ms: 300 });
    await R(() => { selectOnly(ENTS.filter(e => !e.dead && e.type === 'hiveling')) }); await shot('br_under_hiv');
    await R(() => { selectOnly(ENTS.filter(e => !e.dead && e.type === 'royal')) }); await shot('br_under_royal');
    await R(() => { selectOnly([]); const U = ugHall(); for (const t of ['marine', 'flamer', 'arc', 'marine', 'mech', 'sniper']) { const m = spawn(t, U[0] + rr(-10, 10), U[1] + rr(0, 8)); navOrder([m], G.queen.x, G.queen.y, 'amove', 1) } XBT.sim(3); UI.toasts.length = 0; centerOn(G.queen.x, G.queen.y - 40) });
    await shot('br_under_raid');
    await R(() => { selectOnly([]); if (ugIsView()) ugToggleView() });
    // the Empress and DOMINION
    await R(() => {
      Math.random = mulberry32(55); elTestStart({ side: 0, diff: 1, seed: 7, size: 'medium', cit: 0 }); G.vxHold = 1; MODE = 'game'; SCR = ''; XBT.sim(.1); const q = G.queen;
      for (let i = 0; i < 6; i++) spawn('marine', q.x + 34 + (i % 3) * 7, q.y + 8 + (i / 3 | 0) * 7).ord = 'hold'; centerOn(q.x, q.y); selectOnly([]); XBT.sim(.2); lastTs = 0
    });
    await shot('br_empress_hud'); await act('dominion'); await R(() => XBT.sim(.6)); await shot('br_dominion');
    // the Command Citadel
    await R(() => { Math.random = mulberry32(56); elTestStart({ side: 1, diff: 1, seed: 21, size: 'medium', emp: 0 }); MODE = 'game'; SCR = ''; XBT.sim(2); const c = eliteCitadel(); if (c) { centerOn(c.x, c.y); selectOnly([c]) } lastTs = 0 });
    await shot('vx_citadel');
    // the meteor invasion, seen by VERTX
    await R(() => { Math.random = mulberry32(64); XBT.startH(1, 64, 0, { front: { hold: 1, tier: 'g', tmin: 0, src: 'o' } }); frontAutoBuild(1, 6, 0); for (let i = 0; i < 30 * 18; i++) update(1 / 30); MODE = 'game'; SCR = ''; lastTs = 0 });
    await shot('vx_meteor_warn');
    await R(() => { for (let i = 0; i < 30 * 7 && G.fr.met.ph !== 'fall'; i++) update(1 / 30); for (let i = 0; i < 20; i++) update(1 / 30); const big = G.fr.met.list.find(x => x.big); if (big) centerOn(big.x, big.y) });
    await shot('vx_meteor_fall');
    await R(() => { for (let i = 0; i < 30 * 8 && G.fr.met.ph !== 'done'; i++) update(1 / 30); for (let i = 0; i < 10; i++) update(1 / 30) }); await shot('vx_meteor_done');

    // ================= TUTORIALS =================
    await R(() => { Math.random = mulberry32(5); newMatch({ side: 1, diff: 1, seed: 5, slot: 1, sync: 1, tut: 1 }); MODE = 'game'; SCR = ''; lastTs = 0 }); await shot('tut_vx_1', { ms: 400 });
    await act('ship'); await shot('tut_vx_ship');
    await R(() => { Math.random = mulberry32(6); newMatch({ side: 0, diff: 1, seed: 6, slot: 1, tut: 1 }); for (let i = 0; i < 40 && G.pre; i++)preRun(1e9); MODE = 'game'; SCR = ''; lastTs = 0 }); await shot('tut_br_1', { ms: 400 });

    // ================= WIN AND LOSE (quick play) =================
    await R(() => { XBT.start(1, 9, 0); MODE = 'game'; SCR = ''; G.msDead = 1; update(1 / 30); G.overT = 0 }); await p.waitForTimeout(300); await shot('br_victory');
    await R(() => { XBT.start(1, 10, 0); MODE = 'game'; SCR = ''; G.heart.hp = 0; G.heart.dead = 1; G.queen.dead = 1; G.qT = -1; update(1 / 30); G.overT = 0 }); await p.waitForTimeout(300); await shot('br_defeat');
    await R(() => { XBT.startH(1, 11, 0); MODE = 'game'; SCR = ''; G.heart.hp = 0; G.heart.dead = 1; G.queen.dead = 1; G.qT = -1; update(1 / 30); G.overT = 0 }); await p.waitForTimeout(300); await shot('vx_victory');
    await R(() => { XBT.startH(1, 12, 0); MODE = 'game'; SCR = ''; G.msDead = 1; update(1 / 30); G.overT = 0 }); await p.waitForTimeout(300); await shot('vx_defeat');

    // ================= UNIVERSE: both sides =================
    for (const side of [0, 1]) {
      const sd = side ? 'vx' : 'br';
      await R(side => { Math.random = mulberry32(900 + side); goTitle(); cmpNewGame(side, 1, 3, 0) }, side); await shot('uni_' + sd + '_intro');
      await act('cmpgo'); for (let k = 0; k < 50 && (await R(() => MODE)) !== 'game'; k++) await p.waitForTimeout(100);
      await R(() => { if (G.pre) { while (G.pre) preRun(1e9); MODE = 'game'; SCR = '' } XBT.sim(1); lastTs = 0 }); await shot('uni_' + sd + '_opener');
      await R(side => {
        if (G.fr && G.fr.ph === 'fort') frontFortDone(0); if (G.fr && G.fr.met) for (let k = 0; k < 200 && G.fr.met.ph !== 'done'; k++) frontTick(.25);
        for (let k = 0; k < 60; k++) update(1 / 30); if (side === 0) G.msDead = 1; else { G.heart.hp = 0; G.heart.dead = 1; G.queen.dead = 1; G.qT = -1 } update(1 / 30); G.overT = 0
      }, side);
      for (let k = 0; k < 30 && (await R(() => MODE)) === 'game'; k++) await p.waitForTimeout(100);
      await shot('uni_' + sd + '_won');
      await act('endcont'); await p.waitForTimeout(300);
      for (let k = 0; k < 6; k++) {
        const s = await R(() => SCR); if (s === 'sysmap') break;
        if (s === 'roll') { await shot('uni_' + sd + '_roll', { ms: 1200 }); await act('cmprollok', 1); await act('cmprollok', 0); }
        else if (s === 'tree' || s === 'perk' || s === 'upg') { await shot('uni_' + sd + '_tree'); await R(() => { CMP.tn = 0 }); await shot('uni_' + sd + '_tree_node'); await act('cmptake'); await p.waitForTimeout(200); if ((await R(() => SCR)) !== 'sysmap') await act('back') }
        else { await shot('uni_' + sd + '_' + s); await act('back') }
        await p.waitForTimeout(200);
      }
      await shot('uni_' + sd + '_map');
      // select an own world and a free world, an enemy world
      const own = await R(side => cmpOwnList(CMP.u, side), side);
      if (own.length) { await R(i => { CMP.sel = i }, own[0]); await shot('uni_' + sd + '_own'); }
      const free = await R(() => cmpFree(CMP.u));
      if (free.length) { await R(i => { CMP.sel = i }, free[0]); await shot('uni_' + sd + '_free'); await act('cmpclaim'); await shot('uni_' + sd + '_claim'); await act('back'); }
      const foe = await R(side => cmpOwnList(CMP.u, 1 - side), side);
      if (foe.length) { await R(i => { CMP.sel = i }, foe[0]); await shot('uni_' + sd + '_enemy'); }
      if (own.length) {
        await R(i => { CMP.sel = i }, own[0]); await act('wvview'); await p.waitForTimeout(400);
        if ((await R(() => MODE)) === 'view') { await shot('uni_' + sd + '_wview', { ms: 300 }); for (let t = 1; t < 4; t++) { await act('wvtab', t); await shot('uni_' + sd + '_wview_tab' + t) } await act('wvback'); await p.waitForTimeout(200) }
      }
      await act('cmpupg'); await p.waitForTimeout(150); await shot('uni_' + sd + '_tree_menu'); await act('back');
      await R(() => { SCR = 'sysmap' });
      await act('load'); await R(() => { SCR = 'load' }); await shot('load_' + sd); await R(() => { SCR = 'main' });
    }

    await ctx.close();
    // contact sheets (6 per row) for a quick look
    if (!noshots && shots.length) {
      const per = 24, sz = VPS[vp].viewport;
      for (let i = 0; i * per < shots.length; i++) {
        const part = shots.slice(i * per, (i + 1) * per).map(s => dir + s + '.png');
        try { cp.execFileSync('montage', ['-label', '%t', ...part, '-tile', '6x', '-geometry', Math.round(sz.width / (sz.width > 700 ? 2.4 : 1.6)) + 'x+4+4', '-pointsize', '10', dir + 'sheet_' + String(i).padStart(2, '0') + '.png']) } catch (e) { console.log('montage failed: ' + e.message.slice(0, 120)) }
      }
    }
    console.log(vp + ': ' + n + ' screens');
  }
  await b.close();
  fs.writeFileSync(ROOT + '/test/shots/qa/issues.txt', issues.join('\n') + '\n');
  console.log(fails ? 'QA VISUAL: ' + fails + ' ISSUES (test/shots/qa/issues.txt)' : 'QA VISUAL: ALL CLEAN');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2) });
