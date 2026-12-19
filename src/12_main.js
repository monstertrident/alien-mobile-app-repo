// ===================== MAIN: SETUP, LOOP, LIFECYCLE =====================
const cv=document.getElementById('c'),wcv=document.getElementById('w'),crtEl=document.getElementById('crt'),vigEl=document.getElementById('vig'),saEl=document.getElementById('sa');
let CVR={l:0,t:0,w:1,h:1};
// PIXEL SIZE (OPTIONS, PC app and browsers with a mouse): screen pixels per game pixel. OPT.px 0 = AUTO, the biggest size
// that fits the whole game; smaller sizes (down to half) fit more on a big monitor. A size too big for the window falls back.
function pxCan(){if(PCAPP)return true;if(pxCan.c===undefined)try{pxCan.c=!!(window.matchMedia&&window.matchMedia('(hover:hover) and (pointer:fine)').matches)}catch(e){pxCan.c=false}return pxCan.c}
function pxMin(a){return Math.max(1,Math.ceil(a/2))}
function pxPick(a){UI.pxA=a;return OPT.px>0&&pxCan()?clamp(OPT.px|0,pxMin(a),a):a}
function pxNext(){const a=UI.pxA||S,v=OPT.px>0&&S<a?S:a;OPT.px=v-1>=pxMin(a)?v-1:0;saveOpts();szW=-1;resize()}
function resize(){szW=window.innerWidth|0;szH=window.innerHeight|0;szD=window.devicePixelRatio||1;DPR=Math.max(1,Math.min(4,window.devicePixelRatio||1));
 const iw=Math.max(1,window.innerWidth||document.documentElement.clientWidth||360),ih=Math.max(1,window.innerHeight||document.documentElement.clientHeight||640);
 const dw=Math.round(iw*DPR),dh=Math.round(ih*DPR),land=iw>ih*1.15;
 if(land){S=pxPick(Math.max(1,Math.floor(Math.min(dw/300,dh/215))));H=Math.max(160,Math.floor(dh/S));W=Math.max(240,Math.min(Math.floor(dw/S),Math.floor(H*2.4)))}
 else{S=pxPick(Math.max(1,Math.floor(Math.min(dw/180,dh/320))));H=Math.max(200,Math.floor(dh/S));W=Math.max(150,Math.min(Math.floor(dw/S),Math.floor(H*.75)))}
 const cw=W*S/DPR,ch=H*S/DPR,l=(iw-cw)/2,t=Math.max(0,(ih-ch)/2);CVR={l:l,t:t,w:cw,h:ch};
 for(const el of[cv,crtEl,vigEl]){el.style.left=l+'px';el.style.top=t+'px';el.style.width=cw+'px';el.style.height=ch+'px'}
 let st=0,sr=0,sb=0,sl=0;try{const c=getComputedStyle(saEl);st=parseFloat(c.paddingTop)||0;sr=parseFloat(c.paddingRight)||0;sb=parseFloat(c.paddingBottom)||0;sl=parseFloat(c.paddingLeft)||0}catch(e){}
 const k=DPR/S;SAFE.t=Math.max(0,Math.ceil((st-t)*k));SAFE.b=Math.max(0,Math.ceil((sb-(ih-t-ch))*k));SAFE.l=Math.max(0,Math.ceil((sl-l)*k));SAFE.r=Math.max(0,Math.ceil((sr-(iw-l-cw))*k));
 // world layer: the whole screen at device pixels / m (m keeps it under a pixel budget), so zoomed-in art stays sharp
 const bud=OPT.hq?1.7e6:5.5e5;let m=1;while(dw*dh/(m*m)>bud&&m<8)m++;
 wcv.width=Math.ceil(dw/m);wcv.height=Math.ceil(dh/m);wcv.style.width=(wcv.width*m/DPR)+'px';wcv.style.height=(wcv.height*m/DPR)+'px';
 wctx=wcv.getContext('2d',{alpha:false});wctx.imageSmoothingEnabled=false;ZM.R=S/m;
 // UI canvas: W x H UI pixels, each UIQ x UIQ real pixels (09d_uiart.js); ctx keeps the scale(UIQ) base transform
 UIQ=uiQPick(S,m);cv.width=W*UIQ;cv.height=H*UIQ;ctx=cx2d(cv);uiBase();uiFlush();ZM.ox=Math.round(l*DPR/m);ZM.oy=Math.round(t*DPR/m);UI.wclr=0;
 layout();uxZoomFit();if(G)clampCam();applyCRT()}
