// ===================== VERTX: THE CONSORTIUM SIDE (field features + the player layer) =====================
// Lore: THE BOARD of the VERTX CONSORTIUM gave the COMMANDER one mothership, the VANGUARD, and a big budget to take O-187
// for its colony ships. Brood soil is laced with ROOTMAT, a living fungal web that eats metal and swallows foundations:
// VERTX must HOLD ground with armed troops while purge charges burn it out (CLEARING). Only cleared ground takes a
// COMMAND POST, and turrets, outposts, pylons, fences and gates only go up inside a command post's build radius.
// Everything below is side-based: the VERTX player's buttons and the VERTX AI call the SAME functions (SYMMETRY RULE).
//
// ---------------- VERTX API (for the VERTX AI and the test bot; the buttons call the same) ----------------
// Orders and economy (07_director.js):
//   vxBuy(u)->bool                 add unit type u to the dropship manifest (6 seats, troop limit, ship level, credits)
//   vxLaunch(lx,ly)->bool          launch the manifest to lx,ly; ok while vxDsActive() < G.h.dsMax (3, +1 per EXTRA
//                                  BAYS perk) and the short cooldown vxDropCd() is over (2 s, -30% per RAPID DEPLOY).
//                                  The manifest is empty again at once. vxCanLaunch()->bool checks all of it.
//   vxDsActive()->n                VERTX dropships in the air (inbound, unloading or flying home)
//   vxBuildAt(type,x,y,eng,o)->site|null  pay and place a building site; engineers in list eng build it.
//                                  Walls snap to the 8 px path cell; o = wall orientation (0 horizontal, 1 vertical)
//   vxTech()->bool  vxArmory(k)->bool  vxOrb(k,x,y)  vxStim(list)->n  vxHQ()->main CP|null  hIncome()->CR per s
// Clearing (the rootmat purge):
//   vxClearWhy(x,y)->''|reason     can a clearing zone be centred at x,y ('' = yes; must be >= 30 px off the creep)
//   vxClearStart(units,x,y)->zone|null  plant purge charges at x,y (reuses a zone already covering x,y) and attack-move
//                                  the armed ground units of list units into it. null if the spot is invalid.
//   vxZoneAt(x,y,done)->zone|null  the zone covering x,y (done=1: finished zones only)
//   vxArmed(e)->bool               does e count as a clearing troop (armed VERTX ground unit, not engineer/medic)
//   G.h.zones[] = {id,x,y,r:40,p:0..1 (1 = cleared),s:0 waiting|1 clearing|2 contested|3 creep,n:troops,nb:brood,t}
//   Progress rises while >= 2 armed VERTX ground units stand inside and no brood unit is inside: 1/25 per s at 4 troops,
//   x troops/4 up to 3x. At most 3 unfinished zones (a 4th drops the oldest); idle unfinished zones fizzle after 240 s.
// Placement (every VERTX building goes through these):
//   vxPlaceWhy(type,x,y,pod)->''|reason  all placement rules (edge, creep, pools, rocks, fungus, buildings, CP/zone rules)
//   hCanBuild(type,x,y,pod)->bool  = !vxPlaceWhy   (pod=1: an orbital turret pod, ignores the CP radius)
//   vxCanPlaceCP(x,y)->bool        a command post fits: inside a cleared zone and >= 200 px from the hive heart
//   vxInCPRange(x,y)->cp|null      the finished command post whose build radius (vxCPR(cp): 80 px, 07h_build.js) covers x,y
//   vxCanBuildAt(type,x,y)->bool   only the CP/zone part of the rules
//   hFindSpot(type,x,y,pod)->[x,y]|null  nearest valid spot (spiral search)
//   vxFindZoneSpot(x,y,minHeart)->[x,y]|null  nearest spot where a zone can start and a CP could stand later
// Walls:
//   vxWallCell(x,y)->[cx,cy]       centre of the 8 px path cell under x,y (walls always sit on cell centres)
//   vxWallLine(x1,y1,x2,y2,o)->[[x,y,o],...]  axis-aligned cells from cell(x1,y1) toward x2,y2 (max 16; one cell uses o)
//   vxLayFence(x1,y1,x2,y2,eng,o)->n  pay 15 CR per segment and lay that fence line on its valid cells. Returns n placed.
//   a gate is vxBuildAt('gate',x,y,eng,o): 40 CR, VERTX walks through, the brood is blocked and has to break it.
// Combat: vxAura(e)->{dmg,hp} FIELD LINK (+5% damage, +5% health for VERTX units within a finished CP's range vxCPR);
//   vxArc(e,t,dmg) arc trooper chain lightning (3 jumps within 18 px, 70% per jump, hits air);
//   vxWallBlock(e) a brood unit stuck against a fence/gate attacks it.
// Hooks called by shared code: vxInit, vxUpdate, wallPush (physics), vxDrawGround/vxDrawTop/vxDrawWall (render),
//   vxMini (minimap), hTap/hAct/hHUD/hPanelLists/hInfo/scrShip/hDragStart/hDragMove/hDragEnd (player UI).
const HCOST={marine:25,raider:30,medic:35,engineer:40,flamer:45,arc:45,sniper:50,mech:120,gunship:110};
const HUNITS=['marine','raider','medic','engineer','flamer','arc','sniper','mech','gunship'];
const HLOAD={mech:3,gunship:3};
const HUTECH={marine:1,raider:1,medic:1,engineer:1,flamer:2,arc:2,sniper:2,mech:3,gunship:4};
// what each troop is for: [short role (buy button), full description (hold the button, help pages)]
const HROLE={marine:['RIFLE','RIFLE TROOPER. CHEAP AND STEADY. SHOOTS GROUND AND FLYERS. THE CORE OF EVERY SQUAD.'],
 raider:['SCOUT','FAST LIGHT SCOUT. SEES FAR AND SHOOTS FLYERS. FINDS THE HIVE AND HUNTS DRONES. WEAK IN A STRAIGHT FIGHT.'],
 medic:['HEALER','HEALS HURT TROOPS NEAR IT. NO GUN, SO KEEP IT BEHIND THE LINE.'],
 engineer:['BUILDER','BUILDS COMMAND POSTS, TURRETS, OUTPOSTS, PYLONS, FENCES AND GATES, AND REPAIRS THEM. WEAK PISTOL.'],
 flamer:['VS SWARMS','SHORT-RANGE FIRE THAT MELTS SWARMS OF SMALL BROOD. ARMORED, BUT CANNOT HIT FLYERS.'],
 arc:['CHAIN ZAP','LIGHTNING THAT JUMPS TO 3 TARGETS. GREAT VS SWARMS. HITS FLYERS.'],
 sniper:['VS BIG','VERY LONG RANGE, SLOW, HUGE HITS. EXTRA DAMAGE TO BIG BEASTS LIKE BRUTES. HITS FLYERS.'],
 mech:['TANK','HEAVY ARMORED WALKER. SPLASH SHELLS, HUGE HEALTH, SLOW. TAKES 3 SEATS.'],
 gunship:['FLYER','FLYING GUN PLATFORM. FLIES OVER ROCKS AND FENCES. MELEE BROOD CANNOT REACH IT. TAKES 3 SEATS.']};
const HTECH=[{nm:'TECH I',ds:'MARINES, MEDICS, TURRETS, FENCES'},{nm:'TECH II',cost:150,ds:'FLAMERS, ARCS, SNIPERS, OUTPOSTS, PODS'},{nm:'TECH III',cost:260,ds:'WALKERS, PYLONS, STIM PACKS'},
 {nm:'TECH IV',cost:400,ds:'GUNSHIPS, HEAVY STRIKES'},{nm:'TECH V',cost:520,ds:'WARHAWK BAY: COMBAT SHIPS'}];
const HBLD={hq:{cost:300,bt:30,lv:1,lb:'CP'},turret:{cost:60,bt:10,lv:1,lb:'TURRET'},outpost:{cost:150,bt:22,lv:2,lb:'OUTPST'},pylon:{cost:130,bt:16,lv:3,lb:'PYLON'},
 fence:{cost:15,bt:3,lv:1,lb:'FENCE'},gate:{cost:40,bt:6,lv:1,lb:'GATE'}};
const VXBLDS=['hq','turret','outpost','pylon','fence','gate'];
// armory level n+1 needs ship level n+1 (both sides: the buttons, the VERTX AI and the campaign planner)
function vxArmWhy(k){const hs=G.h,l=hs.arm[k]|0;return l>=3?'FULLY UPGRADED':hs.tech<l+1?'NEEDS SHIP LEVEL '+ROMAN[l+1]:''}
const HARM={wpn:{nm:'RIFLING',ds:'+15% DAMAGE',cost:[60,120,200]},arm:{nm:'PLATING',ds:'+15% TROOP HEALTH',cost:[60,120,200]},med:{nm:'NANOMEDS',ds:'TROOPS HEAL OUT OF COMBAT',cost:[50,100,170]}};
const HORB={strike:{nm:'ORBITAL STRIKE',cost:80,cd:60,lv:3,ds:'BLASTS A CIRCLE FROM ORBIT'},pod:{nm:'TURRET POD',cost:70,cd:30,lv:2,ds:'DROPS A READY TURRET OFF CREEP'},medevac:{nm:'MEDEVAC',cost:60,cd:55,ds:'HEALS EVERY TROOP 60%'}};
const HBOUNTY={drone:5,skitter:4,spitter:6,brute:14,borer:8,royal:60,reaver:10,lancer:16,ultra:200,ucocoon:60,larva:1,egg:1,cocoon:3,queen:150,heart:0,sac:30,pit:30,tower:35,pool:50,burrow:25};
const ROMAN=['0','I','II','III','IV','V'];
// VERTX keys: in the keybinds table (09f_keys); HKEYS is the legacy map a module may still add a free key to (see onKey)
const HKEYS={};
const HHINTS=['KILL THE HIVE HEART AND THE QUEEN TO WIN.','SEND A RAIDER TO SCOUT: WHAT IT SEES STAYS LIT FOR 20 SECONDS.','HOLD A UNIT TO ADD IT TO OR DROP IT FROM A GROUP.','ROOTMAT EATS METAL: CLEAR GROUND FIRST.','SELECT TROOPS, TAP PURGE, HOLD THE ZONE.','COMMAND POSTS NEED CLEARED GROUND.',
 'BUILD TURRETS AND FENCES NEAR A CP.','GATES LET TROOPS THROUGH, NOT THE BROOD.','DRAG FROM THE FENCE CURSOR TO LAY A LINE.','TROOPS NEAR A CP GET THE FIELD LINK BOOST.',
 'ARC TROOPERS CHAIN LIGHTNING THROUGH SWARMS.','TAP SHIP TO BUY TROOPS AND DROP THEM IN.','SEVERAL DROPSHIPS CAN FLY AT ONCE.','CPS EARN CREDITS. BOARD FUNDING RUNS OUT.',
 'A DEAD QUEEN IS REBORN IN 75 SECONDS.','SNIPERS SHRED BRUTES. FLAMERS MELT SWARMS.','$tpause PAUSES THE BATTLE SO YOU CAN PLAN.'];
// clearing zones / command posts / walls
const VXZR=40,VXZCREEP=30,VXZT=25,VXZMAX=3,VXZIDLE=240,VXCPR=80,VXCPHEART=200,VXWMAX=16,VXARCR=18;
const VXNEEDCP={turret:1,outpost:1,pylon:1,fence:1,gate:1};
function hDefault(){return{cr:0,tech:1,arm:{wpn:0,arm:0,med:0},cd:{strike:0,pod:0,medevac:0,drop:0,stim:0},man:[],inc:0,hitT:-99,fundT:0,lz:null,intel:null,seen:0,zones:[],zid:0,brief:0,dsMax:3,rally:null}}
function hLoadState(o){const d=hDefault();if(!o)return d;for(const k in d)if(o[k]!==undefined)d[k]=o[k];for(const k in o)if(d[k]===undefined)d[k]=o[k];d.arm=Object.assign(hDefault().arm,o.arm||{});d.cd=Object.assign(hDefault().cd,o.cd||{});if(!Array.isArray(d.man))d.man=[];if(!Array.isArray(d.zones))d.zones=[];return d}

// ---------- hooks: init + per-tick update (both modes, whoever controls VERTX) ----------
// module caches (not saved): finished command posts for the FIELD LINK aura, tick timers, lightning bolts
const VXU={G:null,cps:[],t:0,g:0,ft:0,warnT:-99};
function vxCache(){if(VXU.G!==G){VXU.G=G;VXU.cps.length=0;VXU.t=0;VXU.g=0;VXU.warnT=-99}}
// vxInit(): newMatch, after the map and both starting forces exist (not on load). Applies the VERTX perks of G.perks[1].
function vxInit(){vxCache();typeof elInit==='function'&&elInit();const hs=G.h,pk=G.perks[1]||{};if(!Array.isArray(hs.zones))hs.zones=[];hs.dsMax=vxDsMax();
 if(pk.armory){hs.arm.wpn=Math.min(3,hs.arm.wpn+(pk.armory|0));recalcEff();hApplyHp()}}
// vxUpdate(dt): every battle tick, after vxCore. Clearing zones, gate states, the CP cache, bolts, the VERTX briefing.
function vxUpdate(dt){vxCache();const hs=G.h;if(!Array.isArray(hs.zones))hs.zones=[];
 VXU.t-=dt;if(VXU.t<=0){VXU.t=.25;vxCPCache();vxZoneTick(.25)}
 VXU.g-=dt;if(VXU.g<=0){VXU.g=.2;vxGateTick()}
 for(const b of VXB)if(b.t>0)b.t-=dt;
 if(!G.pre)vxZoneFx();
 if(G.pt===1&&!G.pre&&G.vxOn&&!G.bot)vxBrief(dt);
 if(typeof bldTick==='function')bldTick(dt);if(typeof watchTick==='function')watchTick(dt)}
