// ===================== INVASION MODE: YOU COMMAND THE HUMANS =====================
// The player runs the VERTX side: credits from the mothership, troops bought on the ship and flown in by
// dropship, engineers that build command posts and defences off the creep, and orbital support.
// The hive is run by the hive AI (07e). Kill the hive heart and the queen to win; lose the mothership and the invasion fails.
// The shared VERTX economy/field mechanics live in 07_director.js (used by the VERTX AI too).
const HCOST={marine:25,raider:30,medic:35,engineer:40,flamer:45,sniper:50,mech:120,gunship:110};
const HUNITS=['marine','raider','medic','engineer','flamer','sniper','mech','gunship'];
const HLOAD={mech:3,gunship:3};
const HUTECH={marine:1,raider:1,medic:1,engineer:1,flamer:2,sniper:2,mech:3,gunship:4};
const HTECH=[{nm:'TECH I',ds:'MARINES, RAIDERS, MEDICS, TURRETS'},{nm:'TECH II',cost:150,ds:'FLAMERS, SNIPERS, OUTPOSTS'},{nm:'TECH III',cost:260,ds:'WALKERS, PYLONS, STIM PACKS'},{nm:'TECH IV',cost:400,ds:'GUNSHIPS, HEAVY STRIKES'}];
const HBLD={hq:{cost:300,bt:30,lv:1,lb:'CP'},turret:{cost:60,bt:10,lv:1,lb:'TURRET'},outpost:{cost:150,bt:22,lv:2,lb:'OUTPST'},pylon:{cost:130,bt:16,lv:3,lb:'PYLON'}};
const HARM={wpn:{nm:'RIFLING',ds:'+15% DAMAGE',cost:[60,120,200]},arm:{nm:'PLATING',ds:'+15% TROOP HEALTH',cost:[60,120,200]},med:{nm:'NANOMEDS',ds:'TROOPS HEAL OUT OF COMBAT',cost:[50,100,170]}};
const HORB={strike:{nm:'ORBITAL STRIKE',cost:80,cd:35,ds:'BLASTS A CIRCLE FROM ORBIT'},pod:{nm:'TURRET POD',cost:70,cd:30,ds:'DROPS A READY TURRET OFF CREEP'},medevac:{nm:'MEDEVAC',cost:60,cd:55,ds:'HEALS EVERY TROOP 60%'}};
const HBOUNTY={drone:5,skitter:4,spitter:6,brute:14,borer:8,royal:60,reaver:10,lancer:16,ultra:200,ucocoon:60,larva:1,egg:1,cocoon:3,queen:150,heart:0,sac:30,pit:30,tower:35,pool:50,burrow:25};
const ROMAN=['0','I','II','III','IV','V'];
const HKEYS={Space:'tpause',KeyP:'tpause',KeyM:'menu',Digit1:'s1',Digit2:'s2',Digit3:'s3',KeyZ:'army',KeyE:'hsel:eng',KeyQ:'hq',KeyT:'ship',KeyB:'build',KeyH:'hold',KeyX:'stop',KeyF:'stim',KeyR:'horb:strike',KeyC:'horb:pod',KeyV:'horb:medevac',KeyG:'rally'};
const HHINTS=['KILL THE HIVE HEART AND THE QUEEN TO WIN.','TAP SHIP TO BUY TROOPS AND DROP THEM IN.','DROPSHIPS LAND AT YOUR RALLY POINT.','ENGINEERS BUILD COMMAND POSTS, TURRETS AND OUTPOSTS OFF THE CREEP.','COMMAND POSTS EARN CREDITS. FUNDING RUNS OUT AFTER 5 MINUTES.','OUTPOSTS RAISE INCOME AND THE TROOP LIMIT.','A DEAD QUEEN IS REBORN AT THE HEART IN 75 SECONDS.','RAID FAR GUT PITS TO STARVE THE BROOD.','SPITTERS AND TOWERS SHOOT DROPSHIPS.','SNIPERS SHRED BRUTES. FLAMERS MELT SWARMS.','SPACE PAUSES THE BATTLE SO YOU CAN PLAN.'];
function hDefault(){return{cr:220,tech:1,arm:{wpn:0,arm:0,med:0},cd:{strike:0,pod:0,medevac:0,drop:0,stim:0},man:[],inc:0,hitT:-99,fundT:0,lz:null,intel:null,seen:0}}
function hLoadState(o){const d=hDefault();if(!o)return d;for(const k in d)if(o[k]!==undefined)d[k]=o[k];for(const k in o)if(d[k]===undefined)d[k]=o[k];d.arm=Object.assign(hDefault().arm,o.arm||{});d.cd=Object.assign(hDefault().cd,o.cd||{});if(!Array.isArray(d.man))d.man=[];return d}


