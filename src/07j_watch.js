// ===================== 07j_watch: WATCH TOWERS, FORWARD OUTPOSTS, THE JEEP, FREE BLISTER SKITTERS (owned by the watch agent) =====================
// VERTX get the WATCH TOWER (a sniper nest with a sweeping searchlight; MK II holds a small build ring), FORWARD OUTPOSTS
// (campaign perk 'fwdop': an outpost may go up on any cleared ground) and the JEEP (a fast hover transport for 6 infantry;
// MK II adds a robot turret). Skitters that burst from a hive blister take no supply but wither after WTC.bl.wither s.
// Every rule is side-based and the same for the player and the AIs: the buttons, keys and controller call the API below.
//
// ---------------- WATCH API (also for the AIs) ----------------
//   watchWhy(x,y)->''|reason      can VERTX place a watch tower at x,y (= vxPlaceWhy('watch',x,y): cleared ground, outside
//                                 every command post ring, WTC.tw.minD from other towers, WTC.tw.heart from the heart, terrain)
//   watchCanPlace(x,y)->bool      watchWhy(x,y)===''
//   watchSpots(n)->[[x,y],...]    up to n good tower spots, at most one per cleared zone (nearest the known heart first)
//   watchBuild(x,y,eng)->site|null  pays and starts a tower (eng: a list of engineers, default the nearest free one)
//   watchUpWhy(e)->''|reason      watchUp(e)->bool   WATCH TOWER MK II (WTC.tw2; at most max, +1 with the perk 'watch')
//   watchRing(x,y)->tower|null    the finished MK II tower whose build ring holds x,y   watchSlots(t)->free building slots
//   fwdOK(x,y)->bool              the perk 'fwdop' lets an outpost go up here: cleared ground outside every command post ring
//   jeepLoad(jeep,units)->n       units walk to the jeep and get in (jeep null: the nearest own jeep with room); n = sent
//   jeepCall(jeep)->n             the nearest free infantry within WTC.board.near px get in
//   jeepUnload(jeep)->n           the passengers step out one by one (WTC.board.ul s apart); the jeep stops
//   jeepPass(jeep)->[units]       its passengers      jeepFree(jeep)->seats left (troops on the way count)
//   jeepUpWhy(e)->''|reason       jeepUp(e)->bool   JEEP MK II (WTC.jeep2: inside a finished command post ring, ship level IV)
//   watchFreeSkitter(e)           a blister skitter: takes no supply (e.free) and withers in WTC.bl.wither s (e.wth)
// Passengers stay entities (hidden: e.hid=1, e.hidT>1e8, e.jp = the jeep) so they keep counting in the troop limit. The
// jeep dying throws them out with WTC.board.ej of their health lost.
// Hooks called by shared code: watchTick(dt) (07b vxUpdate), watchRuleWhy(type,x,y) (07b vxRuleWhy), watchRing (07b vxWallWhy),
//   watchPickSpot (07b hPick), watchDrawGround (07b vxDrawGround), watchFog(V,now) (07f fogUpd), watchDrawEnt (10_render
//   drawEnt for DEF.wdraw types and withering skitters), watchDrawWorld (10_render, after the fog), watchPanel (09_ui
//   drawPanel), watchSelInfo (09_ui selSummary), watchTapOwn (09_ui tapWorld / rightClick), watchPadY (09b_pad LT+Y),
//   watchFreeSkitter (07g terBurst). supUsed (05_ents) skips e.free.
// Save data (entity fields): wlv (MK II), wbu/wbuM (tower refit), gcd (garrison cooldowns), jp (a passenger's jeep), jb/jbx/jby
//   (boarding), ul/ulT/ulk (unloading), jbu/jbuM (jeep refit), ta (turret angle), free, wth, spot.
const WTC={
 tw:{cost:260,bt:19,lv:4,hp:900,ar:2,r:6,sight:90,dnaV:40,// WATCH TOWER: build time bt x PACE (about 30 s), ship level IV
  gar:2,rng:150,heart:200,minD:120,// garrison snipers (no troop limit) and their range; no closer than this to the heart / another tower
  beam:200,bw:25,turn:6,spot:3},// SEARCHLIGHT: length, width (degrees), one turn (s), SPOTTED time (s)
 tw2:{cost:180,t:20,hm:1.25,gar:4,ring:60,slots:2,max:3},// MK II: 4 snipers, +25% health, a build ring for 2 buildings (fences, gates free)
 jeep:{cost:140,seats:2,lv:3,hp:220,ar:2,spd:40,r:5,sight:58,cap:6,dnaV:6},// JEEP: 2 manifest seats and troop limit, carries cap infantry
 jeep2:{cost:110,t:15,lv:4,hm:1.2,dmg:6,cd:.45,rng:55},// JEEP MK II: a robot turret that fires on the move (ground and air)
 board:{r:6,near:70,ul:.1,ej:.3,find:160},// boarding reach, LOAD call radius, unload spacing (s), eject damage (of max health), jeep search radius
 bl:{wither:75,fade:10}};// blister skitters: free of supply, wither after this many s (fading out over the last fade s)

// ---------------- the tables the rest of the game reads ----------------
DEF.watch={t:1,nm:'WATCH TOWER',bld:1,barY:32,hp:WTC.tw.hp,ar:WTC.tw.ar,r:WTC.tw.r,sight:WTC.tw.sight,rng:WTC.tw.rng,dnaV:WTC.tw.dnaV,wdraw:1};
DEF.jeep={t:1,nm:'JEEP',hp:WTC.jeep.hp,ar:WTC.jeep.ar,r:WTC.jeep.r,spd:WTC.jeep.spd,sight:WTC.jeep.sight,noatk:1,dnaV:WTC.jeep.dnaV,val:12,cap:WTC.jeep.cap,wdraw:1};
const WTD2=Object.create(DEF.watch),WJD2=Object.create(DEF.jeep);WTD2.nm='WATCH TOWER MK II';WTD2.barY=36;WJD2.nm='JEEP MK II';
HBLD.watch={cost:WTC.tw.cost,bt:WTC.tw.bt,lv:WTC.tw.lv,lb:'WATCH'};VXBLDS.push('watch');
HCOST.jeep=WTC.jeep.cost;HUNITS.splice(HUNITS.indexOf('gunship'),0,'jeep');HLOAD.jeep=WTC.jeep.seats;HUTECH.jeep=WTC.jeep.lv;
HROLE.jeep=['TRANSPORT','FAST HOVER JEEP, NO GUN. CARRIES 6 INFANTRY, SAFE INSIDE: TAP THE JEEP WITH TROOPS SELECTED (OR LOAD, KEY $jload). UNLOAD: KEY $junload. MK II ADDS A ROBOT TURRET. TAKES 2 SEATS.'];
HTECH[2].ds='ORBITAL STRIKES, WALKERS, JEEPS, STIM';HTECH[3].ds='GUNSHIPS, WATCH TOWERS, HEAVY STRIKES';
// keys: LOAD JEEP, UNLOAD JEEP and FENCE OR GATE (while placing a fence) are in the keybinds table (09f_keys)
HROLE.engineer[1]=HROLE.engineer[1].replace('PYLONS, FENCES','PYLONS, WATCH TOWERS, FENCES');
HHINTS.push('WATCH TOWERS SWEEP A SEARCHLIGHT: BROOD IN THE BEAM SHOW FOR 3 S.','A JEEP CARRIES 6 INFANTRY: TAP IT WITH TROOPS SELECTED.');
// infantry that fit in a jeep
const WJOK={marine:1,raider:1,medic:1,engineer:1,flamer:1,arc:1,sniper:1};
// module cache (not saved): towers and jeeps of this tick, passengers per jeep, timers, the beam canvas
const WU={G:null,reg:0,sp:0,tw:[],jp:[],pas:new Map(),gt:new Map(),jv:{},bcv:null};

function wtAdiff(a,b){let d=a-b;while(d>Math.PI)d-=TAU;while(d<-Math.PI)d+=TAU;return d}
// the searchlight angle of tower e at time t (one turn every WTC.tw.turn s, each tower with its own phase)
function watchAng(e,t){return((e.id*.618)%1)*TAU+t/WTC.tw.turn*TAU}
function wtNow(){return G?G.t:0}
// the nearest live brood target within R px of x,y (air: flyers too; vis: only what VERTX sees; units first, then buildings)
function wtFoe(x,y,R,air,vis,bld){const h=GHEAD[0];let b=null,bs=1e18;
 const x0=clamp(((x-R-8)/GC)|0,0,GCW-1),x1=clamp(((x+R+8)/GC)|0,0,GCW-1),y0=clamp(((y-R-8)/GC)|0,0,GCH-1),y1=clamp(((y+R+8)/GC)|0,0,GCH-1);
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(!o||o.dead||o.hid||o.untarg||o.sp||o.t!==0)continue;
  if(o.z>3&&!air)continue;if(o.d.bld&&!bld)continue;const d=dd(x,y,o.x,o.y),l=R+o.r;if(d>l*l)continue;if(vis&&!fogVisE(1,o))continue;
  let s=d;if(o.d.bld)s+=1e6;else if(o.s.big)s-=9000;if(o.type==='egg'||o.type==='larva'||o.type==='cocoon')s+=4000;if(s<bs){bs=s;b=o}}}
 return b}

