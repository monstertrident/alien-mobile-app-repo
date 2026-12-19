// ===================== 07y_planetfall: PLANETFALL (the brood aims its meteors, the seed nests) =====================
// A meteor invasion (07v_front, G.fr.met) in three acts, the same rules for a person and for the AI on either side:
//  ORBIT: the warning (FRMET.warn s). An orbital survey shows the brood the VERTX world for PFC.survey s (its buildings stay
//   on the brood map as ghosts). Until PFC.lock s before the fall the brood aims (pfAim, rule pfWhy): the SEED (the big
//   meteor: heart, queen, royals, drones) only where VERTX sees nothing right now and the heart has room; the WAR meteors
//   (the war chest) around any open spot, a VERTX base too. Unaimed meteors land on their own: the seed on the hidden spot
//   farthest from the VERTX buildings the brood knows, the war meteors around the seed. Then the aim locks and both sides
//   see the impact rings (SEED and WAR) until the meteors land.
//  INTERCEPT: an orbital strike that lands on a ring before its meteor does breaks that meteor up: a war meteor loses
//   PFC.burn of its brood, the seed shell cracks (its nest opens PFC.crack s sooner). Strikes on the nest crack it too.
//  NEST: the heart lands buried in the seedstone for PFC.nest[source tier] s and takes no damage (everything else of the
//   brood can be hurt; a dead queen is reborn at the heart as always). Then it erupts: a shockwave hits VERTX near it and
//   the heart is open to attack.
//  HEAVY METEORS: a BLACK source world sends dense seedstone. Its war meteors flatten buildings where they land
//   (PFC.bomb) and its seed splits into spores: PFC.bloom fungus fields bloom by the crater.
// The war brood came paid in the war chest: they take no supply (e.free, like blister skitters).
// The hive AI aims through pfAim with its own fog memory (G.hv.iv), guards the nest, and a hive that lands at the
// ascension level heads for the sky at once. The VERTX AI meets war meteors aimed at its base, strikes rings and the
// nest, and steps out of the eruption.
// Hooks: 07v (frMetInit, frMetTick, frImpact, frSeed, frontTick, frontHUD, frontDrawWorld, frontArmor), 07e (hv4Turn,
// hvArmy, hvTech), 07c (vxa4Hold, vxa4Meteor), 07_director (strikeHit), 09_ui (tapWorld), 09f (KBI.pfaim.ok), 10_render
// (drawEnt). State: G.fr.pf (saved with G; a save without it loads as no aim and no nest), heart.pfN (the nest is shut).

// lock: s before the fall the aim locks; survey: s the brood sees the whole world; sr: the seed spot and this far around it
// must be out of VERTX sight; far: the auto seed prefers this distance from VERTX buildings; wr: war meteors scatter this
// far around their aim; burn: share of a broken war meteor that burns up; crack: s a cracked seed or nest loses; nest: s
// the heart stays buried by source tier; eR/eU/eB: eruption radius, damage to units / buildings; react: s the hive AI
// looks before it aims (EASY..EXTREME); vxD: VERTX buildings this close to the war aim make the VERTX AI defend there;
// bomb: war meteor damage to buildings by source tier (0: the plain blast, FRMET.dS) in radius bR; bloom: fungus fields
// (3 nodes of bAmt each) that bloom by the seed crater, by source tier
const PFC={lock:10,survey:4,sr:24,far:600,fung:150,wr:44,burn:.5,crack:20,nest:{g:120,o:180,r:240,b:300},eR:64,eU:200,eB:120,
 react:[14,7,4,3],vxD:150,bomb:{g:0,o:0,r:0,b:400},bR:26,bloom:{g:0,o:0,r:0,b:2},bAmt:800};
function pfSrc(){return G&&G.fr&&G.fr.src||'g'}
// the building damage of a war meteor (0 = the plain blast)
function pfBomb(){return PFC.bomb[pfSrc()]|0}

