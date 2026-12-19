// ===================== 07c_vxai: THE VERTX AI (owned by the VERTX AI agent) =====================
// vxAI(dt) commands VERTX whenever no person does: brood-player matches, and the AI-vs-AI test mode XBT.startH(d,seed,2)
// (hive AI vs VERTX AI). It is called every battle tick once VERTX has arrived (G.vxOn) and thinks every DIFF[d].aiT s.
//
// SYMMETRY RULE: it plays like another human player. It acts only through the actions the VERTX buttons call (vxBuy,
// vxLaunch, vxClearStart, vxBuildAt, vxTech, vxArmory, vxOrb, vxStim, spBuyWarhawk, spSetStance, cmpCall, the REPAIR order
// and move / attack orders with the same effect as cmdMove / cmdAttack), with the same costs, cooldowns and limits. It
// never gets free units or credits. It only knows what a VERTX player could know: what its units and buildings see right
// now (their sight radius), what it remembers from earlier sightings (memories go stale and are forgotten), the HUD (heart
// and queen health, the queen rebirth timer, queen level news), the minimap (terrain, creep, fungus, rocks and the red
// enemy dots: how many there are, a swarm heading for a post, the queen's blinking dot once the heart is gone), the
// placement rules the build cursor shows, and the SHIP screen (the orbit view). It does NOT know where the hive is until a
// scout or a soldier has seen it (G.h.seen is set then), and it never uses the HIVE / QUEEN camera buttons.
// Difficulty only changes how fast and how well it decides: DIFF[d].aiT (think interval) and VXQ.
//
// What it does (DESIGN 6):
//  - opening: the first squad lands far from the hive; it buys a RAIDER scout that runs to find the hive, picks a clearing
//    site (safe from hive patrols, near fungus, room to build), clears it with armed troops and has engineers build the
//    first command post. It front-loads economy and army during the BOARD FUNDING boost.
//  - economy: ship levels and armory on a schedule, outposts for income and troop limit, 2-4 command posts over time
//    (each needs a new clearing), engineers kept topped up, damaged buildings repaired.
//  - defence: turrets, pylons and outposts around each command post (more turrets while it is outgunned), and a fence arc
//    with a gate on the side facing the hive (the arc radius is picked so rocks close gaps: chokepoints), widened to a full
//    ring with a back gate later. A swarm seen coming on the minimap pulls the army to that post; a stronger attack is met
//    at the post, under its gun and the turrets.
//  - army: a counter-composition from what it has SEEN of the brood (flamers/arcs vs swarms, snipers vs big units, walkers
//    vs towers and big units, arcs and marines vs fliers, gunships vs melee armies), medics with the troops.
//  - orders: hold at the front command post, defend posts and clearings under attack, gather at a staging point and push
//    the heart and the queen when it is clearly stronger (or the queen is dead and the heart is open), retreat when the
//    push is lost, regroup and come back.
//  - micro: focus fire on the most valuable target it can kill, pull badly wounded troops back to medics, snipe the queen
//    when she is exposed (no royal brood beside her, or her deflect armor is gone), stim in big fights.
//  - orbit: strikes on clumps that stand still, turret pods at threatened posts and sieges, medevac after big fights; at
//    ship level V warhawks: DEFEND while super broods are in orbit or were seen on the planet, else STRIKE. It owns the
//    VERTX orbit decisions (spAiTurn skips team 1 while vxaOwnsSpace()).
//  - win: kill the heart and the queen together: queen dead -> rush the heart before she is reborn (75 s); heart dead ->
//    hunt the queen (and any new heart she grows: VERTX only wins once no heart is regrowing); an ultra cocoon near the
//    hive is killed first. Snipers pick off spore towers from beyond their range during a siege.
//  - economy rules: wants are sorted by priority; the first one it cannot afford is saved for, and only urgent wants (the
//    army when it is broken, defence) may dip into those savings, for a short while. The base plan is reworked every 2 s.
//  - campaign REINFORCEMENTS (cmpCanCall/cmpCall): it holds the offer (G.rf[1].hold) and calls when it is under pressure,
//    about to push, or the offer is about to run out.
//
// Public: vxAI(dt); vxaOwnsSpace() -> true while this AI runs the VERTX side (07s_space asks before its own VERTX turn);
//   vxaIntel() -> plain summary of the AI state and what it knows (tests, debugging); VXQ (difficulty knobs).
// Test knob: G.vxd (0-3) makes vxAI use that difficulty instead of G.diff (AI-vs-AI tests with different difficulties).
// State: G.vai (saved with the match, plain data, see vxaState). Entity field: vq (role: 's' scout, 'c' clearing squad,
//   'w' wounded falling back to a medic; '' or absent = main army). Shared files touched: 07s_space.js (spAiTurn skips
//   team 1 while vxaOwnsSpace()). G.h.seen is set when the heart is first seen.

// Difficulty knobs (decision quality, reaction and APM only - never resources or stats). Rows: EASY, NORMAL, HARD, EXTREME
// (HARD with faster hands - more APM, quicker answers - that waits for an even clearer edge before a push).
// apm: actions per second; react: s before it answers a threat; micro: 0 none, 1 some, 2 full; counter: 0..1 how much it
// counters what it saw; cpAt: s after arrival at which it wants its 1st..4th command post; maxCP; pushK: strength ratio
// it wants before pushing; retK: retreat when the army falls below this share of its strength at the push start; orb:
// chance to use orbital support when it should; wall: fence stages (1 arc, 2 wide arc, 3 ring); techD: tech timing
// factor; arm: armory diligence; scout: s between scouting runs; noise: misjudgement of the hive strength.
// Final balance pass: HARD waits for a clearer edge before a push (pushK 1.3 -> 1.5). Measured in AI-vs-AI matches this was
// the strongest single knob: thrown-away pushes fed the hive DNA and an early ascension. HARD also keeps one watch tower
// and one CP MK II (towers and refits cost it more than they won it).
const VXQ=[
 {pick:0,apm:2.2,react:4,micro:0,counter:.3,cpAt:[0,420,960,1500],maxCP:3,pushK:1.05,retK:.38,orb:.4,wall:1,techD:1.35,arm:.6,scout:240,noise:.3},
 {pick:1,apm:4.5,react:2,micro:1,counter:.75,cpAt:[0,300,660,1080],maxCP:3,pushK:1.2,retK:.45,orb:.8,wall:2,techD:1.12,arm:.9,scout:170,noise:.12},
 {pick:2,apm:8,react:.8,micro:2,counter:1,cpAt:[0,240,540,900],maxCP:4,pushK:1.5,retK:.55,orb:1,wall:3,techD:1,arm:1,scout:130,noise:0},
 {pick:2,apm:12,react:.5,micro:2,counter:1,cpAt:[0,240,540,900],maxCP:4,pushK:1.65,retK:.5,orb:1,wall:3,techD:1,arm:1,scout:130,noise:0}];
function vxaD(){const d=G.vxd!==undefined&&G.vxd!==null?G.vxd:G.diff;return clamp(d|0,0,DIFF.length-1)}
function vxaQ(){return VXQ[Math.min(vxaD(),VXQ.length-1)]}
// rough fighting value of a unit, for strength estimates (both sides)
const VXPOW={marine:1,raider:.9,flamer:1.6,arc:1.8,sniper:1.6,medic:.6,engineer:.3,mech:5.5,gunship:4.5,warhawk:6,
 skitter:.8,spitter:1.5,brute:4.5,borer:2.6,royal:12,reaver:3,lancer:4.5,ultra:30,ucocoon:0,queen:4,tower:3.2,drone:0};
// ship level schedule (s after arrival per level, scaled by VXQ.techD) and the armory order with its times
const VXTECH=[0,0,30,270,540,780],VXARM=[['wpn',180],['arm',240],['med',330],['wpn',420],['arm',480],['wpn',660],['arm',720],['med',800],['med',1000]];
// module caches (not saved; rebuilt when G changes)
const VXA={G:null,vis:null,seen:[],idm:new Map(),army:[],main:[],med:[],eng:[],cps:[],cpa:[],sites:[],hawks:[],have:{},comp:{},cf:{},W:[],C:[],L:[],bp:[],bpT:-99,front:null};
function vxaCache(){if(VXA.G===G)return;VXA.G=G;VXA.seen.length=0;VXA.idm.clear();VXA.front=null;VXA.bp.length=0;VXA.bpT=-99;VX5.sh.clear();VX5.bj=new WeakSet()}
function vxaOwnsSpace(){return!!G&&(!human(1)||G.bot===2)}
function vxaState(){let A=G.vai;if(!A||A.v!==3)A=G.vai={v:3,t:0,c:0,t0:0,at:0,ap:2,seeT:-99,res:0,
  iv:{h:null,hx:null,q:null,u:{},b:{},sb:-999,scT:-999,uc:null},sc:{id:0,i:0,t:-999,ph:0,wp:null},
  zid:0,zT:0,zbad:[],siteT:-99,st:'hold',sT:0,ordT:-99,p0:0,pCd:0,pH:1,pHT:0,thr:null,thS:0,thL:-99,inc:null,miT:0,dots:0,fT:-99,rcT:0,spD:-99,spT:0,estN:1,estT:-99,wr:{},ns:{},rsK:'',rsT:0,myP:0,est:0,pushes:0,whWant:0,whUrg:0};
 if(!A.ns)A.ns={};return A}

// ---------------- the turn ----------------
function vxAI(dt){if(!G.vxOn||G.over)return;vxaCache();const A=vxaState();A.t-=dt;if(A.t>0)return;
 const d=vxaD(),Q=VXQ[Math.min(d,VXQ.length-1)],T=DIFF[d].aiT;A.t=T;A.c++;A.ap=Math.min(A.ap+Q.apm*T,Q.apm*1.5+2);
 const now=G.t;if(!A.t0)A.t0=now;A.at=now-A.t0;
 if(now-A.seeT>=.9){A.seeT=now;vxaSee(A);vxaComp(A)}
 vxaFrame(A);vxa5(A);typeof ugVxTurn==='function'&&ugVxTurn(A);vxaMini(A);vxaThreat(A);vxaScout(A);vxaPicket(A);vxaClear(A);vxaEcon(A);vxa4(A);vxaEngIdle(A);vxaArmy(A);vxaMicro(A);vxaOrbital(A);
 if(now-A.spT>=1.5){A.spT=now;vxaSpace(A)}
 vxaReinf(A)}
// spend part of the action budget (APM); false when the commander has no hands free this turn
function vxaAct(A,c){if(A.ap<c)return false;A.ap-=c;return true}

// ---------------- what VERTX can see and remember ----------------
// a spot as the minimap shows it (one minimap pixel is about 15 px of the map)
function vxaMiniP(x,y){const m=Math.max(WW/36,WH/56);return[Math.floor(x/m)*m+m/2|0,Math.floor(y/m)*m+m/2|0]}
// it sees exactly what the VERTX player would see through the fog (07f_fog): unit and building sight, raider trails
function vxaVis(){fogReady()}
function vxaSees(x,y){return fogSees(1,x,y)}
// refresh sightings: what is in sight now goes into memory (G.vai.iv); memories of things seen gone, or not seen for
// 150 s, are dropped. The heart and the queen positions are only known from sightings.
function vxaSee(A){vxaVis();const iv=A.iv,now=G.t,S=VXA.seen,idm=VXA.idm;S.length=0;idm.clear();
 for(const o of ENTS){if(o.dead||o.t!==0||o.sp)continue;idm.set(o.id,o);if(o.hid||o.asc||!fogVisE(1,o))continue;S.push(o);const ty=o.type;
  if(ty==='heart'){iv.h=[o.x|0,o.y|0,now,o.id];iv.hx=[o.x|0,o.y|0];G.h.seen=1}
  else if(ty==='queen')iv.q=[o.x|0,o.y|0,now,o.id];
  else if(o.d.bld)iv.b[o.id]=[ty,o.x|0,o.y|0,now];
  else if(ty==='ucocoon')iv.uc=[o.x|0,o.y|0,now,o.id];
  else if(ty!=='egg'&&ty!=='larva'&&ty!=='cocoon'&&ty!=='drone'){iv.u[o.id]=[ty,o.x|0,o.y|0,now];if(o.d.sb)iv.sb=now}}
 for(const k in iv.u){const r=iv.u[k];if(now-r[3]>150||(!idm.has(+k)&&vxaSees(r[1],r[2])))delete iv.u[k]}
 for(const k in iv.b){const r=iv.b[k];if(!idm.has(+k)&&vxaSees(r[1],r[2]))delete iv.b[k]}
 if(iv.h&&((!idm.has(iv.h[3])&&vxaSees(iv.h[0],iv.h[1]))||!G.heart||G.heart.dead||G.heart.id!==iv.h[3]))iv.h=null;// seen gone, or the HUD says the heart died
 // the minimap: once the heart is gone the queen's blinking dot is easy to pick out, and so is a new heart she plants
 const H=G.heart,q=G.queen,hGone=!H||H.dead||(H.rg&&H.prog<1);
 if(hGone&&q&&!q.dead&&!q.sp&&fogVisE(1,q)&&!(iv.q&&iv.q[2]===now)){const m=vxaMiniP(q.x,q.y);iv.q=[m[0],m[1],now-2,q.id]}
 if(H&&!H.dead&&H.rg&&!iv.h&&fogVisE(1,H))iv.hx=vxaMiniP(H.x,H.y);
 if(iv.uc&&((!idm.has(iv.uc[3])&&vxaSees(iv.uc[0],iv.uc[1]))||now-iv.uc[2]>240))iv.uc=null;
 // a good look at the hive (the heart and most of its surroundings in sight) refreshes the strength estimate
 if(iv.h&&vxaSees(iv.h[0],iv.h[1])&&vxaSees(iv.h[0]+40,iv.h[1])+vxaSees(iv.h[0]-40,iv.h[1])+vxaSees(iv.h[0],iv.h[1]+40)+vxaSees(iv.h[0],iv.h[1]-40)>=2)iv.scT=now}
// composition of the remembered brood army (fractions used for counters) and its fighting value
function vxaComp(A){const c=VXA.comp,f=VXA.cf;for(const k in c)c[k]=0;const iv=A.iv;
 for(const k in iv.u){const t=iv.u[k][0];c[t]=(c[t]||0)+1}let tw=0;for(const k in iv.b)if(iv.b[k][0]==='tower')tw++;c.tower=tw;
 const sk=c.skitter|0,sp=c.spitter|0,br=c.brute|0,bo=c.borer|0,ro=c.royal|0,rv=c.reaver|0,la=c.lancer|0,ul=c.ultra|0,T=Math.max(6,sk+2*sp+3*br+2*bo+3*ro+2*rv+3*la+8*ul+2*tw);
 f.sw=(sk+1.5*rv)/T;f.big=(3*br+1.5*bo+4*ro+8*ul)/T;f.ul=8*ul/T;f.rg=2*sp/T;f.air=(2*rv+3*la+6*ul)/T;f.tw=2*tw/T;f.mel=(sk+3*br+2*bo+3*ro)/T;f.aa=(2*sp+2*rv+3*la+2*tw)/T;
 let p=0,n=0;for(const k in c)if(k!=='tower'){p+=(VXPOW[k]||0)*c[k];n+=c[k]}f.upow=p;f.n=n;f.twp=tw*VXPOW.tower;f.pow=p+f.twp;return f}
// estimated strength of the hive defence: the brood units it remembers, or the red dots the minimap shows times the
// average value of the brood it has seen (about 14 dots are workers, larvae and eggs), whichever is more, plus the towers
// it has seen and the queen (HUD level)
function vxaHivePow(A){const now=G.t,Q=vxaQ(),f=VXA.cf;const avg=f.n>=4?f.upow/f.n:1.2,dp=Math.max(0,(A.dots|0)-14)*avg;
 let p=Math.max(f.upow||0,dp)+(f.twp||0);if(G.queen&&!G.queen.dead)p+=3+G.lv*1.5;
 if(now-A.estT>40){A.estT=now;A.estN=1+Q.noise*(Math.random()*2-1)}return p*A.estN*vxa4K(0)}