// ---------------- placement ----------------
function watchRule(x,y){const T=WTC.tw,h=G.heart;if(h&&!h.dead&&dd(x,y,h.x,h.y)<T.heart*T.heart)return'TOO CLOSE TO THE HIVE';
 if(!(typeof eliteBuildAny==='function'&&eliteBuildAny())){const z=vxZoneAt(x,y,1),m=z?z.r-T.r-2:0;if(!z||dd(x,y,z.x,z.y)>m*m)return'NEEDS CLEARED GROUND'}
 for(const e of ENTS){if(e.dead||e.sp||e.t!==1)continue;
  if(e.type==='hq'){const R=vxCPR(e)+T.r;if(dd(x,y,e.x,e.y)<R*R)return'INSIDE A COMMAND POST RING'}
  else if(e.type==='watch'&&dd(x,y,e.x,e.y)<T.minD*T.minD)return'TOO CLOSE TO ANOTHER WATCH TOWER'}
 return''}
// vxRuleWhy hook: null = the usual rules; '' = allowed here; else the reason
function watchRuleWhy(type,x,y){if(type==='watch')return watchRule(x,y);
 if(!VXNEEDCP[type]||vxInCPRange(x,y)||(typeof eliteBuildAny==='function'&&eliteBuildAny()))return null;
 if(type==='outpost'&&fwdOK(x,y))return'';
 const t=watchRing(x,y);if(t)return DEF[type].wall||watchSlots(t)>0?'':'WATCH TOWER RING FULL ('+WTC.tw2.slots+' BUILDINGS)';
 return null}
function watchWhy(x,y){return vxPlaceWhy('watch',x,y)}
function watchCanPlace(x,y){return!watchWhy(x,y)}
function watchRing(x,y){const R=WTC.tw2.ring;for(const e of ENTS)if(!e.dead&&e.type==='watch'&&(e.wlv|0)>=2&&e.prog>=1&&!e.sp&&dd(x,y,e.x,e.y)<R*R)return e;return null}
// building slots left in the ring of tower t (fences and gates are free)
function watchSlots(t){const R=WTC.tw2.ring;let n=0;for(const e of ENTS)if(!e.dead&&e!==t&&e.t===1&&e.d.bld&&!e.d.wall&&!e.sp&&e.type!=='watch'&&dd(e.x,e.y,t.x,t.y)<R*R)n++;return Math.max(0,WTC.tw2.slots-n)}
function fwdOK(x,y){if(!G||!G.h||bldPerk(1,'fwdop')<1||vxInCPRange(x,y))return false;const z=vxZoneAt(x,y,1);if(!z)return false;const m=z.r-DEF.outpost.r-2;return dd(x,y,z.x,z.y)<=m*m}
// hPick hook: the placing cursor starts on the cleared zone nearest (ox,oy) that has room for a tower
function watchPickSpot(ox,oy){const Z=G.h.zones.filter(z=>z.p>=1);let b=null,bs=1e18;for(const z of Z){const s=dd(z.x,z.y,ox,oy);if(s<bs){const p=hFindSpot('watch',z.x,z.y);if(p){bs=s;b=p}}}
 if(b)return b;toast(Z.length?'WATCH TOWERS NEED CLEARED GROUND OUTSIDE COMMAND POST RINGS':'CLEAR GROUND FIRST: SELECT TROOPS, TAP PURGE',UIC.wa);return null}
function watchSpots(n){const h=G.heart,hk=h&&!h.dead&&G.h.seen,out=[];for(const z of G.h.zones){if(z.p<1)continue;const p=hFindSpot('watch',z.x,z.y);if(p&&!watchWhy(p[0],p[1]))out.push(p)}
 if(hk)out.sort((a,b)=>dd(a[0],a[1],h.x,h.y)-dd(b[0],b[1],h.x,h.y));return out.slice(0,n||out.length)}
function wtEng(x,y){let b=null,bs=1e18;for(const e of ENTS)if(!e.dead&&e.t===1&&e.type==='engineer'&&!e.sp&&!e.hid){const s=dd(e.x,e.y,x,y)+(e.site&&!e.site.dead&&e.site.prog<1?1e6:0);if(s<bs){bs=s;b=e}}return b?[b]:null}
function watchBuild(x,y,eng){if(watchWhy(x,y))return null;eng=eng&&eng.length?eng:wtEng(x,y);if(!eng)return null;return vxBuildAt('watch',x,y,eng)}

// ---------------- MK II refits ----------------
function watchMk2N(){let n=0;for(const e of ENTS)if(!e.dead&&e.type==='watch'&&e.t===1&&((e.wlv|0)>=2||e.wbu>0))n++;return n}
function watchMk2Max(){return WTC.tw2.max+Math.min(1,bldPerk(1,'watch'))}
function watchUpWhy(e){if(!e||e.dead||e.type!=='watch'||e.t!==1)return'NOT A WATCH TOWER';if((e.wlv|0)>=2)return'FULLY UPGRADED';if(e.prog<1)return'STILL BUILDING';if(e.wbu>0)return'REFITTING';
 if(G.h.tech<WTC.tw.lv)return'NEEDS SHIP LEVEL '+ROMAN[WTC.tw.lv];const mx=watchMk2Max();if(watchMk2N()>=mx)return'AT MOST '+mx+' WATCH TOWERS MK II';
 if(G.h.cr<WTC.tw2.cost)return'NEED '+WTC.tw2.cost+' CREDITS';return''}
function watchUp(e){if(watchUpWhy(e))return false;G.h.cr-=WTC.tw2.cost;e.upc=(e.upc|0)+WTC.tw2.cost;e.wbu=e.wbuM=WTC.tw2.t;fxRing(e.x,e.y-e.r,2,e.r+10,.5,'#4fe3ff');
 if(e.t===G.pt){sfx('build',e.x,e.y);marker(e.x,e.y,3)}else if(fogSees(G.pt,e.x,e.y))warnP('INTEL: VERTX IS REFITTING A WATCH TOWER',UIC.wa);return true}
function watchUpDone(e){e.wbu=0;e.wbuM=0;e.wlv=2;e.d=WTD2;e.spr='watch2';const m0=e.mhp;e.mhp=Math.round(m0*WTC.tw2.hm);e.hp=Math.min(e.mhp,e.hp+(e.mhp-m0));
 fxRing(e.x,e.y-e.r,3,e.r+20,.7,'#4fe3ff');fxBoom(e.x,e.y-e.r*2,4);sfx('level',e.x,e.y);
 if(e.t===G.pt){toast('WATCH TOWER MK II ONLINE - 4 SNIPERS, BUILD RING FOR '+WTC.tw2.slots,UIC.cy);ping(e.x,e.y)}else if(fogSees(G.pt,e.x,e.y))warnP('INTEL: ENEMY WATCH TOWER MK II SPOTTED',UIC.wa)}
function jeepUpWhy(e){if(!e||e.dead||e.type!=='jeep'||e.t!==1)return'NOT A JEEP';if((e.wlv|0)>=2)return'FULLY UPGRADED';if(e.jbu>0)return'REFITTING';
 if(G.h.tech<WTC.jeep2.lv)return'NEEDS SHIP LEVEL '+ROMAN[WTC.jeep2.lv];if(!vxInCPRange(e.x,e.y))return'BRING THE JEEP INTO A COMMAND POST RING';
 if(G.h.cr<WTC.jeep2.cost)return'NEED '+WTC.jeep2.cost+' CREDITS';return''}
function jeepUp(e){if(jeepUpWhy(e))return false;G.h.cr-=WTC.jeep2.cost;e.jbu=e.jbuM=WTC.jeep2.t;e.ord='idle';e.tgt=null;e.gx=e.x;e.gy=e.y;e.vx=e.vy=0;fxRing(e.x,e.y-3,2,12,.5,'#4fe3ff');
 if(e.t===G.pt){sfx('build',e.x,e.y);marker(e.x,e.y,3)}return true}
