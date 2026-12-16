// ===================== INVASION MODE: YOU COMMAND THE HUMANS =====================
// The player runs the human side: a Command Post that earns credits, troops bought on the mothership
// and flown in by dropship, engineers that build defences off the creep, and orbital support.
// The hive is run by an AI that grows its brood and sends ever bigger swarms at the base.
// Destroy the Hive Heart to win. Lose the Command Post and the invasion fails.
const HCOST={marine:25,raider:30,medic:35,engineer:40,flamer:45,sniper:50,mech:120,gunship:110};
const HUNITS=['marine','raider','medic','engineer','flamer','sniper','mech','gunship'];
const HLOAD={mech:3,gunship:3};
const HUTECH={marine:1,raider:1,medic:1,engineer:1,flamer:2,sniper:2,mech:3,gunship:4};
const HTECH=[{nm:'TECH I',ds:'MARINES, RAIDERS, MEDICS, TURRETS'},{nm:'TECH II',cost:150,ds:'FLAMERS, SNIPERS, OUTPOSTS'},{nm:'TECH III',cost:260,ds:'WALKERS, PYLONS, STIM PACKS'},{nm:'TECH IV',cost:400,ds:'GUNSHIPS, HEAVY STRIKES'}];
const HBLD={turret:{cost:60,bt:10,lv:1,lb:'TURRET'},outpost:{cost:150,bt:22,lv:2,lb:'OUTPST'},pylon:{cost:130,bt:16,lv:3,lb:'PYLON'}};
const HARM={wpn:{nm:'RIFLING',ds:'+15% DAMAGE',cost:[60,120,200]},arm:{nm:'PLATING',ds:'+15% TROOP HEALTH',cost:[60,120,200]},med:{nm:'NANOMEDS',ds:'TROOPS HEAL OUT OF COMBAT',cost:[50,100,170]}};
const HORB={strike:{nm:'ORBITAL STRIKE',cost:80,cd:35,ds:'BLASTS A CIRCLE FROM ORBIT'},pod:{nm:'TURRET POD',cost:70,cd:30,ds:'DROPS A READY TURRET OFF CREEP'},medevac:{nm:'MEDEVAC',cost:60,cd:55,ds:'HEALS EVERY TROOP 60%'}};
const HBOUNTY={drone:5,skitter:4,spitter:6,brute:14,flyer:10,larva:1,egg:1,cocoon:3,queen:150,sac:30,pit:30,tower:35,pool:50,burrow:25};
const HDIF=[{bio:.3,first:260,gap:175,feral:.6,bonus:25,cap:12,capN:2.5},{bio:.6,first:220,gap:145,feral:1,bonus:45,cap:18,capN:3.5},{bio:1,first:180,gap:120,feral:1.4,bonus:70,cap:26,capN:5}];
const ROMAN=['0','I','II','III','IV'];
const HKEYS={Space:'tpause',KeyP:'tpause',KeyM:'menu',Digit1:'s1',Digit2:'s2',Digit3:'s3',KeyZ:'army',KeyE:'hsel:eng',KeyQ:'hq',KeyT:'ship',KeyB:'build',KeyH:'hold',KeyX:'stop',KeyF:'stim',KeyR:'horb:strike',KeyC:'horb:pod',KeyV:'horb:medevac',KeyG:'rally'};
const HHINTS=['DESTROY THE HIVE HEART TO WIN.','TAP SHIP TO BUY TROOPS AND DROP THEM IN.','DROPSHIPS LAND AT YOUR RALLY POINT.','ENGINEERS BUILD TURRETS AND OUTPOSTS OFF THE CREEP.','OUTPOSTS RAISE INCOME AND THE TROOP LIMIT.','KILL THE QUEEN TO STALL THE HIVE FOR 75 SECONDS.','RAID FAR GUT PITS TO STARVE THE BROOD.','SPITTERS, WINGLINGS AND TOWERS SHOOT DROPSHIPS.','SNIPERS SHRED BRUTES. FLAMERS MELT SWARMS.','SPACE PAUSES THE BATTLE SO YOU CAN PLAN.'];
function hDefault(){return{cr:220,tech:1,arm:{wpn:0,arm:0,med:0},cd:{strike:0,pod:0,medevac:0,drop:0,stim:0},man:[],sw:{n:0,t:HDIF[G.diff].first,ph:'wait',a:0,s0:0,warn:0,ck:0},qT:0,inc:0,hitT:-99,hb:0,def:0}}
function hLoadState(o){const d=hDefault();if(!o)return d;for(const k in d)if(o[k]!==undefined)d[k]=o[k];d.arm=Object.assign(hDefault().arm,o.arm||{});d.cd=Object.assign(hDefault().cd,o.cd||{});d.sw=Object.assign(hDefault().sw,o.sw||{});if(!Array.isArray(d.man))d.man=[];return d}

// ---------- setup ----------
function newInvasion(diff,slot,seed){newG(diff,seed);G.slot=slot||1;G.mode='human';G.pt=1;G.tut=-1;G.h=hDefault();recalcEff();G.bio=120;
 const hx=MAP.hx,hy=MAP.hy,h=spawn('heart',hx,hy);h.cr=h.d.creep;h.mhp=h.hp=2600;G.heart=h;
 const q=spawn('queen',hx,hy+17);G.queen=q;
 for(let i=0;i<4;i++){const a=-1+i*.8,d=spawn('drone',hx+Math.cos(a)*16,hy+Math.sin(a)*14);d.st='gather';d.node=nearestNode(d.x,d.y)}
 for(let i=0;i<4;i++){const s=spawn('skitter',hx+rr(-14,14),hy-16+rr(-4,4));s.gx=s.x;s.gy=s.y}
 creepMark(0,0,WW,WH);creepFlush();
 const ts=findBuildSpot('tower',hx,hy-26);if(ts)spawn('tower',ts[0],ts[1]);
 const lz=MAP.lz.N,sp=hFindSpot('hq',lz.x,Math.max(50,lz.y+26))||[lz.x,60],c=spawn('hq',sp[0],sp[1]);G.hq=c;
 for(let i=0;i<8;i++){const ty=i<5?'marine':i<7?'engineer':'medic',u=spawn(ty,clamp(c.x+FORM[(i+1)*2],6,WW-6),clamp(c.y+c.r+12+FORM[(i+1)*2+1],6,WH-6));u.gx=u.x;u.gy=u.y}
 rebuildBlockS();G.sup=supUsed();
 centerOn(c.x,c.y+34);MODE='game';SCR='';AU.battle=0;
 checkpoint();autosave();
 banner('THE INVASION BEGINS',DIFF[G.diff].nm+' - DESTROY THE HIVE HEART',UIC.cy);toast('TAP SHIP TO ORDER MORE TROOPS',UIC.cy)}