// ---------- economy ----------
function hLoad(){let n=0;for(const c of G.h.man)n+=HLOAD[c]||1;return n}
function hPop(){let n=0;for(const e of ENTS){if(e.dead||e.t!==1||e.sp)continue;if(e.type==='dropship'){if(e.cargo)for(const c of e.cargo)n+=HLOAD[c]||1;continue}
  if(e.d.bld||e.type==='probe'||e.type==='mother'||e.type==='aegis'||e.type==='warhawk')continue;n+=HLOAD[e.type]||1}return n+hLoad()}
function hCap(){return Math.min(70,20+6*liveBlds('outpost').length+5*(G.h.tech-1))}
function hApplyHp(){for(const e of ENTS){if(e.dead||e.t!==1||e.d.bld)continue;const r=e.hp/e.mhp;e.s=EFF[e.type]||e.d;e.mhp=e.s.hp;e.hp=Math.max(1,r*e.mhp)}}

// what the hive attacks: the VERTX building nearest the heart, else the nearest VERTX ground unit (null when VERTX has nothing on the planet)
function hTarget(){const h=G.heart||G.queen,hx=h?h.x:WW/2,hy=h?h.y:WH/2;let b=null,bs=1e18,u=null,us=1e18;for(const e of ENTS){if(e.dead||e.t!==1||e.sp||e.hid)continue;const s=dd(e.x,e.y,hx,hy);if(e.d.bld){if(s<bs){bs=s;b=e}}else if(!e.d.fly&&s<us){us=s;u=e}}return b||u}
function hSpawnItem(it){if(it.k!=='pod')return;let x=it.x,y=it.y;if(!hCanBuild('turret',x,y)){const sp=hFindSpot('turret',x,y);if(!sp){G.h.cr+=HORB.pod.cost;if(G.pt)toast('POD ABORTED - NO ROOM TO LAND',UIC.wa);return}x=sp[0];y=sp[1]}
 spawn('turret',x,y);fxBoom(x,y,6);shake(2);sfx('boom',x,y);decal(x,y,1,true);G.blkDirty=1;for(let i=0;i<3;i++)fxBeam(x+rr(-2,2),y-120,x,y-4,'#4fe3ff',.3)}

// ---------- hooks called from the shared code ----------
function hHurt(t){const hs=G.h;hs.hitT=G.t;
 if(t.type==='hq'){if(G.qAlertT<=0){toast('THE COMMAND POST IS UNDER ATTACK!',UIC.dn);ping(t.x,t.y);G.qAlertT=12;sfx('warn')}}
 else if(t.d.bld){if(G.bAlertT<=0){toast(t.d.nm+' UNDER ATTACK',UIC.wa);ping(t.x,t.y);G.bAlertT=14}}
 else if(G.dAlertT<=0&&!inView(t,-6)){toast('TROOPS UNDER FIRE',UIC.wa);ping(t.x,t.y);G.dAlertT=14}}
function hLanded(u,d){const k=d.k=(d.k||0)+1,tx=clamp(d.lx+FORM[k*2],4,WW-4),ty=clamp(d.ly+10+FORM[k*2+1],4,WH-4);u.ord='amove';u.tx=tx;u.ty=ty;u.gx=tx;u.gy=ty;u.ptx=NaN}
function hBuildDone(b){b.prog=1;b.hp=Math.max(b.hp,b.mhp*.9);G.blkDirty=1;fxBoom(b.x,b.y,2);sfx('build',b.x,b.y);if(b.type==='outpost')b.heal=1;if(b.type==='hq')vxHQ();
 if(G.pt){toast(b.d.nm+' ONLINE',UIC.cy);if(b.type==='outpost')toast('INCOME AND TROOP LIMIT RAISED',UIC.cy);if(b.type==='hq')toast('+1.4 CREDITS PER SECOND',UIC.cy)}
 else if(b.type==='hq'){warnP('VERTX BUILT A COMMAND POST',UIC.wa);ping(b.x,b.y)}}
