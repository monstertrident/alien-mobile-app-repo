// ===================== SCREENS & MENUS =====================
function mW(){return Math.min(W-14-SAFE.l-SAFE.r,170)}
function mX(){return((W-mW())>>1)+((SAFE.l-SAFE.r)>>1)}
function bH(){return L.btnH+4}
function dimBg(a,c){ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle=c||'#07030b';ctx.globalAlpha=a;ctx.fillRect(0,0,W,H);ctx.restore()}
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
function scrMain(){const ly=L.top+Math.round(H*.08),lh=drawLogo(ly);let y=ly+lh+7;
 txt('YOU ARE THE MONSTER',W>>1,y,'#ff5fae',1,1,UIC.sh);y+=8;txt('RAISE THE BROOD. DEVOUR THE INVADERS.',W>>1,y,UIC.dim,1,1,UIC.sh);
 y=Math.max(y+16,Math.round(H*.4));const m=slotMeta('xbA');
 if(m&&!m.bad&&!m.old)y=mbtn(y,'CONTINUE','cont',0,32,metaStr(m,true,mW()-6),'#d4ff9a');
 y=mbtn(y,'NEW GAME','new',0,m&&!m.bad&&!m.old?0:32,'A NEW UNIVERSE: BROOD OR VERTX',UIC.dim);
 y=mbtn(y,'LOAD GAME','load',0,0,'3 UNIVERSE SLOTS',UIC.dim);
 const hw=(mW()-4)>>1;button(mX(),y,hw,bH(),'OPTIONS','opts',0,0);button(mX()+mW()-hw,y,hw,bH(),'HOW TO PLAY','help',0,0);ulTitleBtn(y+bH());
 const f0=H-SAFE.b-(L.btnH>24?20:16),fy=Math.max(f0,y+bH()+5);if(fy>f0)UI.mY=Math.max(UI.mY,fy+14);txt(storageLabel(),W>>1,fy,NATIVE||LS_OK?UIC.dim:UIC.wa,1,1,UIC.sh);txt('V'+UL_VERSION+'  -  TAP ANYWHERE FOR SOUND',W>>1,fy+8,UIC.dk,1,1)}
function scrNew(){const hm=UI.newMode==='human';let y=L.top+10;y=hTitle('NEW UNIVERSE',y);const x=mX(),w=mW(),g=3;
 txt('PLAY AS',x,y+2,UIC.dim);y+=10;{const b2=(w-g)>>1;button(x,y,b2,bH()+4,'THE BROOD','nmode','brood',hm?0:4,'ALIEN QUEEN',hm?UIC.dim:'#ff8fd0');button(x+b2+g,y,b2,bH()+4,'VERTX','nmode','human',hm?4:0,'THE CONSORTIUM',hm?'#4fe3ff':UIC.dim)}y+=bH()+10;
 txt('DIFFICULTY',x,y+2,UIC.dim);y+=10;const nd=DIFF.length,bw4=Math.floor((w-g*(nd-1))/nd),bw3=Math.floor((w-g*2)/3);
 for(let i=0;i<nd;i++)button(x+i*(bw4+g),y,bw4,bH(),tw(DIFF[i].nm)<=bw4-4?DIFF[i].nm:DIFF[i].nm.slice(0,4),'diff',i,(UI.newDiff===i?4:0)|(DIFF[i].ext?16:0));y+=bH()+4;
 const dl=wrap(DIFF[UI.newDiff].ds,w),np=CMP_NP[UI.newDiff]||CMP_NP[1];dl.forEach((l,i)=>txt(l,x,y+i*7,UI.newDiff>=2?UIC.dn:UI.newDiff===0?UIC.ac:UIC.wa));y+=dl.length*7+1;
 txt('A STAR SYSTEM OF '+np[0]+'-'+np[1]+' WORLDS',x,y,UIC.dim);y+=10;
 if(hm){const il=wrap('THE VERTX CONSORTIUM GAVE YOU THE MOTHERSHIP VANGUARD AND A BIG BUDGET. CLEAR GROUND, KILL THE HIVE HEART AND THE QUEEN, TAKE THE SYSTEM WORLD BY WORLD. FIRST TARGET: O-187.',w);il.forEach((l,i)=>txt(l,x,y+i*7,'#4fe3ff'));y+=il.length*7+8}
 else{const il=wrap('A SEEDSTONE FALLS ON O-187. GROW THE HIVE, DOWN THE VERTX MOTHERSHIP, THEN TAKE THE SYSTEM WORLD BY WORLD.',w);il.forEach((l,i)=>txt(l,x,y+i*7,'#ff8fd0'));y+=il.length*7+6;
 txt('TUTORIAL',x,y+2,UIC.dim);y+=10;const bw2=(w-g)>>1;
 button(x,y,bw2,bH(),'TUTORIAL ON','tut',1,UI.newTut?4:0);button(x+bw2+g,y,bw2,bH(),'TUTORIAL OFF','tut',0,UI.newTut?0:4);y+=bH()+10}
 txt('SAVE SLOT',x,y+2,UIC.dim);y+=10;
 for(let i=1;i<=3;i++){const m=slotMeta(SLOTK[i]);button(x+(i-1)*(bw3+g),y,bw3,bH()+4,'SLOT '+i,'slot',i,UI.newSlot===i?4:0,m?(m.bad?'DAMAGED':m.old?'OLD':(m.side?'VX ':'BR ')+(m.uni?(m.own|0)+'/'+(m.tot|0):DIFF[clamp(m.d|0,0,DIFF.length-1)].nm.slice(0,3))):'EMPTY',m?UIC.wa:UIC.dim)}
 y+=bH()+8;const om=slotMeta(SLOTK[UI.newSlot]);if(om)txt('SLOT '+UI.newSlot+' WILL BE OVERWRITTEN',W>>1,y,UIC.wa,1,1);y+=10;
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
 txt(lb+': '+(v?v+'/10':'OFF'),bx+(bw>>1),y+4,v?UIC.tx:UIC.dim,1,1);for(let i=0;i<10;i++){ctx.fillStyle=i<v?(k==='mus'?'#ff5fae':'#7cff4f'):'#2a1a3a';ctx.fillRect(bx+6+i*seg,y+b-8,Math.max(1,seg-1),3)}return y+b+5}
