// ===================== MAIN: SETUP, LOOP, LIFECYCLE =====================
const cv=document.getElementById('c'),wcv=document.getElementById('w'),crtEl=document.getElementById('crt'),vigEl=document.getElementById('vig'),saEl=document.getElementById('sa');
let CVR={l:0,t:0,w:1,h:1};
function resize(){szW=window.innerWidth|0;szH=window.innerHeight|0;szD=window.devicePixelRatio||1;DPR=Math.max(1,Math.min(4,window.devicePixelRatio||1));
 const iw=Math.max(1,window.innerWidth||document.documentElement.clientWidth||360),ih=Math.max(1,window.innerHeight||document.documentElement.clientHeight||640);
 const dw=Math.round(iw*DPR),dh=Math.round(ih*DPR),land=iw>ih*1.15;
 if(land){S=Math.max(1,Math.floor(Math.min(dw/300,dh/215)));H=Math.max(160,Math.floor(dh/S));W=Math.max(240,Math.min(Math.floor(dw/S),Math.floor(H*2.4)))}
 else{S=Math.max(1,Math.floor(Math.min(dw/180,dh/320)));H=Math.max(200,Math.floor(dh/S));W=Math.max(150,Math.min(Math.floor(dw/S),Math.floor(H*.75)))}
 cv.width=W;cv.height=H;ctx=cx2d(cv);const cw=W*S/DPR,ch=H*S/DPR,l=(iw-cw)/2,t=Math.max(0,(ih-ch)/2);CVR={l:l,t:t,w:cw,h:ch};
 for(const el of[cv,crtEl,vigEl]){el.style.left=l+'px';el.style.top=t+'px';el.style.width=cw+'px';el.style.height=ch+'px'}
 let st=0,sr=0,sb=0,sl=0;try{const c=getComputedStyle(saEl);st=parseFloat(c.paddingTop)||0;sr=parseFloat(c.paddingRight)||0;sb=parseFloat(c.paddingBottom)||0;sl=parseFloat(c.paddingLeft)||0}catch(e){}
 const k=DPR/S;SAFE.t=Math.max(0,Math.ceil((st-t)*k));SAFE.b=Math.max(0,Math.ceil((sb-(ih-t-ch))*k));SAFE.l=Math.max(0,Math.ceil((sl-l)*k));SAFE.r=Math.max(0,Math.ceil((sr-(iw-l-cw))*k));
 // world layer: the whole screen at device pixels / m (m keeps it under a pixel budget), so zoomed-in art stays sharp
 const bud=OPT.hq?1.7e6:5.5e5;let m=1;while(dw*dh/(m*m)>bud&&m<8)m++;
 wcv.width=Math.ceil(dw/m);wcv.height=Math.ceil(dh/m);wcv.style.width=(wcv.width*m/DPR)+'px';wcv.style.height=(wcv.height*m/DPR)+'px';
 wctx=wcv.getContext('2d',{alpha:false});wctx.imageSmoothingEnabled=false;ZM.R=S/m;ZM.ox=Math.round(l*DPR/m);ZM.oy=Math.round(t*DPR/m);UI.wclr=0;
 layout();const zr=zoomRange();ZM.k=clamp(Math.round(ZM.want*ZM.R),zr[0],zr[1]);ZM.z=ZM.k/ZM.R;ZM.hd=OPT.hd&&ZM.z>=1.45?1:0;if(G)clampCam();applyCRT()}
