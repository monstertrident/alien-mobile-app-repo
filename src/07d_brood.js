// ===================== 07d_brood: BROOD SIDE FEATURES (owned by the brood agent) =====================
// Everything here is side-based (team 0): it works the same whether the player or the hive AI plays the brood.
// The buttons call exactly the functions below, so an AI has the same actions, costs, timers and limits as a player.
//
// PUBLIC API (actions return true / a count when they happen; brCanX() returns '' when allowed, else the reason text)
//  brLayEgg()                 lay now, same as the EGG button (double clutch from queen lv 4). Returns eggs laid.
//  brCanLay()                 '' or why the queen cannot lay right now (no queen, cooldown, biomass, egg limit)
//  brSetAutoLay(m)/brAutoLay()  AUTO-LAY mode G.brAuto (saved): 0 OFF, 1 AUTO (lays while every egg will find a free larva
//                             slot: eggs + larvae < larva cap), 2 FILL (lays until the egg limit is full). true = AUTO.
//  brCycleAutoLay()           OFF -> AUTO -> FILL -> OFF (the AUTO button and key A). Returns the new mode.
//  brEggCount()/brEggMax()    eggs on the field / the limit (10 + 2 per queen level above 1 + 4 per CLUTCH perk)
//  brLarvaCount()/brLarvaMax() larvae on the field / the LARVA CAP (10 + 1 per finished brood sac + 2 per NURSERY perk).
//                             Larvae take no supply. A ready egg waits (e.wt) for a free larva slot, then hatches at once.
//  brMorph(larva,caste,quiet) morph a larva into a caste of CASTES or a super brood ('reaver','lancer','ultra'): frees the
//                             larva slot, the cocoon takes the caste's full supply (drone 1, skitter 1, spitter 2, ...)
//  brCanMorph(caste)          '' or why a larva cannot morph into caste now (brSupWhy(caste): the supply part)
//  brUpgradePool()            ASCENDANT POOL: a finished gene pool, queen lv 5, 280 bio, 45 s
//  brAscendHeart()            ASCEND HEART: needs the ascendant pool, 420 bio, 60 s (the heart keeps working)
//  brCanUpgradePool()/brCanAscendHeart()/brPoolAsc()/brSuperOK()   (brSuperOK: the heart is ascended = super broods unlocked)
//  brStartUltra(larva)        ULTRA BROOD cocoon: queen lv 7, ascended heart, 600 bio + 150 DNA, one at a time, 240 s
//  brCanUltra()/brUltraAlive()
//  brOrderAscend(list)        super broods of list that are on the planet fly up to space (spAscend). Returns how many.
//  brOrderReturn(list,x,y)    brood units of list that are in space come down at x,y (spDescend). Returns how many.
//  brCanAscend()              '' or why super broods cannot go up yet (no mothership in orbit)
//  brInSpace()/brSpaceN()     brood units in orbit (list / count)
//  brRegrowHeart(x,y)         the queen plants a new heart (heart dead, queen alive, 250 bio, grows 60 s). x,y optional.
//  brCanRegrow()
//  brBuyUp(k)/brCanBuyUp(k)   ROYAL line 'car','fang','bond' and ULTRA line 'plat','maw','wing' (3 levels each, DNA)
//  brState()                  plain summary (eggs, auto, ascension, royals, super broods, ultra) for AIs and tests
// Core functions are still the ones to use for the rest: layEgg, morphLarva, buyMut, buyUpg, scream, frenzy,
// brBuildAt / startBuild, cmdMove / aiMove. Royal brood are never commanded (they guard the queen on their own).
//
// G fields: brAuto (auto-lay mode 0 OFF / 1 AUTO / 2 FILL), brUp {car,fang,bond,plat,maw,wing} (levels), brHA (1 = the heart is ascended).
// Entity fields: dfl (deflect charges left: royal 15, queen 20), dft (float throttle), bur (borer underground; untarg is
// set with it), bcd (re-burrow delay), fle/fpx/fpy/flT/flq (fleeing), nf (a move order overrides fleeing for nf s),
// flS/flSt (last VERTX attacker and until when it counts), tm0 (egg hatch time), bAsc/bAscT (pool or heart ascended /
// seconds left; e.asc/e.ascT are the space layer's rise/land transition of units), rg (a heart the queen is regrowing),
// lnc/lnT/lnS (void lancer charge time / target / scan timer), bwT (borer wall check), spr (building sprite override),
// ri (royal guard slot).

const BRC={hatch:9.6,early:22,pool:{bio:280,dna:0,t:45,lv:5},heart:{bio:420,dna:0,t:60},regrow:{bio:250,t:60},gift:{n:3,quiet:30,grow:15},
 ultra:{bio:600,dna:150,lv:7,t:240},rdfl:15,qdfl:20,guard:40,leash:64,bond:[0,3,6,10],ascR:72};
const BRUPG={
 car:{nm:'CARAPACE',ln:'royal',ds:'+20% ROYAL BROOD HEALTH AND +1 ARMOR PER LEVEL.',cost:[30,60,100]},
 fang:{nm:'FANGS',ln:'royal',ds:'+25% ROYAL BROOD DAMAGE PER LEVEL.',cost:[30,60,100]},
 bond:{nm:'BOND',ln:'royal',ds:'ROYAL BROOD NEAR THE QUEEN REGENERATE 3 / 6 / 10 HEALTH PER SECOND.',cost:[30,60,100]},
 plat:{nm:'PLATING',ln:'ultra',ds:'+15% ULTRA BROOD HEALTH AND +1 ARMOR PER LEVEL.',cost:[40,80,120]},
 maw:{nm:'MAW',ln:'ultra',ds:'+20% ULTRA BROOD DAMAGE PER LEVEL.',cost:[40,80,120]},
 wing:{nm:'WINGS',ln:'ultra',ds:'+15% ULTRA BROOD SPEED PER LEVEL.',cost:[40,80,120]}};
const BRUP0={car:0,fang:0,bond:0,plat:0,maw:0,wing:0};
const BRSUPER=['reaver','lancer','ultra'],BRLBL={reaver:'SKYRV',lancer:'LANCR',ultra:'ULTRA'};
const BRINFO={
 reaver:'FLYING DIVER. SWOOPS ON GROUND TARGETS, RAMS THE MOTHERSHIP IN SPACE. GUARDS LANCERS: A SKYREAVER CLOSE TO A VOID LANCER TAKES 60% OF THE DAMAGE AIMED AT IT.',
 lancer:'CHARGES FOR 3.5 SECONDS, THEN FIRES A BEAM FOR 60 DAMAGE. HITS THE MOTHERSHIP FROM LONG RANGE IN SPACE. WEAK ALONE: KEEP SKYREAVERS CLOSE.',
 ultra:'THE LIVING DREADNOUGHT. A HUGE COCOON HATCHES IN 4 MINUTES. ONLY ONE AT A TIME. SPLASH DAMAGE, DOUBLE DAMAGE TO THE MOTHERSHIP.',
 apool:'THE GENE POOL GROWS INTO AN ASCENDANT POOL IN 45 SECONDS. IT KEEPS WORKING. OPENS THE WAY TO ASCEND THE HEART.',
 aheart:'THE HIVE HEART ASCENDS IN 60 SECONDS AND KEEPS WORKING: DOUBLE HEALTH, A LONG-RANGE SPORE ATTACK THAT HITS AIR, WIDER CREEP. UNLOCKS THE SUPER BROODS.'};
let BRT=0,BRA=0,BRRN=0,BRREG=0,BRFE=-9;const BRLAB=[],BRTH=[],BRG=[];
function brU(){return G.brUp||(G.brUp=Object.assign({},BRUP0))}
function brPk(k){return(G&&G.perks&&G.perks[0]&&G.perks[0][k])|0}
// player-facing news: a brood line for the brood player, an intel line for the VERTX player (also from hive AI turns;
// silent for bots and the pre-sim)
function brNote(b,v,big){if(!G.pt){if(big)banner(b,'',UIC.ac);else toast(b,UIC.ac)}else if(v)warnP(v,UIC.wa)}

// ===================== hooks called by the shared code =====================
// brInit(): once per match after the starting hive exists. Applies the brood campaign perks (G.perks[0]).
function brInit(){brReg();BRFE=-9;G.brAuto=0;G.brUp=Object.assign({},BRUP0);G.brHA=0;
 const soil=brPk('soil');if(soil)G.bio=Math.round(G.bio*(1+.5*soil));
 const ch=brPk('chitin');if(ch)G.up.chitin=Math.min(3,G.up.chitin+ch);
 const h=G.heart;for(let i=0,n=brPk('royal');i<n&&h;i++){const a=Math.PI*.5+(i+1)*.8*(i%2?1:-1),
  r=spawn('royal',clamp(h.x+Math.cos(a)*28,8,WW-8),clamp(h.y+Math.sin(a)*24+6,8,WH-8));r.gx=r.x;r.gy=r.y}
 recalcEff();applyHp();if(h&&!h.dead)h.hp=h.mhp;
 for(const e of ENTS)if(!e.dead&&e.t===0){if(e.type==='royal')e.dfl=BRC.rdfl;else if(e.type==='queen')e.dfl=BRC.qdfl}
 G.sup=supUsed()}
// effective stats for brood types (recalcEff calls this for every team-0 type after the shared upgrades)
function brEff(k,e){if(!G)return;const u=G.brUp||BRUP0;
 if(k==='royal'){e.hp=Math.round(e.hp*(1+.2*u.car));e.ar=(e.ar||0)+u.car;e.dmg*=1+.25*u.fang}
 else if(k==='ultra'){e.hp=Math.round(e.hp*(1+.15*u.plat));e.ar=(e.ar||0)+u.plat;e.dmg*=1+.2*u.maw;e.spd*=1+.15*u.wing}
 else if(k==='heart'){e.hp=Math.round(e.hp*(1+.25*brPk('roots'))*(G.brHA?2:1));if(G.brHA){e.dmg=22;e.rng=96;e.cd=1.15;e.pr='spore';e.air=1;e.sight=96}typeof ugHeartEff==='function'&&ugHeartEff(e)}
 else if(k==='borer'&&e.sap)e.sapD=95*(1+.15*((G.up&&G.up.claws)|0))}
// brUpdate(dt): every battle tick. Auto-lay, early hatching, ascension and regrow timers, royal slots.
function brUpdate(dt){if(!BRREG)brReg();
 if(G.brAuto&&!brCanLay()&&!brAutoWait())layEgg();
 if(G.brBomb)brBombTick(dt);
 BRA+=dt;BRT-=dt;if(BRT>0)return;BRT=.2;const el=BRA;BRA=0;
 BRLAB.length=0;let ri=0,nw=0;
 for(const e of ENTS){if(e.dead||e.t!==0||e.sp)continue;
  switch(e.type){
  case'egg':if(brFoeNear(e.x,e.y,BRC.early,1))brEarlyHatch(e);if(e.wt&&e.type==='egg')nw++;break;
  case'royal':if(e.dfl===undefined)e.dfl=BRC.rdfl;e.ri=ri++;break;
  case'queen':if(e.dfl===undefined)e.dfl=BRC.qdfl;break;
  case'ucocoon':BRLAB.push(e);break;
  case'tswell':case'titan':if(!e.vxs&&fogVisE(1,e)){e.vxs=1;if(G.pt===1&&!(G.brTiW>G.t)){G.brTiW=G.t+25;ping(e.x,e.y);
   warnP(e.type==='tswell'?'INTEL: A BRUTE IS SWELLING INTO A BILE TITAN - STRIKE IT NOW':'INTEL: BILE TITAN SPOTTED - IT SHELLS BUILDINGS FROM AFAR',UIC.wa)}}break;
  case'pool':case'heart':
   if(e.bAscT>0){e.bAscT-=el;if(Math.random()<.7)part(e.x+rr(-e.r,e.r),e.y-rr(0,e.r*1.5),rr(-6,6),-22,.7,pick(['#ffe14d','#ff5fae','#d4ff9a']),1,1,0);if(e.bAscT<=0)brAscDone(e)}
   if(e.rg){if(e.prog<1){const r=el/BRC.regrow.t;e.prog=Math.min(1,e.prog+r);e.hp=Math.min(e.mhp,e.hp+e.mhp*.9*r)}if(e.prog>=1)brHeartDone(e)}
   if(e.bAscT>0||e.rg)BRLAB.push(e);break}}
 BRRN=ri;if(nw&&!G.brWt&&G.pt===0&&!G.bot&&G.brAuto!==2&&!(G.brWtT>G.t)){G.brWtT=G.t+40;toast('LARVA CAP FULL: EGGS WAIT TO HATCH. MORPH LARVAE OR BUILD A BROOD SAC',UIC.wa)}G.brWt=nw;
 const h=G.heart;
 if(G.brHA&&h&&!h.dead&&h.prog>=1&&h.cr<BRC.ascR){const o=h.cr|0;h.cr=Math.min(BRC.ascR,h.cr+el*9);if((h.cr|0)!==o)creepMarkE(h,h.cr)}
 if(G.autoM&&DEF[G.autoM]&&DEF[G.autoM].sb&&(G.autoM==='ultra'||!brSuperOK()))G.autoM='';
 brGiftTick(el)}