// ---------- economy ----------
function hLoad(){let n=0;for(const c of G.h.man)n+=HLOAD[c]||1;return n}
function hPop(){let n=0;for(const e of ENTS){if(e.dead||e.t!==1)continue;if(e.type==='dropship'){if(e.cargo)for(const c of e.cargo)n+=HLOAD[c]||1;continue}
  if(e.d.bld||e.type==='probe'||e.type==='mother')continue;n+=HLOAD[e.type]||1}return n+hLoad()}
function hCap(){return Math.min(70,20+6*liveBlds('outpost').length+5*(G.h.tech-1))}
function hIncome(){return 1.5+liveBlds('outpost').length+(G.h.tech-1)*.3}
function hApplyHp(){for(const e of ENTS){if(e.dead||e.t!==1||e.d.bld)continue;const r=e.hp/e.mhp;e.s=EFF[e.type]||e.d;e.mhp=e.s.hp;e.hp=Math.max(1,r*e.mhp)}}

// ---------- per-frame ----------
function hUpdate(dt){const hs=G.h,D=G.dir,dif=HDIF[G.diff];
 for(let i=D.strikes.length-1;i>=0;i--){const s=D.strikes[i],o=s.t;s.t-=dt;if(((o*3)|0)!==((s.t*3)|0))sfx('strike');if(s.t<=0){strikeHit(s);D.strikes.splice(i,1)}}
 for(let i=D.q.length-1;i>=0;i--){const it=D.q[i];it.t-=dt;if(it.k==='pod'&&Math.random()<.5)part(it.x+rr(-2,2),it.y-it.t*50,0,30,.2,'#4fe3ff',1,1,0);if(it.t<=0){D.q.splice(i,1);hSpawnItem(it)}}
 for(const k in hs.cd)if(hs.cd[k]>0)hs.cd[k]=Math.max(0,hs.cd[k]-dt);
 hs.inc+=dt;if(hs.inc>=1){hs.inc-=1;const v=hIncome();hs.cr+=v;G.bio+=dif.bio;
  if(hs.arm.med)for(const e of ENTS)if(!e.dead&&e.t===1&&!e.d.bld&&e.hurt<=0&&e.hp<e.mhp)e.hp=Math.min(e.mhp,e.hp+e.mhp*.012*hs.arm.med)}
 const sw=hs.sw;
 if(sw.ph==='wait'){sw.t-=dt;if(sw.t<=15&&!sw.warn){sw.warn=1;toast('THE HIVE STIRS - A SWARM IS COMING',UIC.wa);sfx('warn')}if(sw.t<=0)hSurge()}
 else{sw.a+=dt;sw.ck-=dt;if(sw.ck<=0){sw.ck=1;let s=0;for(const e of ENTS)if(!e.dead&&isBrood(e))s+=e.s.sup||1;
  if(sw.a>25&&(s<=Math.max(2,sw.s0*.3)||sw.a>110)){sw.ph='wait';sw.t=Math.max(70,dif.gap-sw.n*4);sw.warn=0;const b=30+sw.n*10;hs.cr+=b;
   banner('SWARM '+sw.n+' REPELLED','+'+b+' CREDITS FROM COMMAND',UIC.cy);sfx('level');autosave();checkpoint()}}}
 if(!G.queen&&hs.qT>0){hs.qT-=dt;const h=G.heart;if(hs.qT<=0&&h&&!h.dead){const q=spawn('queen',h.x,h.y+17);G.queen=q;fxHatch(q.x,q.y);toast('A NEW QUEEN HAS HATCHED IN THE HIVE',UIC.wa);ping(q.x,q.y);sfx('warn')}}
 const hh=G.heart;if(hh&&!hh.dead&&hs.hb<3&&hh.hp<hh.mhp*(1-.25*(hs.hb+1))){hs.hb++;const n=3+G.diff*2+Math.min(6,sw.n);for(let i=0;i<n;i++){const a=Math.random()*TAU,e=spawn(i%3===2&&G.lv>=2?'spitter':'skitter',hh.x+Math.cos(a)*(hh.r+5),hh.y+Math.sin(a)*(hh.r+4));fxHatch(e.x,e.y)}
  toast('THE HIVE HEART SPAWNS DEFENDERS!',UIC.dn);shake(3);sfx('scream')}
 AU.battle=sw.ph==='attack'||G.t-hs.hitT<6?1:0;
 G.aiq=1;try{hiveAI(dt)}finally{G.aiq=0}
 if(((G.t*20)|0)%4===0)for(const e of ENTS)if(e.stim>0&&!e.dead&&Math.random()<.25)part(e.x+rr(-2,2),e.y-4,0,-10,.3,'#ff3b4a',1,1,0)}
function hSurge(){const hs=G.h,sw=hs.sw,dif=HDIF[G.diff],h=G.heart;sw.n++;sw.ph='attack';sw.a=0;sw.ck=2;G.bio+=dif.bonus+sw.n*12;
 if(h&&!h.dead){const n=Math.round((2+sw.n*1.3)*dif.feral);for(let i=0;i<n;i++){const r=Math.random(),ty=sw.n>=6&&r<.15?'brute':sw.n>=4&&r<.3?'flyer':sw.n>=2&&r<.55?'spitter':'skitter',a=Math.random()*TAU,e=spawn(ty,h.x+Math.cos(a)*(h.r+6),h.y+Math.sin(a)*(h.r+4));fxHatch(e.x,e.y)}}
 let s=0;for(const e of ENTS)if(!e.dead&&isBrood(e))s+=e.s.sup||1;sw.s0=s;if(G.botS)G.botS.c=2;
 const t=hTarget();banner('SWARM '+sw.n+' IS COMING','THE BROOD MARCHES ON YOUR '+(t&&t.type!=='hq'?'BASE':'COMMAND POST'),UIC.dn);sfx('alarm');if(h)ping(h.x,h.y)}
