// ===================== 07e_hiveai: THE HIVE AI (owned by the hive AI agent) =====================
// hiveAI(dt) commands the brood whenever no person does: VERTX-player matches (from the first second of the head start,
// G.pre, before VERTX has arrived) and the AI-vs-AI test mode XBT.startH(d,seed,2). It thinks every DIFF[d].aiT s.
//
// SYMMETRY RULE: it plays like another human player. It acts only through the actions the brood buttons and keys call
// (brLayEgg / brSetAutoLay, brMorph, brStartUltra, brBuildAt with a drone like the build cursor, buyMut, buyUpg, brBuyUp,
// brUpgradePool, brAscendHeart, brOrderAscend / brOrderReturn, brRegrowHeart, scream, frenzy, cmpCall, the GATHER order
// and move / attack orders with the same effect as cmdMove / cmdAttack), with the same costs, cooldowns and limits. It
// never gets free units or biomass. It only knows what a brood player could know: what its units and buildings see right
// now (their sight radius), what it remembers from earlier sightings (memories go stale and are forgotten), the HUD (the
// VERTX IN countdown, the warnings and minimap pings a brood player gets: where VERTX landed, where a dropship comes down,
// where VERTX starts purging the rootmat, ground that was cleared, drop pods, orbital strike markers) and the SKY view of
// the orbit (mothership, aegis, warhawks up there). Command posts, fences, gates, turrets and troops must be scouted.
// Difficulty only changes how fast and how well it decides: DIFF[d].aiT (think interval) and HVQ (APM and quality).
// EXTREME plays at its own sharpest row of HVQ; on top of that comes the campaign (perks and reinforcements newMatch gives the brood).
//
// What it does (DESIGN 4 + 6):
//  - head start: a greedy economy while nobody knows the hive (drones, auto-lay, brood sacs ahead of supply, the gene
//    pool, gut pits at far fungus, burrows), then an army and spore towers before the VERTX IN countdown runs out.
//  - economy: drones per mined fungus node, more fields with gut pits as the near fungus runs dry, drones sent to the
//    new fields, auto-lay toggled so the clutch stays below the 10-egg overload, sacs before the supply cap, DNA spent on
//    GORGER drones first, then castes, genes and the royal line, and saved for the ascension when the queen gets there.
//  - defence: answers what attacks the hive (after a reaction delay), royals and towers guard the queen, the queen
//    screams at crowds, frenzies big fights, backs off when hurt and steps out of orbital strike markers. A dead heart is
//    regrown by the queen at a safe spot; a dead queen is reborn by the heart (the army holds the heart meanwhile).
//  - pressure on VERTX ground play: the army goes for the landing zone and every purge (clearing zone) it hears of, hunts
//    young command posts, engineers and outposts, and plants gut pits on cleared ground so no command post fits there.
//    Pushes have a cadence: gather at the rally point, push when clearly stronger, fall back when the push is lost.
//  - counters what it has SEEN: brutes and borers vs turrets / walls (borers dig under fences and gates), spitters vs
//    walkers and fliers, fewer swarmers vs flamers and arcs, swarmers vs snipers.
//  - supply plan: once the ascension path is near, ground castes stop at the supply ceiling minus a reserve for the super
//    broods (hvFlockRes), so the flock always has room; with the flock unlocked and supply full it trades its ground
//    army on VERTX targets. Larvae take no supply (a caste takes its supply when its larva morphs) and eggs wait for a
//    free larva slot, so auto-lay (AUTO mode) goes off before the clutch outgrows the free supply.
//  - late game: ascendant pool and heart once the queen allows, then skyreavers with void lancers behind them (2:1),
//    the ultra brood when affordable; the flock ascends to orbit when it is big enough for the fleet it sees in the SKY
//    view, is reinforced while it fights there and comes home to heal when it is losing.
//  - campaign REINFORCEMENTS (cmpCanCall/cmpCall): normal and hard hold the offer (G.rf[0].hold) and call when the hive
//    is attacked, a push starts, or the offer is about to run out; easy lets the default reaction call it.
//
// Public: hiveAI(dt); hvOwnsSpace() -> true while this AI runs the brood side (spAiTurn skips team 0 then);
//   hvIntel() -> plain summary of the AI state and what it knows (tests, debugging); HVQ (difficulty knobs).
// Test knob: G.hvd (0-3) makes hiveAI use that difficulty instead of G.diff.
// State: G.hv (plain data, saved with the match): think timer t, action points ap, memory iv {u: units, b: buildings,
//   z: zones, pg: pings}, army state st ('hold'|'push'|'back') with target tg and start power p0, threat thr, scout sc,
//   orbit state (flT, fp0), reserves res, last macro round mT. Entity fields: hvr (role: 's' scout; '' army), hvp/hvT on
//   building sites (last progress seen and when, to send a second drone to a stuck site).

// Difficulty knobs (decision quality, reaction and APM only - never resources or stats). EXTREME has its own, sharpest row.
// apm: actions per second; react: s before it answers a threat away from the heart; dpn: drones per mined fungus node;
// dmax: most drones; sacM: free supply it keeps (sac timing); eggT: larvae + eggs it keeps ready; pool: s into the match
// for the gene pool; pitAt: near fungus share left when it expands; tw: spore towers (+1 per 6 min); bur: burrows;
// counter: 0..1 how much it counters what it saw; micro: 0 none, 1 some, 2 full (queen, strikes, focus); scout: s between
// scouting runs; pushK: strength ratio it wants before a push; retK: fall back below this share of the push strength;
// minP: smallest army it pushes with; deny: 0 none, 1 hunts purges, 2 also plants gut pits on cleared ground; noise:
// misjudgement of enemy strength; orbP: flock strength (SKY view units) it wants before going up; gene: DNA diligence;
// att: s between macro rounds (tech, buildings, eggs, morphs, drones: how often the player looks at the hive); sacX: most
// brood sacs it remembers to build (its supply ceiling, see hvCapMax; 4 since v4, NORMAL 5 again: larvae no longer hold supply, so
// the room it used to lose to banked larvae is army now - one sac less keeps it about as strong as in v3); twX: most
// spore towers; rf: 1 holds the campaign reinforcement offer and calls it itself; arrive: 1 goes for the landing zone
// at once; first: s after VERTX arrives
// before its first push; pcd: s it regroups after a push; armyF: share of the army that pushes (the rest holds home);
// tAsc: s after VERTX arrives before it starts the ascension path (0: whenever the queen allows, even in the head start);
// planT: s after VERTX arrives from when it keeps supply free for the super broods (0: already in the head start).
// rows: EASY, NORMAL, HARD, EXTREME. v4 balance against the v4 VERTX AI (360 s head start for both sides): EASY looks at
// the hive less often and pushes later; HARD keeps NORMAL's supply ceiling and timing (no rush at the landing, first push
// 420 s, 4 sacs) but plays it sharper and faster; EXTREME is HARD with faster hands (more APM, quicker macro rounds and
// answers). Final balance pass: every row heads for the sky after 13-14 min (it used to wait until 23-25 min, so NORMAL
// games ran 26+ min and EASY ones mostly timed out), and EASY keeps its DNA for the ascension (gene .7). EXTREME no longer
// camps the landing zone with an unlimited supply, 9 spore towers and full speed (it won almost every game against the
// sharpest VERTX AI). NORMAL remembers one sac more (5): with 4 it lost about 70% of its games to the NORMAL VERTX AI.
const HVQ=[
 {apm:.66,att:15.75,react:5,dpn:1.25,dmax:10,sacM:2,sacX:4,eggT:1,pool:300,pitAt:.35,tw:1,twX:2,bur:0,counter:.2,micro:0,scout:260,pushK:1.05,retK:.25,minP:9,deny:0,noise:.45,orbP:34,gene:.7,rf:0,arrive:0,first:660,pcd:150,armyF:.5,tAsc:840,planT:480},
 {apm:.9,att:12,react:2.2,dpn:1.5,dmax:12,sacM:3,sacX:5,eggT:2,pool:200,pitAt:.5,tw:2,twX:2,bur:1,counter:.7,micro:1,scout:170,pushK:1.3,retK:.45,minP:12,deny:1,noise:.15,orbP:28,gene:.85,rf:1,arrive:0,first:420,pcd:70,armyF:.8,tAsc:840,planT:420},
 {apm:1.6,att:7,react:1.2,dpn:1.8,dmax:14,sacM:6,sacX:4,eggT:7,pool:200,pitAt:.7,tw:3,twX:3,bur:1,counter:1,micro:2,scout:120,pushK:1.35,retK:.55,minP:14,deny:1,noise:0,orbP:20,gene:1,rf:1,arrive:0,first:420,pcd:70,armyF:1,tAsc:780,planT:420},
 {apm:2.4,att:5.5,react:1,dpn:1.8,dmax:14,sacM:6,sacX:4,eggT:7,pool:200,pitAt:.7,tw:3,twX:3,bur:1,counter:1,micro:2,scout:120,pushK:1.35,retK:.55,minP:14,deny:1,noise:0,orbP:20,gene:1,rf:1,arrive:0,first:420,pcd:70,armyF:1,tAsc:780,planT:420}];
function hvD(){const d=G.hvd!==undefined&&G.hvd!==null?G.hvd:G.diff;return clamp(d|0,0,DIFF.length-1)}
function hvQ(){return HVQ[Math.min(hvD(),3)]}
// rough fighting value of a unit or defence, for strength estimates (both sides)
const HVPOW={marine:1,raider:.9,flamer:1.6,arc:1.8,sniper:1.6,medic:.6,engineer:.3,mech:5.5,gunship:4.5,warhawk:6,turret:2.6,pylon:3.5,hq:3,
 skitter:.8,spitter:1.3,brute:4,borer:2.6,royal:9,reaver:3,lancer:4.5,ultra:30,queen:4,tower:2.4,titan:5,tswell:2};
// module caches (not saved; rebuilt when G changes)
const HVA={G:null,vis:null,seen:[],army:[],flock:[],drones:[],larvae:[],royals:[],up:[],pits:[],towers:[],burrows:[],sites:[],blds:[],have:{},comp:{},
 eggs:0,sup:0,cap:0,heart:null,queen:null,pool:null,home:[0,0],front:[0,1]};
function hvCache(){if(HVA.G===G)return;HVA.G=G;HVA.seen.length=0;HVA.heart=HVA.queen=HVA.pool=null}
function hvOwnsSpace(){return!!G&&!human(0)}
function hvState(){let A=G.hv;if(!A||A.v!==3)A=G.hv={v:3,t:0,c:0,ap:3,seeT:-99,arr:0,iv:{u:{},b:{},z:{},pg:[]},dsId:0,zId:0,dpT:-99,zpT:-99,pdN:0,
  st:'hold',tg:null,p0:0,pT:0,pCd:0,ordT:-99,thr:null,sc:{id:0,i:0,t:-999},flT:-99,fp0:0,spT:0,res:0,dT:0,mT:-99,bT:-99,gT:-99,rT:-99,pits:{},pushes:0,dny:{}};return A}
// spend part of the action budget (APM); false when the hive mind has no attention left this turn
function hvAct(A,c){if(A.ap<c)return false;A.ap-=c;return true}

// ---------------- the turn ----------------
function hiveAI(dt){if(G.over)return;hvCache();const A=hvState();A.t-=dt;if(A.t>0)return;
 const d=hvD(),Q=HVQ[Math.min(d,3)],T=DIFF[d].aiT;A.t=T;A.c++;A.ap=Math.min(A.ap+Q.apm*T,Q.apm*1.5+3);
 if(G.rf&&G.rf[0])G.rf[0].hold=Q.rf;
 hvFrame(A);
 if(G.t-A.seeT>=.8){A.seeT=G.t;hvSee(A)}
 hvHud(A);hvThreat(A,Q);hvReserve(A,Q);
 hvRegrow(A,Q);// the macro round (tech, buildings, eggs, morphs, drones) comes as often as the player looks at the hive
 if(G.t-A.mT>=Q.att*(G.pre?.7:1)){A.mT=G.t;hvTech(A,Q);hvBuild(A,Q);hvEggs(A,Q);hvMorph(A,Q);hvDrones(A,Q);typeof ugHiveAI==='function'&&ugHiveAI(A,Q)}else hvEggStop(A);
 typeof ugHiveTick==='function'&&ugHiveTick(A,Q);// the underhive: royal guard mode, gate (07k_under)
 hvScout(A,Q);hvArmy(A,Q);hvQueen(A,Q);
 if(G.t-A.spT>=1.5){A.spT=G.t;hvSpace(A,Q)}
 hvReinf(A,Q);
 typeof zhHive==='function'&&zhHive(A,Q);// ZERO HOUR: the flock goes up at the mothership (07z_zero)
 hv4Turn(A,Q);hv5Turn(A,Q)}