// NEW DRONES (both sides' hives): with no drone left, and the queen and the hive not hit by VERTX for BRC.gift.quiet s,
// BRC.gift.n drones grow at the hive (or at the queen) for BRC.gift.grow s. A hit starts the wait over. They hatch over the
// supply cap too: a hive with a full army and no drone would stay stuck. G.brHitT = the last hit (05_ents hurt), G.brGift =
// seconds left while they grow.
function brGiftTick(el){const B=BRC.gift,h=G.heart,q=G.queen,at=h&&!h.dead&&!h.sp&&h.prog>=1&&!h.rg&&!h.pfN?h:q&&!q.dead&&!q.sp?q:null;
 let any=!at||G.t-(G.brHitT===undefined?-99:G.brHitT)<B.quiet;
 if(!any)for(const e of ENTS)if(!e.dead&&e.t===0&&(e.type==='drone'||e.type==='cocoon'&&e.into==='drone')){any=true;break}
 if(any){G.brGift=0;return}
 if(!(G.brGift>0)){G.brGift=B.grow;if(!G.pt&&!G.bot){toast('NO DRONES LEFT: '+B.n+' NEW ONES GROW AT THE '+(at===h?'HIVE':'QUEEN')+' ('+B.grow+'S)',UIC.ac);ping(at.x,at.y)}return}
 G.brGift-=el;for(let i=0;i<3;i++){const a=Math.random()*TAU;part(at.x+Math.cos(a)*(at.r+3),at.y+Math.sin(a)*(at.r+3)*.6,-Math.cos(a)*10,-Math.sin(a)*8-6,.6,pick(['#7cff4f','#d4ff9a','#2fa83f']),1,1,0)}
 if(G.brGift>0)return;G.brGift=0;
 for(let i=0;i<B.n;i++){const a=.6+i*1,d=spawn('drone',at.x+Math.cos(a)*(at.r+6),at.y+Math.sin(a)*(at.r+4));d.st='gather';d.node=nearestNode(d.x,d.y);fxHatch(d.x,d.y)}
 sfx('hatch',at.x,at.y);G.sup=supUsed();if(!G.pt&&!G.bot)toast(B.n+' NEW DRONES HATCHED',UIC.ac)}
// brHurt(t,amt,src): eggs hatch early when VERTX hits them, workers remember who shot them (flee), skyreavers shield
// void lancers, royal brood and the queen deflect hits while their charges last.
function brHurt(t,amt,src){const ty=t.type;if(t.bur||t.asc>0)return 0;if(t.d.ug&&typeof ugHurt==='function')amt=ugHurt(t,amt,src);
 if(ty==='egg'){if((!src||src.t===1)&&brEarlyHatch(t))return 0;return amt}
 if((ty==='drone'||ty==='larva')&&src&&src.t===1&&!src.dead){t.flS=src;t.flSt=G.t+3;if(!(t.nf>0))t.flT=0}
 if(ty==='lancer'&&amt>0&&!t.sp){const n=brGuards(t);if(n){const sh=amt*.6/n;for(let i=0;i<n;i++)hurt(BRG[i],sh,src,1);BRG.length=0;amt*=.4}}
 if(amt>=1&&(ty==='royal'||ty==='queen')){if(t.dfl===undefined)t.dfl=ty==='royal'?BRC.rdfl:BRC.qdfl;
  if(t.dfl>0&&(ty==='royal'||brRoyalNear(t,BRC.guard))){t.dfl--;brDeflectFx(t);return 0}}
 return amt}
// brOnKill(e,src): every death (both teams)
function brOnKill(e,src){if(e.t!==0)return;typeof ugOnKill==='function'&&ugOnKill(e,src);
 if(e.type==='heart'){if(G.brHA){G.brHA=0;recalcEff();applyHp()}if(G.queen&&!G.queen.dead&&!G.pt)toast('PLANT A NEW HEART: TAP HEART (250 BIOMASS)',UIC.wa)}
 else if(e.type==='royal'){if(!G.pt)toast('A ROYAL GUARD HAS FALLEN',UIC.dn);else toast('ROYAL BROOD SLAIN',UIC.cy)}
 else if(e.type==='ultra'){fxBoom(e.x,e.y-e.z,14);shake(6);brNote('THE ULTRA BROOD IS DEAD','THE ULTRA BROOD IS DEAD',1)}
 else if(e.type==='ucocoon')brNote('THE ULTRA COCOON WAS DESTROYED','ULTRA COCOON DESTROYED')
 else if(e.type==='pool'&&(e.bAsc||e.bAscT>0))brNote('THE ASCENDANT POOL IS LOST','')}
function brCommandable(e){return e.type!=='royal'}
function brEggMax(){return 10+2*((G?G.lv:1)-1)+4*brPk('clutch')}
function brEggCount(){let n=0;for(const e of ENTS)if(!e.dead&&e.type==='egg'&&e.t===0)n++;return n}
// hatch time: 9.6 s x 0.65-1.5, longer when the queen lays into a crowded clutch (overload: 10+ eggs already)
// eggs never hatch past the LARVA CAP: a ready egg waits (e.wt) and hatches as soon as a larva slot is free. The room left
// is counted once per tick and used up as eggs hatch in that tick (early hatches too).
const BRRM={t:-1,g:null,n:0};
function brHatchRoom(){if(BRRM.t!==G.t||BRRM.g!==G){BRRM.t=G.t;BRRM.g=G;BRRM.n=brLarvaMax()-brLarvaCount()}return BRRM.n}
function brTakeRoom(){if(brHatchRoom()<1)return false;BRRM.n--;return true}
// LARVA CAP: 10 + 1 per finished brood sac + 2 per NURSERY perk level (campaign). Larvae take no supply.
const BRLC={base:10,sac:1,nursery:2};
function brLarvaCap(sacs){return BRLC.base+BRLC.sac*sacs+BRLC.nursery*brPk('nursery')+(typeof ugLarvaCap==='function'?ugLarvaCap():0)}
function brLarvaMax(){let n=0;for(const e of ENTS)if(!e.dead&&e.t===0&&e.type==='sac'&&e.prog>=1)n++;return brLarvaCap(n)}
function brLarvaCount(){let n=0;for(const e of ENTS)if(!e.dead&&e.t===0&&e.type==='larva')n++;return n}
// eggs, larvae and the larva cap, counted once per tick (HUD, buttons, AUTO-LAY)
// (keyed on the game tick and the drawn frame, so a tactical pause still shows fresh numbers)
const BRCN={t:-1,f:-1,g:null,egg:0,lar:0,lmax:10,wt:0,cap:0,sup:0};
function brCounts(){const c=BRCN,f=typeof NOW==='number'?NOW:0;if(c.t===G.t&&c.f===f&&c.g===G)return c;c.t=G.t;c.f=f;c.g=G;let eg=0,la=0,sa=0,wt=0;
 for(const e of ENTS){if(e.dead||e.t!==0)continue;const ty=e.type;if(ty==='egg'){eg++;if(e.wt)wt++}else if(ty==='larva')la++;else if(ty==='sac'&&e.prog>=1)sa++}
 c.egg=eg;c.lar=la;c.wt=wt;c.lmax=brLarvaCap(sa);c.cap=supCap();c.sup=supUsed();return c}
function brHatchTime(egg){const n=brEggCount()-1;let m=1;if(n>=10)m=1+.15*(1+Math.floor((n-10)/5));const t=BRC.hatch*rr(.65,1.5)*m;egg.tm0=t;return t}
function brOverload(){const n=brEggCount();return n>=10?15*(1+Math.floor((n-10)/5)):0}
function brOnHatch(egg,larva){BRCN.t=-1;addXP(1);larva.flT=0;larva.st='';larva.gx=larva.x;larva.gy=larva.y}
function brHeartRegrowing(){const h=G.heart;return!!(h&&!h.dead&&h.rg&&h.prog<1)}
function brEvoExtra(y,pad,w){return y}

// ===================== eggs =====================
function brCanLay(){const q=G.queen;if(!q||q.dead||q.sp)return'NO QUEEN';if(G.layCd>0)return'COOLDOWN';if(G.bio<10)return'NEED 10 BIOMASS';if(brEggCount()>=brEggMax())return'EGG LIMIT';return''}
function brLayEgg(){if(brCanLay())return 0;const n=brEggCount();layEgg();return brEggCount()-n}
// AUTO-LAY modes: 0 OFF, 1 AUTO (smart: lays while every egg on the field will find a free larva slot when it hatches),
// 2 FILL (lays until the egg limit is full, whatever the larva room). true/false from older callers mean AUTO/OFF.
const BRAUTO=['OFF','AUTO','FILL'];
function brSetAutoLay(m){G.brAuto=m===2?2:m?1:0;return G.brAuto}
function brAutoLay(){return G.brAuto|0}
function brCycleAutoLay(){return brSetAutoLay(((G.brAuto|0)+1)%3)}
// AUTO waits while the next clutch would not find free larva slots (the eggs on the field count as larvae already);
// FILL only stops at the egg limit (brCanLay). brClutch(): eggs per lay (2 from queen level 4, as layEgg)
function brClutch(){return G.lv>=4?2:1}
function brAutoWait(){if((G.brAuto|0)!==1)return false;const c=brCounts();return c.egg+c.lar+brClutch()>c.lmax}
// a VERTX unit within 22 px, or any damage, cracks an egg early: the larva is weaker the earlier it hatches
function brEarlyHatch(e){if(e.dead||e.type!=='egg'||!brTakeRoom())return false;e.wt=0;const tot=e.tm0||BRC.hatch,p=clamp(1-e.tm/tot,0,1);
 setType(e,'larva');e.hp=Math.max(1,e.mhp*(.35+.65*p));e.tm=1;e.idleT=0;fxHatch(e.x,e.y);sfx('hatch',e.x,e.y);
 if(!(BRFE>G.t)||G.t<BRFE-5){BRFE=G.t+.7;floatT('EARLY HATCH',e.x,e.y-8,UIC.wa)}G.sup=supUsed();brOnHatch(e,e);return true}

// ===================== grid helpers =====================
// nearest VERTX entity within r of x,y on the planet (bld: also buildings; flying probes/dropships never count)
function brFoeNear(x,y,r,unitsOnly){const h=GHEAD[1],m=r+14,x0=clamp(((x-m)/GC)|0,0,GCW-1),x1=clamp(((x+m)/GC)|0,0,GCW-1),y0=clamp(((y-m)/GC)|0,0,GCH-1),y1=clamp(((y+m)/GC)|0,0,GCH-1);let b=null,bs=1e18;
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];
  if(o.dead||o.hid||o.sp||o.untarg||o.asc||(unitsOnly&&o.d.bld)||(o.z>3&&o.s.noatk))continue;const lim=r+o.r,d=dd(x,y,o.x,o.y);if(d<=lim*lim&&d<bs){bs=d;b=o}}}
 return b}
function brRoyalNear(q,r){if(q.sp)return false;const h=GHEAD[0],x0=clamp(((q.x-r-8)/GC)|0,0,GCW-1),x1=clamp(((q.x+r+8)/GC)|0,0,GCW-1),y0=clamp(((q.y-r-8)/GC)|0,0,GCH-1),y1=clamp(((q.y+r+8)/GC)|0,0,GCH-1);
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(o.type==='royal'&&!o.dead&&!o.sp&&dd(q.x,q.y,o.x,o.y)<=r*r)return true}}
 return false}
// skyreavers close to a void lancer on the planet (in orbit spHurt does the same); fills BRG
function brGuards(t){BRG.length=0;const R=20;
 const h=GHEAD[0],x0=clamp(((t.x-R-8)/GC)|0,0,GCW-1),x1=clamp(((t.x+R+8)/GC)|0,0,GCW-1),y0=clamp(((t.y-R-8)/GC)|0,0,GCH-1),y1=clamp(((t.y+R+8)/GC)|0,0,GCH-1);
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(o.type==='reaver'&&!o.dead&&!o.sp&&!o.hid&&!o.asc&&dd(o.x,o.y,t.x,t.y)<=R*R&&BRG.length<6)BRG.push(o)}}
 return BRG.length}

// ===================== per-unit behaviour (updEnt calls BRU[type] for team 0; true = handled, skip the default) =====================
const BRU={larva:brFlee,drone:brFlee,royal:brRoyal,borer:brBorer,lancer:brLancer,reaver:brReaver,ucocoon:brUCocoon,titan:(e,dt)=>brTitan(e,dt),tswell:(e,dt)=>brTSwell(e,dt)};
// ---- FLEE: larvae and drones run from VERTX they can see (or that shot them), preferring creep ----
function brThreats(e){BRTH.length=0;const R=e.s.sight||30,h=GHEAD[1],m=Math.max(R,62)+12,
 x0=clamp(((e.x-m)/GC)|0,0,GCW-1),x1=clamp(((e.x+m)/GC)|0,0,GCW-1),y0=clamp(((e.y-m)/GC)|0,0,GCH-1),y1=clamp(((e.y+m)/GC)|0,0,GCH-1);
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];
  if(o.dead||o.hid||o.sp||o.untarg||o.s.noatk)continue;const d=dd(e.x,e.y,o.x,o.y);
  if(o.d.bld){const lim=(o.s.rng||0)+o.r+8;if(d>lim*lim)continue}else{const lim=R+o.r;if(d>lim*lim)continue}
  if(BRTH.length<8)BRTH.push(o)}}
 const s=e.flS;if(s&&!s.dead&&!s.sp&&G.t<e.flSt&&BRTH.indexOf(s)<0&&dd(e.x,e.y,s.x,s.y)<110*110)BRTH.push(s);
 return BRTH.length}
// best spot 20-36 px away: far from every threat, on creep if possible, not blocked; sets e.fpx/e.fpy
function brFleePt(e){let best=-1e9,bx=0,by=0;const n=BRTH.length;
 for(let k=0;k<12;k++){const a=k*TAU/12+(e.id%3)*.17;for(let r=20;r<=36;r+=16){const px=e.x+Math.cos(a)*r,py=e.y+Math.sin(a)*r*.85;
  if(px<6||px>WW-6||py!==clY(py,6)||blockedAt(px,py))continue;let mn=1e9,sm=0;
  for(let j=0;j<n;j++){const o=BRTH[j],d=Math.sqrt(dd(px,py,o.x,o.y));if(d<mn)mn=d;sm+=Math.min(d,90)}
  let sc=mn+sm*.25/n;if(onCreep(px,py))sc+=16;if(inPool(px,py))sc-=25;if(e.fle&&dd(px,py,e.fpx,e.fpy)<144)sc+=5;
  if(sc>best){best=sc;bx=px;by=py}}}
 if(best<=-1e9)return false;e.fpx=bx;e.fpy=by;return true}