function vxaPow(list){let p=0;for(const e of list)if(!e.dead)p+=(VXPOW[e.type]||1)*(.4+.6*e.hp/e.mhp)*vxa4Arm(e);const a=G.h.arm;return p*(1+.12*a.wpn+.1*a.arm)*vxa4K(1)}
// the planet units / buildings of VERTX this turn (one pass)
function vxaFrame(A){const army=VXA.army,med=VXA.med,eng=VXA.eng,cps=VXA.cps,cpa=VXA.cpa,sites=VXA.sites,hk=VXA.hawks,have=VXA.have;
 army.length=med.length=eng.length=cps.length=cpa.length=sites.length=hk.length=0;for(const k in have)have[k]=0;
 for(const e of ENTS){if(e.dead||e.t!==1||e.sp)continue;const ty=e.type;
  if(ty==='dropship'){if(e.cargo)for(const c of e.cargo)have[c]=(have[c]||0)+1;continue}
  if(e.d.bld){if(ty==='hq'){cpa.push(e);if(e.prog>=1)cps.push(e)}if(e.prog<1)sites.push(e);continue}
  if(e.asc||ty==='probe')continue;have[ty]=(have[ty]||0)+1;if(vxa4Veh(e))continue;// jeeps and their passengers: v4 section
  if(ty==='engineer')eng.push(e);else if(ty==='medic')med.push(e);else if(ty==='warhawk')hk.push(e);else army.push(e)}
 for(const u of G.h.man)have[u]=(have[u]||0)+1;
 for(const e of army)if(e.vq==='w'&&(e.hp>e.mhp*.75||!med.length))e.vq='';
 // the front command post: the one nearest the (known or guessed) hive
 const h=A.iv.h||A.iv.hx,hx=h?h[0]:WW/2,hy=h?h[1]:WH*.55;let f=null,fs=1e18;for(const c of cps){const s=dd(c.x,c.y,hx,hy);if(s<fs){fs=s;f=c}}VXA.front=f}
function vxaById(id){if(!id)return null;for(const e of ENTS)if(e.id===id)return e.dead?null:e;return null}
// unit vector from x,y toward the hive (its known spot, else the map centre where hives grow)
function vxaHiveDir(A,x,y){const h=A.iv.h||A.iv.hx,tx=h?h[0]:WW/2,ty=h?h[1]:WH*.55,dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy)||1;return[dx/d,dy/d]}
function vxaZone(A){return A.zid?G.h.zones.find(z=>z.id===A.zid)||null:null}
function vxaRally(A){const i=A.inc;if(i&&G.t-i.t<12){const c=VXA.cps.find(o=>o.id===i.id);if(c){const dx=i.x-c.x,dy=i.y-c.y,d=Math.hypot(dx,dy)||1;return[c.x+dx/d*20,c.y+dy/d*20]}}
 const c=VXA.front;if(c){const d=vxaHiveDir(A,c.x,c.y);return[c.x+d[0]*22,c.y+d[1]*22]}const hm=vxa4Home();if(hm)return hm;const z=vxaZone(A);if(z)return[z.x,z.y];const l=G.h.lz;return l?[l.x,l.y+10]:[WW/2,60]}
function vxaNear(l,x,y,f){let b=null,bs=1e18;for(const e of l){if(e.dead||(f&&!f(e)))continue;const s=dd(e.x,e.y,x,y);if(s<bs){bs=s;b=e}}return b}
function vxaBusy(e){const s=e.site;return(!!s&&!s.dead&&(s.prog<1||s.hp<s.mhp*.97))||(!!e.tj&&e.ord==='terra')||!!e.jb}

// ---------------- the minimap: early warning ----------------
// A player sees a swarm of red dots leave the creep and head for a post on the minimap long before it is in sight.
// Every 2 s: brood dots off the creep within 230 px of a post; 6 or more = an attack is coming (A.inc): the army
// gathers at that post and no new clearing starts.
function vxaMini(A){const now=G.t;if(now-(A.miT||0)<2)return;A.miT=now;let best=null,bn=0,nd=0;
 for(const o of ENTS)if(!o.dead&&o.t===0&&!o.d.bld&&!o.sp&&!o.hid&&!o.gone&&o.type!=='queen'&&fogVisE(1,o))nd++;A.dots=nd;
 for(const c of VXA.cps){let n=0,sx=0,sy=0;for(const o of ENTS){if(o.dead||o.t!==0||o.d.bld||o.sp||o.hid||o.type==='egg'||o.type==='larva')continue;
   if(dd(o.x,o.y,c.x,c.y)>230*230||onCreep(o.x,o.y)||!fogVisE(1,o))continue;n++;sx+=o.x;sy+=o.y}
  if(n>bn){bn=n;best=[c,sx/n,sy/n]}}
 if(best&&bn>=6){const p=vxaMiniP(best[1],best[2]);A.inc={x:p[0],y:p[1],n:bn,id:best[0].id,t:now}}else if(A.inc&&now-A.inc.t>12)A.inc=null}

// ---------------- threats to command posts, the clearing and the builders ----------------
// A threat is visible brood fighters near something VERTX holds. The AI answers once it has lasted VXQ.react seconds.
function vxaThreat(A){const now=G.t,S=VXA.seen;let best=null,bw=0;const z=vxaZone(A),P=VXA.L;P.length=0;
 for(const c of VXA.cpa)P.push([c.x,c.y,95,3,c]);vxa4Pts(P);vxa5Pts(A,P);if(z)P.push([z.x,z.y,z.r+30,2,null]);for(const e of VXA.eng)if(vxaBusy(e))P.push([e.x,e.y,50,1,null]);
 for(const p of P){let pw=0,sx=0,sy=0,n=0;const r2=p[2]*p[2];for(const o of S){if(o.dead||o.hid||o.d.bld||o.s.noatk||o.sp)continue;if(dd(o.x,o.y,p[0],p[1])>r2)continue;pw+=VXPOW[o.type]||1;sx+=o.x;sy+=o.y;n++}
  if(n&&pw*p[3]>bw){bw=pw*p[3];best={x:sx/n,y:sy/n,p:pw,k:p[3],cx:p[0],cy:p[1],id:p[4]?p[4].id:0}}}
 if(best){A.thr=best;A.thL=now;if(!A.thS)A.thS=now}else if(now-A.thL>3){A.thr=null;A.thS=0}}
// static defence value of the buildings around x,y (turrets, pylons, the command post itself)
function vxaStatic(x,y){let p=0;for(const e of ENTS){if(e.dead||e.t!==1||!e.d.bld||e.prog<1||e.sp)continue;if(dd(e.x,e.y,x,y)>80*80)continue;p+=e.type==='turret'?2.2:e.type==='pylon'?3:e.type==='hq'?2:0}return p}

// ---------------- scouting ----------------
// A raider runs to where hives grow (the map centre: the creep shows on every minimap) and looks around until the heart
// is in sight, then circles the hive at a distance to count its army and towers, and comes home. It goes again every
// VXQ.scout seconds. While no scout lives and the hive is unknown or the intel is old, the economy buys a raider.
function vxaScout(A){const sc=A.sc,iv=A.iv,now=G.t,Q=vxaQ();let e=sc.id?vxaById(sc.id):null;if(e&&e.type!=='raider')e=null;A.wantScout=0;
 if(!e){sc.id=0;for(const o of VXA.army)if(o.type==='raider'&&!o.vq){e=o;break}
  if(!e){if((!iv.h||now-iv.scT>Q.scout)&&now-sc.t>40&&!(VXA.have.raider>0))A.wantScout=1;return}
  sc.id=e.id;e.vq='s';sc.ph=iv.h?3:1;sc.i=0;sc.wp=null;sc.t=now}
 e.vq='s';
 if(sc.ph<3&&e.hp<e.mhp*.6){sc.ph=3;sc.wp=null}
 if(sc.ph===1&&iv.h){sc.ph=2;sc.wp=null;sc.i=0}
 if(sc.ph===3&&iv.h&&now-sc.t>Q.scout&&e.hp>e.mhp*.7){sc.ph=2;sc.wp=null;sc.i=0}
 if(!sc.wp){if(sc.ph===1)sc.wp=[[WW/2,WH*.5],[WW/2,WH*.64],[WW*.3,WH*.56],[WW*.7,WH*.56],[WW/2,WH*.38],[WW*.28,WH*.3],[WW*.72,WH*.3],[WW*.28,WH*.78],[WW*.72,WH*.78]].map(p=>[p[0]|0,p[1]|0]);
  else if(sc.ph===2){const h=iv.h,a0=Math.atan2(e.y-h[1],e.x-h[0]);sc.wp=[];for(let k=0;k<7;k++){const a=a0+k*TAU/7;sc.wp.push([clamp(h[0]+Math.cos(a)*125,10,WW-10)|0,clamp(h[1]+Math.sin(a)*125,10,WH-10)|0])}}
  else{const r=vxaRally(A);sc.wp=[[r[0]|0,r[1]|0]]}sc.i=0}
 const w=sc.wp[sc.i];if(!w)return;
 if(dd(e.x,e.y,w[0],w[1])<20*20||(e.ord==='idle'&&sc.ph<3)){sc.i++;if(sc.i>=sc.wp.length){if(sc.ph===2){iv.scT=now;sc.ph=3;sc.wp=null}else if(sc.ph===1){sc.i=0}else{sc.t=now;return}}}
 const w2=sc.wp&&sc.wp[sc.i];if(w2&&(e.ord!=='move'||e.tx!==w2[0]||e.ty!==w2[1])&&vxaAct(A,.3))vxaMv1(e,w2[0],w2[1])}

// ---------------- lookouts (fog of war) ----------------
// Through the fog nobody sees a swarm coming, so a player posts raiders on the hive side of the command posts nearest
// the hive (VXQ.pick of them): what a raider sees stays lit for FOGLIN s, so a lookout watches a wide strip. A hurt
// lookout falls back to its post and goes out again once healed. Lookouts are entity role vq 'p'.
function vxaPicket(A){const n=Math.min(vxaQ().pick||0,VXA.cps.length);A.wantPick=0;const pk=[];for(const e of VXA.army)if(e.vq==='p')pk.push(e);
 while(pk.length>n)pk.pop().vq='';if(!n)return;
 for(const e of VXA.army){if(pk.length>=n)break;if(e.type==='raider'&&!e.vq){e.vq='p';pk.push(e)}}if(pk.length<n)A.wantPick=1;
 const iv=A.iv,hx=iv.h?iv.h[0]:iv.hx?iv.hx[0]:WW/2,hy=iv.h?iv.h[1]:iv.hx?iv.hx[1]:WH/2,posts=VXA.cps.slice().sort((a,b)=>dd(a.x,a.y,hx,hy)-dd(b.x,b.y,hx,hy));
 pk.forEach((e,i)=>{const c=posts[i%posts.length],dx=hx-c.x,dy=hy-c.y,d=Math.hypot(dx,dy)||1,k=Math.min(95,d*.45),side=i>=posts.length?(i%2?.5:-.5):0,
  ux=dx/d,uy=dy/d,px=clamp(c.x+ux*k-uy*side*60,10,WW-10)|0,py=clamp(c.y+uy*k+ux*side*60,10,WH-10)|0,back=e.hp<e.mhp*.5||(e.pkB&&e.hp<e.mhp*.85);e.pkB=back?1:0;
  const tx=back?c.x|0:px,ty=back?(c.y+c.r+6)|0:py;if(dd(e.x,e.y,tx,ty)>14*14&&(e.ord!=='move'||e.tx!==tx||e.ty!==ty)&&vxaAct(A,.2))vxaMv1(e,tx,ty)})}

// ---------------- clearing and command post sites ----------------
function vxaWantCP(A){const Q=vxaQ();let n=0;for(const t of Q.cpAt)if(A.at>=t)n++;return Math.min(n,Q.maxCP)}
// is x,y a usable clearing centre (rules the CLEAR cursor shows, room for a command post, away from known danger)
function vxaZoneOK(A,x,y){if(x<26||y<26||x>WW-26||y>WH-26||inPool(x,y))return false;
 for(const k of MAP.rocks)if(dd(x,y,k.x,k.y)<(k.r+15)*(k.r+15))return false;for(const n of G.fungus)if(dd(x,y,n.x,n.y)<21*21)return false;
 const h=A.iv.h||A.iv.hx;if(h&&dd(x,y,h[0],h[1])<228*228)return false;
 for(const z of G.h.zones)if(dd(x,y,z.x,z.y)<96*96)return false;for(const c of VXA.cpa)if(dd(x,y,c.x,c.y)<105*105)return false;
 for(const b of A.zbad)if(G.t-b[2]<300&&dd(x,y,b[0],b[1])<45*45)return false;
 return!vxClearWhy(x,y)}
function vxaZoneSpot(A,x,y){x=Math.round(x);y=Math.round(y);if(vxaZoneOK(A,x,y))return[x,y];for(let r=10;r<=40;r+=10)for(let a=0;a<TAU;a+=.5){const px=Math.round(x+Math.cos(a)*r),py=Math.round(y+Math.sin(a)*r);if(vxaZoneOK(A,px,py))return[px,py]}return null}
// score a site: far from the hive, near living fungus (deny far gut pits), close to the other posts (mutual support),
// away from remembered brood patrols and towers, near an edge (fewer ways in), open ground
function vxaSiteScore(A,x,y,first){const iv=A.iv,now=G.t,Q=vxaQ(),h=iv.h||iv.hx;let s=0;
 if(h)s+=Math.min(Math.sqrt(dd(x,y,h[0],h[1])),470)*.22;else s+=Math.sqrt(dd(x,y,WW/2,WH*.55))*.15;
 if(first){const l=G.h.lz;if(l)s-=Math.sqrt(dd(x,y,l.x,l.y))*.6}
 else{let dn=1e9;for(const c of VXA.cpa)dn=Math.min(dn,Math.sqrt(dd(x,y,c.x,c.y)));s-=Math.max(0,dn-170)*.45}
 let fn=0;for(const n of G.fungus)if(n.amt>60&&dd(x,y,n.x,n.y)<75*75)fn++;s+=Math.min(fn,5)*6;
 for(const k in iv.u){const r=iv.u[k];if(now-r[3]<120&&dd(x,y,r[1],r[2])<130*130)s-=7}
 for(const k in iv.b){const r=iv.b[k];if(dd(x,y,r[1],r[2])<115*115)s-=r[0]==='tower'?45:12}
 if(Math.min(x,y,WW-x,WH-y)<70)s+=12;
 let bl=0;for(let cy=-4;cy<=4;cy+=2)for(let cx=-4;cx<=4;cx+=2)if(blockedAt(x+cx*PG,y+cy*PG,1))bl++;s-=bl*1.5;
 return s+(Math.random()*2-1)*Q.noise*40}
function vxaSite(A){const C=VXA.C,first=!VXA.cpa.length;C.length=0;
 if(first){const b=G.h.lz||{x:WW/2,y:40};for(let r=0;r<=100;r+=25)for(let a=0;a<TAU-.01;a+=r?TAU/10:TAU)C.push([b.x+Math.cos(a)*r,b.y+Math.sin(a)*r])}
 else{for(const f of MAP.fields)C.push([f.x,f.y]);for(const c of VXA.cpa)for(let k=0;k<10;k++){const a=k*TAU/10;C.push([c.x+Math.cos(a)*150,c.y+Math.sin(a)*150])}const l=G.h.lz;if(l)C.push([l.x,l.y])}
 let best=null,bs=-1e9;for(const p0 of C){const p=vxaZoneSpot(A,p0[0],p0[1]);if(!p)continue;const s=vxaSiteScore(A,p[0],p[1],first);if(s>bs){bs=s;best=p}}return best}
// a cleared zone that has no command post (or post site) on it yet
function vxaFreeZone(){for(const z of G.h.zones)if(z.p>=1&&!VXA.cpa.some(c=>dd(c.x,c.y,z.x,z.y)<z.r*z.r)&&!vxa4WtZ(z))return z;return null}
// run the clearing: pick a site when another post is wanted, send a squad with the CLEAR order, keep it in the zone,
// give up on zones lost to creep or held by the brood too long
function vxaClear(A){if(vxa4NoClear(A))return;const now=G.t,Q=vxaQ();let z=vxaZone(A);const armed=VXA.army.filter(e=>vxArmed(e)&&e.vq!=='s'&&e.vq!=='w'&&e.vq!=='p'&&e.vq!=='g');
 if(z&&z.p>=1){if(VXA.cpa.some(c=>dd(c.x,c.y,z.x,z.y)<z.r*z.r)||now-A.zT>240){for(const e of VXA.army)if(e.vq==='c')e.vq='';A.zid=0}return}
 if(A.zid&&!z){for(const e of VXA.army)if(e.vq==='c')e.vq='';A.zid=0}
 if(z){if(z.s===3||now-A.zT>170){A.zbad.push([z.x,z.y,now]);for(const e of VXA.army)if(e.vq==='c')e.vq='';A.zid=0;return}
  const sq=armed.filter(e=>e.vq==='c'),need=VXA.cpa.length?5:Math.max(4,armed.length);
  if(sq.length<Math.min(need,armed.length)){const add=armed.filter(e=>e.vq!=='c').sort((a,b)=>dd(a.x,a.y,z.x,z.y)-dd(b.x,b.y,z.x,z.y));for(const e of add){if(sq.length>=need)break;e.vq='c';sq.push(e)}}
  if(A.c%6===0&&sq.some(e=>dd(e.x,e.y,z.x,z.y)>(z.r-8)*(z.r-8))&&vxaAct(A,.5))vxClearStart(sq,z.x,z.y);return}
 if((VXA.cpa.length>=vxaWantCP(A)&&!vxa4WtWant(A))||vxaFreeZone()||now-A.siteT<6)return;
 if(VXA.cpa.length&&(armed.length<8||A.weak||A.inc||A.st==='siege'||A.st==='stage'||A.st==='retreat'||A.st==='ti'||(A.thr&&now-A.thS>=Q.react)))return;
 if(!VXA.cpa.length&&armed.length<2)return;
 A.siteT=now;const p=(vxa4S(A).wzP===now&&vxa5TwSite(A))||vxaSite(A);if(!p)return;
 const sq=armed.slice().sort((a,b)=>dd(a.x,a.y,p[0],p[1])-dd(b.x,b.y,p[0],p[1])).slice(0,VXA.cpa.length?6:armed.length);
 const zz=vxClearStart(sq,p[0],p[1]);if(zz){A.zid=zz.id;A.zT=now;for(const e of sq)e.vq='c';A.ap-=1}}

