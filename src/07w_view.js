// ===================== 07w_view.js: WORLD VIEW (design 2.13) =====================
// From the universe map: VIEW (the main button on one of your worlds, key V or Enter, controller X or A on the button)
// opens a read-only look at that world. It is built from a COPY of the world's saved base (cmpRestore of p.base with
// the levels in base.x, then the tier and the Dreadcrown through frontMatchInit) on the world's own planet look, in a
// throwaway G (G.bot=2: no fog, no saves, no toasts; G.wv=1) while MODE is 'view'. Nothing simulates (update()
// only runs in MODE 'game'), but G.t runs, so the art is alive: units mill around their base, turrets sweep, the creep
// sparkles, searchlights turn. A world with no base snapshot shows what the planner (frontAutoBuild) would build for its
// progress minutes, marked PROJECTED. BACK (Escape, controller B) puts G, MODE, SCR, the camera, the zoom and the
// controller focus back as they were. Nothing here calls uniSave or cmpGo, and the universe (CMP.u) is only read.
// Enemy worlds: the INTEL card (CMPSCR.wvintel): tier, minutes and what you saw there the last time you fought on it:
// p.wi, written at the end of each campaign battle (cmpOnBattleEnd hook) from the fog: the enemy structures you remember
// standing (FOG.gh, the same memory the battle map shows) and the enemy units your side sighted (G.wvS, sampled every
// second by wvSeeTick from update()). Only what that side saw, never the enemy's base snapshot.
// Hooks: 12_main.js tick (wvFrame) and update (wvSeeTick); 09_ui.js onDown/onMove/onUp/onWheel/onKey (wvDown, wpend,
// wvTap, wvWheel, wvKey); 09b_pad.js padTick (wvPad); 07u_campaign.js cmpScrMap (the VIEW button), cmpPlanetPanel
// (wvPanel: the INTEL tag) and cmpOnBattleEnd (wvIntelEnd).
const WV={prev:null,pi:-1,hold:0,proj:0,tab:0,hide:0,sel:null,msg:'',msgT:0,info:null,ms:0,n:0,o:null,ipi:-1,ifk:'',desc:null};
const WVTABS=['BASE','ARMY','WORLD','THREAT'];
// 'view' (one of your worlds), 'intel' (an enemy world) or '' (a free world)
function wvCan(i){const u=CMP.u,p=u&&u.planets[i];if(!p)return'';const s=cmpSideOf(p);return s<0?'':s===u.side?'view':'intel'}
// the universe map is on screen, on your turn (or before the first battle), with no launch being picked
function wvMapOk(){const u=CMP.u;return!!(u&&MODE==='title'&&SCR==='sysmap'&&!UI.conf&&u.st==='map'&&(u.turn===u.side||u.turn<0)&&CMP.mode!=='src')}
function wvGo(i){const k=wvCan(i);return k==='view'?wvOpen(i):k==='intel'?wvIntelOpen(i):false}

// ---------------- open / build / close ----------------
function wvOpen(i){wvReg();const u=CMP.u;if(!u||MODE!=='title'||wvCan(i)!=='view')return false;
 if(G&&G.cmp&&G.cmp.uid===u.id&&!G.over&&!G.bot&&!G.pre)return false;// a live battle of this universe is never replaced
 const t0=performance.now();
 WV.prev={G:G,MODE:MODE,SCR:SCR,fk:PAD.fk,cx:CAM.x,cy:CAM.y,zk:ZM.k,zz:ZM.z,zw:ZM.want,zh:ZM.hd,sy:UI.sy,sk:UI.sk,smax:UI.smax};
 WV.pi=i;WV.hold=u.side;WV.tab=0;WV.hide=0;WV.sel=null;WV.msg='';WV.msgT=0;
 try{wvBuild(i)}catch(err){console.error(err);wvClose(1);cmpMsg('THE VIEW FAILED');return false}
 MODE='view';SCR='wview';PAD.fk='';UI.press=null;PT.mode='';PT.id=null;CAM.vx=CAM.vy=0;UX.za=0;UX.hold=0;
 wvLay();wvHome();WV.ms=Math.round(performance.now()-t0);WV.n++;sfx('ui');return true}
function wvBuild(i){const u=CMP.u,p=u.planets[i],hold=u.side,tier=cmpTierOf(p),tmin=cmpTmin(p),home=u.dc[hold]===i?1:0;
 const base=p.base&&p.base.s===hold&&Array.isArray(p.base.b)?JSON.parse(JSON.stringify(p.base)):null,pm=base&&base.x?clamp(Math.round(+base.x.pm||0),0,tmin):0;
 const pk=JSON.parse(JSON.stringify(u.perks||{})),R0=Math.random;WV.proj=base?0:1;
 // a fixed dice for the copy: the same world looks the same every time you view it
 Math.random=mulberry32((((p.seed>>>0)^Math.imul(tmin+1,2654435761)^((base?base.b.length+1:0)*7919))>>>0)||1);
 try{
  terPre({look:p.look});newG(u.diff,p.seed,MAPSZ[p.size]||MAPSZ.big);
  G.size=MAPSZ[p.size]?p.size:'big';G.slot=u.slot;G.perks={0:Object.assign({},pk[0]||{}),1:Object.assign({},pk[1]||{})};G.bot=2;G.wv=1;G.kind='view';
  if(hold){G.mode='human';G.pt=1}
  else{const hx=MAP.hx,hy=MAP.hy,h=spawn('heart',hx,hy);h.cr=h.d.creep;G.heart=h;G.queen=spawn('queen',hx,hy+17);
   for(let k=0;k<3;k++){const a=-1+k*1.1,d=spawn('drone',hx+Math.cos(a)*16,hy+Math.sin(a)*14);d.st='gather';d.node=nearestNode(d.x,d.y)}
   for(let k=0;k<2;k++){const r=spawn('royal',hx+(k?14:-14),hy+27);r.gx=r.x;r.gy=r.y}}
  creepMark(0,0,WW,WH);creepFlush();rebuildBlockS();G.sup=supUsed();
  brInit();vxInit();G.cmp=null;G.rf=null;G.rfq=[];G.rfh=[];
  if(hold){G.vxOn=1;G.vxT=0;G.vxHold=0}// VERTX holds the world: it is already on the planet
  const N={pi:i,pnm:p.nm,hold:hold,att:1-hold,tier:tier,tmin:base?pm:0,home:home,mode:'battle',inv:'drop',elite:{0:false,1:false},ms:u.ms|0,base:base,perks:pk};
  if(base){typeof frontPreBase==='function'&&frontPreBase(N);cmpRestore(hold,base)}// the underhive comes back inside cmpRestore
  if(typeof frontMatchInit==='function')frontMatchInit(N);else{creepMark(0,0,WW,WH);creepFlush();rebuildBlockS();G.sup=supUsed()}// tier, ascension, the Dreadcrown
  if(!base&&tmin>0&&typeof frontAutoBuild==='function')frontAutoBuild(hold,frBudget(hold,tmin,0),FRRES);
  if(G.fr){G.fr.tmin=tmin;G.fr.msg=[]}
  if(hold)vxHQ();
 }finally{Math.random=R0}
 for(const e of SEL)e.sel=0;SEL.length=0;UI.info=null;UI.place='';UI.menu='';UI.rally=0;UI.strike=0;UI.toasts.length=0;UI.banner=null;
 for(const f of FT)f.t=0;for(const g of PING)g.t=0;fxReset();G.t=0;
 WV.o=wvFacts(u,i,{tier:tier,tmin:tmin,pm:pm,home:home,base:!!base})}
