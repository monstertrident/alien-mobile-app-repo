// ===================== SCREENS & MENUS =====================
function mW(){return Math.min(W-14-SAFE.l-SAFE.r,170)}
function mX(){return((W-mW())>>1)+((SAFE.l-SAFE.r)>>1)}
function bH(){return L.btnH+4}
function dimBg(a,c){ctx.save();uiBase();ctx.fillStyle=c||'#07030b';ctx.globalAlpha=a;ctx.fillRect(0,0,W,H);ctx.restore()}
// menus taller than the screen (landscape) scroll: drag, mouse wheel or D-pad
function menuScroll(fn,dt){const key=MODE+'|'+SCR;if(UI.sk!==key){UI.sk=key;UI.sy=0;UI.smax=0}
 const sy=Math.round(UI.sy||0);UI.mTrack=1;UI.mY=0;BOY=-sy;ctx.save();ctx.translate(0,-sy);try{fn(dt)}finally{ctx.restore();BOY=0;UI.mTrack=0}
 UI.smax=Math.max(0,UI.mY+6+SAFE.b-H);if(UI.sy>UI.smax)UI.sy=UI.smax;
 if(UI.smax>0){const th=Math.max(12,H*H/(H+UI.smax)),ty=(UI.sy/UI.smax)*(H-th);ctx.fillStyle='rgba(122,74,176,.8)';ctx.fillRect(W-3-SAFE.r,ty,2,th);
  if(UI.sy<UI.smax-2&&((NOW*2)|0)%2){const x=W-12-SAFE.r,y=H-SAFE.b-8;ctx.fillStyle=UIC.wa;for(let i=0;i<4;i++)ctx.fillRect(x-3+i,y+i,7-i*2,1)}}}
function mbtn(y,label,act,arg,fl,sub,subc){button(mX(),y,mW(),bH(),label,act,arg,fl,sub,subc);return y+bH()+5}
function hTitle(s,y,col){const sc=tw(s,2)<=W-8?2:1;txt(s,W>>1,y,col||UIC.ac,sc,1,UIC.sh);return y+(sc===2?14:8)}
function fmtAgo(ms){const s=Math.max(0,(Date.now()-ms)/1000);return s<60?'JUST NOW':s<3600?Math.floor(s/60)+'M AGO':s<86400?Math.floor(s/3600)+'H AGO':Math.floor(s/86400)+'D AGO'}
// one line describing a save slot (meta from slotMeta); old v1/v2 saves cannot be loaded any more
function metaStr(m,ago,mw){if(!m)return'EMPTY';if(m.bad)return'DAMAGED SAVE';if(m.old)return'OLD VERSION SAVE';if(m.uni)return uniMetaStr(m,ago,mw);const a=ago&&m.at?' - '+fmtAgo(m.at):'',dn=DIFF[clamp(m.d|0,0,DIFF.length-1)].nm,
 lv=m.side?'T'+ROMAN[m.tech|0]:'LV'+(m.lv|0),sd=m.side?'VERTX':'BROOD',tm=fmtT(m.t|0),wn=m.won?' WON':'';
 let s=sd+' '+dn+' '+lv+' '+tm+wn+a;if(mw&&tw(s)>mw)s=sd+' '+dn.slice(0,3)+' '+lv+wn+a;if(mw&&tw(s)>mw)s=sd+' '+dn.slice(0,3)+a;return s}
// a universe slot: side, worlds held, difficulty, state (longest form that fits mw)
function uniMetaStr(m,ago,mw){const a=ago&&m.at?' - '+fmtAgo(m.at):'',dn=DIFF[clamp(m.d|0,0,DIFF.length-1)].nm,sd=m.side?'VERTX':'BROOD',w=' '+(m.own|0)+'/'+(m.tot|0),
 st=m.st==='lost'?' LOST':m.st==='won'?' CONQUERED':m.bat?' IN BATTLE':'',c=[sd+' -'+w+' WORLDS - '+dn+st+a,sd+w+' '+dn+st+a,sd+w+' '+dn.slice(0,3)+st+a,sd+w+st+a,sd+w+st];
 for(const s of c)if(!mw||tw(s)<=mw)return s;return c[c.length-1]}
function confirmBox(a,b,yes,yl,danger){UI.conf={a:a,b:b||'',yes:yes,yl:yl||'YES',danger:!!danger};sfx('ui')}
function drawConfirm(){const c=UI.conf;dimBg(.75);const w=mW(),x=mX(),lines=wrap(c.b,w-12),h=24+lines.length*7+bH(),y=((H-h)>>1);
 panel(x,y,w,h,UIC.pn,c.danger?UIC.dn:UIC.bd2);txt(c.a,W>>1,y+6,c.danger?UIC.dn:UIC.wa,1,1);lines.forEach((l,i)=>txt(l,W>>1,y+15+i*7,UIC.tx,1,1));
 const bw=(w-14)>>1,by=y+h-bH()-4;button(x+4,by,bw,bH(),c.yl,'cyes',0,c.danger?16:32);button(x+w-4-bw,by,bw,bH(),'NO','cno',0,0)}
function firstEmptySlot(){for(let i=1;i<=3;i++)if(!sGet(SLOTK[i]))return i;return 1}
// ---------- title ----------
function drawTitleScreens(dt){if(CMPSCR[SCR]){cmpScreen(SCR,dt);return}if(SCR&&SCR!=='main')dimBg(.72);switch(SCR){case'new':scrNew();break;case'load':scrLoad();break;case'options':scrOptions();break;case'help':scrHelp();break;case'ulog':ulDraw();break;default:scrMain()}}
function txtParts(P,cx,y){const s=P.map(p=>p[0]).join('');let x=Math.round(cx-Math.floor(tw(s)/2));txt0(s,x,Math.round(y)+1,UIC.sh,1);for(const p of P){txt0(p[0],x,Math.round(y),p[1],1);x+=p[0].length*4}}
function scrMain(){const ly=L.top+Math.round(H*.08),lh=drawLogo(ly);let y=ly+lh+7;
 txtParts([['HUMAN','#4fe3ff'],[' OR ',UIC.dim],['MONSTER','#ff5fae'],['?',UIC.dim]],W>>1,y);y+=8;txt('PURGE THE HIVE OR DEVOUR THE INVADERS.',W>>1,y,UIC.dim,1,1,UIC.sh);
 y=Math.max(y+16,Math.round(H*.4));const m=slotMeta('xbA');
 if(m&&!m.bad&&!m.old)y=mbtn(y,'CONTINUE','cont',0,32,metaStr(m,true,mW()-6),'#d4ff9a');
 y=mbtn(y,'NEW GAME','new',0,m&&!m.bad&&!m.old?0:32,'A NEW UNIVERSE: VERTX OR THE BROOD',UIC.dim);
 y=mbtn(y,'LOAD GAME','load',0,0,'3 UNIVERSE SLOTS',UIC.dim);
 const hw=(mW()-4)>>1;button(mX(),y,hw,bH(),'OPTIONS','opts',0,0);button(mX()+mW()-hw,y,hw,bH(),'HOW TO PLAY','help',0,0);ulTitleBtn(y+bH());
 const f0=H-SAFE.b-(L.btnH>24?20:16),fy=Math.max(f0,y+bH()+5);if(fy>f0)UI.mY=Math.max(UI.mY,fy+14);const sl=storageLabel(),vl='V'+UL_VERSION+'  -  TAP ANYWHERE FOR SOUND',fw=Math.max(tw(sl),tw(vl))+10;ctx.fillStyle='rgba(8,2,14,.55)';ctx.fillRect((W-fw)>>1,fy-3,fw,17);txt(sl,W>>1,fy,NATIVE||LS_OK?UIC.dim:UIC.wa,1,1,UIC.sh);txt(vl,W>>1,fy+8,'#8f7fb0',1,1,UIC.sh)}
// VERTX is the first choice (left, and picked unless the brood was chosen); both sides offer the guide for the first battle
function scrNew(){const hm=UI.newMode!=='brood',two=L.land&&W-SAFE.l-SAFE.r>=400,g=3;let y=L.top+10;y=hTitle('NEW UNIVERSE',y);const y0=y;
 // landscape: two columns (side, difficulty and story left; tutorial, slot and BEGIN right) so BEGIN stays on screen
 const w=two?Math.min(210,(W-SAFE.l-SAFE.r-30)>>1):mW(),x=two?((W-w*2-14)>>1)+((SAFE.l-SAFE.r)>>1):mX();
 txt('PLAY AS',x,y+2,UIC.dim);y+=10;{const b2=(w-g)>>1;button(x,y,b2,bH()+4,'VERTX','nmode','human',hm?4:0,'THE CONSORTIUM',hm?'#4fe3ff':UIC.dim);button(x+b2+g,y,b2,bH()+4,'THE BROOD','nmode','brood',hm?0:4,'ALIEN QUEEN',hm?UIC.dim:'#ff8fd0')}y+=bH()+10;
 txt('DIFFICULTY',x,y+2,UIC.dim);y+=10;const nd=DIFF.length,bw4=Math.floor((w-g*(nd-1))/nd),bw3=Math.floor((w-g*2)/3);
 for(let i=0;i<nd;i++)button(x+i*(bw4+g),y,bw4,bH(),tw(DIFF[i].nm)<=bw4-4?DIFF[i].nm:DIFF[i].nm.slice(0,4),'diff',i,(UI.newDiff===i?4:0)|(DIFF[i].ext?16:0));y+=bH()+4;
 const dl=wrap(DIFF[UI.newDiff].ds,w),np=CMP_NP[UI.newDiff]||CMP_NP[1];dl.forEach((l,i)=>txt(l,x,y+i*7,UI.newDiff>=2?UIC.dn:UI.newDiff===0?UIC.ac:UIC.wa));y+=dl.length*7+1;
 txt('A STAR SYSTEM OF '+np[0]+'-'+np[1]+' WORLDS',x,y,UIC.dim);y+=10;
 {const il=wrap(hm?'THE BOARD SENT YOU WITH A FLEET OF 3 MOTHERSHIPS AND A BIG BUDGET. CLEAR GROUND, KILL THE HIVE HEART AND THE QUEEN, TAKE THE SYSTEM WORLD BY WORLD. FIRST TARGET: O-187.'
  :'SEEDSTONES FELL ON 3 WORLDS OF THE SYSTEM. VERTX COMES FOR O-187 FIRST. GROW THE HIVE, DOWN THEIR MOTHERSHIPS, THEN TAKE THE SYSTEM WORLD BY WORLD.',w);il.forEach((l,i)=>txt(l,x,y+i*7,hm?'#4fe3ff':'#ff8fd0'));y+=il.length*7+6}
 let cx=x;if(two){cx=x+w+14;y=y0}
 txt('TUTORIAL',cx,y+2,UIC.dim);txt(hm?'GUIDES YOUR FIRST VERTX BATTLE':'GUIDES YOUR FIRST BROOD BATTLE',cx+w,y+2,UIC.dk,1,2);y+=10;{const bw2=(w-g)>>1;
 button(cx,y,bw2,bH(),'TUTORIAL ON','tut',1,UI.newTut?4:0);button(cx+bw2+g,y,bw2,bH(),'TUTORIAL OFF','tut',0,UI.newTut?0:4);y+=bH()+10}
 txt('SAVE SLOT',cx,y+2,UIC.dim);y+=10;
 for(let i=1;i<=3;i++){const m=slotMeta(SLOTK[i]);button(cx+(i-1)*(bw3+g),y,bw3,bH()+4,'SLOT '+i,'slot',i,UI.newSlot===i?4:0,m?(m.bad?'DAMAGED':m.old?'OLD':(m.side?'VX ':'BR ')+(m.uni?(m.own|0)+'/'+(m.tot|0):DIFF[clamp(m.d|0,0,DIFF.length-1)].nm.slice(0,3))):'EMPTY',m?UIC.wa:UIC.dim)}
 y+=bH()+8;const om=slotMeta(SLOTK[UI.newSlot]);if(om)txt('SLOT '+UI.newSlot+' WILL BE OVERWRITTEN',two?cx+(w>>1):W>>1,y,UIC.wa,1,1);y+=10;
 if(two){y=Math.max(y,H-SAFE.b-bH()*2-14);button(cx,y,w,bH(),'BEGIN','begin',0,32,'CREATE THE UNIVERSE','#d4ff9a');y+=bH()+5;button(cx,y,w,bH(),'BACK','back',0,0);return}
 y=Math.max(y,H-SAFE.b-bH()*2-16);y=mbtn(y,'BEGIN','begin',0,32,'CREATE THE UNIVERSE','#d4ff9a');mbtn(y,'BACK','back',0,0)}
