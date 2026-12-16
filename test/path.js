// Pathfinding scenarios for both sides. usage: node test/path.js [scenarios] [shots] [aiSeeds] [aiMin]
//  scenarios: comma list of names (default all) or 'none'; shots=1 saves screenshots to test/shots/path_*.png;
//  aiSeeds: comma list of seeds for the AI-vs-AI stuck check (default 11,23; 'none' skips); aiMin: game minutes (default 5).
// Every scenario builds a small arena on an empty map (no AI), places rocks / fences / gates / hive structures, orders
// a group with the same calls the buttons use (cmdMove / cmdAttack) and measures:
//  arr  = units that reached the ordered spot (inside the scenario's goal test)
//  t50/t90 = seconds until 50% / 90% of the group arrived
//  stk  = units that stood still (< 3 px in 5 s) away from their goal while not fighting
//  maxS = the longest such stand-still in seconds
//  gaveUp = units whose order ended (idle) while they were still outside the goal
// The AI check runs the VERTX AI against the hive AI and lists ground units that did not move for 10 s while they had an
// unfinished move order and were not fighting.
const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium } = require('playwright');
const want = (process.argv[2] || 'all').split(','), shots = process.argv[3] === '1';
const aiSeeds = (process.argv[4] || '11,23') === 'none' ? [] : (process.argv[4] || '11,23').split(',').map(Number), aiMin = +(process.argv[5] || 5);