function hOutpost(e,dt){e.heal-=dt;if(e.heal<=0){e.heal=1;healAround(e,3,40)}}
function hTap(wx,wy){if(!UI.strike)return false;UI.sx=Math.round(wx);UI.sy=Math.round(wy);UI.sok=UI.strike===2?(hCanBuild('turret',UI.sx,UI.sy)?1:0):1;sfx('ui');return true}

// ---------- building ----------
function hCanBuild(type,x,y){const r=DEF[type].r;if(x<r+4||y<r+4||x>WW-r-4||y>WH-r-4)return false;if(!vxCanBuildAt(type,x,y))return false;
 for(let a=0;a<8;a++)if(onCreep(x+Math.cos(a*TAU/8)*r,y+Math.sin(a*TAU/8)*r*.8))return false;if(onCreep(x,y)||inPool(x,y))return false;
 for(const k of MAP.rocks)if(dd(x,y,k.x,k.y)<(k.r+r+2)*(k.r+r+2))return false;
 for(const n of G.fungus)if(dd(x,y,n.x,n.y)<(r+8)*(r+8))return false;
 for(const e of ENTS)if(!e.dead&&e.d.bld&&!e.sp&&dd(x,y,e.x,e.y)<(e.r+r+3)*(e.r+r+3))return false;
 return true}
function hFindSpot(type,x,y){x=Math.round(x);y=Math.round(y);if(hCanBuild(type,x,y))return[x,y];
 for(let rad=6;rad<90;rad+=5)for(let a=0;a<TAU;a+=.45){const px=Math.round(x+Math.cos(a)*rad),py=Math.round(y+Math.sin(a)*rad);if(hCanBuild(type,px,py))return[px,py]}return null}
// start a VERTX building at x,y: pays, spawns the site and sends engineers (eng: list; default = selected engineers, else the nearest one)
function hStartBuild(type,x,y,eng){const b0=HBLD[type],hs=G.h;
 if(hs.tech<b0.lv){toast(HTECH[b0.lv-1].nm+' NEEDED',UIC.wa);sfx('err');return false}
 if(hs.cr<b0.cost){toast('NEED '+b0.cost+' CREDITS',UIC.wa);sfx('err');return false}
 if(!hCanBuild(type,x,y)){toast('NEEDS CLEAR GROUND OFF THE CREEP',UIC.wa);sfx('err');return false}
 eng=eng||SEL.filter(e=>!e.dead&&e.type==='engineer');
 if(!eng.length){let b=null,bs=1e18;for(const e of ENTS)if(!e.dead&&e.type==='engineer'){const s=dd(e.x,e.y,x,y)+(e.site?1e6:0);if(s<bs){bs=s;b=e}}if(b)eng=[b]}
 if(!eng.length){toast('NO ENGINEERS - DROP ONE FROM THE SHIP',UIC.wa);sfx('err');return false}
 vxBuildAt(type,x,y,eng);marker(x,y,3);sfx('cmd');return true}
function hPick(type){const b0=HBLD[type],hs=G.h;
 if(hs.tech<b0.lv){toast(HTECH[b0.lv-1].nm+' NEEDED - RESEARCH IT ON THE SHIP',UIC.wa);sfx('err');return}
 if(hs.cr<b0.cost){toast('NEED '+b0.cost+' CREDITS',UIC.wa);sfx('err');return}
 let ox=s2wx(L.viewR/2),oy=s2wy((L.viewT+L.viewB)/2);const en=SEL.find(e=>!e.dead&&e.type==='engineer');if(en&&inView(en,-2)){ox=en.x;oy=en.y-14}
 const sp=hFindSpot(type,ox,oy);UI.place=type;if(sp){UI.px=sp[0];UI.py=sp[1];UI.pok=true;if(!inView({x:sp[0],y:sp[1]},-10))centerOn(sp[0],sp[1])}else{UI.px=Math.round(ox);UI.py=Math.round(oy);UI.pok=false}sfx('ui')}

