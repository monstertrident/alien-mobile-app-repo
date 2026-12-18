// ===================== TEST HOOKS + AUTOPLAY BOT (used for balance simulation) =====================
function botBuild(type,px,py){const h=G.heart;if(!h||h.dead)return false;const d=DEF[type];if(G.bio<d.cost)return false;
 const a=Math.random()*TAU,r=type==='tower'?rr(20,34):rr(14,30),sp=px!==undefined?findBuildSpot(type,Math.round(px),Math.round(py)):findBuildSpot(type,Math.round(h.x+Math.cos(a)*r),Math.round(h.y+Math.sin(a)*r*.8));if(!sp)return false;
 const keep=SEL.slice();selectOnly([]);const ok=startBuild(type,sp[0],sp[1]);selectOnly(keep);return ok}
function botCmd(list,x,y){if(!list.length)return;selectOnly(list);cmdMove(x,y,'amove');selectOnly([])}
// The bots play with the player's own actions, also in a multiplayer match. Their notes stay outside G: they are not
// part of the battle.
const BOTM=new WeakMap();
function botMem(k,d){let m=BOTM.get(G);if(!m)BOTM.set(G,m={});return m[k]||(d?m[k]=d:{})}
function botTick(dt){const B=botMem('b',{t:0,c:0,ev:0,ru:0,al:-1});B.t-=dt;if(B.t>0)return;B.t=.5;B.c++;
 const q=G.queen;let h=G.heart;if(!q||q.dead)return;
 // the brood bot uses the same actions as the buttons (07d_brood.js API)
 if((!h||h.dead)&&!brCanRegrow())brRegrowHeart();h=G.heart;
 const wv=Math.max(0,(G.t-150)/75),cnt={};let bld=0;
 for(const e of ENTS)if(!e.dead&&e.t===0){const k=e.type==='cocoon'?e.into:e.type==='ucocoon'?'ultra':e.type;cnt[k]=(cnt[k]||0)+1;if(e.d.bld&&e.prog<1)bld++}
 const cap=supCap(),sup=supUsed(),lv=G.lv,pool=brPool(),asc=brSuperOK();
 if(sup>=cap-(asc?16:2)&&cap<120&&!bld&&G.bio>=75)botBuild('sac');// after ascension: room for the super broods
 if(wv>=2&&!cnt.pool&&!bld)botBuild('pool');
 {let a=0,m=0;for(const n of G.fungus)if(MAP.fields[n.f].near){a+=n.amt;m+=n.max}const want=(a/m<.55?1:0)+(wv>=8?1:0);
  if((cnt.pit||0)<want&&!bld&&G.bio>=50&&h&&!h.dead){const pits=liveBlds('pit');let b=null,bs=1e18;for(const f of MAP.fields)if(!f.near&&!pits.some(p=>dd(p.x,p.y,f.x,f.y)<40*40)){const s=dd(f.x,f.y,h.x,h.y);if(s<bs){bs=s;b=f}}
   if(b){const dx=h.x-b.x,dy=h.y-b.y,dl=Math.hypot(dx,dy)||1;botBuild('pit',b.x+dx/dl*16,b.y+dy/dl*16)}}}
 if(wv>=5&&(cnt.tower||0)<Math.min(4,Math.floor(wv/4))&&G.bio>=110&&!bld)botBuild('tower');
 // ascension first once the queen reaches level 5 (DNA is saved for it), then the gene lines
 const saving=lv>=5&&!asc&&G.dna<(brPoolAsc()?100:160)+40;
 if(pool&&!brCanUpgradePool())brUpgradePool(1);
 if(!brCanAscendHeart())brAscendHeart(1);
 if(pool){const order=[['skitter',0],['spitter',0],['drone',0],['brute',0],['borer',0]];
  if(!saving){for(const[c,i]of order)if(!G.mut[c]&&G.dna>=MUTS[c][i].cost+10){buyMut(c,i);break}
   const u=['chitin','claws','acid'][B.ev%3];if(G.up[u]<3&&G.dna>=UPG[u].cost[G.up[u]]+30){buyUpg(u);B.ev++}}
  if(asc&&!brUltraAlive()&&lv>=7&&G.dna<175){}// keep DNA for the ultra brood
  else if(asc){const k=['car','fang','bond','plat','maw','wing'][B.ru%6];if(!brCanBuyUp(k)&&G.dna>=BRUPG[k].cost[brU()[k]]+40)brBuyUp(k,1);B.ru++}}
 const ultraRes=asc&&lv>=7&&!brUltraAlive()?600:0,ascRes=lv>=5&&!asc?(brPoolAsc()?320:220):0;
 const res=Math.max((wv>=2&&!cnt.pool)?90:(sup>=cap-2&&cap<120)?60:0,ultraRes*.8,ascRes*.8);const lar=cnt.larva||0,eggs=cnt.egg||0;
 {const al=lar<3&&lar+eggs<(lv>=5?8:5)&&G.bio>=10+res*.5&&sup<cap?1:0;if(al!==B.al){B.al=al;brSetAutoLay(al)}}// hatching is slow and eggs take no supply: keep a deeper clutch
 if(ultraRes&&!brCanUltra()){ordMorph('ultra')}
 const dT=Math.min(18,7+wv*1.2);let bio=G.bio;// counted down here: in a multiplayer match the orders run a moment later
 for(const e of ENTS){if(e.dead||e.type!=='larva')continue;let c;
  if((cnt.drone||0)<dT)c='drone';
  else{const w={skitter:3,spitter:lv>=2?3:0,brute:lv>=3?1.4:0,borer:lv>=4?1:0,reaver:asc?3:0,lancer:asc?1.6:0};let best=null,bs=1e9;for(const k in w){if(!w[k])continue;const s=(cnt[k]||0)/w[k];if(s<bs){bs=s;best=k}}c=best}
  if(c&&asc&&!DEF[c].sb&&c!=='drone'&&supUsed()>supCap()-14)continue;// keep supply free for the super broods
  if(c&&bio>=DEF[c].cost+(c==='drone'?res*.3:res)&&ordMorph(c)){bio-=DEF[c].cost;cnt[c]=(cnt[c]||0)+1}}
 const army=ENTS.filter(e=>isArmy(e)),hx=h&&!h.dead?h.x:q.x,hy=h&&!h.dead?h.y:q.y;let foe=null,fs=1e18,near=0;
 for(const o of ENTS){if(o.dead||o.t!==1||o.untarg||o.hid||o.sp)continue;const s=Math.min(dd(o.x,o.y,hx,hy),dd(o.x,o.y,q.x,q.y));if(s<120*120&&s<fs){fs=s;foe=o}if(dd(o.x,o.y,q.x,q.y)<48*48&&!o.d.bld)near++}
 if(near>=3&&G.scrCd<=0)scream();if(near>=5&&G.lv>=3&&G.frzCd<=0&&army.length>=6)frenzy();
 // a big flock of super broods goes up to the mothership; the rest come home when the hive is attacked
 const sb=army.filter(e=>e.d.asc);let sbs=0;for(const e of sb)sbs+=e.s.sup||1;
 if(!brCanAscend()&&!foe&&(sbs>=24||sbs>=10&&sup>=cap-3||brState().ultra&&sbs>=16))brOrderAscend(sb);
 if(foe&&B.c%6===0){const up=brInSpace();if(up.length&&fs<70*70)brOrderReturn(up,hx,hy+16)}
 if(B.c%3===0){if(foe)botCmd(army,foe.x,foe.y);
  else{let op=null,os=1e18;for(const o of ENTS)if(!o.dead&&o.t===1&&!o.sp&&o.d.bld){const s=dd(o.x,o.y,hx,hy);if(s<os){os=s;op=o}}let as=0;for(const e of army)as+=e.s.sup||1;
   if(!op&&sup>=cap-3&&cap>=100){let fb=1e18;for(const o of ENTS)if(!o.dead&&o.t===1&&!o.sp&&!o.hid&&o.z<=3){const s=dd(o.x,o.y,hx,hy);if(s<fb){fb=s;op=o}}}// supply capped: trade the army for DNA
   // attack only with a clear edge over what guards the target (troops and turrets near it)
   let gd=0;if(op)for(const o of ENTS)if(!o.dead&&o.t===1&&!o.sp&&!o.hid&&dd(o.x,o.y,op.x,op.y)<70*70)gd+=o.type==='turret'?4:o.d.bld?0:(HLOAD[o.type]||1);
   if(op&&as>=Math.max(24,gd*1.8))botCmd(army,op.x,op.y);else botCmd(army.filter(e=>dd(e.x,e.y,hx,hy+20)>40*40),hx,hy+20)}}
 if(q.hp<q.mhp*.45&&near>0&&foe){const dx=q.x-foe.x,dy=q.y-foe.y,d=Math.hypot(dx,dy)||1;botQueen(q,clamp(q.x+dx/d*45,10,WW-10),clamp(q.y+dy/d*45,10,WH-10))}
 else if(dd(q.x,q.y,hx,hy)>35*35&&near===0)botQueen(q,hx,hy+14)}