function jeepUpDone(e){e.jbu=0;e.jbuM=0;e.wlv=2;e.d=WJD2;jeepApply(e);fxRing(e.x,e.y-3,3,16,.6,'#4fe3ff');sfx('level',e.x,e.y);if(e.t===G.pt){toast('JEEP MK II ONLINE - ROBOT TURRET',UIC.cy);ping(e.x,e.y)}}
// jeep stats: plating (armory) and MK II health on top of DEF.jeep (hApplyHp resets e.s; watchTick puts this back)
function jeepView(e){const lv=(e.wlv|0)>=2?2:1,a=G&&G.h?G.h.arm.arm|0:0,k=lv*10+a,b=EFF.jeep||DEF.jeep;let v=WU.jv[k];
 if(!v||Object.getPrototypeOf(v)!==b){v=Object.create(b);v.hp=Math.round(DEF.jeep.hp*(1+.15*a)*(lv>=2?WTC.jeep2.hm:1));WU.jv[k]=v}return v}
function jeepApply(e){const v=jeepView(e);if((e.wlv|0)>=2&&e.d!==WJD2)e.d=WJD2;if(e.s===v)return;const f=e.mhp>0?clamp(e.hp/e.mhp,0,1):1;e.s=v;e.mhp=v.hp;e.hp=Math.max(1,f*v.hp)}

// ---------------- the jeep: boarding, unloading ----------------
function jeepOK(e){return!!(e&&!e.dead&&e.t===1&&WJOK[e.type]&&!e.hid&&!e.sp&&!e.asc&&!(e.dom>0)&&e.z<=3)}
function isJeep(e){return!!(e&&!e.dead&&e.type==='jeep'&&e.t===1)}
function jeepPass(j){const r=[];for(const e of ENTS)if(!e.dead&&e.jp===j&&e.hidT>1e8)r.push(e);return r}
function jeepFree(j){let n=0;for(const e of ENTS)if(!e.dead&&((e.jp===j&&e.hidT>1e8)||e.jb===j))n++;return Math.max(0,WTC.jeep.cap-n)}
function jeepHold(j){if(j.ord!=='idle'||j.tgt){j.ord='idle';j.tgt=null;j.gx=j.x;j.gy=j.y;j.ptx=NaN}}
function jeepGo(e,j){e.jb=j;e.ord='move';e.tx=e.jbx=j.x;e.ty=e.jby=j.y;e.gx=j.x;e.gy=j.y;e.tgt=null;e.aim=0;e.ptx=NaN;if(e.type==='engineer')e.site=null}
function jeepLoad(j,units){units=(units||[]).filter(jeepOK);if(!units.length)return 0;
 if(!j){const c=centroid(units);let bs=WTC.board.find*WTC.board.find;for(const o of ENTS)if(isJeep(o)&&!o.hid&&jeepFree(o)>0){const s=dd(o.x,o.y,c[0],c[1]);if(s<bs){bs=s;j=o}}if(!j)return 0}
 if(!isJeep(j))return 0;let free=jeepFree(j),n=0;units.sort((a,b)=>dd(a.x,a.y,j.x,j.y)-dd(b.x,b.y,j.x,j.y));
 for(const e of units){if(free<=0)break;if(e.jb===j){continue}jeepGo(e,j);free--;n++}if(n)jeepHold(j);return n}
function jeepCall(j){if(!isJeep(j))return 0;const R=WTC.board.near,L=[];for(const e of ENTS)if(jeepOK(e)&&!e.jb&&!(e.type==='engineer'&&e.site&&!e.site.dead)&&!e.raid&&dd(e.x,e.y,j.x,j.y)<R*R)L.push(e);return jeepLoad(j,L)}
function jeepUnload(j){if(!isJeep(j))return 0;const n=jeepPass(j).length;if(!n)return 0;j.ul=1;if(!(j.ulT>0))j.ulT=0;j.ulk=0;jeepHold(j);return n}
function jeepBoard(e,j){e.jp=j;e.jb=null;e.hid=1;e.hidT=1e9;e.ord='idle';e.tgt=null;e.aim=0;e.vx=e.vy=0;e.x=j.x;e.y=j.y;e.site=null;e.path=null;
 if(e.sel){e.sel=0;const i=SEL.indexOf(e);if(i>=0)SEL.splice(i,1);UI.selT=0}if(!G.pre&&e.t===G.pt)sfx('ui',j.x,j.y);part(j.x,j.y-5,0,-14,.3,'#4fe3ff',1,1,0)}
function jeepStopBoard(e){e.jb=null;e.jbx=e.jby=0}
// a passenger gets out next to the jeep (k: the k-th one, behind the jeep first); dmg: fraction of its health lost
function jeepExit(e,j,dmg,k){const x0=j?j.x:e.x,y0=j?j.y:e.y,f=j&&j.face<0?0:Math.PI;let x=x0,y=y0;
 for(let i=0;i<14;i++){const a=f+((((k|0)+i)%6)-2.5)*.55,rad=(j?j.r:4)+e.r+2+(i>=6?6:0),px=clamp(x0+Math.cos(a)*rad,4,WW-4),py=clamp(y0+Math.sin(a)*rad*.8,4,WH-4);if(!blockedAt(px,py,1)){x=px;y=py;break}}
 e.hid=0;e.hidT=0;e.jp=null;e.jb=null;e.x=x;e.y=y;e.vx=e.vy=0;e.ord='idle';e.gx=x;e.gy=y;e.tx=x;e.ty=y;e.tgt=null;e.ptx=NaN;e.idleT=0;
 part(x,y-2,rr(-8,8),rr(-10,-2),.3,'#8a7a5a',1,0,20);if(dmg>0&&!e.dead){e.stun=Math.max(e.stun,.4);hurt(e,e.mhp*dmg,null,1)}}

// ---------------- per tick (07b vxUpdate) ----------------
function watchTick(dt){watchReg();if(WU.G!==G){WU.G=G;WU.sp=0;WU.gt.clear();WU.pas.clear()}
 const tw=WU.tw,jp=WU.jp,P=WU.pas,pas=[],brd=[];tw.length=0;jp.length=0;P.clear();
 for(const e of ENTS){if(e.dead)continue;
  if(e.type==='watch'){tw.push(e);continue}if(e.type==='jeep'){jp.push(e);continue}
  if(e.wth>0){e.wth-=dt;if(e.wth<=0)watchWither(e);continue}
  if(e.hidT>1e8)pas.push(e);else if(e.jb)brd.push(e)}
 // passengers ride along; a dead (or turned) jeep throws them out
 let ej=0,ejJ=null;for(const p of pas){const j=p.jp;
  if(!j||j.dead||j.t!==1||j.type!=='jeep'){const hit=j&&j.dead;jeepExit(p,j&&j.type==='jeep'?j:null,hit?WTC.board.ej:0,ej++);if(hit)ejJ=j;continue}
  p.x=j.x;p.y=j.y;let L=P.get(j);if(!L)P.set(j,L=[]);L.push(p)}
 if(ejJ&&ejJ.t===G.pt&&!G.pre)toast('JEEP DOWN - '+ej+' TROOP'+(ej>1?'S':'')+' THROWN OUT',UIC.dn);
 // troops on their way to a jeep: a new order or a full jeep calls it off
 for(const e of brd){const j=e.jb;if(!isJeep(j)||e.t!==1||e.hid||e.tx!==e.jbx||e.ty!==e.jby||(e.ord!=='move'&&e.ord!=='idle')){jeepStopBoard(e);continue}
  let L=P.get(j);const n=L?L.length:0;if(n>=WTC.jeep.cap){jeepStopBoard(e);continue}
  const g=j.r+e.r+WTC.board.r;if(dd(e.x,e.y,j.x,j.y)<=g*g){jeepBoard(e,j);if(!L)P.set(j,L=[]);L.push(e);continue}
  if(e.ord==='idle'||dd(j.x,j.y,e.jbx,e.jby)>36)jeepGo(e,j)}
 for(const j of jp)jeepTick(j,dt,P.get(j));
 // towers: refits, garrison, searchlight spotting (every 0.1 s)
 WU.sp-=dt;const spot=WU.sp<=0;if(spot)WU.sp=.1;
 for(const e of tw){if(e.t!==1)continue;if((e.wlv|0)>=2&&e.d!==WTD2){e.d=WTD2;e.spr='watch2'}if(e.prog<1)continue;
  if(e.wbu>0){e.wbu-=dt;if(!G.pre&&Math.random()<dt*10){const a=Math.random()*TAU;part(e.x+Math.cos(a)*(e.r+1),e.y-Math.random()*e.r*4,rr(-6,6),rr(-16,-4),rr(.3,.6),pick(['#4fe3ff','#c9f8ff','#ffe14d']),1,1,20)}if(e.wbu<=0)watchUpDone(e)}
  watchGar(e,dt);if(spot)watchSpot(e,watchAng(e,G.t-.1),watchAng(e,G.t))}}
