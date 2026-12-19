// v4.2 checks: drones that grow back, PIXEL SIZE, the powers that stay on the panel, orders through the underhive mouth,
// groups of structures, the sealed gate, credits from plants and exploring, upgrades without DNA, armory ship levels, and
// the limits of the orbital strike and the turret pod.
// usage: node test/batch42.js [only=regex]   (exit 1 on a failed check; shots in test/shots/batch42_*.png)
const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
const only = new RegExp((process.argv.slice(2).find(a => a.startsWith('only=')) || 'only=.').slice(5), 'i');
let fails = 0, name = ''; const ok = (c, m) => { console.log((c ? '  ok: ' : '  FAIL: ') + m); if (!c) fails++ };
const VP = { phone: { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }, side: { ...devices['iPhone 13'], viewport: { width: 844, height: 390 } }, small: { ...devices['iPhone 13'], viewport: { width: 320, height: 568 } }, pc: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }, hd: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 } };
(async () => {
  const b = await chromium.launch(), errs = [];
  // a fresh page in one of the sizes of VP; X.R runs a function inside the game, X.sim advances it
  async function open(vp, init) {
    const ctx = await b.newContext(VP[vp] || vp), p = await ctx.newPage();
    p.on('pageerror', e => errs.push(name + ': ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | '))); p.on('console', m => { if (m.type() === 'error') errs.push(name + ': ' + m.text()) });
    if (init) await p.addInitScript(init);
    await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(250);
    // two drawn frames: the button list is the one on screen
    const frame = () => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
    const X = { p, ctx, vp, R: (f, ...a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a]), sim: (s, dt) => p.evaluate(([s, dt]) => XBT.sim(s, dt || 1 / 30), [s, dt]),
      btns: () => p.evaluate(() => XBT.btns()), act: (a, g) => p.evaluate(([a, g]) => XBT.act(a, g), [a, g]), frame,
      world: (x, y) => p.evaluate(([x, y]) => XBT.world(x, y), [x, y]),
      press: async (act, arg) => { const bt = (await X.btns()).find(x => x.act === act && (arg === undefined || x.arg === arg)); if (!bt) throw new Error('no button ' + act + ' ' + (arg || '')); const s = await p.evaluate(([x, y]) => XBT.toScreen(x, y), [bt.x + bt.w / 2, bt.y + bt.h / 2]); await p.mouse.click(s[0], s[1]); await frame() },
      shot: n => p.screenshot({ path: ROOT + '/test/shots/batch42_' + n + '.png' }), close: () => ctx.close() };
    return X;
  }
  const brood = (X, o) => X.R(o => { XBT.start(1, 11, 0, o || {}); G.vxHold = 1; G.tut = -1; G.bio = 5000; return 1 }, o);
  const vertx = (X, o) => X.R(o => { XBT.startH(1, 11, 0, o || {}); G.tut = -1; G.h.cr = 5000; G.bot = 0; return 1 }, o);
  const T = async (nm, f) => { if (!only.test(nm)) return; name = nm; console.log(nm); try { await f() } catch (e) { ok(false, 'threw: ' + (e.message || e).split('\n')[0]) } };

  // ---- 1 new drones ----
  await T('drones: a hive without drones grows 3 in 15 s when it was not hit for 30 s', async () => {
    const X = await open('phone'); await brood(X);
    const kill = () => X.R(() => { for (const e of ENTS) if (e.type === 'drone') { e.dead = 1; e.gone = 1 } return 1 }), nd = () => X.R(() => ENTS.filter(e => !e.dead && e.type === 'drone').length);
    await X.sim(2); await kill(); await X.sim(13); ok(await nd() === 0, 'none after 13 s'); await X.sim(4); ok(await nd() === 3, '3 drones after 17 s');
    ok(await X.R(() => ENTS.filter(e => !e.dead && e.type === 'drone').every(e => e.st === 'gather')), 'they gather at once');
    await kill(); await X.R(() => { hurt(G.heart, 20, { t: 1, s: {}, x: 0, y: 0 }); return 1 }); await X.sim(29); ok(await nd() === 0 && await X.R(() => !(G.brGift > 0)), 'a hit on the hive: nothing grows for 30 s');
    await X.sim(10); await X.R(() => { hurt(G.queen, 5, { t: 1, s: {}, x: 0, y: 0 }); return 1 }); await X.sim(8); ok(await nd() === 0, 'a hit on the queen while they grow starts the wait over');
    await X.sim(38); ok(await nd() === 3, 'then they come');
    await kill(); await X.R(() => { G.brHitT = -99; const l = spawn('larva', G.heart.x, G.heart.y + 30); morphLarva(l, 'drone'); return 1 }); await X.sim(2);
    ok(await X.R(() => !(G.brGift > 0)), 'a drone cocoon counts as a drone');
    await X.R(() => { for (const e of ENTS) if (e.type === 'drone' || e.type === 'cocoon' || e.type === 'larva') e.dead = e.gone = 1; for (let i = 0; i < 60; i++) spawn('brute', G.heart.x + 40, G.heart.y + 30 + i % 9); return 1 });
    const cap = await X.R(() => [supUsed(), supCap()]); await X.sim(17); ok(cap[0] >= cap[1] && await nd() === 3, 'a full army does not block them (' + cap + ')');
    await kill(); await X.sim(6); await X.R(() => { XBT.save('xb2'); XBT.load('xb2'); G.vxHold = 1; return 1 }); ok(await X.R(() => G.brGift > 0), 'the timer is in the save'); await X.sim(11); ok(await nd() === 3, 'and goes on after the load');
    await X.close(); const V = await open('phone'); await vertx(V); await V.R(() => { G.aiq = null; for (const e of ENTS) if (e.t === 0 && (e.type === 'drone' || e.type === 'larva' || e.type === 'egg' || e.type === 'cocoon')) e.dead = e.gone = 1; G.bio = 0; G.brHitT = -99; return 1 });
    await V.sim(17); ok(await V.R(() => ENTS.filter(e => !e.dead && e.type === 'drone').length) >= 3, 'the computer hive gets them too'); await V.close() });

  // ---- 2 pixel size ----
  await T('pixel size: a desktop setting', async () => {
    const X = await open('pc'); const S = () => X.p.evaluate(() => XBT.view().S), fits = () => X.p.evaluate(() => { const v = XBT.view(); return v.CVR.w <= innerWidth + 1 && v.CVR.h <= innerHeight + 1 && v.CVR.l >= -1 && v.CVR.t >= -1 });
    await X.act('opts'); await X.frame(); const l = [await S()]; for (let i = 0; i < 3; i++) { await X.press('pxsize'); l.push(await S()); ok(await fits(), 'the game fits at ' + l[l.length - 1]) }
    ok(l.join() === '5,4,3,5', '1080p: AUTO 5, 4, 3, AUTO (' + l + ')'); ok(await X.R(() => OPT.px) === 0, 'back to AUTO');
    await X.press('pxsize'); ok(await X.R(() => JSON.parse(sGet('xbO')).px) === 4, 'saved'); await X.p.setViewportSize({ width: 1280, height: 720 }); await X.p.waitForTimeout(200); await X.frame(); ok(await S() === 3 && await fits(), 'a window too small for it falls back to AUTO');
    await X.close(); const Y = await open('phone'); await Y.act('opts'); await Y.frame(); const bs = await Y.btns(); ok(!bs.some(b => b.act === 'pxsize') && bs.some(b => b.act === 'toppad'), 'phones keep HUD TOP MARGIN instead'); await Y.close() });

  // ---- 6 the gate ----
  await T('gate: always sealed', async () => {
    const X = await open('phone'); await brood(X); await X.R(() => { G.lv = 3; G.xp = QXP[3]; ugFound(1); G.ug.f = .01; return 1 }); await X.sim(1);
    await X.R(() => { ugGateAct(1); UG.gate.prog = 1; UG.gate.hp = UG.gate.mhp; G.ug.gs = 0; selectOnly([G.heart]); return 1 }); await X.frame();
    const bs = await X.R(() => { const o = [[], []]; ugPanel(o, false, 'bld'); return o[1].map(b => b[0] + '/' + b[4]) }); ok(bs.includes('GATE/SEALED') && !bs.some(b => /^(OPEN|SEAL)\b/.test(b)), 'no OPEN or SEAL button: ' + bs.join(' '));
    ok(await X.R(() => ugGateShut()), 'an old save with an open gate is sealed');
    const t = await X.R(() => { const u = G.ug, q = spawn('skitter', u.sx, u.sy + 2); ugPass(q, [u.sx, u.sy, 'm', 9, null, true], true); const v = spawn('marine', u.sx, u.sy + 2); ugPass(v, [u.sx, u.sy, 'm', 9, null, true], true); return [q.hidT, q.y > UGB, v.y > UGB, v.tgt === UG.gate] });
    ok(t[0] === .45 && t[1], 'the brood passes in 0.45 s'); ok(!t[2] && t[3], 'VERTX must break it'); await X.close() });

  // ---- 8 upgrades ----
  await T('upgrades: no DNA for the pool and the heart, armory needs ship levels', async () => {
    const X = await open('phone'); await brood(X); const r = await X.R(() => { G.lv = 5; G.dna = 0; const p = spawn('pool', G.heart.x + 50, G.heart.y); p.prog = 1; G.bio = 279; const a = brCanUpgradePool(); G.bio = 280; const b = brUpgradePool(1); p.bAscT = .01; return [a, b, G.bio] });
    ok(r[0] === 'NEED 280 BIOMASS' && r[1] && r[2] === 0, 'the pool: 280 biomass, no DNA'); await X.sim(1);
    const h = await X.R(() => { G.bio = 419; const a = brCanAscendHeart(); G.bio = 420; return [a, brAscendHeart(1), G.bio, G.dna] }); ok(h[0] === 'NEED 420 BIOMASS' && h[1] && h[2] === 0, 'the heart: 420 biomass, no DNA'); await X.close();
    const V = await open('phone'); await vertx(V); const a = await V.R(() => { const hs = G.h, o = []; hs.tech = 1; hs.arm.wpn = 0; o.push(vxArmory('wpn'), vxArmory('wpn'), vxArmWhy('wpn')); hs.tech = 2; o.push(vxArmory('wpn'), vxArmWhy('wpn')); hs.tech = 3; o.push(vxArmory('wpn'), vxArmWhy('wpn')); return o });
    ok(a[0] === true && a[1] === false && a[2] === 'NEEDS SHIP LEVEL II', 'RIFLING I at ship level I, II refused'); ok(a[3] === true && a[4] === 'NEEDS SHIP LEVEL III', 'II at ship level II'); ok(a[5] === true && a[6] === 'FULLY UPGRADED', 'III at ship level III');
    await V.close() });

  // ---- 3 the powers stay ----
  for (const vp of ['phone', 'side', 'small', 'pc', 'hd']) await T('buttons: the powers never move (' + vp + ')', async () => {
    const X = await open(vp); await vertx(X); await X.R(() => { G.h.tech = 5; for (const k in G.h.cd) G.h.cd[k] = 0; for (const t of ['marine', 'flamer']) spawn(t, 90, 90); selectOnly([]); return 1 }); await X.sim(1); await X.frame();
    const pos = async () => (await X.btns()).filter(b => !(b.fl & 256)).reduce((o, b) => { (o[b.act + ':' + b.arg] = o[b.act + ':' + b.arg] || []).push([b.x, b.y, b.w, b.h]); return o }, {});
    const P3 = ['horb:strike', 'horb:pod', 'horb:medevac'], a = await pos(); ok(P3.every(k => a[k] && a[k].length === 1), 'VERTX, nothing selected: the three powers once each');
    const same = (p, q, K) => K.every(k => p[k] && q[k] && p[k].length === 1 && q[k].length === 1 && String(p[k]) === String(q[k]));
    const sel = { army: () => { selArmy(); return SEL.length }, engineers: () => { selectOnly(ENTS.filter(e => e.type === 'engineer')); return SEL.length }, 'a structure': () => { const t = spawn('turret', 120, 120); t.prog = 1; selectOnly([t]); return 1 } };
    const inside = async l => { const v = await X.p.evaluate(() => XBT.view()), bs = (await X.btns()).filter(b => !(b.fl & 256) && (v.L.land ? b.x >= v.L.px : b.y >= v.L.panelY)); let bad = 0; for (const b of bs) if (b.x < 0 || b.x + b.w > v.W || b.y + b.h > v.H + .5 || bs.some(c => c !== b && b.x < c.x + c.w && c.x < b.x + b.w && b.y < c.y + c.h && c.y < b.y + b.h)) bad++; ok(!bad && bs.length >= 9, l + ': ' + bs.length + ' buttons, all inside, none overlap') };
    for (const k in sel) { await X.R(sel[k]); await X.frame(); ok(same(a, await pos(), P3), k + ' selected: the powers are in the same place'); await inside(k) }
    if (vp !== 'small') await X.shot('vx_' + vp);
    await X.R(() => { selArmy(); return 1 }); await X.frame(); const n = await X.R(() => SEL.length); await X.press('horb', 'strike'); ok(await X.R(() => UI.strike) === 1 && await X.R(() => SEL.length) === n, 'STRIKE aims with the army still selected'); ok(same(a, await pos(), P3), 'and they stay while aiming');
    await X.press('horb', 'pod'); ok(await X.R(() => UI.strike) === 2, 'POD while aiming switches to the pod'); await X.close();
    const Y = await open(vp); await brood(Y); await Y.R(() => { G.lv = 5; for (let i = 0; i < 4; i++) spawn('brute', G.heart.x + 30 + i * 8, G.heart.y + 50); spawn('larva', G.heart.x - 20, G.heart.y + 30); selectOnly([]); return 1 }); await Y.sim(1); await Y.frame();
    const pos2 = async () => (await Y.btns()).filter(b => !(b.fl & 256)).reduce((o, b) => { (o[b.act] = o[b.act] || []).push([b.x, b.y, b.w, b.h]); return o }, {}), B3 = ['egg', 'scream', 'frenzy'], c = await pos2(); ok(B3.every(k => c[k] && c[k].length === 1), 'Brood, nothing selected: EGG, SCREAM, FRENZY once each');
    for (const [k, f] of [['army', () => { selArmy(); return 1 }], ['drones', () => { selDrones(); return 1 }], ['larvae', () => { selLarva(); return 1 }], ['the hive', () => { selectOnly([G.heart]); return 1 }]]) { await Y.R(f); await Y.frame(); ok(same(c, await pos2(), B3), k + ' selected: the powers are in the same place') }
    await Y.R(() => { selArmy(); return 1 }); await Y.frame(); if (vp !== 'small') await Y.shot('br_' + vp); const x = (await Y.btns()).filter(b => b.act === 'clear').length; ok(x === 1, 'one X button drops the selection'); await Y.close() });

  // ---- 4 down and up ----
  await T('underhive: the brood goes down by a tap on the mound, up by the button, the key and the shaft', async () => {
    const X = await open('phone'); await brood(X); await X.R(() => { G.lv = 4; G.xp = QXP[4]; ugFound(1); G.ug.f = .01; return 1 }); await X.sim(1);
    await X.R(() => { const h = G.heart; window.__u = [spawn('skitter', h.x + 30, h.y + 45), spawn('brute', h.x - 30, h.y + 45), spawn('stinger' in DEF ? 'stinger' : 'skitter', h.x, h.y + 60)]; selectOnly([]); centerOn(h.x, h.y); return 1 }); await X.frame();
    const tap = async (x, y, o) => { const s = await X.world(x, y); await X.p.mouse.click(s[0], s[1], o || {}); await X.frame() }, hp = await X.R(() => [G.heart.x, G.heart.y - 8, G.ug.sx, G.ug.sy]);
    await tap(hp[0], hp[1]); ok(await X.R(() => SEL.length === 1 && SEL[0] === G.heart), 'nothing selected: a tap on the mound selects it');
    await X.R(() => { selectOnly(window.__u); return 1 }); await X.frame(); ok((await X.btns()).some(b => b.act === 'uggo'), 'a DOWN button with the group'); await tap(hp[0], hp[1]);
    ok(await X.R(() => SEL.length === 3 && SEL.filter(e => e.ty > UGB).length === SEL.filter(e => !e.d.fly).length), 'a tap on the mound sends the walkers down'); await X.sim(12); const dn = await X.R(() => window.__u.filter(e => !e.d.fly).every(e => e.y > UGB)); ok(dn, 'they are below');
    await X.R(() => { selectOnly(window.__u.filter(e => e.y > UGB)); return 1 }); await X.frame(); await X.press('uggo'); await X.sim(12); ok(await X.R(() => window.__u.every(e => e.y < UGB)), 'UP brings them back');
    await X.R(() => { selectOnly(window.__u); return 1 }); await X.p.keyboard.press('Digit4'); await X.frame(); await X.sim(12); ok(await X.R(() => window.__u.filter(e => !e.d.fly).every(e => e.y > UGB)), 'key 4 sends them down');
    await X.R(() => { selectOnly(window.__u.filter(e => e.y > UGB)); const U = ugHall(); centerOn(U[0], U[1] + 20); for (const e of ENTS) if (!e.dead && e.y > UGB && Math.abs(e.x - U[0]) < 14 && Math.abs(e.y - U[1]) < 20) { e.x = U[0] + 4; e.y = U[1] + 14 } return 1 }); await X.frame(); const U = await X.R(() => ugHall());
    await tap(U[0], U[1] - 8, { button: 'right' }); await X.sim(12); ok(await X.R(() => window.__u.every(e => e.y < UGB)), 'a right click on the shaft brings them up');
    await X.R(() => { const h = spawn('hiveling', ugHall()[0], ugHall()[1] + 6); selectOnly([h]); return 1 }); await X.frame(); ok(!(await X.btns()).some(b => b.act === 'uggo'), 'hivelings stay below: no UP button'); await X.close() });
  await T('underhive: VERTX go down through the mouth once the gate is gone', async () => {
    const X = await open('phone'); await vertx(X); await X.R(() => { G.vxHold = 0; G.bot = 0; aiOff = 1; return 1 }).catch(() => 0);
    const s = await X.R(() => { G.tut = 0; G.tutX = 0; G.lv = 4; G.bio = 900; ugFound(1); ugFoundDone(1); ugGateAct(1); if (UG.gate) UG.gate.prog = 1; for (const e of ENTS) if (!e.dead && e.t === 0 && !e.d.bld && e.type !== 'queen') e.dead = e.gone = 1; const m = []; for (let i = 0; i < 4; i++) m.push(spawn('marine', G.ug.sx - 12 + i * 8, G.ug.sy + 26)); window.__m = m; selectOnly(m); centerOn(G.ug.sx, G.ug.sy); return [!!UG.gate, ugSeen()] }); await X.sim(.2); await X.frame();
    ok(s[0], 'the hive has a gate'); const b = (await X.btns()).find(b => b.act === 'uggo'); ok(b && (b.fl & 1), 'DOWN is dim while the gate stands'); ok(await X.R(() => { ugGo(SEL); return SEL.every(e => !(e.ty > UGB)) }), 'and nobody goes');
    await X.R(() => { const g = UG.gate; g.dead = 1; g.gone = 1; UG.gate = null; for (const e of window.__m) { e.hp = e.mhp = 5000; e.ord = 'idle'; e.tgt = null } G.ug.vk = 0; return 1 }); await X.frame(); const w = await X.R(() => [G.ug.sx, G.ug.sy]); const c = await X.world(w[0], w[1] + 3); await X.p.mouse.click(c[0], c[1]); await X.frame();
    ok(await X.R(() => window.__m.every(e => e.ty > UGB)), 'a tap on the open mouth sends them down'); ok(await X.R(() => ugCanView() === ''), 'the underhive view opens'); await X.sim(10); ok(await X.R(() => window.__m.some(e => !e.dead && e.y > UGB)), 'they are below');
    const h = await X.R(() => { const m = spawn('marine', G.heart.x + 40, G.heart.y + 40); selectOnly([m]); return [G.heart.x, G.heart.y - 8] }); await X.R(() => { centerOn(G.heart.x, G.heart.y); return 1 }); await X.frame(); const q = await X.world(h[0], h[1]); await X.p.mouse.click(q[0], q[1]); await X.frame(); ok(await X.R(() => SEL[0].tgt === G.heart || SEL[0].otg === G.heart), 'a tap on the mound itself still attacks it'); await X.close() });

  // ---- 5 groups of structures ----
  await T('structures: several at once', async () => {
    const X = await open('pc'); await vertx(X); await X.R(() => { G.tut = 0; G.tutX = 0; for (const e of ENTS) if (!e.dead && !e.sp && e.t === 1) e.dead = e.gone = 1; window.__f = []; for (let i = 0; i < 5; i++) { const f = spawn('fence', 100 + i * PG, 100); f.prog = 1; window.__f.push(f) } const t = [spawn('turret', 100, 150), spawn('turret', 140, 150)]; t.forEach(e => e.prog = 1); window.__t = t; centerOn(120, 125); ZM.k && 0; return 1 }); await X.sim(.1); await X.frame();
    const box = async (x0, y0, x1, y1, sh) => { const a = await X.world(x0, y0), b = await X.world(x1, y1); if (sh) await X.p.keyboard.down('Shift'); await X.p.mouse.move(a[0], a[1]); await X.p.mouse.down(); if (!sh) await X.p.waitForTimeout(450); await X.p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); await X.p.mouse.move(b[0], b[1]); await X.p.mouse.up(); if (sh) await X.p.keyboard.up('Shift'); await X.frame() };
    const n = t => X.R(t => SEL.filter(e => !t || e.type === t).length, t);
    await box(90, 88, 100 + 5 * 8 + 10, 108, true); ok(await n('fence') === 5 && await n() === 5, 'SHIFT + drag selects the 5 fences (' + await n() + ')'); await X.shot('fences');
    const v = await X.R(() => window.__f.reduce((a, e) => a + bldSellValue(e), 0)), cr = await X.R(() => G.h.cr); await X.press('bsell'); await X.press('bsell'); const got = await X.R(() => G.h.cr) - cr; ok(got >= v && got < v + 15 && await X.R(() => window.__f.every(e => e.dead)), 'SELL sells all of them for ' + v + ' (+' + Math.round(got) + ' with the income)');
    await X.R(() => { window.__f = []; for (let i = 0; i < 4; i++) { const f = spawn('fence', 100 + i * PG, 100); f.prog = 1; window.__f.push(f) } selectOnly([]); return 1 }); await X.frame();
    const at = async (i, o) => { const s = await X.R(i => { const e = window.__f[i]; return [e.x, e.y - e.r * .6] }, i), p = await X.world(s[0], s[1]); await X.p.mouse.click(p[0], p[1], o || {}); await X.frame() };
    await at(0); await X.p.waitForTimeout(450); await X.p.keyboard.down('Shift'); await at(2); ok(await n() === 2, 'SHIFT + click adds one'); await at(0); ok(await n() === 1, 'and takes one out'); await X.p.keyboard.up('Shift');
    await X.R(() => { selectOnly([]); UI.lastTapE = null; return 1 }); await at(1, { clickCount: 1 }); await at(1); ok(await n('fence') === 4, 'a double click selects every fence in view');
    await X.R(() => { const m = spawn('marine', 110, 108); window.__mm = m; return 1 }); await X.frame(); await box(90, 88, 150, 116, false); ok(await n('marine') === 1 && await n() === 1, 'a box with a marine in it selects the marine');
    await X.R(() => { G.perks[1].turret = 2; G.h.tech = 5; G.h.cr = 5000; selectOnly(window.__t); return 1 }); await X.frame(); const u = await X.R(() => window.__t.map(e => bldUpOK(e))); await X.press('bup'); ok(await X.R(() => window.__t.every(e => e.bu > 0)), 'UPGRD refits both turrets (' + u + ')');
    await X.R(() => { const E = [spawn('engineer', 95, 120)]; for (const f of window.__f) f.hp = f.mhp * .75; selectOnly(window.__f); return 1 }); await X.frame(); await X.press('bfix'); await X.sim(50); ok(await X.R(() => window.__f.every(e => e.hp >= e.mhp * .9)), 'FIX: the engineer repairs all four, one after the other'); await X.close() });

  // ---- 7 credits ----
  await T('credits: burning, blisters, plants', async () => {
    const X = await open('phone'); await vertx(X); await X.sim(30);
    // blow a target up with the real order and return the credits it brought (income off: cr is read around the blast)
    const blow = pick => X.R(s => { const tg = eval(s)(), c = [spawn('engineer', tg.x + 12, tg.y + 8)]; for (const e of ENTS) if (e.t === 0 && !e.d.bld && !e.sp) e.dead = e.gone = 1; const c0 = G.h.cr, j = terOrder(c, tg, 'dem'); if (!j) return { why: TER.why };
      const paid = c0 - G.h.cr, gain = terGain(tg); G.ter.j.splice(G.ter.j.indexOf(j), 1); const c1 = G.h.cr; terBlast(j, tg); return { paid, gain, got: G.h.cr - c1, again: terGain(tg) } }, pick);
    const full = await blow('()=>{const n=G.fungus[0];n.amt=n.max=800;return n}'); ok(full.paid === 0 && full.got === 40, 'a full fungus patch is free to burn and pays 40: ' + JSON.stringify(full));
    const half = await blow('()=>{const n=G.fungus[1];n.amt=400;return n}'); ok(half.got === 20, 'half a patch pays 20: ' + half.got);
    ok(await X.R(() => { const n = G.fungus[0], i = 0; n.amt = 100; return terGain(n) }) === 5, 'a scorched patch pays only for what grew back');
    const plant = await blow("()=>MAP.obj.find(o=>o.k==='plant'&&!o.off&&!o.ovg)"); ok(plant.paid === 0 && plant.got === 5, 'a plant pays 5: ' + JSON.stringify(plant));
    const rock = await blow("()=>MAP.obj.find(o=>o.k==='rock'&&!o.off&&!o.ovg)"); ok(rock.paid >= 20 && rock.paid <= 50 && rock.got === 0, 'a rock still costs: ' + JSON.stringify(rock));
    const bl = await blow("()=>{const o=MAP.obj.filter(o=>o.k==='rock'&&!o.off&&!o.ovg)[1];terMakeBlister(o,{t:0,c:40});return o}"); ok(bl.paid === 0 && bl.got === 25, 'a blister pays 25 once, free to demolish: ' + JSON.stringify(bl));
    const shot = await X.R(() => { for (const e of ENTS) if (e.type === 'skitter') e.dead = e.gone = 1; const o = MAP.obj.filter(o => o.k === 'rock' && !o.off && !o.ovg)[2]; terMakeBlister(o, { t: 0, c: 40 }); const be = TER.bl.get(o.i), c = G.h.cr; hurt(be, 9999, null); return G.h.cr - c }); await X.sim(.5); ok(shot === 25, 'shot down it pays the same 25: ' + shot);
    // the button and the labels
    await X.R(() => { const e = spawn('engineer', G.fungus[2].x + 20, G.fungus[2].y); G.fungus[2].amt = 700; selectOnly([e]); centerOn(e.x, e.y); G.h.cr = 0; return 1 }); await X.sim(.3); await X.frame(); const bt = (await X.btns()).find(b => b.act === 'tdem'); ok(bt && !(bt.fl & 1), 'DEMOL is never grey for lack of credits'); await X.press('tdem'); await X.shot('demol');
    const j = await X.R(() => { const n = G.fungus[2]; terTap(n.x, n.y); return [G.ter.j.length, UI.toasts.map(t => t.s || t[0] || '').join('|')] }); ok(j[0] === 1, 'a broke commander can burn: ' + j[1]); await X.close() });

  await T('credits: exploring pays once', async () => {
    const X = await open('phone'); await vertx(X); await X.sim(20);
    const a = await X.R(() => { fogUpd(); return [G.h.exP, G.h.exB > 0, G.h.cr, G.h.exB] }); ok(a[1] && a[0] <= 1, 'the starting view is free (paid ' + a[0] + '%, free cells ' + a[3] + ')');
    const r = await X.R(() => { const n = FOG.w * FOG.h, p0 = G.h.exP, c0 = G.h.cr, e = spawn('raider', WW / 2, WH / 2); fogUpd(); const c = FOG.ex[1].reduce((x, y) => x + y, 0), p = Math.floor((c - G.h.exB) * 100 / n); e.dead = e.gone = 1; const c1 = G.h.cr; fogUpd(); return { pct: p - p0, got: c1 - c0, more: G.h.cr - c1 } });
    ok(r.pct >= 1 && r.got === r.pct * 5 && r.more === 0, '+5 for each new 1%: ' + JSON.stringify(r));
    const s = await X.R(() => { const p = G.h.exP, c = G.h.cr; XBT.save('xb2'); XBT.load('xb2'); fogUpd(); return [p, G.h.exP, G.h.cr - c] }); ok(s[0] === s[1] && Math.abs(s[2]) < .01, 'loading does not pay again: ' + s);
    const all = await X.R(() => { const c = G.h.cr; FOG.ex[1].fill(1); fogUpd(); return [G.h.exP, G.h.cr - c] }); ok(all[0] <= 100 && all[0] >= 80, 'the whole map is worth at most 500 (' + all[0] * 5 + ')'); await X.close();
    // the brood player against the computer VERTX: its explored map is saved too
    const Y = await open('phone'); await Y.R(() => { XBT.start(1, 11, 0, { mode: 'vx' }); G.tut = -1; const e = spawn('raider', WW / 2, WH / 2); G.h = G.h || {}; return 1 }); await Y.sim(8);
    const q = await Y.R(() => { const p = G.h.exP, n0 = FOG.ex[1].reduce((x, y) => x + y, 0); XBT.save('xb2'); XBT.load('xb2'); fogUpd(); return [p, G.h.exP, n0, FOG.ex[1].reduce((x, y) => x + y, 0)] }); ok(q[0] !== undefined && q[0] === q[1] && q[3] >= q[2] * .95, 'the same for the computer VERTX: ' + q); await Y.close() });
  await T('credits: a campaign build phase pays nothing for its open map', async () => {
    const X = await open('phone');
    const s = await X.R(() => { XBT.startH(1, 61, 0, { front: { mode: 'settle', settle: { team: 1, min: 4 }, survey: 1 } }); const c = G.h.cr; frontFrame(1 / 60); fogUpd(); const ph = G.fr.ph, c1 = G.h.cr;
      XBT.startH(1, 11, 0, {}); G.tut = -1; XBT.sim(40); fogUpd(); const p = G.h.exP, f0 = G.fr; G.fr = { ph: 'fort' }; const c2 = G.h.cr; FOG.ex[1].fill(1, 0, FOG.w * 20); fogUpd(); const c3 = G.h.cr; G.fr = f0; fogUpd(); return { ph, settle: c1 - c, p, fort: c3 - c2, after: G.h.cr - c3, p2: G.h.exP } });
    ok(s.ph === 'settle' && s.settle === 0, 'settling a world pays nothing for the lit map (' + s.settle + ')'); ok(s.p >= 0 && s.fort === 0 && s.after === 0 && s.p2 === s.p, 'what a build phase shows stays free afterwards: ' + JSON.stringify(s)); await X.close() });
  await T('upgrades: the base planner keeps biomass for an army', async () => {
    const X = await open('phone');
    const s = await X.R(() => { const o = []; for (const m of [8.5, 30]) { XBT.start(1, 21, 0, { front: { hold: 0, tier: 'r', tmin: 0 } }); G.vxHold = 1; frontAutoBuild(0, m, .1); o.push([brPoolAsc() ? 1 : 0, G.brHA ? 1 : 0, ENTS.filter(e => !e.dead && isArmy(e) && e.t === 0).length]) } return o });
    ok(!s[0][0] && s[0][2] >= 6, 'a small budget builds an army, no ascension: ' + s[0]); ok(s[1][0] && s[1][1] && s[1][2] >= 6, 'a big budget ascends and still builds an army: ' + s[1]); await X.close() });

  // ---- 9 and 10: the strike and the pod ----
  await T('orbital: tech level and own forces nearby', async () => {
    const X = await open('pc'); await vertx(X); await X.sim(25);
    const b = async k => { await X.frame(); return (await X.btns()).find(b => b.act === 'horb' && b.arg === k) };
    await X.R(() => { for (const e of ENTS) if (!e.dead && !e.sp && (e.t === 1 || !e.d.bld)) e.dead = e.gone = 1; window.__m = spawn('marine', 150, 400); G.h.cr = 5000; G.h.tech = 1; return 1 }); await X.sim(.3);
    let s = await b('strike'), p = await b('pod'); const sub = await X.R(() => [orbT('strike', '')[4], orbT('pod', '')[4]]); ok(sub[0] === 'T III' && (s.fl & 1) && sub[1] === 'T II' && (p.fl & 1), 'tech I: both locked (' + sub + ')');
    await X.press('horb', 'strike'); ok(await X.R(() => !UI.strike && !vxOrb('strike', __m.x, __m.y) && !vxOrb('pod', __m.x, __m.y) && G.h.cr >= 5000), 'the shared call refuses too, and costs nothing'); await X.R(() => { G.h.tech = 2; return 1 }); s = await b('strike'); p = await b('pod'); ok((s.fl & 1) && !(p.fl & 1), 'tech II: the pod');
    await X.R(() => { G.h.tech = 3; centerOn(__m.x, __m.y); return 1 }); s = await b('strike'); ok(!(s.fl & 1), 'tech III: the strike');
    const far = await X.R(() => [vxOrbWhy('strike', __m.x + 30, __m.y), vxOrbWhy('strike', __m.x + 60, __m.y), vxOrbWhy('pod', __m.x + 60, __m.y)]); ok(far[0] === '' && /TOO FAR/.test(far[1]) && /TOO FAR/.test(far[2]), 'only inside the sight of a unit: ' + far.join(' / '));
    ok(await X.R(() => { const t = spawn('turret', 300, 300); t.prog = 1; const r = [vxOrbWhy('strike', 310, 300), vxOrbWhy('strike', 390, 300)]; t.dead = t.gone = 1; return r[0] === '' && r[1] !== '' }), 'a structure counts as well');
    await X.press('horb', 'strike'); const tap = async (dx) => { const w = await X.world(150 + dx, 400); await X.p.mouse.click(w[0], w[1]); await X.frame() };
    await tap(80); let f = (await X.btns()).find(b => b.act === 'hfire'); ok((f.fl & 1) && await X.R(() => /TOO FAR FROM YOUR FORCES/.test(hInfo()[0]) && !UI.sok), 'too far: FIRE is grey and the hint says why'); await X.shot('toofar');
    await X.press('hfire'); ok(await X.R(() => UI.strike === 1 && G.h.cr === 5000 || G.h.cr >= 5000), 'FIRE does nothing there');
    await tap(20); f = (await X.btns()).find(b => b.act === 'hfire'); ok(f.fl & 32, 'close enough: FIRE lights up'); await X.press('hfire'); ok(await X.R(() => !UI.strike && G.dir.strikes.length === 1 && G.h.cd.strike > 55 && G.h.cd.strike <= 60), 'the strike falls, the next one takes 60 s');
    await X.close() });

  await T('orbital: meteor rings need neither, the guide skips the level', async () => {
    const X = await open('phone'); await vertx(X); await X.sim(10);
    const r = await X.R(() => { G.h.tech = 1; G.h.cd.strike = 0; G.h.cr = 500; G.fr = G.fr || {}; G.fr.met = { ph: 'warn', t: 20, ft: 0, list: [{ x: 400, y: 120, big: 0, u: [1, 2, 3, 4], at: 3 }] }; const S = pfS(); S.lk = 1; const a = vxOrbWhy('strike', 404, 122), b = vxOrbWhy('strike', 300, 120), c = vxOrbWhy('pod', 404, 122), l = hOrbLock('strike'), o = vxOrb('strike', 404, 122), k = G.h.cr; S.lk = 0; const d = hOrbLock('strike'); delete G.fr.met; return { a, b: !!b, c: !!c, l, o, k, d: !!d } });
    ok(r.a === '' && r.b && r.c && r.l === '' && r.o && r.k === 420 && r.d, 'a ring can be struck at tech I, the ground beside it cannot: ' + JSON.stringify(r));
    const t = await X.R(() => { G.h.cd.strike = 0; G.h.cr = 500; G.tut = VTUT.findIndex(s => s.str); const m = ENTS.find(e => !e.dead && e.t === 1 && !e.sp && !e.hid && fogSight(e) > 0 && e.y < UGB); const a = vxOrbWhy('strike', m.x, m.y), b = vxOrbWhy('strike', m.x > WW / 2 ? 5 : WW - 5, m.y > WH / 2 ? 5 : WH - 5), c = vxOrbLv('pod'); G.tut--; const e = vxOrbLv('strike'); G.tut = -1; return [a, b, c, e && vxOrbLv('strike')] });
    ok(t[0] === '' && /TOO FAR/.test(t[1]) && t[2] && t[3], 'the guide: strike near the troops only, the pod stays locked, over when the guide ends: ' + t.join(' / ')); await X.close() });

  await T('review: drones ordered down stay, the repair round ends with STOP', async () => {
    const X = await open('phone'); await brood(X);
    const d = await X.R(() => { G.lv = 4; G.xp = QXP[4]; G.bio = 900; ugFound(1); ugFoundDone(1); return ugOn() });
    ok(d, 'the underhive is founded'); const n = await X.R(() => { const D = ENTS.filter(e => !e.dead && e.type === 'drone').slice(0, 2); window.__d = D; selectOnly(D); ugGo(SEL); XBT.sim(25); const a = D.filter(e => e.y > UGB).length; const f = G.fungus.find(n => n.amt > 0); selectOnly(D); cmdGather(f); XBT.sim(12); return [D.length, a, D.filter(e => e.y > UGB).length] });
    ok(n[0] === 2 && n[1] === 2 && n[2] === 0, 'drones stay below until the next order: ' + n); await X.close();
    const Y = await open('phone'); await vertx(Y); await Y.sim(5);
    const s = await Y.R(() => { const T = [0, 1, 2].map(i => { const t = spawn('turret', 120 + i * 40, 140); t.prog = 1; t.hp = t.mhp * .3; return t }), e = spawn('engineer', 110, 150); window.__t = T; for (const o of ENTS) if (o.type === 'engineer' && o !== e) o.dead = o.gone = 1; selectOnly(T); bldFixAct(); XBT.sim(1); const on = e.fx; selectOnly([e]); cmdStop(false); e.site = spawn('fence', 112, 160); e.site.prog = .9; XBT.sim(8); const idle = !e.site, q0 = T.filter(t => t.hp > t.mhp * .5).length;
      selectOnly([T[2]]); bldFixAct(); const q = T.map(t => t.fxq | 0).join(''); XBT.sim(1); T[2].dead = 1; return { on, idle, q0, q } });
    ok(s.on === 1 && s.idle && s.q0 === 0, 'STOP ends the round: after another job the engineer waits: ' + JSON.stringify(s)); ok(s.q === '001', 'a new FIX does not bring the old round back: ' + s.q); await Y.close() });
  await T('review: groups with watch towers, SHIFT keeps the army, the saved top margin', async () => {
    const X = await open('pc'); await vertx(X);
    const r = await X.R(() => { G.tut = -1; for (const e of ENTS) if (!e.dead && !e.sp && e.t === 1) e.dead = e.gone = 1; G.perks[1].turret = 2; G.h.tech = 5; G.h.cr = 5000; G.cmp = G.cmp || 0; const w = [0, 1].map(i => { const t = spawn('watch', 120 + i * 60, 120); t.prog = 1; return t }), t = spawn('turret', 150, 160); t.prog = 1; window.__w = w; window.__u = t; centerOn(150, 140); selectOnly(w); return 1 }); await X.frame();
    const sub = () => X.R(() => { const L = [[], []]; const b = bldUpBtnN(bldSelList()); return b ? b[0] + ' ' + b[4] : '' });
    ok(r && await sub() === 'UPGRD 360', 'two watch towers: the button shows both prices (' + await sub() + ')'); await X.p.keyboard.press('KeyY'); await X.frame(); ok(await X.R(() => window.__w.every(e => e.wbu > 0)), 'the UPGRADE key refits both');
    await X.R(() => { const t = spawn('watch', 240, 120); t.prog = 1; window.__w.push(t); selectOnly([t, window.__u]); return 1 }); await X.frame(); const c0 = await X.R(() => G.h.cr), sb = await sub(); await X.press('bup');
    const m = await X.R(() => [window.__w[2].wbu > 0, window.__u.bu > 0, G.h.cr]); ok(m[0] && m[1] && Math.abs(c0 - m[2] - sb.split(' ')[1]) < 3, 'a watch tower and a turret go up together for the price shown: ' + sb);
    const k = await X.R(() => { const M = [spawn('marine', 300, 300), spawn('marine', 310, 300)]; selectOnly(M); boxSelect((100 - CAM.x) * ZM.z, (90 - CAM.y) * ZM.z, (260 - CAM.x) * ZM.z, (180 - CAM.y) * ZM.z, true); return SEL.map(e => e.type).join() }); ok(k === 'marine,marine', 'SHIFT + drag over structures keeps the selected troops: ' + k);
    const o = await X.R(() => { const f = () => { MODE = 'title'; SCR = 'options'; nB = 0; tick(0); return BTN.slice(0, nB).some(b => b.act === 'toppad') }; OPT.topPad = 0; const a = f(); OPT.topPad = 8; const b = f(); OPT.topPad = 0; return [a, b] }); ok(!o[0] && o[1], 'HUD TOP MARGIN shows on a desktop only while one is set: ' + o); await X.close() });

  //+MORE
  await b.close(); console.log(errs.length ? 'page errors:\n' + errs.slice(0, 6).join('\n') : 'no page errors'); console.log(fails || errs.length ? 'FAILED ' + fails : 'ALL OK'); process.exit(fails || errs.length ? 1 : 0);
})();
