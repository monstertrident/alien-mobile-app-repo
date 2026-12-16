// ===================== VERTX FIELD MECHANICS (shared by the VERTX player and the VERTX AI) =====================
// Dropships, engineers building, scout probes and orbital strikes. No waves: VERTX is a continuous opponent.
const EDGES=['N','E','S','W'],EDGENM={N:'NORTH',E:'EAST',S:'SOUTH',W:'WEST'};
function edgeSpawn(ed,x,y){switch(ed){case'N':return[x,-26];case'S':return[x,WH+26];case'W':return[-26,y];default:return[WW+26,y]}}
function nearestEdge(x,y){const d=[y,WW-x,WH-y,x];let b=0;for(let i=1;i<4;i++)if(d[i]<d[b])b=i;return EDGES[b]}
function edgePt(x,y){const e=nearestEdge(x,y);return e==='N'?[x,5]:e==='S'?[x,WH-5]:e==='W'?[5,y]:[WW-5,y]}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=a[i];a[i]=a[j];a[j]=t}return a}
function wpick(w){let s=0;for(const k in w)s+=Math.max(0,w[k]);let r=Math.random()*s;for(const k in w){r-=Math.max(0,w[k]);if(r<=0)return k}return'marine'}
function byId(id){for(const e of ENTS)if(e.id===id&&!e.dead)return e;return null}
// G.dir holds VERTX field operations in flight: orbital strikes (strikes) and queued arrivals (q: pods)
function dirInit(){G.dir={strikes:[],q:[]}}
// ---------- VERTX economy (both modes) ----------
// credits per second: mothership base + command posts + outposts + ship level + BOARD FUNDING boost (same for any controller)
function hIncome(){const hs=G.h;return .8+1.4*liveBlds('hq').length+liveBlds('outpost').length+(hs.tech-1)*.3+(hs.fundT>0?2:0)}
// the VERTX side tick: head-start countdown and arrival, orbital effects, cooldowns, income, nanomeds.
// The countdown runs the same whoever plays VERTX: for a VERTX player it elapses during the pre-sim behind the loading screen.
function vxCore(dt){const hs=G.h;
 if(!G.vxOn){if(!G.vxHold){G.vxT-=dt;if(G.vxT<=0)vxArrive()}return}
 vxFieldTick(dt);
 for(const k in hs.cd)if(hs.cd[k]>0)hs.cd[k]=Math.max(0,hs.cd[k]-dt);
 if(hs.fundT>0){hs.fundT-=dt;if(hs.fundT<=0){hs.fundT=0;if(G.pt){toast('BOARD FUNDING BOOST HAS ENDED',UIC.wa);sfx('warn')}}}
 hs.inc+=dt;if(hs.inc>=1){hs.inc-=1;hs.cr+=hIncome();
  if(hs.arm.med)for(const e of ENTS)if(!e.dead&&e.t===1&&!e.d.bld&&!e.sp&&e.hurt<=0&&e.hp<e.mhp)e.hp=Math.min(e.mhp,e.hp+e.mhp*.012*hs.arm.med)}
 if(((G.t*20)|0)%4===0)for(const e of ENTS)if(e.stim>0&&!e.dead&&Math.random()<.25)part(e.x+rr(-2,2),e.y-4,0,-10,.3,'#ff3b4a',1,1,0)}
// the landing zone farthest from the hive heart, pulled 22px in from the map edge
function vxFarLZ(){const h=G.heart||G.queen,hx=h?h.x:MAP.hx,hy=h?h.y:MAP.hy;let b=null,bs=-1;
 for(const k of EDGES){const z=MAP.lz[k],s=dd(z.x,z.y,hx,hy);if(s>bs){bs=s;b=z}}
 const dx=WW/2-b.x,dy=WH/2-b.y,dl=Math.hypot(dx,dy)||1;return{x:Math.round(b.x+dx/dl*22),y:Math.round(b.y+dy/dl*22)}}
