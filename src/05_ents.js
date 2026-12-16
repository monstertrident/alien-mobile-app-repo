// ===================== ENTITIES =====================
let ENTS=[],EID=1,SEL=[];
const GC=16;let GCW=0,GCH=0,GHEAD=null,GNEXT=new Int32Array(4096);
function gridAlloc(){GCW=Math.ceil(WW/GC)+1;GCH=Math.ceil(WH/GC)+1;GHEAD=[new Int32Array(GCW*GCH),new Int32Array(GCW*GCH)]}
gridAlloc();
function gridBuild(){GHEAD[0].fill(-1);GHEAD[1].fill(-1);if(GNEXT.length<ENTS.length)GNEXT=new Int32Array(ENTS.length*2);
 for(let i=0;i<ENTS.length;i++){const e=ENTS[i];if(e.dead||e.hid||e.sp)continue;const cx=clamp((e.x/GC)|0,0,GCW-1),cy=clamp((e.y/GC)|0,0,GCH-1),c=cy*GCW+cx,h=GHEAD[e.t];GNEXT[i]=h[c];h[c]=i}}
const FORM=[];for(let ring=0,k=0;k<240;ring++){const n=ring===0?1:ring*6;for(let i=0;i<n&&k<240;i++,k++){const a=i/n*TAU+ring*.5;FORM.push(Math.cos(a)*ring*6.5,Math.sin(a)*ring*5.5)}}

// a fresh entity object (not yet in the world); spawn() gives it an id and adds it. Saves compare against mkEnt to store only changed fields.
function mkEnt(type,x,y){const d=DEF[type],s=EFF[type]||d;
 const e={id:0,type:type,d:d,s:s,t:d.t,x:x,y:y,vx:0,vy:0,z:d.fly?10:0,hp:s.hp,mhp:s.hp,r:s.r,face:1,an:Math.random()*4,
  ord:'idle',st:'',tx:x,ty:y,gx:x,gy:y,tgt:null,cd:Math.random()*.4,scan:Math.random()*.3,stun:0,fl:0,hurt:0,dead:0,sel:0,hid:0,hidT:0,
  path:null,pi:0,ptx:NaN,pty:NaN,pT:0,lk:0,lcT:0,lcV:1,dT:0,dtx:0,dty:0,stk:0,stkD:0,stkT:0,tm:0,carry:0,node:null,site:null,prog:1,cr:0,into:'',raid:0,rtm:0,gar:0,
  cargo:null,sp:d.spc?1:0,ph:'',lx:0,ly:0,ex:0,ey:0,untarg:0,shield:0,aim:0,aimT:null,chg:0,chcd:0,tunA:null,tunB:null,spT:0,heal:0,cyc:0,job:0,slow:0,inPool:0,idleT:0,gone:0,stim:0};
 return e}
function spawn(type,x,y){const e=mkEnt(type,x,y);e.id=EID++;ENTS.push(e);return e}
function setType(e,type){e.type=type;e.d=DEF[type];e.s=EFF[type]||e.d;e.mhp=e.s.hp;e.hp=e.mhp;e.r=e.s.r;e.z=e.d.fly?10:0;e.ptx=NaN}
function supCap(){let c=4+2*G.lv;for(const e of ENTS)if(!e.dead&&e.t===0&&e.d.addsup&&e.prog>=1)c+=e.d.addsup;return Math.min(120,c)+(typeof frontCap==='function'?frontCap(0):0)}
function supUsed(){let u=0;for(const e of ENTS){if(e.dead||e.t!==0||e.d.bld||e.free)continue;u+=e.type==='cocoon'?(DEF[e.into].sup||0):(e.d.sup||0)}return u}
function countType(type,team){let n=0;for(const e of ENTS)if(!e.dead&&e.type===type&&(team===undefined||e.t===team))n++;return n}
function liveBlds(type){const r=[];for(const e of ENTS)if(!e.dead&&e.type===type&&e.prog>=1)r.push(e);return r}

// targets only on the same layer: planet (sp 0) or space (sp 1)
function canHit(e,o){if(o.dead||o.untarg||o.hid)return false;if(e.s.noatk)return false;if((o.sp|0)!==(e.sp|0))return false;if(o.z>3&&!e.s.air)return false;return true}
function findTarget(e,range){const h=GHEAD[1-e.t],s=e.s;let best=null,bs=1e18;
 const x0=clamp(((e.x-range-8)/GC)|0,0,GCW-1),x1=clamp(((e.x+range+8)/GC)|0,0,GCW-1),y0=clamp(((e.y-range-8)/GC)|0,0,GCH-1),y1=clamp(((e.y+range+8)/GC)|0,0,GCH-1);
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(!canHit(e,o))continue;
  const d=dd(e.x,e.y,o.x,o.y),rr2=range+o.r;if(d>rr2*rr2)continue;let sc=d;
  if(o.d.bld)sc+=2600;
  if(e.t===1){if(o.s.taunt)sc-=2000;if(s.vsBig&&o.s.big&&o.type!=='queen')sc-=1600;if(s.flame&&o.d.swarm)sc-=500;if(o.type==='egg'||o.type==='larva'||o.type==='cocoon')sc+=350;if(e.raid&&o.type==='drone')sc-=3500}
  else{if(o.type==='medic')sc-=200;if(o.type==='engineer'&&o.job)sc-=200;if(o.type==='mother')sc-=1500}
  if(o===e.tgt)sc-=200;if(sc<bs){bs=sc;best=o}}}
 return best}
