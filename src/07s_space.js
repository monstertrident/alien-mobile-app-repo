// ===================== 07s_space: THE SPACE LAYER (owned by the space agent) =====================
// Orbit above the planet. Entities with e.sp=1 live in their own SPW x SPH arena (x,y are space coordinates). The planet
// ignores them (no planet drawing, minimap, selection, grid, pathing, physics, creep or fog) and canHit only pairs units on
// the same layer. updEnt returns early for them and for units in an ascend/descend transition (e.asc>0): spUpdate moves
// and fights them. Everything is side-based (team 0 brood / team 1 VERTX) and works the same for the player and the AIs.
// Damage to space units runs through the normal hurt() pipeline (armor, brHurt, spHurt), so kills, bounties and DNA work
// as on the planet. While the space layer simulates, SPX=1 sends planet fx calls (part, floatT, fxBeam, fxRing, decal,
// ping, shake, positional sfx) to the space fx lists instead, so nothing of orbit is drawn on the planet.
//
// ---- API: plain calls without UI (the AIs use these; the buttons wrap them with toasts) ----
// spBuyWarhawk()           VERTX buys a WARHAWK: ship level V, SPWHC credits, at most spWhMax(). Launches from the mothership
//                          with the fleet stance G.h.whSt. Returns the ship or null.
// spSetStance(e|'all',st)  st 'defend' (guard the mothership in orbit) | 'strike' (fly down, hunt the brood on the planet).
//                          'all' also sets the stance new warhawks get. Returns how many ships changed.
// spCanAscend(e)           may e go up to orbit now? (super brood with d.asc or a warhawk, on the planet, mothership in orbit)
// spAscend(e)              send e up: it rises and fades on the planet for 1.5 s, then appears in orbit (brood at the left
//                          edge, warhawks at the mothership). Returns true when it started.
// spAscendList(list)       spAscend every eligible unit of list. Returns the count.
// spDescend(e,x,y)         bring a space unit down: it appears above x,y and drops in (x,y default: spDropPt(e.t)). Returns true.
// spReturnAll(team)        spDescend every unit of that team in orbit (warhawks switch to STRIKE). Returns the count.
// spThreat()               {brood,fleet,ratio,reavers,lancers,ultras,wh,aeg,ms}: brood strength in orbit vs the VERTX
//                          fleet there (ms = mothership hp fraction, 0 if gone).
// msRepairLeft()           mothership repair reserve left (hp); msRepairMax() = the whole reserve (25% of max hp per match).
// spCount(team)            units of that team in orbit (mothership and aegis not counted); spCount(team,type) one type.
// spWhMax(), spWhCount()   the warhawk cap (5 + 2 per HANGAR perk level) and how many exist (orbit, planet, transit).
// spDropPt(team)           where units of that side land: brood near the heart (else queen), VERTX at a command post,
//                          else the VERTX army, else the landing zone. Returns [x,y].
// spPod(units,x,y)         a VERTX drop pod lands the unit types at x,y 2.4 s later (aegis and warhawk crews use it).
// spAiTurn(team)           one round of orbit decisions for an AI-run side (ascend waves / buy warhawks / stances), via
//                          the calls above only. Driven by spUpdate for AI sides while SPAI=1 (set SPAI=0 to drive it yourself).
// Hooks for the core: spInit, spSpawnFleet, spUpdate(dt), spHurt(t,amt,src)->amt.
// Views: drawSpaceView(x,y,w,h) (live orbit view, any screen), spFleetTab(x,y,w)->y (FLEET tab of the SHIP screen),
// spHudBar(x,y,w) (compact mothership/aegis bar for the planet HUDs), spSkyBtn(rx,y,h)->x (brood SKY button), spBar.
// Screen SCR='sky' (SCRS.sky, key K, live: the battle keeps running while it is open).
// Actions (ACTS): sky, spasc (ascend all super broods), spret (return all), spst (arg 'all:defend'|'all:strike'|entity id), spbuy.
// State: G.space={rep,hitT,die,alertT,repW,wh:[warhawks],pods:[{x,y,t,u}],aiT,aiRet}; G.ms; G.aeg[]; G.h.whMax; G.h.whSt.
// Entity fields: asc (0 | 1 rising to orbit | 2 dropping to the planet), ascT, stance ('defend'|'strike', warhawks),
// sph/sax/say/sdx/sdy (space dogfight state), spT (space timer).
const SPW=240,SPH=140,SPSC=.45,SPWHC=160,SPLR=118;
// hull ellipses (arena px) of the capital ships, used for contact and aim points; mothership turret mounts
const SPHULL={mother:[27,9],aegis:[11,5]},SPTUR=[[-16,-4],[15,-4],[-23,2],[22,2]];
const SPAEGP={2:[[188,26],[188,114]],3:[[188,26],[188,114],[146,70]],4:[[188,26],[188,114],[150,46],[150,94]],5:[[188,26],[188,114],[150,46],[150,94],[132,70]]};
let SPX=0,SPVT=-9;
const SPE=[],SPTU=[];for(let i=0;i<4;i++)SPTU.push({a:Math.PI,cd:i*.12,t:null,f:0});

// ---------------- setup ----------------
// spInit(): called by newG (new match and save load) before either side acts. Also registers the SKY screen and actions.
function spInit(){G.ms=null;G.aeg=[];G.space={rep:0,hitT:-99,die:0,alertT:-99,repW:0,wh:[],pods:[]};if(G.h){G.h.whMax=5;G.h.whSt='defend'}
 for(const t of SPTU){t.t=null;t.cd=0}spFxReset();spReg()}
// spSpawnFleet(): the VERTX fleet enters orbit (vxArrive): the mothership (G.ms, HULL perk +20% hp per level) and
// 2 aegis (+1 per AEGIS perk level) parked beside it.
function spSpawnFleet(){if(G.ms&&!G.ms.dead)return;const pk=spPk(),m=spawn('mother',200,70);m.z=0;m.face=-1;m.mhp=m.hp=msMaxHp();G.ms=m;
 G.aeg=[];const n=clamp(2+(pk.aegis|0),2,5);for(const p of SPAEGP[n]){const a=spawn('aegis',p[0],p[1]);a.z=0;a.face=-1;G.aeg.push(a)}
 const S=spS();S.rep=0;S.hitT=-99;S.die=0;G.h.whMax=spWhMax()}
function spS(){return G.space||(G.space={rep:0,hitT:-99,die:0,alertT:-99,repW:0,wh:[],pods:[]})}
function spPk(){return(G.perks&&G.perks[1])||{}}
function msMaxHp(){return Math.round(DEF.mother.hp*(1+.2*(spPk().hull|0)))}
function msRepairMax(){const m=G.ms;return Math.round((m?m.mhp:msMaxHp())*.25)}
function msRepairLeft(){return Math.max(0,msRepairMax()-spS().rep)}
function spWhMax(){return 5+2*(spPk().hangar|0)}
function spWhCount(){let n=0;for(const e of spS().wh)if(e&&!e.dead)n++;return n}
function spCount(team,type){let n=0;for(const e of ENTS)if(e.sp&&!e.dead&&e.t===team&&e.type!=='mother'&&e.type!=='aegis'&&(!type||e.type===type))n++;return n}
// registry of buttons, keys and the SKY screen (runs at match start; the UI tables live in later files)
function spReg(){if(typeof ACTS==='undefined'||ACTS.sky)return;
 ACTS.sky=function(){if(!G.vxOn||!G.ms){toast('NOTHING IN ORBIT YET',UIC.wa);sfx('err');return}UI.skyFrom=SCR&&SCR!=='sky'?SCR:'';SCR='sky';UI.skyAuto=0;sfx('ui')};
 ACTS.skyback=function(){SCR=UI.skyFrom||'';UI.skyFrom='';sfx('ui')};
 ACTS.skyz=function(arg){skySetZ(skyZoom()*(arg>0?1.25:.8));if(skyZoom()<1.03)skySetZ(1);SKYC.ox=SKYC.oy=0;sfx('ui')};
 ACTS.spasc=function(){const n=spAscendList(ENTS.filter(e=>e.t===0&&spCanAscend(e)));if(n){toast(n+' SUPER BROOD'+(n>1?'S':'')+' RISING TO ORBIT',UIC.ac);sfx('morph')}else{toast(G.ms?'NO SUPER BROODS READY ON THE PLANET':'NOTHING IN ORBIT YET',UIC.wa);sfx('err')}};
 ACTS.spret=function(){const n=spReturnAll(G.pt);if(n){toast(n+' RETURNING TO THE PLANET',UIC.ac);sfx('cmd')}else{toast('NOTHING OF YOURS IN ORBIT',UIC.wa);sfx('err')}};
 ACTS.spbuy=function(){const hs=G.h,n=spWhCount(),mx=spWhMax();
  if(!G.ms||G.ms.dead){toast('NO MOTHERSHIP',UIC.dn);sfx('err');return}
  if(hs.tech<5){toast('SHIP LEVEL V (WARHAWK BAY) NEEDED',UIC.wa);sfx('err');return}
  if(n>=mx){toast('HANGAR FULL '+n+'/'+mx,UIC.wa);sfx('err');return}
  if(hs.cr<SPWHC){toast('NEED '+SPWHC+' CREDITS',UIC.wa);sfx('err');return}
  const w=spBuyWarhawk();if(w){toast('WARHAWK LAUNCHED - '+(w.stance==='strike'?'STRIKE':'DEFEND'),UIC.cy);sfx('build')}};
 ACTS.spst=function(arg){let n=0,st='';if(typeof arg==='string'&&arg.slice(0,4)==='all:'){st=arg.slice(4);n=spSetStance('all',st);toast('ALL WARHAWKS: '+(st==='strike'?'STRIKE - HUNT THE BROOD':'DEFEND - GUARD THE MOTHERSHIP'),UIC.cy)}
  else{const e=byId(+arg);if(e){st=e.stance==='strike'?'defend':'strike';n=spSetStance(e,st)}}sfx(n?'cmd':'ui')};
 SCRS.sky=scrSky;BKEYS.KeyK='sky';HKEYS.KeyK='sky'}

// ---------------- actions (both sides, player or AI) ----------------
function spBuyWarhawk(){const hs=G.h,m=G.ms;if(!m||m.dead||!G.vxOn||hs.tech<5||hs.cr<SPWHC||spWhCount()>=spWhMax())return null;
 hs.cr-=SPWHC;const e=spawn('warhawk',m.x-12,m.y+6);e.sp=1;e.z=0;e.face=-1;e.vx=-34;e.vy=rr(-8,8);e.stance=hs.whSt==='strike'?'strike':'defend';e.spT=.9;e.sph='launch';
 spS().wh.push(e);const o=SPX;SPX=1;for(let i=0;i<8;i++)part(e.x+4,e.y,rr(5,30),rr(-10,10),rr(.2,.5),pick(['#4fe3ff','#c9f8ff','#ffc23d']),2,1,0);SPX=o;return e}
