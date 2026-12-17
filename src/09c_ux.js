// ===================== UX: UPDATE LOG + SMOOTH ZOOM =====================
// ---------- update log ----------
// Newest first. Pixel-font text only: UPPERCASE A-Z 0-9 and . , : ! ? - + / % ( ) " < > = # * _ [ ] ^ { } | ~ ;
// (no apostrophes). The panel wraps long lines and scrolls, so lines can be edited freely.
const UL_VERSION='4.0';
const UL_LOG=[
 {v:'4.0',t:'THE DOMINION UPDATE',c:'#b46cff',l:[
  'A TURN-BASED WAR FOR THE SYSTEM: ON YOUR TURN ATTACK, CLAIM OR HOLD',
  'WORLD TIERS: GREEN, ORANGE, RED AND BLACK WORLDS GIVE THEIR OWNER A HEAD START AND BONUSES',
  'THE DREADCROWN: YOUR FIRST BLACK WORLD BECOMES YOUR HOME',
  'VERTX: THE COMMANDER AND HIS HUGE COMMAND CITADEL',
  'BROOD: THE EMPRESS AND DOMINION, A WAVE THAT TURNS VERTX TROOPS ON THEIR FRIENDS',
  'CLAIM FREE WORLDS WITH A SETTLE TIME, FORTIFY YOUR WORLDS BEFORE THE ENEMY LANDS',
  'VERTX BRING A FLEET OF 3 MOTHERSHIPS. THE BROOD STARTS WITH 3 WORLDS AND INVADES BY METEOR',
  'AN UPGRADE TREE FOR EACH SIDE. VIEW YOUR WORLDS FROM THE UNIVERSE MAP',
  'SELL YOUR STRUCTURES FOR A PART OF THEIR COST',
  'VERTX: A WIDER BUILD RING, COMMAND POST MK II, TURRET MK II AND III. SPORE TOWERS EVOLVE TOO',
  'VERTX DEMOLISH ROCKS AND TREES, DRONES OVERGROW THEM INTO HIVE BLISTERS FULL OF SKITTERS. TREES AND BIOMASS REGROW',
  'LARVAE TAKE NO SUPPLY BUT HAVE THEIR OWN CAP. AUTO-LAY HAS 3 MODES',
  'SMARTER PATHFINDING FOR BOTH SIDES',
  'VERTX: WATCH TOWERS WITH A SEARCHLIGHT, A 6-SEAT JEEP, FORWARD OUTPOSTS',
  'BLISTER SKITTERS TAKE NO SUPPLY BUT WITHER. A GLOSSARY IN HOW TO PLAY',
  'A GUIDED TUTORIAL FOR VERTX, AND HOW TO PLAY SPLIT BY SIDE']},
 {v:'3.0',t:'THE UNIVERSE UPDATE',c:'#4fe3ff',l:[
  'NO MORE WAVES: THE ENEMY PLAYS LIKE A REAL OPPONENT',
  'FOG OF WAR: SCOUT TO SEE. RAIDERS LEAVE SIGHT BEHIND, THE CREEP IS THE HIVE EYES',
  'UNIVERSE CAMPAIGN: CONQUER A RANDOM SYSTEM OF 5-30 WORLDS',
  'PERMANENT UPGRADES, CARRIED UNITS AND FREE REINFORCEMENTS',
  'NEW EXTREME DIFFICULTY: THE ENEMY ALREADY HOLDS 3 WORLDS',
  'BROOD: ROYAL GUARDS, AUTO-LAY, NEW EGG RULES AND THE BORER',
  'ASCEND THE HIVE: SKYREAVER, VOID LANCER AND THE ULTRA BROOD',
  'VERTX: CLEAR GROUND, COMMAND POSTS, FENCES, GATES, ARC TROOPER',
  'VERTX: 3 DROPSHIPS AT ONCE, PICK WHERE THEY LAND, HOLD A TROOP FOR INFO',
  'SPACE BATTLES: AEGIS SHIPS, TURRETS, WARHAWKS AND A BIG ZOOMABLE SKY VIEW',
  'HOLD A UNIT TO ADD IT TO A GROUP OR TAKE IT OUT, AND A HEALTH BAR FOR WHAT YOU SELECT',
  'BIGGER MAPS, SMOOTH PINCH ZOOM AND THIS UPDATE LOG']},
 {v:'2.0',t:'THE INVASION',c:'#ff5fae',l:[
  'PLAY AS THE HUMANS: MOTHERSHIP, DROPSHIPS AND ORBITAL STRIKES',
  'BIGGER MAP AND SMARTER PATHING',
  'ZOOM IN WITH NEW HD ART',
  'TACTICAL PAUSE: GIVE ORDERS WHILE TIME STANDS STILL',
  'SIDEWAYS (LANDSCAPE) LAYOUT',
  'NEW MUSIC + VOLUME SLIDERS',
  'A SLOWER, CALMER PACE',
  'CONTROLLER SUPPORT']},
 {v:'1.0',t:'THE BROOD AWAKENS',c:'#7cff4f',l:[
  'PLAY THE ALIEN QUEEN',
  'EGGS, LARVAE AND CASTES',
  'MUTATIONS AT THE GENE POOL',
  'SURVIVE 20 HUMAN WAVES',
  '3 SAVE SLOTS + AUTOSAVE + EXPORT CODES',
  'PLAYS OFFLINE ON IPHONE']}];