// ---------------- my side this turn (one pass) ----------------
function hvFrame(A){const F=HVA,hv=F.have;F.army.length=F.flock.length=F.drones.length=F.larvae.length=F.royals.length=F.up.length=0;
 F.pits.length=F.towers.length=F.burrows.length=F.sites.length=F.blds.length=0;for(const k in hv)hv[k]=0;let sup=0,cap=4+2*G.lv,eggs=0;F.pool=null;
 for(const e of ENTS){if(e.dead||e.t!==0)continue;const ty=e.type,dd0=e.d;
  if(dd0.bld){hv[ty]=(hv[ty]||0)+1;F.blds.push(e);if(e.prog<1)F.sites.push(e);else if(dd0.addsup)cap+=dd0.addsup;
   if(ty==='pit')F.pits.push(e);else if(ty==='tower')F.towers.push(e);else if(ty==='burrow')F.burrows.push(e);else if(ty==='pool')F.pool=e;continue}
  if(ty==='cocoon'){const k=e.into;hv[k]=(hv[k]||0)+1;sup+=DEF[k].sup||0;continue}
  if(!e.free)sup+=dd0.sup||0;
  if(e.sp){F.up.push(e);hv[ty]=(hv[ty]||0)+1;continue}
  switch(ty){case'egg':eggs++;break;case'larva':F.larvae.push(e);break;case'royal':F.royals.push(e);break;case'queen':case'hiveling':break;
   case'drone':F.drones.push(e);hv.drone=(hv.drone||0)+1;break;case'ucocoon':hv.ultra=(hv.ultra||0)+1;break;
   default:hv[ty]=(hv[ty]||0)+1;if(e.asc)break;if(dd0.sb)F.flock.push(e);else F.army.push(e)}}
 F.eggs=eggs;F.sup=sup;F.cap=F.capB=Math.min(120,cap);F.cap+=hv4Cap();
 const h=G.heart,q=G.queen;F.heart=h&&!h.dead?h:null;F.queen=q&&!q.dead?q:null;
 // home: the heart (or the queen), and the direction VERTX comes from (known buildings, zones and pings, else the map top)
 const b=F.heart||F.queen;F.home[0]=b?b.x:MAP.hx;F.home[1]=b?b.y:MAP.hy;
 let fx=0,fy=0,n=0;const iv=A.iv;for(const k in iv.b){const r=iv.b[k];fx+=r[1];fy+=r[2];n++}for(const k in iv.z){const r=iv.z[k];fx+=r[0];fy+=r[1];n++}
 for(const p of iv.pg){fx+=p[0];fy+=p[1];n++}
 if(n){const dx=fx/n-F.home[0],dy=fy/n-F.home[1],l=Math.hypot(dx,dy)||1;F.front[0]=dx/l;F.front[1]=dy/l}else{F.front[0]=0;F.front[1]=-1}}

// ---------------- what the brood can see and remember ----------------
// sight is the shared fog of war (07f): what brood units, buildings and the creep reveal to team 0, the same as a brood player
function hvVis(){fogReady()}
function hvSees(x,y){return fogSees(0,x,y)}
// refresh sightings: VERTX in sight now goes into memory (G.hv.iv); memories of things seen gone, or units not seen for
// 120 s, are dropped. HVA.seen = VERTX planet entities in sight right now.
function hvSee(A){hvVis();const iv=A.iv,now=G.t,S=HVA.seen;S.length=0;
 for(const o of ENTS){if(o.dead||o.t!==1||o.sp||o.hid||o.asc)continue;const ty=o.type;if(ty==='mother'||ty==='aegis')continue;
  // a new dropship: the brood HUD warns VERTX DROPSHIP INBOUND and pings where it comes down (at most every 25 s)
  if(ty==='dropship'&&o.id>A.dsId){A.dsId=o.id;if(now-A.dpT>25){A.dpT=now;hvPing(A,o.lx,o.ly)}}
  if(!fogVisE(0,o))continue;S.push(o);
  if(o.d.bld)iv.b[o.id]=[ty,o.x|0,o.y|0,now,o.prog<1?1:0];
  else if(ty!=='dropship'&&ty!=='probe')iv.u[o.id]=[ty,o.x|0,o.y|0,now]}
 for(const k in iv.u){const r=iv.u[k];if(now-r[3]>120||(r[3]<now&&hvSees(r[1],r[2])))delete iv.u[k]}
 for(const k in iv.b){const r=iv.b[k];if(r[3]<now&&hvSees(r[1],r[2]))delete iv.b[k]}
 hvComp(A)}
function hvPing(A,x,y){const P=A.iv.pg;P.push([x|0,y|0,G.t|0]);if(P.length>6)P.shift()}
// what the HUD tells a brood player: the arrival ping, purge warnings (30 s apart) and CLEARED GROUND pings, drop pods
function hvHud(A){const iv=A.iv,now=G.t,Z=G.h&&G.h.zones;
 if(G.vxOn&&!A.arr){A.arr=1;const l=G.h.lz;if(l)hvPing(A,l.x,l.y)}
 if(Z){for(const z of Z){let k=iv.z[z.id];
   if(!k&&z.id>A.zId){A.zId=z.id;if(now-A.zpT>30&&z.p<1){A.zpT=now;k=iv.z[z.id]=[z.x,z.y,z.p,now,0]}}
   if(!k&&hvSees(z.x,z.y))k=iv.z[z.id]=[z.x,z.y,z.p,now,z.p>=1?1:0];
   if(z.p>=1&&k&&!k[4]){k[2]=1;k[4]=1;k[3]=now}else if(z.p>=1&&!k)iv.z[z.id]=[z.x,z.y,1,now,1];
   else if(k&&hvSees(z.x,z.y)){k[2]=z.p;k[3]=now}}
  for(const id in iv.z){const k=iv.z[id];if((!k[4]&&now-k[3]>240)||(hvSees(k[0],k[1])&&!Z.some(z=>z.id==id)))delete iv.z[id]}}
 const P=G.space&&G.space.pods;if(P&&P.length!==A.pdN){if(P.length>A.pdN){const p=P[P.length-1];hvPing(A,p.x,p.y)}A.pdN=P.length}}
// composition of the remembered VERTX army (fractions used for counters)
function hvComp(A){const c=HVA.comp;for(const k in c)c[k]=0;const iv=A.iv;let n=0;
 for(const k in iv.u){const t=iv.u[k][0],w=HVPOW[t]||1;c[t]=(c[t]||0)+w;n+=w}
 let st=0,wl=0;for(const k in iv.b){const t=iv.b[k][0];if(t==='turret'||t==='pylon'||t==='hq')st++;else if(t==='fence'||t==='gate')wl++}
 n=Math.max(n,6);c.as=((c.flamer|0)+(c.arc|0))/n;c.big=(c.sniper|0)/n;c.mech=(c.mech|0)/n;c.air=((c.gunship|0)+(c.warhawk|0))/n;c.st=st;c.wl=wl;c.tot=n}
// estimated VERTX strength around x,y within r: remembered troops (fresh), defences, plus noise for weaker minds
function hvPowAt(A,x,y,r,Q){const iv=A.iv,now=G.t,r2=r*r;let p=0;
 for(const k in iv.u){const u=iv.u[k];if(now-u[3]>75||dd(u[1],u[2],x,y)>r2)continue;p+=HVPOW[u[0]]||1}
 for(const k in iv.b){const b=iv.b[k];const w=HVPOW[b[0]];if(!w||b[4])continue;const rr2=(r+hv4Reach(b[0]))**2;if(dd(b[1],b[2],x,y)<rr2)p+=w}
 return p*(1+(Q?Q.noise:0)*Math.sin(G.t*.013+x*.07))*hv4K(1)}
function hvPowSeen(x,y,r){let p=0;const r2=r*r;for(const o of HVA.seen)if(!o.dead&&dd(o.x,o.y,x,y)<r2)p+=(HVPOW[o.type]||(o.d.bld?0:1))*(.4+.6*o.hp/o.mhp);return p*hv4K(1)}
function hvPow(list){let p=0;for(const e of list)if(!e.dead)p+=(HVPOW[e.type]||.5)*(.4+.6*e.hp/e.mhp);const u=G.up;return p*(1+.07*(u.chitin+u.claws+u.acid))*hv4K(0)}
function hvCen(list){let x=0,y=0,n=0;for(const e of list)if(!e.dead){x+=e.x;y+=e.y;n++}return n?[x/n,y/n]:null}
function hvNear(list,x,y,f){let b=null,bs=1e18;for(const e of list){if(e.dead||(f&&!f(e)))continue;const s=dd(e.x,e.y,x,y);if(s<bs){bs=s;b=e}}return b}

// ---------------- threats to the hive ----------------
// a threat is VERTX in sight near the heart, the queen or a brood building. It is answered once it has lasted Q.react s
// (at once when it is at the heart or the queen). thr = {x,y,p (strength),t0,last,home (1 = at the heart / queen),on}
function hvThreat(A,Q){const F=HVA,S=HVA.seen,now=G.t,h=F.heart,q=F.queen;let best=null,bs=1e18,home=0;
 const blds=F.pits.concat(F.towers,F.burrows,F.sites);
 for(const o of S){if(o.dead||o.type==='dropship'&&o.z>3)continue;if(o.d.bld&&o.d.wall)continue;let s=1e18,hm=0;
  if(h){const v=dd(o.x,o.y,h.x,h.y);if(v<120*120){s=v*.5;hm=1}}
  if(q&&!q.sp){const v=dd(o.x,o.y,q.x,q.y);if(v<80*80&&v*.5<s){s=v*.5;hm=1}}
  if(!hm)for(const b of blds){const v=dd(o.x,o.y,b.x,b.y);if(v<70*70&&v<s)s=v}
  if(s<bs){bs=s;best=o;home=hm}}
 if(!best){if(A.thr&&now-A.thr.last>4)A.thr=null;else if(A.thr)A.thr.on=A.thr.on&&now-A.thr.last<4;return}
 let T=A.thr;if(!T||dd(T.x,T.y,best.x,best.y)>110*110)T=A.thr={x:best.x,y:best.y,p:0,t0:now,last:now,home:home,on:0};
 T.x=best.x;T.y=best.y;T.last=now;T.home=home;T.p=hvPowSeen(best.x,best.y,70);
 const close=h&&dd(best.x,best.y,h.x,h.y)<70*70||q&&dd(best.x,best.y,q.x,q.y)<50*50;
 T.on=close||now-T.t0>=Q.react?1:0}

// ---------------- biomass reserve: what the hive is saving for right now ----------------
function hvReserve(A,Q){const F=HVA,lv=G.lv;let r=0;
 if(!F.heart&&F.queen)r=BRC.regrow.bio;
 else if(F.sup>=F.cap-Q.sacM&&F.capB<120&&(F.have.sac|0)<hv4SacX(Q)&&!hvSiteOf('sac'))r=DEF.sac.cost;
 if(!F.have.pool&&G.t>Q.pool)r=Math.max(r,DEF.pool.cost);
 const go=G.stats.time>=Q.tAsc&&!G.pre||!Q.tAsc;
 if(go&&F.pool&&F.pool.prog>=1&&lv>=BRC.pool.lv&&!brPoolAsc()&&!(F.pool.bAscT>0)&&G.dna>=BRC.pool.dna*.7)r=Math.max(r,BRC.pool.bio);
 if(brPoolAsc()&&!G.brHA&&F.heart&&!(F.heart.bAscT>0)&&G.dna>=BRC.heart.dna*.7)r=Math.max(r,BRC.heart.bio);
 if(brSuperOK()&&lv>=BRC.ultra.lv&&!brUltraAlive()&&G.dna>=BRC.ultra.dna*.75)r=Math.max(r,BRC.ultra.bio);
 if(typeof pfHvRes==='function')r=Math.max(r,pfHvRes());// PLANETFALL: bank the sky path (07y)
 A.res=r}
function hvSiteOf(type){for(const e of HVA.sites)if(e.type===type)return e;return null}

// ---------------- the heart: regrow it when it died and the queen lives ----------------
function hvRegrow(A,Q){const F=HVA,q=F.queen;if(F.heart||!q||q.sp||brCanRegrow())return;if(!hvAct(A,2))return;
 // the safest spot near the queen: far from VERTX she knows of
 let bx=q.x,by=q.y-16,bs=-1e9;for(let k=0;k<10;k++){const a=k*TAU/10,x=clamp(q.x+Math.cos(a)*40,20,WW-20),y=clamp(q.y+Math.sin(a)*34,20,WH-20);
  let s=-hvPowAt(A,x,y,120)*20;for(const o of HVA.seen){const v=Math.sqrt(dd(o.x,o.y,x,y));s+=Math.min(v,140)*.2}if(onCreep(x,y))s+=8;if(s>bs){bs=s;bx=x;by=y}}
 brRegrowHeart(bx,by,1)}

// ---------------- DNA: genes, castes, ascension, royal and ultra lines ----------------
function hvTech(A,Q){const F=HVA,lv=G.lv,p=F.pool;if(!p||p.prog<1)return;if(G.t-A.gT<2.5/Q.gene)return;A.gT=G.t;
 if(typeof pfHvSky==='function'&&pfHvSky(A,Q))return;// PLANETFALL: landed at the ascension level: the sky at once (07y)
 // the ascension path first once the queen allows it
 const go=G.stats.time>=Q.tAsc&&!G.pre||!Q.tAsc;// when this player starts on the ascension path
 if(go&&lv>=BRC.pool.lv&&!brCanUpgradePool()&&G.bio>=BRC.pool.bio&&hvAct(A,2)){brUpgradePool(1);return}
 if(go&&!brCanAscendHeart()&&hvAct(A,2)){brAscendHeart(1);return}
 let keep=0;if(!G.brHA&&lv>=4)keep=(brPoolAsc()||p.bAscT>0?0:BRC.pool.dna)+BRC.heart.dna;
 else if(G.brHA&&lv>=6&&!brUltraAlive())keep=BRC.ultra.dna;
 if(Q.gene<.7)keep*=.5;
 const dna=G.dna-keep;
 if(!G.mut.drone&&G.dna>=MUTS.drone[0].cost){if(hvAct(A,2))buyMut('drone',0);return}// GORGER: the best biomass there is
 const C=HVA.comp,hv=F.have,opts=[];
 const mut=(c,i,w)=>{if(!G.mut[c]&&G.lv>=(DEF[c].lv||1)&&(hv[c]|0)>=1)opts.push([0,c,i,MUTS[c][i].cost,w*(1+(hv[c]|0)*.15)])};
 mut('skitter',C.as>.25?1:0,1.2);mut('spitter',C.as>.3&&!C.air?1:0,1.3);mut('brute',C.big>.2?0:1,1.4);mut('borer',0,1.1);
 const ml=(hv.skitter|0)+(hv.brute|0)*3+(hv.borer|0)*2,rg=(hv.spitter|0)*2+(hv.lancer|0)*3;
 for(const k of['chitin','claws','acid']){const l=G.up[k];if(l<3)opts.push([1,k,0,UPG[k].cost[l],(k==='chitin'?1.1:k==='claws'?.4+ml/(ml+rg+1):.4+rg/(ml+rg+1))/(1+l*.4)])}
 if(F.royals.length)for(const k of['car','fang','bond']){const l=brU()[k];if(l<3)opts.push([2,k,0,BRUPG[k].cost[l],.55*F.royals.length/(1+l*.5)])}
 if(hv.ultra)for(const k of['plat','maw','wing']){const l=brU()[k];if(l<3)opts.push([2,k,0,BRUPG[k].cost[l],(k==='wing'?.4:1.2)/(1+l*.4)])}
 let b=null,bs=0;for(const o of opts){const s=o[4]/(o[3]+20);if(s>bs){bs=s;b=o}}
 if(!b||dna<b[3]||!hvAct(A,2))return;
 if(b[0]===0)buyMut(b[1],b[2]);else if(b[0]===1)buyUpg(b[1]);else brBuyUp(b[1],1)}

