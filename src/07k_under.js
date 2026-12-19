// ===================== 07k_under: THE UNDERHIVE (DESIGN 2.10, 2.10b) =====================
// A second, smaller layer of the planet below the surface map, in the same world coordinates: the band UGY..UGY+UGH
// (04_world: UGY=WH+UGGAP, a y below UGB is underground). The gap between the layers is solid rock on the path grid, and
// canHit, the fog (07f), physics, the camera, the minimap and the AIs check the layer explicitly, so nothing targets, sees,
// splashes, walks or lands across.
//
// FOUND UNDERHIVE (the heart panel; queen level 2, 150 biomass, 30 s): the heart becomes the GREAT MOUND, the queen walks
// down, three HIVELINGS latch off her. The band is a grid of 16 px earth cells: a hall of 3x3 cells under the mound is dug,
// the rest is dirt, then clay, stone and deep stone further out (queen levels 2/3/5/7, 4/8/14/22 biomass, more the more is
// dug: x(1 + cells/30)). Space is limited (36 cells + 24 per SPACE upgrade). Only hivelings dig (DIG mode marks cells).
// Chambers and defences (the BUILD menu underground, built by hivelings and drones): nursery, royal hall, fungus garden,
// spore vent, vine barrier, acid sump. The mound gate (a great mound upgrade) seals the way down: VERTX must break it.
// Portals: the mound mouth (everyone on foot) and every burrow (small brood only, 2.5 s) lead to the hall. goTo (05_ents)
// sends a unit whose target is on the other layer to ugCross. Hivelings never leave the underhive.
// VERTX see only what their lights reach (flashlight cones, a little light around each unit; flamers and arcs light more);
// the brood sees everything below. One 4 px light grid, recomputed 5 times a second, answers the fog and the darkness.
// The view (surface / underhive) is where the camera is: VIEW button, U (brood) / I (VERTX), controller LT+RB.
// Royal guard: GUARD QUEEN / GUARD GATE (button, T, LT+LB); G.ugRm. Saves: everything lives in G.ug (plain data).
// Win: VERTX need the mound AND the queen below dead (12_main matchCheck); a fallen mound regrows only while the queen stands
// under it (ugCanRegrow, checked by brCanRegrow for the player and the hive AI alike).
//
// G.ug: on, f (founding s left), c0/r0 (hall cell), hx/hy (mound centre), sx/sy (mound mouth), dg (dig string), mk {cell:[paid,
// progress]}, up {hp,ar,sp}, uk/ut (upgrade running), er [cx0,cy0,cx1,cy1] egg room, ac [[x,y,t]] acid clouds, vx (VERTX
// explored cells), vk (VERTX know the way down), hl/hlT (founding hivelings to come), gs (gate sealed), gb (gate was built), sd.
const UGC={cell:16,row0:3,
 found:{bio:150,t:30,lv:2},
 mat:[{nm:'DIRT',lv:2,bio:4,t:3},{nm:'CLAY',lv:3,bio:8,t:5},{nm:'STONE',lv:5,bio:14,t:8},{nm:'DEEP STONE',lv:7,bio:22,t:12}],
 sp0:36,spUp:24,grow:30,heal:1.5,
 hiv:{cap:5,bio:60,t:20,lv:2,start:3},
 egg:.1,acid:{r:24,t:4,dmg:3,tick:.5},
 burT:2.5,mndT:.45,vxT:.6,
 nurs:3,gard:.5,sump:{r:16,dps:6},hall:{r:24,lay:.25},
 up:{hp:{nm:'HP',cost:[100,180],t:[20,30]},ar:{nm:'ARMOR',cost:[120,200],t:[20,30]},sp:{nm:'SPACE',cost:[80,140,220],t:[20,30,40]}},
 gateRe:60};
// light per VERTX unit type underground: [radius around it, flashlight length, half-angle]
const UGLK={def:[16,54,.45],flamer:[20,58,.55],arc:[18,56,.5],mech:[16,62,.38],engineer:[14,48,.48],sniper:[12,66,.3]};
DEF.hiveling={t:0,nm:'HIVELING',hp:20,dmg:3,rng:3,cd:.8,spd:26,r:2,sight:40,sup:0,melee:1,swarm:1,mt:20};
DEF.nursery={t:0,nm:'NURSERY',bld:1,ug:1,anyw:1,hp:300,ar:1,r:7,cost:70,bt:26,max:3};
DEF.rhall={t:0,nm:'ROYAL HALL',bld:1,ug:1,anyw:1,hp:520,ar:2,r:9,cost:120,bt:38,max:1};
DEF.garden={t:0,nm:'FUNGUS GARDEN',bld:1,ug:1,anyw:1,hp:220,r:6,cost:90,bt:29,max:4};
DEF.svent={t:0,nm:'SPORE VENT',bld:1,ug:1,anyw:1,hp:260,ar:1,r:4,cost:70,bt:22,dmg:8,rng:30,cd:1.6,pr:'spore',sight:34};
DEF.vine={t:0,nm:'VINE BARRIER',bld:1,ug:1,anyw:1,ovl:1,hp:260,ar:1,r:6,cost:30,bt:13,noatk:1};
DEF.sump={t:0,nm:'ACID SUMP',bld:1,ug:1,anyw:1,ovl:1,hp:240,r:3,cost:60,bt:19,noatk:1};
DEF.mgate={t:0,nm:'MOUND GATE',bld:1,ovl:1,hp:500,ar:3,r:5,cost:90,bt:19,noatk:1};
Object.assign(HBOUNTY,{hiveling:3,nursery:25,rhall:40,garden:25,svent:25,vine:6,sump:15,mgate:20});
const UGCH=['nursery','rhall','garden','svent','vine','sump'];
const UGLBL={nursery:'NURSE',rhall:'ROYAL',garden:'FUNGI',svent:'VENT',vine:'VINE',sump:'SUMP'};
const UGSMALL={drone:1,skitter:1,spitter:1,borer:1};
// module state (not saved; rebuilt from G.ug when G changes)
const UG={G:null,W:0,cw:0,ch:0,n:0,D:null,M:null,X:null,L:null,LW:0,LH:0,lT:0,nd:0,ver:1,
 cv:null,cvx:null,hd:null,hdx:null,hdq:3,hdY:0,hdOK:0,art:0,glow:[],drip:[],dk:null,dkx:null,dki:null,cone:null,
 slots:[],slK:'',m:'',drag:null,raid:0,raidT:0,gate:null,bur:[],nurs:0,gard:0,hall:null,sumps:[],cT:0,aT:0,xT:0,sc:null,uc:null,
 sd:0,q:null,qm:null,front:null,frT:0,dirty:[],lastC:-1,reg:0,vxW:0,vxGo:0};
const UGA={x:0,y:0,r:6,d:{bld:1},dead:0,t:0,type:'gatept',sp:0};

// ---------------- state ----------------
function ugOn(){const u=G&&G.ug;return!!(u&&u.on)}
function ugSync(){if(UG.G===G&&UG.W===WW)return;UG.G=G;UG.W=WW;UG.cw=(WW/16)|0;UG.ch=(UGH/16)|0;UG.n=UG.cw*UG.ch;
 UG.D=new Uint8Array(UG.n);UG.M=new Uint8Array(UG.n);UG.X=new Uint8Array(UG.n);UG.LW=(WW/4)|0;UG.LH=(UGH/4)|0;UG.L=new Float32Array(UG.LW*UG.LH);
 UG.lT=0;UG.nd=0;UG.ver++;UG.cv=null;UG.hd=null;UG.hdOK=0;UG.dk=null;UG.slK='';UG.m='';UG.drag=null;UG.raid=0;UG.gate=null;UG.bur=[];UG.nurs=0;UG.gard=0;
 UG.hall=null;UG.sumps=[];UG.cT=0;UG.sc=null;UG.uc=null;UG.front=null;UG.dirty.length=0;UG.vxW=0;UG.vxGo=0;UG.vxB=0;UG.scrT=-99;UG.plan=null;
 const u=G&&G.ug;if(!u)return;UG.sd=u.sd|0;
 for(let i=0;i<UG.n;i++){UG.D[i]=u.dg&&u.dg.charCodeAt(i)===49?1:0;if(UG.D[i])UG.nd++;UG.M[i]=ugMatOf(i%UG.cw,(i/UG.cw)|0)}
 if(u.vx)fogUnpack(UG.X,u.vx);if(!u.mk||typeof u.mk!=='object')u.mk={};if(!u.up)u.up={hp:0,ar:0,sp:0};if(!Array.isArray(u.ac))u.ac=[]}
function ugMatOf(cx,cy){return ugMatF(cx*16+8,cy*16+8)}
function ugPack(){let s='';for(let i=0;i<UG.n;i++)s+=UG.D[i]?'1':'0';G.ug.dg=s}
function ugCI(x,y){const cx=Math.floor(x/16),cy=Math.floor((y-UGY)/16);return cx<0||cy<0||cx>=UG.cw||cy>=UG.ch?-1:cy*UG.cw+cx}
function ugDugAt(x,y){const i=ugCI(x,y);return i>=0&&UG.D[i]===1}
function ugCX(i){return(i%UG.cw)*16+8}
function ugCY(i){return UGY+((i/UG.cw)|0)*16+8}
function ugHall(){const u=G.ug;return[u.c0*16+8,UGY+u.r0*16+8]}
function ugSpace(){const u=G.ug;return UGC.sp0+UGC.spUp*((u&&u.up&&u.up.sp)|0)}
function ugMarks(){let n=0;for(const k in G.ug.mk)n++;return n}
function ugUsed(){return UG.nd+ugMarks()}
function ugIsView(){return!!G&&CAM.y+(L.viewT+L.viewB)/2/ZM.z>UGB}
function ugLoad(){UG.G=null;ugSync();if(ugOn()){navInvalidate(0,UGY,WW,UGY+UGH);ugScan(1)}}

// ---------------- path grid, physics, portals ----------------
// (navStatic hook) gap rows and undug earth are rock; finished vine barriers are hive-mound cells (brood walk, VERTX blocked)
function ugNavStatic(cx0,cy0,cx1,cy1,F){const r0=Math.max(cy0,Math.ceil(WH/PG));if(r0>cy1)return;ugSync();const on=ugOn(),cw=UG.cw;
 for(let cy=r0;cy<=cy1;cy++){const wy=cy*PG+PG/2,band=on&&wy>UGY&&wy<UGY+UGH,ry=Math.floor((wy-UGY)/16);
  for(let cx=cx0;cx<=cx1;cx++){if(band&&UG.D[ry*cw+(((cx*PG+PG/2)/16)|0)]===1)continue;F[cy*PGW+cx]|=NF_ROCK}}
 if(!on)return;
 for(const e of ENTS){if(e.dead||e.type!=='vine'||e.prog<1)continue;const R=e.r+3;
  for(let cy=Math.max(r0,((e.y-R)/PG)|0);cy<=Math.min(cy1,((e.y+R)/PG)|0);cy++)for(let cx=Math.max(cx0,((e.x-R)/PG)|0);cx<=Math.min(cx1,((e.x+R)/PG)|0);cx++){
   const i=cy*PGW+cx;if(!(F[i]&NF_ROCK)&&dd(cx*PG+PG/2,cy*PG+PG/2,e.x,e.y)<R*R)F[i]|=NF_MOUND}}}
// (physics hook) an underground unit stays in the band and out of the earth (the move is undone on the axis that caused it)
function ugPhys(e,px,py){e.x=clamp(e.x,3,WW-3);e.y=clamp(e.y,UGY+3,UGY+UGH-3);const F=NV.fs;if(!F)return;
 if(F[navCell(e.x,e.y)]&NF_ROCK){if(!(F[navCell(e.x,py)]&NF_ROCK))e.y=py;else if(!(F[navCell(px,e.y)]&NF_ROCK))e.x=px;else{e.x=px;e.y=py}}}
// (goTo hook) a unit whose target lies on the other layer walks to a portal, goes through it (hidden for a moment) and
// carries on. Returns what goTo returns (true = arrived, or no way across: the order ends).
function ugCross(e,tx,ty,dt,arr){const u=G&&G.ug,down=ty>UGB;
 if(!u||!u.on||e.d.fly||e.sp||e.d.bld||(e.type==='hiveling'&&!down)){stopMove(e);return true}
 let P=e.ugP;if(!P||!(G.t<e.ugPT)||P[5]!==down){P=e.ugP=ugPortal(e,tx,ty,down);e.ugPT=G.t+1.2}
 if(!P){stopMove(e);return true}
 const ar=P[3],d2=dd(e.x,e.y,P[0],P[1]);
 if(d2<=ar*ar){ugPass(e,P,down);return false}
 if(goTo(e,P[0],P[1],dt,ar-1)){if(dd(e.x,e.y,P[0],P[1])<=(ar+6)*(ar+6)){ugPass(e,P,down);return false}stopMove(e);e.ugP=null;return true}
 return false}
function ugBurrows(){return UG.bur}
// [x,y,kind 'm' mound | 'b' burrow,arrive,burrow,down]: down: the entrance on this layer; up: the hall, then the exit nearest the target
function ugPortal(e,tx,ty,down){const u=G.ug,U=ugHall(),sp=Math.max(8,e.s.spd||10),small=e.t===0&&UGSMALL[e.type];
 if(down){let best=[u.sx,u.sy,'m',9,null,true],bs=Math.sqrt(dd(e.x,e.y,u.sx,u.sy))+(e.t?UGC.vxT:UGC.mndT)*sp;
  if(small)for(const b of UG.bur){if(b.dead)continue;const by=b.y+b.r+3,s=Math.sqrt(dd(e.x,e.y,b.x,by))+UGC.burT*sp;if(s<bs){bs=s;best=[b.x,by,'b',b.r+5,b,true]}}
  return best}
 let k='m',ref=null,bs=Math.sqrt(dd(u.sx,u.sy,tx,ty))+UGC.mndT*sp;
 if(small)for(const b of UG.bur){if(b.dead)continue;const s=Math.sqrt(dd(b.x,b.y,tx,ty))+UGC.burT*sp;if(s<bs){bs=s;k='b';ref=b}}
 return[U[0],U[1]+2,k,9,ref,false]}
// a grown gate is always sealed: VERTX must break it, the brood walks through at full speed
function ugGateShut(){const g=UG.gate;return!!(g&&!g.dead&&g.prog>=1)}
function ugPass(e,P,down){const u=G.ug;e.ugP=null;
 // a sealed mound gate stops VERTX: they must break it
 if(down&&P[2]==='m'&&e.t===1&&!ugGateShut()&&ugVxAI()&&ugVxHold(e)){stopMove(e);return}
 if(down&&P[2]==='m'&&e.t===1&&ugGateShut()){const g=UG.gate;if(e.tgt!==g&&canHit(e,g)){e.tgt=g;e.otg=null}stopMove(e);if(!u.vk)u.vk=1;return}
 let x,y,dl;const U=ugHall();
 if(down){x=U[0]+grr(-5,5);y=U[1]+grr(2,7);if(e.t===1){x=U[0]+grr(-12,12);y=U[1]+grr(2,20)}dl=P[2]==='b'?UGC.burT:e.t===1?UGC.vxT:UGC.mndT}
 else if(P[2]==='b'&&P[4]&&!P[4].dead){const b=P[4];x=b.x+grr(-3,3);y=b.y+b.r+4;dl=UGC.burT}
 else{x=u.sx+grr(-5,5);y=u.sy+grr(1,5);dl=e.t===1?UGC.vxT:UGC.mndT}
 if(e.t===0&&ugGateShut()&&P[2]==='m'){const g=UG.gate;g.op=.8}
 fxTunnel(e.x,e.y);e.x=x;e.y=y;e.vx=e.vy=0;e.hid=1;e.hidT=dl;e.ptx=NaN;e.path=null;e.pend=0;e.brk=null;e.eng=null;e.tunA=e.tunB=null;
 if(e.tgt&&(e.tgt.y>UGB)!==(y>UGB))e.tgt=null;
 fxTunnel(x,y);sfx('tunnel',x,y);
 if(e.t===1&&down){u.vk=1;ugRaidAlert()}}
function ugRaidAlert(){if(G.t<UG.raidT)return;UG.raidT=G.t+25;const U=ugHall();
 if(!G.pt){toast('VERTX BROKE INTO THE UNDERHIVE!',UIC.dn);ping(U[0],U[1]);sfx('alarm')}else warnP('TROOPS INSIDE THE UNDERHIVE - IT IS DARK DOWN THERE',UIC.cy)}

// ---------------- founding, the great mound, upgrades, the gate ----------------
function ugNew(h){const c0=clamp(Math.floor(h.x/16),3,((WW/16)|0)-4);
 return{on:0,f:0,c0:c0,r0:UGC.row0,hx:Math.round(h.x),hy:Math.round(h.y),sx:Math.round(h.x),sy:Math.round(h.y+17),dg:'',mk:{},up:{hp:0,ar:0,sp:0},uk:'',ut:0,er:null,ac:[],
  vx:'',vk:0,hl:0,hlT:0,gb:0,sd:((MAP&&MAP.seed)|0)%9973}}
function ugCanFound(){const h=G.heart,u=G.ug;if(u&&u.on)return'THE UNDERHIVE IS OPEN';if(u&&u.f>0)return'THE BROOD IS DIGGING';
 if(!h||h.dead||h.prog<1||h.rg||h.sp)return'NEEDS A LIVING HEART';if(G.lv<UGC.found.lv)return'QUEEN LEVEL '+UGC.found.lv+' NEEDED';
 if(G.bio<UGC.found.bio)return'NEED '+UGC.found.bio+' BIOMASS';return''}
function ugFound(quiet){const w=ugCanFound();if(w){if(!quiet){toast(w,UIC.wa);sfx('err')}return false}
 const h=G.heart;G.bio-=UGC.found.bio;G.ug=ugNew(h);G.ug.f=UGC.found.t;UG.G=null;ugSync();
 brNote('THE BROOD DIGS THE UNDERHIVE - 30S','');sfx('build',h.x,h.y);fxDust(h.x,h.y+8);return true}
function ugFoundDone(quiet){const u=G.ug;u.on=1;u.f=0;
 for(let cy=u.r0;cy<=u.r0+2;cy++)for(let cx=u.c0-1;cx<=u.c0+1;cx++)UG.D[cy*UG.cw+cx]=1;
 UG.nd=0;for(let i=0;i<UG.n;i++)if(UG.D[i])UG.nd++;ugPack();UG.ver++;UG.cv=null;UG.hd=null;UG.hdOK=0;
 const h=G.heart;if(h&&!h.dead){h.gm=1;h.spr=G.brHA?'gmound_asc':'gmound'}ugEffKeep();applyHp();G.blkDirty=1;navInvalidate(0,UGY,WW,UGY+UGH);
 const q=G.queen;if(q&&!q.dead&&!q.sp&&q.y<UGB){const hm=ugQueenHome();q.ord='move';q.tx=hm[0];q.ty=hm[1];q.gx=q.tx;q.gy=q.ty;q.tgt=null;q.ptx=NaN}
 u.hl=UGC.hiv.start;u.hlT=14;ugScan(1);
 if(!quiet){brNote('THE UNDERHIVE IS OPEN','INTEL: THE HIVE HAS A GREAT MOUND - THE QUEEN WENT UNDERGROUND',1);sfx('level')}}