function brFlee(e,dt){
 if(e.nf>0){e.nf-=dt;if(e.fle)brFleeEnd(e);return false}
 e.flT=(e.flT||0)-dt;
 if(e.flT<=0){e.flT=.28+Math.random()*.12;
  if(brThreats(e)){const ox=e.fpx,oy=e.fpy,was=e.fle;if(brFleePt(e)){e.fle=1;e.flq=0;if(!was||Math.abs(e.fpx-ox)+Math.abs(e.fpy-oy)>4)e.ptx=NaN}}
  else if(e.fle){e.flq=(e.flq||0)+.33;if(e.flq>=1.1)brFleeEnd(e)}}
 if(!e.fle)return false;
 if(goTo(e,e.fpx,e.fpy,dt,3))e.flT=Math.min(e.flT,.05);
 if(e.hp<e.mhp&&(e.y>UGB||onCreep(e.x,e.y)))e.hp=Math.min(e.mhp,e.hp+dt*(e.y>UGB?1.5:1));
 return true}
// safe again: larvae settle where they are, drones go back to their job
function brFleeEnd(e){e.fle=0;e.flq=0;e.ptx=NaN;if(e.type==='larva'){e.st='';e.gx=e.x;e.gy=e.y;e.idleT=0}else if(e.st==='idle'){e.st='gather';e.node=nearestNode(e.x,e.y)}}

// ---- ROYAL BROOD: circle the queen (or the heart), engage VERTX ground units within 40 px of her, then return ----
function brAnchor(){const q=G.queen;if(q&&!q.dead&&!q.sp)return q;const h=G.heart;return h&&!h.dead?h:null}
function brGuardFoe(e,A){const r=BRC.guard,h=GHEAD[1],m=r+14,x0=clamp(((A.x-m)/GC)|0,0,GCW-1),x1=clamp(((A.x+m)/GC)|0,0,GCW-1),y0=clamp(((A.y-m)/GC)|0,0,GCH-1),y1=clamp(((A.y+m)/GC)|0,0,GCH-1);let b=null,bs=1e18;
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];
  if(!canHit(e,o))continue;const lim=r+o.r+(A.d.bld?A.r:0);if(dd(A.x,A.y,o.x,o.y)>lim*lim)continue;const d=dd(e.x,e.y,o.x,o.y)+(o.d.bld?4e3:0);if(d<bs){bs=d;b=o}}}
 return b}
function brRoyal(e,dt){const s=e.s,A=(typeof ugAnchor==='function'&&ugAnchor())||brAnchor(),q=G.queen;
 if(e.hp<e.mhp){let r=e.y>UGB?1.5:onCreep(e.x,e.y)?1:0;const b=brU().bond;if(b&&q&&!q.dead&&!q.sp&&dd(e.x,e.y,q.x,q.y)<BRC.guard*BRC.guard)r+=BRC.bond[b];if(r)e.hp=Math.min(e.mhp,e.hp+r*dt)}
 if(!A){updCombat(e,dt);return true}
 const L=BRC.leash+(A.d.bld?A.r:0);let t=e.tgt;
 if(t&&(!canHit(e,t)||dd(t.x,t.y,A.x,A.y)>L*L||dd(e.x,e.y,A.x,A.y)>(L+24)*(L+24)))t=e.tgt=null;
 e.scan-=dt;if(e.scan<=0){e.scan=.25+Math.random()*.1;const n=brGuardFoe(e,A);if(n&&n!==t&&(!t||dd(e.x,e.y,n.x,n.y)<dd(e.x,e.y,t.x,t.y)*.6))t=e.tgt=n}
 if(t){const dx=t.x-e.x,dy=t.y-e.y,dist=Math.sqrt(dx*dx+dy*dy),reach=(s.rng||0)+e.r+t.r;e.ord='attack';
  if(dist<=reach){stopMove(e);e.face=dx<0?-1:1;if(e.cd<=0){doAttack(e,t);e.cd=s.cd*(G.frz>0?.7:1)}}else goTo(e,t.x,t.y,dt,1);return true}
 e.ord='idle';const n=Math.max(1,BRRN),a=G.t*.32+(e.ri||0)/n*TAU,R=A.d.bld?A.r+e.r+6:Math.max(18,A.r+e.r+5),
  tx=clamp(A.x+Math.cos(a)*R,4,WW-4),ty=clY(A.y+Math.sin(a)*R*.8+(A.d.bld?4:0),4);e.gx=tx;e.gy=ty;
 if(dd(e.x,e.y,tx,ty)>8*8)goTo(e,tx,ty,dt,2);else{steer(e,tx,ty,dt,.6);if(Math.abs(e.vx)<2)e.face=A.x<e.x?-1:1}
 return true}
function brDeflectFx(t){t.hurt=3;if(t.fl<=-.14)t.fl=.04;const y=t.y-t.r-t.z-2;
 for(let i=0;i<6;i++)part(t.x+rr(-t.r,t.r),y+rr(-3,3),rr(-30,30),rr(-30,5),rr(.15,.3),pick(['#ffffff','#c9f8ff','#ffe14d']),1,1,0);
 sfx('hit',t.x,t.y);
 if(t.dfl<=0){floatT('ARMOR BROKEN',t.x,y-10,UIC.dn);fxRing(t.x,t.y-t.r,2,t.r+8,.4,'#c9f8ff');if(t.type==='queen')brNote('THE QUEEN LOST HER DEFLECT ARMOR','THE QUEEN ARMOR IS BROKEN')}
 else if(!(t.dft>G.t)){t.dft=G.t+.45;floatT('DEFLECT',t.x,y-6,'#c9f8ff')}}

// ---- BORER: travels underground (untargetable, under fences/gates and buildings), surfaces to fight ----
// Underground it uses its own rock-only A* (brPath; like path team 2 of wallMask, and it also passes under buildings),
// its own steering (brDig) and physics skips it (no wallPush, no unit pushing); rocks still stop it.
function brRockAt(x,y){const cx=(x/PG)|0,cy=(y/PG)|0;return cx<0||cy<0||cx>=PGW||cy>=PGH||BLK[cy*PGW+cx]}
function brRockClear(x0,y0,x1,y1){const dx=x1-x0,dy=y1-y0,d=Math.sqrt(dx*dx+dy*dy),n=Math.ceil(d/3);let free=0;
 for(let k=1;k<n;k++){const t=k/n;if(brRockAt(x0+dx*t,y0+dy*t)){if(!free&&t*d<10)continue;if((1-t)*d<4)continue;return false}free=1}return true}
// A* on rocks only (the same grid as findPath, buildings ignored): the borer digs under every structure
function brPath(sx,sy,tx,ty){tx=clamp(tx,1,WW-1);ty=clamp(ty,1,WH-1);if(brRockClear(sx,sy,tx,ty))return null;
 const s=clamp((sy/PG)|0,0,PGH-1)*PGW+clamp((sx/PG)|0,0,PGW-1),t=clamp((ty/PG)|0,0,PGH-1)*PGW+clamp((tx/PG)|0,0,PGW-1);if(s===t)return null;
 AST++;let hn=0;const tcx=t%PGW,tcy=(t/PGW)|0,hf=i=>{const dx=Math.abs(i%PGW-tcx),dy=Math.abs(((i/PGW)|0)-tcy);return dx+dy-.59*Math.min(dx,dy)};
 const push=i=>{let k=hn++;AH[k]=i;while(k>0){const p=(k-1)>>1;if(AF[AH[p]]<=AF[AH[k]])break;const q=AH[p];AH[p]=AH[k];AH[k]=q;k=p}};
 const pop=()=>{const top=AH[0];hn--;if(hn>0){AH[0]=AH[hn];let k=0;for(;;){const l=k*2+1,r=l+1;let m=k;if(l<hn&&AF[AH[l]]<AF[AH[m]])m=l;if(r<hn&&AF[AH[r]]<AF[AH[m]])m=r;if(m===k)break;const q=AH[m];AH[m]=AH[k];AH[k]=q;k=m}}return top};
 AS[s]=AST;AG[s]=0;AF[s]=hf(s);AC[s]=-1;push(s);let found=false,it=0,best=s,bh=hf(s);
 while(hn>0&&it++<PN*1.6){const c=pop();if(c===t){found=true;break}if(ACL[c]===AST)continue;ACL[c]=AST;const hc=AF[c]-AG[c];if(hc<bh){bh=hc;best=c}const cx=c%PGW,cy=(c/PGW)|0;
  for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){if(!ox&&!oy)continue;const nx=cx+ox,ny=cy+oy;if(nx<0||ny<0||nx>=PGW||ny>=PGH)continue;const ni=ny*PGW+nx;
   if(ni!==t&&BLK[ni])continue;if(ox&&oy&&(BLK[cy*PGW+nx]||BLK[ny*PGW+cx]))continue;
   const g=AG[c]+(ox&&oy?1.414:1);if(AS[ni]===AST&&g>=AG[ni])continue;AS[ni]=AST;AG[ni]=g;AF[ni]=g+hf(ni);AC[ni]=c;push(ni)}}
 let end=t;if(!found){if(best===s)return null;end=best}
 const pts=[];let c=end;while(c!==-1&&c!==s){pts.push((c%PGW)*PG+PG/2,((c/PGW)|0)*PG+PG/2);c=AC[c]}if(!pts.length)return null;
 const rev=[];for(let i=pts.length-2;i>=0;i-=2)rev.push(pts[i],pts[i+1]);if(found){rev[rev.length-2]=tx;rev[rev.length-1]=ty}
 const out=[];let px=sx,py=sy,i=0;const n=rev.length/2;
 while(i<n){let j=n-1;while(j>i&&!brRockClear(px,py,rev[j*2],rev[j*2+1]))j--;out.push(rev[j*2],rev[j*2+1]);px=rev[j*2];py=rev[j*2+1];i=j+1}
 return out}
// move underground toward tx,ty at the burrowed speed; true when there
function brDig(e,tx,ty,dt){if(dd(e.x,e.y,tx,ty)<9){e.vx*=.5;e.vy*=.5;return true}
 e.pT+=dt;if(e.ptx!==e.ptx||(e.ptx-tx)*(e.ptx-tx)+(e.pty-ty)*(e.pty-ty)>64||e.pT>1.5){e.ptx=tx;e.pty=ty;e.pT=0;e.path=brPath(e.x,e.y,tx,ty);e.pi=0}
 let wx=tx,wy=ty;const P=e.path;
 if(P&&e.pi<P.length){wx=P[e.pi];wy=P[e.pi+1];if(dd(e.x,e.y,wx,wy)<36&&e.pi<P.length-2){e.pi+=2;wx=P[e.pi];wy=P[e.pi+1]}if(e.pi>=P.length-2){wx=tx;wy=ty}}
 const dx=wx-e.x,dy=wy-e.y,d=Math.sqrt(dx*dx+dy*dy)||1,sp=(e.s.spdB||e.s.spd)*(G.frz>0?1.25:1),k=Math.min(1,dt*10);
 e.vx+=(dx/d*sp-e.vx)*k;e.vy+=(dy/d*sp-e.vy)*k;if(Math.abs(e.vx)>1.5)e.face=e.vx<0?-1:1;return false}
function brBurrow(e){e.bur=1;e.untarg=1;e.ptx=NaN;e.path=null;e.vx*=.3;e.vy*=.3;fxTunnel(e.x,e.y);sfx('tunnel',e.x,e.y)}
function brSurface(e){if(!e.bur)return;e.bur=0;e.untarg=0;e.ptx=NaN;e.path=null;e.bcd=1.2;e.cd=Math.min(e.cd,.25);fxTunnel(e.x,e.y);fxDust(e.x,e.y);sfx('tunnel',e.x,e.y);
 if(e.s.trem){const h=GHEAD[1],R=16,x0=clamp(((e.x-R-8)/GC)|0,0,GCW-1),x1=clamp(((e.x+R+8)/GC)|0,0,GCW-1),y0=clamp(((e.y-R-8)/GC)|0,0,GCH-1),y1=clamp(((e.y+R+8)/GC)|0,0,GCH-1);
  for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(o.dead||o.d.bld||o.sp||o.z>3)continue;const lim=R+o.r;if(dd(e.x,e.y,o.x,o.y)<=lim*lim){o.stun=Math.max(o.stun,1.6);fxStun(o)}}}
  fxRing(e.x,e.y,2,R,.35,'#d8c9a0');shake(1)}}