// ---------------- buildings ----------------
function hvBuild(A,Q){const F=HVA,h=F.heart;if(!h||h.prog<1||G.t-A.bT<1.5)return;
 // a site that does not grow: send another drone (the HELP BUILD order)
 if(A.c%5===0)for(const b of F.sites){if(b.rg)continue;if(b.hvp!==b.prog){b.hvp=b.prog;b.hvT=G.t;continue}if(G.t-b.hvT<20||G.t-b.hvT>80)continue;
  const dr=hvNear(F.drones,b.x,b.y,e=>e.st!=='build'&&!e.fle&&!e.hvr&&!e.tj);if(dr&&hvAct(A,1)){dr.st='build';dr.site=b;dr.ptx=NaN;dr.carry=0;dr.nf=3;b.hvT=G.t-10}break}
 const lv=G.lv,hv=F.have,ns=F.sites.length,now=G.t,thr=A.thr&&A.thr.on&&A.thr.home;
 const want=[];
 // supply ahead of use (two sacs at once later in the match)
 if(F.capB<120&&(hv.sac|0)<hv4SacX(Q)&&F.sup>=F.cap-Q.sacM-(G.t>600?4:0)&&(!hvSiteOf('sac')||(ns<2&&F.sup>=F.cap-2&&G.t>500)))want.push('sac');
 if(!hv.pool&&now>Q.pool*(G.bio>300?.6:1))want.push('pool');
 // gut pits: the next fungus field once the near ones run low (and drones are many), on safe ground
 let a=0,m=0;for(const n of G.fungus)if(MAP.fields[n.f].near){a+=n.amt;m+=n.max}m=m||1;// no fungus by the heart (a meteor seed): fields far out
 const pitN=F.pits.length+(hvSiteOf('pit')?1:0),wantPit=(a/m<Q.pitAt?1:0)+(a/m<Q.pitAt*.6?1:0)+(F.drones.length>=12?1:0)+(now>900?1:0)+(Q.deny>1&&now>600?1:0);
 if(pitN<Math.min(5,wantPit))want.push('pit');
 const twW=Math.min(Q.twX,Q.tw+Math.floor(now/360)+(G.vxOn?1:0)+(thr?1:0)+(G.brHA?1:0))+hv5TwB();// + towers the bank buys (v4.1)
 if((hv.tower|0)<twW&&now>150)want.push('tower');
 if(Q.bur&&F.pits.length&&(hv.burrow|0)<Math.min(4,1+F.pits.length))want.push('burrow');
 for(const t of want){if(ns>=(G.t>400?3:2)&&t!=='sac')break;const c=DEF[t].cost;
  if(G.bio<c+(t==='sac'||t==='pool'?0:A.res))continue;
  const sp=hvBuildSpot(A,Q,t);if(!sp)continue;const dr=hvNear(F.drones,sp[0],sp[1],e=>e.st!=='build'&&!e.fle&&!e.hvr&&!e.tj);if(!dr||!hvAct(A,2))return;
  if(brBuildAt(t,sp[0],sp[1],dr)){A.bT=now;if(t==='pit'&&sp[2]!==undefined)A.pits[sp[2]]=now;return}}}
// ---------------- where buildings go ----------------
// A spot must keep a walking lane to its neighbours, must leave clear ground by the heart where the queen, the eggs and
// the larvae sit, and a drone must be able to walk to it from open ground (and the heart must keep a way out).
let HVL=null,HVLS=0;
function hvFree(i,bx,by,b2){if(BLK[i]||BLKS[i]||(BLKW[i]&3))return false;if(b2){const px=(i%PGW)*PG+PG/2,py=((i/PGW)|0)*PG+PG/2;if(dd(px,py,bx,by)<b2)return false}return true}
// flood the path grid from the cells near x,y (inside rad); true when it reaches open ground off the creep
function hvOut(x,y,rad,bx,by,b2){if(!HVL||HVL.length!==PN){HVL=new Int32Array(PN);HVLS=0}const S=++HVLS,Qu=[];
 const c0=Math.max(0,((x-rad)/PG)|0),c1=Math.min(PGW-1,((x+rad)/PG)|0),r0=Math.max(0,((y-rad)/PG)|0),r1=Math.min(PGH-1,((y+rad)/PG)|0);
 for(let cy=r0;cy<=r1;cy++)for(let cx=c0;cx<=c1;cx++){const i=cy*PGW+cx,px=cx*PG+PG/2,py=cy*PG+PG/2;if(dd(px,py,x,y)>rad*rad||!hvFree(i,bx,by,b2))continue;HVL[i]=S;Qu.push(i)}
 for(let q=0;q<Qu.length;q++){const c=Qu[q],cx=c%PGW,cy=(c/PGW)|0;if(!onCreep(cx*PG+PG/2,cy*PG+PG/2))return true;if(q>700)return true;
  for(let k=0;k<4;k++){const nx=cx+(k===0?1:k===1?-1:0),ny=cy+(k===2?1:k===3?-1:0);if(nx<0||ny<0||nx>=PGW||ny>=PGH)continue;const ni=ny*PGW+nx;if(HVL[ni]===S||!hvFree(ni,bx,by,b2))continue;HVL[ni]=S;Qu.push(ni)}}
 return false}
function hvSpotOk(t,px,py,gap){const r=DEF[t].r,B=HVA.blds,h=HVA.heart;if(px<r+4||py<r+4||px>WW-r-4||py>WH-r-4)return-1;let crowd=0;
 for(const e of B){if(e.dead)continue;const m=e.r+r+gap,q=dd(px,py,e.x,e.y);if(q<m*m)return-1;const m2=e.r+r+11;if(q<m2*m2)crowd+=m2-Math.sqrt(q)}
 if(h&&t!=='pit'&&dd(px,py,h.x,h.y+14)<(r+18)*(r+18))return-1;
 if(!DEF[t].anyw){if(!onCreep(px,py))return-1;for(let a=0;a<8;a++)if(!onCreep(px+Math.cos(a*TAU/8)*r,py+Math.sin(a*TAU/8)*r*.8))return-1}
 for(const n of G.fungus)if(dd(px,py,n.x,n.y)<(r+8)*(r+8))return-1;
 return crowd}
// the walk check for the best candidates: a drone reaches it, and the heart still has a way out with it built
function hvReach(t,px,py){const r=DEF[t].r,b2=(r+2)*(r+2)+16,h=HVA.heart;if(!canBuildAt(t,px,py))return false;
 if(!hvOut(px,py,r+8,px,py,b2))return false;if(h&&t!=='pit'&&dd(px,py,h.x,h.y)<90*90&&!hvOut(h.x,h.y+14,14,px,py,b2))return false;return true}
// every free spot on the creep around the brood buildings, scored by sc(x,y) plus crowding; best first
function hvPlace(t,sc){const r=DEF[t].r,F=HVA,seen=new Set(),C=[];
 for(const e of F.blds){if(e.dead||e.prog<1||!(e.cr>r+8))continue;const r0=e.r+r+4,r1=e.cr-r-2;
  for(let rad=r0;rad<=r1;rad+=4){const st=Math.max(.18,4.5/rad);for(let a=rr(0,st);a<TAU;a+=st){const px=Math.round(e.x+Math.cos(a)*rad),py=Math.round(e.y+Math.sin(a)*rad*.87);
   const k=(px>>2)*4096+(py>>2);if(seen.has(k))continue;seen.add(k);const cw=hvSpotOk(t,px,py,4);if(cw<0)continue;C.push([px,py,sc(px,py)+cw*3])}}}
 C.sort((a,b)=>a[2]-b[2]);for(let i=0;i<C.length&&i<24;i++)if(hvReach(t,C[i][0],C[i][1]))return[C[i][0],C[i][1]];return null}
// a spot near x,y (pits off the creep, burrows by a pit)
function hvSpot(t,x,y){x=Math.round(x);y=Math.round(y);for(let rad=0;rad<72;rad+=5)for(let a=0;a<TAU;a+=rad?Math.max(.25,5/rad):TAU){const px=Math.round(x+Math.cos(a)*rad),py=Math.round(y+Math.sin(a)*rad);
  if(hvSpotOk(t,px,py,6)>=0&&hvReach(t,px,py))return[px,py]}return null}
// sacs and the pool behind the heart, towers toward VERTX (or by a pit under attack), burrows by the heart and the pits,
// gut pits by the nearest safe fungus field (or on cleared ground to keep command posts out)
function hvBuildSpot(A,Q,t){const F=HVA,h=F.heart,hx=h.x,hy=h.y,fx=F.front[0],fy=F.front[1];
 const fr=(px,py)=>{const dx=px-hx,dy=py-hy,l=Math.hypot(dx,dy)||1;return(dx*fx+dy*fy)/l};
 if(t==='sac'||t==='pool')return hvPlace(t,(px,py)=>{const dh=Math.sqrt(dd(px,py,hx,hy));return dh+Math.max(0,fr(px,py))*(t==='pool'?40:22)+(dh>90?dh:0)});
 if(t==='tower'){const tw=F.towers;let bx=hx+fx*30,by=hy+fy*30;
  if(A.thr&&A.thr.on&&!A.thr.home){const p=hvNear(F.pits,A.thr.x,A.thr.y);if(p&&dd(p.x,p.y,A.thr.x,A.thr.y)<80*80){bx=p.x+(A.thr.x-p.x)*.2;by=p.y+(A.thr.y-p.y)*.2}}
  return hvPlace(t,(px,py)=>{let s=Math.sqrt(dd(px,py,bx,by));for(const o of tw)if(dd(o.x,o.y,px,py)<20*20)s+=40;return s})}
 if(t==='burrow'){const hb=F.burrows.some(b=>dd(b.x,b.y,hx,hy)<60*60);if(!hb)return hvPlace(t,(px,py)=>Math.sqrt(dd(px,py,hx-fx*20,hy-fy*20)));
  for(const p of F.pits){if(p.prog<1||F.burrows.some(b=>dd(b.x,b.y,p.x,p.y)<50*50))continue;const s=hvPlace(t,(px,py)=>{const q=dd(px,py,p.x,p.y);return q>50*50?1e6:Math.sqrt(q)});if(s&&dd(s[0],s[1],p.x,p.y)<50*50)return s}return null}
 if(t==='pit'){// deny cleared ground first (hard): a pit there grows creep and no command post fits
  if(Q.deny>1){for(const id in A.iv.z){const z=A.iv.z[id];if(!z[4]||A.dny[id])continue;let cp=false;for(const k in A.iv.b){const b=A.iv.b[k];if(b[0]==='hq'&&dd(b[1],b[2],z[0],z[1])<44*44){cp=true;break}}
    if(cp||hvPowAt(A,z[0],z[1],70)>1.5)continue;A.dny[id]=1;const s=hvSpot('pit',z[0],z[1]);if(s)return s}}
  const used=f=>F.pits.some(p=>dd(p.x,p.y,f.x,f.y)<44*44)||F.sites.some(p=>p.type==='pit'&&dd(p.x,p.y,f.x,f.y)<44*44);
  let best=null,bs=1e18,bi=-1;MAP.fields.forEach((f,i)=>{if(f.near||used(f))return;if(G.t-(A.pits[i]||-999)<150)return;let left=0;for(const n of G.fungus)if(n.f===i)left+=n.amt;if(left<400)return;
   const dh=dd(f.x,f.y,hx,hy);let s=dh;const dz=hvPowAt(A,f.x,f.y,110);if(dz>.5)s+=dz*60000;
   for(const k in A.iv.b){const b=A.iv.b[k];if(dd(b[1],b[2],f.x,f.y)<120*120)s+=200000}
   if(s<bs){bs=s;best=f;bi=i}});
  if(!best)return null;const dx=hx-best.x,dy=hy-best.y,dl=Math.hypot(dx,dy)||1,s=hvSpot('pit',best.x+dx/dl*16,best.y+dy/dl*16);if(s)s.push(bi);return s}
 return null}

// ---------------- eggs: auto-lay while the clutch is short, off before the 10-egg overload ----------------
// (AUTO mode only: the game itself holds AUTO at the larva cap; FILL would bank more larvae than the supply can use)
function hvEggs(A,Q){if(hv4Eggs(A,Q))return;const F=HVA,lar=F.larvae.length,eg=F.eggs,want=Q.eggT+(G.lv>=4?2:0)+(G.bio>400?2:0),free=F.cap-F.sup;
 // larvae take no supply, but a larva is only worth its egg while the free supply can turn it into a brood
 const on=!!F.queen&&lar+eg<want&&eg<10&&lar<Math.max(2,Math.min(want,free))&&G.bio>=10+A.res*.35&&free>=1;
 if((G.brAuto|0)!==(on?1:0)&&hvAct(A,.5))brSetAutoLay(on)}
// between macro rounds: auto-lay goes off as soon as the clutch would outgrow the free supply
function hvEggStop(A){if(hv4EggStop(A))return;const F=HVA;if(G.brAuto&&(F.eggs>=10||F.larvae.length+F.eggs>Math.max(2,F.cap-F.sup))&&hvAct(A,.5))brSetAutoLay(false)}