// ---------------- base layout ----------------
// cells of a 4-connected fence arc around (cx,cy) at radius R, centred on angle a0, half-span hs (rad). Each cell:
// [x,y,o] (o: 0 horizontal, 1 vertical from its neighbours). Diagonal steps get a corner cell so the line seals.
function vxaArc(cx,cy,R,a0,hs){const out=[],n=Math.max(2,Math.ceil(R*hs*2/3));let lx=-1,ly=-1;
 for(let i=0;i<=n;i++){const a=a0-hs+2*hs*i/n,c=vxWallCell(cx+Math.cos(a)*R,cy+Math.sin(a)*R);if(c[0]===lx&&c[1]===ly)continue;
  if(lx>=0&&c[0]!==lx&&c[1]!==ly){const k1=[c[0],ly],k2=[lx,c[1]];out.push(dd(k1[0],k1[1],cx,cy)>dd(k2[0],k2[1],cx,cy)?k1:k2)}
  if(i>0&&out.length&&out[0][0]===c[0]&&out[0][1]===c[1])break;out.push(c);lx=c[0];ly=c[1]}
 return out.map((c,i)=>{const p=out[i-1],q=out[i+1],hzN=(p&&p[1]===c[1])||(q&&q[1]===c[1]),vtN=(p&&p[0]===c[0])||(q&&q[0]===c[0]);let o;
  if(hzN&&!vtN)o=0;else if(vtN&&!hzN)o=1;else{const a=Math.atan2(c[1]-cy,c[0]-cx);o=Math.abs(Math.cos(a))>Math.abs(Math.sin(a))?1:0}return[c[0],c[1],o]})}
// the wall radius for a post: the one whose front arc needs the fewest segments and leaves the fewest holes (rocks fill
// gaps for free: a natural chokepoint)
function vxaWallR(A,c,a0){const k=''+c.id;if(A.wr[k])return A.wr[k];let best=48,bs=1e9;
 for(const R of[44,48,52,56]){let s=0;for(const q of vxaArc(c.x,c.y,R,a0,.95)){const i=((q[1]/PG)|0)*PGW+((q[0]/PG)|0);if(BLK[i])continue;const w=vxWallWhy('fence',q[0],q[1]);s+=w&&w!=='A WALL IS ALREADY HERE'?4:1}if(s<bs){bs=s;best=R}}
 return A.wr[k]=best}
// wall cells this post should have now (stage 1: front arc, 2: wide arc, 3: full ring) and which are gates
function vxaWallPlan(A,c,stage){const d=vxaHiveDir(A,c.x,c.y),a0=Math.atan2(d[1],d[0]),R=vxaWallR(A,c,a0),hs=stage>=3?Math.PI:stage===2?1.75:.95,L=vxaArc(c.x,c.y,R,a0,hs);
 let gi=0,gs=-2,bi=-1,bs2=2;for(let i=0;i<L.length;i++){const a=Math.atan2(L[i][1]-c.y,L[i][0]-c.x),s=Math.cos(a-a0);if(s>gs){gs=s;gi=i}if(s<bs2){bs2=s;bi=i}}
 return{L:L,g:gi,g2:stage>=3?bi:-1}}
// a spot for a building around post c: in the sector around angle a (rad), between radius r0 and r1, valid for the
// placement rules (the fence ring sits further out)
function vxaSpotAt(A,type,c,a,r0,r1){for(let r=r0;r<=r1;r+=4)for(let k=0;k<9;k++){const aa=a+(k%2?1:-1)*Math.ceil(k/2)*.32,x=Math.round(c.x+Math.cos(aa)*r),y=Math.round(c.y+Math.sin(aa)*r);if(hCanBuild(type,x,y))return[x,y]}
 // nothing in that sector: anywhere around the post, nearest the wanted angle first
 for(let r=r0;r<=r1+16;r+=4)for(let k=9;k<19;k++){const aa=a+(k%2?1:-1)*Math.ceil(k/2)*.32,x=Math.round(c.x+Math.cos(aa)*r),y=Math.round(c.y+Math.sin(aa)*r);if(hCanBuild(type,x,y))return[x,y]}return null}
function vxaCount(c,type,r){let n=0;const R=r||(c.type==='hq'?vxCPR(c):VXCPR),r2=R*R;for(const e of ENTS)if(!e.dead&&e.type===type&&e.t===1&&!e.sp&&dd(e.x,e.y,c.x,c.y)<r2)n++;return n}
// what the base wants built: pushes [priority, cost, kind, ...] onto W (kinds: 'b' type post angle r0 r1 | 'b' 'hq' x y |
// 'wl' post cells | 'rp' building to repair)
function vxaBasePlan(A,W){const hs=G.h,Q=vxaQ(),at=A.at,iv=A.iv,front=VXA.front;
 const fz=vxaFreeZone();if(fz){const sp=hFindSpot('hq',fz.x,fz.y);if(sp)W.push([!VXA.cps.length||!A.weak?100:70,HBLD.hq.cost,'b','hq',sp[0],sp[1]]);else{A.zbad.push([fz.x,fz.y,G.t]);hs.zones.splice(hs.zones.indexOf(fz),1)}}
 const out=countType('outpost',1),wantOut=hs.tech>=2?Math.min(5,VXA.cps.length*2):0,capped=hPop()>=hCap()-2;let outQ=0;
 for(const c of VXA.cps){const d=vxaHiveDir(A,c.x,c.y),a0=Math.atan2(d[1],d[0]),isF=c===front,hit=c.hp<c.mhp*.9||(A.thr&&A.thr.id===c.id);
  const nt=vxaCount(c,'turret'),np=vxaCount(c,'pylon'),wantT=(isF?(hs.tech>=3?4:3):2)+(hit?1:0)+(A.behind&&(isF||hit)?2:0)+vxa4TB();// outgunned: turrets (no troop limit, cheap per gun)
  // the first two turrets come early (a first wave arrives soon after landing), before ship level II
  if(nt<Math.min(2,wantT))W.push([hit||A.inc?93:VXA.cps.length===1?90:80,HBLD.turret.cost,'b','turret',c,a0+(nt?.55:-.55),24,34]);
  else if(nt<wantT)W.push([hit?80:A.behind?74:53,HBLD.turret.cost,'b','turret',c,a0+(nt%2?.95:-.95)*(nt>2?.4:1)+(nt>4?Math.PI*.5:0),24,36]);
  if(hs.tech>=3&&np<(isF?1:0)+(at>900&&isF?1:0))W.push([51,HBLD.pylon.cost,'b','pylon',c,a0+(np?.35:-.35),24,32]);
  const no=vxaCount(c,'outpost');if(!outQ&&out<wantOut&&no<2&&!(G.t-(A.ns[c.id+'outpost']||-99)<60)){outQ=1;W.push([capped?90:out<2&&at<900?86:68,HBLD.outpost.cost,'b','outpost',c,a0+Math.PI+(no?.95:0),24,30])}
  // walls: they need the hive direction and a couple of turrets first
  if((iv.h||iv.hx)&&nt>=2){const stage=Math.min(Q.wall,isF?(at>720?3:at>360?2:1):(at>900?2:1));const P=vxaWallPlan(A,c,stage),miss=[];
   for(let i=0;i<P.L.length;i++){const q=P.L[i];if(vxWallWhy('fence',q[0],q[1]))continue;miss.push([q[0],q[1],q[2],i===P.g||i===P.g2?1:0])}
   if(miss.length){let cost=0;for(let i=0;i<Math.min(3,miss.length);i++)cost+=miss[i][3]?HBLD.gate.cost:HBLD.fence.cost;W.push([stage===1?(hit?66:72):stage===2?58:50,cost,'wl',c,miss])}}}
 // repair the most damaged building (command posts first) that is not in the middle of a fight
 if(A.c%5===0){let b=null,bs=1e18;for(const o of ENTS){if(o.dead||o.t!==1||!o.d.bld||o.sp||o.prog<1||o.hp>=o.mhp*.65)continue;if(A.thr&&dd(o.x,o.y,A.thr.x,A.thr.y)<60*60||vxa5Shelled(o))continue;if(VXA.eng.some(e=>e.site===o))continue;const s=(o.type==='hq'?0:1e5)+o.hp;if(s<bs){bs=s;b=o}}if(b)W.push([84,0,'rp',b])}}
// carry out one base want. Returns 1 when done, 0 when not possible now (no engineer free, no room...)
function vxaBuild(A,w){const kind=w[2];if(VXA4K[kind])return vxa4Do(A,w);
 if(kind==='rp'){const b=w[3],e=vxaNear(VXA.eng,b.x,b.y,o=>!vxaBusy(o));if(!e||!vxaAct(A,1))return 0;e.site=b;e.ord='idle';e.tgt=null;e.ptx=NaN;return 1}
 if(kind==='b'){const ty=w[3];let x,y;if(ty==='hq'){x=w[4];y=w[5]}else{const c=w[4];if(c.dead)return 0;const sp=vxaSpotAt(A,ty,c,w[5],w[6],w[7]);if(!sp){A.ns[c.id+ty]=G.t;return 0}x=sp[0];y=sp[1]}
  let eng=VXA.eng.filter(e=>!vxaBusy(e));if(ty==='hq'){if(!eng.length)eng=VXA.eng.filter(e=>!e.site||e.site.dead||e.site.type!=='hq');eng=eng.sort((a,b)=>dd(a.x,a.y,x,y)-dd(b.x,b.y,x,y)).slice(0,2)}
  else{const e=vxaNear(eng,x,y);eng=e?[e]:[]}
  if(!eng.length||!vxaAct(A,1))return 0;return vxBuildAt(ty,x,y,eng)?1:0}
 if(kind==='wl'){const c=w[3],L=w[4];if(c.dead)return 0;const e=vxaNear(VXA.eng,c.x,c.y,o=>!vxaBusy(o));if(!e||!vxaAct(A,1))return 0;let n=0;
  for(const q of L){if(n>=8)break;const ty=q[3]?'gate':'fence';if(G.h.cr-HBLD[ty].cost<(VXA.bres|0))break;if(vxBuildAt(ty,q[0],q[1],[e],q[2]))n++}return n?1:0}
 return 0}
// engineers with nothing to do: finish orphaned sites, then wait inside the nearest command post
// an idle engineer earns credits close to a post while all is quiet: it burns fungus or clears a plant (one such job at a time)
function vxaPayPick(A,e){if(A.thr||A.inc||VXA.eng.length<2||terJobs(1).some(j=>terGain(terTgt(j))>0))return null;const c=vxaNear(VXA.cps,e.x,e.y);if(!c||c.prog<1)return null;
 const iv=A.iv,now=G.t;let b=null,bs=0;for(const o of terTargets(1,'dem',c.x,c.y,150)){const g=o.ovg?0:terGain(o);if(!g||(terIsNode(o)&&g<10)||terJobAt(o,'dem',1))continue;
  let foe=0;for(const k in iv.b){const r=iv.b[k];if(r[0]==='tower'&&dd(r[1],r[2],o.x,o.y)<95*95)foe=1}for(const k in iv.u){const r=iv.u[k];if(now-r[3]<40&&dd(r[1],r[2],o.x,o.y)<110*110)foe=1}if(foe)continue;
  const s=g/(60+Math.sqrt(dd(e.x,e.y,o.x,o.y)));if(s>bs){bs=s;b=o}}return b}
function vxaEngIdle(A){if(A.c%4)return;for(const e of VXA.eng){if(vxaBusy(e))continue;
  const s=vxaNear(VXA.sites,e.x,e.y,o=>!VXA.eng.some(q=>q.site===o));if(s){e.site=s;e.ord='idle';e.tgt=null;e.ptx=NaN;continue}
  const p=vxaPayPick(A,e);if(p&&vxaAct(A,1)&&terOrder([e],p,'dem')){const n=vxa4S(A).n;n.pay=(n.pay|0)+1;continue}
  const c=vxaNear(VXA.cps,e.x,e.y);if(c&&dd(e.x,e.y,c.x,c.y)>40*40&&e.ord==='idle'&&vxaAct(A,.3))vxaMv1(e,c.x+rr(-8,8),c.y+c.r+8)}}

// ---------------- economy: what to buy, what to save for ----------------
// the army make-up it wants (weights), from what it has seen of the brood (VXQ.counter = how much it reacts to it)
function vxaWant(A){const t=G.h.tech,f=VXA.cf,k=vxaQ().counter,w={marine:3,arc:0,flamer:0,sniper:0,mech:0,gunship:0};
 const sw=f.sw||0,big=f.big||0,rg=f.rg||0,air=f.air||0,tw=f.tw||0,mel=f.mel||0,aa=f.aa||0,ul=f.ul||0;
 // (walkers, flamers and gunships cannot hit fliers: skyreavers, void lancers, the ultra brood)
 if(t>=2){w.arc=.9+k*(3*sw+4*air);w.flamer=Math.max(.2,.7+k*(4*sw-3*air));w.sniper=.7+k*(5*big+1.5*air+4*ul);w.marine=2+k*(1.5*rg+2*air-2*ul)}
 if(t>=3)w.mech=Math.max(.3,.9+k*(3*tw+2*rg+2*(big-ul)-2*air));
 if(t>=4)w.gunship=Math.max(0,.4+k*(3*mel-3*aa));
 return w}
// the next unit to buy: the biggest gap between the wanted share and what it has (on the planet, in dropships, manifest)
function vxaNextUnit(A){const w=vxaWant(A),have=VXA.have,hs=G.h;let tot=0,ws=0;for(const k in w){tot+=(have[k]|0)*(HLOAD[k]||1);ws+=w[k]}
 const nm=have.medic|0,na=VXA.army.length;if(na>=5&&nm<Math.min(6,Math.floor(na/6)))return'medic';
 let best=null,bg=-1e9;for(const k in w){if(!w[k]||hs.tech<HUTECH[k])continue;const g=w[k]/ws-((have[k]|0)*(HLOAD[k]||1))/Math.max(1,tot);if(g>bg){bg=g;best=k}}return best||'marine'}
function vxaBuyOne(A,u,res){const hs=G.h;if(!u||hs.cr-HCOST[u]<res)return false;if(hLoad()+(HLOAD[u]||1)>6){vxaLaunch(A,1);if(hLoad()+(HLOAD[u]||1)>6)return false}
 if(!vxaAct(A,.35))return false;if(!vxBuy(u))return false;VXA.have[u]=(VXA.have[u]|0)+1;return true}
// where troops land: a cleared zone that waits for an engineer, the front post (another one if the front is under fire),
// the clearing, the landing zone
function vxaLand(A){const z=vxaZone(A),fz=vxaFreeZone();
 if(fz&&G.h.man.indexOf('engineer')>=0&&!VXA.eng.some(e=>dd(e.x,e.y,fz.x,fz.y)<160*160))return[fz.x,fz.y+12];
 let c=VXA.front;if(c&&A.thr&&A.thr.id===c.id&&VXA.cps.length>1)c=VXA.cps.find(o=>o!==c);
 if(c)return[c.x,c.y+c.r+14];if(z)return[z.x,z.y+12];return vxaSafeLZ(A)}
