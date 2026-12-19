// ===================== 08a_orders: EVERY PLAYER ACTION, ONE GATE =====================
// In single player these functions run at once, as always. In a multiplayer match a press only sends an order: both PCs
// run it at the same step of the battle, through mpRun. A new player action that changes the battle needs an entry here
// (and a scenario in test/mp_orders.js), and must not read the screen: the other PC has another camera, menu and selection.
// gate(name, fn, o):
//   a      its arguments, one letter each (the list is at MPARG below), ? after a letter: may be missing. The other PC may send
//          anything, so an order whose arguments do not fit is dropped before it runs
//   side   who may order it: 0 the Brood, 1 VERTX, 2 both (then every entity in it must be the player's own)
//   sel    1: it works on the selection, which travels with the order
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
// x a number   i a whole number   f yes or no (or 0, 1, 2)   w a word   e one of the player's own   t an enemy   s his own, or a word
// n a fungus   o a fungus or another thing on the map   E, I lists of e and i: what does not fit (units that died) is left out
const MPBAD={},MPLIST=400,MPARG={x:v=>typeof v==='number'&&Math.abs(v)<1e7,i:v=>mpInt(v,-1e6,1e6),f:v=>typeof v==='boolean'||mpInt(v,0,2),w:v=>typeof v==='string'&&v.length<=24};
function mpArg(c,v,ids,side){if(c==='E'||c==='I')return Array.isArray(v)&&v.length<=MPLIST?v.map(x=>mpArg(c.toLowerCase(),x,ids,side)).filter(x=>x!==MPBAD):MPBAD;
 if(c==='s'&&MPARG.w(v))return v;if(MPARG[c])return MPARG[c](v)?v:MPBAD;if(!v||typeof v!=='object')return MPBAD;
 if(c==='n'||c==='o')return(mpInt(v.$n,0,1e6)?G.fungus[v.$n]:c==='o'&&mpInt(v.$o,0,1e6)?MAP.obj[v.$o]:0)||MPBAD;
 const e=ids.get(v.$e);return e&&!e.dead&&(e.t===side)===(c!=='t')?e:MPBAD}
// the arguments l as R.a describes them, or null
function mpArgs(R,l,ids,side){const r=[];for(const[i,p]of(R.a.match(/\w\??/g)||[]).entries()){const v=l[i];
  if(v===null||v===undefined){if(!p[1])return null;r.push(undefined);continue}
  const x=mpArg(p[0],v,ids,side);if(x===MPBAD)return null;r.push(x)}return r}
// run one order of a side. The player on this PC keeps his own selection, and hears only his own clicks and errors.
function mpRun(o,side){const R=Array.isArray(o)&&typeof o[0]==='string'?ORD[o[0]]:null;
 if(!R||!Array.isArray(o[1])||!Array.isArray(o[2])||G.over||(R.side!==2&&R.side!==side))return false;
 const ids=new Map();for(const e of ENTS)ids.set(e.id,e);
 const a=mpArgs(R,o[1],ids,side);if(!a||(R.ok&&!R.ok(side,...a)))return false;
 const own=side===G.pt,keep=SEL.slice(),q=G.aiq;MP.sim=1;MP.mute=own?(R.now?2:0):R.loud?0:1;if(!own)G.aiq=1;mpFresh();
 SEL.length=0;for(const i of o[2].slice(0,MPLIST)){const e=ids.get(i);if(e&&!e.dead&&e.t===side)SEL.push(e)}
 try{R.fn(...a)}catch(err){console.warn('order '+o[0]+': '+err.message)}
 finally{MP.sim=MP.mute=0;G.aiq=q;SEL.length=0;for(const e of keep)if(!e.dead)SEL.push(e)}
 return true}