function spSetStance(e,st){st=st==='strike'?'strike':'defend';let n=0;
 if(e==='all'){G.h.whSt=st;for(const w of spS().wh)if(w&&!w.dead&&spStance1(w,st))n++;return n}
 return e&&!e.dead&&e.type==='warhawk'&&spStance1(e,st)?1:0}
function spStance1(e,st){if(e.stance===st)return false;e.stance=st;
 if(st==='defend'&&!e.sp&&!e.asc)spAscend(e);// in orbit a STRIKE ship flies down on its own (spHawk); a DEFEND ship on the planet goes up
 return true}
function spCanAscend(e){return!!e&&!e.dead&&!e.sp&&!e.asc&&!e.hid&&(!!e.d.asc||e.type==='warhawk')&&!!G.ms&&!G.ms.dead&&!G.over}
function spAscend(e){if(!spCanAscend(e))return false;e.asc=1;e.ascT=1.5;e.untarg=1;e.tgt=null;e.ord='idle';e.vx*=.3;e.vy*=.3;e.chg=0;e.aim=0;e.aimT=null;e.stun=0;spUnsel(e);
 if(e.type==='warhawk')e.stance='defend';
 const o=SPX;SPX=0;fxRing(e.x,e.y-e.z,2,12,.5,e.t?'#4fe3ff':'#ff5fae');sfx('morph',e.x,e.y);SPX=o;return true}
function spAscendList(list){let n=0;for(const e of list)if(spAscend(e))n++;return n}
function spDescend(e,x,y){if(!e||e.dead||!e.sp||e.type==='mother'||e.type==='aegis')return false;
 if(x===undefined||y===undefined){const p=spDropPt(e.t);x=p[0];y=p[1]}
 const o=SPX;SPX=1;spWarp(e,0);SPX=0;
 e.sp=0;e.x=clamp(x+rr(-7,7),8,WW-8);e.y=clamp(y+rr(-6,6),10,WH-8);e.asc=2;e.ascT=1;e.untarg=1;e.z=(e.d.fly?10:0)+70;e.vx=e.vy=0;e.tgt=null;e.ord='idle';
 e.ptx=NaN;e.path=null;e.gx=e.x;e.gy=e.y;e.chg=0;e.sph='';e.cd=.4;fxRing(e.x,e.y,14,3,.9,e.t?'#4fe3ff':'#ff5fae');sfx('drop',e.x,e.y);SPX=o;return true}
function spReturnAll(team){let n=0;const l=[];for(const e of ENTS)if(e.sp&&!e.dead&&e.t===team&&e.type!=='mother'&&e.type!=='aegis')l.push(e);
 const p=spDropPt(team);for(const e of l){if(e.type==='warhawk')e.stance='strike';if(spDescend(e,p[0],p[1]))n++}return n}
function spDropPt(team){if(team===0){const h=G.heart&&!G.heart.dead?G.heart:G.queen&&!G.queen.dead?G.queen:null;if(h)return[h.x+rr(-16,16),h.y+24];if(G.rally)return[G.rally.x,G.rally.y];return[WW/2,WH/2]}
 const c=vxHQ();if(c)return[c.x+rr(-12,12),c.y+c.r+14];let x=0,y=0,n=0;
 for(const e of ENTS)if(!e.dead&&e.t===1&&!e.sp&&!e.asc&&!e.d.bld&&!e.d.fly&&e.type!=='dropship'){x+=e.x;y+=e.y;n++}
 if(n)return[x/n,y/n];const z=G.h.lz;if(z)return[z.x,z.y];return[WW/2,WH/2]}
function spThreat(){let b=0,f=0,rv=0,ln=0,ul=0,wh=0,ag=0;
 for(const e of ENTS){if(!e.sp||e.dead)continue;const q=e.hp/e.mhp;
  switch(e.type){case'reaver':b+=q;rv++;break;case'lancer':b+=1.6*q;ln++;break;case'ultra':b+=8*q;ul++;break;case'warhawk':f+=1.5*q;wh++;break;case'aegis':f+=3*q;ag++;break;case'mother':f+=4;break}}
 const m=G.ms;return{brood:Math.round(b*10)/10,fleet:Math.round(f*10)/10,ratio:Math.round(b/(f+.1)*100)/100,reavers:rv,lancers:ln,ultras:ul,wh:wh,aeg:ag,ms:m&&!m.dead?Math.round(m.hp/m.mhp*100)/100:0}}
function spUnsel(e){if(e.sel){e.sel=0;const i=SEL.indexOf(e);if(i>=0)SEL.splice(i,1)}if(UI.info===e)UI.info=null}
function spPod(units,x,y){x=clamp(x,14,WW-14);y=clamp(y,14,WH-14);spS().pods.push({x:Math.round(x),y:Math.round(y),t:2.4,u:units.slice()});
 const o=SPX;SPX=0;if(G.pt===0){warnP('VERTX DROP POD INBOUND',UIC.wa);ping(x,y)}else{toast('DROP POD AWAY: '+units.length+' TROOPS',UIC.cy);ping(x,y)}SPX=o}

// spAiTurn(team): the orbit decisions of an AI-run side, made ONLY through the calls the buttons use. spUpdate runs it
// every 1.5 s for each side the player does not control (both sides with the autoplay bot) while SPAI is on; an AI
// with its own orbit logic sets SPAI=0 and calls the API itself.
let SPAI=1;
function spAiTurn(team){if(team===1&&typeof vxaOwnsSpace==='function'&&vxaOwnsSpace())return;const m=G.ms,S=spS();if(!G.vxOn||!m||m.dead||S.die>0)return;const T=spThreat(),up=T.reavers+T.lancers+T.ultras;
 if(team===0){const h=G.heart;
  if(typeof hvOwnsSpace==='function'&&hvOwnsSpace())return;// the hive AI (07e_hiveai.js) makes its own orbit decisions
  if(up&&h&&!h.dead&&h.hp<h.mhp*.35&&T.ratio<.6){S.aiRet=G.t;spReturnAll(0);return}// the hive is dying and orbit is lost: come home
  if(G.t-(S.aiRet||-99)<30)return;const rd=ENTS.filter(e=>e.t===0&&spCanAscend(e));
  if(rd.length&&(rd.length>=5||up>0||T.ms<.5||rd.some(e=>e.type==='ultra')))spAscendList(rd);return}
 const hs=G.h;if(!hs)return;
 if(hs.tech>=5&&spWhCount()<(up>0?spWhMax():Math.min(2,spWhMax()))&&hs.cr>=SPWHC+(up>0?40:160))spBuyWarhawk();
 const want=up>0||T.ms<.35?'defend':'strike';if(spWhCount()&&spAllStance()!==want)spSetStance('all',want)}

// drop pods falling on the planet: drawn on the world canvas in world px (called from renderWorld)
function spDrawPods(cx,cy){const P=G.space&&G.space.pods;if(!P||!P.length)return;
 for(const p of P){const f=1-Math.min(1,Math.max(0,p.t)/2.4),z=Math.max(0,p.t)*95,x=p.x-cx,y=p.y-cy,yy=y-z,w=((NOW*10)|0)%2;
  ctx.globalAlpha=.2+.5*f;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(x,y+1,2+4*f,1+1.4*f,0,0,TAU);ctx.fill();
  ctx.globalAlpha=1;ctx.globalCompositeOperation='lighter';const g=ctx.createLinearGradient(0,yy-30,0,yy);g.addColorStop(0,'rgba(255,122,26,0)');g.addColorStop(.7,'rgba(255,194,61,.5)');g.addColorStop(1,'rgba(255,240,170,.95)');
  ctx.fillStyle=g;ctx.fillRect(x-1.5,yy-30,3,30);ctx.globalAlpha=.8;dImg(glowSpr(7,'#ffc23d'),Math.round(x-7),Math.round(yy-4));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  ctx.fillStyle='#1b2633';ctx.fillRect(x-3,yy-5,6,9);ctx.fillStyle='#5d7a94';ctx.fillRect(x-2,yy-5,4,8);ctx.fillStyle='#a9c6dd';ctx.fillRect(x-2,yy-5,1,8);
  ctx.fillStyle='#4fe3ff';ctx.fillRect(x-1,yy-3,2,2);ctx.fillStyle='#1b2633';ctx.fillRect(x-4,yy+1,2,3);ctx.fillRect(x+2,yy+1,2,3);
  ctx.fillStyle=w?'#fff3b0':'#ffc23d';ctx.fillRect(x-2,yy+4,4,1+w)}}

// ---------------- simulation ----------------
// spUpdate(dt): every battle tick (both modes): transitions, drop pods, strike warhawks on the planet, then the orbit battle.
function spUpdate(dt){const S=spS();SPE.length=0;
 for(let i=0;i<ENTS.length;i++){const e=ENTS[i];if(e.dead)continue;if(e.sp)SPE.push(e);else if(e.asc)spTrans(e,dt)}
 spDeaths();
 if(SPAI&&!G.over){S.aiT=(S.aiT||0)-dt;if(S.aiT<=0){S.aiT=1.5;for(const t of[0,1])if(t!==G.pt||G.bot)spAiTurn(t)}}
 SPX=1;try{spSim(dt)}finally{SPX=0}
 spDeaths();
 for(let i=S.pods.length-1;i>=0;i--){const p=S.pods[i],o=p.t;p.t-=dt;const z=Math.max(0,p.t)*95;
  part(p.x+rr(-1,1),p.y-z,rr(-6,6),rr(-30,-8),.35,pick(['#ffe14d','#ffc23d','#ff7a1a']),2,1,0);if(Math.random()<.6)part(p.x,p.y-z-3,rr(-3,3),-24,.6,'#4fe3ff',1,1,0);
  if(((o*1.6)|0)!==((p.t*1.6)|0))fxRing(p.x,p.y,10,2,.55,'#4fe3ff');if(p.t<=0){S.pods.splice(i,1);spPodLand(p)}}
 S.huT=(S.huT||0)-dt;if(S.huT<=0){S.huT=.8;for(const w of S.wh)if(w&&!w.dead&&!w.sp&&!w.asc&&w.stance==='strike')spHunt(w)}
 const m=G.ms;if(m&&!m.dead){const mm=msMaxHp();if(m.mhp!==mm){m.hp=m.hp/m.mhp*mm;m.mhp=mm}}G.h.whMax=spWhMax()}