function applyCRT(){const per=S/DPR;crtEl.style.backgroundSize='100% '+(per<1.5?per*2:per)+'px';crtEl.style.display=OPT.crt?'block':'none';vigEl.style.display=OPT.crt?'block':'none'}
function fxReset(){typeof hwFxReset==='function'&&hwFxReset();PL.fill(0);QL.fill(0);QTG.fill(null);QSRC.fill(null);for(const d of DEC)d.t=0;for(const f of FT)f.t=0;for(const b of BM)b.t=0;for(const g of RG)g.t=0;for(const m of MK)m.t=0;for(const p of PING)p.t=0;SHK.t=0;SHK.m=0;FLASH.t=0}
function newG(diff,seed,sz){seed=(seed>>>0)||((Math.random()*2147483647)>>>0)||1;sz=sz||MAPSZ.big;setWorld(sz[0],sz[1]);
 G={seed:seed,diff:clamp(diff|0,0,DIFF.length-1),bio:50,dna:0,xp:0,lv:1,mp:0,rs:(Math.random()*4294967296)|0,mut:{},up:{chitin:0,claws:0,acid:0},layCd:0,scrCd:0,frzCd:0,frz:0,rally:null,autoM:'',tut:-1,
  stats:{time:0,kills:0,lost:0,bio:0,dna:0,hatched:0,screams:0},won:0,slot:1,spd:1,t:0,sup:0,over:0,overT:0,bot:0,queen:null,heart:null,
  fungus:null,dir:null,blkDirty:0,mode:'brood',pt:0,tp:0,tutMoved:0,tutEggs:0,tutHatch:0,qAlertT:0,dAlertT:0,bAlertT:0,autoT:0,paused:0,creepT:0,supT:0,
  vxT:HEADSTART,vxOn:0,vxHold:0,qT:-1,hq:null,ms:null,aeg:[],msDead:0,perks:{0:{},1:{}},carry:[],kind:'',foeG:0,pre:null,fightT:-99,size:'big'};
 MAP=genMap(seed);renderTerrain();G.fungus=MAP.nodes;
 ENTS.length=0;SEL.length=0;EID=1;DRAW.length=0;fxReset();miniCv=null;
 G.h=hDefault();recalcEff();dirInit();spInit();
 UI.place='';UI.menu='';UI.rally=0;UI.info=null;UI.toasts.length=0;UI.banner=null;UI.press=null;UI.evo=null;UI.conf=null;CAM.vx=CAM.vy=0;
 return G}