function vxCPCache(){const l=VXU.cps;l.length=0;for(const e of ENTS)if(!e.dead&&e.type==='hq'&&e.prog>=1&&!e.sp)l.push(e)}
// the lore briefing for the VERTX player, a few toasts after taking command
function vxBrief(dt){const hs=G.h;if(hs.brief>=4)return;hs.briefT=(hs.briefT||0)-dt;if(hs.briefT>0)return;hs.briefT=3.2;
 const B=[['THE BOARD WANTS O-187 READY FOR COLONY SHIPS',UIC.cy],['ROOTMAT EATS METAL - CLEAR GROUND BEFORE YOU BUILD',UIC.wa],['SELECT TROOPS, TAP PURGE AND HOLD THE ZONE',UIC.cy],['THEN AN ENGINEER BUILDS A COMMAND POST THERE',UIC.cy]];
 const m=B[hs.brief|0];hs.brief=(hs.brief|0)+1;if(m)toast(m[0],m[1])}

// ---------- FIELD LINK aura ----------
const VXAURA1={dmg:1,hp:1},VXAURA2={dmg:1.05,hp:1.05};
// vxAura(e): damage / max-hp multipliers for a VERTX unit: +5% each within a finished command post's range. Shared objects.
function vxAura(e){if(e.t!==1||e.d.bld||e.sp||VXU.G!==G)return VXAURA1;const l=VXU.cps;
 for(let i=0;i<l.length;i++){const c=l[i],r=vxCPR(c);if(!c.dead&&dd(e.x,e.y,c.x,c.y)<r*r)return VXAURA2}return VXAURA1}

// ---------- clearing ----------
// an armed VERTX ground unit that counts for clearing (not engineers, medics, fliers or buildings)
function vxArmed(e){return e.t===1&&!e.dead&&!e.d.bld&&!e.d.fly&&!e.sp&&!e.s.noatk&&e.type!=='engineer'&&e.type!=='dropship'&&e.type!=='probe'}
// is there brood creep within r px of x,y (sampled rings)
function vxCreepNear(x,y,r){const oc=typeof elHardCreep==='function'?elHardCreep:onCreep;if(oc(x,y))return true;for(let k=1;k<=3;k++){const rr2=r*k/3,n=6+k*4;for(let i=0;i<n;i++){const a=i/n*TAU;if(oc(x+Math.cos(a)*rr2,y+Math.sin(a)*rr2))return true}}return false}
function vxClearWhy(x,y){if(x<12||y<12||x>WW-12||y>WH-12)return'TOO CLOSE TO THE MAP EDGE';if(vxCreepNear(x,y,VXZCREEP))return'TOO CLOSE TO THE CREEP';return''}
function vxZoneAt(x,y,done){const Z=G.h.zones;let b=null,bs=1e18;if(!Z)return null;for(const z of Z){if(done&&z.p<1)continue;const s=dd(x,y,z.x,z.y);if(s<=z.r*z.r&&s<bs){bs=s;b=z}}return b}
function vxClearStart(units,x,y){const hs=G.h;x=Math.round(x);y=Math.round(y);let z=vxZoneAt(x,y);
 if(!z){if(vxClearWhy(x,y))return null;const Z=hs.zones;let act=0,old=null;for(const q of Z)if(q.p<1){act++;if(!old||q.t<old.t)old=q}
  if(act>=VXZMAX&&old)Z.splice(Z.indexOf(old),1);
  z={id:++hs.zid,x:x,y:y,r:VXZR,p:0,s:0,n:0,nb:0,t:G.t};Z.push(z);
  if(G.pt===0&&G.t-VXU.warnT>30){VXU.warnT=G.t;warnP('VERTX IS PURGING THE ROOTMAT - STOP THEM',UIC.wa);ping(x,y)}}
 const us=[];if(units)for(const e of units)if(vxArmed(e))us.push(e);if(us.length)aiMove(us,z.x,z.y,'amove');z.t=G.t;return z}
// count troops and brood inside every unfinished zone (grid) and advance them
function vxZoneTick(dt){const Z=G.h.zones;if(!Z||!Z.length)return;const ck=((G.t|0)%2)===0;
 for(let i=Z.length-1;i>=0;i--){const z=Z[i];if(z.p>=1)continue;let n=0,nb=0;const r=z.r,
   x0=clamp(((z.x-r)/GC)|0,0,GCW-1),x1=clamp(((z.x+r)/GC)|0,0,GCW-1),y0=clamp(((z.y-r)/GC)|0,0,GCH-1),y1=clamp(((z.y+r)/GC)|0,0,GCH-1);
  for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let j=GHEAD[1][cy*GCW+cx];while(j!==-1){const o=ENTS[j];j=GNEXT[j];if(!o.dead&&vxArmed(o)&&o.z<=3&&dd(o.x,o.y,z.x,z.y)<r*r)n++}
   j=GHEAD[0][cy*GCW+cx];while(j!==-1){const o=ENTS[j];j=GNEXT[j];if(!o.dead&&!o.d.bld&&!o.hid&&dd(o.x,o.y,z.x,z.y)<(r+o.r)*(r+o.r))nb++}}
  if(ck||z.cr===undefined)z.cr=vxCreepNear(z.x,z.y,VXZCREEP)?1:0;
  z.n=n;z.nb=nb;z.s=z.cr?3:nb?2:n>=2?1:0;
  if(z.s===1){z.p=Math.min(1,z.p+dt*Math.min(3,n/4)/VXZT);z.t=G.t;if(z.p>=1)vxZoneDone(z)}
  else if(n>0)z.t=G.t;else if(G.t-z.t>VXZIDLE)Z.splice(i,1)}}
function vxZoneDone(z){z.p=1;z.s=4;fxRing(z.x,z.y,4,z.r+6,.7,'#ffc23d');fxRing(z.x,z.y,2,z.r,.5,'#ff7a1a');
 for(let i=0;i<30;i++){const a=Math.random()*TAU,d=Math.random()*z.r;part(z.x+Math.cos(a)*d,z.y+Math.sin(a)*d,rr(-8,8),rr(-24,-6),rr(.5,1.1),pick(['#2a2024','#3e2a3a','#ff7a1a']),2,0,-4)}
 sfx('build',z.x,z.y);if(G.pt===1){toast('GROUND CLEARED - BUILD A COMMAND POST HERE',UIC.cy);ping(z.x,z.y)}else{warnP('VERTX CLEARED GROUND - A COMMAND POST WILL FOLLOW',UIC.wa);ping(z.x,z.y)}}
// purge fire on the rings of zones that are clearing (cosmetic)
function vxZoneFx(){const Z=G.h.zones;if(!Z)return;for(const z of Z){if(z.p>=1||z.s!==1)continue;for(let k=0;k<2;k++){const a=Math.random()*TAU,rr2=z.r*(.92+Math.random()*.1);
  part(z.x+Math.cos(a)*rr2,z.y+Math.sin(a)*rr2,rr(-4,4),rr(-22,-8),rr(.3,.7),pick(['#ffe14d','#ffc23d','#ff7a1a','#ff3b4a']),Math.random()<.5?2:1,1,-10)}
  if(Math.random()<.25){const b=Math.random()*TAU,d=Math.random()*z.r*z.p;part(z.x+Math.cos(b)*d,z.y+Math.sin(b)*d,0,-6,.8,'#2a2024',2,0,-2)}}}
// nearest spot to x,y where a clearing zone can start and, later, a command post can stand (>= minHeart from the heart)
function vxFindZoneSpot(x,y,minHeart){const h=G.heart,mh=(minHeart||VXCPHEART+15);
 const ok=(px,py)=>{if(px<VXZR*.5||py<VXZR*.5||px>WW-VXZR*.5||py>WH-VXZR*.5)return false;if(h&&!h.dead&&dd(px,py,h.x,h.y)<mh*mh)return false;if(inPool(px,py))return false;
  for(const k of MAP.rocks)if(dd(px,py,k.x,k.y)<(k.r+14)*(k.r+14))return false;return!vxClearWhy(px,py)};
 x=Math.round(x);y=Math.round(y);if(ok(x,y))return[x,y];for(let rad=10;rad<200;rad+=10)for(let a=0;a<TAU;a+=.4){const px=Math.round(x+Math.cos(a)*rad),py=Math.round(y+Math.sin(a)*rad);if(ok(px,py))return[px,py]}return null}

// ---------- placement rules ----------
function vxInCPRange(x,y){for(const e of ENTS)if(!e.dead&&e.type==='hq'&&e.prog>=1&&!e.sp){const r=vxCPR(e);if(dd(x,y,e.x,e.y)<r*r)return e}return null}
// the command-post / cleared-zone part of the VERTX placement rules ('' = allowed)
function vxRuleWhy(type,x,y){if(typeof watchRuleWhy==='function'){const w=watchRuleWhy(type,x,y);if(w!==null)return w}// 07j: watch towers, MK II rings, forward outposts
 if(type==='hq'){const h=G.heart;if(h&&!h.dead&&dd(x,y,h.x,h.y)<VXCPHEART*VXCPHEART)return'TOO CLOSE TO THE HIVE';
  const z=vxZoneAt(x,y,1);if((!z||dd(x,y,z.x,z.y)>(z.r-8)*(z.r-8))&&!(typeof eliteBuildAny==='function'&&eliteBuildAny()))return'NEEDS CLEARED GROUND';return''}
 if(VXNEEDCP[type]&&!vxInCPRange(x,y)&&!(typeof eliteBuildAny==='function'&&eliteBuildAny()))return'OUTSIDE COMMAND POST RANGE';return''}
function vxCanBuildAt(type,x,y){return!vxRuleWhy(type,x,y)}
function vxCanPlaceCP(x,y){return!vxPlaceWhy('hq',x,y)}
function vxPlaceWhy(type,x,y,pod){const d=DEF[type];if(!d)return'UNKNOWN';if(d.wall)return vxWallWhy(type,x,y);const r=d.r;
 if(x<r+4||y<r+4||x>WW-r-4||y>WH-r-4)return'TOO CLOSE TO THE MAP EDGE';
 if(!pod){const w=vxRuleWhy(type,x,y);if(w)return w}
 if(onCreep(x,y))return'ON THE CREEP';for(let a=0;a<8;a++)if(onCreep(x+Math.cos(a*TAU/8)*r,y+Math.sin(a*TAU/8)*r*.8))return'TOO CLOSE TO THE CREEP';
 if(inPool(x,y))return'IN AN ACID POOL';
 for(const k of MAP.rocks)if(dd(x,y,k.x,k.y)<(k.r+r+2)*(k.r+r+2))return'BLOCKED BY ROCKS';
 for(const n of G.fungus)if(dd(x,y,n.x,n.y)<(r+8)*(r+8))return'ON A FUNGUS PATCH';
 for(const e of ENTS)if(!e.dead&&e.d.bld&&!e.sp&&dd(x,y,e.x,e.y)<(e.r+r+3)*(e.r+r+3))return'TOO CLOSE TO A BUILDING';
 return''}
function hCanBuild(type,x,y,pod){return!vxPlaceWhy(type,x,y,pod)}
function hFindSpot(type,x,y,pod){x=Math.round(x);y=Math.round(y);if(hCanBuild(type,x,y,pod))return DEF[type].wall?vxWallCell(x,y):[x,y];
 for(let rad=6;rad<90;rad+=5)for(let a=0;a<TAU;a+=.45){const px=Math.round(x+Math.cos(a)*rad),py=Math.round(y+Math.sin(a)*rad);if(hCanBuild(type,px,py,pod))return DEF[type].wall?vxWallCell(px,py):[px,py]}return null}

// ---------- walls (fences + gates) ----------
function vxWallCell(x,y){const cx=clamp((x/PG)|0,0,PGW-1),cy=clamp((y/PG)|0,0,PGH-1);return[cx*PG+PG/2,cy*PG+PG/2]}
function vxWallWhy(type,x,y){const c=vxWallCell(x,y),cx=c[0],cy=c[1];if(cx<8||cy<8||cx>WW-8||cy>WH-8)return'TOO CLOSE TO THE MAP EDGE';
 if(!vxInCPRange(cx,cy)&&!(typeof eliteBuildAny==='function'&&eliteBuildAny())&&!(typeof watchRing==='function'&&watchRing(cx,cy)))return'OUTSIDE COMMAND POST RANGE';
 if(onCreep(cx,cy)||onCreep(cx-3,cy)||onCreep(cx+3,cy)||onCreep(cx,cy-3)||onCreep(cx,cy+3))return'ON THE CREEP';
 if(inPool(cx,cy))return'IN AN ACID POOL';if(BLK[((cy/PG)|0)*PGW+((cx/PG)|0)])return'BLOCKED BY ROCKS';
 for(const n of G.fungus)if(dd(cx,cy,n.x,n.y)<64)return'ON A FUNGUS PATCH';
 for(const e of ENTS){if(e.dead||!e.d.bld||e.sp)continue;const lim=e.d.wall?6:e.r+5;if(dd(cx,cy,e.x,e.y)<lim*lim)return e.d.wall?'A WALL IS ALREADY HERE':'TOO CLOSE TO A BUILDING'}
 return''}