// ---------------- in-page library (runs inside the game closure via XBT.run) ----------------
const LIB = String(() => {
  const P = window.PTH = {};
  P.reset = (seed) => {
    XBT.start(1, seed || 11, 0); G.vxHold = 1;
    G.over = 1; G.overT = 1e9; for (const e of ENTS) e.dead = 1; update(1 / 60); G.queen = null; G.heart = null; UI.banner = null;
    MAP.rocks.length = 0; MAP.pools.length = 0; P.blk(); SEL.length = 0;
  };
  // the rock grid, rebuilt the way renderTerrain does it (old code) or through the nav module (new code)
  P.blk = () => {
    BLK.fill(0); for (let cy = 0; cy < PGH; cy++) for (let cx = 0; cx < PGW; cx++) { const px = cx * PG + PG / 2, py = cy * PG + PG / 2; for (const k of MAP.rocks) if (dd(px, py, k.x, k.y) < (k.r + 3) * (k.r + 3)) BLK[cy * PGW + cx] = 1 }
    rebuildBlockS(); if (typeof navInvalidate === 'function') navInvalidate(0, 0, WW, WH);
  };
  P.rock = (x, y, r) => MAP.rocks.push({ x: x, y: y, r: r });
  // a straight wall of fence cells from x0,y0 to x1,y1 (axis aligned); gates at the listed cell indices
  P.wall = (x0, y0, x1, y1, gates) => {
    const a = vxWallCell(x0, y0), b = vxWallCell(x1, y1), hz = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]);
    const n = Math.abs(hz ? b[0] - a[0] : b[1] - a[1]) / PG + 1, sx = hz ? Math.sign(b[0] - a[0]) * PG : 0, sy = hz ? 0 : Math.sign(b[1] - a[1]) * PG, out = [];
    for (let i = 0; i < n; i++) { const g = gates && gates.indexOf(i) >= 0, e = spawn(g ? 'gate' : 'fence', a[0] + sx * i, a[1] + sy * i); e.wo = hz ? 0 : 1; e.prog = 1; out.push(e) }
    G.blkDirty = 1; return out;
  };
  // a full-width line of hive blisters (overgrown rocks, empty: no skitters inside) at y
  P.blisters = (y) => {
    const row = []; for (let x = 11; x < WW; x += 20) { const o = { x: x, y: y, r: 11, k: 'rock', v: 1, ky: y, g: 0, i: MAP.obj.length, off: 0, ovg: 0, rg: -2, sv: [0, 0] }; MAP.obj.push(o); MAP.rocks.push(o); row.push(o) }
    P.blk(); for (const o of row) { terMakeBlister(o); o.bs = 0 } update(1 / 60); return row;
  };
  P.bld = (type, x, y) => { const e = spawn(type, x, y); e.prog = 1; if (e.t === 0) e.cr = 0; G.blkDirty = 1; return e };
  P.units = (types, x, y, cols) => {
    const out = []; cols = cols || 5; let i = 0;
    for (const [ty, n] of types) for (let k = 0; k < n; k++, i++) { const e = spawn(ty, x + (i % cols - (cols - 1) / 2) * 8, y + Math.floor(i / cols) * 8); e.gx = e.x; e.gy = e.y; out.push(e) }
    return out;
  };
  P.order = (list, x, y, mode) => { selectOnly(list); cmdMove(x, y, mode || 'move'); selectOnly([]) };
  P.attack = (list, t) => { selectOnly(list); const ok = cmdAttack(t); selectOnly([]); return ok };
  // run the sim for sec seconds; goal(e) says if a unit is where it should be
  P.run = (list, sec, goal) => {
    const dt = 1 / 30, n = Math.round(sec / dt), N = list.length, arrT = new Array(N).fill(-1), anc = list.map(e => [e.x, e.y, 0]), maxS = new Array(N).fill(0);
    let t = 0, t0 = performance.now();
    for (let i = 0; i < n; i++) {
      update(dt); t += dt;
      for (let k = 0; k < N; k++) {
        const e = list[k]; if (e.dead) continue; const ok = goal(e);
        if (ok && arrT[k] < 0) arrT[k] = t; if (!ok) arrT[k] = -1;
        const a = anc[k]; if (dd(e.x, e.y, a[0], a[1]) > 9) { a[0] = e.x; a[1] = e.y; a[2] = t }
        const tg = e.tgt, fight = tg && !tg.dead && Math.sqrt(dd(e.x, e.y, tg.x, tg.y)) <= (e.s.rng || 0) + e.r + tg.r + 3;
        if (ok || fight) a[2] = t; else maxS[k] = Math.max(maxS[k], t - a[2]);
      }
    }
    const ms = performance.now() - t0, alive = list.filter(e => !e.dead), arrived = list.filter((e, k) => !e.dead && arrT[k] >= 0).length;
    const tl = arrT.filter(v => v >= 0).sort((a, b) => a - b), q = f => { const need = Math.ceil(N * f); return tl.length >= need ? +tl[need - 1].toFixed(1) : -1 };
    // tl holds the time each unit last arrived; for t50/t90 use the first-arrival-style ordering of the final arrivals
    const gaveUp = list.filter((e, k) => !e.dead && arrT[k] < 0 && (e.ord === 'idle' || e.st === 'idle' || e.st === '')).length;
    return {
      n: N, alive: alive.length, arr: arrived, t50: q(.5), t90: q(.9), stk: maxS.filter(v => v >= 5).length, maxS: +Math.max(0, ...maxS).toFixed(1), gaveUp: gaveUp,
      msPerTick: +(ms / n).toFixed(3)
    };
  };
  P.inBox = (x0, y0, x1, y1) => e => e.x > x0 && e.x < x1 && e.y > y0 && e.y < y1;
  P.near = (x, y, r) => e => dd(e.x, e.y, x, y) < r * r;
  P.cam = (x, y, z) => { G.bot = 2; if (z) uxSetK(z * ZM.R); centerOn(x, y); MODE = 'game'; SCR = ''; G.over = 1; G.overT = 1e9; UI.banner = null };
});