// newMatch(o): start a planet battle. o={side:0 brood|1 VERTX, diff:0-3 (3 = EXTREME), seed, size:'small'|'medium'|'big' (MAPSZ, default big), slot:1-3,
// perks:{0:{id:level},1:{id:level}} (per team; read G.perks[team]), carry:[unit types], kind:'' (campaign battle kind), foeGrowth:0-5, tut:1 (brood tutorial), sync:1 (run the
// VERTX-player pre-sim at once, for tests)}. Both sides get the same start: the hive (heart, queen, 3 drones, 2 royal brood)
// grows unseen for the head start (HEADSTART s, +60 s per brood SHARDS perk level), then VERTX arrives (vxArrive).
// Brood player: the countdown plays live (HUD VERTX IN m:ss). VERTX player: the hive AI fast-forwards through it behind
// the SCANNING screen (MODE 'load'), then the player takes over at the arrival.
function newMatch(o){o=o||{};const side=o.side?1:0;terPre(o);newG(o.diff|0,o.seed,MAPSZ[o.size]||MAPSZ.big);
 G.size=MAPSZ[o.size]?o.size:'big';G.slot=o.slot||1;const pk=o.perks||{};G.perks={0:Object.assign({},pk[0]||{}),1:Object.assign({},pk[1]||{})};G.carry=(o.carry||[]).slice();G.kind=o.kind||'';G.foeG=o.foeGrowth|0;
 if(side){G.mode='human';G.pt=1}
 const hx=MAP.hx,hy=MAP.hy,h=spawn('heart',hx,hy);h.cr=h.d.creep;G.heart=h;
 const q=spawn('queen',hx,hy+17);G.queen=q;
 for(let i=0;i<3;i++){const a=-1+i*1.1,d=spawn('drone',hx+Math.cos(a)*16,hy+Math.sin(a)*14);d.st='gather';d.node=nearestNode(d.x,d.y)}
 for(let i=0;i<2;i++){const r=spawn('royal',hx+(i?14:-14),hy+27);r.gx=r.x;r.gy=r.y}
 creepMark(0,0,WW,WH);creepFlush();rebuildBlockS();G.sup=supUsed();
 G.vxT=HEADSTART+60*(G.perks[0].shards|0)+(side?60*G.foeG:0);
 brInit();vxInit();cmpMatchInit(o);if(o.front&&typeof frontMatchInit==='function')frontMatchInit(o.front);
 G.tut=tutWant(o,side)?0:-1;if(G.tut===0&&!side)G.vxHold=1;// the VERTX guide starts after the head-start scan (tutTick)
 AU.battle=0;SCR='';
 if(side){G.pre={t0:G.vxT,real:0};MODE='load';if(o.sync)while(G.pre)preRun(1e9);return}
 centerOn(q.x,q.y-8);MODE='game';
 checkpoint();autosave();
 banner('THE BROOD AWAKENS',DIFF[G.diff].nm+' - VERTX ARRIVES IN '+fmtT(G.vxT),UIC.ac)}
// v2-style entry points, kept as thin wrappers
function newGame(diff,tut,slot,seed){newMatch({side:0,diff:diff,tut:tut,slot:slot,seed:seed})}
function newInvasion(diff,slot,seed){newMatch({side:1,diff:diff,slot:slot,seed:seed})}
// VERTX-player pre-sim: advance the match in 1/30 s steps for up to ms milliseconds of real time; the hive AI plays its
// head start until VERTX arrives. Returns true when finished (the player then takes over).
function preRun(ms){const P=G.pre,t0=performance.now();if(!P)return true;
 while(!G.vxOn&&!G.over){update(1/30);if(performance.now()-t0>ms)return false}
 G.pre=null;G.stats.time=0;fxReset();UI.toasts.length=0;MODE='game';SCR='';const lz=G.h.lz;if(lz)centerOn(lz.x,lz.y+10);
 checkpoint();autosave();
 banner('THE VANGUARD IS IN ORBIT',DIFF[G.diff].nm+' - KILL THE HIVE HEART AND THE QUEEN',UIC.cy);toast('TAP SHIP TO ORDER MORE TROOPS',UIC.cy);sfx('level');return true}
// the SCANNING O-187 loading screen shown while the pre-sim runs
function drawLoad(dt){const P=G&&G.pre;ctx.fillStyle='#03040c';ctx.fillRect(0,0,W,H);
 for(let i=0;i<50;i++){const sx=((i*97.31+NOW*(2+(i%4)*3))%(W+4))-2,sy=(i*57.17+i*i*.31)%H;ctx.fillStyle=i%9===0?'#4fe3ff':'#3a4466';ctx.fillRect(sx|0,sy|0,1,1)}
 const f=MP.st?MP.pr:P?clamp(1-G.vxT/P.t0,0,1):1,cy=H>>1,w=Math.min(W-40,160),x=(W-w)>>1;
 txt('SCANNING '+((G&&G.cmp&&G.cmp.pnm)||'O-187')+'...'.slice(0,((NOW*3)|0)%4),x,cy-16,'#4fe3ff',1,0,UIC.sh);
 panel(x,cy-4,w,7,'#0a1a2a',UIC.bd);uiBar(x+1,cy-3,w-2,5,f,'#4fe3ff','#0a1a2a',8);
 txt(Math.floor(f*100)+'%',x+w,cy+8,UIC.dim,1,2);txt('THE HIVE HAD A HEAD START',W>>1,cy+20,UIC.dim,1,1)}