function spdOf(e){let v=e.s.spd||0;if(e.sp)return v;if(e.t===0){if(G.frz>0)v*=1.25;if(!e.d.fly&&onCreep(e.x,e.y))v*=1.15}else{if(!e.d.fly&&onCreep(e.x,e.y))v*=.82;if(e.slow>0)v*=.55;if(e.stim>0)v*=1.3}return v}
function steer(e,tx,ty,dt,mul){const dx=tx-e.x,dy=ty-e.y,d=Math.sqrt(dx*dx+dy*dy);if(d<.6){e.vx*=.6;e.vy*=.6;return true}
 const sp=spdOf(e)*(mul||1);if(sp<=0)return false;let ux=dx/d,uy=dy/d;
 if(!e.d.fly){for(let k=0;k<OBS.length;k++){const rk=OBS[k];if(rk.dead||rk===e||(rk.d&&rk.d.gate&&e.t===1)||(rk.ovg&&e.t===0))continue;const rx=rk.x-e.x,ry=rk.y-e.y,lim=rk.r+e.r+12;if(rx*rx+ry*ry>lim*lim)continue;
   const tr=rk.r+e.r+3;if(dd(tx,ty,rk.x,rk.y)<tr*tr)continue;
   const proj=rx*ux+ry*uy;if(proj<0||proj>d+rk.r)continue;const lat=ux*ry-uy*rx,need=rk.r+e.r+2;if(Math.abs(lat)>=need)continue;
   const side=lat>0?1:-1,str=(need-Math.abs(lat))/need*1.6,ax=uy*side,ay=-ux*side;ux+=ax*str;uy+=ay*str;
   const n=Math.sqrt(ux*ux+uy*uy)||1;ux/=n;uy/=n}}
 const k=Math.min(1,dt*12);e.vx+=(ux*sp-e.vx)*k;e.vy+=(uy*sp-e.vy)*k;if(Math.abs(e.vx)>1.5)e.face=e.vx<0?-1:1;return false}
function stopMove(e){e.vx*=.7;e.vy*=.7}
// Path following. A new order (ptx NaN) always re-plans; a moving target re-plans only when it has moved
// 8px or every 0.8s, so chasing stays cheap. Stuck units re-plan on the grid, then side-step, then give up.
function goTo(e,tx,ty,dt,arrive){
 const fresh=e.ptx!==e.ptx;e.pT+=dt;
 if(fresh||(e.ptx-tx)*(e.ptx-tx)+(e.pty-ty)*(e.pty-ty)>64||(e.pT>.8&&(e.ptx!==tx||e.pty!==ty))){
  e.ptx=tx;e.pty=ty;e.pT=0;e.path=e.d.fly?null:findPath(e.x,e.y,tx,ty,e.stk>=2,e.t);e.pi=0;e.lk=.3;if(fresh){e.stk=0;e.stkT=0;e.stkD=1e9;e.dT=0}}
 const ar=arrive||3;const d2=dd(e.x,e.y,tx,ty);if(d2<ar*ar){stopMove(e);e.stk=0;return true}
 e.stkT+=dt;if(e.stkT>1){e.stkT=0;const dn=Math.sqrt(d2);
  if(dn>e.stkD-1.5){e.stk++;
   if(e.stk>=2&&e.t===0&&!e.d.fly&&vxWallBlock(e))return false;
   if(e.stk===2&&!e.d.fly){e.path=findPath(e.x,e.y,tx,ty,1,e.t);e.pi=0}
   if(e.stk===4||e.stk===8){const a=Math.atan2(ty-e.y,tx-e.x)+(Math.random()<.5?1.57:-1.57);for(let k=0;k<4;k++){const sx=e.x+Math.cos(a+k*.4)*16,sy=e.y+Math.sin(a+k*.4)*16;if(!blockedAt(sx,sy,e.t)){e.dtx=sx;e.dty=sy;e.dT=1.1;break}}}
   if((e.stk>=6&&d2<48*48)||e.stk>=12){stopMove(e);e.stk=0;return true}}
  else if(e.stk>0)e.stk--;e.stkD=dn}
 if(e.dT>0){e.dT-=dt;if(e.dT<=0){e.ptx=tx+.01;e.pT=1}steer(e,e.dtx,e.dty,dt,1);return false}
 let wx=tx,wy=ty;const P=e.path;
 if(P&&e.pi<P.length){e.lk-=dt;if(e.lk<=0){e.lk=.3;while(e.pi<P.length-2&&lineClear(e.x,e.y,P[e.pi+2],P[e.pi+3],4,e.t))e.pi+=2}
  wx=P[e.pi];wy=P[e.pi+1];if(dd(e.x,e.y,wx,wy)<30&&e.pi<P.length-2){e.pi+=2;wx=P[e.pi];wy=P[e.pi+1]}
  if(e.pi>=P.length-2&&dd(wx,wy,tx,ty)<100){wx=tx;wy=ty}}
 steer(e,wx,wy,dt,1);return false}
function routeTo(e,tx,ty,dt,arr){
 if(e.tunA){const a=e.tunA,b=e.tunB;if(a.dead||b.dead||a.prog<1||b.prog<1){e.tunA=e.tunB=null}else{
  if(goTo(e,a.x,a.y+2,dt,a.r+5)){fxTunnel(a.x,a.y);e.x=b.x+rr(-3,3);e.y=b.y+b.r+4;e.hidT=.45;e.hid=1;e.ptx=NaN;e.tunA=e.tunB=null;fxTunnel(b.x,b.y);sfx('tunnel',b.x,b.y)}return false}}
 return goTo(e,tx,ty,dt,arr)}
function planTunnel(e,tx,ty){e.tunA=e.tunB=null;if(e.d.fly)return;const bs=liveBlds('burrow');if(bs.length<2)return;let a=null,b=null,da=1e18,db=1e18;
 for(const o of bs){const d1=dd(e.x,e.y,o.x,o.y),d2=dd(tx,ty,o.x,o.y);if(d1<da){da=d1;a=o}if(d2<db){db=d2;b=o}}
 if(a===b)return;const direct=Math.sqrt(dd(e.x,e.y,tx,ty)),via=Math.sqrt(da)+Math.sqrt(db)+18;if(via<direct*.72){e.tunA=a;e.tunB=b}}

// ---------- damage ----------
function dmgMul(e,t){let m=1;if(e.t===0){if(G.frz>0)m*=1.15;if(G.lv>=6&&G.queen&&!G.queen.dead&&dd(e.x,e.y,G.queen.x,G.queen.y)<60*60)m*=1.15}
 else{if(e.s.vsBig&&t.s.big&&t.type!=='queen')m*=e.s.vsBig;if(e.s.flame&&t.d.swarm)m*=1.6;if(t.d.bld&&e.type==='mech')m*=1.4;m*=vxAura(e).dmg*(e.rly||1)}
 if(e.s.vsBld&&t.d.bld)m*=e.s.vsBld;if(e.s.vsMs&&t.sp&&(t.type==='mother'||t.type==='aegis'))m*=e.s.vsMs;
 if(e.s.pierce&&(t.s.ar||0)>=2)m*=1.35;return m}