function scrOptions(){if(MODE!=='title')dimBg(.88);let y=L.top+10;y=hTitle('OPTIONS',y);const on=v=>v?'ON':'OFF';
 y=volRow(y,'MUSIC','mus');y=volRow(y,'SOUND FX','sfx');
 y=mbtn(y,'HD ART WHEN ZOOMED: '+on(OPT.hd),'opt','hd',OPT.hd?4:0,'SMOOTH HIGH-DETAIL SPRITES AND GROUND',UIC.dim);y=mbtn(y,'SCREEN QUALITY: '+(OPT.hq?'HIGH':'BATTERY'),'opt','hq',OPT.hq?4:0,OPT.hq?'SHARPEST PICTURE':'FEWER PIXELS, LESS BATTERY',UIC.dim);
 y=mbtn(y,'CRT SCANLINES: '+on(OPT.crt),'opt','crt',OPT.crt?4:0);y=mbtn(y,'SCREEN SHAKE: '+on(OPT.shake),'opt','shake',OPT.shake?4:0);
 y=mbtn(y,'HINT LINE: '+on(OPT.tips),'opt','tips',OPT.tips?4:0);y=mbtn(y,'HUD TOP MARGIN: '+(OPT.topPad|0),'toppad',0,0,'RAISE IF A CLOSE BUTTON COVERS THE TOP BAR',UIC.dim);
 const nl=wrap('IPHONE SILENT SWITCH MAY MUTE GAME SOUND.',mW());nl.forEach((l,i)=>txt(l,W>>1,y+i*7,UIC.dim,1,1));y+=nl.length*7+8;
 y=Math.max(y,H-SAFE.b-bH()-10);mbtn(y,'BACK','back',0,0)}