// one simulation step. Both sides run the same systems every tick; then the AI plays the side the player does not command.
function update(dt){G.t+=dt;if(!G.pre)G.stats.time+=dt;
 if(G.layCd>0)G.layCd-=dt;if(G.scrCd>0)G.scrCd-=dt;if(G.frzCd>0)G.frzCd-=dt;if(G.frz>0)G.frz-=dt;
 if(G.qAlertT>0)G.qAlertT-=dt;if(G.dAlertT>0)G.dAlertT-=dt;if(G.bAlertT>0)G.bAlertT-=dt;
 gridBuild();
 for(let i=0;i<ENTS.length;i++){const e=ENTS[i];if(!e.dead)updEnt(e,dt)}
 physics(dt);projUpd(dt);partsUpd(dt);decUpd(dt);fxUpd(dt);fogTick(dt);
 if(!G.over){typeof elUpdate==='function'&&elUpdate(dt);queenTick(dt);brUpdate(dt);typeof ugUpdate==='function'&&ugUpdate(dt);vxCore(dt);vxUpdate(dt);spUpdate(dt);cmpReinforceTick(dt);aiTurn(dt);typeof frontTick==='function'&&frontTick(dt);typeof wvSeeTick==='function'&&wvSeeTick(dt);matchCheck()}
 if(!G.over)zhTick(dt);// ZERO HOUR, the battle-wide draw-breaker (07z_zero)
 AU.battle=G.t-G.fightT<8?1:0;
 terUpdate(dt);// fungus regrowth, overgrow/demolish jobs, tree regrowth (07g_terra)
 G.creepT-=dt;if(G.creepT<=0){G.creepT=.2;creepFlush()}
 if(G.blkDirty){G.blkDirty=0;rebuildBlockS()}
 let j=0,dead=0;for(let i=0;i<ENTS.length;i++){const e=ENTS[i];if(e.dead){dead=1;continue}ENTS[j++]=e}ENTS.length=j;
 if(dead){let k=0;for(let i=0;i<SEL.length;i++)if(!SEL[i].dead)SEL[k++]=SEL[i];SEL.length=k;if(UI.info&&UI.info.dead)UI.info=null}
 G.supT-=dt;if(G.supT<=0){G.supT=.25;G.sup=supUsed();G.dryT=(G.dryT||0)-1;if(G.dryT<=0){G.dryT=20;dryCheck()}}
 if(UI.infoT>0)UI.infoT-=dt;if(UI.selT>0)UI.selT-=dt;
 tutTick()}
function dryCheck(){if(G.pt)return;let a=0,m=0;for(const n of G.fungus)if(MAP.fields[n.f].near){a+=n.amt;m+=n.max}if(m&&a/m<.3&&!G.dryW&&countType('pit',0)===0){G.dryW=1;
 let b=null,bs=1e18;const h=G.heart||G.queen;if(h)for(const f of MAP.fields)if(!f.near){const s=dd(f.x,f.y,h.x,h.y);if(s<bs){bs=s;b=f}}
 toast('NEAR FUNGUS IS RUNNING DRY! PLANT A GUT PIT BY FAR FUNGUS',UIC.wa);if(b)ping(b.x,b.y);sfx('warn')}}
// the AI opponent (throttled inside), plus the autoplay test bot for the player's side
function aiTurn(dt){G.aiq=1;try{if(!human(0)){if(!tutHoldAI())hiveAI(dt)}if(!human(1)&&G.vxOn)vxAI(dt);
  if(G.bot){if(G.pt===1){if(G.bot===2)vxAI(dt);else hBot(dt)}else botTick(dt)}}finally{G.aiq=0}}