// ---------- state and rules ----------
function pfOn(){return!!(G&&G.fr&&G.fr.met)}
function pfS(){const F=G&&G.fr;if(!F||!F.met)return null;let S=F.pf;
 if(!S||typeof S!=='object')S=F.pf={sel:'s',sx:-1,sy:-1,wx:-1,wy:-1,lk:0,cr:0,nT:0,nM:0,asc:0,vs:-99,vn:-99};return S}
// the brood can still aim (the warning runs and the aim has not locked)
function pfOpen(){const S=pfS();if(!S)return false;const M=G.fr.met;return M.ph==='warn'&&!S.lk&&M.t>PFC.lock}
// the brood player aims right now (keys, taps, the orbit panel)
function pfKbOn(){return!!(G&&MODE==='game'&&G.pt===0&&!G.bot&&pfOpen())}
// the rule for a spot, whoever aims: '' = allowed, else why not
function pfRule(k,x,y){if(!(x>=40&&x<=WW-40&&y>=44&&y<=WH-40))return'TOO CLOSE TO THE EDGE';
 if(k==='s'){if(!brHeartOK(x,y))return'NO ROOM FOR THE HEART THERE';
  for(let i=0;i<5;i++){const a=i*TAU/4,r=i?PFC.sr:0;if(fogSees(1,clamp(x+Math.cos(a)*r,0,WW-1),clamp(y+Math.sin(a)*r,0,WH-1)))return'VERTX SEES THAT SPOT'}return''}
 if(inPool(x,y))return'NOT INTO A POOL';for(const q of MAP.rocks)if(dd(x,y,q.x,q.y)<(q.r+4)*(q.r+4))return'NOT ONTO A ROCK';return''}
function pfWhy(k,x,y){if(!pfOpen())return'THE AIM IS LOCKED';return pfRule(k,x,y)}
// aim the seed ('s') or the war meteors ('w') at x,y: '' when done, else the reason
function pfAim(k,x,y){const w=pfWhy(k,x,y);if(w)return w;const S=pfS();x=Math.round(x);y=Math.round(y);if(k==='s'){S.sx=x;S.sy=y}else{S.wx=x;S.wy=y}return''}

// ---------- what the brood knows, where it lands by itself ----------
// VERTX buildings the brood knows: the hive AI memory, else what the brood sees now and its ghosts
function pfKnown(){const L=[],A=G.hv;
 if(A&&A.iv&&A.iv.b&&!(G.pt===0&&!G.bot)){for(const k in A.iv.b){const r=A.iv.b[k];L.push([r[1],r[2],r[0]])}return L}
 for(const e of ENTS){if(e.dead||e.t!==1||!e.d.bld||e.sp)continue;if(fogVisE(0,e)||FOG.gh.has(e.id))L.push([e.x,e.y,e.type])}return L}
// the seed: a hidden spot with room, far from the known buildings, by a fungus field if it can (worth PFC.fung px)
function pfPickSeed(B){let best=null,bs=-1e9;
 for(let k=0;k<220;k++){const x=Math.round(rr(40,WW-40)),y=Math.round(rr(44,WH-40));if(pfRule('s',x,y))continue;
  let nb=1e9;for(const b of B){const d=dd(x,y,b[0],b[1]);if(d<nb)nb=d}nb=Math.sqrt(nb);
  let fd=1e9;for(const f of MAP.fields){const d=dd(x,y,f.x,f.y);if(d<fd)fd=d}
  const s=Math.min(nb,PFC.far)+(fd<110*110?PFC.fung:0)+rr(0,20);if(s>bs){bs=s;best=[x,y]}}
 return best}
// the war meteors: the thickest known cluster of VERTX buildings (posts and outposts count most)
function pfPickWar(B){let best=null,bs=0;const W={hq:4,outpost:3,pylon:2,fence:0,gate:0};
 for(const c of B){if(W[c[2]]===0)continue;let s=0;for(const o of B)if(dd(o[0],o[1],c[0],c[1])<90*90)s+=W[o[2]]===undefined?1:W[o[2]];
  if(s>bs&&!pfRule('w',c[0],c[1])){bs=s;best=[Math.round(c[0]),Math.round(c[1])]}}
 return best}