function hTarget(){const h=G.heart,hx=h?h.x:WW/2,hy=h?h.y:WH/2;let b=null,bs=1e18;for(const e of ENTS)if(!e.dead&&e.t===1&&e.d.bld){const s=dd(e.x,e.y,hx,hy);if(s<bs){bs=s;b=e}}return b}
function hSpawnItem(it){if(it.k!=='pod')return;let x=it.x,y=it.y;if(!hCanBuild('turret',x,y)){const sp=hFindSpot('turret',x,y);if(!sp){G.h.cr+=HORB.pod.cost;toast('POD ABORTED - NO ROOM TO LAND',UIC.wa);return}x=sp[0];y=sp[1]}
 spawn('turret',x,y);fxBoom(x,y,6);shake(2);sfx('boom',x,y);decal(x,y,1,true);G.blkDirty=1;for(let i=0;i<3;i++)fxBeam(x+rr(-2,2),y-120,x,y-4,'#4fe3ff',.3)}

// ---------- hive AI (plays the brood against you; same economy rules as the autoplay bot) ----------
function isBrood(e){return e.t===0&&!e.d.bld&&!e.dead&&e.type!=='drone'&&e.type!=='larva'&&e.type!=='egg'&&e.type!=='cocoon'&&e.type!=='queen'}
function aiMove(list,x,y,mode){mode=mode||'amove';list.sort((a,b)=>dd(a.x,a.y,x,y)-dd(b.x,b.y,x,y));let k=0;
 for(const e of list){const tx=clamp(x+(FORM[k*2]||0),4,WW-4),ty=clamp(y+(FORM[k*2+1]||0),4,WH-4);k++;
  if(e.ord===mode&&dd(e.gx,e.gy,tx,ty)<36*36)continue;e.ord=mode;e.tx=tx;e.ty=ty;e.tgt=null;e.gx=tx;e.gy=ty;e.aim=0;e.ptx=NaN;if(e.t===0)planTunnel(e,tx,ty)}}
function aiBuild(type,px,py){const h=G.heart;if(!h||h.dead)return false;const d=DEF[type];if(G.bio<d.cost||(d.max&&countType(type,0)>=d.max))return false;
 const a=Math.random()*TAU,r=type==='tower'?rr(20,36):rr(14,30),sp=px!==undefined?findBuildSpot(type,Math.round(px),Math.round(py)):findBuildSpot(type,Math.round(h.x+Math.cos(a)*r),Math.round(h.y+Math.sin(a)*r*.8));
 if(!sp||!canBuildAt(type,sp[0],sp[1]))return false;let dr=null,bs=1e18;for(const e of ENTS)if(!e.dead&&e.type==='drone'&&e.st!=='build'){const s=dd(e.x,e.y,sp[0],sp[1]);if(s<bs){bs=s;dr=e}}if(!dr)return false;
 G.bio-=d.cost;const b=spawn(type,sp[0],sp[1]);b.prog=.02;b.hp=Math.max(10,b.mhp*.1);b.cr=0;dr.st='build';dr.site=b;dr.ptx=NaN;G.blkDirty=1;return true}
function hiveAI(dt){const B=G.botS||(G.botS={t:0,c:0,ev:0});B.t-=dt;if(B.t>0)return;B.t=.5;B.c++;
 const h=G.heart,q=G.queen;if(!h||h.dead)return;const sw=G.h.sw,cnt={};let bld=0;
 for(const e of ENTS)if(!e.dead&&e.t===0){const k=e.type==='cocoon'?e.into:e.type;cnt[k]=(cnt[k]||0)+1;if(e.d.bld&&e.prog<1)bld++}
 const cap=supCap(),sup=supUsed(),lv=G.lv,hx=h.x,hy=h.y;
 if(sup>=cap-2&&cap<120&&!bld&&G.bio>=75)aiBuild('sac');
 if(G.t>70&&!cnt.pool&&!bld)aiBuild('pool');
 {let a=0,m=0;for(const n of G.fungus)if(MAP.fields[n.f].near){a+=n.amt;m+=n.max}const want=(a/m<.55?1:0)+(sw.n>=4?1:0);
  if((cnt.pit||0)<want&&!bld&&G.bio>=50){const pits=liveBlds('pit');let b=null,bs=1e18;for(const f of MAP.fields)if(!f.near&&!pits.some(p=>dd(p.x,p.y,f.x,f.y)<40*40)){const s=dd(f.x,f.y,hx,hy);if(s<bs){bs=s;b=f}}
   if(b){const dx=hx-b.x,dy=hy-b.y,dl=Math.hypot(dx,dy)||1;aiBuild('pit',b.x+dx/dl*16,b.y+dy/dl*16)}}}
 if((cnt.tower||0)<Math.min(7,1+G.diff+Math.floor(sw.n*.6)+(G.bio>220?2:0))&&G.bio>=100&&!bld)aiBuild('tower');
 if(liveBlds('pool').length){const order=[['skitter',(B.c>>4)%2],['spitter',0],['brute',(B.c>>5)%2],['drone',0],['flyer',0]];
  for(const[c,i]of order)if(!G.mut[c]&&G.dna>=MUTS[c][i].cost+10){buyMut(c,i);break}
  const u=['chitin','claws','acid'][B.ev%3];if(G.up[u]<3&&G.dna>=UPG[u].cost[G.up[u]]+25){buyUpg(u);B.ev++}}
 if(q&&!q.dead){const res=(!cnt.pool&&G.t>70)?90:(sup>=cap-2&&cap<120)?60:0,lar=cnt.larva||0,eggs=cnt.egg||0;if(lar+eggs<3&&G.bio>=10+res*.5&&sup<cap)layEgg();
  const dT=Math.min(16,6+sw.n*1.5),dif=HDIF[G.diff],acap=dif.cap+sw.n*dif.capN;let asup=0;for(const e of ENTS)if(!e.dead&&e.t===0&&(isBrood(e)||(e.type==='cocoon'&&e.into!=='drone')))asup+=e.type==='cocoon'?DEF[e.into].sup:(e.s.sup||1);
  for(const e of ENTS){if(e.dead||e.type!=='larva')continue;let c;
   if((cnt.drone||0)<dT)c='drone';
   else{const w={skitter:3,spitter:lv>=2?3:0,brute:lv>=3?1.4:0,flyer:lv>=4?1:0};let best=null,bs=1e9;for(const k in w){if(!w[k])continue;const s=(cnt[k]||0)/w[k];if(s<bs){bs=s;best=k}}c=best}
   if(c&&c!=='drone'&&asup+DEF[c].sup>acap&&!G.h.def)continue;
   if(c&&G.bio>=DEF[c].cost+(c==='drone'?res*.3:res)){if(morphLarva(e,c,true)){cnt[c]=(cnt[c]||0)+1;if(c!=='drone')asup+=DEF[c].sup}}}}
 const army=ENTS.filter(isBrood);let foe=null,fs=1e18,near=0;
 for(const o of ENTS){if(o.dead||o.t!==1||o.untarg||o.hid||(o.type==='dropship'&&o.z>3))continue;const s=Math.min(dd(o.x,o.y,hx,hy),q&&!q.dead?dd(o.x,o.y,q.x,q.y):1e18);if(s<140*140&&s<fs){fs=s;foe=o}if(q&&!q.dead&&!o.d.bld&&dd(o.x,o.y,q.x,q.y)<48*48)near++}
 G.h.def=foe?1:0;
 if(q&&!q.dead){if(near>=3&&G.scrCd<=0)scream();if(near>=5&&lv>=3&&G.frzCd<=0&&army.length>=6){frenzy();G.aiq=0;toast('THE BROOD IS IN A FRENZY!',UIC.dn);G.aiq=1}}
 if(B.c%3===0){
  if(foe)aiMove(army,foe.x,foe.y);
  else if(sw.ph==='attack'){const t=hTarget();if(t)aiMove(army,t.x,t.y)}
  else aiMove(army.filter(e=>dd(e.x,e.y,hx,hy+20)>44*44),hx,hy+20)}
 if(q&&!q.dead){if(q.hp<q.mhp*.45&&near>0&&foe){const dx=q.x-foe.x,dy=q.y-foe.y,d=Math.hypot(dx,dy)||1;q.ord='move';q.tx=clamp(q.x+dx/d*45,10,WW-10);q.ty=clamp(q.y+dy/d*45,10,WH-10);q.ptx=NaN}
  else if(dd(q.x,q.y,hx,hy)>35*35&&near===0&&q.ord==='idle'){q.ord='move';q.tx=hx;q.ty=hy+14;q.ptx=NaN}}}