// BACK: everything as it was on the universe map (the view world is dropped)
function wvClose(fail){const P=WV.prev;if(!P&&MODE!=='view')return false;WV.prev=null;
 for(const e of SEL)e.sel=0;SEL.length=0;UI.info=null;WV.sel=null;WV.o=null;UI.press=null;PT.mode='';PT.id=null;
 ENTS.length=0;DRAW.length=0;
 if(P){G=P.G;MODE=P.MODE;SCR=P.SCR;CAM.x=P.cx;CAM.y=P.cy;ZM.k=P.zk;ZM.z=P.zz;ZM.want=P.zw;ZM.hd=P.zh;UI.sy=P.sy;UI.sk=P.sk;UI.smax=P.smax;PAD.fk=P.fk||''}
 else{MODE='title';SCR='sysmap';PAD.fk=''}
 CAM.vx=CAM.vy=0;UX.za=0;UX.hold=0;UX.live=0;UX.pin=0;UI.wclr=0;layout();if(!fail)sfx('ui2');return true}

// ---------------- what the panel shows (worked out once per visit) ----------------
function wvFacts(u,i,o){const p=u.planets[i],me=u.side,foe=1-me,b={},un={};
 for(const e of ENTS){if(e.dead||e.gone||e.sp||e.t!==me)continue;const m=e.d.bld?b:un;m[e.type]=(m[e.type]|0)+1}
 const srt=m=>Object.keys(m).filter(t=>DEF[t]).sort((x,y)=>m[y]-m[x]||(DEF[x].nm<DEF[y].nm?-1:1)).map(t=>[t,m[t]]);
 const R={nm:p.nm,side:me,tier:o.tier,tmin:o.tmin,tm:p.tm|0,gm:p.gm|0,pm:o.pm,base:o.base,home:o.home,size:(p.size+' '+p.look).toUpperCase(),cq:p.cq?1:0,b:srt(b),u:srt(un),lv:[],th:[],thH:[]};
 // the Dreadcrown and its special unit
 const dci=u.dc[me];R.dc=dci>=0?(dci===i?'HERE':u.planets[dci].nm):u.dcl&&u.dcl[me]?'LOST':'';
 if(o.home){const st=typeof eliteState==='function'?eliteState()[me]:null;R.sp=me?(st&&st.cmd?'THE COMMANDER':'THE COMMAND CITADEL'):'THE EMPRESS';R.spOk=st?st.alive:0}
 // levels (from base.x, or what the planner reached)
 if(me===0){R.lv.push(['QUEEN LEVEL '+G.lv,UIC.tx]);R.lv.push([['chitin','claws','acid'].map(k=>UPG[k].nm+' '+ROMAN[G.up[k]|0]).join('  '),UIC.dim]);
  const mu=[];for(const k in G.mut)if(G.mut[k]&&MUTS[k]){const m=MUTS[k].find(q=>q.id===G.mut[k]);if(m)mu.push(m.nm)}
  R.lv.push([mu.length?'MUTATIONS: '+mu.join(', '):'NO MUTATIONS YET',mu.length?'#d4ff9a':UIC.dk]);if(G.brHA)R.lv.push(['THE HIVE HAS ASCENDED',UIC.mg])}
 else{const hs=G.h;R.lv.push(['SHIP LEVEL '+ROMAN[hs.tech|0],UIC.tx]);R.lv.push([['wpn','arm','med'].map(k=>HARM[k].nm+' '+ROMAN[hs.arm[k]|0]).join('  '),UIC.dim])}
 // threats: the enemy worlds that could strike it on their next turn (the same rules the AI turn uses)
 const fw=cmpOwnList(u,foe);for(const j of fw){const q=u.planets[j],t=cmpTierOf(q);R.th.push({j:j,nm:q.nm,t:t,m:cmpTmin(q),pw:cmpPow(u,j),dc:u.dc[foe]===j?1:0,n:CMETN[t]||2})}
 R.th.sort((a,c)=>c.pw-a.pw);
 if(foe===0)R.thH.push([fw.length?'BROOD METEORS CAN COME FROM ANY BROOD WORLD. THE STRONGEST SENDS MORE:':'NO BROOD WORLD LEFT: NO METEORS CAN COME.',fw.length?UIC.wa:UIC.ac]);
 else R.thH.push([u.ms>0?'VERTX STRIKES FROM ORBIT: '+u.ms+(u.ms===1?' MOTHERSHIP':' MOTHERSHIPS')+' LEFT, ANY WORLD IN REACH.':'NO MOTHERSHIPS LEFT: VERTX CANNOT ATTACK.',u.ms>0?UIC.wa:UIC.ac]);
 const inv=u.pend&&u.pend.inv;if(inv&&inv.pi===i)R.thH.unshift(['UNDER ATTACK NOW: DEFEND IT FROM THE MAP',UIC.dn]);
 R.next=u.turn===me?'THE ENEMY MOVES AFTER YOUR TURN':u.turn<0?'THE FIRST BATTLE DECIDES WHO MOVES FIRST':CSIDE[foe]+' MOVES NEXT';
 return R}