// ---------- mothership orders ----------
function hLaunch(){const hs=G.h;if(!hs.man.length){toast('THE MANIFEST IS EMPTY - BUY TROOPS FIRST',UIC.wa);sfx('err');return}
 if(hs.cd.drop>0){toast('DROPSHIP READY IN '+Math.ceil(hs.cd.drop)+'S',UIC.wa);sfx('err');return}
 const c=vxHQ(),lz=hs.lz;let lx,ly;if(G.rally){lx=G.rally.x;ly=G.rally.y}else if(c&&!c.dead){lx=c.x;ly=c.y+c.r+16}else if(lz){lx=lz.x;ly=lz.y}else{lx=WW/2;ly=60}
 vxLaunch(lx,ly);sfx('drop');marker(lx,ly,1);ping(lx,ly);toast('DROPSHIP AWAY - LANDING AT THE '+(G.rally?'RALLY POINT':c?'COMMAND POST':'LANDING ZONE'),UIC.cy);SCR=''}
function hOrb(k){const o=HORB[k],hs=G.h;
 if(hs.cd[k]>0){toast(o.nm+' RECHARGING '+Math.ceil(hs.cd[k])+'S',UIC.wa);sfx('err');return}
 if(hs.cr<o.cost){toast('NEED '+o.cost+' CREDITS',UIC.wa);sfx('err');return}
 if(k==='medevac'){const n=vxOrb('medevac')-1;toast('MEDEVAC: '+n+' TROOPS PATCHED UP',UIC.cy);sfx('level');SCR='';return}
 SCR='';UI.strike=k==='strike'?1:2;UI.place='';UI.menu='';UI.rally=0;UI.sx=Math.round(s2wx(L.viewR/2));UI.sy=Math.round(s2wy((L.viewT+L.viewB)/2));UI.sok=k==='pod'?(hCanBuild('turret',UI.sx,UI.sy)?1:0):1;sfx('ui')}
function hFire(){const k=UI.strike===1?'strike':'pod',o=HORB[k],hs=G.h;
 if(!UI.sok){toast('PODS NEED CLEAR GROUND OFF THE CREEP',UIC.wa);sfx('err');return}
 if(hs.cr<o.cost||hs.cd[k]>0){toast('NEED '+o.cost+' CREDITS',UIC.wa);sfx('err');return}
 const x=UI.sx,y=UI.sy;UI.strike=0;vxOrb(k,x,y);sfx('beam')}