function scrLoad(){let y=L.top+10;y=hTitle('LOAD GAME',y);const x=mX(),w=mW(),sw=30,am=slotMeta('xbA',1),ptr=am&&am.ptr,rows=ptr?[['xb1','SLOT 1'],['xb2','SLOT 2'],['xb3','SLOT 3']]:[['xbA','AUTOSAVE'],['xb1','SLOT 1'],['xb2','SLOT 2'],['xb3','SLOT 3']];
 txt(ptr?'EACH SLOT HOLDS ONE UNIVERSE':'AUTOSAVE = YOUR LAST PLAYED GAME',W>>1,y,UIC.dim,1,1);y+=10;
 for(const[k0,lb0]of rows){const k=k0,m=slotMeta(k),bw=w-(m?(sw+3)*2:0),last=ptr&&am.ptr===k;let lb=lb0;
  if(m&&m.uni){lb=lb0+' - '+m.sys;if(tw(lb)>bw-6)lb=lb0}
  const ok=m&&!m.bad&&!m.old;button(x,y,bw,bH()+4,lb,ok?'loadk':'none',k,ok?(k==='xbA'||last?32:0):1,metaStr(m,true,bw-6),m?(m.bad||m.old?UIC.dn:'#d4ff9a'):UIC.dk);
  if(m){button(x+bw+3,y,sw,bH()+4,'EXP',ok?'exp':'none',k,ok?0:1,'CODE',UIC.dim);button(x+bw+3+sw+3,y,sw,bH()+4,'DEL','del',k,16)}y+=bH()+9}
 y+=2;y=mbtn(y,'IMPORT SAVE CODE','import',0,0,'PASTE A BACKUP CODE',UIC.dim);
 const sl=wrap(storageLabel()+'. EXPORT GIVES A TEXT CODE YOU CAN KEEP IN NOTES AS A BACKUP.',w);sl.forEach((l,i)=>txt(l,W>>1,y+i*7,UIC.dim,1,1));y+=sl.length*7+6;
 y=Math.max(y,H-SAFE.b-bH()-10);mbtn(y,'BACK','back',0,0)}
function volRow(y,lb,k){const x=mX(),w=mW(),b=bH(),v=auLv(k),bx=x+b+4,bw=w-b*2-8,seg=Math.floor((bw-12)/10);
 button(x,y,b,b,'-','vol',k+':-1',v<=0?1:0);button(x+w-b,y,b,b,'+','vol',k+':1',v>=10?1:0);panel(bx,y,bw,b,'#140a1f',UIC.bd);
 txt(lb+': '+(v?v+'/10':'OFF'),bx+(bw>>1),y+4,v?UIC.tx:UIC.dim,1,1);for(let i=0;i<10;i++)uiBar(bx+6+i*seg,y+b-8,Math.max(1,seg-1),3,i<v?1:0,k==='mus'?'#ff5fae':'#7cff4f','#2a1a3a',0);return y+b+5}
function scrOptions(){if(MODE!=='title')dimBg(.88);let y=L.top+10;y=hTitle('OPTIONS',y);const on=v=>v?'ON':'OFF';
 y=volRow(y,'MUSIC','mus');y=volRow(y,'SOUND FX','sfx');
 y=mbtn(y,'HD ART WHEN ZOOMED: '+on(OPT.hd),'opt','hd',OPT.hd?4:0,'SMOOTH HIGH-DETAIL SPRITES AND GROUND',UIC.dim);y=mbtn(y,'SCREEN QUALITY: '+(OPT.hq?'HIGH':'BATTERY'),'opt','hq',OPT.hq?4:0,OPT.hq?'SHARPEST PICTURE':'FEWER PIXELS, LESS BATTERY',UIC.dim);
 y=mbtn(y,'CRT SCANLINES: '+on(OPT.crt),'opt','crt',OPT.crt?4:0);y=mbtn(y,'SCREEN SHAKE: '+on(OPT.shake),'opt','shake',OPT.shake?4:0);
 y=mbtn(y,'HINT LINE: '+on(OPT.tips),'opt','tips',OPT.tips?4:0);y=mbtn(y,'HUD TOP MARGIN: '+(OPT.topPad|0),'toppad',0,0,'RAISE IF A CLOSE BUTTON COVERS THE TOP BAR',UIC.dim);
 const nl=wrap('IPHONE SILENT SWITCH MAY MUTE GAME SOUND.',mW());nl.forEach((l,i)=>txt(l,W>>1,y+i*7,UIC.dim,1,1));y+=nl.length*7+8;
 y=Math.max(y,H-SAFE.b-bH()-10);mbtn(y,'BACK','back',0,0)}