// ---------------- layout (the map is what the panels leave free) ----------------
function wvLay(){const land=L.land,top=L.top,bh=Math.min(L.btnH,26),l=SAFE.l,r=SAFE.r,sb=SAFE.b,o={land:land,top:top,bh:bh};
 o.tb=top+bh+2;// the top bar ends here
 if(land){o.pw=clamp(Math.round(W*.34),150,210);o.px=W-o.pw-r-2;o.py=top;o.ph=H-top-sb-2;o.mx1=WV.hide?W:o.px-3;o.my1=H}
 else{const nl=clamp(Math.floor((H-o.tb)*.3/8),6,12);o.pw=W-4-l-r;o.px=2+l;o.ph=bh-4+6+nl*8+4;o.py=H-sb-2-o.ph;o.mx1=W;o.my1=WV.hide?H:o.py-2}
 o.tbh=bh-4;o.cx=o.px+4;o.cy=o.py+o.tbh+5;o.cw=o.pw-8;o.ch=o.py+o.ph-3-o.cy;
 L.viewT=o.tb;L.viewB=o.my1;L.viewR=o.mx1;WV.lay=o;return o}
function wvInMap(x,y){const o=WV.lay||wvLay();return x>=0&&x<o.mx1&&y>=o.tb&&y<o.my1&&!(!WV.hide&&x>=o.px&&y>=o.py&&x<o.px+o.pw&&y<o.py+o.ph)}
// the camera starts on the heart of the base (the hive heart, the main command post, else the middle of what stands)
function wvHome(){let c=null;if(WV.hold===0&&G.heart&&!G.heart.dead)c=G.heart;else if(WV.hold===1)c=vxHQ()||ENTS.find(e=>!e.dead&&e.t===1&&e.type==='citadel')||null;
 if(!c){let x=0,y=0,n=0;for(const e of ENTS)if(!e.dead&&!e.sp&&e.t===WV.hold&&e.y<=WH){x+=e.x;y+=e.y;n++}c=n?{x:x/n,y:y/n}:{x:MAP.hx,y:MAP.hy}}
 centerOn(c.x,c.y-6)}

// ---------------- the living world (called from tick before renderWorld) ----------------
function wvFrame(dt){if(!G||!G.wv){wvClose(1);return}
 wvLay();G.t+=dt;if(WV.msgT>0)WV.msgT-=dt;
 const sp=180*dt/ZM.z;let k=0;if(KEYS.ArrowLeft||KEYS.KeyA){CAM.x-=sp;k=1}if(KEYS.ArrowRight||KEYS.KeyD){CAM.x+=sp;k=1}if(KEYS.ArrowUp||KEYS.KeyW){CAM.y-=sp;k=1}if(KEYS.ArrowDown||KEYS.KeyS){CAM.y+=sp;k=1}if(k)clampCam();
 const e=WV.sel;if(e&&(e.dead||e.gone)){WV.sel=null;UI.info=null}else if(e){UI.info=e;UI.infoT=30}
 wvMill(Math.min(dt,.1));
 if(typeof HDC!=='undefined'&&HDC.done&&HDC.dirty&&typeof uxCreepStep==='function')uxCreepStep()}
// units wander a little around where they stand, pausing now and then; turrets sweep their guns
const WVSTILL={egg:1,larva:1,cocoon:1,ucocoon:1,dropship:1,mother:1,aegis:1};
function wvMill(dt){const t=G.t;
 for(const e of ENTS){if(e.dead||e.gone||e.sp)continue;
  if(e.d.bld){if(e.type==='turret'&&e.prog>=1){const g=e.wvG||(e.wvG={x:e.x,y:e.y,z:0,r:2,dead:0,hp:1,mhp:1,t:1-e.t,d:{},type:'',id:-1}),a=(e.id*1.7)+Math.sin(t*.45+e.id)*2.2;g.x=e.x+Math.cos(a)*30;g.y=e.y+Math.sin(a)*30;e.tgt=g}continue}
  if(e.hid||WVSTILL[e.type])continue;
  let s=e.wvA;if(!s){const r=e.type==='queen'||e.type==='empress'?8:e.type==='royal'?12:e.d.fly?22:18;s=e.wvA={ax:e.x,ay:e.y,tx:e.x,ty:e.y,w:Math.random()*3,r:r,sp:e.d.fly?9:e.type==='queen'?5:6+Math.random()*4}}
  if(s.w>0){s.w-=dt;e.vx=e.vy=0;if(s.w<=0)wvPick(e,s);continue}
  const dx=s.tx-e.x,dy=s.ty-e.y,d=Math.hypot(dx,dy);if(d<1){s.w=1.5+Math.random()*3.5;e.vx=e.vy=0;continue}
  const st=Math.min(d,s.sp*dt),nx=e.x+dx/d*st,ny=e.y+dy/d*st;
  if(!e.d.fly&&blockedAt(nx,ny,e.t)){s.w=.5+Math.random();e.vx=e.vy=0;continue}
  e.x=nx;e.y=ny;e.vx=dx/d*s.sp;e.vy=dy/d*s.sp;if(Math.abs(dx)>.5)e.face=dx<0?-1:1}}
function wvPick(e,s){for(let k=0;k<6;k++){const a=Math.random()*TAU,d=4+Math.random()*s.r,x=s.ax+Math.cos(a)*d,y=s.ay+Math.sin(a)*d*.7;
  if(x<6||x>WW-6||y<6||(s.ay<=WH)!==(y<=WH-6))continue;// stays in its own layer (surface or underhive)
  if(!e.d.fly&&(blockedAt(x,y,e.t)||inPool(x,y)))continue;s.tx=x;s.ty=y;return}s.w=1+Math.random()*2}

