// ===================== DATA =====================
// t: team (0 hive, 1 humans). hp, ar armor, dmg, rng range, cd cooldown, spd speed px/s, r radius, sight, sup supply, cost biomass, mt morph time
// pr projectile, air (can hit air), fly (is airborne), melee, bld (structure), dnaV dna bounty, val (AI budget cost)
// big (large body), noatk (never attacks), spc (lives in the SPACE layer: spawned with e.sp=1), vsBld/vsMs (damage mult vs
// buildings / vs mothership+aegis), wall (fence/gate segment), gate (lets VERTX through). Same stats whoever controls a side.
const DEF={
 queen:{t:0,nm:'QUEEN',hp:180,ar:1,dmg:8,rng:32,cd:1.1,spd:12,r:5,sight:46,pr:'acid',air:1,big:1},
 egg:{t:0,nm:'EGG',hp:40,r:3,noatk:1,swarm:1},
 larva:{t:0,nm:'LARVA',hp:26,r:2,spd:7,sight:30,sup:0,noatk:1,swarm:1},
 cocoon:{t:0,nm:'COCOON',hp:80,ar:1,r:3,noatk:1},
 drone:{t:0,nm:'DRONE',hp:32,r:3,spd:23,sight:36,sup:1,cost:15,mt:4,noatk:1,carry:5,gt:1.5,swarm:1},
 skitter:{t:0,nm:'SKITTER',hp:36,dmg:5,rng:3,cd:.62,spd:34,r:3,sight:48,sup:1,cost:20,mt:5,melee:1,swarm:1},
 spitter:{t:0,nm:'SPITTER',hp:46,dmg:9,rng:40,cd:1.25,spd:24,r:3,sight:52,sup:2,cost:35,mt:7,pr:'acid',air:1,lv:2},
 brute:{t:0,nm:'BRUTE',hp:250,ar:2,dmg:18,rng:4,cd:1.4,spd:18,r:5,sight:46,sup:3,cost:70,mt:10,melee:1,big:1,lv:3},
 borer:{t:0,nm:'BORER',hp:120,ar:1,dmg:12,rng:4,cd:1.2,spd:14,spdB:18,r:4,sight:44,sup:2,cost:60,mt:9,melee:1,lv:4,vsBld:2.5},
 titan:{t:0,nm:'BILE TITAN',hp:440,ar:3,dmg:24,spl:14,rng:92,cd:4.5,pr:'glob',spd:11,r:6,sight:90,sup:3,cost:220,big:1,lv:4,vsBld:2.5},// a brute swollen by the TITAN order (07d_brood.js): lobs bile bombs at buildings
 tswell:{t:0,nm:'SWELLING TITAN',hp:340,ar:2,r:5,sight:40,sup:3,noatk:1,big:1},
 royal:{t:0,nm:'ROYAL BROOD',hp:750,ar:3,dmg:22,rng:5,cd:1.3,spd:20,r:6,sight:46,sup:0,melee:1,big:1},
 empress:{t:0,nm:'BROOD EMPRESS',boss:1,hp:5400,ar:3,dmg:32,spl:14,rng:54,cd:1.15,spd:13,r:11,sight:64,pr:'acid',air:1,big:1},// Dreadcrown queen (07i_elite.js): a 'queen' entity with these stats
 reaver:{t:0,nm:'SKYREAVER',hp:95,dmg:11,rng:4,cd:.8,spd:46,r:3,sight:52,sup:2,cost:90,mt:11,melee:1,fly:1,air:1,sb:1,asc:1},
 lancer:{t:0,nm:'VOID LANCER',hp:150,ar:1,dmg:60,rng:84,cd:4,chg:3.5,spd:22,r:4,sight:90,sup:3,cost:140,mt:15,pr:'rail',air:1,fly:1,sb:1,asc:1},
 ultra:{t:0,nm:'ULTRA BROOD',hp:3750,ar:5,dmg:45,spl:20,rng:10,cd:1.6,spd:18,r:9,sight:56,sup:6,cost:600,dna:150,melee:1,air:1,fly:1,big:1,lv:7,sb:1,asc:1,one:1,vsMs:2},
 ucocoon:{t:0,nm:'ULTRA COCOON',hp:1500,ar:4,r:10,sup:6,noatk:1,big:1},
 heart:{t:0,nm:'HIVE HEART',bld:1,hp:1500,ar:2,r:10,creep:48,drop:1,addsup:6},
 sac:{t:0,nm:'BROOD SAC',bld:1,hp:340,ar:1,r:6,creep:26,addsup:6,cost:60,bt:14},
 pit:{t:0,nm:'GUT PIT',bld:1,hp:300,ar:1,r:6,creep:30,drop:1,cost:50,bt:12,anyw:1},
 tower:{t:0,nm:'SPORE TOWER',bld:1,hp:320,ar:1,r:4,creep:20,dmg:9,rng:48,cd:1.05,pr:'spore',air:1,cost:70,bt:14,sight:48},
 pool:{t:0,nm:'GENE POOL',bld:1,hp:400,ar:1,r:7,creep:26,cost:90,bt:18,max:1},
 burrow:{t:0,nm:'BURROW',bld:1,hp:260,ar:1,r:5,creep:18,cost:40,bt:10},
 marine:{t:1,nm:'MARINE',hp:46,dmg:6,rng:34,cd:.8,spd:20,r:3,sight:54,pr:'bullet',air:1,dnaV:2,val:5},
 flamer:{t:1,nm:'FLAMER',hp:62,ar:1,dmg:1.7,rng:16,cd:.14,spd:19,r:3,sight:44,flame:1,dnaV:3,val:10},
 sniper:{t:1,nm:'SNIPER',hp:34,dmg:30,rng:66,cd:2.6,spd:18,r:3,sight:70,pr:'rail',air:1,vsBig:1.7,dnaV:4,val:10},
 medic:{t:1,nm:'MEDIC',hp:44,heal:7,rng:26,cd:1,spd:21,r:3,sight:50,noatk:1,dnaV:3,val:7},
 engineer:{t:1,nm:'ENGINEER',hp:48,dmg:3,rng:20,cd:1,spd:20,r:3,sight:40,pr:'bullet',dnaV:3,val:7},
 raider:{t:1,nm:'RAIDER',hp:40,dmg:5,rng:26,cd:.6,spd:34,r:3,sight:56,pr:'bullet',air:1,dnaV:2,val:6},
 mech:{t:1,nm:'WALKER',hp:440,ar:3,dmg:14,rng:40,cd:1.3,spl:9,spd:13,r:6,sight:52,pr:'shell',dnaV:15,val:30,big:1},
 gunship:{t:1,nm:'GUNSHIP',hp:270,ar:1,dmg:7,rng:36,cd:.5,spd:26,r:5,sight:56,pr:'bullet',fly:1,dnaV:12,val:24},
 dropship:{t:1,nm:'DROPSHIP',hp:340,ar:2,r:8,spd:60,fly:1,noatk:1,dnaV:10},
 probe:{t:1,nm:'SCOUT PROBE',hp:34,r:3,spd:30,fly:1,noatk:1,dnaV:6},
 turret:{t:1,nm:'AUTOTURRET',bld:1,hp:290,ar:2,dmg:7,rng:44,cd:.45,r:4,sight:46,pr:'bullet',air:1,dnaV:6},
 outpost:{t:1,nm:'OUTPOST',bld:1,hp:950,ar:2,r:9,dnaV:40},
 pylon:{t:1,nm:'SHIELD PYLON',bld:1,hp:700,ar:3,dmg:10,rng:50,cd:1,r:4,sight:50,pr:'rail',air:1,dnaV:25},
 hq:{t:1,nm:'COMMAND POST',bld:1,hp:1600,ar:3,dmg:8,rng:54,cd:.6,r:12,sight:56,pr:'bullet',air:1,dnaV:60},
 citadel:{t:1,nm:'COMMAND CITADEL',boss:1,bld:1,hp:8000,ar:3,dmg:16,rng:68,cd:.45,r:21,sight:84,pr:'bullet',air:1,big:1,dnaV:300},// Dreadcrown (07i_elite.js)
 commander:{t:1,nm:'COMMANDER',boss:1,hp:90,dmg:7,rng:32,cd:.7,spd:22,r:3,sight:60,pr:'bullet',air:1,dnaV:120},
 arc:{t:1,nm:'ARC TROOPER',hp:50,dmg:8,rng:32,cd:1.1,spd:19,r:3,sight:52,air:1,chain:3,dnaV:3,val:9},
 warhawk:{t:1,nm:'WARHAWK',hp:450,ar:2,dmg:11,rng:42,cd:.5,spd:30,r:6,sight:56,pr:'bullet',air:1,fly:1,big:1,dnaV:25,val:32},
 fence:{t:1,nm:'FENCE',bld:1,hp:220,ar:2,r:3,noatk:1,wall:1,dnaV:1},
 gate:{t:1,nm:'GATE',bld:1,hp:400,ar:3,r:4,noatk:1,wall:1,gate:1,dnaV:2},
 mother:{t:1,nm:'MOTHERSHIP',hp:9000,ar:3,dmg:12,rng:80,cd:.5,r:24,sight:90,pr:'bullet',air:1,fly:1,big:1,spc:1,dnaV:250},
 aegis:{t:1,nm:'AEGIS',hp:2500,ar:3,dmg:10,rng:60,cd:.8,r:14,sight:80,pr:'bullet',air:1,fly:1,big:1,spc:1,dnaV:120},
};
const PACE=1.6;for(const k in DEF){const d=DEF[k];if(d.mt)d.mt*=PACE;if(d.bt)d.bt*=PACE;if(d.gt)d.gt*=PACE}
DEF.heart.bt=60;// a regrowing heart (07d_brood.js) grows in 60 s; drones sent to help speed it up
DEF.ultra.mt=240;// the ultra cocoon takes 240 s flat
const CASTES=['drone','skitter','spitter','brute','borer'];
const BLDS=['sac','pit','tower','pool','burrow'];
const BLDLBL={sac:'SAC',pit:'PIT',tower:'TOWER',pool:'POOL',burrow:'BURROW'};
const CASTELBL={drone:'DRONE',skitter:'SKITR',spitter:'SPITR',brute:'BRUTE',borer:'BORER'};
const MUTS={
 drone:[{id:'gorger',nm:'GORGER',ds:'BIG GUT SAC. CARRIES 80% MORE BIOMASS AND GATHERS FASTER.',cost:20},{id:'mender',nm:'MENDER',ds:'PULSING NODES HEAL NEARBY BROOD. BUILDS TWICE AS FAST.',cost:25}],
 skitter:[{id:'razor',nm:'RAZORLING',ds:'BONE SCYTHES. MUCH FASTER, SLASHES QUICKER.',cost:30},{id:'bloat',nm:'BLOATER',ds:'ACID BELLY. RUSHES IN AND BURSTS, MELTING GROUPS.',cost:30}],
 spitter:[{id:'lancer',nm:'LANCER',ds:'LONG NECK. HUGE RANGE, ACID PIERCES ARMOR.',cost:40},{id:'mortar',nm:'BILE MORTAR',ds:'LOBS BILE THAT SPLASHES CROWDS. CANNOT HIT AIR.',cost:40}],
 brute:[{id:'jugg',nm:'JUGGERNAUT',ds:'BONE PLATES. HUGE ARMOR AND DRAWS VERTX FIRE.',cost:50},{id:'ravager',nm:'RAVAGER',ds:'HORNED. CHARGES IN AND STUNS ITS PREY.',cost:50}],
 borer:[{id:'sapper',nm:'SAPPER',ds:'ACID SAC. BURSTS ON A STRUCTURE FOR HUGE DAMAGE.',cost:50},{id:'tremor',nm:'TREMOR',ds:'QUAKE HORNS. SURFACING STUNS NEARBY VERTX TROOPS.',cost:50}],
};
const UPG={chitin:{nm:'CHITIN',ds:'+12% BROOD HEALTH',cost:[20,45,80]},claws:{nm:'CLAWS',ds:'+15% MELEE DAMAGE',cost:[20,45,80]},acid:{nm:'ACIDS',ds:'+15% RANGED DAMAGE',cost:[20,45,80]}};
// Difficulty only changes how well the AI opponent plays (SYMMETRY RULE): aiT = seconds between AI decisions
// (reaction speed / APM), aiQ = decision quality 0..1. Never resources, stats or timers.
const DIFF=[
 {nm:'EASY',ds:'A SLOW, CARELESS OPPONENT.',aiT:.9,aiQ:.45},
 {nm:'NORMAL',ds:'THE INTENDED FIGHT. A LITTLE DIFFICULT.',aiT:.55,aiQ:.75},
 {nm:'HARD',ds:'A FAST, SHARP OPPONENT THAT PUNISHES MISTAKES.',aiT:.35,aiQ:1},
 // EXTREME: the sharpest AI; the campaign also gives the enemy 3 conquered worlds, their perks and reinforcements
 {nm:'EXTREME',ds:'THE ENEMY ALREADY HOLDS 3 WORLDS. YOU ARE NEXT.',aiT:.35,aiQ:1,ext:1}];
