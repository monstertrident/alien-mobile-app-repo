// Every player action in multiplayer goes through one gate: the press sends an order and changes nothing, the order then
// runs on both PCs. For each gated action this test compares three battles that start the same:
//   1. the action pressed in single player   2. the order run on the PC that pressed it   3. the order run on the other PC
//   node test/mp_orders.js [name,name,...]     hazards and odd are names too
// odd: the same orders with every argument replaced by something wrong, as a changed copy of the game could send them
'use strict';
const { launch, openGame, diff, check, finish, crash } = require('./lib/browser.js');
const only = process.argv[2] ? process.argv[2].split(',') : null;

// inside the page, before every scenario: small helpers the scenarios use
function tools() {
  window.T = {
    rich() { G.bio = G.dna = 5000; G.lv = 8; G.h.cr = 9000; G.h.tech = 5; recalcEff(); },
    mk(type, x, y, o) { const e = spawn(type, x, y); e.gx = x; e.gy = y; return Object.assign(e, o || {}); },
    near(side, dx, dy) { const c = side ? G.h.lz : G.heart; return [c.x + dx, c.y + dy]; },
    of(type) { return ENTS.filter(e => e.type === type && !e.dead); },
    sel(...l) { selectOnly(l.flat()); },
    at(x, y) { centerOn(x, y); CAM.vx = CAM.vy = 0; return [(x - CAM.x) * ZM.z, (y - CAM.y) * ZM.z]; },
    tap(x, y) { tapWorld(...T.at(x, y)); },
    right(x, y) { rightClick(...T.at(x, y)); },
    army(type, n, x, y) { const l = []; for (let i = 0; i < n; i++) l.push(T.mk(type, x + i % 4 * 9, y + (i >> 2) * 9)); return l; },
    ug() { T.rich(); ugSync(); if (!ugOn()) throw new Error('this hive has no underhive'); for (const k in G.ug.mk) ugUnmark(+k); G.ug.er = null; G.ug.uk = ''; G.ug.up = { hp: 0, ar: 0, sp: 0 }; },
    cell() { ugSync(); for (let i = 0; i < UG.n; i++) if (!ugCanDig(i)) return i; },
    row(n) { ugSync(); for (let i = 0; i < UG.n; i++) if (!ugCanDig(i)) for (const d of [UG.cw, 1, -1]) { let ok = 1; for (let k = 0; k < n; k++) { const j = i + d * k, w = ugCanDig(j); if (j >= UG.n || (w && w !== 'DIG NEXT TO THE TUNNELS')) ok = 0; } if (ok) return Array.from({ length: n }, (_, k) => i + d * k); } },
    mid(i) { return [i % UG.cw * 16 + 8, UGY + (i / UG.cw | 0) * 16 + 8]; },
    ground(type, x, y) { return hFindSpot(type, x, y); },
    zone(x, y) { const z = vxClearStart([], x, y); z.p = 1; return z; },
    cp() { const [x, y] = T.near(1, 0, 0), z = T.zone(x, y), s = hFindSpot('hq', z.x, z.y), b = T.mk('hq', s[0], s[1]); b.prog = 1; b.hp = b.mhp; rebuildBlockS(); vxCPCache(); return b; },
    see(x, y) { fogReveal(1, x, y, 50, 9); fogReveal(0, x, y, 50, 9); for (let i = 0; i < 20; i++) mpStep(); },
    flat() { G.ug = null; ugSync(); G.queen.x = G.heart.x; G.queen.y = G.heart.y + 20; }, // as if the hive had not dug yet
    ship() { G.h.man = ['marine', 'marine']; G.h.cd.drop = 0; },
  };
}