// ---------------- the overlay (SCRS.wview, drawn by drawOverlay) ----------------
function wvScr(dt){if(MODE!=='view'||!G||!G.wv||!WV.o)return;UI.mTrack=0;const o=WV.lay||wvLay(),F=WV.o,T=CTIER[F.tier]||CTIER.g,dc=!!F.home,l=SAFE.l;
 // the world frame: the tier colour (the Dreadcrown purple on a home world)
 const fc=dc?CDC:F.tier==='b'?'#8a7aa8':T.c;ctx.globalAlpha=.75;rectO(0,o.tb,o.mx1,o.my1-o.tb,fc);if(dc)rectO(1,o.tb+1,o.mx1-2,o.my1-o.tb-2,CDC2);ctx.globalAlpha=1;
 if(WV.proj){const s='PROJECTED',bx=4+l,by=o.my1-12-(o.land?SAFE.b:0);ctx.fillStyle='rgba(8,3,13,.75)';ctx.fillRect(bx-2,by-2,tw(s)+4,9);txt(s,bx,by,((NOW*1.5)|0)%2?UIC.wa:'#ffe7a8')}
 if(WV.msgT>0&&WV.msg){const w=tw(WV.msg)+8,cx=o.mx1>>1;ctx.fillStyle='rgba(8,3,13,.85)';ctx.fillRect(cx-(w>>1),o.tb+4,w,10);txt(WV.msg,cx,o.tb+6,UIC.wa,1,1)}
 if(UI.pad){const x=o.mx1>>1,y=(o.tb+o.my1)>>1;ctx.fillStyle=UIC.sh;ctx.fillRect(x-6,y-1,13,3);ctx.fillRect(x-1,y-6,3,13);ctx.fillStyle='#fff1cc';ctx.fillRect(x-5,y,4,1);ctx.fillRect(x+2,y,4,1);ctx.fillRect(x,y-5,1,4);ctx.fillRect(x,y+2,1,4)}
 // the top bar: BACK, the world, its tier, HIDE / INFO
 const tx1=o.land&&!WV.hide?o.px-2:W;ctx.fillStyle='rgba(8,3,13,.86)';ctx.fillRect(0,0,tx1,o.tb-1);ctx.fillStyle=dc?CDC:UIC.bd;ctx.fillRect(0,o.tb-1,tx1,1);
 const bw=40,hw=34;button(2+l,o.top,bw,o.bh,'BACK','wvback',0,0);
 const hx=tx1-(o.land&&!WV.hide?2:2+SAFE.r)-hw;button(hx,o.top,hw,o.bh,WV.hide?'INFO':'HIDE','wvhide',0,WV.hide?4:0);
 let nx=2+l+bw+5;const nw=hx-4-nx;if(dc){cmpSkull(nx,o.top+2,CDC2,1);nx+=10}
 let nm=F.nm;while(nm.length>3&&tw(nm)>nw-(dc?10:0))nm=nm.slice(0,-1);txt(nm,nx,o.top+3,CCOL2[F.side],1,0,UIC.sh);
 const cy2=o.top+Math.max(11,o.bh-11);let cx=2+l+bw+5;const lab=(o.land||nw>=100?'LEVEL ':'')+T.nm;if(tw(lab)+6<=nw){cmpChip(cx,cy2,lab,F.tier,0);cx+=tw(lab)+10}
 const sub=WV.proj?'PROJECTED':dc?'DREADCROWN':F.base?'SAVED BASE':'';if(sub&&cx+tw(sub)<=hx-4)txt(sub,cx,cy2+2,WV.proj?UIC.wa:dc?CDC2:UIC.dim);
 if(WV.hide)return;
 // the panel: tabs (+ UNDER/SURFACE when the world has an underhive), then the tab or the picked unit
 panel(o.px,o.py,o.pw,o.ph,dc?'rgba(22,6,38,.93)':'rgba(14,7,24,.92)',dc?CDC:UIC.bd2);
 const ug=typeof ugOn==='function'&&ugOn(),nt=WVTABS.length+(ug?1:0),tw0=Math.floor((o.pw-4-(nt-1)*2)/nt);
 for(let k=0;k<WVTABS.length;k++)button(o.px+2+k*(tw0+2),o.py+2,tw0,o.tbh,WVTABS[k],'wvtab',k,WV.tab===k&&!WV.sel?4:0);
 if(ug){const v=typeof ugIsView==='function'&&ugIsView();button(o.px+2+WVTABS.length*(tw0+2),o.py+2,o.pw-4-WVTABS.length*(tw0+2),o.tbh,v?'SURFACE':'UNDER','wvug',0,v?4:0)}
 ctx.save();ctx.beginPath();ctx.rect(o.cx-1,o.cy-1,o.cw+2,o.ch+2);ctx.clip();
 try{if(WV.sel)wvCard(o,WV.sel);else[wvTabBase,wvTabArmy,wvTabWorld,wvTabThreat][WV.tab](o,F)}finally{ctx.restore()}}
// a sprite shrunk into a sz x sz box (top-left x,y)
function wvIcon(t,x,y,sz){const s=SPR[(DEF[t]&&DEF[t].spr)||t]||SPR[t];if(!s||!s.f||!s.f[0])return;const k=Math.min(1,sz/s.w,sz/s.h),w=Math.max(1,Math.round(s.w*k)),h=Math.max(1,Math.round(s.h*k));
 ctx.drawImage(s.f[0],Math.round(x+(sz-w)/2),Math.round(y+(sz-h)/2),w,h)}
// a wrapped paragraph; returns the next y
function wvPara(s,x,y,w,c,y1){for(const ln of wrap(s,w)){if(y1!==undefined&&y+5>y1)return y;txt(ln,x,y,c||UIC.tx);y+=7}return y+1}
// counts by type, in as many columns as fit
function wvGrid(list,x,y,w,y1,ic){const cols=Math.max(1,Math.floor((w+4)/84)),cw=Math.floor((w-(cols-1)*4)/cols);let k=0;
 for(;k<list.length;k++){const c=k%cols,r=(k/cols)|0,yy=y+r*11;if(yy+9>y1)break;const t=list[k][0],n=list[k][1],xx=x+c*(cw+4);
  if(ic!==false)wvIcon(t,xx,yy,9);let nm=DEF[t].nm;const nwid=cw-12-tw('X'+n)-3;while(nm.length>3&&tw(nm)>nwid)nm=nm.slice(0,-1);
  txt(nm,xx+12,yy+2,UIC.dim);txt('X'+n,xx+cw,yy+2,UIC.tx,1,2)}
 if(k<list.length){const yy=y+Math.ceil(k/cols)*11;txt('+'+(list.length-k)+' MORE TYPES',x,Math.min(yy,y1-6),UIC.dk)}
 return y+Math.ceil(Math.min(k,list.length)/cols)*11}