function vxWallLine(x1,y1,x2,y2,o){const a=vxWallCell(x1,y1),b=vxWallCell(x2,y2),dx=b[0]-a[0],dy=b[1]-a[1],out=[];
 if(!dx&&!dy){out.push([a[0],a[1],o?1:0]);return out}
 const hz=Math.abs(dx)>=Math.abs(dy),n=Math.min(VXWMAX,Math.abs(hz?dx:dy)/PG+1),sx=hz?Math.sign(dx)*PG:0,sy=hz?0:Math.sign(dy)*PG;
 for(let i=0;i<n;i++)out.push([a[0]+sx*i,a[1]+sy*i,hz?0:1]);return out}
function vxLayFence(x1,y1,x2,y2,eng,o){if(!eng||!eng.length)return 0;const L=vxWallLine(x1,y1,x2,y2,o),made=[];
 for(const c of L){if(G.h.cr<HBLD.fence.cost)break;if(vxWallWhy('fence',c[0],c[1]))continue;const b=vxBuildAt('fence',c[0],c[1],eng,c[2]);if(b)made.push(b)}
 if(made.length)for(const e of eng){let b=null,bs=1e18;for(const m of made){const s=dd(e.x,e.y,m.x,m.y);if(s<bs){bs=s;b=m}}e.site=b}
 return made.length}
// the nearest unfinished VERTX site within 70 px of s (engineers move on to it when s is done)
function vxNextSite(s){let b=null,bs=70*70;for(const o of ENTS){if(o.dead||o.t!==1||!o.d.bld||o.prog>=1||o===s||o.sp)continue;const d=dd(o.x,o.y,s.x,s.y);if(d<bs){bs=d;b=o}}return b}
// physics: push unit e out of wall segment o (a thin box along the cell); gates are skipped for VERTX by the caller
function wallPush(e,o){const v=o.wo===1,hx=v?1.5:4,hy=v?4:1.5,dx=e.x-o.x,dy=e.y-o.y,qx=clamp(dx,-hx,hx),qy=clamp(dy,-hy,hy),px=dx-qx,py=dy-qy,d2=px*px+py*py,r=e.r;
 if(d2>=r*r)return;if(d2>1e-4){const d=Math.sqrt(d2),k=(r-d)/d;e.x+=px*k;e.y+=py*k;return}
 const ox=hx-Math.abs(dx)+r,oy=hy-Math.abs(dy)+r;if(ox<oy)e.x+=dx<0?-ox:ox;else e.y+=dy<0?-oy:oy}
// a brood unit that is stuck (goTo) next to a fence or gate attacks it. Returns true when it was retargeted.
function vxWallBlock(e){if(e.s.noatk||e.hid||e.ord==='hold')return false;const R=e.r+10,h=GHEAD[1];let b=null,bs=R*R;
 const x0=clamp(((e.x-R)/GC)|0,0,GCW-1),x1=clamp(((e.x+R)/GC)|0,0,GCW-1),y0=clamp(((e.y-R)/GC)|0,0,GCH-1),y1=clamp(((e.y+R)/GC)|0,0,GCH-1);
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(o.dead||!o.d.wall||!canHit(e,o))continue;const s=dd(e.x,e.y,o.x,o.y);if(s<bs){bs=s;b=o}}}
 if(!b||e.tgt===b)return false;if(e.ord==='idle'){e.tx=e.x;e.ty=e.y}e.ord='attack';e.tgt=b;e.stk=0;return true}
// gates show open while a VERTX ground unit is close
function vxGateTick(){for(const e of ENTS){if(e.dead||e.type!=='gate')continue;let op=0;const h=GHEAD[1],cx0=clamp(((e.x-14)/GC)|0,0,GCW-1),cx1=clamp(((e.x+14)/GC)|0,0,GCW-1),cy0=clamp(((e.y-14)/GC)|0,0,GCH-1),cy1=clamp(((e.y+14)/GC)|0,0,GCH-1);
  for(let cy=cy0;cy<=cy1&&!op;cy++)for(let cx=cx0;cx<=cx1&&!op;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(!o.dead&&!o.d.bld&&!o.d.fly&&dd(o.x,o.y,e.x,e.y)<14*14){op=1;break}}}
  e.gop=op}}

// ---------- arc trooper chain lightning ----------
const VXHIT=[null,null,null,null,null,null,null,null];
const VXB=[];for(let i=0;i<32;i++)VXB.push({x0:0,y0:0,x1:0,y1:0,t:0,s:0});let vxbH=0;
function vxBolt(x0,y0,x1,y1){const b=VXB[vxbH];vxbH=(vxbH+1)%VXB.length;b.x0=x0;b.y0=y0;b.x1=x1;b.y1=y1;b.t=.22;b.s=Math.random()*1000|0}
// vxArc(e,t,dmg): e hits t for dmg, then the bolt jumps to up to e.s.chain more enemies, each within 18 px of the last and
// not hit yet, each jump 70% of the previous damage. Same layer only; hits fliers (the arc can hit air).
function vxArc(e,t,dmg){let n=0,px=t.x,py=t.y-2-t.z,d=dmg;VXHIT[n++]=t;vxBolt(e.x+e.face*4,e.y-4-e.z,px,py);hurt(t,d,e);
 for(let j=0;j<(e.s.chain|0)&&n<VXHIT.length;j++){d*=.7;const o=vxArcNext(e,px,py+2,n);if(!o)break;const qx=o.x,qy=o.y-2-o.z;vxBolt(px,py,qx,qy);VXHIT[n++]=o;hurt(o,d,e);px=qx;py=qy}
 for(let i=0;i<n;i++)VXHIT[i]=null;part(px,py,0,0,.15,'#c9f8ff',2,1,0);if(NOW-(VXU.zap||0)>.1){VXU.zap=NOW;sfx('zap',e.x,e.y)}}
function vxArcNext(e,x,y,n){const h=GHEAD[1-e.t],R=VXARCR+6;let b=null,bs=1e18;
 const x0=clamp(((x-R)/GC)|0,0,GCW-1),x1=clamp(((x+R)/GC)|0,0,GCW-1),y0=clamp(((y-R)/GC)|0,0,GCH-1),y1=clamp(((y+R)/GC)|0,0,GCH-1);
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(!canHit(e,o))continue;let hit=0;for(let k=0;k<n;k++)if(VXHIT[k]===o){hit=1;break}if(hit)continue;
  const s=dd(x,y,o.x,o.y),lim=VXARCR+o.r;if(s<=lim*lim&&s<bs){bs=s;b=o}}}
 return b}

// ---------- economy ----------
function hLoad(){let n=0;for(const c of G.h.man)n+=HLOAD[c]||1;return n}
function hPop(){let n=0;for(const e of ENTS){if(e.dead||e.t!==1||e.sp)continue;if(e.type==='dropship'){if(e.cargo)for(const c of e.cargo)n+=HLOAD[c]||1;continue}
  if(e.d.bld||e.type==='probe'||e.type==='mother'||e.type==='aegis'||e.type==='warhawk')continue;n+=HLOAD[e.type]||1}return n+hLoad()}
function hCap(){return Math.min(70,20+6*liveBlds('outpost').length+5*(G.h.tech-1))+(typeof frontCap==='function'?frontCap(1):0)}
// (the mothership and aegis keep their own max hp: the space layer sets it from msMaxHp())
function hApplyHp(){for(const e of ENTS){if(e.dead||e.t!==1||e.d.bld||e.type==='mother'||e.type==='aegis')continue;const r=e.hp/e.mhp;e.s=EFF[e.type]||e.d;e.mhp=e.s.hp;e.hp=Math.max(1,r*e.mhp)}}

// what the hive attacks: the VERTX building nearest the heart, else the nearest VERTX ground unit (null when VERTX has nothing on the planet)
function hTarget(){const h=G.heart||G.queen,hx=h?h.x:WW/2,hy=h?h.y:WH/2;let b=null,bs=1e18,u=null,us=1e18;for(const e of ENTS){if(e.dead||e.t!==1||e.sp||e.hid)continue;const s=dd(e.x,e.y,hx,hy);if(e.d.bld){if(s<bs){bs=s;b=e}}else if(!e.d.fly&&s<us){us=s;u=e}}return b||u}
// a turret pod lands anywhere off the creep (orbital drop: no command post needed)
function hSpawnItem(it){if(it.k!=='pod')return;let x=it.x,y=it.y;if(!hCanBuild('turret',x,y,1)){const sp=hFindSpot('turret',x,y,1);if(!sp){G.h.cr+=HORB.pod.cost;if(G.pt)toast('POD ABORTED - NO ROOM TO LAND',UIC.wa);return}x=sp[0];y=sp[1]}
 spawn('turret',x,y);fxBoom(x,y,6);shake(2);sfx('boom',x,y);decal(x,y,1,true);G.blkDirty=1;for(let i=0;i<3;i++)fxBeam(x+rr(-2,2),y-120,x,y-4,'#4fe3ff',.3)}

// ---------- hooks called from the shared code ----------
function hHurt(t){const hs=G.h;hs.hitT=G.t;
 if(t.type==='hq'){if(G.qAlertT<=0){toast('THE COMMAND POST IS UNDER ATTACK!',UIC.dn);ping(t.x,t.y);G.qAlertT=12;sfx('warn')}}
 else if(t.d.wall){if(G.bAlertT<=0){toast('THE BROOD IS BREAKING YOUR '+(t.d.gate?'GATE':'FENCE'),UIC.wa);ping(t.x,t.y);G.bAlertT=20}}
 else if(t.d.bld){if(G.bAlertT<=0){toast(t.d.nm+' UNDER ATTACK',UIC.wa);ping(t.x,t.y);G.bAlertT=14}}
 else if(G.dAlertT<=0&&!inView(t,-6)){toast('TROOPS UNDER FIRE',UIC.wa);ping(t.x,t.y);G.dAlertT=14}}
function hLanded(u,d){const k=d.k=(d.k||0)+1,tx=clamp(d.lx+FORM[k*2],4,WW-4),ty=clamp(d.ly+10+FORM[k*2+1],4,WH-4);u.ord='amove';u.tx=tx;u.ty=ty;u.gx=tx;u.gy=ty;u.ptx=NaN}
function hBuildDone(b){b.prog=1;b.hp=Math.max(b.hp,b.mhp*.9);G.blkDirty=1;fxBoom(b.x,b.y,b.d.wall?1:2);sfx('build',b.x,b.y);if(b.type==='outpost')b.heal=1;if(b.type==='hq'){vxHQ();vxCPCache()}
 if(G.pt){if(!b.d.wall)toast(b.d.nm+' ONLINE',UIC.cy);if(b.type==='outpost')toast('INCOME AND TROOP LIMIT RAISED',UIC.cy);if(b.type==='hq')toast('+1.4 CREDITS PER SECOND - FIELD LINK ACTIVE',UIC.cy)}
 else if(b.type==='hq'){warnP('VERTX BUILT A COMMAND POST',UIC.wa);ping(b.x,b.y)}}
function hOutpost(e,dt){e.heal-=dt;if(e.heal<=0){e.heal=1;healAround(e,3,40)}}
// a tap on the map while aiming (strike / pod / clear) or placing a building. Returns true when handled.
function hTap(wx,wy){
 if(UI.strike){UI.ax=Math.round(wx);UI.ay=Math.round(wy);UI.sok=UI.strike===4?(vxDropWhy(UI.ax,UI.ay)?0:1):UI.strike===3?(vxZoneAt(UI.ax,UI.ay)||!vxClearWhy(UI.ax,UI.ay)?1:0):hAimWhy()?0:1;sfx('ui');return true}
 if(UI.place){if(DEF[UI.place].wall){const c=vxWallCell(wx,wy);UI.px=c[0];UI.py=c[1];UI.wb=null}else{UI.px=Math.round(wx);UI.py=Math.round(wy)}hPlaceCheck();sfx('ui');return true}
 return false}
// re-check the placement preview (UI.pok, UI.pwhy; fences/gates: UI.wcells = [[x,y,o,why],...], UI.wn = valid cells)
function hPlaceCheck(){const t=UI.place;if(!t)return;
 if(DEF[t].wall){const b=t==='fence'&&UI.wb?UI.wb:null,L=vxWallLine(UI.px,UI.py,b?b[0]:UI.px,b?b[1]:UI.py,UI.wo|0);let n=0;UI.wcells=L.map(c=>{const w=vxWallWhy(t,c[0],c[1]);if(!w)n++;return[c[0],c[1],c[2],w]});
  UI.wn=n;UI.pok=n>0;UI.pwhy=n?'':UI.wcells[0][3];return}
 UI.pwhy=vxPlaceWhy(t,UI.px,UI.py);UI.pok=!UI.pwhy}
// fence line by dragging from the fence cursor (bonus input): onMove/onUp in 09_ui call these while placing
function hDragStart(sx,sy){if(UI.place!=='fence')return false;const z=ZM.z,px=(UI.px-CAM.x)*z,py=(UI.py-CAM.y)*z;if((sx-px)*(sx-px)+(sy-py)*(sy-py)>16*16)return false;UI.wb=[UI.px,UI.py];return true}
function hDragMove(sx,sy){if(UI.place!=='fence')return;UI.wb=vxWallCell(s2wx(sx),s2wy(sy));const k=(UI.wb[0]+','+UI.wb[1]);if(k!==UI.wbk){UI.wbk=k;hPlaceCheck()}}
function hDragEnd(sx,sy){hDragMove(sx,sy);hPlaceCheck();sfx('ui')}