// ---------- hooks called from the shared code ----------
function hKill(e,src,silent){
 if(e.t===0){G.stats.kills++;const b=silent?0:(HBOUNTY[e.type]||3);if(b){G.h.cr+=b;floatT('+'+b,e.x,e.y-8-e.z,'#4fe3ff')}
  if(e.type==='queen'){fxQueenDeath(e);G.queen=null;G.h.qT=75;banner('THE QUEEN IS DOWN!','THE HIVE FALTERS - A NEW QUEEN HATCHES IN 75S',UIC.cy);sfx('level');return}
  if(e.d.bld){creepMarkE(e,e.cr+2);e.cr=0;fxBigSplat(e.x,e.y,e.r);shake(3);sfx('splat',e.x,e.y);if(e.type==='heart'){hVictory();return}toast(e.d.nm+' DESTROYED +'+b+' CREDITS',UIC.cy)}
  else{fxSplat(e.x,e.y-e.z,e.r);sfx('splat',e.x,e.y)}
  if(e.type==='skitter'&&e.s.burst&&!silent){blast(e.x,e.y,e.s.bspl*.8,e.s.burst*.5,0,e);fxBurst(e.x,e.y)}
  return}
 if(e.gone)return;
 G.stats.lost++;const v=e.d.dnaV||0;G.dna+=v;addXP(v*.55);
 if(e.type==='dropship'&&e.cargo&&e.cargo.length){toast('DROPSHIP SHOT DOWN - '+e.cargo.length+' TROOPS LOST',UIC.dn);G.stats.lost+=e.cargo.length;e.cargo=null}
 if(e.type==='hq'){fxHumanDeath(e);fxBoom(e.x,e.y,20);gameOver();return}
 if(e.d.bld)toast(e.d.nm+' LOST',UIC.dn);
 fxHumanDeath(e)}
function hHurt(t){const hs=G.h;hs.hitT=G.t;
 if(t.type==='hq'){if(G.qAlertT<=0){toast('THE COMMAND POST IS UNDER ATTACK!',UIC.dn);ping(t.x,t.y);G.qAlertT=12;sfx('warn')}}
 else if(t.d.bld){if(G.bAlertT<=0){toast(t.d.nm+' UNDER ATTACK',UIC.wa);ping(t.x,t.y);G.bAlertT=14}}
 else if(G.dAlertT<=0&&!inView(t,-6)){toast('TROOPS UNDER FIRE',UIC.wa);ping(t.x,t.y);G.dAlertT=14}}
function hLanded(u,d){const k=d.k=(d.k||0)+1,tx=clamp(d.lx+FORM[k*2],4,WW-4),ty=clamp(d.ly+10+FORM[k*2+1],4,WH-4);u.ord='amove';u.tx=tx;u.ty=ty;u.gx=tx;u.gy=ty;u.ptx=NaN}
function hBuildDone(b){b.prog=1;b.hp=Math.max(b.hp,b.mhp*.9);G.blkDirty=1;fxBoom(b.x,b.y,2);sfx('build',b.x,b.y);toast(b.d.nm+' ONLINE',UIC.cy);if(b.type==='outpost'){b.heal=1;toast('INCOME AND TROOP LIMIT RAISED',UIC.cy)}}
function hOutpost(e,dt){e.heal-=dt;if(e.heal<=0){e.heal=1;healAround(e,3,40)}}
function hVictory(){if(G.won)return;G.won=1;MODE='victory';SCR='';UI.sumT=0;AU.battle=0;flash('#ffffff',.5);shake(8);UI.place='';UI.strike=0;if(!G.bot){autosave();sfx('win')}}
function hTap(wx,wy){if(!UI.strike)return false;UI.sx=Math.round(wx);UI.sy=Math.round(wy);UI.sok=UI.strike===2?(hCanBuild('turret',UI.sx,UI.sy)?1:0):1;sfx('ui');return true}

// ---------- building ----------
function hCanBuild(type,x,y){const r=DEF[type].r;if(x<r+4||y<r+4||x>WW-r-4||y>WH-r-4)return false;
 for(let a=0;a<8;a++)if(onCreep(x+Math.cos(a*TAU/8)*r,y+Math.sin(a*TAU/8)*r*.8))return false;if(onCreep(x,y)||inPool(x,y))return false;
 for(const k of MAP.rocks)if(dd(x,y,k.x,k.y)<(k.r+r+2)*(k.r+r+2))return false;
 for(const n of G.fungus)if(dd(x,y,n.x,n.y)<(r+8)*(r+8))return false;
 for(const e of ENTS)if(!e.dead&&e.d.bld&&dd(x,y,e.x,e.y)<(e.r+r+3)*(e.r+r+3))return false;
 return true}