// planet side of a transition: rising to orbit (asc 1) or dropping in from orbit (asc 2)
function spTrans(e,dt){e.vx*=.85;e.vy*=.85;e.ascT-=dt;const col=e.t?'#4fe3ff':'#ff5fae';
 if(e.asc===1){e.z+=dt*(26+(1.5-e.ascT)*70);e.untarg=1;e.hid=e.ascT<.55&&((e.ascT*24)|0)%2?1:0;
  if(Math.random()<.8)part(e.x+rr(-2,2),e.y-e.z+3,rr(-5,5),rr(14,34),.45,Math.random()<.5?col:'#ffffff',1,1,0);
  if(e.ascT<=0)spArrive(e);return}
 const z0=e.d.fly?10:0;e.z=z0+Math.max(0,e.ascT)*70;e.hid=e.ascT>.75&&((e.ascT*24)|0)%2?1:0;
 if(Math.random()<.8)part(e.x+rr(-2,2),e.y-e.z-2,rr(-5,5),rr(-30,-10),.4,e.t?pick(['#ffc23d','#ff7a1a','#4fe3ff']):pick(['#ff5fae','#b8337f','#ffffff']),1,1,0);
 if(e.ascT<=0){e.asc=0;e.ascT=0;e.untarg=0;e.hid=0;e.z=z0;e.ord='idle';e.gx=e.x;e.gy=e.y;e.ptx=NaN;fxRing(e.x,e.y,2,14,.4,col);fxDust(e.x,e.y)}}
// a transition finished: the unit now lives in orbit (brood enter at the left edge, warhawks leave the mothership hangar)
function spArrive(e){e.asc=0;e.ascT=0;e.hid=0;e.untarg=0;e.sp=1;e.z=0;e.tgt=null;e.ord='idle';e.path=null;e.ptx=NaN;e.chg=0;e.stun=0;e.aim=0;e.aimT=null;e.cd=.6;e.sph='';e.spT=0;spUnsel(e);
 const m=G.ms;if(e.t===0){e.x=-6;e.y=rr(16,SPH-16);e.vx=e.s.spd||20;e.vy=0;e.face=1}else{e.x=(m?m.x:200)-14;e.y=(m?m.y:70)+6;e.vx=-30;e.vy=rr(-8,8);e.face=-1;e.sph='launch';e.spT=.6}
 SPE.push(e);const o=SPX;SPX=1;spWarp(e,1);SPX=o}
function spWarp(e,inn){const col=e.t?'#4fe3ff':'#ff5fae';fxRing(e.x,e.y,inn?14:2,inn?2:14,.45,col);for(let i=0;i<10;i++){const a=Math.random()*TAU,s=rr(8,30);part(e.x,e.y,Math.cos(a)*s,Math.sin(a)*s,rr(.25,.6),i%3?col:'#ffffff',inn?1:2,1,0)}}
function spPodLand(p){fxBoom(p.x,p.y,10);fxRing(p.x,p.y,2,26,.45,'#c9f8ff');decal(p.x,p.y,2,true);shake(3);sfx('boom',p.x,p.y);
 const d={lx:p.x,ly:p.y-10,k:0};for(let i=0;i<p.u.length;i++){if(!DEF[p.u[i]])continue;const u=spawn(p.u[i],clamp(p.x+FORM[i*2+2]*.7,6,WW-6),clamp(p.y+FORM[i*2+3]*.7,6,WH-6));hLanded(u,d)}}
// STRIKE warhawks on the planet: when idle they hunt the nearest brood (army first, then structures, the heart last resort)
function spHunt(e){if(e.ord!=='idle'||(e.tgt&&!e.tgt.dead))return;let b=null,bs=1e18,s2=null,ss=1e18;
 for(const o of ENTS){if(o.dead||o.t!==0||o.sp||o.hid||o.untarg||o.asc)continue;const d=dd(e.x,e.y,o.x,o.y);
  if(o.d.bld){const v=d+(o.type==='heart'?40000:0);if(v<ss){ss=v;s2=o}}else if(o.type!=='egg'&&d<bs){bs=d;b=o}}
 const t=b&&bs<170*170?b:s2||b;if(!t)return;e.ord='amove';e.tx=clamp(t.x,6,WW-6);e.ty=clamp(t.y,6,WH-6);e.gx=e.tx;e.gy=e.ty;e.ptx=NaN}
// deaths of aegis and warhawks (whenever and wherever they died): explosions, crew pods, crash survivors
function spDeaths(){const S=spS();
 for(let i=G.aeg.length-1;i>=0;i--){const a=G.aeg[i];if(!a||a.dead){G.aeg.splice(i,1);if(a)spAegisDown(a)}}
 for(let i=S.wh.length-1;i>=0;i--){const w=S.wh[i];if(!w||w.dead){S.wh.splice(i,1);if(w)spHawkDown(w)}}}
function spAegisDown(a){const o=SPX;SPX=1;spBoom(a.x,a.y,30,1);fxRing(a.x,a.y,4,60,.7,'#c9f8ff');fxRing(a.x,a.y,2,44,.5,'#4fe3ff');SPVF.t=.35;SPVF.c='#c9f8ff';SPVF.s=4;spSfx('boom');
 for(const e of SPE)if(!e.dead&&e.t===0&&dd(e.x,e.y,a.x,a.y)<(60+e.r)*(60+e.r))hurt(e,120,null,1);
 SPX=0;spPod(['marine','marine','marine','marine','marine','mech'],...spDropPt(1));
 if(G.pt===1)warnP('AN AEGIS IS DOWN - ITS CREW DROPS TO THE PLANET',UIC.dn);else warnP('AN AEGIS SHIELD SHIP IS DOWN!',UIC.ac);SPX=o}
function spHawkDown(w){const o=SPX;
 if(w.sp){SPX=1;spBoom(w.x,w.y,10,0);spSfx('boom');SPX=0;spPod(['marine','marine','marine'],...spDropPt(1))}
 else{SPX=0;fxBoom(w.x,w.y-w.z,9);shake(2);sfx('boom',w.x,w.y);decal(w.x,w.y,2,true);const d={lx:w.x,ly:w.y-10,k:0};
  for(let i=0;i<3;i++){const u=spawn('marine',clamp(w.x+rr(-5,5),6,WW-6),clamp(w.y+rr(-4,4),6,WH-6));hLanded(u,d)}
  if(G.pt===1)toast('WARHAWK DOWN - 3 CREW BAILED OUT',UIC.wa)}
 SPX=o}
// the orbit battle (SPX=1)
function spSim(dt){const S=spS(),m=G.ms;
 if(m&&!m.dead)spMother(m,dt,S);
 for(let i=0;i<SPE.length;i++){const e=SPE[i];if(e.dead||e===m)continue;e.cd-=dt;e.scan-=dt;
  switch(e.type){case'aegis':spAegis(e,dt);continue;case'reaver':spReaver(e,dt);break;case'lancer':spLancer(e,dt);break;case'ultra':spUltra(e,dt);break;case'warhawk':spHawk(e,dt);break;default:spIdle(e,dt)}
  if(e.dead||!e.sp)continue;e.x+=e.vx*dt;e.y+=e.vy*dt;if(e.x<-14){e.x=-14;e.vx=Math.abs(e.vx)}if(e.x>SPW+8){e.x=SPW+8;e.vx=-Math.abs(e.vx)}
  if(e.y<6){e.y=6;e.vy=Math.abs(e.vy)}if(e.y>SPH-6){e.y=SPH-6;e.vy=-Math.abs(e.vy)}}
 // keep small craft from stacking (same team only; the capital ships do not move)
 for(let i=0;i<SPE.length;i++){const a=SPE[i];if(a.dead||!a.sp||a.type==='mother'||a.type==='aegis')continue;
  for(let j=i+1;j<SPE.length;j++){const b=SPE[j];if(b.dead||b.t!==a.t||!b.sp||b.type==='mother'||b.type==='aegis')continue;const dx=b.x-a.x,dy=b.y-a.y,lim=a.r+b.r+1,d2=dx*dx+dy*dy;
   if(d2>=lim*lim)continue;const d=Math.sqrt(d2)||.01,ov=(lim-d)*.5,nx=d>.02?dx/d:.7,ny=d>.02?dy/d:.7;a.x-=nx*ov;a.y-=ny*ov;b.x+=nx*ov;b.y+=ny*ov}}
 spProjUpd(dt);
 for(const e of SPE)if(e.dead&&!e.spDn){e.spDn=1;if(e.type!=='aegis'&&e.type!=='mother'&&e.type!=='warhawk'){spBoom(e.x,e.y,e.type==='ultra'?16:5,0);if(e.type==='ultra')spSfx('boom')}}}
function spMul(e,t){let m=1;if(e.t===0){if(G.frz>0)m*=1.15;if(e.s.vsMs&&(t.type==='mother'||t.type==='aegis'))m*=e.s.vsMs}if(e.s.pierce&&(t.s.ar||0)>=2)m*=1.35;return m}
function spHullR(t){const h=SPHULL[t.type];return h?(h[0]+h[1])*.5:t.r}
function spTouch(e,t,ex){const h=SPHULL[t.type];if(h){const nx=(e.x-t.x)/(h[0]+e.r+ex),ny=(e.y-t.y)/(h[1]+e.r+ex);return nx*nx+ny*ny<=1}const l=t.r+e.r+ex;return dd(e.x,e.y,t.x,t.y)<=l*l}
function spAim(e,t){const h=SPHULL[t.type];if(!h){e.sax=e.say=0;return}const a=Math.random()*TAU,r=Math.sqrt(Math.random());e.sax=Math.cos(a)*h[0]*.8*r;e.say=Math.sin(a)*h[1]*.7*r}
// nearest enemy in orbit (capOnly: mothership/aegis only; L=[x,y,r]: only foes inside that leash circle);
// VERTX ships prefer lancers (charging ones most), reavers prefer the capital ships
function spFoe(e,capOnly,R,L){let b=null,bs=R?R*R:1e18;for(const o of SPE){if(o.t===e.t||o.dead||o.untarg||!o.sp)continue;if(capOnly&&o.type!=='mother'&&o.type!=='aegis')continue;
  if(L){const lr=L[2]+(o.type==='lancer'?60:0);if(dd(o.x,o.y,L[0],L[1])>lr*lr)continue}
  let s=dd(e.x,e.y,o.x,o.y);if(R&&s>(R+o.r)*(R+o.r))continue;if(e.t===1&&o.type==='lancer')s-=o.chg>0?5000:1800;if(e.type==='ultra'&&!o.s.big)s+=4000;
  if(e.type==='reaver'&&(o.type==='mother'||o.type==='aegis'))s*=.4;if(s<bs){bs=s;b=o}}return b}
function spSteer(e,tx,ty,sp,dt,k){const dx=tx-e.x,dy=ty-e.y,d=Math.sqrt(dx*dx+dy*dy);if(d<1){e.vx*=.8;e.vy*=.8;return d}const v=Math.min(sp,d*2.5),q=Math.min(1,dt*(k||5));
 e.vx+=(dx/d*v-e.vx)*q;e.vy+=(dy/d*v-e.vy)*q;if(Math.abs(e.vx)>2)e.face=e.vx<0?-1:1;return d}