// a war meteor spot around the aim: open ground, never inside a building (else a spot near it, as unaimed ones pick)
function pfWarSpot(x,y,i){for(let k=0;k<16;k++){const a=i*2.4+k*.9+rr(-.3,.3),d=i||k?rr(10,PFC.wr):0,px=Math.round(clamp(x+Math.cos(a)*d,40,WW-40)),py=Math.round(clamp(y+Math.sin(a)*d*.85,44,WH-40));
  if(pfRule('w',px,py))continue;let ok=true;for(const e of ENTS)if(!e.dead&&e.d.bld&&!e.sp&&dd(px,py,e.x,e.y)<(e.r+3)*(e.r+3)){ok=false;break}if(ok)return[px,py]}
 return frMetSpot(0,[x,y])}

// ---------- the warning: survey, lock ----------
// frMetInit: say what comes (the orbital survey itself starts with the first tick, once the fog is set up)
function pfInit(){const S=pfS();if(!S)return;pfActs();
 if(G.pt===0){toast('ORBITAL SURVEY: AIM THE SEED AND THE WAR METEORS',UIC.ac);toast('TAP SEED OR WAR, THEN THE MAP',UIC.dim)}
 else toast('THE BROOD AIMS FROM ORBIT: IMPACT RINGS SHOW '+PFC.lock+' S BEFORE THE FALL',UIC.wa)}
// every tick of the warning (frMetTick): lock the aim PFC.lock s before the fall
function pfWarn(M){const S=pfS();if(!S||S.lk)return;if(!S.sv){S.sv=1;fogReveal(0,WW/2,WH/2,Math.hypot(WW,WH)/2+16,PFC.survey)}if(M.t>PFC.lock)return;pfLock(M)}
function pfLock(M){const S=pfS();S.lk=1;let c=null;
 for(const m of M.list){if(!m.big)continue;let p=S.sx>=0?[S.sx,S.sy]:pfPickSeed(pfKnown());if(!p)p=frMetSpot(1);m.x=p[0];m.y=p[1];m.a=rr(-.4,.4);c=p}
 let i=0,last=0;for(const m of M.list){if(m.big)continue;const p=S.wx>=0?pfWarSpot(S.wx,S.wy,i):frMetSpot(0,c);m.x=p[0];m.y=p[1];m.at=FRMET.fs+i*FRMET.gap+rr(0,.35);m.a=rr(-.6,.6);last=Math.max(last,m.at);i++}
 for(const m of M.list)if(m.big)m.at=Math.max(FRMET.fb,last+1);
 M.lk=1;sfx('warn');
 if(G.pt===1){toast('IMPACT RINGS LOCKED: STRIKE A RING TO BREAK ITS METEOR',UIC.dn);for(const m of M.list)if(m.big)ping(m.x,m.y);if(S.wx>=0)ping(S.wx,S.wy)}
 else toast('AIM LOCKED: VERTX SEES THE RINGS NOW',UIC.wa)}
// the time until meteor m lands (s), or -1 when it is down
function pfETA(M,m){if(m.hit)return-1;return M.ph==='warn'?M.t+(m.at||0):(m.at||0)-M.ft}

// ---------- intercept, nest, eruption ----------
// strikeHit (07_director): a strike on a ring breaks its meteor; a strike on the nest cracks it
function pfRingAt(x,y,r){const S=pfS();if(!S)return false;const M=G.fr.met,h=G.heart;
 if(S.lk&&M.ph!=='done')for(const m of M.list){if(m.hit||m.shot)continue;const R=r+(m.big?FRMET.rB*.5:FRMET.rS);if(dd(m.x,m.y,x,y)<=R*R)return true}
 return!!(h&&h.pfN&&!h.dead&&S.nT>0&&dd(h.x,h.y,x,y)<(r+h.r+4)*(r+h.r+4))}