function jeepTick(j,dt,L){jeepApply(j);
 if(j.ul){j.ulT-=dt;while(j.ulT<=0&&L&&L.length){jeepExit(L.shift(),j,0,j.ulk|0);j.ulk=(j.ulk|0)+1;j.ulT+=WTC.board.ul}if(!L||!L.length){j.ul=0;j.ulT=0;j.ulk=0}}
 if(j.jbu>0){j.jbu-=dt;j.stun=Math.max(j.stun,.05);if(!G.pre&&Math.random()<dt*8)part(j.x+rr(-5,5),j.y-rr(2,8),rr(-5,5),rr(-14,-4),.4,pick(['#4fe3ff','#ffe14d']),1,1,20);if(j.jbu<=0)jeepUpDone(j);return}
 if((j.wlv|0)<2)return;
 // MK II robot turret: turns to the nearest brood in range and fires while the jeep moves
 const T=WTC.jeep2;j.tcd=(j.tcd||0)-dt;j.tsc=(j.tsc||0)-dt;let t=j.tt;
 if(t&&(t.dead||t.hid||t.untarg||t.sp||dd(t.x,t.y,j.x,j.y)>(T.rng+t.r+2)*(T.rng+t.r+2)))t=j.tt=null;
 if(!t&&j.tsc<=0){j.tsc=.2;t=j.tt=wtFoe(j.x,j.y,T.rng,1,0,1)}
 const want=t?Math.atan2(t.y-j.y,t.x-j.x):(j.face<0?Math.PI:0),a0=j.ta||0,da=wtAdiff(want,a0);j.ta=a0+clamp(da,-7*dt,7*dt);
 if(t&&j.tcd<=0&&Math.abs(wtAdiff(want,j.ta))<.35){j.tcd=T.cd;const dmg=T.dmg*(1+.15*(G.h.arm.wpn|0))*dmgMul(j,t),mx=j.x-j.face*4+Math.cos(j.ta)*4,my=j.y-7+Math.sin(j.ta)*2.5,ox=j.x,oy=j.y;
  j.x=mx-j.face*j.r*.6;j.y=my+3;fireProj(j,t,'bullet',dmg,0,0);j.x=ox;j.y=oy;part(mx,my,Math.cos(j.ta)*30,Math.sin(j.ta)*20,.06,'#ffe14d',1,1,0);sfx('gun',j.x,j.y)}}
// garrison snipers: each one shoots on its own cooldown at what VERTX sees within WTC.tw.rng px (big beasts first)
function watchGar(e,dt){const n=(e.wlv|0)>=2?WTC.tw2.gar:WTC.tw.gar;let C=e.gcd;if(!Array.isArray(C)||C.length!==n){const o=Array.isArray(C)?C:[];C=e.gcd=[];for(let i=0;i<n;i++)C.push(o[i]!==undefined?o[i]:.4+i*.65)}
 e.scan-=dt;let T=WU.gt.get(e.id);if(!T)WU.gt.set(e.id,T=[]);
 if(e.scan<=0){e.scan=.3;T.length=0;const R=WTC.tw.rng,h=GHEAD[0],x0=clamp(((e.x-R-8)/GC)|0,0,GCW-1),x1=clamp(((e.x+R+8)/GC)|0,0,GCW-1),y0=clamp(((e.y-R-8)/GC)|0,0,GCH-1),y1=clamp(((e.y+R+8)/GC)|0,0,GCH-1),c=[];
  for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(!o||o.dead||o.hid||o.untarg||o.sp||o.t!==0||o.d.bld)continue;
   const d=dd(e.x,e.y,o.x,o.y),l=R+o.r;if(d>l*l||!fogVisE(1,o))continue;c.push([d-(o.s.big?40000:0)+(o.type==='egg'||o.type==='larva'||o.type==='cocoon'?30000:0),o])}}
  c.sort((a,b)=>a[0]-b[0]);for(let i=0;i<Math.min(n,c.length);i++)T.push(c[i][1])}
 const S=EFF.sniper||DEF.sniper;for(let i=0;i<n;i++){C[i]-=dt;if(C[i]>0)continue;let t=T.length?T[Math.min(i,T.length-1)]:null;if(t&&(t.dead||t.hid))t=null;if(!t){C[i]=0;continue}
  const dmg=S.dmg*(S.vsBig&&t.s.big&&t.type!=='queen'?S.vsBig:1),p=watchSnPos(e,i);hurt(t,dmg,e,1);C[i]=S.cd*grr(.92,1.08);
  fxBeam(p[0],p[1],t.x,t.y-2-t.z,'#ff3b4a',.18);part(p[0],p[1],0,0,.08,'#ffe14d',1,1,0);sfx('rail',e.x,e.y)}}
// mark the brood the beam swept over (a0 -> a1): SPOTTED, shown to VERTX for WTC.tw.spot s
function watchSpot(e,a0,a1){const R=WTC.tw.beam,hw=WTC.tw.bw*Math.PI/360,mid=a0+wtAdiff(a1,a0)/2,half=Math.abs(wtAdiff(a1,a0))/2+hw,h=GHEAD[0],u=G.t+WTC.tw.spot;
 const x0=clamp(((e.x-R-8)/GC)|0,0,GCW-1),x1=clamp(((e.x+R+8)/GC)|0,0,GCW-1),y0=clamp(((e.y-R-8)/GC)|0,0,GCH-1),y1=clamp(((e.y+R+8)/GC)|0,0,GCH-1);
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(!o||o.dead||o.hid||o.sp||o.t!==0||o.bur)continue;
  const dx=o.x-e.x,dy=o.y-e.y,d=dx*dx+dy*dy,l=R+o.r;if(d>l*l)continue;if(d>100&&Math.abs(wtAdiff(Math.atan2(dy,dx),mid))>half+Math.asin(Math.min(1,o.r/Math.sqrt(d))))continue;
  if(!(o.rvT>u))o.rvT=u;o.spot=u}}}
// 07f fogUpd hook: the beam lights the ground it swept over since the last fog update (0.2 s) for VERTX
function watchFog(V,now){const R=WTC.tw.beam,hw=WTC.tw.bw*Math.PI/360,w=FOG.w,h=FOG.h,k=R/FC;
 for(const e of ENTS){if(e.dead||e.type!=='watch'||e.t!==1||e.prog<1||e.sp)continue;const a0=watchAng(e,now-.22),a1=watchAng(e,now),mid=a0+wtAdiff(a1,a0)/2,half=Math.abs(wtAdiff(a1,a0))/2+hw,cx=e.x/FC,cy=e.y/FC;
  const xa=Math.max(0,Math.floor(cx-k)),xb=Math.min(w-1,Math.floor(cx+k)),ya=Math.max(0,Math.floor(cy-k)),yb=Math.min(h-1,Math.floor(cy+k));
  for(let yy=ya;yy<=yb;yy++){const dy=yy+.5-cy;for(let xx=xa;xx<=xb;xx++){const dx=xx+.5-cx,d=dx*dx+dy*dy;if(d>k*k)continue;if(d>2.3&&Math.abs(wtAdiff(Math.atan2(dy,dx),mid))>half+.5/Math.sqrt(d))continue;V[yy*w+xx]=1}}}}
// a blister skitter: no supply, withers away
function watchFreeSkitter(e){e.free=1;e.wth=WTC.bl.wither;return e}
function watchWither(e){e.wth=0;e.dead=1;e.hp=0;e.sel=0;e.gone=1;const vt=fogView();if(vt<0||e.t===vt||fogSees(vt,e.x,e.y)){fxSplat(e.x,e.y,Math.max(1,e.r-1));for(let i=0;i<6;i++)part(e.x+rr(-2,2),e.y-2,rr(-8,8),rr(-14,-4),rr(.4,.8),pick(['#5a4a3a','#463452','#6b1f5e']),1,0,30)}}

// ---------------- player input: buttons, keys, taps, controller ----------------
function watchReg(){if(WU.reg||typeof ACTS==='undefined')return;WU.reg=1;if(typeof bldReg==='function')bldReg();const inG=()=>G&&MODE==='game'&&G.pt===1;
 ACTS.jload=()=>{if(!inG())return false;jeepLoadAct()};
 ACTS.junload=()=>{if(!inG())return false;jeepUnloadAct()};
 ACTS.wup=()=>{if(!inG())return false;watchUpAct()};
 // key I: GATE while a wall is being placed, else the underhive view (07k_under), which shares the key
 ACTS.wgate=()=>{if(!inG())return false;if(UI.place!=='fence'&&UI.place!=='gate')return ACTS.ugview?ACTS.ugview():false;const to=UI.place==='gate'?'fence':'gate';
  if(G.h.cr<HBLD[to].cost){toast('NEED '+HBLD[to].cost+' CREDITS',UIC.wa);sfx('err');return}UI.place=to;UI.wb=null;hPlaceCheck();sfx('ui')};
 const b0=ACTS.bup;ACTS.bup=(a,l,t)=>{if(inG()&&watchUpSel())return watchUpAct();return b0?b0(a,l,t):false};
 HINTS.push('A WATCH TOWER BEAM SPOTS YOUR BROOD FOR '+WTC.tw.spot+' S: KILL THE TOWER.','BLISTER SKITTERS TAKE NO SUPPLY BUT WITHER AFTER '+WTC.bl.wither+' S.')}