function spIdle(e,dt){e.spT-=dt;if(e.spT<=0){e.spT=rr(1.5,3);e.sdx=e.t?rr(140,175):rr(18,70);e.sdy=rr(20,SPH-20)}spSteer(e,e.sdx||40,e.sdy||70,(e.s.spd||20)*.5,dt,2)}
// skyreaver: dive at a point on the target hull, ram it, swing out, dive again
function spReaver(e,dt){let t=e.tgt;if(t&&(t.dead||t.untarg||!t.sp))t=e.tgt=null;
 if(e.scan<=0){e.scan=rr(.45,.7);const n=spFoe(e,false);if(n&&(!t||(n!==t&&dd(e.x,e.y,n.x,n.y)<dd(e.x,e.y,t.x,t.y)*.5))){t=e.tgt=n;spAim(e,t)}}
 if(!t){spIdle(e,dt);return}const sp=e.s.spd||40;
 if(e.sph==='out'){e.spT-=dt;e.vx+=(e.sdx*sp-e.vx)*Math.min(1,dt*7);e.vy+=(e.sdy*sp-e.vy)*Math.min(1,dt*7);e.face=e.vx<0?-1:1;if(e.spT<=0){e.sph='';spAim(e,t)}return}
 spSteer(e,t.x+(e.sax||0),t.y+(e.say||0),sp*1.25,dt,6);
 if(spTouch(e,t,(e.s.rng||3)+1)){if(e.cd<=0){const d=e.s.dmg*spMul(e,t);hurt(t,d,e);e.cd=e.s.cd*(G.frz>0?.7:1);
   const hx=e.x+(t.x-e.x)*.3,hy=e.y+(t.y-e.y)*.3;for(let i=0;i<5;i++)part(hx,hy,rr(-30,30),rr(-30,30),rr(.15,.35),pick(['#ffffff','#ffb3dc','#ff5fae','#ffc23d']),1,1,0);spSfx('bite')}
  const a=Math.atan2(e.y-t.y,e.x-t.x)+rr(-1.2,1.2);e.sdx=Math.cos(a);e.sdy=Math.sin(a);e.sph='out';e.spT=rr(.35,.65)}}
// void lancer: hold at long range (beyond the hull turrets), charge 3.5 s, beam the target
function spLancer(e,dt){let t=e.tgt;if(t&&(t.dead||t.untarg||!t.sp)){t=e.tgt=null;e.chg=0}
 if(e.scan<=0&&e.chg<=0){e.scan=rr(.5,.8);const n=spFoe(e,true)||spFoe(e,false);if(n)t=e.tgt=n}
 if(!t){e.chg=0;spIdle(e,dt);return}
 const dx=t.x-e.x,dy=t.y-e.y,d=Math.sqrt(dx*dx+dy*dy)||1,want=SPLR+spHullR(t)-6;
 if(e.chg>0){e.vx*=.9;e.vy*=.9;e.face=dx<0?-1:1;e.chg-=dt;const nx=e.x+e.face*5,ny=e.y-1;
  if(Math.random()<.7){const a=Math.random()*TAU,r=rr(4,9);part(nx+Math.cos(a)*r,ny+Math.sin(a)*r,-Math.cos(a)*r*2.5,-Math.sin(a)*r*2.5,.4,pick(['#d68cff','#ffb3dc','#ffffff']),1,1,0)}
  if(e.chg<=0){e.chg=0;const ax=t.x+(e.sax||0),ay=t.y+(e.say||0),dm=e.s.dmg*(140/60)*spMul(e,t);hurt(t,dm,e);e.cd=1;
   spBeam(nx,ny,ax,ay,'#d68cff',.45,3.2);spBeam(nx,ny,ax,ay,'#ffffff',.3,1.2);fxRing(ax,ay,2,10,.35,'#ffb3dc');for(let i=0;i<10;i++)part(ax,ay,rr(-40,40),rr(-40,40),rr(.2,.5),pick(['#d68cff','#ffffff','#ff5fae']),2,1,0);spSfx('rail')}return}
 if(d>want+5)spSteer(e,t.x-dx/d*want,t.y-dy/d*want,e.s.spd||22,dt,3);
 else if(d<want-24)spSteer(e,t.x-dx/d*want,t.y-dy/d*want,(e.s.spd||22)*.8,dt,3);
 else{e.vx*=.92;e.vy*=.92;e.face=dx<0?-1:1;if(e.cd<=0){e.chg=e.s.chg||3.5;spAim(e,t)}}}
// ultra brood: slow, bites the nearest capital ship (x2 damage) with splash
function spUltra(e,dt){let t=e.tgt;if(t&&(t.dead||t.untarg||!t.sp))t=e.tgt=null;
 if(e.scan<=0){e.scan=rr(.6,.9);const n=spFoe(e,false);if(n&&n!==t){t=e.tgt=n;spAim(e,t)}}
 if(!t){spIdle(e,dt);return}
 if(spTouch(e,t,(e.s.rng||10)*.6)){e.vx*=.85;e.vy*=.85;e.face=t.x<e.x?-1:1;
  if(e.cd<=0){const d=e.s.dmg*spMul(e,t);hurt(t,d,e);e.cd=e.s.cd*(G.frz>0?.7:1);const hx=e.x+e.face*8,hy=e.y;
   if(e.s.spl)for(const o of SPE)if(o!==t&&!o.dead&&o.t!==e.t&&o.sp&&dd(o.x,o.y,hx,hy)<(e.s.spl+o.r)*(e.s.spl+o.r))hurt(o,d*.5,e);
   fxRing(hx,hy,2,e.s.spl||12,.35,'#ff5fae');for(let i=0;i<10;i++)part(hx,hy,rr(-40,40),rr(-40,40),rr(.2,.5),pick(['#ffffff','#ffb3dc','#ff5fae','#7cff4f']),2,1,0);spSfx('bite')}}
 else spSteer(e,t.x+(e.sax||0),t.y+(e.say||0),e.s.spd||18,dt,3)}
// warhawk in orbit: DEFEND guards the mothership (dogfights brood, hunts lancers); STRIKE flies down to the planet
function spHawk(e,dt){const m=G.ms;
 if(e.sph==='launch'){e.spT-=dt;e.vx*=.97;e.vy*=.97;if(Math.random()<.6)part(e.x+6,e.y,rr(10,30),rr(-4,4),.3,pick(['#ffc23d','#ff7a1a']),1,1,0);if(e.spT>0)return;e.sph=''}
 if(e.stance==='strike'){spDescend(e);return}
 const L=[m?m.x-30:170,m?m.y:70,m?88:999];// DEFEND: engage only what comes near the fleet
 let t=e.tgt;if(t&&(t.dead||t.untarg||!t.sp||dd(t.x,t.y,L[0],L[1])>(L[2]+80)*(L[2]+80)))t=e.tgt=null;if(e.scan<=0){e.scan=rr(.3,.5);t=e.tgt=spFoe(e,false,0,L)}
 if(Math.random()<.4)part(e.x-e.face*5,e.y+.5,-e.face*rr(10,25),rr(-3,3),.22,pick(['#ffc23d','#4fe3ff']),1,1,0);
 if(!t){const l=spS().wh,k=Math.max(0,l.indexOf(e)),sx=(m?m.x:200)-44-(k%3)*10,sy=(m?m.y:70)+[-34,34,-14,14,-52,52,0,-24,24][k%9];
  spSteer(e,sx,sy+Math.sin(G.t*.8+e.id)*3,e.s.spd||30,dt,3);if(Math.abs(e.vx)<4)e.face=-1;return}
 const rng=e.s.rng||42,dx=t.x-e.x,dy=t.y-e.y,d=Math.sqrt(dx*dx+dy*dy)||1,sp=e.s.spd||30;
 if(d>rng*.8)spSteer(e,t.x,t.y,sp*1.1,dt,4);
 else{if(!e.sdx)e.sdx=Math.random()<.5?1:-1;const tx=-dy/d*e.sdx,ty=dx/d*e.sdx,rad=(d-rng*.6)/rng;e.vx+=((tx-dx/d*-rad)*sp-e.vx)*Math.min(1,dt*3);e.vy+=((ty-dy/d*-rad)*sp-e.vy)*Math.min(1,dt*3)}
 e.face=dx<0?-1:1;
 if(e.cd<=0&&d<=rng+t.r){spShot(e,t,2,e.s.dmg*spMul(e,t),e.x+e.face*5,e.y+1);e.cd=e.s.cd;if(Math.random()<.4)spSfx('gun')}}
// aegis: parked; its turret shoots brood in range
function spAegis(a,dt){let t=a.tgt;if(t&&(t.dead||t.untarg||!t.sp||dd(a.x,a.y,t.x,t.y)>(a.s.rng+t.r)*(a.s.rng+t.r)))t=a.tgt=null;
 if(!t&&a.scan<=0){a.scan=.3;t=a.tgt=spFoe(a,false,a.s.rng)}if(t&&a.cd<=0){spShot(a,t,3,a.s.dmg,a.x,a.y-4);a.cd=a.s.cd*rr(.9,1.1)}}
// mothership: self-repair (after 8 s without damage, at most 25% of max hp per match), 4 hull turrets, the death sequence
function spMother(m,dt,S){
 if(S.die>0){S.die-=dt;m.fl=((S.die*9)|0)%3===0?.05:m.fl;
  if(Math.random()<dt*14){const h=SPHULL.mother,a=Math.random()*TAU,r=Math.sqrt(Math.random());spBoom(m.x+Math.cos(a)*h[0]*r,m.y+Math.sin(a)*h[1]*r,rr(4,10),0);if(Math.random()<.3)spSfx('boom')}
  if(S.die<=0){S.die=0;spBoom(m.x,m.y,50,1);fxRing(m.x,m.y,6,110,1.1,'#ffffff');fxRing(m.x,m.y,4,80,.9,'#ffc23d');fxRing(m.x,m.y,2,55,.7,'#4fe3ff');
   SPWR.t0=NOW;SPWR.x=m.x;SPWR.y=m.y;SPWR.on=1;SPVF.t=.6;SPVF.c='#ffffff';SPVF.s=7;spSfx('boom');m.untarg=0;killE(m,null);
   SPX=0;shake(8);flash('#ffffff',.6);sfx('boom');for(let i=0;i<14;i++){const x=CAM.x+rr(0,L.viewR/ZM.z),y=CAM.y+rr(0,(L.viewB-L.viewT)/ZM.z);part(x,y-rr(60,140),rr(-30,30),rr(90,160),rr(.7,1.3),pick(['#ffe14d','#ff7a1a','#ffc23d']),2,1,0)}SPX=1}
  return}
 if(G.t-S.hitT>=8&&m.hp<m.mhp){const cap=msRepairMax();if(S.rep<cap){const h=Math.min(m.mhp-m.hp,cap-S.rep,m.mhp*.006*dt);m.hp+=h;S.rep+=h;
   if(Math.random()<dt*4){const a=Math.random()*TAU;part(m.x+Math.cos(a)*20,m.y+Math.sin(a)*6,0,-8,.6,'#7cff4f',1,1,0)}
   if(S.rep>=cap-.01){S.rep=cap;if(G.pt===1){const o=SPX;SPX=0;warnP('MOTHERSHIP REPAIR RESERVE EMPTY',UIC.wa);SPX=o}}}}
 for(let i=0;i<4;i++){const T=SPTU[i],tx=m.x+SPTUR[i][0],ty=m.y+SPTUR[i][1],R=m.s.rng||80;T.cd-=dt;if(T.f>0)T.f-=dt;let t=T.t;
  if(t&&(t.dead||t.untarg||!t.sp||dd(tx,ty,t.x,t.y)>(R+t.r)*(R+t.r)))t=T.t=null;
  if(!t&&T.cd<=0){let b=null,bs=(R+4)*(R+4);for(const o of SPE){if(o.t!==0||o.dead||o.untarg||!o.sp)continue;const s=dd(tx,ty,o.x,o.y)+(o.type==='lancer'?-200:0);if(s<bs){bs=s;b=o}}t=T.t=b;if(!t)T.cd=.2}
  if(t){const a=Math.atan2(t.y-ty,t.x-tx);let da=a-T.a;while(da>Math.PI)da-=TAU;while(da<-Math.PI)da+=TAU;T.a+=clamp(da,-dt*6,dt*6);
   if(T.cd<=0&&Math.abs(da)<.5){spShot(m,t,1,m.s.dmg,tx+Math.cos(T.a)*3,ty+Math.sin(T.a)*3);T.cd=m.s.cd*rr(.9,1.1);T.f=.08;if(Math.random()<.3)spSfx('gun')}}}}