// is there anything to crack right now (a locked ring, the nest)? Then the strike button works at any tech level
function pfRings(){const S=pfS();if(!S)return false;const M=G.fr.met,h=G.heart;return!!(S.lk&&M.ph!=='done'&&M.list.some(m=>!m.hit&&!m.shot))||!!(h&&h.pfN&&!h.dead&&S.nT>0)}
function pfStrike(s){const S=pfS();if(!S)return;const M=G.fr.met;
 if(S.lk&&M.ph!=='done')for(const m of M.list){if(m.hit||m.shot)continue;const R=s.r+(m.big?FRMET.rB*.5:FRMET.rS);if(dd(m.x,m.y,s.x,s.y)>R*R)continue;m.shot=1;
  if(m.big){S.cr=(S.cr|0)+1;floatT('SEED CRACKED -'+PFC.crack+'S',m.x,m.y-24,'#9fc4e8')}
  else{const n=Math.floor(m.u.length*PFC.burn);m.u.splice(0,n);floatT('METEOR BROKEN',m.x,m.y-18,'#9fc4e8')}
  for(let i=0;i<18;i++){const a=Math.random()*TAU,v=rr(20,70);part(m.x,m.y-50,Math.cos(a)*v,Math.sin(a)*v*.6-rr(0,20),rr(.4,.9),pick(['#ffc23d','#ff7a1a','#5a3c1c','#dff1ff']),2,1,40)}fxBoom(m.x,m.y-50,8)}
 const h=G.heart;if(h&&h.pfN&&!h.dead&&dd(h.x,h.y,s.x,s.y)<(s.r+h.r+4)*(s.r+h.r+4)&&S.nT>0){S.nT=Math.max(1,S.nT-PFC.crack);floatT('NEST CRACKED -'+PFC.crack+'S',h.x,h.y-26,'#9fc4e8');sfx('boom',h.x,h.y)}}
// frSeed: the heart lands buried; a heavy seed blooms fungus by the crater
function pfNest(h){const S=pfS();if(!S||!h)return;const src=pfSrc(),T=PFC.nest[src]||PFC.nest.g;
 S.nM=T;S.nT=Math.max(20,T-(S.cr|0)*PFC.crack);h.pfN=1;h.untarg=1;S.asc=G.lv>=BRC.pool.lv?1:0;
 const n=PFC.bloom[src]|0;if(!n||S.bl)return;S.bl=[];
 for(let k=0;k<n;k++){let p=null;for(let j=0;j<10&&!p;j++){const a=k*2.4+.7+j*.6,d=40+j*3,fx=Math.round(clamp(h.x+Math.cos(a)*d,24,WW-24)),fy=Math.round(clamp(h.y+Math.sin(a)*d*.9,24,WH-24));
   if(!inPool(fx,fy)&&!MAP.rocks.some(q=>dd(fx,fy,q.x,q.y)<(q.r+10)*(q.r+10))&&!ENTS.some(e=>!e.dead&&e.d.bld&&!e.sp&&dd(fx,fy,e.x,e.y)<(e.r+10)*(e.r+10)))p=[fx,fy]}
  if(p){S.bl.push(p);pfBloom(p[0],p[1]);for(let i=0;i<10;i++)part(p[0]+rr(-6,6),p[1]+rr(-4,4),rr(-8,8),rr(-20,-6),rr(.4,.8),pick(['#7cff4f','#d4ff9a','#2fa83f']),1,0,30)}}
 G.blkDirty=1}
// one bloom field: 3 fungus nodes (G.fungus is MAP.nodes; a load adds them again, pfLoad)
function pfBloom(x,y){const fi=MAP.fields.length;MAP.fields.push({x:x,y:y,n:3,amt:PFC.bAmt,near:1,pf:1});
 for(let i=0;i<3;i++){const b=i*TAU/3+.4;G.fungus.push({x:Math.round(x+Math.cos(b)*6),y:Math.round(y+Math.sin(b)*5),f:fi,max:PFC.bAmt,amt:PFC.bAmt,r:4,n:0})}}