// ---------- building ----------
// the engineers that get an order: the selected ones, else the nearest free one (null if VERTX has no engineer)
function hEngFor(x,y){let eng=SEL.filter(e=>!e.dead&&e.type==='engineer');
 if(!eng.length){let b=null,bs=1e18;for(const e of ENTS)if(!e.dead&&e.type==='engineer'&&!e.sp&&!e.hid){const s=dd(e.x,e.y,x,y)+(e.site&&!e.site.dead&&e.site.prog<1?1e6:0);if(s<bs){bs=s;b=e}}if(b)eng=[b]}
 return eng.length?eng:null}
// start a VERTX building at x,y: pays, spawns the site and sends engineers (eng: list; default = selected engineers, else the nearest one)
function hStartBuild(type,x,y,eng){const b0=HBLD[type],hs=G.h;
 if(hs.tech<b0.lv){toast(HTECH[b0.lv-1].nm+' NEEDED',UIC.wa);sfx('err');return false}
 if(hs.cr<b0.cost){toast('NEED '+b0.cost+' CREDITS',UIC.wa);sfx('err');return false}
 const why=vxPlaceWhy(type,x,y);if(why){toast(why,UIC.wa);sfx('err');return false}
 eng=eng||hEngFor(x,y);if(!eng){toast('NO ENGINEERS - DROP ONE FROM THE SHIP',UIC.wa);sfx('err');return false}
 vxBuildAt(type,x,y,eng,UI.wo|0);marker(x,y,3);sfx('cmd');return true}
// PLACE for fences (the previewed line) and gates; fences stay in placing mode with the cursor moved on to continue the line
function hLayWall(){const t=UI.place,hs=G.h,c=HBLD[t].cost;hPlaceCheck();
 if(!UI.wn){toast(UI.pwhy||'CANNOT BUILD HERE',UIC.wa);sfx('err');return}
 if(hs.cr<c){toast('NEED '+c+' CREDITS',UIC.wa);sfx('err');return}
 const eng=hEngFor(UI.px,UI.py);if(!eng){toast('NO ENGINEERS - DROP ONE FROM THE SHIP',UIC.wa);sfx('err');return}
 if(t==='gate'){if(vxBuildAt('gate',UI.px,UI.py,eng,UI.wo|0)){marker(UI.px,UI.py,3);sfx('cmd');UI.place='';UI.menu=''}return}
 const L=UI.wcells,b=UI.wb,n=vxLayFence(UI.px,UI.py,b?b[0]:UI.px,b?b[1]:UI.py,eng,UI.wo|0);
 if(!n){sfx('err');return}if(n<UI.wn)toast('NEED MORE CREDITS - '+n+' OF '+UI.wn+' SEGMENTS LAID',UIC.wa);
 const last=L[L.length-1],dx=L.length>1?Math.sign(last[0]-L[0][0]):(UI.wo?0:1),dy=L.length>1?Math.sign(last[1]-L[0][1]):(UI.wo?1:0);
 marker(last[0],last[1],3);sfx('cmd');UI.px=clamp(last[0]+dx*PG,PG/2,WW-PG/2);UI.py=clamp(last[1]+dy*PG,PG/2,WH-PG/2);UI.wb=null;hPlaceCheck()}
function hPick(type){const b0=HBLD[type],hs=G.h;
 if(hs.tech<b0.lv){toast(HTECH[b0.lv-1].nm+' NEEDED - RESEARCH IT ON THE SHIP',UIC.wa);sfx('err');return}
 if(hs.cr<b0.cost){toast('NEED '+b0.cost+' CREDITS',UIC.wa);sfx('err');return}
 if(type==='hq'&&!G.h.zones.some(z=>z.p>=1))toast('CLEAR GROUND FIRST: SELECT TROOPS, TAP PURGE',UIC.wa);
 else if(VXNEEDCP[type]&&!vxHQ())toast('BUILD A COMMAND POST FIRST',UIC.wa);
 let ox=s2wx(L.viewR/2),oy=s2wy((L.viewT+L.viewB)/2);const en=SEL.find(e=>!e.dead&&e.type==='engineer');if(en&&inView(en,-2)){ox=en.x;oy=en.y-14}
 if(type==='watch'&&typeof watchPickSpot==='function'){const p=watchPickSpot(ox,oy);if(p){ox=p[0];oy=p[1]}}
 else if(type==='hq'){const z=G.h.zones.filter(q=>q.p>=1);let b=null,bs=1e18;for(const q of z){const s=dd(q.x,q.y,ox,oy);if(s<bs&&hFindSpot('hq',q.x,q.y)){bs=s;b=q}}if(b){ox=b.x;oy=b.y}}
 else if(VXNEEDCP[type]&&!vxInCPRange(ox,oy)){const c=vxHQ();if(c){ox=c.x;oy=c.y+c.r+(DEF[type].wall?24:14)}}
 const sp=hFindSpot(type,ox,oy);UI.place=type;UI.wb=null;if(UI.wo===undefined)UI.wo=0;
 if(sp){UI.px=sp[0];UI.py=sp[1];if(!inView({x:sp[0],y:sp[1]},-10))centerOn(sp[0],sp[1])}else{const c=DEF[type].wall?vxWallCell(ox,oy):[Math.round(ox),Math.round(oy)];UI.px=c[0];UI.py=c[1]}
 hPlaceCheck();sfx('ui')}

// ---------- mothership orders ----------
// LAUNCH: up to G.h.dsMax dropships in the air at once; the SHIP screen stays open so the next manifest can go right away
function hLaunch(px,py){const hs=G.h,mx=hs.dsMax||3,pick=px!==undefined;if(!hs.man.length){toast('THE MANIFEST IS EMPTY - BUY TROOPS FIRST',UIC.wa);sfx('err');return}
 if(vxDsActive()>=mx){toast('ALL '+mx+' DROPSHIPS ARE IN THE AIR',UIC.wa);sfx('err');return}
 if(hs.cd.drop>0){toast('DROPSHIP READY IN '+Math.ceil(hs.cd.drop)+'S',UIC.wa);sfx('err');return}
 const c=vxHQ(),lz=hs.lz;let lx,ly;if(pick){const w=vxDropWhy(px,py);if(w){toast(w,UIC.wa);sfx('err');return}lx=px;ly=py}
 else{if(G.h.rally){lx=G.h.rally.x;ly=G.h.rally.y}else if(c&&!c.dead){lx=c.x;ly=c.y+c.r+16}else if(lz){lx=lz.x;ly=lz.y}else{lx=WW/2;ly=60}const f=vxDropFix(lx,ly);lx=f[0];ly=f[1]}
 const n=vxDsActive()+1;if(!vxLaunch(lx,ly))return;UI.strike=0;sfx('drop');marker(lx,ly,1);ping(lx,ly);toast('DROPSHIP '+n+'/'+mx+' AWAY - TO '+(pick?'YOUR CHOSEN SPOT':G.h.rally?'THE RALLY POINT':c?'THE COMMAND POST':'THE LANDING ZONE'),UIC.cy)}
// pick a landing spot on the map (UI.strike 4): tap the ground, then LAND
function hPickDrop(){const hs=G.h;if(!hs.man.length){toast('THE MANIFEST IS EMPTY - BUY TROOPS FIRST',UIC.wa);sfx('err');return}
 SCR='';UI.strike=4;UI.place='';UI.menu='';UI.rally=0;const c=vxHQ(),p=G.h.rally?[G.h.rally.x,G.h.rally.y]:c?[c.x,c.y+c.r+16]:hs.lz?[hs.lz.x,hs.lz.y]:[s2wx(L.viewR/2),s2wy((L.viewT+L.viewB)/2)];
 UI.ax=Math.round(p[0]);UI.ay=Math.round(p[1]);UI.sok=vxDropWhy(UI.ax,UI.ay)?0:1;centerOn(UI.ax,UI.ay);sfx('ui');toast('TAP WHERE THE DROPSHIP SHOULD LAND',UIC.cy)}
// why the strike or the pod cannot go where it is aimed ('' = it can). Troops move, so the panel, the marker and FIRE all ask again
function hAimWhy(){const k=UI.strike===1?'strike':'pod',w=vxOrbWhy(k,UI.ax,UI.ay);return w||(k==='pod'&&!hCanBuild('turret',UI.ax,UI.ay,1)?'PODS NEED CLEAR GROUND OFF THE CREEP':'')}
// the strike or the pod is locked by the tech level (a strike still works on meteor rings and the seed nest)
function hOrbLock(k){return k==='strike'&&typeof pfRings==='function'&&pfRings()?'':vxOrbLv(k)}
function hOrb(k){const o=HORB[k],hs=G.h,lk=hOrbLock(k);if(lk){toast(o.nm+' '+lk+' (SHIP > TECH)',UIC.wa);sfx('err');return}
 if(hs.cd[k]>0){toast(o.nm+' RECHARGING '+Math.ceil(hs.cd[k])+'S',UIC.wa);sfx('err');return}
 if(hs.cr<o.cost){toast('NEED '+o.cost+' CREDITS',UIC.wa);sfx('err');return}
 if(k==='medevac'){const n=vxOrb('medevac')-1;toast('MEDEVAC: '+n+' TROOPS PATCHED UP',UIC.cy);sfx('level');SCR='';return}
 SCR='';UI.strike=k==='strike'?1:2;UI.place='';UI.menu='';UI.rally=0;UI.ax=Math.round(s2wx(L.viewR/2));UI.ay=Math.round(s2wy((L.viewT+L.viewB)/2));
 if(!vxOrbNear(UI.ax,UI.ay)){const p=hAimStart(UI.ax,UI.ay);if(p){UI.ax=p[0];UI.ay=p[1]}}UI.sok=hAimWhy()?0:1;sfx('ui')}
// the spot on the screen closest to x,y that one of your troops or buildings can see (null: none in view)
function hAimStart(x,y){let b=null,bs=1e9;for(const e of ENTS){if(e.dead||e.t!==1||e.sp||e.asc||e.hid||e.gone||e.y>UGB)continue;const s=fogSight(e);if(!(s>0))continue;const dx=x-e.x,dy=y-e.y,d=Math.sqrt(dx*dx+dy*dy)||1;if(d-s>=bs)continue;
  const px=Math.round(e.x+dx/d*s*.8),py=Math.round(e.y+dy/d*s*.8);if(px<s2wx(4)||px>s2wx(L.viewR-4)||py<s2wy(L.viewT+4)||py>s2wy(L.viewB-4))continue;bs=d-s;b=[px,py]}return b}
function hFire(){if(UI.strike===3){hPurge();return}if(UI.strike===4){hLaunch(UI.ax,UI.ay);return}const k=UI.strike===1?'strike':'pod',o=HORB[k],hs=G.h;
 const w=hAimWhy();if(w){toast(w,UIC.wa);sfx('err');return}
 if(hs.cr<o.cost||hs.cd[k]>0){toast('NEED '+o.cost+' CREDITS',UIC.wa);sfx('err');return}
 const x=UI.ax,y=UI.ay;UI.strike=0;vxOrb(k,x,y);sfx('beam')}
// ---------- clearing orders (player) ----------
function hClearUnits(){return SEL.filter(vxArmed)}
// CLEAR: aim the purge zone (starts at the group centre; tap the map to move it; PURGE confirms)
function hClearAim(){const us=hClearUnits(),c=centroid(us);if(!c){toast('SELECT ARMED TROOPS TO CLEAR WITH',UIC.wa);sfx('err');return}
 UI.strike=3;UI.place='';UI.menu='';UI.rally=0;UI.ax=Math.round(c[0]);UI.ay=Math.round(c[1]);UI.sok=vxZoneAt(UI.ax,UI.ay)||!vxClearWhy(UI.ax,UI.ay)?1:0;sfx('ui')}
function hPurge(){const us=hClearUnits(),x=UI.ax,y=UI.ay,ex=vxZoneAt(x,y);
 if(!us.length){toast('SELECT ARMED TROOPS TO CLEAR WITH',UIC.wa);sfx('err');return}
 if(ex&&ex.p>=1){toast('THIS GROUND IS ALREADY CLEAR',UIC.ac);sfx('err');return}
 const why=ex?'':vxClearWhy(x,y);if(why){toast(why,UIC.wa);sfx('err');return}
 const z=vxClearStart(us,x,y);if(!z){sfx('err');return}UI.strike=0;marker(z.x,z.y,0);sfx('cmd');
 toast(us.length<2?'PURGE CHARGES SET - IT TAKES 2 OR MORE TROOPS':'PURGE CHARGES SET - HOLD THE ZONE',us.length<2?UIC.wa:UIC.cy)}