function wvTabBase(o,F){const x=o.cx,w=o.cw,y1=o.cy+o.ch;let y=o.cy+1;let n=0;for(const b of F.b)n+=b[1];
 txt((F.side?'STRUCTURES ':'HIVE BUILDINGS ')+n,x,y,CCOL2[F.side]);y+=9;
 if(!F.b.length){y=wvPara('NOTHING STANDS HERE YET.',x,y,w,UIC.dk,y1);return}y=wvGrid(F.b,x,y,w,y1)+2;
 if(y+6<y1)wvPara(F.base?'AS YOU LEFT IT AFTER YOUR LAST BATTLE HERE.':'PROJECTED: WHAT THE PLANNER WOULD BUILD FOR '+F.tmin+' MIN.',x,y,w,F.base?UIC.dk:UIC.wa,y1)}
function wvTabArmy(o,F){const x=o.cx,w=o.cw,y1=o.cy+o.ch;let y=o.cy+1;let n=0;for(const b of F.u)n+=b[1];
 txt((F.side?'TROOPS ':'BROOD ')+n,x,y,CCOL2[F.side]);y+=9;
 if(!F.u.length){wvPara('NO UNITS HERE.',x,y,w,UIC.dk,y1);return}y=wvGrid(F.u,x,y,w,y1)+2;
 if(y+6<y1)wvPara('TAP ANY UNIT OR BUILDING TO READ ABOUT IT.',x,y,w,UIC.dk,y1)}
function wvTabWorld(o,F){const x=o.cx,w=o.cw,y1=o.cy+o.ch;let y=o.cy+1;const T=CTIER[F.tier]||CTIER.g;
 const cw=cmpChip(x,y,'LEVEL '+T.nm,F.tier,0);txt(F.size,x+cw+5,y+2,UIC.dim);y+=12;
 y=wvPara('PROGRESS '+F.tmin+' MIN ('+T.nm+' '+F.tm+' + GROWN '+F.gm+')',x,y,w,F.tmin?UIC.wa:UIC.dim,y1);
 y=wvPara('GROWS +'+CHOLD+' MIN EACH TIME YOU HOLD, AND BY THE SETTLE TIME WHEN THE ENEMY CLAIMS A WORLD.',x,y,w,UIC.dim,y1);
 if(F.base&&F.tmin>F.pm)y=wvPara('BANKED '+(F.tmin-F.pm)+' MIN: YOU SPEND IT IN FORTIFY WHEN THE ENEMY LANDS.',x,y,w,'#d4ff9a',y1);
 if(!F.base)y=wvPara('NEVER FOUGHT ON: PROJECTED FROM ITS MINUTES.',x,y,w,UIC.wa,y1);
 if(F.dc==='HERE')y=wvPara('DREADCROWN: YOUR HOME. '+F.sp+(F.spOk?' RULES HERE.':' IS GONE.'),x,y,w,CDC2,y1);
 else if(F.dc==='LOST')y=wvPara('YOUR DREADCROWN IS LOST FOR GOOD.',x,y,w,UIC.dk,y1);
 else if(F.dc)y=wvPara('YOUR DREADCROWN IS '+F.dc+'.',x,y,w,UIC.dim,y1);
 else y=wvPara('NO DREADCROWN YET: YOUR FIRST BLACK WORLD BECOMES IT.',x,y,w,UIC.dk,y1);
 y+=1;for(const l of F.lv)y=wvPara(l[0],x,y,w,l[1],y1)}
function wvTabThreat(o,F){const x=o.cx,w=o.cw,y1=o.cy+o.ch;let y=o.cy+1;
 for(const l of F.thH)y=wvPara(l[0],x,y,w,l[1],y1);y+=1;
 if(F.side===0&&F.th.length&&y+6<=y1){txt('VERTX WORLDS:',x,y,UIC.dim);y+=8}
 const foe=1-F.side;let k=0;
 for(;k<F.th.length;k++){const q=F.th[k];if(y+9>y1)break;let nx=x;if(q.dc){cmpSkull(nx,y+1,CDC2,1);nx+=9}
  const ch='THREAT '+(CTIER[q.t]||CTIER.g).nm,cw=tw(ch)+6,rt=foe===0?q.n+' METEORS':q.m+' MIN',rx=x+w-tw(rt);let nm=q.nm;
  while(nm.length>3&&tw(nm)>rx-cw-8-nx)nm=nm.slice(0,-1);txt(nm,nx,y+2,k===0&&foe===0?UIC.tx:UIC.dim);cmpChip(rx-4-cw,y,ch,q.t,0);txt(rt,x+w,y+2,foe===0?UIC.wa:UIC.dim,1,2);y+=11}
 if(k<F.th.length&&y+6<=y1){txt('+'+(F.th.length-k)+' MORE',x,y,UIC.dk);y+=8}
 if(!F.th.length&&y+6<=y1){txt(foe?'VERTX HOLDS NO WORLD YET':'THE BROOD HOLDS NO WORLD',x,y,foe?UIC.dim:UIC.ac);y+=8}
 if(y+6<=y1)wvPara(F.next+'.',x,y+2,w,UIC.dk,y1)}