// ---------------- drones: how many, and on which fungus ----------------
function hvMined(){let n=0;const F=HVA;for(const f of MAP.fields){let drop=f.near&&!!F.heart;if(!drop)for(const p of F.pits)if(p.prog>=1&&dd(p.x,p.y,f.x,f.y)<50*50){drop=true;break}
  if(!drop)continue;for(const nd of G.fungus)if(MAP.fields[nd.f]===f&&nd.amt>60)n++}return n}
function hvDrones(A,Q){const F=HVA;A.dT=clamp(Math.round(hvMined()*Q.dpn)+(G.vxOn?0:2),6,Q.dmax);
 if(G.bio>2500)A.dT=Math.min(A.dT,G.bio>6000?12:16);// a big bank: supply is worth more as broods
 if(A.c%7)return;
 // send drones to pit fields that are short of workers (the GATHER order on a far fungus node)
 for(const p of F.pits){if(p.prog<1)continue;const nodes=G.fungus.filter(n=>n.amt>40&&dd(n.x,n.y,p.x,p.y)<44*44);if(!nodes.length)continue;
  let have=0;for(const e of F.drones)if(e.node&&nodes.indexOf(e.node)>=0)have++;const want=Math.round(nodes.length*Q.dpn*.9);if(have>=want)continue;
  if(hvPowAt(A,p.x,p.y,90)>1)continue;
  let a=0,m=0;for(const n of G.fungus)if(MAP.fields[n.f].near){a+=n.amt;m+=n.max}if(a/m>.5&&have>=2)continue;
  const pool=F.drones.filter(e=>e.st==='gather'&&!e.fle&&!e.hvr&&(!e.node||nodes.indexOf(e.node)<0)&&dd(e.x,e.y,p.x,p.y)>60*60);
  pool.sort((u,v)=>dd(u.x,u.y,p.x,p.y)-dd(v.x,v.y,p.x,p.y));const k=Math.min(want-have,pool.length,4);if(!k||!hvAct(A,1))continue;
  for(let i=0;i<k;i++){const e=pool[i];e.st='gather';e.node=nodes[i%nodes.length];e.ptx=NaN;e.carry=0;e.nf=3;e.fle=0}}}

// ---------------- larvae: drones first, then the army mix (counters), super broods after the ascension ----------------
function hvCaste(A,Q){const F=HVA,hv=F.have,lv=G.lv,C=HVA.comp,k=Q.counter;
 const thr=A.thr&&A.thr.on&&A.thr.home&&A.thr.p>hvPow(F.army)*.6;
 if((hv.drone|0)<A.dT&&!thr)return'drone';
 const g=(hv.skitter|0)+(hv.spitter|0)*2+(hv.brute|0)*3+(hv.borer|0)*2,sb=brSuperOK();
 if(sb){const rv=hv.reaver|0,ln=hv.lancer|0,flock=rv+ln*1.5;if(!thr||flock*2<g+20||F.sup>F.cap-10)return rv>=ln*2+1?'lancer':'reaver'}
 // on the way to the super broods: keep supply free for them instead of more ground castes
 const plan=sb||brPoolAsc()||F.pool&&F.pool.bAscT>0||lv>=BRC.pool.lv-1&&G.stats.time>=Q.planT;
 if(!thr&&plan&&g>=Math.max(16,hvCapMax(Q)-(hv.drone|0)-hvFlockRes(Q)*hv4Plan(sb)-4))return null;
 const w={skitter:3*(1-.65*k*Math.min(1,C.as*2.5))*(1+k*C.big),spitter:lv>=2?3*(1+k*(C.mech*2+C.air*2.5)):0,brute:lv>=3?1.4*(1+k*(C.as*2+C.st*.15+C.mech))*(1-.5*k*Math.min(1,C.big*2)):0,
  borer:lv>=4?.7*(1+k*(C.wl*.12+C.st*.18)):0};
 if(!G.vxOn){w.borer*=.3;w.brute*=.8}
 if(A.v5&&A.v5.ph&&lv>=4)w.brute*=1.4;// brutes to swell into titans for the siege (v4.1)
 let best=null,bs=1e9;for(const c in w){if(!(w[c]>0))continue;const s=(hv[c]|0)/w[c];if(s<bs){bs=s;best=c}}return best}
// the most supply this player builds up to (its brood sacs), and the share it keeps for the super broods
function hvCapMax(Q){return Math.min(120,4+2*QMAX+6*(1+Math.min(hv4SacX(Q),30)))+hv4Cap()}
function hvFlockRes(Q){return clamp(Math.round(hvCapMax(Q)*.4),18,48)}
function hvMorph(A,Q){const F=HVA;if(!F.larvae.length)return;let sup=F.sup;
 for(const e of F.larvae){if(e.dead||e.type!=='larva'||e.sp)continue;const c=hvCaste(A,Q);if(!c)return;const d=DEF[c];
  const res=c==='drone'?A.res*.25:A.res;if(G.bio<d.cost+res)return;if(sup+d.sup>F.cap)return;if(!hvAct(A,1))return;
  if(brMorph(e,c,true)){F.have[c]=(F.have[c]|0)+1;sup+=d.sup}}
 // the ultra brood: one big cocoon once everything is ready
 if(!brCanUltra()&&hvAct(A,2)){const e=hvNear(F.larvae,F.home[0],F.home[1],o=>o.type==='larva'&&!o.dead);if(e)brStartUltra(e,1)}}

// ---------------- scouting: a skitter runs to where VERTX was heard of and the far fungus fields ----------------
// scouts: skitters and reavers; with none of them a borer (it burrows) or a spitter goes (v4.1: a meteor army has no skitters)
const HVSC={skitter:1,reaver:1,borer:2,spitter:2};
function hvScout(A,Q){if(!G.vxOn)return;const S=A.sc,now=G.t,F=HVA;let e=S.id?hvById(S.id):null;
 if(e&&(e.dead||e.hp<e.mhp*.45||!HVSC[e.type])){if(!e.dead){e.hvr='';hvGo(A,[e],F.home[0],F.home[1],'move')}S.id=0;e=null}
 if(!e){if(now-S.t<Q.scout)return;e=hvNear(F.army,F.home[0],F.home[1],o=>HVSC[o.type]===1&&o.hp>o.mhp*.8)||hvNear(F.army,F.home[0],F.home[1],o=>HVSC[o.type]===2&&o.hp>o.mhp*.8);if(!e)return;
  S.id=e.id;S.t=now;S.i=0;e.hvr='s';S.wp=hvScoutRoute(A)}
 const W=S.wp||[];if(S.i>=W.length){e.hvr='';S.id=0;hvGo(A,[e],F.home[0],F.home[1],'move');return}
 const p=W[S.i];if(dd(e.x,e.y,p[0],p[1])<24*24||now-S.t>260||hv4Avoid(A,p[0],p[1]))S.i++;else if(e.ord!=='move'||dd(e.tx,e.ty,p[0],p[1])>30*30){if(hvAct(A,.5)){e.ord='move';e.tx=p[0];e.ty=p[1];e.gx=p[0];e.gy=p[1];e.tgt=null;e.ptx=NaN}}}
// pings first, then the far fungus fields nearest to them (where command posts go), then home
function hvScoutRoute(A){const F=HVA,pts=[];for(const p of A.iv.pg)pts.push([p[0],p[1]]);
 const ref=pts.length?pts[pts.length-1]:[WW/2,40];const fs=MAP.fields.filter(f=>!f.near).map(f=>[f.x,f.y,dd(f.x,f.y,ref[0],ref[1])]).sort((a,b)=>a[2]-b[2]);
 for(const f of fs.slice(0,4))pts.push([f[0],f[1]]);
 // nearest-neighbour order from home
 const out=[];let cx=F.home[0],cy=F.home[1];while(pts.length&&out.length<6){let bi=0,bs=1e18;for(let i=0;i<pts.length;i++){const s=dd(pts[i][0],pts[i][1],cx,cy);if(s<bs){bs=s;bi=i}}
  const p=pts.splice(bi,1)[0];out.push(p);cx=p[0];cy=p[1]}return out}
function hvById(id){for(const e of ENTS)if(e.id===id)return e.dead?null:e;return null}

// ---------------- the army ----------------
// orders (same effect as cmdMove with that mode): one action when any unit gets a new order
function hvGo(A,list,x,y,mode){if(!list.length)return 0;x=clamp(x,6,WW-6);y=clY(y,6);mode=mode||'amove';const L=hv4Need(list,x,y,mode),n=L.length;
 if(!n||!hvAct(A,1))return 0;aiMove(L,x,y,mode);return n}
// the rally point: in front of the heart, toward VERTX
function hvRally(){const F=HVA;return[F.home[0]+F.front[0]*26,F.home[1]+F.front[1]*26]}
// what the army can attack: purges (top: stop VERTX settling), young command posts, outposts, posts, turrets, engineers
function hvTargets(A){const iv=A.iv,now=G.t,T=[];
 for(const id in iv.z){const z=iv.z[id];if(!z[4]){T.push([z[0],z[1],10,'z',id]);continue}
  let cp=false;for(const k in iv.b){const b=iv.b[k];if(b[0]==='hq'&&dd(b[1],b[2],z[0],z[1])<44*44){cp=true;break}}if(!cp&&now-z[3]<300)T.push([z[0],z[1],4,'c',id])}
 for(const id in iv.b){const b=iv.b[id],t=b[0];const v=t==='hq'?(b[4]?9:6):t==='outpost'?7:t==='pylon'?3:t==='turret'?2.5:hv4TgtV(t);if(v)T.push([b[1],b[2],v,'b',id])}
 for(const id in iv.u){const u=iv.u[id],age=now-u[3];if(age>45)continue;T.push([u[1],u[2],u[0]==='engineer'?4:Math.min(3,.6+(HVPOW[u[0]]||1)*.5),'u',id])}
 iv.pg.forEach((p,i)=>{if(now-p[2]<40)T.push([p[0],p[1],2.5,'p',i])});
 return T}
function hvTgtAlive(A,tg){if(!tg)return false;const iv=A.iv,now=G.t;switch(tg[3]){case'z':{const z=iv.z[tg[4]];return!!z&&!z[4]}case'c':{const z=iv.z[tg[4]];if(!z)return false;
  for(const k in iv.b){const b=iv.b[k];if(b[0]==='hq'&&dd(b[1],b[2],z[0],z[1])<44*44)return false}return now-A.pT<60}
  case'b':return!!iv.b[tg[4]];case'u':{const u=iv.u[tg[4]];return!!u&&now-u[3]<45}case'p':return now-A.pT<30}return false}
function hvArmy(A,Q){const F=HVA,now=G.t;if(now-A.ordT<1)return;A.ordT=now;
 const main=[],stay=[];for(const e of F.army)if(!e.hvr&&!(e.hvDg>now)&&!(e.hvF>now)){if(Q.armyF<1&&(e.id%10)>=Q.armyF*10&&!(A.thr&&A.thr.on))stay.push(e);else main.push(e)}
 const fl=F.flock,myP=hvPow(main),R=hvRally(),thr=A.thr;
 if(stay.length)hvGo(A,stay.filter(e=>dd(e.x,e.y,R[0],R[1])>34*34),R[0],R[1],'amove');
 // 1. defence: everyone home answers a threat (the flock too when it is at the heart)
 if(thr&&thr.on){const all=main.slice();if(thr.home)for(const e of fl)all.push(e);
  const p=hvPow(all);
  if(thr.home||p>=thr.p*.9){if(A.st==='push'){A.st='hold';A.pCd=now+15}hvGo(A,all,thr.x,thr.y,'amove');return}
  // too strong to meet at a pit: keep the army home, the workers flee on their own
 }
 // the flock (super broods waiting for orbit) guards the heart
 if(fl.length)hvGo(A,fl.filter(e=>dd(e.x,e.y,F.home[0],F.home[1])>40*40),F.home[0]-F.front[0]*10,F.home[1]-F.front[1]*10,'amove');
 const cen=hvCen(main);
 // 2. pushing
 if(A.st==='push'){let tg=A.tg;
  const tr=hvTrade(Q),lost=myP<A.p0*Q.retK*(tr?.3:1)||(!tr&&cen&&hvPowSeen(cen[0],cen[1],80)>myP*1.5)||now-A.pT>200||!main.length;
  if(lost){A.st='back';A.pCd=now+Q.pcd;hvGo(A,main,R[0],R[1],'move');return}
  if(!hvTgtAlive(A,tg)){const nt=hvPick(A,Q,myP,cen||R,160);if(nt){A.tg=tg=nt}else{A.st='back';A.pCd=now+Math.min(10,Q.pcd);hvGo(A,main,R[0],R[1],'move');return}}
  // stragglers far behind regroup on the army; the rest attack-move on the target
  hvGo(A,main,tg[0],tg[1],'amove');return}
 if(A.st==='back'){if(!cen||dd(cen[0],cen[1],R[0],R[1])<50*50)A.st='hold';else{hvGo(A,main,R[0],R[1],'move');return}}
 // 3. holding: gather at the rally point; push when clearly stronger than what guards the best target. A siege (v4.1,
 // hv5Army) runs its waves to the end; between them a soft target still gets a normal push, else the siege goes on.
 // In a meteor invasion the army landed to attack: no first-push wait, and it masses at the staging point while it holds.
 if(typeof pfHvHome==='function'&&pfHvHome(A,main,R))return;// PLANETFALL: guard the buried seed (07y)
 const met=hv4Met(),hold=hv4Hold(A,Q,myP),go=G.vxOn&&main.length&&(met||G.stats.time>=Q.first)&&!hold;
 if(hold&&met&&hv4S(A).mL&&G.vxOn&&main.length&&hv5Army(A,Q,main,myP,R,1))return;
 if(go&&hv5Busy(A)&&hv5Army(A,Q,main,myP,R))return;
 if(now>=A.pCd&&go){const tg=hvPick(A,Q,myP,R,9999);
  if(tg&&!hv5Owns(A,tg)){hv5Stop(A);A.st='push';A.tg=tg;A.p0=myP;A.pT=now;A.pushes++;if(Q.rf&&cmpCanCall(0))cmpCall(0);hvGo(A,main,tg[0],tg[1],'amove');return}}
 if(go&&hv5Army(A,Q,main,myP,R))return;
 hvGo(A,main.filter(e=>dd(e.x,e.y,R[0],R[1])>34*34),R[0],R[1],'amove')}