const VXSQUAD=['marine','marine','marine','marine','marine','engineer','engineer','medic'];
// vxArrive(): VERTX finds the hive. The fleet (mothership + aegis) enters orbit, VERTX gets 450 CR and the 300 s BOARD
// FUNDING boost, and the first squad (5 marines, 2 engineers, 1 medic) lands at the landing zone farthest from the hive.
function vxArrive(){if(G.vxOn)return;const hs=G.h;G.vxOn=1;G.vxT=0;G.vxHold=0;
 spSpawnFleet();hs.cr+=450;hs.fundT=300;
 const lz=vxFarLZ();hs.lz=lz;spawnDropship(nearestEdge(lz.x,lz.y),lz.x,lz.y,VXSQUAD);
 if(G.pt){centerOn(lz.x,lz.y+10);banner('THE VANGUARD IS IN ORBIT','FIND THE HIVE. KILL THE HEART AND THE QUEEN',UIC.cy);toast('TAP SHIP TO ORDER MORE TROOPS',UIC.cy)}
 else{banner('VERTX FOUND THE HIVE','THE MOTHERSHIP IS IN ORBIT - TROOPS INBOUND',UIC.dn);ping(lz.x,lz.y);sfx('alarm');AU.battle=1}}
// ---------- VERTX core orders without UI feedback (the VERTX AI uses these; the player layer in 07b wraps them) ----------
// the main command post (first live one) or null; keeps G.hq pointing at it
function vxHQ(){const c=G.hq;if(c&&!c.dead&&c.prog>=1)return c;G.hq=null;for(const e of ENTS)if(!e.dead&&e.type==='hq'&&e.prog>=1){G.hq=e;break}return G.hq}
// place a building site and send engineers (list) to build it; pays the cost. Returns the site or null.
function vxBuildAt(type,x,y,eng){const b0=HBLD[type],hs=G.h;if(!b0||hs.tech<b0.lv||hs.cr<b0.cost||!eng||!eng.length||!hCanBuild(type,x,y))return null;
 hs.cr-=b0.cost;const b=spawn(type,x,y);b.prog=.02;b.hp=Math.max(10,b.mhp*.1);for(const e of eng){e.site=b;e.ord='idle';e.tgt=null;e.ptx=NaN}G.blkDirty=1;return b}
// fly units (type names, already paid) down to lx,ly: one dropship for ground troops, gunships fly in on their own
function vxDrop(units,lx,ly){lx=clamp(lx,20,WW-20);ly=clamp(ly,24,WH-20);const ed=nearestEdge(lx,ly),ground=[];let k=0;
 for(const u of units){if(u!=='gunship'){ground.push(u);continue}const p=edgeSpawn(ed,lx+k*10,ly),g=spawn('gunship',p[0],p[1]);g.z=12;g.ord='amove';g.tx=lx+k*10;g.ty=ly;g.gx=g.tx;g.gy=g.ty;g.ptx=NaN;k++}
 const d=ground.length?spawnDropship(ed,lx,ly,ground):null;
 if(!G.pt&&G.t-(G.dropWT||-99)>25){G.dropWT=G.t;warnP('VERTX DROPSHIP INBOUND',UIC.wa);ping(lx,ly)}return d}
// add a unit to the dropship manifest (6 seats, troop limit, ship level, credits). Returns true when bought.
function vxBuy(u){const hs=G.h,c=HCOST[u],ld=HLOAD[u]||1;if(c===undefined||hs.tech<HUTECH[u]||hLoad()+ld>6||hPop()+ld>hCap()||hs.cr<c)return false;hs.cr-=c;hs.man.push(u);return true}
// launch the manifest to lx,ly (dropship cooldown 6 s). Returns true when launched.
function vxLaunch(lx,ly){const hs=G.h;if(!hs.man.length||hs.cd.drop>0)return false;vxDrop(hs.man,lx,ly);hs.man=[];hs.cd.drop=6;return true}
// STIM: infantry in list fight harder for 7 s at the cost of 10% hp (ship level III, 20 s cooldown). Returns how many took it.
function vxStim(list){const hs=G.h;if(hs.tech<3||hs.cd.stim>0)return 0;let n=0;
 for(const e of list)if(!e.dead&&e.t===1&&!e.d.bld&&!e.d.fly&&!e.sp&&e.type!=='mech'&&e.hp>e.mhp*.3){e.stim=7;e.hp-=e.mhp*.1;n++;fxRing(e.x,e.y-2,1,6,.4,'#ff3b4a')}
 if(n)hs.cd.stim=20;return n}