// no post and no zone: the landing zone (map edges, PICK SPOT) farthest from brood troops it has seen lately and from
// the hive, so a fresh wave doesn't drop into an army that camps the old landing zone
function vxaSafeLZ(A){const l=G.h.lz,iv=A.iv,now=G.t,hx=iv.h?iv.h[0]:WW/2,hy=iv.h?iv.h[1]:WH/2;let best=l?[l.x,l.y]:[WW/2,60],bs=1e18;
 const C=[];if(l)C.push([l.x,l.y]);if(MAP&&MAP.lz)for(const k in MAP.lz){const p=MAP.lz[k];if(p)C.push([p.x,p.y])}
 for(const p of C){let s=0;for(const k in iv.u){const r=iv.u[k];if(now-r[3]<90&&dd(r[1],r[2],p[0],p[1])<130*130)s+=VXPOW[r[0]]||1}
  const dh=Math.hypot(p[0]-hx,p[1]-hy);s+=dh<220?8:0;s-=dh*.002;if(s<bs){bs=s;best=p}}return[best[0]|0,best[1]|0]}
// launch the manifest when it is worth a flight (full-ish, out of credits, or urgent); several dropships can be in the air
function vxaLaunch(A,urg){const hs=G.h;if(!hs.man.length||!vxCanLaunch())return false;const ld=hLoad();
 // nothing left on the ground: a lone engineer or a couple of troops only feed the hive, so wait for a real flight
 if(A.weak&&!VXA.cps.length&&!VXA.army.length&&ld<Math.min(5,hCap()-1)&&!(ld>=2&&hs.cr<20&&G.t-(A.svT||0)>150)){if(!A.svT)A.svT=G.t;return false}A.svT=0;
 if(!(urg||ld>=4||(ld>=2&&hs.cr<35)||(hs.man.indexOf('engineer')>=0&&!VXA.eng.length)||(hs.man.indexOf('raider')>=0&&!A.sc.id)||(A.at<20&&ld>=1)))return false;
 const p0=vxaLand(A),p=vxDropFix(p0[0],p0[1]);if(!vxLaunch(p[0],p[1]))return false;A.ap-=1;return true}
function vxaEcon(A){const hs=G.h,Q=vxaQ(),at=A.at,W=VXA.W,fund=hs.fundT>0,ncp=VXA.cps.length;W.length=0;
 const apop=VXA.army.length+(VXA.have.mech|0)*2,cap=hCap(),floor=Math.min(cap-3,8+at/40),def=A.thr&&G.t-A.thS>=Q.react;
 A.weak=apop<floor*.65?1:0;// the army is broken: rebuild it before another post (and, with no post left, before ship levels or the armory)
 if(A.wantScout&&(!A.iv.h||!A.weak))W.push([A.iv.h?66:92,HCOST.raider,'u','raider']);
 if(A.wantPick&&!A.weak)W.push([A.inc||A.thr?60:74,HCOST.raider,'u','raider']);// lookouts (fog of war)
 // engineers: 2, +1 at the second and the fourth post
 const nE=VXA.have.engineer|0,wantE=Math.min(4,2+(ncp>=2?1:0)+(ncp>=4?1:0));if(nE<wantE)W.push([nE?72:101,HCOST.engineer,'u','engineer']);
 // ship level and armory
 const tl=hs.tech,sbK=G.t-A.iv.sb<300||(G.ms&&!G.ms.dead&&typeof spThreat==='function'&&spThreat().brood>0)||vxa5Sky(A);// (v4.1: the ascension intel too)
 if(tl<HTECH.length){const due=VXTECH[tl+1]*Q.techD*(sbK&&tl>=3?.6:1),okCP=tl<=2?VXA.cpa.length>=1||at>120:tl===3?ncp>=1:ncp>=2||sbK;
  if(at>=due&&okCP&&!(A.weak&&!ncp))W.push([tl<=2?88:tl===3?(sbK?88:84):sbK?92:tl===4&&VXA.cf.air>.15?82:79,HTECH[tl].cost,'tech'])}
 if(tl>=2&&!(A.weak&&!ncp)){const lim=Math.round(Q.arm*VXARM.length);for(let i=0;i<lim;i++){const a=VXARM[i];if(at<a[1]*Q.techD)break;let want=0;for(let j=0;j<=i;j++)if(VXARM[j][0]===a[0])want++;const lv=hs.arm[a[0]];if(lv<want&&lv<3){if(vxArmWhy(a[0]))continue;W.push([fund?52:64,HARM[a[0]].cost[lv],'arm',a[0]]);break}}}
 // warhawks at ship level V (the space turn picks how many)
 if(tl>=5&&A.whWant>spWhCount())W.push([A.whUrg?90:57,SPWHC,'wh']);
 // the base plan is the slow part (placement checks): it is worked out every 2 s and reused in between
 if(VXA.eng.length||(VXA.have.engineer|0)){const B=VXA.bp;if(G.t-VXA.bpT>=2||G.t<VXA.bpT){VXA.bpT=G.t;B.length=0;vxaBasePlan(A,B)}for(const w of B)if(!w.done)W.push(w)}
 // the army: a floor that grows with time comes first; the rest of the credits go to troops after the other wants
 W.push([def?95:apop<floor*.65?87:apop<floor?71:fund?62:40,0,'army']);
 vxa4Wants(A,W);
 W.sort((a,b)=>b[0]-a[0]);let res=0,resd=0,rp=0,rk='';const inc20=hIncome()*20;
 for(const w of W){const k=w[2];
  // urgent wants may dip into the savings (the saved-for item stays ~20 s of income away) for a while; never into
  // savings for something critical (the first engineer, a command post); defence always may
  const dip=rp<95&&(w[0]>=95||(w[0]>=80&&G.t-A.rsT<30));
  const r2=dip?Math.max(0,res-Math.min(inc20,res*.5)):res;
  if(k==='army'){vxaBuyArmy(A,r2);continue}
  if(w[1]>0&&hs.cr-r2<w[1]){if(!resd&&w[0]>=50){res+=w[1];resd=1;rp=w[0];rk=k+(typeof w[3]==='string'?w[3]:'')}continue}
  let ok=0;
  if(k==='u')ok=vxaBuyOne(A,w[3],r2);
  else if(k==='tech'){if(vxaAct(A,1))ok=vxTech()}
  else if(k==='arm'){if(vxaAct(A,1))ok=vxArmory(w[3])}
  else if(k==='wh'){if(vxaAct(A,1))ok=!!spBuyWarhawk()}
  else{VXA.bres=r2;ok=vxaBuild(A,w);if(ok)w.done=1}// done until the plan is worked out again
  if(!ok&&w[0]>=97&&!resd){res+=w[1];resd=1;rp=w[0];rk=k}}
 if(rk!==A.rsK){A.rsK=rk;A.rsT=G.t}A.res=res;vxaLaunch(A,def&&hLoad()>=2)}
function vxaBuyArmy(A,res){const room=hCap()-((VXA.have.engineer|0)?0:1);// keep a seat for an engineer when none is left
 for(let i=0;i<6;i++){if(A.ap<.35)break;const u=vxaNextUnit(A);if(hPop()+(HLOAD[u]||1)>room||!vxaBuyOne(A,u,res))break}}

// ---------------- the army ----------------
function vxaCen(l){let x=0,y=0,n=0;for(const e of l)if(!e.dead){x+=e.x;y+=e.y;n++}return n?[x/n,y/n,n]:null}
function vxaGo(A,l,x,y,mode,force){if(!l.length)return;if(!force&&!vxaAct(A,1))return;aiMove(l,clamp(x,6,WW-6),clY(y,6),mode||'amove')}
// where to strike in a siege: an ultra cocoon by the hive, an exposed queen, the heart, a lone queen (heart dead)
function vxaTarget(A){const iv=A.iv,now=G.t,hA=G.heart&&!G.heart.dead,qA=G.queen&&!G.queen.dead;
 const ut=typeof ugVxTarget==='function'?ugVxTarget(A):null;if(ut)return ut;// the queen in the underhive (07k_under)
 if(iv.uc&&now-iv.uc[2]<60&&iv.h&&dd(iv.uc[0],iv.uc[1],iv.h[0],iv.h[1])<140*140)return[iv.uc[0],iv.uc[1],'uc'];
 if(qA&&iv.q&&now-iv.q[2]<3&&(vxaExposed(A)||zhOn()&&iv.q[1]<UGB))return[iv.q[0],iv.q[1],'q'];// ZERO HOUR: a dead queen stays dead (07z_zero)
 if(hA&&iv.h)return[iv.h[0],iv.h[1],'h'];
 if(qA&&iv.q)return[iv.q[0],iv.q[1],'q'];
 if(iv.h)return[iv.h[0],iv.h[1],'h'];if(iv.hx)return[iv.hx[0],iv.hx[1],'h'];return null}
// the queen is exposed when she is in sight and no living royal brood stands guard by her (or her deflect armor is gone),
// or she is badly hurt, or she wandered off the heart
function vxaExposed(A){const q=G.queen;if(!q||q.dead||!vxaSees(q.x,q.y))return false;if(q.hp<q.mhp*.45)return true;
 const iv=A.iv;if(iv.h&&dd(q.x,q.y,iv.h[0],iv.h[1])>65*65)return true;if(q.dfl===0)return true;
 for(const o of VXA.seen)if(!o.dead&&o.type==='royal'&&dd(o.x,o.y,q.x,q.y)<40*40)return false;return true}
// the local fight around the army: visible brood value within 75 px of its centre vs the army value there
function vxaLocal(main){const c=vxaCen(main);if(!c)return[0,0];let b=0,m=0;
 for(const o of VXA.seen)if(!o.dead&&!o.hid&&(!o.d.bld||o.type==='tower')&&dd(o.x,o.y,c[0],c[1])<75*75)b+=(o.type==='queen'?3+G.lv*1.5:VXPOW[o.type]||0)*(.4+.6*o.hp/o.mhp);
 for(const e of main)if(dd(e.x,e.y,c[0],c[1])<75*75)m+=(VXPOW[e.type]||1)*(.4+.6*e.hp/e.mhp)*vxa4Arm(e);return[m*vxa4K(1),b*vxa4K(0)]}
function vxaCanPush(A,myP,est){const Q=vxaQ(),iv=A.iv,now=G.t;if(now<A.pCd||(!iv.h&&!iv.hx&&!iv.q))return false;const p4=vxa4Push(A,myP,est);if(p4>=0)return p4>0;
 // finish it: the hive army is beaten (a good look at the hive lately, a small army is enough), or ZERO HOUR cracked the
 // cores (07z_zero)
 if(VXA.main.length>=6&&(myP>=est*1.8&&myP>=8&&now-iv.scT<40||zhOn()&&myP>=est*.75))return true;
 if(VXA.main.length<10)return false;
 const qWin=!(G.queen&&!G.queen.dead)&&G.qT>25&&G.heart&&!G.heart.dead&&iv.h;// the HUD shows the queen dead: the heart is open
 if(qWin&&myP>=est*.6)return true;
 const H=G.heart,hunt=G.queen&&!G.queen.dead&&(!H||H.dead||(H.rg&&H.prog<1))&&(iv.q||(typeof ugVxKnown==='function'&&ugVxKnown(A)));// the heart is gone: hunt the queen before she regrows it
 if(hunt&&myP>=est*.5)return true;if(myP>=est*Q.pushK)return true;
 if(hPop()>=hCap()-3&&myP>=est*.95)return true;
 return!(G.heart&&!G.heart.dead)&&myP>=est*.8}
function vxaArmy(A){const Q=vxaQ(),now=G.t,main=VXA.main;main.length=0;for(const e of VXA.army)if(!e.vq)main.push(e);
 const myP=vxaPow(main),est=vxaHivePow(A);A.myP=Math.round(myP*10)/10;A.est=Math.round(est*10)/10;A.behind=est>myP*1.3+4?1:0;
 if(vxa4Hold(A))return;
 const th=A.thr,react=th&&now-A.thS>=Q.react;let st=A.st;
 if(react&&st!=='retreat'){if(st==='hold'||st==='def')st='def';else if(th.k>=2){const sp=vxaStatic(th.cx,th.cy);if(th.p>sp*1.3+3&&!(G.heart&&G.heart.hp<G.heart.mhp*.3))st='def'}}
 if(st==='def'&&(!th||now-A.thL>5))st='hold';
 st=vxa5St(A,st,main,myP);// v4.1: the army goes for bile titans by its buildings when it can (HUNT)
 if(st==='hold'&&vxaCanPush(A,myP,est)){st='stage';A.p0=myP;A.pushes++;A.rfP=1}
 if(st==='stage'||st==='siege'){const lc=vxaLocal(main);
  // pull out when the push has bled too much, sooner when the fight in front of it is clearly lost
  const rk=zhOn()?Q.retK*.75:Q.retK;// ZERO HOUR: no time to fall back (07z_zero)
  if((myP<A.p0*rk&&lc[1]>lc[0]*.8)||(myP<A.p0*(rk+.25)&&lc[1]>lc[0]*1.25)||main.length<4)st='retreat';
  // a stalled siege: the heart is not going down and the army is bleeding
  if(st==='siege'&&G.heart&&!G.heart.dead){const f=G.heart.hp/G.heart.mhp;if(f<A.pH-.04){A.pH=f;A.pHT=now}else if(now-A.pHT>(zhOn()?100:70)&&myP<A.p0*.75)st='retreat'}}
 if(st!==A.st){A.st=st;A.sT=now;A.ordT=-99;if(st==='retreat')A.pCd=now+35;if(st==='siege'){A.pH=G.heart&&!G.heart.dead?G.heart.hp/G.heart.mhp:1;A.pHT=now}}
 const med=VXA.med,rp=vxaRally(A);
 if(A.st==='stage'){const tg=vxaTarget(A);if(!tg){A.st='hold';A.ordT=-99}else{const d=vxaHiveDir(A,rp[0],rp[1]);A.sx=(tg[0]-d[0]*115)|0;A.sy=(tg[1]-d[1]*115)|0;if(tg[1]>UGB&&typeof ugVxStage==='function'){const sp=ugVxStage(A,d);A.sx=sp[0];A.sy=sp[1]}
  let n=0;for(const e of main)if(dd(e.x,e.y,A.sx,A.sy)<55*55)n++;if(n>=main.length*.7||now-A.sT>30){A.st='siege';A.sT=now;A.ordT=-99;A.pH=G.heart&&!G.heart.dead?G.heart.hp/G.heart.mhp:1;A.pHT=now}}}
 if(A.st==='retreat'){let n=0;for(const e of main)if(dd(e.x,e.y,rp[0],rp[1])<60*60)n++;if(n>=main.length*.75||now-A.sT>25){A.st='hold';A.sT=now;A.ordT=-99}}
 const force=A.ordT<0;if(!force&&now-A.ordT<2.2)return;A.ordT=now;
 const c=vxaCen(main),mx=c?c[0]:rp[0],my=c?c[1]:rp[1],hk=VXA.hawks.filter(e=>e.stance==='strike');
 switch(A.st){
 case'hold':{const far=main.filter(e=>dd(e.x,e.y,rp[0],rp[1])>42*42&&e.ord!=='attack');vxaGo(A,far,rp[0],rp[1],'amove',force);break}
 // defend: charge a weaker attack; against a stronger one fight at the post, under its gun and the turrets
 case'def':if(th){let x=th.x,y=th.y;if(th.id&&th.p>myP*.7+vxaStatic(th.cx,th.cy)*.5){x=th.cx+(th.x-th.cx)*.3;y=th.cy+(th.y-th.cy)*.3}vxaGo(A,main.slice(),x,y,'amove',1)}break;
 case'stage':vxaGo(A,main.concat(hk),A.sx,A.sy,'amove',force);break;
 case'siege':{const tg=vxaTarget(A);if(!tg){A.st='hold';break}vxaGo(A,main.filter(e=>e.ord!=='attack'||!e.tgt||e.tgt.dead).concat(hk),tg[0],tg[1],'amove',force);
  // walkers break buildings: send them at the heart / towers in sight
  const t=vxaSiegeBld(A,tg);if(t)vxaAtkL(A,main.filter(e=>e.type==='mech'),t);
  // snipers outrange spore towers: they pick off the nearest tower in sight
  if(Q.micro){const sn=main.filter(e=>e.type==='sniper'&&(!e.tgt||e.tgt.dead||e.tgt.d.bld));const c2=vxaCen(sn);if(c2){let tw=null,ts=1e18;for(const o of VXA.seen){if(o.dead||o.type!=='tower')continue;const d2=dd(o.x,o.y,c2[0],c2[1]);if(d2<ts){ts=d2;tw=o}}if(tw&&ts<110*110)vxaAtkL(A,sn,tw)}}break}
 case'retreat':vxaGo(A,main.slice(),rp[0],rp[1],'move',1);break
 case'ti':vxa5Hunt(A,main,force);break}
 // medics stay a little behind the troops
 if(med.length){const d=vxaHiveDir(A,mx,my),bx=clamp(mx-d[0]*14,6,WW-6),by=clY(my-d[1]*14,6),far=med.filter(e=>dd(e.x,e.y,bx,by)>30*30);if(far.length&&vxaAct(A,.5))aiMove(far,bx,by,A.st==='retreat'?'move':'amove')}}