// the picked unit or building
function wvCard(o,e){const x=o.cx,w=o.cw,y1=o.cy+o.ch;let y=o.cy+1;
 button(x+w-16,y-1,16,12,'X','wvx',0,0);wvIcon(e.d.spr||e.type,x,y,14);
 txt(nameOf(e),x+18,y+1,e.t===0?'#ff8fd0':'#9ad7ec');const kind=(e.d.bld?'STRUCTURE':e.d.fly?'FLYER':'UNIT')+((e.lvl|0)>1?' MK '+ROMAN[e.lvl|0]:'')+(e.elite||e.elD?' - ELITE':'')+(e.y>WH?' - UNDERHIVE':'');
 txt(kind,x+18,y+8,UIC.dim);y+=17;
 if(e.mhp>0){const f=clamp(e.hp/e.mhp,0,1),bw=Math.min(80,w-60);ctx.fillStyle=UIC.sh;ctx.fillRect(x,y,bw+2,4);ctx.fillStyle=f>.5?'#7cff4f':f>.25?UIC.wa:UIC.dn;ctx.fillRect(x+1,y+1,Math.round(bw*f),2);
  txt(Math.ceil(e.hp)+'/'+Math.round(e.mhp)+' HP'+((e.ar|0)?'  ARMOR '+(e.ar|0):''),x+bw+6,y-1,UIC.tx);y+=8}
 const st=[];if(e.d.dmg)st.push('DAMAGE '+Math.round(e.d.dmg));if(e.d.rng)st.push('RANGE '+Math.round(e.d.rng));if(e.d.sup)st.push('SUPPLY '+e.d.sup);if(st.length){txt(st.join('  '),x,y,UIC.dim);y+=8}
 let d=wvDesc(e.type);const nm=e.d.nm+': ';if(d.indexOf(nm)===0)d=d.slice(nm.length);if(d)wvPara(d,x,y+1,w,UIC.tx,y1)}
// a line about each type: WVD where HOW TO PLAY has none that fits, else the glossary or caste line that starts with its
// name, else the VERTX role line
const WVD={heart:'HIVE HEART: THE CORE OF THE HIVE. IT GROWS THE CREEP. LOSE IT AND THE QUEEN AT THE SAME TIME AND THE WORLD FALLS.',
 queen:'QUEEN: LAYS THE EGGS AND LEADS THE HIVE. IF SHE DIES, A NEW QUEEN HATCHES AT THE HEART 75 SECONDS LATER.',
 empress:'BROOD EMPRESS: RULES THE DREADCROWN INSTEAD OF THE QUEEN. HUGE, AND HER DOMINION TURNS NEARBY TROOPS FOR A WHILE.',
 drone:'DRONE: GATHERS GLOWING FUNGUS FOR BIOMASS AND GROWS THE HIVE BUILDINGS.',egg:'EGG: HATCHES INTO A LARVA. NO SUPPLY.',
 larva:'LARVA: MORPHS INTO A DRONE OR A FIGHTING CASTE.',cocoon:'COCOON: A LARVA MORPHING INTO ITS CASTE.',ucocoon:'ULTRA COCOON: THE ULTRA BROOD GROWS INSIDE.',
 dropship:'DROPSHIP: BRINGS TROOPS DOWN FROM THE MOTHERSHIP.',probe:'SCOUT PROBE: A SMALL FLYING EYE.',
 fence:'FENCE: A WALL AGAINST THE BROOD. ONLY BORERS TUNNEL UNDER IT.',gate:'GATE: A DOOR IN THE FENCE FOR VERTX TROOPS.',
 commander:'COMMANDER: LEADS VERTX FROM THE COMMAND CITADEL. WHEN IT FALLS HE WALKS OUT, A SMALL OFFICER WITH A PISTOL.',
 blister:'HIVE BLISTER: AN OVERGROWN ROCK OR TREE. FREE SKITTERS BURST OUT WHEN IT DIES.'};
function wvDesc(t){if(!WV.desc){const D=WV.desc=Object.assign({},WVD);
  try{for(const S of HELPS)for(const pg of S.p)for(const it of pg.l){const ic=(it[0]||'').split('|');for(const k of ic){const d=DEF[k];if(!d||D[k])continue;const s=it[1]||'',nm=d.nm;
     if(s.indexOf(nm)===0&&(s[nm.length]===':'||s[nm.length]===' '&&s[nm.length+1]==='('))D[k]=s}}}catch(err){}
  if(typeof HROLE!=='undefined')for(const k in HROLE)if(!D[k]&&HROLE[k]&&HROLE[k][1])D[k]=HROLE[k][1]}
 return WV.desc[t]||''}

// ---------------- input ----------------
// onDown in MODE 'view': buttons first, then a press on the map (a tap inspects, a drag pans, two fingers pinch)
function wvDown(ev,p){if(MODE!=='view')return false;
 if(PTRS.size===2&&(PT.mode==='wpend'||PT.mode==='pan')){PT.mode='pan2';uxPinchStart();return true}
 if(PTRS.size>1)return true;
 PT.id=ev.pointerId;PT.sx=PT.x=PT.lx=p[0];PT.sy=PT.y=PT.ly=p[1];PT.t0=performance.now();PT.lt=PT.t0;PT.moved=0;PT.vx=PT.vy=0;PT.sc0=0;
 const b=hitBtn(p[0],p[1]);if(b){PT.mode='btn';UI.press={act:b.act,arg:b.arg,inside:true,t0:PT.t0,long:false,lp:!!(b.fl&8),x:b.x,y:b.y,w:b.w,h:b.h};return true}
 if(wvInMap(p[0],p[1])){PT.mode='wpend';CAM.vx=CAM.vy=0}else PT.mode='none';return true}
// a tap on the map: inspect what is there (or let go of the last one)
function wvTap(sx,sy){if(MODE!=='view'||!wvInMap(sx,sy))return;const e=pickAt(s2wx(sx),s2wy(sy));
 if(e&&!e.sp){WV.sel=e;UI.info=e;UI.infoT=30;if(WV.hide)WV.hide=0;sfx('ui')}else if(WV.sel){WV.sel=null;UI.info=null;sfx('ui2')}}
function wvWheel(ev,p){if(MODE!=='view')return false;if(ev.ctrlKey){uxWheelPinch(ev.deltaY,p[0],p[1]);return true}
 if(Math.abs(ev.deltaY)>=40&&!ev.deltaX){UI.wAcc=(UI.wAcc||0)+ev.deltaY;if(Math.abs(UI.wAcc)>=40){zoomStep(UI.wAcc<0?1:-1,p[0],p[1]);UI.wAcc=0}return true}
 const z=ZM.z;CAM.x+=ev.deltaX*.5/z;CAM.y+=ev.deltaY*.5/z;clampCam();return true}