// the hive grows unseen for HEADSTART seconds before VERTX finds it (same for both sides and every difficulty)
const HEADSTART=360;
const QXP=[0,45,130,280,500,800,1150,1600,99999],QMAX=8;
const QPERK=['','SPIT, LAY EGGS, PSYCHIC SCREAM','SPITTER CASTE UNLOCKED','BRUTE CASTE + FRENZY ABILITY','BORER CASTE + DOUBLE CLUTCH','CORROSIVE SPIT + ASCENDANT POOL','EMPRESS AURA: BROOD +15% DAMAGE','ULTRA BROOD (NEEDS ASCENDED HEART)','THE BROOD GROWS +20% HEALTH'];
const EFF={};
function recalcEff(){
 const lv=G?G.lv:1,mut=G?G.mut:{},up=G?G.up:{chitin:0,claws:0,acid:0};
 for(const k in DEF){const b=DEF[k];if(b.t!==0)continue;let e=EFF[k];if(!e)e=EFF[k]={};for(const kk in e)delete e[kk];Object.assign(e,b);
  const m=mut[k];
  if(m==='gorger'){e.carry=9;e.gt=PACE}
  if(m==='mender'){e.heal=3;e.build=2}
  if(m==='razor'){e.spd=47;e.cd=.42;e.dmg=6;e.hp=42}
  if(m==='bloat'){e.hp=54;e.spd=29;e.burst=40;e.bspl=15;e.dmg=0}
  if(m==='lancer'){e.rng=58;e.dmg=13;e.cd=1.5;e.pierce=1;e.sight=64}
  if(m==='mortar'){e.rng=54;e.dmg=12;e.spl=13;e.cd=2.2;e.air=0;e.spd=21;e.pr='glob';e.sight=60}
  if(m==='jugg'){e.hp=420;e.ar=4;e.taunt=1;e.dmg=15}
  if(m==='ravager'){e.dmg=27;e.charge=1}
  if(m==='sapper')e.sap=1;
  if(m==='tremor')e.trem=1;
  if(k==='queen'){e.hp=180+95*(lv-1);e.dmg=8+4*(lv-1);e.spd=11+lv;e.r=Math.min(10,4+lv);e.rng=30+3*lv;e.ar=1+(lv>=4?1:0);if(lv>=5)e.spl=10;e.sight=40+3*lv}
  if(!b.bld&&k!=='queen'){e.hp=Math.round(e.hp*(1+.12*up.chitin)*(lv>=8?1.2:1));if(up.chitin>=3)e.ar=(e.ar||0)+1}
  if(e.dmg){if(e.melee)e.dmg*=1+.15*up.claws;else e.dmg*=1+.15*up.acid}
  if(e.burst)e.burst*=1+.15*up.claws;
  brEff(k,e);
 }
 // VERTX (team 1) stats are always computed, whoever plays that side
 const a=G&&G.h?G.h.arm:{wpn:0,arm:0,med:0};for(const k in DEF){const b=DEF[k];if(b.t!==1)continue;let e=EFF[k];if(!e)e=EFF[k]={};for(const kk in e)delete e[kk];Object.assign(e,b);
  if(e.dmg)e.dmg*=1+.15*a.wpn;if(e.heal)e.heal*=1+.25*a.med;if(!b.spc&&(!b.bld&&!b.noatk||k==='medic'||k==='dropship'))e.hp=Math.round(b.hp*(1+.15*a.arm))}
 typeof frontEff==='function'&&frontEff()}
function sprName(e){const m=G.mut[e.type];if(e.type==='queen')return'queen'+G.lv;return m&&SPR[e.type+'_'+m]?e.type+'_'+m:e.type}
// sprites for types the art pass has not drawn yet borrow an existing one (only fills names that are missing).
// Runs once at boot right after buildSprites(); art defines its sprites before that (inside or from buildSprites).
const SPRFB={royal:'brute',borer:'skitter',borer_sapper:'borer',borer_tremor:'borer',reaver:'spitter',lancer:'spitter',ultra:'brute',ucocoon:'cocoon',
 arc:'marine',aegis:'gunship',warhawk:'gunship',fence:'turret',gate:'turret',heart_asc:'heart',pool_asc:'pool',queen7:'queen6',queen8:'queen6'};
function sprFallback(){for(const k in SPRFB){if(SPR[k])continue;let f=SPRFB[k];if(!SPR[f])f=SPRFB[f]||f;if(SPR[f])SPR[k]=SPR[f]}}
function nameOf(e){if(e.t===0){const m=G.mut[e.type];if(m){for(const o of MUTS[e.type])if(o.id===m)return o.nm}}return e.d.nm}