// the best target within range of from: value over (guard strength, distance); null when none is worth a push
// trade mode: the super broods are unlocked and the supply is full of ground broods - spend them on VERTX to make room
function hvTrade(Q){const F=HVA;return brSuperOK()&&F.sup>=F.cap-8&&F.cap>=hvCapMax(Q)-8}
function hvPick(A,Q,myP,from,range){const tr=hvTrade(Q);if(myP<Q.minP*(tr?.5:1))return null;const T=hvTargets(A);let b=null,bs=0;
 const early=G.vxOn&&G.stats.time<300&&Q.arrive&&!hv4Met()||tr,pk=Q.pushK*(tr?.55:1);
 for(const t of T){const dx=t[0]-from[0],dy=t[1]-from[1],dist=Math.sqrt(dx*dx+dy*dy);if(dist>range)continue;
  const g=hv4Guard(A,t,hvPowAt(A,t[0],t[1],80,Q)+(early?0:2+G.stats.time*.004));
  if(myP<pk*g+2)continue;const s=t[2]/(1+g/(myP+1))/(1+dist/350);if(s>bs){bs=s;b=t}}
 // trading with nothing known: go where VERTX was last heard of
 if(!b&&tr&&A.iv.pg.length){const p=A.iv.pg[A.iv.pg.length-1];return[p[0],p[1],1,'p',A.iv.pg.length-1]}
 return b?b.slice():null}

// ---------------- the queen ----------------
function hvQueen(A,Q){const F=HVA,q=F.queen;if(!q||q.sp||q.asc)return;const lv=G.lv,S=HVA.seen,h=F.heart;
 const R=(42+8*lv)*(q.y>UGB?.75:1);let n=0,nb=0,fx=0,fy=0,nf=null,ns=1e18;
 for(const o of S){if(o.dead||o.d.bld&&!o.s.dmg)continue;const s=dd(o.x,o.y,q.x,q.y);if(s<R*R*.7){n+=o.type==='mech'?3:1;if(!o.d.bld)nb++}if(s<ns){ns=s;nf=o}if(s<70*70){fx+=o.x;fy+=o.y}}
 // PSYCHIC SCREAM at a crowd; FRENZY when the army is in a big fight
 if(!Q.micro&&A.c%4)return;// a careless player looks at the queen now and then
 if(n>=(Q.micro>1?3:Q.micro?4:7)&&G.scrCd<=0&&hvAct(A,1)){scream();return}
 if(lv>=3&&G.frzCd<=0){let eng=0;for(const e of F.army)if(e.tgt&&!e.tgt.dead&&e.tgt.t===1)eng++;if(eng>=(Q.micro?7:11)&&hvAct(A,1)){frenzy();return}}
 // step out of an orbital strike marker
 if(Q.micro>=1){for(const s of G.dir.strikes)if(dd(s.x,s.y,q.x,q.y)<(s.r+q.r+6)*(s.r+q.r+6)){const dx=q.x-s.x,dy=q.y-s.y,dl=Math.hypot(dx,dy)||1;hvQMove(A,q,q.x+dx/dl*(s.r+14),q.y+dy/dl*(s.r+14));return}}
 // hurt and under fire: back off (toward the heart when it is safer, else away from the foes)
 if(nf&&q.hp<q.mhp*(Q.micro?.45:.3)&&ns<60*60){let tx,ty;const dx=q.x-nf.x,dy=q.y-nf.y,dl=Math.hypot(dx,dy)||1;
  if(h&&q.y<UGB&&dd(nf.x,nf.y,h.x,h.y)>dd(q.x,q.y,h.x,h.y)+400){tx=h.x;ty=h.y+12}else{tx=q.x+dx/dl*45;ty=q.y+dy/dl*45}hvQMove(A,q,tx,ty);return}
 // home by the heart (eggs are laid beside her); without a heart she stays where the new one grows
 const hm=typeof ugQueenHome==='function'?ugQueenHome(A):null,hx=hm?hm[0]:h?h.x:q.x,hy=hm?hm[1]:h?h.y+14:q.y;if((h||hm)&&dd(q.x,q.y,hx,hy)>30*30&&(!nf||ns>50*50)&&q.ord!=='move')hvQMove(A,q,hx,hy)}
function hvQMove(A,q,x,y){if(!hvAct(A,.5))return;q.ord='move';q.tx=clamp(x,8,WW-8);q.ty=clY(y,8);q.gx=q.tx;q.gy=q.ty;q.tgt=null;q.ptx=NaN}

// ---------------- orbit: the flock goes up when it can hurt the fleet, comes home when it is losing ----------------
function hvSpace(A,Q){const F=HVA,m=G.ms,now=G.t;if(!G.vxOn||!m||m.dead||brCanAscend())return;const T=spThreat(),up=F.up.length;
 const rd=F.flock.filter(e=>spCanAscend(e));let rp=0;for(const e of rd)rp+=e.type==='ultra'?8:e.type==='lancer'?1.6:1;
 const h=F.heart,dying=h&&h.hp<h.mhp*.35&&A.thr&&A.thr.home;
 if(up){// a fight is on in orbit: reinforce it, or bring the flock home to heal when it is lost (or the heart needs it)
  if((T.ratio<(Q.micro?.45:.3)&&T.ms>.3)||(dying&&T.ratio<.8)){if(hvAct(A,1)){const R=hvRally();brOrderReturn(F.up,R[0],R[1]);A.flT=now}return}
  if(rd.length&&(rp>=3||rd.some(e=>e.type==='ultra'))&&!dying&&hvAct(A,1))brOrderAscend(rd);return}
 if(now-A.flT<25||dying||!rd.length)return;
 const need=Math.min(Q.orbP*(.55+.25*T.aeg+.12*T.wh)*(T.ms<.5?.7:1),hvFlockRes(Q)*.43);
 if((rp>=need||rp>=8&&F.sup>=F.cap-4)&&!(A.thr&&A.thr.on&&A.thr.home)&&hvAct(A,1)){brOrderAscend(rd);A.fp0=rp}}

// ---------------- campaign reinforcements ----------------
// (a seedstone brings ground broods past the supply cap: on the way to the super broods it is let go unless the hive
// is attacked, so the flock keeps its room)
function hvReinf(A,Q){if(!Q.rf||!cmpCanCall(0))return;const left=cmpRfLeft(0),F=HVA,home=A.thr&&A.thr.on&&A.thr.home;
 let fs=0;for(const e of F.flock)fs+=e.d.sup||0;for(const e of F.up)fs+=e.d.sup||0;
 const plan=brSuperOK()||brPoolAsc()||G.lv>=BRC.pool.lv-1&&G.stats.time>=Q.planT;
 if(!home&&plan&&F.sup-fs+8>hvCapMax(Q)-hvFlockRes(Q))return;
 if(left<4||home||G.pre||A.st==='push'||A.v5&&A.v5.ph==='wave'){if(hvAct(A,1))cmpCall(0)}}

// ---------------- summary for tests ----------------
function hvIntel(){const A=G.hv||{},iv=A.iv||{u:{},b:{},z:{},pg:[]},F=HVA;let u=0,b=0,z=0,cp=0;for(const k in iv.u)u++;for(const k in iv.b){b++;if(iv.b[k][0]==='hq')cp++}for(const k in iv.z)z++;
 return{st:A.st,tg:A.tg?A.tg[3]+A.tg[2]:'',pushes:A.pushes|0,thr:A.thr&&A.thr.on?Math.round(A.thr.p)+(A.thr.home?'H':''):'',units:u,blds:b,cps:cp,zones:z,pings:(iv.pg||[]).length,
  dT:A.dT|0,res:A.res|0,ap:Math.round((A.ap||0)*10)/10,army:F.army.length,flock:F.flock.length,up:F.up.length,pow:Math.round(hvPow(F.army))}}

// ===================== v4: THE DOMINION UPDATE (the hive AI, phase 2) =====================
// Everything v4 added, played through the same calls as the brood buttons and keys (SYMMETRY RULE), with fog of war:
//  - LARVAE: larvae take no supply, so the hive keeps a larva bank (AUTO); before and during a big fight with the supply
//    full it switches to FILL (eggs up to the egg limit wait ready for a larva slot) so losses are replaced at once
//    (brSetAutoLay, like the AUTO button). The supply it plans with includes the tier capacity bonus of a RED/BLACK world
//    (hv4Cap); free blister skitters (e.free) take none.
//  - OVERGROW: drones turn rocks and trees between the hive and VERTX into HIVE BLISTERS (terOrder, like OVGRW): short cuts
//    for the brood over ridges and toward the push target, cover by the spore towers and gut pits, skitters inside that
//    burst out on VERTX (hv4Blister). Knowledge of the ground is the map a player sees (terTargets / terOnLine).
//  - SELL: a remote structure that VERTX in sight are about to overrun, while the army cannot save it, is dissolved for its
//    refund (and VERTX lose the bounty). Never under fire: bldSellWhy refuses within 2.5 s of a hit, as for a player. A gut
//    pit by a dead fungus field is sold to fund the next step (hv4Sell).
//  - SPORE TOWER II/III once the VENOM STRAINS perk allows (bldTurretUp, the EVOLVE button): front towers first (hv4Towers).
//  - THE EMPRESS: DOMINION (eliteDominion, key G) when the catch is worth it (walkers weigh 2, a hurt Empress casts sooner);
//    she steps toward a VERTX clump that comes for the hive to catch more of it (hv4Empress). elAI leaves her to this AI.
//  - TIERS: own and enemy strength estimates carry the tier bonus the HUD tag shows (hv4K).
//  - METEOR INVASION (the brood attacks a VERTX world): no rush at the landing zone. The army holds at the seed, spore towers
//    go up at once, it scouts, and it strikes once built up and clearly stronger than the base it knows of; the base's
//    PROGRESS minutes (shown on the planet panel) set how much it expects there before it has seen it (hv4Hold, hv4Guard).
//  - WATCH TOWERS and JEEPS (VERTX, v4 watch): a remembered watch tower counts with its snipers' reach (150) wherever the
//    hive weighs VERTX strength (targets, blister spots, pits), and it is a raid target worth more than a turret (it spots
//    the brood for VERTX and stands outside the command post rings). A jeep in sight counts as the infantry it may carry;
//    brood close to one focus it (the passengers fall out hurt) while it is at the hive or right by them (hv4Jeeps).
//    The scout skips waypoints under a known tower (hv4Avoid).
//  - SUPER BROOD PLAN: in a meteor invasion (little DNA comes) only half the supply it keeps for reavers and lancers stays
//    free until the DNA for the next ascension is in sight, so the biomass does not sit idle (hv4Plan).
//  - ORDERS: group orders go through aiMove/navOrder only for the units that do not have them yet, and units that arrived
//    in the group's area are left alone (hv4Need), so a group keeps its formation slots and arrival bookkeeping.
// State: G.hv.v4 = {bl blisters ordered, blT, sell, sv (biomass from sales), twu (tower levels), dom (casts), domN (troops
//   turned), fill (FILL switches), fT (s in FILL), mL (meteor landing time), mb (VERTX base ping), mt (meteor towers), eT}.
// Knobs (decision quality only), rows EASY, NORMAL, HARD, EXTREME:
//  fillN: extra larvae and eggs it banks for a fight (0 = never FILL); fillE: most eggs while it fills; blN: most hive
//  blisters (+1 per 1500 biomass banked above blX: a big bank with the supply full buys ground the army can use);
//  blT: s between new blisters; blB: biomass kept beyond the reserve before it overgrows; sell: 1 sells doomed remote
//  structures and dead pits; twU: 0..1 how eagerly it evolves towers; twB: biomass kept beyond the reserve for that;
//  domW: DOMINION catch weight it waits for; domV: or a catch this valuable (HVPOW); domM: Empress footwork (0 none,
//  1 toward clumps at the hive, 2 also near her army); metHold: s it holds at the seed after a meteor landing; metTw:
//  spore towers it raises at once by the seed; metK: caution against an unscouted VERTX base (x its PROGRESS estimate);
//  metSac: extra brood sacs it plans for in a meteor invasion (it attacks a developed world from nothing).
const HVQ4=[
 {fillN:0,fillE:10,blN:0,blX:0,blT:999,blB:250,sell:0,twU:.35,twB:200,domW:3,domV:4,domM:0,metHold:45,metTw:1,metK:.6,metSac:1},
 {fillN:8,fillE:14,blN:3,blX:2000,blT:75,blB:150,sell:1,twU:.8,twB:100,domW:4,domV:5,domM:1,metHold:180,metTw:2,metK:1,metSac:6},
 {fillN:12,fillE:16,blN:5,blX:1500,blT:45,blB:110,sell:1,twU:1,twB:60,domW:5,domV:6.5,domM:1,metHold:120,metTw:2,metK:1.2,metSac:4},
 {fillN:14,fillE:18,blN:7,blX:1200,blT:30,blB:90,sell:1,twU:1,twB:50,domW:5,domV:6.5,domM:2,metHold:60,metTw:3,metK:1.2,metSac:4}];
function hvQ4(){return HVQ4[Math.min(hvD(),3)]}
// watch tower (2 garrison snipers, MK II 4) and jeep (no gun, up to 6 infantry inside, unseen) in the strength estimates
HVPOW.watch=4.5;HVPOW.jeep=2.5;
function hv4Reach(t){return t==='watch'?130:20}// how far past r a remembered building still shoots
// the share of the super brood reserve it keeps free. A meteor invasion brings little DNA: until the DNA for the next
// ascension step is in sight it keeps half (room for a flock later), so the supply does not sit empty with the biomass banked
function hv4Plan(sb){const F=HVA;if(!hv4Met()||sb||G.brHA||F.pool&&F.pool.bAscT>0||F.heart&&F.heart.bAscT>0)return 1;
 return G.dna>=(brPoolAsc()?BRC.heart.dna:BRC.pool.dna)*.75?1:.5}