// deserialize (08_save), before the fungus amounts: the bloom fields of this battle again, in the same order
function pfLoad(){const S=G&&G.fr&&G.fr.pf;if(!S||!Array.isArray(S.bl))return;for(const p of S.bl)if(p&&p.length===2)pfBloom(p[0],p[1]);G.blkDirty=1}
// frontTick: the nest timer
function pfTick(dt){const S=G.fr.pf;if(!S||!(S.nT>0))return;const h=G.heart;
 if(!h||h.dead||!h.pfN){S.nT=0;if(h&&h.pfN){h.pfN=0;h.untarg=0}return}
 S.nT-=dt;if(S.nT<=10&&S.nT+dt>10&&G.pt===1)toast('THE SEED NEST ERUPTS IN 10 S - STAND CLEAR',UIC.dn);
 if(S.nT<=0){S.nT=0;pfErupt(h)}}
function pfErupt(h){h.pfN=0;h.untarg=0;frBlast(h.x,h.y,PFC.eR,PFC.eU,PFC.eB);
 fxBoom(h.x,h.y,12);fxRing(h.x,h.y,2,PFC.eR+6,.8,'#ff5fae');fxRing(h.x,h.y,1,PFC.eR*.6,.6,'#ffb3dc');shake(7);sfx('boom',h.x,h.y);
 for(let i=0;i<34;i++){const a=Math.random()*TAU,v=rr(16,80);part(h.x,h.y-4,Math.cos(a)*v,Math.sin(a)*v*.6-rr(10,30),rr(.5,1.1),pick(['#5a3c1c','#3e2a16','#ff5fae','#b45cf0','#2a2024']),2,0,70)}
 fogReveal(1,h.x,h.y,40,3);
 if(G.pt===0)banner('THE NEST ERUPTS','THE HEART IS OPEN NOW - GUARD IT',UIC.ac);else banner('THE SEED NEST ERUPTS','THE HEART CAN BE HURT NOW',UIC.dn)}

// ---------- the brood player: orbit panel, taps, key ----------
function pfActs(){if(typeof ACTS==='undefined'||ACTS.pfsel)return;
 ACTS.pfsel=(a)=>{if(!pfKbOn())return;const S=pfS();S.sel=a==='s'||a==='w'?a:(S.sel==='s'?'w':'s');sfx('ui');
  toast(S.sel==='s'?'AIM THE SEED: TAP A SPOT VERTX CANNOT SEE':'AIM THE WAR METEORS: TAP ANY OPEN SPOT',S.sel==='s'?'#ff5fae':'#ffc23d')}}
// tapWorld: while the brood aims, a tap on the map sets the chosen aim
function pfTap(wx,wy){if(!pfKbOn())return false;const S=pfS(),k=S.sel==='w'?'w':'s',w=pfAim(k,wx,wy);
 if(w){toast(w,UIC.dn);sfx('err');return true}
 marker(wx,wy,3);sfx('cmd');toast(k==='s'?'SEED AIMED':'WAR METEORS AIMED',k==='s'?'#ff5fae':'#ffc23d');return true}
function pfPanel(F){const S=pfS(),M=F.met,bh=L.btnH+2,pw=Math.min(236,L.viewR-SAFE.l-8),px=(((L.viewR+SAFE.l)-pw)>>1),ph=bh+20,
  py=(L.land?H-SAFE.b-28:L.viewB-17)-ph;pfActs();
 panel(px,py,pw,ph,'rgba(10,5,18,.92)','#ff5fae');
 txt('AIM FROM ORBIT',px+4,py+3,'#ff5fae');txt('LOCK '+fmtT(Math.max(0,M.t-PFC.lock)),px+pw-4,py+3,UIC.wa,1,2);
 txt(S.sel==='w'?'TAP THE MAP: WAR METEORS LAND THERE':'TAP THE MAP: SEED WHERE VERTX SEES NOTHING',px+(pw>>1),py+11,UIC.dim,1,1);
 const bw=(pw-12)>>1,by=py+ph-bh-3;
 button(px+4,by,bw,bh,'SEED','pfsel','s',S.sel!=='w'?4:0,S.sx>=0?'AIMED':'AUTO',S.sx>=0?'#ff5fae':UIC.dim);
 button(px+pw-4-bw,by,bw,bh,'WAR','pfsel','w',S.sel==='w'?4:0,S.wx>=0?'AIMED':'BY THE SEED',S.wx>=0?'#ffc23d':UIC.dim)}