function applyCRT(){const per=S/DPR;crtEl.style.backgroundSize='100% '+(per<1.5?per*2:per)+'px';crtEl.style.display=OPT.crt?'block':'none';vigEl.style.display=OPT.crt?'block':'none'}
function fxReset(){PL.fill(0);QL.fill(0);QTG.fill(null);QSRC.fill(null);for(const d of DEC)d.t=0;for(const f of FT)f.t=0;for(const b of BM)b.t=0;for(const g of RG)g.t=0;for(const m of MK)m.t=0;for(const p of PING)p.t=0;SHK.t=0;SHK.m=0;FLASH.t=0}
function newG(diff,seed,sz){seed=(seed>>>0)||((Math.random()*2147483647)>>>0)||1;sz=sz||MAPSZ.big;setWorld(sz[0],sz[1]);
 G={seed:seed,diff:clamp(diff|0,0,2),bio:50,dna:0,xp:0,lv:1,mut:{},up:{chitin:0,claws:0,acid:0},layCd:0,scrCd:0,frzCd:0,frz:0,rally:null,autoM:'',tut:-1,
  stats:{time:0,kills:0,lost:0,bio:0,dna:0,hatched:0,screams:0},ws:null,endless:0,won:0,best:0,slot:1,spd:1,t:0,sup:0,over:0,overT:0,bot:0,queen:null,heart:null,
  fungus:null,dir:null,blkDirty:0,mode:'brood',pt:0,tp:0,tutMoved:0,tutEggs:0,tutHatch:0,qAlertT:0,dAlertT:0,bAlertT:0,sum:null,autoT:0,paused:0,creepT:0,supT:0};
 MAP=genMap(seed);renderTerrain();G.fungus=MAP.nodes;
 ENTS.length=0;SEL.length=0;EID=1;DRAW.length=0;fxReset();miniCv=null;
 G.h=hDefault();recalcEff();dirInit();
 UI.place='';UI.menu='';UI.rally=0;UI.info=null;UI.toasts.length=0;UI.banner=null;UI.press=null;UI.evo=null;UI.conf=null;CAM.vx=CAM.vy=0;
 return G}
function newGame(diff,tut,slot,seed){newG(diff,seed);G.slot=slot||1;const hx=MAP.hx,hy=MAP.hy;
 const h=spawn('heart',hx,hy);h.cr=h.d.creep;G.heart=h;
 const q=spawn('queen',hx,hy+17);q.hp=q.mhp=q.s.hp;G.queen=q;
 for(let i=0;i<3;i++){const a=-1+i*1.1,d=spawn('drone',hx+Math.cos(a)*16,hy+Math.sin(a)*14);d.st='gather';d.node=nearestNode(d.x,d.y)}
 creepMark(0,0,WW,WH);creepFlush();rebuildBlockS();G.sup=supUsed();
 if(tut){G.tut=0;G.dir.hold=1}else G.tut=-1;
 centerOn(q.x,q.y-8);MODE='game';SCR='';AU.battle=0;
 checkpoint();autosave();
 banner('THE BROOD AWAKENS',DIFF[G.diff].nm+' - SURVIVE 20 WAVES',UIC.ac)}