// ---------- help (HOW TO PLAY) ----------
// Four sections the player picks from: VERTX, XENOBROOD (the brood), BOTH SIDES (controls, fog of war, the universe) and
// the GLOSSARY (one line per thing on the planet and per structure; each glossary page fits a phone screen without scrolling).
// A section may carry sh, a shorter name for narrow tabs.
// A page is {t:title, l:[[icon,text,colour?],...]}. icon: a sprite name; several names joined by | draw the first one that
// exists (so sprites other modules add later show up); '@#rrggbb' draws a small world in that colour ('*' after it adds the
// Dreadcrown skull); '' draws nothing. Texts use the pixel font: UPPERCASE, no apostrophes, no ampersand.
const HELPS=[
 {nm:'VERTX',sub:'THE CONSORTIUM',c:'#4fe3ff',ic:'marine',p:[
  {t:'THE MISSION',l:[['hq','YOU COMMAND THE VERTX CONSORTIUM. THE BOARD GAVE YOU A FLEET OF MOTHERSHIPS AND A BIG BUDGET TO TAKE THIS STAR SYSTEM FROM THE BROOD.'],
   ['heart','WIN A BATTLE: KILL THE HIVE HEART AND THE QUEEN AT THE SAME TIME. A DEAD QUEEN HATCHES AGAIN AT A LIVING HEART 75 SECONDS LATER, AND A LIVING QUEEN CAN PLANT A NEW HEART.'],
   ['i_skull','LOSE A BATTLE: YOUR MOTHERSHIP IS SHOT DOWN IN ORBIT.'],
   ['raider','THE HIVE HAD A HEAD START BEFORE YOU ARRIVED. YOUR FIRST SQUAD LANDS FAR FROM IT: SCOUT TO FIND IT.']]},
  {t:'FIRST STEPS',l:[['marine','1. YOUR FIRST SQUAD LANDS: 5 MARINES, 2 ENGINEERS AND A MEDIC.'],['flamer','2. SEND THEM TO A SPOT AWAY FROM THE CREEP. TAP CLEAR AND HOLD THE ZONE UNTIL IT BURNS CLEAN.'],
   ['hq','3. AN ENGINEER BUILDS A COMMAND POST THERE: MORE CREDITS AND A RING TO BUILD IN.'],['dropship','4. BUY MORE TROOPS ON THE SHIP. SEND A RAIDER TO FIND THE HIVE.'],
   ['sniper','5. PUSH IN WITH A STRONG ARMY. KILL THE HEART AND THE QUEEN.'],['','THE GUIDE (NEW GAME > TUTORIAL ON) WALKS YOU THROUGH YOUR FIRST BATTLE.',UIC.dim]]},
  {t:'THE SHIP',l:[['dropship','TAP SHIP (KEY T). DROP TAB: BUY TROOPS INTO THE MANIFEST (6 SEATS), THEN LAUNCH. HOLD A TROOP TO READ WHAT IT DOES.'],
   ['flag','LAUNCH LANDS AT YOUR RALLY POINT, ELSE A COMMAND POST, ELSE THE LANDING ZONE. PICK SPOT: TAP THE MAP, THEN LAND. NEVER CLOSER THAN '+VXDROPR+' TO THE HIVE HEART.'],
   ['dropship','UP TO 3 DROPSHIPS FLY AT ONCE. THEY ARE EXPOSED WHILE THEY UNLOAD.'],
   ['','CREDITS: 0.8 PER SECOND FROM THE SHIP, +1.4 PER COMMAND POST, +1 PER OUTPOST. BOARD FUNDING ADDS 2 MORE FOR THE FIRST 5 MINUTES. KILLS PAY BOUNTIES.'],
   ['','ARMORY: RIFLING, PLATING AND NANOMEDS FOR EVERY TROOP. TECH: SHIP LEVELS I TO V UNLOCK TROOPS, BUILDINGS AND A BIGGER TROOP LIMIT.']]},
  {t:'TROOPS',l:['marine','raider','medic','engineer'].map(u=>[u,DEF[u].nm+' ('+HCOST[u]+'): '+HROLE[u][1]])},
  {t:'SPECIALISTS',l:['flamer','arc','sniper'].map(u=>[u,DEF[u].nm+' (TECH II, '+HCOST[u]+'): '+HROLE[u][1]]).concat([['','HOLD ANY TROOP ON THE SHIP SCREEN TO SEE ITS NUMBERS.',UIC.dim]])},
  {t:'HEAVY UNITS',l:[['mech','WALKER (TECH III, '+HCOST.mech+'): '+HROLE.mech[1]],['jeep','JEEP (TECH III, '+HCOST.jeep+'): A FAST HOVER TRANSPORT FOR 6 INFANTRY. NO GUN. SEE THE JEEP.'],['gunship','GUNSHIP (TECH IV, '+HCOST.gunship+'): '+HROLE.gunship[1]],
   ['warhawk','WARHAWK (TECH V, FLEET TAB): A COMBAT SHIP. DEFEND KEEPS IT BY THE MOTHERSHIP, STRIKE SENDS IT DOWN TO THE PLANET. DROPS 3 MARINES WHEN SHOT DOWN.']]},
  {t:'HOLD GROUND',l:[['marine','ROOTMAT, A LIVING FUNGUS WEB, EATS FOUNDATIONS. SELECT TROOPS, TAP CLEAR (KEY U), MOVE THE RING OFF THE CREEP, THEN PURGE.'],
   ['flamer','HOLD THE ZONE WITH 2 OR MORE ARMED TROOPS AND NO BROOD INSIDE UNTIL IT BURNS CLEAN (ABOUT 25 S). MORE TROOPS BURN FASTER.'],
   ['hq','ENGINEERS BUILD A COMMAND POST (300) ON CLEARED GROUND, FAR FROM THE HEART. IT EARNS CREDITS, IS A LANDING POINT, AND ITS FIELD LINK GIVES TROOPS NEAR IT +5% DAMAGE AND HEALTH.'],
   ['turret','TURRETS, OUTPOSTS, PYLONS, FENCES AND GATES ONLY GO UP INSIDE THE RING OF A COMMAND POST, OR OF A WATCH TOWER MK II. THE FORWARD OUTPOSTS UPGRADE LETS AN OUTPOST GO UP ON ANY CLEARED GROUND.'],
   ['gate_c','FENCES STOP EVERYONE. GATES LET VERTX THROUGH AND STOP THE BROOD UNTIL IT BREAKS THEM. BUILD > WALL: DRAG FROM THE FENCE CURSOR TO LAY A LINE. ROTATE: KEY O. GATE (KEY I) SWITCHES TO A GATE.']]},
  {t:'UPGRADE AND SELL',l:[['hq','CP MK II: SELECT A FINISHED COMMAND POST, TAP UPGRD. NEEDS SHIP LEVEL IV (TECH IV) AND 250 CREDITS. AFTER A 25 S REFIT ITS RING IS 25% WIDER, IT HAS +50% HEALTH AND A STRONGER GUN.'],
   ['turret','TURRET MK II ('+BLDC.tur[2].cost+' CR) AND MK III ('+BLDC.tur[3].cost+' CR, SHIP LEVEL III): UNLOCK THEM WITH TURRET SCHEMATICS IN THE UPGRADE TREE, THEN SELECT A TURRET AND TAP UPGRD. IT KEEPS SHOOTING WHILE IT REFITS.'],
   ['outpost','SELL: SELECT ONE OF YOUR BUILDINGS, TAP SELL, THEN SURE? (OR HOLD SELL, OR PRESS DELETE TWICE). YOU GET 50% OF ITS COST BACK, LESS IF IT IS DAMAGED. AN UNFINISHED SITE RETURNS 75% OF WHAT WAS PAID. NOT WHILE IT IS UNDER FIRE.'],
   ['','THE LONG-RANGE COMMS UPGRADE MAKES EVERY COMMAND POST RING 10% WIDER PER LEVEL.',UIC.dim]]},
  {t:'DEMOLISH',l:[['engineer','ROCKS AND TREES BLOCK THE WAY. SELECT ENGINEERS, TAP DEMOLISH, (KEY D), THEN TAP A ROCK, A TREE OR A HIVE BLISTER. THEY PLANT CHARGES, STEP CLEAR AND BLOW IT UP. STAND CLEAR OF THE BLAST.'],
   ['','IT COSTS 20 TO 50 CREDITS BY SIZE. DEMOLISH CAN ALSO BURN A BROOD FUNGUS NODE (30): IT STAYS SCORCHED FOR A WHILE.'],
   ['','HIVE BLISTERS ARE ROCKS AND TREES THE BROOD OVERGREW. THE BROOD WALKS OVER THEM, YOU DO NOT. SHOOT OR DEMOLISH THEM, BUT SKITTERS WAIT INSIDE AND BURST OUT. THEY WITHER AFTER '+WTC.bl.wither+' S.'],
   ['','ROCKS NEVER COME BACK. TREES AND PLANTS REGROW AFTER A WHILE WHEN NO VERTX UNIT OR BUILDING IS NEAR, FASTER ON THE CREEP.']]},
  {t:'WATCH TOWER',l:[['watch','WATCH TOWER (SHIP LEVEL '+ROMAN[WTC.tw.lv]+', '+WTC.tw.cost+' CR): ENGINEERS BUILD IT ON CLEARED GROUND, OUTSIDE EVERY COMMAND POST RING AND '+WTC.tw.minD+' FROM ANOTHER TOWER. NO INCOME, NOT A LANDING POINT.'],
   ['sniper',WTC.tw.gar+' SNIPERS ON THE DECK SHOOT THE BROOD YOU SEE UP TO '+WTC.tw.rng+' AWAY. THEY TAKE NO TROOP LIMIT. THE TOWER SEES '+WTC.tw.sight+' ALL AROUND.'],
   ['i_dna|flag','SEARCHLIGHT: A BEAM '+WTC.tw.beam+' LONG SWEEPS AROUND ONCE EVERY '+WTC.tw.turn+' S. IT LIGHTS UP THE FOG AND MARKS THE BROOD IT TOUCHES SPOTTED FOR '+WTC.tw.spot+' S.'],
   ['watch2','MK II ('+WTC.tw2.cost+' CR, '+WTC.tw2.t+' S): '+WTC.tw2.gar+' SNIPERS, +25% HEALTH AND A BUILD RING ('+WTC.tw2.ring+') FOR '+WTC.tw2.slots+' BUILDINGS. FENCES AND GATES IN IT ARE FREE. AT MOST '+WTC.tw2.max+' (WATCH NETWORK: '+(WTC.tw2.max+1)+').']]},
  {t:'THE JEEP',l:[['jeep','JEEP (SHIP LEVEL '+ROMAN[WTC.jeep.lv]+', '+WTC.jeep.cost+' CR, '+WTC.jeep.seats+' SEATS): A FAST HOVER TRANSPORT, TWICE AS FAST AS A MARINE. '+WTC.jeep.hp+' HEALTH, ARMOR '+WTC.jeep.ar+', NO GUN.'],
   ['marine','LOAD: SELECT INFANTRY AND TAP THE JEEP (OR RIGHT-CLICK IT), OR TAP LOAD (KEY L). LOAD ON A JEEP ALONE CALLS THE INFANTRY NEAR IT. '+WTC.jeep.cap+' PLACES.'],
   ['medic','UNLOAD (KEY J): THEY STEP OUT ONE BY ONE. PASSENGERS ARE SAFE BUT COUNT IN YOUR TROOP LIMIT. IF THE JEEP DIES THEY ARE THROWN OUT AND HURT.'],
   ['jeep2','JEEP MK II (SHIP LEVEL '+ROMAN[WTC.jeep2.lv]+', '+WTC.jeep2.cost+' CR, '+WTC.jeep2.t+' S): BRING IT INTO A COMMAND POST RING, TAP UPGRD. A ROBOT TURRET FIRES ON THE MOVE (RANGE '+WTC.jeep2.rng+'), +20% HEALTH.'],
   ['','CONTROLLER: HOLD LT AND PRESS Y TO LOAD OR UNLOAD.',UIC.dim]]},
  {t:'ORBIT',l:[['i_skull','WITH NOTHING SELECTED, OR ON THE ORBIT TAB: ORBITAL STRIKE (80, KEY R) BLASTS A CIRCLE, TURRET POD (70, KEY C) DROPS A READY TURRET OFF THE CREEP, MEDEVAC (60, KEY V) HEALS EVERY TROOP 60%. TECH IV ARMS HEAVY STRIKES.'],
   ['aegis','2 AEGIS SHIPS GUARD THE MOTHERSHIP: EACH TAKES 35% OF THE HITS AIMED AT IT. A DYING AEGIS EXPLODES AND DROPS 5 MARINES AND A WALKER.'],
   ['','THE MOTHERSHIP REPAIRS ITSELF, UP TO 25% OF ITS HEALTH PER BATTLE. STIM (TECH III, KEY F): SELECTED INFANTRY FIGHT HARDER FOR 7 S.']]},
  {t:'COMMANDER + CITADEL',l:[['citadel|hq','ON THE VERTX DREADCROWN, YOUR HOME WORLD, STANDS THE COMMAND CITADEL: HUGE, VERY TOUGH, WITH ITS OWN GUNS. WHILE IT STANDS YOU MAY BUILD ANYWHERE ON THAT WORLD.'],
   ['commander|marine','WHEN THE CITADEL FALLS THE COMMANDER WALKS OUT: A SMALL OFFICER WITH A PISTOL. TROOPS NEAR HIM GET +20% DAMAGE (RALLY). IF HE DIES THE BATTLE IS LOST, AND THE DREADCROWN WITH IT.'],
   ['i_rank','WHILE THE COMMANDER LIVES, A BATTLE HAS A 25% CHANCE OF A COMMANDER DISCOUNT: EVERY VERTX BUILDING 40% CHEAPER THERE.']]},
  {t:'MOTHERSHIPS',l:[['dropship','YOUR FLEET HAS 3 MOTHERSHIPS (RESERVE FLEET IN THE UPGRADE TREE ADDS ONE). YOU LOSE ONE EACH TIME YOUR MOTHERSHIP IS DESTROYED IN A BATTLE, ATTACKING OR DEFENDING.'],
   ['i_skull','WITH NO MOTHERSHIP LEFT THE BOARD GIVES UP AND THE BROOD WINS THE SYSTEM. YOU WIN IT WHEN THE BROOD HOLDS NO WORLD.'],
   ['seedstone','YOU ATTACK FROM ORBIT WITH DROPSHIPS. THE BROOD ATTACKS YOUR WORLDS WITH A METEOR SHOWER: DEFEND WITH YOUR BASE AND THE MOTHERSHIP OVERHEAD.']]},
  {t:'KNOW THE BROOD',l:[['skitter','SKITTERS SWARM: FLAMERS AND ARC TROOPERS MELT THEM.'],['brute','BRUTES AND THE QUEEN ARE BIG: SNIPERS HIT THEM HARD. ROYAL BROOD GUARD THE QUEEN AND SHRUG OFF THEIR FIRST HITS.'],
   ['borer','BORERS TUNNEL UNDER FENCES AND WRECK BUILDINGS.'],['reaver','AN ASCENDED HEART BREEDS SUPER BROODS THAT FLY UP TO YOUR MOTHERSHIP. BRING TROOPS THAT HIT FLYERS, AND WARHAWKS.'],
   ['empress|queen8','THE EMPRESS OF THE BROOD DREADCROWN CAN TURN NEARBY TROOPS AGAINST YOU FOR 20 S: SPREAD OUT.'],['drone','THE HIVE SEES EVERYTHING ON ITS CREEP.']]}]},
 {nm:'XENOBROOD',sh:'BROOD',sub:'THE BROOD',c:'#ff8fd0',ic:'queen1',p:[
  {t:'THE HUNT',l:[['queen3','YOU ARE THE ALIEN QUEEN. IF SHE DIES, A NEW QUEEN HATCHES AT THE HIVE HEART 75 SECONDS LATER.'],
   ['heart','LOSE THE HEART AND THE QUEEN AT THE SAME TIME AND THE HIVE FALLS. A LIVING QUEEN CAN PLANT A NEW HEART.'],
   ['seedstone','A SEEDSTONE CARRIES A YOUNG QUEEN AND 2 ROYAL GUARDS. THE HIVE GROWS UNSEEN FOR A WHILE (VERTX IN M:SS ON TOP), THEN THE VERTX MOTHERSHIP FINDS IT AND LANDS TROOPS.'],
   ['i_skull','SHOOT DOWN THE MOTHERSHIP IN ORBIT TO WIN.']]},
  {t:'FIRST STEPS',l:[['egg','1. LAY EGGS (EGG) AND MORPH THE LARVAE INTO DRONES. MORE DRONES, MORE BIOMASS.'],['sac','2. SELECT A DRONE, TAP BUILD: A BROOD SAC FOR SUPPLY, A GENE POOL TO EVOLVE.'],
   ['skitter','3. MORPH SKITTERS AND SPITTERS BEFORE VERTX ARRIVES.'],['spitter','4. HIT THEIR CLEARING ZONES AND YOUNG COMMAND POSTS. DNA AND QUEEN LEVELS FOLLOW.'],
   ['reaver','5. ASCEND THE HEART AND SEND SUPER BROODS UP TO THE MOTHERSHIP.'],['','THE GUIDE (NEW GAME > TUTORIAL ON) WALKS YOU THROUGH YOUR FIRST BATTLE.',UIC.dim]]},
  {t:'EGGS AND LARVAE',l:[['egg','EGGS COST 10 BIOMASS AND NO SUPPLY. EGG X/Y ON TOP: 10 EGGS, +2 PER QUEEN LEVEL ABOVE 1. INVADERS NEAR AN EGG MAKE IT HATCH EARLY AND WEAK.'],
   ['larva','LARVAE TAKE NO SUPPLY, BUT YOU MAY HOLD ONLY SO MANY: LARVA X/Y IS 10, +1 PER BROOD SAC (+2 PER BROOD NURSERY UPGRADE). A READY EGG WAITS FOR A FREE LARVA SLOT.'],
   ['skitter','SELECT LARVAE AND PICK A CASTE. MORPHING FREES THE LARVA SLOT AND TAKES SUPPLY: DRONE 1, SKITTER 1, SPITTER 2 AND SO ON. NO SUPPLY, NO MORPH.'],
   ['i_sup','SUPPLY X/Y LIMITS YOUR BROOD. BROOD SACS AND QUEEN LEVELS RAISE IT.']]},
  {t:'AUTO-LAY',l:[['egg','THE AUTO-LAY BUTTON (KEY A) HAS 3 MODES. TAP IT TO CYCLE.'],['','OFF: YOU LAY BY HAND (EGG, KEY E).'],
   ['','AUTO: THE QUEEN LAYS WHILE THE NEW LARVAE WILL HAVE A FREE LARVA SLOT. THE SMART MODE: NO BIOMASS WASTED ON WAITING EGGS.'],
   ['','FILL: THE QUEEN LAYS UNTIL THE EGG LIMIT IS FULL, LARVA ROOM OR NOT. THE EGGS WAIT TO HATCH. GOOD BEFORE A BIG FIGHT.'],
   ['larva','HOLD A CASTE BUTTON TO AUTO-MORPH: EVERY NEW LARVA BECOMES THAT CASTE.']]},
  {t:'BIOMASS AND DNA',l:[['drone','DRONES GATHER GLOWING FUNGUS FOR BIOMASS. WHEN THE NEAR FUNGUS RUNS DRY, PLANT A GUT PIT BY FAR FUNGUS.'],
   ['fungus1','PICKED FUNGUS GROWS BACK, FASTER ON YOUR CREEP, BUT NOT WHILE VERTX STAND ON IT.'],
   ['i_dna','SLAIN INVADERS DROP DNA. RAZE OUTPOSTS AND COMMAND POSTS FOR A LOT. SPEND DNA ON EVOLUTION AT THE GENE POOL.'],
   ['i_crest','THE QUEEN LEVELS UP AS THE HIVE THRIVES (8 LEVELS): NEW CASTES AND POWERS.']]},
  {t:'CASTES',l:[['skitter','SKITTER: CHEAP, FAST BITER. STRONG IN SWARMS.'],['spitter','SPITTER (LV2): SPITS ACID FROM RANGE. HITS FLYERS.'],['brute','BRUTE (LV3): HUGE AND ARMORED. SMASHES WALKERS.'],
   ['borer','BORER (LV4): TUNNELS UNDER THE GROUND AND FENCES AND WRECKS BUILDINGS.'],['royal','ROYAL BROOD: GUARDS OF THE QUEEN. THEY CANNOT BE COMMANDED.'],
   ['pool','GENE POOL: EVERY CASTE CAN TAKE ONE OF TWO MUTATIONS, PLUS CHITIN, CLAW AND ACID GENES.']]},
  {t:'HIVE BUILDINGS',l:[['sac','BROOD SAC: +6 SUPPLY AND ONE MORE LARVA SLOT.'],['pit','GUT PIT: PLANT IT ANYWHERE, EVEN OFF CREEP. DRONES DROP BIOMASS HERE. GROWS NEW CREEP.'],
   ['tower','SPORE TOWER: SHOOTS SPORES AT GROUND AND AIR. VENOM STRAINS IN THE UPGRADE TREE UNLOCK TOWER II ('+BLDC.tow[2].cost+' BIOMASS) AND III ('+BLDC.tow[3].cost+', QUEEN LV4): SELECT A TOWER, TAP EVOLVE.'],
   ['pool','GENE POOL: UNLOCKS EVOLUTION. ONLY ONE.'],['burrow','BURROW: BUILD TWO. YOUR BROOD TUNNELS BETWEEN THEM.'],['','ALL OTHER STRUCTURES MUST GROW ON CREEP. SELECT A DRONE, TAP BUILD.']]},
  {t:'OVERGROW AND SELL',l:[['drone','ROCKS AND TREES BLOCK THE WAY. SELECT DRONES, TAP OVERGROW (KEY O), THEN TAP A ROCK OR A TREE: THE DRONES TURN IT INTO A HIVE BLISTER. 39 TO 76 BIOMASS BY SIZE, SKITTERS INCLUDED. MORE DRONES WORK FASTER.'],
   ['','THE BROOD WALKS OVER A BLISTER, VERTX MUST GO AROUND. 2 OR 3 SKITTERS WAIT INSIDE AND BURST OUT WHEN VERTX DESTROY IT. THEY TAKE NO SUPPLY BUT WITHER AFTER '+WTC.bl.wither+' S. A SOLD BLISTER DISSOLVES WITH THEM.'],
   ['','TREES AND PLANTS REGROW AFTER A WHILE WHEN NO VERTX ARE NEAR, FASTER ON YOUR CREEP.'],
   ['sac','SELL: SELECT ONE OF YOUR STRUCTURES, TAP SELL, THEN SURE? (OR HOLD SELL, OR PRESS DELETE TWICE). IT DISSOLVES AND RETURNS 50% OF ITS COST, LESS IF DAMAGED (75% OF WHAT WAS PAID IF UNFINISHED). NOT UNDER FIRE, NEVER THE HEART.']]},
  {t:'ASCENSION',l:[['pool_asc','ASCENDANT POOL (QUEEN LV5): EVOLVE > ASCEND, OR SELECT THE GENE POOL. 220 BIOMASS + 60 DNA.'],
   ['heart_asc','THEN ASCEND THE HEART (320 + 100 DNA): DOUBLE HEALTH, SPORES THAT HIT FLYERS, WIDER CREEP.'],['reaver','SKYREAVER: FAST FLYING DIVER. GUARDS VOID LANCERS FROM HARM.'],
   ['lancer','VOID LANCER: CHARGES 3.5 SECONDS, THEN A 60 DAMAGE BEAM.'],['ultra','ULTRA BROOD (LV7): 600 + 150 DNA. ONE AT A TIME. HATCHES IN 4 MINUTES.'],
   ['i_skull','SUPER BROODS GO UP TO THE ORBIT TO HUNT THE MOTHERSHIP: SELECT THEM, TAP ASCND. SKY (KEY K) SHOWS THE FIGHT UP THERE.']]},
  {t:'THE EMPRESS',l:[['empress|queen8','ON THE BROOD DREADCROWN, YOUR HOME WORLD, THE EMPRESS RULES INSTEAD OF THE QUEEN: HUGE, FAR STRONGER THAN ANY SUPER BROOD, AND SHE LAYS FASTER. SHE COUNTS AS THE QUEEN.'],
   ['heart','THE WHOLE WORLD IS HIVE: DARK RED CREEP EVERYWHERE FROM THE START.'],
   ['i_skull','DOMINION (KEY G): A PSYCHIC WAVE. UP TO 6 VERTX TROOPS NEAR HER (A WALKER COUNTS AS 2) FIGHT FOR THE BROOD FOR 20 S, THEN COLLAPSE. IT RECHARGES IN ABOUT 100 S.'],
   ['royal','WHILE THE EMPRESS LIVES, A NEW BATTLE HAS A 25% CHANCE THAT THE QUEEN BRINGS A 3RD ROYAL GUARD (1% A 4TH). IF SHE DIES THERE THE DREADCROWN FALLS.']]},
  {t:'METEORS',l:[['seedstone','THE BROOD ATTACKS A VERTX WORLD FROM ONE OF ITS OWN WORLDS, BY METEORS. THERE IS NO HEAD START: VERTX IS ALREADY THERE.'],
   ['i_skull','AFTER A SHORT WARNING (METEORS INBOUND) A SHOWER LANDS: SMALL METEORS WITH 3-5 BROOD EACH. A GREEN WORLD SENDS 2, ORANGE 3, RED 4, BLACK 6.'],
   ['queen3','ONE BIG METEOR CARRIES THE QUEEN, HER ROYALS AND THE HIVE SEED. IT BLASTS EVERYTHING NEAR WHERE IT LANDS, AND THE HEART ROOTS THERE.']]},
  {t:'COMMANDS',l:[['skitter','ARMY (KEY Z) SELECTS YOUR FIGHTERS. DRONE (D), LARVA (L), QUEEN (Q).'],['flag','RALLY: NEW FIGHTERS MARCH TO THE RALLY POINT. HOME: THE SELECTED FIGHTERS RETURN TO THE QUEEN.'],
   ['queen2','SCREAM (KEY R) STUNS NEARBY INVADERS. FRENZY (LV3, KEY F) MAKES THE BROOD RAGE.'],['drone','THE BROOD HEALS ON CREEP. FIGHT AT HOME WHEN YOU CAN.']]},
  {t:'KNOW THE INVADERS',l:[['marine','MARINES SHOOT. FLAMERS AND ARC TROOPERS BURN SWARMS. MEDICS HEAL.'],['sniper','SNIPERS PICK OFF BIG BEASTS LIKE BRUTES AND THE QUEEN.'],
   ['mech','WALKERS, GUNSHIPS AND WARHAWKS COME LATER. WATCH TOWER BEAMS SPOT YOUR BROOD FOR '+WTC.tw.spot+' S, THEIR SNIPERS HIT HARD.'],['hq','VERTX MUST BURN THE ROOTMAT CLEAN BEFORE IT BUILDS: HIT ITS CLEARING ZONES EARLY. RAZE COMMAND POSTS AND OUTPOSTS FOR BIG DNA.'],
   ['gate_c','FENCES AND GATES BLOCK YOU: BREAK THEM, OR SEND BORERS UNDER.'],['i_skull','THE MOTHERSHIP CALLS ORBITAL STRIKES. RUN FROM THE RED CIRCLES.'],
   ['commander|marine','ON THE VERTX DREADCROWN A COMMAND CITADEL LETS THEM BUILD ANYWHERE. WHEN IT FALLS, KILL THE COMMANDER.']]}]},
 {nm:'BOTH SIDES',sh:'BOTH',ss:'CONTROLS, UNIVERSE',sub:'CONTROLS, FOG, UNIVERSE',c:UIC.ac,ic:'flag',p:[
  {t:'TOUCH CONTROLS',l:[['skitter','TAP A UNIT TO SELECT IT. TAP THE GROUND: MOVE THERE, FIGHTING ON THE WAY. TAP AN ENEMY: ATTACK IT.'],
   ['','DRAG TO PAN. PINCH (OR + AND -) TO ZOOM. TAP THE MINIMAP TO JUMP THERE.'],
   ['','THE PAUSE BUTTON AT THE TOP STOPS TIME (TACTICAL PAUSE): GIVE ORDERS, THEY RUN WHEN YOU RESUME. 1X 2X 3X SETS THE SPEED. THE MENU BUTTON SAVES AND QUITS.'],
   ['','THE LINE AT THE BOTTOM SHOWS WHAT YOU SELECTED WITH A HEALTH BAR, OR A HINT. TAP AN ENEMY TO SEE ITS HEALTH.']]},
  {t:'SELECTING GROUPS',l:[['skitter','TAP A UNIT: SELECT ONLY IT.'],['skitter','DOUBLE-TAP A UNIT: EVERY UNIT OF ITS KIND ON SCREEN. ARMY: ALL YOUR FIGHTERS.'],
   ['','HOLD, THEN DRAG: SELECT EVERYTHING IN THE BOX.'],['spitter','HOLD A UNIT FOR A MOMENT, THEN LET GO: IT JOINS THE GROUP. HOLD A UNIT IN THE GROUP TO TAKE IT OUT.'],
   ['','A GROUP SHOWS EACH KIND AND ONE BAR FOR THE WHOLE GROUP. X OR CLEAR DROPS THE GROUP.'],['','KEYS: SHIFT+CLICK ADDS OR REMOVES ONE, SHIFT+DRAG ADDS A BOX. CONTROLLER: HOLD LT, PRESS A.']]},
  {t:'KEYBOARD',l:[['','BOTH: SPACE PAUSE, 1 2 3 SPEED, ARROWS PAN, + - 0 ZOOM, RIGHT-CLICK MOVE OR ATTACK, ESC CANCEL, M MENU, Z ARMY, H HOLD, X STOP, DELETE SELL (PRESS TWICE).'],
   ['marine','VERTX: T SHIP, E ENGINEERS, Q COMMAND POST, B BUILD, U CLEAR, O ROTATE A WALL, I GATE, R STRIKE, C POD, V MEDEVAC, F STIM, G RALLY, L LOAD AND J UNLOAD A JEEP.'],
   ['skitter','BROOD: E EGG, A AUTO-LAY, L LARVAE, D DRONES, Q QUEEN, B BUILD, V EVOLVE, R SCREAM, F FRENZY, G DOMINION, K SKY.'],
   ['flag','CAMPAIGN: Y CALLS REINFORCEMENTS WHEN THEY ARE OFFERED. IN HOW TO PLAY, LEFT AND RIGHT TURN THE PAGES.']]},
  {t:'CONTROLLER',l:[['','LEFT STICK PANS. RIGHT STICK OR LB / RB ZOOMS. L3 RESETS THE ZOOM.'],
   ['','A ACTS AT THE CROSSHAIR: SELECT, MOVE, ATTACK. RT MOVES OR ATTACKS THERE. B CANCELS OR GOES BACK.'],
   ['','THE D-PAD MOVES A FOCUS RING OVER ANY BUTTON AND A PRESSES IT. MENUS WORK THE SAME WAY.'],
   ['','Y ARMY. X EGG (BROOD) OR ENGINEERS (VERTX). R3 SHIP (VERTX). HOLD LT AND PRESS A: ADD OR REMOVE ONE UNIT. START PAUSES TIME, SELECT OPENS THE MENU. LT + X TWICE SELLS A SELECTED STRUCTURE. LT + Y LOADS OR UNLOADS A JEEP.']]},
  {t:'FOG OF WAR',l:[['raider','YOU ONLY SEE WHAT YOUR UNITS AND BUILDINGS SEE. BLACK: NEVER SEEN. DIM: SEEN BEFORE, NOT NOW.'],['raider','RAIDERS ARE SCOUTS: GROUND A RAIDER SAW STAYS IN SIGHT FOR '+FOGLIN+' SECONDS AFTER IT LEAVES.'],
   ['drone','THE HIVE SEES ALL OVER ITS CREEP AND A LITTLE PAST IT. SPREAD THE CREEP TO SEE FARTHER.'],['turret','EVERYTHING YOU BUILD SEES AROUND IT. ENEMY BUILDINGS STAY ON YOUR MAP AS LAST SEEN.'],
   ['sniper','AN ENEMY THAT SHOOTS YOU SHOWS FOR A MOMENT. THE ENEMY PLAYS WITH THE SAME FOG.']]},
  {t:'THE UNIVERSE',l:[['@#4fe3ff','NEW GAME MAKES A STAR SYSTEM. THE BROOD STARTS WITH 3 WORLDS: O-187 AND 2 SEEDS. VERTX STARTS WITH NO WORLD BUT A FLEET OF 3 MOTHERSHIPS.'],
   ['','THE FIRST BATTLE IS ALWAYS O-187: VERTX ATTACKS THE FRESH SEED. WHOEVER WINS TAKES THE FIRST TURN.'],
   ['','THEN THE SIDES TAKE TURNS. ON YOUR TURN PICK ONE: ATTACK AN ENEMY WORLD, CLAIM A FREE WORLD, OR HOLD (ALL YOUR WORLDS GROW 5 MINUTES). WHEN THE ENEMY ATTACKS ONE OF YOUR WORLDS, YOU DEFEND IT.'],
   ['','THE BROOD LOSES THE SYSTEM WHEN IT HOLDS NO WORLD. VERTX LOSES IT WITH ITS LAST MOTHERSHIP.'],
   ['','EXTREME: THE ENEMY ALREADY HOLDS 3 WORLDS, ONE OF THEM ITS DREADCROWN, AND HAS 3 UPGRADES.',UIC.dn]]},
  {t:'CLAIM AND FORTIFY',l:[['flag','CLAIM: PICK A SETTLE TIME OF 1-30 MINUTES (-5 -1 +1 +5). YOU GET THAT MUCH TIME OF RESOURCES AND BUILD THE WORLD AT ONCE, BUT EVERY ENEMY WORLD GROWS BY THE SAME MINUTES.'],
   ['','SETTLING: TIME STANDS STILL AND ALL YOU BUY OR PLACE IS DONE AT ONCE. AUTO SPENDS THE REST FOR YOU, COMPLETE ENDS IT.'],
   ['','FORTIFY: WHEN YOU DEFEND A WORLD, SPEND ITS BANKED RESOURCES THE SAME WAY BEFORE THE ENEMY ARRIVES. SKIP LETS THE PLANNER DO IT.'],
   ['','A WORLD THAT IS FOUGHT OVER STARTS DEVELOPED BY ITS TIER AND THE MINUTES IT GREW.']]},
  {t:'WORLD TIERS',l:[['','EVERY WORLD A SIDE HOLDS HAS A TIER. YOUR WORLDS SHOW LEVEL: RED, ENEMY WORLDS SHOW THREAT: RED.'],
   ['','THE FIRST WORLDS A SIDE CONQUERS BECOME BLACK, UP TO 3 BLACK WORLDS (BLACK SITES OR BLACK BLOOM ADD MORE). AFTER THAT EVERY CONQUEST ROLLS: GREEN 60%, ORANGE 30%, RED 10%.'],
   ['@#7cff4f','GREEN: NO EXTRA HEAD START, NO BONUS.','#9dff7a'],['@#ffa53d','ORANGE: THE OWNER IS 2-3 MINUTES AHEAD. +10% HEALTH AND DAMAGE.','#ffc98a'],
   ['@#ff3b4a','RED: 7-10 MINUTES AHEAD. +15% HEALTH AND DAMAGE, +25 CAPACITY.','#ff8f9a'],
   ['@#3a3550','BLACK: 20-30 MINUTES AHEAD. +25% HEALTH AND DAMAGE, +50 CAPACITY. VERTX GET ARMOR (A STEEL BAR OF 25% HEALTH THAT REFLECTS DAMAGE AND NEVER HEALS), THE BROOD +50% REGENERATION AND +20% SPEED.','#c9b8e8'],
   ['','THE BONUS GOES TO THE OWNER OF THE WORLD, ON TOP OF THE MINUTES IT GREW.',UIC.dim]]},
  {t:'THE DREADCROWN',l:[['@#9b3cff*','THE FIRST BLACK WORLD A SIDE TAKES BECOMES ITS DREADCROWN, ITS HOME: A PURPLE SKULL ON THE MAP. ONLY ONE AT A TIME.'],
   ['citadel|hq','IT HOLDS THE SPECIAL UNIT OF ITS SIDE: THE VERTX COMMANDER IN HIS COMMAND CITADEL, OR THE BROOD EMPRESS.'],
   ['i_skull','IF THE SPECIAL UNIT DIES THERE, THE WORLD FALLS AND THE DREADCROWN IS LOST FOR GOOD. WITH THE SUCCESSION UPGRADE YOU MAY CROWN ANOTHER BLACK WORLD, AND IT RETURNS THERE.'],
   ['i_rank','WHILE IT LIVES IT BRINGS LUCK: THE COMMANDER DISCOUNT, OR EXTRA ROYAL GUARDS FOR THE QUEEN.']]},
  {t:'UPGRADE TREE',l:[['i_rank','EVERY BATTLE YOU WIN GIVES 1 UPGRADE POINT FOR THE TREE OF YOUR SIDE. TIER 2 OPENS AFTER 2 POINTS SPENT, TIER 3 AFTER 5. UPGRADES LAST FOR THE WHOLE UNIVERSE.'],
   ['hq','VERTX: LONG-RANGE COMMS (+10% CP RING), SURVEY CORPS (+20% SETTLE RESOURCES), TURRET SCHEMATICS, FORWARD OUTPOSTS, WATCH NETWORK, RESERVE FLEET (+1 MOTHERSHIP), BLACK SITES, SUCCESSION AND MORE.'],
   ['queen1','BROOD: BROOD NURSERY (+2 LARVA SLOTS), SPORE BLOOM (+20% SETTLE RESOURCES), VENOM STRAINS, BLACK BLOOM, SUCCESSION AND MORE.'],
   ['','THE ENEMY EARNS POINTS THE SAME WAY AND PICKS FROM THE SAME TREE.',UIC.dim]]},
  {t:'REINFORCE + SAVES',l:[['flag','HOLD 2 OR MORE WORLDS AND A FREE CALL REINFORCEMENTS BUTTON SOMETIMES SHOWS IN BATTLE (KEY Y). THE ENEMY GETS THE SAME.'],
   ['i_rank','3 SAVE SLOTS, ONE UNIVERSE EACH. AUTOSAVE ON PAUSE AND EVERY MINUTE.'],['','LOAD GAME > EXP GIVES A BACKUP CODE. KEEP IT IN NOTES. IMPORT PASTES IT BACK.']]},
  {t:'WORLD VIEW',l:[['heart','ON THE UNIVERSE MAP PICK ONE OF YOUR WORLDS AND TAP VIEW (KEY V, CONTROLLER X): ITS BASE, ARMY, LEVELS AND THREATS. TIME STANDS STILL THERE.'],
   ['','DRAG TO PAN, PINCH OR WHEEL TO ZOOM, TAP A UNIT OR BUILDING TO READ ABOUT IT. BACK (ESC, B) RETURNS TO THE MAP.'],
   ['hq','A WORLD YOU NEVER FOUGHT ON SHOWS WHAT THE PLANNER WOULD BUILD THERE: PROJECTED.'],
   ['i_skull','ENEMY WORLDS: INTEL SHOWS ONLY WHAT YOU SAW THERE IN YOUR LAST BATTLE.']]}]},
 {nm:'GLOSSARY',sub:'WHAT IS WHAT',c:'#ffe14d',ic:'gl_tree',p:[
  {t:'THE PLANET',l:[['gl_rock','ROCK: BLOCKS EVERYONE. VERTX DEMOLISH IT ('+TERC.dem[0]+'-'+TERC.dem[1]+' CR), DRONES OVERGROW IT INTO A BLISTER. IT NEVER COMES BACK.'],
   ['gl_tree','TREE OR PLANT: BLOCKS LIKE A ROCK, BUT GROWS BACK AFTER '+TERC.rgWait.plant+'-'+TERC.rgWait.tree+' S WHEN NO VERTX ARE NEAR.'],
   ['gl_pool','ACID POOL: BURNS VERTX TROOPS THAT WADE IN. NOTHING CAN BE BUILT IN IT.'],
   ['fungus1','FUNGUS: DRONES GATHER IT FOR BIOMASS. IT GROWS BACK, FASTER ON CREEP. VERTX CAN BURN A NODE ('+TERC.burn+' CR).'],
   ['gl_creep','CREEP: THE LIVING ROOTMAT OF THE HIVE. THE BROOD HEALS, BUILDS AND SEES ON IT. VERTX CANNOT BUILD ON IT.']]},
  {t:'ZONES AND RINGS',l:[['gl_zone','CLEARED ZONE (RADIUS '+VXZR+'): 2 OR MORE VERTX TROOPS BURN THE ROOTMAT IN ABOUT '+VXZT+' S. COMMAND POSTS AND WATCH TOWERS NEED ONE.'],
   ['hq','COMMAND POST RING ('+VXCPR+'): TURRETS, OUTPOSTS, PYLONS, FENCES AND GATES ONLY GO UP INSIDE ONE.'],
   ['watch2','WATCH TOWER MK II RING ('+WTC.tw2.ring+'): ROOM FOR '+WTC.tw2.slots+' BUILDINGS FAR FROM ANY COMMAND POST. FENCES AND GATES IN IT ARE FREE.'],
   ['gl_blister','HIVE BLISTER: AN OVERGROWN ROCK OR TREE. ONLY THE BROOD WALKS OVER IT. FREE SKITTERS BURST OUT WHEN IT DIES.'],
   ['heart','HIVE HEART: NO COMMAND POST OR WATCH TOWER WITHIN '+VXCPHEART+' OF IT, NO DROPSHIP LANDS WITHIN '+VXDROPR+'.']]},
  {t:'VERTX STRUCTURES',l:[['hq','COMMAND POST ('+HBLD.hq.cost+' CR): '+DEF.hq.hp+' HEALTH, A GUN, +1.4 CR PER S, A LANDING POINT AND A BUILD RING. MK II AT SHIP LEVEL IV.'],
   ['turret','AUTOTURRET ('+HBLD.turret.cost+'): '+DEF.turret.hp+' HEALTH, '+DEF.turret.dmg+' DAMAGE, RANGE '+DEF.turret.rng+', HITS FLYERS. MK II AND III WITH TURRET SCHEMATICS.'],
   ['outpost','OUTPOST (LEVEL II, '+HBLD.outpost.cost+'): '+DEF.outpost.hp+' HEALTH, +1 CR PER S, +6 TROOP LIMIT. HEALS TROOPS NEAR IT.'],
   ['pylon','SHIELD PYLON (LEVEL III, '+HBLD.pylon.cost+'): '+DEF.pylon.hp+' HEALTH, ARMOR '+DEF.pylon.ar+'. A RAIL GUN: '+DEF.pylon.dmg+' DAMAGE, RANGE '+DEF.pylon.rng+', HITS FLYERS.'],
   ['gate_c','FENCE ('+HBLD.fence.cost+') STOPS EVERYONE. GATE ('+HBLD.gate.cost+') LETS VERTX THROUGH AND HOLDS THE BROOD UNTIL IT BREAKS.']]},
  {t:'VERTX STRUCTURES II',l:[['watch','WATCH TOWER (LEVEL '+ROMAN[WTC.tw.lv]+', '+WTC.tw.cost+'): '+WTC.tw.hp+' HEALTH, '+WTC.tw.gar+' SNIPERS (RANGE '+WTC.tw.rng+', NO TROOP LIMIT) AND A SEARCHLIGHT THAT SPOTS THE BROOD.'],
   ['watch2','WATCH TOWER MK II ('+WTC.tw2.cost+'): '+WTC.tw2.gar+' SNIPERS, +25% HEALTH, A BUILD RING FOR '+WTC.tw2.slots+'. AT MOST '+WTC.tw2.max+', '+(WTC.tw2.max+1)+' WITH WATCH NETWORK.'],
   ['citadel|hq','COMMAND CITADEL: ONLY ON THE VERTX DREADCROWN. '+DEF.citadel.hp+' HEALTH, HEAVY GUNS. VERTX BUILD ANYWHERE THERE WHILE IT STANDS.'],
   ['aegis','IN ORBIT: THE MOTHERSHIP ('+DEF.mother.hp+' HEALTH) AND 2 AEGIS SHIPS. LOSE THE MOTHERSHIP AND YOU LOSE THE BATTLE.'],
   ['','SELL ANY BUILDING FOR 50% OF ITS COST (LESS IF DAMAGED), NOT WHILE UNDER FIRE.',UIC.dim]]},
  {t:'BROOD STRUCTURES',l:[['heart','HIVE HEART: '+DEF.heart.hp+' HEALTH, +'+DEF.heart.addsup+' SUPPLY, DRONES DROP BIOMASS HERE. LOSE IT AND THE QUEEN TOGETHER AND THE HIVE FALLS.'],
   ['sac','BROOD SAC ('+DEF.sac.cost+' BIO): '+DEF.sac.hp+' HEALTH, +'+DEF.sac.addsup+' SUPPLY AND ONE MORE LARVA SLOT.'],
   ['pit','GUT PIT ('+DEF.pit.cost+'): '+DEF.pit.hp+' HEALTH. GROWS ANYWHERE, EVEN OFF CREEP. DRONES DROP BIOMASS HERE.'],
   ['tower','SPORE TOWER ('+DEF.tower.cost+'): '+DEF.tower.hp+' HEALTH, '+DEF.tower.dmg+' DAMAGE, RANGE '+DEF.tower.rng+', HITS FLYERS. EVOLVES TO II AND III.'],
   ['pool','GENE POOL ('+DEF.pool.cost+', ONLY ONE): '+DEF.pool.hp+' HEALTH. UNLOCKS EVOLUTION, ASCENDS AT QUEEN LV5.']]},
  {t:'BROOD STRUCTURES II',l:[['burrow','BURROW ('+DEF.burrow.cost+'): '+DEF.burrow.hp+' HEALTH. BUILD TWO: YOUR BROOD TUNNELS BETWEEN THEM.'],
   ['gl_blister','HIVE BLISTER (39-76 BIO): '+TERC.bhp[0]+'-'+TERC.bhp[1]+' HEALTH. '+TERC.bn[0]+'-'+TERC.bn[1]+' SKITTERS INSIDE, FREE OF SUPPLY, WITHER '+WTC.bl.wither+' S AFTER THEY BURST OUT.'],
   ['heart_asc','ASCENDED HEART (320 + 100 DNA): DOUBLE HEALTH, SPORES THAT HIT FLYERS, WIDER CREEP. BREEDS SUPER BROODS.'],
   ['pool_asc','ASCENDANT POOL (220 + 60 DNA, QUEEN LV5): THE FIRST STEP TO ASCENSION.'],
   ['','ALL BUT THE GUT PIT GROW ON CREEP AND SPREAD IT. SELL ONE FOR 50%: IT DISSOLVES.',UIC.dim]]}]}];