function botQueen(q,x,y){selectOnly([q]);cmdMove(x,y,'move');selectOnly([])}
window.XBT={
 // start(diff,seed,bot): a brood match (bot=1: the brood autoplay bot plays the player side). o: extra newMatch options.
 start(diff,seed,bot,o){newMatch(Object.assign({side:0,diff:diff,seed:seed,slot:1},o||{}));G.bot=bot?1:0;if(bot){MODE='game';SCR=''}return this.state()},
 // startH(diff,seed,bot): a VERTX match; the hive head start is simulated at once (no loading screen). bot=1: the VERTX test
 // bot hBot plays the player side (clearing, command posts, fences, arc troopers, several dropships); bot=2: the VERTX AI vxAI.
 startH(diff,seed,bot,o){newMatch(Object.assign({side:1,diff:diff,seed:seed,slot:1,sync:1},o||{}));G.bot=bot===2?2:bot?1:0;MODE='game';SCR='';lastTs=0;return this.hstate()},
 hstate(){if(!G||!G.h)return{mode:MODE};const hs=G.h;return Object.assign(this.state(),{cr:Math.floor(hs.cr),tech:hs.tech,arm:Object.assign({},hs.arm),fund:Math.round(hs.fundT),pop:hPop(),cap:hCap(),
  hq:countType('hq',1),qlv:G.lv,heart:this.state().hhp,zones:hs.zones.filter(z=>z.p>=1).length+'/'+hs.zones.length,fence:countType('fence',1),gate:countType('gate',1),
  arc:countType('arc',1),ds:vxDsActive()+'/'+(hs.dsMax||3),dsPk:botMem('v').dsPk|0,launches:botMem('v').launches|0})},
 sim(sec,dt){dt=dt||1/30;const n=Math.round(sec/dt);for(let i=0;i<n;i++){update(dt);if(G.over)break}lastTs=0;return G.pt?this.hstate():this.state()},
 state(){if(!G)return{mode:MODE};const c={},h={};let hum=0;for(const e of ENTS)if(!e.dead){if(e.t===0)c[e.type]=(c[e.type]||0)+1;else{hum++;h[e.type]=(h[e.type]||0)+1}}
  const ms=G.ms&&!G.ms.dead?G.ms:null;
  return{mode:MODE,scr:SCR,side:G.pt,t:Math.round(G.t),clock:Math.round(G.stats.time),vxT:Math.max(0,Math.round(G.vxT)),vxOn:G.vxOn,ms:ms?Math.round(ms.hp):0,msMax:ms?Math.round(ms.mhp):0,aeg:G.aeg.filter(a=>!a.dead).length,
   cr:Math.floor(G.h.cr),bio:Math.floor(G.bio),dna:Math.floor(G.dna),lv:G.lv,sup:supUsed(),cap:supCap(),humans:hum,over:G.over,won:G.won,qT:G.qT>0?Math.round(G.qT):0,
   qhp:G.queen&&!G.queen.dead?Math.round(G.queen.hp):0,hhp:G.heart&&!G.heart.dead?Math.round(G.heart.hp):0,kills:G.stats.kills,lost:G.stats.lost,ents:ENTS.length,brood:c,hum:h,mut:Object.assign({},G.mut),up:Object.assign({},G.up),br:brState()}},
 save(k){return saveTo(k||'xb1')},load(k){startLoaded(k||'xb1');return this.state()},ser(){return serialize()},
 act(a,arg){doAct(a,arg,false)},btns(){const r=[];for(let i=0;i<nB;i++){const b=BTN[i];r.push({x:b.x,y:b.y,w:b.w,h:b.h,act:b.act,arg:b.arg,fl:b.fl})}return r},
 view(){return{W:W,H:H,S:S,DPR:DPR,SAFE:Object.assign({},SAFE),L:Object.assign({},L),CVR:Object.assign({},CVR),MODE:MODE,SCR:SCR}},
 toScreen(ix,iy){return[CVR.l+(ix+.5)*CVR.w/W,CVR.t+(iy+.5)*CVR.h/H]},
 world(wx,wy){return this.toScreen((wx-CAM.x)*ZM.z,(wy-CAM.y)*ZM.z)},
 err(){return errMsg},
 // music(name,tense): TEMP audition hook - force a song ('under', 'dread', 'battle', ...; '' = normal choice), tense=1 tense drums
 music(name,tense){return auMusicTest(name,tense)},
 run(src,args){const f=eval('('+src+')');return f.apply(null,args||[])}};