function watchUpSel(){const S=SEL.filter(e=>!e.dead&&e.t===1&&(e.type==='watch'||e.type==='jeep'));return S.length===1&&SEL.length===1?S[0]:null}
function watchUpAct(){const W=SEL.filter(e=>!e.dead&&e.t===1&&e.type==='watch');if(W.length>1&&W.length===SEL.filter(e=>!e.dead).length){let n=0;for(const e of W)if(!watchUpWhy(e)&&watchUp(e)!==false)n++;
  if(n)toast('REFITTING '+n+' WATCH TOWER'+(n>1?'S':'')+' TO MK II',UIC.cy);else{toast(watchUpWhy(W[0]),UIC.wa);sfx('err')}return}
 const e=watchUpSel();if(!e){toast('SELECT ONE WATCH TOWER OR JEEP TO UPGRADE',UIC.wa);sfx('err');return}
 if(e.type==='watch'){const w=watchUpWhy(e);if(w){toast(w,UIC.wa);sfx('err');return}watchUp(e);toast('REFITTING TO WATCH TOWER MK II - '+WTC.tw2.t+'S',UIC.cy);return}
 const w=jeepUpWhy(e);if(w){toast(w,UIC.wa);sfx('err');return}jeepUp(e);toast('REFITTING TO JEEP MK II - '+WTC.jeep2.t+'S',UIC.cy)}
function jeepLoadAct(){const S=SEL.filter(e=>!e.dead&&e.t===1),J=S.filter(isJeep),I=S.filter(jeepOK);let n=0,why='';
 if(J.length){if(I.length){let rest=I.slice();for(const j of J){if(!rest.length)break;const k=jeepLoad(j,rest);n+=k;rest=rest.filter(e=>!e.jb)}}else for(const j of J)n+=jeepCall(j);
  if(!n)why=J.every(j=>jeepFree(j)<=0)?'THE JEEP IS FULL':I.length?'NO ROOM IN THE JEEP':'NO INFANTRY NEAR THE JEEP'}
 else if(I.length){n=jeepLoad(null,I);if(!n)why='NO JEEP WITH ROOM NEAR YOUR TROOPS'}
 else why='SELECT A JEEP OR INFANTRY';
 if(n){toast(n+' TROOP'+(n>1?'S':'')+' BOARDING',UIC.cy);sfx('cmd')}else{toast(why,UIC.wa);sfx('err')}return n}
function jeepUnloadAct(){const J=SEL.filter(isJeep);if(!J.length){toast('SELECT A JEEP TO UNLOAD',UIC.wa);sfx('err');return 0}let n=0;for(const j of J)n+=jeepUnload(j);
 if(n){toast('UNLOADING '+n+' TROOP'+(n>1?'S':''),UIC.cy);sfx('cmd')}else{toast('THE JEEP IS EMPTY',UIC.wa);sfx('err')}return n}
// 09_ui tapWorld / rightClick hook: tapping your own jeep with infantry selected sends them aboard
function watchTapOwn(e){if(!G||G.pt!==1||!isJeep(e))return false;const I=SEL.filter(o=>jeepOK(o));if(!I.length)return false;const n=jeepLoad(e,I);
 if(n){toast(n+' TROOP'+(n>1?'S':'')+' BOARDING',UIC.cy);marker(e.x,e.y,3);sfx('cmd')}else{toast('THE JEEP IS FULL',UIC.wa);sfx('err')}return true}
// 09b_pad hook, LT + Y: load (selected infantry, or the infantry near a selected jeep), or unload a selected jeep
function watchPadY(){if(!G||G.pt!==1)return false;const S=SEL.filter(e=>!e.dead&&e.t===1),J=S.filter(isJeep),I=S.filter(jeepOK);if(!J.length&&!I.length)return false;
 if(J.length&&!I.length&&J.some(j=>jeepPass(j).length))jeepUnloadAct();else jeepLoadAct();return true}
function jeepCnt(J){let n=0,c=0;for(const j of J){n+=(WU.G===G&&WU.pas.get(j)||[]).length;c+=WTC.jeep.cap}return[n,c]}
function watchUpBtn(e){if(e.wbu>0)return['UPGRD','wup',0,1,Math.ceil(e.wbu)+'S',UIC.cy,e.wbu/Math.max(.01,e.wbuM)];if((e.wlv|0)>=2)return['MK II','wup',0,1|4,'MAX',UIC.ac];
 const w=watchUpWhy(e);if(!w)return['UPGRD','wup',0,32,''+WTC.tw2.cost,'#4fe3ff'];
 return['UPGRD','wup',0,1,w.indexOf('SHIP')>=0?'MS '+ROMAN[WTC.tw.lv]:w.indexOf('AT MOST')===0?'MAX '+watchMk2Max():w.indexOf('BUILDING')>=0?'BUILD':''+WTC.tw2.cost,w.indexOf('NEED ')===0?UIC.dn:UIC.wa]}
function jeepUpBtn(e){if(e.jbu>0)return['UPGRD','wup',0,1,Math.ceil(e.jbu)+'S',UIC.cy,e.jbu/Math.max(.01,e.jbuM)];if((e.wlv|0)>=2)return null;
 const w=jeepUpWhy(e);if(!w)return['UPGRD','wup',0,32,''+WTC.jeep2.cost,'#4fe3ff'];
 return['UPGRD','wup',0,1,w.indexOf('SHIP')>=0?'MS '+ROMAN[WTC.jeep2.lv]:w.indexOf('RING')>=0?'AT CP':''+WTC.jeep2.cost,w.indexOf('NEED ')===0?UIC.dn:UIC.wa]}
// 09_ui drawPanel hook (before bldPanel): a selected jeep gets LOAD / UNLOAD (and UPGRD), a single watch tower UPGRD
// The build menu keeps 7 buttons (it fits a 320 px phone and the landscape panel): FENCE and GATE share one WALL button,
// and the wall cursor gets a GATE switch (key I).
function watchPanel(lists,hm){watchReg();if(!hm||!G||G.pt!==1)return;const r2=lists[1];
 if(UI.menu==='build'&&!UI.place&&!UI.strike&&!UI.rally){const i=r2.findIndex(b=>b&&b[1]==='bpick'&&b[2]==='fence'),j=r2.findIndex(b=>b&&b[1]==='bpick'&&b[2]==='gate');
  if(i>=0&&j>=0){const c=HBLD.fence.cost,ok=G.h.cr>=c;r2[i]=['WALL','bpick','fence',ok?0:1,c+'/'+HBLD.gate.cost,ok?'#4fe3ff':UIC.dn];r2.splice(j,1)}return}
 if((UI.place==='fence'||UI.place==='gate')&&!UI.strike){const k=r2.findIndex(b=>b&&b[1]==='bx');if(k>=0)r2.splice(k,0,['GATE','wgate',0,UI.place==='gate'?4:0,UI.place==='gate'?'ON':HBLD.gate.cost+' CR',UIC.dim]);return}
 if(UI.place||UI.rally||UI.strike||UI.menu)return;const S=SEL.filter(e=>!e.dead),J=S.filter(isJeep);
 if(J.length){const c=jeepCnt(J),fr=J.reduce((a,j)=>a+jeepFree(j),0),I=S.filter(jeepOK).length,r=[['LOAD','jload',0,fr>0?(I?32:0):1,c[0]+'/'+c[1],fr>0?UIC.cy:UIC.wa],['UNLOAD','junload',0,c[0]?0:1,c[0]?'X'+c[0]:'EMPTY',UIC.dim]];
  const u=J.length===1&&S.length===1?jeepUpBtn(J[0]):null;if(u)r.push(u);r.push(['STOP','stop',0,0],['HOLD','hold',0,0]);if(!u)r.push(['HOME','retreat',0,0]);r.push(['X','clear',0,16]);lists[1]=r;return}
 if(S.length===1&&S[0].type==='watch'&&S[0].t===1&&S[0].prog>=1)lists[1].unshift(watchUpBtn(S[0]))}// (several: bldUpBtnN, 07h)