// damage pipeline: armor, then side modifiers (brHurt for the brood, vxAura hp for VERTX), then the space layer (spHurt)
function hurt(t,amt,src,pierce){if(t.dead||t.hid)return;if(t.shield){fxShieldHit(t);return}let ar=pierce?0:(t.s.ar||0),a=amt-ar;if(a<amt*.3)a=amt*.3;
 if(t.t===0)a=brHurt(t,a,src);else if(!t.sp)a/=vxAura(t).hp;
 if(t.sp)a=spHurt(t,a,src);
 if(typeof frontArmor==='function')a=frontArmor(t,a,src);
 if(!(a>0))return;
 t.hp-=a;if(t.fl<=-.14)t.fl=.06;t.hurt=3;if(src&&src.t!==t.t){G.fightT=G.t;if(src.x!==undefined)src.rvT=G.t+FOGRV}
 if(t.t===G.pt&&!t.sp)hurtAlert(t);
 if(src&&src.s&&src.s.ls&&!src.dead&&src.hp<src.mhp)src.hp=Math.min(src.mhp,src.hp+a*src.s.ls);
 if(t.hp<=0)killE(t,src)}
// player-facing "under attack" alerts (only for the side the player controls)
function hurtAlert(t){if(G.pt){hHurt(t);return}
 if(t.type==='queen'){if(G.qAlertT<=0){toast('THE QUEEN IS UNDER ATTACK!',UIC.dn);ping(t.x,t.y);G.qAlertT=12;sfx('warn')}}
 else if(t.type==='drone'){if(G.dAlertT<=0){toast('DRONES UNDER ATTACK',UIC.wa);ping(t.x,t.y);G.dAlertT=16}}
 else if(t.d.bld&&G.bAlertT<=0){toast('THE HIVE IS UNDER ATTACK',UIC.wa);ping(t.x,t.y);G.bAlertT=16}}
function blast(x,y,r,dmg,team,src,hitAir){const h=GHEAD[1-team];
 const x0=clamp(((x-r-8)/GC)|0,0,GCW-1),x1=clamp(((x+r+8)/GC)|0,0,GCW-1),y0=clamp(((y-r-8)/GC)|0,0,GCH-1),y1=clamp(((y+r+8)/GC)|0,0,GCH-1);
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(o.dead||o.hid||o.untarg)continue;if(o.z>3&&!hitAir)continue;
  const lim=r+o.r,d=dd(x,y,o.x,o.y);if(d>lim*lim)continue;const f=1-.5*Math.sqrt(d)/lim;hurt(o,dmg*f,src)}}}
// Deaths work the same whoever plays which side: the brood harvests DNA/XP from dead VERTX units and
// VERTX earns bounties for dead brood. Only notifications depend on which side the player controls.
function killE(e,src,silent){if(e.dead)return;if(e.dom>0&&typeof elDomKill==='function')elDomKill(e);e.dead=1;e.hp=0;e.sel=0;if(e.d.bld)G.blkDirty=1;
 if(e.t===1)vxLost(e,silent);else broodLost(e,silent);brOnKill(e,src)}
function vxLost(e,silent){if(e.gone)return;const pb=!G.pt,v=e.d.dnaV||0;
 if(v){G.dna+=v;G.stats.dna+=v;addXP(v*.55);if(pb){floatT('+'+Math.max(1,Math.round(v)),e.x,e.y-8-e.z,UIC.mg);sfx('dna',e.x,e.y)}}
 if(pb)G.stats.kills++;else G.stats.lost++;
 if(e.type==='dropship'&&e.cargo&&e.cargo.length){const n=e.cargo.length;let b=0;for(const c of e.cargo)b+=DEF[c].dnaV||0;G.dna+=b;G.stats.dna+=b;
  if(pb){G.stats.kills+=n;toast('DROPSHIP DOWN WITH '+n+' TROOPS! +'+b+' DNA',UIC.ac)}else{G.stats.lost+=n;toast('DROPSHIP SHOT DOWN - '+n+' TROOPS LOST',UIC.dn)}e.cargo=null}
 if(e.type==='outpost'){G.bio+=60;addXP(25);if(pb){toast('OUTPOST DESTROYED! +40 DNA +60 BIOMASS',UIC.ac);shake(4)}}
 if(pb){if(e.type==='pylon')toast('SHIELD PYLON DOWN',UIC.ac);if(e.type==='probe')toast('SCOUT PROBE DESTROYED - VERTX IS BLIND',UIC.ac)}
 else if(e.d.bld&&e.type!=='hq'&&!e.d.wall)toast(e.d.nm+' LOST',UIC.dn);
 if(e.type==='hq'){if(G.hq===e)G.hq=null;fxBoom(e.x,e.y,20);shake(4);if(pb)toast('COMMAND POST DESTROYED!',UIC.ac);else banner('COMMAND POST DESTROYED','',UIC.dn)}
 if(e.type==='mother'){if(G.ms===e)G.ms=null;G.msDead=1}
 fxHumanDeath(e)}
function broodLost(e,silent){const pb=!G.pt,hb=HBOUNTY[e.type],b=silent?0:(hb!==undefined?hb:3);
 if(b){G.h.cr+=b;if(!pb)floatT('+'+Math.max(1,Math.round(b)),e.x,e.y-8-e.z,'#4fe3ff')}
 if(pb)G.stats.lost++;else G.stats.kills++;
 // a dead queen is reborn at a living heart 75 s later (queenTick); heart AND queen dead = VERTX wins (matchCheck)
 if(e.type==='queen'){fxQueenDeath(e);if(G.queen===e)G.queen=null;const h=G.heart,hl=h&&!h.dead;G.qT=hl?75:-1;shake(5);
  if(pb){banner('THE QUEEN IS DEAD',hl?'DEFEND THE HEART - A NEW QUEEN HATCHES IN 75S':'',UIC.dn);sfx('alarm')}else{banner('THE QUEEN IS DOWN!',hl?'A NEW QUEEN HATCHES IN 75S - KILL THE HEART':'',UIC.cy);sfx('level')}return}
 if(e.d.bld){creepMarkE(e,e.cr+2);e.cr=0;fxBigSplat(e.x,e.y,e.r);shake(3);sfx('splat',e.x,e.y);
  if(e.type==='heart'){const ql=G.queen&&!G.queen.dead;shake(6);if(pb){banner('THE HIVE HEART IS DEAD',ql?'PROTECT THE QUEEN AT ALL COSTS':'',UIC.dn);sfx('alarm')}else{banner('HIVE HEART DESTROYED',ql?'NOW KILL THE QUEEN':'',UIC.cy);sfx('level')}return}
  toast(pb?e.d.nm+' DESTROYED':e.d.nm+' DESTROYED +'+b+' CREDITS',pb?UIC.dn:UIC.cy)}
 else{fxSplat(e.x,e.y-e.z,e.r);sfx('splat',e.x,e.y)}
 if(e.type==='skitter'&&e.s.burst&&!silent){blast(e.x,e.y,e.s.bspl*.8,e.s.burst*.5,0,e);fxBurst(e.x,e.y)}}