// the scout skips a waypoint under a known watch tower's snipers (it has seen that ground already)
function hv4Avoid(A,x,y){const iv=A.iv;for(const k in iv.b){const b=iv.b[k];if(b[0]==='watch'&&dd(b[1],b[2],x,y)<140*140)return true}return false}
function hv4TgtV(t){return t==='watch'?5:0}// target value: a spotter outside the command post rings
function hv4S(A){const V=A.v4;if(V&&V.v===1)return V;return A.v4={v:1,bl:0,blT:-99,sell:0,sv:0,twu:0,dom:0,domN:0,fill:0,fT:0,mL:0,mb:null,mt:0,eT:-99,sT:-99,qT:-99}}
// the turn's v4 part (after the v3 turn)
function hv4Turn(A,Q){const V=hv4S(A),Q4=hvQ4();if((G.brAuto|0)===2)V.fT+=DIFF[hvD()].aiT;
 if(hv4Met())hv4MetTick(A,Q,Q4,V);
 if(hv4Met()&&typeof pfHive==='function')pfHive(A,Q,V);// PLANETFALL: aim from orbit, the early pool (07y)
 hv4Empress(A,Q,Q4,V);hv4Jeeps(A,Q,V);hv4Sell(A,Q,Q4,V);hv4Towers(A,Q,Q4,V);hv4Blister(A,Q,Q4,V)}

// ---------------- supply: tier capacity, the sac plan ----------------
function hv4Cap(){return typeof frontCap==='function'?frontCap(0):0}
function hv4SacX(Q){return Q.sacX+(hv4Met()?hvQ4().metSac:0)+hv5SacB()}
// the tier bonus on strength (both sides know it: the THREAT / LEVEL tag): health and damage x k, BLACK armour for VERTX,
// BLACK regeneration and speed for the brood
function hv4K(t){if(!G||!G.fr||typeof FRM==='undefined')return 1;let k=FRM.k[t]||1;if(t===1&&FRM.arm[1])k*=1.15;if(t===0&&FRM.reg[0])k*=1.1;return k}

// ---------------- orders that keep navOrder's groups whole ----------------
// the units of list that need the order (mode to x,y): a unit already on that order (its group goal, or its own goal, within
// 40 px) or standing idle inside the group's area keeps what it has
function hv4Need(list,x,y,mode){const out=[],R=16+Math.sqrt(list.length)*7.5,R2=R*R,G2=NV&&NV.grp;
 for(const e of list){if(e.dead)continue;
  if(e.ord===mode){const g=G2&&e.grp?G2.get(e.grp):null;if(g&&g.m===mode&&dd(g.x,g.y,x,y)<=40*40)continue;if(!g&&dd(e.gx,e.gy,x,y)<=40*40)continue}
  else if((e.ord==='idle'||e.ord==='hold')&&!e.tgt&&dd(e.x,e.y,x,y)<=R2)continue;
  out.push(e)}
 return out}

// ---------------- larvae: the bank, FILL before fights ----------------
// a big fight: a push is on, or VERTX with real strength are at the hive
function hv4Fight(A){return A.st==='push'||!!(A.v5&&A.v5.ph==='wave')||!!(A.thr&&A.thr.on&&A.thr.p>=4)}
// returns true (handled). AUTO keeps the bank; FILL while a fight runs with the supply full and the larva slots taken (the
// eggs wait ready and hatch the moment losses free a slot). Off when the queen is away, biomass is short, or the bank is full.
function hv4Eggs(A,Q){const F=HVA,Q4=hvQ4(),V=hv4S(A),lar=F.larvae.length,eg=F.eggs,free=F.cap-F.sup;
 const fight=Q4.fillN>0&&hv4Fight(A)&&free<=6,want=Q.eggT+(G.lv>=4?2:0)+(G.bio>400?2:0)+(fight?Q4.fillN:0),eMax=fight?Q4.fillE:10;
 // larvae take no supply, but outside a fight a larva is only worth its egg while the free supply can turn it into a brood
 const room=fight?want:Math.max(2,Math.min(want,free)),on=!!F.queen&&lar+eg<want&&eg<eMax&&lar<room&&G.bio>=10+A.res*.35&&(free>=1||fight);
 const m=on?(fight&&G.bio>=A.res+120&&lar+eg+brClutch()>brLarvaMax()?2:1):0;
 V.eMax=eMax;V.bank=want;V.fg=fight?1:0;
 if((G.brAuto|0)!==m&&hvAct(A,.5)){brSetAutoLay(m);if(m===2)V.fill++}return true}
// between macro rounds: off once the eggs reach the limit it set, or the bank outgrows what it wants
function hv4EggStop(A){const F=HVA,V=hv4S(A),em=V.eMax||10,n=F.larvae.length+F.eggs,lim=V.fg?(V.bank||0)+2:Math.max(2,F.cap-F.sup);
 if(G.brAuto&&(F.eggs>=em||n>lim)&&hvAct(A,.5))brSetAutoLay(false);return true}

// ---------------- OVERGROW: hive blisters ----------------
// one blister at a time, every blT s, while biomass is spare: rocks and trees 60-200 px out from the heart on the VERTX side,
// best on a ridge (the brood crosses where VERTX cannot), on the way to the push target, by a tower or a gut pit
function hv4Blister(A,Q,Q4,V){if(!Q4.blN||typeof terOrder!=='function'||!G.ter||!G.vxOn)return;const F=HVA,h=F.heart,now=G.t;
 if(!h||h.prog<1||now-V.blT<Q4.blT||A.thr&&A.thr.on&&A.thr.home||F.drones.length<8)return;
 let have=0;for(const b of F.blds)if(b.type==='blister')have++;for(const j of G.ter.j)if(j.t===0&&j.k==='ovg')have++;
 if(have>=Q4.blN+(Q4.blX&&G.bio>Q4.blX?Math.min(Q4.blN,Math.floor((G.bio-Q4.blX)/1500)+1):0))return;V.blT=now-Q4.blT*.7;// look again in a while when nothing fits
 const hx=h.x,hy=h.y,fx=F.front[0],fy=F.front[1],tg=A.tg,line=tg?terOnLine(hx,hy,tg[0],tg[1],5,0):null;
 let best=null,bs=2;
 for(const o of terTargets(0,'ovg',hx,hy,200)){const dx=o.x-hx,dy=o.y-hy,dl=Math.sqrt(dx*dx+dy*dy)||1;if(dl<60)continue;const al=(dx*fx+dy*fy)/dl;if(al<.1)continue;
  if(hvPowAt(A,o.x,o.y,90)>.8)continue;// VERTX about: the drones would not live through it
  let s=al*2;if(line&&line.indexOf(o)>=0)s+=4;
  let ridge=0;for(const k of MAP.rocks)if(k!==o&&dd(k.x,k.y,o.x,o.y)<(k.r+o.r+14)*(k.r+o.r+14))ridge++;s+=Math.min(3,ridge)*1.2;
  for(const t of F.towers){const r=(t.s.rng||48)+o.r;if(dd(t.x,t.y,o.x,o.y)<r*r){s+=2;break}}
  for(const p of F.pits)if(dd(p.x,p.y,o.x,o.y)<70*70){s+=1.5;break}
  s*=(1-Math.min(.5,dl/400))*40/terCost(o,'ovg');if(s>bs){bs=s;best=o}}
 if(!best)return;const c=terCost(best,'ovg');if(G.bio<c+A.res+Q4.blB)return;
 const ws=F.drones.filter(e=>e.st==='gather'&&!e.fle&&!e.hvr&&!e.tj).sort((a,b)=>dd(a.x,a.y,best.x,best.y)-dd(b.x,b.y,best.x,best.y)).slice(0,2);
 if(!ws.length||!hvAct(A,2))return;
 const j=terOrder(ws,best,'ovg');if(j){V.blT=now;if(TER.newJob)V.bl++}}

// ---------------- SELL ----------------
// doomed: a structure away from the heart with VERTX in sight right next to it, far stronger than what is there to save it,
// and the army is not coming. Sold before the first hit (the rules forbid selling under fire), so VERTX get no bounty.
// A gut pit whose fungus is gone (no drone works there, nothing of the brood stands on its creep) funds the next step.
function hv4Sell(A,Q,Q4,V){if(!Q4.sell||typeof bldSell!=='function'||G.t-V.sT<1.5)return;V.sT=G.t;const F=HVA,h=F.heart;if(!h)return;
 const myP=hvPow(F.army),T=A.thr,D=[],B=[];
 for(const e of F.blds){if(e.dead||e.type==='heart'||e.type==='blister'||e.type==='pool'&&(e.bAsc||e.bAscT>0))continue;
  if(typeof UGB==='number'&&e.y>UGB||dd(e.x,e.y,h.x,h.y)<110*110||bldSellWhy(e))continue;B.push(e)}// the underhive nest is never sold
 // doomed: a seen VERTX force at it that its defenders (army close by, spore towers that stay) cannot stop, and no army coming
 const doom=(e,r)=>{let near=0,cl=1e18;for(const o of HVA.seen){if(o.dead||o.d.bld||o.z>3)continue;const v=dd(o.x,o.y,e.x,e.y);if(v<r*r){near+=HVPOW[o.type]||1;if(v<cl)cl=v}}
  if(near<3||cl>(r-15)*(r-15))return 0;near*=hv4K(1);
  let def=0;for(const u of F.army)if(dd(u.x,u.y,e.x,e.y)<110*110)def+=(HVPOW[u.type]||.5)*hv4K(0);for(const t of F.towers)if(t!==e&&D.indexOf(t)<0&&dd(t.x,t.y,e.x,e.y)<60*60)def+=2.4*bldLevel(t);
  const coming=T&&T.on&&dd(T.x,T.y,e.x,e.y)<130*130&&(T.home||myP>=T.p*.9);
  return near>=def*1.6+2&&!(coming&&near<myP*1.2)};
 for(const e of B)if(doom(e,100))D.push(e);
 // what stands right behind a doomed one goes too (the same force rolls on, and its eyes are gone)
 if(D.length)for(const e of B)if(D.indexOf(e)<0&&D.some(d=>dd(d.x,d.y,e.x,e.y)<70*70)&&doom(e,170))D.push(e);
 if(D.length){for(const e of D){if(!hvAct(A,1))return;const v=bldSell(e);if(v){V.sell++;V.sv+=v}}return}
 if(A.c%9||G.bio>=A.res||A.res<=0)return;
 for(const p of F.pits){if(p.prog<1||bldSellWhy(p))continue;let left=0;for(const n of G.fungus)if(dd(n.x,n.y,p.x,p.y)<50*50)left+=n.amt;if(left>=40)continue;
  if(F.drones.some(e=>e.node&&dd(e.node.x,e.node.y,p.x,p.y)<50*50))continue;
  if(F.blds.some(b=>b!==p&&!b.dead&&b.type!=='blister'&&dd(b.x,b.y,p.x,p.y)<(p.cr||30)*(p.cr||30)))continue;
  if(!hvAct(A,1))return;const v=bldSell(p);if(v){V.sell++;V.sv+=v}return}}

// ---------------- spore tower II / III ----------------
function hv4Towers(A,Q,Q4,V){if(typeof bldTurretUp!=='function'||bldPerk(0,'tower')<1||!HVA.towers.length||A.c%3)return;
 if(Q4.twU<1&&Math.random()>Q4.twU)return;const F=HVA,T=A.thr;let best=null,bs=-1e18;
 for(const e of F.towers){if(e.dead||e.prog<1||e.bu||bldTurretUpOK(e))continue;if(G.bio<bldUpCost(e)+A.res+Q4.twB)continue;
  let s=-Math.sqrt(dd(e.x,e.y,F.home[0]+F.front[0]*60,F.home[1]+F.front[1]*60))-bldLevel(e)*40;if(T&&T.on)s-=Math.sqrt(dd(e.x,e.y,T.x,T.y))*.5;
  if(s>bs){bs=s;best=e}}
 if(best&&hvAct(A,1)&&bldTurretUp(best))V.twu++}

// ---------------- the Empress: DOMINION ----------------
function hv4Dominion(){return true}// elAI (07i) leaves the brood's DOMINION to this AI while it runs the brood
function hv4Empress(A,Q,Q4,V){if(typeof eliteEmpress!=='function')return;const q=eliteEmpress();if(!q||q.dead||q.sp||q.asc)return;
 const T=eliteDominionTargets();
 if(T.cd<=0&&T.n){let v=0,mech=0;for(const o of T.list){v+=HVPOW[o.type]||1;if(o.type==='mech')mech++}v*=hv4K(1);
  const hurt=q.hp<q.mhp*.5;
  if((T.w>=Q4.domW||v>=Q4.domV||hurt&&T.w>=2||mech&&T.w>=Q4.domW-1)&&hvAct(A,1)){const n=eliteDominion();if(n){V.dom++;V.domN+=n}return}}
 // footwork: walk toward a VERTX clump at the hive (or by her army) when DOMINION is about ready and she is healthy
 if(!Q4.domM||T.cd>4||q.hp<q.mhp*.55||G.t-V.qT<2)return;const h=HVA.heart,R=(typeof ELC!=='undefined'?ELC.domR:70)+q.r;
 let bx=0,by=0,bw=0;
 for(const o of HVA.seen){if(o.dead||o.d.bld||o.d.fly||o.z>3||o.type==='medic'||o.dom>0)continue;const s=dd(o.x,o.y,q.x,q.y);if(s>160*160)continue;
  if(Q4.domM<2&&!(h&&dd(o.x,o.y,h.x,h.y)<150*150))continue;
  let w=0;for(const p of HVA.seen)if(!p.dead&&!p.d.bld&&!p.d.fly&&p.z<=3&&p.type!=='medic'&&dd(p.x,p.y,o.x,o.y)<50*50)w+=p.type==='mech'?2:1;
  if(w>bw){bw=w;bx=o.x;by=o.y}}
 if(bw<Q4.domW)return;const dx=bx-q.x,dy=by-q.y,dl=Math.sqrt(dx*dx+dy*dy)||1;if(dl<R*.75)return;
 V.qT=G.t;hvQMove(A,q,q.x+dx/dl*(dl-R*.55),q.y+dy/dl*(dl-R*.55))}