// 09_ui selSummary hook: the info line for one selected jeep, watch tower or blister skitter
function watchSelInfo(e){if(!e)return'';const hp=' '+Math.ceil(e.hp)+'/'+Math.round(e.mhp);
 if(e.type==='jeep'&&e.t===1){const n=(WU.G===G&&WU.pas.get(e)||[]).length;return e.d.nm+hp+' - '+n+'/'+WTC.jeep.cap+' ABOARD'+(e.jbu>0?' - REFIT '+Math.ceil(e.jbu)+'S':e.ul?' - UNLOADING':'')}
 if(e.type==='watch'&&e.t===1&&e.prog>=1){const lv2=(e.wlv|0)>=2;return e.d.nm+hp+' - '+(lv2?WTC.tw2.gar:WTC.tw.gar)+' SNIPERS'+(e.wbu>0?' - REFIT '+Math.ceil(e.wbu)+'S':lv2?' - RING '+(WTC.tw2.slots-watchSlots(e))+'/'+WTC.tw2.slots:'')}
 if(e.wth>0)return nameOf(e)+' (FREE)'+hp+' - WITHERS IN '+Math.ceil(e.wth)+'S';return''}

// ---------------- art (pixel sprites; HD comes from hdUp) ----------------
// tower anatomy in sprite rows (before the 1 px outline): lamp head lx,ly; sniper heads sn[i]; antenna light ax,ay
const WART={watch:{w:17,h:31,lx:8,ly:3,sn:[[2,5],[13,5]],ax:16,ay:0},watch2:{w:21,h:35,lx:10,ly:3,sn:[[2,6],[6,6],[13,6],[17,6]],ax:20,ay:0},
 jeep:{w:16,h:9,hx:[4,5,6,7,8,9],hy:1,dx:10,tx:1,ty:1}};
function watchRows(lv,fr){const A=lv>=2?WART.watch2:WART.watch,W=A.w,H=A.h,P=new Painter(W,H),cx=(W-1)/2,py=lv>=2?9:8,base=H-3;
 // concrete pad with hazard stripes, foot plates
 P.ell(cx+.5,base+.6,W/2-.5,2.4,['s','t','T','t'],.08,5);for(let x=3;x<W-3;x++)P.px(x,base+1,((x+(lv>=2?1:0))%3)?'s':'y');
 const lx=y=>2.5+(base-1-y)*((cx-3.5)/(base-1-py-2)),rx=y=>W-3.5-(base-1-y)*((cx-3.5)/(base-1-py-2));
 // back legs, then the cross braces and the front legs
 P.line(Math.round(lx(base-1))+2,base-1,Math.round(cx)-1,py+2,'s');P.line(Math.round(rx(base-1))-2,base-1,Math.round(cx)+1,py+2,'s');
 const hs=lv>=2?[base-2,base-8,base-14,base-20,py+2]:[base-2,base-8,base-14,py+2];
 for(let i=0;i<hs.length-1;i++){const ya=hs[i],yb=hs[i+1];P.line(Math.round(lx(ya)),ya,Math.round(rx(yb)),yb,'t');P.line(Math.round(rx(ya)),ya,Math.round(lx(yb)),yb,'t');P.line(Math.round(lx(yb)),yb,Math.round(rx(yb)),yb,'s')}
 for(let y=py+2;y<=base;y++){P.px(lx(y),y,'u');P.px(lx(y)+1,y,'T');P.px(rx(y),y,'t');P.px(rx(y)-1,y,'T')}
 for(const f of[[Math.round(lx(base))-1,base],[Math.round(rx(base))-1,base]])for(let k=0;k<3;k++)P.px(f[0]+k,f[1],'t');
 // leg beacons (blink)
 const by=hs[1];P.px(lx(by),by,fr&1?'C':'c');P.px(rx(by),by,fr&1?'c':'C');
 // the deck: armour plate rail, the floor, struts
 for(let x=0;x<W;x++){P.px(x,py-1,x===0?'u':x===W-1?'t':'T');P.px(x,py,'u');P.px(x,py+1,x<2||x>W-3?'s':'t')}
 for(let x=1;x<W-1;x++)P.px(x,py+2,x%4===1?'s':'.');P.px(2,py+3,'s');P.px(W-3,py+3,'s');
 for(let x=1;x<W-1;x+=4){P.px(x,py-1,'u')}if(lv>=2){for(let x=3;x<W-3;x+=5)P.px(x,py-1,'C');P.px(0,py,'b');P.px(W-1,py,'b');P.px(0,py-1,'B');P.px(W-1,py-1,'b')}
 else{P.px(4,py-1,'c');P.px(W-5,py-1,'c')}
 // snipers (helmet, visor, shoulders behind the rail); fr 2 turns the first one around
 A.sn.forEach((s,i)=>{const x=s[0],y=s[1],lf=x<cx,t=fr===2&&i===0,fc=lf!==t;P.px(x,y-1,fc?'u':'T');P.px(x+1,y-1,fc?'T':'u');P.px(x,y,fc?'C':'t');P.px(x+1,y,fc?'t':'C');
  P.px(x,y+1,'t');P.px(x+1,y+1,'t');if(lf){P.px(x-1,y+1,'s');if(x>=2)P.px(x-2,y+1,'x')}else{P.px(x+2,y+1,'s');if(x+3<W)P.px(x+3,y+1,'x')}});
 // the searchlight: post and housing (the lens is drawn live, it turns with the beam)
 const L=A.lx;P.px(L,py-2,'s');P.px(L,py-3,'s');for(let y=A.ly-1;y<=A.ly+1;y++)for(let x=L-1;x<=L+1;x++)P.px(x,y,(y===A.ly-1)?'T':(x===L-1)?'u':(x===L+1)?'t':'T');
 P.px(L,A.ly-2,'s');if(lv>=2){P.px(L-2,A.ly,'t');P.px(L+2,A.ly,'t')}
 // antenna with a blinking light and a small pennant
 for(let y=A.ay+1;y<=py-2;y++)P.px(A.ax,y,'t');P.px(A.ax,A.ay,fr&1?'x':'X');P.px(A.ax-1,A.ay+1+(fr>>1),'C');P.px(A.ax-2,A.ay+1+((fr>>1)^(fr&1)),'c');
 if(lv>=2){for(let y=2;y<=py-2;y++)P.px(1,y,'t');P.ell(1.5,1.5,1.6,1.3,['T','u','W','W'],0);P.px(1,1,fr&1?'C':'k')}
 return P.rows()}
function jeepRows(lv,fr){const P=new Painter(WART.jeep.w,9);
 // open cabin under a roll bar (the passengers sit in row 1-2, drawn live), windshield in front
 for(let x=3;x<=11;x++)P.px(x,0,x===3||x===11?'t':'T');P.px(3,1,'t');P.px(3,2,'t');P.px(11,1,'t');P.px(11,2,'s');for(let x=4;x<=9;x++)P.px(x,2,'s');
 P.px(12,1,'k');P.px(12,2,'C');P.px(13,2,'k');
 // hull: light top edge, steel side with a VERTX stripe, dark skirt; tail light and headlight
 for(let x=1;x<=14;x++){P.px(x,3,x===14?'T':'u');P.px(x,4,'T');P.px(x,5,x>=2&&x<=11?'c':'T');P.px(x,6,'t')}P.px(0,3,'T');P.px(0,4,'t');P.px(0,5,'x');P.px(15,4,'y');P.px(15,5,'t');P.px(12,5,'C');P.px(13,5,'C');
 if(lv>=2){P.px(0,1,'t');P.px(1,1,'T');P.px(2,1,'t');P.px(0,2,'t');P.px(1,2,'T');P.px(2,2,'t');P.px(1,0,'u')}else{P.px(1,2,'b');P.px(2,2,'B');P.px(1,1,'B');P.px(2,1,'b')}
 // hover pods with their glow
 for(let x=1;x<=4;x++)P.px(x,7,'s');for(let x=10;x<=13;x++)P.px(x,7,'s');const g=fr?'k':'C';P.px(2,8,g);P.px(3,8,'c');P.px(11,8,'c');P.px(12,8,g);
 return P.rows()}