// frontHUD: the orbit panel, then the nest timer for both sides
function pfHUD(F){const S=F.pf;if(!S)return;if(F.met&&pfKbOn()){pfPanel(F);return}
 if(!(S.nT>0)||!G.heart||G.heart.dead)return;const vx=G.pt===1,bl=((NOW*3)|0)%2,lo=S.nT<=10,
  s=(vx?'SEED NEST OPENS IN ':'NEST SEALED ')+fmtT(S.nT),c=vx?(lo&&bl?UIC.dn:UIC.wa):(lo&&bl?UIC.wa:'#ff5fae');
 const w=tw(s)+8,cx=((L.viewR+SAFE.l)>>1),x=cx-(w>>1),y=L.land?H-SAFE.b-25:L.viewB-14;panel(x,y,w,11,'rgba(20,6,16,.88)',c);txt(s,cx,y+3,c,1,1)}

// ---------- drawing ----------
// frontDrawWorld (above the fog): the brood aim marks while it aims, the locked rings for both sides
function pfDrawWorld(cx,cy){const F=G.fr,S=F&&F.pf,M=F&&F.met;if(!S||!M||M.ph==='done')return;const bl=((NOW*4)|0)%2;
 if(!S.lk){if(G.pt!==0||G.bot)return;
  if(S.sx>=0)pfMark(S.sx-cx,S.sy-cy,FRMET.rB*.5,'#ff5fae','SEED',bl);if(S.wx>=0)pfMark(S.wx-cx,S.wy-cy,PFC.wr+FRMET.rS,'#ffc23d','WAR',bl);return}
 if(M.ph!=='warn')return;// the fall draws its own rings (07v)
 for(const m of M.list){if(m.hit)continue;const x=m.x-cx,y=m.y-cy;if(x<VX0-70||x>VX1+70||y<VY0-50||y>VY1+50)continue;
  ctx.fillStyle=m.shot?'#9fc4e8':m.big?(bl?'#ff5fae':'#ffb3dc'):(bl?'#ff3b4a':'#ffc23d');ctx.globalAlpha=.55+.3*bl;
  circDraw(x,y,m.big?FRMET.rB:(pfBomb()?PFC.bR:FRMET.rS)+4,.6);if(m.big){circDraw(x,y,Math.round(FRMET.rB*.5),.6);ctx.globalAlpha=1;txt('SEED',x,y-Math.round(FRMET.rB*.6)-7,'#ff5fae',1,1,UIC.sh)}
  ctx.globalAlpha=1}}
function pfMark(x,y,r,c,s,bl){ctx.fillStyle=c;ctx.globalAlpha=.75;circDraw(x,y,r,.6);ctx.globalAlpha=1;
 ctx.fillRect(Math.round(x)-3,Math.round(y),7,1);ctx.fillRect(Math.round(x),Math.round(y)-3,1,7);if(bl)txt(s,x,y-Math.round(r*.6)-8,c,1,1,UIC.sh)}