function ugHeartEff(e){const u=G&&G.ug;if(!u||!u.on)return;const up=u.up||{};e.hp=Math.round(e.hp*(1+.3*(up.hp|0)));e.ar=(e.ar||0)+(up.ar|0);e.r=12}
function ugUpCost(k){const l=(G.ug.up[k]|0),c=UGC.up[k].cost;return l<c.length?c[l]:0}
function ugCanUp(k){const u=G.ug;if(!u||!u.on)return'FOUND THE UNDERHIVE FIRST';const U=UGC.up[k];if(!U)return'?';if((u.up[k]|0)>=U.cost.length)return'MAXED';
 if(u.uk)return'THE MOUND IS ALREADY GROWING';const h=G.heart;if(!h||h.dead||h.prog<1)return'NEEDS THE GREAT MOUND';const c=ugUpCost(k);if(G.bio<c)return'NEED '+c+' BIOMASS';return''}
function ugUpgrade(k,quiet){const w=ugCanUp(k);if(w){if(!quiet){toast(w,UIC.wa);sfx('err')}return false}const u=G.ug,l=u.up[k]|0;
 G.bio-=ugUpCost(k);u.uk=k;u.ut=UGC.up[k].t[l];if(!quiet){toast('THE GREAT MOUND GROWS: '+UGC.up[k].nm+' '+['I','II','III'][l],UIC.ac);sfx('evolve')}return true}
function ugUpDone(){const u=G.ug,k=u.uk;u.uk='';u.ut=0;u.up[k]=(u.up[k]|0)+1;if(k!=='sp'){recalcEff();applyHp()}const h=G.heart;if(h&&!h.dead)fxRing(h.x,h.y-h.r,3,30,.7,'#ff5fae');
 brNote('GREAT MOUND '+UGC.up[k].nm+' '+['I','II','III'][u.up[k]-1]+' DONE','')}
// the mound gate: build (or rebuild) it. Once grown it is always sealed (ugGateShut)
function ugGateAct(quiet){const u=G.ug;if(!u||!u.on){if(!quiet){toast('FOUND THE UNDERHIVE FIRST',UIC.wa);sfx('err')}return false}const g=UG.gate;
 if(!g||g.dead){const c=u.gb?UGC.gateRe:DEF.mgate.cost;if(G.bio<c){if(!quiet){toast('NEED '+c+' BIOMASS',UIC.wa);sfx('err')}return false}
  G.bio-=c;const b=spawn('mgate',u.sx,u.sy);b.prog=.02;b.hp=Math.max(10,b.mhp*.1);b.cr=0;b.tm=1;G.blkDirty=1;u.gb=1;UG.gate=b;if(!quiet){toast('THE DRONES GROW A MOUND GATE',UIC.ac);sfx('cmd')}return true}
 if(g.prog<1){if(!quiet){toast('THE GATE IS STILL GROWING',UIC.wa);sfx('err')}return false}
 if(!quiet){toast('THE GATE IS SEALED: VERTX MUST BREAK IT, THE BROOD PASSES FREELY',UIC.ac);sfx('ui')}return false}
// royal guard mode (0 GUARD QUEEN, 1 GUARD GATE: the hall under the mound, or the heart before there is an underhive)
function ugSetGuard(m,quiet){G.ugRm=m?1:0;for(const e of ENTS)if(!e.dead&&e.type==='royal'&&e.t===0){e.tgt=null;e.ptx=NaN}
 if(!quiet&&!G.pt){toast(m?'ROYAL GUARD: HOLD THE GATE':'ROYAL GUARD: GUARD THE QUEEN',UIC.ac);sfx('cmd')}return true}
function ugAnchor(){if(!(G.ugRm>0))return null;const u=G.ug;
 if(u&&u.on){const U=ugHall();UGA.x=U[0];UGA.y=U[1]+8;return UGA}const h=G.heart;return h&&!h.dead&&!h.sp?h:null}
// a dead mound regrows only from a queen standing under it (or at its mouth): she must leave her chamber to plant it
function ugCanRegrow(){const u=G&&G.ug,q=G.queen;if(!u||!u.on||!q)return'';const U=ugHall();
 return dd(q.x,q.y,U[0],U[1])<30*30||dd(q.x,q.y,u.sx,u.sy)<40*40?'':'THE QUEEN MUST STAND UNDER THE MOUND'}
// the hive AI walks the queen under the mound to regrow it when no VERTX are there (ai=1)
function ugRegrowGo(){const u=G.ug,q=G.queen;if(G.heart&&!G.heart.dead||!q||q.dead||q.sp||G.bio<BRC.regrow.bio||UG.raid>0||typeof zhOn==='function'&&zhOn())return false;
 for(const o of HVA.seen)if(!o.dead&&o.t===1&&!o.d.fly&&dd(o.x,o.y,u.sx,u.sy)<110*110)return false;return true}
// the hive AI (ai = its state): the queen climbs up to fight by the mound while it is under siege and she is healthy, and
// goes back down to heal (x1.5) when hurt or when the siege is over; with the mound down she walks under it to regrow it
function ugQueenHome(ai){const u=G&&G.ug;if(!u||!u.on)return null;if(ai&&ugRegrowGo()){const U=ugHall();return[U[0],U[1]+4]}
 if(ai&&typeof ai==='object'){const q=G.queen,h=G.heart,T=ai.thr,up=!!(h&&!h.dead&&h.prog>=1&&T&&T.on&&T.home&&T.y<UGB&&dd(T.x,T.y,h.x,h.y)<130*130);
  // she goes only when her claws can tip the fight there (the brood by the mound plus her is a match for the attack)
  const ok=up&&q&&T.p<(hvPow(HVA.army.filter(e=>!e.dead&&e.y<UGB&&dd(e.x,e.y,h.x,h.y)<110*110))+4+1.5*G.lv)*1.1;
  if(q){if(ok&&q.hp>q.mhp*.75)q.ugUp=1;else if(!up||q.hp<q.mhp*.5)q.ugUp=0;if(q.ugUp)return[h.x,h.y+14]}}const r=UG.hall;if(r&&!r.dead&&r.prog>=1)return[r.x,r.y+r.r+3];const U=ugHall();return[U[0],U[1]+18]}
function ugQueenSpot(){return ugQueenHome()}
function ugRegrowSpot(){const u=G&&G.ug;return u&&u.on?[u.hx,u.hy]:null}