const WVPAN={ArrowLeft:1,ArrowRight:1,ArrowUp:1,ArrowDown:1,KeyW:1,KeyA:1,KeyS:1,KeyD:1};
// keys: on the universe map V (or Enter on your own world) opens the view / the intel; in the view see the help page
function wvKey(c){wvReg();
 if(MODE==='title'){if(UI.conf)return false;
  if(SCR==='wvintel'){if(c==='Escape'||c==='Backspace'||c==='KeyV'||c==='Enter'||c==='Space'){wvIntelClose();return true}return false}
  if(!wvMapOk()||CMP.mode!=='')return false;const k=wvCan(CMP.sel);
  if(c==='KeyV'&&k){wvGo(CMP.sel);return true}
  if((c==='Enter'||c==='Space')&&k==='view'){wvOpen(CMP.sel);return true}
  return false}
 if(MODE!=='view')return false;
 if(c==='Escape'||c==='Backspace'||c==='KeyV'||c==='KeyB'){wvClose();return true}
 if(c==='Equal'||c==='NumpadAdd'){zoomStep(1);return true}if(c==='Minus'||c==='NumpadSubtract'){zoomStep(-1);return true}if(c==='Digit0'||c==='Numpad0'){zoomReset();return true}
 if(c==='Tab'||c==='KeyE'){doAct('wvtab',(WV.tab+1)%WVTABS.length);return true}if(c==='Digit1'||c==='Digit2'||c==='Digit3'||c==='Digit4'){doAct('wvtab',+c.slice(5)-1);return true}
 if(c==='KeyH'){doAct('wvhide');return true}
 if(c==='KeyU'||c==='KeyI'){doAct('wvug');return true}
 if(c==='Enter'||c==='Space'){const o=WV.lay||wvLay();wvTap(o.mx1/2,(o.tb+o.my1)/2);return true}
 if(c==='KeyX'){doAct('wvx');return true}
 return!!WVPAN[c]}
// the controller: in the view the left stick pans, the right stick / LB / RB zoom, A inspects at the cross (or presses the
// focused button), X the next tab, Y the underhive, B / START / SELECT back. On the universe map X opens view / intel.
function wvPad(dt,now,prev,lx,ly,ry){wvReg();const hit=i=>now[i]&&!prev[i];
 if(MODE==='title'){if(SCR==='sysmap'&&hit(2)&&wvMapOk()&&CMP.mode===''&&wvCan(CMP.sel)){wvGo(CMP.sel);return true}return false}
 if(MODE!=='view'||UI.conf)return false;
 if(lx||ly){const sp=240*dt/ZM.z;CAM.x+=lx*Math.abs(lx)*sp;CAM.y+=ly*Math.abs(ly)*sp;clampCam()}
 if(ry)uxZoomBy(Math.exp(-ry*Math.abs(ry)*dt*1.6));
 const dp=now[12]?[0,-1]:now[13]?[0,1]:now[14]?[-1,0]:now[15]?[1,0]:null;
 if(dp){PAD.rep-=dt;if(PAD.rep<=0){PAD.rep=PAD.st?.13:.38;PAD.st=1;padMove(dp)}}else{PAD.rep=0;PAD.st=0}
 const fb=PAD.fk?padBtn(PAD.fk):null;if(PAD.fk&&!fb)PAD.fk='';
 if(hit(0)){if(fb)doAct(fb.act,fb.arg,false);else{const c=padCur();wvTap(c[0],c[1])}}
 if(hit(1)||hit(8)||hit(9)){wvClose();return true}
 if(hit(2))doAct('wvtab',(WV.tab+1)%WVTABS.length);if(hit(3))doAct('wvug');
 if(hit(4))zoomStep(-1);if(hit(5))zoomStep(1);if(hit(10))zoomReset();
 return true}

// ---------------- the INTEL card (an enemy world, no map) ----------------
function wvIntelOpen(i){if(MODE!=='title'||SCR!=='sysmap'||wvCan(i)!=='intel')return false;WV.ipi=i;WV.ifk=PAD.fk;SCR='wvintel';PAD.fk='';sfx('ui');return true}
function wvIntelClose(){if(SCR!=='wvintel')return false;SCR='sysmap';PAD.fk=WV.ifk||'';WV.ifk='';sfx('ui2');return true}
function wvScrIntel(dt){const u=CMP.u,i=WV.ipi,p=u&&u.planets[i];if(!p||wvCan(i)!=='intel'){SCR='sysmap';return}
 cmpBg();const me=u.side,foe=1-me,t=cmpTierOf(p),T=CTIER[t]||CTIER.g,dc=u.dc[foe]===i;
 const w=Math.min(W-12-SAFE.l-SAFE.r,L.land?300:240),x=((W-w)>>1)+((SAFE.l-SAFE.r)>>1),iw=w-12;let y=L.top+6;
 y=hTitle('INTEL',y,CCOL2[foe]);
 // measure, then draw (the card is as tall as what it says)
 const rows=[];const P=(s,c)=>{for(const ln of wrap(s,iw))rows.push({s:ln,c:c})},D=wvIntel(i);
 if(D.wi){P('WHAT YOU SAW IN YOUR LAST BATTLE HERE (TURN '+D.tn+'):',UIC.tx);rows.push({h:'STRUCTURES STILL STANDING',l:D.b});rows.push({h:'UNITS YOU SIGHTED',l:D.u});
  P('IT MAY HAVE GROWN SINCE: THE ENEMY BUILDS FOR ITS PROGRESS MINUTES WHEN YOU ATTACK.',UIC.dk)}
 else{P('NO INTEL: YOU NEVER FOUGHT ON THIS WORLD.',UIC.wa);P('ATTACK IT TO SEE WHAT IS THERE. YOU ONLY EVER LEARN WHAT YOUR SIDE SEES.',UIC.dim)}
 const cols=Math.max(1,Math.floor((iw+4)/84));let ch=39;for(const r of rows)ch+=r.h?11+Math.max(1,Math.ceil(r.l.length/cols))*11+2:7;
 panel(x,y,w,ch,dc?'rgba(34,8,58,.92)':'rgba(16,8,28,.9)',dc?CDC:CCOL[foe]);
 cmpPlanet(x+16,y+16,10,p,NOW,dc);let nx=x+32;if(dc){cmpSkull(nx,y+5,CDC2,1);nx+=10}txt(p.nm,nx,y+6,CCOL2[foe],1,0,UIC.sh);
 txt(CSIDE[foe]+(dc?' DREADCROWN':' WORLD')+' - '+(p.size+' '+p.look).toUpperCase(),x+32,y+15,UIC.dim);
 const cw=cmpChip(x+32,y+23,'THREAT '+T.nm,t,0),m=cmpTmin(p);txt('PROGRESS '+m+' MIN',x+32+cw+5,y+25,m?UIC.wa:UIC.dim);
 let yy=y+36;for(const r of rows){if(r.h){yy+=2;txt(r.h,x+6,yy,CCOL2[foe]);yy+=9;if(!r.l.length){txt('NONE SEEN',x+6,yy+2,UIC.dk);yy+=11}else yy=wvGrid(r.l,x+6,yy,iw,1e9);yy+=2}else{txt(r.s,x+6,yy,r.c);yy+=7}}
 y+=ch+6;const by=Math.max(y,H-SAFE.b-bH()-8);button(mX(),by,mW(),bH(),'BACK','wvback',0,0,'TO THE UNIVERSE MAP',UIC.dim)}
