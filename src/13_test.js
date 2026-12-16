// ===================== TEST HOOKS + AUTOPLAY BOT (used for balance simulation) =====================
function botBuild(type,px,py){const h=G.heart;if(!h||h.dead)return false;const d=DEF[type];if(G.bio<d.cost)return false;
 const a=Math.random()*TAU,r=type==='tower'?rr(20,34):rr(14,30),sp=px!==undefined?findBuildSpot(type,Math.round(px),Math.round(py)):findBuildSpot(type,Math.round(h.x+Math.cos(a)*r),Math.round(h.y+Math.sin(a)*r*.8));if(!sp)return false;
 const keep=SEL.slice();selectOnly([]);const ok=startBuild(type,sp[0],sp[1]);selectOnly(keep);return ok}
function botCmd(list,x,y){if(!list.length)return;selectOnly(list);cmdMove(x,y,'amove');selectOnly([])}
function botTick(dt){const B=G.botS||(G.botS={t:0,c:0,ev:0});B.t-=dt;if(B.t>0)return;B.t=.5;B.c++;
 const q=G.queen,h=G.heart;if(!q||q.dead)return;const D=G.dir,cnt={};let bld=0;
 for(const e of ENTS)if(!e.dead&&e.t===0){const k=e.type==='cocoon'?e.into:e.type;cnt[k]=(cnt[k]||0)+1;if(e.d.bld&&e.prog<1)bld++}
 const cap=supCap(),sup=supUsed(),lv=G.lv;
 if(sup>=cap-2&&cap<120&&!bld&&G.bio>=75)botBuild('sac');
 if(D.wave>=2&&!cnt.pool&&!bld)botBuild('pool');
 {let a=0,m=0;for(const n of G.fungus)if(MAP.fields[n.f].near){a+=n.amt;m+=n.max}const want=(a/m<.55?1:0)+(D.wave>=8?1:0);
  if((cnt.pit||0)<want&&!bld&&G.bio>=50){const pits=liveBlds('pit');let b=null,bs=1e18;for(const f of MAP.fields)if(!f.near&&!pits.some(p=>dd(p.x,p.y,f.x,f.y)<40*40)){const s=dd(f.x,f.y,h.x,h.y);if(s<bs){bs=s;b=f}}
   if(b){const dx=h.x-b.x,dy=h.y-b.y,dl=Math.hypot(dx,dy)||1;botBuild('pit',b.x+dx/dl*16,b.y+dy/dl*16)}}}
 if(D.wave>=5&&(cnt.tower||0)<Math.min(4,Math.floor(D.wave/4))&&G.bio>=110&&!bld)botBuild('tower');
 if(liveBlds('pool').length){const order=[['skitter',0],['spitter',0],['drone',0],['brute',0],['flyer',0]];
  for(const[c,i]of order)if(!G.mut[c]&&G.dna>=MUTS[c][i].cost+10){buyMut(c,i);break}
  const u=['chitin','claws','acid'][B.ev%3];if(G.up[u]<3&&G.dna>=UPG[u].cost[G.up[u]]+30){buyUpg(u);B.ev++}}
 const res=(D.wave>=2&&!cnt.pool)?90:(sup>=cap-2&&cap<120)?60:0;const lar=cnt.larva||0,eggs=cnt.egg||0;if(lar+eggs<3&&G.bio>=10+res*.5&&sup<cap)layEgg();
 const dT=Math.min(18,7+D.wave*1.2);
 for(const e of ENTS){if(e.dead||e.type!=='larva')continue;let c;
  if((cnt.drone||0)<dT)c='drone';
  else{const w={skitter:3,spitter:lv>=2?3:0,brute:lv>=3?1.4:0,flyer:lv>=4?1:0};let best=null,bs=1e9;for(const k in w){if(!w[k])continue;const s=(cnt[k]||0)/w[k];if(s<bs){bs=s;best=k}}c=best}
  if(c&&G.bio>=DEF[c].cost+(c==='drone'?res*.3:res)){if(morphLarva(e,c,true))cnt[c]=(cnt[c]||0)+1}}
 const army=ENTS.filter(e=>isArmy(e)),hx=h&&!h.dead?h.x:q.x,hy=h&&!h.dead?h.y:q.y;let foe=null,fs=1e18,near=0;
 for(const o of ENTS){if(o.dead||o.t!==1||o.untarg||o.hid||o.type==='mother'&&o.shield)continue;const s=Math.min(dd(o.x,o.y,hx,hy),dd(o.x,o.y,q.x,q.y));if(s<120*120&&s<fs){fs=s;foe=o}if(dd(o.x,o.y,q.x,q.y)<48*48&&!o.d.bld)near++}
 if(near>=3&&G.scrCd<=0)scream();if(near>=5&&G.lv>=3&&G.frzCd<=0&&army.length>=6)frenzy();
 const mo=ENTS.find(o=>!o.dead&&o.type==='mother'),pyl=ENTS.filter(o=>!o.dead&&o.type==='pylon');
 if(mo&&!mo.shield&&!mo.untarg)foe=mo;else if(pyl.length&&!near){let b=null,bs=1e18;for(const o of pyl){const s=dd(o.x,o.y,hx,hy);if(s<bs){bs=s;b=o}}foe=b}
 if(B.c%3===0){if(foe){if(foe.type==='mother'){selectOnly(army);cmdAttack(foe);selectOnly([])}else botCmd(army,foe.x,foe.y)}
  else{const op=ENTS.find(o=>!o.dead&&o.t===1&&(o.type==='outpost'||o.type==='turret'));let as=0;for(const e of army)as+=e.s.sup||1;
   if(op&&as>=24)botCmd(army,op.x,op.y);else botCmd(army.filter(e=>dd(e.x,e.y,hx,hy+20)>40*40),hx,hy+20)}}
 if(q.hp<q.mhp*.45&&near>0&&foe){const dx=q.x-foe.x,dy=q.y-foe.y,d=Math.hypot(dx,dy)||1;q.ord='move';q.tx=clamp(q.x+dx/d*45,10,WW-10);q.ty=clamp(q.y+dy/d*45,10,WH-10);q.ptx=NaN}
 else if(dd(q.x,q.y,hx,hy)>35*35&&near===0){q.ord='move';q.tx=hx;q.ty=hy+14;q.ptx=NaN}}
