// ===================== HUMAN COMMANDER AI =====================
const EDGES=['N','E','S','W'],EDGENM={N:'NORTH',E:'EAST',S:'SOUTH',W:'WEST'};
function edgeSpawn(ed,x,y){switch(ed){case'N':return[x,-26];case'S':return[x,WH+26];case'W':return[-26,y];default:return[WW+26,y]}}
function nearestEdge(x,y){const d=[y,WW-x,WH-y,x];let b=0;for(let i=1;i<4;i++)if(d[i]<d[b])b=i;return EDGES[b]}
function edgePt(x,y){const e=nearestEdge(x,y);return e==='N'?[x,5]:e==='S'?[x,WH-5]:e==='W'?[5,y]:[WW-5,y]}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=a[i];a[i]=a[j];a[j]=t}return a}
function wpick(w){let s=0;for(const k in w)s+=Math.max(0,w[k]);let r=Math.random()*s;for(const k in w){r-=Math.max(0,w[k]);if(r<=0)return k}return'marine'}
function byId(id){for(const e of ENTS)if(e.id===id&&!e.dead)return e;return null}
function prepTime(n){return(n===1?150:62+Math.min(n,14)*2.4)*DIFF[G.diff].prep}
function isMotherWave(n){return n===20||(n>20&&n%10===0)}
function outpostsAlive(){return countType('outpost',1)}
function dirInit(){G.dir={wave:0,ph:'prep',tm:prepTime(1),plan:null,intel:{sw:.6,lg:.05,rg:.2,air:0,ml:.6,tw:0,tot:4},hold:0,q:[],raidT:-1,outT:-1,outCd:0,scoutT:-1,strikeT:20,strikes:[],act:0,chk:1,adapt:'',boomT:0,boomX:0,boomY:0,mo:0,seen:0,comp:''}}
function snapshot(){let sw=0,lg=0,rg=0,air=0,tw=0,ml=0,tot=0;
 for(const e of ENTS){if(e.dead||e.t!==0)continue;switch(e.type){case'skitter':sw+=1;ml+=1;tot+=1;break;case'drone':sw+=.2;break;case'spitter':rg+=2;tot+=2;break;
  case'brute':lg+=3;ml+=3;tot+=3;break;case'flyer':air+=2;tot+=2;break;case'tower':tw+=1;break;case'queen':lg+=G.lv*.1;break}}
 const T=Math.max(5,tot);return{sw:sw/T,lg:lg/T,rg:rg/T,air:air/T,ml:ml/T,tw:tw,tot:tot}}
function blendI(a,b,k){const o={};for(const key in b)o[key]=lerp(a[key]||0,b[key],k);return o}
function hintText(I){const opts=[[I.sw,'YOUR SWARM - EXPECT FLAMETHROWERS'],[I.lg,'YOUR BIG BEASTS - EXPECT SNIPERS'],[I.air,'YOUR FLYERS - EXPECT MORE RIFLES'],[I.ml*.6,'YOUR MELEE HORDE - EXPECT GUNSHIPS LATER'],[I.tw*.08,'YOUR TOWERS - EXPECT WALKERS']];
 opts.sort((a,b)=>b[0]-a[0]);return'THE COMMANDER STUDIES '+opts[0][1]}