const SC = {
  // VERTX squad ordered past a long fence line: the way round is past its right end
  fenceGap: String(() => {
    PTH.reset(11);
    PTH.wall(24, 220, 264, 220);
    const u = PTH.units([['marine', 10], ['flamer', 2], ['mech', 2]], 120, 160);
    PTH.order(u, 130, 300);
    return PTH.run(u, 45, PTH.near(130, 300, 30));
  }),
  // a fence across the whole map with one gate: VERTX must use the gate
  gate: String(() => {
    PTH.reset(11);
    const n = Math.floor((WW - 16) / PG); PTH.wall(8, 220, WW - 8, 220, [Math.floor(n * .3)]);
    const u = PTH.units([['marine', 10], ['arc', 2], ['mech', 2]], 300, 160);
    PTH.order(u, 300, 300);
    return PTH.run(u, 60, PTH.near(300, 300, 30));
  }),
  // a group crossing a rock field
  rocks: String(() => {
    PTH.reset(11); const R = mulberry32(5);
    for (let y = 250; y <= 370; y += 24) for (let x = 40; x <= WW - 40; x += 26) if (R() < .78) PTH.rock(x + (R() - .5) * 10, y + (R() - .5) * 8, 6 + R() * 4);
    PTH.blk();
    const u = PTH.units([['marine', 14], ['sniper', 2], ['mech', 2], ['medic', 2]], 270, 190);
    PTH.order(u, 270, 440);
    return PTH.run(u, 50, PTH.near(270, 440, 32));
  }),
  // two squads squeezing through the same narrow gap in a rock ridge from both sides at once
  ridge: String(() => {
    PTH.reset(11);
    for (let x = 12; x < WW - 8; x += 14) if (Math.abs(x - 272) > 14) PTH.rock(x, 300, 8);
    PTH.blk();
    const a = PTH.units([['marine', 10], ['mech', 1]], 230, 240), b = PTH.units([['marine', 8], ['flamer', 2], ['medic', 2]], 310, 350);
    PTH.order(a, 300, 360); PTH.order(b, 230, 240);
    const all = a.concat(b), ga = PTH.near(300, 360, 32), gb = PTH.near(230, 240, 32);
    return PTH.run(all, 50, e => a.indexOf(e) >= 0 ? ga(e) : gb(e));
  }),
  // a brood swarm through the same kind of gap
  broodRidge: String(() => {
    PTH.reset(11);
    for (let x = 12; x < WW - 8; x += 14) if (Math.abs(x - 272) > 14) PTH.rock(x, 300, 8);
    PTH.blk();
    const u = PTH.units([['skitter', 16], ['spitter', 4], ['brute', 2]], 200, 230, 6);
    PTH.order(u, 330, 370, 'move');
    return PTH.run(u, 50, PTH.near(330, 370, 36));
  }),
  // VERTX walk into the middle of the hive (heart, sacs, pool, burrows)
  hive: String(() => {
    PTH.reset(11); const hx = 270, hy = 560;
    const h = PTH.bld('heart', hx, hy);
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; PTH.bld(k === 3 ? 'pool' : k === 5 ? 'burrow' : 'sac', hx + Math.cos(a) * 30, hy + Math.sin(a) * 26) }
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + .3; PTH.rock(hx + Math.cos(a) * 62, hy + Math.sin(a) * 54, 7) }
    PTH.blk();
    const u = PTH.units([['marine', 12], ['flamer', 2], ['mech', 2]], 270, 400);
    PTH.order(u, hx, hy);
    return PTH.run(u, 45, PTH.near(hx, hy, 40));
  }),
  // VERTX walk into their own fenced base through its gates
  vxBase: String(() => {
    PTH.reset(11);
    PTH.wall(200, 500, 336, 500, [8]); PTH.wall(200, 600, 336, 600); PTH.wall(200, 508, 200, 592); PTH.wall(336, 508, 336, 592, [5]);
    const u = PTH.units([['marine', 10], ['mech', 2], ['engineer', 2]], 120, 420);
    PTH.order(u, 268, 550);
    return PTH.run(u, 50, PTH.inBox(200, 500, 336, 600));
  }),
  // a brood swarm attack-moves into a fenced VERTX box (gates are closed for the brood): it has to break in
  broodBox: String(() => {
    PTH.reset(11);
    PTH.wall(200, 500, 336, 500, [8]); PTH.wall(200, 600, 336, 600); PTH.wall(200, 508, 200, 592); PTH.wall(336, 508, 336, 592, [5]);
    const u = PTH.units([['skitter', 16], ['brute', 4], ['spitter', 4]], 268, 380, 6);
    PTH.order(u, 268, 550, 'amove');
    const r = PTH.run(u, 60, PTH.inBox(200, 500, 336, 600)); r.wallsLeft = countType('fence', 1) + countType('gate', 1); return r;
  }),
  // a brood swarm ordered behind a long fence line whose open end is far away
  broodLine: String(() => {
    PTH.reset(11);
    PTH.wall(4, 300, WW - 48, 300);
    const u = PTH.units([['skitter', 14], ['brute', 2], ['spitter', 4]], 120, 220, 6);
    PTH.order(u, 120, 400, 'amove');
    const r = PTH.run(u, 60, PTH.near(120, 400, 40)); r.wallsLeft = countType('fence', 1); return r;
  }),
  // brood attack a turret behind a fence (cmdAttack on a target they cannot reach)
  broodTurret: String(() => {
    PTH.reset(11);
    PTH.wall(200, 500, 336, 500); PTH.wall(200, 600, 336, 600); PTH.wall(200, 508, 200, 592); PTH.wall(336, 508, 336, 592, [5]);
    const t = PTH.bld('turret', 268, 550); t.s = Object.assign({}, t.s, { dmg: 0 });
    const u = PTH.units([['skitter', 10], ['brute', 2]], 268, 380, 6);
    PTH.attack(u, t);
    const r = PTH.run(u, 60, e => t.dead || dd(e.x, e.y, t.x, t.y) < 20 * 20); r.turretDead = t.dead ? 1 : 0; return r;
  }),
  // VERTX attack-move across an unbroken line of hive blisters (terra overgrow): they must shoot one open and walk through
  vxBlister: String(() => {
    PTH.reset(11); if (typeof terMakeBlister !== 'function') return { skipped: 'no terra' };
    const row = PTH.blisters(300);
    const u = PTH.units([['marine', 12], ['mech', 2]], 270, 200);
    PTH.order(u, 270, 400, 'amove');
    const r = PTH.run(u, 60, PTH.near(270, 400, 40)); r.blistersLeft = row.filter(o => o.ovg).length; return r;
  }),
  // the brood walks straight over the same line
  broodBlister: String(() => {
    PTH.reset(11); if (typeof terMakeBlister !== 'function') return { skipped: 'no terra' };
    const row = PTH.blisters(300);
    const u = PTH.units([['skitter', 12], ['brute', 2], ['spitter', 4]], 270, 220, 6);
    PTH.order(u, 270, 400, 'move');
    const r = PTH.run(u, 40, PTH.near(270, 400, 40)); r.blistersLeft = row.filter(o => o.ovg).length; return r;
  }),
  // group move to a spot right next to a rock cluster (formation slots must not land inside rocks)
  rockSlot: String(() => {
    PTH.reset(11);
    PTH.rock(270, 300, 12); PTH.rock(250, 316, 9); PTH.rock(292, 314, 9); PTH.rock(270, 330, 8); PTH.blk();
    const u = PTH.units([['marine', 16], ['mech', 2]], 270, 160);
    PTH.order(u, 270, 318);
    return PTH.run(u, 40, PTH.near(270, 318, 40));
  }),
};