// side: who presses. setup: on both PCs. act: the press. changed: what must be true afterwards. sees: the other side is told
const S = {
  // ---- both sides
  cmdMove: { side: 1, setup() { const [x, y] = T.near(1, 0, 20); T.sel(T.army('marine', 5, x, y)); }, act() { const [x, y] = T.near(1, 60, 60); T.right(x, y); }, changed: () => T.of('marine').some(e => e.ord === 'amove') },
  cmdAttack: { side: 1, setup() { const [x, y] = T.near(1, 0, 20); T.foe = T.mk('brute', x + 60, y); T.sel(T.l = T.army('marine', 4, x, y)); T.see(x + 60, y); }, act() { T.right(T.foe.x, T.foe.y - 2); }, changed: () => T.l.every(e => e.ord === 'attack' && e.tgt === T.foe) },
  cmdStop: { side: 0, setup() { const [x, y] = T.near(0, 40, 30), l = T.l = T.army('skitter', 3, x, y); T.sel(l); cmdMove(x + 80, y + 50, 'move'); }, act() { XBT.act('hold'); }, changed: () => T.l.every(e => e.ord === 'hold') },
  cmdHelpBuild: { side: 1, setup() { const [x, y] = T.near(1, 0, 30); T.b = T.mk('turret', x + 30, y, { prog: .3 }); T.sel(T.mk('engineer', x, y)); }, act() { T.tap(T.b.x, T.b.y); }, changed: () => T.of('engineer').some(e => e.site === T.b) },
  'cmdHelpBuild drone': { side: 0, setup() { const [x, y] = T.near(0, 30, 10); T.b = T.mk('sac', x, y, { prog: .3 }); T.sel(T.of('drone').slice(0, 1)); }, act() { T.tap(T.b.x, T.b.y); }, changed: () => T.of('drone').some(e => e.site === T.b && e.st === 'build') },
  'cmdHelpBuild repair': { side: 1, setup() { const b = T.cp(); b.hp = b.mhp * .5; T.b = b; T.sel(T.mk('engineer', b.x + 30, b.y)); }, act() { XBT.act('hrepair'); }, changed: () => T.of('engineer').some(e => e.site === T.b) },
  terOrder: { side: 0, setup() { T.rich(); T.o = MAP.obj.find(o => !o.off && !o.ovg && !terWhy(0, o, 'ovg')); T.sel(T.of('drone')); UI.menu = 'tovg'; }, act() { terOrder(SEL, T.o, 'ovg'); }, changed: () => G.ter.j.length === 1 && G.ter.j[0].k === 'ovg' },
  'terOrder node': { side: 1, setup() { T.rich(); T.o = G.fungus[3]; const [x, y] = T.near(1, 0, 30); T.sel(T.mk('engineer', x, y)); }, act() { terOrder(SEL, T.o, 'dem'); }, changed: () => G.ter.j.length === 1 && G.ter.j[0].nd === 3 },
  bldSell: { side: 1, setup() { T.rich(); const [x, y] = T.near(1, 0, 30); T.sel(T.mk('turret', x, y, { prog: 1 }), T.mk('turret', x + 30, y, { prog: 1 })); T.cr = G.h.cr; }, act() { XBT.run('()=>bldSellAct("key",true)'); }, changed: () => !T.of('turret').length && G.h.cr > T.cr },
  bldUp: { side: 1, setup() { const b = T.cp(); T.rich(); T.sel(b); }, act() { bldUpAct(); }, changed: () => T.of('hq')[0].bu > 0 },
  cmdRally: { side: 1, setup() { UI.rally = 1; G.rally = { x: 50, y: 50 }; }, act() { T.tap(200, 210); }, changed: () => Math.abs(G.h.rally.x - 200) < 2 && G.rally.x === 50 },
  'cmdRally clear': { side: 0, setup() { G.rally = { x: 50, y: 50 }; G.h.rally = { x: 60, y: 60 }; }, act() { XBT.act('rallyclr'); }, changed: () => !G.rally && G.h.rally.x === 60 },
  aiMove: { side: 1, setup() { const [x, y] = T.near(1, 0, 20); T.l = T.army('marine', 5, x, y); }, act() { aiMove(T.l, T.l[0].x + 80, T.l[0].y + 60); }, changed: () => T.l.every(e => e.ord === 'amove') },
  // ---- the Brood
  cmdGather: { side: 0, setup() { T.sel(T.of('drone')); T.n = MAP.fields.filter(f => f.near)[0]; T.n = G.fungus.find(n => n.amt > 3); }, act() { T.right(T.n.x, T.n.y); }, changed: () => T.of('drone').some(e => e.node === T.n) },
  cmdGatherNear: { side: 0, setup() { const l = T.of('drone'); T.sel(l); cmdStop(false); }, act() { XBT.act('gather'); }, changed: () => T.of('drone').every(e => e.st !== 'idle') },
  startBuild: { side: 0, setup() { T.rich(); T.p = findBuildSpot('sac', Math.round(G.heart.x), Math.round(G.heart.y + 20)); UI.place = 'sac'; UI.px = T.p[0]; UI.py = T.p[1]; UI.pok = true; }, act() { XBT.act('bok'); }, changed: () => T.of('sac').some(e => e.x === T.p[0]) },
  'startBuild below': { side: 0, setup() { T.ug(); T.b = Object.keys(DEF).filter(k => DEF[k].ug && DEF[k].cost); outer: for (const k of T.b) for (let i = 0; i < UG.n; i++) if (UG.D[i] === 1) { const [x, y] = T.mid(i); if (ugCanBuild(k, x, y)) { T.k = k; T.p = [x, y]; break outer; } } }, act() { startBuild(T.k, T.p[0], T.p[1]); }, changed: () => T.of(T.k).length >= 1 },
  layEgg: { side: 0, setup() { T.rich(); G.layCd = 0; T.n = T.of('egg').length; }, act() { XBT.act('egg'); }, changed: () => T.of('egg').length > T.n },
  scream: { side: 0, setup() { G.scrCd = 0; T.mk('marine', G.queen.x + 20, G.queen.y); }, act() { XBT.act('scream'); }, changed: () => G.scrCd > 25 },
  frenzy: { side: 0, setup() { T.rich(); G.frzCd = 0; }, act() { XBT.act('frenzy'); }, changed: () => G.frzCd > 45 },
  ordMorph: { side: 0, setup() { T.rich(); const [x, y] = T.near(0, 20, 25); T.l = [T.mk('larva', x, y), T.mk('larva', x + 8, y)]; T.sel(T.l[1]); }, act() { XBT.act('morph', 'skitter'); }, changed: () => T.l[1].into === 'skitter' && T.l[0].type === 'larva' },
  'ordMorph super': { side: 0, setup() { T.rich(); G.brHA = 1; const [x, y] = T.near(0, 20, 25); T.mk('larva', x, y); }, act() { brEvoBuy('reaver'); }, changed: () => T.of('cocoon').some(e => e.into === 'reaver') },
  cmdAutoMorph: { side: 0, setup() { G.autoM = ''; }, act() { doAct('morph', 'drone', true); }, changed: () => G.autoM === 'drone' },
  buyMut: { side: 0, setup() { T.rich(); }, act() { buyMut('skitter', 0); }, changed: () => !!G.mut.skitter },
  buyUpg: { side: 0, setup() { T.rich(); }, act() { buyUpg('claws'); }, changed: () => G.up.claws === 1 },
  brBuyUp: { side: 0, setup() { T.rich(); const [x, y] = T.near(0, 40, 0); T.mk('pool', x, y, { prog: 1 }); }, act() { brEvoBuy('car'); }, changed: () => brU().car === 1 },
  brUpgradePool: { side: 0, sees: 1, setup() { T.rich(); const [x, y] = T.near(0, 40, 0); if (!brPool()) T.mk('pool', x, y, { prog: 1 }); brPool().bAsc = 0; }, act() { XBT.act('brascp'); }, changed: () => brPool().bAscT > 0 },
  brAscendHeart: { side: 0, sees: 1, setup() { T.rich(); const [x, y] = T.near(0, 40, 0); if (!brPool()) T.mk('pool', x, y, { prog: 1 }); brPool().bAsc = 1; }, act() { XBT.act('brasch'); }, changed: () => G.heart.bAscT > 0 },
  brRegrowHeart: { side: 0, sees: 1, setup() { T.rich(); T.flat(); G.heart.dead = 1; G.heart.hp = 0; }, act() { XBT.act('brheart'); }, changed: () => !G.heart.dead && G.heart.rg === 1 },
  brSetAutoLay: { side: 0, setup() { brSetAutoLay(0); }, act() { brSetAutoLay(1); }, changed: () => G.brAuto === 1 },
  brAutoNext: { side: 0, setup() { brSetAutoLay(0); }, act() { XBT.act('autolay'); }, changed: () => G.brAuto === 1 },
  brOrderAscend: { side: 0, setup() { T.rich(); G.brHA = 1; const [x, y] = T.near(0, 30, 30); T.l = T.army('reaver', 3, x, y); T.sel(T.l); }, act() { XBT.act('brasc'); }, changed: () => T.l.every(e => e.asc || e.sp) },
  brOrderReturn: { side: 0, setup() { const [x, y] = T.near(0, 30, 30); T.l = T.army('reaver', 2, x, y); for (const e of T.l) spAscend(e); for (let i = 0; i < 180; i++) mpStep(); T.up = T.l.filter(e => e.sp).length; T.sel(T.l.filter(e => !e.dead)); }, act() { T.at(...T.near(0, 0, 20)); XBT.act('brret'); }, changed: () => T.up > 0 && T.l.some(e => !e.sp) },
  brSwellSel: { side: 0, setup() { T.rich(); const [x, y] = T.near(0, 30, 30); T.l = T.army('brute', 2, x, y); T.sel(T.l); }, act() { XBT.act('titan'); }, changed: () => T.l.some(e => e.type === 'tswell') },
  spAscendList: { side: 0, setup() { G.brHA = 1; const [x, y] = T.near(0, 30, 30); T.l = T.army('reaver', 3, x, y); }, act() { XBT.act('spasc'); }, changed: () => T.l.every(e => e.asc || e.sp) },
  spReturnAll: { side: 0, setup() { const [x, y] = T.near(0, 30, 30); T.l = T.army('reaver', 2, x, y); for (const e of T.l) spAscend(e); for (let i = 0; i < 180; i++) mpStep(); T.up = T.l.filter(e => e.sp).length; }, act() { XBT.act('spret'); }, changed: () => T.up > 0 && T.l.some(e => !e.sp) },
  ugFound: { side: 0, setup() { T.rich(); T.flat(); }, act() { ugReg(); XBT.act('ugfound'); }, changed: () => !!G.ug && G.ug.f > 0 },
  ugUpgrade: { side: 0, setup() { T.ug(); }, act() { ugReg(); XBT.act('ugup', 'hp'); }, changed: () => G.ug.uk === 'hp' },
  ugGateAct: { side: 0, setup() { T.ug(); for (const g of T.of('mgate')) g.dead = g.gone = 1; UG.gate = null; }, act() { ugReg(); XBT.act('uggate'); }, changed: () => T.of('mgate').length === 1 },
  ugSetGuard: { side: 0, setup() { T.ug(); ugSetGuard(0, 1); }, act() { ugReg(); XBT.act('ugguard'); }, changed: () => G.ugRm === 1 },
  ugMarkCells: { side: 0, setup() { T.ug(); T.i = T.cell(); UG.m = 'dig'; }, act() { ugTap(...T.mid(T.i)); }, changed: () => !!G.ug.mk[T.i] || UG.D[T.i] === 1 },
  ugClearMarks: { side: 0, setup() { T.ug(); ugMark(T.cell(), 1); ugMark(T.cell(), 1); }, act() { ugReg(); XBT.act('ugclr'); }, changed: () => !Object.keys(G.ug.mk).length },
  ugSetRoom: { side: 0, setup() { T.ug(); UG.m = 'egg'; T.i = UG.D.indexOf(1); }, act() { ugTap(...T.mid(T.i)); }, changed: () => !!G.ug.er },
  ugClearRoom: { side: 0, setup() { T.ug(); const i = UG.D.indexOf(1); ugSetRoom(i % UG.cw, i / UG.cw | 0, i % UG.cw + 1, (i / UG.cw | 0) + 1, 1); }, act() { ugReg(); XBT.act('ugerx'); }, changed: () => G.ug.er === null },
  ugSend: { side: 0, setup() { T.ug(); T.l = [...T.army('skitter', 3, G.heart.x, G.heart.y + 30), T.of('drone')[0]]; T.sel(T.l); }, act() { ugReg(); XBT.act('uggo'); }, changed: () => T.l.every(e => e.ty > UGB) && T.l[3].dwn === 1 },
  'ugSend vertx': { side: 1, setup() { T.ug(); const [x, y] = ugHall(); G.ug.vk = 1; T.l = T.army('marine', 3, x - 8, y); T.sel(T.l); }, act() { ugReg(); XBT.act('uggo'); }, changed: () => T.l.every(e => e.dead || e.y <= UGB || e.ty <= UGB) },
  ugCocoon: { side: 0, setup() { T.ug(); const d = T.of('drone')[0], [x, y] = ugHall(); d.x = x; d.y = y; T.d = d; T.sel(d); }, act() { ugReg(); XBT.act('ughiv'); }, changed: () => T.d.into === 'hiveling' },
  ugSetJob: { side: 0, setup() { T.ug(); const [x, y] = ugHall(); T.d = T.mk('hiveling', x, y); T.sel(T.d); }, act() { ugReg(); XBT.act('ugjob', 'dig'); }, changed: () => T.d.jp === 'dig' },
  // ---- VERTX
  vxBuildAt: { side: 1, setup() { const b = T.cp(); T.rich(); T.sel(T.mk('engineer', b.x + 30, b.y + 10)); T.p = hFindSpot('turret', b.x + 40, b.y); UI.place = 'turret'; UI.px = T.p[0]; UI.py = T.p[1]; }, act() { XBT.act('bok'); }, changed: () => T.of('turret').some(e => e.x === T.p[0]) },
  vxLayFence: { side: 1, setup() { const b = T.cp(); T.rich(); T.sel(T.mk('engineer', b.x + 30, b.y + 10)); T.p = hFindSpot('fence', b.x, b.y + 44); UI.place = 'fence'; UI.wo = 0; UI.px = T.p[0]; UI.py = T.p[1]; UI.wb = [T.p[0] + 24, T.p[1]]; hPlaceCheck(); }, act() { XBT.act('bok'); }, changed: () => T.of('fence').length >= 1 },
  vxLaunch: { side: 1, sees: 1, setup() { T.ship(); G.h.rally = { x: G.h.lz.x + 40, y: G.h.lz.y + 20 }; T.n = T.of('dropship').length; }, act() { XBT.act('hlaunch'); }, changed: () => T.of('dropship').length === T.n + 1 && !G.h.man.length },
  vxOrb: { side: 1, sees: 1, setup() { T.rich(); G.h.cd.strike = 0; T.mk('marine', 150, 190); UI.strike = 1; UI.ax = 150; UI.ay = 150; UI.sok = 1; }, act() { XBT.act('hfire'); }, changed: () => G.h.cd.strike > 30 },
  'vxOrb pod': { side: 1, setup() { T.rich(); G.h.cd.pod = 0; const b = T.cp(), p = hFindSpot('turret', b.x + 30, b.y); UI.strike = 2; UI.ax = p[0]; UI.ay = p[1]; }, act() { XBT.act('hfire'); }, changed: () => G.h.cd.pod > 5 && G.dir.q.some(q => q.k === 'pod') },
  'vxOrb medevac': { side: 1, setup() { T.rich(); G.h.cd.medevac = 0; const [x, y] = T.near(1, 0, 30); T.l = T.army('marine', 3, x, y); for (const e of T.l) e.hp = 5; }, act() { XBT.act('horb', 'medevac'); }, changed: () => T.l.every(e => e.hp > 5) },
  vxClearStart: { side: 1, sees: 1, setup() { const [x, y] = T.near(1, 0, 20); T.sel(T.army('marine', 3, x, y)); UI.strike = 3; UI.ax = Math.round(x); UI.ay = Math.round(y); }, act() { XBT.act('hfire'); }, changed: () => G.h.zones.length === 1 },
  vxBuy: { side: 1, setup() { T.rich(); G.h.man = []; }, act() { XBT.act('hbuy', 'marine'); }, changed: () => G.h.man.join() === 'marine' },
  vxRefund: { side: 1, setup() { G.h.man = ['marine', 'medic']; T.cr = G.h.cr; }, act() { XBT.act('hrem', 1); }, changed: () => G.h.man.join() === 'marine' && G.h.cr > T.cr },
  vxArmory: { side: 1, setup() { T.rich(); }, act() { XBT.act('harm', 'wpn'); }, changed: () => G.h.arm.wpn === 1 },
  vxTech: { side: 1, sees: 1, setup() { T.rich(); G.h.tech = 1; }, act() { XBT.act('htech'); }, changed: () => G.h.tech === 2 },
  vxStim: { side: 1, setup() { T.rich(); G.h.cd.stim = 0; const [x, y] = T.near(1, 0, 30); T.l = T.army('marine', 3, x, y); T.sel(T.l); }, act() { XBT.act('stim'); }, changed: () => T.l.every(e => e.stim > 0) },
  jeepLoad: { side: 1, setup() { const [x, y] = T.near(1, 0, 30); T.j = T.mk('jeep', x + 30, y); T.l = T.army('marine', 2, x, y); T.sel(T.l); }, act() { T.tap(T.j.x, T.j.y - 2); }, changed: () => T.l.every(e => e.jb === T.j || e.jp === T.j) },
  jeepLoadAct: { side: 1, setup() { const [x, y] = T.near(1, 0, 30); T.J = [T.mk('jeep', x + 30, y), T.mk('jeep', x - 30, y)]; T.l = T.army('marine', 8, x, y); T.sel(T.J, T.l); }, act() { XBT.act('jload'); }, changed: () => T.J.map(j => T.l.filter(e => e.jb === j || e.jp === j).length).sort().join() === '2,6' },
  jeepUnloadAct: { side: 1, setup() { const [x, y] = T.near(1, 0, 30); T.j = T.mk('jeep', x, y); T.l = T.army('marine', 2, x, y + 4); for (const e of T.l) jeepBoard(e, T.j); T.in = jeepPass(T.j).length; T.sel(T.j); }, act() { XBT.act('junload'); }, changed: () => T.in === 2 && T.j.ul === 1 },
  watchUp: { side: 1, setup() { T.rich(); const [x, y] = T.near(1, 0, 40); T.w = [0, 1].map(i => T.mk('watch', x + i * 40, y, { prog: 1 })); T.sel(T.w); }, act() { XBT.act('bup'); }, changed: () => T.w.every(e => e.wbu > 0) },
  watchUpAct: { side: 1, setup() { T.rich(); const [x, y] = T.near(1, 0, 40); T.w = T.mk('watch', x, y, { prog: 1 }); T.sel(T.w); }, act() { XBT.act('wup'); }, changed: () => T.w.wbu > 0 },
  spBuyWarhawk: { side: 1, setup() { T.rich(); T.n = spWhCount(); }, act() { XBT.act('spbuy'); }, changed: () => spWhCount() === T.n + 1 },
  spSetStance: { side: 1, setup() { T.rich(); spBuyWarhawk(); for (let i = 0; i < 90; i++) mpStep(); T.w = spS().wh.find(w => w && !w.dead); }, act() { XBT.act('spst', String(T.w.id)); }, changed: () => T.w.stance === 'strike' },
  bldFix: { side: 1, setup() { const b = T.cp(); b.hp = b.mhp * .5; T.b = b; T.mk('engineer', b.x + 40, b.y); T.sel(b); }, act() { XBT.act('bfix'); }, changed: () => T.of('engineer').some(e => e.site === T.b && e.fx === 1) && T.b.fxq === 1 },
};