const HELPIC={};
// the sprite a help icon draws (first name that exists), a '@' world, or null
function helpIc(s){if(!s)return null;if(s[0]==='@')return s;if(HELPIC[s]!==undefined)return HELPIC[s];let r=null;for(const k of s.split('|'))if(SPR[k]){r=k;break}return HELPIC[s]=r}
// a small world for a help line: '@#rrggbb', '*' at the end adds the Dreadcrown skull
function helpWorld(cx,cy,s){const col=s.slice(1,8),r=6;ctx.fillStyle=UIC.sh;for(let dy=-r-1;dy<=r+1;dy++){const hw=Math.floor(Math.sqrt(Math.max(0,(r+1)*(r+1)-dy*dy)));ctx.fillRect(cx-hw,cy+dy,hw*2+1,1)}
 ctx.fillStyle=col;for(let dy=-r;dy<=r;dy++){const hw=Math.floor(Math.sqrt(r*r-dy*dy+.5));ctx.fillRect(cx-hw,cy+dy,hw*2+1,1)}
 ctx.fillStyle='rgba(0,0,0,.35)';for(let dy=-r;dy<=r;dy++){const hw=Math.floor(Math.sqrt(r*r-dy*dy+.5)),x0=cx+Math.max(-hw,1-dy);if(x0<=cx+hw)ctx.fillRect(x0,cy+dy,cx+hw-x0+1,1)}
 ctx.fillStyle='rgba(255,255,255,.55)';ctx.fillRect(cx-3,cy-4,2,1);ctx.fillRect(cx-4,cy-3,1,2);
 if(s[8]==='*'&&SPR.i_skull)ctx.drawImage(SPR.i_skull.f[0],cx-3,cy-3)}