// pg: page shown (0 = newest). auto: opened by itself for a new version. back: the screen to return to.
const UL={pg:0,auto:0,open:0,back:'',chk:0};
// open the update log (title screen or any in-game menu); closing it marks the current version as seen
function ulOpen(auto){if(SCR!=='ulog'){UL.back=SCR;UL.pg=0}UL.auto=auto?1:0;UL.open=1;SCR='ulog';if(!auto)sfx('ui')}
function ulClose(){SCR=UL.back&&UL.back!=='ulog'?UL.back:(MODE==='title'?'main':'');sfx('ui2')}
function ulAct(a,arg){if(a==='ulog')ulOpen(0);else if(a==='ulpg'){UL.pg=clamp(UL.pg+(arg|0),0,UL_LOG.length-1);sfx('ui')}else if(a==='ulclose')ulClose()}
function ulKey(c){if(c==='Escape'||c==='Enter'||c==='Space'||c==='Backspace'){ulClose();return true}
 if(c==='ArrowLeft'||c==='ArrowRight'){ulAct('ulpg',c==='ArrowLeft'?-1:1);return true}
 if(c==='ArrowUp'||c==='ArrowDown'){UI.sy=clamp((UI.sy||0)+(c==='ArrowUp'?-24:24),0,UI.smax||0);return true}return false}
function ulTick(){if(!UL.chk&&MODE==='title'&&SCR==='main'){UL.chk=1;if(OPT.seenV!==UL_VERSION)ulOpen(1)}
 if(UL.open&&SCR!=='ulog'){UL.open=0;if(OPT.seenV!==UL_VERSION){OPT.seenV=UL_VERSION;saveOpts()}}}
// small button on the title screen; yEnd = bottom of the title menu
function ulTitleBtn(yEnd){const bw=tw('UPDATE LOG')+14,bh=L.btnH,fy=H-SAFE.b-(L.btnH>24?20:16);let x=(W-bw)>>1,y=fy-bh-6;
 if(L.land||y<yEnd+6){x=W-SAFE.r-bw-6;y=H-SAFE.b-bh-6}button(x,y,bw,bh,'UPDATE LOG','ulog',0,0)}