// ---------- attacks ----------
function doAttack(e,t){const s=e.s,dmg=s.dmg*dmgMul(e,t);
 if(s.flame){flameCone(e,t,s.dmg);return}
 if(s.chain){vxArc(e,t,dmg);return}
 if(s.burst){blast(e.x,e.y,s.bspl,s.burst*(G.frz>0?1.15:1),0,e);fxBurst(e.x,e.y);sfx('splat',e.x,e.y);killE(e,null,1);return}
 if(s.melee){if(s.spl)blast(t.x,t.y,s.spl,dmg,e.t,e,s.air);else hurt(t,dmg,e,s.pierce);fxSlash(t.x,t.y-2-t.z,e.face,e.t);sfx('bite',e.x,e.y);if(e.chg>0){if(!t.d.bld&&t.type!=='mother')t.stun=Math.max(t.stun,1.2);e.chg=0;fxStun(t)}return}
 if(s.pr==='rail'){hurt(t,dmg,e,1);fxBeam(e.x+e.face*3,e.y-4-e.z,t.x,t.y-2-t.z,e.t?'#ff3b4a':'#ff5fae',.18);sfx('rail',e.x,e.y);return}
 fireProj(e,t,s.pr,dmg,s.spl||0,s.pierce?1:0);
 if(e.t===1){fxMuzzle(e);sfx(s.pr==='shell'?'shell':'gun',e.x,e.y)}else sfx(s.pr==='dart'?'dart':s.pr==='spore'?'spore':'acid',e.x,e.y)}
function flameCone(e,t,dmg){const ang=Math.atan2(t.y-e.y,t.x-e.x),h=GHEAD[0],R=e.s.rng+6;e.face=Math.cos(ang)<0?-1:1;
 const x0=clamp(((e.x-R)/GC)|0,0,GCW-1),x1=clamp(((e.x+R)/GC)|0,0,GCW-1),y0=clamp(((e.y-R)/GC)|0,0,GCH-1),y1=clamp(((e.y+R)/GC)|0,0,GCH-1);
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(o.dead||o.hid||o.z>3)continue;
  const dx=o.x-e.x,dy=o.y-e.y,d2=dx*dx+dy*dy,lim=R+o.r;if(d2>lim*lim)continue;let da=Math.atan2(dy,dx)-ang;while(da>Math.PI)da-=TAU;while(da<-Math.PI)da+=TAU;
  if(Math.abs(da)<.48||d2<25)hurt(o,dmg*(o.d.swarm?1.4:1),e)}}
 fxFlame(e.x+e.face*4,e.y-3,ang,R);sfx('flame',e.x,e.y)}

// ---------- per-entity update ----------
function updEnt(e,dt){
 if(e.fl>-1)e.fl-=dt;if(e.hurt>0)e.hurt-=dt;e.an+=dt;if(e.stim>0)e.stim-=dt;
 if(e.sp||e.asc)return;// space-layer entities (and units rising to / dropping from orbit, e.asc) are driven by spUpdate
 if(e.hidT>0){e.hidT-=dt;if(e.hidT<=0)e.hid=0;return}
 if(e.d.bld){updBld(e,dt);return}
 if(e.t===1&&!e.d.fly){if(e.slow>0)e.slow-=dt;if(((e.an*4)|0)%2===0&&inPool(e.x,e.y)){hurt(e,6*dt,null);e.inPool=1}}
 if(e.stun>0){e.stun-=dt;e.vx*=.8;e.vy*=.8;return}
 e.cd-=dt;
 if(e.raid){e.rtm-=dt;if(e.rtm<=0&&e.ord!=='move'){e.tgt=null;humanIdle(e)}}
 if(e.t===0){const bf=BRU[e.type];if(bf&&bf(e,dt))return}// brood behaviours (07d_brood.js)
 if(e.tj&&terWork(e,dt))return;// terrain work: drones overgrow, engineers demolish (07g_terra.js)
 switch(e.type){
  case'egg':e.tm-=dt;if(e.tm<=0){if(!brTakeRoom()){e.tm=0;e.wt=1;return}e.wt=0;setType(e,'larva');e.tm=1;fxHatch(e.x,e.y);sfx('hatch',e.x,e.y);G.sup=supUsed();brOnHatch(e,e)}return;
  case'larva':updLarva(e,dt);return;
  case'cocoon':e.tm-=dt;if(e.tm<=0)hatchCaste(e);return;
  case'drone':updDrone(e,dt);return;
  case'dropship':updDropship(e,dt);return;
  case'probe':updProbe(e,dt);return;
  case'medic':updMedic(e,dt);return;
  case'engineer':if(updEngineer(e,dt))return;break;
 }
 if(e.type==='queen'||e.t===0){if(e.hp<e.mhp){const reg=e.type==='queen'?(1.2+.5*G.lv)*(G.lv>=5?2:1):1;if(onCreep(e.x,e.y)||e.type==='queen')e.hp=Math.min(e.mhp,e.hp+reg*dt*(onCreep(e.x,e.y)?1:.25))}}
 if(e.s.heal&&e.t===0){e.heal-=dt;if(e.heal<=0){e.heal=.5;healAround(e,e.s.heal*.5,14)}}
 updCombat(e,dt)}