// text column: the menu width in portrait, wider in landscape
function helpW(){return L.land?Math.max(mW(),Math.min(W-SAFE.l-SAFE.r-28,330)):mW()}
function helpX(){return((W-helpW())>>1)+((SAFE.l-SAFE.r)>>1)}
function helpSide(){return MODE==='game'&&G?(G.pt?0:1):-1}
// UI.helpS: -1 = the section menu, else the open section; UI.helpPg = its page
function scrHelp(){if(MODE!=='title')dimBg(.9);if(!(UI.helpS>=0)){helpMenu();return}
 const S=HELPS[UI.helpS]||HELPS[0],n=S.p.length,pg=clamp(UI.helpPg|0,0,n-1),p=S.p[pg],x=helpX(),w=helpW();let y=L.top+6;
 txt(S.nm,W>>1,y,S.c,1,1,UIC.sh);y+=8;y=hTitle(p.t,y);y+=2;
 for(const it of p.l){const ic=helpIc(it[0]),ind=it[0]?22:4,lines=wrap(it[1],w-ind),sp=ic&&ic[0]!=='@'?SPR[ic]:null,ih=sp?Math.min(sp.h,22):ic?14:0,th=lines.length*7,h=Math.max(th,ih);
  if(sp){ctx.save();ctx.beginPath();ctx.rect(x,y-2,20,h+4);ctx.clip();dS(ic,((NOW*3)|0),x+10,y+ih+(sp.h>22?Math.round((sp.h-22)/2):0),false);ctx.restore()}
  else if(ic)helpWorld(x+9,y+(h>>1),ic);
  const ty=y+(h>th?((h-th)>>1):0);for(let i=0;i<lines.length;i++)txt(lines[i],x+ind,ty+i*7,it[2]||UIC.tx);y+=h+6}
 // page dots, then < BACK >; the buttons sit below the text when a page runs long (the menu then scrolls)
 const dw=n*6-2,dx=(W>>1)-(dw>>1),by=Math.max(y+8,H-SAFE.b-bH()-10);uiDots(dx,by-6,n,pg,S.c)
 const bw=Math.min(56,w>>2);button(x,by,bw,bH(),'<','hpg',-1,pg>0?0:1,pg>0?(pg)+'/'+n:'',UIC.dim);button(x+w-bw,by,bw,bH(),'>','hpg',1,pg<n-1?32:1,pg<n-1?(pg+2)+'/'+n:'',UIC.dim);
 button(x+bw+4,by,w-bw*2-8,bH(),'BACK','back',0,0,'ALL TOPICS',UIC.dim)}