// spHurt(t,amt,src): t is a space entity about to take amt (after armor and brHurt). Returns what t itself takes:
// each living aegis soaks 35% of the mothership damage (at most 80% together); a skyreaver within 20 px of a void lancer
// takes 60% of the lancer damage; a killing blow on the mothership starts its 3 s death sequence (then it dies).
function spHurt(t,a,src){const S=spS();
 if(t.type==='mother'||t.type==='aegis'){if(src&&src.t!==t.t){if(t.type==='mother')S.hitT=G.t;
   if(G.pt===t.t&&G.t-S.alertT>22){S.alertT=G.t;const o=SPX;SPX=0;warnP(t.type==='mother'?'THE MOTHERSHIP IS UNDER ATTACK!':'AN AEGIS IS UNDER ATTACK IN ORBIT',UIC.dn);sfx('warn');SPX=o}}}
 if(t===G.ms){if(S.die>0)return 0;let n=0;for(const g of G.aeg)if(g&&!g.dead&&g.sp)n++;
  if(n){const tot=Math.min(.8,.35*n),each=a*tot/n;for(const g of G.aeg)if(g&&!g.dead&&g.sp){hurt(g,each,src,1);g.fl=.06}a*=1-tot}
  if(t.hp-a<=0){t.hp=Math.max(1,t.hp);t.untarg=1;S.die=3.2;const o=SPX;SPX=0;
   if(MODE==='game'&&!SCR&&!G.bot){SCR='sky';UI.skyAuto=1;UI.skyFrom=''}
   if(G.pt===1)warnP('THE VANGUARD IS BREAKING UP!',UIC.dn);else warnP('THE MOTHERSHIP IS BREAKING UP!',UIC.ac);sfx('alarm');SPX=o;return 0}
  return a}
 if(t.type==='lancer'&&t.t===0){let rv=null,bs=20*20;for(const o of SPE)if(o.type==='reaver'&&!o.dead&&o.t===0&&o.sp){const d=dd(o.x,o.y,t.x,t.y);if(d<bs){bs=d;rv=o}}
  if(rv){hurt(rv,a*.6,src,1);a*=.4}}
 return a}

// ---------------- space fx (orbit only; cosmetic parts tick with real time in the views) ----------------
const SPN=520,SPPX=new Float32Array(SPN),SPPY=new Float32Array(SPN),SPPVX=new Float32Array(SPN),SPPVY=new Float32Array(SPN),SPPL=new Float32Array(SPN),SPPM=new Float32Array(SPN),SPPS=new Uint8Array(SPN),SPPA=new Uint8Array(SPN),SPPC=new Array(SPN).fill('#fff');let spPH=0;
function spPart(x,y,vx,vy,l,c,s,add){const i=spPH;spPH=(spPH+1)%SPN;SPPX[i]=x;SPPY[i]=y;SPPVX[i]=vx;SPPVY[i]=vy;SPPL[i]=l;SPPM[i]=l;SPPC[i]=c;SPPS[i]=s||1;SPPA[i]=add?1:0}
const SPBM=[];for(let i=0;i<28;i++)SPBM.push({x0:0,y0:0,x1:0,y1:0,t:0,m:1,c:'',w:1});let spBH=0;
function spBeam(x0,y0,x1,y1,c,t,w){const b=SPBM[spBH];spBH=(spBH+1)%SPBM.length;b.x0=x0;b.y0=y0;b.x1=x1;b.y1=y1;b.t=b.m=t;b.c=c;b.w=w||1}
const SPRG=[];for(let i=0;i<24;i++)SPRG.push({x:0,y:0,r0:0,r1:0,t:0,m:1,c:''});let spRH=0;
function spRing(x,y,r0,r1,t,c){const g=SPRG[spRH];spRH=(spRH+1)%SPRG.length;g.x=x;g.y=y;g.r0=r0;g.r1=r1;g.t=g.m=t;g.c=c}
const SPFT=[];for(let i=0;i<14;i++)SPFT.push({x:0,y:0,t:0,s:'',c:''});let spFH=0;
function spFloat(s,x,y,c){const f=SPFT[spFH];spFH=(spFH+1)%SPFT.length;f.x=x;f.y=y;f.t=1.1;f.s=s;f.c=c}
const SPBO=[];for(let i=0;i<20;i++)SPBO.push({x:0,y:0,r:0,t:0,m:1});let spOH=0;
// a glowing blast (fireball + sparks); big=1 adds smoke and a long fade
function spBoom(x,y,r,big){const b=SPBO[spOH];spOH=(spOH+1)%SPBO.length;b.x=x;b.y=y;b.r=r;b.t=b.m=big?1.1:.5;
 const n=Math.min(60,8+r*2);for(let i=0;i<n;i++){const a=Math.random()*TAU,s=rr(6,22+r*2.2);spPart(x,y,Math.cos(a)*s,Math.sin(a)*s,rr(.3,.8)*(big?1.6:1),pick(['#ffffff','#ffe14d','#ffc23d','#ff7a1a','#a33a10']),Math.random()<.4?2:1,1)}
 if(big)for(let i=0;i<14;i++){const a=Math.random()*TAU,s=rr(3,12);spPart(x+Math.cos(a)*r*.3,y+Math.sin(a)*r*.3,Math.cos(a)*s,Math.sin(a)*s,rr(1,2),pick(['#2a2024','#3e2a3a','#463452']),2,0)}}
// projectiles in orbit (damage on arrival). k: 1 hull turret bolt, 2 warhawk round, 3 aegis bolt
const SQN=200,SQX=new Float32Array(SQN),SQY=new Float32Array(SQN),SQOX=new Float32Array(SQN),SQOY=new Float32Array(SQN),SQSX=new Float32Array(SQN),SQSY=new Float32Array(SQN),SQT=new Float32Array(SQN),SQD=new Float32Array(SQN),SQDM=new Float32Array(SQN),SQK=new Uint8Array(SQN),SQL=new Uint8Array(SQN),SQTG=new Array(SQN).fill(null),SQSR=new Array(SQN).fill(null);let spQH=0;
function spShot(e,t,k,dmg,sx,sy){let i=-1;for(let n=0;n<SQN;n++){const j=(spQH+n)%SQN;if(!SQL[j]){i=j;break}}if(i<0)return;spQH=(i+1)%SQN;
 const d=Math.sqrt(dd(sx,sy,t.x,t.y));SQL[i]=1;SQK[i]=k;SQX[i]=SQOX[i]=SQSX[i]=sx;SQY[i]=SQOY[i]=SQSY[i]=sy;SQT[i]=0;SQD[i]=Math.max(.05,d/(k===2?230:k===1?190:160));SQDM[i]=dmg;SQTG[i]=t;SQSR[i]=e;
 spPart(sx,sy,0,0,.07,k===2?'#ffe14d':'#c9f8ff',2,1)}
function spProjUpd(dt){for(let i=0;i<SQN;i++){if(!SQL[i])continue;const t=SQTG[i];SQT[i]+=dt/SQD[i];const p=Math.min(1,SQT[i]);SQOX[i]=SQX[i];SQOY[i]=SQY[i];
 SQX[i]=lerp(SQSX[i],t.x,p);SQY[i]=lerp(SQSY[i],t.y,p);if(p<1)continue;SQL[i]=0;const src=SQSR[i];SQTG[i]=null;SQSR[i]=null;
 if(!t.dead&&t.sp&&!t.untarg){hurt(t,SQDM[i],src&&!src.dead?src:null);for(let n=0;n<3;n++)spPart(t.x,t.y,rr(-25,25),rr(-25,25),rr(.12,.25),SQK[i]===2?'#ffe14d':'#c9f8ff',1,1)}}}