function updCombat(e,dt){const s=e.s;let t=e.tgt;
 if(t&&!canHit(e,t))t=e.tgt=null;
 e.scan-=dt;
 if(e.scan<=0){e.scan=.22+Math.random()*.12;
  if(e.ord!=='move'&&!(e.ord==='attack'&&t)){const range=e.ord==='hold'?(s.rng||0)+e.r+3:(s.sight||40);const n=findTarget(e,range);if(n)t=e.tgt=n;else if(e.ord==='attack')e.ord='amove'}}
 if(e.chcd>0)e.chcd-=dt;if(e.chg>0)e.chg-=dt;
 if(t){const dx=t.x-e.x,dy=t.y-e.y,dist=Math.sqrt(dx*dx+dy*dy),reach=(s.rng||0)+e.r+t.r;
  if(e.ord==='idle'&&e.type!=='queen'&&dd(e.x,e.y,e.gx,e.gy)>70*70){e.tgt=null;e.ord='move';e.tx=e.gx;e.ty=e.gy;e.ptx=NaN;return}
  if(e.type==='queen'&&e.ord==='idle'&&dd(e.x,e.y,e.gx,e.gy)>34*34){e.tgt=null;e.ord='move';e.tx=e.gx;e.ty=e.gy;e.ptx=NaN;return}
  if(dist<=reach){stopMove(e);e.face=dx<0?-1:1;
   if(s.vsBig){if(e.aim>0){e.aim-=dt;if(e.aim<=0){if(e.aimT===t&&canHit(e,t))doAttack(e,t);e.cd=s.cd;e.aimT=null}}else if(e.cd<=0){e.aim=.55;e.aimT=t}}
   else if(e.cd<=0){doAttack(e,t);if(!e.dead)e.cd=s.cd*(e.t===0&&G.frz>0?.7:1)*(e.stim>0?.55:1)}}
  else{e.aim=0;if(e.ord!=='hold'){let mul=1;if(s.charge&&e.chcd<=0&&dist<56&&dist>14){e.chg=.7;e.chcd=7;fxDust(e.x,e.y)}if(e.chg>0)mul=2.8;
    let pathy=false;if(!e.d.fly&&dist>12){e.lcT-=dt;if(e.lcT<=0){e.lcT=.25;e.lcV=lineClear(e.x,e.y,t.x,t.y,t.d.bld?t.r+8:5,e.t)?1:0}pathy=!e.lcV||(e.ord==='attack'&&dist>24)}
    if(pathy&&e.chg<=0)goTo(e,t.x,t.y,dt,1);else steer(e,t.x,t.y,dt,mul)}else stopMove(e)}
  return}
 e.aim=0;
 if(e.ord==='move'||e.ord==='amove'||e.ord==='attack'){if(routeTo(e,e.tx,e.ty,dt,4)){e.ord='idle';e.gx=e.x;e.gy=e.y;e.idleT=0}}
 else{stopMove(e);if(e.t===1){e.idleT+=dt;if(e.idleT>1.2){e.idleT=0;humanIdle(e)}}}}

function healAround(e,amt,r){for(const o of ENTS){if(o.dead||o.t!==e.t||o===e||o.hp>=o.mhp||o.sp)continue;if(dd(o.x,o.y,e.x,e.y)<(r+o.r)*(r+o.r)){o.hp=Math.min(o.mhp,o.hp+amt);if(Math.random()<.3)part(o.x+rr(-2,2),o.y-3-o.z,0,-12,.5,e.t?'#4fe3ff':'#ff5fae',1,1,0)}}}

function updLarva(e,dt){
 if(G.autoM&&e.tm<=0){e.tm=.6;const d=DEF[G.autoM];if(G.lv>=(d.lv||1)&&G.bio>=d.cost&&supUsed()+d.sup<=supCap()){brMorph(e,G.autoM,true);return}}
 e.tm-=dt;
 if(e.st==='move'){if(goTo(e,e.tx,e.ty,dt,3)){e.st='';e.gx=e.x;e.gy=e.y}return}
 if(e.st===''||e.st==='w'){e.idleT-=dt;if(e.idleT<=0){e.idleT=2+Math.random()*3;e.tx=e.gx+rr(-8,8);e.ty=e.gy+rr(-6,6);e.st='w'}if(goTo(e,e.tx,e.ty,dt,2))stopMove(e)}}
function morphLarva(e,caste,quiet){const d=DEF[caste];
 if(G.lv<(d.lv||1)){if(!quiet){toast('QUEEN LEVEL '+d.lv+' NEEDED',UIC.wa);sfx('err')}return false}
 if(G.bio<d.cost){if(!quiet){toast('NEED '+d.cost+' BIOMASS',UIC.wa);sfx('err')}return false}
 if(supUsed()+d.sup>supCap()){if(!quiet){toast(brSupWhy(caste),UIC.wa);sfx('err')}return false}
 G.bio-=d.cost;const wasSel=e.sel;setType(e,'cocoon');e.into=caste;e.tm=d.mt;e.sel=wasSel;sfx('morph',e.x,e.y);fxMorph(e.x,e.y);G.sup=supUsed();return true}
function hatchCaste(e){const c=e.into;setType(e,c);e.into='';G.stats.hatched++;addXP(c==='brute'?5:c==='drone'?1.5:2.5);fxHatch(e.x,e.y);sfx('hatch',e.x,e.y);
 if(c==='drone'){e.st='gather';e.node=nearestNode(e.x,e.y)}
 else if(G.rally&&!G.pt){const k=(Math.random()*20)|0;e.ord='amove';e.tx=G.rally.x+FORM[k*2];e.ty=G.rally.y+FORM[k*2+1];e.gx=e.tx;e.gy=e.ty;planTunnel(e,e.tx,e.ty)}
 else{e.ord='idle';e.gx=e.x;e.gy=e.y}
 if(G.tutHatch!==undefined)G.tutHatch++}