(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(400);
  await p.evaluate(src => XBT.run(src), LIB);
  const names = want[0] === 'all' ? Object.keys(SC) : want[0] === 'none' ? [] : want, out = {};
  for (const nm of names) {
    const t0 = Date.now(); const r = await p.evaluate(src => XBT.run(src), SC[nm]); r.real = +((Date.now() - t0) / 1000).toFixed(1); out[nm] = r;
    console.log(nm.padEnd(12), JSON.stringify(r));
    // screenshots: run the scenario again and stop it at 35% / 70% of its time (units on their way), camera on the group
    if (shots) for (const f of [.35, .7]) {
      await p.evaluate(([src, f]) => { XBT.run(String((f) => { PTH.run1 = PTH.run1 || PTH.run; PTH.run = (list, sec) => { for (let i = 0; i < sec * f * 30; i++) update(1 / 30); PTH.L = list; return {} } }), [f]); XBT.run(src) }, [SC[nm], f]);
      await p.evaluate(() => XBT.run(String(() => { const L = PTH.L.filter(e => !e.dead); let x = 0, y = 0; for (const e of L) { x += e.x; y += e.y } PTH.run = PTH.run1; PTH.cam(L.length ? x / L.length : WW / 2, L.length ? y / L.length : WH / 2, 2.5) })));
      await p.waitForTimeout(150); await p.screenshot({ path: ROOT + '/test/shots/path_' + nm + '_' + Math.round(f * 100) + '.png' });
    }
  }
  // ---- AI vs AI: no ground unit should stand still for 10 s with an unfinished move order ----
  for (const s of aiSeeds) {
    const t0 = Date.now();
    await p.evaluate(s => XBT.startH(1, s, 2), s);
    const r = await p.evaluate(([mins]) => XBT.run(String((mins) => {
      const dt = 1 / 30, anc = new Map(), stuck = new Map(), last = new Map(); let t = 0, worst = 0, pathMs = 0, ticks = 0, fail = 0, done = 0; const failL = []; const t0 = performance.now();
      const moving = e => { if (e.dead || e.d.bld || e.sp || e.hid || e.d.fly || e.asc || e.bur || e.type === 'egg' || e.type === 'cocoon' || e.type === 'ucocoon' || e.type === 'dropship') return 0;
        if (e.stun > 0) return 0;
        if (e.type === 'drone' || e.type === 'larva') return 0;
        if (e.type === 'royal' || e.type === 'queen') return 0;
        const tg = e.tgt; if (tg && !tg.dead && Math.sqrt(dd(e.x, e.y, tg.x, tg.y)) <= (e.s.rng || 0) + e.r + tg.r + 4) return 0;
        if (e.type === 'engineer' && e.site && !e.site.dead && dd(e.x, e.y, e.site.x, e.site.y) < (e.site.r + e.r + 6) ** 2) return 0;
        if (e.type === 'medic' && e.tgt) return 0;
        if (e.ord === 'move' || e.ord === 'amove' || e.ord === 'attack') return dd(e.x, e.y, e.tx, e.ty) > 14 * 14 ? 1 : 0;
        return 0 };
      for (let i = 0; i < mins * 60 / dt && !G.over; i++) {
        update(dt); t += dt; ticks++;
        if (i % 15) continue;
        for (const e of ENTS) {
          // an order that ended (unit idle) far from where it was sent = the unit gave up
          if (!e.dead && !e.d.bld && !e.sp && !e.d.fly && e.t !== undefined) { const L = last.get(e.id);
            if (L && (L[0] === 'move' || L[0] === 'amove') && e.ord === 'idle' && e.type !== 'royal' && e.type !== 'queen') { done++; if (dd(e.x, e.y, L[1], L[2]) > 40 * 40) { fail++; if (failL.length < 8) failL.push({ type: e.type, x: Math.round(e.x), y: Math.round(e.y), tx: Math.round(L[1]), ty: Math.round(L[2]), clock: Math.round(G.t) }) } }
            last.set(e.id, [e.ord, e.tx, e.ty]) }
          if (!moving(e)) { anc.delete(e.id); continue }
          let a = anc.get(e.id); if (!a || dd(e.x, e.y, a[0], a[1]) > 9) { anc.set(e.id, [e.x, e.y, t]); continue }
          const s = t - a[2]; if (s >= 10) { const o = stuck.get(e.id); if (!o || o.s < s) stuck.set(e.id, { type: e.type, t: e.t, s: +s.toFixed(1), x: Math.round(e.x), y: Math.round(e.y), ord: e.ord, tx: Math.round(e.tx), ty: Math.round(e.ty), clock: Math.round(G.t), st: e.st, stk: +(+e.stk || 0).toFixed(1), pend: e.pend, path: e.path ? e.path.map(Math.round).join('/') + '@' + e.pi : '-', tgt: e.tgt ? e.tgt.type + '@' + Math.round(e.tgt.x) + ',' + Math.round(e.tgt.y) : '' }); worst = Math.max(worst, s) }
        }
      }
      const ms = (performance.now() - t0) / ticks;
      return { clock: Math.round(G.t), over: G.over, won: G.won, units: ENTS.filter(e => !e.dead && !e.d.bld).length, orders: done, gaveUp: fail, gaveUpL: failL, stuck10: stuck.size, worst: +worst.toFixed(1), msPerTick: +ms.toFixed(3), list: [...stuck.values()].slice(0, 12) };
    }), [mins]), [aiMin]);
    r.real = +((Date.now() - t0) / 1000).toFixed(1);
    console.log('ai seed', s, JSON.stringify(r));
  }
  console.log('errors:', errs.slice(0, 5).join('\n') || 'none');
  await b.close();
})();