// ---------- help ----------
const HELP=[
 {t:'THE HUNT',l:[['queen3','YOU ARE THE ALIEN QUEEN. IF SHE DIES, A NEW QUEEN IS BORN AT THE HIVE HEART 75 SECONDS LATER.'],['heart','LOSE THE HEART AND THE QUEEN AT THE SAME TIME AND THE HIVE FALLS. A LIVING QUEEN CAN PLANT A NEW HEART.'],['dropship','THE VERTX CONSORTIUM WANTS YOUR WORLD. THE HIVE GROWS UNSEEN FOR 6 MINUTES (VERTX IN M:SS ON TOP), THEN THEIR MOTHERSHIP FINDS IT AND LANDS TROOPS.'],['i_skull','SHOOT DOWN THE MOTHERSHIP IN ORBIT TO WIN.']]},
 {t:'THE BROOD',l:[['egg','EGGS COST 10 BIOMASS, NO SUPPLY. AUTO-LAY: OFF, AUTO (LAYS WHILE NEW LARVAE HAVE ROOM), FILL (UP TO THE EGG LIMIT). INVADERS NEAR AN EGG MAKE IT HATCH EARLY AND WEAK.'],['larva','LARVAE TAKE NO SUPPLY. LARVA CAP: 10 +1 PER BROOD SAC. A READY EGG WAITS FOR A FREE SLOT. MORPH A LARVA: THE CASTE TAKES ITS SUPPLY.'],['drone','DRONES GATHER GLOWING FUNGUS FOR BIOMASS. NEAR FUNGUS RUNS DRY: PLANT A GUT PIT BY FAR FUNGUS.'],['i_dna','SLAIN INVADERS DROP DNA. SPEND IT ON EVOLUTION.'],['i_sup','SUPPLY LIMITS YOUR BROOD. BROOD SACS AND QUEEN LEVELS RAISE IT.'],['i_crown','THE QUEEN LEVELS UP AS THE HIVE THRIVES: NEW CASTES AND POWERS.']]},
 {t:'CASTES',l:[['skitter','SKITTER: CHEAP, FAST BITER. STRONG IN SWARMS.'],['spitter','SPITTER (LV2): SPITS ACID FROM RANGE. HITS FLYERS.'],['brute','BRUTE (LV3): HUGE AND ARMORED. SMASHES WALKERS.'],['borer','BORER (LV4): TUNNELS UNDER THE GROUND AND WRECKS BUILDINGS.'],['royal','ROYAL BROOD: GUARDS OF THE QUEEN. THEY CANNOT BE COMMANDED.'],['pool','GENE POOL: EVERY CASTE CAN TAKE ONE OF TWO MUTATIONS, PLUS CHITIN, CLAW AND ACID GENES.']]},
 {t:'ASCENSION',l:[['pool_asc','ASCENDANT POOL (QUEEN LV5): EVOLVE > ASCEND, OR SELECT THE GENE POOL. 220 BIOMASS + 60 DNA.'],['heart_asc','THEN ASCEND THE HEART (320 + 100 DNA): DOUBLE HEALTH, SPORES THAT HIT FLYERS, WIDER CREEP.'],['reaver','SKYREAVER: FAST FLYING DIVER. GUARDS VOID LANCERS FROM HARM.'],['lancer','VOID LANCER: CHARGES 3.5 SECONDS, THEN A 60 DAMAGE BEAM.'],['ultra','ULTRA BROOD (LV7): 600 + 150 DNA. ONE AT A TIME. HATCHES IN 4 MINUTES.'],['i_skull','SUPER BROODS ASCEND TO ORBIT TO HUNT THE MOTHERSHIP: SELECT THEM, TAP ASCND.']]},
 {t:'HIVE BUILDINGS',l:[['sac','BROOD SAC: +6 SUPPLY, +1 LARVA SLOT.'],['pit','GUT PIT: PLANT IT ANYWHERE, EVEN OFF CREEP. DRONES DROP BIOMASS HERE. GROWS NEW CREEP.'],['tower','SPORE TOWER: SHOOTS SPORES AT GROUND AND AIR.'],['pool','GENE POOL: UNLOCKS EVOLUTION. ONLY ONE.'],['burrow','BURROW: BUILD TWO. YOUR BROOD TUNNELS BETWEEN THEM.'],['','ALL OTHER STRUCTURES MUST GROW ON CREEP. SELECT A DRONE, TAP BUILD.']]},
 {t:'COMMANDS',l:[['skitter','TAP A UNIT TO SELECT IT. SEE THE NEXT PAGE FOR GROUPS.'],['flag','TAP GROUND: MOVE AND FIGHT ON THE WAY. TAP AN ENEMY TO ATTACK IT.'],['','DRAG TO PAN. HOLD, THEN DRAG TO BOX-SELECT. TWO FINGERS ALSO PAN.'],['','TAP THE MINIMAP TO JUMP. HOLD A CASTE BUTTON TO AUTO-MORPH LARVAE.'],['flag','RALLY: NEW FIGHTERS MARCH TO THE RALLY POINT.'],['queen2','SCREAM STUNS NEARBY INVADERS. FRENZY (LV3) MAKES THE BROOD RAGE.']]},
 {t:'FOG OF WAR',l:[['raider','YOU ONLY SEE WHAT YOUR UNITS AND BUILDINGS SEE. BLACK: NEVER SEEN. DIM: SEEN BEFORE, NOT NOW.'],['raider','RAIDERS ARE SCOUTS: GROUND A RAIDER SAW STAYS IN SIGHT FOR '+FOGLIN+' SECONDS AFTER IT LEAVES.'],['drone','THE HIVE SEES ALL OVER ITS CREEP AND A LITTLE PAST IT. SPREAD THE CREEP TO SEE FARTHER.'],['turret','EVERYTHING YOU BUILD SEES AROUND IT. ENEMY BUILDINGS STAY ON YOUR MAP AS LAST SEEN.'],['sniper','AN ENEMY THAT SHOOTS YOU SHOWS FOR A MOMENT. THE AI PLAYS WITH THE SAME FOG.']]},
 {t:'SELECTING GROUPS',l:[['skitter','TAP A UNIT: SELECT ONLY IT. THE INFO BAR AT THE BOTTOM SHOWS ITS HEALTH.'],['skitter','DOUBLE-TAP A UNIT: EVERY UNIT OF ITS KIND ON SCREEN. ARMY: ALL YOUR FIGHTERS.'],['','HOLD, THEN DRAG: SELECT EVERYTHING IN THE BOX.'],['spitter','HOLD A UNIT FOR A MOMENT, THEN LET GO: IT JOINS THE GROUP. HOLD A UNIT IN THE GROUP TO TAKE IT OUT.'],['','A GROUP SHOWS EACH KIND AND A BAR FOR THE WHOLE GROUP. TAP AN ENEMY TO SEE ITS HEALTH. CLEAR DROPS THE GROUP.'],['','KEYS: SHIFT+CLICK ADDS OR REMOVES ONE, SHIFT+DRAG ADDS A BOX. CONTROLLER: HOLD LT, PRESS A.']]},
 {t:'THE INVADERS',l:[['marine','MARINES SHOOT. FLAMERS BURN SWARMS. MEDICS HEAL.'],['sniper','SNIPERS PICK OFF BIG BEASTS LIKE BRUTES AND THE QUEEN.'],['mech','WALKERS AND GUNSHIPS COME LATER IN THE BATTLE.'],['outpost','ENGINEERS BUILD OUTPOSTS AND TURRETS. RAZE THEM FOR BIG DNA.'],['probe','SCOUT PROBES SPY ON YOU. VERTX COUNTERS WHAT IT SEES.'],['i_skull','THE MOTHERSHIP CALLS ORBITAL STRIKES. RUN FROM THE RED CIRCLES.']]},
 {t:'PLAYING VERTX',l:[['hq','THE VERTX CONSORTIUM WANTS O-187. THE BOARD SENT YOU ONE MOTHERSHIP, THE VANGUARD. KILL THE HIVE HEART AND THE QUEEN.'],['dropship','TAP SHIP: BUY TROOPS, FILL THE MANIFEST, LAUNCH. UP TO 3 DROPSHIPS FLY AT ONCE AND LAND AT YOUR RALLY POINT.'],['arc','SHIP LEVELS UNLOCK ARC TROOPERS (CHAIN LIGHTNING), FLAMERS, SNIPERS, WALKERS AND GUNSHIPS. ARMORY UPGRADES ALL TROOPS.'],['i_skull','ORBITAL STRIKE, TURRET POD AND MEDEVAC CALL DOWN FROM ORBIT. BOARD FUNDING ENDS AFTER 5 MINUTES.'],['heart','THE QUEEN IS REBORN AT THE HEART 75 SECONDS AFTER SHE DIES. KILL BOTH.']]},
 {t:'VERTX TROOPS',l:['marine','raider','medic','engineer'].map(u=>[u,DEF[u].nm+' ('+HCOST[u]+'): '+HROLE[u][1]])},
 {t:'VERTX SPECIALISTS',l:['flamer','arc','sniper'].map(u=>[u,DEF[u].nm+' (TECH II, '+HCOST[u]+'): '+HROLE[u][1]]).concat([['','HOLD ANY TROOP ON THE SHIP SCREEN TO SEE ITS NUMBERS.']])},
 {t:'VERTX HEAVY UNITS',l:[['mech','WALKER (TECH III, '+HCOST.mech+'): '+HROLE.mech[1]],['gunship','GUNSHIP (TECH IV, '+HCOST.gunship+'): '+HROLE.gunship[1]],['warhawk','WARHAWK (SHIP LEVEL V, FLEET TAB): COMBAT SHIP IN ORBIT. DEFENDS THE MOTHERSHIP OR STRIKES THE PLANET. DROPS 3 MARINES WHEN SHOT DOWN.'],['dropship','PICK SPOT ON THE SHIP SCREEN: TAP THE MAP WHERE A DROPSHIP LANDS. NEVER CLOSER THAN '+VXDROPR+' TO THE HIVE HEART.']]},
 {t:'VERTX: HOLD GROUND',l:[['marine','ROOTMAT, A LIVING FUNGUS WEB, EATS FOUNDATIONS. SELECT TROOPS AND TAP CLEAR TO PLANT PURGE CHARGES OFF THE CREEP.'],['flamer','HOLD THE ZONE WITH 2 OR MORE ARMED TROOPS AND NO BROOD INSIDE UNTIL IT BURNS CLEAN. MORE TROOPS BURN FASTER.'],['hq','ENGINEERS BUILD A COMMAND POST (+CREDITS) ON CLEARED GROUND, FAR FROM THE HEART. ITS FIELD LINK BOOSTS TROOPS NEAR IT.'],['turret','TURRETS, OUTPOSTS, PYLONS, FENCES AND GATES ONLY GO UP INSIDE THE RING OF A COMMAND POST.'],['gate_c','FENCES STOP EVERYONE. GATES LET VERTX THROUGH AND STOP THE BROOD UNTIL IT BREAKS THEM.']]},
 {t:'KEYS + SAVES',l:[['','SPACE PAUSE. 1 2 3 SPEED. ARROWS PAN. RIGHT-CLICK MOVE/ATTACK.'],['','E EGG. A AUTO-LAY. R SCREAM. F FRENZY. Q QUEEN. B BUILD. V EVOLVE.'],['','Z ARMY. D DRONES. L LARVAE. H HOLD. X STOP.'],['','SHIFT+CLICK ADD/REMOVE. SHIFT+DRAG ADD A BOX. ESC CANCEL.'],['i_crown','3 SAVE SLOTS. AUTOSAVE ON PAUSE AND EVERY FEW MINUTES.'],['','LOAD GAME > EXP GIVES A BACKUP CODE. KEEP IT IN NOTES.']]}];