// small icons for the glossary pages (HOW TO PLAY)
function wtGlossArt(){
 const rock=new Painter(10,8);rock.ell(4.8,4.6,4.6,3.6,['e','E','u','W'],.3,3);rock.ell(7.5,5.8,2.4,2,['n','e','E','u'],.3,9);defS('gl_rock',OUT_A,[rock.rows()]);
 const tree=new Painter(9,11);tree.ell(4.5,3.8,4.2,3.6,['g','G','a','A'],.35,4);tree.ell(2.6,5.2,2.2,1.8,['g','G','G','a'],.3,6);tree.line(4,7,4,10,'b');tree.px(5,9,'b');tree.px(3,10,'b');defS('gl_tree',OUT_A,[tree.rows()]);
 const pool=new Painter(12,6);pool.ell(6,3,5.8,2.6,['g','G','a','A'],.25,2);pool.px(4,2,'W');pool.px(8,3,'A');defS('gl_pool',OUT_A,[pool.rows(),(()=>{const q=new Painter(12,6);q.ell(6,3,5.8,2.6,['g','G','a','A'],.25,5);q.px(6,2,'W');q.px(3,3,'A');return q.rows()})()]);
 const cr=new Painter(12,7);cr.ell(6,3.5,5.8,3.2,['v','V','z','Z'],.5,8);cr.px(3,3,'h');cr.px(8,4,'h');cr.px(6,2,'H');defS('gl_creep',OUT_A,[cr.rows()]);
 const z=new Painter(12,7);z.ell(6,3.5,5.8,3.2,['n','r','b','B'],.4,3);z.ell(6,3.5,3.4,1.8,['b','B','B','w'],.2,4);z.px(1,3,'f');z.px(10,3,'f');z.px(6,0,'f');z.px(6,6,'f');defS('gl_zone',OUT_A,[z.rows()]);
 const bl=new Painter(10,8);bl.ell(5,4.6,4.8,3.4,['m','M','z','Z'],.35,7);bl.px(3,3,'h');bl.px(6,5,'h');bl.px(5,2,'H');bl.line(2,5,4,4,'v');bl.line(7,3,8,5,'v');defS('gl_blister',OUT_A,[bl.rows()])}
function watchArt(){if(SPR.watch)return;const Hh=OUT_H;
 defS('watch',Hh,[0,1,2,3].map(f=>watchRows(1,f)));defS('watch2',Hh,[0,1,2,3].map(f=>watchRows(2,f)));
 defS('jeep',Hh,[jeepRows(1,0),jeepRows(1,1)]);defS('jeep2',Hh,[jeepRows(2,0),jeepRows(2,1)]);wtGlossArt()}
watchArt();
// where row pixel (px,py) of sprite s lands when it is drawn by dS at x,y (feet) facing left or right
function wtPX(s,x,px,left){const X0=hdOn()?rnd(x-s.w/2):Math.round(x-s.w/2);return left?X0+s.w-2-px:X0+px+1}
function wtPY(s,y,py){const Y0=hdOn()?rnd(y-s.h+1):Math.round(y-s.h+1);return Y0+py+1}
// the world position of garrison sniper i of tower e (beams start there)
function watchSnPos(e,i){const lv2=(e.wlv|0)>=2,A=lv2?WART.watch2:WART.watch,sn=A.sn[i%A.sn.length],fy=e.y+Math.round(e.r*.5)+1;return[e.x-(A.w+2)/2+sn[0]+1.5,fy-(A.h+2)+1+sn[1]+1]}
function wtRect(x,y,w,h){if(hdOn())ctx.fillRect(x,y,w,h);else ctx.fillRect(Math.round(x),Math.round(y),w,h)}
// 10_render drawEnt hook: towers, jeeps and withering skitters (true = drawn)
function watchDrawEnt(e,x,y,t,left,wh){if(e.type==='watch'){watchDrawTower(e,x,y,t,wh);return true}if(e.type==='jeep'){jeepDraw(e,x,y,t,left,wh);return true}
 if(e.wth>0&&e.wth<WTC.bl.fade){const f=clamp(e.wth/WTC.bl.fade,0,1),fl=f<.35&&((t*10+e.id)|0)%3===0;ctx.globalAlpha=Math.max(.15,.25+.75*f)*(fl?.5:1);
  const mv=Math.abs(e.vx)+Math.abs(e.vy)>3,fr=mv?((t*7+e.id*.37)|0)%2:0,yy=y-e.z;if(!(typeof brDrawEnt==='function'&&brDrawEnt(e,x,y,t,left,wh)))dS(sprName(e),fr,x,yy+1,left,wh);ctx.globalAlpha=1;
  if(RUN&&Math.random()<.04)part(e.x+rr(-2,2),e.y-2,rr(-3,3),rr(2,8),.5,pick(['#5a4a3a','#6b1f5e']),1,0,30);return true}
 return false}