// ---------------- digging ----------------
function ugNextTo(i){const cx=i%UG.cw,cy=(i/UG.cw)|0,M=G.ug.mk;for(const[ox,oy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=cx+ox,ny=cy+oy;if(nx<0||ny<0||nx>=UG.cw||ny>=UG.ch)continue;const j=ny*UG.cw+nx;if(UG.D[j]===1||M[j])return true}return false}
function ugDigCost(i){return Math.round(UGC.mat[UG.M[i]].bio*(1+ugUsed()/UGC.grow))}
function ugCanDig(i){const u=G.ug;if(!u||!u.on)return'FOUND THE UNDERHIVE FIRST';ugSync();if(i<0||i>=UG.n)return'BEDROCK';
 const cx=i%UG.cw,cy=(i/UG.cw)|0;if(cx<1||cy<1||cx>=UG.cw-1||cy>=UG.ch-1)return'BEDROCK';
 if(UG.D[i]===1)return'ALREADY DUG';if(u.mk[i])return'ALREADY MARKED';const m=UGC.mat[UG.M[i]];if(G.lv<m.lv)return m.nm+' NEEDS QUEEN LEVEL '+m.lv;
 if(ugUsed()>=ugSpace())return'NO SPACE LEFT - GROW THE MOUND (SPACE)';if(!ugNextTo(i))return'DIG NEXT TO THE TUNNELS';
 const c=ugDigCost(i);if(G.bio<c)return'NEED '+c+' BIOMASS';return''}
function ugMark(i,quiet){const w=ugCanDig(i);if(w){if(!quiet){toast(w,UIC.wa);sfx('err')}return false}const c=ugDigCost(i);G.bio-=c;G.ug.mk[i]=[c,0];if(!quiet)sfx('ui');return true}
function ugMarkCells(cells,un,quiet){for(const c of cells){const i=c|0;if(un)ugUnmark(i);else ugMark(i,quiet)}}
function ugClearMarks(){if(!G.ug)return;let n=0;for(const k in G.ug.mk){ugUnmark(+k);n++}if(n)toast(n+' DIG MARKS REMOVED',UIC.ac)}
function ugClearRoom(){if(!G.ug)return;G.ug.er=null;UG.slK='';for(const e of ENTS)if(e.type==='egg')e.es=-1;toast('EGG ROOM REMOVED',UIC.ac);sfx('ui2')}
function ugSetJob(j){let n=0;for(const e of SEL)if(!e.dead&&e.type==='hiveling'){e.jp=j;if(e.hj&&e.hj!=='def'){ugHivDrop(e);e.hj='';e.st='';e.site=null}e.ord='idle';e.hT=0;n++}if(n)sfx('cmd')}
function ugUnmark(i){const M=G.ug.mk,m=M[i];if(!m)return false;G.bio+=m[1]>0?Math.floor(m[0]/2):m[0];delete M[i];for(const e of ENTS)if(e.type==='hiveling'&&e.hc===i&&e.hj==='dig')e.hj='';sfx('ui2');return true}
function ugDigDone(i){const u=G.ug;if(UG.D[i]===1)return;UG.D[i]=1;UG.nd++;delete u.mk[i];ugPack();UG.ver++;UG.front=null;
 const x=ugCX(i),y=ugCY(i);navInvalidate(x-12,y-12,x+12,y+12);ugArtDirty(i);
 const C=UGMATC[UG.M[i]];for(let k=0;k<12;k++)part(x+rr(-7,7),y+rr(-7,7),rr(-28,28),rr(-34,4),rr(.3,.8),'rgb('+C[2].join(',')+')',Math.random()<.4?2:1,0,90);
 sfx('build',x,y);addXP(.5)}

// ---------------- chambers ----------------
function ugCanBuild(type,x,y){const d=DEF[type],r=d.r,u=G&&G.ug;if(!u||!u.on||y<UGY+r||y>UGY+UGH-r||x<r||x>WW-r)return false;ugSync();
 if(!ugDugAt(x,y))return false;const rc=d.ovl?Math.max(2,r-3):r+1;
 for(let a=0;a<8;a++)if(!ugDugAt(x+Math.cos(a*TAU/8)*rc,y+Math.sin(a*TAU/8)*rc))return false;
 const U=ugHall();if(dd(x,y,U[0],U[1])<(r+12)*(r+12))return false;
 for(const e of ENTS)if(!e.dead&&e.d.bld&&e.y>UGB&&dd(x,y,e.x,e.y)<(e.r+r+3)*(e.r+r+3))return false;
 return d.ovl||ugKeepsWay(x,y,r)}
// a solid chamber may not cut off any part of the dug space from the hall (flood fill on the path cells of the band)
function ugKeepsWay(x,y,r){navEnsure();const B=NV.nb[0],y0=Math.floor(UGY/PG),y1=Math.floor((UGY+UGH)/PG)-1,R=r+2,R2=R*R+16;
 if(!UG.q||UG.q.length<PGW*(y1-y0+2)){UG.q=new Int32Array(PGW*(y1-y0+2))}if(!UG.qm||UG.qm.length!==PN)UG.qm=new Uint8Array(PN);const Q=UG.q,M=UG.qm;
 const fp=i=>dd((i%PGW)*PG+PG/2,((i/PGW)|0)*PG+PG/2,x,y)<R2,U=ugHall(),s=navCell(U[0],U[1]+4);
 const bfs=f=>{M.fill(0,y0*PGW,(y1+1)*PGW);if(B[s]||(f&&fp(s)))return-1;let h=0,t=0,n=0;Q[t++]=s;M[s]=1;
  while(h<t){const c=Q[h++];n++;const cx=c%PGW,cy=(c/PGW)|0;
   for(let k=0;k<4;k++){const nx=cx+(k===0?1:k===1?-1:0),ny=cy+(k===2?1:k===3?-1:0);if(nx<0||nx>=PGW||ny<y0||ny>y1)continue;const ni=ny*PGW+nx;if(M[ni]||B[ni]||(f&&fp(ni)))continue;M[ni]=1;Q[t++]=ni}}return n};
 const a=bfs(0);if(a<0)return true;let lost=0;
 for(let cy=Math.max(y0,((y-R-4)/PG)|0);cy<=Math.min(y1,((y+R+4)/PG)|0);cy++)for(let cx=Math.max(0,((x-R-4)/PG)|0);cx<=Math.min(PGW-1,((x+R+4)/PG)|0);cx++){const i=cy*PGW+cx;if(M[i]&&fp(i))lost++}
 const b=bfs(1);return b>=a-lost}
function ugPlace(type,x,y){const d=DEF[type];if(G.bio<d.cost||(d.max&&countType(type,0)>=d.max)||!ugCanBuild(type,x,y))return null;
 G.bio-=d.cost;const b=spawn(type,x,y);b.prog=.02;b.hp=Math.max(10,b.mhp*.1);b.cr=0;b.tm=2.5;G.blkDirty=1;UG.cT=0;return b}
function ugStartBuild(type,x,y){return startBuild(type,x,y)}
// a spot for a chamber near x,y (dug cells by distance; centre and quarter offsets)
function ugSpot(type,x,y,maxD){ugSync();const C=[];for(let i=0;i<UG.n;i++)if(UG.D[i]===1){const d=dd(ugCX(i),ugCY(i),x,y);if(!maxD||d<maxD*maxD)C.push([d,i])}C.sort((a,b)=>a[0]-b[0]);
 for(const c of C){const cx=ugCX(c[1]),cy=ugCY(c[1]);for(const o of[[0,0],[8,0],[-8,0],[0,8],[0,-8],[8,8],[-8,8],[8,-8],[-8,-8]])if(ugCanBuild(type,cx+o[0],cy+o[1]))return[cx+o[0],cy+o[1]]}return null}
function ugHurt(t,amt,src){if(t.type==='vine'&&src&&src.s){if(src.s.flame)return amt*2;if(src.s.chain)return amt*1.5}return amt}
function ugLarvaCap(){return UG.G===G?UG.nurs*UGC.nurs:0}
function ugOnKill(e,src){const u=G.ug;if(!u)return;
 if(e.type==='hiveling'){ugHivDrop(e);if(e.y>UGB){u.ac.push([Math.round(e.x),Math.round(e.y),UGC.acid.t]);fxAcidSplash(e.x,e.y,14);fxRing(e.x,e.y,2,UGC.acid.r,.4,'#7cff4f');sfx('splat',e.x,e.y)}}
 else if(e.type==='vine'){navInvalidate(e.x-12,e.y-12,e.x+12,e.y+12);UG.cT=0}
 else if(e.type==='mgate'){if(UG.gate===e)UG.gate=null;if(!G.pt)toast('THE MOUND GATE IS BROKEN',UIC.dn);else toast('MOUND GATE DOWN - THE WAY IS OPEN',UIC.cy)}
 else if(e.ec)ugCarryEnd(e)}

// ---------------- hivelings ----------------
function ugHivN(){let n=0;for(const e of ENTS)if(!e.dead&&e.t===0&&(e.type==='hiveling'||(e.type==='cocoon'&&e.into==='hiveling')))n++;return n}
function ugHivCap(){const p=G.perks&&G.perks[0];return UGC.hiv.cap+((p&&p.hivel)|0)+(G.lv>=QMAX?1:0)}
function ugCanCocoon(e){const u=G.ug;if(!u||!u.on)return'FOUND THE UNDERHIVE FIRST';if(!e||e.dead||e.type!=='drone')return'SELECT A DRONE';
 if(e.y<UGB)return'BRING THE DRONE INTO THE UNDERHIVE';if(G.lv<UGC.hiv.lv)return'QUEEN LEVEL '+UGC.hiv.lv+' NEEDED';
 const cap=ugHivCap();if(ugHivN()>=cap)return'HIVELINGS AT MAX ('+cap+')';if(G.bio<UGC.hiv.bio)return'NEED '+UGC.hiv.bio+' BIOMASS';return''}
function ugCocoon(e,quiet){const w=ugCanCocoon(e);if(w){if(!quiet){toast(w,UIC.wa);sfx('err')}return false}
 G.bio-=UGC.hiv.bio;const ws=e.sel;ugCarryEnd(e);setType(e,'cocoon');e.into='hiveling';e.tm=UGC.hiv.t;e.sel=ws;e.st='';e.site=null;sfx('morph',e.x,e.y);fxMorph(e.x,e.y);G.sup=supUsed();return true}
function ugHivSpawn(x,y,n){for(let k=0;k<n;k++){const a=k/n*TAU+grr(-.3,.3),h=spawn('hiveling',x+Math.cos(a)*7,y+Math.sin(a)*5+2);h.ord='idle';h.gx=h.x;h.gy=h.y;h.hT=.3+k*.1;fxHatch(h.x,h.y)}}
function ugHivDrop(e){const g=e.he;e.he=null;e.hjp=0;if(g&&!g.dead&&g.ca===e){g.ca=null;g.gx=g.x;g.gy=g.y;g.gh=0}}
// BRU.hiveling: jobs by priority (defend the queen, carry eggs, build, dig, rest by the queen); the player can set a favourite
// job (e.jp) or order them about the underhive like any unit. They never go up.
function ugHiv(e,dt){if(e.hp<e.mhp)e.hp=Math.min(e.mhp,e.hp+UGC.heal*dt);const u=G.ug;
 if(!u||!u.on){updCombat(e,dt);return true}
 if(e.y<UGB){const U=ugHall();e.x=U[0]+grr(-4,4);e.y=U[1]+5;e.ptx=NaN;e.ord='idle';return true}
 if(e.ord==='move'||e.ord==='amove'||e.ord==='attack'||e.ord==='hold'){
  if(e.ord!=='attack'&&e.ord!=='hold'&&!(e.ty>UGB))e.ord='idle';else{if(e.hj){ugHivDrop(e);e.hj='';e.st=''}updCombat(e,dt);return true}}
 const g=e.he;if(g){if(g.dead||g.type!=='egg'){e.he=null;e.hjp=0}else if(e.hjp===1){g.x=e.x+e.face*1.5;g.y=e.y-.6;g.gx=g.x;g.gy=g.y}}
 e.hT=(e.hT||0)-dt;if(e.hT<=0){e.hT=.45+gr()*.2;ugHivThink(e)}
 switch(e.hj){
 case'def':{if(!e.tgt||e.tgt.dead||!canHit(e,e.tgt)){e.hj='';e.tgt=null;return true}updCombat(e,dt);return true}
 case'egg':{const eg=e.he;if(!eg||eg.dead||eg.type!=='egg'||eg.ca!==e){ugHivDrop(e);e.hj='';return true}
  if(e.hjp!==1){eg.gh=1e4;const pr=e.r+eg.r+3;if(goTo(e,eg.x,eg.y,dt,pr-1)||dd(e.x,e.y,eg.x,eg.y)<pr*pr){e.hjp=1;sfx('egg',e.x,e.y)}return true}
  const S=ugSlots(),sl=S[e.hs];if(!sl||ugSlotTaken(e.hs,eg)){ugHivDrop(e);e.hj='';return true}
  if(goTo(e,sl[0],sl[1]+1,dt,2)||dd(e.x,e.y,sl[0],sl[1]+1)<9){eg.x=sl[0];eg.y=sl[1];eg.gx=eg.x;eg.gy=eg.y;eg.es=e.hs;eg.ca=null;e.he=null;e.hjp=0;e.hj=''}return true}
 case'bld':{const b=e.site;if(!b||b.dead||b.prog>=1){e.st='';e.site=null;e.hj='';return true}
  if(dd(e.x,e.y,b.x,b.y)<=(b.r+e.r+4)*(b.r+e.r+4)){stopMove(e);e.face=b.x<e.x?-1:1;const rate=1/b.d.bt;b.prog=Math.min(1,b.prog+dt*rate);b.hp=Math.min(b.mhp,b.hp+b.mhp*.9*dt*rate);
   if(Math.random()<.25)part(b.x+rr(-b.r,b.r),b.y-rr(0,b.r),rr(-8,8),-16,.5,pick(['#ff5fae','#7a2a72','#7cff4f']),1,0,30);if(b.prog>=1){completeBld(b);e.st='';e.site=null;e.hj=''}}
  else goTo(e,b.x,b.y,dt,b.r+e.r+3);return true}
 case'dig':{const i=e.hc,m=u.mk[i];if(m===undefined||UG.D[i]===1){e.hj='';return true}
  if(goTo(e,e.hx,e.hy,dt,3)||dd(e.x,e.y,e.hx,e.hy)<16){stopMove(e);const tx=ugCX(i),ty=ugCY(i);e.face=tx<e.x?-1:1;m[1]+=dt/UGC.mat[UG.M[i]].t;
   if(Math.random()<.35){const C=UGMATC[UG.M[i]];part(tx+(e.x-tx)*.45+rr(-3,3),ty+(e.y-ty)*.45+rr(-3,3),rr(-18,18),rr(-22,0),rr(.2,.5),'rgb('+C[2].join(',')+')',1,0,80)}
   if(Math.random()<dt*1.4)sfx('bite',e.x,e.y);if(m[1]>=1)ugDigDone(i)}return true}
 case'rest':{if(goTo(e,e.hx,e.hy,dt,3)){stopMove(e);e.hj=''}return true}}
 stopMove(e);return true}
function ugFoeNear(x,y,r){let b=null,bs=r*r;for(const o of ENTS){if(o.dead||o.t!==1||o.hid||o.d.bld||o.d.fly||o.y<UGB)continue;const d=dd(o.x,o.y,x,y);if(d<bs){bs=d;b=o}}return b}
function ugHivThink(e){const u=G.ug,q=G.queen,jp=e.jp||'';
 // 1. defend: VERTX near the queen (under ground) or near this hiveling
 if(UG.raid>0){const qa=q&&!q.dead&&q.y>UGB;let f=qa?ugFoeNear(q.x,q.y,jp==='guard'?90:70):null;if(!f)f=ugFoeNear(e.x,e.y,36);
  if(f&&canHit(e,f)){if(e.hj!=='def'){ugHivDrop(e);e.st='';e.site=null}e.hj='def';e.tgt=f;e.ord='idle';e.gx=f.x;e.gy=f.y;return}}
 if(e.hj==='def'){e.hj='';e.tgt=null}
 if(e.hj&&e.hj!=='rest')return;
 if(jp==='guard'){const p=q&&!q.dead&&q.y>UGB?[q.x,q.y]:ugHall();ugHivRest(e,p[0],p[1],14);return}
 // 2. eggs to the egg room
 if((!jp||jp==='egg')&&ugEggJob(e))return;
 // 3. build underground sites
 if(!jp||jp==='bld'){let b=null,bs=1e18;for(const o of ENTS){if(o.dead||o.t!==0||!o.d.bld||o.prog>=1||o.rg||o.y<UGB)continue;let n=0;for(const h of ENTS)if(!h.dead&&h.type==='hiveling'&&h.site===o&&h.hj==='bld')n++;if(n>=3)continue;const s=dd(e.x,e.y,o.x,o.y)+n*900;if(s<bs){bs=s;b=o}}
  if(b){e.hj='bld';e.st='build';e.site=b;e.ptx=NaN;return}}
 // 4. dig marked cells next to dug space
 if(!jp||jp==='dig'){let bi=-1,bs=1e18,bx=0,by=0;for(const k in u.mk){const i=+k;let n=0;for(const h of ENTS)if(!h.dead&&h.type==='hiveling'&&h!==e&&h.hj==='dig'&&h.hc===i)n++;if(n>=2)continue;
   const p=ugDigFrom(i,e);if(!p)continue;const s=dd(e.x,e.y,p[0],p[1])+n*1600;if(s<bs){bs=s;bi=i;bx=p[0];by=p[1]}}
  if(bi>=0){e.hj='dig';e.hc=bi;e.hx=bx;e.hy=by;e.ptx=NaN;return}}
 // 5. rest by the queen (or in the hall)
 if(e.hj==='rest')return;const p=q&&!q.dead&&q.y>UGB?[q.x,q.y]:ugHall();ugHivRest(e,p[0],p[1],18)}
function ugHivRest(e,x,y,r){if(dd(e.x,e.y,x,y)<(r+6)*(r+6)&&gr()<.6)return;for(let k=0;k<6;k++){const a=gr()*TAU,px=x+Math.cos(a)*r*gr(),py=y+Math.sin(a)*r*.7*gr();if(ugDugAt(px,py)&&!navBlocked(px,py,0)){e.hj='rest';e.hx=px;e.hy=py;e.ptx=NaN;return}}}
// where to stand to dig cell i: the free side of a dug neighbour cell, the one nearest e
function ugDigFrom(i,e){const cx=i%UG.cw,cy=(i/UG.cw)|0;let b=null,bs=1e18;
 for(const[ox,oy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=cx+ox,ny=cy+oy;if(nx<0||ny<0||nx>=UG.cw||ny>=UG.ch||UG.D[ny*UG.cw+nx]!==1)continue;
  const px=nx*16+8-ox*4,py=UGY+ny*16+8-oy*4;if(navBlocked(px,py,0))continue;const s=dd(e.x,e.y,px,py);if(s<bs){bs=s;b=[px,py]}}return b}

// ---------------- the egg room ----------------
// slots on one lattice (6 px) inside the dug cells of the room: eggs sit in neat rows
function ugSlots(){const u=G.ug,er=u&&u.er,k=er?er.join(',')+'|'+UG.ver+'|'+UG.nb:'';if(k===UG.slK)return UG.slots;UG.slK=k;const S=UG.slots=[];if(!er)return S;
 const x0=er[0]*16,x1=(er[2]+1)*16,y0=UGY+er[1]*16,y1=UGY+(er[3]+1)*16,U=ugHall();
 for(let y=Math.ceil((y0+3-UGY)/6)*6+UGY;y<=y1-3;y+=6)for(let x=Math.ceil((x0+3)/6)*6;x<=x1-3;x+=6){
  if(!ugDugAt(x,y)||!ugDugAt(x-3,y-3)||!ugDugAt(x+3,y+3)||!ugDugAt(x+3,y-3)||!ugDugAt(x-3,y+3))continue;if(dd(x,y,U[0],U[1])<12*12)continue;
  let ok=true;for(const e of ENTS)if(!e.dead&&e.d.bld&&e.y>UGB&&dd(x,y,e.x,e.y)<(e.r+5)*(e.r+5)){ok=false;break}if(ok)S.push([x,y])}
 return S}
function ugSlotTaken(i,me){for(const e of ENTS)if(!e.dead&&e.type==='egg'&&e!==me&&e.es===i&&!e.ca)return true;return false}
function ugEggPlaced(e){const S=ugSlots(),s=e.es>=0?S[e.es]:null;return!!s&&Math.abs(e.x-s[0])<1.6&&Math.abs(e.y-s[1])<1.6&&!e.ca}
// eggs to carry: under ground, not in a slot, not being carried
function ugEggsOut(){const out=[];if(!G.ug||!G.ug.er)return out;for(const e of ENTS)if(!e.dead&&e.type==='egg'&&e.t===0&&e.y>UGB&&!e.ca&&!ugEggPlaced(e))out.push(e);return out}
function ugFreeSlot(eg){const S=ugSlots(),used=new Uint8Array(S.length);for(const e of ENTS)if(!e.dead&&e.type==='egg'&&e.es>=0&&e.es<S.length&&e!==eg&&(ugEggPlaced(e)||e.ca))used[e.es]=1;
 for(const e of ENTS)if(!e.dead&&e.hs>=0&&e.he&&e.he!==eg&&e.hs<S.length)used[e.hs]=1;
 let b=-1,bs=1e18;for(let i=0;i<S.length;i++){if(used[i])continue;const s=S[i][1]*1000+S[i][0];if(s<bs){bs=s;b=i}}return b}
function ugEggJob(e){const L=ugEggsOut();if(!L.length)return false;let b=null,bs=1e18;for(const g of L){const s=dd(e.x,e.y,g.x,g.y);if(s<bs){bs=s;b=g}}
 const sl=ugFreeSlot(b);if(sl<0)return false;e.hj='egg';e.he=b;e.hs=sl;e.hjp=0;b.ca=e;b.es=sl;e.ptx=NaN;return true}
// other brood (not larvae, not royals, not the queen) helps when the hivelings are busy: idle units under ground
function ugHelpers(){const L=ugEggsOut();if(!L.length)return;let free=0;for(const h of ENTS)if(!h.dead&&h.type==='hiveling'&&(!h.hj||h.hj==='rest')&&!h.jp)free++;if(L.length<=free)return;
 let n=L.length-free;for(const e of ENTS){if(n<=0)break;if(e.dead||e.t!==0||e.y<UGB||e.hid||e.ec||!UGCARRY[e.type])continue;
  const idle=e.type==='drone'?e.st==='idle':e.ord==='idle'&&!e.tgt;if(!idle)continue;let g=null,bs=1e18;for(const o of L){if(o.ca)continue;const s=dd(e.x,e.y,o.x,o.y);if(s<bs){bs=s;g=o}}if(!g)break;
  const sl=ugFreeSlot(g);if(sl<0)break;e.ec=g;e.hs=sl;e.ecp=0;g.ca=e;g.es=sl;if(e.type==='drone')e.st='ugc';e.ptx=NaN;n--}}
const UGCARRY={drone:1,skitter:1,spitter:1,brute:1,borer:1};
function ugCarryEnd(e){const g=e.ec;e.ec=null;e.ecp=0;if(g&&!g.dead&&g.ca===e){g.ca=null;g.gx=g.x;g.gy=g.y;g.gh=0}if(e.type==='drone'&&e.st==='ugc'){e.st='idle';e.tm=0}}
// (wrapped around BRU of the helper types) true while carrying
function ugCarry(e,dt){const g=e.ec;if(!g)return false;
 const busy=e.type==='drone'?e.st!=='ugc':e.ord!=='idle'||!!e.tgt;if(busy||g.dead||g.type!=='egg'||g.ca!==e||e.y<UGB||ugFoeNear(e.x,e.y,34)){ugCarryEnd(e);return false}
 if(e.ecp!==1){g.gh=1e4;const pr=e.r+g.r+3;if(goTo(e,g.x,g.y,dt,pr-1)||dd(e.x,e.y,g.x,g.y)<pr*pr)e.ecp=1;return true}
 g.x=e.x+e.face*1.5;g.y=e.y-.6;const S=ugSlots(),sl=S[e.hs];if(!sl||ugSlotTaken(e.hs,g)){ugCarryEnd(e);return true}
 if(goTo(e,sl[0],sl[1]+1,dt,2)||dd(e.x,e.y,sl[0],sl[1]+1)<9){g.x=sl[0];g.y=sl[1];g.gx=g.x;g.gy=g.y;g.es=e.hs;g.ca=null;e.ec=null;e.ecp=0;
  if(e.type==='drone'){e.st='idle';e.tm=0}else{e.gx=e.x;e.gy=e.y}}
 return true}
function ugSetRoom(cx0,cy0,cx1,cy1,quiet){const u=G.ug;if(!u||!u.on)return false;ugSync();const a=Math.max(1,Math.min(cx0,cx1)),b=Math.max(1,Math.min(cy0,cy1));
 let c=Math.min(UG.cw-2,Math.max(cx0,cx1)),d=Math.min(UG.ch-2,Math.max(cy0,cy1));if(c-a>3)c=a+3;if(d-b>3)d=b+3;
 let n=0;for(let y=b;y<=d;y++)for(let x=a;x<=c;x++)if(UG.D[y*UG.cw+x]===1)n++;if(!n){if(!quiet){toast('THE EGG ROOM NEEDS DUG SPACE',UIC.wa);sfx('err')}return false}
 u.er=[a,b,c,d];UG.slK='';for(const e of ENTS)if(!e.dead&&e.type==='egg')e.es=-1;if(!quiet){toast('EGG ROOM SET - '+ugSlots().length+' EGG SPOTS',UIC.ac);sfx('cmd')}return true}

// ---------------- the tick ----------------
function ugUpdate(dt){ugSync();const u=G.ug;if(!u)return;
 if(u.f>0){u.f-=dt;const h=G.heart;if(!h||h.dead){G.ug=null;UG.G=null;ugSync();return}
  if(Math.random()<dt*6)part(h.x+rr(-10,10),h.y+rr(0,8),rr(-20,20),rr(-30,-8),rr(.4,.8),pick(['#463452','#62507a','#8a7a5a']),2,0,80);if(u.f<=0)ugFoundDone();return}
 if(!u.on)return;
 UG.cT-=dt;if(UG.cT<=0){UG.cT=.5;ugScan()}
 if(u.hl>0){u.hlT-=dt;const q=G.queen,qa=q&&!q.dead&&!q.hid&&q.y>UGB;if(qa||u.hlT<=0){const p=qa?[q.x,q.y]:ugHall();ugHivSpawn(p[0],p[1],u.hl);u.hl=0;if(!G.pt)toast('HIVELINGS LATCH OFF THE QUEEN',UIC.ac)}}
 if(u.uk){u.ut-=dt;if(u.ut<=0)ugUpDone()}
 if(UG.gard){const b=UG.gard*UGC.gard*dt;G.bio+=b;G.stats.bio+=b}
 const q=G.queen,rh=UG.hall;
 if(q&&!q.dead&&rh&&!rh.dead&&rh.prog>=1&&G.layCd>0&&dd(q.x,q.y,rh.x,rh.y)<UGC.hall.r*UGC.hall.r)G.layCd-=dt*UGC.hall.lay
 // eggs in the egg room hatch 10% sooner
 if(u.er)for(const e of ENTS)if(e.type==='egg'&&!e.dead&&e.es>=0&&e.y>UGB&&!e.ca&&e.tm>0&&ugEggPlaced(e))e.tm-=dt*UGC.egg;
 // acid: hiveling bursts and sumps hurt VERTX on foot only
 UG.aT-=dt;if(UG.aT<=0){UG.aT=UGC.acid.tick;const A=u.ac;
  for(let i=A.length-1;i>=0;i--){const c=A[i];c[2]-=UGC.acid.tick;if(c[2]<=0){A.splice(i,1);continue}ugAcidHit(c[0],c[1],UGC.acid.r,UGC.acid.dmg,0)}
  if(ugFed())for(const s of UG.sumps)if(!s.dead&&s.prog>=1)ugAcidHit(s.x,s.y,UGC.sump.r,UGC.sump.dps*UGC.acid.tick,s)}
 UG.lT-=dt;if(UG.lT<=0){UG.lT=.2;ugLight()}}
// the great mound feeds the underhive: while it is dead or regrowing, vents and sumps go quiet and the x1.5 healing stops
function ugFed(){const h=G.heart;return!!(h&&!h.dead&&!h.rg)}
function ugAcidHit(x,y,r,dmg,src){for(const o of ENTS){if(o.dead||o.t!==1||o.hid||o.d.bld||o.d.fly||o.y<UGB)continue;const lim=r+o.r;if(dd(o.x,o.y,x,y)>lim*lim)continue;hurt(o,dmg,src||null,1);o.slow=Math.max(o.slow||0,.6);if(RUN&&Math.random()<.5)part(o.x,o.y-2,0,-10,.4,'#7cff4f',1,1,0)}}
// twice a second: the gate, burrows, chambers, raid count, egg helpers, the mound look, finished vines
function ugScan(now){const u=G.ug;UG.gate=null;UG.bur.length=0;UG.nurs=0;UG.gard=0;UG.hall=null;UG.sumps.length=0;let raid=0,nb=0;
 for(const e of ENTS){if(e.dead)continue;
  if(e.t===1){if(e.y>UGB&&!e.d.bld&&!e.hid)raid++;continue}
  if(!e.d.bld)continue;
  switch(e.type){case'mgate':UG.gate=e;break;case'burrow':if(e.prog>=1)UG.bur.push(e);break;
   case'nursery':if(e.prog>=1)UG.nurs++;break;case'garden':if(e.prog>=1)UG.gard++;break;case'rhall':UG.hall=e;break;case'sump':UG.sumps.push(e);break;case'svent':if(!ugFed())e.cd=Math.max(e.cd,.8);break;
   case'vine':if(e.prog>=1&&!e.nv){e.nv=1;navInvalidate(e.x-12,e.y-12,e.x+12,e.y+12)}break}
  if(e.y>UGB)nb++}
 UG.nb=nb;
 if(raid&&!UG.raid&&!now)ugRaidAlert();UG.raid=raid;
 const h=G.heart;if(h&&!h.dead&&!h.sp){const want=G.brHA?'gmound_asc':'gmound';if(!h.gm){h.gm=1;ugEffKeep();applyHp();G.blkDirty=1}if(h.spr!==want)h.spr=want}
 if(u.er)ugHelpers();
 if(human(1))ugSeen();
 UG.xT-=.5;if(UG.xT<=0){UG.xT=4;u.vx=fogPack(UG.X)}}

// ---------------- light and darkness (VERTX) ----------------
function ugLight(){const L=UG.L,u=G.ug;L.fill(0);let n=0,any=0;
 for(const e of ENTS){if(e.dead||e.t!==1||e.hid||e.d.bld||e.y<UGB)continue;if(e.scrT>G.t-.5)UG.scrT=e.scrT;if(n++>=64)break;any=1;const k=UGLK[e.type]||UGLK.def,t=e.tgt;let a=e.la;
  if(t&&!t.dead)a=Math.atan2(t.y-e.y,t.x-e.x);else if(Math.abs(e.vx)+Math.abs(e.vy)>3)a=Math.atan2(e.vy,e.vx);else if(a===undefined)a=e.face<0?Math.PI:0;e.la=a;
  for(let i=0;i<16;i++)ugCast(e.x,e.y,i/16*TAU,k[0]);
  const fire=t&&!t.dead&&(e.s.flame||e.s.chain)&&dd(e.x,e.y,t.x,t.y)<(e.s.rng+12)*(e.s.rng+12),c=fire?k[1]+10:k[1];
  for(let i=0;i<=14;i++)ugCast(e.x,e.y,a-k[2]+i/14*2*k[2],c)}
 if(any)for(const e of ENTS){if(e.dead||e.type!=='garden'||e.prog<1)continue;for(let i=0;i<12;i++)ugCast(e.x,e.y,i/12*TAU,16)}
 const X=UG.X,W=UG.LW;for(let i=0;i<L.length;i++)if(L[i]>.3){const x=(i%W)*4+2,y=UGY+((i/W)|0)*4+2,c=ugCI(x,y);if(c>=0)X[c]=1}
 if(UG.dk)ugDarkImg()}
function ugCast(x,y,a,len){const L=UG.L,W=UG.LW,dx=Math.cos(a)*2,dy=Math.sin(a)*2,n=len/2;let px=x,py=y;
 for(let s=0;s<=n;s++){const c=ugCI(px,py);if(c<0||UG.D[c]!==1)break;const li=(((py-UGY)/4)|0)*W+((px/4)|0),v=1-s/n*.55;if(L[li]<v)L[li]=v;px+=dx;py+=dy}}
function ugLitAt(x,y){const i=(((y-UGY)/4)|0)*UG.LW+((x/4)|0);return i>=0&&i<UG.L.length&&UG.L[i]>.25}
// (canHit hook) VERTX hit brood under ground only in light, or a unit that just gave itself away by attacking
function ugLit(o){if(o.rvT>G.t)return true;if(UG.G!==G)ugSync();if(ugLitAt(o.x,o.y))return true;if(!o.d.bld)return false;const r=Math.max(1,o.r);
 return ugLitAt(o.x-r,o.y)||ugLitAt(o.x+r,o.y)||ugLitAt(o.x,o.y-r)||ugLitAt(o.x,o.y+r)}
// (fog hooks) the brood sees all of the underhive; VERTX what is lit (x: explored memory)
function ugSees(t,x,y,ex){if(!t)return true;if(UG.G!==G)ugSync();if(ex){const c=ugCI(x,y);return c>=0&&UG.X[c]===1}return ugLitAt(x,y)}
function ugVis(t,e){if(!t)return true;return ugLit(e)}

// ---------------- the view, input, HUD ----------------
function ugClampCam(vw,vt,vb,vh){const cy=CAM.y+(vt+vb)/2;if(cy<=UGB)return false;if(!ugOn()){CAM.y=WH-vb;return false}
 if(vw>=WW+16)CAM.x=(WW-vw)/2;else CAM.x=clamp(CAM.x,-8,WW-vw+8);
 if(vh>=UGH+20)CAM.y=UGY+(UGH-vt-vb)/2;else CAM.y=clamp(CAM.y,UGY-vt-6,UGY+UGH-vb+6);return true}
function ugViewFor(y){if(y<UGB&&UG.m){UG.m='';UG.drag=null}}
function ugCanView(){const u=G&&G.ug;if(!u||!u.on)return G&&G.pt?'NO WAY DOWN FOUND YET':'NO UNDERHIVE YET - FOUND IT AT THE HEART';if(G.pt===1&&!u.vk&&!G.bot)return'NO WAY DOWN FOUND YET';return''}
function ugToggleView(){const w=ugCanView();if(w){toast(w,UIC.wa);sfx('err');return false}const z=ZM.z,x=CAM.x+L.viewR/z/2,y=CAM.y+(L.viewT+L.viewB)/2/z;
 if(ugIsView()){UG.uc=[x,y];UG.m='';const p=UG.sc||[G.ug.sx,G.ug.sy-12];centerOn(p[0],p[1])}
 else{UG.sc=[x,y];let p=UG.uc;if(!p){if(G.pt===1){const c=centroid(ENTS.filter(e=>!e.dead&&e.t===1&&e.y>UGB));p=c||ugHall()}else{const q=G.queen;p=q&&!q.dead&&q.y>UGB?[q.x,q.y]:ugHall()}}centerOn(p[0],p[1]+(UG.uc?0:16))}
 sfx('ui');return true}
// ---- sending a group through: the DOWN / UP button, its key, or a tap on the way itself (the brood: its mound or the mouth;
// VERTX: the mouth once the gate is gone; below: the shaft). Each unit takes its own best way (ugPortal).
// VERTX know the way down once they saw the mound or the mouth (saved)
// (u.sn is part of the battle: in multiplayer only a step may set it, never one player's screen)
function ugSeen(){const u=G.ug;if(!u||!u.on)return false;if(u.sn||u.vk)return true;const h=G.heart;if(h&&!h.dead&&h.gm&&fogVisE(1,h)||fogSees(1,u.sx,u.sy)){if(!MP.on||MP.sim)u.sn=1;return true}return false}
// a unit that can walk through the mound and its hall at all
function ugWalks(e){return!e.dead&&!e.d.bld&&!e.d.fly&&!e.sp&&!e.hid&&e.type!=='larva'&&e.type!=='egg'&&e.type!=='cocoon'&&e.type!=='ucocoon'&&e.type!=='dropship'&&canCmd(e)&&!(e.type==='hiveling'&&e.y>UGB)}
// the units of a group that can cross from where they are (any: also VERTX that a sealed gate stops)
function ugCanGo(list,any){if(!ugOn())return[];const vx=G.pt===1;if(vx&&!ugSeen())return[];const sh=vx&&!any&&ugGateShut();
 return list.filter(e=>e.t===G.pt&&ugWalks(e)&&!(sh&&e.y<=UGB))}
// which way a group goes: down (true) or up. A group on both layers: the part on screen goes to the other part
function ugGoDir(l){const a=l.some(e=>e.y<=UGB),b=l.some(e=>e.y>UGB);return a&&b?!ugIsView():a}
// sends the units of l that are on the other layer down (d 1) or up; returns how many go
function ugSendWho(l,d){return G.ug&&ugOn()?l.filter(e=>ugWalks(e)&&(e.y>UGB)!==!!d&&!(d&&e.t===1&&ugGateShut())):[]}
function ugSend(l,d){l=ugSendWho(l,d);if(!l.length)return 0;const u=G.ug,U=ugHall();navOrder(l,d?U[0]:u.sx,d?U[1]+10:u.sy+14,'move',0);
 for(const e of l)if(e.type==='drone')e.dwn=d?1:0;if(d&&l[0].t===1)u.vk=1;return l.length}
function ugGo(list){const u=G.ug,er=s=>{toast(s,UIC.wa);sfx('err');return 0};if(!ugOn())return er(G.pt?'NO WAY DOWN FOUND YET':'FOUND THE UNDERHIVE FIRST');
 const a=ugCanGo(list,1);if(!a.length)return er(G.pt&&!ugSeen()?'NO WAY DOWN FOUND YET':'SELECT UNITS THAT WALK TO SEND THEM DOWN OR UP');const d=ugGoDir(a);
 if(d&&G.pt===1&&ugGateShut())return er('THE GATE IS SEALED: BREAK IT FIRST');const U=ugHall(),n=ugSend(a,d?1:0);if(!n)return 0;
 marker(d?u.sx:U[0],d?u.sy:U[1],1);sfx('cmd');toast(n+(n>1?' GO ':' GOES ')+(d?'DOWN TO THE UNDERHIVE':'UP TO THE SURFACE'),G.pt?UIC.cy:UIC.ac);return n}
// (09_ui tapWorld / rightClick hook) true = the tap sent the selected units through
function ugGoTap(wx,wy){if(!ugOn()||!SEL.length)return false;const u=G.ug,dn=wy<=UGB,l=ugCanGo(SEL).filter(e=>(e.y<=UGB)===dn);if(!l.length)return false;const e=pickAt(wx,wy),h=G.heart;
 if(dn){if(e&&!(G.pt===0&&(e===h&&h.prog>=1||e===UG.gate&&e.prog>=1)))return false;if(!e&&dd(wx,wy,u.sx,u.sy)>10*10)return false}
 else{const U=ugHall();if(e||Math.abs(wx-U[0])>8||wy<U[1]-14||wy>U[1]+1)return false}
 return ugGo(l)>0}
// selecting only units on the other layer takes the camera there
function ugSelView(){if(!G||G.bot||!SEL.length||!ugOn())return;const v=ugIsView();for(const e of SEL)if(!e.dead&&(e.y>UGB)===v)return;const c=centroid(SEL);if(c)centerOn(c[0],c[1])}
function ugTap(wx,wy){if(!UG.m||!G||G.pt)return false;if(wy<UGB){UG.m='';return false}ugSync();const i=ugCI(wx,wy);if(i<0)return true;
 if(UG.m==='dig'){UG.lastC=i;ugMarkCells([i],G.ug.mk[i]?1:0);return true}
 if(UG.m==='egg'){const cx=i%UG.cw,cy=(i/UG.cw)|0;ugSetRoom(cx,cy,cx+1,cy+1);return true}return false}
function ugDragOK(){return!!(UG.m&&G&&!G.pt&&ugIsView())}
function ugDragStart(sx,sy){if(!ugDragOK())return false;const wx=s2wx(sx),wy=s2wy(sy),i=ugCI(wx,wy);UG.drag={m:UG.m,x:wx,y:wy,x1:wx,y1:wy,un:i>=0&&!!G.ug.mk[i],err:0,sent:new Set()};if(UG.m==='dig')ugDragCell(i);return true}
// sent: cells this drag has marked already; in multiplayer their marks appear a moment later, and the next cell builds on them
function ugDragCell(i){const D=UG.drag;if(i<0||!D||D.sent.has(i))return;if(D.un){if(G.ug.mk[i]){D.sent.add(i);ugMarkCells([i],1)}return}if(G.ug.mk[i]||UG.D[i]===1)return;
 const w=ugCanDig(i),cx=i%UG.cw,by=D.sent.has(i-UG.cw)||D.sent.has(i+UG.cw)||(cx>0&&D.sent.has(i-1))||(cx<UG.cw-1&&D.sent.has(i+1));if(w&&!(by&&w==='DIG NEXT TO THE TUNNELS')){if(!D.err&&w!=='DIG NEXT TO THE TUNNELS'){D.err=1;toast(w,UIC.wa);sfx('err')}return}D.sent.add(i);ugMarkCells([i],0,1);sfx('ui')}
function ugDragMove(sx,sy){const D=UG.drag;if(!D)return;const wx=s2wx(sx),wy=s2wy(sy);
 if(D.m==='dig'){const n=Math.ceil(Math.hypot(wx-D.x1,wy-D.y1)/4);for(let k=1;k<=n;k++)ugDragCell(ugCI(D.x1+(wx-D.x1)*k/n,D.y1+(wy-D.y1)*k/n))}D.x1=wx;D.y1=wy}
function ugDragEnd(sx,sy){const D=UG.drag;UG.drag=null;if(!D)return;if(D.m==='egg'){const a=ugCI(D.x,D.y),b=ugCI(s2wx(sx),s2wy(sy));if(a>=0&&b>=0)ugSetRoom(a%UG.cw,(a/UG.cw)|0,b%UG.cw,(b/UG.cw)|0)}}
function ugPad(b){if(!G||!ugOn())return false;if(b===5){ugToggleView();return true}if(b===4&&!G.pt){ugSetGuard(G.ugRm>0?0:1);return true}return false}
function ugMiniJump(x,y){if(!ugIsView()||!ugOn())return false;const M=L.ms,bh=UGH/M,by=L.my+(L.mh-bh)/2;centerOn((x-L.mx)/L.mw*WW,UGY+clamp((y-by)/bh,0,1)*UGH);return true}
function ugHUD(){const u=G.ug;if(!u||!u.on||G.pre)return;ugReg();const vx=G.pt===1;if(vx)ugSeen();if(vx&&!u.vk)return;
 const b=L.zb,w=b*2+3,x=L.zx+b-w,y=L.zy+(b+3)*3+(ZM.hd&&!HDT.done?8:0),v=ugIsView(),bl=((NOW*3)|0)%2;
 button(x,y,w,b,v?'UP':'DOWN','ugview',0,v?4:0);
 if(!vx&&UG.raid>0){rectO(x-1,y-1,w+2,b+2,bl?UIC.dn:UIC.wa);txt('RAID '+UG.raid,x+w/2,y+b+3,bl?UIC.dn:UIC.wa,1,1,UIC.sh)}
 else if(vx&&UG.raid>0)txt(UG.raid+' IN',x+w/2,y+b+3,UIC.cy,1,1,UIC.sh)
 else if(!vx&&u.f>0)txt('DIG '+Math.ceil(u.f),x+w/2,y+b+3,UIC.wa,1,1,UIC.sh)}
// (UI canvas, every frame) music moods, the mode line while digging / marking the egg room
function ugDrawUI(cx,cy,z){const u=G.ug,v=ugIsView()&&!!(u&&u.on);
 // edge-triggered (on a view or raid change, and once per match), so other callers (XBT.music, tests) can still set these moods
 const mu=v?1:0,mt=v&&UG.raid>0?1:0;if(typeof auMood==='function'&&(UG.amG!==G||UG.amU!==mu||UG.amT!==mt)){UG.amG=G;UG.amU=mu;UG.amT=mt;auMood('under',mu);auMood('tense',mt)}
 if(!UG.m||!v||G.pt)return;let s;
 if(UG.m==='dig'){const i=UG.lastC;s='DIG: TAP OR DRAG EARTH - SPACE '+ugUsed()+'/'+ugSpace();if(i>=0&&UG.D[i]!==1){const m=UGC.mat[UG.M[i]];s+=' - '+m.nm+(G.lv<m.lv?' LV'+m.lv:' '+ugDigCost(i)+' BIO')}}
 else s='EGG ROOM: DRAG OVER DUG CELLS (UP TO 4X4)';
 const w=tw(s)+8,x=Math.round((L.viewR-w)/2),y=L.viewT+L.hudB*0+24;ctx.fillStyle='rgba(12,6,20,.82)';ctx.fillRect(x,y-2,w,9);txt(s,x+4,y,UIC.wa)}
function ugMiniDraw(x,y,w,h,M){if(!ugIsView()||!ugOn())return false;ugSync();const bh=Math.round(UGH/M),by=y+Math.round((h-bh)/2),vt=fogView(),cw=UG.cw,ch=UG.ch;
 ctx.fillStyle=UIC.sh;ctx.fillRect(x-2,y-2,w+4,h+4);ctx.fillStyle='#07030b';ctx.fillRect(x,y,w,h);
 const k=16/M;for(let i=0;i<UG.n;i++){const vis=vt!==1||UG.X[i];if(!vis)continue;const px=x+(i%cw)*k,py=by+((i/cw)|0)*k;
  ctx.fillStyle=UG.D[i]===1?'#5a2a52':G.ug.mk[i]&&vt!==1?'#6a5420':['#3a2618','#4a2418','#2c2838','#1a1828'][UG.M[i]];ctx.fillRect(Math.floor(px),Math.floor(py),Math.ceil(k),Math.ceil(k))}
 const pt=G.pt||0,bl=((NOW*4)|0)%2;
 for(const e of ENTS){if(e.dead||e.hid||e.y<UGB||(vt>=0&&e.t!==vt&&!fogVisE(vt,e)))continue;const px=x+(e.x/M|0),py=by+((e.y-UGY)/M|0);
  ctx.fillStyle=e.t===pt?(e.type==='queen'?'#ffe14d':e.d.bld?(pt?'#4fe3ff':'#ff5fae'):e.sel?'#ffffff':'#7cff4f'):(bl&&e.type==='queen')?'#ffffff':'#ff3b4a';const s=e.d.bld||e.type==='queen'?2:1;ctx.fillRect(px,py,s,s)}
 const z=ZM.z,rx=Math.round(CAM.x/M),ry=Math.round((CAM.y+L.viewT/z-UGY)/M),rw=Math.round(L.viewR/z/M),rh=Math.round((L.viewB-L.viewT)/z/M);
 ctx.save();ctx.beginPath();ctx.rect(x,by,w,bh);ctx.clip();rectO(x+rx,by+ry,Math.max(2,rw),Math.max(2,rh),'rgba(255,255,255,.7)');ctx.restore();
 txt('UNDER',x+w/2,y+2,UIC.mg,1,1);if(UG.raid>0&&!G.pt&&bl)txt('RAID',x+w/2,y+h-7,UIC.dn,1,1);rectO(x-1,y-1,w+2,h+2,UIC.bd2);return true}

// ---------------- the panel ----------------
function ugReg(){if(UG.reg||typeof ACTS==='undefined')return;UG.reg=1;const inG=()=>G&&MODE==='game';
 ACTS.ugview=()=>{if(inG())ugToggleView()};ACTS.ugguard=()=>{if(inG()&&!G.pt)ugSetGuard(G.ugRm>0?0:1)};ACTS.ugfound=()=>{if(inG())ugFound()};
 ACTS.ugup=a=>{if(inG())ugUpgrade(a)};ACTS.uggate=()=>{if(inG())ugGateAct()};ACTS.uggo=()=>{if(inG())ugGo(SEL)};
 ACTS.ugdig=()=>{if(!inG())return;if(!ugOn()){toast('FOUND THE UNDERHIVE FIRST',UIC.wa);sfx('err');return}UG.m=UG.m==='dig'?'':'dig';UI.menu='';UI.place='';if(UG.m&&!ugIsView())ugToggleView();sfx('ui')};
 ACTS.ugegg=()=>{if(!inG())return;if(!ugOn()){toast('FOUND THE UNDERHIVE FIRST',UIC.wa);sfx('err');return}UG.m=UG.m==='egg'?'':'egg';UI.menu='';UI.place='';if(UG.m&&!ugIsView())ugToggleView();sfx('ui')};
 ACTS.ugdone=()=>{UG.m='';UG.drag=null;sfx('ui2')};
 ACTS.ugclr=()=>{if(inG())ugClearMarks()};
 ACTS.ugerx=()=>{if(inG())ugClearRoom()};
 ACTS.ugbm=()=>{if(!inG())return;if(!ugOn()){toast('FOUND THE UNDERHIVE FIRST',UIC.wa);sfx('err');return}UI.menu=UI.menu==='ugb'?'':'ugb';UI.place='';UG.m='';sfx('ui')};
 ACTS.ughiv=()=>{if(!inG())return;const d=SEL.find(e=>!e.dead&&e.type==='drone'&&e.y>UGB)||SEL.find(e=>!e.dead&&e.type==='drone');if(ugCocoon(d))toast('A DRONE SPINS A HIVELING COCOON',UIC.ac)};
 ACTS.ugjob=a=>ugSetJob(a==='auto'?'':a);
 // keys: UNDERHIVE VIEW and ROYAL GUARD MODE are in the keybinds table (09f_keys); hint lines name the key as $id
 if(typeof HINTS!=='undefined'){for(const h of UGHINTS)if(HINTS.indexOf(h)<0)HINTS.push(h);if(typeof kbHintSync==='function')kbHintSync()}}
const UGHINTS=['QUEEN LEVEL 2: SELECT THE HEART AND FOUND THE UNDERHIVE - THE QUEEN LIVES SAFER BELOW',
 'UNDERHIVE: DIG MODE MARKS EARTH, HIVELINGS DIG IT. DEEPER EARTH NEEDS A STRONGER QUEEN',
 'VINE BARRIERS LET THE BROOD PASS AND STOP VERTX - FLAMERS BURN THEM FAST',
 'PRESS $bug (OR LT+RB) TO SWITCH BETWEEN THE SURFACE AND THE UNDERHIVE'];
function ugGuardBtn(){const g=G.ugRm>0;return['GUARD','ugguard',0,g?4:0,g?'GATE':'QUEEN',g?UIC.wa:UIC.mg]}
// DOWN / UP, before X: the selected units that can cross go to the other layer (ugGo). VERTX: dim while the gate stands
function ugGoBtn(r2){if(!ugOn()||UI.place||UI.rally||UI.menu||UI.strike||r2.length>=7)return;const l=ugCanGo(SEL,1);if(!l.length)return;const d=ugGoDir(l),n=l.filter(e=>(e.y>UGB)!==d).length,sh=d&&G.pt===1&&ugGateShut(),i=r2.findIndex(b=>b&&b[1]==='clear');
 r2.splice(i<0?r2.length:i,0,[d?'DOWN':'UP','uggo',0,sh?1:0,sh?'GATE':'X'+n,sh?UIC.wa:G.pt?UIC.cy:UIC.mg])}
function ugPanel(lists,hm,sk){if(!G)return;ugReg();if(hm||G.pt||G.mode==='human'){ugGoBtn(lists[1]);return}const u=G.ug,on=!!(u&&u.on),r2=lists[1];
 if(UI.menu==='ugb'){lists[1]=UGCH.map(t=>{const d=DEF[t],lim=d.max&&countType(t,0)>=d.max;return[UGLBL[t],'bpick',t,lim||G.bio<d.cost?1:0,lim?'MAX':''+d.cost,G.bio>=d.cost?'#7cff4f':UIC.dn]});lists[1].push(['X','bx',0,16]);return}
 if(UI.place||UI.rally||UI.menu||UI.strike)return;
 if(UG.m==='dig'){lists[1]=[['DONE','ugdone',0,32],['CLEAR','ugclr',0,ugMarks()?16:1,ugMarks()?ugMarks()+' MARKS':'',UIC.wa],['SPACE','ugup','sp',ugCanUp('sp')?1:0,ugCanUp('sp')==='MAXED'?'MAX':''+(ugUpCost('sp')||''),'#7cff4f']];return}
 if(UG.m==='egg'){lists[1]=[['DONE','ugdone',0,32],['REMOVE','ugerx',0,u&&u.er?16:1]];return}
 const ins=(at,b)=>{if(b&&r2.length<7)r2.splice(at,0,b)};
 const live=SEL.filter(e=>!e.dead),heart=sk==='bld'&&live.length===1&&live[0].type==='heart'&&live[0].t===0;
 if(heart){if(!on){const w=ugCanFound(),fd=u&&u.f>0,ai=r2.findIndex(b=>b&&b[1]==='autolay');if(ai>=0)r2.splice(ai,1);ins(0,['UNDER','ugfound',0,w?1:32,fd?Math.ceil(u.f)+'S':G.lv<UGC.found.lv?'LV'+UGC.found.lv:''+UGC.found.bio,fd?UIC.wa:G.lv<UGC.found.lv?UIC.wa:G.bio>=UGC.found.bio?'#7cff4f':UIC.dn])}
  else{const up=k=>{const w=ugCanUp(k),l=u.up[k]|0,mx=w==='MAXED',run=u.uk===k;return[UGC.up[k].nm,'ugup',k,w?1:0,run?Math.ceil(u.ut)+'S':mx?'MAX':''+ugUpCost(k),run?UIC.wa:mx?UIC.dim:G.bio>=ugUpCost(k)?'#7cff4f':UIC.dn,run?u.ut/UGC.up[k].t[l]:0]};
   const g=UG.gate,gb=!g||g.dead?['GATE','uggate',0,0,''+(u.gb?UGC.gateRe:DEF.mgate.cost),'#7cff4f']:g.prog<1?['GATE','uggate',0,1,Math.floor(g.prog*100)+'%',UIC.wa]:['GATE','uggate',0,4,g.hp<g.mhp*.97?Math.ceil(g.hp/g.mhp*100)+'%':'SEALED',g.hp<g.mhp*.6?UIC.dn:UIC.ac];
   const asc=r2.find(b=>b&&b[1]==='brasch');lists[1]=[asc,up('hp'),up('ar'),up('sp'),gb,ugGuardBtn()].filter(Boolean)}return}
 const hvs=live.length>0&&live.every(e=>e.type==='hiveling');if(sk!=='drone'&&!hvs)ugGoBtn(r2);
 if(SEL.some(e=>!e.dead&&e.type==='royal'))ins(0,ugGuardBtn());
 if(!on)return;
 const hv=SEL.filter(e=>!e.dead&&e.type==='hiveling');
 if(hv.length&&hv.length===SEL.filter(e=>!e.dead).length){const jp=hv[0].jp||'',J=(l,a)=>[l,'ugjob',a,(jp===(a==='auto'?'':a))?4:0];lists[1]=[J('AUTO','auto'),J('DIG','dig'),J('EGGS','egg'),J('BUILD','bld'),J('GUARD','guard'),['X','clear',0,16]];return}
 const v=ugIsView();
 if(sk==='drone'){if(!v){ugGoBtn(r2);return}const rep=(a,b)=>{const i=r2.findIndex(o=>o&&o[1]===a);if(i>=0)r2[i]=b;return i>=0};
  rep('build',['BUILD','ugbm',0,0]);const ti=r2.findIndex(o=>o&&o[1]==='tovg');if(ti>=0)r2.splice(ti,1);
  const d=SEL.find(e=>!e.dead&&e.type==='drone'&&e.y>UGB)||SEL.find(e=>!e.dead&&e.type==='drone'),w=ugCanCocoon(d),hb=['HIVEL','ughiv',0,w?1:0,''+UGC.hiv.bio,G.bio>=UGC.hiv.bio?'#7cff4f':UIC.dn];
  if(!rep('gather',hb))ins(0,hb);ugGoBtn(r2);return}
 if(v&&!sk){const au=r2.find(b=>b&&b[1]==='autolay');lists[1]=[au,['BUILD','ugbm',0,0],['DIG','ugdig',0,ugMarks()?4:0,ugUsed()+'/'+ugSpace(),UIC.dim],['EGGRM','ugegg',0,u.er?4:0],ugGuardBtn()].filter(Boolean)}}

// ---------------- VERTX AI (07c) ----------------
function ugVxKnown(A){const u=G.ug;return!!(u&&u.on&&A.ug&&A.ug.e)}
function ugVxTurn(A){const u=G.ug;if(!u||!u.on)return;if(!A.ug)A.ug={e:0,t:0};
 if(!A.ug.e){const h=G.heart;if(u.vk||(h&&!h.dead&&h.gm&&fogVisE(1,h))||fogSees(1,u.sx,u.sy))A.ug.e=1;return}
 // troops already below keep hunting the queen (the army's target may be a heart regrowing up top)
 const q=G.queen;if(!q||q.dead||q.y<UGB||G.t-(A.ug.t||0)<1)return;A.ug.t=G.t;const L=[];
 // a stalled siege of the underhive (the mound is down, the queen is not getting weaker as far as the troops can see): pull
 // back and rebuild, the same rule as a stalled siege of the heart (07c)
 const hd=!G.heart||G.heart.dead;if(A.st!=='siege'||!hd){A.ug.qh=2;A.ug.qT=G.t}else{if(!q.hid&&fogVisE(1,q)&&q.hp/q.mhp<A.ug.qh-.04){A.ug.qh=q.hp/q.mhp;A.ug.qT=G.t}
  if(G.t-A.ug.qT>80&&G.t-A.sT>80){A.st='retreat';A.sT=G.t;A.ordT=-99;A.pCd=G.t+35;A.ug.qh=2;A.ug.qT=G.t}}
 for(const e of ENTS)if(!e.dead&&e.t===1&&!e.d.bld&&e.y>UGB&&!e.hid&&e.type!=='medic'&&!e.d.fly)L.push(e);if(!L.length)return;
 const iv=A.iv,seen=!q.hid&&fogVisE(1,q);let t=null;if(seen)t=[q.x,q.y];else if(iv.q&&iv.q[1]>UGB&&G.t-iv.q[2]<30)t=[iv.q[0],iv.q[1]];else t=ugVxFront()||ugHall();
 // a commander with micro focuses every gun in reach on the queen (the same as tapping her)
 if(seen&&vxaQ().micro){const F=L.filter(e=>dd(e.x,e.y,q.x,q.y)<(e.s.rng+q.r+30)*(e.s.rng+q.r+30));if(F.length)vxaAtkL(A,F,q)}
 vxaGo(A,L.filter(e=>e.ord!=='attack'||e.tgt!==q),t[0],t[1],'amove',1)}
// the siege target under ground: the queen when seen, else the edge of what the lights have shown, else the hall.
// The great mound comes first while it lives (it is the way down and half of the win).
function ugVxTarget(A){const u=G.ug;if(!u||!u.on||!A.ug||!A.ug.e)return null;const h=G.heart,q=G.queen,iv=A.iv;
 if(!q||q.dead||q.y<UGB||q.sp)return null;
 if(h&&!h.dead)return null;// the heart first, a heart regrowing at the mound too (it is the way down and half of the win)
 if(!q.hid&&fogVisE(1,q))return[q.x|0,q.y|0,'q'];
 if(iv.q&&iv.q[1]>UGB&&G.t-iv.q[2]<30)return[iv.q[0],iv.q[1],'q'];
 const f=ugVxFront();if(f)return[f[0],f[1],'u'];const U=ugHall();return[U[0],U[1],'u']}
// the VERTX AI runs the VERTX side (brood player, or the AI-vs-AI test mode)
function ugVxAI(){return!human(1)||G.bot===2}
// the AI goes down as a group: a unit at the mouth waits until enough of the troops heading down stand by it (or 8 s pass)
function ugVxHold(e){const u=G.ug;if(G.t<UG.vxGo)return false;const bait=UG.vxB&&G.t-UG.vxB<16;let n=0,m=0;
 for(const o of ENTS){if(o.dead||o.t!==1||o.d.bld||o.d.fly||o.hid||o.y>UGB||!(o.ty>UGB)||o.ord==='idle')continue;m++;if(dd(o.x,o.y,u.sx,u.sy)<50*50)n++}
 // the group goes when most of the troops heading down stand at the mouth; stragglers wait there (no lone trickle)
 if(!bait){if(!UG.vxW||G.t-UG.vxW>30)UG.vxW=G.t;if(!(n>=Math.min(24,Math.max(6,Math.ceil(m*.8)))||G.t-UG.vxW>20&&n>=6))return true}
 // a commander with micro baits the psychic scream (30 s cooldown) with a few cheap troops, then sends the rest while it recharges
 if(vxaQ().micro&&(bait||n>=10&&G.t-(UG.scrT||-99)>28)){if(!bait){UG.vxB=G.t;const L=[];
   for(const o of ENTS)if(!o.dead&&o.t===1&&!o.d.bld&&!o.d.fly&&!o.hid&&o.y<UGB&&dd(o.x,o.y,u.sx,u.sy)<50*50)L.push(o);
   L.sort((a,b)=>(VXPOW[a.type]||1)-(VXPOW[b.type]||1));for(const o of L.slice(0,Math.max(4,Math.round(L.length*.25))))o.ugB=UG.vxB}
  if(e.ugB===UG.vxB)return false;if(!(UG.scrT>UG.vxB)&&G.t-UG.vxB<10)return true}
 UG.vxGo=G.t+3;UG.vxB=0;return false}
function ugVxFront(){if(UG.front&&G.t<UG.frT)return UG.front;UG.frT=G.t+2;const X=UG.X,D=UG.D,cw=UG.cw;let cx=0,cy=0,n=0;
 for(const e of ENTS)if(!e.dead&&e.t===1&&e.y>UGB&&!e.d.bld){cx+=e.x;cy+=e.y;n++}const U=ugHall();if(!n){cx=U[0];cy=U[1]}else{cx/=n;cy/=n}
 let b=null,bs=1e18;for(let i=0;i<UG.n;i++){if(D[i]!==1||!X[i])continue;const x=i%cw,y=(i/cw)|0;let edge=0;
  for(const[ox,oy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+ox,ny=y+oy;if(nx<0||ny<0||nx>=cw||ny>=UG.ch)continue;const j=ny*cw+nx;if(D[j]===1&&!X[j]){edge=1;break}}
  if(!edge)continue;const s=dd(ugCX(i),ugCY(i),cx,cy);if(s<bs){bs=s;b=[ugCX(i),ugCY(i)]}}
 UG.front=b;return b}
function ugVxStage(A,d){const u=G.ug;return[clamp(u.sx-d[0]*60,10,WW-10)|0,clamp(u.sy-d[1]*60,10,WH-10)|0]}

// ---------------- hive AI (07e): the same actions as the buttons ----------------
function ugHiveTick(A,Q){const u=G.ug;if(!u||!u.on)return;const thr=A.thr&&A.thr.on&&A.thr.home,h=G.heart;
 const want=UG.raid>0?0:(thr&&h&&!h.dead&&Q.micro)?1:0;if(want!==(G.ugRm|0)&&hvAct(A,.5))ugSetGuard(want,1)}
function ugHiveAI(A,Q){const u=G.ug,h=HVA.heart,res=A.res||0;
 if(!u||!u.on){if(u&&u.f>0)return;if(G.lv>=UGC.found.lv&&h&&h.prog>=1&&!h.rg&&G.bio>=UGC.found.bio+res+20&&!(A.thr&&A.thr.on&&A.thr.home)&&(HVA.drones.length>=6||G.t>240)&&hvAct(A,2))ugFound(1);return}
 const spare=()=>G.bio-res;
 // hivelings: cocoon a drone under ground, or bring one down
 if(ugHivN()<ugHivCap()&&spare()>=UGC.hiv.bio+30&&G.lv>=UGC.hiv.lv){const d=HVA.drones.find(e=>!e.dead&&e.y>UGB&&e.st!=='build');
  if(d){if(hvAct(A,1))ugCocoon(d,1)}else if(!(A.ugD&&!A.ugD.dead&&A.ugD.type==='drone')){const c=HVA.drones.filter(e=>!e.dead&&e.st!=='build'&&e.y<UGB).sort((a,b)=>dd(a.x,a.y,u.sx,u.sy)-dd(b.x,b.y,u.sx,u.sy))[0];
   if(c&&hvAct(A,1)){const U=ugHall();c.st='move';c.tx=U[0];c.ty=U[1]+14;c.ptx=NaN;c.carry=0;A.ugD=c}}}
 // the mound gate
 if(!UG.gate&&UG.nd>=12&&spare()>=(u.gb?UGC.gateRe:DEF.mgate.cost)+40&&hvAct(A,1))ugGateAct(1);
 // chambers (one per round) in a fixed order of need
 if(!ugHiveRoom(A,Q,spare()))ugHiveDig(A,Q,spare());
 // the egg room by the queen's home
 if(!u.er&&UG.nd>=12){const hm=ugQueenHome();let best=null,bs=1e18;for(let i=0;i<UG.n;i++){if(UG.D[i]!==1)continue;const x=i%UG.cw,y=(i/UG.cw)|0;if(x+1>=UG.cw||y+1>=UG.ch)continue;
   if(UG.D[i+1]!==1||UG.D[i+UG.cw]!==1||UG.D[i+UG.cw+1]!==1)continue;if(x>=u.c0-1&&x<=u.c0+1&&y<=u.r0+1)continue;const s=dd(ugCX(i)+8,ugCY(i)+8,hm[0],hm[1]);if(s<bs){bs=s;best=[x,y]}}
  if(best&&hvAct(A,.5))ugSetRoom(best[0],best[1],best[0]+1,best[1]+1,1)}
 // grow the mound
 if(!u.uk){const sp=u.up.sp|0;if(ugUsed()>=ugSpace()-3&&!ugCanUp('sp')&&spare()>=ugUpCost('sp')+60&&hvAct(A,1))ugUpgrade('sp',1);
  else if(spare()>=420&&G.lv>=4){const k=(u.up.hp|0)<=(u.up.ar|0)?'hp':'ar';if(!ugCanUp(k)&&hvAct(A,1))ugUpgrade(k,1)}}}
// which chamber the hive wants next, where; true when it placed one
const UGPLAN=[['rhall',1,16],['svent',1,12],['nursery',1,14],['vine',1,14],['garden',1,18],['svent',2,20],['sump',1,22],['nursery',2,24],['garden',2,28],['vine',2,26],['svent',3,30],['nursery',3,36],['garden',3,40]];
function ugHiveRoom(A,Q,spare){for(const p of UGPLAN){const t=p[0],d=DEF[t];if(countType(t,0)>=p[1])continue;if(UG.nd<p[2])return false;if(spare<d.cost+25)return false;
  const U=ugHall(),hm=ugQueenHome();let sp=null;
  if(t==='svent'||t==='sump')sp=ugSpot(t,U[0],U[1]+18,70);else if(t==='vine')sp=ugVineSpot();else sp=ugSpot(t,t==='rhall'?hm[0]:U[0],t==='rhall'?hm[1]+20:U[1]+40);
  if(!sp)continue;if(!hvAct(A,1))return true;return!!ugPlace(t,sp[0],sp[1])}return false}
// a vine across a tunnel cell between the hall and the rest of the nest
function ugVineSpot(){const u=G.ug,U=ugHall();ugSync();const C=[];for(let i=0;i<UG.n;i++){if(UG.D[i]!==1)continue;const x=i%UG.cw,y=(i/UG.cw)|0;if(x>=u.c0-1&&x<=u.c0+1&&y>=u.r0&&y<=u.r0+2)continue;
  let n=0;for(const[ox,oy]of[[1,0],[-1,0],[0,1],[0,-1]]){const j=(y+oy)*UG.cw+x+ox;if(UG.D[j]===1)n++}if(n!==2)continue;C.push([dd(ugCX(i),ugCY(i),U[0],U[1]),i])}
 C.sort((a,b)=>a[0]-b[0]);for(const c of C){const x=ugCX(c[1]),y=ugCY(c[1]);if(ugCanBuild('vine',x,y))return[x,y]}return null}
// dig: cheap cells near the hall first, rooms (2x2 blocks) preferred; a few marks at a time
function ugHiveDig(A,Q,spare){const u=G.ug;if(ugMarks()>=3||ugUsed()>=ugSpace())return;const c=ugHiveCell();if(c<0)return;if(spare<ugDigCost(c)+40)return;if(hvAct(A,.5))ugMark(c,1)}
// the nest plan: tunnels (1 cell wide, jittered) from the hall to rooms spread around and below it, nearest first; the AI
// (and the campaign front) digs it in this order, so the brood's underhive looks like an ant nest, not one big cave
const UGROOMS=[[0,4,3,3],[-5,2,2,2],[5,2,2,2],[-4,-1,2,1],[4,-1,2,1],[-3,7,2,2],[3,7,2,2],[-8,4,2,2],[8,4,2,2],[0,9,3,2],[-7,8,2,2],[7,8,2,2],[-11,1,2,2],[11,1,2,2],[-4,11,2,2],[4,11,2,2],[-12,7,2,2],[12,7,2,2],[0,13,3,2]];
function ugPlan(){if(UG.plan)return UG.plan;const u=G.ug,cw=UG.cw,ch=UG.ch,c0=u.c0,r1=u.r0+1,out=[],seen=new Uint8Array(UG.n),sd=u.sd|0,R=k=>hsh(sd*13+k*7,k*3+1);
 const add=(x,y)=>{if(x<1||y<1||x>=cw-1||y>=ch-1)return;const i=y*cw+x;if(seen[i])return;seen[i]=1;out.push(i)};
 for(let y=r1-1;y<=r1+1;y++)for(let x=c0-1;x<=c0+1;x++)seen[y*cw+x]=1;
 const rm=UGROOMS.map((o,k)=>[o[0]+Math.round((R(k)-.5)*3),o[1]+Math.round((R(k+50)-.5)*2),o[2],o[3]]).sort((a,b)=>Math.hypot(a[0],a[1]*1.15)-Math.hypot(b[0],b[1]*1.15));
 for(let k=0;k<rm.length;k++){const[dx,dy,w,h]=rm[k],tx=clamp(c0+dx,2,cw-3),ty=clamp(r1+dy,2,ch-3);
  let sx=c0,sy=r1,bs=Math.hypot(tx-c0,ty-r1);for(const i of out){const x=i%cw,y=(i/cw)|0,v=Math.hypot(x-tx,y-ty);if(v<bs){bs=v;sx=x;sy=y}}
  let x=sx,y=sy,g=0;while((x!==tx||y!==ty)&&g++<80){const ax=tx-x,ay=ty-y,px=!ay?1:!ax?0:Math.abs(ax)/(Math.abs(ax)+Math.abs(ay));if(R(k*31+g)<px)x+=Math.sign(ax);else y+=Math.sign(ay);add(x,y)}
  for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)add(tx-((w-1)>>1)+xx,ty-((h-1)>>1)+yy)}
 UG.plan=out;return out}
// the next cell the hive digs: the first diggable cell of the plan, else the cheapest one near the hall
function ugHiveCell(){const u=G.ug,U=ugHall();ugSync();for(const i of ugPlan()){if(UG.D[i]===1||u.mk[i])continue;const w=ugCanDig(i);if(!w||/^NEED /.test(w))return i}
 let b=-1,bs=1e18;for(let i=0;i<UG.n;i++){const w=ugCanDig(i);if(w&&!/^NEED /.test(w))continue;const s=UGC.mat[UG.M[i]].bio*3+Math.sqrt(dd(ugCX(i),ugCY(i),U[0],U[1]+24))*.18+hsh(i,u.sd)*2;if(s<bs){bs=s;b=i}}return b}
// front (07v_front): an instant underhive in proportion to the build budget (both sides build by budget there)
// the underhive gets at most a fifth of the budget (the rest buys the army): found it, dig with about half of that share,
// furnish with the rest
function ugFrontBuild(tot,pay){const h=G.heart;if(!h||h.dead||tot<500||G.lv<UGC.found.lv)return;let ub=Math.round(tot*.2);
 const up=c=>c<=ub&&pay(c)?(ub-=c,true):false;
 if(!ugOn()){if(!up(UGC.found.bio))return;G.bio+=UGC.found.bio;if(ugFound(1))ugFoundDone(1);else return}
 const u=G.ug,nd=clamp(Math.round(tot/90),0,ugSpace()-UG.nd),keep=ub*.45;
 for(let k=0;k<nd;k++){const c=ugHiveCell();if(c<0)break;const cost=ugDigCost(c);if(ub-cost<keep||!up(cost))break;UG.D[c]=1;UG.nd++}
 ugPack();UG.ver++;UG.cv=null;UG.hd=null;UG.hdOK=0;navInvalidate(0,UGY,WW,UGY+UGH);
 for(const p of UGPLAN){const t=p[0],d=DEF[t];if(countType(t,0)>=p[1]||UG.nd<p[2]||tot<p[2]*60)continue;const U=ugHall(),hm=ugQueenHome();
  const sp=t==='vine'?ugVineSpot():ugSpot(t,t==='rhall'?hm[0]:U[0],t==='rhall'?hm[1]+20:U[1]+30);if(!sp||!up(d.cost))continue;const b=spawn(t,sp[0],sp[1]);b.prog=1;b.cr=0;G.blkDirty=1;if(t==='vine')b.nv=0}
 ugScan(1);const hn=clamp(UGC.hiv.start+Math.floor(tot/1500),0,ugHivCap())-ugHivN()-(u.hl|0);if(hn>0){const p=ugHall();ugHivSpawn(p[0],p[1]+10,hn)}u.hl=0;
 const q=G.queen;if(q&&!q.dead&&!q.sp){const hm=ugQueenHome();q.x=hm[0];q.y=hm[1];q.ord='idle';q.gx=q.x;q.gy=q.y;q.ptx=NaN}navInvalidate(0,UGY,WW,UGY+UGH)}
// campaign (07u): the dug layout, chambers and gate are part of the brood base snapshot
// recalcEff for the mound, keeping the world tier cache that frontPreBase set before the match (frontEff resets it while G.fr
// does not exist yet; losing it would cap the restored army at the base supply)
function ugEffKeep(){const F=typeof FRM!=='undefined'&&!G.fr?{k:FRM.k.slice(),cap:FRM.cap.slice(),arm:FRM.arm.slice(),reg:FRM.reg.slice(),spd:FRM.spd.slice()}:null;
 recalcEff();if(F)Object.assign(FRM,F)}
function ugSnap(){const u=G&&G.ug;if(!u||!u.on)return null;const b=[];for(const e of ENTS)if(!e.dead&&e.t===0&&e.d.ug&&e.prog>=1&&b.length<40)b.push([e.type,Math.round(e.x),Math.round(e.y-UGY)]);
 const g=UG.gate;return{c0:u.c0,r0:u.r0,dg:u.dg,up:Object.assign({},u.up),er:u.er,rm:G.ugRm|0,b:b,g:g&&!g.dead&&g.prog>=1?1:0,n:ugHivN()}}
function ugRestore(s){const h=G.heart;if(!s||!h||h.dead||!s.dg)return;G.ug=ugNew(h);const u=G.ug;u.on=1;u.c0=s.c0|0;u.r0=s.r0|0;u.dg=s.dg;u.up=Object.assign({hp:0,ar:0,sp:0},s.up||{});u.er=s.er||null;
 G.ugRm=s.rm|0;UG.G=null;ugSync();if(UG.nd<9){ugFoundDone(1);return}h.gm=1;ugEffKeep();applyHp();G.blkDirty=1;navInvalidate(0,UGY,WW,UGY+UGH);
 for(const it of s.b||[]){const t=it[0],d=DEF[t];if(!d||!d.ug||(d.max&&countType(t,0)>=d.max))continue;const x=it[1],y=it[2]+UGY;if(!ugCanBuild(t,x,y))continue;const b=spawn(t,x,y);b.prog=1;b.cr=0;G.blkDirty=1}
 if(s.g){const b=spawn('mgate',u.sx,u.sy);b.prog=1;u.gb=1}ugScan(1);
 const p=ugHall();ugHivSpawn(p[0],p[1]+10,clamp(s.n|0,UGC.hiv.start,ugHivCap()));
 const q=G.queen;if(q&&!q.dead&&!q.sp){const hm=ugQueenHome();q.x=hm[0];q.y=hm[1];q.gx=q.x;q.gy=q.y;q.ord='idle';q.ptx=NaN}}

// ---------------- art: the underhive band ----------------
// colours per material: [earth top dark, earth top light, wall face light, wall face dark, fleck]
const UGMATC=[[[40,27,22],[66,46,34],[138,100,66],[74,50,36],[150,118,84]],[[50,25,22],[80,42,33],[152,84,58],[84,42,32],[176,104,72]],
 [[34,34,46],[58,58,76],[122,120,144],[62,60,82],[150,150,176]],[[16,16,30],[30,30,52],[76,76,112],[36,36,62],[110,196,246]]];
const UGFL=[[34,18,32],[58,32,50],[112,42,92],[12,6,14]];
function ugVN(u,v,s,sd){const x=u/s,y=v/s,ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),
 a=hsh(ix+sd,iy),b=hsh(ix+1+sd,iy),c=hsh(ix+sd,iy+1),d=hsh(ix+1+sd,iy+1);return(a+(b-a)*sx)*(1-sy)+(c+(d-c)*sx)*sy}
// the material ring field (continuous, so the boundaries are organic; a cell's material is the field at its centre)
function ugMatF(u,v){const g=G.ug,d=Math.hypot(u/16-.5-g.c0,(v/16-1.5-g.r0)*1.15)+(ugVN(u,v,40,UG.sd+5)-.5)*2.6+(ugVN(u,v,9,UG.sd+9)-.5)*.6;return d<3.6?0:d<6.6?1:d<10?2:3}
function ugOcc(cx,cy){return cx<0||cy<0||cx>=UG.cw||cy>=UG.ch?0:UG.D[cy*UG.cw+cx]}
function ugField(u,v){const gx=u/16-.5,gy=v/16-.5,ix=Math.floor(gx),iy=Math.floor(gy),fx=gx-ix,fy=gy-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
 const a=ugOcc(ix,iy),b=ugOcc(ix+1,iy),c=ugOcc(ix,iy+1),d=ugOcc(ix+1,iy+1);return(a+(b-a)*sx)*(1-sy)+(c+(d-c)*sx)*sy}
// paint pixels x0..x1, y0..y1 of the band image at scale q, in the 3/4 view of the surface: dark earth tops with strata and
// pebbles, lit wall faces on the south side of the earth (the lip catches the light, the foot is in shadow), roots hanging
// off the lips, glowing fungus on the faces and in the corners, a living floor with hive veins and soft shadows by the walls
function ugPaint(img,q,x0,y0,x1,y1,col){const W=img.width,H=img.height,Dt=img.data,ax=Math.max(0,x0-3*q),ay=Math.max(0,y0-12*q),bx=Math.min(W,x1+3*q),by=Math.min(H,y1+8*q),aw=bx-ax,ah=by-ay;
 const S=new Uint8Array(aw*ah),NZ=new Float32Array(aw*ah),sd=UG.sd;
 for(let y=ay;y<by;y++)for(let x=ax;x<bx;x++){const u=(x+.5)/q,v=(y+.5)/q,n=ugVN(u,v,9,sd)*.62+ugVN(u,v,3.5,sd+77)*.38,k=(y-ay)*aw+x-ax;NZ[k]=n;S[k]=ugField(u,v)+(n-.5)*.5>.5?1:0}
 const op=(x,y)=>x<ax||x>=bx||y<ay||y>=by?0:S[(y-ay)*aw+x-ax];const FH=6*q,F=UGFL;
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const k=(y-ay)*aw+x-ax,n=NZ[k],u=(x+.5)/q,v=(y+.5)/q,bu=Math.floor(u),bv=Math.floor(v),j=(y*W+x)*4;let r,g,b;
  const C=UGMATC[ugMatF(u,v)],thin=q===1||(x%q)===((q/2)|0),root=hsh(bu+sd,913)<.13,rl=(3+hsh(bu,sd+77)*9)*q;
  if(S[k]){// floor
   let up=0;for(let s=1;s<=12*q;s++)if(!op(x,y-s)){up=s;break}
   let near=4*q;for(let s=1;s<4*q;s++)if(!op(x-s,y)||!op(x+s,y)||!op(x,y+s)){near=s;break}
   r=F[0][0]+(F[1][0]-F[0][0])*n;g=F[0][1]+(F[1][1]-F[0][1])*n;b=F[0][2]+(F[1][2]-F[0][2])*n;
   const vn=Math.abs(ugVN(u,v,7,sd+31)-.5);if(vn<.03){const t=1-vn/.03;r+=(F[2][0]-r)*.6*t;g+=(F[2][1]-g)*.6*t;b+=(F[2][2]-b)*.6*t}
   if(hsh(bu*3+sd,bv*5)<.008){r=r*.6+60;g=g*.6+44;b=b*.6+40}
   let m=1;if(up)m*=.5+.5*Math.min(1,up/(7*q));m*=.62+.38*Math.min(1,near/(3*q));r*=m;g*=m;b*=m;
   if(up&&root&&up<=rl&&thin&&hsh(bu,sd+5)<.7){const t=up/rl;r=104-40*t;g=78-30*t;b=52-16*t}
   if(near<=q&&hsh(bu*3+sd,bv*7+11)<.05){const gi=(hsh(bu,bv+3)*3)|0,gc=UGGLC[gi];r=gc[0]*.8;g=gc[1]*.8;b=gc[2]*.8;if(col&&q===1&&UG.glow.length<200)UG.glow.push([u,v+UGY,UGGLS[gi],2])}}
  else{// earth
   let dn=0;for(let s=1;s<=FH;s++)if(op(x,y+s)){dn=s;break}
   if(dn){// the wall face: light at the lip, dark at the foot, strata across
    const t=1-(dn-1)/(FH-1),lip=!op(x,y-1)&&dn>=FH-q+1;r=C[2][0]+(C[3][0]-C[2][0])*t;g=C[2][1]+(C[3][1]-C[2][1])*t;b=C[2][2]+(C[3][2]-C[2][2])*t;
    if(Math.sin(v*2.1+n*7+u*.08)>.5){r*=.84;g*=.84;b*=.84}if(hsh(bu*5+sd,bv*7)<.06){r=r*.7+C[4][0]*.3;g=g*.7+C[4][1]*.3;b=b*.7+C[4][2]*.3}
    if(dn>=FH){r=r*1.12+10;g=g*1.12+8;b=b*1.12+8}if(dn<=q){r*=.55;g*=.55;b*=.55}
    if(root&&thin){r=r*.4+60;g=g*.4+44;b=b*.4+30}
    if(dn>q&&dn<FH&&hsh(bu+sd*7,bv*31)<.018){const gi=(hsh(bu,bv)*3)|0,gc=UGGLC[gi];r=gc[0];g=gc[1];b=gc[2];if(col&&q===1&&UG.glow.length<200)UG.glow.push([u,v+UGY,UGGLS[gi],3])}
    if(col&&q===1&&dn===1&&hsh(bu*11,bv+sd)<.04&&UG.drip.length<90)UG.drip.push([u,v+UGY])}
   else{// the earth top: dark, with strata, pebbles and an outline where it meets the tunnels
    r=C[0][0]+(C[1][0]-C[0][0])*n;g=C[0][1]+(C[1][1]-C[0][1])*n;b=C[0][2]+(C[1][2]-C[0][2])*n;
    const st=Math.sin(v*.55+ugVN(u,v,24,sd+3)*9);if(st>.7){r*=1.12;g*=1.1;b*=1.1}else if(st<-.8){r*=.9;g*=.9;b*=.9}
    const pb=hsh(bu*5+sd,bv*7),dp=C===UGMATC[3];if(pb<(dp?.007:.03)){const f=dp&&pb<.0015?.85:dp?.3:.5+pb*8;r=r*(1-f*.6)+C[4][0]*f*.6;g=g*(1-f*.6)+C[4][1]*f*.6;b=b*(1-f*.6)+C[4][2]*f*.6}
    let e1=0;for(let s=1;s<=q&&!e1;s++)if(op(x+s,y)||op(x-s,y)||op(x,y-s))e1=1;
    if(e1){r=F[3][0];g=F[3][1];b=F[3][2]}else if(op(x+2*q,y)||op(x-2*q,y)||op(x,y-2*q)||op(x,y+FH+q)){r*=.72;g*=.72;b*=.72}}}
  Dt[j]=r;Dt[j+1]=g;Dt[j+2]=b;Dt[j+3]=255}}