function updDrone(e,dt){const s=e.s;
 if(e.hp<e.mhp&&onCreep(e.x,e.y))e.hp=Math.min(e.mhp,e.hp+dt);
 if(s.heal){e.heal-=dt;if(e.heal<=0){e.heal=.5;healAround(e,s.heal*.5,14)}}
 switch(e.st){
 case'gather':{let n=e.node;
  if(e.carry>0){const dp=nearestDrop(e.x,e.y);if(!dp){e.st='idle';return}
   if(dd(e.x,e.y,dp.x,dp.y)<=(dp.r+e.r+3)*(dp.r+e.r+3)){G.bio+=e.carry;G.stats.bio+=e.carry;addXP(e.carry*.04);if(Math.random()<.25)sfx('bio',e.x,e.y);
    if(CAM&&Math.random()<.35)floatT('+'+Math.max(1,Math.round(e.carry)),dp.x+rr(-4,4),dp.y-dp.r-6,'#7cff4f');e.carry=0;e.ptx=NaN}
   else routeTo(e,dp.x,dp.y,dt,dp.r+e.r+2);return}
  if(!n||n.amt<1){n=e.node=nearestNode(e.x,e.y);e.ptx=NaN;if(!n){e.st='idle';return}}
  if(dd(e.x,e.y,n.x,n.y)<=(n.r+e.r+2)*(n.r+e.r+2)){stopMove(e);e.tm+=dt;if(((e.tm*6)|0)%3===0&&Math.random()<.2)part(n.x+rr(-3,3),n.y-3,rr(-6,6),-14,.4,'#7cff4f',1,1,20);
   if(e.tm>=s.gt){e.tm=0;const take=Math.min(s.carry,n.amt);n.amt-=take;e.carry=take;e.ptx=NaN}}
  else routeTo(e,n.x,n.y,dt,n.r+e.r+1);return}
 case'build':{const b=e.site;if(!b||b.dead||b.prog>=1){e.st='gather';e.site=null;return}
  if(dd(e.x,e.y,b.x,b.y)<=(b.r+e.r+4)*(b.r+e.r+4)){stopMove(e);const rate=(s.build||1)/b.d.bt;b.prog=Math.min(1,b.prog+dt*rate);b.hp=Math.min(b.mhp,b.hp+b.mhp*.9*dt*rate);
   if(Math.random()<.3)part(b.x+rr(-b.r,b.r),b.y-rr(0,b.r),rr(-8,8),-18,.5,pick(['#ff5fae','#7a2a72','#d8c9a0']),1,0,30);
   if(b.prog>=1)completeBld(b)}else routeTo(e,b.x,b.y,dt,b.r+e.r+3);return}
 case'move':if(routeTo(e,e.tx,e.ty,dt,3)){e.st='idle';e.tm=0}return;
 default:e.tm+=dt;stopMove(e);if(e.tm>2.5){e.tm=0;e.st='gather';e.node=nearestNode(e.x,e.y);e.ptx=NaN}}}

function completeBld(b){b.prog=1;b.hp=Math.max(b.hp,b.mhp*.9);addXP(8);fxHatch(b.x,b.y);sfx('build',b.x,b.y);if(!G.pt)toast(b.d.nm+' COMPLETE',UIC.ac);G.blkDirty=1;G.sup=supUsed();
 for(const e of ENTS)if(!e.dead&&e.type==='drone'&&e.site===b){e.st='gather';e.site=null;e.ptx=NaN}}

function updBld(e,dt){
 if(e.prog<1){if(e.t===0&&!e.rg){e.tm-=dt;if(e.tm<=0){e.tm=2;let has=false;for(const o of ENTS)if(!o.dead&&o.type==='drone'&&o.st==='build'&&o.site===e){has=true;break}
  if(!has){let b=null,bs=1e18;for(const o of ENTS)if(!o.dead&&o.type==='drone'&&o.st!=='build'){const s=dd(o.x,o.y,e.x,e.y);if(s<bs){bs=s;b=o}}if(b){b.st='build';b.site=e;b.ptx=NaN;b.carry=0}}}}return}
 if(e.t===0){
  if(e.d.creep&&e.cr<e.d.creep){const o=e.cr|0;e.cr=Math.min(e.d.creep,e.cr+dt*9);if((e.cr|0)!==o)creepMarkE(e,e.cr)}
  if(e.hp<e.mhp)e.hp=Math.min(e.mhp,e.hp+(e.type==='heart'?3:.6)*dt)}
 if(e.s.dmg&&e.s.rng){e.cd-=dt;e.scan-=dt;let t=e.tgt;if(t&&(!canHit(e,t)||dd(e.x,e.y,t.x,t.y)>(e.s.rng+t.r+2)*(e.s.rng+t.r+2)))t=e.tgt=null;
  if(!t&&e.scan<=0){e.scan=.3;t=e.tgt=findTarget(e,e.s.rng)}
  if(t&&e.cd<=0){doAttack(e,t);e.cd=e.s.cd;e.face=t.x<e.x?-1:1}}
 if(e.type==='outpost')hOutpost(e,dt)}

function updMedic(e,dt){let t=e.tgt;
 if(e.scan<=0||!t||t.dead||t.hp>=t.mhp){e.scan=.4;t=null;let bs=1e9;for(const o of ENTS){if(o.dead||o.t!==1||o===e||o.d.bld||o.d.fly||o.sp||o.hp>=o.mhp)continue;const d=dd(e.x,e.y,o.x,o.y);if(d<60*60){const sc=d*.02+o.hp/o.mhp*100;if(sc<bs){bs=sc;t=o}}}e.tgt=t}
 e.scan-=dt;
 if(t){if(dd(e.x,e.y,t.x,t.y)<=(e.s.rng)*(e.s.rng)){stopMove(e);if(e.cd<=0){e.cd=e.s.cd;t.hp=Math.min(t.mhp,t.hp+e.s.heal);fxBeam(e.x,e.y-4,t.x,t.y-3,'#4fe3ff',.12);part(t.x,t.y-6,0,-10,.5,'#4fe3ff',1,1,0)}}else{e.lcT-=dt;if(e.lcT<=0){e.lcT=.3;e.lcV=lineClear(e.x,e.y,t.x,t.y,4,e.t)?1:0}if(e.lcV)steer(e,t.x,t.y,dt,1);else goTo(e,t.x,t.y,dt,4)}return}
 updCombat(e,dt)}

// ---------- commands ----------
// brood army units (not workers, larvae, eggs, cocoons, the queen, space-layer units or units the player cannot command such as royals)
function isBrood(e){return e.t===0&&!e.d.bld&&!e.dead&&!e.sp&&e.type!=='drone'&&e.type!=='larva'&&e.type!=='egg'&&e.type!=='cocoon'&&e.type!=='ucocoon'&&e.type!=='queen'&&brCommandable(e)}
// can the player give this unit orders? (brood: brCommandable; VERTX: always)
function canCmd(e){return e.t===0?brCommandable(e):true}
// AI helper: send a group to x,y in formation (skips units already headed there)
function aiMove(list,x,y,mode){mode=mode||'amove';list.sort((a,b)=>dd(a.x,a.y,x,y)-dd(b.x,b.y,x,y));let k=0;
 for(const e of list){const tx=clamp(x+(FORM[k*2]||0),4,WW-4),ty=clamp(y+(FORM[k*2+1]||0),4,WH-4);k++;
  if(e.ord===mode&&dd(e.gx,e.gy,tx,ty)<36*36)continue;e.ord=mode;e.tx=tx;e.ty=ty;e.tgt=null;e.gx=tx;e.gy=ty;e.aim=0;e.ptx=NaN;if(e.t===0)planTunnel(e,tx,ty)}}