// ---------------- both sides ----------------
const mpMark=(x,y,k,s)=>{marker(x,y,k);sfx(s||'cmd')},mpKnown=(...l)=>(side,v)=>l.includes(v);
cmdMove=gate('cmdMove',cmdMove,{a:'xxw',side:2,sel:1,ok:(s,x,y,m)=>m==='move'||m==='amove',guess:()=>movableSel().length>0,now:(x,y,m)=>mpMark(x,y,m==='move'?1:0)});
cmdAttack=gate('cmdAttack',cmdAttack,{a:'t',side:2,sel:1,guess:t=>movableSel().some(e=>!e.s.noatk&&canHit(e,t)),now:t=>mpMark(t.x,t.y,2,'atk')});
cmdStop=gate('cmdStop',cmdStop,{a:'f?',side:2,sel:1,now:()=>sfx('cmd')});
cmdHelpBuild=gate('cmdHelpBuild',cmdHelpBuild,{a:'e',side:2,sel:1,ok:(s,b)=>b.d.bld,guess:b=>SEL.some(e=>!e.dead&&e.type===(b.t?'engineer':'drone')),now:b=>mpMark(b.x,b.y,3)});
terOrder=gate('terOrder',terOrder,{a:'Eow',side:2,ok:(s,u,tg,k)=>k===(s?'dem':'ovg'),guess:terTry});
bldSell=gate('bldSell',bldSell,{a:'e',side:2,guess:e=>bldSellWhy(e)?0:bldSellValue(e)});
bldUp=gate('bldUp',bldUp,{a:'e',side:2,guess:e=>!bldUpOK(e)});
cmdRally=gate('cmdRally',cmdRally,{a:'ix?x?',side:2,ok:(s,t)=>t===s});
spReturnAll=gate('spReturnAll',spReturnAll,{a:'i',side:2,ok:(s,t)=>t===s,guess:t=>ENTS.filter(e=>e.sp&&!e.dead&&e.t===t&&e.type!=='mother'&&e.type!=='aegis').length});
aiMove=gate('aiMove',aiMove,{a:'Exxw?',side:2,ok:(s,l,x,y,m)=>l.every(e=>!e.d.bld)&&(m===undefined||m==='move'||m==='amove')});

// ---------------- the Brood ----------------
cmdGather=gate('cmdGather',cmdGather,{a:'n',side:0,sel:1,guess:()=>SEL.some(e=>!e.dead&&e.type==='drone'),now:n=>mpMark(n.x,n.y,3)});
cmdGatherNear=gate('cmdGatherNear',cmdGatherNear,{a:'',side:0,sel:1,now:()=>sfx('cmd')});
startBuild=gate('startBuild',startBuild,{a:'wxx',side:0,sel:1,ok:(s,t)=>!!DEF[t]&&!!DEF[t].bld&&DEF[t].cost>0,
 guess:(t,x,y)=>{const w=startWhy(t,x,y);if(w){toast(w,UIC.wa);sfx('err')}return!w},now:(t,x,y)=>mpMark(x,y,3)});
layEgg=gate('layEgg',layEgg,{a:'',side:0});
scream=gate('scream',scream,{a:'',side:0,loud:1});
frenzy=gate('frenzy',frenzy,{a:'',side:0,loud:1});
ordMorph=gate('ordMorph',ordMorph,{a:'wf?',side:0,sel:1});
cmdAutoMorph=gate('cmdAutoMorph',cmdAutoMorph,{a:'w',side:0,ok:(s,c)=>CASTES.includes(c)||BRSUPER.includes(c)});
buyMut=gate('buyMut',buyMut,{a:'wi',side:0,ok:(s,c,i)=>CASTES.includes(c)&&!!MUTS[c]&&!!MUTS[c][i]});
buyUpg=gate('buyUpg',buyUpg,{a:'w',side:0,ok:mpKnown('chitin','claws','acid')});
brBuyUp=gate('brBuyUp',brBuyUp,{a:'wf?',side:0,ok:(s,k)=>Object.keys(BRUPG).includes(k)});
brUpgradePool=gate('brUpgradePool',brUpgradePool,{a:'f?',side:0});
brAscendHeart=gate('brAscendHeart',brAscendHeart,{a:'f?',side:0});
brRegrowHeart=gate('brRegrowHeart',brRegrowHeart,{a:'x?x?f?',side:0});
brSetAutoLay=gate('brSetAutoLay',brSetAutoLay,{a:'f?',side:0});
brAutoNext=gate('brAutoNext',brAutoNext,{a:'',side:0});
brOrderAscend=gate('brOrderAscend',brOrderAscend,{a:'E',side:0,guess:l=>brCanAscend()?0:l.filter(e=>e&&e.t===0&&spCanAscend(e)).length});
brOrderReturn=gate('brOrderReturn',brOrderReturn,{a:'Exx',side:0,ok:(s,l,x,y)=>x>=0&&y>=0,guess:l=>l.filter(e=>e&&!e.dead&&e.t===0&&e.sp).length});
brSwellSel=gate('brSwellSel',brSwellSel,{a:'',side:0,sel:1});
spAscendList=gate('spAscendList',spAscendList,{a:'E',side:0,guess:l=>l.filter(spCanAscend).length});
ugFound=gate('ugFound',ugFound,{a:'f?',side:0});
ugUpgrade=gate('ugUpgrade',ugUpgrade,{a:'wf?',side:0,ok:(s,k)=>Object.keys(UGC.up).includes(k)});
ugGateAct=gate('ugGateAct',ugGateAct,{a:'f?',side:0});
ugSetGuard=gate('ugSetGuard',ugSetGuard,{a:'f?f?',side:0});
ugMarkCells=gate('ugMarkCells',ugMarkCells,{a:'If?f?',side:0,ok:()=>ugOn()});
ugClearMarks=gate('ugClearMarks',ugClearMarks,{a:'',side:0});
ugSetRoom=gate('ugSetRoom',ugSetRoom,{a:'iiiif?',side:0});
ugClearRoom=gate('ugClearRoom',ugClearRoom,{a:'',side:0});
ugSend=gate('ugSend',ugSend,{a:'Ef',side:2,ok:()=>ugOn(),guess:(l,d)=>ugSendWho(l,d).length});
ugCocoon=gate('ugCocoon',ugCocoon,{a:'ef?',side:0,guess:e=>{const w=ugCanCocoon(e);if(w){toast(w,UIC.wa);sfx('err')}return!w}});
ugSetJob=gate('ugSetJob',ugSetJob,{a:'w',side:0,sel:1,ok:mpKnown('','dig','egg','bld','guard')});