// research the next ship level / buy an armory level. Return true when bought.
function vxTech(){const hs=G.h,n=hs.tech;if(n>=HTECH.length)return false;const c=HTECH[n].cost;if(hs.cr<c)return false;hs.cr-=c;hs.tech++;if(!G.pt)warnP('INTEL: VERTX REACHED SHIP '+HTECH[n].nm,UIC.wa);return true}
function vxArmory(k){const hs=G.h,l=hs.arm[k];if(l>=3)return false;const c=HARM[k].cost[l];if(hs.cr<c)return false;hs.cr-=c;hs.arm[k]++;recalcEff();hApplyHp();return true}
// orbital support k ('strike'|'pod'|'medevac') at x,y: pays and starts the cooldown. Returns false if not ready,
// else true (medevac: 1 + the number of troops healed).
function vxOrb(k,x,y){const o=HORB[k],hs=G.h;if(hs.cd[k]>0||hs.cr<o.cost)return false;hs.cr-=o.cost;hs.cd[k]=o.cd;
 if(k==='medevac'){let n=0;for(const e of ENTS)if(!e.dead&&e.t===1&&!e.d.bld&&!e.sp&&e.hp<e.mhp){e.hp=Math.min(e.mhp,e.hp+e.mhp*.6);fxRing(e.x,e.y-2,1,7,.5,'#4fe3ff');n++}return 1+n}
 if(k==='strike')vxStrike(x,y,hs.tech>=4);
 else{G.dir.q.push({t:2.4,k:'pod',x:x,y:y});if(G.pt){toast('TURRET POD INBOUND',UIC.cy);ping(x,y)}}
 return true}
// ---------- VERTX hooks (owned by the VERTX agent; foundation defaults) ----------
// vxInit(): called once by newMatch after the map and both starting forces exist (not on load).
function vxInit(){}
// vxUpdate(dt): called every battle tick in both modes, after the VERTX economy tick (vxCore).
function vxUpdate(dt){}
// vxCanBuildAt(type,x,y): extra VERTX placement rule on top of hCanBuild (command-post radius, cleared zones). true = allowed.
function vxCanBuildAt(type,x,y){return true}
// vxAura(e): damage/max-hp multipliers for a VERTX unit (FIELD LINK). Must return a shared object (no allocation per call).
const VXAURA1={dmg:1,hp:1};
function vxAura(e){return VXAURA1}
// vxClear(units,x,y): the CLEAR order (purge the rootmat around x,y with the given troops). Returns true when started.
function vxClear(units,x,y){toast('CLEARING IS NOT READY YET',UIC.wa);sfx('err');return false}
// brood army make-up (fractions) for VERTX counter-picks; the scout probe refreshes G.h.intel with it
function snapshot(){let sw=0,lg=0,rg=0,air=0,tw=0,ml=0,tot=0;
 for(const e of ENTS){if(e.dead||e.t!==0||e.sp)continue;switch(e.type){case'skitter':sw+=1;ml+=1;tot+=1;break;case'drone':sw+=.2;break;case'spitter':rg+=2;tot+=2;break;
  case'brute':case'royal':lg+=3;ml+=3;tot+=3;break;case'borer':ml+=2;lg+=1;tot+=2;break;case'reaver':air+=2;sw+=1;tot+=2;break;case'lancer':air+=3;rg+=1;tot+=3;break;case'ultra':air+=4;lg+=6;tot+=8;break;
  case'tower':tw+=1;break;case'queen':lg+=G.lv*.1;break}}
 const T=Math.max(5,tot);return{sw:sw/T,lg:lg/T,rg:rg/T,air:air/T,ml:ml/T,tw:tw,tot:tot}}