function movableSel(){return SEL.filter(e=>!e.dead&&!e.d.bld&&!e.sp&&e.type!=='egg'&&e.type!=='cocoon'&&e.type!=='ucocoon'&&e.type!=='dropship'&&canCmd(e))}
function cmdMove(x,y,mode){const us=movableSel();if(!us.length)return;us.sort((a,b)=>dd(a.x,a.y,x,y)-dd(b.x,b.y,x,y));
 let k=0;for(const e of us){const tx=clamp(x+(FORM[k*2]||0),4,WW-4),ty=clamp(y+(FORM[k*2+1]||0),4,WH-4);k++;
  if(e.type==='drone'||e.type==='larva'){e.st='move';e.tx=tx;e.ty=ty;e.site=null;e.nf=3;e.fle=0}else{e.ord=mode;e.tx=tx;e.ty=ty;e.tgt=null;e.gx=tx;e.gy=ty;e.aim=0;if(e.type==='engineer')e.site=null}
  e.ptx=NaN;if(e.t===0)planTunnel(e,tx,ty)}
 marker(x,y,mode==='move'?1:0);sfx('cmd')}
function cmdAttack(t){const us=movableSel().filter(e=>!e.s.noatk&&canHit(e,t));if(!us.length)return false;
 for(const e of us){e.ord='attack';e.tgt=t;e.tx=t.x;e.ty=t.y;e.ptx=NaN;e.gx=t.x;e.gy=t.y}marker(t.x,t.y,2);sfx('atk');return true}
function cmdStop(hold){for(const e of SEL){if(e.dead||e.d.bld||e.type==='dropship'||e.sp||!canCmd(e))continue;if(e.type==='drone'){e.st='idle';e.tm=-6}else{e.ord=hold?'hold':'idle';e.tgt=null;e.gx=e.x;e.gy=e.y;if(e.type==='engineer')e.site=null}e.vx=e.vy=0}sfx('cmd')}
function cmdGather(n){let any=false;for(const e of SEL)if(!e.dead&&e.type==='drone'){e.st='gather';e.node=n;e.ptx=NaN;e.nf=3;e.fle=0;any=true}if(any){marker(n.x,n.y,3);sfx('cmd')}return any}
function cmdHelpBuild(b){let any=false;const wk=G.pt?'engineer':'drone';for(const e of SEL)if(!e.dead&&e.type===wk){if(!G.pt){e.st='build';e.nf=3;e.fle=0}e.site=b;e.ptx=NaN;any=true}if(any){marker(b.x,b.y,3);sfx('cmd')}return any}
function startBuild(type,x,y){const d=DEF[type];
 if(G.bio<d.cost){toast('NEED '+d.cost+' BIOMASS',UIC.wa);sfx('err');return false}
 if(d.max&&countType(type,0)>=d.max){toast('ONLY ONE '+d.nm+' ALLOWED',UIC.wa);sfx('err');return false}
 if(!canBuildAt(type,x,y)){toast(d.anyw?'NEEDS A CLEAR SPOT':'MUST BUILD ON CLEAR CREEP',UIC.wa);sfx('err');return false}
 let dr=null,bs=1e18;for(const e of SEL)if(!e.dead&&e.type==='drone'){const s=dd(e.x,e.y,x,y);if(s<bs){bs=s;dr=e}}
 if(!dr)for(const e of ENTS)if(!e.dead&&e.type==='drone'&&e.st!=='build'){const s=dd(e.x,e.y,x,y);if(s<bs){bs=s;dr=e}}
 if(!dr){toast('NO DRONE AVAILABLE',UIC.wa);sfx('err');return false}
 brBuildAt(type,x,y,dr);marker(x,y,3);sfx('cmd');return true}
// core brood build order without UI (player and hive AI): pays, places the site, sends the drone. Returns the site or null.
function brBuildAt(type,x,y,dr){const d=DEF[type];if(!dr||G.bio<d.cost||(d.max&&countType(type,0)>=d.max)||!canBuildAt(type,x,y))return null;
 G.bio-=d.cost;const b=spawn(type,x,y);b.prog=.02;b.hp=Math.max(10,b.mhp*.1);b.cr=0;dr.st='build';dr.site=b;dr.ptx=NaN;G.blkDirty=1;return b}

// ---------- queen ----------
function layEgg(){const q=G.queen;if(!q||q.dead)return;
 if(G.layCd>0){sfx('err');return}
 const n=G.lv>=4?2:1;let laid=0;
 for(let i=0;i<n;i++){if(G.bio<10){if(!laid){toast('NEED 10 BIOMASS',UIC.wa);sfx('err')}break}
  if(countType('egg',0)>=brEggMax()){if(!laid){toast('TOO MANY EGGS - LET THEM HATCH',UIC.wa);sfx('err')}break}
  G.bio-=10;const ex=clamp(q.x-q.face*(q.r+3)+rr(-3,3),6,WW-6),ey=clamp(q.y+rr(-2,4)+i*3,6,WH-6);const egg=spawn('egg',ex,ey);egg.tm=brHatchTime(egg);egg.gx=ex;egg.gy=ey;laid++;
  for(let k=0;k<5;k++)part(ex,ey-2,rr(-12,12),rr(-20,-5),.5,pick(['#ff5fae','#7cff4f','#d8c9a0']),1,0,60)}
 if(laid){G.layCd=Math.max(.5,1.5-.15*G.lv);sfx('egg',q.x,q.y);G.sup=supUsed();G.tutEggs=(G.tutEggs||0)+laid}}