function scrHelp(){if(MODE!=='title')dimBg(.9);const p=HELP[UI.helpPg]||HELP[0];let y=L.top+8;y=hTitle(p.t,y);txt((UI.helpPg+1)+' / '+HELP.length,W>>1,y,UIC.dim,1,1);y+=12;
 const x=mX(),w=mW();for(const[sp,t]of p.l){const lines=wrap(t,w-(sp?22:4)),h=Math.max(lines.length*7,sp&&SPR[sp]?Math.min(SPR[sp].h,22):0);
  if(sp&&SPR[sp]){const s=SPR[sp];ctx.save();ctx.beginPath();ctx.rect(x,y-2,20,h+4);ctx.clip();dS(sp,((NOW*3)|0),x+10,y+Math.min(s.h,22)+(s.h>22?Math.round((s.h-22)/2):0),false);ctx.restore()}
  lines.forEach((l,i)=>txt(l,x+(sp?22:4),y+i*7+(h>lines.length*7?((h-lines.length*7)>>1):0),UIC.tx));y+=h+6}
 const by=H-SAFE.b-bH()-10,bw=40;button(x,by,bw,bH(),'<','hpg',-1,UI.helpPg>0?0:1);button(x+w-bw,by,bw,bH(),'>','hpg',1,UI.helpPg<HELP.length-1?32:1);button(x+bw+4,by,w-bw*2-8,bH(),'BACK','back',0,0)}