// a dead queen is reborn at the living heart when G.qT runs out (same for both controllers)
function queenTick(dt){if(G.queen&&!G.queen.dead)return;if(G.qT<0)return;G.qT-=dt;if(G.qT>0)return;G.qT=-1;const h=G.heart;if(!h||h.dead)return;
 const qs=typeof ugQueenSpot==='function'?ugQueenSpot():null,q=spawn('queen',qs?qs[0]:h.x,qs?qs[1]:h.y+17);G.queen=q;fxHatch(q.x,q.y);fxRing(q.x,q.y-q.r,3,40,.8,'#ffe14d');ping(q.x,q.y);
 if(G.pt)toast('A NEW QUEEN HAS HATCHED IN THE HIVE',UIC.wa);else banner('A NEW QUEEN IS BORN','LONG LIVE THE QUEEN',UIC.ac);sfx('level')}
// win/lose (DESIGN 1): VERTX wins when the heart and the queen are both dead and no heart is regrowing; the brood wins when the mothership dies
function matchCheck(){if(G.over)return;if(typeof frontHold==='function'&&frontHold())return;const h=G.heart,q=G.queen;
 if((!h||h.dead)&&(!q||q.dead)&&!brHeartRegrowing()){endMatch(G.pt===1);return}
 if(G.msDead||(G.ms&&G.ms.dead))endMatch(G.pt===0)}
// the battle is decided: won=1 if the PLAYER won. Shows the banner, then the end screen (tick); tells the campaign.
function endMatch(won){if(G.over)return;G.over=1;G.won=won?1:0;G.overT=2.8;AU.battle=0;UI.place='';UI.menu='';UI.rally=0;UI.strike=0;
 const vx=G.pt===1,T=ENDTX[(vx?'v':'b')+(won?1:0)];banner(T[0]+' '+T[1],'',T[2]);shake(won?8:6);flash(won?'#ffffff':'#ff3b4a',won?.5:.4);
 cmpOnBattleEnd(G.won)}
function bgPause(){if(MODE==='game'&&G&&!G.over&&!G.bot&&!MP.st){// a match with another player never pauses
 if(!SCR)SCR='pause';autosave()}try{if(AU.ctx&&AU.ctx.state==='running')AU.ctx.suspend()}catch(e){}}
// ---------- loop ----------
let booted=0,lastTs=0,acc=0,errMsg='',errN=0,rafId=0,tmode=0,lastFrameAt=0,frameN=0,szW=-1,szH=-1,szD=-1;const STEP=1/60;
// The loop normally runs on requestAnimationFrame. If frames stop while the page is on screen
// (some iOS web views never start it after loading off-screen), a timer loop takes over until they return.
function frame(ts){if(tmode)return;rafId=requestAnimationFrame(frame);runFrame(ts)}
function tLoop(){if(!tmode)return;runFrame(performance.now());setTimeout(tLoop,16)}
function runFrame(ts){lastFrameAt=performance.now();let dt=lastTs?(ts-lastTs)/1000:0;lastTs=ts;
 if(dt>1.2&&!(performance.now()-(UI.busy||-9e9)<1500))bgPause();dt=Math.min(Math.max(dt,0),.1);NOW+=dt;
 const t0=performance.now();
 try{tick(dt)}catch(err){if(errN++<3)console.error(err);errMsg=String(err&&err.message||err).toUpperCase().slice(0,120)}
 if(errMsg){ctx.fillStyle='#300';ctx.fillRect(0,H-30,W,30);wrap('ERROR: '+errMsg,W-6).slice(0,3).forEach((l,i)=>txt(l,3,H-27+i*7,'#ffb0b0'))}
 // a long frame of our own work (a match starting with its head-start sim, a big load) is not the app sleeping: the next
 // frame must not read it as time away and open the pause menu
 if(performance.now()-t0>600){lastTs=0;UI.busy=performance.now()}
 if(wctx)hiIdle();
 if(!frameN++){window.__xbFrames=1;const b=document.getElementById('boot');if(b)b.style.display='none'}}