function ulDraw(){if(MODE!=='title')dimBg(.9);const n=UL_LOG.length,e=UL_LOG[UL.pg]||UL_LOG[0],w=Math.max(120,Math.min(W-12-SAFE.l-SAFE.r,L.land?300:200)),
 x=((W-w)>>1)+((SAFE.l-SAFE.r)>>1),cx=x+(w>>1),col=e.c||UIC.ac,lw=w-20,rows=[],lh=l=>{let h=5;for(const s of l)h+=wrap(s,lw).length*7+3;return h};
 for(const s of e.l)rows.push(wrap(s,lw));const bh=lh(e.l);let bm=0;for(const o of UL_LOG)bm=Math.max(bm,lh(o.l));
 // centre the stack (logo when there is room, header, longest list, page dots) above the button row; same spot on every page
 const tsc=tw(e.t,2)<=w-4?2:1,ch=9+14+tsc*5+5+bm+14,top=L.top+8,fy=H-SAFE.b-bH()-10,lg=MODE==='title'&&logoCv&&fy-top-ch>logoCv.height+40?logoCv.height+12:0;
 let y=top+Math.max(0,(fy-top-ch-lg)>>1);if(lg)y+=drawLogo(y)+12;
 txt(UL.pg===0?'WHAT IS NEW':'UPDATE LOG',cx,y,UL.pg===0?UIC.mg:UIC.dim,1,1,UIC.sh);y+=9;
 txt('V'+e.v,cx,y,col,2,1,UIC.sh);y+=14;txt(e.t,cx,y,UIC.wa,tsc,1,UIC.sh);y+=tsc*5+5;
 panel(x,y,w,bh,'#140a1f',UIC.bd);ctx.fillStyle=col;ctx.fillRect(x+1,y+1,w-2,1);let by=y+5;
 for(const ls of rows){ctx.fillStyle=col;ctx.fillRect(x+6,by+1,3,3);ctx.fillStyle=UIC.sh;ctx.fillRect(x+7,by+4,3,1);ls.forEach((l,i)=>txt(l,x+13,by+i*7,UIC.tx));by+=ls.length*7+3}
 y+=bh+6;
 // page dots
 if(n>1){const dx=cx-((n*6-2)>>1);for(let i=0;i<n;i++){ctx.fillStyle=i===UL.pg?col:UIC.bd;ctx.fillRect(dx+i*6,y,4,2)}}y+=8;
 y=Math.max(y,H-SAFE.b-bH()-10);const pw=Math.min(44,(w>>2)),mw=w-pw*2-8,nw=UL.pg>0,ol=UL.pg<n-1;
 button(x,y,pw,bH(),'<','ulpg',-1,nw?0:1,nw?'V'+UL_LOG[UL.pg-1].v:'',UIC.dim);
 button(x+pw+4,y,mw,bH(),UL.auto?'GOT IT':'CLOSE','ulclose',0,32);
 button(x+w-pw,y,pw,bH(),'>','ulpg',1,ol?0:1,ol?'V'+UL_LOG[UL.pg+1].v:'',UIC.dim)}

// ---------- smooth zoom ----------
// ZM.k (world-canvas pixels per world pixel) follows the fingers continuously while pinching and eases during
// button / key / wheel / gamepad zooms. Once still it rests on a crisp scale: a whole k for pixel art, while HD art
// (drawn smoothed anyway) keeps any k. The camera keeps sub-pixel precision; the world is drawn on whole world
// pixels (sprites and ground share one grid) and the remainder is shifted in by the canvas transform.
const UX={za:0,zt:0,zd:.18,k0:3,k1:3,ax:0,ay:0,live:0,pin:0,pa:null,pb:null,pd0:1,pk0:3,pwx:0,pwy:0,pcx:0,pcy:0,
 hold:0,hax:0,hay:0,fcv:null,fcx:null,ft:0,fd:.24,mk:-1,pn:-99,pk:1,ptx:0,pty:0,pcx2:0,pcy2:0,sk:1,stx:0,sty:0,scx:0,scy:0,warm:0};
function uxVC(){return[L.viewR/2,(L.viewT+L.viewB)/2]}
// HD art on above z 1.45, off below 1.38 (no flicker when resting near the threshold)
function uxHdFor(z){return OPT.hd&&z>=(ZM.hd?1.38:1.45)?1:0}
// the scale a zoom rests on
function uxCrisp(k){const r=zoomRange();k=clamp(k,r[0],r[1]);return uxHdFor(k/ZM.R)?k:clamp(Math.round(k),r[0],r[1])}
// soft limits while pinching past the zoom range (springs back on release)
function uxRubber(k){const r=zoomRange();return k>r[1]?r[1]*Math.pow(k/r[1],.3):k<r[0]?r[0]*Math.pow(k/r[0],.3):k}
function uxRubberInv(k){const r=zoomRange();return k>r[1]?r[1]*Math.pow(k/r[1],1/.3):k<r[0]?r[0]*Math.pow(k/r[0],1/.3):k}
// set the zoom now, keeping the world point under UI point (ax,ay) in place (default: view centre)
function uxSetK(k,ax,ay){if(ax===undefined){const c=uxVC();ax=c[0];ay=c[1]}const z0=ZM.z,z=k/ZM.R;
 CAM.x+=ax/z0-ax/z;CAM.y+=ay/z0-ay/z;ZM.k=k;ZM.z=z;ZM.want=z;ZM.hd=uxHdFor(z);if(G)clampCam()}