function hFindSpot(type,x,y){x=Math.round(x);y=Math.round(y);if(hCanBuild(type,x,y))return[x,y];
 for(let rad=6;rad<90;rad+=5)for(let a=0;a<TAU;a+=.45){const px=Math.round(x+Math.cos(a)*rad),py=Math.round(y+Math.sin(a)*rad);if(hCanBuild(type,px,py))return[px,py]}return null}
function hStartBuild(type,x,y){const b0=HBLD[type],hs=G.h;
 if(hs.tech<b0.lv){toast(HTECH[b0.lv-1].nm+' NEEDED',UIC.wa);sfx('err');return false}
 if(hs.cr<b0.cost){toast('NEED '+b0.cost+' CREDITS',UIC.wa);sfx('err');return false}
 if(!hCanBuild(type,x,y)){toast('NEEDS CLEAR GROUND OFF THE CREEP',UIC.wa);sfx('err');return false}
 let eng=SEL.filter(e=>!e.dead&&e.type==='engineer');
 if(!eng.length){let b=null,bs=1e18;for(const e of ENTS)if(!e.dead&&e.type==='engineer'){const s=dd(e.x,e.y,x,y)+(e.site?1e6:0);if(s<bs){bs=s;b=e}}if(b)eng=[b]}
 if(!eng.length){toast('NO ENGINEERS - DROP ONE FROM THE SHIP',UIC.wa);sfx('err');return false}
 hs.cr-=b0.cost;const b=spawn(type,x,y);b.prog=.02;b.hp=Math.max(10,b.mhp*.1);for(const e of eng){e.site=b;e.ord='idle';e.tgt=null;e.ptx=NaN}G.blkDirty=1;marker(x,y,3);sfx('cmd');return true}
function hPick(type){const b0=HBLD[type],hs=G.h;
 if(hs.tech<b0.lv){toast(HTECH[b0.lv-1].nm+' NEEDED - RESEARCH IT ON THE SHIP',UIC.wa);sfx('err');return}
 if(hs.cr<b0.cost){toast('NEED '+b0.cost+' CREDITS',UIC.wa);sfx('err');return}
 let ox=s2wx(L.viewR/2),oy=s2wy((L.viewT+L.viewB)/2);const en=SEL.find(e=>!e.dead&&e.type==='engineer');if(en&&inView(en,-2)){ox=en.x;oy=en.y-14}
 const sp=hFindSpot(type,ox,oy);UI.place=type;if(sp){UI.px=sp[0];UI.py=sp[1];UI.pok=true;if(!inView({x:sp[0],y:sp[1]},-10))centerOn(sp[0],sp[1])}else{UI.px=Math.round(ox);UI.py=Math.round(oy);UI.pok=false}sfx('ui')}

// ---------- mothership orders ----------
function hLaunch(){const hs=G.h;if(!hs.man.length){toast('THE MANIFEST IS EMPTY - BUY TROOPS FIRST',UIC.wa);sfx('err');return}
 if(hs.cd.drop>0){toast('DROPSHIP READY IN '+Math.ceil(hs.cd.drop)+'S',UIC.wa);sfx('err');return}
 const c=G.hq;let lx,ly;if(G.rally){lx=G.rally.x;ly=G.rally.y}else if(c&&!c.dead){lx=c.x;ly=c.y+c.r+16}else{lx=WW/2;ly=60}
 lx=clamp(lx,20,WW-20);ly=clamp(ly,24,WH-20);
 const ground=hs.man.filter(u=>u!=='gunship'),air=hs.man.filter(u=>u==='gunship'),ed=nearestEdge(lx,ly);hs.man=[];
 if(ground.length)spawnDropship(ed,lx,ly,ground,0,null);
 air.forEach((u,i)=>{const p=edgeSpawn(ed,lx+i*10,ly),g=spawn('gunship',p[0],p[1]);g.z=12;g.ord='amove';g.tx=lx+i*10;g.ty=ly;g.gx=g.tx;g.gy=g.ty;g.ptx=NaN});
 hs.cd.drop=6;sfx('drop');marker(lx,ly,1);ping(lx,ly);toast('DROPSHIP AWAY - LANDING AT THE '+(G.rally?'RALLY POINT':'COMMAND POST'),UIC.cy);SCR=''}
function hOrb(k){const o=HORB[k],hs=G.h;
 if(hs.cd[k]>0){toast(o.nm+' RECHARGING '+Math.ceil(hs.cd[k])+'S',UIC.wa);sfx('err');return}
 if(hs.cr<o.cost){toast('NEED '+o.cost+' CREDITS',UIC.wa);sfx('err');return}
 if(k==='medevac'){hs.cr-=o.cost;hs.cd[k]=o.cd;let n=0;for(const e of ENTS)if(!e.dead&&e.t===1&&!e.d.bld&&e.hp<e.mhp){e.hp=Math.min(e.mhp,e.hp+e.mhp*.6);fxRing(e.x,e.y-2,1,7,.5,'#4fe3ff');n++}
  toast('MEDEVAC: '+n+' TROOPS PATCHED UP',UIC.cy);sfx('level');SCR='';return}
 SCR='';UI.strike=k==='strike'?1:2;UI.place='';UI.menu='';UI.rally=0;UI.sx=Math.round(s2wx(L.viewR/2));UI.sy=Math.round(s2wy((L.viewT+L.viewB)/2));UI.sok=k==='pod'?(hCanBuild('turret',UI.sx,UI.sy)?1:0):1;sfx('ui')}
function hFire(){const k=UI.strike===1?'strike':'pod',o=HORB[k],hs=G.h;
 if(!UI.sok){toast('PODS NEED CLEAR GROUND OFF THE CREEP',UIC.wa);sfx('err');return}
 if(hs.cr<o.cost||hs.cd[k]>0){toast('NEED '+o.cost+' CREDITS',UIC.wa);sfx('err');return}
 hs.cr-=o.cost;hs.cd[k]=o.cd;const x=UI.sx,y=UI.sy;UI.strike=0;
 if(k==='strike'){const hv=hs.tech>=4;G.dir.strikes.push({x:x,y:y,t:2.2,r:hv?22:18,m:hv?1.6:1});toast('ORBITAL STRIKE INBOUND',UIC.cy)}
 else{G.dir.q.push({t:2.4,k:'pod',x:x,y:y});toast('TURRET POD INBOUND',UIC.cy);ping(x,y)}
 sfx('beam')}

