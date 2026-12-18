// ===================== 08a_orders: EVERY PLAYER ACTION, ONE GATE =====================
// In single player these functions run at once, as always. In a multiplayer match a press only sends an order: both PCs
// run it at the same step of the battle, through mpRun. A new player action that changes the battle needs an entry here
// (and a scenario in test/mp_orders.js), and must not read the screen: the other PC has another camera, menu and selection.
// gate(name, fn, o):
//   side   who may order it: 0 the Brood, 1 VERTX, 2 both (then every entity in it must be the player's own)
//   sel    1: it works on the selection, which travels with the order
//   foe    1: its target is an enemy
//   loud   1: the other side hears and feels it, as it would from the computer opponent
//   ok     (side, ...args) => is the order allowed?
//   guess  (...args) => what the call would return now, for the code that asks. Falsy: nothing is sent. Must not change anything
//   now    (...args) => shown at once by the PC that gives the order; the order itself then stays silent there
const ORD=Object.create(null);
function gate(name,fn,o){o.fn=fn;ORD[name]=o;
 return function(...a){if(!MP.on||MP.sim)return fn(...a);
  const g=o.guess?o.guess(...a):true;if(!g)return g;
  if(o.now)o.now(...a);MP.out.push([name,a.map(mpEnc),o.sel?SEL.map(e=>e.id):[]]);return g}}

// ---------------- an order as plain data, and back ----------------
function mpEnc(v){if(Array.isArray(v))return v.map(mpEnc);if(!v||typeof v!=='object')return v;
 if(isEnt(v))return{$e:v.id};if(terIsNode(v))return{$n:G.fungus.indexOf(v)};return{$o:v.i}}
// the other PC may send anything: only plain numbers, short words and known things get through. MPBAD: drop the order
const MPBAD={},MPLIST=400;
function mpDec(v,ids,side,foe,deep){if(v===null||v===undefined)return undefined;
 if(typeof v==='number')return isFinite(v)&&Math.abs(v)<1e7?v:MPBAD;if(typeof v==='boolean')return v;if(typeof v==='string')return v.length<=24?v:MPBAD;
 if(Array.isArray(v)){if(deep||v.length>MPLIST)return MPBAD;const r=[];for(const x of v){const y=mpDec(x,ids,side,0,1);if(y!==MPBAD&&y!==undefined)r.push(y)}return r}
 if('$e'in v){const e=ids.get(v.$e);return e&&!e.dead&&(foe?e.t!==side:e.t===side)?e:MPBAD}
 return('$n'in v?G.fungus[v.$n]:'$o'in v?MAP.obj[v.$o]:0)||MPBAD}
// run one order of a side. The player on this PC keeps his own selection, and hears only his own clicks and errors.
function mpRun(o,side){const R=Array.isArray(o)&&typeof o[0]==='string'?ORD[o[0]]:null;
 if(!R||!Array.isArray(o[1])||o[1].length>8||!Array.isArray(o[2])||G.over||(R.side!==2&&R.side!==side))return false;
 const ids=new Map();for(const e of ENTS)ids.set(e.id,e);
 const a=o[1].map(v=>mpDec(v,ids,side,R.foe));if(a.includes(MPBAD)||(R.ok&&!R.ok(side,...a)))return false;
 const own=side===G.pt,keep=SEL.slice(),q=G.aiq;MP.sim=1;MP.mute=own?(R.now?2:0):R.loud?0:1;if(!own)G.aiq=1;mpFresh();
 SEL.length=0;for(const i of o[2].slice(0,MPLIST)){const e=ids.get(i);if(e&&!e.dead&&e.t===side)SEL.push(e)}
 try{R.fn(...a)}catch(err){console.warn('order '+o[0]+': '+err.message)}
 finally{MP.sim=MP.mute=0;G.aiq=q;SEL.length=0;for(const e of keep)if(!e.dead)SEL.push(e)}
 return true}