// ---------- actions (returns true when handled) ----------
function hAct(a,arg,lng,tap2){const hs=G.h;
 switch(a){
 case'army':case'hsel':{const eng=a==='hsel'&&arg!=='army';if(tap2&&SEL.length){const c=centroid(SEL);if(c)centerOn(c[0],c[1]);return true}
  const l=ENTS.filter(e=>eng?(!e.dead&&e.type==='engineer'):isArmy(e));if(!l.length){toast(eng?'NO ENGINEERS - ORDER ONE FROM THE SHIP':'NO TROOPS - ORDER SOME FROM THE SHIP',UIC.wa);sfx('err');return true}selectOnly(l);sfx('sel');return true}
 case'hive':{const h=G.heart;if(h&&!h.dead)centerOn(h.x,h.y);sfx('ui');return true}
 case'hq':{const c=vxHQ(),z=hs.lz;if(c){centerOn(c.x,c.y);selectOnly([c])}else if(z)centerOn(z.x,z.y);sfx('ui');return true}
 case'queen':return hAct('hq');
 case'hqueen':{const q=G.queen;if(q&&!q.dead)centerOn(q.x,q.y);else if(G.heart&&!G.heart.dead)centerOn(G.heart.x,G.heart.y);sfx('ui');return true}
 case'ship':SCR='ship';UI.shipTab=arg||UI.shipTab||'drop';UI.place='';UI.menu='';UI.strike=0;UI.rally=0;sfx('ui');return true;
 case'stab':UI.shipTab=arg;UI.sy=0;sfx('ui');return true;
 case'hbuy':{const u=arg,c=HCOST[u],need=HUTECH[u],ld=HLOAD[u]||1;
  if(hs.tech<need){toast(HTECH[need-1].nm+' NEEDED',UIC.wa);sfx('err');return true}
  if(hLoad()+ld>6){toast('MANIFEST FULL - LAUNCH IT',UIC.wa);sfx('err');return true}
  if(hPop()+ld>hCap()){toast('TROOP LIMIT - BUILD OUTPOSTS OR RESEARCH TECH',UIC.wa);sfx('err');return true}
  if(hs.cr<c){toast('NEED '+c+' CREDITS',UIC.wa);sfx('err');return true}
  vxBuy(u);sfx('ui');return true}
 case'hrem':{const i=arg|0,u=hs.man[i];if(u){hs.man.splice(i,1);hs.cr+=HCOST[u];sfx('ui2')}return true}
 case'hlaunch':hLaunch();return true;
 case'harm':{const l=hs.arm[arg];if(l>=3)return true;const c=HARM[arg].cost[l];if(hs.cr<c){toast('NEED '+c+' CREDITS',UIC.wa);sfx('err');return true}
  vxArmory(arg);toast(HARM[arg].nm+' '+ROMAN[hs.arm[arg]]+' INSTALLED',UIC.cy);sfx('evolve');return true}
 case'horb':hOrb(arg);return true;
 case'hfire':hFire();return true;
 case'htech':{const n=hs.tech;if(n>=HTECH.length)return true;const c=HTECH[n].cost;if(hs.cr<c){toast('NEED '+c+' CREDITS',UIC.wa);sfx('err');return true}
  vxTech();banner(HTECH[n].nm+' UNLOCKED',HTECH[n].ds,UIC.cy);sfx('level');return true}
 case'stim':{if(hs.tech<3){toast('STIM PACKS NEED TECH III',UIC.wa);sfx('err');return true}if(hs.cd.stim>0){sfx('err');return true}let n=0;
  n=vxStim(SEL);
  if(n){toast('STIM! '+n+' TROOPS FIGHT HARDER',UIC.dn);sfx('frenzy')}else{toast('SELECT INFANTRY TO STIM',UIC.wa);sfx('err')}return true}
 case'hrepair':{const en=SEL.filter(e=>!e.dead&&e.type==='engineer');if(!en.length)return true;const c=centroid(en);let b=null,bs=1e18;
  for(const o of ENTS)if(!o.dead&&o.t===1&&o.d.bld&&(o.hp<o.mhp*.97||o.prog<1)){const s=dd(o.x,o.y,c[0],c[1]);if(s<bs){bs=s;b=o}}
  if(!b){toast('NOTHING NEEDS REPAIR',UIC.ac);return true}for(const e of en){e.site=b;e.ptx=NaN}marker(b.x,b.y,3);sfx('cmd');return true}
 case'bpick':hPick(arg);return true;
 case'vclear':{const us=SEL.filter(e=>vxIsArmy(e)&&!e.s.noatk),c=centroid(us);if(c)vxClear(us,c[0],c[1]);else{toast('SELECT TROOPS TO CLEAR WITH',UIC.wa);sfx('err')}return true}
 case'bok':if(UI.place&&hStartBuild(UI.place,UI.px,UI.py)){UI.place='';UI.menu=''}return true;
 case'retreat':{const c=vxHQ(),z=hs.lz;if(c||z){const keep=SEL.slice();if(c)cmdMove(c.x,c.y+c.r+14,'move');else cmdMove(z.x,z.y,'move');selectOnly(keep)}return true}
 case'build':{if(!SEL.some(e=>!e.dead&&e.type==='engineer')){const l=ENTS.filter(e=>!e.dead&&e.type==='engineer');if(l.length)selectOnly(l)}UI.menu=UI.menu==='build'?'':'build';UI.place='';UI.strike=0;sfx('ui');return true}
 case'egg':case'scream':case'frenzy':case'evolve':case'larva':case'drone':case'call':case'morph':case'gather':return true}
 return false}

