// VERTX AI: the v4 features (07c_vxai.js, v4 section). usage: node test/vxai4.js [scen|census|all] [seeds] [vxd] [bd] [minutes]
//  scen   (default): set-up situations, each must make the AI use one v4 feature by the player's rules. PASS/FAIL per check.
//  census: whole matches, the VERTX AI (G.vxd=vxd) against the hive AI (difficulty bd); how often each feature was used.
//  all: both. ONLY=sell,cpu (environment) runs some of the set-up checks. seeds = comma list (default 12,13; census 11).
//  The AI and the matches are not seeded, so census numbers vary run to run.
const ROOT=require('path').resolve(__dirname,'..');const {chromium}=require('playwright');
const mode=process.argv[2]||'scen',seeds=(process.argv[3]||(mode==='census'?'11':'12,13')).split(',').map(Number),vxd=+(process.argv[4]||1),bd=+(process.argv[5]||1),mins=+(process.argv[6]||30);
// shared page helpers (prepended to every scenario)
const H=`const N=()=>Object.assign({sell:0,cpu:0,tup:0,dem:0,burn:0,blis:0,metG:0,dodge:0,punish:0,strike:0,cp4:0,guard:0,wt:0,fop:0,ferry:0},(G.vai&&G.vai.v4&&G.vai.v4.n)||{});
const calm=()=>{for(const e of ENTS)if(!e.dead&&e.t===0&&!e.d.bld&&e.type!=='queen'&&e.type!=='drone')hurt(e,1e6,null,1)};
const post=()=>{let c=VXA.front||VXA.cps[0];if(c)return c;const m=G.ms;const p=hFindSpot('hq',m.x,m.y+70);c=spawn('hq',p[0],p[1]);c.prog=1;G.blkDirty=1;XBT.sim(1);return c};
const N5=()=>Object.assign({hunt:0,ring:0,tstrike:0,lead:0,back:0,sgw:0},(G.vai&&G.vai.v5&&G.vai.v5.n)||{});
const calm5=()=>{for(const e of ENTS)if(!e.dead&&e.t===0&&!e.d.bld&&e.type!=='queen'&&e.type!=='drone'&&e.type!=='titan'&&e.type!=='tswell')hurt(e,1e6,null,1)};
const tnear=(c,d)=>{let tu=null;for(const e of ENTS)if(!e.dead&&e.t===1&&e.type==='turret'&&dd(e.x,e.y,c.x,c.y)<60*60){tu=e;break}if(!tu)return null;const a0=Math.atan2(tu.y-c.y,tu.x-c.x);
 for(let k=0;k<12;k++){const a=a0+(k%2?1:-1)*Math.ceil(k/2)*.25,x=tu.x+Math.cos(a)*d,y=tu.y+Math.sin(a)*d;if(!blockedAt(x,y,1)&&!inPool(x,y)&&dd(x,y,c.x,c.y)>(d+20)**2*.6)return[x|0,y|0,tu]}return null};
const ring=(c,n)=>{let k=vxaCount(c,'turret');for(let a=0;a<6.3&&k<n;a+=.35){const x=Math.round(c.x+Math.cos(a)*48),y=Math.round(c.y+Math.sin(a)*48);if(!vxPlaceWhy('turret',x,y,1)){const t=spawn('turret',x,y);t.prog=1;G.blkDirty=1;k++}}XBT.sim(1);return k};
`;
const SC={
 // a turret cut off from every command post, an empty purse and a broken army: sold for credits
 sell:`(s)=>{XBT.startH(1,s,2);G.vxd=1;XBT.sim(250);calm();const c=post();let p=null;
  for(let a=0;a<6.3&&!p;a+=.3){const x=Math.round(c.x+Math.cos(a)*170),y=Math.round(c.y+Math.sin(a)*170);if(!vxPlaceWhy('turret',x,y,1)&&vxaNear(VXA.cpa,x,y)&&dd(x,y,c.x,c.y)>(vxCPR(c)+20)**2)p=[x,y]}
  if(!p)return{ok:0,why:'no spot'};const t=spawn('turret',p[0],p[1]);t.prog=1;G.blkDirty=1;const ux=c.x-p[0],uy=c.y-p[1],ul=Math.hypot(ux,uy)||1;for(let i=0;i<5;i++)spawn('brute',p[0]-ux/ul*85+i*3,p[1]-uy/ul*85+i*3);
  const eye=spawn('marine',p[0]-ux/ul*45,p[1]-uy/ul*45);G.h.cr=0;XBT.sim(4);return{ok:N().sell>=1&&(t.dead||t.sold)?1:0,sell:N().sell,cr:N().sellCr}}`,
 // a front post with a full turret ring at ship level IV and money: CP MK II
 cpu:`(s)=>{XBT.startH(1,s,2);G.vxd=1;XBT.sim(250);calm();const c=post();VXA.front=c;ring(c,3);G.h.tech=Math.max(G.h.tech,4);G.vai.t0-=700;G.h.cr=3000;
  XBT.sim(20);const up=VXA.cps.some(q=>(q.lvl|0)>=2||q.bu);return{ok:N().cpu>=1&&up?1:0,cpu:N().cpu}}`,
 // the turret perk from the campaign and a full ring: TURRET MK II
 tup:`(s)=>{XBT.startH(1,s,2,{perks:{1:{turret:2}}});G.vxd=1;XBT.sim(250);calm();const c=post();VXA.front=c;ring(c,4);G.h.tech=Math.max(G.h.tech,3);G.h.cr=3000;
  XBT.sim(25);const up=ENTS.some(e=>!e.dead&&e.type==='turret'&&e.t===1&&((e.lvl|0)>=2||e.bu));return{ok:N().tup>=1&&up?1:0,tup:N().tup}}`,
 // a post that found no room for a building, a rock inside its ring: demolished
 dem:`(s)=>{XBT.startH(1,s,2);G.vxd=1;XBT.sim(200);calm();let best=null;
  for(const r of MAP.rocks){if(r.ovg||r.off||!terCanDemolish(1,r))continue;for(let a=0;a<6.3;a+=.5){const x=Math.round(r.x+Math.cos(a)*(r.r+30)),y=Math.round(r.y+Math.sin(a)*(r.r+30));
   if(!vxPlaceWhy('hq',x,y,1)&&dd(x,y,G.ms.x,G.ms.y)<260*260){best=[r,x,y];break}}if(best)break}
  if(!best)return{ok:0,why:'no rock'};const c=spawn('hq',best[1],best[2]);c.prog=1;G.blkDirty=1;XBT.sim(1);G.h.cr=2000;const A=G.vai;
  for(let i=0;i<20&&!N().dem;i++){A.ns[c.id+'turret']=G.t;XBT.sim(1)}const j=terJobs(1).length;return{ok:N().dem>=1?1:0,dem:N().dem,jobs:j}}`,
 // a fungus node next to a gut pit the AI has seen, close to its post: burnt
 burn:`(s)=>{XBT.startH(1,s,2);G.vxd=1;XBT.sim(250);calm();const c=post();let n=null,bs=1e18;
  for(const q of G.fungus){if(q.amt<75||!fogEx(1,q.x,q.y))continue;const d=dd(q.x,q.y,c.x,c.y);if(d>50*50&&d<270*270&&d<bs){bs=d;n=q}}if(!n)return{ok:0,why:'no node'};
  const pit=spawn('pit',n.x+18,n.y);pit.prog=1;G.blkDirty=1;const A=G.vai;A.iv.b[pit.id]=['pit',pit.x,pit.y,G.t];G.h.cr=2000;
  for(let i=0;i<30&&!N().burn;i++)XBT.sim(1);return{ok:N().burn>=1?1:0,burn:N().burn,d:Math.round(Math.sqrt(bs))}}`,
 // a hive blister next to the post: the army shoots it before the skitters inside come out on their own
 blis:`(s)=>{XBT.startH(1,s,2);G.vxd=1;XBT.sim(300);calm();const c=post();let o=null,bs=1e18;
  for(const r of MAP.rocks){if(r.ovg||r.off)continue;const d=dd(r.x,r.y,c.x,c.y);if(d>40*40&&d<(vxCPR(c)+30)**2&&d<bs){bs=d;o=r}}if(!o)return{ok:0,why:'no rock'};
  terMakeBlister(o,null);XBT.sim(40);const b=ENTS.find(e=>!e.dead&&e.type==='blister'&&e.toi===o.i);return{ok:!b?1:0,blis:N().blis,left:b?Math.round(b.hp):0}}`,
 // a meteor invasion against a VERTX-held world: gather while the meteors are inbound, punish the landing
 // (a short hold, so the brood war chest stays small: a 12 min hold brings ~43 brood and the AI rightly holds back)
 met:`(s)=>{XBT.startH(2,s,2,{front:{hold:1,tier:'r',tmin:5,inv:'meteor',stier:'o'}});G.vxd=2;
  for(let i=0;i<50;i++){XBT.sim(5);if(G.over)break;const n=N();if(n.metG&&(n.punish||n.strike)&&G.fr.met&&G.fr.met.ph==='done')break}
  const n=N();return{ok:n.metG>=1&&(n.punish+n.strike)>=1?1:0,metG:n.metG,dodge:n.dodge,strike:n.strike,punish:n.punish}}`,
 // ship level IV, two posts, money: a zone is cleared for a WATCH TOWER and the tower goes up in it
 wt:`(s)=>{XBT.startH(1,s,2);G.vxd=1;XBT.sim(250);calm();const c=post();if(VXA.cpa.length<2){let p=null;for(let a=0;a<6.3&&!p;a+=.4){const x=Math.round(c.x+Math.cos(a)*150),y=Math.round(c.y+Math.sin(a)*150);if(!vxPlaceWhy('hq',x,y,1))p=[x,y]}
  if(!p)return{ok:0,why:'no spot'};const c2=spawn('hq',p[0],p[1]);c2.prog=1;G.blkDirty=1}G.h.tech=Math.max(G.h.tech,4);
  for(const e of[G.heart,G.queen])if(e&&!e.dead){e.mhp=e.hp=1e6}// the match must not end before the check
  for(let i=0;i<24&&!N().wt&&!G.over;i++){G.h.cr=Math.max(G.h.cr,700);XBT.sim(10)}if(G.over&&!N().wt)return{ok:0,why:'match over'};return{ok:N().wt>=1&&countType('watch',1)>=1?1:0,wt:N().wt,zones:G.h.zones.length}}`,
 // the FORWARD OUTPOSTS perk: an outpost on cleared ground away from the posts (here the zone cleared for a watch tower)
 fop:`(s)=>{XBT.startH(1,s,2,{perks:{1:{fwdop:1}}});G.vxd=1;XBT.sim(250);calm();const c=post();if(VXA.cpa.length<2){let p=null;for(let a=0;a<6.3&&!p;a+=.4){const x=Math.round(c.x+Math.cos(a)*150),y=Math.round(c.y+Math.sin(a)*150);if(!vxPlaceWhy('hq',x,y,1))p=[x,y]}
  if(!p)return{ok:0,why:'no spot'};const c2=spawn('hq',p[0],p[1]);c2.prog=1;G.blkDirty=1}G.h.tech=Math.max(G.h.tech,4);for(const e of[G.heart,G.queen])if(e&&!e.dead){e.mhp=e.hp=1e6}
  for(let i=0;i<30&&!N().fop&&!G.over;i++){G.h.cr=Math.max(G.h.cr,700);XBT.sim(10)}const far=ENTS.filter(e=>!e.dead&&e.t===1&&e.type==='outpost'&&!vxInCPRange(e.x,e.y)).length;
  return{ok:N().fop>=1&&far>=1?1:0,fop:N().fop,far:far}}`,
 // a jeep by the post, engineers on their way to a far site: the jeep carries them
 jeep:`(s)=>{XBT.startH(1,s,2);G.vxd=1;XBT.sim(250);calm();const c=post();const E=VXA.eng.slice(0,2);if(!E.length)return{ok:0,why:'no engineer'};
  let p=null;for(let a=0;a<6.3&&!p;a+=.3){const x=Math.round(E[0].x+Math.cos(a)*260),y=Math.round(E[0].y+Math.sin(a)*260);if(!vxPlaceWhy('turret',x,y,1)&&x>20&&y>20&&x<WW-20&&y<WH-20)p=[x,y]}if(!p)return{ok:0,why:'no spot'};
  const b=spawn('turret',p[0],p[1]);b.prog=.02;b.hp=Math.max(1,b.mhp*.02);G.blkDirty=1;const j=spawn('jeep',E[0].x+10,E[0].y+8);for(const e of E){e.site=b;e.ord='idle';e.tgt=null;e.ptx=NaN}
  let mx=0;for(let i=0;i<50;i++){calm();XBT.sim(1);mx=Math.max(mx,jeepPass(j).length);if(N().ferry)break}
  return{ok:mx>=1&&N().ferry>=1?1:0,ferry:N().ferry,aboard:mx,d:Math.round(Math.sqrt(dd(j.x,j.y,b.x,b.y)))}}`,
 // Dreadcrown: the citadel stands, command posts go up without clearing
 cit:`(s)=>{elTestStart({side:1,diff:1,seed:s,emp:0,cit:1,citNow:1,bot:2});G.vxd=1;
  for(let i=0;i<20&&!N().cp4;i++)XBT.sim(15);return{ok:N().cp4>=1?1:0,cp4:N().cp4,cp:countType('hq',1)}}`,
 // v4.1 ZERO HOUR (07z_zero), the rules for both sides: the clock starts when both are down, a warning 5 minutes before,
 // then the heart takes x2 (x4 after 10 more minutes), stops healing, the mothership stops repairing, the shields fail (aegis
 // soak, queen deflect), no new heart, a dead
 // queen stays dead, the heart and queen show through the fog (the underhive too); never in the tutorial
 zh:`(s)=>{XBT.startH(1,s,2);G.vxd=1;XBT.sim(2);const z=G.zh,r={};r.t0=z&&z.t0>=0?1:0;if(!r.t0)return{ok:0,t0:0};
  G.stats.time=z.t0+ZH.t-ZH.warn+1;XBT.sim(.5);r.warn=z.w&&!z.on?1:0;
  const h=G.heart;h.hp=h.mhp*.5;let h0=h.hp;hurt(h,50,null,1);const d0=h0-h.hp;
  G.stats.time=z.t0+ZH.t+1;XBT.sim(.5);r.on=zhOn()?1:0;h0=h.hp;hurt(h,50,null,1);const d1=h0-h.hp;r.x2=d0>0&&Math.abs(d1-2*d0)<.01?1:0;
  const q=G.queen;q.hp=q.mhp*.5;XBT.sim(.1);h0=h.hp;const q0=q.hp;XBT.sim(3);r.noheal=h.hp<=h0+.001&&q.hp<=q0+.001?1:0;
  const m=G.ms;m.hp=m.mhp*.6;spS().hitT=G.t-20;const m0=m.hp;XBT.sim(3);r.norep=m.hp<=m0+.001?1:0;
  const ag=G.aeg.filter(g=>g&&!g.dead&&g.sp).length,m1=m.hp;hurt(m,50,null,1);r.noShield=ag&&Math.abs(m1-m.hp-100)<.01&&!(G.queen&&G.queen.dfl>0)?1:0;
  XBT.sim(.2);r.seen=fogVisE(1,h)&&fogVisE(1,q)?1:0;
  const H=G.heart;G.heart=null;G.bio=1000;r.noRegrow=/ZERO HOUR/.test(brCanRegrow()||'')||ugOn()&&brCanRegrow()!==''?1:0;G.heart=H;
  G.stats.time=z.t0+ZH.t+ZH.step*2+1;XBT.sim(.2);r.x4=zhMul()===4?1:0;
  killE(q,null);XBT.sim(.2);r.noreb=G.qT<0&&!G.over?1:0;
  G.zh=null;G.tut=0;XBT.sim(.5);r.tut=G.zh&&G.zh.t0<0?1:0;G.tut=-1;
  r.ok=r.t0&&r.warn&&r.on&&r.x2&&r.noheal&&r.norep&&r.noShield&&r.seen&&r.noRegrow&&r.noreb&&r.x4&&r.tut?1:0;return r}`,
 // ZERO HOUR, the VERTX AI: the queen in sight is the target, a smaller edge is enough to push, orbital strikes at the cores
 zhai:`(s)=>{XBT.startH(1,s,2);G.vxd=2;XBT.sim(240);const A=G.vai,h=G.heart,q=G.queen;if(!h||h.dead||!q||q.dead)return{ok:0,why:'no hive'};
  const X=h.x+50,Y=h.y+40,still=n=>{for(let i=0;i<n;i++){q.x=X;q.y=Y;q.vx=q.vy=0;q.ord='idle';XBT.sim(.1)}};
  G.stats.time=G.zh.t0+ZH.t+1;const p=hFindSpot('hq',G.ms.x,G.ms.y+70)||[G.ms.x,G.ms.y+70];for(let i=0;i<8;i++)spawn('marine',p[0]+i*3,p[1]);still(22);
  const r={};const tg=vxaTarget(A);r.tq=tg&&tg[2]==='q'?1:0;A.pCd=0;r.main=VXA.main.length;
  r.push=vxaCanPush(A,10,12)?1:0;G.zh.on=0;r.noPush=vxaCanPush(A,10,12)?0:1;G.zh.on=1;
  // v4.2: a strike needs ship level III and own troops in sight of the spot
  r.cs0=vxaCoreStrike(A)?1:0;G.h.cr=3000;G.h.cd.strike=0;G.h.tech=3;const sc=spawn('marine',X+20,Y+10);sc.mhp=sc.hp=1e6;const c0=A.cs|0;for(let i=0;i<8&&(A.cs|0)===c0;i++)still(10);r.cs=(A.cs|0)-c0;
  r.ok=r.tq&&r.push&&r.noPush&&r.cs>=1?1:0;return r}`,
 // ZERO HOUR, the hive AI: its super broods go up at the mothership
 zhhv:`(s)=>{XBT.startH(1,s,2);G.vxd=1;XBT.sim(120);const h=G.heart,L=[];for(let i=0;i<4;i++)L.push(spawn('reaver',h.x+20+i*4,h.y+30));
  G.stats.time=G.zh.t0+ZH.t+1;for(let i=0;i<10&&!L.some(e=>e.sp||e.asc);i++)XBT.sim(1);const up=L.filter(e=>!e.dead&&(e.sp||e.asc)).length;return{ok:up>=2?1:0,up:up}}`,
 // v4.1 SIEGE ANSWERS (07c v5 section). HUNT: a bile titan shells a turret from out of its reach; titans cannot shoot
 // troops, so the army (stronger than the nothing around it) goes for it and kills it within 40 s
 ti:`(s)=>{XBT.startH(1,s,2);G.vxd=1;XBT.sim(250);calm();const c=post();VXA.front=c;ring(c,3);const p=tnear(c,86);if(!p)return{ok:0,why:'no spot'};G.lv=Math.max(G.lv,4);
  const iv=G.vai.iv;iv.h=iv.hx=iv.q=null;G.h.seen=0;// no push at the hive meanwhile
  const t=spawn('titan',p[0],p[1]);t.ord='hold';const h0=t.hp;for(let i=0;i<40&&!t.dead;i++){calm5();XBT.sim(1)}
  return{ok:(t.dead||t.hp<h0*.5)&&N5().hunt>=1?1:0,hunt:N5().hunt,dead:t.dead?1:0,hp:Math.round(t.hp),lobs:G.brTiS|0}}`,
 // STRIKES: no army, a titan shelling the ring, credits and the strike ready: the orbital strike goes at the titan
 tist:`(s)=>{XBT.startH(1,s,2);G.vxd=2;XBT.sim(250);calm();const c=post();VXA.front=c;ring(c,3);const p=tnear(c,86);if(!p)return{ok:0,why:'no spot'};G.lv=Math.max(G.lv,4);
  for(const e of VXA.army)hurt(e,1e6,null,1);XBT.sim(1);const t=spawn('titan',p[0],p[1]);t.ord='hold';G.h.cr=2000;G.h.cd.strike=0;G.h.tech=3;let ht=0;
  for(let i=0;i<30&&!N5().tstrike;i++){calm5();XBT.sim(1)}const sk=G.dir.strikes.find(q=>dd(q.x,q.y,t.x,t.y)<q.r*q.r);return{ok:N5().tstrike>=1&&!!sk?1:0,ts:N5().tstrike,on:sk?1:0}}`,
 // RINGS: a bile bomb comes down on a site an engineer builds: it steps out of the ring it sees, then goes back to the job
 ring:`(s)=>{XBT.startH(1,s,2);G.vxd=2;XBT.sim(250);calm();const c=post();VXA.front=c;const en=VXA.eng[0];if(!en)return{ok:0,why:'no eng'};let sp=null;
  for(let a=0;a<6.3&&!sp;a+=.4){const x=Math.round(c.x+Math.cos(a)*40),y=Math.round(c.y+Math.sin(a)*40);if(!vxPlaceWhy('turret',x,y,1))sp=[x,y]}if(!sp)return{ok:0,why:'no spot'};
  const b=spawn('turret',sp[0],sp[1]);b.prog=.3;b.hp=b.mhp*.3;G.blkDirty=1;en.x=b.x+5;en.y=b.y+4;en.site=b;en.ord='idle';en.tgt=null;XBT.sim(.6);if(!fogSees(1,b.x,b.y))return{ok:0,why:'not in sight'};
  (G.brBomb||(G.brBomb=[])).push({x:b.x,y:b.y,sx:b.x+80,sy:b.y-12,t:0,T:1.4,r:14,d:24,vb:2.5,sid:0});const e0=en.hp;XBT.sim(1.6);const hit=en.hp<e0;
  for(let i=0;i<10&&en.site!==b;i++)XBT.sim(.5);return{ok:!hit&&N5().ring>=1&&en.site===b?1:0,ring:N5().ring,hit:hit?1:0,back:en.site===b?1:0}}`,
 // SIEGE WATCH: brood massing just outside the turrets' reach, more than 95 px from the command post, is a threat
 sgw:`(s)=>{XBT.startH(1,s,2);G.vxd=2;XBT.sim(250);calm();const c=post();VXA.front=c;ring(c,3);let tu=null,bd=0;for(const e of ENTS)if(!e.dead&&e.t===1&&e.type==='turret'&&dd(e.x,e.y,c.x,c.y)<60*60){const d=dd(e.x,e.y,G.heart.x,G.heart.y);if(!tu||d<bd){tu=e;bd=d}}if(!tu)return{ok:0,why:'no turret'};
  for(let i=0;i<14;i++)spawn('marine',c.x+(i%5)*6-12,c.y+18+(i/5|0)*6);XBT.sim(2);
  const ux=G.heart.x-tu.x,uy=G.heart.y-tu.y,ul=Math.hypot(ux,uy),px=tu.x+ux/ul*100,py=tu.y+uy/ul*100;for(let i=0;i<6;i++)spawn('spitter',px+(i%3)*5,py+(i/3|0)*5).ord='hold';
  spawn('raider',px-ux/ul*30,py-uy/ul*30).ord='hold';XBT.sim(3);const th=G.vai.thr,far=VXA.cpa.every(q=>dd(q.x,q.y,px,py)>100*100),b=th?vxaById(th.id):null;
  return{ok:far&&b&&b.type!=='hq'?1:0,far:far?1:0,thr:b?b.type:'',st:G.vai.st}}`,
 // SIEGE WATCH, a mass stronger than the army: seen (the siege point) but not charged out of the guns' reach (in full
 // sight the whole time, and no push of its own in the way)
 sgs:`(s)=>{XBT.startH(1,s,2);G.vxd=2;XBT.sim(250);calm();const c=post();VXA.front=c;ring(c,3);let tu=null,bd=0;for(const e of ENTS)if(!e.dead&&e.t===1&&e.type==='turret'&&dd(e.x,e.y,c.x,c.y)<60*60){const d=dd(e.x,e.y,G.heart.x,G.heart.y);if(!tu||d<bd){tu=e;bd=d}}if(!tu)return{ok:0,why:'no turret'};
  for(let i=0;i<14;i++)spawn('marine',c.x+(i%5)*6-12,c.y+18+(i/5|0)*6);XBT.sim(2);
  const ux=G.heart.x-tu.x,uy=G.heart.y-tu.y,ul=Math.hypot(ux,uy),px=tu.x+ux/ul*100,py=tu.y+uy/ul*100,n=Math.max(12,Math.ceil((G.vai.myP||0)/1.5*1.2));for(let i=0;i<n;i++)spawn('spitter',px+(i%5)*5,py+(i/5|0)*5).ord='hold';
  G.vai.pCd=G.t+999;fogReveal(1,px,py,70,8);XBT.sim(3);const th=G.vai.thr,m=vxa5S(G.vai).ms,b=m&&G.t-m.t<4?vxaById(m.id):null,far=VXA.cpa.every(q=>dd(q.x,q.y,px,py)>100*100);
  return{ok:far&&b&&b.type!=='hq'&&!(th&&th.id===b.id)&&G.vai.st!=='def'?1:0,far:far?1:0,seen:b?b.type:'',n:n,myP:G.vai.myP,st:G.vai.st}}`,
 // TOWERS: once it has seen a titan it wants one more watch tower, its clearing beside the front post toward the hive
 wt5:`(s)=>{XBT.startH(1,s,2);G.vxd=1;XBT.sim(250);calm();const c=post();VXA.front=c;ring(c,3);const A=G.vai;calm5();for(const e of ENTS)if(!e.dead&&e.t===0&&(e.type==='titan'||e.type==='tswell'))hurt(e,1e6,null,1);XBT.sim(.5);vxa5S(A).tiT=-99;const w0=vxa5WtX(A);const p=tnear(c,86);if(!p)return{ok:0,why:'no spot'};G.lv=Math.max(G.lv,4);
  const t=spawn('titan',p[0],p[1]);t.ord='hold';for(let i=0;i<6;i++){calm5();XBT.sim(1)}const w1=vxa5WtX(A),z=vxa5TwSite(A);const d=z?Math.sqrt(dd(z[0],z[1],c.x,c.y)):0,hd=vxaHiveDir(A,c.x,c.y),fw=z?((z[0]-c.x)*hd[0]+(z[1]-c.y)*hd[1])/d:0;
  return{ok:!w0&&w1>=1&&z&&d>=105&&fw>.3?1:0,w0:w0,w1:w1,d:Math.round(d),fw:Math.round(fw*100)/100}}`,
 // the commander is out: a bodyguard stays with it
 cmd:`(s)=>{elTestStart({side:1,diff:1,seed:s,emp:0,cit:1,citNow:1,bot:2});G.vxd=1;XBT.sim(60);const ct=eliteCitadel();if(ct)hurt(ct,1e6,null,1);
  XBT.sim(30);const m=eliteCommander(),g=ENTS.filter(e=>!e.dead&&e.vq==='g'&&m&&dd(e.x,e.y,m.x,m.y)<140*140).length;return{ok:N().guard>=1&&g>=1?1:0,guard:N().guard,near:g,cmd:m?Math.round(m.hp):0}}`,
};
const CENSUS=`(s,vxd,bd,mins)=>{XBT.startH(bd,s,2);G.vxd=vxd;for(let i=0;i<mins*2;i++){XBT.sim(30);if(G.over)break}
 return{r:G.over?(G.won?'V':'B'):'-',cl:Math.round(G.t-HEADSTART),T:G.h.tech,n:G.vai.v4?G.vai.v4.n:{}}}`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];
 p.on('pageerror',e=>errs.push('pageerror: '+e.message+' '+(e.stack||'').split('\n').slice(0,4).join(' | ')));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto('file://'+ROOT+'/xenobrood.html');await p.waitForTimeout(300);let fail=0;
 if(mode==='scen'||mode==='all'){
  const only=(process.env.ONLY||'').split(',').filter(Boolean);
  for(const k in SC){if(only.length&&only.indexOf(k)<0)continue;let pass=0;const info=[];
   let n=0;for(const s of seeds){const r=await p.evaluate(([src,s])=>XBT.run(src,[s]),['(s)=>{'+H+'return ('+SC[k]+')(s)}',s]);info.push(JSON.stringify(r));if(r&&r.why)continue;n++;if(r&&r.ok)pass++}
   // a feature passes when the AI used it in most of the set-up games (the AI is not seeded); a map without the set-up is skipped
   const ok=n>0&&pass*2>=n;if(!ok)fail++;console.log((ok?'PASS ':'FAIL ')+k.padEnd(5)+' '+pass+'/'+n+'  '+info.join(' '))}}
 if(mode==='census'||mode==='all'){const tot={},res={V:0,B:0,'-':0};
  for(const s of seeds){const r=await p.evaluate(([src,a])=>XBT.run(src,a),[CENSUS,[s,vxd,bd,mins]]);res[r.r]++;for(const k in r.n)tot[k]=(tot[k]||0)+r.n[k];
   console.log('game seed '+s+' '+r.r+' clock '+r.cl+' T'+r.T+' '+JSON.stringify(r.n))}
  const g=seeds.length;console.log(`CENSUS vxd${vxd} bd${bd} ${g} games: VERTX ${res.V} BROOD ${res.B} open ${res['-']}`);
  console.log('per game: '+Object.keys(tot).map(k=>k+' '+(tot[k]/g).toFixed(2)).join(', '))}
 if(errs.length){fail++;console.log('errors:\n'+errs.slice(0,5).join('\n'))}
 console.log(fail?'VXAI4 FAIL '+fail:'VXAI4 OK');await b.close();process.exit(fail?1:0)})();