// a building target for walkers in a siege: the heart when in sight, else the nearest seen tower
function vxaSiegeBld(A,tg){let b=null,bs=110*110;for(const o of VXA.seen){if(o.dead||!o.d.bld||(o.type!=='heart'&&o.type!=='tower'))continue;const s=dd(o.x,o.y,tg[0],tg[1])-(o.type==='heart'?2000:0);if(s<bs){bs=s;b=o}}return b}
// attack order (same effect as cmdAttack): the units of l that can hit t
function vxaAtkL(A,l,t){let n=0;for(const e of l){if(e.dead||e.s.noatk||!canHit(e,t)||(e.ord==='attack'&&e.tgt===t))continue;if(!n&&!vxaAct(A,.6))return 0;vxaAtk1(e,t);n++}return n}

// ---------------- micro ----------------
function vxaMicro(A){const Q=vxaQ(),now=G.t,main=VXA.main,hs=G.h;if(!main.length)return;
 // queen snipe: every gun in reach turns on an exposed queen (even an easy commander notices that, sometimes)
 const q=G.queen;if(q&&!q.dead&&(Q.micro||Math.random()<.3)&&vxaExposed(A)){const sh=main.filter(e=>!e.s.noatk&&!e.s.flame&&canHit(e,q)&&dd(e.x,e.y,q.x,q.y)<(e.s.rng+55)*(e.s.rng+55));if(sh.length)vxaAtkL(A,sh,q)}
 if(!Q.micro||!main.some(e=>e.tgt&&!e.tgt.dead&&e.hurt>0))return;
 // badly hurt troops fall back to the nearest medic while the others hold the line
 if(VXA.med.length)for(const e of main){if(A.ap<1)break;if(e.hp>e.mhp*.33||e.hurt<=0||e.type==='mech')continue;const m=vxaNear(VXA.med,e.x,e.y);if(!m)continue;
  e.vq='w';vxaMv1(e,clamp(m.x+rr(-4,4),4,WW-4),clY(m.y+rr(-4,4),4));A.ap-=.4}
 // focus fire: the most valuable visible enemy that can be killed fast (deflecting royals are a waste of shots)
 if(now-A.fT>(Q.micro>=2?1.2:2.4)){A.fT=now;const c=vxaCen(main);let best=null,bs=0;
  for(const o of VXA.seen){if(o.dead||o.hid||o.untarg||o.d.bld||o.s.noatk||o.sp||dd(o.x,o.y,c[0],c[1])>85*85)continue;let v=(o.type==='queen'?3+G.lv*1.5:VXPOW[o.type]||.5)/(o.hp+15);
   if(o.dfl>0)v*=.2;if(o.type==='lancer'||o.type==='spitter')v*=1.4;if(v>bs){bs=v;best=o}}
  if(best){const sh=main.filter(e=>!e.s.noatk&&!e.s.flame&&e.type!=='mech'&&canHit(e,best)&&dd(e.x,e.y,best.x,best.y)<(e.s.rng+25)*(e.s.rng+25)).sort((a,b)=>dd(a.x,a.y,best.x,best.y)-dd(b.x,b.y,best.x,best.y)).slice(0,Q.micro>=2?7:4);vxaAtkL(A,sh,best)}}
 // stim in a real fight
 if(hs.tech>=3&&hs.cd.stim<=0){const inf=main.filter(e=>e.tgt&&!e.tgt.dead&&e.hp>e.mhp*.55&&e.type!=='mech'&&!e.d.fly&&dd(e.x,e.y,e.tgt.x,e.tgt.y)<(e.s.rng+30)*(e.s.rng+30));if(inf.length>=5&&vxaAct(A,1))vxStim(inf)}}

// ---------------- orbital support ----------------
// the best strike spot: a clump of visible brood that is standing still (the strike lands 2.2 s later)
// (v4.1: the marker is led onto a clump on the move, VXQ5.lead)
function vxaClump(A){const S=VXA.seen,R=G.h.tech>=4?21:17;let best=null,bs=0,n=0,bvx=0,bvy=0;
 for(const a of S){if(a.dead||a.hid||a.untarg||a.d.bld||a.type==='egg'||a.z>3||!vxOrbNear(a.x,a.y))continue;if(++n>40)break;let s=0,vx=0,vy=0,tw=0;
  for(const o of S){if(o.dead||o.hid||o.untarg||o.d.bld||o.z>3)continue;if(dd(a.x,a.y,o.x,o.y)>R*R)continue;const v=(Math.abs(o.vx)+Math.abs(o.vy)>10?.35:1)*vxa5Slow(o,R),w=(o.type==='queen'?4:o.type==='larva'||o.type==='egg'?.3:Math.max(.5,VXPOW[o.type]||.5));s+=w*v;tw+=w;vx+=(o.vx||0)*w;vy+=(o.vy||0)*w}
  if(s>bs){bs=s;best=[a.x,a.y,s];bvx=vx/(tw||1);bvy=vy/(tw||1)}}
 if(best){const p=vxa5Lead(best[0],best[1],bvx,bvy,R);if(vxOrbNear(p[0],p[1])){best[0]=p[0];best[1]=p[1]}}return best}
// a strike at a core (the same button): the queen in sight standing still in ZERO HOUR, or in a siege when she is hurt or
// exposed; the heart in sight when it matters (ZERO HOUR, her rebirth counting down, a new heart growing), the army at it
function vxaCoreStrike(A){const q=G.queen,h=G.heart,zh=zhOn();
 if(q&&!q.dead&&!q.sp&&!q.hid&&q.y<UGB&&fogVisE(1,q)&&Math.abs(q.vx||0)+Math.abs(q.vy||0)<6&&(zh||A.st==='siege'&&(q.hp<q.mhp*.6||vxaExposed(A))))return[q.x,q.y];
 if(h&&!h.dead&&h.y<UGB&&fogVisE(1,h)&&(zh||G.qT>0&&!(q&&!q.dead)||h.rg&&h.prog<1)){const c=vxaCen(VXA.main);if(h.rg||c&&dd(c[0],c[1],h.x,h.y)<110*110)return[h.x,h.y]}
 return null}
function vxaOrbital(A){const hs=G.h,Q=vxaQ(),now=G.t;if(A.c%2||Math.random()>Q.orb)return;
 if(hs.cd.strike<=0&&hs.cr>=HORB.strike.cost+A.res*.25&&!vxOrbLv('strike')){const go=p=>p&&!vxOrbWhy('strike',p[0],p[1]),c=vxaCoreStrike(A);if(go(c)&&vxaAct(A,1)&&vxOrb('strike',c[0],c[1])){A.cs=(A.cs|0)+1;return}
  const t5=vxa5StrikeT(A);if(go(t5)&&vxaAct(A,1)&&vxOrb('strike',t5[0],t5[1])){vxa5S(A).n.tstrike++;return}
  const t=vxaClump(A);if(t&&t[2]>=5&&go(t)&&vxaAct(A,1)){vxOrb('strike',t[0],t[1]);return}}
 if(hs.cd.medevac<=0&&hs.cr>=HORB.medevac.cost){let w=0,n=0;for(const e of VXA.army){n++;if(e.hp<e.mhp*.5)w++}if(n&&w>=Math.max(5,n*.35)&&vxaAct(A,1)){vxOrb('medevac');return}}
 if(hs.cd.pod<=0&&hs.cr>=HORB.pod.cost+40+A.res*.25&&!vxOrbLv('pod')){let p=null;const th=A.thr;
  if(th&&now-A.thS>=Q.react&&th.k>=2&&vxaStatic(th.cx,th.cy)<7){const d=Math.hypot(th.x-th.cx,th.y-th.cy)||1;p=[th.cx+(th.x-th.cx)/d*18,th.cy+(th.y-th.cy)/d*18]}
  else if(A.st==='siege'&&hs.cr>280){const c=vxaCen(VXA.main);if(c){const d=vxaHiveDir(A,c[0],c[1]);p=[c[0]-d[0]*16,c[1]-d[1]*16]}}
  if(p){const sp=hFindSpot('turret',p[0],p[1],1);if(sp&&!vxOrbWhy('pod',sp[0],sp[1])&&vxaAct(A,1))vxOrb('pod',sp[0],sp[1])}}}

// ---------------- orbit: warhawks and stances ----------------
// DEFEND while super broods are in orbit or were seen on the planet lately (or the mothership is low), else STRIKE.
function vxaSpace(A){const m=G.ms;A.whWant=0;A.whUrg=0;if(!m||m.dead||typeof spThreat!=='function')return;const T=spThreat(),up=T.reavers+T.lancers+T.ultras,now=G.t,iv=A.iv;
 const sb=now-iv.sb<60||vxa5Sky(A),danger=up>0||T.ms<.35||sb;if(danger)A.spD=now;
 const want=now-A.spD<20?'defend':'strike',hs=G.h;
 if(hs.tech>=5){A.whWant=danger?spWhMax():Math.min(spWhMax(),2+(hs.cr>500?2:0)+(A.at>1300?1:0));A.whUrg=up>0||sb?1:0}
 if(spWhCount()&&spAllStance()!==want&&vxaAct(A,1))spSetStance('all',want)}

// ---------------- campaign reinforcements ----------------
// It holds the offer (no auto-call) and presses CALL REINFORCEMENTS when it is useful: a base or the clearing under
// attack, a push starting, the army thin, or the offer about to run out.
function vxaReinf(A){if(typeof cmpCanCall!=='function'||typeof cmpCall!=='function')return;if(G.rf&&G.rf[1])G.rf[1].hold=1;
 if(!cmpCanCall(1)){A.rcT=0;A.rfP=0;return}const Q=vxaQ(),now=G.t;if(!A.rcT)A.rcT=now+Q.react*1.5+rr(0,2);if(now<A.rcT)return;
 const left=typeof cmpRfLeft==='function'?cmpRfLeft(1):0,useful=(A.thr&&now-A.thS>=Q.react)||A.rfP||A.st==='siege'||A.st==='ti'||VXA.main.length<8||left<6;
 if(useful&&vxaAct(A,1)&&cmpCall(1)){A.rcT=0;A.rfP=0}}

// ---------------- summary for tests ----------------
function vxaIntel(){const A=G.vai;if(!A||A.v!==3)return null;const iv=A.iv;let nu=0;for(const k in iv.u)nu++;
 return{st:A.st,at:Math.round(A.at),myP:A.myP,est:A.est,pushes:A.pushes,heart:iv.h?[iv.h[0],iv.h[1],Math.round(G.t-iv.h[2])]:null,queen:iv.q?Math.round(G.t-iv.q[2]):-1,
  units:nu,comp:Object.assign({},VXA.comp),zid:A.zid,cps:VXA.cpa.length,thr:A.thr?Math.round(A.thr.p):0,scout:A.sc.ph,wh:A.whWant|0,res:A.res,cs:A.cs|0}}

// ===================== v4: THE DOMINION UPDATE (the VERTX AI learns the v4 features) =====================
// Everything below goes through the same calls as the VERTX buttons (vxCPUpgrade, bldTurretUp, bldSell, terOrder,
// vxBuildAt, vxOrb, move / attack orders) with the same costs, locks and fog; difficulty only changes timing and judgement
// (VXQ4). Hooks in the code above are one-liners: vxAI -> vxa4, vxaEcon -> vxa4Wants, vxaBuild -> vxa4Do, vxaClear ->
// vxa4NoClear, vxaArmy -> vxa4Hold, vxaCanPush -> vxa4Push, vxaThreat -> vxa4Pts, vxaRally -> vxa4Home, strength ->
// vxa4K / vxa4Arm, turrets wanted -> vxa4TB, orders -> vxaMv1 / vxaAtk1.
//  - CP MK II: refits the front command post once ship level IV is in, before more troops when its turret ring is full
//    (more room, health and gun; HARD also a second post); TURRET MK II/III (campaign
//    perk TURRET SCHEMATICS): upgrades the turrets of posts that already have the turrets they want, the front first.
//  - SELL: a command post (or other) site that a swarm reaches before it can finish (75% back), cut-off structures (no
//    command post in range any more) when credits are short or a push needs funding. Never under fire (the rules lock a
//    structure for 2.5 s after a hit) and never with brood right next to it.
//  - DEMOLISH (engineers): rocks and trees that take the room a post needs, a rock on the walking route from the front post
//    to the hive when the way round is much longer; BURN the fungus the brood mines where VERTX holds the ground (or close
//    to a post, where no brood was seen lately). An important job may take an engineer off a build while all is quiet. HIVE
//    BLISTERS by its posts are shot by the army (skitters burst out, so troops do it, not engineers).
//  - campaign battles: the tier bonus of both sides and the VERTX armor bar count in its strength estimates, the larger troop
//    limit is filled, the COMMANDER DISCOUNT buys more turrets. METEOR INVASION (VERTX holds the world): during METEORS
//    INBOUND the army gathers by the posts (the big meteor lands away from buildings) and credits are kept for a strike;
//    while they fall troops step out of the target rings; after the big impact it strikes the seed and pushes the fresh
//    hive before it grows. DREADCROWN: while the COMMAND CITADEL stands it builds command posts without clearing and forward
//    turrets at the siege staging point; the citadel and the COMMANDER are defended first, a bodyguard stays with him.
//  - WATCH TOWERS (ship level IV): once the posts it wants stand, one more zone is cleared for a tower toward the hive
//    (vision, searchlight, snipers); HARD also refits one to MK II. FORWARD OUTPOSTS (perk): an outpost on cleared ground
//    away from the posts. The JEEP: one, to ferry engineers to far build sites (it waits behind the front post); HARD
//    refits it to MK II. Jeeps and passengers are not army (vxaFrame hook vxa4Veh); the tower zone is kept from posts
//    (vxaFreeZone hook vxa4WtZ) and its clearing asked for in vxaClear (vxa4WtWant).
// State: G.vai.v4 (plain data, saved with the match). Entity role vq 'g' = the Commander's bodyguard.
// Knobs per difficulty (decision quality only): cp1 keeps the price of the first command post while clearing; cpu s after arrival before the first CP refit (cpu2: refit a second post
// too), tup: diligence for turret upgrades, sell: 0 never, 1 doomed sites and cut-off structures when short, 2 also to fund a
// push, dem: engineer demolitions at once, route: route demolitions per battle, burn: fungus burn jobs at once (0 never),
// blis: chance to clear a blister by a post, met: 0 ignores the meteor warning, 1 gathers and punishes, 2 also strikes the
// seed; dodge: steps out of target rings; pun: strength share that is enough to punish a fresh landing; fwd: forward turrets
// (citadel); guard: bodyguards for the Commander; cmdK: extra strength wanted before pushing while the Commander is out;
// wt / wtu: watch towers / MK II refits, fop: forward outposts (perk), jeep / jeepU: jeeps / MK II refit.
const VXQ4=[
 {cp1:0,cpu:1500,cpu2:0,tup:.35,sell:0,dem:1,route:0,burn:0,blis:.4,met:0,dodge:0,pun:9,fwd:0,guard:2,cmdK:.35,wt:0,wtu:0,fop:0,jeep:0,jeepU:0},
 {cp1:1,cpu:600,cpu2:0,tup:.8,sell:1,dem:1,route:1,burn:1,blis:1,met:1,dodge:1,pun:.75,fwd:2,guard:3,cmdK:.25,wt:1,wtu:0,fop:1,jeep:1,jeepU:0},
 {cp1:1,cpu:600,cpu2:0,tup:1,sell:2,dem:2,route:3,burn:2,blis:1,met:2,dodge:1,pun:.6,fwd:4,guard:4,cmdK:.15,wt:1,wtu:1,fop:2,jeep:1,jeepU:1},
 {cp1:1,cpu:600,cpu2:0,tup:1,sell:2,dem:2,route:3,burn:2,blis:1,met:2,dodge:1,pun:.6,fwd:4,guard:4,cmdK:.15,wt:1,wtu:1,fop:2,jeep:1,jeepU:1}];