// orbital strikes and queued pods tick here (both modes)
function vxFieldTick(dt){const D=G.dir;
 for(let i=D.strikes.length-1;i>=0;i--){const s=D.strikes[i],o=s.t;s.t-=dt;if(((o*3)|0)!==((s.t*3)|0))sfx('strike',s.x,s.y);if(s.t<=0){strikeHit(s);D.strikes.splice(i,1)}}
 for(let i=D.q.length-1;i>=0;i--){const it=D.q[i];it.t-=dt;if(it.k==='pod'&&Math.random()<.5)part(it.x+rr(-2,2),it.y-it.t*50,0,30,.2,'#4fe3ff',1,1,0);if(it.t<=0){D.q.splice(i,1);hSpawnItem(it)}}}
// a dropship flies in from the nearest map edge, lands at lx,ly and unloads its cargo (unit type names)
function spawnDropship(edge,lx,ly,cargo){const p=edgeSpawn(edge,lx,ly),d=spawn('dropship',p[0],p[1]);d.z=26;d.ph='in';d.lx=lx;d.ly=ly;d.ex=p[0];d.ey=p[1];d.cargo=cargo.slice();
 d.face=lx<d.x?-1:1;sfx('drop',lx,ly);return d}
function flyTo(e,tx,ty,sp,dt){const dx=tx-e.x,dy=ty-e.y,d=Math.sqrt(dx*dx+dy*dy);if(d<1.5){e.vx=e.vy=0;return true}const s=Math.min(sp,d*2+4);e.vx=dx/d*s;e.vy=dy/d*s;if(Math.abs(dx)>2)e.face=dx<0?-1:1;return false}
function updDropship(e,dt){
 switch(e.ph){
 case'in':if(flyTo(e,e.lx,e.ly,e.s.spd,dt)){e.ph='land';e.tm=1}if(Math.random()<.6)part(e.x-e.face*9,e.y-e.z+2,-e.face*20,rr(-4,4),.25,pick(['#ff7a1a','#ffc23d']),1,1,0);break;
 case'land':e.vx=e.vy=0;e.tm-=dt;e.z=Math.max(0,e.z-dt*28);if(Math.random()<.7)part(e.x+rr(-8,8),e.y,rr(-30,30),rr(-6,0),.4,'#463452',2,0,0);if(e.tm<=0||e.z<=0){e.z=0;e.ph='unload';e.tm=.25;shake(1)}break;
 case'unload':e.tm-=dt;if(e.tm<=0){
  if(e.cargo&&e.cargo.length){const ty=e.cargo.shift(),u=spawn(ty,e.x+rr(-6,6),e.y+5);u.face=e.face;
   hLanded(u,e);e.tm=.3}else{e.ph='out';e.tm=.8}}break;
 case'out':e.tm-=dt;if(e.tm<=0){e.z=Math.min(26,e.z+dt*22);if(flyTo(e,e.ex,e.ey,e.s.spd,dt)||e.x<-20||e.x>WW+20||e.y<-20||e.y>WH+20){e.dead=1;e.gone=1}}break}}
// VERTX unit idle behaviour for standing raid/garrison orders (e.raid, e.gar); any controller may give them
function humanIdle(e){
 if(e.raid){if(e.rtm>0){const t=raidTarget(e);if(t){e.ord='amove';e.tx=t.x;e.ty=t.y;e.ptx=NaN;return}}e.raid=0;return}
 if(e.gar>0){const o=byId(e.gar);if(o){e.ord='amove';e.tx=clamp(o.x+rr(-18,18),4,WW-4);e.ty=clamp(o.y+rr(-12,16),4,WH-4);e.ptx=NaN;return}e.gar=0}}
// what VERTX ultimately has to kill: the hive heart, else the queen
function objective(){if(G.heart&&!G.heart.dead)return G.heart;return G.queen&&!G.queen.dead?G.queen:null}
function raidTarget(e){let b=null,bs=1e18;for(const o of ENTS)if(!o.dead&&o.type==='drone'){const s=dd(e.x,e.y,o.x,o.y);if(s<bs){bs=s;b=o}}return b}
function updEngineer(e,dt){if(e.sp)return false;const s=e.site;if(!s||s.dead){e.site=null;return false}
 if(s.prog>=1&&s.hp>=s.mhp*.97){e.site=null;return false}if(e.hurt>2.6)return false;
 if(dd(e.x,e.y,s.x,s.y)<=(s.r+e.r+4)*(s.r+e.r+4)){stopMove(e);if(s.prog<1){const bt=HBLD[s.type]?HBLD[s.type].bt*PACE:18;s.prog=Math.min(1,s.prog+dt/bt);s.hp=Math.min(s.mhp,s.hp+s.mhp*.9*dt/bt);if(s.prog>=1)hBuildDone(s)}else s.hp=Math.min(s.mhp,s.hp+6*dt);
  if(Math.random()<.25)part(s.x+rr(-s.r,s.r),s.y-rr(0,s.r),rr(-10,10),-15,.3,'#4fe3ff',1,1,20)}else goTo(e,s.x,s.y,dt,s.r+e.r+3);return true}