// a function as text the page can run: 'act() {..}' is not an expression on its own
const text = f => { const s = String(f); return /^\w+\(/.test(s) ? 'function ' + s : s; };

(async () => {
  const browser = await launch();
  const pages = [], errs = [];
  let A, B, n = 0, who = 1;
  const open = async () => {
    for (const p of pages.splice(0)) { errs.push(...p.errs); await p.context().close(); }
    pages.push(...await Promise.all([0, 1].map(() => openGame(browser)))); // index = side
    [B, A] = pages;
    await Promise.all(pages.map(p => p.game(String(tools))));
    // no frames: drawing leaves notes on the units, and a hiccup of this PC would open the pause menu in the middle of a check
    // (some actions register themselves in the first frame or step, so that is done here)
    await Promise.all(pages.map(p => p.game(() => { runFrame = () => {}; brReg(); terReg(); bldReg(); elReg(); watchReg(); ugReg(); spReg(); })));
  };
  await open();
  const state = await A.game(() => { Math.random = mulberry32(7); newMatch({ side: 1, diff: 1, size: 'small', sync: 1, seed: 21 }); return JSON.stringify(mpState()); });
  const both = (fn, ...a) => Promise.all(pages.map(p => p.game(fn, ...a)));
  // the same battle, freshly loaded, prepared by the scenario with the gate closed
  const load = p => p.game((s, side, setup, mine) => {
    const o = JSON.parse(s); MP.on = 0; mpLoad(o.state, side, { fog: o.fog, rs: o.rs }); G.tp = 1; SCR = ''; lastTs = 0;
    for (const k of ['place', 'menu', 'strike', 'rally']) UI[k] = k === 'place' || k === 'menu' ? '' : 0; UI.info = null; UG.m = '';
    eval('(' + setup + ')')(); if (!mine) { UI.place = UI.menu = UG.m = ''; UI.strike = UI.rally = 0; } for (const m of MK) m.t = 0; UI.toasts.length = 0; UI.banner = null; MP.out.length = 0;
  }, state, p === A ? 1 : 0, p.setup, p === pages[who]);
  const said = () => [...UI.toasts.map(t => t.s), ...(UI.banner ? [UI.banner.a] : [])];
  const run = (p, orders, side) => p.game((orders, side, said) => { MP.on = 1; for (const o of orders) mpRun(o, side); MP.on = 0; return { said: eval('(' + said + ')')(), marks: MK.filter(m => m.t > 0).length, dump: mpDump(), sel: !T.keep || SEL.map(e => e.id).join() === T.keep.filter(e => !e.dead).map(e => e.id).join() }; }, orders, side, String(said));

  const names = await A.game(() => Object.keys(ORD));
  {
    const missing = names.filter(n => !S[n]), extra = Object.keys(S).filter(n => !names.includes(n.split(' ')[0]));
    check('every gated action has a scenario', !missing.length, missing);
    check('every scenario is a gated action', !extra.length, extra);
  }
  for (const [name, s] of Object.entries(S)) {
    if (only && !only.includes(name.split(' ')[0])) continue;
    if (n++ % 12 === 11) await open(); // a page that has drawn dozens of battles runs out of graphics memory
    let mine0;
    const me = pages[s.side], you = pages[1 - s.side], act = '(' + text(s.act) + ')()', bad = [];
    who = s.side;
    me.setup = you.setup = text(s.setup);
    try {
      await load(me); // 1. single player
      const sp = await me.game((act, said) => { const a = mpDump(); eval(act); return { before: a, dump: mpDump(), said: eval('(' + said + ')')(), marks: MK.filter(m => m.t > 0).length }; }, act, String(said));
      if (!diff(sp.before, sp.dump).length) bad.push('does nothing in single player ' + sp.said);
      await Promise.all([load(me), load(you)]);
      const press = await me.game((act, said) => { MP.on = 1; const a = mpDump(); eval(act); MP.on = 0; return { before: a, dump: mpDump(), out: JSON.parse(JSON.stringify(MP.out.splice(0))), said: eval('(' + said + ')')() }; }, act, String(said));
      const leak = diff(press.before, press.dump);
      if (leak.length) bad.push('the press itself changed ' + leak.slice(0, 3));
      const foreign = press.out.filter(o => o[0] !== name.split(' ')[0]).map(o => o[0]);
      if (!press.out.length || foreign.length) bad.push('orders sent: ' + JSON.stringify(press.out.map(o => o[0])));
      mine0 = press.said;
      await you.game(() => { T.keep = SEL.slice(); });
      const [mine, yours] = await Promise.all([run(me, press.out, s.side), run(you, press.out, s.side)]);
      const d1 = diff(sp.dump, mine.dump), d2 = diff(mine.dump, yours.dump);
      if (d1.length) bad.push('not what single player does: ' + d1.slice(0, 4).join(' ; '));
      if (d2.length) bad.push('differs on the other PC: ' + d2.slice(0, 4).join(' ; '));
      const heard = [...new Set([...mine0, ...mine.said])].sort();
      if (sp.said.sort().join('|') !== heard.join('|')) bad.push('messages ' + JSON.stringify(heard) + ' instead of ' + JSON.stringify(sp.said));
      if (sp.marks !== mine.marks) bad.push('markers ' + mine.marks + ' instead of ' + sp.marks);
      if (!s.sees && yours.said.length) bad.push('the other side was told ' + JSON.stringify(yours.said));
      if (s.sees && !yours.said.length) bad.push('the other side was not warned');
      if (yours.marks) bad.push('the other side saw a marker');
      if (!yours.sel) bad.push('the other side lost its selection');
      const end = await both(changed => { const c = !!eval('(' + changed + ')')(); for (let i = 0; i < 60; i++) mpStep(); return [c, mpDump()]; }, text(s.changed));
      if (!end[0][0] || !end[1][0]) bad.push('not done: ' + end.map(e => e[0]));
      const d3 = diff(end[1][1], end[0][1]);
      if (d3.length) bad.push('apart a second later: ' + d3.slice(0, 4).join(' ; '));
    } catch (e) { bad.push('crashed: ' + String(e.message).split('\n')[0]); }
    check(name, !bad.length, bad.length ? '\n     ' + bad.join('\n     ') : null);
  }
  if (!only || only.includes('hazards')) { await open(); await hazards(); }
  if (!only || only.includes('odd')) { await open(); await odd(); }

  async function odd() {
    const list = side => Object.entries(S).filter(([, s]) => s.side === side).map(([name, s]) => [name, text(s.setup), '(' + text(s.act) + ')()']);
    const res = await Promise.all([1, 0].map(side => pages[side].game(async (state, side, list) => {
      const battle = JSON.parse(state), bad = []; let tried = 0, let_in = 0, warned = [];
      const warn = console.warn; console.warn = (...a) => warned.push(a.join(' '));
      const load = setup => { MP.on = 0; mpLoad(JSON.parse(state).state, side, { fog: battle.fog, rs: battle.rs }); G.tp = 1; SCR = ''; lastTs = 0; for (const k of ['place', 'menu', 'strike', 'rally']) UI[k] = k === 'place' || k === 'menu' ? '' : 0; UI.info = null; UG.m = ''; eval('(' + setup + ')')(); MP.out.length = 0; };
      const OK = ['ptx', 'pty', 'lcT', 'lcV']; // NaN means "no path yet" in these
      const nan = () => { const out = new Set(), seen = new Set(); (function f(o, at, dep) { if (dep > 4 || !o || typeof o !== 'object' || seen.has(o) || ArrayBuffer.isView(o)) return; seen.add(o); for (const k in o) { const v = o[k]; if (typeof v === 'number') { if (!isFinite(v) && !OK.includes(k)) out.add(at + '.' + k); } else f(v, at + '.' + k, dep + 1); } })(G, 'G', 0); for (const e of ENTS) for (const k in e) if (typeof e[k] === 'number' && e[k] !== e[k] && !OK.includes(k)) out.add(e.type + '.' + k); return out; };
      for (const [name, setup, act] of list) {
        load(setup);
        MP.on = 1; eval(act); MP.on = 0;
        const orders = JSON.parse(JSON.stringify(MP.out.splice(0)));
        load(setup);
        const was = nan(), own = f => { const e = ENTS.find(e => !e.dead && e.t === side && f(e)); return { $e: e ? e.id : -1 }; }, foe = ENTS.find(e => !e.dead && e.t !== side);
        const wrong = [null, -9999999, 9999999, .5, 1e-9, 2, -1, 'length', 'push', 'abc', '__proto__', 'constructor', true, [], [[1]], { $n: 'length' }, { $n: 'push' }, { $n: 0 }, { $n: -1 }, { $o: 'length' }, { $o: 0 }, { $e: 'x' }, { $e: foe.id }, own(e => !e.d.bld), own(e => e.d.bld), [own(e => !e.d.bld)], [own(e => e.d.bld)], [{ $e: foe.id }]];
        const shut = own(e => e.d.bld && e.prog >= 1);
        for (const [cmd, args, sel] of orders) {
          const tries = [[], args.concat(1), [shut, ...args.slice(1)]];
          for (let i = 0; i < args.length; i++) for (const v of wrong) { const a = args.slice(); a[i] = v; tries.push(a); }
          for (const a of tries) {
            tried++; warned = [];
            let ran = false, broke = ''; const t = performance.now();
            MP.on = 1;
            try { ran = mpRun([cmd, JSON.parse(JSON.stringify(a)), sel], side); } catch (e) { broke = 'threw ' + e.message; }
            MP.on = 0;
            if (!ran && !broke && !warned.length) continue;
            let_in++;
            for (let i = 0; i < 40 && !broke; i++) try { mpStep(); } catch (e) { broke = 'step ' + i + ': ' + e.message; }
            const n = [...nan()].filter(k => !was.has(k));
            if (broke || warned.length || n.length || performance.now() - t > 3000) bad.push(name + ' ' + JSON.stringify(a).slice(0, 90) + ': ' + (broke || warned[0] || n.slice(0, 3).join(' ') || 'takes ' + Math.round(performance.now() - t) + ' ms'));
            load(setup);
          }
        }
        await new Promise(r => setTimeout(r));
      }
      console.warn = warn;
      return { tried, let_in, bad };
    }, state, side, list(side))));
    console.log('  odd orders tried ' + res.map(r => r.tried) + ', let in ' + res.map(r => r.let_in));
    res.forEach((r, i) => check('odd orders break nothing, side ' + (1 - i), !r.bad.length, r.bad.length ? r.bad.length + '\n     ' + r.bad.slice(0, 40).join('\n     ') : null));
  }

  async function hazards() {
    const fresh = async (side, setup) => { who = side; A.setup = B.setup = String(setup); await Promise.all(pages.map(load)); };
    const press = (p, fn) => p.game(act => { MP.on = 1; const r = eval('(' + act + ')')(); MP.on = 0; return { r, out: JSON.parse(JSON.stringify(MP.out.splice(0))) }; }, String(fn));

    await fresh(1, () => { const [x, y] = T.near(1, 0, 20); T.foe = T.mk('brute', x + 60, y); T.sel(T.army('marine', 4, x, y)); T.see(x + 60, y); });
    let o = (await press(A, () => T.right(T.foe.x, T.foe.y - 2))).out;
    check('a right-click attack sends one order', o.length === 1 && o[0][0] === 'cmdAttack', o.map(x => x[0]));

    await fresh(0, () => { T.rich(); const [x, y] = T.near(0, 20, 25); T.l = [T.mk('larva', x, y), T.mk('larva', x + 8, y)]; T.sel(T.l); T.bio = G.bio; });
    o = (await press(B, () => { XBT.act('morph', 'skitter'); XBT.act('morph', 'skitter'); })).out;
    await run(B, o, 0);
    const two = await B.game(() => [T.l.filter(e => e.into === 'skitter').length, T.bio - G.bio === 2 * DEF.skitter.cost]);
    check('two fast taps on a caste use two larvae and pay twice', two.join() === '2,true', two);

    await fresh(0, () => { T.ug(); T.r = T.row(4); UG.m = 'dig'; });
    o = (await press(B, () => { const p = T.r.map(T.mid); ugToggleView(); CAM.x = p[0][0] - 60; CAM.y = p[0][1] - 60; const s = q => [(q[0] - CAM.x) * ZM.z, (q[1] - CAM.y) * ZM.z]; ugDragStart(...s(p[0])); for (const q of p.slice(1)) ugDragMove(...s(q)); ugDragEnd(...s(p[3])); })).out;
    await run(B, o, 0);
    const marks = await B.game(() => T.r.filter(i => G.ug.mk[i]).length);
    check('a dragged tunnel marks every cell', marks === 4, marks);

    await fresh(0, () => { const [x, y] = T.near(1, 0, 30); T.l = T.army('marine', 3, x, y); T.b = T.mk('turret', x + 40, y, { prog: 1 }); });
    const ids = await B.game(() => [T.l.map(e => e.id), T.b.id, mpHash()]);
    const bads = [['cmdMove', [50, 50, 'move'], ids[0]], ['cmdStop', [true], ids[0]], ['bldSell', [{ $e: ids[1] }], []], ['vxTech', [], []], ['vxBuy', ['marine'], []], ['cmdRally', [1, 5, 5], []], ['spReturnAll', [1], []]];
    const after = (await run(B, bads, 0), await B.game(() => [mpHash(), G.h.rally]));
    check('a player cannot command the other side', after[0] === ids[2] && after[1] === null, after);

    const junk = ['x', null, 5, [], {}, ['nope', [], []], ['cmdMove', [null, 1, 'move'], []], ['cmdMove', ['a', {}, 'move'], ids[0]], ['eval', ['1'], []], ['constructor', [], []], ['__proto__', [], []], ['cmdMove', 'abc', 'def'], ['cmdMove', [1, 2, 'move'], [1e9, -1, 'x', null]], ['buyMut', ['constructor', 0], []], ['buyMut', ['__proto__', 0], []], ['startBuild', ['nothing', 10, 10], []], ['vxBuildAt', ['x'.repeat(500), 1, 1, []], []], ['bldSell', [{ $e: 999999 }], []], ['terOrder', [[], { $n: 9999 }, 'dem'], []], ['terOrder', [[], { $o: -1 }, 'dem'], []], ['cmdAutoMorph', ['heart'], []], ['ugSetJob', ['x'], []], ['spSetStance', ['all', 'x'], []], ['ugMarkCells', [[1e9, -5, 'x']], []], ['vxLayFence', [1e300, 1, 2, 2, [], 0], []]];
    for (const [p, side] of [[B, 0], [A, 1]]) {
      const r = await p.game((junk, side) => { const h = mpHash(); MP.on = 1; let threw = ''; for (const o of junk) { try { mpRun(o, side); } catch (e) { threw += JSON.stringify(o).slice(0, 40) + e.message; } } MP.on = 0; const same = mpHash() === h; for (let i = 0; i < 30; i++) mpStep(); return [same, threw, {}.polluted === undefined && G.autoM === '']; }, junk, side);
      check('broken orders do nothing, side ' + side, r.join() === 'true,,true', r);
    }

    await fresh(1, () => { const b = T.cp(); T.b2 = T.mk('hq', b.x + 60, b.y, { prog: 1 }); vxHQ(); b.dead = 1; b.hp = 0; });
    const hq = await A.game(() => { MP.on = 1; const h = G.hq; for (const s of ['ship', '']) { SCR = s; drawHUD(); drawPanel(); if (s) { nB = 0; menuScroll(drawOverlay, .016); } } MP.on = 0; return G.hq === h; });
    check('drawing the screens changes nothing', hq);

    // rules that take a while: both PCs let them run and must end up with the same battle
    await fresh(0, () => { G.bio = 0; G.autoM = ''; brSetAutoLay(0); for (const d of [...T.of('drone'), ...T.of('cocoon')]) d.dead = d.gone = 1; for (const e of T.of('egg')) e.dead = e.gone = 1; for (const e of T.of('larva')) e.dead = e.gone = 1; });
    const gift = await both(() => { for (let i = 0; i < 60 * 50; i++) mpStep(); return [T.of('drone').length, mpDump()]; }), dg = diff(gift[1][1], gift[0][1]);
    check('a hive without drones grows new ones, the same on both PCs', gift[0][0] >= 3 && !dg.length, [gift[0][0], gift[1][0], ...dg.slice(0, 3)]);

    await fresh(1, () => { const b = T.cp(); for (const e of T.of('engineer')) e.dead = e.gone = 1; T.l = [0, 1, 2].map(i => T.mk('turret', b.x - 40 + i * 40, b.y + 36, { prog: 1 })); for (const e of T.l) e.hp = e.mhp * .5; T.mk('engineer', b.x, b.y + 50); T.sel(T.l); });
    o = (await press(A, () => { bldFixAct(); })).out;
    await Promise.all(pages.map(p => run(p, o, 1)));
    const fix = await both(() => { for (let i = 0; i < 60 * 100; i++) mpStep(); return [T.l.map(e => Math.round(e.hp / e.mhp * 100)).join(), T.l.filter(e => !e.dead && e.hp >= e.mhp * .95).length, mpDump()]; }), df = diff(fix[1][2], fix[0][2]);
    check('one FIX order repairs the whole group, the same on both PCs', o.length === 1 && fix[0][1] === 3 && !df.length, [o.length, fix[0][0], fix[1][0], ...df.slice(0, 3)]);

    const direct = await A.game(() => { XBT.start(1, 5, 0); MP.out.length = 0; G.layCd = 0; G.bio = 100; layEgg(); return [G.bio, MP.out.length, MP.on]; });
    check('single player actions run at once', direct.join() === '90,0,0', direct);
  }
  errs.push(...A.errs, ...B.errs);
  check('no errors', !errs.length, errs.slice(0, 5));
  await browser.close();
  finish();
})().catch(crash);