function sizeCheck(){if((window.innerWidth|0)!==szW||(window.innerHeight|0)!==szH||(window.devicePixelRatio||1)!==szD)resize()}
function watchdog(force){if(!booted)return;sizeCheck();if(tmode||(!force&&document.hidden&&!MP.st)||performance.now()-lastFrameAt<700)return;
 tmode=1;lastTs=0;cancelAnimationFrame(rafId);tLoop();
 // a minimized window still gets about one frame a second: in a match the timer stays until frames come quickly again,
 // or the battle would crawl for both players
 let last=-1e9;const back=()=>{if(!tmode)return;const t=performance.now();if(MP.st&&t-last>200){last=t;requestAnimationFrame(back);return}
  tmode=0;lastTs=0;rafId=requestAnimationFrame(frame)};requestAnimationFrame(back)}
// Called by the Scriptable launcher once the game is on screen. Returns a short status line for its log.
window.__xbKick=function(){try{watchdog(true)}catch(e){}
 return JSON.stringify({booted:booted,frames:frameN,timer:tmode,view:[window.innerWidth,window.innerHeight,window.devicePixelRatio],canvas:[W,H,S],hidden:document.hidden?1:0,errors:(window.__xbErrs||[]).slice(-3).concat(errMsg?[errMsg]:[])})};
// Memory on phones: the title and the universe map draw no battle, so once there they let go of the last battle's HD
// ground and creep (2 canvases and a buffer, about 50 MB at 390x844; the next battle builds its own), its rock and tree
// sprites (made per map) and the hi-bit unit art of zoomed-in scales (repainted if a zoom comes back; the default scales
// stay). A running battle lets go of the title backdrop (rebuilt in a moment on the way back).
function memTitle(){if(memTitle.ok)return;memTitle.ok=1;hdReset();HDC.x=null;HW.cbuf=null;HW.cimg=null;if(typeof TER!=='undefined'){TER.spr.clear();TER.sb=0}
 const kq=Math.max(3,Math.ceil((ZM.R||3)-1e-3));for(const k in SPR){const h=SPR[k].hq;if(h)for(const q in h)if(+q>kq)delete h[q]}if(hiIdle.q>kq)hiIdle.q=hiQ()}