// ease to scale k over dur seconds (default .18) around (ax,ay)
function uxZoomTo(k,ax,ay,dur){if(ax===undefined){const c=uxVC();ax=c[0];ay=c[1]}UX.hold=0;
 if(Math.abs(k-ZM.k)<1e-3){uxSetK(k,ax,ay);UX.za=0;UX.live=UX.pin;return}
 UX.za=1;UX.zt=0;UX.zd=dur||.18;UX.k0=ZM.k;UX.k1=k;UX.ax=ax;UX.ay=ay;UX.live=1}
function uxZoomTarget(){return UX.za?UX.k1:ZM.k}
function uxZooming(){return UX.live?1:0}
function uxSettle(ax,ay){UX.hold=0;uxZoomTo(uxCrisp(ZM.k),ax,ay,.2)}
// continuous zoom by a factor (trackpad pinch, gamepad stick); settles shortly after the input stops
function uxZoomBy(f,ax,ay){if(ax===undefined){const c=uxVC();ax=c[0];ay=c[1]}const r=zoomRange();UX.za=0;
 uxSetK(clamp(ZM.k*f,r[0],r[1]),ax,ay);UX.live=1;UX.hold=.16;UX.hax=ax;UX.hay=ay}
// resize: restore the wanted zoom on the new screen
function uxZoomFit(){UX.za=0;UX.hold=0;const r=zoomRange(),k=uxCrisp(clamp(ZM.want*ZM.R,r[0],r[1]));ZM.k=k;ZM.z=k/ZM.R;ZM.hd=uxHdFor(ZM.z)}
// ---- two-finger pinch (called from onDown / onMove / onUp while PT.mode is 'pan2') ----
function uxPinchStart(){const ids=[...PTRS.keys()];UX.pa=ids[0];UX.pb=ids[1];const a=PTRS.get(UX.pa),b=PTRS.get(UX.pb),cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
 UX.za=0;UX.hold=0;UX.pin=1;UX.live=1;CAM.vx=CAM.vy=0;UX.pd0=Math.max(8,Math.hypot(a.x-b.x,a.y-b.y));UX.pk0=uxRubberInv(ZM.k);
 UX.pwx=CAM.x+cx/ZM.z;UX.pwy=CAM.y+cy/ZM.z;UX.pcx=cx;UX.pcy=cy}
function uxPinchMove(){const a=PTRS.get(UX.pa),b=PTRS.get(UX.pb);if(!a||!b)return;const cx=(a.x+b.x)/2,cy=(a.y+b.y)/2,
 k=uxRubber(UX.pk0*Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))/UX.pd0),z=k/ZM.R;
 ZM.k=k;ZM.z=z;ZM.want=z;ZM.hd=uxHdFor(z);CAM.x=UX.pwx-cx/z;CAM.y=UX.pwy-cy/z;clampCam();UX.pcx=cx;UX.pcy=cy}
// a finger lifted (already removed from PTRS): end the pinch, ease to a crisp scale, keep panning with the other finger
function uxPinchUp(id){if(id!==UX.pa&&id!==UX.pb){if(!PTRS.size){PT.mode='';PT.id=null}return}
 UX.pin=0;uxSettle(UX.pcx,UX.pcy);const rest=id===UX.pa?UX.pb:UX.pa,p=PTRS.get(rest);UX.pa=UX.pb=null;
 if(p){PT.mode='pan';PT.id=rest;PT.sx=PT.x=PT.lx=p.x;PT.sy=PT.y=PT.ly=p.y;PT.moved=1;PT.vx=PT.vy=0;PT.lt=performance.now()}else{PT.mode='';PT.id=null}}
// trackpad pinch arrives as ctrl+wheel
function uxWheelPinch(dy,ax,ay){uxZoomBy(Math.exp(-clamp(dy,-60,60)*.012),ax,ay)}
// per frame, from inputTick (real time, runs during pauses and menus)
function uxTick(dt){ulTick();
 if(UX.za){UX.zt+=dt;const p=Math.min(1,UX.zt/UX.zd),e=1-Math.pow(1-p,3);let k=UX.k0*Math.pow(UX.k1/UX.k0,e);if(p>=1){k=UX.k1;UX.za=0}
  uxSetK(k,UX.ax,UX.ay);if(!UX.za)UX.live=UX.pin||UX.hold>0?1:0}
 if(UX.hold>0){UX.hold-=dt;if(UX.hold<=0){UX.hold=0;uxSettle(UX.hax,UX.hay)}}
 if(MODE!=='game'||!G)return;
 if(OPT.hd&&!G.bot&&!HDT.done)uxHdWarm();
 if(HDC.done&&HDC.dirty)uxCreepStep()}