// the contents: the section tabs (VERTX on the left, the brood, the pages both sides share, the glossary) and the topics of the
// chosen one; a topic opens its page. In battle the tab of the side you command starts chosen (marked YOU).
function helpMenuW(){return L.land?Math.max(mW(),Math.min(W-SAFE.l-SAFE.r-28,460)):mW()}
function helpMenu(){const w=helpMenuW(),x=((W-w)>>1)+((SAFE.l-SAFE.r)>>1),me=helpSide(),g=4,tb=clamp(UI.helpT|0,0,HELPS.length-1);let y=L.top+8;y=hTitle('HOW TO PLAY',y);
 if(!L.land){txt('PICK A SIDE, THEN A TOPIC',W>>1,y,UIC.dim,1,1);y+=11}else y+=2;
 const short=L.land&&H<280,nS=HELPS.length,cw=Math.floor((w-g*(nS-1))/nS),ch=short?44:L.land?58:52,sc=HELPS.every(S=>tw(S.nm,2)<=cw-8)?2:1;
 for(let i=0;i<HELPS.length;i++){const S=HELPS[i],bx=x+i*(cw+g),bw=i===nS-1?w-i*(cw+g):cw,nm=tw(S.nm,sc)<=bw-6?S.nm:S.sh||S.nm,P=UI.press,pr=P&&P.act==='hsec'&&P.arg===i&&P.inside?1:0,on=i===tb;
  button(bx,y,bw,ch,'','hsec',i,on?4:0);const sp=SPR[S.ic],sub=tw(S.sub)<=bw-6?S.sub:S.ss&&tw(S.ss)<=bw-6?S.ss:'',nh=sc*5+(sub||HELPS.some(o=>tw(o.sub)<=bw-6)?9:0);
  if(sp){const f=sp.f[((NOW*3)|0)%sp.f.length],k=Math.max(1,Math.min(3,Math.floor(Math.min((bw-12)/f.width,(ch-nh-12)/f.height))));ctx.globalAlpha=on?1:.6;ctx.drawImage(f,bx+((bw-f.width*k)>>1),y+pr+4+Math.max(0,(ch-nh-10-f.height*k)>>1),f.width*k,f.height*k);ctx.globalAlpha=1}
  txt(nm,bx+(bw>>1),y+pr+ch-nh-4,on?S.c:UIC.dim,sc,1,UIC.sh);if(sub)txt(sub,bx+(bw>>1),y+pr+ch-11,on?UIC.tx:UIC.dk,1,1);
  if(me===i)txt('YOU',bx+bw-3,y+pr+3,UIC.ac,1,2)}
 y+=ch+6;const S=HELPS[tb],n=S.p.length,cols=L.land?(w>=400?4:3):2,tw2=Math.floor((w-g*(cols-1))/cols),th=short?L.btnH-4:L.btnH;
 for(let i=0;i<n;i++){const c=i%cols,r=(i/cols)|0;button(x+c*(tw2+g),y+r*(th+3),c===cols-1?w-c*(tw2+g):tw2,th,S.p[i].t,'hopen',i,0)}
 y+=Math.ceil(n/cols)*(th+3)+5;y=Math.max(y,H-SAFE.b-bH()-10);button(mX(),y,mW(),bH(),'BACK','back',0,0)}