// SAPPER: bursts on a structure (x2.5 vs buildings) and splashes the troops around it
function brSap(e,t){hurt(t,(e.s.sapD||95)*dmgMul(e,t),e,1);if(!e.dead){blast(t.x,t.y,14,22,0,e,false);fxBurst(t.x,t.y);sfx('splat',t.x,t.y);floatT('SAPPED',t.x,t.y-t.r-8,'#7cff4f');killE(e,null,1)}}
function brBorer(e,dt){const s=e.s;if(e.bcd>0)e.bcd-=dt;let t=e.tgt;if(t&&!canHit(e,t))t=e.tgt=null;if(e.y>UGB||(e.ty>UGB&&e.ord!=='idle')){if(e.bur)brSurface(e);return false}
 if(e.bur){
  if(e.ord==='idle'&&t&&dd(e.x,e.y,e.gx,e.gy)>90*90){t=e.tgt=null;e.ord='move';e.tx=e.gx;e.ty=e.gy}
  if(e.ord!=='move'&&e.ord!=='hold'&&!t){e.scan-=dt;if(e.scan<=0){e.scan=.3+Math.random()*.1;const n=findTarget(e,s.sight);if(n)t=e.tgt=n}}
  let tx,ty;const chase=t&&e.ord!=='move';
  if(chase){tx=t.x;ty=t.y}else if(e.ord==='move'||e.ord==='amove'||e.ord==='attack'){tx=e.tx;ty=e.ty}else{brSurface(e);return false}
  if(chase&&Math.sqrt(dd(e.x,e.y,tx,ty))<=(s.rng||0)+e.r+t.r+1.5){brSurface(e);return false}
  if(brDig(e,tx,ty,dt)){brSurface(e);if(!chase){e.ord='idle';e.gx=e.x;e.gy=e.y;e.idleT=0}return false}
  return true}
 if(t&&s.sap&&t.d.bld&&e.ord!=='move'&&e.cd<=0&&Math.sqrt(dd(e.x,e.y,t.x,t.y))<=(s.rng||0)+e.r+t.r+1){brSap(e,t);return true}
 if(e.ord==='hold'||e.bcd>0)return false;
 let tx,ty,reach=3;if(t&&e.ord!=='move'){tx=t.x;ty=t.y;reach=(s.rng||0)+e.r+t.r}else if(e.ord==='move'||e.ord==='amove'||e.ord==='attack'){tx=e.tx;ty=e.ty}
 if(tx!==undefined){const g=Math.sqrt(dd(e.x,e.y,tx,ty))-reach;if(g>30){brBurrow(e);return true}
  // a fence or gate in the way: dig under it (path team 2 = burrowed borer, see wallMask)
  if(g>3){e.bwT=(e.bwT||0)-dt;if(e.bwT<=0){e.bwT=.4;if(!lineClear(e.x,e.y,tx,ty,4,0)&&lineClear(e.x,e.y,tx,ty,4,2)){brBurrow(e);return true}}}}
 return false}

// ---- SKYREAVER: dives low onto ground prey (stays airborne), the rest is the default melee ----
function brReaver(e,dt){const t=e.tgt,dive=t&&!t.dead&&t.z<=3&&dd(e.x,e.y,t.x,t.y)<18*18;e.z+=((dive?4:10)-e.z)*Math.min(1,dt*6);return false}
// ---- VOID LANCER: a visible 3.5 s charge, then a 60 damage beam (never an instant shot) ----
function brLancer(e,dt){const s=e.s;e.scan=9;
 if(e.lnc>0){const t=e.lnT;if(!t||!canHit(e,t)||Math.sqrt(dd(e.x,e.y,t.x,t.y))>s.rng+e.r+t.r+14){e.lnc=0;e.lnT=null;e.cd=Math.max(e.cd,.4);return false}
  stopMove(e);e.face=t.x<e.x?-1:1;e.lnc-=dt;if(RUN&&Math.random()<.5)part(e.x+e.face*4+rr(-4,4),e.y-e.z-3+rr(-4,4),rr(-8,8),rr(-8,8),.3,pick(['#ff5fae','#ffb3dc','#a46ad6']),1,1,0);
  if(e.lnc<=0){e.lnc=0;e.lnT=null;brLanceFire(e,t);e.cd=Math.max(.3,(s.cd||4)-(s.chg||3.5))}return true}
 let t=e.tgt;if(t&&!canHit(e,t))t=e.tgt=null;
 e.lnS=(e.lnS||0)-dt;if(e.lnS<=0){e.lnS=.25;if(e.ord!=='move'&&!(e.ord==='attack'&&t)){const n=findTarget(e,e.ord==='hold'?s.rng+e.r+3:s.sight);if(n)t=e.tgt=n;else if(e.ord==='attack')e.ord='amove'}}
 if(!t||e.ord==='move')return false;
 if(e.ord==='idle'&&dd(e.x,e.y,e.gx,e.gy)>90*90){e.tgt=null;e.ord='move';e.tx=e.gx;e.ty=e.gy;e.ptx=NaN;return false}
 const dist=Math.sqrt(dd(e.x,e.y,t.x,t.y)),reach=s.rng+e.r+t.r;
 if(dist<=reach){stopMove(e);e.face=t.x<e.x?-1:1;if(e.cd<=0){e.lnc=s.chg||3.5;e.lnT=t;sfx('morph',e.x,e.y)}return true}
 if(e.ord==='hold'){stopMove(e);return true}
 steer(e,t.x,t.y,dt,1);return true}
function brLanceFire(e,t){const dmg=e.s.dmg*dmgMul(e,t),x0=e.x+e.face*9,y0=e.y-e.z-4,x1=t.x,y1=t.y-2-t.z;
 hurt(t,dmg,e,1);fxBeam(x0,y0,x1,y1,'#ff5fae',.35);fxBeam(x0,y0+1,x1,y1+1,'#ffffff',.22);fxBeam(x0,y0-1,x1,y1-1,'#a46ad6',.3);
 fxRing(x1,y1,1,9,.3,'#ff5fae');for(let i=0;i<8;i++)part(x1,y1,rr(-35,35),rr(-35,15),rr(.2,.45),pick(['#ff5fae','#ffffff','#a46ad6']),1,1,0);sfx('rail',e.x,e.y);shake(1)}
// ---- BILE TITAN (v4.1): a brute swells into a siege beast. Select brutes, TITAN (key J): 150 biomass, queen lv4, no more
// supply than the brute, at most 6 titans; 12 s rooted while it swells (VERTX that sees it gets an intel note). It sees 90 px.
// A titan plants for 1 s, then lobs a bile bomb up to 92 px
// at a building (never at troops: they are hurt only by the splash): 1.5 s in flight while a green ring marks where it
// lands, 14 px splash, x2.5 against structures, ground only, and only at what the brood can see. Answers: leave the ring,
// orbital strikes on the planted beast, any troops that walk up to it (snipers, gunships), watch towers (they outrange it). Player and hive AI use the same calls:
// brCanSwell / brSwell. Bombs live in G.brBomb (saved): {x,y,sx,sy,t,T,r,d,vb,sid}.
const BRTI={cost:150,lv:4,t:12,plant:1,fly:1.5,fx:.4,rv:5,max:6};
const BRDUM={d:{},s:{}};
// what a titan is worth to the other side's bounty and threat tables (07b / 07c load first; their own entries win)
if(typeof HBOUNTY!=='undefined'){if(HBOUNTY.titan===undefined)HBOUNTY.titan=22;if(HBOUNTY.tswell===undefined)HBOUNTY.tswell=18}
if(typeof VXPOW!=='undefined'){if(VXPOW.titan===undefined)VXPOW.titan=6;if(VXPOW.tswell===undefined)VXPOW.tswell=3}
const BRTII='BILE TITAN: '+BRTI.cost+' BIOMASS, QUEEN LV'+BRTI.lv+', AT MOST '+BRTI.max+'. THE BRUTE ROOTS FOR '+BRTI.t+' S, THEN SHELLS BUILDINGS FROM RANGE '+DEF.titan.rng+'.';
function brTitanN(){let n=0;for(const e of ENTS)if(!e.dead&&e.t===0&&(e.type==='titan'||e.type==='tswell'))n++;return n}
function brCanSwell(e){if(!e||e.dead||e.t!==0||e.type!=='brute'||e.sp||e.asc)return'SELECT BRUTES';if(G.lv<BRTI.lv)return'QUEEN LEVEL '+BRTI.lv+' NEEDED';
 if(G.bio<BRTI.cost)return'NEED '+BRTI.cost+' BIOMASS';if(brTitanN()>=BRTI.max)return'AT MOST '+BRTI.max+' BILE TITANS';return''}
function brSwell(e,quiet){const w=brCanSwell(e);if(w){if(!quiet){toast(w,UIC.wa);sfx('err')}return false}
 G.bio-=BRTI.cost;const f=e.hp/e.mhp,ws=e.sel;setType(e,'tswell');e.hp=Math.max(1,e.mhp*f);e.sel=ws;e.tm=e.tm0=BRTI.t;e.tgt=e.otg=e.ttg=null;e.vx=e.vy=0;e.vxs=0;
 G.sup=supUsed();G.brTiN=(G.brTiN|0)+1;fxMorph(e.x,e.y);sfx('morph',e.x,e.y);return true}
function brTSwell(e,dt){e.tm-=dt;e.vx*=.6;e.vy*=.6;
 if(RUN&&Math.random()<.25)part(e.x+rr(-4,4),e.y-8-rr(0,6),rr(-6,6),rr(-14,-4),rr(.3,.6),pick(['#7cff4f','#d4ff9a','#2fa83f','#ff5fae']),1,1,0);
 if(e.tm<=0)brTitanHatch(e);return true}
function brTitanHatch(e){const f=e.hp/e.mhp,ws=e.sel;setType(e,'titan');e.hp=Math.max(1,e.mhp*f);e.sel=ws;e.tm=0;e.tpl=0;e.cd=.5;e.ttg=null;
 if(e.ord==='idle'||!e.ord){e.gx=e.x;e.gy=e.y}fxHatch(e.x,e.y);fxAcidSplash(e.x,e.y,8);sfx('hatch',e.x,e.y);G.sup=supUsed();if(!G.pt&&!G.bot)toast('A BILE TITAN HAS SWOLLEN',UIC.ac)}
// can the titan lob at o now: a building (not a wall: those only when ordered or in the way) in reach and in the brood's sight.
// A titan shells buildings only; troops are hurt only by the splash around them.
function brTitanCan(e,o){if(!o.d.bld||!canHit(e,o)||o.z>3||o.d.wall||o.d.ovl)return false;const d2=dd(e.x,e.y,o.x,o.y),R=e.s.rng+e.r+o.r;
 if(d2>R*R)return false;return fogVisE(0,o)}
// the best target in reach: guns first (turrets, pylons, command posts, watch towers), then the rest
function brTitanPick(e){const h=GHEAD[1],R=e.s.rng+e.r,m=R+24,x0=clamp(((e.x-m)/GC)|0,0,GCW-1),x1=clamp(((e.x+m)/GC)|0,0,GCW-1),y0=clamp(((e.y-m)/GC)|0,0,GCH-1),y1=clamp(((e.y+m)/GC)|0,0,GCH-1);let b=null,bs=1e9;
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(!brTitanCan(e,o))continue;
  let sc=Math.sqrt(dd(e.x,e.y,o.x,o.y));if(o.s.dmg||o.type==='watch')sc-=300;if(o===e.ttg)sc-=40;if(sc<bs){bs=sc;b=o}}}
 return b}
function brTitan(e,dt){const s=e.s;e.scan=9;if(e.tfx>0)e.tfx-=dt;
 const wall=e.eng&&e.tgt===e.eng;e.otg=null;
 if(e.ord==='move'&&!wall){e.tpl=0;e.ttg=e.tgt=null;return false}
 let t=null,fo=false;
 if((e.ord==='attack'||wall)&&e.tgt){const o=e.tgt;if(o.d.bld&&canHit(e,o)&&o.z<=3&&!o.d.fly){t=o;fo=true}else{e.tgt=e.eng=null;if(e.ord==='attack')e.ord='amove'}}
 if(!t){t=e.ttg;if(t&&!brTitanCan(e,t))t=e.ttg=null;e.tsc=(e.tsc||0)-dt;if(e.tsc<=0){e.tsc=.3+Math.random()*.1;const n=brTitanPick(e);if(n)t=e.ttg=n}}
 if(!t){e.tpl=0;return false}
 const dist=Math.sqrt(dd(e.x,e.y,t.x,t.y)),reach=s.rng+e.r+t.r;
 if(!fo&&e.ord==='idle'&&dd(e.x,e.y,e.gx,e.gy)>90*90){e.ttg=null;e.ord='move';e.tx=e.gx;e.ty=e.gy;e.ptx=NaN;e.tpl=0;return false}
 if(dist<=reach&&fogVisE(0,t)){stopMove(e);e.face=t.x<e.x?-1:1;e.tpl=(e.tpl||0)+dt;
  if(e.tpl>=BRTI.plant&&e.cd<=0){brLob(e,t);e.cd=s.cd*(G.frz>0?.7:1)}return true}
 e.tpl=0;if(e.ord==='hold'){stopMove(e);e.ttg=null;return true}
 if(fo){goTo(e,t.x,t.y,dt,1);return true}
 e.ttg=null;return false}
function brLob(e,t){const s=e.s,lx=t.x+rr(-1.5,1.5),ly=t.y+rr(-1.5,1.5),d=Math.sqrt(dd(e.x,e.y,lx,ly)),B=G.brBomb||(G.brBomb=[]);
 B.push({x:lx,y:ly,sx:e.x+e.face*3,sy:e.y-12,t:0,T:BRTI.fly*(.75+.25*Math.min(1,d/s.rng)),r:s.spl||14,d:s.dmg*dmgMul(e,BRDUM),vb:s.vsBld||1,sid:e.id});
 e.tfx=BRTI.fx;e.rvT=Math.max(e.rvT||0,G.t+BRTI.rv);G.brTiS=(G.brTiS|0)+1;
 for(let i=0;i<7;i++)part(e.x+e.face*2+rr(-2,2),e.y-12,e.face*rr(4,16)+rr(-6,6),rr(-30,-10),rr(.3,.6),pick(['#7cff4f','#d4ff9a','#2fa83f']),Math.random()<.4?2:1,0,60);
 sfx('acid',e.x,e.y);sfx('shell',e.x,e.y)}
function brBombTick(dt){const B=G.brBomb;if(!B||!B.length)return;
 for(let i=B.length-1;i>=0;i--){const b=B[i];b.t+=dt;if(b.t<b.T){if(RUN&&Math.random()<.6){const p=brBombPos(b);part(p[0],p[1],rr(-5,5),rr(-5,5),rr(.25,.45),pick(['#7cff4f','#2fa83f','#d4ff9a']),1,1,20)}continue}
  B.splice(i,1);brBombHit(b)}}