function dirUpdate(dt){const D=G.dir,dif=DIFF[G.diff];
 for(let i=D.strikes.length-1;i>=0;i--){const s=D.strikes[i];const o=s.t;s.t-=dt;if(((o*3)|0)!==((s.t*3)|0))sfx('strike');if(s.t<=0){strikeHit(s);D.strikes.splice(i,1)}}
 for(let i=D.q.length-1;i>=0;i--){const it=D.q[i];it.t-=dt;if(it.t<=0){D.q.splice(i,1);spawnItem(it)}}
 if(D.boomT>0){D.boomT-=dt;if(Math.random()<.5){const x=D.boomX+rr(-50,50),y=D.boomY+rr(-14,14);fxBoom(x,y,rr(4,10));sfx('boom');shake(4)}if(D.boomT<=0){if(!G.endless&&D.wave>=20&&!G.won)victory();else waveCleared()}return}
 if(D.ph==='prep'){
  if(!D.hold)D.tm-=dt;
  if(D.raidT>0){D.raidT-=dt;if(D.raidT<=0)launchRaid()}
  if(D.scoutT>0){D.scoutT-=dt;if(D.scoutT<=0)launchScout()}
  if(D.outT>0){D.outT-=dt;if(D.outT<=0)launchOutpost()}
  if(D.tm<=12&&!D.plan)planWave();
  if(D.tm<=0)launchWave()}
 else if(D.ph==='active'){D.act+=dt;
  if(D.wave>=12&&!D.mo){D.strikeT-=dt;if(D.strikeT<=0){orbital();D.strikeT=(26-Math.min(10,(D.wave-12)*.6))/dif.strike}}
  D.chk-=dt;if(D.chk<=0){D.chk=.5;const n=waveAlive();
   if(n===0&&D.q.length===0&&!D.mo)waveCleared();
   else if(D.act>160&&!D.mo&&!D.push){D.push=1;const q=G.queen;for(const e of ENTS)if(!e.dead&&e.t===1&&e.wave===D.wave&&!e.d.bld&&q){e.ord='amove';e.tx=q.x;e.ty=q.y;e.ptx=NaN}}
   else if(D.act>300&&!D.mo&&n<=4){for(const e of ENTS)if(!e.dead&&e.t===1&&e.wave===D.wave){e.dead=1;e.gone=1}}}}}
function waveAlive(){const w=G.dir.wave;let n=0;for(const e of ENTS)if(!e.dead&&e.t===1&&e.wave===w)n++;return n}
function planWave(){const D=G.dir,dif=DIFF[G.diff],n=D.wave+1;
 if(isMotherWave(n)){D.plan={n:n,mother:1,groups:[],gun:[],edges:['N']};D.comp='MOTHERSHIP + ESCORTS';banner('WARNING: MOTHERSHIP DETECTED','THE FINAL SIEGE IS COMING',UIC.dn);sfx('alarm');
  const g=[];for(let i=0;i<4;i++)g.push({edge:EDGES[i],cargo:['marine','marine','flamer','sniper','marine'].slice(0,3+(G.diff)),lx:MAP.lz[EDGES[i]].x,ly:MAP.lz[EDGES[i]].y});D.plan.groups=g;return}
 const I=G.diff===2?snapshot():D.intel,C=dif.counter;
 let bud=(14+7*n+.62*n*n)*(dif.bud>1?1+(dif.bud-1)*Math.min(1,(n-1)/7):dif.bud)*(1+.12*outpostsAlive());if(n>20)bud*=1+(n-20)*.05;
 const w={marine:1+I.air*1.8};
 if(n>=3)w.flamer=.25+I.sw*2.4*C;if(n>=4)w.sniper=.15+I.lg*1.9*C;if(n>=5)w.medic=.22;if(n>=8)w.mech=.12+(I.tw*.05+I.lg*.7+I.sw*.25)*C;if(n>=11)w.gunship=.12+I.ml*.8*C;
 const units=[];let tries=0;while(bud>=5&&units.length<64&&tries++<500){const ty=wpick(w),c=DEF[ty].val;if(c>bud){if(bud<10)break;continue}bud-=c;units.push(ty)}
 while(units.length<3)units.push('marine');
 const ne=n<6?1:n<12?(Math.random()<.45?2:1):(G.diff===2&&n>=15?3:2);const edges=shuffle(EDGES.slice()).slice(0,ne);
 const groups=[],gun=[];let cur=null,gi=0;
 units.sort((a,b)=>(b==='mech')-(a==='mech'));
 for(const u of units){if(u==='gunship'){gun.push({edge:edges[gun.length%ne]});continue}const sz=u==='mech'?3:1;if(!cur||cur.load+sz>6){cur={edge:edges[gi%ne],cargo:[],load:0};groups.push(cur);gi++}cur.cargo.push(u);cur.load+=sz}
 const per={};groups.forEach(g=>{const k=per[g.edge]=(per[g.edge]||0)+1,lz=MAP.lz[g.edge],off=((k%2)?1:-1)*Math.ceil((k-1)/2)*20;
  if(g.edge==='N'||g.edge==='S'){g.lx=clamp(lz.x+off,20,WW-20);g.ly=lz.y}else{g.lx=lz.x;g.ly=clamp(lz.y+off,40,WH-40)}});
 D.plan={n:n,groups:groups,gun:gun,edges:edges};
 const cnt={};for(const u of units)cnt[u]=(cnt[u]||0)+1;D.comp=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).map(k=>cnt[k]+' '+DEF[k].nm+(cnt[k]>1?'S':'')).join(', ');
 banner('DROPSHIPS INBOUND','FROM THE '+edges.map(e=>EDGENM[e]).join(' + '),UIC.dn);sfx('alarm');
 for(const g of groups)ping(g.lx,g.ly)}