function spFxReset(){SPPL.fill(0);SQL.fill(0);SQTG.fill(null);SQSR.fill(null);for(const b of SPBM)b.t=0;for(const g of SPRG)g.t=0;for(const f of SPFT)f.t=0;for(const b of SPBO)b.t=0;SPWR.on=0;SPVF.t=0}
const SPWR={on:0,t0:0,x:0,y:0},SPVF={t:0,c:'#fff',s:0};
// SKY screen camera: zoom z (0 = the default for the layout), a follow target cx,cy that tracks the fight, a manual pan
// offset ox,oy (drag; it eases back to the fight 3 s after the last drag), kd = UI px per orbit unit, box = the view rect
const SKYC={z:0,cx:SPW/2,cy:SPH/2,ox:0,oy:0,mt:-9,t:0,kd:1,box:null,pd:1,pz:1};
function skyZoom(){return SKYC.z||(L.land?1.35:1.7)}
function skySetZ(v){SKYC.z=clamp(v,1,2.8)}
function skyIn(x,y){const b=SKYC.box;return!!b&&x>=b[0]&&y>=b[1]&&x<b[0]+b[2]&&y<b[1]+b[3]}
function skyPan(dx,dy){SKYC.ox-=dx/SKYC.kd;SKYC.oy-=dy/SKYC.kd;SKYC.mt=NOW}
// red-hot copy of a sprite frame (the wreck glows, then cools)
let spHotC=null,spHotF=null;function spHot(f){if(spHotF===f)return spHotC;const c=mkCv(f.width,f.height),x=c.getContext('2d');x.drawImage(f,0,0);x.globalCompositeOperation='source-atop';x.fillStyle='#ff7a1a';x.fillRect(0,0,f.width,f.height);spHotF=f;return spHotC=c}let spFxN=-1;
function spFxTick(){let dt=NOW-spFxN;spFxN=NOW;if(!(dt>=0))dt=0;if(dt>1){for(let i=0;i<SPN;i++)SPPL[i]=0;for(const b of SPBM)b.t=0;for(const g of SPRG)g.t=0;for(const b of SPBO)b.t=0;dt=0}dt=Math.min(dt,.1);if(!dt)return;
 const dr=1-dt*1.2;for(let i=0;i<SPN;i++){if(SPPL[i]<=0)continue;SPPL[i]-=dt;SPPX[i]+=SPPVX[i]*dt;SPPY[i]+=SPPVY[i]*dt;SPPVX[i]*=dr;SPPVY[i]*=dr}
 for(const b of SPBM)if(b.t>0)b.t-=dt;for(const g of SPRG)if(g.t>0)g.t-=dt;for(const f of SPFT)if(f.t>0){f.t-=dt;f.y-=dt*10}for(const b of SPBO)if(b.t>0)b.t-=dt;if(SPVF.t>0)SPVF.t-=dt;
 if(SPWR.on){const a=NOW-SPWR.t0;if(a>7)SPWR.on=0;else if(a<4&&Math.random()<.7){const k=(Math.random()*3)|0,p=spWreckP(k,a);spPart(p[0]+rr(-3,3),p[1]+rr(-2,2),rr(-6,6),rr(-6,6),rr(.4,.9),pick(['#ffe14d','#ff7a1a','#a33a10','#463452']),Math.random()<.5?2:1,1)}}}
function spWreckP(k,a){return[SPWR.x+(k-1)*(10+a*7),SPWR.y+a*a*1.6+(k===1?a*4:a*1.5)]}
function spSfx(n){if(NOW-SPVT<.4){const o=SPX;SPX=0;sfx(n);SPX=o}}

// ---------------- views ----------------
// cached soft glow disc (drawn scaled; smoothing on)
const SPGL={};function spGlow(col){let c=SPGL[col];if(c)return c;c=mkCv(32,32);const x=c.getContext('2d'),g=x.createRadialGradient(16,16,0,16,16,16),r=hex2rgb(col).join(',');
 g.addColorStop(0,'rgba('+r+',1)');g.addColorStop(.3,'rgba('+r+',.55)');g.addColorStop(.65,'rgba('+r+',.18)');g.addColorStop(1,'rgba('+r+',0)');x.fillStyle=g;x.fillRect(0,0,32,32);return SPGL[col]=c}
function spSpr(c,name,fr,x,y,sc,left,white,hd){const s=SPR[name];if(!s)return;const n=s.f.length;fr=((fr|0)%n+n)%n;const w=Math.round(s.w*sc),h=Math.round(s.h*sc);
 if(typeof hvxSpOn==='function'&&hvxSpOn(s,sc)){c.drawImage(hvxSpS(s,fr,left,white,clamp(Math.round(sc),2,HIQX)),Math.round(x-w/2),Math.round(y-h/2),w,h);return}// HI-BIT ships (01e_hi_vx.js)
 const img=hd?hdS(s,fr,left,white):white?(left?s.wl[fr]:s.wf[fr]):(left?s.l[fr]:s.f[fr]);c.drawImage(img,Math.round(x-w/2),Math.round(y-h/2),w,h)}
