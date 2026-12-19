// ===================== 00b_mp: TWO PCS, ONE BATTLE =====================
// Multiplayer sends only the players' orders, so both PCs must compute exactly the same battle from them (lockstep).
// The rules that keep it so:
//  - randomness that can change a battle uses gr() / grr(a,b), whose state G.rs is part of the battle. rr, ri, pick and
//    Math.random are for looks and sounds only, which differ from screen to screen.
//  - rules ask human(side), never G.pt, who plays a side. G.pt is only the side on this screen.
//  - rules never read the screen: camera, menus, options, NOW.
// test/mp_twin.js plays one battle on two pages and compares them step by step.
// Public: gr, grr, human(side), cmdRally(side,x,y), rallyOf(side), mpState(), mpLoad(state,side,opt), mpStep(), mpHash(); mpDump() and
// mpBot() are for the tests.

// on: a match runs and presses become orders (08a_orders). sim: a step or an order is running. mute: what the running
// order may not show: 1 the other player's clicks and markers, 2 what this player saw when he pressed. out: orders to send
const MP={on:0,sim:0,mute:0,out:[]};
// G.mp: 0 single player, 1 multiplayer, 2 a multiplayer battle continued alone against the computer
function human(side){return G.mp===1||G.pt===side}
function gr(){if(!G)return Math.random();let a=G.rs=G.rs+0x6D2B79F5|0;a=Math.imul(a^a>>>15,1|a);a=a+Math.imul(a^a>>>7,61|a)^a;return((a^a>>>14)>>>0)/4294967296}
function grr(a,b){return a+gr()*(b-a)}
// the rally point of a side, {x,y} or null
function rallyOf(side){return side?G.h.rally:G.rally}
function cmdRally(side,x,y){const p=x===undefined?null:{x:x,y:y};if(side)G.h.rally=p;else G.rally=p}

// ---------------- hand over a battle ----------------
// what the other PC needs to continue this battle: the battle itself, the state of its random numbers, and both explored maps
function mpState(){fogReady();return{state:serObj(),rs:G.rs,fog:[fogPack(FOG.ex[0]),fogPack(FOG.ex[1])]}}
// Both PCs load the state this way, the one that made it too: a save rounds its numbers, and only two equal loads match.
// side: the player on this PC. opt: {fog, rs} from mpState; keepView: the battle was already on screen (a resync).
function mpLoad(state,side,opt){opt=opt||{};const from=state.g.pt|0,v=opt.keepView?{x:CAM.x,y:CAM.y,sel:SEL.map(e=>e.id),gh:[...FOG.gh.values()]}:null;
 deserialize(state);
 if(from!==side){const s=G.stats,k=s.kills;s.kills=s.lost;s.lost=k}
 G.pt=side;G.mode=side?'human':'brood';G.mp=1;G.spd=1;G.tut=-1;G.bot=G.aiq=G.tp=G.paused=0;G.pre=null;
 G.fogX=opt.fog?opt.fog[side]:null;G.fogG=v?v.gh:from===side?G.fogG:null;
 mpReset();if(opt.fog)fogUnpack(FOG.ex[1-side],opt.fog[1-side]);
 if(v){CAM.x=v.x;CAM.y=v.y;clampCam();for(const e of ENTS)if(v.sel.includes(e.id)){e.sel=1;SEL.push(e)}}
 MODE='game';if(opt.rs!==undefined)G.rs=opt.rs}
// what modules keep outside G and a load does not reset. It would carry over from whatever this PC played before.
function mpReset(){NV.ver=1;NV.cver=0;NV.flds.length=0;NV.bud=NAVB;NV.ft=-1;NV.grp.clear();NV.gid=1;qHead=0;spQH=0;spFxReset();acc=0;
 for(const t of SPTU){t.a=Math.PI;t.cd=0;t.t=null;t.f=0}
 BRT=BRA=BRRN=0;UG.aT=UG.xT=UG.raidT=0;elSync();mpFresh();fogInit()}