function launchWave(){const D=G.dir;if(!D.plan)planWave();const P=D.plan;D.wave=P.n;D.ph='active';D.act=0;D.chk=3;D.push=0;
 G.ws={n:P.n,kills:0,lost:0,bio:0,dna:0,dmg:0,hatched:0,t0:G.t,xp0:G.xp};
 if(P.mother)spawnMother();
 P.groups.forEach((g,i)=>D.q.push({t:i*1.3,k:'drop',edge:g.edge,lx:g.lx,ly:g.ly,cargo:g.cargo,wave:P.n}));
 P.gun.forEach((g,i)=>D.q.push({t:3+i*1.6,k:'gun',edge:g.edge,wave:P.n}));
 D.plan=null;D.strikeT=14;AU.battle=1;if(G.tut===4)G.tutWave=1}
function spawnItem(it){
 if(it.k==='drop')spawnDropship(it.edge,it.lx,it.ly,it.cargo,it.wave,null);
 else if(it.k==='gun'){const lz=MAP.lz[it.edge],p=edgeSpawn(it.edge,lz.x,lz.y),g=spawn('gunship',p[0],p[1]);g.wave=it.wave;g.z=12;humanIdle(g);sfx('drop',lz.x,lz.y)}}
function spawnDropship(edge,lx,ly,cargo,wave,site){const p=edgeSpawn(edge,lx,ly),d=spawn('dropship',p[0],p[1]);d.z=26;d.ph='in';d.lx=lx;d.ly=ly;d.ex=p[0];d.ey=p[1];d.cargo=cargo.slice();d.wave=wave;
 if(site){d.job=1;d.gx=site[0];d.gy=site[1]}d.face=lx<d.x?-1:1;sfx('drop',lx,ly);return d}
function flyTo(e,tx,ty,sp,dt){const dx=tx-e.x,dy=ty-e.y,d=Math.sqrt(dx*dx+dy*dy);if(d<1.5){e.vx=e.vy=0;return true}const s=Math.min(sp,d*2+4);e.vx=dx/d*s;e.vy=dy/d*s;if(Math.abs(dx)>2)e.face=dx<0?-1:1;return false}
function updDropship(e,dt){
 switch(e.ph){
 case'in':if(flyTo(e,e.lx,e.ly,e.s.spd,dt)){e.ph='land';e.tm=1}if(Math.random()<.6)part(e.x-e.face*9,e.y-e.z+2,-e.face*20,rr(-4,4),.25,pick(['#ff7a1a','#ffc23d']),1,1,0);break;
 case'land':e.vx=e.vy=0;e.tm-=dt;e.z=Math.max(0,e.z-dt*28);if(Math.random()<.7)part(e.x+rr(-8,8),e.y,rr(-30,30),rr(-6,0),.4,'#463452',2,0,0);if(e.tm<=0||e.z<=0){e.z=0;e.ph='unload';e.tm=.25;shake(1)}break;
 case'unload':e.tm-=dt;if(e.tm<=0){
  if(e.job&&!e.site){const o=spawn('outpost',e.gx,e.gy);o.prog=.02;o.hp=o.mhp*.1;e.site=o;G.blkDirty=1}
  if(e.cargo&&e.cargo.length){const ty=e.cargo.shift(),u=spawn(ty,e.x+rr(-6,6),e.y+5);u.wave=e.job?0:e.wave;u.face=e.face;
   if(e.job&&e.site){u.site=ty==='engineer'?e.site:null;u.gar=ty==='engineer'?0:e.site.id}
   if(G.pt)hLanded(u,e);else humanIdle(u);e.tm=.3}else{e.ph='out';e.tm=.8;e.wave=0}}break;
 case'out':e.tm-=dt;if(e.tm<=0){e.z=Math.min(26,e.z+dt*22);if(flyTo(e,e.ex,e.ey,e.s.spd,dt)||e.x<-20||e.x>WW+20||e.y<-20||e.y>WH+20){e.dead=1;e.gone=1}}break}}