// drawSpaceView(x,y,w,h): the live orbit view in the UI rect x,y,w,h (any screen). It is drawn on the device-resolution world
// canvas under a hole cut in the UI canvas, so the ships stay crisp. hp bars and labels go on the UI canvas on top.
function drawSpaceView(x,y,w,h,zm){if(!G||!wctx)return;SPVT=NOW;spFxTick();
 const R=ZM.R,T=ctx.getTransform?ctx.getTransform():null,ox=T?T.e:0,oy=T?T.f:BOY,X0=Math.round(ZM.ox+(x+ox)*R),Y0=Math.round(ZM.oy+(y+oy)*R),WD=Math.max(8,Math.round(w*R)),HD=Math.max(8,Math.round(h*R));
 ctx.clearRect(x,y,w,h);if(MODE==='title')UI.wclr=0;
 const c=wctx;c.save();c.setTransform(1,0,0,1,0,0);c.beginPath();c.rect(X0,Y0,WD,HD);c.clip();c.imageSmoothingEnabled=false;
 let jx=0,jy=0;if(SPVF.t>0&&SPVF.s){jx=Math.round(rr(-1,1)*SPVF.s*SPVF.t);jy=Math.round(rr(-1,1)*SPVF.s*SPVF.t)}
 c.setTransform(2,0,0,2,X0,Y0);artSpaceBg(c,0,0,Math.ceil(WD/2),Math.ceil(HD/2),NOW*1.5);c.setTransform(1,0,0,1,0,0);
 // the planet's glow far below
 for(let i=0;i<6;i++){c.globalAlpha=.05+i*.025;c.fillStyle=i<3?'#3a1442':'#5a2a6e';const bh=Math.round(HD*.05*(6-i));c.fillRect(X0,Y0+HD-bh,WD,bh)}c.globalAlpha=1;
 const zz=zm>1?zm:1,kd=Math.min(WD/SPW,HD/SPH)*zz;let ax=X0+(WD-SPW*kd)/2+jx,ay=Y0+(HD-SPH*kd)/2+jy;
 if(zz>1){// zoomed SKY view: follow the mothership and the brood fighting it, plus the player's pan
  const C=SKYC,dt=clamp(NOW-(C.t||NOW),0,.1),ms=G.ms;C.t=NOW;let tx=SPW/2,ty=SPH/2;
  if(ms&&!ms.dead){tx=ms.x;ty=ms.y;let n=0,sx=0,sy=0;for(const e of SPE)if(!e.dead&&e.sp&&e.t===0){sx+=e.x;sy+=e.y;n++}if(n){tx=(tx+sx/n)/2;ty=(ty+sy/n)/2}}
  C.cx+=(tx-C.cx)*Math.min(1,dt*1.6);C.cy+=(ty-C.cy)*Math.min(1,dt*1.6);if(NOW-C.mt>3){const q=Math.exp(-dt*1.3);C.ox*=q;C.oy*=q}
  const hw=WD/2/kd,hh=HD/2/kd,fit=(v,h2,lo,hi)=>hi-lo<=2*h2?(lo+hi)/2:clamp(v,lo+h2,hi-h2),cx=fit(C.cx+C.ox,hw,-18,SPW+14),cy=fit(C.cy+C.oy,hh,-10,SPH+12);
  C.ox=cx-C.cx;C.oy=cy-C.cy;C.kd=kd/R;ax=X0+WD/2-cx*kd+jx;ay=Y0+HD/2-cy*kd+jy}
 let ss=SPSC*kd;const hd=OPT.hd&&ss>=1.3&&Math.abs(ss-Math.round(ss))>.12;if(!hd)ss=Math.max(1,Math.round(ss));
 c.imageSmoothingEnabled=hd;const P=(v)=>ax+v*kd,Q=(v)=>ay+v*kd,S=spS(),m=G.ms;
 // aegis shield tethers to the mothership
 if(m&&!m.dead)for(const a of G.aeg){if(!a||a.dead)continue;c.fillStyle='#4fe3ff';const n=10;for(let i=0;i<n;i++){const f=((i+NOW*2)%n)/n;c.globalAlpha=.12+.25*Math.sin(f*Math.PI);
  const px=P(lerp(a.x,m.x,f)),py=Q(lerp(a.y,m.y,f));c.fillRect(Math.round(px),Math.round(py),Math.max(1,Math.round(kd*.6)),Math.max(1,Math.round(kd*.6)))}}c.globalAlpha=1;
 // mothership (bobbing; shakes and lists while it breaks up) and its hull turrets
 if(m&&!m.dead){const bob=Math.sin(NOW*.9)*kd*.8,dy=S.die>0?(3.2-S.die):0,tl=S.die>0?dy*.03:0;let mx=P(m.x),my=Q(m.y)+bob+dy*dy*kd*.4;if(S.die>0){mx+=rr(-1,1)*kd*.6;my+=rr(-1,1)*kd*.6}
  c.globalCompositeOperation='lighter';c.globalAlpha=.18+.06*Math.sin(NOW*2);const g=spGlow('#4fe3ff'),gr=40*kd;c.drawImage(g,mx-gr,my-gr*.5,gr*2,gr);c.globalAlpha=1;c.globalCompositeOperation='source-over';
  c.save();c.translate(mx,my);if(tl)c.rotate(tl);spSpr(c,'mother',((NOW*3)|0)%2,0,0,ss,false,m.fl>0,hd);
  for(let i=0;i<4;i++){const t=SPTU[i],tx=SPTUR[i][0]*kd,ty=SPTUR[i][1]*kd,u=Math.max(1,kd*.55);c.fillStyle='#1b2638';c.fillRect(Math.round(tx-u*2),Math.round(ty-u),Math.round(u*4),Math.round(u*1.6));
   c.strokeStyle=t.f>0?'#ffffff':'#a9c1d9';c.lineWidth=Math.max(1,u*.8);c.beginPath();c.moveTo(tx,ty-u*.4);c.lineTo(tx+Math.cos(t.a)*u*3.4,ty-u*.4+Math.sin(t.a)*u*3.4);c.stroke();
   c.fillStyle=t.f>0?'#ffffff':'#5f7d9c';c.fillRect(Math.round(tx-u),Math.round(ty-u*1.6),Math.round(u*2),Math.round(u*1.4))}
  c.restore()}
 // wreck of a destroyed mothership: three hull pieces drifting apart
 if(SPWR.on){const a=NOW-SPWR.t0,s=SPR.mother,f=s.f[0],al=clamp(1.2-a/6,0,1);if(al>0){const cw=f.width/3;c.globalAlpha=al;
  for(let k=0;k<3;k++){const p=spWreckP(k,a);c.save();c.translate(P(p[0]),Q(p[1]));c.rotate((k-1)*a*.12+(k===1?a*.03:0));const dw=cw*ss,dh=f.height*ss;c.drawImage(f,k*cw,0,cw,f.height,-dw/2,-dh/2,dw,dh);
   const ht=clamp(1-a/2.5,0,.75);if(ht>0){c.globalAlpha=al*ht;c.drawImage(spHot(f),k*cw,0,cw,f.height,-dw/2,-dh/2,dw,dh);c.globalAlpha=al}c.restore()}c.globalAlpha=1}}
 // aegis + shield glow
 for(const a of G.aeg){if(!a||a.dead)continue;const bx=P(a.x),by=Q(a.y)+Math.sin(NOW*1.1+a.id)*kd*.6;spSpr(c,'aegis',((NOW*2+a.id)|0)%2,bx,by,ss,true,a.fl>0,hd);
  c.globalCompositeOperation='lighter';c.globalAlpha=(a.fl>0?.95:.55)+.15*Math.sin(NOW*3+a.id);spSpr(c,'aegis_shield',((NOW*2)|0)%2,bx,by+1.5*ss,ss,false,false,hd);c.globalAlpha=1;c.globalCompositeOperation='source-over'}
 // small craft
 for(const e of SPE){if(e.dead||!e.sp||e.type==='mother'||e.type==='aegis')continue;const ex=P(e.x),ey=Q(e.y)+(e.type==='ultra'?Math.sin(NOW*3+e.id)*kd*.5:0),lf=e.face<0;
  if(e.type==='lancer'){const ch=e.chg>0;if(ch){const p=1-e.chg/(e.s.chg||3.5),tx=ex+e.face*5*kd,g=spGlow('#d68cff'),r=(2+p*6)*kd;c.globalCompositeOperation='lighter';c.globalAlpha=.5+.4*p;c.drawImage(g,tx-r,ey-kd-r,r*2,r*2);c.globalAlpha=1;c.globalCompositeOperation='source-over';
    const t=e.tgt;if(t&&p>.65&&((NOW*8)|0)%2){c.globalAlpha=.5;c.fillStyle='#ff5fae';const x1=P(t.x+(e.sax||0)),y1=Q(t.y+(e.say||0)),n=14;for(let i=1;i<n;i++)c.fillRect(Math.round(lerp(tx,x1,i/n)),Math.round(lerp(ey-kd,y1,i/n)),Math.max(1,kd*.5|0),Math.max(1,kd*.5|0));c.globalAlpha=1}}
   spSpr(c,ch?'lancer_charge':'lancer',((NOW*6+e.id)|0)%2,ex,ey,ss,lf,e.fl>0,hd);continue}
  const nm=e.type==='warhawk'?'warhawk':e.type==='ultra'?'ultra':e.type==='reaver'?'reaver':e.type,fr=e.type==='reaver'?((NOW*12+e.id)|0)%4:e.type==='ultra'?((NOW*5+e.id)|0)%4:((NOW*8+e.id)|0)%2;
  spSpr(c,SPR[nm]?nm:'gunship',fr,ex,ey,ss,lf,e.fl>0,hd)}
 // projectiles, beams, particles, blasts, rings
 c.imageSmoothingEnabled=false;const u=Math.max(1,Math.round(kd*.6));
 for(let i=0;i<SQN;i++){if(!SQL[i])continue;const k=SQK[i],x1=Math.round(P(SQX[i])),y1=Math.round(Q(SQY[i])),x0=Math.round(P(SQOX[i])),y0=Math.round(Q(SQOY[i]));
  c.strokeStyle=k===2?'#ffc23d':'#4fe3ff';c.lineWidth=u;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();c.fillStyle=k===2?'#ffe14d':'#ffffff';c.fillRect(x1-(u>>1),y1-(u>>1),u,u)}
 c.globalCompositeOperation='lighter';
 for(const b of SPBO){if(b.t<=0)continue;const p=1-b.t/b.m,r=b.r*kd*(.6+p*1.1),g=spGlow(p<.3?'#ffe14d':'#ff7a1a');c.globalAlpha=Math.min(1,b.t/b.m*1.4);c.drawImage(g,P(b.x)-r,Q(b.y)-r,r*2,r*2);
  if(p<.25){const g2=spGlow('#ffffff'),r2=r*.5;c.drawImage(g2,P(b.x)-r2,Q(b.y)-r2,r2*2,r2*2)}}
 for(const b of SPBM){if(b.t<=0)continue;c.globalAlpha=Math.min(1,b.t/b.m*1.6);c.strokeStyle=b.c;c.lineWidth=Math.max(1,b.w*kd*(.5+.5*b.t/b.m));c.beginPath();c.moveTo(P(b.x0),Q(b.y0));c.lineTo(P(b.x1),Q(b.y1));c.stroke()}
 for(let i=0;i<SPN;i++){if(SPPL[i]<=0||!SPPA[i])continue;const s=Math.max(1,Math.round(SPPS[i]*kd*.5));c.globalAlpha=Math.min(1,SPPL[i]/SPPM[i]*1.6);c.fillStyle=SPPC[i];c.fillRect(Math.round(P(SPPX[i])),Math.round(Q(SPPY[i])),s,s)}
 c.globalCompositeOperation='source-over';
 for(let i=0;i<SPN;i++){if(SPPL[i]<=0||SPPA[i])continue;const s=Math.max(1,Math.round(SPPS[i]*kd*.6));c.globalAlpha=Math.min(.9,SPPL[i]/SPPM[i]);c.fillStyle=SPPC[i];c.fillRect(Math.round(P(SPPX[i])),Math.round(Q(SPPY[i])),s,s)}
 for(const g of SPRG){if(g.t<=0)continue;const p=1-g.t/g.m;c.globalAlpha=(1-p)*.9;c.strokeStyle=g.c;c.lineWidth=Math.max(1,kd*.5);c.beginPath();c.ellipse(P(g.x),Q(g.y),Math.max(.5,lerp(g.r0,g.r1,p)*kd),Math.max(.5,lerp(g.r0,g.r1,p)*kd*.8),0,0,TAU);c.stroke()}
 c.globalAlpha=1;if(SPVF.t>0){c.globalAlpha=Math.min(.75,SPVF.t*1.6);c.fillStyle=SPVF.c;c.fillRect(X0,Y0,WD,HD);c.globalAlpha=1}
 c.restore();
 // ---- UI layer: hp bars and float texts (UI canvas, over the hole) ----
 const ux=(v)=>x+(P(v)-X0)/R,uy=(v)=>y+(Q(v)-Y0)/R,ks=kd/R;
 ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
 const bar=(e,bw,dy2,col)=>{const bx=Math.round(ux(e.x)-bw/2),by=Math.round(uy(e.y)+dy2),f=clamp(e.hp/e.mhp,0,1);ctx.fillStyle='rgba(8,3,13,.85)';ctx.fillRect(bx-1,by-1,bw+2,3);
  ctx.fillStyle=e.t?'#0a1a2a':'#2a0a1a';ctx.fillRect(bx,by,bw,1);ctx.fillStyle=e.fl>0?'#ffffff':f>.55?col:f>.28?'#ffc23d':'#ff3b4a';ctx.fillRect(bx,by,Math.max(1,Math.ceil(bw*f)),1)};
 if(m&&!m.dead&&S.die<=0)bar(m,Math.max(14,Math.round(40*ks)),-Math.round(14*ks)-3,'#4fe3ff');
 for(const a of G.aeg)if(a&&!a.dead)bar(a,Math.max(8,Math.round(18*ks)),-Math.round(8*ks)-3,'#4fe3ff');
 for(const e of SPE)if(!e.dead&&e.sp&&e.type!=='mother'&&e.type!=='aegis'&&(e.hurt>0||e.type==='ultra'))bar(e,Math.max(5,Math.round((e.type==='ultra'?16:7)*ks)),-Math.round((e.type==='ultra'?9:5)*ks)-2,e.t?'#4fe3ff':'#7cff4f');
 for(const f of SPFT){if(f.t<=0)continue;ctx.globalAlpha=Math.min(1,f.t*2);txt(f.s,ux(f.x),uy(f.y)-4,f.c,1,1,UIC.sh)}ctx.globalAlpha=1;
 if(S.die>0&&((NOW*3)|0)%2)txt('HULL BREACH',x+(w>>1),y+3,UIC.dn,1,1,UIC.sh);
 // embedded in another screen (the VERTX SHIP screen): tapping the view opens the big SKY view
 if(MODE==='game'&&SCR&&SCR!=='sky'&&G.ms&&w>=60&&typeof ACTS!=='undefined'&&ACTS.sky){button(x,y,w,h,'','sky',0,256);txt('TAP - SKY VIEW',x+w-3,y+h-8,UIC.dim,1,2,UIC.sh)}
 ctx.restore()}
// a labelled hp bar (used by the space views and the HUDs)
function spBar(x,y,w,lb,f,col){f=clamp(f,0,1);ctx.fillStyle='#0a1a2a';ctx.fillRect(x,y,w,3);ctx.fillStyle=f>.25?col:(((NOW*4)|0)%2?'#ff3b4a':'#fff');ctx.fillRect(x,y,Math.ceil(w*f),3);if(lb)txt(lb,x,y-7,UIC.dim)}
// spHudBar(x,y,w): compact planet-HUD strip: MS + mothership hp bar (+ aegis pips); flashes while the fleet is hit. y = text top.
function spHudBar(x,y,w){const m=G.ms,S=spS();if(!m||m.dead||w<16)return;const hit=G.t-S.hitT<2.5,na=G.aeg.reduce((n,a)=>n+(a&&!a.dead?1:0),0),pw=na*4,bw=w-12-pw;if(bw<8)return;
 const bl=((NOW*4)|0)%2;txt('MS',x,y,hit&&bl?UIC.dn:'#4fe3ff');const f=clamp(m.hp/m.mhp,0,1);ctx.fillStyle='#0a1a2a';ctx.fillRect(x+10,y+1,bw,3);
 ctx.fillStyle=S.die>0?(bl?'#ff3b4a':'#fff'):m.fl>0?'#fff':f>.25?'#4fe3ff':(bl?'#ff3b4a':'#fff');ctx.fillRect(x+10,y+1,Math.max(1,Math.ceil(bw*f)),3);
 let px=x+12+bw;for(const a of G.aeg)if(a&&!a.dead){ctx.fillStyle=a.fl>0?'#fff':a.hp/a.mhp>.3?'#c9f8ff':'#ffc23d';ctx.fillRect(px,y+1,3,3);px+=4}}
// spSkyBtn(rx,y,h): the brood SKY button left of x=rx in the top bar once VERTX is in orbit. Returns the x left of it.
function spSkyBtn(rx,y,h){if(!G.vxOn||!G.ms)return rx;const w=28,S=spS(),n=spCount(0),hit=G.t-S.hitT<2.5;button(rx-w,y,w,h,'SKY','sky',0,hit&&((NOW*4)|0)%2?4:0,n?'X'+n:'',UIC.mg);return rx-w-3}