// ---------- actions (returns true when handled) ----------
function hAct(a,arg,lng,tap2){const hs=G.h;
 switch(a){
 case'army':case'hsel':{const eng=a==='hsel'&&arg!=='army';if(tap2&&SEL.length){const c=centroid(SEL);if(c)centerOn(c[0],c[1]);return true}
  const l=ENTS.filter(e=>eng?(!e.dead&&e.type==='engineer'&&!e.sp&&!e.hid):isArmy(e));if(!l.length){toast(eng?'NO ENGINEERS - ORDER ONE FROM THE SHIP':'NO TROOPS - ORDER SOME FROM THE SHIP',UIC.wa);sfx('err');return true}selectOnly(l);sfx('sel');return true}
 case'hive':{const h=G.heart;if(h&&!h.dead)centerOn(h.x,h.y);sfx('ui');return true}
 case'hq':{const c=vxHQ(),z=hs.lz;if(c){const all=liveBlds('hq');let n=c;if(tap2&&all.length>1){const i=all.indexOf(UI.hqC);n=all[(i+1)%all.length]}UI.hqC=n;centerOn(n.x,n.y);selectOnly([n])}else if(z)centerOn(z.x,z.y);sfx('ui');return true}
 case'queen':return hAct('hq');
 case'hqueen':{const q=G.queen;if(q&&!q.dead)centerOn(q.x,q.y);else if(G.heart&&!G.heart.dead)centerOn(G.heart.x,G.heart.y);sfx('ui');return true}
 case'ship':SCR='ship';UI.hInfoU='';UI.shipTab=arg||UI.shipTab||'drop';UI.place='';UI.menu='';UI.strike=0;UI.rally=0;sfx('ui');return true;
 case'stab':UI.shipTab=arg;UI.sy=0;sfx('ui');return true;
 case'hbuy':{const u=arg,c=HCOST[u],need=HUTECH[u],ld=HLOAD[u]||1;if(lng){UI.hInfoU=u;sfx('ui');return true}if(UI.hInfoU)UI.hInfoU='';
  if(hs.tech<need){toast(HTECH[need-1].nm+' NEEDED',UIC.wa);sfx('err');return true}
  if(hLoad()+ld>6){toast('MANIFEST FULL - LAUNCH IT',UIC.wa);sfx('err');return true}
  if(hPop()+ld>hCap()){toast('TROOP LIMIT - BUILD OUTPOSTS OR RESEARCH TECH',UIC.wa);sfx('err');return true}
  if(hs.cr<c){toast('NEED '+c+' CREDITS',UIC.wa);sfx('err');return true}
  vxBuy(u);sfx('ui');return true}
 case'hrem':{const i=arg|0,u=hs.man[i];if(u){vxRefund(i,u);sfx('ui2')}return true}
 case'hlaunch':hLaunch();return true;
 case'hpick':hPickDrop();return true;
 case'hinfo':UI.hInfoU=arg||'';sfx('ui');return true;
 case'harm':{const l=hs.arm[arg];if(l>=3)return true;const c=HARM[arg].cost[l],w=vxArmWhy(arg);if(w){toast(w,UIC.wa);sfx('err');return true}if(hs.cr<c){toast('NEED '+c+' CREDITS',UIC.wa);sfx('err');return true}
  vxArmory(arg);toast(HARM[arg].nm+' '+ROMAN[l+1]+' INSTALLED',UIC.cy);sfx('evolve');return true}
 case'horb':hOrb(arg);return true;
 case'hfire':hFire();return true;
 case'htech':{const n=hs.tech;if(n>=HTECH.length)return true;const c=HTECH[n].cost;if(hs.cr<c){toast('NEED '+c+' CREDITS',UIC.wa);sfx('err');return true}
  vxTech();banner(HTECH[n].nm+' UNLOCKED',HTECH[n].ds,UIC.cy);sfx('level');return true}
 case'stim':{if(hs.tech<3){toast('STIM PACKS NEED TECH III',UIC.wa);sfx('err');return true}if(hs.cd.stim>0){sfx('err');return true}let n=0;
  n=vxStim(SEL);
  if(n){toast('STIM! '+n+' TROOPS FIGHT HARDER',UIC.dn);sfx('frenzy')}else{toast('SELECT INFANTRY TO STIM',UIC.wa);sfx('err')}return true}
 case'hrepair':{const en=SEL.filter(e=>!e.dead&&e.type==='engineer');if(!en.length)return true;const c=centroid(en);let b=null,bs=1e18;
  for(const o of ENTS)if(!o.dead&&o.t===1&&o.d.bld&&!o.sp&&(o.hp<o.mhp*.97||o.prog<1)){const s=dd(o.x,o.y,c[0],c[1]);if(s<bs){bs=s;b=o}}
  if(!b){toast('NOTHING NEEDS REPAIR',UIC.ac);return true}cmdHelpBuild(b);return true}
 case'bpick':hPick(arg);return true;
 case'vclear':hClearAim();return true;
 case'vgroup':{const c=centroid(hClearUnits());if(c){UI.ax=Math.round(c[0]);UI.ay=Math.round(c[1]);UI.sok=vxZoneAt(UI.ax,UI.ay)||!vxClearWhy(UI.ax,UI.ay)?1:0}sfx('ui');return true}
 case'wrot':if(UI.place&&DEF[UI.place].wall){UI.wo=UI.wo?0:1;UI.wb=null;hPlaceCheck();sfx('ui')}return true;
 case'bok':if(UI.place&&DEF[UI.place].wall){hLayWall();return true}if(UI.place&&hStartBuild(UI.place,UI.px,UI.py)){UI.place='';UI.menu=''}return true;
 case'retreat':{const c=vxHQ(),z=hs.lz;if(c||z){const keep=SEL.slice();if(c)cmdMove(c.x,c.y+c.r+14,'move');else cmdMove(z.x,z.y,'move');selectOnly(keep)}return true}
 case'build':{if(!SEL.some(e=>!e.dead&&e.type==='engineer')){const l=ENTS.filter(e=>!e.dead&&e.type==='engineer'&&!e.sp&&!e.hid);if(l.length)selectOnly(l)}UI.menu=UI.menu==='build'?'':'build';UI.place='';UI.strike=0;sfx('ui');return true}
 case'egg':case'scream':case'frenzy':case'evolve':case'larva':case'drone':case'call':case'morph':case'gather':return true}
 return false}

// ---------- HUD + command panel ----------
function hHUD(){const hs=G.h,y=L.top,bh=L.btnH;hudBar();const x0=3+SAFE.l,ty=y+3;let x=x0;
 ctx.fillStyle='#1a6f8a';ctx.fillRect(x+1,ty-1,4,7);ctx.fillRect(x,ty,6,5);ctx.fillStyle='#4fe3ff';ctx.fillRect(x+1,ty,4,5);ctx.fillStyle='#c9f8ff';ctx.fillRect(x+2,ty+1,1,3);x+=9;
 const cs=''+Math.floor(hs.cr);txt(cs,x,ty,'#4fe3ff');x+=tw(cs)+5;
 const p=hPop(),cp=hCap(),ps='POP '+p+'/'+cp;txt(ps,x,ty,p>=cp?UIC.wa:'#e8d7a8');x+=tw(ps)+5;const rx=hudRight(y,bh),cw=32,lim=rx-cw-3;{const ts='T'+ROMAN[hs.tech];if(x+tw(ts)<=lim)txt(ts,x,ty,UIC.ac)}
 // line 2: BOARD FUNDING countdown while it lasts, else the match clock; then the income per second
 const ws=hs.fundT>0?'FUNDING '+fmtT(hs.fundT):fmtT(G.stats.time),wc=hs.fundT>0?(hs.fundT<=20&&((NOW*3)|0)%2?UIC.wa:'#4fe3ff'):UIC.dim;txt(ws,x0,ty+8,wc);
 const is='+'+(Math.round(hIncome()*10)/10)+'/S';if(x0+tw(ws)+5+tw(is)<=lim)txt(is,x0+tw(ws)+5,ty+8,UIC.dim);
 button(rx-cw,y,cw,bh,'SHIP','ship',0,32,hs.man.length?hLoad()+'/6':'BUY','#c9f8ff');
 // status strip: mothership | hive heart | queen
 const m=G.ms,h=G.heart,q=G.queen,qy=L.hudB+3,qx=3+SAFE.l,hw=34,pw=hw*3+14;panel(qx,qy,pw,14,'rgba(6,12,22,.85)',UIC.bd);
 const cell=(cx,lb,col,f,hit,alt)=>{txt(lb,cx,qy+2,col);if(f===null){txt(alt,cx,qy+8,UIC.ac);return}txt(Math.ceil(f*100)+'',cx+hw,qy+2,UIC.dim,1,2);
  uiBar(cx,qy+9,hw,3,f,hit?'#fff':f>.25?col:(((NOW*4)|0)%2?'#ff3b4a':'#fff'),'#10131f',7)};
 let cx=qx+2;cell(cx,'MS','#4fe3ff',m&&!m.dead?m.hp/m.mhp:null,m&&m.fl>0,'-');
 cx+=hw+5;ctx.fillStyle='#1f2a44';ctx.fillRect(cx-3,qy+2,1,10);cell(cx,'HIVE','#ff8fd0',h&&!h.dead?h.hp/h.mhp:null,h&&h.fl>0,'ASH');
 cx+=hw+5;ctx.fillStyle='#1f2a44';ctx.fillRect(cx-3,qy+2,1,10);cell(cx,'QUEEN','#ffe14d',q&&!q.dead?q.hp/q.mhp:null,q&&q.fl>0,G.qT>0?'IN '+Math.ceil(G.qT)+'S':'DEAD');
 button(qx,qy,hw+5,14,'','hq',0,256);button(qx+hw+5,qy,hw+5,14,'','hive',0,256);button(qx+hw*2+10,qy,hw+4,14,'','hqueen',0,256);
 hZoneLabels();drawMinimap();drawZoomBtns()}
// progress labels over the clearing zones (screen space, under the HUD)
function hZoneLabels(){const Z=G.h.zones,z=ZM.z;if(!Z)return;for(const q of Z){if(q.p>=1)continue;const sx=(q.x-CAM.x)*z,sy=(q.y-CAM.y)*z-(q.r*z)-9;if(sx<10||sx>L.viewR-10||sy<L.viewT+18||sy>L.viewB-10)continue;
  const s=q.s===3?'CREEP!':q.s===2?'BROOD INSIDE':q.s===1?'PURGE '+Math.floor(q.p*100)+'%':'NEED 2 TROOPS',c=q.s===1?'#ffc23d':q.s===0?UIC.dim:UIC.dn,w=tw(s)+4;
  ctx.fillStyle='rgba(8,3,13,.75)';ctx.fillRect((sx-w/2)|0,(sy-1)|0,w,7);txt(s,sx,sy,c,1,1)}}
function orbT(k,lb){const o=HORB[k],hs=G.h,cd=hs.cd[k];if(hOrbLock(k))return[lb,'horb',k,1,'T '+ROMAN[o.lv],UIC.wa,0];return[lb,'horb',k,cd>0||hs.cr<o.cost?1:0,cd>0?Math.ceil(cd)+'S':o.cost+'',cd>0?UIC.dim:hs.cr>=o.cost?'#4fe3ff':UIC.dn,cd/o.cd]}
function stimT(){const hs=G.h,lock=hs.tech<3;return['STIM','stim',0,lock||hs.cd.stim>0?1:0,lock?'T III':hs.cd.stim>0?Math.ceil(hs.cd.stim)+'S':'READY',lock?UIC.wa:hs.cd.stim>0?UIC.dim:UIC.dn,hs.cd.stim/20]}
function hPanelLists(){const hs=G.h,ne=countType('engineer',1),r1=[['ARMY','army',0,0],['ENGNR','hsel','eng',ne?0:1,ne?'X'+ne:'',UIC.cy],['HQ','hq',0,0],['SHIP','ship',0,0,hs.man.length?hLoad()+'/6':'',UIC.cy],['RALLY','rally',0,UI.rally||G.h.rally?4:0]];
 let r2;const sk=selKind();
 if(UI.place&&DEF[UI.place].wall){const b=HBLD[UI.place],n=UI.wn|0,gate=UI.place==='gate';
  r2=[['PLACE','bok',0,UI.pok?32:1,gate?b.cost+' CR':n>1?n+'X'+b.cost+' CR':b.cost+' CR','#4fe3ff'],['ROTATE','wrot',0,0,UI.wo?'VERTICAL':'FLAT',UIC.dim],['CANCEL','bx',0,16]]}
 else if(UI.place)r2=[['PLACE','bok',0,UI.pok?32:1,HBLD[UI.place].cost+' CR','#4fe3ff'],['CANCEL','bx',0,16]];
 else if(UI.strike===4){const ok=UI.sok&&vxCanLaunch();r2=[['LAND','hfire',0,ok?32:1,hLoad()+' SEATS','#4fe3ff'],['CANCEL','bx',0,16]]}
 else if(UI.strike===3){const n=hClearUnits().length;r2=[['PURGE','hfire',0,UI.sok&&n?32:1,n+' TROOPS',n>=2?'#ffc23d':UIC.dn],['GROUP','vgroup',0,0,'CENTRE',UIC.dim],['CANCEL','bx',0,16]]}
 else if(UI.strike){const o=HORB[UI.strike===1?'strike':'pod'];UI.sok=hAimWhy()?0:1;r2=[['FIRE','hfire',0,UI.sok?32:1,o.cost+' CR','#4fe3ff'],['CANCEL','bx',0,16]]}
 else if(UI.rally)r2=[['REMOVE','rallyclr',0,G.h.rally?0:1,'RALLY',UIC.dim],['CANCEL','bx',0,16]];
 else if(UI.menu==='build'){r2=VXBLDS.map(t=>{const b=HBLD[t],lock=hs.tech<b.lv;return[b.lb,'bpick',t,lock||hs.cr<b.cost?1:0,lock?'T'+ROMAN[b.lv]:''+b.cost,lock?UIC.wa:hs.cr>=b.cost?'#4fe3ff':UIC.dn]});r2.push(['X','bx',0,16])}
 else if(sk==='eng')r2=[['BUILD','build',0,0],['REPAIR','hrepair',0,0],['STOP','stop',0,0],['HOME','retreat',0,0],['X','clear',0,16]];
 else if(sk==='army')r2=[['STOP','stop',0,0],['HOLD','hold',0,0],['HOME','retreat',0,0],stimT(),['PURGE','vclear',0,0,'GROUND','#ffc23d'],['X','clear',0,16]];
 else r2=[['BUILD','build',0,0],['TECH','ship','tech',0,'T'+ROMAN[hs.tech],UIC.ac]];
 return[r1,r2]}