function musicWant(){if(MODE==='title'||!G)return'title';if(MODE==='victory')return'win';if(MODE==='over'||G.over)return'lose';if(MODE==='load')return'hcalm';if(G.ms&&!G.ms.dead&&G.ms.hurt>0)return'boss';return G.pt?(AU.battle?'hbattle':'hcalm'):(AU.battle?'battle':'calm')}
function tick(dt){inputTick(dt);nB=0;RUN=0;AU.want=musicWant();if(MP.st)mpTick(dt);if(XNET)mpuTick(dt);// 08b_mpnet, 11b_mpui
 if(MP.st==='scan'){UI.wclr=0;drawLoad(dt)}
 else if(MODE==='title'||!G){if(MODE!=='title'){MODE='title';SCR='main'}memTitle();if(!UI.wclr&&wctx){UI.wclr=1;wctx.setTransform(1,0,0,1,0,0);wctx.fillStyle='#07030b';wctx.fillRect(0,0,wcv.width,wcv.height)}drawTitleBg(dt);menuScroll(drawTitleScreens,dt)}
 else if(MODE==='load'){UI.wclr=0;if(!G.pre){MODE='game'}else{preRun(22);if(MODE==='load')drawLoad(dt)}}
 else{UI.wclr=0;memTitle.ok=0;
  if(MODE==='view'&&typeof wvFrame==='function')wvFrame(dt);// the world view: a frozen copy of a world, alive on screen (07w_view)
  if(MODE==='game'){if(titleBg)titleBg=null;if(G.over)G.tp=0;if(typeof frontFrame==='function')frontFrame(dt);const net=MP.st&&G.mp===1&&!G.over,live=net?MP.st==='play':!SCR||SCR==='sky';G.paused=!live||G.tp?1:0;// the SKY view keeps the battle running
   if(net){if(live){RUN=1;mpFrame(dt)}}// a match runs on under every screen
   else if(live&&!G.tp){RUN=1;acc+=dt*(G.over?1:G.spd);let n=0;while(acc>=STEP&&n<10){update(STEP);acc-=STEP;n++}if(n>=10)acc=0}
   if(G.over&&MODE==='game'){G.overT-=dt;if(G.overT<=0){MODE=G.won?'victory':'over';SCR='';UI.sumT=0;sfx(G.won?'win':'lose');selectOnly([])}}}
  renderWorld(dt);
  if(MODE==='game'&&!G.over){drawHUD();drawPanel();drawTutorial();cmpDrawHUD();typeof frontHUD==='function'&&frontHUD()}
  if(MODE==='game'&&!G.over)zhHUD();// the ZERO HOUR bar (07z_zero)
  if(MODE==='game')drawToasts(dt);
  if(MODE==='game'&&!SCR&&!G.over)kbHover();// the mouse rests on a button: its key (09f_keys)
  if(SCR||MODE!=='game'){nB=0;menuScroll(drawOverlay,dt)}else{UI.sy=0;UI.smax=0}
  if(UI.pad&&MODE==='game'&&!SCR)drawPadCursor()}
 if(MP.st)mpuDraw();
 if(UI.conf){nB=0;drawConfirm()}
 if(UI.pad)drawPadFocus()}
// ---------- boot ----------
function boot(){loadOpts();kbLoad();buildSprites();artBuild();typeof ugArt==='function'&&ugArt();sprFallback();
 typeof hiBrood==='function'&&hiBrood();
 typeof hiVx==='function'&&hiVx();// HI-BIT VERTX art (01e_hi_vx.js)
 typeof hiBld==='function'&&hiBld();
 typeof hiWorld==='function'&&hiWorld();// HI-BIT world: fungus art (01g_hi_world.js)
 buildDecals();resize();MODE='title';SCR='main';
 cv.addEventListener('pointerdown',ev=>{try{cv.setPointerCapture(ev.pointerId)}catch(e){}onDown(ev)});
 cv.addEventListener('pointermove',ev=>onMove(ev));cv.addEventListener('pointerup',ev=>onUp(ev,false));cv.addEventListener('pointercancel',ev=>onUp(ev,true));
 cv.addEventListener('contextmenu',ev=>ev.preventDefault());
 cv.addEventListener('wheel',onWheel,{passive:false});
 document.addEventListener('touchmove',ev=>{if(!DLG.open)ev.preventDefault()},{passive:false});
 document.addEventListener('touchstart',ev=>{if(!DLG.open&&ev.touches.length>1)ev.preventDefault()},{passive:false});
 document.addEventListener('gesturestart',ev=>ev.preventDefault());document.addEventListener('dblclick',ev=>ev.preventDefault());
 window.addEventListener('keydown',onKey);window.addEventListener('keyup',onKey);
 window.addEventListener('resize',resize);window.addEventListener('orientationchange',()=>setTimeout(resize,250));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)bgPause();else{lastTs=0;sizeCheck();try{if(AU.ctx&&AU.ctx.state!=='running')AU.ctx.resume()}catch(e){}}});
 window.addEventListener('pagehide',()=>{bgPause();if(MP.st)mpSend({k:'bye'})});
 setInterval(()=>{if(MODE==='game'&&G&&!G.over&&!SCR&&!G.bot&&Date.now()-(G.autoT||0)>60000)autosave()},15000);
 setInterval(()=>watchdog(false),250);lastFrameAt=performance.now();rafId=requestAnimationFrame(frame);booted=1;
 // the PC app lets audio start without a click (desktop/main.js), so the title music plays at once
 if(PCAPP)auUnlock()}
boot();