// keys while HOW TO PLAY is open (true when used): arrows turn pages (on the contents: switch the side), 1-4 pick a
// section, Esc / Backspace go back
function helpKey(c){if(SCR!=='help')return false;const s=UI.helpS>=0;
 if(c==='ArrowLeft'||c==='ArrowRight'){const d=c==='ArrowLeft'?-1:1;if(s)doAct('hpg',d);else doAct('hsec',clamp((UI.helpT|0)+d,0,HELPS.length-1));return true}
 if(!s&&/^Digit[1-9]$/.test(c)&&+c.slice(5)<=HELPS.length){doAct('hsec',+c.slice(5)-1);return true}
 if(!s&&(c==='Enter'||c==='Space')){doAct('hopen',0);return true}
 if(c==='ArrowUp'||c==='ArrowDown'){UI.sy=clamp((UI.sy||0)+(c==='ArrowUp'?-24:24),0,UI.smax||0);return true}
 if(c==='Escape'||c==='Backspace'){doAct('back');return true}return false}
// ---------- in-game overlays ----------
function drawOverlay(dt){
 if(MODE==='over'){scrOver(dt);return}if(MODE==='victory'){scrVictory(dt);return}
 switch(SCR){case'pause':scrPause();break;case'evolve':scrEvolve();break;case'options':scrOptions();break;case'help':scrHelp();break;case'saveas':scrSaveAs();break;case'ship':scrShip();tutShip();break;case'ulog':ulDraw();break;default:if(SCRS[SCR])SCRS[SCR](dt)}}
function scrPause(){dimBg(.84);let y=L.top+12;y=hTitle('PAUSED',y);const cm=cmpActive();
 txt((cm?G.cmp.pnm+' - '+DIFF[G.diff].nm.slice(0,3):DIFF[G.diff].nm)+(G.pt?' - VERTX - ':' - BROOD - ')+fmtT(G.stats.time),W>>1,y,UIC.dim,1,1);y+=8;
 if(G.pt)txt('SLAIN '+G.stats.kills+'  LOST '+G.stats.lost+'  SHIP '+ROMAN[G.h.tech],W>>1,y,UIC.dim,1,1);
 else txt('SLAIN '+G.stats.kills+'  HATCHED '+G.stats.hatched+'  QUEEN LV'+G.lv,W>>1,y,UIC.dim,1,1);y+=14;
 y=mbtn(y,'RESUME','resume',0,32);
 y=mbtn(y,'SAVE TO SLOT '+G.slot,'save',0,0,UI.saveFlash>0?'SAVED!':'AUTOSAVE IS ON',UI.saveFlash>0?UIC.ac:UIC.dim);
 if(!cm)y=mbtn(y,'SAVE TO ANOTHER SLOT','saveas',0,0);
 const hw=(mW()-4)>>1;button(mX(),y,hw,bH(),'OPTIONS','opts',0,0);button(mX()+mW()-hw,y,hw,bH(),'HOW TO PLAY','help',0,0);y+=bH()+5;
 y=mbtn(y,cm?'SAVE AND QUIT':'QUIT TO TITLE','quit',0,16,cm?'THE BATTLE WAITS IN SLOT '+G.slot:'PROGRESS IS SAVED',UIC.dim);
 const ok=savedToDevice(),st=NATIVE?(ok?'SAVED TO IPHONE FILES':'WRITING SAVE...'):storageLabel();txt(st,W>>1,y+4,ok?UIC.ac:UIC.wa,1,1);
 if(UI.saveFlash>0)UI.saveFlash-=1/60}
function scrSaveAs(){dimBg(.88);let y=L.top+12;y=hTitle('SAVE TO SLOT',y);txt('AUTOSAVES WILL GO TO THE CHOSEN SLOT',W>>1,y,UIC.dim,1,1);y+=12;
 for(let i=1;i<=3;i++){const m=slotMeta(SLOTK[i]);y=mbtn(y,'SLOT '+i+(G.slot===i?' (CURRENT)':''),'saveto',i,G.slot===i?4:0,metaStr(m,true,mW()-6),m?UIC.wa:UIC.dim)}
 y=Math.max(y+6,H-SAFE.b-bH()-10);mbtn(y,'BACK','back',0,0)}
function evoSprite(c){const m=G.mut[c];return m?c+'_'+m:c}
function scrEvolve(){if(typeof brEvoScreen==='function'){brEvoScreen();return}// tabs + ascension (07d_brood.js)
 dimBg(.9);const pad=4+SAFE.l,w=W-pad*2-SAFE.r+SAFE.l;let y=L.top+5;const hasPool=liveBlds('pool').length>0;
 txt('EVOLUTION',pad,y,UIC.ac,2,0,UIC.sh);const ds=''+Math.floor(G.dna);txt(ds,W-SAFE.r-5,y+2,'#ff8fd0',1,2);uiIcon('i_dna',W-SAFE.r-5-tw(ds)-9,y);y+=14;
 if(!hasPool){const l=wrap('BUILD A GENE POOL TO EVOLVE: SELECT A DRONE, TAP BUILD, THEN POOL.',w);l.forEach((s,i)=>txt(s,pad,y+i*7,UIC.wa));y+=l.length*7+3}
 else{txt('EACH CASTE TAKES ONE OF TWO PATHS. CHOOSE WELL.',pad,y,UIC.dim);y+=9}
 const lw=42,rh=bH(),bw=Math.floor((w-lw-3)/2);
 for(const c of CASTES){const d=DEF[c],lock=G.lv<(d.lv||1),cur=G.mut[c];
  ctx.fillStyle='#12081d';ctx.fillRect(pad,y,lw-2,rh-1);dS(evoSprite(c),((NOW*4)|0)%2,pad+9,y+rh-4,false);txt(CASTELBL[c],pad+17,y+((rh-5)>>1)-(lock?3:0),lock?UIC.dk:UIC.tx);if(lock)txt('LV'+d.lv,pad+17,y+((rh-5)>>1)+4,UIC.wa);
  for(let i=0;i<2;i++){const m=MUTS[c][i],taken=cur===m.id,other=cur&&!taken,sel=UI.evo&&UI.evo.k==='m'&&UI.evo.c===c&&UI.evo.i===i;
   const b=button(pad+lw+i*(bw+3),y,bw,rh,m.nm,'evsel',c+':'+i,taken?4:other?1:0,taken?'EVOLVED':other?'PATH CLOSED':m.cost+' DNA',taken?UIC.ac:other?UIC.dk:G.dna>=m.cost?'#ff8fd0':UIC.dn);
   if(sel){ctx.fillStyle=((NOW*4)|0)%2?UIC.wa:'#fff1cc';rectO(b.x-2,b.y-2,b.w+4,b.h+3,ctx.fillStyle)}}
  y+=rh+3}
 ctx.fillStyle='#12081d';ctx.fillRect(pad,y,lw-2,rh-1);txt('GENES',pad+4,y+((rh-5)>>1),UIC.tx);const bw3=Math.floor((w-lw-6)/3);
 ['chitin','claws','acid'].forEach((k,i)=>{const u=UPG[k],l=G.up[k],mx=l>=3,sel=UI.evo&&UI.evo.k==='u'&&UI.evo.u===k;
  const b=button(pad+lw+i*(bw3+3),y,bw3,rh,u.nm+' '+['','I','II','III'][l],'evsel','u:'+k,mx?4:0,mx?'MAX':u.cost[l]+' DNA',mx?UIC.ac:G.dna>=u.cost[l]?'#ff8fd0':UIC.dn);
  if(sel)rectO(b.x-2,b.y-2,b.w+4,b.h+3,((NOW*4)|0)%2?UIC.wa:'#fff1cc')});y+=rh+3;
 y=brEvoExtra(y,pad,w)+3;
 const by=H-SAFE.b-bH()-8,bxh=by-y-6;
 if(bxh>24){panel(pad,y,w,bxh,'#140a1f',UIC.bd);const E=UI.evo;
  if(!E){const l=wrap('TAP A MUTATION OR GENE TO SEE WHAT IT DOES. MUTATIONS CHANGE EVERY MEMBER OF THE CASTE, EVEN ONES ALREADY HATCHED.',w-10);l.forEach((s,i)=>txt(s,pad+5,y+5+i*7,UIC.dim))}
  else{let nm,dsc,cost,can,spr='';if(E.k==='m'){const m=MUTS[E.c][E.i];nm=DEF[E.c].nm+' > '+m.nm;dsc=m.ds;cost=m.cost;can=!G.mut[E.c];spr=E.c+'_'+m.id}
   else{const u=UPG[E.u],l=G.up[E.u];nm=u.nm+' GENE '+(l>=3?'(MAX)':['I','II','III'][l]);dsc=u.ds+' FOR THE WHOLE BROOD. 3 LEVELS.';cost=l<3?u.cost[l]:0;can=l<3}
   const tx=pad+5+(spr?24:0);if(spr&&SPR[spr]){ctx.drawImage(glowSpr(10,'#ff5fae'),pad+2,y+3);dS(spr,((NOW*5)|0)%2,pad+13,y+21,false)}
   txt(nm,tx,y+5,UIC.ac);const l=wrap(dsc,w-(tx-pad)-6);l.forEach((s,i)=>txt(s,tx,y+13+i*7,UIC.tx));let sy=y+16+l.length*7;
   const ebw=Math.min(90,w-10),eby=y+bxh-bH()-4;for(const sl of evoStats(E)){if(sy+7>eby)break;txt(sl,tx,sy,'#9ad7ec');sy+=7}
   if(eby>y+13+l.length*7){const fl=!hasPool||!can||G.dna<cost?1:32;
    button(pad+((w-ebw)>>1),eby,ebw,bH(),!can?'DONE':'EVOLVE','evbuy',0,fl,!hasPool?'NEED GENE POOL':!can?'':cost+' DNA',!hasPool?UIC.wa:G.dna>=cost?'#d4ff9a':UIC.dn)}}}
 button(pad,by,w,bH(),'BACK TO THE HIVE','back',0,0)}
function fmtN(v){return''+Math.round(v*100)/100}
function evoStats(E){const key=JSON.stringify(E)+JSON.stringify(G.mut)+JSON.stringify(G.up)+G.lv;if(UI.evoSK===key)return UI.evoSL;
 const snap=c=>{const e=EFF[c];return{hp:e.hp||0,dmg:e.dmg||0,spd:e.spd||0,rng:e.rng||0,cd:e.cd||0,ar:e.ar||0,carry:e.carry||0}};let out=[];
 try{if(E.k==='m'){const c=E.c,old=G.mut[c];if(!old){const a=snap(c);G.mut[c]=MUTS[c][E.i].id;recalcEff();const b=snap(c);delete G.mut[c];recalcEff();out=diffLines(a,b)}}
  else if(G.up[E.u]<3){const cs=E.u==='chitin'?'brute':E.u==='claws'?'skitter':'spitter',a=snap(cs);G.up[E.u]++;recalcEff();const b=snap(cs);G.up[E.u]--;recalcEff();out=diffLines(a,b).map(x=>DEF[cs].nm+': '+x)}}catch(err){recalcEff()}
 UI.evoSK=key;UI.evoSL=out;return out}