// ---------- HUD + command panel ----------
function hHUD(){const hs=G.h,y=L.top,bh=L.btnH;hudBar();const x0=3+SAFE.l,ty=y+3;let x=x0;
 ctx.fillStyle='#1a6f8a';ctx.fillRect(x+1,ty-1,4,7);ctx.fillRect(x,ty,6,5);ctx.fillStyle='#4fe3ff';ctx.fillRect(x+1,ty,4,5);ctx.fillStyle='#c9f8ff';ctx.fillRect(x+2,ty+1,1,3);x+=9;
 const cs=''+Math.floor(hs.cr);txt(cs,x,ty,'#4fe3ff');x+=tw(cs)+5;
 const p=hPop(),cp=hCap(),ps='POP '+p+'/'+cp;txt(ps,x,ty,p>=cp?UIC.wa:'#e8d7a8');x+=tw(ps)+5;const rx=hudRight(y,bh),cw=32,lim=rx-cw-3;{const ts='T'+ROMAN[hs.tech];if(x+tw(ts)<=lim)txt(ts,x,ty,UIC.ac)}
 // line 2: BOARD FUNDING countdown while it lasts, else the match clock
 const ws=hs.fundT>0?'FUNDING '+fmtT(hs.fundT):fmtT(G.stats.time),wc=hs.fundT>0?(hs.fundT<=20&&((NOW*3)|0)%2?UIC.wa:'#4fe3ff'):UIC.dim;txt(ws,x0,ty+8,wc);
 button(rx-cw,y,cw,bh,'SHIP','ship',0,32,hs.man.length?hLoad()+'/6':'BUY','#c9f8ff');
 // status strip: mothership | hive heart | queen
 const m=G.ms,h=G.heart,q=G.queen,qy=L.hudB+3,qx=3+SAFE.l,hw=34,pw=hw*3+14;panel(qx,qy,pw,14,'rgba(6,12,22,.85)',UIC.bd);
 const cell=(cx,lb,col,f,hit,alt)=>{txt(lb,cx,qy+2,col);if(f===null){txt(alt,cx,qy+8,UIC.ac);return}txt(Math.ceil(f*100)+'',cx+hw,qy+2,UIC.dim,1,2);
  ctx.fillStyle='#10131f';ctx.fillRect(cx,qy+9,hw,3);ctx.fillStyle=hit?'#fff':f>.25?col:(((NOW*4)|0)%2?'#ff3b4a':'#fff');ctx.fillRect(cx,qy+9,Math.ceil(hw*f),3)};
 let cx=qx+2;cell(cx,'MS','#4fe3ff',m&&!m.dead?m.hp/m.mhp:null,m&&m.fl>0,'-');
 cx+=hw+5;ctx.fillStyle='#1f2a44';ctx.fillRect(cx-3,qy+2,1,10);cell(cx,'HIVE','#ff8fd0',h&&!h.dead?h.hp/h.mhp:null,h&&h.fl>0,'ASH');
 cx+=hw+5;ctx.fillStyle='#1f2a44';ctx.fillRect(cx-3,qy+2,1,10);cell(cx,'QUEEN','#ffe14d',q&&!q.dead?q.hp/q.mhp:null,q&&q.fl>0,G.qT>0?'IN '+Math.ceil(G.qT)+'S':'DEAD');
 button(qx,qy,hw+5,14,'','hq',0,256);button(qx+hw+5,qy,hw+5,14,'','hive',0,256);button(qx+hw*2+10,qy,hw+4,14,'','hqueen',0,256);
 drawMinimap();drawZoomBtns()}