window.XBT={
 start(diff,seed,bot){newGame(diff,0,1,seed);G.bot=bot?1:0;if(bot){MODE='game';SCR=''}return this.state()},
 startH(diff,seed,bot){newInvasion(diff,1,seed);G.bot=bot?1:0;MODE='game';SCR='';return this.hstate()},
 hstate(){if(!G||!G.h)return{mode:MODE};const hs=G.h,c={},h={};for(const e of ENTS)if(!e.dead){if(e.t===0)c[e.type]=(c[e.type]||0)+1;else h[e.type]=(h[e.type]||0)+1}
  return{mode:MODE,t:Math.round(G.t),cr:Math.floor(hs.cr),tech:hs.tech,arm:Object.assign({},hs.arm),sw:hs.sw.n,ph:hs.sw.ph,swt:Math.round(hs.sw.t),pop:hPop(),cap:hCap(),over:G.over,won:G.won,hq:G.hq&&!G.hq.dead?Math.round(G.hq.hp):0,heart:G.heart&&!G.heart.dead?Math.round(G.heart.hp):0,qlv:G.lv,bio:Math.floor(G.bio),kills:G.stats.kills,lost:G.stats.lost,brood:c,hum:h}},
 sim(sec,dt){dt=dt||1/30;const n=Math.round(sec/dt);for(let i=0;i<n;i++){update(dt);if(MODE==='summary'){MODE='game'}if(G.over||MODE==='victory')break}return G.pt?this.hstate():this.state()},
 state(){if(!G)return{mode:MODE};const D=G.dir,c={};let hum=0;for(const e of ENTS)if(!e.dead){if(e.t===0)c[e.type]=(c[e.type]||0)+1;else hum++}
  return{mode:MODE,scr:SCR,wave:D.wave,ph:D.ph,tm:Math.round(D.tm),t:Math.round(G.t),bio:Math.floor(G.bio),dna:Math.floor(G.dna),lv:G.lv,sup:supUsed(),cap:supCap(),humans:hum,over:G.over,won:G.won,
   qhp:G.queen?Math.round(G.queen.hp):0,hhp:G.heart&&!G.heart.dead?Math.round(G.heart.hp):0,kills:G.stats.kills,lost:G.stats.lost,ents:ENTS.length,brood:c,mut:Object.assign({},G.mut),up:Object.assign({},G.up),comp:D.comp}},
 save(k){return saveTo(k||'xb1')},load(k){startLoaded(k||'xb1');return this.state()},ser(){return serialize()},
 act(a,arg){doAct(a,arg,false)},btns(){const r=[];for(let i=0;i<nB;i++){const b=BTN[i];r.push({x:b.x,y:b.y,w:b.w,h:b.h,act:b.act,arg:b.arg,fl:b.fl})}return r},
 view(){return{W:W,H:H,S:S,DPR:DPR,SAFE:Object.assign({},SAFE),L:Object.assign({},L),CVR:Object.assign({},CVR),MODE:MODE,SCR:SCR}},
 toScreen(ix,iy){return[CVR.l+(ix+.5)*CVR.w/W,CVR.t+(iy+.5)*CVR.h/H]},
 world(wx,wy){return this.toScreen((wx-CAM.x)*ZM.z,(wy-CAM.y)*ZM.z)},
 err(){return errMsg},
 run(src,args){const f=eval('('+src+')');return f.apply(null,args||[])}};