// where a bomb is now: a high arc from the titan's back to the ring
function brBombPos(b){const p=Math.min(1,b.t/b.T),d=Math.sqrt(dd(b.sx,b.sy,b.x,b.y)),H=22+d*.3;return[b.sx+(b.x-b.sx)*p,b.sy+(b.y-b.sy)*p-H*4*p*(1-p),p]}
function brBombHit(b){const src=byId(b.sid),h=GHEAD[1],r=b.r,x=b.x,y=b.y,und=y>UGB;
 const x0=clamp(((x-r-14)/GC)|0,0,GCW-1),x1=clamp(((x+r+14)/GC)|0,0,GCW-1),y0=clamp(((y-r-14)/GC)|0,0,GCH-1),y1=clamp(((y+r+14)/GC)|0,0,GCH-1);let n=0;
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(o.dead||o.hid||o.untarg||o.z>3||o.sp||(o.y>UGB)!==und)continue;
  const lim=r+o.r,d2=dd(x,y,o.x,o.y);if(d2>lim*lim)continue;hurt(o,b.d*(1-.5*Math.sqrt(d2)/lim)*(o.d.bld?b.vb:1),src&&src.type==='titan'?src:null);n++}}
 G.brTiH=(G.brTiH|0)+n;fogReveal(0,x,y,20,1.5);
 fxAcidSplash(x,y,r);fxRing(x,y,2,r+5,.45,'#7cff4f');fxRing(x,y,1,r*.6,.3,'#d4ff9a');decal(x,y+1,1,true);shake(1.2);sfx('splat',x,y)}
// the rings where bombs will land and the globs in the air (world layer, from 10_render.js; the fog is drawn over it)
function brBombDraw(cx,cy){const B=G.brBomb;if(!B||!B.length)return;const bl=((NOW*8)|0)%2;
 for(const b of B){const x=b.x-cx,y=b.y-cy,p=Math.min(1,b.t/b.T);ctx.fillStyle=bl?'#7cff4f':'#ffe14d';circDraw(x,y,b.r,.6);circDraw(x,y,Math.max(1,b.r*(1-p)),.6);
  ctx.globalAlpha=.2+.25*p;ctx.fillStyle='#2fa83f';ctx.fillRect((x-1)|0,(y-1)|0,3,2);ctx.globalAlpha=1}
 ctx.globalCompositeOperation='lighter';for(const b of B){const q=brBombPos(b),x=q[0]-cx,y=q[1]-cy,g=glowSpr(5,'#7cff4f'),gw=g.lw||g.width;ctx.globalAlpha=.7;dImg(g,rnd(x-gw/2),rnd(y-gw/2))}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 for(const b of B){const q=brBombPos(b),x=q[0]-cx,y=q[1]-cy;ctx.fillStyle='#1d5c2c';ctx.fillRect(rnd(x-1.5),rnd(y-1.5),3,3);ctx.fillStyle='#7cff4f';ctx.fillRect(rnd(x-1),rnd(y-1.5),2,2);ctx.fillStyle='#f4ffe0';ctx.fillRect(rnd(x-1),rnd(y-1.5),1,1)}}
// ---- ULTRA COCOON: 240 s, then the ultra brood ----
function brUCocoon(e,dt){e.tm-=dt;if(e.tm<=0)brUltraHatch(e);return true}
function brUltraHatch(e){setType(e,'ultra');e.into='';e.ord='idle';e.gx=e.x;e.gy=e.y;e.tgt=null;G.stats.hatched++;addXP(25);
 fxHatch(e.x,e.y);fxHatch(e.x,e.y-6);fxRing(e.x,e.y-6,4,40,.8,'#ff5fae');fxRing(e.x,e.y-6,2,26,.6,'#ffe14d');shake(5);sfx('level',e.x,e.y);G.sup=supUsed();
 brNote('THE ULTRA BROOD HAS HATCHED','INTEL: AN ULTRA BROOD HAS HATCHED',1);if(G.pt)ping(e.x,e.y)}

// ===================== morphing, super broods, ultra =====================
function brSuperOK(){const h=G.heart;return!!(G.brHA&&h&&!h.dead)}
function brUltraAlive(){for(const e of ENTS)if(!e.dead&&e.t===0&&(e.type==='ultra'||e.type==='ucocoon'))return true;return false}
function brCanUltra(){const c=BRC.ultra;if(G.lv<c.lv)return'QUEEN LEVEL 7 NEEDED';if(!brSuperOK())return'ASCEND THE HIVE HEART FIRST';if(brUltraAlive())return'ONLY ONE ULTRA BROOD AT A TIME';
 if(G.bio<c.bio)return'NEED 600 BIOMASS';if(G.dna<c.dna)return'NEED 150 DNA';return brSupWhy('ultra')}
// the supply part of a morph: the larva takes no supply, the caste needs all of its own
function brSupWhy(c){const s=DEF[c].sup||0,f=supCap()-supUsed();return s>f?'NEED '+s+' SUPPLY ('+Math.max(0,f)+' FREE) - BUILD A BROOD SAC':''}
function brCanMorph(c){const d=DEF[c];if(!d||d.t!==0||(!d.sb&&CASTES.indexOf(c)<0))return'UNKNOWN CASTE';if(c==='ultra')return brCanUltra();
 if(d.sb&&!brSuperOK())return'ASCEND THE HIVE HEART FIRST';if(G.lv<(d.lv||1))return'QUEEN LEVEL '+d.lv+' NEEDED';if(G.bio<d.cost)return'NEED '+d.cost+' BIOMASS';
 return brSupWhy(c)}
function brMorph(e,c,quiet){if(!e||e.dead||e.type!=='larva'||e.sp||!DEF[c])return false;BRCN.t=-1;if(c==='ultra')return brStartUltra(e,quiet);
 const d=DEF[c];if(d.sb&&!brSuperOK()){if(!quiet){toast('ASCEND THE HIVE HEART FIRST',UIC.wa);sfx('err')}return false}
 if(!d.sb&&CASTES.indexOf(c)<0)return false;return morphLarva(e,c,quiet)}
function brStartUltra(e,quiet){const w=brCanUltra();if(w||!e||e.dead||e.type!=='larva'||e.sp){if(w&&!quiet){toast(w,UIC.wa);sfx('err')}return false}
 const c=BRC.ultra,wasSel=e.sel;G.bio-=c.bio;G.dna-=c.dna;setType(e,'ucocoon');e.into='ultra';e.tm=c.t;e.tm0=c.t;e.sel=wasSel;
 fxMorph(e.x,e.y);fxRing(e.x,e.y-6,3,30,.7,'#ff5fae');sfx('morph',e.x,e.y);G.sup=supUsed();
 brNote('THE ULTRA BROOD STIRS - IT HATCHES IN 4:00','INTEL: THE HIVE IS GROWING AN ULTRA BROOD',1);if(G.pt)ping(e.x,e.y);return true}

// ===================== ascension =====================
function brPool(){for(const e of ENTS)if(!e.dead&&e.t===0&&e.type==='pool'&&e.prog>=1)return e;return null}
function brPoolAsc(){const p=brPool();return!!(p&&p.bAsc)}
function brCanUpgradePool(){const p=brPool(),c=BRC.pool;if(!p)return'BUILD A GENE POOL FIRST';if(p.bAsc)return'THE POOL IS ASCENDANT';if(p.bAscT>0)return'ASCENDING';
 if(G.lv<c.lv)return'QUEEN LEVEL 5 NEEDED';if(G.bio<c.bio)return'NEED '+c.bio+' BIOMASS';return''}
function brUpgradePool(quiet){const w=brCanUpgradePool();if(w){if(!quiet){toast(w,UIC.wa);sfx('err')}return false}
 const p=brPool(),c=BRC.pool;G.bio-=c.bio;p.bAscT=c.t;fxMorph(p.x,p.y);sfx('evolve',p.x,p.y);addXP(10);
 brNote('THE GENE POOL BEGINS TO ASCEND ('+c.t+'S)','INTEL: THE HIVE IS ASCENDING ITS GENE POOL');return true}
function brCanAscendHeart(){const h=G.heart,c=BRC.heart;if(!h||h.dead||h.prog<1)return'NO HIVE HEART';if(G.brHA)return'THE HEART HAS ASCENDED';if(h.bAscT>0)return'ASCENDING';
 if(!brPoolAsc())return'NEEDS AN ASCENDANT POOL';if(G.bio<c.bio)return'NEED '+c.bio+' BIOMASS';return''}
function brAscendHeart(quiet){const w=brCanAscendHeart();if(w){if(!quiet){toast(w,UIC.wa);sfx('err')}return false}
 const h=G.heart,c=BRC.heart;G.bio-=c.bio;h.bAscT=c.t;fxMorph(h.x,h.y);sfx('evolve',h.x,h.y);addXP(15);
 brNote('THE HIVE HEART BEGINS TO ASCEND ('+c.t+'S)','INTEL: THE HIVE HEART IS ASCENDING');if(G.pt)ping(h.x,h.y);return true}
function brAscDone(e){e.bAscT=0;e.bAsc=1;fxRing(e.x,e.y-e.r,3,34,.8,'#ffe14d');fxHatch(e.x,e.y);sfx('level',e.x,e.y);
 if(e.type==='pool'){e.spr='pool_asc';brNote('THE ASCENDANT POOL IS READY: ASCEND THE HEART','')}
 else{e.spr='heart_asc';G.brHA=1;recalcEff();applyHp();shake(3);brNote('THE HEART HAS ASCENDED - SUPER BROODS UNLOCKED','INTEL: THE HIVE HEART HAS ASCENDED',1)}}
// orders for the super broods: up to space and back down (the space layer itself belongs to 07s_space.js)
function brCanAscend(){return G.ms&&!G.ms.dead&&!G.over?'':'NO MOTHERSHIP IN ORBIT YET'}
function brOrderAscend(list){if(brCanAscend())return 0;let n=0;for(const e of list){if(!e||e.t!==0||!spCanAscend(e))continue;e.lnc=0;e.lnT=null;if(spAscend(e))n++}return n}
function brOrderReturn(list,x,y){let n=0;for(const e of list){if(!e||e.dead||e.t!==0||!e.sp)continue;if(spDescend(e,clamp(x+(FORM[n*2]||0),8,WW-8),clamp(y+(FORM[n*2+1]||0),8,WH-8)))n++}return n}
function brInSpace(){const r=[];for(const e of ENTS)if(!e.dead&&e.t===0&&e.sp)r.push(e);return r}
function brSpaceN(){let n=0;for(const e of ENTS)if(!e.dead&&e.t===0&&e.sp)n++;return n}

// ===================== heart regrow =====================
function brCanRegrow(){const q=G.queen,h=G.heart;if(h&&!h.dead)return h.rg?'A NEW HEART IS GROWING':'THE HEART STILL BEATS';if(!q||q.dead||q.sp)return'NO QUEEN';
 if(typeof ugCanRegrow==='function'){const w=ugCanRegrow();if(w)return w}
 if(typeof zhOn==='function'&&zhOn())return'ZERO HOUR: NO NEW HEART';// no rebirth in ZERO HOUR (07z_zero)
 if(G.bio<BRC.regrow.bio)return'NEED 250 BIOMASS';return''}
function brHeartOK(x,y){const r=DEF.heart.r;if(x<r+4||y<r+4||x>WW-r-4||y>WH-r-4||inPool(x,y))return false;
 for(const k of MAP.rocks)if(dd(x,y,k.x,k.y)<(k.r+r+2)*(k.r+r+2))return false;for(const n of G.fungus)if(dd(x,y,n.x,n.y)<(r+8)*(r+8))return false;
 for(const e of ENTS)if(!e.dead&&e.d.bld&&!e.sp&&dd(x,y,e.x,e.y)<(e.r+r+3)*(e.r+r+3))return false;return true}
function brHeartSpot(x,y){if(brHeartOK(x,y))return[x,y];for(let rad=6;rad<96;rad+=5)for(let a=0;a<TAU;a+=.45){const px=Math.round(x+Math.cos(a)*rad),py=Math.round(y+Math.sin(a)*rad);if(brHeartOK(px,py))return[px,py]}return null}
function brRegrowHeart(x,y,quiet){const w=brCanRegrow();if(w){if(!quiet){toast(w,UIC.wa);sfx('err')}return false}const q=G.queen;
 const ug=typeof ugRegrowSpot==='function'?ugRegrowSpot():null;if(ug){x=ug[0];y=ug[1]}
 const sp=brHeartSpot(Math.round(x===undefined?q.x:x),Math.round(y===undefined?q.y-16:y));if(!sp){if(!quiet){toast('NO ROOM FOR A HEART HERE',UIC.wa);sfx('err')}return false}
 G.bio-=BRC.regrow.bio;const h=spawn('heart',sp[0],sp[1]);h.prog=.02;h.hp=Math.max(20,h.mhp*.1);h.cr=0;h.rg=1;G.heart=h;G.blkDirty=1;
 fxMorph(h.x,h.y);sfx('build',h.x,h.y);brNote('THE QUEEN PLANTS A NEW HEART - IT GROWS IN 60S','INTEL: THE QUEEN IS GROWING A NEW HEART - KILL IT');if(G.pt)ping(h.x,h.y);return true}
function brHeartDone(h){h.prog=1;h.rg=0;h.hp=Math.max(h.hp,h.mhp*.9);G.blkDirty=1;fxHatch(h.x,h.y);fxRing(h.x,h.y-h.r,3,30,.7,'#ff5fae');sfx('build',h.x,h.y);brNote('A NEW HIVE HEART BEATS','INTEL: THE HIVE HAS A NEW HEART',1)}

// ===================== ROYAL / ULTRA upgrades (EVOLVE) =====================
function brCanBuyUp(k){const u=BRUPG[k];if(!u)return'UNKNOWN';const l=brU()[k];if(l>=3)return'MAXED';if(!brPool())return'BUILD A GENE POOL FIRST';
 if(u.ln==='ultra'&&G.lv<BRC.ultra.lv)return'QUEEN LEVEL 7 NEEDED';if(G.dna<u.cost[l])return'NEED '+u.cost[l]+' DNA';return''}