function humanIdle(e){if(G.pt)return;
 if(e.raid){if(e.rtm>0){const t=raidTarget(e);if(t){e.ord='amove';e.tx=t.x;e.ty=t.y;e.ptx=NaN;return}}
  const p=edgePt(e.x,e.y);if(dd(e.x,e.y,p[0],p[1])<100){e.dead=1;e.gone=1;return}e.ord='move';e.tx=p[0];e.ty=p[1];e.ptx=NaN;return}
 if(e.gar>0){const o=byId(e.gar);if(o){e.ord='amove';e.tx=clamp(o.x+rr(-18,18),4,WW-4);e.ty=clamp(o.y+rr(-12,16),4,WH-4);e.ptx=NaN;return}e.gar=0}
 if(e.type==='engineer'&&e.site&&!e.site.dead){e.ord='idle';return}
 const t=objective(e);if(t){e.ord='amove';e.tx=t.x+rr(-6,6);e.ty=t.y+rr(-6,6);e.ptx=NaN}}
function objective(e){if(G.diff===2&&Math.random()<.3){let b=null,bs=1e18;for(const o of ENTS)if(!o.dead&&o.t===0&&o.d.bld){const s=dd(e.x,e.y,o.x,o.y);if(s<bs){bs=s;b=o}}if(b)return b}
 if(G.heart&&!G.heart.dead)return G.heart;return G.queen&&!G.queen.dead?G.queen:null}
function raidTarget(e){let b=null,bs=1e18;for(const o of ENTS)if(!o.dead&&o.type==='drone'){const s=dd(e.x,e.y,o.x,o.y);if(s<bs){bs=s;b=o}}return b}
function updEngineer(e,dt){const s=e.site;if(!s||s.dead){e.site=null;return false}
 if(s.prog>=1&&s.hp>=s.mhp*.97){if(G.pt)e.site=null;return false}if(e.hurt>2.6)return false;
 if(dd(e.x,e.y,s.x,s.y)<=(s.r+e.r+4)*(s.r+e.r+4)){stopMove(e);if(s.prog<1){const bt=G.pt&&HBLD[s.type]?HBLD[s.type].bt*PACE:18;s.prog=Math.min(1,s.prog+dt/bt);s.hp=Math.min(s.mhp,s.hp+s.mhp*.9*dt/bt);if(s.prog>=1){if(G.pt)hBuildDone(s);else outpostDone(s)}}else s.hp=Math.min(s.mhp,s.hp+6*dt);
  if(Math.random()<.25)part(s.x+rr(-s.r,s.r),s.y-rr(0,s.r),rr(-10,10),-15,.3,'#4fe3ff',1,1,20)}else goTo(e,s.x,s.y,dt,s.r+e.r+3);return true}