// ---------- in-game overlays ----------
function drawOverlay(dt){
 if(MODE==='over'){scrOver(dt);return}if(MODE==='victory'){scrVictory(dt);return}
 switch(SCR){case'pause':scrPause();break;case'evolve':scrEvolve();break;case'options':scrOptions();break;case'help':scrHelp();break;case'saveas':scrSaveAs();break;case'ship':scrShip();break;case'ulog':ulDraw();break;default:if(SCRS[SCR])SCRS[SCR](dt)}}
function scrPause(){dimBg(.84);let y=L.top+12;y=hTitle('PAUSED',y);const cm=cmpActive();
 txt((cm?G.cmp.pnm+' - '+DIFF[G.diff].nm.slice(0,3):DIFF[G.diff].nm)+(G.pt?' - VERTX - ':' - BROOD - ')+fmtT(G.stats.time),W>>1,y,UIC.dim,1,1);y+=8;
 if(G.pt)txt('SLAIN '+G.stats.kills+'  LOST '+G.stats.lost+'  SHIP '+ROMAN[G.h.tech],W>>1,y,UIC.dim,1,1);
 else txt('SLAIN '+G.stats.kills+'  HATCHED '+G.stats.hatched+'  QUEEN LV'+G.lv,W>>1,y,UIC.dim,1,1);y+=14;
 y=mbtn(y,'RESUME','resume',0,32);
 y=mbtn(y,'SAVE TO SLOT '+G.slot,'save',0,0,UI.saveFlash>0?'SAVED!':'AUTOSAVE IS ON',UI.saveFlash>0?UIC.ac:UIC.dim);
 if(!cm)y=mbtn(y,'SAVE TO ANOTHER SLOT','saveas',0,0);
 const hw=(mW()-4)>>1;button(mX(),y,hw,bH(),'OPTIONS','opts',0,0);button(mX()+mW()-hw,y,hw,bH(),'HOW TO PLAY','help',0,0);y+=bH()+5;
 y=mbtn(y,cm?'SAVE & QUIT':'QUIT TO TITLE','quit',0,16,cm?'THE BATTLE WAITS IN SLOT '+G.slot:'PROGRESS IS SAVED',UIC.dim);
 const ok=savedToDevice(),st=NATIVE?(ok?'SAVED TO IPHONE FILES':'WRITING SAVE...'):storageLabel();txt(st,W>>1,y+4,ok?UIC.ac:UIC.wa,1,1);
 if(UI.saveFlash>0)UI.saveFlash-=1/60}