// drawEnt (10_render): the buried heart is a seedstone sunk in its crater, cracks glowing as the nest wears thin, and a
// ring of dots that goes dark as the time runs out
function pfDrawNest(e,x,y,t){const S=G.fr&&G.fr.pf;if(!S)return false;const f=S.nM>0?clamp(S.nT/S.nM,0,1):0,heat=1-f,sh=S.nT<4?Math.sin(t*40)*.6:0;
 // the crater it sank into: a dark bowl, a lit upper lip, a ring of thrown-up rock chips (hi-bit: finer chips)
 dImg(ellSpr(16,6,'#0a0508',false,.85),Math.round(x-16),Math.round(y-2));dImg(ellSpr(16,6,'#4a3446',true,.9),Math.round(x-16),Math.round(y-2));
 const k=typeof hwOn==='function'&&hwOn()?ZM.k:1,u=1/k,rim=['#2a2024','#3e2a16','#4a3446','#5a3c1c','#6b5a78'];
 for(let i=0;i<26;i++){const a=i/26*TAU+hsh(i,7)*.2,r=16.5+hsh(i,3)*2.5,px=x+Math.cos(a)*r,py=y+4+Math.sin(a)*r*.38,w=(1+((hsh(i,11)*3)|0))*u*(k>1?2:1),h=Math.max(u,w*.6);
  ctx.fillStyle=rim[(i*3)%5];ctx.fillRect(Math.round(px*k)/k,Math.round(py*k)/k,w,h);if(a>Math.PI){ctx.fillStyle='#8a7aa8';ctx.fillRect(Math.round(px*k)/k,Math.round(py*k)/k,w,u)}}
 artSeedstone(ctx,x+sh,y-8,2,t,0,Math.PI/2);
 // cracks: from the core outwards, brighter and more of them as the nest wears thin
 const n=2+Math.round(heat*5),pu=.55+.45*Math.sin(t*(3+heat*6));ctx.globalCompositeOperation='lighter';
 for(let i=0;i<n;i++){const a=i*2.39+.6,len=5+heat*6,c=i%2?'#ff5fae':'#ffb3dc';ctx.fillStyle=c;ctx.globalAlpha=clamp((.25+.75*heat)*pu,0,1);
  for(let j=1;j<=len;j++){const px=x+sh+Math.cos(a)*j,py=y-9+Math.sin(a)*j*.8;ctx.fillRect(Math.round(px),Math.round(py),1,1)}}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 const N=20,lit=Math.ceil(f*N);for(let i=0;i<N;i++){const a=-Math.PI/2+i/N*TAU;ctx.fillStyle=i<lit?(S.nT<10&&((t*4)|0)%2?'#ffffff':'#ff5fae'):'#3a1a2e';
  ctx.fillRect(Math.round(x+Math.cos(a)*19),Math.round(y-4+Math.sin(a)*12),1,1)}
 return true}

// ---------- hive AI ----------
// hv4Turn (07e): aim from orbit after a look at the survey (same pfAim rule), then the early pool of a hive that
// landed at the ascension level
function pfHive(A,Q,V){const S=pfS();if(!S||G.pt===0&&!G.bot)return;const M=G.fr.met,d=hvD();
 if(M.ph==='warn'){if(S.lk||M.t<=PFC.lock||FRMET.warn-M.t<PFC.react[Math.min(d,3)])return;const B=pfKnown();
  if(S.sx<0&&hvAct(A,1)){const p=pfPickSeed(B);if(p)pfAim('s',p[0],p[1])}
  if(S.wx<0&&d>=1&&B.length&&hvAct(A,1)){const p=pfPickWar(B);if(p)pfAim('w',p[0],p[1])}return}
 if(M.ph!=='done'||!S.asc||G.brHA)return;const F=HVA,h=F.heart;
 if(!F.have.pool&&!hvSiteOf('pool')&&h&&h.prog>=1&&G.bio>=DEF.pool.cost&&G.t-(A.bT||0)>=1.5){const sp=hvBuildSpot(A,Q,'pool');if(!sp)return;
  const dr=hvNear(F.drones,sp[0],sp[1],e=>e.st!=='build'&&!e.fle&&!e.hvr&&!e.tj);if(dr&&hvAct(A,2)&&brBuildAt('pool',sp[0],sp[1],dr))A.bT=G.t}}
// hvTech (07e): a hive that landed at the ascension level takes the ascension path at once (the same orders as hvTech)
// and spends no DNA on anything else until the heart has ascended (true = the rest of hvTech waits)
function pfHvSky(A,Q){const S=G.fr&&G.fr.pf;if(!S||!S.asc||!hv4Met()||G.brHA)return false;const p=HVA.pool,h=HVA.heart;
 if(!brPoolAsc()){if(p&&p.bAscT>0)return true;if(!brCanUpgradePool()&&hvAct(A,2))brUpgradePool(1);return true}
 if(h&&!(h.bAscT>0)&&!brCanAscendHeart()&&hvAct(A,2))brAscendHeart(1);return true}