const VXA4K={cpu:1,tup:1,dem:1,save:1,cp4:1,fwd:1,wt:1,wtu:1,fop:1,jup:1};
function vxaQ4(){return VXQ4[Math.min(vxaD(),VXQ4.length-1)]}
function vxa4S(A){let S=A.v4;if(!S||!S.n)S=A.v4={n:{sell:0,sellCr:0,dem:0,burn:0,cpu:0,tup:0,blis:0,fwd:0,cp4:0,dodge:0,strike:0,punish:0,guard:0,route:0,metG:0,wt:0,wtu:0,fop:0,ferry:0,jup:0},
  sT:0,bT:0,rT:-99,rN:0,rO:-1,mT:-99,mx:-1,my:-1,pT:-999,stT:-99,gT:0};return S}
// a move / attack order for one unit with the fields cmdMove / cmdAttack leave (no stale breach, flow field or group state)
function vxaMv1(e,x,y,mode){e.ord=mode||'move';e.tx=x;e.ty=y;e.gx=x;e.gy=y;e.tgt=null;e.otg=null;e.brk=null;e.eng=null;e.fk=0;e.grp=0;e.garr=0;e.aim=0;e.ptx=NaN}
function vxaAtk1(e,t){e.ord='attack';e.tgt=t;e.otg=null;e.brk=null;e.fk=0;e.grp=0;e.tx=t.x;e.ty=t.y;e.gx=t.x;e.gy=t.y;e.ptx=NaN}
// build-anywhere: the Command Citadel stands (07i)
function vxa4Any(){return typeof eliteBuildAny==='function'&&eliteBuildAny()}
// the tier factor of team t's units in this battle (health and damage both scale: about k^2 in a fight; BLACK brood also
// regenerate and run faster). What the tier tag on the HUD tells a player.
function vxa4K(t){const F=G.fr;if(!F||!F.tier||typeof FRM==='undefined')return 1;const k=FRM.k[t]||1;return k*k*(t===0&&FRM.reg[0]?1.1:1)}
// the VERTX armor bar (BLACK worlds VERTX holds): a fresh bar is full until the first hit
function vxa4Arm(e){return typeof FRM!=='undefined'&&FRM.arm[1]?1+.25*(e.armM===undefined?1:clamp((e.arm||0)/e.armM,0,1)):1}
// extra turrets per post: buildings are 40% cheaper (COMMANDER DISCOUNT)
function vxa4TB(){return G.el&&G.el.disc?1:0}
function vxa4MetPh(){const F=G.fr,M=F&&F.met;return M&&M.ph!=='done'?M.ph:''}

// ---- per think (after the economy) ----
function vxa4(A){const S=vxa4S(A),Q4=vxaQ4();
 vxa4Guard(A,S,Q4);vxa4Sell(A,S,Q4);vxa4Blister(A,S,Q4);vxa4Meteor(A,S,Q4);vxa4Route(A,S,Q4);vxa4WtTick(A,S);vxa4Jeep(A,S,Q4)}

// ---- wants (pushed into the economy list; the same priority / saving rules as every other want) ----
function vxa4Wants(A,W){const S=vxa4S(A),Q4=vxaQ4(),hs=G.h,at=A.at;
 // keep the price of an orbital strike for the landing while the meteors are inbound
 vxa4MetHit(S);const mp=vxa4MetPh();if(Q4.met>=2&&(mp==='warn'||mp==='fall'||S.mx>=0&&G.t-S.stT<5)&&hs.cd.strike<=2)W.push([97,HORB.strike.cost,'save']);
 // the first command post: keep its price while the first clearing runs (it goes up the moment the ground is clear)
 if(Q4.cp1&&!VXA.cpa.length&&(A.zid||vxaFreeZone()))W.push([99,HBLD.hq.cost,'save']);
 // CP MK II
 if(typeof vxCPUpOK==='function'&&hs.tech>=BLDC.cp.tech&&at>=Q4.cpu&&!(A.weak&&VXA.cps.length<2)){let n2=0;for(const c of VXA.cps)if((c.lvl|0)>=2||c.bu)n2++;
  if(n2<1+(Q4.cpu2&&VXA.cps.length>=3?1:0)){const c=vxa4CPPick(A);if(c){const hit=A.thr&&A.thr.id===c.id||c.hp<c.mhp*.85,f=c===VXA.front;
   // a front post with its turret ring full (or no room left) gains the most from MK II: more range (room), health and gun;
   // with the army at its floor the refit goes before more troops
   const full=f&&(vxaCount(c,'turret')>=3||G.t-(A.ns[c.id+'turret']||-99)<90),ok=vxa4ArmyOK(A);
   W.push([full&&ok&&!A.weak?74:f&&(hit||A.behind)?66:full?63:f?54:48,BLDC.cp.cost,'cpu',c])}}}
 // TURRET MK II / III (needs the campaign perk)
 if(typeof bldTurretUpOK==='function'&&bldPerk(1,'turret')>=1&&Math.random()<Q4.tup){const t=vxa4TurPick(A);if(t)W.push([t[0],bldUpCost(t[1]),'tup',t[1]])}
 // the Command Citadel stands: command posts without clearing, forward turrets at the staging point
 if(vxa4Any())vxa4AnyWants(A,W,S,Q4);
 // room for a post: demolish a rock or tree inside a cramped ring
 if(typeof terOrder==='function'&&VXA.eng.length){let jobs=0;for(const j of terJobs(1))if(j.o>=0)jobs++;
  if(jobs<Q4.dem){const o=vxa4RoomPick(A);if(o)W.push([60,terCost(o,'dem'),'dem',o]);
   else if(S.rO>=0){const r=terObj(S.rO);if(r&&terCanDemolish(1,r))W.push([47,terCost(r,'dem'),'dem',r]);else S.rO=-1}}
  // starve the hive: burn fungus the brood mines where VERTX holds the ground
  let bj=0;for(const j of terJobs(1))if(j.o<0)bj++;if(Q4.burn&&bj<Q4.burn&&at>200){const n=vxa4BurnPick(A);if(n)W.push([n[0],0,'dem',n[1]])}}
 vxa4WtWants(A,W,S,Q4)}
// carry out a v4 want (vxaBuild dispatch). 1 = done
function vxa4Do(A,w){const k=w[2],S=vxa4S(A);
 if(k==='save')return 0;
 if(k==='cp4'||k==='fwd'){const w2=w.slice();w2[2]='b';const ok=vxaBuild(A,w2);if(ok){S.n[k]++;if(k==='cp4')S.cpX=null}return ok}
 if(k==='cpu'){const c=w[3];if(vxCPUpOK(c)||!vxaAct(A,1))return 0;if(!vxCPUpgrade(c))return 0;S.n.cpu++;return 1}
 if(k==='wt'||k==='wtu'||k==='fop'||k==='jup')return vxa4WtDo(A,w,S);
 if(k==='tup'){const t=w[3];if(bldTurretUpOK(t)||!vxaAct(A,1))return 0;if(!bldTurretUp(t))return 0;S.n.tup++;return 1}
 if(k==='dem'){const o=w[3],nd=terIsNode(o);if(terWhy(1,o,'dem'))return 0;
  // a free engineer; for an important job (room for a post, a held fungus field) one may leave a build while all is quiet
  let e=vxaNear(VXA.eng,o.x,o.y,q=>!vxaBusy(q));if(!e&&w[0]>=58&&!A.thr&&!A.inc)e=vxaNear(VXA.eng,o.x,o.y,q=>!q.tj&&q.ord!=='terra');if(!e||!vxaAct(A,1))return 0;const j=terOrder([e],o,'dem');if(!j)return 0;
  if(TER.newJob){if(nd)S.n.burn++;else{S.n.dem++;if(o.i===S.rO){S.n.route++;S.rN++;S.rO=-1}}}return 1}
 return 0}

// the post to refit: the front one (or the one being hit), finished, not refitting
function vxa4CPPick(A){let b=null,bs=-1e9;for(const c of VXA.cps){if((c.lvl|0)>=2||c.bu||c.prog<1)continue;let s=c===VXA.front?50:0;if(A.thr&&A.thr.id===c.id)s+=80;s+=vxaCount(c,'turret')*3;s-=c.hp<c.mhp*.5?30:0;if(s>bs){bs=s;b=c}}return b}
// a turret to upgrade: [priority, turret]. Posts that have the turrets they want (or no room for more) upgrade instead.
function vxa4TurPick(A){let b=null,bs=-1e9;const front=VXA.front;
 for(const e of ENTS){if(e.dead||e.t!==1||e.type!=='turret'||e.sp||e.prog<1||e.bu)continue;const why=bldTurretUpOK(e);if(why&&why.indexOf('NEED ')!==0)continue;
  const c=vxaNear(VXA.cps,e.x,e.y);if(!c||dd(c.x,c.y,e.x,e.y)>vxCPR(c)*vxCPR(c))continue;const isF=c===front,nt=vxaCount(c,'turret'),full=nt>=(isF?3:2)||G.t-(A.ns[c.id+'turret']||-99)<90;
  if(!full)continue;let s=(isF?30:0)+(e.hp<e.mhp*.8?15:0)+(A.thr&&A.thr.id===c.id?40:0)-bldLevel(e)*12;if(s>bs){bs=s;b=[A.thr&&A.thr.id===c.id||A.behind&&isF?64:isF?52:44,e]}}
 return b}
// a rock or tree to blow up: inside the ring of a post that recently found no room for a building
function vxa4RoomPick(A){for(const c of VXA.cps){const t=Math.max(A.ns[c.id+'turret']||-99,A.ns[c.id+'outpost']||-99,A.ns[c.id+'pylon']||-99);if(G.t-t>40)continue;
  const R=vxCPR(c)-4,L=terTargets(1,'dem',c.x,c.y,R);for(const o of L){if(terIsNode(o)||o.ovg||terJobAt(o,'dem',1))continue;if(dd(o.x,o.y,c.x,c.y)<(c.r+o.r+4)*(c.r+o.r+4))continue;return o}}return null}
// a fungus node to burn: [priority, node]. Nodes the brood mines (by a gut pit it has seen, or near the hive) where the army
// stands, or that no brood has been seen near lately and no spore tower guards
function vxa4BurnPick(A){const iv=A.iv,now=G.t,h=iv.h||iv.hx,c=vxaCen(VXA.main),win=A.st==='stage'||A.st==='siege'&&A.myP>=A.est;let b=null,bs=0;
 for(const n of terTargets(1,'dem')){if(!terIsNode(n)||n.amt<70||terJobAt(n,'dem',1))continue;
  let mined=h&&dd(n.x,n.y,h[0],h[1])<170*170,tw=0;for(const k in iv.b){const r=iv.b[k];if(r[0]==='pit'&&dd(r[1],r[2],n.x,n.y)<60*60)mined=true;if(r[0]==='tower'&&dd(r[1],r[2],n.x,n.y)<95*95)tw++}
  if(!mined)continue;const held=c&&c[2]>=6&&dd(c[0],c[1],n.x,n.y)<120*120&&(win||A.st==='hold');let foe=0;
  for(const k in iv.u){const r=iv.u[k];if(now-r[3]<40&&dd(r[1],r[2],n.x,n.y)<110*110)foe+=VXPOW[r[0]]||1}
  if(!held&&(tw||foe>1.5||(h&&dd(n.x,n.y,h[0],h[1])<200*200)))continue;
  // an unheld node only within a short, safe walk of a post
  const cp=held?null:vxaNear(VXA.cps,n.x,n.y);if(!held&&(!cp||dd(cp.x,cp.y,n.x,n.y)>280*280))continue;
  const s=n.amt*(held?1.4:1);if(s>bs){bs=s;b=[held?60:52,n]}}return b}

// ---- the Command Citadel: build anywhere ----
// no clearing while it stands (vxaClear hook): the command post wants come from vxa4AnyWants
function vxa4NoClear(A){if(!vxa4Any())return false;if(A.zid){for(const e of VXA.army)if(e.vq==='c')e.vq='';A.zid=0}return true}
function vxa4AnyWants(A,W,S,Q4){
 if(VXA.cpa.length<Math.min(vxaWantCP(A)+1,vxaQ().maxCP+1)&&!VXA.cpa.some(c=>c.prog<1)&&G.t-(S.cpT||-99)>20){S.cpT=G.t;const p=vxaSite(A),sp=p&&hFindSpot('hq',p[0],p[1]);if(sp){S.cpX=sp;S.cpXT=G.t}}
 if(S.cpX&&G.t-S.cpXT<20&&!VXA.cpa.some(c=>dd(c.x,c.y,S.cpX[0],S.cpX[1])<30*30)&&hCanBuild('hq',S.cpX[0],S.cpX[1]))W.push([82,HBLD.hq.cost,'cp4','hq',S.cpX[0],S.cpX[1]]);
 // forward turrets by the staging point of a push (the hive must be known; creep still blocks building)
 if(Q4.fwd&&(A.st==='stage'||A.st==='siege')&&A.sx>0&&G.h.tech>=1){const fp={x:A.sx,y:A.sy,id:'fwd'},n=vxaCount(fp,'turret',60);
  if(n<Q4.fwd){const d=vxaHiveDir(A,A.sx,A.sy);W.push([61,HBLD.turret.cost,'fwd','turret',fp,Math.atan2(d[1],d[0])+(n%2?.6:-.6),8,26])}}}
// the base anchor when no command post stands: the citadel (or the Commander)
function vxa4Home(){const c=typeof eliteCitadel==='function'?eliteCitadel():null;if(c)return[c.x,c.y+c.r+12];const m=typeof eliteCommander==='function'?eliteCommander():null;return m?[m.x,m.y+8]:null}
// threat points (vxaThreat hook): the citadel like a post, the Commander above everything
function vxa4Pts(P){if(typeof eliteCitadel!=='function')return;const c=eliteCitadel();if(c)P.push([c.x,c.y,c.r+90,3,c]);const m=eliteCommander();if(m)P.push([m.x,m.y,95,5,m])}

// ---- the Commander: a bodyguard, no all-in pushes while he is out ----
function vxa4Guard(A,S,Q4){const m=typeof eliteCommander==='function'?eliteCommander():null,G0=[];for(const e of VXA.army)if(e.vq==='g')G0.push(e);
 if(!m){for(const e of G0)e.vq='';return}let want=Q4.guard;if(A.thr&&A.thr.id===m.id)want+=3;
 while(G0.length>want)G0.pop().vq='';
 if(G0.length<want){const c=VXA.army.filter(e=>(!e.vq||e.vq==='c')&&vxArmed(e)&&e.type!=='raider').sort((a,b)=>dd(a.x,a.y,m.x,m.y)-dd(b.x,b.y,m.x,m.y));for(const e of c){if(G0.length>=want)break;e.vq='g';G0.push(e);S.n.guard++}}
 if(G.t-S.gT<2.5)return;S.gT=G.t;const far=G0.filter(e=>dd(e.x,e.y,m.x,m.y)>26*26&&e.ord!=='attack');if(far.length&&vxaAct(A,.5))aiMove(far,m.x,m.y+6,'amove')}
// push opinion (vxaCanPush hook): -1 none, 0 not now, 1 push now
function vxa4Push(A,myP,est){const S=vxa4S(A),Q4=vxaQ4(),iv=A.iv,now=G.t;
 // the Commander is out: only a clearly winning push
 if(typeof eliteCommander==='function'&&eliteCommander()&&myP<est*(vxaQ().pushK+Q4.cmdK))return 0;
 // punish a fresh meteor landing before the hive grows
 if(Q4.met&&now-S.pT<110&&iv.h&&VXA.main.length>=6&&myP>=est*Q4.pun){S.n.punish++;S.pT=-999;return 1}
 return-1}

// ---- selling ----
function vxa4Sell(A,S,Q4){if(!Q4.sell||typeof bldSell!=='function')return;const now=G.t;if(now-S.sT<3)return;S.sT=now;
 const any=vxa4Any(),cr=G.h.cr,need=(A.rsK==='bhq'&&cr<HBLD.hq.cost)||(!VXA.cps.length&&A.weak&&cr<60)||(Q4.sell>=2&&A.st==='stage'&&now-A.sT<12&&cr<150);
 for(const e of ENTS){if(e.dead||e.t!==1||!e.d.bld||e.sp||e.gone)continue;const ty=e.type;if(ty!=='hq'&&ty!=='turret'&&ty!=='pylon'&&ty!=='outpost')continue;
  if(bldSellWhy(e))continue;// the rules: under fire, never-sell types
  const f=vxa4Foe(e.x,e.y,95);if(f<=0&&!need)continue;if(vxa4Foe(e.x,e.y,40)>0)continue;
  // a site the swarm reaches first: 75% back beats losing it
  if(e.prog<1){if(f>=4&&f>vxa4Mine(e.x,e.y,90)*1.4+1&&e.prog<.75&&vxaAct(A,.5)){vxa4Sold(S,e);return}continue}
  if(any||ty==='hq')continue;// with the citadel up, every spot is in range
  // cut off: no command post (or post site) in range any more
  let cut=true;for(const c of VXA.cpa)if(dd(c.x,c.y,e.x,e.y)<(vxCPR(c)+6)*(vxCPR(c)+6)){cut=false;break}if(!cut)continue;
  const doomed=f>=3&&f>vxa4Mine(e.x,e.y,90)+1;if(ty==='outpost'&&!doomed)continue;// still pays and adds troop room
  if((doomed||need)&&vxaAct(A,.5)){vxa4Sold(S,e);return}}}