// ---------------- both sides ----------------
const mpMark=(x,y,k,s)=>{marker(x,y,k);sfx(s||'cmd')},mpKnown=(...l)=>(side,v)=>l.includes(v);
cmdMove=gate('cmdMove',cmdMove,{side:2,sel:1,ok:(s,x,y,m)=>m==='move'||m==='amove',guess:()=>movableSel().length>0,now:(x,y,m)=>mpMark(x,y,m==='move'?1:0)});
cmdAttack=gate('cmdAttack',cmdAttack,{side:2,sel:1,foe:1,guess:t=>movableSel().some(e=>!e.s.noatk&&canHit(e,t)),now:t=>mpMark(t.x,t.y,2,'atk')});
cmdStop=gate('cmdStop',cmdStop,{side:2,sel:1,now:()=>sfx('cmd')});
cmdHelpBuild=gate('cmdHelpBuild',cmdHelpBuild,{side:2,sel:1,guess:b=>SEL.some(e=>!e.dead&&e.type===(b.t?'engineer':'drone')),now:b=>mpMark(b.x,b.y,3)});
terOrder=gate('terOrder',terOrder,{side:2,ok:(s,u,tg,k)=>k===(s?'dem':'ovg')&&Array.isArray(u),guess:terTry});
bldSell=gate('bldSell',bldSell,{side:2,guess:e=>bldSellWhy(e)?0:bldSellValue(e)});
bldUp=gate('bldUp',bldUp,{side:2,guess:e=>!bldUpOK(e)});
cmdRally=gate('cmdRally',cmdRally,{side:2,ok:(s,t)=>t===s});
spReturnAll=gate('spReturnAll',spReturnAll,{side:2,ok:(s,t)=>t===s,guess:t=>ENTS.filter(e=>e.sp&&!e.dead&&e.t===t&&e.type!=='mother'&&e.type!=='aegis').length});
aiMove=gate('aiMove',aiMove,{side:2,ok:(s,l)=>Array.isArray(l)&&l.every(e=>!e.d.bld)});

// ---------------- the Brood ----------------
cmdGather=gate('cmdGather',cmdGather,{side:0,sel:1,guess:()=>SEL.some(e=>!e.dead&&e.type==='drone'),now:n=>mpMark(n.x,n.y,3)});
cmdGatherNear=gate('cmdGatherNear',cmdGatherNear,{side:0,sel:1,now:()=>sfx('cmd')});
startBuild=gate('startBuild',startBuild,{side:0,sel:1,ok:(s,t)=>!!DEF[t]&&!!DEF[t].bld&&DEF[t].cost>0,
 guess:(t,x,y)=>{const w=startWhy(t,x,y);if(w){toast(w,UIC.wa);sfx('err')}return!w},now:(t,x,y)=>mpMark(x,y,3)});
layEgg=gate('layEgg',layEgg,{side:0});
scream=gate('scream',scream,{side:0,loud:1});
frenzy=gate('frenzy',frenzy,{side:0,loud:1});
ordMorph=gate('ordMorph',ordMorph,{side:0,sel:1});
cmdAutoMorph=gate('cmdAutoMorph',cmdAutoMorph,{side:0,ok:(s,c)=>CASTES.includes(c)||BRSUPER.includes(c)});
buyMut=gate('buyMut',buyMut,{side:0,ok:(s,c,i)=>CASTES.includes(c)&&!!MUTS[c]&&!!MUTS[c][i]});
buyUpg=gate('buyUpg',buyUpg,{side:0,ok:mpKnown('chitin','claws','acid')});
brBuyUp=gate('brBuyUp',brBuyUp,{side:0,ok:(s,k)=>Object.keys(BRUPG).includes(k)});
brUpgradePool=gate('brUpgradePool',brUpgradePool,{side:0});
brAscendHeart=gate('brAscendHeart',brAscendHeart,{side:0});
brRegrowHeart=gate('brRegrowHeart',brRegrowHeart,{side:0});
brSetAutoLay=gate('brSetAutoLay',brSetAutoLay,{side:0});
brAutoNext=gate('brAutoNext',brAutoNext,{side:0});
brOrderAscend=gate('brOrderAscend',brOrderAscend,{side:0,ok:(s,l)=>Array.isArray(l),guess:l=>brCanAscend()?0:l.filter(e=>e&&e.t===0&&spCanAscend(e)).length});
brOrderReturn=gate('brOrderReturn',brOrderReturn,{side:0,ok:(s,l,x,y)=>Array.isArray(l)&&x>=0&&y>=0,guess:l=>l.filter(e=>e&&!e.dead&&e.t===0&&e.sp).length});
brSwellSel=gate('brSwellSel',brSwellSel,{side:0,sel:1});
spAscendList=gate('spAscendList',spAscendList,{side:0,ok:(s,l)=>Array.isArray(l),guess:l=>l.filter(spCanAscend).length});
ugFound=gate('ugFound',ugFound,{side:0});
ugUpgrade=gate('ugUpgrade',ugUpgrade,{side:0,ok:(s,k)=>Object.keys(UGC.up).includes(k)});
ugGateAct=gate('ugGateAct',ugGateAct,{side:0});
ugSetGuard=gate('ugSetGuard',ugSetGuard,{side:0});
ugMarkCells=gate('ugMarkCells',ugMarkCells,{side:0,ok:(s,l)=>ugOn()&&Array.isArray(l)});
ugClearMarks=gate('ugClearMarks',ugClearMarks,{side:0});
ugSetRoom=gate('ugSetRoom',ugSetRoom,{side:0});
ugClearRoom=gate('ugClearRoom',ugClearRoom,{side:0});
ugCocoon=gate('ugCocoon',ugCocoon,{side:0,guess:e=>{const w=ugCanCocoon(e);if(w){toast(w,UIC.wa);sfx('err')}return!w}});
ugSetJob=gate('ugSetJob',ugSetJob,{side:0,sel:1,ok:mpKnown('','dig','egg','bld','guard')});