function outpostBuild(e,dt){}
function outpostDone(o){o.prog=1;o.spT=10;o.tm=0;o.cyc=0;o.heal=50;G.blkDirty=1;toast('A HUMAN OUTPOST IS ONLINE - DESTROY IT FOR DNA',UIC.dn);ping(o.x,o.y);sfx('warn')}
function outpostUpd(e,dt){let g=0;for(const o of ENTS)if(!o.dead&&o.gar===e.id)g++;
 e.spT-=dt;if(e.spT<=0&&g<4){e.spT=20;const u=spawn('marine',e.x+rr(-4,4),e.y+e.r+3);u.gar=e.id;humanIdle(u)}
 if(e.cyc<2){e.tm+=dt;if(e.tm>16){e.tm=0;for(let k=0;k<20;k++){const a=Math.random()*TAU,x=e.x+Math.cos(a)*16,y=e.y+Math.sin(a)*12;let ok=x>8&&y>8&&x<WW-8&&y<WH-8;for(const r of MAP.rocks)if(dd(x,y,r.x,r.y)<(r.r+8)*(r.r+8))ok=false;
   if(ok){const t=spawn('turret',x,y);t.gar=e.id;e.cyc++;fxBoom(x,y,3);G.blkDirty=1;break}}}}
 e.heal-=dt;if(e.heal<=0){e.heal=55;if(g>=3){const t=raidTarget(e);if(t&&dd(e.x,e.y,t.x,t.y)<160*160)for(const o of ENTS)if(!o.dead&&o.gar===e.id&&o.type==='marine'){o.gar=0;o.raid=1;o.rtm=25;o.ord='amove';o.tx=t.x;o.ty=t.y;o.ptx=NaN}}}}
function launchRaid(){const D=G.dir;const cnt=new Array(MAP.fields.length).fill(0);for(const e of ENTS)if(!e.dead&&e.type==='drone'&&e.node)cnt[e.node.f]+=MAP.fields[e.node.f].near?.5:1;
 let fi=-1,bs=0;cnt.forEach((c,i)=>{if(c>bs){bs=c;fi=i}});if(fi<0)return;const f=MAP.fields[fi],p=edgePt(f.x,f.y),n=Math.min(8,3+Math.floor(D.wave/4));
 for(let i=0;i<n;i++){const u=spawn('raider',clamp(p[0]+rr(-8,8),4,WW-4),clamp(p[1]+rr(-8,8),4,WH-4));u.raid=1;u.rtm=32;u.ord='amove';u.tx=f.x;u.ty=f.y}
 toast('RAIDERS ARE HUNTING YOUR DRONES!',UIC.dn);ping(f.x,f.y);sfx('warn')}
function launchScout(){const ed=pick(EDGES),lz=MAP.lz[ed],p=edgeSpawn(ed,lz.x,lz.y),e=spawn('probe',p[0],p[1]);e.z=12;e.ph='in';e.tx=MAP.hx;e.ty=MAP.hy;
 const op={N:'S',S:'N',E:'W',W:'E'}[ed],q=MAP.lz[op],x2=edgeSpawn(op,q.x,q.y);e.ex=x2[0];e.ey=x2[1];toast('HUMAN SCOUT PROBE INBOUND - SHOOT IT DOWN',UIC.wa);ping(e.x,e.y);sfx('warn')}
function updProbe(e,dt){if(Math.random()<.1)part(e.x,e.y-e.z,0,0,.2,'#ff3b4a',1,1,0);
 if(e.ph==='in'){if(flyTo(e,e.tx,e.ty,e.s.spd,dt)||dd(e.x,e.y,e.tx,e.ty)<14*14){e.ph='scan';e.tm=3.2}}
 else if(e.ph==='scan'){e.vx=e.vy=0;e.tm-=dt;if(Math.random()<.3)fxBeam(e.x,e.y-e.z,e.x+rr(-20,20),e.y+rr(-12,12),'#ff3b4a',.12);if(e.tm<=0){G.dir.intel=snapshot();G.dir.seen=1;e.ph='out';toast('THE SCOUT HAS SEEN YOUR BROOD',UIC.wa)}}
 else{if(flyTo(e,e.ex,e.ey,e.s.spd,dt)||e.x<-20||e.x>WW+20||e.y<-20||e.y>WH+20){e.dead=1;e.gone=1}}}
