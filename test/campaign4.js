// v4 universe campaign: the turn-based war (attack / claim / hold), tiers and the tier roll, Dreadcrowns and succession,
// motherships, EXTREME starts, the upgrade tree, AI turns, save/load mid-turn and old v3 universes.
// Drives the flows through the real buttons (touch taps on the canvas) where a player would; the battles themselves are
// decided by setting their end condition. Screenshots of the campaign screens at 4 phone sizes go to test/shots/cmp4_*.
// Run: python3 build.py && node test/campaign4.js   (exit code 1 on any failed check)
const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium } = require('playwright');
const SHOT = ROOT + '/test/shots/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  async function open(w, h, dpr) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr || 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(400);
    await p.evaluate(() => XBT.run(String(() => { OPT.seenV = UL_VERSION; SCR = 'main'; })));
    await p.waitForTimeout(100);
    return p;
  }
  let p = await open(393, 852, 2);
  const R = (f, ...a) => p.evaluate(([f, a]) => XBT.run(f, a), [String(f), a]);
  const scr = () => R(() => SCR);
  const wait = ms => p.waitForTimeout(ms);
  // tap the topmost visible button with that action (and arg); opt.inv: also invisible ones
  async function tap(act, arg, opt) {
    opt = opt || {}; await wait(60);
    const bs = await p.evaluate(() => XBT.btns());
    const m = bs.filter(x => x.act === act && (arg === undefined || x.arg === arg) && (opt.inv || !(x.fl & 256)));
    const bt = m.pop();
    if (!bt) throw new Error('no button ' + act + ' ' + arg + ' on ' + (await scr()) + ' have: ' + bs.filter(x => !(x.fl & 256)).map(x => x.act + ':' + x.arg).join(','));
    if ((bt.fl & 1) && !opt.dis) throw new Error('button ' + act + ' ' + arg + ' is disabled');
    const [sx, sy] = await p.evaluate(([x, y]) => XBT.toScreen(x, y), [bt.x + bt.w / 2, bt.y + bt.h / 2]);
    await p.touchscreen.tap(sx, sy); await wait(opt.w || 130);
    return bt;
  }
  async function btn(act, arg) { const bs = await p.evaluate(() => XBT.btns()); return bs.filter(x => x.act === act && (arg === undefined || x.arg === arg)).pop() || null; }
  async function waitBtn(act, arg, ms) { const t0 = Date.now(); while (Date.now() - t0 < (ms || 6000)) { if (await btn(act, arg)) return true; await wait(100); } return false; }
  // select a world on the map by tapping it (worlds orbit: retry until the tap lands on it)
  async function tapWorld(i) {
    for (let k = 0; k < 8; k++) { await tap('cmpsel', i, { inv: 1, w: 90 }); if ((await R(() => CMP.sel)) === i) return true; await wait(250); }
    return false;
  }
  // the launch animation -> the battle (VERTX: the head start pre-sim is run at once)
  async function toBattle() {
    if ((await scr()) === 'carry') await tap('cmpcgo');
    if ((await scr()) === 'launch') await tap('cmpskip', undefined, { inv: 1 });
    for (let k = 0; k < 40 && (await R(() => MODE)) !== 'game'; k++) await wait(100);
    await R(() => { if (G.pre) { while (G.pre) preRun(1e9); MODE = 'game'; SCR = ''; } });
    return R(() => MODE === 'game' && G && G.cmp ? JSON.parse(JSON.stringify(G.cmp)) : null);
  }
  // decide the running battle: won = the player wins; died = {team:1} kills that side's special unit at its Dreadcrown
  async function endBattle(won, died) {
    await R((won, died) => {
      if (G.fr && G.fr.ph === 'fort' && typeof frontFortDone === 'function') frontFortDone(0); // FORTIFY: START first (time is frozen)
      if (G.fr && G.fr.met) for (let k = 0; k < 200 && G.fr.met.ph !== 'done'; k++) frontTick(.25); // meteors land first
      if (died) G.cmp.died = died;
      const broodWins = (G.pt === 0) === !!won;
      if (broodWins) G.msDead = 1; else { G.heart.hp = 0; G.heart.dead = 1; G.queen.dead = 1; G.qT = -1; }
      update(1 / 30); G.overT = 0;
    }, won, died || null);
    ok(await waitBtn('endcont', undefined, 5000), 'battle end screen shows CONTINUE');
    await tap('endcont'); await wait(250);
  }
  async function rollOk() { // the tier roll screen: finish the reel, then CONTINUE
    if ((await scr()) !== 'roll') return false;
    await tap('cmprollok', 0); await wait(150);
    if ((await scr()) === 'roll') await tap('cmprollok', 0);
    await wait(150); return true;
  }
  const U = () => R(() => { const u = CMP.u; return { side: u.side, turn: u.turn, tn: u.tn, ms: u.ms, st: u.st, dc: Object.assign({}, u.dc), dcl: Object.assign({}, u.dcl), pend: u.pend ? JSON.parse(JSON.stringify(u.pend)) : null, perks: JSON.parse(JSON.stringify(u.perks)), b: [cmpOwnList(u, 0), cmpOwnList(u, 1)], tiers: u.planets.map(q => cmpTierOf(q)), gm: u.planets.map(q => q.gm | 0), log: u.log.slice(-6) }; });

  // ===== 1. NEW UNIVERSE as the brood (title buttons), the opener on O-187, the winner moves first =====
  await tap('new'); await tap('nmode', 'brood'); await tap('diff', 1); await tap('tut', 0); await tap('slot', 1); await tap('begin');
  if (await btn('cyes')) await tap('cyes');
  await wait(200);
  let u = await U();
  ok((await scr()) === 'intro', 'new universe opens the intro');
  ok(u.side === 0 && u.turn === -1 && u.ms === 3, 'brood universe: opener pending, 3 VERTX motherships');
  ok(u.b[0].length === 3 && u.b[0][0] === 0 && u.b[1].length === 0, 'brood starts with O-187 + 2 seed worlds, VERTX with none');
  ok(u.b[0].every(i => u.tiers[i] === 'g'), 'starting worlds are green');
  await tap('cmpgo'); await wait(200);
  let c = await toBattle();
  ok(c && c.pi === 0 && c.kind === 'home' && c.att === 1 && c.hold === 0 && c.first === 1 && c.mode === 'battle', 'opener: VERTX attacks O-187 (' + (c && c.kind) + ')');
  ok(c && c.inv === 'drop' && c.ms === 3 && c.tier === 'g' && c.home === 0 && c.elite && c.elite[0] === false, 'hand-off: inv drop, ms 3, tier g, no elites yet');
  await endBattle(1);
  u = await U();
  ok(u.ms === 2, 'the destroyed mothership is lost: ' + u.ms + ' left');
  ok(u.turn === 0 && u.tn === 1, 'the brood won the opener and takes the first turn');
  ok(u.pend && u.pend.perk === 1 && (await scr()) === 'tree', 'battle won: +1 upgrade point, the tree opens');

  // ===== 2. UPGRADE TREE: locked tiers, TAKE through the buttons =====
  const t2i = await R(() => CTREE[0].findIndex(n => n.t === 2));
  const t3i = await R(() => CTREE[0].findIndex(n => n.t === 3));
  const soil = await R(() => CTREE[0].findIndex(n => n.k === 'soil'));
  await tap('cmptn', t2i); let tb = await btn('cmptake');
  ok(tb && (tb.fl & 1), 'a tier II node cannot be taken with 0 points spent');
  await tap('cmptn', t3i); tb = await btn('cmptake'); ok(tb && (tb.fl & 1), 'a tier III node is locked');
  ok(/TIER II OPENS AFTER 2/.test(await R(i => cmpNodeWhy(CMP.u, 0, CTREE[0][i]), t2i)), 'locked node says when its tier opens');
  await tap('cmptn', soil); await tap('cmptake');
  u = await U();
  ok(u.perks[0].soil === 1 && !(u.pend && u.pend.perk) && (await scr()) === 'sysmap', 'RICH SOIL taken, back on the map');
  const lk = await R(() => { const u = { perks: { 0: {}, 1: {} } }, n = k => CTREE[1].find(q => q.k === k && !q.a), t2 = CTREE[1].find(q => q.t === 2), t3 = CTREE[1].find(q => q.t === 3), tur2 = CTREE[1].find(q => q.k === 'turret' && q.a);
    const r = { t2a: !!cmpNodeWhy(u, 1, t2), tur2a: cmpNodeWhy(u, 1, tur2) }; u.perks[1].bonus = 1; u.perks[1].funding = 1; r.t2b = cmpNodeWhy(u, 1, t2); r.t3b = !!cmpNodeWhy(u, 1, t3);
    r.tur2b = cmpNodeWhy(u, 1, tur2); u.perks[1].turret = 1; r.tur2c = cmpNodeWhy(u, 1, tur2); u.perks[1].armory = 3; r.max = cmpNodeWhy(u, 1, n('armory')); u.perks[1].hull = 1; r.t3c = cmpNodeWhy(u, 1, t3); return r; });
  ok(lk.t2a && lk.t2b === '' && lk.t3b, 'tier II opens after 2 points spent, tier III stays locked');
  ok(/NEEDS/.test(lk.tur2b) && lk.tur2c === '', 'TURRET SCHEMATICS II needs level I first');
  ok(lk.max === 'MAXED' && lk.t3c === '', 'maxed nodes are closed; tier III opens after 5 points');
  const nodes = await R(() => [0, 1].map(t => CTREE[t].map(n => n.k + (n.a ? '+' + n.a : '') + ':' + n.t + ':' + n.mx)));
  ok(nodes[1].includes('turret:1:1') && nodes[1].includes('turret+1:2:1') && nodes[0].includes('tower:1:1') && nodes[0].includes('tower+1:2:1'), 'defence nodes: TURRET SCHEMATICS / VENOM STRAINS, 2 levels each');
  ok(nodes[1].includes('fleet:3:1') && nodes[1].includes('succ:3:1') && nodes[0].includes('succ:3:1') && nodes[0].includes('nursery:1:3') && nodes[0].includes('hivel:3:1'), 'tree holds fleet, succession, nursery, hiveling brood');
  // the AI buys from the same tree under the same rules
  const aiT = await R(() => { const u = cmpNewUniverse(0, 1, 3, 5); let bad = 0; for (let k = 0; k < 30; k++) { const n = cmpAIPerk(u, 1); if (!n) break; if (cmpNodeWhy(u, 1, n)) bad++; cmpTake(u, 1, n); }
    return { bad: bad, spent: cmpSpent(u, 1), over: CTREE[1].filter(n => cmpNodeLv(u, 1, n) > n.mx).length, ms: u.ms, fleet: u.perks[1].fleet | 0 }; });
  ok(aiT.bad === 0 && aiT.over === 0, 'AI upgrades follow the tree locks (' + aiT.spent + ' points)');
  ok(aiT.ms === 3 + aiT.fleet, 'the FLEET node adds a mothership');

  // ===== 3. HOLD through the buttons: own worlds +5 min, the turn passes =====
  const gm0 = (await U()).gm;
  await tap('cmphold'); await wait(150); await tap('cyes'); await wait(150);
  u = await U();
  ok(u.b[0].every(i => u.gm[i] === gm0[i] + 5) && u.turn === 1, 'HOLD: every brood world +5 min, VERTX turn');

  // ===== 4. AI TURN: an AI attack pulls the player into the defence =====
  await R(() => { window._aiD = cmpAIDecide; cmpAIDecide = (u, t) => ({ a: 'attack', pi: cmpOwnList(u, 1 - t)[1], src: -1, s: 1 }); });
  for (let k = 0; k < 6 && (await scr()) === 'sysmap'; k++) { if (await btn('cmpaiskip')) await tap('cmpaiskip', undefined, { inv: 1 }); await wait(200); }
  await R(() => { cmpAIDecide = window._aiD; });
  u = await U();
  ok((await scr()) === 'invade' && u.pend && u.pend.inv && u.pend.inv.by === 1, 'AI attack: the invasion alert opens');
  await p.screenshot({ path: SHOT + 'cmp4_invade.png' });
  await tap('cmpdef'); c = await toBattle();
  ok(c && c.kind === 'defend' && c.hold === 0 && c.att === 1 && c.inv === 'drop' && c.by === 1, 'DEFEND starts the defence battle (VERTX drops in)');
  await endBattle(1);
  u = await U();
  ok(u.ms === 1 && u.turn === 0, 'defence held: another mothership down (' + u.ms + '), brood turn');
  if ((await scr()) === 'tree') { await tap('cmptn', soil); await tap('cmptake'); }

  // ===== 5. MOTHERSHIPS to 0: the brood wins the universe =====
  await R(() => { const u = CMP.u; u.turn = 1; cmpGo('sysmap'); window._aiD = cmpAIDecide; cmpAIDecide = (u, t) => ({ a: 'attack', pi: cmpOwnList(u, 1 - t)[0], src: -1, s: 1 }); });
  for (let k = 0; k < 6 && (await scr()) === 'sysmap'; k++) { if (await btn('cmpaiskip')) await tap('cmpaiskip', undefined, { inv: 1 }); await wait(200); }
  await R(() => { cmpAIDecide = window._aiD; });
  await tap('cmpdef'); c = await toBattle(); ok(c && c.ms === 1, 'last mothership attacks');
  await endBattle(1);
  u = await U();
  ok(u.ms === 0 && u.st === 'won' && (await scr()) === 'uwon', 'no mothership left: the brood wins the universe');
  await p.screenshot({ path: SHOT + 'cmp4_uwon.png' });
  await tap('cmpkeep');

  // ===== 6. VERTX universe: opener won, CLAIM with settle minutes feeds every brood world =====
  await tap('new'); await tap('nmode', 'human'); await tap('diff', 1); await tap('slot', 2); await tap('begin'); if (await btn('cyes')) await tap('cyes');
  await wait(200);
  u = await U(); ok(u.side === 1 && u.b[1].length === 0 && u.b[0].length === 3, 'VERTX universe: no world, the brood holds 3');
  await tap('cmpgo'); c = await toBattle();
  ok(c && c.kind === 'attack' && c.att === 1 && c.hold === 0 && c.first === 1, 'VERTX opener: attack O-187');
  await endBattle(1);
  u = await U();
  ok(u.b[1].includes(0) && u.tiers[0] === 'b' && u.dc[1] === 0 && u.turn === 1, 'O-187 taken: first conquest is BLACK, the VERTX Dreadcrown, VERTX moves first');
  ok((await scr()) === 'roll' && u.pend.roll && u.pend.roll.crown === 1, 'the black stamp + crowning screen shows');
  { const x = await R(() => { const b = CMP.u.planets[0].base; return b && b.s === 1 ? b.x : null; });
    ok(!(await R(() => typeof frontBaseX === 'function')) || (x && x.pm === 0 && x.tech >= 1), 'a won world saves the winner levels with its base (no built minutes after a conquest)'); }
  await rollOk();
  if ((await scr()) === 'tree') { const bi = await R(() => CTREE[1].findIndex(n => n.k === 'bonus')); await tap('cmptn', bi); await tap('cmptake'); }
  ok((await scr()) === 'sysmap', 'back on the map after roll + upgrade');
  const free = await R(() => cmpFree(CMP.u)[0]);
  const bw = (await U()).b[0], g1 = (await U()).gm;
  ok(await tapWorld(free), 'tap selects a free world');
  await tap('cmpclaim'); ok((await scr()) === 'claim', 'CLAIM opens the settle-time screen');
  await R(() => { CMP.setm = 10; });
  await tap('cmpsetd', 5); await tap('cmpsetd', 5); await tap('cmpsetd', 1); await tap('cmpsetd', 1); await tap('cmpsetd', -1);
  ok((await R(() => CMP.setm)) === 21, 'settle time buttons: 10 +5 +5 +1 +1 -1 = 21');
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowLeft'); ok((await R(() => CMP.setm)) === 21, 'arrow keys step the settle time');
  await p.screenshot({ path: SHOT + 'cmp4_claim.png' });
  await tap('cmpclaimok'); await wait(150);
  const front = await R(() => typeof frontMatchInit === 'function');
  if (front) { c = await toBattle(); ok(c && c.mode === 'settle' && c.settle && c.settle.min === 21 && c.att === -1, 'claim with the front module: a settle phase'); await tap('frauto'); await tap('frok'); if (await btn('cyes')) await tap('cyes'); await wait(200);
    const bs = await R(f => { const b = CMP.u.planets[f].base; return b ? { s: b.s, n: b.b.length, hq: b.b.some(x => x[0] === 'hq'), x: b.x || null } : null; }, free);
    ok(bs && bs.s === 1 && bs.n >= 2 && bs.hq, 'settle: AUTO + COMPLETE hand the built base to the world');
    ok(bs && bs.x && bs.x.pm === 0 && bs.x.tech >= 1 && bs.x.arm, 'settle: the saved base keeps its ship level and armory'); }
  else { await tap('cmpskip', undefined, { inv: 1 }); for (let k = 0; k < 30 && (await scr()) === 'launch'; k++) await wait(100); }
  u = await U();
  ok(u.b[1].includes(free) && u.tiers[free] === 'b', 'claimed world is VERTX, black (2/3)');
  ok(bw.every(i => u.gm[i] === g1[i] + 21), 'every brood world grew +21 min');
  ok(front || u.gm[free] === 21, 'no settle map: the settle minutes become the world progress');
  ok(u.turn === 0, 'the turn passes to the brood');
  await rollOk();

  // ===== 7. AI turns play on their own (claim -> short roll, hold, attack) =====
  let seen = {};
  for (let k = 0; k < 40; k++) {
    const s = await scr(); u = await U();
    if (s === 'roll') { seen.roll = 1; await rollOk(); continue; }
    if (s === 'invade') { seen.inv = 1; await tap('cmpdef'); await toBattle(); await endBattle(1); continue; }
    if (s === 'tree') { const i = await R(() => CTREE[CMP.u.side].findIndex(n => !cmpNodeWhy(CMP.u, CMP.u.side, n))); await tap('cmptn', i); await tap('cmptake'); continue; }
    if (s !== 'sysmap') break;
    if (u.turn === u.side) { seen.back = (seen.back | 0) + 1; if (seen.back >= 3) break; await tap('cmphold'); await wait(120); await tap('cyes'); continue; }
    if (await btn('cmpaiskip')) await tap('cmpaiskip', undefined, { inv: 1 });
    await wait(250);
  }
  ok(seen.back >= 1, 'AI turns resolve and hand the turn back (' + JSON.stringify(seen) + ')');
  const aiD = await R(() => { const u = CMP.u, r = { hold: 0, attack: 0, claim: 0, bad: 0 }; for (let k = 0; k < 300; k++) { const d = cmpAIDecide(u, 0); r[d.a]++;
    if (d.a !== 'hold' && !(d.pi >= 0)) r.bad++; if (d.a === 'claim' && !(d.min >= 1 && d.min <= 30 && cmpSideOf(u.planets[d.pi]) < 0)) r.bad++; if (d.a === 'attack' && cmpSideOf(u.planets[d.pi]) !== 1) r.bad++;
    if (d.a === 'attack' && !(cmpSideOf(u.planets[d.src]) === 0)) r.bad++; } return r; });
  ok(aiD.bad === 0 && aiD.attack + aiD.claim > 0, 'AI decisions are legal moves ' + JSON.stringify(aiD));
  // v4.1 the campaign AI weighs its moves (HARD: no noise): it claims the winning world, attacks to stop a VERTX win, raids a
  // weakly held world (both sides; the brood from its best world), keeps the war record, settles short for a black world
  const cai = await R(() => { const mk = () => { const u = cmpNewUniverse(1, 2, 3, 4242); u.turn = 1; u.tn = 5; return u };
    const set = (u, i, o, tier, tm) => { const p = u.planets[i]; p.owner = o; p.tier = o === 'none' ? null : tier; p.tm = tm | 0; p.gm = 0; p.cq = o === 'none' ? 0 : 1 };
    const clr = u => { for (let i = 0; i < u.planets.length; i++) set(u, i, 'none') };
    const r = {}; let u = mk(); const need = cmpVxNeed(u); clr(u); for (let i = 0; i < need - 1; i++) set(u, i, 'vertx', 'g', 4); set(u, need - 1, 'brood', 'r', 30); set(u, need, 'brood', 'r', 30);
    let d = cmpAIDecide(u, 1); r.win = d.a === 'claim' ? 1 : 0; d = cmpAIDecide(u, 0); r.block = d.a === 'attack' && cmpSideOf(u.planets[d.pi]) === 1 && d.why === 'TO STOP YOUR WIN' ? 1 : 0;
    u = mk(); clr(u); set(u, 0, 'brood', 'o', 30); set(u, 1, 'brood', 'g', 0); set(u, 2, 'vertx', 'r', 25); set(u, 3, 'vertx', 'g', 30); d = cmpAIDecide(u, 1); r.vxRaid = d.a === 'attack' && d.pi === 1 ? 1 : 0;
    u = mk(); clr(u); set(u, 0, 'brood', 'o', 30); set(u, 1, 'brood', 'r', 30); set(u, 2, 'vertx', 'g', 0); set(u, 3, 'vertx', 'r', 40); d = cmpAIDecide(u, 0); r.brRaid = d.a === 'attack' && d.pi === 2 && d.src === 1 ? 1 : 0;
    cmpAIBattle(u, 1, 0, true, -1); r.rec = u.aiR && u.aiR[1].n === 1 && u.aiR[1].w === 1 && u.aiL && u.aiL.t === 0 && u.aiL.pi === 0 ? 1 : 0;
    u = mk(); clr(u); set(u, 0, 'brood', 'r', 20); set(u, 1, 'brood', 'r', 20); set(u, 2, 'brood', 'r', 20); set(u, 3, 'vertx', 'g', 10); const s0 = cmpAISettle(u, 1);
    for (let i = 4; i < 4 + cmpBlackLim(u, 1); i++) set(u, i, 'vertx', 'b', 30); const s1 = cmpAISettle(u, 1); r.settle = s0 <= 8 && s1 > s0 ? 1 : 0; r.s = [s0, s1]; return r; });
  ok(cai.win && cai.block && cai.vxRaid && cai.brRaid && cai.rec && cai.settle, 'campaign AI: claims the win, attacks to stop a VERTX win, raids weak worlds, war record, short black settle ' + JSON.stringify(cai));

  // ===== 8. SAVE + LOAD mid-turn through the title buttons =====
  await R(() => { const u = CMP.u; if (u.turn !== u.side) { u.turn = u.side; } cmpGo('sysmap'); });
  const before = await U();
  await tap('cmpquit'); ok((await scr()) === 'main', 'SAVE+QUIT returns to the title');
  await R(() => { CMP.u = null; });
  await tap('load'); await tap('loadk', 'xb2'); await wait(300);
  const after = await U();
  ok((await scr()) === 'sysmap' && after.turn === before.turn && after.tn === before.tn && after.ms === before.ms && JSON.stringify(after.b) === JSON.stringify(before.b) && JSON.stringify(after.gm) === JSON.stringify(before.gm), 'loaded mid-turn: same turn, worlds, minutes');
  // mid AI claim roll: the pending roll survives a reload
  await R(() => { const u = CMP.u; cmpClaimResolve(u, cmpFree(u)[0], 0, 9, null); uniSave(); CMP.u = null; MODE = 'title'; SCR = 'main'; });
  await tap('cont'); await wait(300);
  ok((await scr()) === 'roll' && (await U()).pend.roll.short === 1, 'CONTINUE reopens the pending AI tier roll');
  await rollOk();
  // the brood attack by meteors through the buttons (2+ own worlds: pick the source world, then LAUNCH)
  await R(() => { const u = CMP.u; u.pend = null; u.turn = u.side; cmpGo('sysmap'); });
  const tgt = (await U()).b[0][0];
  // (VERTX player) attack a brood world: confirm, the mothership jumps in
  ok(await tapWorld(tgt), 'tap selects a brood world');
  await tap('cmpatk'); await wait(150); await tap('cyes'); c = await toBattle();
  ok(c && c.kind === 'attack' && c.att === 1 && c.hold === 0 && c.inv === 'drop', 'VERTX ATTACK: mothership battle on the brood world');
  await endBattle(0);
  u = await U(); ok(u.ms === 2 && u.b[0].includes(tgt) && u.turn === 0, 'attack failed: mothership lost, world stays brood, brood turn');

  // ===== 9. TIERS: black while under the limit, then the 60/30/10 roll =====
  const tr = await R(() => { const u = cmpNewUniverse(0, 1, 3, 77), fr = cmpFree(u), t = []; for (let k = 0; k < 5; k++)t.push(cmpConquer(u, fr[k], 0).tier);
    const c = { g: 0, o: 0, r: 0, b: 0 }; for (let k = 0; k < 20000; k++)c[cmpRollTier()]++;
    const mm = { g: [99, -1], o: [99, -1], r: [99, -1], b: [99, -1] }; for (const k in mm) for (let i = 0; i < 400; i++) { const m = cmpTierMin(k); mm[k][0] = Math.min(mm[k][0], m); mm[k][1] = Math.max(mm[k][1], m); }
    u.perks[0].blacks = 2; const lim = cmpBlackLim(u, 0); const x = cmpNewUniverse(1, 3, 3, 9); return { t: t, c: c, mm: mm, lim: lim, xlim: [cmpBlackLim(x, 0), cmpBlackLim(x, 1)], dc: u.dc[0], f0: fr[0] }; });
  ok(tr.t.slice(0, 3).join('') === 'bbb' && tr.t.slice(3).every(t => 'gor'.includes(t)), 'first 3 conquests black, then rolled (' + tr.t.join(',') + ')');
  ok(tr.dc === tr.f0, 'the first black world is the Dreadcrown');
  const f = k => tr.c[k] / 20000;
  ok(Math.abs(f('g') - .6) < .02 && Math.abs(f('o') - .3) < .02 && Math.abs(f('r') - .1) < .015 && tr.c.b === 0, 'roll odds ' + [f('g'), f('o'), f('r')].map(v => v.toFixed(3)).join('/'));
  ok(tr.mm.g.join() === '0,0' && tr.mm.o.join() === '2,3' && tr.mm.r.join() === '7,10' && tr.mm.b.join() === '20,30', 'tier minutes G 0, O 2-3, R 7-10, B 20-30');
  ok(tr.lim === 5 && tr.xlim[0] === 5 && tr.xlim[1] === 3, 'black limit: 3 (+1 per BLACK BLOOM level), EXTREME AI side 5');
  // the slot machine: a rolled conquest of the player shows the reel, then the result
  await R(() => { const u = cmpNewUniverse(1, 1, 2, 88), me = u.side; u.st = 'map'; u.turn = me; u.tn = 3; CMP.u = u; for (const i of cmpFree(u).slice(0, 3)) cmpConquer(u, i, me); u.pend = null; const r = cmpConquer(u, cmpFree(u)[0], me); cmpPend(u).roll = Object.assign({ short: 0 }, r); cmpGo('roll'); });
  await wait(700);
  const rl = await R(() => ({ T: CMP.roll && CMP.roll.T, done: CMP.roll && CMP.roll.done, tier: CMP.u.pend.roll.tier }));
  ok(rl.T > 0 && !rl.done && 'gor'.includes(rl.tier), 'the reel spins for a rolled tier (' + rl.tier + ')');
  await p.screenshot({ path: SHOT + 'cmp4_reel.png' });
  await tap('cmprollok', 1, { inv: 1 }); ok(await R(() => !!(CMP.roll && CMP.roll.done) || SCR !== 'roll'), 'a tap stops the reel');
  await wait(200); await p.screenshot({ path: SHOT + 'cmp4_reel_done.png' });
  await tap('cmprollok', 0); ok((await scr()) !== 'roll', 'CONTINUE leaves the roll');

  // ===== 10. DREADCROWN: lost for good when the special unit dies there; SUCCESSION crowns another black world =====
  await R(() => { const u = cmpNewUniverse(0, 1, 3, 31); u.st = 'map'; u.turn = 0; u.tn = 1; CMP.u = u; const fr = cmpFree(u); for (let k = 0; k < 3; k++) cmpConquer(u, fr[k], 0); u.pend = null; cmpGo('sysmap'); });
  let d0 = (await U()).dc[0];
  await R(() => { const u = CMP.u; u.turn = 1; u.pend = { inv: { pi: u.dc[0], src: -1, by: 1 } }; cmpGo('invade'); });
  await tap('cmpdef'); c = await toBattle();
  ok(c && c.home === 1 && c.elite[0] === true && c.tier === 'b', 'defending the Dreadcrown: home=1, the Empress is there');
  await endBattle(1, { 0: 1 });
  u = await U();
  ok(u.dc[0] === -1 && u.dcl[0] === 1 && u.b[0].includes(d0), 'Empress died at home: the Dreadcrown is lost for good (world kept)');
  await R(() => { const u = CMP.u; u.pend = null; cmpConquer(u, cmpFree(u)[0], 0); });
  ok((await U()).dc[0] === -1, 'no new Dreadcrown after it was lost for good');
  // with SUCCESSION (2 other black worlds: the player picks the new one on the crown screen); eliteState() reports the death
  await R(() => { const u = cmpNewUniverse(0, 1, 3, 32); u.st = 'map'; u.turn = 1; u.tn = 1; CMP.u = u; u.perks[0].succ = 1; const fr = cmpFree(u); for (let k = 0; k < 3; k++) cmpConquer(u, fr[k], 0);
    u.pend = { inv: { pi: u.dc[0], src: -1, by: 1 } }; cmpGo('invade'); });
  d0 = (await U()).dc[0];
  await tap('cmpdef'); await toBattle();
  // the stub replaces the bundle's eliteState when the elite module is built in (a window property would not shadow it)
  await R(() => { window._es = typeof eliteState === 'function' ? eliteState : null; const f = () => ({ 0: { died: true }, 1: { died: false } }); if (window._es) eliteState = f; else window.eliteState = f; });
  await endBattle(1);
  await R(() => { if (window._es) eliteState = window._es; else delete window.eliteState; });
  for (let k = 0; k < 4 && ['roll', 'tree'].includes(await scr()); k++) { if ((await scr()) === 'roll') await rollOk(); else { await tap('cmptn', soil); await tap('cmptake'); } }
  u = await U();
  ok((await scr()) === 'crown' && u.pend && u.pend.crown && u.dc[0] === -1 && !u.dcl[0], 'SUCCESSION: the crown screen asks for a new home');
  await p.screenshot({ path: SHOT + 'cmp4_crown.png' });
  const nb = u.b[0].filter(i => u.tiers[i] === 'b' && i !== d0).pop();
  ok(await tapWorld(nb), 'tap a black world');
  await tap('cmpcrown'); u = await U();
  ok(u.dc[0] === nb && !(u.pend && u.pend.crown), 'crowned the chosen black world');

  // ===== 11. the brood loses the universe when it holds no world =====
  await R(() => { const u = CMP.u; for (const i of cmpOwnList(u, 0).slice(1)) { u.planets[i].owner = 'none'; u.planets[i].tier = null; } u.pend = { inv: { pi: cmpOwnList(u, 0)[0], src: -1, by: 1 } }; u.turn = 1; cmpGo('invade'); });
  await tap('cmpdef'); await toBattle(); await endBattle(0);
  ok((await U()).st === 'lost' && (await scr()) === 'ulost', 'brood with no world: universe lost');
  await p.screenshot({ path: SHOT + 'cmp4_ulost.png' });

  // ===== 12. EXTREME starts =====
  const xs = await R(() => { const r = { bad: [] }; for (let s = 1; s <= 25; s++) for (const side of [0, 1]) { const u = cmpNewUniverse(side, 3, 3, s * 7 + side), ai = 1 - side, o = cmpOwnList(u, ai), c = cmpCount(u, ai);
    let pk = 0; for (const k in u.perks[ai]) pk += u.perks[ai][k]; const b0 = u.planets[0];
    const conq = o.filter(i => u.planets[i].cq).length, bl = o.filter(i => cmpTierOf(u.planets[i]) === 'b');
    if (conq !== 3) r.bad.push('conq' + conq); if (!bl.length) r.bad.push('noblack'); if (bl.indexOf(u.dc[ai]) < 0) r.bad.push('dc'); if (pk !== 3) r.bad.push('perks' + pk);
    if (b0.owner !== 'brood' || cmpTierOf(b0) !== 'g') r.bad.push('o187'); if (cmpOwnList(u, 0).filter(i => !u.planets[i].cq).length !== 3) r.bad.push('seeds');
    if (u.dc[side] !== -1 || u.ms !== 3 + (u.perks[1].fleet | 0)) r.bad.push('me'); } return r; });
  ok(xs.bad.length === 0, 'EXTREME: AI side 3 conquered worlds (1+ black = its Dreadcrown), 3 perks, O-187 green, brood 3 seeds ' + xs.bad.slice(0, 5).join(','));

  // ===== 13. an old v3 universe loads (converted) =====
  await R(() => { const u = cmpNewUniverse(0, 1, 3, 55); u.st = 'map'; u.bn = 3; const fr = cmpFree(u); u.planets[fr[0]].owner = 'vertx'; u.planets[fr[0]].cq = 1;
    for (const q of u.planets) { delete q.tier; delete q.tm; delete q.gm; if (q.owner !== 'none') q.growth = 2; }
    u.v = 3; delete u.turn; delete u.tn; delete u.ms; delete u.dc; delete u.dcl; u.pend = { perk: true }; u.perks = { 0: { soil: 1, oldthing: 2 }, 1: { armory: 1 } }; u.slot = 3;
    sSet('xb3', JSON.stringify({ v: SAVEV, uni: 1, meta: { uni: 1, uid: u.id, bn: 3, side: 0, d: 1, sys: u.sys, own: 3, tot: u.planets.length, st: 'map', slot: 3 }, u: u, b: null })); CMP.u = null; MODE = 'title'; SCR = 'main'; });
  await tap('load'); await tap('loadk', 'xb3'); await wait(300);
  u = await U();
  ok(await R(() => CMP.u.v === 4), 'v3 universe converted to v4');
  ok(u.ms === 3 && u.turn === 0 && u.b[0].every(i => u.tiers[i] === 'g' && u.gm[i] === 8) && u.b[1].length === 1, 'converted: green worlds, growth 2 -> 8 min, 3 motherships, brood turn');
  ok(u.perks[0].soil === 1 && u.perks[0].oldthing === undefined && u.pend && u.pend.perk === 1 && (await scr()) === 'tree', 'converted perks kept, unknown ones dropped, pending point -> tree');

  const ge = await p.evaluate(() => XBT.err());
  // ===== 14. screenshots of the campaign screens at 4 phone sizes =====
  for (const [w, h, dpr, side] of [[320, 568, 2, 0], [393, 852, 3, 1], [852, 393, 3, 0], [568, 320, 2, 1]]) {
    p = await open(w, h, dpr);
    const tag = 'cmp4_' + w + 'x' + h + '_';
    await p.evaluate(s => XBT.run(String(s => { cmpNewGame(s, 3, 1, 0); const u = CMP.u; u.st = 'map'; u.turn = s; u.tn = 2; if (!cmpOwnList(u, s).length) { cmpConquer(u, cmpFree(u)[0], s); u.pend = null; } CMP.sel = cmpOwnList(u, 1 - s)[0]; cmpGo('sysmap'); }), [s]), side);
    await p.waitForTimeout(2200); await p.screenshot({ path: SHOT + tag + 'map.png' });
    await p.evaluate(() => XBT.run(String(() => { CMP.sel = cmpFree(CMP.u)[0]; CMP.setm = 12; cmpGo('claim', 1); })));
    await p.waitForTimeout(200); await p.screenshot({ path: SHOT + tag + 'claim.png' });
    await p.evaluate(() => XBT.run(String(() => { const u = CMP.u; u.pend = { perk: 1 }; cmpGo('tree'); })));
    await p.waitForTimeout(200); await p.screenshot({ path: SHOT + tag + 'tree.png' });
    await p.evaluate(() => XBT.run(String(() => { const u = CMP.u, me = u.side; u.pend = null; while (cmpCount(u, me).b < cmpBlackLim(u, me)) cmpConquer(u, cmpFree(u)[0], me);
      const r = cmpConquer(u, cmpFree(u)[0], me); cmpPend(u).roll = Object.assign({ short: 0 }, r); cmpGo('roll'); })));
    await p.waitForTimeout(1200); await p.screenshot({ path: SHOT + tag + 'reel.png' });
    await p.waitForTimeout(2600); await p.screenshot({ path: SHOT + tag + 'roll.png' });
    await p.close();
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
  console.log(fails ? fails + ' FAILED' : 'all campaign checks passed', ge || '');
  await b.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