function scrSaveAs(){dimBg(.88);let y=L.top+12;y=hTitle('SAVE TO SLOT',y);txt('AUTOSAVES WILL GO TO THE CHOSEN SLOT',W>>1,y,UIC.dim,1,1);y+=12;
 for(let i=1;i<=3;i++){const m=slotMeta(SLOTK[i]);y=mbtn(y,'SLOT '+i+(G.slot===i?' (CURRENT)':''),'saveto',i,G.slot===i?4:0,metaStr(m,true,mW()-6),m?UIC.wa:UIC.dim)}
 y=Math.max(y+6,H-SAFE.b-bH()-10);mbtn(y,'BACK','back',0,0)}
function evoSprite(c){const m=G.mut[c];return m?c+'_'+m:c}
function scrEvolve(){if(typeof brEvoScreen==='function'){brEvoScreen();return}// tabs + ascension (07d_brood.js)
 dimBg(.9);const pad=4+SAFE.l,w=W-pad*2-SAFE.r+SAFE.l;let y=L.top+5;const hasPool=liveBlds('pool').length>0;
 txt('EVOLUTION',pad,y,UIC.ac,2,0,UIC.sh);const ds=''+Math.floor(G.dna);txt(ds,W-SAFE.r-5,y+2,'#ff8fd0',1,2);ctx.drawImage(SPR.i_dna.f[0],W-SAFE.r-5-tw(ds)-9,y);y+=14;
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
function beginNew(){const vx=UI.newMode==='human';if(!vx){OPT.firstRun=0;saveOpts()}cmpNewGame(vx?1:0,UI.newDiff,UI.newSlot,vx?0:UI.newTut);sfx('level')}
function menuAct(a,arg){switch(a){
 case'none':break;
 case'cyes':{const f=UI.conf&&UI.conf.yes;UI.conf=null;if(f)f();sfx('ui');break}
 case'cno':UI.conf=null;sfx('ui2');break;
 case'cont':startLoaded('xbA');break;
 case'new':case'new2':MODE='title';SCR='new';UI.newSlot=firstEmptySlot();UI.newTut=OPT.firstRun?1:0;if(!(UI.newDiff>=0))UI.newDiff=1;sfx('ui');break;
 case'load':SCR='load';sfx('ui');break;
 case'opts':UI.optBack=SCR;SCR='options';sfx('ui');break;
 case'help':UI.helpBack=SCR;SCR='help';UI.helpPg=0;sfx('ui');break;
 case'hpg':UI.helpPg=clamp(UI.helpPg+arg,0,HELP.length-1);sfx('ui');break;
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
 case'back':if(MODE==='title'){if(!cmpBack())SCR='main'}else if(SCR==='evolve'){SCR=UI.evoBack||'';UI.evoBack=''}else if(SCR==='options'){SCR=UI.optBack||'pause'}else if(SCR==='help'){SCR=UI.helpBack||'pause'}else if(SCR==='saveas')SCR='pause';else SCR='';sfx('ui2');break;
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