function launchOutpost(){let site=null;for(let k=0;k<80&&!site;k++){const a=Math.random()*TAU,d=rr(100,140),x=MAP.hx+Math.cos(a)*d,y=MAP.hy+Math.sin(a)*d;
  if(x<26||y<34||x>WW-26||y>WH-34||onCreep(x,y))continue;let ok=true;for(const r of MAP.rocks)if(dd(x,y,r.x,r.y)<(r.r+16)*(r.r+16))ok=false;for(const n of G.fungus)if(dd(x,y,n.x,n.y)<16*16)ok=false;
  for(const o of ENTS)if(!o.dead&&o.d.bld&&dd(x,y,o.x,o.y)<50*50)ok=false;if(ok)site=[Math.round(x),Math.round(y)]}
 if(!site)return;spawnDropship(nearestEdge(site[0],site[1]),site[0],site[1],['engineer','engineer','marine','marine','marine'],0,site);toast('HUMANS ARE LANDING A FORWARD OUTPOST!',UIC.dn);ping(site[0],site[1])}
function orbital(){let tx=0,ty=0;const q=G.queen;
 if(q&&!q.dead&&Math.random()<.35){tx=q.x;ty=q.y}else{let best=-1;const al=ENTS.filter(e=>!e.dead&&e.t===0&&!e.d.bld&&e.type!=='egg');for(let s=0;s<30&&al.length;s++){const a=pick(al);let c=0;for(const b of al)if(dd(a.x,a.y,b.x,b.y)<20*20)c++;if(c>best){best=c;tx=a.x;ty=a.y}}if(best<0)return}
 G.dir.strikes.push({x:tx,y:ty,t:2.7,r:18});toast('ORBITAL STRIKE INCOMING - SCATTER!',UIC.dn)}
function strikeHit(s){for(const o of ENTS){if(o.dead||o.t!==0||o.hid||o.z>3)continue;if(dd(o.x,o.y,s.x,s.y)<(s.r+o.r)*(s.r+o.r))hurt(o,(o.d.bld?32:62)*(s.m||1),null,1)}
 for(let i=0;i<5;i++)fxBeam(s.x+rr(-3,3),s.y-120,s.x+rr(-3,3),s.y,pick(['#ffffff','#4fe3ff','#c9f8ff']),.35);fxBoom(s.x,s.y,12);decal(s.x,s.y,2,true);shake(5);sfx('beam')}
function pylonSpots(){const r=[],a0=Math.random()*TAU;for(let i=0;i<3;i++){let a=a0+i*TAU/3,x=0,y=0;for(let k=0;k<12;k++){const d=rr(80,104);x=clamp(MAP.hx+Math.cos(a)*d,20,WW-20);y=clamp(MAP.hy+Math.sin(a)*d*.9,40,WH-24);let ok=true;for(const q of MAP.rocks)if(dd(x,y,q.x,q.y)<(q.r+8)*(q.r+8))ok=false;if(ok)break;a+=.3}r.push({x:Math.round(x),y:Math.round(y)})}return r}
function spawnMother(){const D=G.dir,dif=DIFF[G.diff],cyc=Math.max(1,Math.floor(D.wave/10)-1),m=spawn('mother',WW/2,-70);
 m.z=34;m.mhp=m.hp=Math.round(DEF.mother.hp*dif.mhp*(1+.6*(cyc-1)));m.ph='arrive';m.untarg=1;m.shield=1;m.wave=D.wave;m.cyc=cyc;m.tm=0;m.heal=6;m.spT=24;m.cd=12;D.mo=1;
 banner('THE MOTHERSHIP DESCENDS','DESTROY ITS SHIELD PYLONS',UIC.dn);sfx('alarm');AU.battle=1}