// ---------------- METEOR INVASION ----------------
// the brood attacks a world VERTX holds: it came down in meteors, with no base of its own
function hv4Met(){const F=G&&G.fr;return!!(F&&F.inv==='meteor'&&F.hold===1)}
// hold at the seed: in the meteors, then Q4.metHold s after the landing (the army defends the seed meanwhile)
function hv4Hold(A,Q,myP){if(!hv4Met())return false;const V=hv4S(A),M=G.fr.met;if(M&&M.ph!=='done')return true;if(!V.mL)return true;return G.t-V.mL<hvQ4().metHold}
// what it expects at a target in a meteor invasion: the known guard, but at least the share of the base's PROGRESS (shown on
// the planet panel) it has not scouted yet near the VERTX base (its landing ping), less once it has seen the base
function hv4Guard(A,t,g){if(!hv4Met())return g;const V=hv4S(A),Q4=hvQ4(),b=V.mb;if(!b)return g;
 const near=dd(t[0],t[1],b[0],b[1])<220*220;let cps=0;for(const k in A.iv.b)if(A.iv.b[k][0]==='hq')cps++;
 const est=(6+2.4*(G.fr.tmin||0))*(1+Math.min(1,(G.t-(V.mL||G.t))/900))*hv4K(1)*Q4.metK*(cps?.55:1)*(near?1:.35);
 return Math.max(g,est)}
function hv4MetTick(A,Q,Q4,V){const M=G.fr.met;if(M&&M.ph!=='done')return;const F=HVA,h=F.heart;
 if(!V.mL){V.mL=G.t;const l=G.h&&G.h.lz;if(l)V.mb=[l.x|0,l.y|0];A.st='hold';A.pCd=G.t+Q4.metHold}
 // spore towers by the seed at once (the economy waits for them)
 if(!h||h.prog<1||V.mt>=Q4.metTw||G.t-V.eT<3)return;let n=0;for(const t of F.towers)n++;for(const s of F.sites)if(s.type==='tower')n++;if(n>=Q4.metTw){V.mt=n;return}
 if(G.bio<DEF.tower.cost)return;const sp=hvBuildSpot(A,Q,'tower');if(!sp)return;
 const dr=hvNear(F.drones,sp[0],sp[1],e=>e.st!=='build'&&!e.fle&&!e.hvr&&!e.tj);if(!dr||!hvAct(A,2))return;
 if(brBuildAt('tower',sp[0],sp[1],dr)){V.eT=G.t;V.mt=n+1}}

// ---------------- jeeps: focus a seen jeep at the hive or right by the brood ----------------
// (like selecting the brood near it and tapping the jeep: the ATTACK order through canHit, one action per group)
function hv4Jeeps(A,Q,V){if(!Q.micro||G.t-(V.jT||0)<1)return;V.jT=G.t;const F=HVA,h=F.heart;
 for(const o of HVA.seen){if(o.dead||o.type!=='jeep'||o.hid)continue;
  const home=h&&dd(o.x,o.y,h.x,h.y)<130*130,R=home?90:45,L=[];
  for(const e of F.army){if(e.dead||e.hvr||e.tgt===o||!canHit(e,o)||e.tgt&&!e.tgt.dead&&e.tgt.type!=='jeep'&&dd(e.tgt.x,e.tgt.y,e.x,e.y)<30*30)continue;
   const v=dd(e.x,e.y,o.x,o.y);if(v<R*R)L.push([v,e])}
  if(!L.length)continue;L.sort((a,b)=>a[0]-b[0]);const n=Math.min(L.length,Q.micro>1?8:5);if(!hvAct(A,1))return;
  for(let i=0;i<n;i++){const e=L[i][1];e.ord='attack';e.tgt=o;e.otg=null;e.brk=null;e.fk=0;e.grp=0;e.tx=o.x;e.ty=o.y;e.ptx=NaN;e.gx=o.x;e.gy=o.y}
  V.jk=(V.jk|0)+1}}

// summary of the v4 behaviour (tests)
function hv4Intel(){const A=G.hv||{},V=A.v4||{};let bl=0,tw=[0,0,0];for(const e of ENTS)if(!e.dead&&e.t===0){if(e.type==='blister')bl++;else if(e.type==='tower')tw[Math.max(1,e.lvl|0)-1]++}
 return{bl:V.bl|0,blNow:bl,sell:V.sell|0,sv:V.sv|0,twu:V.twu|0,tw:tw,dom:V.dom|0,domN:V.domN|0,fill:V.fill|0,fT:Math.round(V.fT||0),jk:V.jk|0,auto:G.brAuto|0,met:hv4Met()?1:0,mL:Math.round(V.mL||0),mt:V.mt|0}}

// ===================== v4.1: THE SIEGE (the hive AI, phase 3) =====================
// A fortified VERTX base (turrets, pylons, command posts, watch towers) is no longer fed one push at a time, and the bank no
// longer sits idle. Same buttons, costs and fog as a brood player (SYMMETRY RULE):
//  - SCOUT: with no skitter or reaver a borer or a spitter scouts; in a meteor invasion the army walks up to a staging point
//    toward the VERTX landing zone, so its own eyes (and the titans, 90 px) find the base.
//  - MASS: the army gathers at a STAGING point out of reach of every defence it knows (of watch towers too when it can),
//    waits for the supply to fill (or a time limit), plants a gut pit just behind it (creep to heal on) and spore towers on
//    that creep (the towers creep forward).
//  - TITANS: brutes swell into BILE TITANS (the TITAN button) for a siege, and when the bank is big. They shell the
//    defences from beyond their reach while the army holds the staging line and meets the sallies (BOMB).
//  - WAVE: then the whole army commits at once, from two sides (a second group swings round a flank point 55 degrees off
//    the axis), defences first (the one nearest the staging point), then the command posts. FRENZY, SCREAM and DOMINION
//    come from the queen and Empress code as before.
//  - HEAL: a spent wave falls back to the staging creep (or home), heals, refills, and goes again.
//  - DODGE: units in a visible orbital strike marker step out of it.
//  - FIRE: broods shot by a visible gun they cannot reach (snipers outrange their sight) charge it.
//  - WINDOW: right after it beats a real attack on its hive it strikes back at once (VERTX has just lost its army).
//  - BANK: spare biomass becomes titans, more spore towers and more brood sacs instead of sitting in the bank.
//  - METEORS: a meteor army masses at the staging point while it holds after the landing, then sieges (no first-push wait).
// State: G.hv.v5 = {ph ('' | mass | bomb | wave | heal), t0, bx,by (base), sx,sy (staging), ux,uy (axis base -> staging),
//   w (waves), p0, tg (target building id), fp (forward pit id), win, dfP, dfT, n:{...} counters}.
// Knobs (decision quality only), rows EASY, NORMAL, HARD, EXTREME:
//  sg: 1 sieges; minB: known defence strength (HVPOW) that makes a base worth a siege; full: supply share it waits for;
//  massT: most s it masses; heal: health share it heals to; bombT: most s the titans shell before the wave (0: no shelling
//  phase); flank: 1 two-sided waves; dodge: 1 steps out of strike markers; fwd: 1 forward gut pit; fwT: forward towers;
//  tiN: titans it wants for a siege; tiB: biomass over the reserve before it swells one; tiK: one more titan per this much
//  bank (0: none); twK: one more home spore tower per this much bank; twX: most of those extra towers; sacK, sacX: the
//  same for extra brood sacs (supply up to the 120 limit); fire: s between checks for shooters to charge (0: never);
//  win: 1 strikes back after a won defence.
// v4.1 balance: HARD sieges like EXTREME (longer shelling, titans sooner, more towers from the bank, quicker to charge a
// sniper) and, like NORMAL, its bank buys up to 2 more brood sacs; EXTREME stays faster in everything else (HVQ).
// Measured in AI-vs-AI matches: once the VERTX AI answered the titans it won about 70% of HARD matches against the old
// HARD row, and still did with the siege knobs alone; the second bank sac brought it to about 45%.
const HVQ5=[
 {sg:1,minB:9,full:.65,massT:70,heal:.6,bombT:0,flank:0,dodge:0,fwd:0,fwT:0,tiN:1,tiB:300,tiK:0,twK:0,twX:0,sacK:0,sacX:0,fire:0,win:0},
 {sg:1,minB:7,full:.85,massT:150,heal:.8,bombT:70,flank:1,dodge:1,fwd:1,fwT:2,tiN:3,tiB:150,tiK:4000,twK:1200,twX:4,sacK:2000,sacX:2,fire:1.5,win:1},
 {sg:1,minB:6,full:.9,massT:170,heal:.85,bombT:90,flank:1,dodge:1,fwd:1,fwT:3,tiN:2,tiB:80,tiK:5000,twK:900,twX:6,sacK:2500,sacX:2,fire:.6,win:1},
 {sg:1,minB:6,full:.9,massT:170,heal:.85,bombT:90,flank:1,dodge:1,fwd:1,fwT:3,tiN:2,tiB:80,tiK:5000,twK:900,twX:6,sacK:2500,sacX:1,fire:.6,win:1}];
function hvQ5(){return HVQ5[Math.min(hvD(),3)]}
function hv5S(A){const S=A.v5;if(S&&S.v===1)return S;return A.v5={v:1,ph:'',t0:0,bx:0,by:0,sx:0,sy:0,ux:0,uy:1,w:0,p0:0,tg:0,fp:0,win:-99,dfP:0,dfT:-99,bT:-99,pT:-99,sT:-99,oT:-99,oB:null,est:0,
 n:{mass:0,bomb:0,wave:0,heal:0,swell:0,dodge:0,fire:0,fpit:0,ftw:0,btw:0,win:0}}}
// how far a remembered VERTX building reaches (gun range + a little; a watch tower's snipers 150)
const HV5R={turret:58,pylon:58,hq:70,citadel:96,outpost:0,watch:154};
// the fortified base it knows: the densest cluster of remembered defences (strength by HVPOW); in a meteor invasion an
// unscouted base is the landing zone ping with the PROGRESS estimate. null: nothing worth a siege.
function hv5Base(A,Q5){const iv=A.iv,D=[];for(const k in iv.b){const b=iv.b[k];if(b[4]||!HV5R.hasOwnProperty(b[0]))continue;D.push(b)}
 let best=null,bp=0;for(const c of D){let p=0;for(const b of D)if(dd(b[1],b[2],c[1],c[2])<130*130)p+=HVPOW[b[0]]||2;if(p>bp){bp=p;best=c}}
 if(best&&bp>=Q5.minB){let x=0,y=0,w=0;for(const b of D)if(dd(b[1],b[2],best[1],best[2])<130*130){const v=HVPOW[b[0]]||2;x+=b[1]*v;y+=b[2]*v;w+=v}return{x:x/w,y:y/w,p:bp,est:0}}
 if(hv4Met()){const V=hv4S(A);if(V.mb&&!best)return{x:V.mb[0],y:V.mb[1],p:hv4Guard(A,[V.mb[0],V.mb[1]],0),est:1}}
 return null}
// the staging point: on the way from the base toward home, out of reach of every known defence (+26), watch towers
// included when such a spot exists; reachable on foot from home
function hv5Stage(A,B){const F=HVA,iv=A.iv,hx=F.home[0],hy=F.home[1];let dx=hx-B.x,dy=hy-B.y;const L=Math.hypot(dx,dy)||1;dx/=L;dy/=L;
 const D=[];for(const k in iv.b){const b=iv.b[k];const r=HV5R[b[0]];if(r)D.push([b[1],b[2],r])}
 const safe=(x,y,ww)=>{for(const d of D){if(!ww&&d[2]>120)continue;const m=(B.est?60:d[2])+26;if(dd(x,y,d[0],d[1])<m*m)return false}return true};
 const walk=(x,y)=>!inPool(x,y)&&!brRockAt(x,y)&&navReach(hx,hy,x,y,0);
 for(const ww of[1,0]){for(let s=B.est?150:60;s<=Math.min(L,340);s+=8){const x=clamp(B.x+dx*s,10,WW-10),y=clY(B.y+dy*s,10);if(safe(x,y,ww)&&walk(x,y))return[x,y,dx,dy]}}
 return[clamp(B.x+dx*Math.min(L,200),10,WW-10),clY(B.y+dy*Math.min(L,200),10),dx,dy]}
// the next wave target: the remembered defence (then command post, outpost) nearest the staging point, in the base
function hv5Target(A,S){const iv=A.iv;let b=null,bs=1e18,bid=0;
 for(const k in iv.b){const r=iv.b[k];if(dd(r[1],r[2],S.bx,S.by)>170*170)continue;const t=r[0];if(t==='fence'||t==='gate')continue;
  const s=Math.sqrt(dd(r[1],r[2],S.sx,S.sy))+(t==='hq'||t==='citadel'?45:t==='outpost'?30:HV5R[t]?0:60)+(r[4]?15:0);if(s<bs){bs=s;b=r;bid=+k}}
 return b?[b[1],b[2],bid]:null}
// a push target inside the fortified base is the siege's: no lone push into it
function hv5Owns(A,tg){const Q5=hvQ5();if(!Q5.sg||!G.vxOn)return false;const S=hv5S(A);if(G.t-S.oT>=4){S.oT=G.t;S.oB=hv5Base(A,Q5)}const B=S.oB;
 return!!B&&!B.est&&dd(tg[0],tg[1],B.x,B.y)<150*150}
