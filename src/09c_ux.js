// ===================== UX: UPDATE LOG + SMOOTH ZOOM =====================
// ---------- update log ----------
// Newest first. Pixel-font text only: UPPERCASE A-Z 0-9 and . , : ! ? - + / % ( ) " < > = # * _ [ ] ^ { } | ~
// (no apostrophes, no ampersand, no semicolon). Long lines wrap and the panel scrolls, so lines can be edited freely.
// A big update is split into parts (same v, part name p): one page each, so no page is a wall of text on a phone.
const UL_VERSION='4.3';
const UL_LOG=[
 {v:'4.3',t:'ONLINE BATTLES',c:'#4fe3ff',l:[
  'PC APP: MULTIPLAYER ON THE TITLE SCREEN. ONE PLAYER IS VERTX, THE OTHER THE BROOD',
  'HOST WITH CODE: YOUR FRIEND TYPES THE SIX LETTERS AND NUMBERS OF YOUR ROOM CODE AND YOU PLAY',
  'HOST ON NETWORK: PCS IN THE SAME HOME FIND EACH OTHER WITHOUT A CODE',
  'PICK A USERNAME, AND PRESS ENTER TO CHAT IN A BATTLE',
  'A MATCH NEVER PAUSES, NOT EVEN BEHIND THE MENU. IF THE CONNECTION BREAKS YOU CAN GO ON AGAINST THE COMPUTER',
  'EACH SIDE HAS ITS OWN RALLY POINT NOW']},
 {v:'4.2',t:'FIELD ORDERS',p:'CONTROLS',c:'#4fe3ff',l:[
  'THE POWERS STAY ON THE PANEL: STRIKE, POD AND MEDVAC (VERTX), EGG, SCREAM AND FRENZY (BROOD), WITH OR WITHOUT TROOPS SELECTED',
  'THE BUTTON THAT BURNS THE GROUND CLEAN IS NOW CALLED PURGE. THE BUTTON THAT DROPS YOUR SELECTION IS CALLED X',
  'IN AND OUT OF THE UNDERHIVE: WITH UNITS SELECTED, TAP OR RIGHT-CLICK THE MOUND (VERTX: ITS MOUTH) OR THE EXIT BELOW, TAP DOWN OR UP, OR PRESS KEY 4',
  'SELECT SEVERAL STRUCTURES: DRAG A BOX OVER THEM, SHIFT+CLICK, OR DOUBLE-TAP ONE FOR ALL OF ITS KIND ON SCREEN. THEN UPGRADE, REPAIR OR SELL THEM TOGETHER',
  'PC AND DESKTOP BROWSERS: OPTIONS > PIXEL SIZE MAKES EVERYTHING SMALLER OR BIGGER, FOR SCREENS WHERE THE GAME DID NOT FIT']},
 {v:'4.2',t:'FIELD ORDERS',p:'RULES',c:'#4fe3ff',l:[
  'VERTX EARN MORE: ENGINEERS BURN FUNGUS FOR UP TO 40 CREDITS, HIVE BLISTERS PAY 25, CLEARED PLANTS PAY 5. ALL FREE TO DO NOW',
  'VERTX EARN BY EXPLORING: +5 CREDITS FOR EACH 1% OF THE MAP SEEN FOR THE FIRST TIME',
  'ORBITAL STRIKES NEED SHIP LEVEL III AND TURRET PODS SHIP LEVEL II. BOTH ONLY GO DOWN IN SIGHT OF YOUR OWN TROOPS OR BUILDINGS',
  'ORBITAL STRIKES RECHARGE IN 60 S (WAS 35). METEOR RINGS AND THE SEED NEST CAN STILL BE STRUCK AT ANY SHIP LEVEL',
  'ARMORY LEVEL II NEEDS SHIP LEVEL II, ARMORY LEVEL III NEEDS SHIP LEVEL III',
  'BROOD: THE GENE POOL AND THE HEART ASCEND FOR BIOMASS ONLY (280 AND 420), NO DNA',
  'BROOD: A HIVE WITH NO DRONES LEFT GROWS 3 NEW ONES, 15 S AFTER THE QUEEN AND THE HEART WERE LEFT ALONE FOR 30 S',
  'THE UNDERHIVE GATE IS ALWAYS SEALED: THE BROOD PASSES, VERTX MUST BREAK IT']},
 {v:'4.1',t:'ZERO HOUR',p:'NEW WAYS TO WIN',c:'#ff8a3d',l:[
  'ZERO HOUR: 24 MINUTES INTO A BATTLE THE HEART, THE QUEEN AND THE MOTHERSHIP CRACK. NO MORE ENDLESS STALEMATES',
  'IN ZERO HOUR THE CORES TAKE 2X DAMAGE, THEN 3X AND 4X. NO SHIELDS, NO HEALING, NO REBIRTH, AND THE FOG HIDES THEM NO MORE',
  'A BAR AT THE BOTTOM COUNTS DOWN THE LAST 5 MINUTES. TAP IT FOR THE RULES. THE DAMAGE GROWS EVERY 5 MINUTES',
  'BROOD: THE BILE TITAN (KEY J, SELECT BRUTES). A BRUTE SWELLS INTO A SIEGE BEAST THAT SHELLS BUILDINGS FROM 92 AWAY',
  'VERTX: A GREEN RING SHOWS WHERE BILE WILL LAND - MOVE! ORBITAL STRIKES AND TROOPS BRING TITANS DOWN',
  'PLANETFALL: THE BROOD AIMS ITS METEORS FROM ORBIT (KEY N). THE SEED LANDS HIDDEN, THE WAR METEORS ANYWHERE',
  'THE SEED NESTS: THE HEART IS SAFE UNDERGROUND UNTIL THE NEST ERUPTS (2 TO 5 MINUTES, BY THE WORLD TIER)',
  'VERTX: STRIKE AN IMPACT RING TO BREAK A METEOR, OR STRIKE THE NEST TO CRACK IT OPEN SOONER',
  'BLACK WORLD METEORS FLATTEN BUILDINGS AND BLOOM FUNGUS BY THE SEED',
  'BLACK VERTX ARMOR NOW REFLECTS A SPLASH ONLY ONCE']},
 {v:'4.1',t:'ZERO HOUR',p:'SMARTER ENEMIES',c:'#ff8a3d',l:[
  'THE VERTX AI FINISHES THE HIVE: IT HUNTS THE QUEEN AND CALLS ORBITAL STRIKES ON THE CORES',
  'THE VERTX AI HUNTS BILE TITANS AND SWELLING BRUTES, STEPS OUT OF BILE RINGS AND STRIKES PLANTED TITANS FIRST',
  'THE HIVE AI SIEGES: IT MASSES OUT OF RANGE, SHELLS WITH TITANS, THEN HITS FROM TWO SIDES',
  'THE HIVE AI STEPS OUT OF ORBITAL STRIKES, CHARGES SNIPERS AND SPENDS ITS BIOMASS BANK',
  'THE HIVE AI AIMS ITS METEORS WITH THE SAME RULES AS YOU. THE VERTX AI MEETS THE RINGS',
  'THE CAMPAIGN AI WEIGHS ODDS AND THREATS: IT RAIDS WEAK WORLDS, COUNTER-ATTACKS AND BLOCKS YOUR WIN',
  'BALANCE: EASY, NORMAL, HARD AND EXTREME RETUNED IN HUNDREDS OF AI-VS-AI BATTLES. EACH SIDE NOW WINS ABOUT HALF']},
 {v:'4.1',t:'ZERO HOUR',p:'CONTROLS',c:'#ff8a3d',l:[
  'W A S D PAN THE CAMERA ON BOTH SIDES, LIKE THE ARROWS. ALSO IN THE SKY VIEW AND THE WORLD VIEW',
  'MOVED OFF W A S D: VERTX DEMOLISH IS O, BROOD AUTO-LAY IS I, BROOD DRONES ARE C',
  'OPTIONS > KEYBINDS: CHANGE ANY BATTLE KEY. A KEY IN USE SWAPS. ALSO IN THE PAUSE MENU',
  'HOW TO PLAY, THE HINTS AND THE GUIDE SHOW YOUR OWN KEYS. REST THE MOUSE ON A BUTTON TO SEE ITS KEY',
  'THIS LOG NOW OPENS FROM THE TITLE, OPTIONS, THE PAUSE MENU AND THE UNIVERSE MAP (LOG, OR KEY L)',
  'UNIVERSE MAP: W A S D PICK A WORLD TOO']},
 {v:'4.0',t:'THE DOMINION UPDATE',p:'THE WAR',c:'#b46cff',l:[
  'HUMAN OR MONSTER? PLAY THE VERTX TROOPS OR THE ALIEN BROOD',
  'A TURN-BASED WAR FOR THE SYSTEM: ON YOUR TURN ATTACK, CLAIM, HOLD OR FORTIFY',
  'VERTX BRING A FLEET OF 3 MOTHERSHIPS. THE BROOD STARTS WITH 3 WORLDS AND INVADES BY METEOR',
  'VERTX TAKE THE SYSTEM WITH 5 WORLDS (HALF OF A SMALL ONE) WHEN THE BROOD HOLDS NO MORE',
  'CLAIM FREE WORLDS WITH A SETTLE TIME, FORTIFY YOUR WORLDS BEFORE THE ENEMY LANDS',
  'ATTACK A HELD WORLD WITH A WAR CHEST: THE LONGER THE ENEMY HELD IT, THE MORE YOU BRING',
  'WORLD TIERS: GREEN, ORANGE, RED AND BLACK WORLDS GIVE THEIR OWNER A HEAD START AND BONUSES',
  'THE DREADCROWN: YOUR FIRST BLACK WORLD BECOMES YOUR HOME',
  'VERTX: THE COMMANDER AND HIS HUGE COMMAND CITADEL',
  'BROOD: THE EMPRESS AND DOMINION, A WAVE THAT TURNS VERTX TROOPS ON THEIR FRIENDS',
  'AN UPGRADE TREE FOR EACH SIDE. ITS PERMANENT UPGRADES UNLOCK TURRET MK II AND III AND SPORE TOWER II AND III',
  'VIEW YOUR WORLDS FROM THE UNIVERSE MAP, WITH INTEL ON ENEMY WORLDS',
  'A SMARTER ENEMY ON BOTH SIDES: IT PLAYS BY YOUR RULES AND USES EVERY NEW FEATURE. EASY IS LAZIER, HARD IS SHARP BUT BEATABLE']},
 {v:'4.0',t:'THE DOMINION UPDATE',p:'IN BATTLE',c:'#b46cff',l:[
  'THE UNDERHIVE: A QUEEN OF LEVEL 2 TURNS THE HEART INTO A GREAT MOUND AND HIDES IN A NEST BELOW',
  'HIVELINGS DIG THE NEST AND CARRY EGGS TO THE EGG ROOM. THE BROOD HEALS 1.5X FASTER UNDERGROUND',
  'ROYAL GUARD HAS 2 MODES: GUARD THE QUEEN OR HOLD THE GATE. VERTX GO DOWN AND FIGHT BY FLASHLIGHT',
  'SELL YOUR STRUCTURES FOR A PART OF THEIR COST',
  'VERTX: A WIDER BUILD RING, COMMAND POST MK II, TURRET MK II AND III. SPORE TOWERS EVOLVE TOO',
  'VERTX: WATCH TOWERS WITH A SEARCHLIGHT, A 6-SEAT JEEP, FORWARD OUTPOSTS',
  'VERTX DEMOLISH ROCKS AND TREES, DRONES OVERGROW THEM INTO HIVE BLISTERS FULL OF SKITTERS. TREES AND BIOMASS REGROW',
  'BLISTER SKITTERS TAKE NO SUPPLY BUT WITHER',
  'LARVAE TAKE NO SUPPLY BUT HAVE THEIR OWN CAP. AUTO-LAY HAS 3 MODES: OFF, AUTO AND FILL',
  'SMARTER PATHFINDING FOR BOTH SIDES: WALLS GET BREACHED, BIG UNITS KEEP TO WIDE GAPS',
  'A KEY AND A CONTROLLER BUTTON FOR EVERY NEW ACTION, LISTED IN HOW TO PLAY']},
 {v:'4.0',t:'THE DOMINION UPDATE',p:'LOOK AND FEEL',c:'#b46cff',l:[
  'HI-BIT ART: EVERY UNIT, STRUCTURE, THE GROUND AND THE EFFECTS ARE PAINTED AT YOUR SCREEN RESOLUTION',
  'A NEW LOOK FOR THE BROOD: LONG CRESTED SKULLS, HUGE ROYAL HEADS AND NO CROWNS',
  'THE EMPRESS NOW SHINES BRIGHT RED OVER DARK PURPLE',
  'A NEW PAINTED TITLE SCREEN AND A NEW APP ICON: THE CRESTED EMPRESS HEAD',
  'A NEW BEVELED INTERFACE WITH RANK AND CREST ICONS',
  'NEW MUSIC: AN EERIE UNDERHIVE TRACK AND THE DREAD BATTLE THEME',
  'A GUIDED TUTORIAL FOR VERTX. HOW TO PLAY IS SPLIT BY SIDE AND HAS A GLOSSARY',
  'THIS LOG HAS PAGES AND SCROLLS WITH TOUCH, MOUSE WHEEL, ARROW KEYS AND THE D-PAD',
  'LIGHTER ON PHONES: MENUS FREE THE BATTLE ART AND BATTERY MODE NEEDS LESS MEMORY']},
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
function ulAct(a,arg){if(a==='ulog')ulOpen(0);else if(a==='ulpg'){const p=clamp(UL.pg+(arg|0),0,UL_LOG.length-1);if(p!==UL.pg){UL.pg=p;UI.sy=0}sfx('ui')}else if(a==='ulclose')ulClose()}
// keys: Escape / Enter / Space / Backspace close, left / right page, up / down / page up / page down scroll
function ulKey(c){if(c==='Escape'||c==='Enter'||c==='Space'||c==='Backspace'){ulClose();return true}
 if(c==='ArrowLeft'||c==='ArrowRight'){ulAct('ulpg',c==='ArrowLeft'?-1:1);return true}
 const st={ArrowUp:-24,ArrowDown:24,PageUp:-96,PageDown:96,Home:-1e4,End:1e4}[c];
 if(st){UI.sy=clamp((UI.sy||0)+st,0,UI.smax||0);return true}return false}
function ulTick(){if(!UL.chk&&MODE==='title'&&SCR==='main'){UL.chk=1;if(OPT.seenV!==UL_VERSION)ulOpen(1)}
 if(UL.open&&SCR!=='ulog'){UL.open=0;if(OPT.seenV!==UL_VERSION){OPT.seenV=UL_VERSION;saveOpts()}}}
// small button on the title screen; yEnd = bottom of the title menu
function ulTitleBtn(yEnd){const bw=tw('UPDATE LOG')+14,bh=L.btnH,fy=H-SAFE.b-(L.btnH>24?20:16);let x=(W-bw)>>1,y=fy-bh-6;
 if(L.land||y<yEnd+6){x=W-SAFE.r-bw-6;y=H-SAFE.b-bh-6}button(x,y,bw,bh,'UPDATE LOG','ulog',0,0)}
// One page: header (version, title, part), the lines in a panel, then the page dots and the < CLOSE > row pinned to the
// bottom of the screen. A page taller than the screen scrolls under the pinned row (menuScroll: touch drag, wheel, keys,
// D-pad / right stick), so CLOSE and the arrows are always in reach. Short landscape screens get a 2-line header.
function ulDraw(){if(MODE!=='title')dimBg(.9);const n=UL_LOG.length,e=UL_LOG[UL.pg]||UL_LOG[0],w=Math.max(120,Math.min(W-12-SAFE.l-SAFE.r,L.land?300:200)),
 x=((W-w)>>1)+((SAFE.l-SAFE.r)>>1),cx=x+(w>>1),col=e.c||UIC.ac,lw=w-20,lh=l=>{let h=5;for(const s of l)h+=wrap(s,lw).length*7+3;return h},
 parts=UL_LOG.filter(o=>o.v===e.v),pn=parts.length,pi=parts.indexOf(e),now=e.v===UL_VERSION,so=-BOY;// so: the scroll offset (pinned things add it)
 let bm=0;for(const o of UL_LOG)bm=Math.max(bm,lh(o.l));
 const short=H<300,tsc=!short&&tw(e.t,2)<=w-4?2:1,pl=pn>1?'PART '+(pi+1)+' OF '+pn+': '+e.p:'',
  hh=short?17:9+14+tsc*5+5+(pl?9:0),hm=short?17:38+(UL_LOG.some(o=>o.p)?9:0),fy=H-SAFE.b-bH()-10,pt=fy-11,top=L.top+(short?4:8),
  // panel: as tall as the tallest page when that fits, never shorter than this one; placed (and the logo shown or not)
  // by the tallest header (hm), so nothing jumps between pages
  ph=Math.max(lh(e.l),Math.min(bm,pt-4-top-hm)),ch=hm+ph,
  lg=MODE==='title'&&logoCv&&pt-4-top-ch>logoCv.height+40?logoCv.height+12:0;
 let y=top+Math.max(0,(pt-4-top-ch-lg)>>1);if(lg)y+=drawLogo(y)+12;
 const hd=now?'WHAT IS NEW':'UPDATE LOG',hc=now?UIC.mg:UIC.dim;
 if(short){txt(hd+' - V'+e.v,cx,y,hc,1,1,UIC.sh);y+=9;let t=e.t+(e.p?': '+e.p:'');if(tw(t)>w)t=e.p||e.t;txt(t,cx,y,UIC.wa,1,1,UIC.sh);y+=8}
 else{txt(hd,cx,y,hc,1,1,UIC.sh);y+=9;txt('V'+e.v,cx,y,col,2,1,UIC.sh);y+=14;txt(e.t,cx,y,UIC.wa,tsc,1,UIC.sh);y+=tsc*5+5;
  if(pl){txt(tw(pl)<=w?pl:e.p,cx,y,col,1,1,UIC.sh);y+=9}}
 // the panel is cut off above the pinned row (it scrolls under it)
 ctx.save();ctx.beginPath();ctx.rect(0,-1e4,W,pt-4+so+1e4);ctx.clip();
 panel(x,y,w,ph,'#140a1f',UIC.bd);ctx.fillStyle=col;ctx.fillRect(x+1,y+1,w-2,1);let by=y+5;
 for(const s of e.l){const ls=wrap(s,lw);uiBullet(x+6,by+1,col);ls.forEach((l,i)=>txt(l,x+13,by+i*7,UIC.tx));by+=ls.length*7+3}
 ctx.restore();
 // scroll range: the panel bottom must clear the pinned row
 UI.mY=Math.max(UI.mY,y+ph+(H-SAFE.b-pt)-1);
 // the pinned row, drawn at screen position (y + so); a line and a blinking arrow while there is more page below
 const mt=UI.mTrack;UI.mTrack=0;const P=v=>v+so;
 if(UI.smax>0&&(UI.sy||0)<UI.smax-2){ctx.fillStyle=col;ctx.fillRect(x,P(pt-3),w,1);const ax=x+w-7,ay=P(pt-1)+(((NOW*2)|0)%2);ctx.fillStyle=UIC.wa;for(let i=0;i<3;i++)ctx.fillRect(ax-2+i,ay+i,5-i*2,1)}
 if(n>1)uiDots(cx-((n*6-2)>>1),P(pt),n,UL.pg,col);
 const pw=Math.min(44,(w>>2)),mw=w-pw*2-8,nw=UL.pg>0,ol=UL.pg<n-1,sl=o=>o.v===e.v&&o.p?'PART '+(parts.indexOf(o)+1):'V'+o.v;
 button(x,P(fy),pw,bH(),'<','ulpg',-1,nw?0:1,nw?sl(UL_LOG[UL.pg-1]):'',UIC.dim);
 button(x+pw+4,P(fy),mw,bH(),UL.auto?'GOT IT':'CLOSE','ulclose',0,32);
 button(x+w-pw,P(fy),pw,bH(),'>','ulpg',1,ol?0:1,ol?sl(UL_LOG[UL.pg+1]):'',UIC.dim);UI.mTrack=mt}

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