// ---------------- VERTX ----------------
// engineers in an order: at least one must still be alive, or the site would be paid for and never built
const mpEng=l=>Array.isArray(l)&&l.length>0&&l.every(e=>e.type==='engineer');
vxBuildAt=gate('vxBuildAt',vxBuildAt,{side:1,ok:(s,t,x,y,l)=>Object.keys(HBLD).includes(t)&&mpEng(l)});
vxLayFence=gate('vxLayFence',vxLayFence,{side:1,ok:(s,a,b,c,d,l)=>mpEng(l),
 guess:(a,b,c,d,eng,o)=>{let n=0,cr=G.h.cr;if(eng&&eng.length)for(const w of vxWallLine(a,b,c,d,o)){if(cr<HBLD.fence.cost)break;if(!vxWallWhy('fence',w[0],w[1])){n++;cr-=HBLD.fence.cost}}return n}});
vxLaunch=gate('vxLaunch',vxLaunch,{side:1,loud:1,guess:(x,y)=>vxCanLaunch()&&!vxDropWhy(x,y)});
vxOrb=gate('vxOrb',vxOrb,{side:1,loud:1,ok:(s,k,x,y)=>k==='medevac'||((k==='strike'||k==='pod')&&x>=0&&y>=0&&x<=WW&&y<=WH),
 guess:k=>G.h.cd[k]>0||G.h.cr<HORB[k].cost?0:k==='medevac'?1+ENTS.filter(e=>!e.dead&&e.t===1&&!e.d.bld&&!e.sp&&e.hp<e.mhp).length:1});
vxClearStart=gate('vxClearStart',vxClearStart,{side:1,ok:(s,l)=>Array.isArray(l),guess:(l,x,y)=>vxZoneAt(Math.round(x),Math.round(y))||(vxClearWhy(Math.round(x),Math.round(y))?null:{x:Math.round(x),y:Math.round(y)})});
vxBuy=gate('vxBuy',vxBuy,{side:1,ok:(s,u)=>Object.keys(HCOST).includes(u)});
vxRefund=gate('vxRefund',vxRefund,{side:1});
vxArmory=gate('vxArmory',vxArmory,{side:1,ok:mpKnown('wpn','arm','med')});
vxTech=gate('vxTech',vxTech,{side:1});
vxStim=gate('vxStim',vxStim,{side:1,ok:(s,l)=>Array.isArray(l),guess:l=>G.h.tech<3||G.h.cd.stim>0?0:l.filter(vxCanStim).length});
jeepLoad=gate('jeepLoad',jeepLoad,{side:1,ok:(s,j,l)=>Array.isArray(l),guess:(j,l)=>Math.min(jeepFree(j),l.filter(e=>jeepOK(e)&&e.jb!==j).length)});
jeepLoadAct=gate('jeepLoadAct',jeepLoadAct,{side:1,sel:1});
jeepUnloadAct=gate('jeepUnloadAct',jeepUnloadAct,{side:1,sel:1});
watchUpAct=gate('watchUpAct',watchUpAct,{side:1,sel:1});
spBuyWarhawk=gate('spBuyWarhawk',spBuyWarhawk,{side:1,guess:()=>({stance:G.h.whSt==='strike'?'strike':'defend'})});
spSetStance=gate('spSetStance',spSetStance,{side:1,ok:(s,e,st)=>st==='strike'||st==='defend',guess:()=>1});
bldFix=gate('bldFix',bldFix,{side:1,ok:(s,b,l)=>!!b&&mpEng(l),now:b=>mpMark(b.x,b.y,3)});