// ---------------- VERTX ----------------
// engineers in an order: at least one must still be alive, or the site would be paid for and never built
const mpEng=l=>l.length>0&&l.every(e=>e.type==='engineer');
vxBuildAt=gate('vxBuildAt',vxBuildAt,{a:'wxxEf?',side:1,ok:(s,t,x,y,l)=>Object.keys(HBLD).includes(t)&&mpEng(l)});
vxLayFence=gate('vxLayFence',vxLayFence,{a:'xxxxEf?',side:1,ok:(s,a,b,c,d,l)=>mpEng(l),
 guess:(a,b,c,d,eng,o)=>{let n=0,cr=G.h.cr;if(eng&&eng.length)for(const w of vxWallLine(a,b,c,d,o)){if(cr<HBLD.fence.cost)break;if(!vxWallWhy('fence',w[0],w[1])){n++;cr-=HBLD.fence.cost}}return n}});
vxLaunch=gate('vxLaunch',vxLaunch,{a:'xx',side:1,loud:1,guess:(x,y)=>vxCanLaunch()&&!vxDropWhy(x,y)});
vxOrb=gate('vxOrb',vxOrb,{a:'wx?x?',side:1,loud:1,ok:(s,k,x,y)=>k==='medevac'||((k==='strike'||k==='pod')&&x>=0&&y>=0&&x<=WW&&y<=WH),
 guess:(k,x,y)=>G.h.cd[k]>0||G.h.cr<HORB[k].cost||vxOrbWhy(k,x,y)?0:k==='medevac'?1+ENTS.filter(e=>!e.dead&&e.t===1&&!e.d.bld&&!e.sp&&e.hp<e.mhp).length:1});
vxClearStart=gate('vxClearStart',vxClearStart,{a:'Exx',side:1,guess:(l,x,y)=>vxZoneAt(Math.round(x),Math.round(y))||(vxClearWhy(Math.round(x),Math.round(y))?null:{x:Math.round(x),y:Math.round(y)})});
vxBuy=gate('vxBuy',vxBuy,{a:'w',side:1,ok:(s,u)=>Object.keys(HCOST).includes(u)});
vxRefund=gate('vxRefund',vxRefund,{a:'iw',side:1});
vxArmory=gate('vxArmory',vxArmory,{a:'w',side:1,ok:mpKnown('wpn','arm','med')});
vxTech=gate('vxTech',vxTech,{a:'',side:1});
vxStim=gate('vxStim',vxStim,{a:'E',side:1,guess:l=>G.h.tech<3||G.h.cd.stim>0?0:l.filter(vxCanStim).length});
jeepLoad=gate('jeepLoad',jeepLoad,{a:'e?E',side:1,guess:(j,l)=>Math.min(jeepFree(j),l.filter(e=>jeepOK(e)&&e.jb!==j).length)});
jeepLoadAct=gate('jeepLoadAct',jeepLoadAct,{a:'',side:1,sel:1});
jeepUnloadAct=gate('jeepUnloadAct',jeepUnloadAct,{a:'',side:1,sel:1});
watchUp=gate('watchUp',watchUp,{a:'e',side:1,guess:e=>!watchUpWhy(e)});
watchUpAct=gate('watchUpAct',watchUpAct,{a:'',side:1,sel:1});
spBuyWarhawk=gate('spBuyWarhawk',spBuyWarhawk,{a:'',side:1,guess:()=>({stance:G.h.whSt==='strike'?'strike':'defend'})});
spSetStance=gate('spSetStance',spSetStance,{a:'sw',side:1,ok:(s,e,st)=>st==='strike'||st==='defend',guess:()=>1});
bldFix=gate('bldFix',bldFix,{a:'eEE?',side:1,ok:(s,b,eng,l)=>b.d.bld&&mpEng(eng)&&(!l||l.every(e=>e.d.bld)),now:b=>mpMark(b.x,b.y,3)});