function brBuyUp(k,quiet){const w=brCanBuyUp(k);if(w){if(!quiet){toast(w,UIC.wa);sfx('err')}return false}const u=BRUPG[k],U=brU(),l=U[k];
 G.dna-=u.cost[l];U[k]++;recalcEff();applyHp();for(const e of ENTS)if(!e.dead&&e.type===u.ln)fxMorph(e.x,e.y);sfx('evolve');toast(u.nm+' '+['I','II','III'][l]+' GROWN',UIC.ac);addXP(6);return true}

// ===================== summary for AIs and tests =====================
function brState(){const c={royal:0,reaver:0,lancer:0,ultra:0,ucocoon:0,larva:0,egg:0,inSpace:0,burrowed:0,fleeing:0,charging:0,titan:0,tswell:0},h=G.heart,p=brPool();let rd=0;
 for(const e of ENTS){if(e.dead||e.t!==0)continue;if(c[e.type]!==undefined)c[e.type]++;if(e.sp)c.inSpace++;if(e.bur)c.burrowed++;if(e.fle)c.fleeing++;if(e.lnc>0)c.charging++;if(e.type==='royal')rd+=e.dfl|0}
 const u=ENTS.find(e=>!e.dead&&e.type==='ucocoon');
 return{eggs:c.egg,eggMax:brEggMax(),auto:G.brAuto|0,autoMode:BRAUTO[G.brAuto|0],overload:brOverload(),larvae:c.larva,larvaMax:brLarvaMax(),eggWait:brCounts().wt,royals:c.royal,royalDfl:rd,queenDfl:G.queen&&!G.queen.dead?G.queen.dfl|0:0,
  poolAsc:p?(p.bAsc?1:p.bAscT>0?.5:0):0,heartAsc:G.brHA?1:h&&h.bAscT>0?.5:0,superOK:brSuperOK()?1:0,reaver:c.reaver,lancer:c.lancer,ultra:c.ultra,ucocoon:c.ucocoon,ultraT:u?Math.round(u.tm):0,
  inSpace:c.inSpace,burrowed:c.burrowed,fleeing:c.fleeing,charging:c.charging,regrow:brHeartRegrowing()?1:0,up:Object.assign({},brU()),
  titan:c.titan,tswell:c.tswell,swells:G.brTiN|0,bombs:G.brBomb?G.brBomb.length:0,lobs:G.brTiS|0,bombHits:G.brTiH|0}}

// ===================== UI: actions, command panel, HUD, info =====================
// ACTS entries are added on first use (ACTS is declared in 09_ui.js, which loads after this file; key A is in BKEYS)
function brReg(){if(BRREG||typeof ACTS==='undefined')return;BRREG=1;
 const inG=()=>G&&MODE==='game'&&!G.pt;
 ACTS.autolay=(a,lng)=>{if(!inG())return false;if(lng){toast(BRAUTOI,UIC.tx);sfx('ui');return}const m=brCycleAutoLay();toast(BRAUTOT[m],m?m===2?UIC.cy:UIC.ac:UIC.dim);sfx(m?'ui':'ui2')};
 if(typeof HINTS!=='undefined'&&HINTS.indexOf(BRHINT[0])<0)HINTS.push.apply(HINTS,BRHINT);
 ACTS.brheart=()=>{if(!inG())return false;brRegrowHeart()};
 ACTS.brascp=()=>{if(!inG())return false;brUpgradePool()};
 ACTS.brasch=()=>{if(!inG())return false;brAscendHeart()};
 ACTS.brsup=a=>{UI.brPg=a?1:0;sfx('ui')};
 ACTS.brasc=()=>{if(!inG())return false;const w=brCanAscend();if(w){toast(w,UIC.wa);sfx('err');return}const n=brOrderAscend(SEL.slice());if(n){toast(n+' SUPER BROOD'+(n>1?'S':'')+' ASCEND TO ORBIT',UIC.cy);sfx('cmd')}else{toast('SELECT SUPER BROODS TO ASCEND',UIC.wa);sfx('err')}};
 ACTS.brret=()=>{if(!inG())return false;let l=SEL.filter(e=>!e.dead&&e.t===0&&e.sp);if(!l.length)l=brInSpace();const x=s2wx(L.viewR/2),y=s2wy((L.viewT+L.viewB)/2),n=brOrderReturn(l,x,y);
  if(n){toast(n+' RETURNING TO THE PLANET',UIC.cy);marker(x,y,1);sfx('cmd')}else{toast('NO BROOD IN ORBIT',UIC.wa);sfx('err')}};
 ACTS.morph=(arg,lng)=>{const d=DEF[arg];if(!d||!d.sb||!inG())return false;
  if(lng){if(arg==='ultra'||!brSuperOK()){toast(arg==='ultra'?'THE ULTRA BROOD CANNOT AUTO-MORPH':'ASCEND THE HIVE HEART FIRST',UIC.wa);sfx('err');return}
   G.autoM=G.autoM===arg?'':arg;toast(G.autoM?'AUTO-MORPH: NEW LARVAE BECOME '+d.nm+'S':'AUTO-MORPH OFF',UIC.ac);sfx('ui');return}
  const lv=SEL.find(e=>!e.dead&&e.type==='larva')||ENTS.find(e=>!e.dead&&e.type==='larva'&&!e.sp);if(!lv){toast('NO LARVAE LEFT',UIC.wa);sfx('err');return}brMorph(lv,arg,false)};
 ACTS.titan=(a,lng)=>{if(!inG())return false;if(lng){toast(BRTII,UIC.tx);sfx('ui');return}const L=SEL.filter(e=>!e.dead&&e.t===0&&e.type==='brute');
  if(!L.length){toast('SELECT BRUTES TO SWELL THEM INTO BILE TITANS',UIC.wa);sfx('err');return}let n=0,w='';for(const e of L){const ww=brCanSwell(e);if(ww){w=w||ww;continue}if(brSwell(e,true))n++}
  if(n){toast(n+' BRUTE'+(n>1?'S SWELL':' SWELLS')+' INTO A BILE TITAN - '+BRTI.t+' S',UIC.ac);sfx('cmd')}else{toast(w,UIC.wa);sfx('err')}};
 ACTS.evtab=a=>{UI.evoTab=a|0;UI.evo=null;sfx('ui')};
 ACTS.evsel=a=>{const s=''+a;if(s.slice(0,2)!=='b:')return false;UI.evo={k:'b',id:s.slice(2)};sfx('ui')};
 ACTS.evbuy=()=>{const E=UI.evo;if(!E||E.k!=='b')return false;brEvoBuy(E.id)}}
function brEggBtn(){const q=G.queen;if(!q||q.dead)return['EGG','egg',0,1,'NO QUEEN',UIC.dn];const n=brEggCount(),m=brEggMax(),w=brCanLay();
 return['EGG','egg',0,w&&w!=='COOLDOWN'?1:0,n+'/'+m,n>=m||G.bio<10?UIC.dn:n>=10?UIC.wa:'#7cff4f',G.layCd>0?G.layCd/1.5:0]}
// AUTO-LAY button: AUTO/OFF, AUTO/ON (WAIT: the eggs already fill the free larva slots), FILL/ON (FULL: egg limit reached)
const BRAUTOT=['AUTO-LAY OFF','AUTO-LAY AUTO: LAYS WHILE NEW LARVAE WILL HAVE A FREE SLOT','AUTO-LAY FILL: LAYS UNTIL THE EGG LIMIT IS FULL'],
 BRAUTOI='AUTO-LAY: TAP TO SWITCH OFF > AUTO > FILL. AUTO LAYS WHILE EVERY EGG WILL FIND A LARVA SLOT. FILL LAYS UNTIL THE EGG LIMIT IS FULL.',
 BRHINT=['LARVAE TAKE NO SUPPLY. A CASTE TAKES SUPPLY WHEN ITS LARVA MORPHS.','EACH BROOD SAC ADDS 6 SUPPLY AND 1 LARVA SLOT.','AUTO-LAY: TAP AUTO AGAIN FOR FILL - IT LAYS UNTIL THE EGG LIMIT.'];
function brAutoState(){const m=G.brAuto|0,c=brCounts();return m===1?(brAutoWait()?'WAIT':'ON'):m===2?(c.egg>=brEggMax()?'FULL':'ON'):'OFF'}
function brAutoBtn(){const m=G.brAuto|0,st=brAutoState();return[m===2?'FILL':'AUTO','autolay',0,(m?4:0)|8,st,!m?UIC.dim:st!=='ON'?UIC.wa:m===2?UIC.cy:UIC.ac]}
function brMorphRow(){const sup=brSuperOK(),C=brCounts(),fr=C.cap-C.sup;
 if(UI.brPg){const r=[['<<','brsup',0,0,'CASTES',UIC.dim]];
  for(const c of BRSUPER){const d=DEF[c],w=brCanMorph(c),lock=c==='ultra'?(G.lv<BRC.ultra.lv?'LV7':!sup?'ASCND':brUltraAlive()?'ONE':''):(!sup?'ASCND':''),cs=d.cost+(d.dna?'+'+d.dna:''),ns=!lock&&d.sup>fr;
   r.push([BRLBL[c],'morph',c,(w?1:0)|(c!=='ultra'&&!lock?8:0)|(G.autoM===c?64:0),lock||(ns?'NO SUP':cs),lock?UIC.wa:!ns&&G.bio>=d.cost&&G.dna>=(d.dna||0)?'#7cff4f':UIC.dn])}
  return r}
 const r=CASTES.map(c=>{const d=DEF[c],lock=G.lv<(d.lv||1),ns=!lock&&d.sup>fr,ok=!lock&&!ns&&G.bio>=d.cost;return[CASTELBL[c],'morph',c,(ok?0:1)|8|(G.autoM===c?64:0),lock?'LV'+d.lv:ns?'NO SUP':''+d.cost,lock?UIC.wa:!ns&&G.bio>=d.cost?'#7cff4f':UIC.dn]});
 if(G.lv>=BRC.pool.lv||sup||brPoolAsc())r.push(['SUPER','brsup',1,0,sup?'READY':'LOCKED',sup?UIC.ac:UIC.dim]);
 return r}
function brAscBtn(k){if(k==='pool'){const p=brPool(),w=brCanUpgradePool(),c=BRC.pool;if(!p)return null;
  const sub=p.bAsc?'DONE':p.bAscT>0?Math.ceil(p.bAscT)+'S':G.lv<c.lv?'LV5':''+c.bio;
  return['ASCND','brascp',0,w?(p.bAsc?4:1):32,sub,p.bAsc?UIC.ac:p.bAscT>0||G.lv<c.lv?UIC.wa:G.bio>=c.bio?'#7cff4f':UIC.dn,p.bAscT>0?p.bAscT/c.t:0]}
 const h=G.heart,w=brCanAscendHeart(),c=BRC.heart;if(!h||h.dead||h.rg)return null;
 const sub=G.brHA?'DONE':h.bAscT>0?Math.ceil(h.bAscT)+'S':!brPoolAsc()?'POOL':''+c.bio;
 return['ASCND','brasch',0,w?(G.brHA?4:1):32,sub,G.brHA?UIC.ac:h.bAscT>0||!brPoolAsc()?UIC.wa:G.bio>=c.bio?'#7cff4f':UIC.dn,h.bAscT>0?h.bAscT/c.t:0]}
// brPanelExtra(lists,sk): the brood command panel. Row 2 gets the egg counter, AUTO-LAY, the super-brood morph page,
// ASCEND/RETURN for super broods, ascension of the selected pool or heart, and HEART when the queen must plant a new one.
function brPanelExtra(lists,sk){brReg();const r2=lists[1],r1=lists[0];
 if(r1)for(let i=0;i<r1.length;i++)if(r1[i]&&r1[i][1]==='larva'){const c=brCounts();r1[i]=['LARVA','larva',0,c.lar?0:1,c.lar+'/'+c.lmax,c.lar>=c.lmax?UIC.wa:UIC.mg]}
 if(UI.place||UI.rally||UI.menu==='build')return;
 if(sk==='larva'){lists[1]=brMorphRow();return}
 const ins=(at,b)=>{if(b&&r2.length<7)r2.splice(at,0,b)},ci=()=>{const i=r2.findIndex(b=>b&&b[1]==='clear');return i<0?r2.length:i};
 if(sk==='army'){const sp=SEL.filter(e=>!e.dead&&e.t===0&&!e.sp&&e.d.asc);if(sp.length){const w=brCanAscend();ins(ci(),['ASCND','brasc',0,w?1:0,w?'NO SHIP':sp.length+' UP',w?UIC.dim:UIC.cy])}
  const up=brSpaceN();if(up)ins(ci(),['RETRN','brret',0,0,up+' DOWN',UIC.cy]);ins(ci(),brTitanBtn());return}
 ins(sk==='drone'?ci():0,brAutoBtn());
 if(sk==='drone')return;
 const h=G.heart,q=G.queen;if((!h||h.dead)&&q&&!q.dead){const w=brCanRegrow();ins(0,['HEART','brheart',0,w?1:32,''+BRC.regrow.bio,G.bio>=BRC.regrow.bio?'#7cff4f':UIC.dn])}
 if(sk==='bld'){const s=SEL.find(e=>!e.dead&&(e.type==='pool'||e.type==='heart'));if(s)ins(0,brAscBtn(s.type))}
 else{const up=brSpaceN();if(up){const bi=r2.findIndex(b=>b&&b[1]==='build');ins(bi<0?r2.length:bi,['RETRN','brret',0,0,up+' DOWN',UIC.cy])}}}
// TITAN: shown while brutes are selected (dim below queen lv4, short of biomass, or 6 titans live); hold it for the numbers
function brTitanBtn(){let n=0;for(const e of SEL)if(!e.dead&&e.t===0&&e.type==='brute'&&!e.sp)n++;if(!n)return null;const lk=G.lv<BRTI.lv,mx=brTitanN()>=BRTI.max,ok=!lk&&!mx&&G.bio>=BRTI.cost;
 return['TITAN','titan',0,(ok?0:1)|8,lk?'LV'+BRTI.lv:mx?'MAX':''+BRTI.cost,lk?UIC.wa:ok?'#7cff4f':UIC.dn]}