function scream(){const q=G.queen;if(!q||q.dead)return;if(G.scrCd>0){sfx('err');return}
 G.scrCd=30;const R=42+8*G.lv,dmg=10+6*G.lv;let hits=0;
 for(const o of ENTS){if(o.dead||o.t!==1||o.untarg||o.hid||o.sp)continue;const lim=R+o.r;if(dd(o.x,o.y,q.x,q.y)>lim*lim)continue;hurt(o,dmg,q);if(!o.d.bld&&o.type!=='dropship'){o.stun=Math.max(o.stun,2.4);fxStun(o)}hits++}
 fxRing(q.x,q.y-q.r,4,R,.6,'#ff5fae');fxRing(q.x,q.y-q.r,2,R*.7,.45,'#ffb3dc');shake(4);sfx('scream');G.stats.screams=(G.stats.screams||0)+1}
function frenzy(){if(G.lv<3){toast('FRENZY UNLOCKS AT QUEEN LEVEL 3',UIC.wa);sfx('err');return}if(G.frzCd>0){sfx('err');return}
 G.frz=8;G.frzCd=50;sfx('frenzy');for(const e of ENTS)if(!e.dead&&e.t===0&&!e.d.bld&&e.type!=='egg'&&e.type!=='larva'&&e.type!=='cocoon')fxRing(e.x,e.y-2,1,6,.4,'#ff3b4a');toast('FRENZY! THE BROOD RAGES',UIC.dn)}
function addXP(v){if(!G||G.over)return;G.xp+=v;while(G.lv<QMAX&&G.xp>=QXP[G.lv]){G.lv++;levelUp()}}
function levelUp(){const q=G.queen;const ratio=q?q.hp/q.mhp:1;recalcEff();applyHp();if(q&&!q.dead){q.mhp=q.s.hp;q.hp=Math.min(q.mhp,q.mhp*ratio+q.mhp*.3);q.r=q.s.r;fxRing(q.x,q.y-q.r,3,40,.8,'#ffe14d')}
 if(G.pt){toast('INTEL: THE ALIEN QUEEN GREW TO LEVEL '+G.lv,UIC.wa);return}banner('QUEEN ASCENDS - LEVEL '+G.lv,QPERK[G.lv],UIC.wa);sfx('level');shake(2)}
function applyHp(){for(const e of ENTS){if(e.dead||e.t!==0||(e.d.bld&&e.type!=='heart')||e.type==='queen')continue;const r=e.hp/e.mhp;e.mhp=e.s.hp;e.hp=Math.max(1,r*e.mhp);e.r=e.s.r}}
function buyMut(caste,i){const m=MUTS[caste][i];if(G.mut[caste])return false;if(G.dna<m.cost){toast('NEED '+m.cost+' DNA',UIC.wa);sfx('err');return false}
 G.dna-=m.cost;G.mut[caste]=m.id;recalcEff();applyHp();for(const e of ENTS)if(!e.dead&&e.type===caste)fxMorph(e.x,e.y);sfx('evolve');toast(DEF[caste].nm+' EVOLVED INTO '+m.nm,UIC.ac);addXP(10);return true}
function buyUpg(k){const l=G.up[k];if(l>=3)return false;const c=UPG[k].cost[l];if(G.dna<c){toast('NEED '+c+' DNA',UIC.wa);sfx('err');return false}
 G.dna-=c;G.up[k]++;recalcEff();applyHp();sfx('evolve');toast(UPG[k].nm+' '+['I','II','III'][l]+' GROWN',UIC.ac);addXP(6);return true}

// ---------- physics ----------
function physics(dt){
 for(const e of ENTS){if(e.dead||e.d.bld||e.hid||e.sp||e.type==='egg'||e.type==='cocoon'||e.type==='ucocoon')continue;e.x+=e.vx*dt;e.y+=e.vy*dt;if(e.type!=='dropship'&&e.type!=='mother')e.an+=Math.abs(e.vx)+Math.abs(e.vy)>4?dt*2:0}
 for(let i=0;i<ENTS.length;i++){const e=ENTS[i];if(e.dead||e.hid||e.d.bld||e.sp||e.bur||e.type==='dropship')continue;const fly=e.z>3;
  const cx=clamp((e.x/GC)|0,0,GCW-1),cy=clamp((e.y/GC)|0,0,GCH-1);
  for(let tm=0;tm<2;tm++){const h=GHEAD[tm];for(let oy=-1;oy<=1;oy++){const yy=cy+oy;if(yy<0||yy>=GCH)continue;for(let ox=-1;ox<=1;ox++){const xx=cx+ox;if(xx<0||xx>=GCW)continue;
   let j=h[yy*GCW+xx];while(j!==-1){const o=ENTS[j];const jj=j;j=GNEXT[j];if(o===e||o.dead||o.hid||o.bur||o.type==='mother'||o.type==='dropship'||(o.d.ovl&&e.t===0))continue;if(!o.d.bld&&jj<=i)continue;
    if((o.z>3)!==fly)continue;
    const dx=o.x-e.x,dy=o.y-e.y,lim=e.r+o.r+(o.d.bld?1:0),d2=dx*dx+dy*dy;if(d2>=lim*lim)continue;const d=Math.sqrt(d2)||.01,ov=(lim-d);
    const nx=d>.02?dx/d:Math.random()-.5,ny=d>.02?dy/d:Math.random()-.5;
    if(o.d.wall){if(!(o.d.gate&&e.t===1))wallPush(e,o)}else if(o.d.bld){e.x-=nx*ov;e.y-=ny*ov}
    else{const we=e.s.big?.25:(e.type==='egg'||e.type==='cocoon')?.15:.5,wo=o.s.big?.25:(o.type==='egg'||o.type==='cocoon')?.15:.5,tw2=we+wo;
     e.x-=nx*ov*(we/tw2);e.y-=ny*ov*(we/tw2);o.x+=nx*ov*(wo/tw2);o.y+=ny*ov*(wo/tw2)}}}}}}
 for(const e of ENTS){if(e.dead||e.d.bld||e.hid||e.sp)continue;if(e.z<=3){for(let k=0;k<MAP.rocks.length;k++){const rk=MAP.rocks[k];if(rk.ovg&&e.t===0)continue;const dx=e.x-rk.x,dy=e.y-rk.y,lim=rk.r+e.r;const d2=dx*dx+dy*dy;if(d2<lim*lim){const d=Math.sqrt(d2)||.01;e.x=rk.x+dx/d*lim;e.y=rk.y+dy/d*lim}}
  e.x=clamp(e.x,3,WW-3);e.y=clamp(e.y,3,WH-3)}}}