function update(dt){G.t+=dt;G.stats.time+=dt;
 if(G.layCd>0)G.layCd-=dt;if(G.scrCd>0)G.scrCd-=dt;if(G.frzCd>0)G.frzCd-=dt;if(G.frz>0)G.frz-=dt;
 if(G.qAlertT>0)G.qAlertT-=dt;if(G.dAlertT>0)G.dAlertT-=dt;if(G.bAlertT>0)G.bAlertT-=dt;
 gridBuild();
 for(let i=0;i<ENTS.length;i++){const e=ENTS[i];if(!e.dead)updEnt(e,dt)}
 physics(dt);projUpd(dt);partsUpd(dt);decUpd(dt);fxUpd(dt);
 if(!G.over){hUpdate(dt);if(G.pt){G.aiq=1;try{hiveAI(dt)}finally{G.aiq=0}}else dirUpdate(dt)}
 if(G.bot&&!G.over){if(G.pt)hBot(dt);else botTick(dt)}
 for(const n of G.fungus)if(n.amt<n.max)n.amt=Math.min(n.max,n.amt+dt*.12);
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
function onWaveCleared(){if(G.bot)return;autosave();checkpoint();MODE='summary';SCR='';UI.sumT=0;UI.place='';UI.menu='';sfx('win')}
function gameOver(){if(G.over)return;G.over=1;G.overT=2.8;AU.battle=0;UI.place='';UI.menu='';UI.rally=0;UI.strike=0;banner(G.pt?'COMMAND POST DESTROYED':'THE QUEEN IS DEAD','',UIC.dn);shake(6);flash('#ff3b4a',.4)}
function victory(){G.won=1;G.endless=1;MODE='victory';SCR='';UI.sumT=0;AU.battle=0;if(!G.bot){autosave();sfx('win')}}
function bgPause(){if(MODE==='game'&&G&&!G.over&&!G.bot){if(!SCR)SCR='pause';autosave()}try{if(AU.ctx&&AU.ctx.state==='running')AU.ctx.suspend()}catch(e){}}
// ---------- loop ----------
let booted=0,lastTs=0,acc=0,errMsg='',errN=0,rafId=0,tmode=0,lastFrameAt=0,frameN=0,szW=-1,szH=-1,szD=-1;const STEP=1/60;
// The loop normally runs on requestAnimationFrame. If frames stop while the page is on screen
// (some iOS web views never start it after loading off-screen), a timer loop takes over until they return.
function frame(ts){if(tmode)return;rafId=requestAnimationFrame(frame);runFrame(ts)}
function tLoop(){if(!tmode)return;runFrame(performance.now());setTimeout(tLoop,16)}
function runFrame(ts){lastFrameAt=performance.now();let dt=lastTs?(ts-lastTs)/1000:0;lastTs=ts;
 if(dt>1.2)bgPause();dt=Math.min(Math.max(dt,0),.1);NOW+=dt;
 try{tick(dt)}catch(err){if(errN++<3)console.error(err);errMsg=String(err&&err.message||err).toUpperCase().slice(0,120)}
 if(errMsg){ctx.fillStyle='#300';ctx.fillRect(0,H-30,W,30);wrap('ERROR: '+errMsg,W-6).slice(0,3).forEach((l,i)=>txt(l,3,H-27+i*7,'#ffb0b0'))}
 if(!frameN++){window.__xbFrames=1;const b=document.getElementById('boot');if(b)b.style.display='none'}}
function sizeCheck(){if((window.innerWidth|0)!==szW||(window.innerHeight|0)!==szH||(window.devicePixelRatio||1)!==szD)resize()}
function watchdog(force){if(!booted)return;sizeCheck();if(tmode||(!force&&document.hidden)||performance.now()-lastFrameAt<700)return;
 tmode=1;lastTs=0;cancelAnimationFrame(rafId);tLoop();
 requestAnimationFrame(()=>{if(!tmode)return;tmode=0;lastTs=0;rafId=requestAnimationFrame(frame)})}
// Called by the Scriptable launcher once the game is on screen. Returns a short status line for its log.
window.__xbKick=function(){try{watchdog(true)}catch(e){}
 return JSON.stringify({booted:booted,frames:frameN,timer:tmode,view:[window.innerWidth,window.innerHeight,window.devicePixelRatio],canvas:[W,H,S],hidden:document.hidden?1:0,errors:(window.__xbErrs||[]).slice(-3).concat(errMsg?[errMsg]:[])})};
function musicWant(){if(MODE==='title'||!G)return'title';if(MODE==='victory')return'win';if(MODE==='over'||G.over)return'lose';if(!G.pt&&G.dir&&G.dir.mo)return'boss';return G.pt?(AU.battle?'hbattle':'hcalm'):(AU.battle?'battle':'calm')}
function tick(dt){nB=0;inputTick(dt);RUN=0;AU.want=musicWant();
 if(MODE==='title'||!G){if(MODE!=='title'){MODE='title';SCR='main'}if(!UI.wclr&&wctx){UI.wclr=1;wctx.setTransform(1,0,0,1,0,0);wctx.fillStyle='#07030b';wctx.fillRect(0,0,wcv.width,wcv.height)}drawTitleBg(dt);menuScroll(drawTitleScreens,dt)}
 else{UI.wclr=0;
  if(MODE==='game'){if(G.over)G.tp=0;G.paused=SCR||G.tp?1:0;
   if(!SCR&&!G.tp){RUN=1;acc+=dt*(G.over?1:G.spd);let n=0;while(acc>=STEP&&n<10){update(STEP);acc-=STEP;n++}if(n>=10)acc=0}
   if(G.over&&MODE==='game'){G.overT-=dt;if(G.overT<=0){MODE='over';SCR='';UI.sumT=0;sfx('lose');selectOnly([])}}}
  renderWorld(dt);
  if(MODE==='game'&&!G.over){drawHUD();drawPanel();drawTutorial()}
  if(MODE==='game')drawToasts(dt);
  if(SCR||MODE!=='game'){nB=0;menuScroll(drawOverlay,dt)}else{UI.sy=0;UI.smax=0}
  if(UI.pad&&MODE==='game'&&!SCR)drawPadCursor()}
 if(UI.conf){nB=0;drawConfirm()}
 if(UI.pad)drawPadFocus()}
// ---------- boot ----------
function boot(){loadOpts();buildSprites();buildDecals();resize();MODE='title';SCR='main';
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
 window.addEventListener('pagehide',bgPause);
 setInterval(()=>{if(MODE==='game'&&G&&!G.over&&!SCR&&!G.bot&&Date.now()-(G.autoT||0)>120000)autosave()},15000);
 setInterval(()=>watchdog(false),250);lastFrameAt=performance.now();rafId=requestAnimationFrame(frame);booted=1}
boot();