function vxa4Sold(S,e){const v=bldSell(e);if(v>0){S.n.sell++;S.n.sellCr+=v}}
// visible brood fighting value within r of x,y / VERTX troop value there
function vxa4Foe(x,y,r){let p=0;for(const o of VXA.seen)if(!o.dead&&!o.hid&&!o.d.bld&&!o.s.noatk&&!o.sp&&dd(o.x,o.y,x,y)<r*r)p+=VXPOW[o.type]||1;return p}
function vxa4Mine(x,y,r){let p=0;for(const e of VXA.army)if(!e.dead&&dd(e.x,e.y,x,y)<r*r)p+=VXPOW[e.type]||1;return p+vxaStatic(x,y)}

// ---- hive blisters by the posts: the army shoots them (skitters burst out) ----
function vxa4Blister(A,S,Q4){const now=G.t;if(now-S.bT<4)return;S.bT=now;if(A.st!=='hold'||A.thr||A.inc||Math.random()>Q4.blis)return;
 const main=VXA.main;if(main.length<5)return;const rp=vxaRally(A);let b=null,bs=1e18;
 for(const k in A.iv.b){const r=A.iv.b[k];if(r[0]!=='blister')continue;const o=VXA.idm.get(+k);if(!o||o.dead)continue;let near=dd(r[1],r[2],rp[0],rp[1])<90*90;
  if(!near)for(const c of VXA.cpa){const R=vxCPR(c)+45;if(dd(r[1],r[2],c.x,c.y)<R*R){near=true;break}}if(!near)continue;const s=dd(r[1],r[2],rp[0],rp[1]);if(s<bs){bs=s;b=o}}
 if(!b)return;const sq=main.filter(e=>!e.s.noatk&&canHit(e,b)&&e.ord!=='attack').sort((p,q)=>dd(p.x,p.y,b.x,b.y)-dd(q.x,q.y,b.x,b.y)).slice(0,Math.min(10,main.length));
 if(sq.length>=4&&vxaAtkL(A,sq,b))S.n.blis++}

// ---- METEOR INVASION (VERTX holds the world) ----
// warn: gather by the posts; fall: step out of the target rings; the big impact: strike the seed, then punish
function vxa4Hold(A){const Q4=vxaQ4(),ph=vxa4MetPh();if(!ph||!Q4.met)return false;const S=vxa4S(A),now=G.t;
 if(typeof pfVxHold==='function'&&pfVxHold(A,S,ph))return true;// PLANETFALL: meet war rings over the base (07y)
 if(ph==='warn'){if(now-S.mT<3)return true;S.mT=now;const rp=vxaRally(A),l=VXA.army.filter(e=>e.vq!=='g'&&e.vq!=='s'&&dd(e.x,e.y,rp[0],rp[1])>40*40);if(l.length){S.n.metG++;vxaGo(A,l,rp[0],rp[1],'move',1)}return true}
 return true}
// the big meteor is down (the front module ends the phase in the same tick): where and when
function vxa4MetHit(S){const M=G.fr&&G.fr.met;if(!M||S.mx>=0)return;for(const m of M.list)if(m.big&&m.hit){S.mx=m.x;S.my=m.y;S.pT=G.t;S.stT=G.t}}
function vxa4Meteor(A,S,Q4){const F=G.fr,M=F&&F.met;if(!M||!Q4.met)return;
 if(M.ph==='fall'&&Q4.dodge)vxa4Dodge(A,S,M);
 vxa4MetHit(S);
 typeof pfVxAI==='function'&&pfVxAI(A,S,Q4);// PLANETFALL: strike rings and the nest, clear the eruption (07y)
 // the seed: the queen, her guard and the drones climb out at the big crater
 if(S.mx>=0&&Q4.met>=2&&G.t-S.stT<5&&G.t-S.stT>.6){const hs=G.h;if(hs.cd.strike<=0&&hs.cr>=HORB.strike.cost&&vxaAct(A,1)&&vxOrb('strike',S.mx,S.my+16)){S.n.strike++;S.stT=-99}}}
function vxa4Dodge(A,S,M){const R0=FRMET.rB+10,R1=FRMET.rS+9;
 for(const m of M.list){if(m.hit)continue;const fd=m.big?FRMET.fb:FRMET.fs;if(M.ft<m.at-fd*.75)continue;// the ring shows in the last 3/4 of the fall
  const R=m.big?R0:R1;for(const e of ENTS){if(e.dead||e.t!==1||e.d.bld||e.sp||e.d.fly||e.type==='dropship'||e.type==='commander'||dd(e.x,e.y,m.x,m.y)>R*R)continue;
   if(e.dgT>G.t)continue;const dx=e.x-m.x,dy=e.y-m.y,d=Math.hypot(dx,dy)||1;e.dgT=G.t+1.2;if(!vxaAct(A,.15))return;
   vxaMv1(e,clamp(m.x+dx/d*(R+8),6,WW-6),clamp(m.y+dy/d*(R+8),6,WH-6),'move');S.n.dodge++}}}

// ---- the route to the hive: blow up a rock when the way round is much longer ----
function vxa4Route(A,S,Q4){const now=G.t;if(!Q4.route||S.rN>=Q4.route||S.rO>=0||now-S.rT<25||typeof terOnLine!=='function'||typeof navField!=='function')return;S.rT=now;
 const h=A.iv.h,f=VXA.front;if(!h||!f||A.st==='siege'||A.st==='retreat')return;const rp=vxaRally(A),st=Math.sqrt(dd(rp[0],rp[1],h[0],h[1]));if(st<150)return;
 const b0=NV.bud,fl=navField(h[0],h[1],1,0),w=fl.d[navCell(rp[0],rp[1])]*PG;NV.bud=b0;if(!(w<1e8)||w<st*1.3+40)return;
 const L=terOnLine(rp[0],rp[1],h[0],h[1],5,1).filter(o=>!o.ovg&&!terJobAt(o,'dem',1)).sort((a,b)=>dd(a.x,a.y,rp[0],rp[1])-dd(b.x,b.y,rp[0],rp[1]));
 for(const o of L){if(dd(o.x,o.y,h[0],h[1])<210*210)break;let safe=false;for(const c of VXA.cps)if(dd(o.x,o.y,c.x,c.y)<190*190){safe=true;break}if(!safe)break;S.rO=o.i;return}}

// ---- WATCH TOWERS, FORWARD OUTPOSTS, THE JEEP (07j helpers, same rules as the player) ----
// A watch tower needs cleared ground outside every command post ring, so once the posts it wants stand the AI clears one
// more zone for it (vxaClear hook vxa4WtWant; vxaFreeZone skips that zone, vxa4WtZ, so no post takes it) and builds the
// tower there, toward the hive: the sweeping light and the snipers show what comes, and the intel feeds every push.
// With the perk FORWARD OUTPOSTS an outpost goes on cleared ground away from the posts. The JEEP ferries engineers to far
// build sites and parks behind the front post; it and its passengers are left out of the army lists (vxaFrame hook vxa4Veh).
const VX4J={t:-1,l:[]};
function vxa4Veh(e){if(VX4J.t!==G.t){VX4J.t=G.t;VX4J.l.length=0}if(e.type==='jeep'){VX4J.l.push(e);return true}return e.hidT>1e8}
function vxa4WtN(){let n=0;for(const e of ENTS)if(!e.dead&&e.t===1&&e.type==='watch')n++;return n}
function vxa4WtOK(A){const Q4=vxaQ4();return Q4.wt>0&&typeof watchBuild==='function'&&G.h.tech>=HBLD.watch.lv&&VXA.cps.length>=2&&!A.weak&&vxa4WtN()<Q4.wt+vxa5WtX(A)}
// the zones cleared for towers (S.wzL, at most VXQ4.wt per battle) are never used for a command post
function vxa4WtZ(z){const A=G.vai,S=A&&A.v4;return!!(S&&S.wzL&&S.wzL.indexOf(z.id)>=0)}
// clear a zone for a tower now? (only asked when the posts it wants stand)
function vxa4WtWant(A){const S=vxa4S(A),L=S.wzL||[];if(!vxa4WtOK(A))return false;let n=0;
 // one at a time: a tower zone without its tower (still clearing, or waiting) holds the next one back; given-up clearings do not count
 for(const id of L){const z=G.h.zones.find(q=>q.id===id);if(!z||(z.p<1&&A.zid!==id))continue;n++;if(!ENTS.some(e=>!e.dead&&e.t===1&&e.type==='watch'&&dd(e.x,e.y,z.x,z.y)<(z.r+10)*(z.r+10)))return false}
 if(n>=vxaQ4().wt+vxa5WtX(A))return false;
 if(vxa4WtSpot(A))return false;S.wzP=G.t;return true}
// the army is near the floor the economy keeps (so a one-off buy may go before more troops)
function vxa4ArmyOK(A){const apop=VXA.army.length+(VXA.have.mech|0)*2;return!A.weak&&apop>=Math.min(hCap()-3,8+A.at/40)*.8}
function vxa4WtSpot(A){if(typeof watchSpots!=='function')return null;for(const p of watchSpots(3))if(vxa4Foe(p[0],p[1],110)<=0)return p;return null}
// mark the tower zone, send its clearing squad home once it is clear
function vxa4WtTick(A,S){const L=S.wzL||(S.wzL=[]);if(A.zid&&L.indexOf(A.zid)<0&&G.t-(S.wzP||-99)<3)L.push(A.zid);
 if(A.zid&&L.indexOf(A.zid)>=0){const z=vxaZone(A);if(z&&z.p>=1){for(const e of VXA.army)if(e.vq==='c')e.vq='';A.zid=0}}}
function vxa4WtWants(A,W,S,Q4){const hs=G.h;if(typeof watchBuild!=='function')return;
 const aok=vxa4ArmyOK(A);if(vxa4WtOK(A)){const p=vxa4WtSpot(A);if(p)W.push([vxa5WtX(A)?(aok?82:70):aok?73:56,HBLD.watch.cost,'wt',p[0],p[1]])}
 if(Q4.wtu){let n2=0,t=null;for(const e of ENTS){if(e.dead||e.t!==1||e.type!=='watch')continue;if((e.wlv|0)>=2||e.wbu>0){n2++;continue}const why=watchUpWhy(e);if(!why||why.indexOf('NEED ')===0)t=t||e}
  if(t&&n2<Q4.wtu)W.push([45,WTC.tw2.cost,'wtu',t])}
 // forward outposts (campaign perk): on cleared ground outside the command post rings
 if(Q4.fop&&bldPerk(1,'fwdop')>=1&&VXA.cps.length){let n=0;for(const e of ENTS)if(!e.dead&&e.t===1&&e.type==='outpost'&&!vxInCPRange(e.x,e.y))n++;
  if(n<Q4.fop)for(const z of hs.zones){if(z.p<1||vxInCPRange(z.x,z.y))continue;const sp=hFindSpot('outpost',z.x+16,z.y+12);if(sp&&fwdOK(sp[0],sp[1])&&vxa4Foe(sp[0],sp[1],110)<=0){W.push([aok?60:52,HBLD.outpost.cost,'fop',sp[0],sp[1]]);break}}}
 // one jeep once the base is spread out; MK II (HARD) while it waits in a post ring
 if(Q4.jeep&&hs.tech>=HUTECH.jeep&&VXA.cpa.length>=2&&!A.weak&&(VXA.have.jeep|0)<Q4.jeep)W.push([aok?(VXA.cpa.length>=3?72:66):50,HCOST.jeep,'u','jeep']);
 if(Q4.jeepU)for(const j of VX4J.l){const why=jeepUpWhy(j);if(!why||why.indexOf('NEED ')===0){W.push([44,WTC.jeep2.cost,'jup',j]);break}}}
function vxa4WtDo(A,w,S){const k=w[2],n=S.n;
 if(k==='wt'||k==='fop'){const x=w[3],y=w[4];let e=vxaNear(VXA.eng,x,y,q=>!vxaBusy(q));if(!e&&w[0]>=58&&!A.thr&&!A.inc)e=vxaNear(VXA.eng,x,y,q=>!q.tj&&q.ord!=='terra'&&!q.jb);if(!e||!vxaAct(A,1))return 0;
  const b=k==='wt'?watchBuild(x,y,[e]):vxBuildAt('outpost',x,y,[e]);if(!b)return 0;n[k]=(n[k]|0)+1;return 1}
 if(k==='wtu'){if(!vxaAct(A,1)||!watchUp(w[3]))return 0;n.wtu=(n.wtu|0)+1;return 1}
 if(k==='jup'){if(!vxaAct(A,1)||!jeepUp(w[3]))return 0;n.jup=(n.jup|0)+1;return 1}
 return 0}
// the jeep: ferry engineers to far build sites, else wait behind the front post (S.jt = the ferry under way)
function vxa4Jeep(A,S,Q4){const L=VX4J.l;if(VX4J.t!==G.t||!L.length||typeof jeepLoad!=='function')return;const now=G.t;if(now-(S.jT||0)<1)return;S.jT=now;
 for(const j of L){if(j.dead||j.jbu>0)continue;const T=S.jt&&S.jt.id===j.id?S.jt:null,pas=jeepPass(j);
  if(T){if(T.ph==='load'){const go=T.u.filter(id=>{const e=vxaById(id);return e&&(e.jb===j||e.jp===j)}).length;
    if(pas.length&&(pas.length>=go||now-T.t>14)){T.ph='go';T.t=now}else if(!go||now-T.t>14){S.jt=null;continue}}
   if(T.ph==='go'){if(dd(j.x,j.y,T.x,T.y)<26*26||now-T.t>40||A.thr&&dd(A.thr.x,A.thr.y,T.x,T.y)<90*90){jeepUnload(j);S.jt=null;S.n.ferry=(S.n.ferry|0)+1;continue}
    if(now-(T.m||0)>3&&vxaAct(A,.3)){T.m=now;vxaMv1(j,T.x,T.y)}}continue}
  if(pas.length){if(!j.ul)jeepUnload(j);continue}
  // a ferry: engineers far from the site they work on, near the jeep, the site not under attack
  if(!S.jt&&!A.thr){let best=null,bs=0;for(const e of VXA.eng){const s=e.site;if(!s||s.dead||s.prog>=1||e.jb)continue;const d=Math.sqrt(dd(e.x,e.y,s.x,s.y));
    if(d<200||dd(e.x,e.y,j.x,j.y)>130*130||vxa4Foe(s.x,s.y,110)>0)continue;if(d>bs){bs=d;best=e}}
   if(best&&vxaAct(A,.5)){const s=best.site,us=VXA.eng.filter(e=>e.site===s&&!e.jb&&dd(e.x,e.y,j.x,j.y)<130*130).slice(0,3);
    const dx=j.x-s.x,dy=j.y-s.y,dl=Math.hypot(dx,dy)||1;if(jeepLoad(j,us)){S.jt={id:j.id,u:us.map(e=>e.id),x:s.x+dx/dl*(s.r+10),y:s.y+dy/dl*(s.r+10),ph:'load',t:now};continue}}}
  // wait behind the front post
  const c=VXA.front||VXA.cps[0];if(c&&now-(j.pkT||0)>5){j.pkT=now;const d=vxaHiveDir(A,c.x,c.y),px=c.x-d[0]*26,py=c.y-d[1]*26;if(dd(j.x,j.y,px,py)>40*40&&vxaAct(A,.2))vxaMv1(j,px,py)}}}