// ---------- actions (returns true when handled) ----------
function hAct(a,arg,lng,tap2){const hs=G.h;
 switch(a){
 case'army':case'hsel':{const eng=a==='hsel'&&arg!=='army';if(tap2&&SEL.length){const c=centroid(SEL);if(c)centerOn(c[0],c[1]);return true}
  const l=ENTS.filter(e=>eng?(!e.dead&&e.type==='engineer'):isArmy(e));if(!l.length){toast(eng?'NO ENGINEERS - ORDER ONE FROM THE SHIP':'NO TROOPS - ORDER SOME FROM THE SHIP',UIC.wa);sfx('err');return true}selectOnly(l);sfx('sel');return true}
 case'hive':{const h=G.heart;if(h&&!h.dead)centerOn(h.x,h.y);sfx('ui');return true}
 case'hq':{const c=G.hq;if(c&&!c.dead){centerOn(c.x,c.y);selectOnly([c])}sfx('ui');return true}
 case'queen':return hAct('hq');
 case'ship':SCR='ship';UI.shipTab=arg||UI.shipTab||'drop';UI.place='';UI.menu='';UI.strike=0;UI.rally=0;sfx('ui');return true;
 case'stab':UI.shipTab=arg;UI.sy=0;sfx('ui');return true;
 case'hbuy':{const u=arg,c=HCOST[u],need=HUTECH[u],ld=HLOAD[u]||1;
  if(hs.tech<need){toast(HTECH[need-1].nm+' NEEDED',UIC.wa);sfx('err');return true}
  if(hLoad()+ld>6){toast('MANIFEST FULL - LAUNCH IT',UIC.wa);sfx('err');return true}
  if(hPop()+ld>hCap()){toast('TROOP LIMIT - BUILD OUTPOSTS OR RESEARCH TECH',UIC.wa);sfx('err');return true}
  if(hs.cr<c){toast('NEED '+c+' CREDITS',UIC.wa);sfx('err');return true}
  hs.cr-=c;hs.man.push(u);sfx('ui');return true}
 case'hrem':{const i=arg|0,u=hs.man[i];if(u){hs.man.splice(i,1);hs.cr+=HCOST[u];sfx('ui2')}return true}
 case'hlaunch':hLaunch();return true;
 case'harm':{const l=hs.arm[arg];if(l>=3)return true;const c=HARM[arg].cost[l];if(hs.cr<c){toast('NEED '+c+' CREDITS',UIC.wa);sfx('err');return true}
  hs.cr-=c;hs.arm[arg]++;recalcEff();hApplyHp();toast(HARM[arg].nm+' '+ROMAN[hs.arm[arg]]+' INSTALLED',UIC.cy);sfx('evolve');return true}
 case'horb':hOrb(arg);return true;
 case'hfire':hFire();return true;
 case'htech':{const n=hs.tech;if(n>=4)return true;const c=HTECH[n].cost;if(hs.cr<c){toast('NEED '+c+' CREDITS',UIC.wa);sfx('err');return true}
  hs.cr-=c;hs.tech++;banner(HTECH[n].nm+' UNLOCKED',HTECH[n].ds,UIC.cy);sfx('level');return true}
 case'stim':{if(hs.tech<3){toast('STIM PACKS NEED TECH III',UIC.wa);sfx('err');return true}if(hs.cd.stim>0){sfx('err');return true}let n=0;
  for(const e of SEL)if(!e.dead&&e.t===1&&!e.d.bld&&!e.d.fly&&e.type!=='mech'&&e.hp>e.mhp*.3){e.stim=7;e.hp-=e.mhp*.1;n++;fxRing(e.x,e.y-2,1,6,.4,'#ff3b4a')}
  if(n){hs.cd.stim=20;toast('STIM! '+n+' TROOPS FIGHT HARDER',UIC.dn);sfx('frenzy')}else{toast('SELECT INFANTRY TO STIM',UIC.wa);sfx('err')}return true}
 case'hrepair':{const en=SEL.filter(e=>!e.dead&&e.type==='engineer');if(!en.length)return true;const c=centroid(en);let b=null,bs=1e18;
  for(const o of ENTS)if(!o.dead&&o.t===1&&o.d.bld&&(o.hp<o.mhp*.97||o.prog<1)){const s=dd(o.x,o.y,c[0],c[1]);if(s<bs){bs=s;b=o}}
  if(!b){toast('NOTHING NEEDS REPAIR',UIC.ac);return true}for(const e of en){e.site=b;e.ptx=NaN}marker(b.x,b.y,3);sfx('cmd');return true}
 case'bpick':hPick(arg);return true;
 case'bok':if(UI.place&&hStartBuild(UI.place,UI.px,UI.py)){UI.place='';UI.menu=''}return true;
 case'retreat':{const c=G.hq;if(c&&!c.dead){const keep=SEL.slice();cmdMove(c.x,c.y+c.r+14,'move');selectOnly(keep)}return true}
 case'build':{if(!SEL.some(e=>!e.dead&&e.type==='engineer')){const l=ENTS.filter(e=>!e.dead&&e.type==='engineer');if(l.length)selectOnly(l)}UI.menu=UI.menu==='build'?'':'build';UI.place='';UI.strike=0;sfx('ui');return true}
 case'egg':case'scream':case'frenzy':case'evolve':case'larva':case'drone':case'call':case'morph':case'gather':return true}
 return false}