function updMother(e,dt){const D=G.dir;
 switch(e.ph){
 case'arrive':if(flyTo(e,WW/2,78,16,dt)){e.ph='deploy';e.tm=2.6;e.pyl=pylonSpots();toast('SHIELD PYLONS DEPLOYING',UIC.dn)}break;
 case'deploy':e.vx=e.vy=0;e.tm-=dt;if(e.tm<=0){for(const p of e.pyl){const py=spawn('pylon',p.x,p.y);py.wave=e.wave;py.mhp=py.hp=Math.round(DEF.pylon.hp*DIFF[G.diff].mhp*(e.rise?.8:1));fxBeam(e.x,e.y-e.z+14,p.x,p.y,'#4fe3ff',.6);fxBoom(p.x,p.y,6)}G.blkDirty=1;e.ph='siege';e.pyl=null;shake(3);sfx('boom')}break;
 case'siege':e.vx=e.vy=0;if(countType('pylon',1)===0){e.ph='exposed';e.tm=26;e.untarg=0;e.shield=0;banner('SHIELDS DOWN!','ATTACK THE MOTHERSHIP NOW',UIC.ac);sfx('level')}break;
 case'exposed':flyTo(e,WW/2,clamp(MAP.hy-96,80,WH-60),10,dt);e.z=Math.max(2,e.z-dt*12);e.tm-=dt;if(e.tm<=0){e.ph='rise';e.untarg=1;e.shield=1;e.tgt=null;toast('THE MOTHERSHIP RAISES ITS SHIELDS',UIC.wa)}break;
 case'rise':e.z=Math.min(34,e.z+dt*12);if(flyTo(e,WW/2,78,12,dt)&&e.z>=34){e.ph='deploy';e.tm=2.4;e.pyl=pylonSpots();e.rise=1}break}
 if(e.ph!=='arrive'){e.heal-=dt;if(e.heal<=0){e.heal=3.4;const al=[];for(const o of ENTS)if(!o.dead&&o.t===0&&!o.hid&&dd(o.x,o.y,e.x,e.y)<180*180)al.push(o);if(al.length){const t=pick(al);fxBeam(e.x+rr(-30,30),e.y-e.z+10,t.x,t.y-2,'#ff3b4a',.3);hurt(t,16,null,1);sfx('rail',t.x,t.y)}}
  e.spT-=dt;if(e.spT<=0){e.spT=30;const ed=pick(EDGES),lz=MAP.lz[ed],c=['marine','marine','flamer','sniper'];if(G.diff>0)c.push('marine');if(G.diff>1)c.push('flamer','medic');spawnDropship(ed,lz.x,lz.y,c,e.wave,null)}
  e.cd-=dt;if(e.cd<=0){e.cd=18/DIFF[G.diff].strike;orbital()}}}
function motherDead(m){const D=G.dir;D.mo=0;D.boomT=3.2;D.boomX=m.x;D.boomY=m.y-m.z;flash('#ffffff',.5);
 for(const e of ENTS)if(!e.dead&&e.t===1&&e!==m){for(let i=0;i<4;i++)part(e.x,e.y-3,rr(-5,5),rr(-40,-20),.6,'#4fe3ff',1,1,0);e.dead=1;e.gone=1}
 banner('THE MOTHERSHIP IS FALLING','THE INVADERS ARE BROKEN',UIC.ac)}
function waveCleared(){const D=G.dir,n=D.wave;D.ph='prep';D.tm=prepTime(n+1);AU.battle=0;D.push=0;
 if(G.diff<2)D.intel=blendI(D.intel,snapshot(),G.diff===0?.25:.45);
 if((n+1)%3===0&&!isMotherWave(n+1))D.scoutT=6;
 D.raidT=(n>=3&&Math.random()<DIFF[G.diff].raid)?rr(14,Math.max(16,D.tm-16)):-1;
 D.outCd--;if(n+1>=DIFF[G.diff].out&&D.outCd<=0&&outpostsAlive()<2){D.outT=rr(8,18);D.outCd=4}
 const ws=G.ws||{kills:0,lost:0,bio:0,dna:0,hatched:0,xp0:G.xp,t0:G.t},bonus=15+n*3;G.bio+=bonus;
 G.sum={n:n,kills:ws.kills,lost:ws.lost,bio:ws.bio,dna:ws.dna,hatched:ws.hatched,xp:Math.round(G.xp-ws.xp0),time:G.t-ws.t0,bonus:bonus,hint:hintText(G.diff===2?snapshot():D.intel)};
 G.best=Math.max(G.best||0,n);onWaveCleared()}
