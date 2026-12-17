// Larvae and auto-lay (v4): the larva cap (10 + 1 per finished brood sac + 2 per NURSERY perk level), eggs that wait for a
// free larva slot and hatch at once when one frees, morphs that free the slot and take the caste's supply (refused when
// short), the 3 AUTO-LAY modes (OFF -> AUTO -> FILL) through the real button, key A and the controller, the HUD numbers
// (EGG x/y, LARVA x/y, supply x/y) in portrait and landscape, saves, and the hive AI and brood bot under the new rules.
// usage: node test/larva.js   (exit 1 on a failed check; screenshots in test/shots/larva_*.png)
const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
const SHOT = ROOT + '/test/shots/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++ };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  // a fake controller (the browser Gamepad API), driven by the test
  await p.addInitScript(() => { const pad = { connected: true, id: 'test pad', buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] };
    window.__pad = pad; window.__padOn = false; Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => window.__padOn ? [pad] : [] }) });
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(300);
  const R = (f, a) => p.evaluate(([s, a]) => XBT.run(s, a), [String(f), a || []]);
  const btn = async (act, arg) => (await p.evaluate(() => XBT.btns())).find(x => x.act === act && (arg === undefined || x.arg === arg));
  async function tap(act, arg, hold) {
    const bt = await btn(act, arg); if (!bt) throw new Error('no button ' + act + ' ' + arg);
    const [sx, sy] = await p.evaluate(([x, y]) => XBT.toScreen(x, y), [bt.x + bt.w / 2, bt.y + bt.h / 2]);
    if (hold) { await p.mouse.move(sx, sy); await p.mouse.down(); await p.waitForTimeout(hold); await p.mouse.up() } else await p.touchscreen.tap(sx, sy);
    await p.waitForTimeout(90);
  }
  // the labels the AUTO button shows right now (drawn by the game this frame)
  const autoBtn = () => R(() => { const b = brAutoBtn(); return b[0] + '/' + b[4] });
  // every string the game draws in one frame, with its position (txt is wrapped for a few frames)
  async function drawn() {
    await R(() => { window.__T = []; const o = txt; window.__txt0 = o; txt = function (s, x, y) { window.__T.push([String(s), x, y]); return o.apply(this, arguments) } });
    await p.waitForTimeout(120); const t = await R(() => { txt = window.__txt0; return window.__T.slice(-400) }); return t
  }
  const setup = (seed, o) => p.evaluate(([s, o]) => { XBT.start(1, s, 0, o); XBT.run(String(() => { G.vxHold = 1; G.bio = 5000; G.tut = -1; const h = G.heart; centerOn(h.x, h.y + 20) })) }, [seed, o || {}]);

  // ---------- 1. larva cap: 10 + 1 per FINISHED brood sac + 2 per NURSERY perk level; larvae take no supply ----------
  await setup(77);
  let r = await R(() => { const out = { m0: brLarvaMax(), s0: supUsed() }; const h = G.heart;
    const s1 = spawn('sac', h.x - 34, h.y - 22); s1.prog = .5; out.mSite = brLarvaMax();
    s1.prog = 1; out.m1 = brLarvaMax(); const s2 = spawn('sac', h.x + 34, h.y - 22); s2.prog = 1; out.m2 = brLarvaMax();
    for (let i = 0; i < 4; i++) spawn('larva', h.x - 8 + i * 4, h.y + 14); out.s1 = supUsed(); out.lar = brLarvaCount(); return out });
  ok(r.m0 === 10, 'larva cap starts at 10 (' + r.m0 + ')');
  ok(r.mSite === 10, 'a brood sac still growing adds no larva slot (' + r.mSite + ')');
  ok(r.m1 === 11 && r.m2 === 12, 'each finished brood sac adds 1 larva slot (' + r.m1 + ', ' + r.m2 + ')');
  ok(r.s1 === r.s0 && r.lar === 4, 'larvae take no supply (supply ' + r.s0 + ' -> ' + r.s1 + ' with 4 larvae)');
  await setup(77, { perks: { 0: { nursery: 2 } } });
  ok(await R(() => brLarvaMax()) === 14, 'NURSERY perk level 2 adds 4 larva slots (' + await R(() => brLarvaMax()) + ')');
  ok(await R(() => { const k = G.perks; G.perks = undefined; const m = brLarvaMax(); G.perks = k; return m }) === 10, 'no campaign perks: the cap reads them safely');

  // ---------- 2. a ready egg waits for a free larva slot, then hatches at once ----------
  await setup(78);
  await R(() => { const h = G.heart; const s = spawn('sac', h.x - 34, h.y - 22); s.prog = 1; for (let i = 0; i < 11; i++) { const l = spawn('larva', h.x - 20 + i * 4, h.y + 16); l.gx = l.x; l.gy = l.y } G.layCd = 0 });
  await tap('egg'); r = await R(() => ({ eggs: brEggCount(), lar: brLarvaCount(), max: brLarvaMax() }));
  ok(r.eggs === 1 && r.lar === 11 && r.max === 11, 'the EGG button lays with the larva cap full (eggs ' + r.eggs + ', larvae ' + r.lar + '/' + r.max + ')');
  await R(() => { for (const e of ENTS) if (e.type === 'egg') e.tm = .05 });
  await p.evaluate(() => XBT.sim(1, 1 / 30));
  r = await R(() => { const e = ENTS.find(o => !o.dead && o.type === 'egg'); return { egg: !!e, wt: e ? e.wt : 0, info: e ? brSelInfo(e) : '', lar: brLarvaCount(), st: brState().eggWait } });
  ok(r.egg && r.wt === 1 && r.lar === 11 && r.st === 1, 'the ready egg waits while every larva slot is taken (wt ' + r.wt + ', waiting ' + r.st + ')');
  ok(/LARVA SLOT/.test(r.info), 'its info line says why: "' + r.info + '"');
  const supA = await R(() => supUsed());
  await tap('larva'); await tap('morph', 'drone');
  r = await R(() => ({ lar: brLarvaCount(), coc: ENTS.filter(e => !e.dead && e.type === 'cocoon').length, sup: supUsed(), egg: brEggCount() }));
  ok(r.coc === 1 && r.sup === supA + 1, 'LARVA > DRONE: the cocoon takes the drone supply (' + supA + ' -> ' + r.sup + ')');
  await p.evaluate(() => XBT.sim(2 / 30, 1 / 30));
  r = await R(() => ({ lar: brLarvaCount(), egg: brEggCount() }));
  ok(r.egg === 0 && r.lar === 11, 'the morph freed a slot and the waiting egg hatched at once (eggs ' + r.egg + ', larvae ' + r.lar + ')');

  // ---------- 3. morphs need the caste's full supply; refused clearly when it is short ----------
  r = await R(() => { G.lv = 2; recalcEff(); const h = G.heart; let n = 0; while (supCap() - supUsed() > 1 && n < 200) { const e = spawn('skitter', h.x + 30, h.y + 30 + (n % 5)); e.gx = e.x; e.gy = e.y; n++ } return { free: supCap() - supUsed(), why: brCanMorph('spitter'), whyS: brCanMorph('skitter') } });
  ok(r.free === 1 && /NEED 2 SUPPLY/.test(r.why) && r.whyS === '', 'with 1 supply free a spitter is refused ("' + r.why + '"), a skitter is not');
  await tap('larva');
  const sp = await btn('morph', 'spitter'); ok(sp && (sp.fl & 1), 'the SPITR button is greyed out');
  ok(await R(() => brMorphRow().find(b => b[2] === 'spitter')[4]) === 'NO SUP', 'and its label says NO SUP');
  let lar0 = await R(() => brLarvaCount()); await tap('morph', 'spitter');
  r = await R(() => ({ lar: brLarvaCount(), toast: UI.toasts.map(t => t.s).join(' | ') }));
  ok(r.lar === lar0 && /NEED 2 SUPPLY/.test(r.toast), 'tapping it refuses with a clear message: "' + r.toast.split(' | ').pop() + '"');
  await tap('morph', 'skitter'); r = await R(() => ({ lar: brLarvaCount(), free: supCap() - supUsed() }));
  ok(r.lar === lar0 - 1 && r.free === 0, 'a skitter fits: the larva slot frees, the supply is now full (free ' + r.free + ')');
  r = await R(() => { selectOnly(ENTS.filter(e => !e.dead && e.type === 'larva')); UI.selT = 0; return selSummary() });
  ok(/LARVA X\d+ - 0 SUPPLY FREE/.test(r), 'the larva group summary shows the free supply: "' + r + '"');

  // ---------- 4. AUTO-LAY: OFF -> AUTO -> FILL -> OFF on the real button ----------
  await setup(79);
  await R(() => { const h = G.heart; const s = spawn('sac', h.x - 34, h.y - 22); s.prog = 1; selectOnly([]) });
  ok(await autoBtn() === 'AUTO/OFF', 'the button starts as AUTO / OFF');
  await tap('autolay');
  ok(await R(() => G.brAuto) === 1 && await autoBtn() === 'AUTO/ON', 'tap 1: AUTO (' + await autoBtn() + ', toast "' + await R(() => UI.lt.s) + '")');
  await p.evaluate(() => XBT.sim(90, 1 / 30));
  r = await R(() => ({ eggs: brEggCount(), lar: brLarvaCount(), max: brLarvaMax(), st: brAutoState(), wt: brState().eggWait }));
  ok(r.eggs + r.lar === r.max && r.wt === 0 && r.st === 'WAIT', 'AUTO lays until every egg has a larva slot, then waits (eggs ' + r.eggs + ' + larvae ' + r.lar + ' = cap ' + r.max + ', ' + r.st + ')');
  ok(await autoBtn() === 'AUTO/WAIT', 'the button shows AUTO / WAIT');
  await R(() => { let n = 0; for (const e of ENTS) if (!e.dead && e.type === 'larva' && n < 3) { killE(e, null, 1); n++ } });
  await p.evaluate(() => XBT.sim(20, 1 / 30));
  r = await R(() => ({ eggs: brEggCount(), lar: brLarvaCount(), max: brLarvaMax() }));
  ok(r.eggs + r.lar === r.max, 'slots that free up are filled again (eggs ' + r.eggs + ' + larvae ' + r.lar + ' = ' + r.max + ')');
  await tap('autolay');
  ok(await R(() => G.brAuto) === 2 && await autoBtn() === 'FILL/ON', 'tap 2: FILL (' + await autoBtn() + ')');
  await p.evaluate(() => XBT.sim(90, 1 / 30));
  r = await R(() => ({ eggs: brEggCount(), em: brEggMax(), lar: brLarvaCount(), max: brLarvaMax(), wt: brState().eggWait, st: brAutoState() }));
  ok(r.eggs === r.em && r.lar === r.max && r.wt > 0 && r.st === 'FULL', 'FILL lays until the egg limit is full, eggs wait for slots (eggs ' + r.eggs + '/' + r.em + ', larvae ' + r.lar + '/' + r.max + ', waiting ' + r.wt + ')');
  ok(await autoBtn() === 'FILL/FULL', 'the button shows FILL / FULL');
  // HUD screenshots in this busy state (FILL, full larva cap, waiting eggs), portrait first
  await R(() => { const h = G.heart; centerOn(h.x, h.y + 10); UI.toasts.length = 0; UI.banner = null }); await p.waitForTimeout(150);
  await p.screenshot({ path: SHOT + 'larva_hud_p.png' });
  let T = await drawn(); r = await R(() => { const c = brCounts(); return { s: [c.egg + '/' + brEggMax(), c.lar + '/' + c.lmax, G.sup + '/' + supCap()], mx: L.mx } });
  const has = (t, s) => t.some(x => x[0] === s), right = (t, s) => { const x = t.find(o => o[0] === s); return x ? x[1] + s.length * 4 : 0 };
  ok(has(T, 'EGG ' + r.s[0]) && has(T, 'LARVA ' + r.s[1]) && has(T, r.s[2]), 'portrait HUD shows EGG ' + r.s[0] + ', LARVA ' + r.s[1] + ' and supply ' + r.s[2]);
  ok(right(T, 'LARVA ' + r.s[1]) < r.mx, 'portrait: the EGG / LARVA line ends before the minimap (' + right(T, 'LARVA ' + r.s[1]) + ' < ' + r.mx + ')');
  ok(has(T, 'FILL:FULL') && T.some(x => /^\d+ WAITING$/.test(x[0])), 'portrait HUD line 2: FILL:FULL and the waiting eggs');
  await tap('larva'); await R(() => { UI.toasts.length = 0 }); await p.waitForTimeout(100); await p.screenshot({ path: SHOT + 'larva_morph_p.png' }); await R(() => selectOnly([])); await p.waitForTimeout(100);
  // tap 3: OFF - nothing more is laid
  await tap('autolay');
  ok(await R(() => G.brAuto) === 0 && await autoBtn() === 'AUTO/OFF', 'tap 3: back to OFF');
  await R(() => { let n = 0; for (const e of ENTS) if (!e.dead && e.type === 'egg' && n < 5) { killE(e, null, 1); n++ } });
  const e0 = await R(() => brEggCount()); await p.evaluate(() => XBT.sim(20, 1 / 30));
  ok(await R(() => brEggCount()) === e0, 'OFF lays no eggs');
  // a long press explains the modes without switching
  await tap('autolay', undefined, 700);
  ok(await R(() => G.brAuto) === 0 && /OFF > AUTO > FILL/.test(await R(() => UI.lt.s)), 'a long press shows the help line and keeps the mode');

  // ---------- 5. the AUTO-LAY key (v4.1: I; A pans the camera) cycles the same way ----------
  const ak = await R(() => KB.k.autolay), seq = []; for (let i = 0; i < 3; i++) { await p.keyboard.press(ak); await p.waitForTimeout(60); seq.push(await R(() => G.brAuto)) }
  ok(seq.join('') === '120', 'key ' + ak + ': OFF -> AUTO -> FILL -> OFF (' + seq.join(' ') + ')');

  // ---------- 6. controller: D-pad focus onto the AUTO button, then A ----------
  await R(() => { window.__padOn = true; PAD.fk = ''; PAD.b = [] }); await p.waitForTimeout(80);
  const press = async i => { await R(i => { window.__pad.buttons[i].pressed = true; window.__pad.buttons[i].value = 1 }, [i]); await p.waitForTimeout(70); await R(i => { window.__pad.buttons[i].pressed = false; window.__pad.buttons[i].value = 0 }, [i]); await p.waitForTimeout(70) };
  let steps = 0;
  for (; steps < 20; steps++) {
    const fk = await R(() => PAD.fk); if (fk === 'autolay|0') break;
    const tb = await btn('autolay'), bs = await p.evaluate(() => XBT.btns()), cur = fk ? bs.find(x => x.act + '|' + x.arg === fk) : null;
    const cx = cur ? cur.x + cur.w / 2 : 97, cy = cur ? cur.y + cur.h / 2 : 999, dx = tb.x + tb.w / 2 - cx, dy = tb.y + tb.h / 2 - cy;
    await press(Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? 12 : 13) : (dx < 0 ? 14 : 15));
  }
  ok(await R(() => PAD.fk) === 'autolay|0', 'controller: the D-pad focus reaches the AUTO button (' + steps + ' presses)');
  const pseq = []; for (let i = 0; i < 3; i++) { await press(0); pseq.push(await R(() => G.brAuto)) }
  ok(pseq.join('') === '120', 'controller A on it: OFF -> AUTO -> FILL -> OFF (' + pseq.join(' ') + ')');
  await R(() => { window.__padOn = false; PAD.fk = '' });

  // ---------- 7. landscape and small screens: the HUD numbers fit ----------
  await R(() => brSetAutoLay(2));
  for (const [w, h, n] of [[844, 390, 'l'], [320, 568, 'se'], [568, 320, 'sel']]) {
    await p.setViewportSize({ width: w, height: h }); await R(() => { UI.toasts.length = 0; UI.banner = null; const h = G.heart; centerOn(h.x, h.y + 10) }); await p.waitForTimeout(250);
    // the counts keep changing while FILL lays eggs, so check the EGG and LARVA strings of the last frame drawn
    T = await drawn(); r = await R(() => ({ em: brEggMax(), mx: L.mx, land: L.land }));
    const lastOf = re => { for (let i = T.length - 1; i >= 0; i--) if (re.test(T[i][0])) return T[i][0]; return '' };
    const eS = lastOf(new RegExp('^EGG \\d+/' + r.em + '$')), lS = lastOf(/^LARVA \d+\/\d+$/);
    ok(eS && lS && right(T, lS) < r.mx && right(T, eS) < r.mx, n + ' (' + w + 'x' + h + (r.land ? ' landscape' : '') + '): ' + (eS || 'no EGG') + ' and ' + (lS || 'no LARVA') + ' drawn left of the minimap');
    const ab = await btn('autolay'); ok(ab && ab.w >= 20, n + ': the AUTO button is on screen (' + (ab ? ab.w + 'x' + ab.h : 'missing') + ')');
    await p.screenshot({ path: SHOT + 'larva_hud_' + n + '.png' });
  }
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200);

  // ---------- 8. saves: the mode and the waiting eggs survive; an older save (auto-lay 1 = on) loads as AUTO ----------
  r = await R(() => { brSetAutoLay(2); const st0 = brState(); const s = serialize(); const o = JSON.parse(s); deserialize(s); const st1 = brState();
    o.g.brAuto = 1; deserialize(JSON.stringify(o)); return { a0: st0.auto, a1: st1.auto, w0: st0.eggWait, w1: st1.eggWait, l0: st0.larvae, l1: st1.larvae, old: G.brAuto, oldBtn: brAutoBtn()[0] + '/' + brAutoBtn()[4] } });
  ok(r.a1 === 2 && r.w1 === r.w0 && r.l1 === r.l0, 'save + load keeps FILL, ' + r.l1 + ' larvae and ' + r.w1 + ' waiting eggs');
  ok(r.old === 1 && /^AUTO\//.test(r.oldBtn), 'an older save with auto-lay on loads in AUTO mode (' + r.oldBtn + ')');

  // ---------- 9. the hive AI and the brood bot keep playing under the new rules ----------
  // seeded (the same match every run). The army is read over minutes 4-8, not at one moment: a VERTX attack can thin it
  // for a while just then, while a hive that stops breeding under the larva rules never reaches the peak
  r = await p.evaluate(() => { XBT.run(String(() => { Math.random = mulberry32(911) })); XBT.startH(1, 11, 2); let bad = 0, maxL = 0, laid = 0, army = 0, drones = 0;
    for (let i = 0; i < 40; i++) { XBT.sim(12, 1 / 30);
      const s = XBT.run(String(() => ({ a: G.brAuto | 0, l: brLarvaCount(), m: brLarvaMax(), e: brEggCount(), sup: supUsed(), cap: supCap() })));
      if (s.a > 1 || s.l > s.m || s.sup > s.cap + 8) bad++; maxL = Math.max(maxL, s.l); laid += s.e;
      if (i >= 20) { const st = XBT.state(); army = Math.max(army, ['skitter', 'spitter', 'brute', 'borer'].reduce((a, k) => a + (st.brood[k] | 0), 0)); drones = Math.max(drones, st.brood.drone | 0) } }
    return { bad: bad, maxL: maxL, laid: laid, army: army, drones: drones, hatched: XBT.run(String(() => G.stats.hatched | 0)), t: XBT.state().clock } });
  ok(r.bad === 0 && r.army >= 12 && r.drones >= 6 && r.hatched >= 30, 'hive AI, 8 min: auto-lay stays OFF/AUTO, larvae within the cap (most ' + r.maxL + '), up to ' + r.drones + ' drones and ' + r.army + ' ground broods in minutes 4-8, ' + r.hatched + ' hatched');
  r = await p.evaluate(() => { XBT.start(1, 11, 1); XBT.sim(480, 1 / 30); const s = XBT.state(); let n = 0; for (const k of ['skitter', 'spitter', 'brute', 'borer']) n += s.brood[k] | 0;
    return { d: s.brood.drone | 0, n: n, lar: s.br.larvae, m: s.br.larvaMax, sup: s.sup, cap: s.cap } });
  ok(r.d >= 6 && r.n >= 4 && r.lar <= r.m && r.sup <= r.cap, 'brood bot, 8 min: ' + r.d + ' drones, ' + r.n + ' ground broods, larvae ' + r.lar + '/' + r.m + ', supply ' + r.sup + '/' + r.cap);

  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log(fails ? fails + ' FAILED' : 'all larva checks passed');
  await b.close(); process.exit(fails ? 1 : 0);
})();