const UGGLC=[[79,227,255],[124,255,79],[212,255,154]],UGGLS=['#4fe3ff','#7cff4f','#d4ff9a'];
function ugArtEnsure(){if(UG.cv)return;const w=WW,h=UGH;UG.cv=mkCv(w,h);UG.cvx=cx2d(UG.cv);UG.img=UG.cvx.createImageData(w,h);UG.glow.length=0;UG.drip.length=0;
 ugPaint(UG.img,1,0,0,w,h,1);UG.cvx.putImageData(UG.img,0,0);UG.dirty.length=0}
function ugArtDirty(i){const x=(i%UG.cw)*16,y=((i/UG.cw)|0)*16;UG.dirty.push([x-24,y-24,x+40,y+40])}
function ugArtFlush(){if(!UG.dirty.length||!UG.cv)return;const R=UG.dirty.splice(0);
 for(const d of R){const x0=clamp(d[0],0,WW),y0=clamp(d[1],0,UGH),x1=clamp(d[2],0,WW),y1=clamp(d[3],0,UGH);if(x1<=x0||y1<=y0)continue;
  ugPaint(UG.img,1,x0,y0,x1,y1,0);UG.cvx.putImageData(UG.img,0,0,x0,y0,x1-x0,y1-y0);
  if(UG.hd){const q=UG.hdq;if(y0*q<UG.hdY){ugPaint(UG.hdi,q,x0*q,y0*q,x1*q,y1*q,0);UG.hdx.putImageData(UG.hdi,0,0,x0*q,y0*q,(x1-x0)*q,(y1-y0)*q)}}}}