function watchDrawTower(e,x,y,t,wh){const lv2=(e.wlv|0)>=2,sn=lv2?'watch2':'watch',s=SPR[sn],A=lv2?WART.watch2:WART.watch,fy=y+Math.round(e.r*.5)+1;if(!s)return;
 if(e.prog<1){if(typeof hbSite==='function'&&hbSite(e,sn,x,fy,t,wh))return;ctx.globalAlpha=.35+.45*e.prog;dS(sn,0,x,fy,false,wh);ctx.globalAlpha=1;ctx.fillStyle='#4fe3ff';for(let i=0;i<5;i++){const a=i*1.3+t,r=s.w*.4;wtRect(x+Math.cos(a)*r,fy-s.h*.5+Math.sin(a)*s.h*.35,1,1)}return}
 dS(sn,((t*2+e.id)|0)%4,x,fy,false,wh);typeof hbDmg==='function'&&hbDmg(e,sn,x,fy,t);
 // the lamp lens faces the beam: bright in front, dim when the beam points away (north)
 const a=watchAng(e,G?G.t:t),lx=wtPX(s,x,A.lx,false)+.5,ly=wtPY(s,fy,A.ly)+.5,ox=Math.cos(a),oy=Math.sin(a),front=oy>-.25;
 ctx.fillStyle=front?'#ffffff':'#c9b88a';wtRect(lx-.5+Math.round(ox*1.2),ly-.5+Math.round(oy*.7),1,1);
 if(front){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.55+.15*Math.sin(t*9+e.id);const g=glowSpr(4,'#fff1cc'),gw=g.lw||g.width,gh=g.lh||g.height;dImg(g,rnd(lx+ox*1.5-gw/2),rnd(ly+oy-gh/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
 // the snipers aim their rifles at what they shoot
 const T=WU.G===G?WU.gt.get(e.id):null;if(T&&T.length){ctx.fillStyle='#1b2638';for(let i=0;i<A.sn.length;i++){const o=T[Math.min(i,T.length-1)];if(!o||o.dead)continue;const p=watchSnPos(e,i),aa=Math.atan2(o.y-p[1],o.x-p[0]);
  for(let k=1;k<=3;k++)wtRect(p[0]+Math.cos(aa)*k-.5,p[1]+1+Math.sin(aa)*k*.6-.5,1,1)}}}
function jeepDraw(e,x,y,t,left,wh){const lv2=(e.wlv|0)>=2,sn=lv2?'jeep2':'jeep',s=SPR[sn],J=WART.jeep;if(!s)return;const mv=Math.abs(e.vx)+Math.abs(e.vy)>3,hd=hdOn(),bob=hd?Math.sin(t*6+e.id)*.4:0,yy=y-1+bob;
 // hover glow under the pods, dust while moving
 ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.3+.12*Math.sin(t*10+e.id);const g=glowSpr(5,'#4fe3ff'),gw=g.lw||g.width,gh=g.lh||g.height;dImg(g,rnd(x-gw/2),rnd(y+1-gh/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 if(RUN&&mv&&Math.random()<.45){const d=left?1:-1;part(e.x+d*6+rr(-1,1),e.y+rr(-1,1),d*rr(4,14)-e.vx*.2,rr(-8,-1),rr(.3,.5),pick(['#8a7a5a','#d8c9a0','#463452']),Math.random()<.3?2:1,0,10)}
 dS(sn,((t*8+e.id)|0)%2,x,yy,left,wh);
 // passenger heads in the seats (helmet colour by troop, a dark visor under it), the driver up front
 const L=WU.G===G?WU.pas.get(e):null,hy=wtPY(s,yy,J.hy),dx=wtPX(s,x,J.dx,left);if(!(typeof hvxJeepPas==='function'&&hvxJeepPas(s,x,yy,left,wh,L,J))){ctx.fillStyle=wh?'#ffffff':'#a9c1d9';wtRect(dx,hy,1,1);ctx.fillStyle=wh?'#ffffff':'#4fe3ff';wtRect(dx,hy+1,1,1);
 if(L)for(let i=0;i<L.length&&i<J.hx.length;i++){const p=L[i],px=wtPX(s,x,J.hx[i],left);ctx.fillStyle=wh?'#ffffff':WHEAD[p.type]||'#a9c1d9';wtRect(px,hy,1,1);ctx.fillStyle=wh?'#ffffff':'#1b2638';wtRect(px,hy+1,1,1)}}// HI-BIT helmets (01e_hi_vx.js)
 // MK II robot turret: a short barrel that turns to its target
 if(lv2&&!(typeof hvxJeepGun==='function'&&hvxJeepGun(e,s,x,yy,left,wh,J,t))){const tx=wtPX(s,x,J.tx,left)+.5,ty=wtPY(s,yy,J.ty)+.5,a=e.ta||(left?Math.PI:0);ctx.fillStyle=wh?'#ffffff':'#a9c1d9';for(let k=1;k<=3;k++)wtRect(tx+Math.cos(a)*k-.5,ty+Math.sin(a)*k*.6-.5,1,1);
  ctx.fillStyle=e.tt&&!e.tt.dead&&((t*8)|0)%2?'#ff3b4a':'#4fe3ff';wtRect(tx-.5,ty-.5,1,1)}}
const WHEAD={marine:'#a9c1d9',raider:'#1a6f8a',medic:'#f2f8ff',engineer:'#ffc23d',flamer:'#ff7a1a',arc:'#c9f8ff',sniper:'#5f7d9c'};
// 10_render hook after the fog: searchlight beams, SPOTTED marks, jeep load counts
function watchDrawWorld(cx,cy){if(!G)return;const vt=fogView(),t=NOW,hd=hdOn();
 for(const e of ENTS){if(e.dead||e.sp||e.fh)continue;const x=e.x-cx,y=e.y-cy;
  if(e.type==='watch'){if(e.prog<1||e.t!==1)continue;const R=WTC.tw.beam;if(x<VX0-R||x>VX1+R||y<VY0-R||y>VY1+R)continue;watchBeam(e,x,y)}
  else if(e.type==='jeep'&&!e.hid&&(vt<0||e.t===vt)){if(x<VX0-20||x>VX1+20||y<VY0-30||y>VY1+20)continue;const n=(WU.G===G&&WU.pas.get(e)||[]).length,b=jeepFree(e)<WTC.jeep.cap-n;if(!n&&!e.sel&&!b)continue;
   const py=y-e.r*2-(e.sel||e.hurt>0||UI.info===e?9:5);if(e.sel){txt(n+'/'+WTC.jeep.cap,x,py-7,n>=WTC.jeep.cap?UIC.wa:'#4fe3ff',1,1,UIC.sh)}
   for(let i=0;i<WTC.jeep.cap;i++){ctx.fillStyle=UIC.sh;wtRect(x-8+i*3-.5,py-.5,3,3);ctx.fillStyle=i<n?'#4fe3ff':'#1f2a44';wtRect(x-8+i*3,py,2,2)}}
  else if(e.t===0&&e.spot>G.t&&vt===1){if(x<VX0-10||x>VX1+10||y<VY0-20||y>VY1+10)continue;const r=e.r+2,top=y-e.r-e.z-1,on=((t*6+e.id)|0)%2;ctx.fillStyle=on?'#ffe14d':'#fff1cc';
   for(const sx of[-1,1])for(const sy of[-1,1]){const px=x+sx*r,py=top+sy*r;wtRect(px-(sx>0?1:0),py,2,1);wtRect(px,py-(sy>0?1:0),1,2)}}}}
// the searchlight: a soft wedge of light on the ground, a shaft from the lamp, brighter on dark worlds
function wtBeamCv(){if(WU.bcv)return WU.bcv;const R=WTC.tw.beam,hw=WTC.tw.bw*Math.PI/360,h=Math.ceil(Math.tan(hw)*R)+2,q=2,c=mkCv(R*q,(h*2+1)*q),x=c.getContext('2d');
 const g=x.createRadialGradient(0,(h+.5)*q,0,0,(h+.5)*q,R*q);g.addColorStop(0,'rgba(255,248,214,.9)');g.addColorStop(.25,'rgba(255,241,204,.55)');g.addColorStop(.7,'rgba(255,230,170,.22)');g.addColorStop(1,'rgba(255,220,150,0)');
 x.fillStyle=g;x.beginPath();x.moveTo(0,(h+.5)*q);x.lineTo(R*q,(h+.5-Math.tan(hw)*R)*q);x.lineTo(R*q,(h+.5+Math.tan(hw)*R)*q);x.closePath();x.fill();
 // soften the edges
 x.globalCompositeOperation='destination-out';const e=x.createLinearGradient(0,0,0,c.height);e.addColorStop(0,'rgba(0,0,0,1)');e.addColorStop(.3,'rgba(0,0,0,0)');e.addColorStop(.7,'rgba(0,0,0,0)');e.addColorStop(1,'rgba(0,0,0,1)');x.fillStyle=e;x.fillRect(0,0,c.width,c.height);
 c.bh=h;c.q=q;return WU.bcv=c}
function watchBeam(e,x,y){const c=wtBeamCv(),a=watchAng(e,G.t),dark=MAP&&MAP.look==='ash'?1.4:1,lv2=(e.wlv|0)>=2,A=lv2?WART.watch2:WART.watch,s=SPR[lv2?'watch2':'watch'],fy=y+Math.round(e.r*.5)+1;
 ctx.save();ctx.globalCompositeOperation='lighter';const sm=ctx.imageSmoothingEnabled;ctx.imageSmoothingEnabled=true;
 ctx.globalAlpha=Math.min(1,(.34+.04*Math.sin(NOW*7+e.id))*dark);ctx.translate(x,y);ctx.rotate(a);ctx.drawImage(c,0,-(c.bh+.5),c.width/c.q,c.height/c.q);ctx.restore();ctx.imageSmoothingEnabled=sm;
 // the shaft: from the lamp down to the ground along the beam, fading out
 if(s&&typeof hwShaft==='function'&&hwOn()&&ctx===wctx){hwShaft(x-s.w/2+A.lx+1.5,fy-s.h+1+A.ly+1.5,x+Math.cos(a)*34,y+Math.sin(a)*34,.3*dark,x+Math.cos(a)*WTC.tw.beam*.62,y+Math.sin(a)*WTC.tw.beam*.62,dark);return}// cached shaft, light pool (01g)
 if(s){const lx=x-s.w/2+A.lx+1.5,ly=fy-s.h+1+A.ly+1.5,gx=x+Math.cos(a)*34,gy=y+Math.sin(a)*34,px=-Math.sin(a)*6,py=Math.cos(a)*6,gr=ctx.createLinearGradient(lx,ly,gx,gy);
  gr.addColorStop(0,'rgba(255,244,214,'+(.3*dark).toFixed(2)+')');gr.addColorStop(1,'rgba(255,244,214,0)');ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle=gr;
  ctx.beginPath();ctx.moveTo(lx-.7,ly);ctx.lineTo(lx+.7,ly);ctx.lineTo(gx+px,gy+py);ctx.lineTo(gx-px,gy-py);ctx.closePath();ctx.fill();ctx.restore()}}
// 07b vxDrawGround hook: MK II build rings, tower range; while placing a tower the rings it must keep out of
function watchDrawGround(cx,cy){if(!G||!G.h)return;const placing=G.pt===1?UI.place:'',t=NOW;
 for(const e of ENTS){if(e.dead||e.sp||e.t!==1)continue;const x=e.x-cx,y=e.y-cy;
  if(e.type==='watch'){const R2=WTC.tw2.ring;if(x<VX0-160||x>VX1+160||y<VY0-160||y>VY1+160)continue;if(fogView()===0&&!fogVisE(0,e))continue;
   if((e.wlv|0)>=2&&e.prog>=1){const hi=(placing&&VXNEEDCP[placing])||e.sel;ctx.globalAlpha=hi?.8:.25;ctx.fillStyle=hi?'#4fe3ff':'#1a6f8a';vxDots(x,y,R2,hi?3:5,hi?-t*.2:0);ctx.globalAlpha=1}
   if(e.sel){ctx.globalAlpha=.35;ctx.fillStyle='#ff3b4a';vxDots(x,y,WTC.tw.rng,6,t*.05);ctx.globalAlpha=1}
   if(placing==='watch'){ctx.globalAlpha=.5;ctx.fillStyle='#ff3b4a';vxDots(x,y,WTC.tw.minD,6,0);ctx.globalAlpha=1}}
  else if(e.type==='hq'&&placing==='watch'){const R=vxCPR(e);if(x<VX0-R||x>VX1+R||y<VY0-R||y>VY1+R)continue;ctx.globalAlpha=.6;ctx.fillStyle='#ff3b4a';vxDots(x,y,R,5,0);ctx.globalAlpha=1}}
 if(placing==='watch'){const h=G.heart;if(h&&!h.dead&&fogVisE(1,h)){ctx.globalAlpha=.55;ctx.fillStyle='#ff3b4a';vxDots(h.x-cx,h.y-cy,WTC.tw.heart,6,0);ctx.globalAlpha=1}}}