// scout probe: flies over the hive, scans it (G.h.intel) and leaves
function launchScout(){const ed=pick(EDGES),lz=MAP.lz[ed],p=edgeSpawn(ed,lz.x,lz.y),e=spawn('probe',p[0],p[1]);e.z=12;e.ph='in';e.tx=MAP.hx;e.ty=MAP.hy;
 const op={N:'S',S:'N',E:'W',W:'E'}[ed],q=MAP.lz[op],x2=edgeSpawn(op,q.x,q.y);e.ex=x2[0];e.ey=x2[1];if(!G.pt){warnP('VERTX SCOUT PROBE INBOUND - SHOOT IT DOWN',UIC.wa);ping(e.x,e.y);sfx('warn')}return e}
function updProbe(e,dt){if(Math.random()<.1)part(e.x,e.y-e.z,0,0,.2,'#ff3b4a',1,1,0);
 if(e.ph==='in'){if(flyTo(e,e.tx,e.ty,e.s.spd,dt)||dd(e.x,e.y,e.tx,e.ty)<14*14){e.ph='scan';e.tm=3.2}}
 else if(e.ph==='scan'){e.vx=e.vy=0;e.tm-=dt;if(Math.random()<.3)fxBeam(e.x,e.y-e.z,e.x+rr(-20,20),e.y+rr(-12,12),'#ff3b4a',.12);if(e.tm<=0){G.h.intel=snapshot();G.h.seen=1;e.ph='out';if(!G.pt)toast('THE SCOUT HAS SEEN YOUR BROOD',UIC.wa)}}
 else{if(flyTo(e,e.ex,e.ey,e.s.spd,dt)||e.x<-20||e.x>WW+20||e.y<-20||e.y>WH+20){e.dead=1;e.gone=1}}}
// best orbital strike target for the AI: the queen sometimes, else the densest brood clump
function orbitalTarget(){const q=G.queen;if(q&&!q.dead&&Math.random()<.35)return[q.x,q.y];let tx=0,ty=0,best=-1;
 const al=ENTS.filter(e=>!e.dead&&e.t===0&&!e.d.bld&&!e.sp&&e.type!=='egg');for(let s=0;s<30&&al.length;s++){const a=pick(al);let c=0;for(const b of al)if(dd(a.x,a.y,b.x,b.y)<20*20)c++;if(c>best){best=c;tx=a.x;ty=a.y}}
 return best<0?null:[tx,ty]}
// queue an orbital strike at x,y (m: damage mult, heavy strikes are wider); warns the brood player
function vxStrike(x,y,heavy){G.dir.strikes.push({x:x,y:y,t:2.2,r:heavy?22:18,m:heavy?1.6:1});if(G.pt)toast('ORBITAL STRIKE INBOUND',UIC.cy);else warnP('ORBITAL STRIKE INCOMING - SCATTER!',UIC.dn)}
function strikeHit(s){for(const o of ENTS){if(o.dead||o.t!==0||o.hid||o.z>3||o.sp)continue;if(dd(o.x,o.y,s.x,s.y)<(s.r+o.r)*(s.r+o.r))hurt(o,(o.d.bld?32:62)*(s.m||1),null,1)}
 for(let i=0;i<5;i++)fxBeam(s.x+rr(-3,3),s.y-120,s.x+rr(-3,3),s.y,pick(['#ffffff','#4fe3ff','#c9f8ff']),.35);fxBoom(s.x,s.y,12);decal(s.x,s.y,2,true);shake(5);sfx('beam',s.x,s.y)}