// what the card may show about enemy world i: only the player's own record (p.wi), never the world's base snapshot
function wvIntel(i){const u=CMP.u,p=u&&u.planets[i];if(!p)return{wi:0,b:[],u:[],tn:0};const wi=p.wi&&p.wi.s===u.side?p.wi:null,t=cmpTierOf(p);
 return{wi:wi?1:0,tn:wi?wi.tn|0:0,b:wi?wvSortC(wi.b):[],u:wi?wvSortC(wi.u):[],tier:t,m:cmpTmin(p),dc:u.dc[1-u.side]===i?1:0}}
function wvSortC(m){m=m||{};return Object.keys(m).filter(t=>DEF[t]&&m[t]>0).sort((a,b)=>m[b]-m[a]).map(t=>[t,m[t]|0])}
// cmpPlanetPanel hook, on your turn: the whole world panel opens VIEW (your world) or INTEL (an enemy world); an enemy
// world shows the INTEL tag where its size and look are (the card shows those). True when the tag took that corner.
function wvPanel(x,y,w,h,i){wvReg();if(!wvMapOk()||CMP.mode!==''||i!==CMP.sel)return false;const k=wvCan(i);if(!k)return false;
 button(x,y,w,h,'',k==='view'?'wvview':'wvintel',0,256);if(k!=='intel')return false;
 const s='INTEL',bw=tw(s)+10;button(x+w-bw-3,y+2,bw,9,s,'wvintel',0,0);return true}

// ---------------- what the player saw: sampled in battle, kept on the world at the end ----------------
// update() hook: every second (campaign battles only) the enemy units the player's side sees right now are noted by id
function wvSeeTick(dt){if(!G.cmp||G.bot||G.pre||G.over)return;G.wvT=(G.wvT||0)-dt;if(G.wvT>0)return;G.wvT=1;
 const me=G.pt,S=G.wvS||(G.wvS={});let n=Object.keys(S).length;if(n>=400)return;
 for(const e of ENTS){if(e.dead||e.gone||e.t!==1-me||e.d.bld||e.sp||e.hid||S[e.id])continue;if(!fogVisE(me,e))continue;S[e.id]=e.type;if(++n>=400)break}}
// cmpOnBattleEnd hook: p.wi = {s: the player's side, tn: turn, bn: battle, b: enemy structures remembered standing, u: enemy units sighted}
function wvIntelEnd(u,p){try{const me=u.side,foe=1-me,b={},un={};
  if(fogView()===me){fogReady();for(const g of FOG.gh.values())if(g&&g.k&&DEF[g.k]&&DEF[g.k].t===foe)b[g.k]=(b[g.k]|0)+1}
  const S=G.wvS||{};for(const id in S){const t=S[id];if(DEF[t])un[t]=(un[t]|0)+1}
  p.wi={s:me,tn:u.tn|0,bn:u.bn|0,b:b,u:un}}catch(err){console.error(err)}}

// ---------------- registration ----------------
// (lazy: ACTS and SCRS are declared in 09_ui.js, after this file; called once the script has run and from every hook)
let WVREG=0;
function wvReg(){if(WVREG)return;try{if(typeof ACTS==='undefined'||typeof SCRS==='undefined'||typeof CMPSCR==='undefined')return}catch(err){return}WVREG=1;
 SCRS.wview=wvScr;CMPSCR.wvintel=wvScrIntel;
 ACTS.wvview=()=>{if(wvMapOk())wvOpen(CMP.sel)};
 ACTS.wvintel=()=>{if(wvMapOk())wvIntelOpen(CMP.sel)};
 ACTS.wvback=()=>{if(MODE==='view')wvClose();else wvIntelClose()};
 ACTS.wvtab=a=>{if(MODE!=='view')return false;WV.tab=clamp(a|0,0,WVTABS.length-1);WV.sel=null;UI.info=null;if(WV.hide)WV.hide=0;sfx('ui')};
 ACTS.wvhide=()=>{if(MODE!=='view')return false;WV.hide=WV.hide?0:1;wvLay();clampCam();sfx('ui')};
 ACTS.wvx=()=>{if(MODE!=='view')return false;WV.sel=null;UI.info=null;sfx('ui2')};
 ACTS.wvug=()=>{if(MODE!=='view')return false;if(typeof ugOn!=='function'||!ugOn()){WV.msg='NO UNDERHIVE ON THIS WORLD';WV.msgT=2;sfx('err');return}if(typeof ugToggleView==='function')ugToggleView()};
 // controller B (doAct('back')) on our screens
 const pb=ACTS.back;ACTS.back=(a,l,t2)=>{if(MODE==='view'){wvClose();return}if(MODE==='title'&&SCR==='wvintel'){wvIntelClose();return}return pb?pb(a,l,t2):false};}
setTimeout(wvReg,0);