// the info line while aiming / placing (drawPanel); null = the default line
function hInfo(){
 if(UI.strike===4){const w=vxDropWhy(UI.ax,UI.ay),cd=G.h.cd.drop,full=vxDsActive()>=(G.h.dsMax||3);return w?[w+' - PICK ANOTHER SPOT',UIC.wa]:full?['ALL DROPSHIPS ARE IN THE AIR - WAIT',UIC.wa]:cd>0?['DROPSHIP READY IN '+Math.ceil(cd)+'S',UIC.wa]:['GOOD SPOT - TAP LAND, OR TAP ANOTHER SPOT',UIC.cy]}
 if(UI.strike===3){const ex=vxZoneAt(UI.ax,UI.ay);if(ex&&ex.p>=1)return['THIS GROUND IS ALREADY CLEAR',UIC.ac];const w=ex?'':vxClearWhy(UI.ax,UI.ay);return w?[w,UIC.wa]:['TAP A SPOT, THEN PURGE: TROOPS HOLD IT CLEAR',UIC.cy]}
 if(UI.strike){const w=hAimWhy();return w?[w+(w==='TOO FAR FROM YOUR FORCES'?' - AIM NEAR YOUR TROOPS OR BUILDINGS':''),UIC.wa]:[UI.strike===1?'ORBITAL STRIKE: GOOD SPOT - TAP FIRE':'TURRET POD: GOOD SPOT - TAP FIRE',UIC.cy]}
 if(UI.place){const t=UI.place,d=DEF[t];if(UI.pwhy)return[d.nm+': '+UI.pwhy,UIC.wa];
  if(t==='fence'){const nb=UI.wcells?UI.wcells.length-(UI.wn|0):0;return[UI.wb?'FENCE LINE: '+(UI.wn|0)+' SEGMENTS'+(nb?', '+nb+' BLOCKED':''):'FENCE: TAP A CELL. DRAG FROM IT FOR A LINE',nb?UIC.wa:UIC.ac]}
  if(t==='gate')return['GATE: YOUR TROOPS PASS, THE BROOD IS BLOCKED',UIC.ac];
  if(t==='hq')return['COMMAND POST: GOOD SPOT - TAP PLACE',UIC.ac];
  return[d.nm+': GOOD SPOT - TAP PLACE',UIC.ac]}
 return null}

// ---------- the Command Post ----------
function hqRows(fr){const P=new Painter(22,18);
 P.ell(11,14.6,10.8,3,['s','t','T','t'],.08,7);
 for(let x=1;x<21;x+=3){P.px(x,16,'f');P.px(x+1,16,'s')}
 for(let y=7;y<15;y++)for(let x=4;x<18;x++)P.px(x,y,x===4?'t':x===17?'s':y>=13?'t':'T');
 for(let x=3;x<19;x++)P.px(x,6,'u');for(let x=5;x<17;x++)P.px(x,5,'W');P.px(4,5,'u');P.px(17,5,'T');
 for(const wx of[6,14]){P.px(wx,8,'C');P.px(wx+1,8,'k');P.px(wx,9,'c');P.px(wx+1,9,'C')}
 for(let x=5;x<17;x++)P.px(x,11,x%4<2?'C':'c');
 for(let y=12;y<15;y++){P.px(10,y,'s');P.px(11,y,'s')}P.px(10,9,'u');P.px(11,9,'u');P.px(10,10,'x');P.px(11,10,'x');
 for(const sb of[[1,13],[2,12],[3,13],[18,13],[19,12],[20,13]])P.px(sb[0],sb[1],'b');P.px(2,13,'B');P.px(19,13,'B');P.px(1,14,'b');P.px(20,14,'b');
 P.line(15,4,15,1,'T');P.px(15,0,fr?'x':'C');P.px(16,2,'t');
 P.ell(7,3,2.6,1.1,['t','T','u','W'],0);P.line(7,4,7,4,'t');P.px(7,2,fr?'C':'k');
 P.px(12,1,'C');P.px(13,1,'C');P.px(12,2,'k');P.px(13,2,'c');P.line(11,1,11,4,'u');
 return P.rows()}