function orbT(k,lb){const o=HORB[k],hs=G.h,cd=hs.cd[k];return[lb,'horb',k,cd>0||hs.cr<o.cost?1:0,cd>0?Math.ceil(cd)+'S':o.cost+'',cd>0?UIC.dim:hs.cr>=o.cost?'#4fe3ff':UIC.dn,cd/o.cd]}
function stimT(){const hs=G.h,lock=hs.tech<3;return['STIM','stim',0,lock||hs.cd.stim>0?1:0,lock?'T III':hs.cd.stim>0?Math.ceil(hs.cd.stim)+'S':'READY',lock?UIC.wa:hs.cd.stim>0?UIC.dim:UIC.dn,hs.cd.stim/20]}
function hPanelLists(){const hs=G.h,ne=countType('engineer',1),r1=[['ARMY','army',0,0],['ENGNR','hsel','eng',ne?0:1,ne?'X'+ne:'',UIC.cy],['HQ','hq',0,0],['SHIP','ship',0,0,hs.man.length?hLoad()+'/6':'',UIC.cy],['RALLY','rally',0,UI.rally||G.rally?4:0]];
 let r2;const sk=selKind();
 if(UI.place)r2=[['PLACE','bok',0,UI.pok?32:1,HBLD[UI.place].cost+' CR','#4fe3ff'],['CANCEL','bx',0,16]];
 else if(UI.strike){const o=HORB[UI.strike===1?'strike':'pod'];r2=[['FIRE','hfire',0,UI.sok?32:1,o.cost+' CR','#4fe3ff'],['CANCEL','bx',0,16]]}
 else if(UI.rally)r2=[['CLEAR RALLY','rallyclr',0,G.rally?0:1],['CANCEL','bx',0,16]];
 else if(UI.menu==='build'){r2=['hq','turret','outpost','pylon'].map(t=>{const b=HBLD[t],lock=hs.tech<b.lv;return[b.lb,'bpick',t,lock||hs.cr<b.cost?1:0,lock?'T'+ROMAN[b.lv]:''+b.cost,lock?UIC.wa:hs.cr>=b.cost?'#4fe3ff':UIC.dn]});r2.push(['X','bx',0,16])}
 else if(sk==='eng')r2=[['BUILD','build',0,0],['REPAIR','hrepair',0,0],['STOP','stop',0,0],['HOME','retreat',0,0],['CLEAR','clear',0,0]];
 else if(sk==='army')r2=[['STOP','stop',0,0],['HOLD','hold',0,0],['HOME','retreat',0,0],stimT(),['CLEAR','vclear',0,0],['X','clear',0,16]];
 else r2=[orbT('strike','STRIKE'),orbT('pod','POD'),orbT('medevac','MEDVAC'),['BUILD','build',0,0],['TECH','ship','tech',0,'T'+ROMAN[hs.tech],UIC.ac]];
 return[r1,r2]}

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
function drawHQ(e,x,y,t,wh){dS('hq',((t*2+e.id)|0)%2,x,y,false,wh);
 if(((t*2)|0)%2){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.4;const g=glowSpr(3,'#4fe3ff'),gw=g.lw||g.width,gh=g.lh||g.height;dImg(g,rnd(x+4-gw/2),rnd(y-18-gh/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}}

// ---------- the mothership screen ----------
function scrShip(){dimBg(.95,'#03040c');const hs=G.h,tab=UI.shipTab||'drop',land=L.land&&W-SAFE.l-SAFE.r>=300;
 for(let i=0;i<70;i++){const sx=((i*97.31+NOW*(3+(i%4)*4))%(W+4))-2,sy=(i*57.17+i*i*.31)%H;ctx.fillStyle=i%9===0?'#4fe3ff':i%4===0?'#c9f8ff':'#3a4466';ctx.fillRect(sx|0,sy|0,1,1)}
 let lx,lw,rx,rw;if(land){const aw=W-SAFE.l-SAFE.r-14;lw=Math.min(170,Math.floor((aw-10)*.45));rw=Math.min(210,aw-lw-10);lx=SAFE.l+7+((aw-lw-rw-10)>>1);rx=lx+lw+10}else{lx=rx=mX();lw=rw=mW()}
 const mb=(x,w,y,lb,a,g,fl,sub,sc2)=>{button(x,y,w,bH(),lb,a,g,fl,sub,sc2);return y+bH()+5},lc=lx+(lw>>1),rc=rx+(rw>>1);
 let y=L.top+6;const vh=clamp(Math.round(lw*.42),48,land?78:84);drawSpaceView(lx,y,lw,vh);rectO(lx-1,y-1,lw+2,vh+2,UIC.bd2);
 y+=vh+7;txt('MOTHERSHIP VANGUARD',lc,y,'#4fe3ff',1,1,UIC.sh);y+=8;
 const st=Math.floor(hs.cr)+' CREDITS - POP '+hPop()+'/'+hCap()+' - TECH '+ROMAN[hs.tech];
 if(tw(st)<=lw)txt(st,lc,y,UIC.tx,1,1);else{txt(Math.floor(hs.cr)+' CREDITS',lc,y,UIC.tx,1,1);y+=8;txt('POP '+hPop()+'/'+hCap()+' - TECH '+ROMAN[hs.tech],lc,y,UIC.tx,1,1)}y+=10;
 let ry=land?L.top+6:y;
 const tabs=[['DROP','drop'],['ARMORY','arm'],['ORBIT','orb'],['TECH','tech']],tb=Math.floor((rw-9)/4);
 tabs.forEach((t,i)=>button(rx+i*(tb+3),ry,tb,L.btnH,t[0],'stab',t[1],tab===t[1]?4:0));ry+=L.btnH+6;
 const note=(m)=>{const l=wrap(m,rw);l.forEach((s2,i)=>txt(s2,rc,ry+i*7,UIC.dim,1,1));ry+=l.length*7+6};
 if(tab==='drop'){const bw=(rw-3)>>1,bh2=bH()+2;
  HUNITS.forEach((u,i)=>{const c=i%2,r=(i/2)|0,lock=hs.tech<HUTECH[u],ok=!lock&&hs.cr>=HCOST[u];
   button(rx+c*(bw+3),ry+r*(bh2+3),bw,bh2,DEF[u].nm,'hbuy',u,ok?0:1,lock?'TECH '+ROMAN[HUTECH[u]]:HCOST[u]+' CR'+(HLOAD[u]?' - 3 SEATS':''),lock?UIC.wa:ok?'#4fe3ff':UIC.dn)});
  ry+=4*(bh2+3)+3;let my2=land?y:ry;
  txt('MANIFEST '+hLoad()+'/6',lx,my2,UIC.dim);txt('TAP A SEAT TO REFUND',lx+lw,my2,UIC.dk,1,2);my2+=9;
  const sb=Math.floor((lw-15)/6);for(let i=0;i<6;i++){const u=hs.man[i],bx=lx+i*(sb+3);if(u){button(bx,my2,sb,sb,'','hrem',i,0);const sp=SPR[u].f[0],k=Math.max(1,Math.min(3,Math.floor((sb-2)/Math.max(sp.width,sp.height))));ctx.drawImage(sp,bx+((sb-sp.width*k)>>1),my2+((sb-sp.height*k)>>1),sp.width*k,sp.height*k)}else{ctx.fillStyle='#0c0f1c';ctx.fillRect(bx,my2,sb,sb);rectO(bx,my2,sb,sb,'#1f2a44')}}
  my2+=sb+6;const cd=hs.cd.drop;my2=mb(lx,lw,my2,'LAUNCH DROPSHIP','hlaunch',0,hs.man.length&&cd<=0?32:1,cd>0?'NEXT DROPSHIP IN '+Math.ceil(cd)+'S':G.rally?'LANDS AT YOUR RALLY POINT':vxHQ()?'LANDS AT THE COMMAND POST':'LANDS AT THE LANDING ZONE',cd>0?UIC.wa:UIC.dim);
  if(land)y=my2;else ry=my2}
 else if(tab==='arm'){for(const k in HARM){const a=HARM[k],l=hs.arm[k],mx2=l>=3,c=mx2?0:a.cost[l];
   ry=mb(rx,rw,ry,mx2?a.nm+' III':a.nm+' '+(l?ROMAN[l]+' > ':'')+ROMAN[l+1],'harm',k,mx2?4:hs.cr>=c?0:1,mx2?'FULLY UPGRADED':a.ds+' - '+c+' CR',mx2?UIC.ac:hs.cr>=c?'#4fe3ff':UIC.dn)}
  note('UPGRADES REACH EVERY TROOP, EVEN THOSE ALREADY FIGHTING.')}
 else if(tab==='orb'){for(const k in HORB){const o=HORB[k],cd=hs.cd[k],ok=cd<=0&&hs.cr>=o.cost;
   ry=mb(rx,rw,ry,o.nm,'horb',k,ok?0:1,cd>0?'RECHARGING '+Math.ceil(cd)+'S':o.ds+' - '+o.cost+' CR',cd>0?UIC.wa:ok?'#4fe3ff':UIC.dn)}
  note(hs.tech>=4?'HEAVY STRIKES ARMED: WIDER AND DEADLIER.':'STRIKE AND POD ASK YOU TO AIM ON THE MAP. TECH IV ARMS HEAVY STRIKES.')}
 else{for(let i=0;i<4;i++){const T=HTECH[i],have=hs.tech>i,next=hs.tech===i;
   if(have){panel(rx,ry,rw,bH(),'#0c1a14',UIC.ac);txt(T.nm+' - ONLINE',rx+5,ry+4,UIC.ac);txt(T.ds,rx+5,ry+12,UIC.dim);ry+=bH()+5}
   else ry=mb(rx,rw,ry,'RESEARCH '+T.nm,next?'htech':'none',0,next?(hs.cr>=T.cost?32:0):1,T.ds+' - '+T.cost+' CR',next?(hs.cr>=T.cost?'#d4ff9a':UIC.dn):UIC.dk)}
  note('HIGHER TECH ALSO RAISES INCOME AND TROOP LIMIT')}
 if(!land)y=ry;const lt=UI.lt,tm=Math.floor((lw-4)/4);if(lt&&NOW-lt.t<2.5)txt(lt.s.length>tm?lt.s.slice(0,tm):lt.s,lc,y,lt.c,1,1);y+=10;
 y=mb(lx,lw,y,'BACK TO BATTLE','back',0,32);if(land&&ry>y)UI.mY=Math.max(UI.mY||0,ry)}