// the HD band (3x), painted a few rows per frame the first time it is needed
function ugHDJob(){const q=UG.hdq;if(!UG.hd){UG.hd=mkCv(WW*q,UGH*q);UG.hdx=cx2d(UG.hd);UG.hdi=UG.hdx.createImageData(WW*q,UGH*q);UG.hdY=0}
 const H=UGH*q,y1=Math.min(H,UG.hdY+36);ugPaint(UG.hdi,q,0,UG.hdY,WW*q,y1,0);UG.hdx.putImageData(UG.hdi,0,0,0,UG.hdY,WW*q,y1-UG.hdY);UG.hdY=y1;if(UG.hdY>=H)UG.hdOK=1}
// (renderWorld, world space) the band, the shaft under the mound, the egg room, dig marks, acid, glowing fungus, drips, lights
function ugDrawGround(cx,cy,dt){const u=G.ug;if(!u||!u.on)return;if(cy+VY1<UGY-8||cy+VY0>UGY+UGH+8)return;ugSync();ugArtEnsure();ugArtFlush();
 const sm=ctx.imageSmoothingEnabled,hq=ZM.hd&&UG.hdOK?UG.hdq:1,img=hq>1?UG.hd:UG.cv;
 const x0=Math.max(0,Math.floor(cx+VX0)),x1=Math.min(WW,Math.ceil(cx+VX1)),y0=Math.max(UGY,Math.floor(cy+VY0)),y1=Math.min(UGY+UGH,Math.ceil(cy+VY1));
 if(x1>x0&&y1>y0){ctx.imageSmoothingEnabled=hq>1&&ZM.k%hq!==0;ctx.drawImage(img,x0*hq,(y0-UGY)*hq,(x1-x0)*hq,(y1-y0)*hq,x0-cx,y0-cy,x1-x0,y1-y0)}
 ctx.imageSmoothingEnabled=sm;if(ZM.hd&&!UG.hdOK)ugHDJob();
 const vt=fogView(),own=vt!==1,t=NOW,U=ugHall();
 // the shaft up to the great mound: a hole in the north face with light falling in
 {const x=U[0]-cx,y=U[1]-8-cy;ctx.fillStyle='#07030b';ctx.beginPath();ctx.ellipse(x,y,5,3.2,0,0,TAU);ctx.fill();ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=.18+.05*Math.sin(t*1.3);ctx.fillStyle='#ffe9b0';ctx.beginPath();ctx.moveTo(x-4,y);ctx.lineTo(x+4,y);ctx.lineTo(x+9,y+18);ctx.lineTo(x-9,y+18);ctx.closePath();ctx.fill();
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';if(RUN&&Math.random()<dt*3)part(U[0]+rr(-4,4),U[1]-6,rr(-3,3),rr(4,9),rr(1,2),'#d8c9a0',1,1,0)}
 if(own&&u.er){const er=u.er,a=((NOW*2)|0)%2;ctx.fillStyle='rgba(255,95,174,.10)';for(let y=er[1];y<=er[3];y++)for(let x=er[0];x<=er[2];x++)if(UG.D[y*UG.cw+x]===1)ctx.fillRect(x*16-cx,UGY+y*16-cy,16,16);
  ctx.fillStyle=a?'#ff8fd0':'#b8337f';const rx=er[0]*16-cx,ry=UGY+er[1]*16-cy,rw=(er[2]-er[0]+1)*16,rh=(er[3]-er[1]+1)*16;for(let i=0;i<rw;i+=4){ctx.fillRect(rx+i,ry,2,1);ctx.fillRect(rx+i,ry+rh-1,2,1)}for(let i=0;i<rh;i+=4){ctx.fillRect(rx,ry+i,1,2);ctx.fillRect(rx+rw-1,ry+i,1,2)}
  if(UG.m==='egg'||SEL.some(e=>e.type==='egg')){ctx.fillStyle='rgba(255,179,220,.35)';for(const s of ugSlots())ctx.fillRect(s[0]-cx-.5,s[1]-cy-.5,1,1)}}
 if(own){const D=UG.drag;if(D&&D.m==='egg'){const a=ugCI(D.x,D.y),b=ugCI(D.x1,D.y1);if(a>=0&&b>=0){const ax=Math.min(a%UG.cw,b%UG.cw),bx=Math.max(a%UG.cw,b%UG.cw),ay=Math.min((a/UG.cw)|0,(b/UG.cw)|0),by=Math.max((a/UG.cw)|0,(b/UG.cw)|0);rectO(ax*16-cx,UGY+ay*16-cy,(Math.min(bx,ax+3)-ax+1)*16,(Math.min(by,ay+3)-ay+1)*16,'#ffe14d')}}
  const bl=((t*3)|0)%2;for(const k in u.mk){const i=+k,m=u.mk[k],x=(i%UG.cw)*16-cx,y=UGY+((i/UG.cw)|0)*16-cy;if(x<VX0-16||x>VX1||y<VY0-16||y>VY1)continue;
   ctx.fillStyle=ugNextTo(i)&&ugDigFromAny(i)?(bl?'#ffe14d':'#ffc23d'):'#8a7a5a';for(let s=0;s<16;s+=4){ctx.fillRect(x+s,y,2,1);ctx.fillRect(x+s,y+15,2,1);ctx.fillRect(x,y+s,1,2);ctx.fillRect(x+15,y+s,1,2)}
   if(m[1]>0){ctx.fillStyle='rgba(7,3,11,.55)';const p=Math.floor(m[1]*14);ctx.fillRect(x+1,y+7,p,2);ctx.fillStyle='#ffe14d';ctx.fillRect(x+1,y+8,p,1)}else{ctx.fillStyle='#ffe14d';ctx.fillRect(x+6,y+6,4,1);ctx.fillRect(x+7,y+7,2,3)}}
  if(UG.m==='dig'){for(let i=0;i<UG.n;i++){if(UG.D[i]===1||u.mk[i]||!ugNextTo(i))continue;const x=(i%UG.cw)*16-cx,y=UGY+((i/UG.cw)|0)*16-cy;if(x<VX0-16||x>VX1||y<VY0-16||y>VY1)continue;
   const w=ugCanDig(i);ctx.fillStyle=!w?'rgba(124,255,79,.16)':'rgba(255,59,74,.10)';ctx.fillRect(x+1,y+1,14,14)}}}
 // acid clouds
 if(u.ac.length){ctx.globalCompositeOperation='lighter';for(const c of u.ac){const x=c[0]-cx,y=c[1]-cy,a=Math.min(1,c[2]/1.2);ctx.globalAlpha=.16*a;ctx.fillStyle='#7cff4f';ctx.beginPath();ctx.ellipse(x,y,UGC.acid.r*(1.05-.1*Math.sin(t*4)),UGC.acid.r*.62,0,0,TAU);ctx.fill();
   if(RUN&&Math.random()<.4)part(c[0]+rr(-18,18),c[1]+rr(-10,10),0,-8,.6,'#7cff4f',1,1,0)}ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
 for(const s of UG.sumps){if(s.dead||s.prog<1)continue;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.08+.04*Math.sin(t*3+s.id);ctx.fillStyle='#7cff4f';ctx.beginPath();ctx.ellipse(s.x-cx,s.y-cy,UGC.sump.r,UGC.sump.r*.6,0,0,TAU);ctx.fill();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
 // glowing fungus and drips
 ctx.globalCompositeOperation='lighter';for(const g of UG.glow){const x=g[0]-cx,y=g[1]-cy;if(x<VX0-6||x>VX1+6||y<VY0-6||y>VY1+6)continue;ctx.globalAlpha=.32+.18*Math.sin(t*1.7+g[0]*.3);const s=glowSpr(g[3]||4,g[2]);const gw=s.lw||s.width,gh=s.lh||s.height;dImg(s,rnd(x-gw/2),rnd(y-gh/2))}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 if(RUN&&UG.drip.length&&Math.random()<dt*7){const d=UG.drip[(Math.random()*UG.drip.length)|0],x=d[0]-cx,y=d[1]-cy;if(x>VX0&&x<VX1&&y>VY0&&y<VY1)part(d[0],d[1]+.5,0,6,rr(.35,.6),'#8fd8ff',1,0,90)}
 // flashlight beams of VERTX troops under ground
 if(!UG.cone)UG.cone=ugConeSpr();ctx.globalCompositeOperation='lighter';
 // (at most 24 beams, the ones nearest the middle of the view: a big raid stays cheap to draw)
 const cn=UG.cn||(UG.cn=[]),mx=(VX0+VX1)/2,my=(VY0+VY1)/2;cn.length=0;
 for(const e of ENTS){if(e.dead||e.t!==1||e.hid||e.d.bld||e.y<UGB||e.fh)continue;const x=e.x-cx,y=e.y-cy;if(x<VX0-60||x>VX1+60||y<VY0-60||y>VY1+60)continue;cn.push(e)}
 if(cn.length>24)cn.sort((a,b)=>dd(a.x-cx,a.y-cy,mx,my)-dd(b.x-cx,b.y-cy,mx,my));const T0=ctx.getTransform?ctx.getTransform():null;
 for(let i=0;i<cn.length&&i<24;i++){const e=cn[i],k=UGLK[e.type]||UGLK.def,a=e.la===undefined?0:e.la,c=Math.cos(a),sn=Math.sin(a),hw=k[1]*Math.tan(k[2]),x=e.x-cx,y=e.y-cy-2;
  ctx.globalAlpha=e.type==='flamer'?.32:.24;
  if(T0){ctx.setTransform(T0.a*c+T0.c*sn,T0.b*c+T0.d*sn,-T0.a*sn+T0.c*c,-T0.b*sn+T0.d*c,T0.a*x+T0.c*y+T0.e,T0.b*x+T0.d*y+T0.f);ctx.drawImage(UG.cone,0,-hw,k[1],hw*2)}
  else{ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.drawImage(UG.cone,0,-hw,k[1],hw*2);ctx.restore()}}
 if(T0)ctx.setTransform(T0.a,T0.b,T0.c,T0.d,T0.e,T0.f);cn.length=0;
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
function ugDigFromAny(i){const cx=i%UG.cw,cy=(i/UG.cw)|0;for(const[ox,oy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=cx+ox,ny=cy+oy;if(nx>=0&&ny>=0&&nx<UG.cw&&ny<UG.ch&&UG.D[ny*UG.cw+nx]===1)return true}return false}
function ugConeSpr(){const w=64,h=64,c=mkCv(w,h),x=c.getContext('2d'),g=x.createLinearGradient(0,0,w,0);g.addColorStop(0,'rgba(255,240,190,.9)');g.addColorStop(1,'rgba(255,240,190,0)');
 x.fillStyle=g;x.beginPath();x.moveTo(0,h/2-2);x.lineTo(w,0);x.lineTo(w,h);x.lineTo(0,h/2+2);x.closePath();x.fill();return c}
// (after the fog) darkness over the band for a VERTX viewer: black where never lit, dim where explored, clear in light
function ugDrawDark(cx,cy){const u=G.ug;if(!u||!u.on||fogView()!==1)return;if(cy+VY1<UGY-8||cy+VY0>UGY+UGH+8)return;if(!UG.dk){UG.dk=mkCv(UG.LW,UG.LH);UG.dkx=UG.dk.getContext('2d');UG.dki=UG.dkx.createImageData(UG.LW,UG.LH);ugDarkImg()}
 const sm=ctx.imageSmoothingEnabled;ctx.imageSmoothingEnabled=true;
 // only the part of the 4 px light grid that is on screen (one cell of margin so the smoothing has neighbours)
 const gx0=clamp(Math.floor((cx+VX0)/4)-1,0,UG.LW),gx1=clamp(Math.ceil((cx+VX1)/4)+1,0,UG.LW),gy0=clamp(Math.floor((cy+VY0-UGY)/4)-1,0,UG.LH),gy1=clamp(Math.ceil((cy+VY1-UGY)/4)+1,0,UG.LH);
 if(gx1>gx0&&gy1>gy0)ctx.drawImage(UG.dk,gx0,gy0,gx1-gx0,gy1-gy0,gx0*4-cx,UGY+gy0*4-cy,(gx1-gx0)*4,(gy1-gy0)*4);ctx.imageSmoothingEnabled=sm;
 ctx.fillStyle='#07030b';ctx.fillRect(-cx-8,UGY-cy-40,WW+16,40);ctx.fillRect(-cx-8,UGY+UGH-cy,WW+16,40)}
function ugDarkImg(){if(!UG.dki)return;const D=UG.dki.data,L=UG.L,W=UG.LW;for(let i=0;i<L.length;i++){const x=(i%W)*4+2,y=UGY+((i/W)|0)*4+2,c=ugCI(x,y),l=L[i];
  let a=l>0?(1-Math.min(1,l*1.35))*.95:c>=0&&UG.X[c]?.86:1;const j=i*4;D[j]=6;D[j+1]=3;D[j+2]=10;D[j+3]=(a*255)|0}UG.dkx.putImageData(UG.dki,0,0)}

// ---------------- art: sprites ----------------
function ugArt(){const A=OUT_A;
 defS('gmound',A,[0,1,2,1].map(f=>ugMoundRows(f,0)));defS('gmound_asc',A,[0,1,2,1].map(f=>ugMoundRows(f,1)));
 defS('hiveling',A,[ugHivRows(0),ugHivRows(1)]);
 defS('nursery',A,[ugNurseryRows(0),ugNurseryRows(1)]);defS('rhall',A,[ugHallRows(0),ugHallRows(1)]);defS('garden',A,[ugGardenRows(0),ugGardenRows(1)]);
 defS('svent',A,[ugVentRows(0),ugVentRows(1)]);defS('vine',A,[ugVineRows(0),ugVineRows(1)]);defS('sump',A,[ugSumpRows(0),ugSumpRows(1)]);
 defS('mgate',A,[ugGateRows(0),ugGateRows(1)]);defS('mgate_o',A,[ugGateRows(2)]);ugHiArt();ugReg();ugHelp()}
// HOW TO PLAY pages and the v4.0 update log lines (added at boot, so 11_screens and 09c_ux stay untouched)
const UGHELP={b:[{t:'THE UNDERHIVE',l:[['gmound','QUEEN LV2: SELECT THE HEART, TAP UNDER (150 BIOMASS, 30 S). THE HEART BECOMES THE GREAT MOUND, THE QUEEN MOVES DOWN AND 3 HIVELINGS LATCH OFF HER.'],
  ['queen3','A SECOND LAYER BELOW THE MAP. WALK INTO THE MOUND TO GO DOWN, OUT OF IT TO COME UP. EGGS AND LARVAE LIVE BELOW. THE BROOD HEALS 50% FASTER THERE, BUT THE EARTH SWALLOWS MOST OF THE SCREAM. VIEW (KEY $bug, PAD LT+RB) SWITCHES.'],
  ['gmound','TO SEND UNITS DOWN OR UP: SELECT THEM, THEN TAP OR RIGHT-CLICK THE MOUND OR ITS MOUTH, OR THE EXIT BELOW. OR TAP DOWN / UP ON THE PANEL (KEY $uggo).'],
  ['burrow','SMALL BROOD (DRONE, SKITTER, SPITTER, BORER) CAN USE ANY BURROW AS A TUNNEL EXIT AFTER A SHORT WAIT.'],
  ['hiveling','HIVELINGS DIG, CARRY EGGS, BUILD AND GUARD THE QUEEN. NO SUPPLY, MAX 5 (+1 PERMANENT UPGRADE, +1 QUEEN LV8). THEY NEVER LEAVE, AND BURST INTO ACID WHEN KILLED. MORE: COCOON A DRONE BELOW (HIVEL, 60).'],
  ['','DIG: TAP OR DRAG EARTH BY THE TUNNELS. DIRT LV2, CLAY LV3, STONE LV5, DEEP STONE LV7. MORE DUG, MORE COST. SPACE IS LIMITED: GROW THE MOUND (SPACE).',UIC.dim]]},
 {t:'UNDERHIVE CHAMBERS',l:[['nursery','NURSERY: +3 LARVA SLOTS. ROYAL HALL: THE QUEEN LAYS 25% FASTER BY IT, AND A NEW QUEEN HATCHES THERE. FUNGUS GARDEN: SLOW BIOMASS.'],
  ['vine','VINE BARRIER: THE BROOD WALKS THROUGH, VERTX MUST CUT IT (FLAMERS BURN IT FAST). SPORE VENT SHOOTS, ACID SUMP BURNS AND SLOWS.'],
  ['egg','EGGRM: DRAG OVER DUG SPACE. EGGS ARE CARRIED THERE IN ROWS AND HATCH 10% FASTER. IDLE BROOD HELPS CARRY.'],
  ['mgate','THE GREAT MOUND GROWS: HP, ARMOR, SPACE AND A GATE. THE GATE IS ALWAYS SEALED: THE BROOD WALKS THROUGH, VERTX MUST BREAK IT. ROYAL GUARD (KEY $guard, PAD LT+LB): GUARD THE QUEEN OR HOLD THE GATE.'],
  ['i_skull','VERTX MUST COME DOWN THROUGH THE MOUND TO KILL THE QUEEN, AND IT IS DARK FOR THEM. THE MOUND FEEDS THE UNDERHIVE: WHILE IT IS DOWN, VENTS AND SUMPS SLEEP AND HEALING IS NORMAL. IT REGROWS ONLY WHILE THE QUEEN STANDS UNDER IT.']]}],
 h:[{t:'THE UNDERHIVE',l:[['gmound','A QUEEN OF LEVEL 2 CAN DIG AN UNDERHIVE: THE HEART BECOMES A GREAT MOUND AND SHE HIDES BELOW.'],
  ['marine','BREAK THE GATE FIRST. THEN SELECT TROOPS AND TAP THE MOUTH OF THE MOUND TO GO DOWN, OR THE EXIT BELOW TO COME UP. TAPPING THE MOUND ITSELF ATTACKS IT. DOWN / UP ON THE PANEL (KEY $uggo) DOES THE SAME. VIEW (KEY $vug) SHOWS THE UNDERHIVE ONCE YOU FOUND THE WAY.'],
  ['flamer','IT IS DARK BELOW: TROOPS SEE ONLY WHAT THEIR LIGHTS SHOW. FLAMERS AND ARC TROOPERS LIGHT MORE AND BURN VINE BARRIERS FAST.'],
  ['i_skull','NO ORBITAL STRIKES BELOW. KILL THE MOUND FIRST: VENTS AND SUMPS SLEEP WHILE IT IS DOWN. DYING HIVELINGS BURST INTO ACID. HER SCREAM IS SHORTER BELOW BUT STILL HITS A CROWD: SEND A FEW FIRST.']]}]};
function ugHelp(){if(UG.hlp)return;UG.hlp=1;
 if(typeof HELPS!=='undefined'){const add=(nm,pg,after)=>{const S=HELPS.find(o=>o.nm===nm);if(!S||S.p.some(p=>p.t===pg[0].t&&p.l===pg[0].l))return;let i=S.p.findIndex(p=>p.t===after);i=i<0?S.p.length:i+1;S.p.splice(i,0,...pg)};
  add('XENOBROOD',UGHELP.b,'ASCENSION');add('VERTX',UGHELP.h,'')}
}
// the great mound: a tall dome of hive matter over the heart, bone ribs, glowing veins and the dark mouth of the shaft
function ugMoundRows(fr,asc){const P=new Painter(34,30);
 P.ell(17,24.5,16.4,5.6,['v','V','z','Z'],.6,5);
 P.ell(17,16,12.8,12,['n','e','V','z'],.55,11);
 P.ell(17,13,9.5,9,['v','V','z','Z'],.45,19);
 for(const k of[-11,-7,7,11]){P.line(17+k,24,17+k*.8,9+Math.abs(k)*.3,'B');P.px(17+k*.8,8+Math.abs(k)*.3,'w')}
 for(let i=0;i<7;i++){const a=Math.PI*(1.05+i*.13),x=17+Math.cos(a)*8.5,y=14+Math.sin(a)*7.5;P.px(x,y,(i+fr)%3?'h':'H')}
 const r=3.4+fr*.6;P.ell(17,11,r,r*.9,['M','h','H',asc?'y':'W'],0);P.px(16,10,'W');
 if(asc)for(const c of[[-5,4],[-2,1],[2,1],[5,4],[0,0]]){P.line(17+c[0]*.6,6,17+c[0],c[1],'B');P.px(17+c[0],c[1],fr%2?'A':'a')}
 P.ell(17,24,4.2,2.6,['K','K','o','o'],0);P.px(15,23,'d');P.px(19,23,'d');
 for(let i=0;i<8;i++)P.px(3+i*4,25+(i%2),i%2?'a':'Z');
 return P.rows()}
function ugHivRows(fr){return fr?['...pP.','h.mpPq','MmaMmb','.m.m..']:['...pP.','h.mpPq','MmaMmb','m.m...']}
function ugNurseryRows(fr){const P=new Painter(17,13);P.ell(8.5,9,8,3.6,['v','V','z','Z'],.5,2);
 for(const s of[[5,7,3.6],[11.5,7,3.4],[8.5,4.5,3.4]]){P.ell(s[0],s[1],s[2],s[2]*.85,['m','M','h','H'],.3,s[0]*3+fr)}
 P.px(5,6,'W');P.px(11,6,'W');P.px(8,3,'W');P.px(6,8,fr?'a':'A');P.px(12,8,fr?'A':'a');P.px(9,5,'a');return P.rows()}
function ugHallRows(fr){const P=new Painter(23,17);P.ell(11.5,12.5,11,4.2,['v','V','z','Z'],.5,4);P.ell(11.5,10.5,8,4,['m','M','M','h'],.35,8);
 for(const k of[-8,-4,0,4,8]){P.line(11.5+k,11,11.5+k*1.15,4+Math.abs(k)*.35,'B');P.px(11.5+k*1.15,3+Math.abs(k)*.35,k===0?'y':'w')}
 P.ell(11.5,9.5,3,2,['h','H','y','W'],0);P.px(11,1,fr?'y':'f');P.px(10,8,'W');for(let i=0;i<5;i++)P.px(3+i*4,14+(i%2),'Z');return P.rows()}
function ugGardenRows(fr){const P=new Painter(15,11);P.ell(7.5,8,7,2.8,['n','e','g','G'],.5,3);
 for(const s of[[3,6,2.2],[7.5,4.5,2.8],[12,6,2.1],[5.5,8,1.6],[10,8.2,1.5]]){P.line(s[0],s[1]+1,s[0],s[1]+2.5,'B');P.ell(s[0],s[1],s[2],s[2]*.7,['g','G','a','A'],.2,s[0]+fr)}
 P.px(7,3,fr?'A':'C');P.px(3,5,'C');P.px(12,5,fr?'C':'A');return P.rows()}
function ugVentRows(fr){const P=new Painter(10,13);P.ell(5,10.5,4.6,2.2,['v','V','z','Z'],.5,2);P.ell(5,7,3.4,4.6,['v','z','Z','M'],.35,6);
 P.ell(5,3.2,2.4,1.4,['K','g','a',fr?'A':'a'],0);P.px(2,6,'B');P.px(8,6,'B');P.px(5,1,fr?'a':'A');return P.rows()}
function ugVineRows(fr){const P=new Painter(16,14);P.ell(8,11.5,7.5,2.4,['n','e','g','g'],.6,1);
 for(let k=0;k<5;k++){const x0=1+k*3.5,s=k%2?1:-1;P.line(x0,12,x0+s*3,2+(k%3),'g');P.line(x0+.5,12,x0+s*3+.5,3+(k%3),'G')}
 P.line(1,6,15,8,'g');P.line(1,9,15,5,'G');for(const t of[[3,5],[7,4],[11,6],[13,9],[5,9],[9,8]])P.px(t[0],t[1],'r');
 P.px(6,3,fr?'a':'A');P.px(12,4,fr?'A':'a');P.px(4,7,'h');return P.rows()}
function ugSumpRows(fr){const P=new Painter(11,7);P.ell(5.5,4,5.2,2.8,['e','E','b','B'],.4,2);P.ell(5.5,4,4,1.9,['g','G','a','A'],.2,4+fr*3);P.px(3+fr,3,'A');P.px(7-fr,4,'W');return P.rows()}
function ugGateRows(st){const P=new Painter(13,9);P.ell(6.5,5.5,6.2,3.4,['v','V','z','Z'],.4,3);
 if(st===2){P.ell(6.5,5.5,3.6,2,['K','K','o','o'],0);P.px(3,4,'B');P.px(10,4,'B');return P.rows()}
 for(let k=0;k<6;k++){const a=k/6*TAU+(st?.15:0);P.line(6.5+Math.cos(a)*5.2,5.5+Math.sin(a)*2.8,6.5+Math.cos(a)*.8,5.5+Math.sin(a)*.5,k%2?'B':'b')}
 P.px(6,5,'o');P.px(7,5,'o');P.px(2,3,st?'h':'M');P.px(11,3,st?'M':'h');return P.rows()}
// ---------------- HI-BIT art (01c_hi): the underhive sprites painted at the screen's own resolution ----------------
// Light from the upper left, hue-shifted ramps (hpRamp), ordered dither between tones, emissive acid and veins, a dark
// outline only against the background. W = world-unit helpers (sprite rows sit 1 px in from the outline border).
function ugHN(x,y,s){let h=(x*374761393+y*668265263+(s|0)*1442695041)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296}
function ugHL(nx,ny){const nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny));return clamp(.18-.42*nx-.48*ny+.55*nz,0,1)}
function ugHR(R,l,x,y){const f=clamp(l||0,0,1)*(R.length-1),i=Math.floor(f);return R[Math.min(R.length-1,i+(hpDith(x,y)<f-i?1:0))]}
function ugHW(P){const u=P.q,o=1;return{u:u,
 ell:(cx,cy,rx,ry,c,a)=>P.ell((cx+o)*u,(cy+o)*u,Math.max(.7,rx*u),Math.max(.7,ry*u),c,a),
 blob:(cx,cy,rx,ry,R,tex,sd)=>P.ell((cx+o)*u,(cy+o)*u,rx*u,ry*u,(x,y,nx,ny)=>{let l=ugHL(nx,ny);if(tex)l+=(ugHN(x/Math.max(1,u*.6)|0,y/Math.max(1,u*.6)|0,sd)-.5)*tex;return ugHR(R,l,x,y)}),
 ln:(x0,y0,x1,y1,w,c)=>{const r=w*u/2;if(r<.9||typeof c!=='function'&&r<1.2){P.line((x0+o)*u,(y0+o)*u,(x1+o)*u,(y1+o)*u,typeof c==='function'?c(0,0,0,0):c);if(r<.9)return}
  const n=Math.max(2,Math.ceil(Math.hypot(x1-x0,y1-y0)*u/Math.max(1,r*.7)));for(let i=0;i<=n;i++){const t=i/n;P.ell((x0+(x1-x0)*t+o)*u,(y0+(y1-y0)*t+o)*u,r,r,c)}},
 px:(x,y,c,a)=>P.px((x+o)*u,(y+o)*u,c,a),
 glow:(x,y,r,c,a)=>P.glow((x+o)*u,(y+o)*u,r*u,c,a)}}
const ugHB=(R,b)=>(x,y,nx,ny)=>ugHR(R,b-.45*nx-.35*ny,x,y);
// the great mound and the hiveling are painted with the brood (01d_hi_brood.js: hbGMound, hbHiv)
// nursery: three membrane pods on a flesh bed, a curled larva glowing in each
function ugHiNursery(P,fr){const W=ugHW(P),Rp=hpRamp('#b8337f',7),Rg=hpRamp('#7cff4f',5);
 W.blob(8.5,9.2,8,3.5,hpRamp('#561a57',6),.35,5);W.ln(5,9.6,8.5,7.2,.35,'#ff5fae');W.ln(11.5,9.6,8.5,7.2,.35,'#ff5fae');
 [[5,7,3.6],[11.5,7,3.4],[8.5,4.5,3.4]].forEach((s,k)=>{const r=s[2],ph=(k+fr)&1;
  W.blob(s[0],s[1],r,r*.86,Rp,.12,9+k);W.ell(s[0]+.2,s[1]+.3,r*.55,r*.42,(x,y,nx,ny)=>ugHR(Rg,.3+.5*ugHL(nx,ny),x,y),ph?.7:.55);
  W.ln(s[0]+.6,s[1]+.1,s[0]-.1,s[1]+.6,.35,'#1f5e2e');W.glow(s[0]+.2,s[1]+.3,r*.9,'#7cff4f',ph?.35:.22);
  W.ln(s[0]-r*.6,s[1]-r*.25,s[0]-r*.2,s[1]-r*.68,.5,'#ffe6f4');W.px(s[0]-r*.55,s[1]-r*.55,'#ffffff')});
 P.outline()}
// royal hall: a flesh dais under arching bone ribs, the glowing royal egg on it
function ugHiHall(P,fr){const W=ugHW(P),Rn=hpRamp('#d8c9a0',6);
 W.blob(11.5,12.6,11,4.1,hpRamp('#561a57',6),.35,21);
 for(const k of[-8,-4,0,4,8]){const x0=11.5+k,x1=11.5+k*1.15,y1=4+Math.abs(k)*.35,mx=(x0+x1)/2+k*.06;W.ln(x0,11,mx,7.5,1.15,ugHB(Rn,.45));W.ln(mx,7.5,x1,y1,.9,ugHB(Rn,.55));W.ell(x1,y1-.5,.75,.75,k===0?'#ffe14d':ugHB(Rn,.75));W.px(x1-.3,y1-.9,'#ffffff')}
 W.blob(11.5,10.8,8,3.8,hpRamp('#9a2a72',7),.18,22);for(let i=0;i<4;i++)W.ln(5+i*4,12.4,6+i*4,10.6,.35,'#6b1f5e');
 W.glow(11.5,9.3,4.6,'#ffe14d',fr?.45:.32);W.blob(11.5,9.4,3,2.1,hpRamp('#ffb3dc',6),0,23);W.ell(11.5,9.7,1.6,.95,'#ffe14d',.6);W.px(10.4,8.5,'#ffffff');
 W.px(11,1,fr?'#ffe14d':'#ffc23d');W.glow(11,1.2,1.3,'#ffe14d',.4);for(let i=0;i<5;i++)W.ell(3+i*4,14+(i%2),.55,.4,'#a8408f');
 P.outline()}
// fungus garden: glowing caps on pale stems in dark loam, spores drifting up
function ugHiGarden(P,fr){const W=ugHW(P),Rc=hpRamp('#2fa83f',7),Rs=hpRamp('#d8c9a0',5);
 W.blob(7.5,8.1,7,2.7,hpRamp('#463452',6),.45,31);
 [[3,6,2.2],[7.5,4.5,2.8],[12,6,2.1],[5.5,8,1.6],[10,8.2,1.5]].forEach((s,k)=>{const x=s[0],y=s[1],r=s[2];
  W.ln(x,y+.4,x+(k&1?.3:-.2),y+2.6,Math.max(.6,r*.42),ugHB(Rs,.55));
  W.ell(x,y,r,r*.68,(X,Y,nx,ny)=>ny>.55?ugHR(Rc,.12,X,Y):ugHR(Rc,ugHL(nx,ny*1.3),X,Y));
  for(let j=0;j<3;j++){const a=ugHN(k,j,5)*TAU;W.px(x+Math.cos(a)*r*.5,y-r*.2+Math.sin(a)*r*.22,'#d4ff9a')}
  W.glow(x,y,r*1.4,'#7cff4f',(k+fr)&1?.28:.16)});
 for(let j=0;j<4;j++)W.px(2+j*3.5,1.2+((j+fr)%3),j&1?'#d4ff9a':'#7cff4f');
 P.outline()}
// spore vent: a ribbed chimney with a glowing acid throat, puffing
function ugHiVent(P,fr){const W=ugHW(P);
 W.blob(5,10.6,4.6,2.1,hpRamp('#561a57',7),.35,41);W.blob(5,7,3.4,4.6,hpRamp('#7a2a72',7),.25,42);
 for(let k=0;k<3;k++){const y=5+k*2;W.ln(2.1,y,7.9,y+.4,.35,'#3a0d3c');W.ln(2.3,y-.45,4.2,y-.3,.3,'#a8408f')}
 W.ell(5,3.2,2.4,1.4,'#12061a');W.ell(5,3.3,1.7,.9,(x,y,nx,ny)=>ugHR(hpRamp('#7cff4f',5),.3+.6*(1-Math.hypot(nx,ny)),x,y));W.glow(5,3,3.2,'#7cff4f',fr?.6:.4);
 if(fr){W.ell(5,1.2,1.2,.8,'#d4ff9a',.55);W.px(4,.3,'#d4ff9a')}else W.ell(5.4,1.6,.8,.6,'#7cff4f',.45);
 W.px(2,6,'#d8c9a0');W.px(8,6,'#d8c9a0');
 P.outline()}
// vine barrier: a tangle of thick vines with red thorns and acid buds
function ugHiVine(P,fr){const W=ugHW(P),Rg=hpRamp('#2fa83f',7),Rd=hpRamp('#1f5e2e',6);
 W.blob(8,11.6,7.5,2.3,hpRamp('#463452',6),.4,51);
 for(let k=0;k<5;k++){const x0=1+k*3.5,s=k&1?1:-1,x1=x0+s*3,y1=2+(k%3),mx=(x0+x1)/2+s*.8,my=(12+y1)/2;W.ln(x0,12,mx,my,1.2,ugHB(Rd,.5));W.ln(mx,my,x1,y1,.9,ugHB(Rg,.5))}
 W.ln(1,6,15,8,.9,ugHB(Rg,.5));W.ln(1,9,15,5,.9,ugHB(Rd,.6));
 for(const t of[[3,5],[7,4],[11,6],[13,9],[5,9],[9,8],[2,7.5],[14,6.5]]){W.ln(t[0],t[1],t[0]+.6,t[1]-.9,.4,'#a33a10');W.px(t[0]+.6,t[1]-.9,'#ff7a1a')}
 for(const b of[[6,3],[12,4],[4,7]]){W.ell(b[0],b[1],.7,.6,(x,y,nx,ny)=>ugHR(hpRamp('#7cff4f',5),.4+.5*ugHL(nx,ny),x,y));W.glow(b[0],b[1],1.6,'#7cff4f',fr?.45:.3)}
 P.outline()}
// acid sump: a rim of hive matter round a pool of rippling acid, bubbles rising
function ugHiSump(P,fr){const W=ugHW(P),u=P.q,Ra=hpRamp('#7cff4f',7);
 W.blob(5.5,4,5.2,2.8,hpRamp('#463452',6),.4,61);
 W.ell(5.5,4.1,4.1,1.95,(x,y,nx,ny)=>ugHR(Ra,.35-.35*ny+Math.sin(x/u*2.2+fr*2.4+y/u*1.3)*.12,x,y));W.glow(5.5,4,4.5,'#7cff4f',.35);
 for(const b of fr?[[3.8,3.6],[7,4.4]]:[[4.6,4.4],[6.6,3.5]]){W.ell(b[0],b[1],.55,.45,'#d4ff9a');W.px(b[0]-.2,b[1]-.25,'#ffffff')}
 W.ln(2.2,3.3,4.5,2.4,.3,'#d4ff9a');
 P.outline()}
// mound gate: a bone iris in a ring of hive matter (st 0/1 closed, turning; 2 open)
function ugHiGate(P,st){const W=ugHW(P),Rn=hpRamp('#d8c9a0',6);
 W.blob(6.5,5.5,6.2,3.4,hpRamp('#561a57',6),.35,71);
 if(st===2){W.ell(6.5,5.5,3.8,2.1,'#12061a');W.ell(6.5,5.8,3.2,1.6,(x,y,nx,ny)=>hpMix('#000000','#2a1140',Math.max(0,-ny)*.5));W.glow(6.5,6,2.4,'#ff5fae',.15);W.px(3,4,'#d8c9a0');W.px(10,4,'#d8c9a0');P.outline();return}
 for(let k=0;k<6;k++){const a=k/6*TAU+(st?.15:0);W.ln(6.5+Math.cos(a)*5.1,5.5+Math.sin(a)*2.75,6.5+Math.cos(a+.5)*.6,5.5+Math.sin(a+.5)*.35,1.1,ugHB(Rn,k&1?.65:.45))}
 W.ell(6.5,5.5,.8,.5,'#12061a');W.glow(6.5,5.5,1.2,'#ff5fae',st?.4:.25);W.px(2,3,st?'#ffb3dc':'#b8337f');W.px(11,3,st?'#b8337f':'#ffb3dc');
 P.outline()}
function ugHiArt(){if(typeof defHi!=='function')return;
 defHi('nursery',ugHiNursery,2);defHi('rhall',ugHiHall,2);defHi('garden',ugHiGarden,2);defHi('svent',ugHiVent,2);defHi('vine',ugHiVine,2);defHi('sump',ugHiSump,2);
 defHi('mgate',(P,fr)=>ugHiGate(P,fr&1),2);defHi('mgate_o',P=>ugHiGate(P,2),1)}
// BRU hooks: hivelings, and egg carrying for the other brood that may help
BRU.hiveling=ugHiv;
for(const k in UGCARRY){const f=BRU[k];BRU[k]=function(e,dt){if(e.ec&&ugCarry(e,dt))return true;return f?f(e,dt):false}}