// ---------------- SKY screen (SCR 'sky') ----------------
function scrSky(dt){dimBg(.96,'#03040c');const pb=G.pt===0,m=G.ms,S=spS(),land=L.land&&W-SAFE.l-SAFE.r>=300,bh=bH(),dying=S.die>0||SPWR.on;
 let vx,vy,vw,vh,rx,rw,y=L.top+4;
 const ttl=G.msDead?(pb?'THE MOTHERSHIP IS DOWN':'THE MOTHERSHIP IS LOST'):dying?(pb?'THE MOTHERSHIP IS FALLING':'THE VANGUARD IS FALLING'):pb?'THE SKY ABOVE THE HIVE':'ORBIT - THE VANGUARD';
 if(land){const aw=W-SAFE.l-SAFE.r-14;vw=Math.max(Math.floor(aw*.6),aw-Math.max(132,Math.floor(aw*.3)));vh=H-L.top-18-SAFE.b;vx=SAFE.l+7;vy=y+10;rx=vx+vw+8;rw=W-SAFE.r-7-rx}
 else{vx=SAFE.l+4;vw=W-SAFE.l-SAFE.r-8;const need=(pb?2:1)*(bh+4)+bh+109;vh=clamp(H-SAFE.b-(y+10)-need,Math.round(vw*.6),Math.round(vw*1.5));vy=y+10;rx=mX();rw=mW()}
 txt(ttl,vx+(vw>>1),y,dying?(((NOW*3)|0)%2?UIC.dn:UIC.wa):pb?UIC.mg:'#4fe3ff',1,1,UIC.sh);
 const zq=skyZoom();SKYC.box=[vx,vy,vw,vh];drawSpaceView(vx,vy,vw,vh,zq);rectO(vx-1,vy-1,vw+2,vh+2,dying?UIC.dn:UIC.bd2);
 {const zb=Math.max(16,L.btnH-2),zx=vx+vw-zb-3,zy=vy+vh-zb-3;button(zx,zy,zb,zb,'+','skyz',1,zq>=2.8?1:0);button(zx-zb-3,zy,zb,zb,'-','skyz',-1,zq<=1?1:0);
  txt((Math.round(zq*10)/10)+'X',zx-zb-6,zy+((zb-5)>>1),UIC.dim,1,2,UIC.sh);txt(zq>1?'DRAG TO LOOK - PINCH TO ZOOM':'PINCH OR + TO ZOOM IN',vx+4,vy+vh-9,'#5a6f8f',1,0,UIC.sh)}
 let ry=land?L.top+4:vy+vh+6;const rc=rx+(rw>>1);
 const row=(lb,f,col,val,blink)=>{txt(lb,rx,ry,UIC.dim);txt(val,rx+rw,ry,blink&&((NOW*3)|0)%2?UIC.dn:UIC.tx,1,2);ry+=7;ctx.fillStyle='#0a1a2a';ctx.fillRect(rx,ry,rw,3);
  ctx.fillStyle=f>.25?col:(((NOW*4)|0)%2?'#ff3b4a':'#fff');ctx.fillRect(rx,ry,Math.ceil(rw*clamp(f,0,1)),3);ry+=7};
 if(m&&!m.dead)row('MOTHERSHIP',m.hp/m.mhp,'#4fe3ff',S.die>0?'BREAKING UP':Math.ceil(m.hp)+'/'+m.mhp,S.die>0);else{txt('MOTHERSHIP DESTROYED',rc,ry,UIC.ac,1,1);ry+=10}
 const ag=G.aeg.filter(a=>a&&!a.dead),na=ag.length;
 txt('AEGIS SHIELD SHIPS',rx,ry,UIC.dim);txt(na?na+' UP - SOAK '+Math.round(Math.min(.8,.35*na)*100)+'%':'ALL DOWN',rx+rw,ry,na?UIC.tx:UIC.wa,1,2);ry+=7;
 if(na){const gw=Math.floor((rw-3*(na-1))/na);ag.forEach((a,i)=>{const f=a.hp/a.mhp;ctx.fillStyle='#0a1a2a';ctx.fillRect(rx+i*(gw+3),ry,gw,3);ctx.fillStyle=a.fl>0?'#fff':f>.25?'#c9f8ff':'#ff3b4a';ctx.fillRect(rx+i*(gw+3),ry,Math.ceil(gw*f),3)})}ry+=7;
 const rl=msRepairLeft(),rm=msRepairMax(),rep=m&&!m.dead&&m.hp<m.mhp&&rl>0&&G.t-S.hitT>=8;
 row('REPAIR RESERVE',rl/rm,'#7cff4f',rl<=0?'EMPTY':rep?'REPAIRING':Math.ceil(rl)+' HP',rl<=0);
 const wo=spCount(1,'warhawk'),wp=spWhCount()-wo;txt('WARHAWKS',rx,ry,UIC.dim);txt(wo+' IN ORBIT - '+wp+' ON PLANET',rx+rw,ry,UIC.tx,1,2);ry+=10;
 // the brood in orbit: icon + count per kind
 const kinds=['reaver','lancer','ultra'],cnt=kinds.map(k=>spCount(0,k)),tot=cnt[0]+cnt[1]+cnt[2];
 txt(pb?'YOUR BROOD IN ORBIT':'BROOD IN ORBIT',rx,ry,pb?UIC.mg:UIC.dn);ry+=8;{const cw=Math.floor(rw/3);kinds.forEach((k,i)=>{const s=SPR[k];if(!s)return;const cx=rx+i*cw,f=s.f[0],sc=f.height>16?.5:1;
  ctx.globalAlpha=cnt[i]?1:.35;ctx.drawImage(f,cx,ry+Math.round((12-f.height*sc)/2),Math.round(f.width*sc),Math.round(f.height*sc));ctx.globalAlpha=1;txt('X'+cnt[i],cx+Math.round(f.width*sc)+2,ry+4,cnt[i]?UIC.tx:UIC.dk)})}ry+=15;
 if(pb){const up=ENTS.filter(e=>e.t===0&&e.asc===1).length,rd=ENTS.filter(e=>e.t===0&&spCanAscend(e)).length;
  if(up){txt(up+' RISING TO ORBIT',rx,ry,UIC.ac);ry+=8}
  if(!G.over){button(rx,ry,rw,bh,'ASCEND ALL SUPER BROODS','spasc',0,rd?32:1,rd?rd+' READY ON THE PLANET':'NONE READY ON THE PLANET',rd?'#d4ff9a':UIC.dk);ry+=bh+4;
   button(rx,ry,rw,bh,'RETURN ALL TO THE PLANET','spret',0,tot?0:1,tot?tot+' IN ORBIT - LANDS AT THE HIVE':'NONE IN ORBIT',tot?UIC.mg:UIC.dk);ry+=bh+4}}
 else if(!G.over){const st=spAllStance(),hw=(rw-3)>>1;button(rx,ry,hw,bh,'ALL DEFEND','spst','all:defend',st==='defend'?4:0,'GUARD THE SHIP',UIC.dim);button(rx+hw+3,ry,rw-hw-3,bh,'ALL STRIKE','spst','all:strike',st==='strike'?4:0,'HUNT THE BROOD',UIC.dim);ry+=bh+4}
 let by=land?Math.max(ry,H-SAFE.b-bh-22):ry;const lt=UI.lt;if(lt&&NOW-lt.t<2.5)tip2(lt.s,rc,by,rw-4,lt.c);by+=16;
 button(rx,by,rw,bh,UI.skyFrom?'BACK':pb?'BACK TO THE HIVE':'BACK TO BATTLE','skyback',0,32,G.over?'':'THE BATTLE KEEPS RUNNING',UIC.dim)}
function spAllStance(){let d=0,s=0;for(const w of spS().wh)if(w&&!w.dead){if(w.stance==='strike')s++;else d++}return d+s===0?G.h.whSt:s&&d?'':s?'strike':'defend'}

// ---------------- FLEET tab (SHIP screen) ----------------
// spFleetTab(x,y,w): buy warhawks, fleet-wide and per-ship stance, the list with hp. Returns the y below it.
function spFleetTab(x,y,w){const hs=G.h,n=spWhCount(),mx=spWhMax(),lock=hs.tech<5,ms=G.ms&&!G.ms.dead,ok=!lock&&ms&&n<mx&&hs.cr>=SPWHC,bh=bH();
 button(x,y,w,bh,'BUY WARHAWK - '+SPWHC+' CR','spbuy',0,ok?32:1,lock?'SHIP LEVEL V NEEDED':n>=mx?'HANGAR FULL '+n+'/'+mx:n+'/'+mx+' IN SERVICE',lock?UIC.wa:ok?'#4fe3ff':UIC.dn);y+=bh+5;
 const st=spAllStance(),hw=(w-3)>>1;button(x,y,hw,bh,'ALL DEFEND','spst','all:defend',st==='defend'?4:0,'GUARD THE SHIP',UIC.dim);button(x+hw+3,y,w-hw-3,bh,'ALL STRIKE','spst','all:strike',st==='strike'?4:0,'HUNT THE BROOD',UIC.dim);y+=bh+6;
 const l=spS().wh.filter(e=>e&&!e.dead),rh=L.btnH;
 if(!l.length){const t=wrap(lock?'RESEARCH SHIP LEVEL V (WARHAWK BAY) ON THE TECH TAB TO BUILD WARHAWKS.':'WARHAWKS: HEAVY COMBAT SHIPS. DEFEND GUARDS THE MOTHERSHIP IN ORBIT, STRIKE HUNTS THE BROOD ON THE PLANET. A LOST SHIP DROPS 3 MARINES.',w);t.forEach((s,i)=>txt(s,x+(w>>1),y+i*7,UIC.dim,1,1));y+=t.length*7+4}
 l.forEach((e,i)=>{const bw=44,s=SPR.warhawk,f=e.hp/e.mhp,loc=e.asc===1?'RISING':e.asc===2?'LANDING':e.sp?(e.sph==='launch'?'LAUNCH':'ORBIT'):'PLANET';
  panel(x,y,w-bw-3,rh-1,'#0c1220',e.fl>0?'#ffffff':UIC.bd);if(s)ctx.drawImage(s.f[((NOW*6+i)|0)%2],x+3,y+((rh-1-s.h)>>1));
  txt('WARHAWK '+(i+1),x+26,y+3,UIC.tx);txt(loc,x+w-bw-6,y+3,e.sp?'#4fe3ff':UIC.ac,1,2);const bx=x+26,bww=w-bw-3-26-5;
  ctx.fillStyle='#0a1a2a';ctx.fillRect(bx,y+rh-8,bww,3);ctx.fillStyle=f>.55?'#4fe3ff':f>.28?'#ffc23d':'#ff3b4a';ctx.fillRect(bx,y+rh-8,Math.ceil(bww*f),3);
  const sk=e.stance==='strike';button(x+w-bw,y,bw,rh-1,sk?'STRIKE':'DEFEND','spst',e.id,sk?16:4);y+=rh+2});
 const na=G.aeg.filter(a=>a&&!a.dead).length,rl=msRepairLeft();y+=3;txt('AEGIS '+na+' UP - REPAIR RESERVE '+(rl>0?Math.round(rl/msRepairMax()*100)+'%':'EMPTY'),x+(w>>1),y,rl>0?UIC.dim:UIC.wa,1,1);return y+10}