// ---------- HUD + command panel ----------
function hHUD(){const hs=G.h,y=L.top,bh=L.btnH,sw=hs.sw;hudBar();const x0=3+SAFE.l,ty=y+3;let x=x0;
 ctx.fillStyle='#1a6f8a';ctx.fillRect(x+1,ty-1,4,7);ctx.fillRect(x,ty,6,5);ctx.fillStyle='#4fe3ff';ctx.fillRect(x+1,ty,4,5);ctx.fillStyle='#c9f8ff';ctx.fillRect(x+2,ty+1,1,3);x+=9;
 const cs=''+Math.floor(hs.cr);txt(cs,x,ty,'#4fe3ff');x+=tw(cs)+5;
 const p=hPop(),cp=hCap(),ps='POP '+p+'/'+cp;txt(ps,x,ty,p>=cp?UIC.wa:'#e8d7a8');x+=tw(ps)+5;const rx=hudRight(y,bh),cw=32,lim=rx-cw-3;{const ts='T'+ROMAN[hs.tech];if(x+tw(ts)<=lim)txt(ts,x,ty,UIC.ac)}
 let ws,wc;if(sw.ph==='attack'){ws='SWARM '+sw.n+' ATTACKING';wc=((NOW*3)|0)%2?UIC.dn:UIC.wa}else{ws='SWARM '+(sw.n+1)+' IN '+fmtT(sw.t);wc=sw.t<=15?(((NOW*3)|0)%2?UIC.dn:UIC.wa):UIC.tx}
 txt(ws,x0,ty+8,wc);if(!G.queen&&hs.qT>0){const qx2=x0+tw(ws)+6;let ql='QUEEN IN '+Math.ceil(hs.qT)+'S';if(qx2+tw(ql)>lim)ql='Q '+Math.ceil(hs.qT)+'S';if(qx2+tw(ql)<=lim)txt(ql,qx2,ty+8,UIC.ac)}
 button(rx-cw,y,cw,bh,'SHIP','ship',0,32,hs.man.length?hLoad()+'/6':'BUY','#c9f8ff');
 const c=G.hq,h=G.heart,qy=L.hudB+3,qx=3+SAFE.l,hw=36,pw=hw*2+8;panel(qx,qy,pw,14,'rgba(6,12,22,.85)',UIC.bd);
  if(c&&!c.dead){const hp=c.hp/c.mhp;txt('HQ',qx+3,qy+2,'#4fe3ff');txt(Math.ceil(hp*100)+'%',qx+hw+2,qy+2,UIC.dim,1,2);
   ctx.fillStyle='#0a1a2a';ctx.fillRect(qx+2,qy+9,hw,3);ctx.fillStyle=hp>.5?'#4fe3ff':hp>.25?'#ffc23d':(((NOW*4)|0)%2?'#ff3b4a':'#fff');ctx.fillRect(qx+2,qy+9,Math.ceil(hw*hp),3)}
  const hx=qx+hw+6;ctx.fillStyle='#1f2a44';ctx.fillRect(hx-2,qy+2,1,10);
  if(h&&!h.dead){const hp=h.hp/h.mhp,hit=h.fl>0;txt('HIVE',hx,qy+2,'#ff8fd0');txt(Math.ceil(hp*100)+'%',hx+hw,qy+2,UIC.dim,1,2);
   ctx.fillStyle='#2a0f22';ctx.fillRect(hx,qy+9,hw,3);ctx.fillStyle=hit?'#fff':'#ff5fc0';ctx.fillRect(hx,qy+9,Math.ceil(hw*hp),3)}else txt('HIVE ASH',hx,qy+4,UIC.ac);
  button(qx,qy,hw+4,14,'','hq',0,256);button(hx-2,qy,hw+4,14,'','hive',0,256);
 drawMinimap();drawZoomBtns()}