// ===================== v4.1: THE SIEGE ANSWERS (the VERTX AI against bile titans and the hive siege) =====================
// The same commands as the VERTX buttons (move / attack orders, ORBITAL STRIKE, REPAIR, the watch tower build) with the
// same costs and cooldowns; it knows what VERTX sees: brood in sight (a titan that lobs shows for a few seconds, BRTI.rv),
// the bile rings in sight (07d brBombDraw draws them under the fog), and its memory of earlier sightings.
//  - SIEGE WATCH: a brood army (VXQ5.sgP) or titans in sight near ANY of its guns count as a threat (vxaThreat hook
//    vxa5Pts, vxa5Mass, radius VXQ5.sg), not only within 95 of a command post: a titan shells from 92 and a siege masses
//    just outside the turrets' reach. A mass its army beats in the open (VXQ5.chK) is charged; a stronger one is left
//    to the guns, the strikes and the hunt (going out to it lost the army). It does not call off a push of its own.
//  - HUNT (army state 'ti'): titans cannot shoot troops. A titan (or a swelling brute) within its reach of a building, with
//    the army strong enough against the brood around it (VXQ5.tiK), and the army goes for it: every gun in reach fires at
//    the nearest one, the rest attack-move there; swelling brutes first. It falls back like a lost push (VXQ.retK).
//  - RINGS: troops and engineers step out of the bile rings they can see (chance VXQ5.ring per bomb, attention permitting);
//    engineers go back to their job once the bomb is down. No repairs on a building that is being shelled.
//  - STRIKES: a swelling brute or a planted titan is the first orbital strike target (a titan is too slow to walk out of
//    the marker); a moving target is led (VXQ5.lead): the marker goes a little ahead, still over the target. Against a
//    clump it counts the slow brood more (VXQ5.slow): the brood steps out of a marker, the fast ones make it out in time.
//  - TOWERS: once it has seen titans it wants VXQ5.wtX more watch towers (their snipers reach 150, a titan 92), sooner, and
//    clears the tower zone beside the front post facing the hive.
//  - SKY: the intel that the hive ascends its gene pool or heart counts as super broods seen (ship level V sooner, the
//    warhawk bay filled, DEFEND stance) before the flock is up.
// State: G.vai.v5 (plain data: counters n, the siege point sg, timers). Entity fields: v5s/v5T (an engineer's job it left
//   for a ring, and when), dgT (a dodge in progress).
// Knobs (decision quality only), rows EASY, NORMAL, HARD, EXTREME:
//   sg: watch radius around its guns (0: command posts only); sgP: brood fighting value in sight there that counts as a
//   siege mass (titans always do); ti: 1 hunts titans; tiK: army strength it wants against the brood around the titans,
//   which is at least estK of its estimate of the hive army (a careless commander underrates the unseen); ring: chance
//   to see a ring in time; lead: 1 leads strikes; tiS: 1 strikes titans first; wtX: watch towers more once titans were
//   seen; tiR: how far past a building's reach it chases a titan; sky: 1 reads the ascension intel (super broods are
//   coming); slow: how much a clump strike counts on the fast brood walking out of the marker (0..1); chK: how much
//   stronger than a siege mass its army must be before it goes out to meet it.
const VXQ5=[
 {sg:0,sgP:0,ti:1,tiK:1.6,estK:.3,ring:.35,lead:0,tiS:0,wtX:0,tiR:20,sky:0,slow:0,chK:2},
 {sg:130,sgP:7,ti:1,tiK:1.15,estK:.55,ring:.8,lead:1,tiS:1,wtX:1,tiR:40,sky:1,slow:.5,chK:1.4},
 {sg:160,sgP:6,ti:1,tiK:1,estK:.6,ring:1,lead:1,tiS:1,wtX:1,tiR:60,sky:1,slow:1,chK:1.5},
 {sg:160,sgP:6,ti:1,tiK:.95,estK:.6,ring:1,lead:1,tiS:1,wtX:1,tiR:60,sky:1,slow:1,chK:1.5}];
function vxaQ5(){return VXQ5[Math.min(vxaD(),VXQ5.length-1)]}
function vxa5S(A){let S=A.v5;if(!S||S.v!==1)S=A.v5={v:1,n:{hunt:0,ring:0,tstrike:0,lead:0,back:0,sgw:0},tiT:-99,sgT:-99,hT:-99,tid:0,sg:null};return S}
// module cache: VERTX buildings, titans in sight, bombs already judged (not saved)
const VX5={t:-1,B:[],T:[],bj:new WeakSet(),sh:new Map()};
function vxa5Ti(o){return o.type==='titan'||o.type==='tswell'}
// ---- per think: buildings, titans in sight, the siege point, the rings ----
function vxa5(A){const S=vxa5S(A),Q5=vxaQ5(),now=G.t,B=VX5.B,T=VX5.T;VX5.t=now;B.length=T.length=0;
 for(const e of ENTS){if(e.dead||e.t!==1||!e.d.bld||e.sp||e.prog<1||e.d.wall||e.type==='fence'||e.type==='gate')continue;B.push(e)}
 for(const o of VXA.seen)if(!o.dead&&vxa5Ti(o))T.push(o);if(T.length)S.tiT=now;
 // the siege point: the titan nearest a building it can reach (swelling brutes by the base too)
 let sg=null,bs=1e18;for(const o of T){const R=(o.type==='titan'?o.s.rng+o.r:70)+Q5.tiR;const b=vxaNear(B,o.x,o.y);if(!b)continue;const d=dd(o.x,o.y,b.x,b.y),l=R+b.r;if(d>l*l)continue;
  const s=d-(o.type==='tswell'?1e5:0);if(s<bs){bs=s;sg=o}}
 if(sg){S.sg={id:sg.id,x:sg.x|0,y:sg.y|0,t:now};S.sgT=now}else if(S.sg&&now-S.sgT>6)S.sg=null;
 vxa5Mass(A,S,Q5);vxa5Rings(A,S,Q5)}
// threat point (vxaThreat hook): the gun with the siege mass by it (vxa5Mass). Its weight is tiny: any attack on a post,
// the zone or an engineer comes first, and it never calls off a push of its own. Only a mass the army can beat in the
// open (VXQ5.chK): a siege masses out of the guns' reach, and an army that goes out to a stronger one is lost there;
// that one is left to the guns, the strikes and the hunt.
function vxa5Pts(A,P){const S=vxa5S(A),m=S.ms,Q5=vxaQ5();if(m&&G.t-m.t<4&&m.p>=Q5.sgP&&m.p*vxa4K(0)*Q5.chK<=(A.myP||0)){const b=vxaById(m.id);if(b)P.push([b.x,b.y,Q5.sg,.05,b])}}
// the siege mass (every 2 s): the gun (or outpost by a post) with the most brood fighting value in sight within VXQ5.sg,
// when that is a real army (VXQ5.sgP) or titans are there; stragglers and scouts are left to the guns
function vxa5Mass(A,S,Q5){if(!Q5.sg||G.t-(S.mT||0)<2)return;S.mT=G.t;let best=null,bp=0,bq=0;const r2=Q5.sg*Q5.sg;
 for(const b of VX5.B){const ty=b.type;if(ty==='hq')continue;if(ty!=='turret'&&ty!=='pylon'&&ty!=='watch'&&!(ty==='outpost'&&VXA.cps.some(c=>dd(c.x,c.y,b.x,b.y)<110*110)))continue;
  let p=0,ti=0;for(const o of VXA.seen){if(o.dead||o.hid||o.sp||o.d.bld||dd(o.x,o.y,b.x,b.y)>r2)continue;if(vxa5Ti(o)){ti++;continue}if(o.s.noatk)continue;p+=VXPOW[o.type]||1}
  if(!ti&&p<Q5.sgP)continue;const v=p+ti*6;if(v>bp){bp=v;best=b;bq=p}}
 if(best){if(!S.ms||S.ms.id!==best.id)S.n.sgw++;S.ms={id:best.id,t:G.t,p:bq}}}
// is a building being shelled (a ring in sight on it in the last 8 s)
function vxa5Shelled(o){const t=VX5.sh.get(o.id);return t!==undefined&&G.t-t<8}
// ---- the rings: step out, engineers come back after ----
function vxa5Rings(A,S,Q5){const BB=G.brBomb,now=G.t;
 if(BB&&BB.length)for(const b of BB){if(b.y>UGB||!fogSees(1,b.x,b.y))continue;
  for(const o of VX5.B){const l=b.r+o.r;if(dd(o.x,o.y,b.x,b.y)<l*l)VX5.sh.set(o.id,now)}
  if(VX5.bj.has(b))continue;VX5.bj.add(b);if(Math.random()>Q5.ring)continue;// seen in time?
  const left=b.T-b.t;if(left<.25)continue;
  for(const e of ENTS){if(e.dead||e.t!==1||e.d.bld||e.sp||e.hid||e.d.fly||e.z>3||e.type==='dropship'||e.type==='commander')continue;
   const R=b.r+e.r+2;if(dd(e.x,e.y,b.x,b.y)>R*R||(e.dgT>now))continue;if(!vxaAct(A,.15))return;
   let dx=e.x-b.x,dy=e.y-b.y,dl=Math.hypot(dx,dy);if(dl<1){const a=e.id*2.4;dx=Math.cos(a);dy=Math.sin(a);dl=1}
   if(e.type==='engineer'&&e.site&&!e.site.dead){e.v5s=e.site.id;e.v5T=now;e.site=null}// the player's move order drops the job
   e.dgT=now+left+.3;vxaMv1(e,clamp(b.x+dx/dl*(R+6),6,WW-6),clY(b.y+dy/dl*(R+6),6),'move');S.n.ring++}}
 // engineers back to the job they left (the REPAIR / help-build order) once the bomb is down
 if(A.c%2)return;for(const e of VXA.eng){if(!e.v5s||e.dgT>now)continue;const s=vxaById(e.v5s);e.v5s=0;if(!s||s.t!==1||(s.prog>=1&&s.hp>=s.mhp*.97))continue;
  if(s.prog>=1&&vxa5Shelled(s))continue;if(!e.site&&vxaAct(A,.3)){e.site=s;e.ptx=NaN;S.n.back++}}}
// ---- the hunt ----
// the brood fighting value around x,y that would meet the army (titans count little: they cannot hurt troops)
// in sight now, or remembered there from the last 30 s, whichever is more (a siege army waits just out of sight)
function vxa5Escort(A,x,y,r){let p=0,m=0;const now=G.t,iv=A.iv;for(const o of VXA.seen){if(o.dead||o.hid||o.sp||dd(o.x,o.y,x,y)>r*r)continue;
  if(vxa5Ti(o)){p+=1;continue}if(o.d.bld){if(o.type==='tower')p+=VXPOW.tower;continue}if(o.s.noatk)continue;p+=VXPOW[o.type]||1}
 const R=r+30;for(const k in iv.u){const u=iv.u[k];if(now-u[3]>30||dd(u[1],u[2],x,y)>R*R)continue;m+=u[0]==='titan'||u[0]==='tswell'?1:VXPOW[u[0]]||1}
 return Math.max(p,m)*vxa4K(0)}
// army state hook: 'ti' while titans by its buildings are worth the fight
function vxa5St(A,st,main,myP){const Q5=vxaQ5(),S=vxa5S(A),now=G.t;if(!Q5.ti)return st;
 const sg=S.sg,t=sg?vxaById(sg.id):null;
 if(st==='ti'){
  if(!t||!vxa5Ti(t)||now-sg.t>6||main.length<3)return'hold';
  const lc=vxaLocal(main),rk=Q5.tiK>1.3?.6:vxaQ().retK;// a careless commander gives up sooner
  if((myP<A.p0*rk&&lc[1]>lc[0]*.8)||(myP<A.p0*(rk+.25)&&lc[1]>lc[0]*1.3))return'retreat';
  return'ti'}
 if(!t||(st!=='hold'&&st!=='def')||main.length<4||now<A.pCd)return st;
 // seen long enough to answer (the same reaction time as any threat)
 if(S.sg0!==sg.id){S.sg0=sg.id;S.sgT0=now}if(now-S.sgT0<vxaQ().react)return st;
 // the brood around the titans, at least part of what it knows the hive has (VXQ5.estK): a siege army is mostly unseen
 const esc=Math.max(vxa5Escort(A,t.x,t.y,85),(A.est||0)*Q5.estK);if(myP<6||myP<esc*Q5.tiK)return st;
 A.p0=myP;S.n.hunt++;S.tid=t.id;return'ti'}
// the hunt orders: the guns that reach a titan fire at the nearest one (swelling brutes first), the others attack-move there
function vxa5Hunt(A,main,force){const S=vxa5S(A),sg=S.sg;if(!sg){A.st='hold';return}const now=G.t;
 const T=VX5.T.filter(o=>!o.dead&&dd(o.x,o.y,sg.x,sg.y)<110*110);
 const t0=vxaById(sg.id),tx=t0?t0.x:sg.x,ty=t0?t0.y:sg.y;
 vxaGo(A,main.filter(e=>!(e.ord==='attack'&&e.tgt&&!e.tgt.dead&&vxa5Ti(e.tgt))),tx,ty,'amove',force);
 if(!T.length)return;
 for(const e of main){if(e.dead||e.s.noatk||(e.ord==='attack'&&e.tgt&&!e.tgt.dead&&vxa5Ti(e.tgt)))continue;let b=null,bs=1e18;
  for(const o of T){if(!canHit(e,o))continue;const s=dd(e.x,e.y,o.x,o.y)-(o.type==='tswell'?900:0);if(s<bs){bs=s;b=o}}
  if(!b)continue;const R=e.s.rng+e.r+b.r+40;if(dd(e.x,e.y,b.x,b.y)>R*R)continue;if(!vxaAct(A,.25))return;vxaAtk1(e,b)}}
// ---- orbital strikes at titans ----
// a swelling brute, a planted titan (standing still), a titan on the move (led): near its buildings or its army
function vxa5StrikeT(A){const Q5=vxaQ5();if(!Q5.tiS||!VX5.T.length)return null;const c=vxaCen(VXA.main);let b=null,bs=-1;
 for(const o of VX5.T){if(o.dead||o.y>UGB)continue;const near=vxaNear(VX5.B,o.x,o.y),nd=near?dd(near.x,near.y,o.x,o.y):1e9;if(nd>170*170&&!(c&&dd(c[0],c[1],o.x,o.y)<130*130))continue;
  const v=Math.abs(o.vx||0)+Math.abs(o.vy||0),s=(o.type==='tswell'?3:v<2?2:1)+(nd<120*120?1:0)+(1-o.hp/o.mhp);if(s>bs){bs=s;b=o}}
 if(!b)return null;return vxa5Lead(b.x,b.y,b.vx||0,b.vy||0,G.h.tech>=4?22:18)}
// where to put the marker on a target moving at vx,vy: a little ahead (it lands 2.2 s later), never off the target
function vxa5Lead(x,y,vx,vy,R){const Q5=vxaQ5(),v=Math.hypot(vx,vy);if(!Q5.lead||v<2)return[x,y];const L=Math.min(v*1.1,R*.4);vxa5S(G.vai).n.lead++;return[x+vx/v*L,y+vy/v*L]}
// brood that see a strike marker step out of it, so a strike only catches what is too slow to walk out in the 2.2 s before
// it lands: a skitter is out in under a second, a titan or a borer is not. How much it reckons with that: VXQ5.slow.
// Weight 0.3..1.
function vxa5Slow(o,R){const k=vxaQ5().slow;if(!k||!o.s||!(o.s.spd>0))return 1;const f=Math.min(1,(R+o.r)/o.s.spd/1.8);return 1-k*(1-Math.max(.3,f*f))}
// ---- the sky: the ascension intel ----
// VERTX is told when the hive starts to ascend its gene pool and its heart (07d brNote: INTEL: THE HIVE IS ASCENDING ...):
// super broods come next. A commander who reads it (VXQ5.sky) heads for ship level V and fills the warhawk bay before they
// are up (vxaEcon and vxaSpace read it like a sighting of super broods). It remembers the news (A.v5.skyT).
function vxa5Sky(A){const S=vxa5S(A);if(S.skyT>0)return true;if(!vxaQ5().sky)return false;const p=typeof brPool==='function'?brPool():null,h=G.heart;
 if(p&&!p.dead&&(p.bAsc||p.bAscT>0)||G.brHA||h&&!h.dead&&h.bAscT>0){S.skyT=G.t;return true}return false}
// ---- watch towers against titans ----
function vxa5WtX(A){const S=A.v5;return S&&S.tiT>0?vxaQ5().wtX:0}
// a clearing for a tower beside the front post, toward the hive (a titan shelling the ring stands inside its reach)
function vxa5TwSite(A){const c=VXA.front;if(!c||!vxa5WtX(A))return null;const d=vxaHiveDir(A,c.x,c.y),a0=Math.atan2(d[1],d[0]);let best=null,bs=-1e9;
 for(const r of[112,124,136])for(let k=-4;k<=4;k++){const a=a0+k*.32,p=vxaZoneSpot(A,c.x+Math.cos(a)*r,c.y+Math.sin(a)*r);if(!p)continue;
  const s=-Math.abs(k)*3-Math.abs(r-118)*.2+(Math.random()*2-1)*vxaQ().noise*8;if(s>bs){bs=s;best=p}}return best}
