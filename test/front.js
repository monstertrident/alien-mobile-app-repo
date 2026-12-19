// Battle front (07v_front.js): world tiers, armor, regeneration, capacity, the instant build planner, settle and fortify,
// the meteor invasion, Dreadcrown rolls, saves, and quick play staying unchanged. Screenshots go to test/shots/front_*.png.
// Run: node test/front.js   (exit code 1 when a check fails)
const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium } = require('playwright');
let fails = 0, n = 0;
function ok(c, msg, extra) { n++; if (!c) { fails++; console.log('FAIL', msg, extra === undefined ? '' : JSON.stringify(extra)) } else console.log('ok  ', msg) }
const near = (a, b, e) => Math.abs(a - b) <= (e || 0.01) * Math.max(1, Math.abs(b));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()) });
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(500);
  const R = (src) => p.evaluate((s) => XBT.run(s), src);

  // ---------- quick play unchanged ----------
  {
    const s = await p.evaluate(() => { XBT.start(1, 1234, 0); return XBT.run("()=>({fr:G.fr===undefined,k:FRM.k.slice(),cap:supCap(),hcap:hCap(),sk:EFF.skitter.hp,mar:EFF.marine.hp,spd:EFF.skitter.spd,keys:BKEYS.KeyN||''})") });
    ok(s.fr && s.k[0] === 1 && s.k[1] === 1, 'quick play: no front state, neutral tiers', s);
    ok(s.cap === 12 && s.hcap === 20 && s.sk === 36 && s.mar === 46 && s.spd === 34, 'quick play: stats and caps are the plain ones', s);
    const s2 = await p.evaluate(() => { XBT.start(1, 1234, 1); XBT.sim(120); return XBT.state() });
    ok(!s2.over && s2.lv >= 1 && s2.ents > 5, 'quick play: brood bot plays 2 minutes', { t: s2.t, ents: s2.ents });
    const s3 = await p.evaluate(() => { XBT.startH(1, 77, 1); XBT.sim(90); return XBT.hstate() });
    ok(s3.vxOn === 1 && s3.cap >= 20, 'quick play: VERTX match runs', { cap: s3.cap, hq: s3.hq });
  }

  // ---------- tier numbers on real units ----------
  const K = { g: 1, o: 1.1, r: 1.15, b: 1.25 }, CAP = { g: 0, o: 0, r: 25, b: 50 };
  for (const t of ['g', 'o', 'r', 'b']) {
    const s = await p.evaluate((t) => { XBT.start(1, 50, 0, { front: { hold: 0, tier: t, tmin: 0 } }); return XBT.run(`()=>{const sk=spawn('skitter',100,100),tw=spawn('tower',120,100);
      return {sk:sk.mhp,skd:sk.s.dmg,tw:tw.s.dmg,twh:tw.mhp,heart:G.heart.mhp,q:G.queen.mhp,royal:ENTS.find(e=>e.type==='royal').mhp,cap:supCap(),spd:sk.s.spd,mar:EFF.marine.hp}}`) }, t);
    ok(near(s.sk, 36 * K[t]) && near(s.skd, 5 * K[t]) && near(s.tw, 9 * K[t]) && near(s.twh, 320 * K[t]), 'tier ' + t + ' brood: new units and buildings x' + K[t], s);
    ok(near(s.heart, 1500 * K[t]) && near(s.q, 180 * K[t]) && near(s.royal, 750 * K[t]), 'tier ' + t + ' brood: units already standing lifted', s);
    ok(s.cap === 12 + CAP[t] && near(s.spd, 34 * (t === 'b' ? 1.2 : 1)) && s.mar === 46, 'tier ' + t + ' brood: capacity, speed; VERTX untouched', s);
    const v = await p.evaluate((t) => { XBT.startH(1, 51, 0, { front: { hold: 1, tier: t, tmin: 0, inv: 'drop' } }); return XBT.run(`()=>{const m=spawn('marine',100,100),tu=spawn('turret',140,100);
      return {m:m.mhp,md:m.s.dmg,tu:tu.mhp,tud:tu.s.dmg,cap:hCap(),sk:EFF.skitter.hp,ms:G.ms?G.ms.mhp:0}}`) }, t);
    ok(near(v.m, 46 * K[t]) && near(v.md, 6 * K[t]) && near(v.tu, 290 * K[t]) && near(v.tud, 7 * K[t]), 'tier ' + t + ' VERTX: troops and turrets x' + K[t], v);
    ok(v.cap === 20 + CAP[t] && v.sk === 36, 'tier ' + t + ' VERTX: troop limit +' + CAP[t] + ', brood untouched', v);
  }

  // ---------- BLACK VERTX armor: absorbs first, reflects (melee and ranged), never heals ----------
  {
    const a = await p.evaluate(() => { XBT.startH(1, 52, 0, { front: { hold: 1, tier: 'b', tmin: 0, inv: 'drop' } }); return XBT.run(`()=>{
      const m=spawn('marine',300,300),s=spawn('brute',310,300),sp=spawn('spitter',330,300);const mh=m.mhp,bh=s.hp,sph=sp.hp;
      hurt(m,10,s);const r1={arm:m.arm,armM:m.armM,hp:m.hp,mh:mh,bh:bh-s.hp};
      hurt(m,3,sp);const r2={arm:m.arm,sp:sph-sp.hp,hp:m.hp};
      hurt(m,500,s,1);const r3={arm:m.arm,dead:m.dead,brute:bh-s.hp};
      const m2=spawn('marine',200,200);m2.hp=10;const q=spawn('skitter',205,200);hurt(m2,5,q);const a0=m2.arm;m2.hp=m2.mhp*.5;
      return {r1,r2,r3,a0,m2arm:m2.arm,m2M:m2.armM,bar:typeof frontBars}}`) });
    const armM = Math.round(46 * 1.25 * 0.25);
    ok(a.r1.armM === armM && a.r1.arm === armM - 10 && a.r1.hp === a.r1.mh, 'armor: 25% of max health, absorbs before health', a.r1);
    ok(a.r1.bh > 0, 'armor: reflects absorbed damage at a melee attacker', a.r1);
    ok(a.r2.sp === 3 && a.r2.arm === armM - 13, 'armor: reflects at a ranged attacker too', a.r2);
    ok(a.r3.arm === 0 && a.r3.dead === 1, 'armor: breaks, then health takes the rest', a.r3);
    ok(a.m2arm === a.a0, 'armor: never heals', a);
  }

  // ---------- BLACK brood regeneration and speed ----------
  {
    const r = await p.evaluate(() => { XBT.start(1, 53, 0, { front: { hold: 0, tier: 'b', tmin: 0 } }); return XBT.run(`()=>{G.vxHold=1;
      const s=spawn('skitter',40,WH-40);s.hp=10;const h=G.heart;h.hp=h.mhp-300;const h0=h.hp;const sp=spdOf(s);
      for(let i=0;i<60;i++)update(1/30);return {sk:s.hp,heart:h.hp-h0,sp:sp,cr:onCreep(s.x,s.y)}}`) });
    ok(!r.cr && r.sk > 10.6 && r.sk < 11.6, 'black brood: base regen off the creep (~.5/s)', r);
    ok(r.heart > 3 * 2 * 1.3, 'black brood: heart regen +50%', r);
    ok(near(r.sp, 34 * 1.2), 'black brood: +20% speed', r);
    const g = await p.evaluate(() => { XBT.start(1, 53, 0, { front: { hold: 0, tier: 'r', tmin: 0 } }); return XBT.run(`()=>{G.vxHold=1;const s=spawn('skitter',40,WH-40);s.hp=10;for(let i=0;i<60;i++)update(1/30);return {sk:s.hp}}`) });
    ok(g.sk === 10, 'red brood: no extra regen', g);
  }

  // ---------- the planner: budgets per tier ----------
  const plan = [];
  for (const m of [0, 2.5, 8.5, 25]) {
    // seeded: the planner picks castes at random; the same plan every run
    const r = await p.evaluate((m) => { XBT.run(String(() => { Math.random = mulberry32(2121) })); XBT.start(1, 21, 0, { front: { hold: 0, tier: m >= 25 ? 'b' : m >= 8 ? 'r' : m > 0 ? 'o' : 'g', tmin: 0 } }); return XBT.run(`()=>{G.vxHold=1;const b0=G.bio;frontAutoBuild(0,${m},.1);let v=0,bad=0;
      for(const e of ENTS){if(e.dead||e.t!==0)continue;v+=(e.d.cost||0);if(e.d.bld&&e.type!=='heart'&&e.type!=='pit'&&e.y<WH&&!onCreep(e.x,e.y))bad++}
      return {v:v,lv:G.lv,bio:G.bio,sup:supUsed(),cap:supCap(),tw:countType('tower',0),dr:countType('drone',0),bad:bad,bud:frBudget(0,${m},0).bio+b0,ug:typeof ugOn==='function'&&ugOn()?UG.nd:0,army:ENTS.filter(e=>!e.dead&&e.t===0&&!e.d.bld&&['skitter','spitter','brute','borer','reaver','lancer'].includes(e.type)).length,asup:ENTS.filter(e=>!e.dead&&e.t===0&&!e.d.bld&&['skitter','spitter','brute','borer','reaver','lancer'].includes(e.type)).reduce((a,e)=>a+(e.d.sup||0),0)}}`) }, m);
    const v = await p.evaluate((m) => { XBT.run(String(() => { Math.random = mulberry32(2122) })); XBT.startH(1, 21, 0, { front: { hold: 1, tier: m >= 25 ? 'b' : m >= 8 ? 'r' : m > 0 ? 'o' : 'g', tmin: 0 } }); return XBT.run(`()=>{frontAutoBuild(1,${m},.1);let v=0,bad=0;
      for(const e of ENTS){if(e.dead||e.t!==1||e.sp)continue;v+=e.d.bld?((HBLD[e.type]||{}).cost||0):(HCOST[e.type]||0);if(e.d.bld&&onCreep(e.x,e.y))bad++}
      return {v:v,tech:G.h.tech,cr:G.h.cr,pop:hPop(),cap:hCap(),hq:countType('hq',1),tu:countType('turret',1),bad:bad,bud:frBudget(1,${m},0).cr}}`) }, m);
    plan.push({ m, r, v });
    ok(r.sup <= r.cap && r.bad === 0 && r.tw <= 16 && r.dr <= 22, 'planner brood ' + m + ' min: supply, creep, caps', r);
    ok(v.pop <= v.cap && v.bad === 0 && v.hq <= 3, 'planner VERTX ' + m + ' min: troop limit, posts', v);
    // the army by its supply, not its head count: the caste mix (a brute takes 3 times the supply of a skitter) moves the count by +-3
    if (m >= 8) ok(r.ug >= 9 && r.asup >= 17 && r.army >= 6, 'planner brood ' + m + ' min: founds and digs the underhive and still builds an army (' + r.army + ' broods, ' + r.asup + ' supply)', r);
    if (m > 0) {
      ok(r.bio <= r.bud * 0.35 || r.sup >= r.cap - 3, 'planner brood ' + m + ' min spends its budget (or fills supply)', r);
      ok(v.cr <= v.bud * 0.35 || v.pop >= v.cap - 2, 'planner VERTX ' + m + ' min spends its budget (or fills the troop limit)', v);
    }
  }
  for (let i = 1; i < plan.length; i++) {
    ok(plan[i].r.v > plan[i - 1].r.v && plan[i].v.v > plan[i - 1].v.v, 'planner grows with the minutes (' + plan[i - 1].m + ' -> ' + plan[i].m + ')', { b: [plan[i - 1].r.v, plan[i].r.v], v: [plan[i - 1].v.v, plan[i].v.v] });
  }
  ok(plan[3].r.lv >= 6 && plan[3].v.tech >= 4 && plan[2].v.hq >= 1 && plan[2].v.tu >= 2, 'planner: queen level and ship level follow the budget', { lv: plan[3].r.lv, tech: plan[3].v.tech });

  // ---------- SETTLE: brood, instant everything, AUTO, COMPLETE snapshot ----------
  {
    const s = await p.evaluate(() => { XBT.start(1, 60, 0, { front: { mode: 'settle', settle: { team: 0, min: 5 } } }); return XBT.run(`()=>{
      frontFrame(1/60);const o={ph:G.fr.ph,tp:G.tp,bio:Math.floor(G.bio),lv:G.lv,vx:ENTS.filter(e=>e.t===1&&!e.sp).length};
      layEgg();const eggs=countType('egg',0);frontFrame(1/60);o.eggs=eggs;o.larva=countType('larva',0);o.egg2=countType('egg',0);
      const l=ENTS.find(e=>e.type==='larva');morphLarva(l,'skitter',true);o.coc=countType('cocoon',0);frontFrame(1/60);o.sk=countType('skitter',0);o.coc2=countType('cocoon',0);
      const sp=findBuildSpot('sac',G.heart.x+30,G.heart.y);const ok=startBuild('sac',sp[0],sp[1]);frontFrame(1/60);const sac=ENTS.find(e=>e.type==='sac');o.sac=sac?sac.prog:-1;o.sacCr=sac?sac.cr:-1;
      o.held=frontHold();doAct('frauto');o.after=Math.floor(G.bio);o.tw=countType('tower',0);o.btn=XBT.btns().filter(b=>b.act==='frauto'||b.act==='frok').length;
      const snap=frontSettleDone();o.snap=snap;o.over=G.over;o.last=FRLAST===snap;return o}`) });
    ok(s.ph === 'settle' && s.tp === 1 && s.vx === 0 && s.bio >= 1200, 'settle brood: frozen phase with the budget', s);
    ok(s.eggs >= 1 && s.larva >= 1 && s.egg2 === 0, 'settle brood: eggs hatch at once', s);
    ok(s.coc === 1 && s.sk >= 1 && s.coc2 === 0, 'settle brood: cocoons hatch at once', s);
    ok(s.sac === 1 && s.sacCr === 26, 'settle brood: buildings finish at once with full creep', s);
    ok(s.held && s.after < 60 && s.tw >= 2, 'settle brood: AUTO spends the rest', s);
    ok(s.snap && s.snap.s === 0 && s.snap.b.some(x => x[0] === 'sac') && s.snap.u.skitter >= 1 && s.snap.lv >= 2 && s.snap.min === 5 && s.over === 1 && s.last, 'settle brood: COMPLETE hands over the snapshot', s.snap);
  }
  {
    const s = await p.evaluate(() => { XBT.startH(1, 61, 0, { front: { mode: 'settle', settle: { team: 1, min: 4 }, survey: 1 } }); return XBT.run(`()=>{
      frontFrame(1/60);const o={ph:G.fr.ph,cr:Math.floor(G.h.cr),brood:ENTS.filter(e=>e.t===0).length,heart:G.heart,sq:ENTS.filter(e=>e.t===1&&!e.sp&&!e.d.bld).length,zones:G.h.zones.length};
      const z=G.h.zones[0],eng=ENTS.filter(e=>e.type==='engineer');const site=vxBuildAt('hq',z.x,z.y,eng);o.site=!!site;frontFrame(1/60);o.hq=site?site.prog:-1;
      vxBuy('marine');vxBuy('marine');vxBuy('raider');const lz=G.h.lz;o.launch=vxLaunch(lz.x,lz.y-30);frontFrame(1/60);o.ds=countType('dropship',1);o.mar=countType('marine',1);o.sn=countType('raider',1);
      const tsp=hFindSpot('turret',site.x+30,site.y);const t=vxBuildAt('turret',tsp[0],tsp[1],eng);frontFrame(1/60);o.tu=t?t.prog:-1;
      const zz=vxClearStart(ENTS.filter(e=>e.type==='marine'),site.x+120,site.y);frontFrame(1/60);o.zone=zz?zz.p:-1;
      frOk();o.conf=!!UI.conf;if(UI.conf)UI.conf.yes();UI.conf=null;o.snap=FRLAST;return o}`) });
    ok(s.ph === 'settle' && s.brood === 0 && !s.heart && s.sq === 8 && s.zones === 1 && s.cr === Math.round(170 * 4 * 1.2), 'settle VERTX: brood gone, squad on cleared ground, budget with survey bonus', s);
    ok(s.site && s.hq === 1 && s.tu === 1, 'settle VERTX: command post and turret built at once', s);
    ok(s.launch && s.ds === 0 && s.mar >= 7 && s.sn === 1, 'settle VERTX: troops land at once', s);
    ok(s.zone === 1, 'settle VERTX: ground clears at once', s);
    ok(s.conf && s.snap && s.snap.s === 1 && s.snap.b.some(x => x[0] === 'hq') && s.snap.tech === 1 && s.snap.cr > 0, 'settle VERTX: COMPLETE asks when credits are left, then snapshots', s.snap);
  }

  // ---------- FORTIFY ----------
  {
    const f = await p.evaluate(() => { XBT.start(1, 62, 0, { front: { hold: 0, tier: 'r', tmin: 8.5 } }); return XBT.run(`()=>{
      frontFrame(1/60);const o={ph:G.fr.ph,tp:G.tp,bio:Math.floor(G.bio),vxT:G.vxT,lv:G.lv};doAct('tpause');o.tp2=G.tp;
      for(let i=0;i<30;i++)update(1/30);o.vxT2=G.vxT;frontFortDone(1);o.ph2=G.fr.ph;o.tp3=G.tp;o.bio2=Math.floor(G.bio);o.tw=countType('tower',0);o.army=ENTS.filter(e=>e.t===0&&!e.d.bld&&['skitter','spitter','brute','borer'].includes(e.type)).length;return o}`) });
    ok(f.ph === 'fort' && f.tp === 1 && f.tp2 === 1 && f.bio >= 2000, 'fortify brood: the player holder gets the banked budget in a frozen phase', f);
    ok(f.ph2 === '' && f.tp3 === 0 && f.bio2 < f.bio * 0.25 && f.tw >= 3 && f.army >= 5, 'fortify brood: SKIP lets the planner build, then the battle runs', f);
    const v = await p.evaluate(() => { XBT.startH(1, 63, 0, { front: { hold: 1, tier: 'o', tmin: 6, src: 'g' } }); return XBT.run(`()=>{
      frontFrame(1/60);const o={ph:G.fr.ph,cr:Math.floor(G.h.cr),met:G.fr.met.ph,t:G.fr.met.t};for(let i=0;i<300;i++)update(1/30);o.t2=G.fr.met.t;o.over=G.over;
      const sp=hFindSpot('turret',G.h.lz.x,G.h.lz.y,1);o.pod=!!sp;frontFortDone(0);o.ph2=G.fr.ph;o.cr2=Math.floor(G.h.cr);return o}`) });
    ok(v.ph === 'fort' && v.met === 'warn' && v.t2 === v.t && v.over === 0, 'fortify VERTX: meteors wait while fortifying', v);
    ok(v.ph2 === '' && v.cr2 >= v.cr, 'fortify VERTX: START keeps what was not spent', v);
  }

  // ---------- METEOR INVASION ----------
  {
    const m = await p.evaluate(() => { XBT.startH(1, 64, 0, { front: { hold: 1, tier: 'g', tmin: 0, src: 'o' } }); return XBT.run(`()=>{
      frontAutoBuild(1,6,0);G.hvd=0;// an EASY hive aims only its seed (PLANETFALL): the war meteors land by it, as before
      const o={brood:ENTS.filter(e=>e.t===0&&!e.dead).length,met:G.fr.met.ph,n:G.fr.met.list.length,plan:G.fr.met.list.filter(x=>!x.big).reduce((a,x)=>a+x.u.length,0),vxOn:G.vxOn,ms:!!G.ms,hx0:MAP.hx};
      for(let i=0;i<30*29;i++)update(1/30);o.over=G.over;o.ph1=G.fr.met.ph;
      for(let i=0;i<30*2;i++)update(1/30);o.ph2=G.fr.met.ph;const big=G.fr.met.list.find(x=>x.big);o.aim=big&&big.x>0;
      // a marine and a turret right under the big meteor
      const mar=spawn('marine',big.x+12,big.y),tu=spawn('turret',big.x+30,big.y);o.tuh=tu.hp;
      o.inside=0;for(const x of G.fr.met.list)for(const e of ENTS)if(!e.dead&&e.d.bld&&e!==tu&&dd(x.x,x.y,e.x,e.y)<e.r*e.r)o.inside++;
      o.edge=G.fr.met.list.every(x=>x.x>=40&&x.y>=40&&x.x<=WW-40&&x.y<=WH-40);
      for(let i=0;i<30*8&&G.fr.met.ph!=='done';i++)update(1/30);
      o.ph3=G.fr.met.ph;o.marDead=mar.dead;o.tuh2=tu.dead?0:tu.hp;const h=G.heart;o.heart=!!h&&!h.dead;o.hx=h?Math.round(h.x):0;o.bx=big.x;o.cr0=h?h.cr:-1;
      o.queen=!!G.queen&&!G.queen.dead;o.royal=countType('royal',0);o.dr=countType('drone',0);o.units=ENTS.filter(e=>!e.dead&&e.t===0&&!e.d.bld&&!['queen','royal','drone'].includes(e.type)).length;
      o.craters=G.fr.cr.length;o.mapH=MAP.hx===o.hx;o.lv=G.lv;for(let i=0;i<60;i++)update(1/30);o.cr1=h?h.cr:-1;return o}`) });
    ok(m.brood === 0 && m.met === 'warn' && m.n === 4 && m.vxOn === 1 && m.ms, 'meteors: the brood waits in 3+1 meteors, VERTX and its fleet hold the world', m);
    ok(m.over === 0 && m.ph1 === 'warn' && m.ph2 === 'fall' && m.aim, 'meteors: ~30 s warning, no defeat while in transit, then the fall', m);
    ok(m.inside === 0 && m.edge, 'meteors: never inside buildings or at the edge', m);
    ok(m.ph3 === 'done' && m.heart && m.hx === m.bx && m.queen && m.royal === 2 && m.dr === 3 && m.plan >= 9 && m.plan <= 12 && m.units >= m.plan - 4 && m.units <= m.plan, 'meteors: the big one seeds heart, queen, royals, drones; small ones carry 3-4 units each (a few may fall to the defence)', m);
    ok(m.marDead && m.tuh2 < m.tuh, 'meteors: the big blast hits VERTX units and buildings', m);
    ok(m.cr0 >= 0 && m.cr0 < 48 && m.cr1 > m.cr0, 'meteors: the heart roots (creep grows from nothing)', m);
    ok(m.craters === 4 && m.mapH && m.lv === 3, 'meteors: craters, hive spot moved, queen at the source world level', m);
    // a lost mothership still ends the battle while the brood is in its meteors; the O-187 lore brief stays off
    const k = await p.evaluate(() => { XBT.startH(1, 66, 0, { front: { hold: 1, tier: 'g', tmin: 0, src: 'g' } }); return XBT.run(`()=>{
      const o={brief:G.h.brief,held:frontHold()};update(1/30);o.over0=G.over;G.msDead=1;update(1/30);o.over=G.over;o.won=G.won;o.pt=G.pt;return o}`) });
    ok(k.brief === 4 && k.held && k.over0 === 0 && k.over === 1 && k.won === (k.pt === 0 ? 1 : 0), 'meteors: no lore brief; a lost mothership ends it even in transit', k);
  }

  // ---------- Dreadcrown and rolls ----------
  {
    const d = await p.evaluate(() => XBT.run(`()=>{const rnd=Math.random;Math.random=()=>0.005;
      try{XBT.start(1,65,0,{front:{hold:0,tier:'b',tmin:0,home:1,elite:{0:true,1:true}}})}finally{Math.random=rnd}
      return {roll:G.fr.roll,royal:countType('royal',0),home:G.fr.home,el:typeof eliteSetup==='function'?(G.el?{s0:G.el.s0|0,s1:G.el.s1|0}:{}):null}}`));
    ok(d.roll.disc === 1 && d.roll.roy === 4 && d.royal === 4, 'rolls: commander discount and a 4th royal on a 1% roll', d);
    ok(d.home === 1 && d.el && d.el.s0 >= 1 && !d.el.s1, 'Dreadcrown: eliteSetup(holder) runs on the home world (the Empress side only)', d);
    const d2 = await p.evaluate(() => XBT.run(`()=>{const rnd=Math.random;Math.random=()=>0.9;try{XBT.start(1,66,0,{front:{hold:0,tier:'g',tmin:0,elite:{0:true,1:true}}})}finally{Math.random=rnd}return {roll:G.fr.roll,royal:countType('royal',0)}}`));
    ok(d2.roll.disc === 0 && d2.roll.roy === 0 && d2.royal === 2, 'rolls: no bonus on a miss', d2);
    const r = await R("()=>{XBT.startH(1,67,0,{front:{hold:1,tier:'r',tmin:0,inv:'drop'}});G.msDead=1;return frontResult()}");
    ok(r.msLost === true && r.tier === 'r' && r.hold === 1, 'result: mothership lost is reported', r);
  }

  // ---------- save and load keep the front ----------
  {
    const s = await p.evaluate(() => { XBT.startH(1, 68, 0, { front: { hold: 1, tier: 'b', tmin: 0, src: 'g' } }); return XBT.run(`()=>{
      for(let i=0;i<30*33;i++)update(1/30);const m=ENTS.find(e=>e.type==='marine')||spawn('marine',200,200);hurt(m,3,null);
      const a={met:G.fr.met.ph,hx:MAP.hx,arm:m.arm,id:m.id,mar:EFF.marine.hp};const str=serialize();deserialize(str);const m2=ENTS.find(e=>e.id===a.id);
      return {a:a,b:{met:G.fr.met.ph,hx:MAP.hx,arm:m2?m2.arm:-1,mar:EFF.marine.hp,cap:hCap()}}}`) });
    ok(s.a.met === s.b.met && s.a.hx === s.b.hx && s.a.arm === s.b.arm && near(s.b.mar, s.a.mar) && s.b.cap === 70, 'save/load: tier, armor, meteors and the hive spot survive', s);
  }

  // ---------- saved bases keep their levels; the planner only adds the minutes the base does not hold yet ----------
  {
    // brood: a player holder fortifies 8 minutes (SKIP: the planner), the world is saved, then fought again at 10 minutes
    const b1 = await p.evaluate(() => { XBT.start(1, 81, 0, { front: { hold: 0, tier: 'r', tmin: 8 } }); return XBT.run(`()=>{
      frontFortDone(1);const s=cmpSnapBase(0);let army=0;for(const k in s.u)if(k!=='drone')army+=s.u[k];return {s:s,army:army}}`) });
    const b2 = await p.evaluate(s => { XBT.start(1, 81, 0, {}); return XBT.run(`(s)=>{const N={hold:0,tier:'r',tmin:10,base:s};
      const lv0=G.lv;frontPreBase(N);cmpRestore(0,s);frontMatchInit(N);const F=G.fr;let army=0;for(const e of ENTS)if(!e.dead&&e.t===0&&!e.d.bld&&!['queen','royal','drone','larva','egg'].includes(e.type))army++;
      const o={lv0:lv0,lv:G.lv,up:Object.assign({},G.up),mut:Object.assign({},G.mut),pm:F.pm,ph:F.ph,bud:F.st&&F.st.bud,want:frBudget(0,2,0),army:army,cap:supCap(),sup:supUsed()};
      const N2={hold:0,tier:'r',tmin:8,base:s};XBT.start(1,81,0,{});frontPreBase(N2);cmpRestore(0,s);frontMatchInit(N2);o.ph2=G.fr.ph;o.lv2=G.lv;return o}`, [s]) }, b1.s);
    const x = b1.s.x || {};
    ok(x.pm === 8 && x.lv >= 3 && x.up && x.xp > 0, 'saved base: the snapshot holds its levels and the 8 built minutes', x);
    ok(b2.lv0 === 1 && b2.lv >= x.lv && JSON.stringify(b2.up) === JSON.stringify(x.up) && JSON.stringify(b2.mut) === JSON.stringify(x.mut), 'saved base (brood): queen level, upgrades and mutations come back', { b2, x });
    ok(b2.pm === 8 && b2.ph === 'fort' && b2.bud && b2.bud.bio === b2.want.bio, 'saved base (brood): only the 2 new minutes are left to spend', b2);
    ok(b2.army >= b1.army - 1 && b2.sup <= b2.cap, 'saved base (brood): the army comes back within the supply cap', { a1: b1.army, b2 });
    ok(b2.ph2 === '' && b2.lv2 === x.lv, 'saved base (brood): nothing new to add when the world did not grow', b2);
    // VERTX: an AI holder is planned at 14 minutes, saved, then fought again at 14 minutes (no growth: nothing is bought twice)
    const v1 = await p.evaluate(() => { XBT.start(1, 83, 0, { front: { hold: 1, tier: 'r', tmin: 14, inv: 'drop' } }); return XBT.run(`()=>{
      const s=cmpSnapBase(1);let n=0;for(const k in s.u)n+=s.u[k];return {s:s,n:n,pop:hPop(),cap:hCap()}}`) });
    const v2 = await p.evaluate(s => { XBT.start(1, 83, 0, {}); return XBT.run(`(s)=>{const N={hold:1,tier:'r',tmin:14,base:s,inv:'drop'};
      const cnt=()=>{let n=0,b=0;for(const e of ENTS)if(!e.dead&&e.t===1&&!e.sp){if(e.d.bld)b++;else n++}return[n,b]};
      const t0=G.h.tech;frontPreBase(N);cmpRestore(1,s);const c0=cnt();frontMatchInit(N);const c1=cnt();
      const o={t0:t0,tech:G.h.tech,arm:Object.assign({},G.h.arm),pm:G.fr.pm,n0:c0[0],b0:c0[1],n:c1[0],bl:c1[1]};
      // the tier room is open while the base comes back: 40 marines at ship level 1 (20 room) on a RED world (+25)
      XBT.start(1,83,0,{});const N3={hold:1,tier:'r',tmin:0,inv:'drop',base:{s:1,b:[],u:{marine:40},x:{pm:0,tech:1,arm:{}}}};
      frontPreBase(N3);cmpRestore(1,N3.base);frontMatchInit(N3);o.mar=countType('marine',1);o.cap3=hCap();return o}`, [s]) }, v1.s);
    const vx = v1.s.x || {};
    ok(vx.pm === 14 && vx.tech >= 2 && vx.arm, 'saved base (VERTX): the snapshot holds ship level, armory and the built minutes', vx);
    ok(v2.t0 === 1 && v2.tech === vx.tech && JSON.stringify(v2.arm) === JSON.stringify(vx.arm), 'saved base (VERTX): ship level and armory come back', { v2, vx });
    ok(v2.pm === 14 && v1.n >= 10 && v2.n0 >= v1.n - 1 && v2.n === v2.n0 && v2.bl === v2.b0, 'saved base (VERTX): the troops come back, nothing is bought twice', { v1n: v1.n, v2 });
    ok(v2.mar === 40 && v2.cap3 === 45, 'saved base: the tier capacity is open while the base comes back', v2);
    // old saves: a base without levels still loads and the planner spends the full progress
    const o1 = await p.evaluate(s => { XBT.start(1, 83, 0, {}); return XBT.run(`(s)=>{const b={s:1,b:s.b,u:s.u};const N={hold:1,tier:'r',tmin:14,base:b,inv:'drop'};
      frontPreBase(N);cmpRestore(1,b);const cr=G.h.cr;frontMatchInit(N);return {pm:G.fr.pm,spent:cr+frBudget(1,14,0).cr-G.h.cr}}`, [s]) }, v1.s);
    ok(o1.pm === 0 && o1.spent > 1000, 'saved base without levels (old save): the full progress is planned', o1);
  }

  // ---------- screenshots: meteors, armor bars, settle (portrait and landscape) ----------
  for (const [w, h, tag] of [[390, 844, 'p'], [844, 390, 'l']]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250);
    await p.evaluate(() => { XBT.startH(1, 70, 0, { front: { hold: 1, tier: 'b', tmin: 10, src: 'b', home: 1 } }); XBT.run("()=>{frontFortDone(1)}") });
    await p.evaluate(() => XBT.run("()=>{for(let i=0;i<30*26.3;i++)update(1/30);const big=G.fr.met.list.find(x=>x.big);centerOn(big.x,big.y-40);for(const e of ENTS)if(e.t===1&&!e.d.bld&&!e.sp&&dd(e.x,e.y,big.x,big.y)<200*200)e.hurt=3}"));
    await p.waitForTimeout(300); await p.screenshot({ path: ROOT + '/test/shots/front_meteor_' + tag + '.png' });
    await p.evaluate(() => XBT.run("()=>{for(let i=0;i<30*7;i++)update(1/30);const h=G.heart;if(h)centerOn(h.x,h.y);ZM.z=ZM.z}"));
    await p.waitForTimeout(300); await p.screenshot({ path: ROOT + '/test/shots/front_impact_' + tag + '.png' });
    await p.evaluate(() => XBT.run("()=>{const hq=vxHQ();if(hq)centerOn(hq.x,hq.y);for(const e of ENTS)if(e.t===1&&!e.sp){e.hurt=3;if(!e.d.bld&&Math.random()<.5)hurt(e,8,null)}}"));
    await p.waitForTimeout(300); await p.screenshot({ path: ROOT + '/test/shots/front_armor_' + tag + '.png' });
    await p.evaluate(() => { XBT.start(1, 71, 0, { front: { mode: 'settle', settle: { team: 0, min: 6 } } }) });
    await p.waitForTimeout(400); await p.screenshot({ path: ROOT + '/test/shots/front_settle_' + tag + '.png' });
    const bt = await p.evaluate(() => XBT.btns().filter(b => b.act === 'frauto' || b.act === 'frok'));
    const vw = await p.evaluate(() => XBT.view());
    ok(bt.length === 2 && bt.every(b => b.x >= 0 && b.y >= 0 && b.x + b.w <= vw.W && b.y + b.h <= vw.H), 'settle buttons on screen (' + tag + ')', bt);
    await p.evaluate(() => { XBT.startH(1, 72, 0, { front: { mode: 'settle', settle: { team: 1, min: 6 } } }) });
    await p.waitForTimeout(400); await p.screenshot({ path: ROOT + '/test/shots/front_settlevx_' + tag + '.png' });
    await p.evaluate(() => { XBT.start(1, 73, 0, { front: { hold: 0, tier: 'r', tmin: 8.5, home: 1 } }) });
    await p.waitForTimeout(400); await p.screenshot({ path: ROOT + '/test/shots/front_fortify_' + tag + '.png' });
  }
  // the 320x568 phone: the settle buttons fit
  for (const [w, h] of [[320, 568], [568, 320]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250);
    await p.evaluate(() => { XBT.start(1, 74, 0, { front: { mode: 'settle', settle: { team: 0, min: 3 } } }) });
    await p.waitForTimeout(300);
    const bt = await p.evaluate(() => XBT.btns().filter(b => b.act === 'frauto' || b.act === 'frok'));
    const vw = await p.evaluate(() => XBT.view());
    ok(bt.length === 2 && bt.every(b => b.x >= 0 && b.y >= 0 && b.x + b.w <= vw.W && b.y + b.h <= vw.H), 'settle buttons fit ' + w + 'x' + h, bt);
    if (w === 320) await p.screenshot({ path: ROOT + '/test/shots/front_settle_320.png' });
  }
  // keys: N = AUTO, Enter = COMPLETE
  {
    await p.evaluate(() => { XBT.start(1, 75, 0, { front: { mode: 'settle', settle: { team: 0, min: 2 } } }) });
    await p.waitForTimeout(200);
    const go = () => R("()=>{if(SCR==='pause')SCR='';lastTs=0;return 1}");// a slow frame on a busy computer opens the pause menu
    await go(); await p.keyboard.press('KeyN'); await p.waitForTimeout(100); await go();
    const a = await R("()=>({bio:Math.floor(G.bio),ph:G.fr.ph})");
    await p.keyboard.press('Enter'); await p.waitForTimeout(100);
    const c = await R("()=>({ph:G.fr.ph,done:G.fr.done|0,mode:MODE})");
    ok(a.ph === 'settle' && a.bio < 60 && c.done === 1 && c.mode === 'title', 'keys: N runs AUTO, Enter completes', { a, c });
  }

  ok(errs.length === 0, 'no page errors', errs.slice(0, 5));
  console.log(n - fails + '/' + n + ' checks passed');
  await b.close(); process.exit(fails ? 1 : 0);
})();