function hv5Busy(A){const S=A.v5;return!!(S&&(S.ph==='bomb'||S.ph==='wave'||S.ph==='heal'||S.ph==='mass'&&hv4Met()))}
function hv5Stop(A){const S=hv5S(A);if(S.ph)S.ph=''}
function hv5Go(A,S,ph){S.ph=ph;S.t0=G.t;S.fl=0;S.n[ph]=(S.n[ph]|0)+1}
// the siege takes the main army (true = handled this turn). Called from hvArmy's holding step; hold: mass only (a meteor
// army still holding after its landing)
function hv5Army(A,Q,main,myP,R,hold){const Q5=hvQ5(),S=hv5S(A),now=G.t,F=HVA;if(!Q5.sg||!G.vxOn||main.length<4)return false;
 if(now-S.bT>=4||!S.ph){S.bT=now;const B=hv5Base(A,Q5);if(!B){if(S.ph)S.ph='';return false}
  S.bx=B.x;S.by=B.y;S.est=B.est;const st=hv5Stage(A,B);S.sx=st[0];S.sy=st[1];S.ux=st[2];S.uy=st[3]}
 if(!S.ph)hv5Go(A,S,'mass');
 const T=[],U=[];for(const e of main)(e.type==='titan'||e.type==='tswell'?T:U).push(e);
 const fp=S.fp?hvById(S.fp):null,hx=fp&&fp.prog>=1?fp.x:R[0],hy=fp&&fp.prog>=1?fp.y:R[1];
 let hp=0;for(const e of main)hp+=e.hp/e.mhp;hp/=main.length;
 switch(S.ph){
 case'mass':case'heal':{
  const atH=S.ph==='heal'&&!(fp&&fp.prog>=1),px=atH?hx:S.sx,py=atH?hy:S.sy;
  hvGo(A,main.filter(e=>e.type!=='tswell'&&dd(e.x,e.y,px,py)>40*40),px,py,S.ph==='heal'&&now-S.t0<20?'move':'amove');
  let near=0;for(const e of main)if(dd(e.x,e.y,px,py)<70*70)near++;
  const swell=T.some(e=>e.type==='tswell'),full=F.sup>=F.cap*Q5.full-2,win=now-S.win<40,lim=now-S.t0>(S.ph==='heal'?Q5.massT*.7:Q5.massT);
  if(hold)return true;
  const ready=(win&&myP>=Q.minP)||(!swell&&near>=main.length*.75&&(full&&hp>=Q5.heal||lim)&&myP>=Q.minP);
  if(!ready)return true;
  if(win)S.n.win++;
  if(!win&&Q5.bombT&&!S.est&&T.some(e=>e.type==='titan')){hv5Go(A,S,'bomb');return true}
  hv5Go(A,S,'wave');S.p0=myP;S.w++;S.tg=0;return true}
 case'bomb':{
  // titans walk at the nearest known defence and stop to shell it from beyond its reach; the army holds the staging line
  const tg=hv5Target(A,S),ti=T.filter(e=>e.type==='titan');if(!ti.length||!tg||now-S.t0>Q5.bombT){hv5Go(A,S,'wave');S.p0=myP;S.w++;S.tg=0;return true}
  hvGo(A,ti,tg[0],tg[1],'amove');
  const gx=S.sx-S.ux*14,gy=S.sy-S.uy*14;hvGo(A,U.filter(e=>dd(e.x,e.y,gx,gy)>45*45),gx,gy,'amove');
  // the army is losing the staging line: go now
  if(myP<S.p0*.7&&S.p0){hv5Go(A,S,'wave');S.p0=myP;S.w++;S.tg=0}
  if(!S.p0)S.p0=myP;return true}
 case'wave':{
  if(myP<S.p0*Q.retK||now-S.t0>170){hv5Go(A,S,'heal');hvGo(A,main,fp&&fp.prog>=1?fp.x:R[0],fp&&fp.prog>=1?fp.y:R[1],'move');return true}
  let tg=S.tg&&A.iv.b[S.tg]?[A.iv.b[S.tg][1],A.iv.b[S.tg][2],S.tg]:null;if(!tg){tg=hv5Target(A,S);if(tg)S.tg=tg[2]}
  if(!tg){// nothing known left at the base: on to its centre, then the normal pushes take over
   if(dd(S.bx,S.by,...(hvCen(main)||[0,0]))<50*50){S.ph='';return false}tg=[S.bx,S.by,0]}
  if(T.length)hvGo(A,T.filter(e=>e.type==='titan'),tg[0],tg[1],'amove');
  if(!Q5.flank||U.length<8){hvGo(A,U,tg[0],tg[1],'amove');return true}
  // two sides: odd ids swing round a flank point first (14 s at most), even ids go straight in
  const g1=[],g2=[];for(const e of U)((e.id&1)?g2:g1).push(e);
  let bx=S.sx-tg[0],by=S.sy-tg[1];const bl=Math.hypot(bx,by)||1;bx/=bl;by/=bl;const a=(S.w&1?1:-1)*.96,ca=Math.cos(a),sa=Math.sin(a);
  const fx=clamp(tg[0]+(bx*ca-by*sa)*55,8,WW-8),fy=clY(tg[1]+(bx*sa+by*ca)*55,8),c2=hvCen(g2);
  hvGo(A,g1,tg[0],tg[1],'amove');
  if(now-S.t0<14&&c2&&dd(c2[0],c2[1],fx,fy)>28*28&&!S.fl)hvGo(A,g2,fx,fy,'amove');else{S.fl=1;hvGo(A,g2,tg[0],tg[1],'amove')}
  return true}}
 return false}
// every turn: strike dodging, the counter-strike window, titans, the forward pit and towers
function hv5Turn(A,Q){const Q5=hvQ5(),S=hv5S(A),F=HVA,now=G.t;if(!G.vxOn)return;
 // a home fight pauses the siege; a won home fight opens the window
 const T=A.thr;if(T&&T.on){if(T.home){S.dfP=Math.max(S.dfP,T.p);S.dfT=now}if(S.ph==='wave'||S.ph==='bomb')hv5Go(A,S,'mass')}
 else if(Q5.win&&S.dfP>=6&&now-S.dfT>3){const myP=hvPow(F.army);if(myP>=S.dfP*1.2&&myP>=Q.minP)S.win=now;S.dfP=0}
 if(Q5.dodge)hv5Dodge(A);
 hv5Fire(A,Q5,S);
 hv5Titans(A,Q,Q5,S);
 if(S.ph&&S.ph!=='wave'&&now-S.pT>=6){S.pT=now;hv5Fwd(A,Q,Q5,S)}}
// units standing in an orbital strike marker (the brood HUD shows them) step out, each by the nearest edge
function hv5Dodge(A){const F=HVA,now=G.t;for(const s of G.dir.strikes){if(s.hv5)continue;const L=[];
  for(const e of F.army){if(e.dead||e.bur||e.type==='tswell'||e.hvDg>now)continue;const m=s.r+e.r+3;if(dd(e.x,e.y,s.x,s.y)<m*m)L.push(e)}
  if(!L.length)continue;if(!hvAct(A,1))return;s.hv5=1;hv5S(A).n.dodge++;
  for(const e of L){let dx=e.x-s.x,dy=e.y-s.y,dl=Math.hypot(dx,dy);if(dl<1){const a=e.id*2.4;dx=Math.cos(a);dy=Math.sin(a);dl=1}
   e.ord='move';e.tx=clamp(s.x+dx/dl*(s.r+e.r+12),6,WW-6);e.ty=clY(s.y+dy/dl*(s.r+e.r+12),6);e.gx=e.tx;e.gy=e.ty;e.tgt=null;e.grp=0;e.fk=0;e.ptx=NaN;e.hvDg=now+s.t+.4}}}
// the army answers fire (v4.1): snipers and other long guns outrange brood sight, so idle broods under fire from a
// shooter they cannot reach charge it (attack-move onto it, as a player would click), the units near it at once; not
// into the reach of a known defence outside a wave. Charging units (e.hvF) are left out of the army orders for 6 s.
function hv5Cov(A,x,y){const iv=A.iv;for(const k in iv.b){const b=iv.b[k],r=HV5R[b[0]];if(r&&r<120&&dd(x,y,b[1],b[2])<r*r)return true}return false}
function hv5Fire(A,Q5,S){if(!Q5.fire)return;const F=HVA,now=G.t;if(now-(S.fT||0)<Q5.fire)return;S.fT=now;const sh=[];
 for(const o of ENTS){if(o.dead||o.t!==1||o.sp||o.d.bld||o.d.fly||!o.tgt)continue;const g=o.tgt;if(g.dead||g.t!==0||g.d.bld||g.sp)continue;
  const sg=(g.s.sight||40)*.9;if(dd(o.x,o.y,g.x,g.y)<sg*sg||!fogVisE(0,o))continue;if(S.ph!=='wave'&&hv5Cov(A,o.x,o.y))continue;sh.push(o)}
 let k=0;for(const o of sh){if(k>=3)break;const L=[];
  for(const e of F.army){if(e.dead||e.hvr||e.bur||e.type==='titan'||e.type==='tswell'||e.hvDg>now||e.hvF>now)continue;
   if(e.tgt&&!e.tgt.dead&&e.tgt.t===1&&!e.tgt.d.bld)continue;if(dd(e.x,e.y,o.x,o.y)>110*110)continue;L.push(e)}
  if(!L.length||!hvGo(A,L,o.x,o.y,'amove'))continue;k++;S.n.fire=(S.n.fire|0)+1;for(const e of L)e.hvF=now+6}}
// titans: for a siege (tiN), and one more per tiK of bank; from a healthy brute out of the fight (the TITAN button)
function hv5Titans(A,Q,Q5,S){if(G.lv<BRTI.lv||A.c%3)return;const F=HVA,hv=F.have;
 let want=(S.ph&&S.ph!=='wave'?Q5.tiN:0)+(Q5.tiK&&G.bio>Q5.tiK?Math.floor(G.bio/Q5.tiK):0);want=Math.min(want,BRTI.max);
 if((hv.titan|0)+(hv.tswell|0)>=want||G.bio<BRTI.cost+A.res+Q5.tiB)return;
 const px=S.ph?S.sx:F.home[0],py=S.ph?S.sy:F.home[1];let b=null,bs=1e18;
 for(const e of F.army){if(e.type!=='brute'||e.hvr||e.hp<e.mhp*.7||brCanSwell(e)||e.tgt&&!e.tgt.dead&&e.tgt.t===1)continue;
  if(hvPowSeen(e.x,e.y,70)>.5)continue;const s=dd(e.x,e.y,px,py);if(s<bs){bs=s;b=e}}
 if(b&&hvAct(A,1)&&brSwell(b,1)){S.n.swell++;hv.titan=(hv.titan|0)+1}}
// a gut pit just behind the staging point (creep to heal on, the brood sees from it), then spore towers on its creep
function hv5Fwd(A,Q,Q5,S){if(!Q5.fwd||S.est)return;const F=HVA;let fp=S.fp?hvById(S.fp):null;if(fp&&(fp.type!=='pit'||fp.t!==0))fp=null;
 const ax=S.sx+S.ux*14,ay=S.sy+S.uy*14;
 if(!fp){S.fp=0;for(const b of F.blds)if(b.type==='pit'&&dd(b.x,b.y,ax,ay)<45*45){fp=b;S.fp=b.id;break}}
 if(!fp){if(G.bio<DEF.pit.cost+A.res+60||G.t-S.sT<40)return;const sp=hvSpot('pit',ax,ay);if(!sp||dd(sp[0],sp[1],ax,ay)>50*50)return;
  const dr=hvNear(F.drones,sp[0],sp[1],e=>e.st!=='build'&&!e.fle&&!e.hvr&&!e.tj);if(!dr||!hvAct(A,2))return;S.sT=G.t;if(brBuildAt('pit',sp[0],sp[1],dr))S.n.fpit++;return}
 if(fp.prog<1||!(fp.cr>=20))return;let n=0;for(const t of F.towers)if(dd(t.x,t.y,fp.x,fp.y)<60*60)n++;for(const s of F.sites)if(s.type==='tower'&&dd(s.x,s.y,fp.x,fp.y)<60*60)n++;
 if(n>=Q5.fwT||G.bio<DEF.tower.cost+A.res+60)return;
 const sp=hvPlace('tower',(px,py)=>Math.sqrt(dd(px,py,S.sx,S.sy))+(dd(px,py,fp.x,fp.y)>55*55?999:0));if(!sp||dd(sp[0],sp[1],fp.x,fp.y)>55*55)return;
 const dr=hvNear(F.drones,sp[0],sp[1],e=>e.st!=='build'&&!e.fle&&!e.hvr&&!e.tj);if(!dr||!hvAct(A,2))return;if(brBuildAt('tower',sp[0],sp[1],dr))S.n.ftw++}
// extra home spore towers bought with the bank (no supply): one per twK banked, at most twX
// extra brood sacs bought with the bank (supply for more broods and the flock): one per sacK banked, at most sacX
function hv5SacB(){const Q5=hvQ5();return Q5.sacK?Math.min(Q5.sacX,Math.floor(Math.max(0,G.bio-600)/Q5.sacK)):0}
function hv5TwB(){const Q5=hvQ5();return Q5.twK?Math.min(Q5.twX,Math.floor(Math.max(0,G.bio-600)/Q5.twK)):0}
function hv5Intel(){const A=G.hv||{},S=A.v5||{};let ti=0,ts=0;for(const e of ENTS)if(!e.dead&&e.t===0){if(e.type==='titan')ti++;else if(e.type==='tswell')ts++}
 return{ph:S.ph||'',w:S.w|0,base:S.bx?[Math.round(S.bx),Math.round(S.by)]:null,stage:S.sx?[Math.round(S.sx),Math.round(S.sy)]:null,est:S.est|0,titan:ti,tswell:ts,n:Object.assign({},S.n||{})}}