function orbT(k,lb){const o=HORB[k],hs=G.h,cd=hs.cd[k];return[lb,'horb',k,cd>0||hs.cr<o.cost?1:0,cd>0?Math.ceil(cd)+'S':o.cost+'',cd>0?UIC.dim:hs.cr>=o.cost?'#4fe3ff':UIC.dn,cd/o.cd]}
function stimT(){const hs=G.h,lock=hs.tech<3;return['STIM','stim',0,lock||hs.cd.stim>0?1:0,lock?'T III':hs.cd.stim>0?Math.ceil(hs.cd.stim)+'S':'READY',lock?UIC.wa:hs.cd.stim>0?UIC.dim:UIC.dn,hs.cd.stim/20]}
function hPanelLists(){const hs=G.h,ne=countType('engineer',1),r1=[['ARMY','army',0,0],['ENGNR','hsel','eng',ne?0:1,ne?'X'+ne:'',UIC.cy],['HQ','hq',0,0],['SHIP','ship',0,0,hs.man.length?hLoad()+'/6':'',UIC.cy],['RALLY','rally',0,UI.rally||G.rally?4:0]];
 let r2;const sk=selKind();
 if(UI.place)r2=[['PLACE','bok',0,UI.pok?32:1,HBLD[UI.place].cost+' CR','#4fe3ff'],['CANCEL','bx',0,16]];
 else if(UI.strike){const o=HORB[UI.strike===1?'strike':'pod'];r2=[['FIRE','hfire',0,UI.sok?32:1,o.cost+' CR','#4fe3ff'],['CANCEL','bx',0,16]]}
 else if(UI.rally)r2=[['CLEAR RALLY','rallyclr',0,G.rally?0:1],['CANCEL','bx',0,16]];
 else if(UI.menu==='build'){r2=['turret','outpost','pylon'].map(t=>{const b=HBLD[t],lock=hs.tech<b.lv;return[b.lb,'bpick',t,lock||hs.cr<b.cost?1:0,lock?'T'+ROMAN[b.lv]:''+b.cost,lock?UIC.wa:hs.cr>=b.cost?'#4fe3ff':UIC.dn]});r2.push(['X','bx',0,16])}
 else if(sk==='eng')r2=[['BUILD','build',0,0],['REPAIR','hrepair',0,0],['STOP','stop',0,0],['HOME','retreat',0,0],['CLEAR','clear',0,0]];
 else if(sk==='army')r2=[['STOP','stop',0,0],['HOLD','hold',0,0],['HOME','retreat',0,0],stimT(),['CLEAR','clear',0,0]];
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
 let y=L.top+6;const s=SPR.mother,sc=!land&&W>=300&&H>=330||land&&lw>=s.f[0].width*2&&H>=300?2:1,mw=s.f[0].width*sc,mh=s.f[0].height*sc,mx=lc-(mw>>1),my=y+Math.round(Math.sin(NOW*1.4)*1.5);
 ctx.drawImage(s.f[((NOW*3)|0)%2],mx,my,mw,mh);ctx.globalCompositeOperation='lighter';
 for(const ex of[14,34,90,110])for(let k=0;k<4;k++){const gx=mx+(ex+1+rr(-2,2))*sc,gy=my+(36+k*1.6+Math.random()*2)*sc;ctx.globalAlpha=.7-k*.15;ctx.fillStyle=k<1?'#fff1cc':k<2?'#ffc23d':'#ff7a1a';ctx.fillRect(gx|0,gy|0,sc,sc)}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 y+=mh+8;txt('MOTHERSHIP VANGUARD',lc,y,'#4fe3ff',1,1,UIC.sh);y+=8;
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
  my2+=sb+6;const cd=hs.cd.drop;my2=mb(lx,lw,my2,'LAUNCH DROPSHIP','hlaunch',0,hs.man.length&&cd<=0?32:1,cd>0?'NEXT DROPSHIP IN '+Math.ceil(cd)+'S':G.rally?'LANDS AT YOUR RALLY POINT':'LANDS AT THE COMMAND POST',cd>0?UIC.wa:UIC.dim);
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

// ---------- autoplay for invasion tests ----------
function hBot(dt){const B=G.hbS||(G.hbS={t:0,c:0});B.t-=dt;if(B.t>0)return;B.t=.5;B.c++;const hs=G.h,c=G.hq;if(!c||c.dead)return;
 if(hs.tech<4&&hs.cr>=HTECH[hs.tech].cost+60&&B.c>40)hAct('htech');
 for(const k of['wpn','arm','med'])if(hs.arm[k]<3&&hs.cr>=HARM[k].cost[hs.arm[k]]+140){hAct('harm',k);break}
 const opts=['marine','marine','flamer','sniper','medic','mech','gunship'].filter(u=>hs.tech>=HUTECH[u]);
 if(countType('engineer',1)+hs.man.filter(u=>u==='engineer').length<2&&hs.cr>=HCOST.engineer)hAct('hbuy','engineer');
 for(let k=0;k<3;k++){const u=pick(opts),ld=HLOAD[u]||1;if(hs.cr>=HCOST[u]+40&&hLoad()+ld<=6&&hPop()+ld<=hCap())hAct('hbuy',u)}
 if(hs.man.length&&(hLoad()>=4||hs.cr<40)&&hs.cd.drop<=0){G.rally=null;hLaunch()}
 const eng=ENTS.filter(e=>!e.dead&&e.type==='engineer');
 if(eng.length&&!eng.some(e=>e.site&&!e.site.dead&&e.site.prog<1)){let t=null;const no=countType('outpost',1),nt=countType('turret',1);
  if(hs.tech>=2&&no<2&&hs.cr>=HBLD.outpost.cost+30)t='outpost';else if(nt<2+no*2&&hs.cr>=HBLD.turret.cost+60)t='turret';
  if(t){const a=Math.random()*Math.PI,d=t==='outpost'?rr(70,110):rr(26,42),sp=hFindSpot(t,c.x+Math.cos(a)*d,c.y+Math.sin(a)*d);if(sp)hStartBuild(t,sp[0],sp[1])}}
 const army=ENTS.filter(isArmy);let sup=0;for(const e of army)sup+=HLOAD[e.type]||1;
 if(B.c%4===0){const h=G.heart,thr=ENTS.find(o=>!o.dead&&o.t===0&&!o.d.bld&&dd(o.x,o.y,c.x,c.y)<110*110);
  if(thr)aiMove(army,thr.x,thr.y);else if(h&&!h.dead&&sup>=14+hs.tech*4)aiMove(army,h.x,h.y);else aiMove(army.filter(e=>dd(e.x,e.y,c.x,c.y+30)>50*50),c.x,c.y+30)}
 if(hs.cd.medevac<=0&&hs.cr>=HORB.medevac.cost+20&&army.filter(e=>e.hp<e.mhp*.5).length>=5)hOrb('medevac');
 const h=G.heart;if(hs.cd.strike<=0&&hs.cr>=HORB.strike.cost+40&&h&&!h.dead&&army.some(e=>dd(e.x,e.y,h.x,h.y)<90*90)){UI.strike=1;UI.sx=h.x;UI.sy=h.y;UI.sok=1;hFire()}}

// ---------- end screens ----------
function hOver(y){if(((UI.sumT*2)|0)%2||UI.sumT>3)y=hTitle('COMMAND POST',y,UIC.dn);else y+=14;y=hTitle('DESTROYED',y,UIC.dn);y+=4;
 const l=wrap('THE SWARM OVERRUNS YOUR BASE. THE INVASION HAS FAILED.',mW());l.forEach((s,i)=>txt(s,W>>1,y+i*7,UIC.tx,1,1));y+=l.length*7+10;
 panel(mX(),y,mW(),8*4+6,'#140a1f',UIC.bd);y+=4;
 y=statRow(y,'SWARMS FACED',G.h.sw.n,UIC.wa,1);y=statRow(y,'ALIENS SLAIN',G.stats.kills,'#4fe3ff',1);y=statRow(y,'TROOPS LOST',G.stats.lost,'#ff8f9a',1);y=statRow(y,'TIME',fmtT(G.stats.time));y+=12;
 const c=slotMeta('xbC'),a=slotMeta('xbA');
 if(c&&!c.bad&&c.md)y=mbtn(y,'RETRY','retry',0,32,'FROM THE LAST CHECKPOINT','#d4ff9a');
 if(a&&!a.bad)y=mbtn(y,'LOAD AUTOSAVE','loadk','xbA',0,metaStr(a,true,mW()-6),UIC.dim);
 y=mbtn(y,'NEW GAME','new2',0,0);mbtn(y,'TITLE','title',0,0)}
function hWin(){
 let y=L.top+Math.round(H*.1);y=hTitle('THE HIVE',y,'#4fe3ff');y=hTitle('IS ASH',y,'#4fe3ff');y+=4;
 const l=wrap('THE HIVE HEART BURSTS. THE BROOD SCATTERS INTO THE DARK. THIS WORLD BELONGS TO HUMANITY.',mW());l.forEach((s,i)=>txt(s,W>>1,y+i*7,UIC.tx,1,1));y+=l.length*7+10;
 panel(mX(),y,mW(),8*4+6,'#140a1f',UIC.bd);y+=4;y=statRow(y,'DIFFICULTY',DIFF[G.diff].nm,UIC.wa);y=statRow(y,'ALIENS SLAIN',G.stats.kills,'#4fe3ff',1);y=statRow(y,'TROOPS LOST',G.stats.lost,'#ff8f9a',1);y=statRow(y,'TOTAL TIME',fmtT(G.stats.time));y+=12;
 y=mbtn(y,'MOP UP','endless',0,32,'HUNT DOWN THE LAST OF THE BROOD','#d4ff9a');mbtn(y,'TITLE','title',0,0)}