// hvReserve (07e): the biomass that hive keeps for its next ascension step
function pfHvRes(){const S=G.fr&&G.fr.pf;if(!S||!S.asc||G.brHA||!hv4Met())return 0;const p=HVA.pool,h=HVA.heart;
 if(!brPoolAsc())return p&&p.bAscT>0?BRC.heart.bio:BRC.pool.bio+(p?0:DEF.pool.cost);return h&&h.bAscT>0?0:BRC.heart.bio}
// hvArmy (07e): while the seed nests the army guards it (no siege staging, no push); a threat is answered before this
function pfHvHome(A,main,R){const S=G.fr&&G.fr.pf,h=HVA.heart;if(!S||!(S.nT>0)||!h||!h.pfN)return false;
 hvGo(A,main.filter(e=>dd(e.x,e.y,R[0],R[1])>34*34),R[0],R[1],'amove');return true}

// ---------- VERTX AI ----------
// the war aim (mean of the locked war meteors) when it threatens VERTX buildings, else null
function pfVxWar(M){let x=0,y=0,n=0;for(const m of M.list)if(!m.big&&!m.hit){x+=m.x;y+=m.y;n++}if(!n)return null;x/=n;y/=n;
 for(const e of ENTS)if(!e.dead&&e.t===1&&e.d.bld&&!e.sp&&!e.d.wall&&dd(e.x,e.y,x,y)<PFC.vxD*PFC.vxD)return[x,y];return null}
// vxa4Hold (07c), the locked warning: war rings over the base: the army waits just outside them, between them and
// the base, to meet what lands (true = handled this turn)
function pfVxHold(A,S4,ph){const S=pfS();if(!S||!S.lk||ph!=='warn')return false;const M=G.fr.met,w=pfVxWar(M);if(!w)return false;
 if(G.t-S4.mT<2)return true;S4.mT=G.t;const rp=vxaRally(A),dx=rp[0]-w[0],dy=rp[1]-w[1],d=Math.hypot(dx,dy)||1,R=PFC.wr+FRMET.rS+22,
  gx=w[0]+dx/d*R,gy=w[1]+dy/d*R,l=VXA.army.filter(e=>e.vq!=='g'&&e.vq!=='s'&&dd(e.x,e.y,gx,gy)>30*30);
 if(l.length){S4.n.metG++;vxaGo(A,l,gx,gy,'move',1)}return true}
// vxa4Meteor (07c): strike the fullest war ring over the base (it must land before the meteor), crack the nest with
// spare strikes, step out of the eruption
function pfVxAI(A,S4,Q4){const S=pfS();if(!S)return;const M=G.fr.met,hs=G.h,cost=HORB.strike.cost;
 if(S.lk&&M.ph!=='done'&&Q4.met>=2&&hs.cd.strike<=0&&hs.cr>=cost&&pfVxWar(M)){let b=null,bn=0;
  for(const m of M.list){if(m.big||m.hit||m.shot)continue;const eta=pfETA(M,m);if(eta<2.5||eta>9)continue;if(m.u.length>bn){bn=m.u.length;b=m}}
  if(b&&bn>=3&&vxaAct(A,1)&&vxOrb('strike',b.x,b.y)){S4.n.strike++;S.vs=G.t}}
 const h=G.heart;if(!h||h.dead||!h.pfN||!(S.nT>0)||S4.mx<0)return;
 if(Q4.met>=2&&S.nT>PFC.crack+5&&hs.cd.strike<=0&&hs.cr>=cost+60&&G.t-S.vs>12&&vxaAct(A,1)&&vxOrb('strike',h.x,h.y)){S4.n.strike++;S.vs=G.t}
 if(Q4.dodge&&S.nT<3&&G.t-S.vn>1){S.vn=G.t;const R=PFC.eR+10;for(const e of ENTS){if(e.dead||e.t!==1||e.d.bld||e.sp||e.d.fly||e.type==='dropship'||dd(e.x,e.y,h.x,h.y)>R*R)continue;
  const dx=e.x-h.x,dy=e.y-h.y,d=Math.hypot(dx,dy)||1;if(!vxaAct(A,.15))return;vxaMv1(e,clamp(h.x+dx/d*(R+8),6,WW-6),clamp(h.y+dy/d*(R+8),6,WH-6),'move');S4.n.dodge++}}}