// two counters are remembered until G.t or the picture changes: an order between two steps must count again
function mpFresh(){BRCN.t=BRRM.t=-1}
function mpStep(){mpFresh();MP.sim=1;try{update(STEP)}finally{MP.sim=0}}

// ---------------- compare ----------------
const MPF=new Float64Array(1),MPU=new Uint32Array(MPF.buffer);
function mpMix(h,v){MPF[0]=v;h=Math.imul(h^MPU[0],16777619);h=Math.imul(h^h>>>15^MPU[1],16777619);return h^h>>>13}
function mpMixS(h,s){s=s||'';for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return Math.imul(h^s.length,16777619)}
// a checksum of everything that decides the battle; the exact bits count, not rounded numbers
function mpHash(){let h=2166136261;
 for(const e of ENTS){h=mpMixS(mpMixS(mpMixS(h,e.type),e.ord),e.st);h=mpMix(mpMix(mpMix(mpMix(mpMix(h,e.id),e.t),e.x),e.y),e.hp)}
 for(const v of[G.bio,G.dna,G.xp,G.lv,G.h.cr,G.h.tech,G.t,G.stats.time,G.over,EID,G.rs])h=mpMix(h,v);
 return(h>>>0).toString(36)}
// tests: the whole battle as plain data, unrounded, without what belongs to one screen
const MPNO={G:['pt','mode','slot','spd','tut','tutX','tutMoved','tutEggs','tutHatch','paused','tp','aiq','bot','won','autoT','qAlertT','dAlertT','bAlertT','dropWT','brTiW','brWtT','dryW','dryT','fogX','fogG','fogV'],
 h:['brief','briefT','hitT'],stats:['kills','lost'],space:['alertT'],ug:['vx'],e:['d','s','sel','fh','fl']};
function mpPlain(v,dep,no){if(v===null||typeof v!=='object')return typeof v==='function'?undefined:v;
 if(isEnt(v))return'#'+v.id+(v.dead?' dead':'');if(G.fungus){const i=v.amt!==undefined?G.fungus.indexOf(v):-1;if(i>=0)return'fungus '+i}
 if(dep>8)return'...';if(ArrayBuffer.isView(v))return mpBytes(v);
 if(Array.isArray(v))return v.map(x=>mpPlain(x,dep+1));if(v instanceof Map)return[...v].map(x=>mpPlain(x,dep+1));if(v instanceof Set)return[...v].map(x=>mpPlain(x,dep+1));
 if(v.getContext)return undefined;const o={};for(const k in v)if(!no||!no.includes(k))o[k]=mpPlain(v[k],dep+1,dep===0?MPNO[k]:null);return o}
function mpBytes(a){let h=2166136261;for(let i=0;i<a.length;i++)h=mpMix(h,a[i]);return a.length+':'+(h>>>0).toString(36)}
function mpDump(){const fungus=G.fungus;G.fungus=null;const g=mpPlain(G,0,MPNO.G);G.fungus=fungus;g.fungus=fungus.map(n=>n.amt);const ents={};
 for(const e of ENTS){const o={};for(const k in e)if(!MPNO.e.includes(k))o[k]=mpPlain(e[k],1);ents[e.type+' '+e.id]=o}
 return{G:g,ents:ents,order:ENTS.map(e=>e.id).join(),eid:EID,creep:mpBytes(CREEP),see:FOG.v.map(mpBytes),seen:FOG.ex.map(mpBytes),shots:mpBytes(QL),orbitShots:mpBytes(SQL),nav:NV.bud}}

// tests: the autoplay bot of one side takes its turn. rnd: its random numbers, the same on both pages.
function mpBot(side,dt,rnd){const pt=G.pt,sel=SEL.slice(),R=Math.random;mpFresh();G.pt=side;G.aiq=1;Math.random=rnd;
 try{if(side)hBot(dt);else botTick(dt)}finally{Math.random=R;G.pt=pt;G.aiq=0;for(const e of SEL)e.sel=0;SEL.length=0;for(const e of sel)if(!e.dead){e.sel=1;SEL.push(e)}}}