// the info line for a group of larvae: how many, and how much supply is free to morph them ('' = the default summary)
function brSelSum(n){for(const e of SEL)if(!e.dead&&e.type!=='larva')return'';const c=brCounts();return'LARVA X'+n+' - '+Math.max(0,c.cap-c.sup)+' SUPPLY FREE'}
// one line describing a brood unit for the panel info line ('' = use the default text)
function brSelInfo(e){if(!e||e.t!==0)return'';const hp=' '+Math.ceil(e.hp)+'/'+Math.round(e.mhp);
 switch(e.type){
 case'royal':return'ROYAL BROOD'+hp+' - GUARD'+(e.dfl>0?' - DEFLECT '+e.dfl:e.dfl===0?' - ARMOR BROKEN':'');
 case'queen':return(e.emp?'EMPRESS':'QUEEN')+hp+' - XP '+Math.floor(G.xp)+(e.dfl>0?' - DEFLECT '+e.dfl+(brRoyalNear(e,BRC.guard)?'':' OFF'):'');
 case'ucocoon':return'ULTRA COCOON: HATCHES IN '+fmtT(e.tm);
 case'egg':return e.wt?'EGG: READY - WAITS FOR A FREE LARVA SLOT':'';
 case'borer':return e.bur?nameOf(e)+hp+' - BURROWED':'';
 case'lancer':return e.lnc>0?'VOID LANCER'+hp+' - CHARGING':'';
 case'tswell':return'SWELLING INTO A BILE TITAN'+hp+' - '+Math.ceil(e.tm)+' S';
 case'titan':return'BILE TITAN'+hp+(e.tpl>0?e.cd>0&&e.tpl>=BRTI.plant?' - RELOADING':' - PLANTED':' - RANGE '+e.s.rng);
 case'brute':return G.lv>=BRTI.lv&&SEL.length===1?nameOf(e)+hp+' - TITAN: '+BRTI.cost+' BIO':'';
 case'larva':{if(e.fle)return nameOf(e)+hp+' - FLEEING';const c=brCounts();return'LARVA'+hp+' - '+Math.max(0,c.cap-c.sup)+' SUPPLY FREE'}
 case'drone':return e.fle?nameOf(e)+hp+' - FLEEING':'';
 case'pool':return e.prog<1?'':e.bAsc?'ASCENDANT POOL'+hp:e.bAscT>0?'GENE POOL - ASCENDING '+Math.ceil(e.bAscT)+'S':G.lv>=BRC.pool.lv?'GENE POOL - ASCEND: '+BRC.pool.bio+' BIOMASS':'';
 case'heart':return e.rg&&e.prog<1?'NEW HEART GROWING '+Math.floor(e.prog*100)+'%':e.bAscT>0?'HIVE HEART - ASCENDING '+Math.ceil(e.bAscT)+'S':G.brHA?'ASCENDED HEART'+hp:brPoolAsc()?'HIVE HEART - ASCEND: '+BRC.heart.bio+' BIOMASS':''}
 return''}
// brHUD(x,y): the brood lines under the queen bar. Line 1: EGG n/max and LARVA n/cap (the supply x/y is in the top bar);
// line 2 when there is news: the AUTO-LAY mode (AUTO, AUTO:WAIT, FILL, FILL:FULL), the overload slow-down, eggs waiting for
// a larva slot. Then a new heart growing and the ultra cocoon. Returns the next y.
function brHUD(x,y){const c=brCounts(),n=c.egg,m=brEggMax(),s='EGG '+n+'/'+m,bl=((NOW*2)|0)%2;txt(s,x,y,n>=m?UIC.dn:n>=10?UIC.wa:'#e8d7a8',1,0,UIC.sh);let xx=x+tw(s)+5;
 const ls='LARVA '+c.lar+'/'+c.lmax;txt(ls,xx,y,c.lar>=c.lmax?(c.wt&&bl?UIC.dn:UIC.wa):'#ffb3dc',1,0,UIC.sh);y+=7;xx=x;
 const am=G.brAuto|0;if(am){const st=brAutoState(),a=BRAUTO[am]+(st==='ON'?'':':'+st);txt(a,xx,y,st!=='ON'?UIC.wa:am===2?UIC.cy:UIC.ac,1,0,UIC.sh);xx+=tw(a)+5}
 const ov=brOverload();if(ov){const o='SLOW +'+ov+'%';txt(o,xx,y,UIC.wa,1,0,UIC.sh);xx+=tw(o)+5}if(c.wt){txt(c.wt+' WAITING',xx,y,bl?UIC.dn:UIC.wa,1,0,UIC.sh);xx+=1}if(xx>x)y+=7;
 const h=G.heart;if(h&&!h.dead&&h.rg&&h.prog<1){txt('NEW HEART '+Math.floor(h.prog*100)+'%',x,y,UIC.wa,1,0,UIC.sh);y+=7}
 else if(!h||h.dead){txt('NO HEART',x,y,((NOW*2)|0)%2?UIC.dn:UIC.wa,1,0,UIC.sh);y+=7}
 for(const e of BRLAB)if(!e.dead&&e.type==='ucocoon'){txt('ULTRA '+fmtT(e.tm),x,y,'#ff8fd0',1,0,UIC.sh);y+=7;break}
 return y}