// Build the HD ground, creep and sprites up front (one short stall as a game starts) so the first zoom
// past the HD threshold does not hitch in the middle of a pinch.
function uxHdWarm(){let n=0;while(!HDT.done&&n++<600)hdJob();for(const k in SPR){const s=SPR[k];for(let f=0;f<s.f.length;f++)hdS(s,f,false,false)}UX.warm++}
// The HD creep follows creep changes a strip per frame (about 40k HD pixels).
function uxCreepStep(){const d=HDC.dirty,x0=clamp(Math.floor(d[0]),0,WW-1),y0=clamp(Math.floor(d[1]),0,WH-1),x1=clamp(Math.ceil(d[2]),0,WW-1),y1=clamp(Math.ceil(d[3]),0,WH-1);
 if(x1<x0||y1<y0){HDC.dirty=null;return}const ye=Math.min(y1,y0+Math.max(1,Math.floor(4500/(x1-x0+1)))-1);
 HDC.dirty=[x0,y0,x1,ye];hdCreepFlush();HDC.dirty=ye<y1?[x0,ye+1,x1,y1]:null}
// ---- world render hooks (renderWorld) ----
// camera for this frame: sets ZM.cx/cy (world origin used for drawing), ZM.tx/ty (canvas translation) and VX0..VY1
function uxWorldPre(sx,sy){const k=ZM.k,x=CAM.x+sx,y=CAM.y+sy;let cx,cy,fx=0,fy=0;
 if(ZM.hd){cx=Math.round(x*k)/k;cy=Math.round(y*k)/k}else{cx=Math.round(x);cy=Math.round(y);fx=Math.round((x-cx)*k)/k;fy=Math.round((y-cy)*k)/k}
 const tx=ZM.ox-fx*k,ty=ZM.oy-fy*k;ZM.cx=cx;ZM.cy=cy;ZM.tx=tx;ZM.ty=ty;VX0=-tx/k;VY0=-ty/k;VX1=VX0+wcv.width/k;VY1=VY0+wcv.height/k;
 // the art detail changes (HD on/off): keep the last frame and fade it out over the new one
 const mk=(ZM.hd?1:0)+(ZM.hd&&HDT.done?2:0)+(ZM.hd&&HDC.done?4:0);
 if(mk!==UX.mk){if(UX.mk>=0&&NOW-UX.pn<.25&&uxSnap())UX.ft=UX.fd;UX.mk=mk}}
function uxSnap(){const w=wcv.width,h=wcv.height;if(!UX.fcv||UX.fcv.width!==w||UX.fcv.height!==h){UX.fcv=mkCv(w,h);UX.fcx=UX.fcv.getContext('2d')}
 UX.fcx.setTransform(1,0,0,1,0,0);UX.fcx.globalAlpha=1;UX.fcx.drawImage(wcv,0,0);UX.sk=UX.pk;UX.stx=UX.ptx;UX.sty=UX.pty;UX.scx=UX.pcx2;UX.scy=UX.pcy2;return true}
function uxWorldPost(dt){if(UX.ft>0&&UX.fcv){const k=ZM.k,s=k/UX.sk,p=UX.ft/UX.fd;
  ctx.setTransform(s,0,0,s,ZM.tx-UX.stx*s+(UX.scx-ZM.cx)*k,ZM.ty-UX.sty*s+(UX.scy-ZM.cy)*k);ctx.globalAlpha=p*p*(3-2*p);ctx.imageSmoothingEnabled=true;
  ctx.drawImage(UX.fcv,0,0);ctx.globalAlpha=1;UX.ft-=dt}
 UX.pk=ZM.k;UX.ptx=ZM.tx;UX.pty=ZM.ty;UX.pcx2=ZM.cx;UX.pcy2=ZM.cy;UX.pn=NOW}