function diffLines(a,b){const r=[],nm={hp:'HEALTH',dmg:'DAMAGE',spd:'SPEED',rng:'RANGE',cd:'ATTACK DELAY',ar:'ARMOR',carry:'CARRY'};for(const k in nm)if(Math.abs(a[k]-b[k])>.001)r.push(nm[k]+' '+fmtN(a[k])+' > '+fmtN(b[k]));return r}
function statRow(y,lab,v,col,k){const x=mX(),w=mW(),s=typeof v==='number'?''+Math.round(v*k):v;txt(lab,x+4,y,UIC.dim);txt(s,x+w-4,y,col||UIC.tx,1,2);ctx.fillStyle='#24143a';for(let i=x+6+tw(lab);i<x+w-8-tw(s);i+=3)ctx.fillRect(i,y+4,1,1);return y+8}
// battle end screens: G.won is 1 when the player won; the text depends on the side the player commanded
function scrOver(dt){dimBg(.8,'#1a0208');UI.sumT+=dt;endScreen(0)}
function scrVictory(dt){dimBg(.7,G.pt?'#04101a':'#0a1a08');UI.sumT+=dt;
 if(Math.random()<.25){const x=CAM.x+rr(10,W-10),y=CAM.y+rr(L.viewT+10,H*.5),c=pick(['#7cff4f','#ff5fae','#ffe14d','#4fe3ff']);for(let i=0;i<24;i++){const a=i/24*TAU;part(x,y,Math.cos(a)*rr(20,40),Math.sin(a)*rr(20,40),rr(.6,1.1),c,1,1,30)}if(Math.random()<.5)sfx('splat')}
 partsUpd(dt);ctx.globalCompositeOperation='lighter';partsDraw(CAM.x|0,CAM.y|0,true);ctx.globalCompositeOperation='source-over';endScreen(1)}
const ENDTX={
 b1:['MOTHERSHIP','DOWN','#ffe14d','THE VANGUARD BREAKS APART IN ORBIT AND THE CONSORTIUM FLEES. THIS WORLD BELONGS TO THE BROOD. ALL HAIL THE QUEEN.'],
 b0:['THE HIVE','FALLS',UIC.dn,'THE HEART AND THE QUEEN ARE DEAD. PURGE CHARGES BURN THE ROOTMAT AND VERTX PLANTS ITS FLAG ON YOUR WORLD.'],
 v1:['HIVE','PURGED','#4fe3ff','THE HEART AND THE QUEEN ARE ASH. O-187 IS READY FOR THE COLONY SHIPS. THE BOARD IS PLEASED: REWARDS ARE ON THE WAY.'],
 v0:['THE VANGUARD','FALLS',UIC.dn,'THE MOTHERSHIP BURNS UP IN THE SKY OF O-187. THE BROOD HOLDS ITS WORLD.']};
function endScreen(won){const vx=G.pt===1,T=ENDTX[(vx?'v':'b')+(won?1:0)],cl=cmpEndLines(won);let y=L.top+Math.round(H*(cl?.06:.1));
 if(won||((UI.sumT*2)|0)%2||UI.sumT>3)y=hTitle(T[0],y,T[2]);else y+=14;y=hTitle(T[1],y,T[2]);y+=4;
 if(vx&&!won&&!cl){txt('THE BOARD FIRES YOU',W>>1,y,UIC.wa,1,1,UIC.sh);y+=10}
 if(cl)cl.forEach((s,i)=>{const lw=wrap(s,mW());lw.forEach(q=>{txt(q,W>>1,y,i?(i===cl.length-1&&CMP.res.st!=='map'?UIC.wa:UIC.dim):(won?UIC.ac:UIC.dn),1,1,UIC.sh);y+=8})});if(cl)y+=3;
 const l=wrap(cl?cmpEndText(T[3],won):T[3],mW());l.forEach((s,i)=>txt(s,W>>1,y+i*7,UIC.tx,1,1));y+=l.length*7+10;
 panel(mX(),y,mW(),8*4+6,'#140a1f',UIC.bd);y+=4;y=statRow(y,'DIFFICULTY',DIFF[G.diff].nm,UIC.wa);
 y=statRow(y,vx?'ALIENS SLAIN':'INVADERS SLAIN',G.stats.kills,vx?'#4fe3ff':'#ff8f9a',1);y=statRow(y,vx?'TROOPS LOST':'BROOD LOST',G.stats.lost,UIC.tx,1);y=statRow(y,'BATTLE TIME',fmtT(G.stats.time));y+=12;
 const c=slotMeta('xbC');if(!won&&c&&!c.bad&&!c.old&&cmpRetryOk())y=mbtn(y,'RETRY','retry',0,32,'FROM THE START OF THE BATTLE','#d4ff9a');
 mbtn(y,'CONTINUE','endcont',0,won?32:0,cl?cmpEndSub():'',UIC.dim)}
// ---------- actions ----------
function goTitle(){if(G&&MODE!=='title'&&!G.over&&!G.bot)autosave();MODE='title';SCR='main';UI.conf=null;UI.place='';UI.menu='';AU.battle=0;if(G)G.paused=1;selectOnly([])}
function startLoaded(k){const s=sGet(k);if(!s){toast('THAT SLOT IS EMPTY',UIC.wa);return}const sm=slotMeta(k,1);if(sm&&sm.old){toast('OLD VERSION SAVE - IT CANNOT BE LOADED',UIC.wa);sfx('err');return}
 // a universe (or the autosave pointing at one) opens the campaign: the running battle, or its screen
 try{let o=JSON.parse(s);if(o&&o.ptr){const t=sGet(o.ptr),p=t?JSON.parse(t):null;if(!p||!p.uni||!p.u||p.u.id!==o.meta.uid){toast('THAT UNIVERSE IS GONE',UIC.wa);sfx('err');return}k=o.ptr;o=p}
  if(o&&o.uni){cmpLoadUni(o,k);return}deserialize(o)}catch(err){console.error(err);MODE='title';SCR='load';toast('THAT SAVE IS DAMAGED',UIC.dn);sfx('err');return}
 const n=k==='xb1'?1:k==='xb2'?2:k==='xb3'?3:0;if(n)G.slot=n;else if(!(G.slot>=1&&G.slot<=3))G.slot=1;
 MODE='game';SCR='';UI.conf=null;UI.place='';UI.menu='';UI.toasts.length=0;checkpoint();
 if(G.pt)banner('THE VANGUARD RETURNS',DIFF[G.diff].nm+' - '+fmtT(G.t),UIC.cy);else banner('THE BROOD STIRS',DIFF[G.diff].nm+' - '+fmtT(G.t),UIC.ac);sfx('level')}
function beginNew(){const vx=UI.newMode!=='brood';OPT.firstRun=0;saveOpts();cmpNewGame(vx?1:0,UI.newDiff,UI.newSlot,UI.newTut);sfx('level')}
function menuAct(a,arg){switch(a){
 case'none':break;
 case'cyes':{const f=UI.conf&&UI.conf.yes;UI.conf=null;if(f)f();sfx('ui');break}
 case'cno':UI.conf=null;sfx('ui2');break;
 case'cont':startLoaded('xbA');break;
 case'new':case'new2':MODE='title';SCR='new';UI.newSlot=firstEmptySlot();UI.newTut=OPT.firstRun?1:0;if(!(UI.newDiff>=0))UI.newDiff=1;sfx('ui');break;
 case'load':SCR='load';sfx('ui');break;
 case'opts':UI.optBack=SCR;SCR='options';sfx('ui');break;
 case'help':UI.helpBack=SCR;SCR='help';UI.helpPg=0;UI.helpS=-1;{const me=helpSide();if(me>=0)UI.helpT=me}sfx('ui');break;
 case'hpg':{const S=HELPS[UI.helpS]||HELPS[0],n=clamp(UI.helpPg+arg,0,S.p.length-1);if(n!==UI.helpPg){UI.helpPg=n;UI.sy=0;sfx('ui')}break}
 case'hsec':UI.helpT=clamp(arg|0,0,HELPS.length-1);UI.sy=0;sfx('ui');break;
 case'hopen':UI.helpS=clamp(UI.helpT|0,0,HELPS.length-1);UI.helpPg=clamp(arg|0,0,HELPS[UI.helpS].p.length-1);UI.sy=0;sfx('ui');break;
 case'ulog':case'ulpg':case'ulclose':ulAct(a,arg);break;
 case'diff':UI.newDiff=arg;sfx('ui');break;
 case'tut':UI.newTut=arg;sfx('ui');break;
 case'nmode':UI.newMode=arg;sfx('ui');break;
 case'slot':UI.newSlot=arg;sfx('ui');break;
 case'begin':{const m=slotMeta(SLOTK[UI.newSlot]);if(m)confirmBox('OVERWRITE SLOT '+UI.newSlot+'?',metaStr(m)+' WILL BE REPLACED BY A NEW UNIVERSE.',beginNew,'OVERWRITE',true);else beginNew();break}
 case'loadk':startLoaded(arg);break;
 case'exp':openExport(arg,arg==='xbA'?'AUTOSAVE':'SLOT '+arg.slice(2));break;
 case'del':confirmBox('DELETE '+(arg==='xbA'?'AUTOSAVE':'SLOT '+arg.slice(2))+'?',metaStr(slotMeta(arg))+'. THIS CANNOT BE UNDONE. EXPORT A CODE FIRST IF UNSURE.',()=>{sSet(arg,null);toast('DELETED',UIC.wa);sfx('ui2')},'DELETE',true);break;
 case'import':openImport();break;
 case'resume':SCR='';sfx('ui');break;
 case'back':if(SCR==='help'&&UI.helpS>=0){UI.helpT=UI.helpS;UI.helpS=-1;UI.sy=0}else if(MODE==='title'){if(!cmpBack())SCR='main'}else if(SCR==='evolve'){SCR=UI.evoBack||'';UI.evoBack=''}else if(SCR==='options'){SCR=UI.optBack||'pause'}else if(SCR==='help'){SCR=UI.helpBack||'pause'}else if(SCR==='saveas')SCR='pause';else SCR='';sfx('ui2');break;
 case'save':if(saveTo(SLOTK[G.slot])&&saveTo('xbA')){UI.saveFlash=2;toast('SAVED TO SLOT '+G.slot,UIC.ac);sfx('save')}break;
 case'saveas':SCR='saveas';sfx('ui');break;
 case'saveto':{const n=arg,m=slotMeta(SLOTK[n]),go=()=>{G.slot=n;if(saveTo(SLOTK[n])){saveTo('xbA');toast('SAVED TO SLOT '+n+' - AUTOSAVES NOW GO HERE',UIC.ac);sfx('save');SCR='pause';UI.saveFlash=2}};
  if(m&&n!==G.slot)confirmBox('OVERWRITE SLOT '+n+'?',metaStr(m)+' WILL BE REPLACED.',go,'OVERWRITE',true);else go();break}
 case'quit':goTitle();sfx('ui2');break;
 case'title':MODE='title';SCR='main';AU.battle=0;sfx('ui2');break;
 case'opt':OPT[arg]=OPT[arg]?0:1;saveOpts();auApplyOpts();applyCRT();if(arg==='hq'){szW=-1;resize()}if(arg==='hd'&&G&&ZM.k)setZoomK(ZM.k);sfx('ui');break;
 case'vol':{const p=(''+arg).split(':'),k=p[0],v=clamp(auLv(k)+(+p[1]),0,10);OPT[k+'Vol']=v;OPT[k]=v>0?1:0;saveOpts();auApplyOpts();sfx(k==='sfx'?'egg':'ui');break}
 case'toppad':OPT.topPad=((OPT.topPad|0)+4)%28;saveOpts();layout();if(G)clampCam();sfx('ui');break;
 case'evsel':{const s=''+arg;if(s.startsWith('u:'))UI.evo={k:'u',u:s.slice(2)};else{const p=s.split(':');UI.evo={k:'m',c:p[0],i:+p[1]}}sfx('ui');break}
 case'evbuy':{const E=UI.evo;if(!E)break;if(!liveBlds('pool').length){toast('BUILD A GENE POOL FIRST',UIC.wa);sfx('err');break}if(E.k==='m')buyMut(E.c,E.i);else buyUpg(E.u);break}
 case'retry':startLoaded('xbC');break;
 case'endcont':cmpEndContinue(G&&G.won);sfx('ui');break;
 default:cmpAct(a,arg)
 }}