function drawHQ(e,x,y,t,wh){if((e.lvl|0)>=2&&typeof bldDrawCP==='function'){bldDrawCP(e,x,y,t,wh);return}dS('hq',typeof hbFr==='function'?hbFr('hq',((t*2+e.id)|0)%2,t,e.id):((t*2+e.id)|0)%2,x,y,false,wh);
 if(((t*2)|0)%2){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.4;const g=glowSpr(3,'#4fe3ff'),gw=g.lw||g.width,gh=g.lh||g.height;dImg(g,rnd(x+4-gw/2),rnd(y-18-gh/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}}
// fences and gates (world draw; x,y = the cell centre in view coordinates)
function vxWallSpr(e){const v=e.wo===1;return e.d.gate?(v?(e.gop?'gate_ov':'gate_cv'):(e.gop?'gate_o':'gate_c')):(v?'fence_v':'fence_h')}
function vxDrawWall(e,x,y,t,wh){const nm=vxWallSpr(e),s=SPR[nm];if(!s)return;const fy=y+Math.ceil(s.h/2)-1;
 if(e.prog<1){if(typeof hbSite==='function'&&hbSite(e,nm,x,fy,t,wh))return;ctx.globalAlpha=.3+.5*e.prog;dS(nm,0,x,fy,false,wh);ctx.globalAlpha=1;if(((t*5+e.id)|0)%3===0){ctx.fillStyle='#4fe3ff';ctx.fillRect(rnd(x+rr(-3,3)),rnd(y+rr(-3,2)),1,1)}return}
 dS(nm,0,x,fy,false,wh);typeof hbDmg==='function'&&hbDmg(e,nm,x,fy,t)}

// ---------- world overlays: zones, command post radius, previews, lightning ----------
let vxScorch=null;
// a cached scorched-ground disc (rootmat burnt out), drawn under cleared zones
function vxScorchCv(){if(vxScorch)return vxScorch;const r=VXZR,w=r*2+1,c=mkCv(w,w),x=cx2d(c),R=mulberry32(77),C=['#0e090c','#160e12','#1f1418','#2a1c1c'];
 for(let y=0;y<w;y++)for(let i=0;i<w;i++){const dx=i-r,dy=y-r,d=Math.sqrt(dx*dx+dy*dy)/r+(hsh(i,y)-.5)*.12;if(d>1)continue;const n=hsh(i*3+1,y*7+5);
  x.globalAlpha=d>.86?.35:d>.7?.6:.78;x.fillStyle=n>.93?'#3a2a22':n>.75?C[3]:n>.4?C[2]:n>.15?C[1]:C[0];x.fillRect(i,y,1,1)}
 x.globalAlpha=1;for(let k=0;k<26;k++){const a=R()*TAU,d=R()*r*.85;x.fillStyle=R()<.5?'#5a3c1c':'#3e2a16';x.fillRect(Math.round(r+Math.cos(a)*d),Math.round(r+Math.sin(a)*d),1,1)}
 for(let k=0;k<7;k++){const a=R()*TAU,d=R()*r*.7;x.fillStyle='#4a2a14';x.fillRect(Math.round(r+Math.cos(a)*d),Math.round(r+Math.sin(a)*d),2,1)}
 return vxScorch=c}
// dotted circle in world view coordinates (step px apart), cheap enough for big radii
function vxDots(x,y,r,step,ph){const n=Math.max(12,Math.round(TAU*r/step)),hd=hdOn(),s=hd?.7:1;for(let i=0;i<n;i++){const a=i/n*TAU+(ph||0);const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;ctx.fillRect(hd?px-s/2:px|0,hd?py-s/2:py|0,s,s)}}
// under units: scorched zones, purge rings, command post build radius
function vxDrawGround(cx,cy){const Z=G.h&&G.h.zones;if(!Z)return;const sc=vxScorchCv(),hs=hdC(sc),placing=G.pt===1&&!!UI.place,t=NOW;
 const vt=fogView();for(const z of Z){const x=z.x-cx,y=z.y-cy,r=z.r;if(x<VX0-r-4||x>VX1+r+4||y<VY0-r-4||y>VY1+r+4)continue;if(vt===0&&!fogEx(0,z.x,z.y))continue;
  if(z.p>=1){ctx.globalAlpha=.85;ctx.drawImage(hs,Math.round(x-r),Math.round(y-r),sc.width,sc.height);ctx.globalAlpha=placing&&UI.place==='hq'?.9:.35;ctx.fillStyle=placing&&UI.place==='hq'?'#7cff4f':'#5a3c1c';vxDots(x,y,r,4,0);ctx.globalAlpha=1;continue}
  if(z.p>0){ctx.globalAlpha=.85*z.p;ctx.drawImage(hs,Math.round(x-r),Math.round(y-r),sc.width,sc.height);ctx.globalAlpha=1}
  const bad=z.s===2||z.s===3,n=Math.max(16,Math.round(TAU*r/3)),lit=Math.floor(n*z.p),fl=((t*8)|0)%2,hd=hdOn(),s=hd?.8:1;
  for(let i=0;i<n;i++){const a=-Math.PI/2+i/n*TAU,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;ctx.fillStyle=i<lit?(fl&&i%3===0?'#ffffff':'#ffe14d'):bad?(fl?'#ff3b4a':'#7a1a30'):z.s===1?(((i+(t*6|0))%4)?'#ff7a1a':'#a33a10'):'#5a3c1c';
   ctx.fillRect(hd?px-s/2:px|0,hd?py-s/2:py|0,s,s)}
  for(let k=0;k<6;k++){const a=k/6*TAU+.3,px=Math.round(x+Math.cos(a)*(r-3)),py=Math.round(y+Math.sin(a)*(r-3));ctx.fillStyle='#463452';ctx.fillRect(px-1,py-2,2,3);ctx.fillStyle=z.s===1&&((t*4+k)|0)%2?'#ff3b4a':'#7a1a30';ctx.fillRect(px-1,py-3,1,1)}}
 // command post build radius (FIELD LINK): faint, bright while placing a building that needs it or with a CP selected
 for(const e of ENTS){if(e.dead||e.type!=='hq'||e.prog<1||e.sp)continue;const x=e.x-cx,y=e.y-cy,R=vxCPR(e);if(x<VX0-R||x>VX1+R||y<VY0-R||y>VY1+R)continue;
  const hi=(placing&&VXNEEDCP[UI.place])||e.sel;ctx.globalAlpha=hi?.75:.22;ctx.fillStyle=hi?'#4fe3ff':'#1a6f8a';vxDots(x,y,R,hi?3:5,hi?t*.15:0);ctx.globalAlpha=1}
 if(placing&&UI.place==='hq'){const h=G.heart;if(h&&!h.dead){ctx.globalAlpha=.55;ctx.fillStyle='#ff3b4a';vxDots(h.x-cx,h.y-cy,VXCPHEART,6,0);ctx.globalAlpha=1}}
 if(typeof watchDrawGround==='function')watchDrawGround(cx,cy)}
// over units: lightning, the clear aim ring, the fence/gate placement preview
function vxDrawTop(cx,cy){const hd=hdOn();if(typeof bldDrawTop==='function')bldDrawTop(cx,cy);
 const vt=fogView();for(const b of VXB){if(b.t<=0||(vt===0&&!fogSees(0,b.x0,b.y0)&&!fogSees(0,b.x1,b.y1)))continue;const R=mulberry32(b.s+((NOW*30)|0)),n=4,dx=b.x1-b.x0,dy=b.y1-b.y0,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;let px=b.x0-cx,py=b.y0-cy;
  const a=Math.min(1,b.t/.22*1.5);ctx.globalAlpha=a*.8;ctx.globalCompositeOperation='lighter';const g=glowSpr(6,'#4fe3ff'),gw=g.lw||g.width,gh=g.lh||g.height;dImg(g,rnd(b.x1-cx-gw/2),rnd(b.y1-cy-gh/2));ctx.globalCompositeOperation='source-over';
  ctx.globalAlpha=a;for(let i=1;i<=n;i++){const f=i/n,j=i<n?(R()-.5)*Math.min(6,L*.3):0,qx=b.x0+dx*f+nx*j-cx,qy=b.y0+dy*f+ny*j-cy;ctx.fillStyle='#4fe3ff';lineDraw(px,py+1,qx,qy+1);lineDraw(px+1,py,qx+1,qy);ctx.fillStyle=i%2?'#ffffff':'#c9f8ff';lineDraw(px,py,qx,qy);px=qx;py=qy}
  ctx.globalAlpha=1}
 if(G.pt!==1)return;
 if(UI.strike===4){for(const h of ENTS)if(!h.dead&&h.t===0&&h.type==='heart'&&!h.sp){ctx.fillStyle='#ff3b4a';vxDots(h.x-cx,h.y-cy,VXDROPR,4,NOW*.2)}
  const x=UI.ax-cx,y=UI.ay-cy,ok=UI.sok,c1=ok?(((NOW*4)|0)%2?'#4fe3ff':'#c9f8ff'):'#ff3b4a';ctx.fillStyle=c1;circDraw(x,y,12,.6);circDraw(x,y,6+((NOW*6)|0)%3,.6);ctx.fillRect((x-4)|0,y|0,9,1);ctx.fillRect(x|0,(y-4)|0,1,9);
  txt(ok?'LAND HERE':'NO LANDING',x,y-16,c1,1,1,UIC.sh)}
 if(UI.strike===3){const x=UI.ax-cx,y=UI.ay-cy,ex=vxZoneAt(UI.ax,UI.ay),ok=UI.sok;ctx.fillStyle=ok?(((NOW*4)|0)%2?'#ffc23d':'#ffe14d'):'#ff3b4a';vxDots(ex?ex.x-cx:x,ex?ex.y-cy:y,VXZR,3,NOW*.3);ctx.fillRect((x-1)|0,y|0,3,1);ctx.fillRect(x|0,(y-1)|0,1,3);
  ctx.globalAlpha=.4;ctx.fillStyle=ok?'#ffc23d':'#ff3b4a';vxDots(x,y,VXZCREEP,5,0);ctx.globalAlpha=1}
 if(UI.place&&DEF[UI.place].wall&&UI.wcells){const g=UI.place==='gate';for(const c of UI.wcells){const x=c[0]-cx,y=c[1]-cy,ok=!c[3],nm=g?(c[2]?'gate_cv':'gate_c'):(c[2]?'fence_v':'fence_h'),s=SPR[nm];
   ctx.globalAlpha=.5+.2*Math.sin(NOW*6);if(s)dS(nm,0,x,y+Math.ceil(s.h/2)-1,false);ctx.globalAlpha=.8;ctx.fillStyle=ok?'#7cff4f':'#ff3b4a';rectO2(x-4,y-4,8,8);ctx.globalAlpha=1}
  if(UI.place==='fence'&&!UI.wb){const x=UI.px-cx,y=UI.py-cy;ctx.fillStyle=((NOW*3)|0)%2?'#ffe14d':'#ffffff';ctx.fillRect(Math.round(x+5),Math.round(y-1),2,2);ctx.fillRect(Math.round(x-6),Math.round(y-1),2,2)}}}
function rectO2(x,y,w,h){if(hdOn()){ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=Math.max(.4,1/ZM.z);ctx.strokeRect(x+.5,y+.5,w-1,h-1);return}rectO(Math.round(x),Math.round(y),w,h,ctx.fillStyle)}
// minimap marks: cleared zones (brown ring), zones being purged (blinking orange)
function vxMini(x,y,M){const Z=G.h&&G.h.zones;if(!Z)return;const bl=((NOW*3)|0)%2;for(const z of Z){if(z.p<1&&bl)continue;ctx.fillStyle=z.p>=1?'#a0703a':'#ffc23d';circDraw(x+z.x/M,y+z.y/M,Math.max(1.5,z.r/M),1)}}

// ---------- the mothership screen ----------
function scrShip(){dimBg(.95,'#03040c');const hs=G.h,tab=UI.shipTab||'drop',land=L.land&&W-SAFE.l-SAFE.r>=300;
 for(let i=0;i<70;i++){const sx=((i*97.31+NOW*(3+(i%4)*4))%(W+4))-2,sy=(i*57.17+i*i*.31)%H;ctx.fillStyle=i%9===0?'#4fe3ff':i%4===0?'#c9f8ff':'#3a4466';ctx.fillRect(sx|0,sy|0,1,1)}
 let lx,lw,rx,rw;if(land){const aw=W-SAFE.l-SAFE.r-14;lw=Math.min(170,Math.floor((aw-10)*.45));rw=Math.min(210,aw-lw-10);lx=SAFE.l+7+((aw-lw-rw-10)>>1);rx=lx+lw+10}else{lx=rx=mX();lw=rw=mW()}
 const mb=(x,w,y,lb,a,g,fl,sub,sc2)=>{button(x,y,w,bH(),lb,a,g,fl,sub,sc2);return y+bH()+5},lc=lx+(lw>>1),rc=rx+(rw>>1);
 let y=L.top+6;let vh=clamp(Math.round(lw*.42),48,land?78:84);
 if(land){const st0=Math.floor(hs.cr)+' CREDITS - POP '+hPop()+'/'+hCap()+' - TECH '+ROMAN[hs.tech],need=33+(tw(st0)>lw?8:0)+(tab==='drop'?9+Math.floor((lw-15)/6)+5+9+bH()+5:0)+17+bH()+4;vh=clamp(Math.min(vh,H-SAFE.b-y-need),36,78)}drawSpaceView(lx,y,lw,vh);rectO(lx-1,y-1,lw+2,vh+2,UIC.bd2);
 y+=vh+7;txt('MOTHERSHIP VANGUARD',lc,y,'#4fe3ff',1,1,UIC.sh);y+=8;
 const st=Math.floor(hs.cr)+' CREDITS - POP '+hPop()+'/'+hCap()+' - TECH '+ROMAN[hs.tech];
 if(tw(st)<=lw)txt(st,lc,y,UIC.tx,1,1);else{txt(Math.floor(hs.cr)+' CREDITS',lc,y,UIC.tx,1,1);y+=8;txt('POP '+hPop()+'/'+hCap()+' - TECH '+ROMAN[hs.tech],lc,y,UIC.tx,1,1)}y+=10;
 let ry=land?L.top+6:y;
 const tabs=[['DROP','drop'],['ARMORY','arm'],['ORBIT','orb'],['TECH','tech'],['FLEET','fleet']],nt=tabs.length,tb=Math.floor((rw-3*(nt-1))/nt);
 tabs.forEach((t,i)=>button(rx+i*(tb+3),ry,i===nt-1?rw-i*(tb+3):tb,L.btnH,t[0],'stab',t[1],tab===t[1]?4:0));ry+=L.btnH+6;
 const note=(m)=>{const l=wrap(m,rw);l.forEach((s2,i)=>txt(s2,rc,ry+i*7,UIC.dim,1,1));ry+=l.length*7+6};
 if(tab==='drop'){const bw=(rw-3)>>1,bh2=land?bH():bH()+2,nr=Math.ceil(HUNITS.length/2);
  HUNITS.forEach((u,i)=>{const c=i%2,r=(i/2)|0,lock=hs.tech<HUTECH[u],ok=!lock&&hs.cr>=HCOST[u],last=i===HUNITS.length-1&&c===0;
   const bw2=last?rw:bw;let sub=lock?'TECH '+ROMAN[HUTECH[u]]:HCOST[u]+' CR - '+HROLE[u][0];if(tw(sub)>bw2-4)sub=lock?'TECH '+ROMAN[HUTECH[u]]:HCOST[u]+' CR';
   button(rx+c*(bw+3),ry+r*(bh2+3),bw2,bh2,DEF[u].nm,'hbuy',u,(ok?0:1)|8,sub,lock?UIC.wa:ok?'#4fe3ff':UIC.dn)});
  ry+=nr*(bh2+3)+3;let my2=land?y:ry;
  txt('MANIFEST '+hLoad()+'/6',lx,my2,UIC.dim);txt(hs.man.length?'TAP A SEAT TO REFUND':'HOLD A TROOP FOR INFO',lx+lw,my2,UIC.dk,1,2);my2+=9;
  const sb=Math.floor((lw-15)/6);for(let i=0;i<6;i++){const u=hs.man[i],bx=lx+i*(sb+3);if(u){button(bx,my2,sb,sb,'','hrem',i,0);const sp=SPR[u].f[0],k=Math.max(1,Math.min(3,Math.floor((sb-2)/Math.max(sp.width,sp.height))));ctx.drawImage(sp,bx+((sb-sp.width*k)>>1),my2+((sb-sp.height*k)>>1),sp.width*k,sp.height*k)}else{ctx.fillStyle='#0c0f1c';ctx.fillRect(bx,my2,sb,sb);rectO(bx,my2,sb,sb,'#1f2a44')}}
  my2+=sb+5;const cd=hs.cd.drop,na=vxDsActive(),mx=hs.dsMax||3,full=na>=mx;
  txt('DROPSHIPS '+na+'/'+mx+' IN THE AIR',lx,my2,full?UIC.wa:UIC.dim);for(let i=0;i<mx;i++){const px=lx+lw-(mx-i)*9;ctx.fillStyle=i<na?(full?UIC.wa:'#4fe3ff'):'#1f2a44';ctx.fillRect(px,my2,7,5)}my2+=9;
  {const rdy=hs.man.length&&cd<=0&&!full,lw1=Math.round(lw*.56),lw2=lw-lw1-3;
   button(lx,my2,lw1,bH(),'LAUNCH','hlaunch',0,rdy?32:1,full?'WAIT FOR A DROPSHIP':cd>0?'NEXT IN '+Math.ceil(cd)+'S':G.h.rally?'TO RALLY POINT':vxHQ()?'TO COMMAND POST':'TO LANDING ZONE',full||cd>0?UIC.wa:UIC.dim);
   button(lx+lw1+3,my2,lw2,bH(),'PICK SPOT','hpick',0,hs.man.length?0:1,'TAP THE MAP','#4fe3ff');my2+=bH()+5}
  if(land)y=my2;else ry=my2}
 else if(tab==='arm'){for(const k in HARM){const a=HARM[k],l=hs.arm[k],mx2=l>=3,c=mx2?0:a.cost[l],lk=mx2?'':vxArmWhy(k);
   ry=mb(rx,rw,ry,mx2?a.nm+' III':a.nm+' '+(l?ROMAN[l]+' > ':'')+ROMAN[l+1],'harm',k,mx2?4:!lk&&hs.cr>=c?0:1,mx2?'FULLY UPGRADED':lk||a.ds+' - '+c+' CR',mx2?UIC.ac:lk?UIC.wa:hs.cr>=c?'#4fe3ff':UIC.dn)}
  note('UPGRADES REACH EVERY TROOP, EVEN THOSE ALREADY FIGHTING. LEVEL II NEEDS SHIP LEVEL II, LEVEL III NEEDS III.')}
 else if(tab==='orb'){for(const k in HORB){const o=HORB[k],cd=hs.cd[k],lk=hOrbLock(k),ok=!lk&&cd<=0&&hs.cr>=o.cost;
   ry=mb(rx,rw,ry,o.nm,'horb',k,ok?0:1,lk?lk+' - '+o.ds:cd>0?'RECHARGING '+Math.ceil(cd)+'S':o.ds+' - '+o.cost+' CR',lk||cd>0?UIC.wa:ok?'#4fe3ff':UIC.dn)}
  note(hs.tech>=4?'HEAVY STRIKES ARMED: WIDER AND DEADLIER. AIM STRIKE AND POD NEAR YOUR TROOPS OR BUILDINGS.':'AIM STRIKE AND POD NEAR YOUR TROOPS OR BUILDINGS. TECH IV ARMS HEAVY STRIKES.')}
 else if(tab==='tech'){for(let i=0;i<HTECH.length;i++){const T=HTECH[i],have=hs.tech>i,next=hs.tech===i;
   if(have){panel(rx,ry,rw,bH(),'#0c1a14',UIC.ac);txt(T.nm+' - ONLINE',rx+5,ry+4,UIC.ac);txt(T.ds,rx+5,ry+12,UIC.dim);ry+=bH()+5}
   else ry=mb(rx,rw,ry,'RESEARCH '+T.nm,next?'htech':'none',0,next?(hs.cr>=T.cost?32:0):1,T.ds+' - '+T.cost+' CR',next?(hs.cr>=T.cost?'#d4ff9a':UIC.dn):UIC.dk)}
  note('HIGHER TECH ALSO RAISES INCOME AND TROOP LIMIT')}
 else ry=spFleetTab(rx,ry,rw);// FLEET: warhawks (the space module draws the tab and returns the y below it)
 if(!land)y=ry;const lt=UI.lt;if(lt&&NOW-lt.t<2.5)tip2(lt.s,lc,y,lw-4,lt.c);y+=17;
 y=mb(lx,lw,y,'BACK TO BATTLE','back',0,32);if(land&&ry>y)UI.mY=Math.max(UI.mY||0,ry);hTroopCard()}
// hold a troop button on the SHIP screen: a card with what it does, its numbers, BUY and CLOSE (tap outside closes too)
function hTroopCard(){const u=UI.hInfoU;if(!u||!DEF[u]||(UI.shipTab||'drop')!=='drop')return;const d=DEF[u],hs=G.h,r=HROLE[u]||['',''],lock=hs.tech<HUTECH[u];
 button(0,0,W,H,'','hinfo','',256);dimBg(.55);
 const w=Math.min(W-SAFE.l-SAFE.r-16,230),x=((W-w)>>1)+((SAFE.l-SAFE.r)>>1),dl=wrap(kbFmt(r[1]),w-12),st=[['HEALTH',''+d.hp]];
 if(d.heal)st.push(['HEALS',d.heal+' EVERY '+d.cd+'S']);else if(d.dmg)st.push(['DAMAGE',d.dmg+' EVERY '+d.cd+'S'+(d.chain?' - CHAINS':d.spl?' - SPLASH':d.flame?' - BURNS':'')]);
 if(d.rng)st.push(['RANGE',''+d.rng]);st.push(['SPEED',''+d.spd]);if(d.ar)st.push(['ARMOR',''+d.ar]);
 const tags=[d.cap&&d.noatk?'NO GUN':d.air||d.fly?'HITS FLYERS':'GROUND ONLY',d.fly?'FLIES':'',d.vsBig?'BONUS VS BIG':'',d.cap?'CARRIES '+d.cap:'',HLOAD[u]?HLOAD[u]+' SEATS':'1 SEAT'].filter(Boolean).join(' - ');
 const sp=SPR[u],f=sp?sp.f[0]:null,k=f?Math.max(2,Math.min(4,Math.floor(28/Math.max(f.width,f.height)))):1,ih=f?f.height*k:0,h=Math.max(ih,24)+10+st.length*7+12+dl.length*7+bH()+16,y=Math.max(L.top+4,(H-h)>>1);
 panel(x,y,w,h,'#0c1020','#4fe3ff');let yy=y+6;if(f)ctx.drawImage(f,x+8,yy+((Math.max(ih,24)-ih)>>1),f.width*k,f.height*k);
 const tx=x+8+(f?f.width*k+8:0);txt(d.nm,tx,yy+2,'#4fe3ff',tw(d.nm,2)<=x+w-tx-4?2:1);txt(r[0],tx,yy+15,UIC.wa);txt(lock?'NEEDS '+HTECH[HUTECH[u]-1].nm:HCOST[u]+' CREDITS',tx,yy+23,lock?UIC.wa:UIC.tx);
 yy+=Math.max(ih,24)+8;for(const[l,v]of st){txt(l,x+8,yy,UIC.dim);txt(v,x+w-8,yy,UIC.tx,1,2);yy+=7}yy+=2;txt(tags,x+(w>>1),yy,UIC.cy,1,1);yy+=10;
 dl.forEach((l,i)=>txt(l,x+6,yy+i*7,UIC.tx));yy+=dl.length*7+6;const hw=(w-15)>>1;
 button(x+6,yy,hw,bH(),'BUY','hbuy',u,lock||hs.cr<HCOST[u]?1:32,lock?'LOCKED':HCOST[u]+' CR',lock?UIC.wa:'#4fe3ff');button(x+9+hw,yy,w-15-hw,bH(),'CLOSE','hinfo','',0)}

// ---------- VERTX autoplay test bot (test/hbalance.js; G.bot=1 while the player side is VERTX) ----------
// Plays VERTX only through the API above, exactly like a player: clears ground with troops, builds command posts on it,
// fences + a gate on the side facing the hive, turrets/outposts inside the CP radius, buys a mixed army with arc troopers,
// sends several dropships at once, expands to more command posts by far fungus, defends, then pushes the heart and the
// queen. State: botMem.
const HBOT_BUY=['marine','marine','arc','arc','flamer','sniper','medic','mech','gunship','raider'];
function hBot(dt){if(!G.vxOn)return;const B=botMem('v',{t:0,c:0,push:0,z:null,dsPk:0,surge:0,sT:0,s1:0,launches:0,wall:{},py:{}});B.t-=dt;if(B.t>0)return;B.t=.5;B.c++;
 const hs=G.h,hq=vxHQ(),lz=hs.lz||{x:WW/2,y:40},base=hq||lz,bx=base.x,by=base.y+(hq?hq.r+14:0),heart=G.heart&&!G.heart.dead?G.heart:null,now=G.stats.time;
 const army=ENTS.filter(vxArmed),eng=ENTS.filter(e=>!e.dead&&e.type==='engineer'&&!e.sp),medics=ENTS.filter(e=>!e.dead&&e.type==='medic'&&!e.sp);
 let sup=0;for(const e of army)sup+=HLOAD[e.type]||1;
 const cps=ENTS.filter(e=>!e.dead&&e.type==='hq'&&!e.sp),ncp=cps.length,act=B.z&&hs.zones.find(z=>z.p<1&&dd(z.x,z.y,B.z[0],B.z[1])<9)||null;
 const free=hs.zones.find(z=>z.p>=1&&!cps.some(c=>dd(c.x,c.y,z.x,z.y)<z.r*z.r));
 const unwalled=cps.find(c=>c.prog>=1&&!B.wall[c.id]);
 // 1. what to save for, in order: a command post on cleared ground, a fence line for a finished CP, the next ship level
 let res=0;if(free)res=HBLD.hq.cost;else if(unwalled&&heart)res=9*HBLD.fence.cost+HBLD.gate.cost;else if(ncp&&hs.tech<HTECH.length&&now>150*hs.tech)res=HTECH[hs.tech].cost;
 if(sup<8)res=0;// too few troops: troops first
 if(hs.tech<HTECH.length&&hs.cr>=HTECH[hs.tech].cost+(res&&res!==HTECH[hs.tech].cost?res:0)&&(ncp||hs.tech<2)&&now>150*(hs.tech-1)+60)vxTech();
 for(const k of['wpn','arm','med'])if(!vxArmWhy(k)&&hs.cr>=HARM[k].cost[hs.arm[k]]+160+res){vxArmory(k);break}
 // 2. troops: 2-3 engineers and a mixed army. Every ~2 min the bot saves up a SURGE and then sends dropships back to
 //    back (2 s apart) until every bay (G.h.dsMax, +1 per EXTRA BAYS perk) is in the air.
 if(!B.surge&&now-B.sT>120&&sup>=8){B.surge=1;B.s1=now}
 if(B.surge===1&&hs.cr>=85*(hs.dsMax||3))B.surge=2;else if(B.surge===1&&now-B.s1>60){B.surge=0;B.sT=now}
 const full=vxDsActive()>=(hs.dsMax||3);
 if(B.surge===2&&(full||hs.cr<30)){B.surge=0;B.sT=now}
 let nEng=eng.length;for(const e of ENTS)if(!e.dead&&e.type==='dropship'&&e.cargo)for(const c of e.cargo)if(c==='engineer')nEng++;for(const u of hs.man)if(u==='engineer')nEng++;
 if(nEng<(sup<4&&!ncp?1:2+(ncp>1?1:0))&&hs.cr>=HCOST.engineer+res*.5)vxBuy('engineer');
 if(B.surge!==1||sup<8)for(let k=0;k<4;k++){if(B.surge===2&&hLoad()>=3)break;const u=pick(HBOT_BUY);if(hs.tech>=HUTECH[u]&&hs.cr>=HCOST[u]+(B.surge===2?0:40+res))vxBuy(u)}
 // surges land at the front: the command post nearest the hive (longer flights, so the bays really fill up)
 let fx=bx,fy=by;if(B.surge===2&&heart&&cps.length){let fc=null,fs=1e18;for(const c of cps){const s2=dd(c.x,c.y,heart.x,heart.y);if(s2<fs){fs=s2;fc=c}}fx=fc.x;fy=fc.y+fc.r+14}
 // no trickle: a short manifest only goes when credits are nearly gone and it holds at least 2 seats (or the only engineer)
 const lone=!eng.length&&hs.man.indexOf('engineer')>=0;
 if(hs.man.length&&(hLoad()>=(B.surge===2?3:4)||(hs.cr<25&&hLoad()>=2)||lone)&&vxLaunch(...vxDropFix(fx,fy)))B.launches++;
 B.dsPk=Math.max(B.dsPk,vxDsActive());
 // 3. command posts: clear a zone (first at the landing zone, then by far fungus away from the hive), then build the CP
 const want=Math.min(4,1+(now>240?1:0)+(now>600?1:0)+(now>960?1:0));
 if(!act&&!free&&ncp<want&&army.length>=2){let sp=null;
  if(!ncp)sp=vxFindZoneSpot(lz.x,lz.y);
  else{let bf=null,bs=1e18;for(const f of MAP.fields){if(heart&&dd(f.x,f.y,heart.x,heart.y)<240*240)continue;if(cps.some(c=>dd(c.x,c.y,f.x,f.y)<130*130))continue;const s=dd(f.x,f.y,bx,by);if(s<bs){bs=s;bf=f}}
   if(bf){const dx=bx-bf.x,dy=by-bf.y,dl=Math.hypot(dx,dy)||1;sp=vxFindZoneSpot(bf.x+dx/dl*34,bf.y+dy/dl*34)}}
  if(sp){const sq=army.slice().sort((a,b)=>dd(a.x,a.y,sp[0],sp[1])-dd(b.x,b.y,sp[0],sp[1])).slice(0,ncp?6:army.length),z=vxClearStart(sq,sp[0],sp[1]);if(z)B.z=[z.x,z.y]}}
 if(act&&act.n<2&&B.c%4===0){const sq=army.slice().sort((a,b)=>dd(a.x,a.y,act.x,act.y)-dd(b.x,b.y,act.x,act.y)).slice(0,Math.max(4,ncp?6:army.length));vxClearStart(sq,act.x,act.y)}
 const busy=e=>e.site&&!e.site.dead&&e.site.prog<1,idle=eng.filter(e=>!busy(e));
 if(free&&hs.cr>=HBLD.hq.cost&&idle.length){const sp=hFindSpot('hq',free.x,free.y);if(sp)vxBuildAt('hq',sp[0],sp[1],[hBotNear(idle,sp[0],sp[1])])}
 // 4. defences around finished command posts: a fence line with a gate facing the hive, then turrets / outposts / a pylon
 if(idle.length)for(const c of cps){if(c.prog<1)continue;
  if(!B.wall[c.id]&&heart){if(hs.cr>=9*HBLD.fence.cost+HBLD.gate.cost){B.wall[c.id]=1;hBotWall(c,heart,idle)}break}
  const nt=ENTS.filter(o=>!o.dead&&o.type==='turret'&&dd(o.x,o.y,c.x,c.y)<vxCPR(c)*vxCPR(c)).length,no=countType('outpost',1);let t=null;
  if(hs.tech>=2&&no<Math.min(3,ncp+1)&&hs.cr>=HBLD.outpost.cost+60+res)t='outpost';else if(nt<2&&hs.cr>=HBLD.turret.cost+50+res)t='turret';else if(hs.tech>=3&&nt>=2&&!B.py[c.id]&&hs.cr>=HBLD.pylon.cost+150+res){t='pylon';B.py[c.id]=1}
  if(t){const a=heart?Math.atan2(heart.y-c.y,heart.x-c.x)+rr(-.9,.9):Math.random()*TAU,d=t==='outpost'?rr(24,40):rr(22,34),sp=hFindSpot(t,c.x+Math.cos(a)*d,c.y+Math.sin(a)*d);
   if(sp){vxBuildAt(t,sp[0],sp[1],[hBotNear(idle,sp[0],sp[1])]);break}}}
 // repair damaged buildings
 if(idle.length&&B.c%6===0){let b=null,bs=1e18;for(const o of ENTS)if(!o.dead&&o.t===1&&o.d.bld&&!o.sp&&o.prog>=1&&o.hp<o.mhp*.7){const s=o.type==='hq'?0:dd(o.x,o.y,idle[0].x,idle[0].y);if(s<bs){bs=s;b=o}}if(b){const keep=SEL.slice();selectOnly([idle[0]]);cmdHelpBuild(b);selectOnly(keep)}}
 // 5. the army: defend command posts and the clearing zone, else clear, else gather; push when strong
 if(B.c%3===0){const tgt=objective(),all=army.concat(medics);let thr=null,ts=1e18;
  const spots=cps.map(c=>[c.x,c.y]);if(act)spots.push([act.x,act.y]);if(!spots.length)spots.push([bx,by]);
  for(const o of ENTS){if(o.dead||o.t!==0||o.d.bld||o.sp||o.hid)continue;for(const s of spots){const s2=dd(o.x,o.y,s[0],s[1]);if(s2<110*110&&s2<ts){ts=s2;thr=o}}}
  if(sup>=16+hs.tech*4)B.push=1;else if(sup<7)B.push=0;
  if(thr)aiMove(all,thr.x,thr.y);
  else if(B.push&&tgt&&!act)aiMove(all,tgt.x,tgt.y);
  else if(act)aiMove(all.filter(e=>dd(e.x,e.y,act.x,act.y)>(act.r-10)*(act.r-10)),act.x,act.y);
  else aiMove(all.filter(e=>dd(e.x,e.y,bx,by+16)>50*50),bx,by+16)}
 // 6. orbital support
 if(hs.cd.medevac<=0&&hs.cr>=HORB.medevac.cost+20&&army.filter(e=>e.hp<e.mhp*.5).length>=5)vxOrb('medevac');
 const h=objective();if(hs.cd.strike<=0&&hs.cr>=HORB.strike.cost+40&&h)vxOrb('strike',h.x,h.y);
 if(hs.cd.stim<=0&&hs.tech>=3&&B.push&&h&&army.filter(e=>dd(e.x,e.y,h.x,h.y)<60*60).length>=6)vxStim(army.filter(e=>dd(e.x,e.y,h.x,h.y)<70*70))}
function hBotNear(l,x,y){let b=l[0],bs=1e18;for(const e of l){const s=dd(e.x,e.y,x,y);if(s<bs){bs=s;b=e}}return b}
// a 9-cell fence line 46 px from the command post toward the hive, with a gate in the middle cell
function hBotWall(c,h,eng){const dx=h.x-c.x,dy=h.y-c.y,dl=Math.hypot(dx,dy)||1,ux=dx/dl,uy=dy/dl,mx=c.x+ux*46,my=c.y+uy*46,hz=Math.abs(uy)>=Math.abs(ux),px=hz?PG:0,py=hz?0:PG;
 const m=vxWallCell(mx,my);vxLayFence(m[0]-px*4,m[1]-py*4,m[0]-px,m[1]-py,eng,hz?0:1);vxLayFence(m[0]+px,m[1]+py,m[0]+px*4,m[1]+py*4,eng,hz?0:1);
 vxBuildAt('gate',m[0],m[1],[hBotNear(eng,m[0],m[1])],hz?0:1)}