// ===================== drawing (world layer; called from 10_render.js) =====================
// brDrawEnt: special brood looks. Returns true when it drew e (the default sprite draw is then skipped).
function brDrawEnt(e,x,y,t,left,wh){
 switch(e.type){
 case'egg':{if(!e.wt)return false;dS('egg',((t*5+e.id)|0)%2,x,y+1,left,wh);if(((t*2+e.id*.2)|0)%2){ctx.fillStyle='#ffe14d';ctx.fillRect(rnd(x),rnd(y-7),1,2)}return true}// ready, waiting for supply: twitches
 case'borer':{if(!e.bur)return false;const mv=Math.abs(e.vx)+Math.abs(e.vy)>3,fr=mv?((t*8+e.id)|0)%3:0;dS('mound',fr,x,y+1,left,wh);
  if(RUN&&mv&&Math.random()<.35)part(e.x+rr(-4,4),e.y,rr(-10,10),rr(-14,-4),rr(.25,.5),pick(['#463452','#2e2238','#62507a']),Math.random()<.4?2:1,0,60);return true}
 case'lancer':{if(!(e.lnc>0)||e.asc)return false;const p=1-e.lnc/(e.s.chg||3.5),bob=hdOn()?Math.sin(t*4+e.id):Math.round(Math.sin(t*4+e.id)),yy=y-e.z+bob,fr=((t*9+e.id)|0)%2;
  const tx=x+e.face*9,ty=yy-4;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.35+.55*p;const g=glowSpr(5+Math.round(p*7),'#ff5fae'),gw=g.lw||g.width;dImg(g,rnd(tx-gw/2),rnd(ty-gw/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  dS('lancer_charge',fr,x,yy+1,left,wh);const o=p<.35?1:p<.75?2:3,fl=((t*12)|0)%2;ctx.fillStyle=fl?'#ffffff':'#ffb3dc';ctx.fillRect(rnd(tx-o/2),rnd(ty-o/2),o,o);
  if(p>.75&&fl){ctx.fillStyle='#ff5fae';ctx.fillRect(rnd(tx-o/2-1),rnd(ty),o+2,1);ctx.fillRect(rnd(tx),rnd(ty-o/2-1),1,o+2)}return true}
 case'titan':{const mv=Math.abs(e.vx)+Math.abs(e.vy)>3,S=SPR.titan,hi=S&&S.hiF&&hiOn(S),fr=hi?(mv?HBWK[((t*9+e.id*.74)|0)&3]:e.tfx>0?7:e.tpl>0?6:((t*2.2+e.id*.61)|0)&1?5:4):mv?((t*6+e.id*.37)|0)%2:0;
  if(e.tpl>0&&!mv){const p=Math.min(1,e.tpl/BRTI.plant);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(.12+.18*p)*(e.tfx>0?2:1);const g=glowSpr(7+Math.round(p*3),'#7cff4f'),gw=g.lw||g.width;dImg(g,rnd(x-e.face*2-gw/2),rnd(y-11-gw/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
  dS('titan',fr,x,y+1,left,wh);return true}
 case'tswell':{const p=clamp(1-e.tm/(e.tm0||BRTI.t),0,1),pu=.5+.5*Math.sin(t*(5+p*9)),R=11,N=36,st=hdOn()?1:2,cy0=y-8,hi=((NOW*8)|0)%N;
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.12+.2*pu*(.4+p);const g=glowSpr(6+Math.round(p*6),'#7cff4f'),gw=g.lw||g.width;dImg(g,rnd(x-gw/2),rnd(cy0-gw/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  for(let i=0;i<N;i++){const a=-Math.PI/2+i/N*TAU,on=i/N<p;ctx.fillStyle=on?(i===hi?'#ffffff':'#7cff4f'):'#24402a';ctx.fillRect(x+Math.cos(a)*R-st/2,cy0+Math.sin(a)*R*.8-st/2,st,st)}
  const S=SPR.tswell,hi2=S&&S.hiF&&hiOn(S);dS('tswell',hi2?Math.min(3,(p*4)|0):((t*3+e.id)|0)%2,x,y+1,left,wh);return true}
 case'reaver':case'ultra':{const bob=hdOn()?Math.sin(t*4+e.id):Math.round(Math.sin(t*4+e.id)),yy=y-e.z+bob,fr=((t*(e.type==='reaver'?12:7)+e.id)|0)%4;
  dS(e.type,fr,x,yy+1,left,wh);return true}
 case'ucocoon':{const p=clamp(1-e.tm/(e.tm0||BRC.ultra.t),0,1),R=19,N=60,st=hdOn()?1.2:2,cy0=y-11,hi=((NOW*8)|0)%N;
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.16+.08*Math.sin(t*2);const g=glowSpr(14,'#ff5fae'),gw=g.lw||g.width;dImg(g,rnd(x-gw/2),rnd(cy0-gw/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  for(let i=0;i<N;i++){const a=-Math.PI/2+i/N*TAU,on=i/N<p;ctx.fillStyle=on?(i===hi||i===Math.floor(p*N)-1?'#ffffff':'#ff5fae'):'#5a2a5e';ctx.fillRect(x+Math.cos(a)*R-st/2,cy0+Math.sin(a)*R*.8-st/2,st,st)}
  dS('ucocoon',((t*1.5+e.id)|0)%2,x,y+1,false,wh);return true}}
 return false}
// brBars: deflect charges as pips under the health bar (dim while the queen has no royal guard near her)
function brBars(e,bx,by,w,u){const n=e.dfl;if(!(n>0)||(e.type!=='royal'&&e.type!=='queen'))return;const on=e.type==='royal'||brRoyalNear(e,BRC.guard),x0=bx+(w-n*u)/2,y=by+u*3;
 ctx.fillStyle=UIC.sh;ctx.fillRect(x0-u*.5,y-u*.5,n*u+u,u*2);for(let i=0;i<n;i++){ctx.fillStyle=on?(i%2?'#4fe3ff':'#c9f8ff'):(i%2?'#4a3a5a':'#6a5a7a');ctx.fillRect(x0+i*u,y,u,u)}}
// brDrawUI(cx,cy,z): screen-space labels over the map (ultra countdown, ascension and regrow timers)
function brDrawUI(cx,cy,z){for(const e of BRLAB){if(e.dead||e.fh)continue;const sx=(e.x-cx)*z,sy=(e.y-cy)*z;if(sx<-40||sx>L.viewR+40||sy<L.viewT-20||sy>L.viewB+30)continue;
 let s,c;if(e.type==='ucocoon'){s='ULTRA '+fmtT(e.tm);c='#ff8fd0'}else if(e.rg&&e.prog<1){s='NEW HEART '+Math.floor(e.prog*100)+'%';c=UIC.wa}else if(e.bAscT>0){s='ASCENDING '+Math.ceil(e.bAscT)+'S';c='#ffe14d'}else continue;
 const ty=sy-(e.type==='ucocoon'?33:e.r*1.8+14)*z-4;ctx.fillStyle='rgba(8,3,13,.7)';const w=tw(s)+4;ctx.fillRect(Math.round(sx-w/2),Math.round(ty-2),w,9);txt(s,sx,ty,c,1,1)}}

// ===================== EVOLVE screen (tabs: CASTES / GENES / ASCEND; portrait: list then details; landscape: side by side) =====================
function brEvoScreen(){brReg();dimBg(.9);const pad=4+SAFE.l,w=W-pad*2-SAFE.r+SAFE.l,land=L.land,tab=UI.evoTab|0,hasPool=liveBlds('pool').length>0;let y=L.top+5;
 txt('EVOLUTION',pad,y,UIC.ac,2,0,UIC.sh);
 {let rx=W-SAFE.r-5;const ds=''+Math.floor(G.dna),bs=''+Math.floor(G.bio);txt(ds,rx,y+2,'#ff8fd0',1,2);rx-=tw(ds)+9;uiIcon('i_dna',rx,y);rx-=5;txt(bs,rx,y+2,'#7cff4f',1,2);rx-=tw(bs)+10;uiIcon('i_bio',rx,y+1)}
 y+=14;const g=3,tbw=Math.floor((w-g*2)/3),th=L.btnH;['CASTES','GENES','ASCEND'].forEach((s,i)=>button(pad+i*(tbw+g),y,tbw,th,s,'evtab',i,tab===i?4:0));y+=th+5;
 const lw=land?Math.min(Math.floor(w*.58),320):w,top=y;
 if(!hasPool){const l=wrap('BUILD A GENE POOL TO EVOLVE: SELECT A DRONE, TAP BUILD, THEN POOL.',lw);l.forEach((s,i)=>txt(s,pad,y+i*7,UIC.wa));y+=l.length*7+3}
 y=tab===0?brEvoCastes(y,pad,lw):tab===1?brEvoGenes(y,pad,lw):brEvoAsc(y,pad,lw);
 let by=H-SAFE.b-bH()-6;
 if(land){const rx=pad+lw+6,rw=w-lw-6;brEvoDetail(rx,top,rw,Math.max(50,by-top-5),hasPool);button(rx,by,rw,bH(),'BACK TO THE HIVE','back',0,0)}
 else{const bh=Math.max(70,by-y-6);by=Math.max(by,y+bh+6);brEvoDetail(pad,y,w,bh,hasPool);button(pad,by,w,bH(),'BACK TO THE HIVE','back',0,0)}}
function brEvoSel(b,k){if(!k)return;rectO(b.x-2,b.y-2,b.w+4,b.h+3,((NOW*4)|0)%2?UIC.wa:'#fff1cc')}
function brEvoLabel(pad,y,rh,s,sub,col){ctx.fillStyle='#12081d';ctx.fillRect(pad,y,40,rh-1);txt(s,pad+3,y+((rh-5)>>1)-(sub?3:0),col||UIC.tx);if(sub)txt(sub,pad+3,y+((rh-5)>>1)+4,UIC.wa)}
function brEvoCastes(y,pad,w){const lw=42,rh=bH(),bw=Math.floor((w-lw-3)/2),E=UI.evo;
 for(const c of CASTES){const d=DEF[c],lock=G.lv<(d.lv||1),cur=G.mut[c];
  ctx.fillStyle='#12081d';ctx.fillRect(pad,y,lw-2,rh-1);dS(evoSprite(c),((NOW*4)|0)%2,pad+9,y+rh-4,false);txt(CASTELBL[c],pad+17,y+((rh-5)>>1)-(lock?3:0),lock?UIC.dk:UIC.tx);if(lock)txt('LV'+d.lv,pad+17,y+((rh-5)>>1)+4,UIC.wa);
  for(let i=0;i<2;i++){const m=MUTS[c][i],taken=cur===m.id,other=cur&&!taken;
   const b=button(pad+lw+i*(bw+3),y,bw,rh,m.nm,'evsel',c+':'+i,taken?4:other?1:0,taken?'EVOLVED':other?'PATH CLOSED':m.cost+' DNA',taken?UIC.ac:other?UIC.dk:G.dna>=m.cost?'#ff8fd0':UIC.dn);
   brEvoSel(b,E&&E.k==='m'&&E.c===c&&E.i===i)}
  y+=rh+3}
 return y}
function brEvoGenes(y,pad,w){const lw=42,rh=bH(),bw=Math.floor((w-lw-6)/3),E=UI.evo,R=['','I','II','III'];
 brEvoLabel(pad,y,rh,'GENES');['chitin','claws','acid'].forEach((k,i)=>{const u=UPG[k],l=G.up[k],mx=l>=3;
  const b=button(pad+lw+i*(bw+3),y,bw,rh,u.nm+' '+R[l],'evsel','u:'+k,mx?4:0,mx?'MAX':u.cost[l]+' DNA',mx?UIC.ac:G.dna>=u.cost[l]?'#ff8fd0':UIC.dn);brEvoSel(b,E&&E.k==='u'&&E.u===k)});y+=rh+3;
 for(const ln of['royal','ultra']){const lock=ln==='ultra'&&G.lv<BRC.ultra.lv;brEvoLabel(pad,y,rh,ln==='royal'?'ROYAL':'ULTRA',lock?'LV7':'',lock?UIC.dk:UIC.tx);
  Object.keys(BRUPG).filter(k=>BRUPG[k].ln===ln).forEach((k,i)=>{const u=BRUPG[k],l=brU()[k],mx=l>=3;
   const b=button(pad+lw+i*(bw+3),y,bw,rh,u.nm+' '+R[l],'evsel','b:'+k,mx?4:lock?1:0,mx?'MAX':lock?'LV7':u.cost[l]+' DNA',mx?UIC.ac:lock?UIC.wa:G.dna>=u.cost[l]?'#ff8fd0':UIC.dn);brEvoSel(b,E&&E.k==='b'&&E.id===k)});y+=rh+3}
 return y}
function brEvoAsc(y,pad,w){const lw=42,rh=bH(),E=UI.evo,p=brPool(),h=G.heart,sel=id=>E&&E.k==='b'&&E.id===id,bw3=Math.floor((w-lw-6)/3);
 {const c=BRC.pool,st=p&&p.bAsc?'ASCENDANT':p&&p.bAscT>0?'ASCENDING '+Math.ceil(p.bAscT)+'S':!p?'NEEDS A GENE POOL':G.lv<c.lv?'QUEEN LEVEL 5':c.bio+' BIOMASS';
  brEvoLabel(pad,y,rh,'POOL');brEvoSel(button(pad+lw,y,w-lw,rh,'ASCENDANT POOL','evsel','b:apool',p&&p.bAsc?4:0,st,p&&p.bAsc?UIC.ac:brCanUpgradePool()?UIC.wa:'#7cff4f'),sel('apool'));y+=rh+3}
 {const c=BRC.heart,st=G.brHA?'ASCENDED':h&&!h.dead&&h.bAscT>0?'ASCENDING '+Math.ceil(h.bAscT)+'S':!brPoolAsc()?'NEEDS THE ASCENDANT POOL':c.bio+' BIOMASS';
  brEvoLabel(pad,y,rh,'HEART');brEvoSel(button(pad+lw,y,w-lw,rh,'ASCEND HEART','evsel','b:aheart',G.brHA?4:0,st,G.brHA?UIC.ac:brCanAscendHeart()?UIC.wa:'#7cff4f'),sel('aheart'));y+=rh+3}
 brEvoLabel(pad,y,rh,'SUPER',brSuperOK()?'':'LOCK',brSuperOK()?UIC.ac:UIC.dk);
 BRSUPER.forEach((c,i)=>{const w0=brCanMorph(c),un=c==='ultra'?G.lv>=BRC.ultra.lv&&brSuperOK():brSuperOK();
  const d=DEF[c],cs=d.cost+(d.dna?'+'+d.dna:' BIO'),ok=G.bio>=d.cost&&G.dna>=(d.dna||0);
  brEvoSel(button(pad+lw+i*(bw3+3),y,bw3,rh,c==='reaver'?'SKYREAVER':c==='lancer'?'LANCER':'ULTRA','evsel','b:'+c,un?0:1,!un?(c==='ultra'&&G.lv<BRC.ultra.lv?'LV7':'LOCKED'):c==='ultra'&&brUltraAlive()?'ALIVE':cs,!un?UIC.dk:c==='ultra'&&brUltraAlive()?UIC.wa:ok?'#7cff4f':UIC.dn),sel(c))});y+=rh+3;
 return y}
// detail of one EVOLVE entry: {nm, ds, spr, stats, bio, dna, why ('' = can buy), done, lbl (buy button label or '')}
function brEvoInfo(id){const R=['I','II','III'];
 if(BRUPG[id]){const u=BRUPG[id],l=brU()[id],w=brCanBuyUp(id);return{nm:(u.ln==='royal'?'ROYAL BROOD':'ULTRA BROOD')+' > '+u.nm+' '+(l>=3?'(MAX)':R[l]),ds:u.ds+' 3 LEVELS.',spr:u.ln,stats:brEvoStats(id),bio:0,dna:l<3?u.cost[l]:0,why:w==='MAXED'?'':w,done:l>=3,lbl:'EVOLVE'}}
 if(id==='apool'){const p=brPool();return{nm:'ASCENDANT POOL',ds:BRINFO.apool+' QUEEN LEVEL 5.',spr:'pool_asc',stats:[],bio:BRC.pool.bio,dna:BRC.pool.dna,why:brCanUpgradePool(),done:!!(p&&p.bAsc),lbl:'ASCEND'}}
 if(id==='aheart')return{nm:'ASCEND THE HEART',ds:BRINFO.aheart,spr:'heart_asc',stats:G.brHA?[]:['HEART HEALTH '+EFF.heart.hp+' > '+EFF.heart.hp*2,'SPORES: 22 DAMAGE, RANGE 96'],bio:BRC.heart.bio,dna:BRC.heart.dna,why:brCanAscendHeart(),done:!!G.brHA,lbl:'ASCEND'};
 if(DEF[id]&&DEF[id].sb){const d=EFF[id]||DEF[id],lar=ENTS.some(e=>!e.dead&&e.type==='larva'&&!e.sp);let w=brCanMorph(id);if(!w&&!lar)w='NO LARVAE - LAY AN EGG';
  return{nm:d.nm,ds:BRINFO[id],spr:id,stats:['HEALTH '+Math.round(d.hp)+'  ARMOR '+(d.ar||0),'DAMAGE '+fmtN(d.dmg)+'  RANGE '+d.rng+'  SPEED '+Math.round(d.spd),'COST '+d.cost+' BIO'+(d.dna?' + '+d.dna+' DNA':'')+'  SUPPLY '+d.sup],bio:d.cost,dna:d.dna||0,why:w,done:false,lbl:'MORPH'}}
 return null}
function brEvoStats(k){const u=BRUPG[k],U=brU();if(!u||U[k]>=3)return[];const key=k+JSON.stringify(U)+JSON.stringify(G.up)+G.lv;if(UI.brSK===key)return UI.brSL;
 const ty=u.ln,snap=()=>{const e=EFF[ty];return{hp:e.hp||0,dmg:e.dmg||0,spd:e.spd||0,rng:e.rng||0,cd:e.cd||0,ar:e.ar||0,carry:0}};let out=[];
 try{const a=snap();U[k]++;recalcEff();const b=snap();U[k]--;recalcEff();out=diffLines(a,b);if(k==='bond')out=['REGEN NEAR QUEEN '+BRC.bond[U[k]]+' > '+BRC.bond[U[k]+1]+' HP/S']}catch(err){recalcEff()}
 UI.brSK=key;UI.brSL=out;return out}
function brEvoBuy(id){if(BRUPG[id]){brBuyUp(id);return}if(id==='apool'){brUpgradePool();return}if(id==='aheart'){brAscendHeart();return}
 if(DEF[id]&&DEF[id].sb){const lv=ENTS.find(e=>!e.dead&&e.type==='larva'&&!e.sp);if(!lv){toast('NO LARVAE - LAY AN EGG FIRST',UIC.wa);sfx('err');return}if(brMorph(lv,id,false))toast(DEF[id].nm+' COCOON STARTED',UIC.ac)}}
function brEvoDetail(x,y,w,h,hasPool){panel(x,y,w,h,'#140a1f',UIC.bd);const E=UI.evo,tab=UI.evoTab|0;
 if(!E){const tip=tab===0?'TAP A MUTATION TO SEE WHAT IT DOES. MUTATIONS CHANGE EVERY MEMBER OF THE CASTE, EVEN ONES ALREADY HATCHED.':tab===1?'GENES MAKE THE WHOLE BROOD STRONGER. ROYAL GENES ARE FOR THE QUEEN GUARDS, ULTRA GENES FOR THE ULTRA BROOD.':'THE ASCENSION PATH: ASCEND THE GENE POOL (QUEEN LV5), THEN THE HIVE HEART. THAT UNLOCKS THE SUPER BROODS THAT CAN FLY TO SPACE AND KILL THE MOTHERSHIP.';
  wrap(tip,w-10).forEach((s,i)=>{if(y+5+i*7<y+h-6)txt(s,x+5,y+5+i*7,UIC.dim)});return}
 let nm,dsc,dna=0,bio=0,can,spr='',stats=[],lbl='EVOLVE',why='',done=false;
 if(E.k==='m'){const m=MUTS[E.c][E.i];nm=DEF[E.c].nm+' > '+m.nm;dsc=m.ds;dna=m.cost;done=!!G.mut[E.c];spr=E.c+'_'+m.id;stats=evoStats(E);if(!hasPool)why='NEED GENE POOL'}
 else if(E.k==='u'){const u=UPG[E.u],l=G.up[E.u];nm=u.nm+' GENE '+(l>=3?'(MAX)':['I','II','III'][l]);dsc=u.ds+' FOR THE WHOLE BROOD. 3 LEVELS.';dna=l<3?u.cost[l]:0;done=l>=3;stats=evoStats(E);if(!hasPool)why='NEED GENE POOL'}
 else{const I=brEvoInfo(E.id);if(!I)return;nm=I.nm;dsc=I.ds;spr=I.spr;stats=I.stats;bio=I.bio;dna=I.dna;why=I.why;done=I.done;lbl=I.lbl}
 can=!done&&!why&&G.dna>=dna&&G.bio>=bio;const s=SPR[spr],sw=s?Math.min(s.w,40):0,tx=x+5+(sw?sw+6:0);
 if(s){ctx.save();ctx.beginPath();ctx.rect(x+2,y+2,sw+6,Math.min(h-4,36));ctx.clip();ctx.drawImage(glowSpr(10,'#ff5fae'),x+3+((sw-15)>>1),y+4);dS(spr,((NOW*5)|0),x+5+sw/2,y+Math.min(s.h,32)+4,false);ctx.restore()}
 txt(nm,tx,y+5,UIC.ac);const l=wrap(dsc,x+w-tx-5);let sy=y+13;const eby=y+h-bH()-4;
 for(const s2 of l){if(sy+7>eby)break;txt(s2,tx,sy,UIC.tx);sy+=7}sy+=2;
 for(const s2 of stats){if(sy+7>eby)break;txt(s2,tx,sy,'#9ad7ec');sy+=7}
 if(lbl&&eby>y+12){const ebw=Math.min(96,w-10),cs=(bio?bio+' BIO':'')+(bio&&dna?' + ':'')+(dna?dna+' DNA':'');
  button(x+((w-ebw)>>1),eby,ebw,bH(),done?'DONE':lbl,'evbuy',0,can?32:1,done?'':why||cs,done?UIC.ac:why?UIC.wa:can?'#d4ff9a':UIC.dn)}}
