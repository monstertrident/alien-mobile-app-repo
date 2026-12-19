// ===================== 07h_build: STRUCTURES (owned by the build agent) =====================
// Selling structures (both sides), the command post build range and the CP MK II refit, and the in-battle upgrades of the
// defence turrets (VERTX TURRET MK II/III, brood SPORE TOWER II/III; unlocked by campaign perks, paid on the planet).
//
// ---------------- STRUCTURES API (the AIs call the same functions the buttons call: SYMMETRY RULE) ----------------
// Command post range:
//   vxCPR(cp)->px                 build radius (and FIELD LINK radius) of a command post: VXCPR (80) x 1.25 for a CP MK II
//                                 x (1 + 0.1 per level of the VERTX campaign perk LONG-RANGE COMMS, G.perks[1].comms, max 2).
//                                 cp may be null (= a plain MK I post).
// Selling (both teams; the refund goes to the owner of e: credits for VERTX, biomass for the brood):
//   bldSellWhy(e)->''|reason      can e be sold now ('' = yes). Never: hive heart, queen, Empress, Command Citadel,
//                                 mothership, aegis (and any DEF with nosell/boss). Not within 2.5 s of taking a hit.
//   bldSellValue(e)->n            what selling e gives back now: finished = 50% of what was paid (structure + finished
//                                 upgrades) x health fraction; under construction = 75% of what was paid; a refit in
//                                 progress refunds 75% of its price. Paid = e.paid if set (else the HBLD / DEF cost).
//   bldSell(e)->n                 sell it: refund, salvage (VERTX) / dissolve (brood) effect, removed like a destroyed
//                                 building (fog, supply, pop cap, CP range, creep, path grid) but no bounty for the enemy.
//                                 Returns the refund (0 = refused).
// Upgrades (a timed refit on the spot; the structure keeps working meanwhile; no engineer or drone needed):
//   vxCPUpOK(e)->''|reason  vxCPUpgrade(e)->bool   CP MK II: ship level IV, 250 CR, 25 s. Range x1.25, health x1.5,
//                                 twin gun (damage x1.75, faster, longer range), more sight, new look.
//   bldTurretUpOK(e)->''|reason  bldTurretUp(e)->bool  the next level of a VERTX turret or a brood spore tower:
//                                 TURRET MK II (perk G.perks[1].turret>=1, 65 CR, 12 s), MK III (perk >=2, ship level III,
//                                 120 CR, 16 s); SPORE TOWER II (perk G.perks[0].tower>=1, 70 BIO, 10 s), III (perk >=2,
//                                 queen level 4, 95 BIO, 14 s). Without the perk the button is hidden.
//   bldUpOK(e) / bldUp(e)         any of the above (dispatch by type).  bldLevel(e)->1..3  bldUpNext(e)->level|0
// Entity fields (saved): lvl (structure level, absent = 1), bu (level being refitted), buT/buM (refit time left/total),
//   buC (price of the refit in progress), upc (price of the finished upgrades), paid (optional, what the site cost).
// Player input: SELL (danger button: tap twice or hold), UPGRD/EVOLVE, FIX (VERTX: nearest engineer repairs it);
//   keys Delete/Backspace (press twice) and Y (upgrade); controller: focus the button with the D-pad and press A
//   (twice for SELL), or LT+X sells the selected structure (twice).
const BLDC={sell:.5,site:.75,lock:2.5,arm:3,
 cp:{cost:250,t:25,tech:4,rm:1.25,hm:1.5,dm:1.75,cd:.75,rng:10,ar:1,sight:14},
 // turret / tower levels: [cost, refit s, needed perk level, needed ship level (VERTX) / queen level (brood)] + stat changes
 tur:[null,null,{cost:65,t:12,pk:1,req:1,dm:1.45,hm:1.4,rng:4,ar:0,cd:1},{cost:120,t:16,pk:2,req:3,dm:1.9,hm:2,rng:8,ar:1,cd:.9}],
 tow:[null,null,{cost:70,t:10,pk:1,req:1,dm:1.55,hm:1.5,rng:6,ar:0,cd:.9},{cost:95,t:14,pk:2,req:4,dm:2.2,hm:2,rng:10,ar:1,cd:.8}]};
const BLDNOSELL={heart:1,queen:1,empress:1,citadel:1,mother:1,aegis:1};
const BLDNM={hq:['','COMMAND POST','CP MK II'],turret:['','AUTOTURRET','TURRET MK II','TURRET MK III'],tower:['','SPORE TOWER','SPORE TOWER II','SPORE TOWER III']};

// ---------------- art: CP MK II, turret MK II/III, spore tower II/III (pixel sprites; HD comes from hdUp) ----------------
function bldHQ2Rows(fr){const P=new Painter(26,23);
 P.ell(13,19.4,12.8,3.3,['s','t','T','t'],.08,7);
 for(let x=2;x<25;x+=3){P.px(x,21,fr?'s':'f');P.px(x+1,21,fr?'f':'s')}
 // lower armoured hull
 for(let y=11;y<19;y++)for(let x=3;x<23;x++)P.px(x,y,x===3?'t':x===22?'s':y>=18?'t':'T');
 for(let x=4;x<22;x++){P.px(x,11,'u');P.px(x,16,((x+16)%4)<2?'y':'s')}
 for(const sx of[8,17])for(let y=12;y<16;y++)P.px(sx,y,'t');
 for(const w of[[5,13],[19,13]]){P.px(w[0],w[1],'C');P.px(w[0]+1,w[1],'k');P.px(w[0],w[1]+1,'c');P.px(w[0]+1,w[1]+1,'C')}
 for(let x=10;x<16;x++)P.px(x,13,x%2?'C':'c');
 for(let y=14;y<18;y++){P.px(12,y,'s');P.px(13,y,'s')}P.px(12,14,'x');P.px(13,14,fr?'x':'X');
 // upper deck
 for(let y=7;y<11;y++)for(let x=6;x<20;x++)P.px(x,y,x===6?'t':x===19?'s':y===10?'T':'u');
 for(let x=7;x<19;x++)P.px(x,6,'W');P.px(6,6,'u');P.px(19,6,'T');
 P.px(8,8,'C');P.px(9,8,'c');P.px(16,8,'c');P.px(17,8,'C');
 // twin gun turret on the deck
 P.ell(13,5.2,3.4,2.2,['t','T','u','W'],0);P.line(16,4,20,4,'u');P.line(16,5,20,5,'t');P.px(21,4,fr?'y':'k');P.px(21,5,'s');P.px(13,4,'C');
 // satellite dish (left) on a mast
 P.line(5,10,5,7,'s');P.line(4,10,4,8,'t');
 P.ell(3.6,4.6,3.6,2.5,['T','u','W','W'],0);P.ell(3.9,4.3,2.4,1.5,['s','t','t','T'],0);P.line(4,4,6,2,'T');P.px(6,1,fr?'C':'k');P.px(4,5,'c');
 // tall antenna (right) with cross bars and a blinking light
 P.line(23,11,23,1,'T');P.line(24,11,24,6,'t');P.px(22,4,'t');P.px(24,4,'t');P.px(22,7,'t');P.px(23,0,fr?'x':'C');
 // sandbag buttresses
 for(const sb of[[0,17],[1,16],[2,17],[23,17],[24,16],[25,17]])P.px(sb[0],sb[1],'b');P.px(1,17,'B');P.px(24,17,'B');P.px(0,18,'b');P.px(25,18,'b');
 return P.rows()}
const BLD_TUR2=[['....TTT....','...TuuuT...','..tTuWuTt..','.tTuuCuuTt.','tTTCTTTCTTt','tssssssssst','.t.t...t.t.'],
 ['....TTT....','...TuuuT...','..tTuWuTt..','.tTuucuuTt.','tTTkTTTkTTt','tssssssssst','.t.t...t.t.']];
const BLD_TUR3=[['.....xkx.....','....tTTTt....','...tTuWuTt...','..tTuuCuuTt..','.yTuuuuuuuTy.','tTTTCTTTCTTTt','tsysssssssyst','.t.t.....t.t.'],
 ['.....kxk.....','....tTTTt....','...tTuWuTt...','..tTuucuuTt..','.fTuuuuuuuTf.','tTTTkTTTkTTTt','tsfsssssssfst','.t.t.....t.t.']];
function bldTowerRows(lv,fr){const w=lv===3?15:13,h=lv===3?25:21,P=new Painter(w,h),cx=(w-1)/2,by=h-2.5;
 P.ell(cx+.5,by,w/2-.4,2.6,['v','V','z','z'],.3,9);
 // stalk with ridges and veins
 const top=lv===3?9:7;for(let y=Math.round(by);y>=top;y--){P.px(cx-1,y,'d');P.px(cx,y,'p');P.px(cx+1,y,'P');if(lv===3)P.px(cx+2,y,y%3?'P':'q');if(y%4===0)P.px(cx,y,'M')}
 // bone spikes along the stalk
 for(let i=0;i<(lv===3?4:3);i++){const y=Math.round(by)-3-i*3,l=i%2===0;P.px(l?cx-2:cx+2+(lv===3?1:0),y,'B');P.px(l?cx-3:cx+3+(lv===3?1:0),y-1,'w')}
 // side spore pods on short stems
 const pods=lv===3?[[1.6,top+2],[w-2.6,top+4],[1.6,top+7]]:[[1.8,top+4],[w-2.8,top+6]];
 for(const p of pods){P.line(p[0]+(p[0]<cx?1:-1),p[1]+1,cx,p[1]+2,'p');P.ell(p[0]+.5,p[1]+.5,1.7,1.5,['g','G','a','A'],.1,fr);if(fr)P.px(p[0],p[1],'A')}
 // the main bulb
 const r=lv===3?5.4:4.6;P.ell(cx+.5,r+1,r,r,['g','G','a','A'],.2,fr*3);
 P.px(cx-1,3,'g');P.px(cx+2,r+2,'g');if(fr){P.px(cx,r,'W');P.px(cx-1,r-1,'A')}else P.px(cx+1,r-1,'A');
 // crown spikes (level III glows pink)
 const cs=lv===3?'h':'B',ct=lv===3?(fr?'H':'h'):'w';P.px(cx,0,ct);P.px(cx-r+.5,r-1,cs);P.px(cx+r+.5,r-1,cs);P.px(cx-r+1.5,1,ct);P.px(cx+r-.5,1,ct);
 if(lv===3){P.px(cx-2,0,cs);P.px(cx+2,0,cs);P.px(cx,r+1,fr?'H':'h')}
 return P.rows()}
function bldArt(){if(SPR.hq2)return;const Hh=OUT_H,A=OUT_A;
 defS('hq2',Hh,[bldHQ2Rows(0),bldHQ2Rows(1)]);defS('turret2',Hh,BLD_TUR2);defS('turret3',Hh,BLD_TUR3);
 defS('tower2',A,[bldTowerRows(2,0),bldTowerRows(2,1)]);defS('tower3',A,[bldTowerRows(3,0),bldTowerRows(3,1)])}
bldArt();

// ---------------- command post range ----------------
function bldPerk(team,k){const p=G&&G.perks&&G.perks[team];return p?(p[k]|0):0}
function vxCPR(e){let r=VXCPR;if(e&&(e.lvl|0)>=2)r*=BLDC.cp.rm;const c=Math.min(2,bldPerk(1,'comms'));return c>0?r*(1+.1*c):r}

// ---------------- levels: stats and names of upgraded structures ----------------
// The stats of a level-2/3 structure are a live view of EFF[type] (armory upgrades etc. still apply) with the level's
// multipliers on top, so e.s stays right after recalcEff. e.d gets the level's name (e.d.nm) the same way.
const BLDST={},BLDDF={};
function bldLevel(e){return Math.max(1,e.lvl|0)}
function bldLv(type,lv){return type==='hq'?(lv>=2?BLDC.cp:null):type==='turret'?BLDC.tur[lv]:type==='tower'?BLDC.tow[lv]:null}
function bldStats(type,lv){const b=EFF[type]||DEF[type],k=type+lv;let s=BLDST[k];if(s&&Object.getPrototypeOf(s)===b)return s;const L=bldLv(type,lv);if(!L)return b;
 s=Object.create(b);const g=(n,f)=>Object.defineProperty(s,n,{get:f,enumerable:true});
 g('dmg',()=>(b.dmg||0)*L.dm);g('cd',()=>(b.cd||1)*L.cd);g('rng',()=>(b.rng||0)+L.rng);g('hp',()=>Math.round(b.hp*L.hm));g('ar',()=>(b.ar||0)+(L.ar|0));g('sight',()=>(b.sight||0)+(L.sight||L.rng));
 return BLDST[k]=s}
function bldDef(type,lv){const d=DEF[type],k=type+lv,nm=BLDNM[type]&&BLDNM[type][lv];if(!nm||lv<2)return d;let o=BLDDF[k];if(o)return o;o=Object.create(d);o.nm=nm;return BLDDF[k]=o}
// point e.s / e.d / e.spr at its level (after an upgrade and after loading a save, where e.s and e.d come back plain)
function bldApply(e){const lv=bldLevel(e);if(lv<2)return;e.s=bldStats(e.type,lv);e.d=bldDef(e.type,lv);if(e.type==='tower')e.spr='tower'+lv}

// ---------------- upgrades ----------------
// the next level e could be refitted to (0 = none: wrong type, maxed)
function bldUpNext(e){if(!e||e.dead)return 0;const lv=bldLevel(e);if(e.type==='hq')return lv<2?2:0;if(e.type==='turret'||e.type==='tower')return lv<3?lv+1:0;return 0}
function bldUpCost(e){const n=bldUpNext(e),L=n?bldLv(e.type,n):null;return L?L.cost:0}
function bldUpOK(e){if(!e||e.dead||!e.d.bld||e.sp)return'NOTHING TO UPGRADE';const n=bldUpNext(e),ty=e.type;
 if(ty!=='hq'&&ty!=='turret'&&ty!=='tower')return'CANNOT BE UPGRADED';if(!n)return'FULLY UPGRADED';if(e.prog<1)return'STILL BUILDING';if(e.bu)return'REFITTING';
 const L=bldLv(ty,n);
 if(ty==='hq'){if(G.h.tech<L.tech)return'NEEDS SHIP LEVEL '+ROMAN[L.tech];if(G.h.cr<L.cost)return'NEED '+L.cost+' CREDITS';return''}
 if(ty==='turret'){if(bldPerk(1,'turret')<L.pk)return n===2?'UNLOCK TURRET MK II IN THE CAMPAIGN':'UNLOCK TURRET MK III IN THE CAMPAIGN';if(G.h.tech<L.req)return'NEEDS SHIP LEVEL '+ROMAN[L.req];if(G.h.cr<L.cost)return'NEED '+L.cost+' CREDITS';return''}
 if(bldPerk(0,'tower')<L.pk)return n===2?'UNLOCK SPORE TOWER II IN THE CAMPAIGN':'UNLOCK SPORE TOWER III IN THE CAMPAIGN';if(G.lv<L.req)return'NEEDS QUEEN LEVEL '+L.req;if(G.bio<L.cost)return'NEED '+L.cost+' BIOMASS';return''}
function bldUp(e){if(bldUpOK(e))return false;const n=bldUpNext(e),L=bldLv(e.type,n);
 if(e.t===1)G.h.cr-=L.cost;else G.bio-=L.cost;e.bu=n;e.buT=e.buM=L.t;e.buC=L.cost;BLDU.list.indexOf(e)<0&&BLDU.list.push(e);
 if(e.t===G.pt){sfx(e.t?'build':'morph',e.x,e.y);marker(e.x,e.y,3)}
 else if(fogSees(G.pt,e.x,e.y))warnP(e.t?'INTEL: VERTX IS REFITTING A '+(e.type==='hq'?'COMMAND POST':'TURRET'):'THE BROOD IS EVOLVING A SPORE TOWER',UIC.wa);
 fxRing(e.x,e.y-e.r,2,e.r+8,.5,e.t?'#4fe3ff':'#ff5fae');return true}
function vxCPUpOK(e){if(!e||e.type!=='hq')return'NOT A COMMAND POST';return bldUpOK(e)}
function vxCPUpgrade(e){return!!(e&&e.type==='hq'&&bldUp(e))}
function bldTurretUpOK(e){if(!e||(e.type!=='turret'&&e.type!=='tower'))return'NOT A TURRET OR SPORE TOWER';return bldUpOK(e)}
function bldTurretUp(e){return!!(e&&(e.type==='turret'||e.type==='tower')&&bldUp(e))}
// is the upgrade of e worth showing (the CP always; turrets and towers once the campaign perk unlocks MK II / level II)
function bldUpShown(e){if(!e)return false;if(e.type==='hq')return true;if(e.type==='turret')return bldPerk(1,'turret')>=1;if(e.type==='tower')return bldPerk(0,'tower')>=1;return false}
function bldUpDone(e){const n=e.bu,ty=e.type,L=bldLv(ty,n),old=bldLv(ty,bldLevel(e)),hm0=old?old.hm:1,m0=e.mhp;
 e.lvl=n;e.bu=0;e.buT=0;e.buM=0;e.upc=(e.upc|0)+(e.buC|0);e.buC=0;bldApply(e);
 e.mhp=Math.round(m0*L.hm/hm0);e.hp=Math.min(e.mhp,e.hp+(e.mhp-m0));e.cd=Math.min(e.cd,.2);
 fxRing(e.x,e.y-e.r,3,e.r+18,.7,e.t?'#4fe3ff':'#ff5fae');if(e.t)fxBoom(e.x,e.y-e.r,4);else fxHatch(e.x,e.y);sfx('level',e.x,e.y);
 if(ty==='hq'&&typeof vxCPCache==='function')vxCPCache();
 const nm=e.d.nm;if(e.t===G.pt){toast(nm+' ONLINE'+(ty==='hq'?' - BUILD RANGE +25%':''),e.t?UIC.cy:UIC.ac);ping(e.x,e.y)}
 else if(fogSees(G.pt,e.x,e.y))warnP('INTEL: ENEMY '+nm+' SPOTTED',UIC.wa)}

// ---------------- selling ----------------
// what the owner paid for the structure itself (a site placed by the build planner or with a discount can set e.paid)
function bldPaid(e){if(e.paid>0)return e.paid;if(e.t===1){const b=HBLD[e.type];return b?b.cost:0}return DEF[e.type].cost||0}
function bldSellWhy(e){if(!e||e.dead)return'NOTHING TO SELL';const d=DEF[e.type];
 if(!d||!d.bld||e.sp||BLDNOSELL[e.type]||d.nosell||d.boss||e.rg)return'THE '+((e.d&&e.d.nm)||'STRUCTURE')+' CANNOT BE SOLD';
 if(e.hurt>3-BLDC.lock)return'UNDER ATTACK - CANNOT SELL NOW';return''}
function bldSellValue(e){if(!e||e.dead)return 0;const base=bldPaid(e),f=clamp(e.hp/Math.max(1,e.mhp),0,1);let v;
 if(e.prog<1)v=base*BLDC.site;else v=(base+(e.upc|0)+(e.type==='pool'&&e.bAsc?BRC.pool.bio:0))*BLDC.sell*f;
 if(e.bu)v+=(e.buC|0)*BLDC.site;if(e.type==='pool'&&e.bAscT>0)v+=BRC.pool.bio*BLDC.site;
 return base>0?Math.max(1,Math.floor(v)):0}
function bldSell(e){if(bldSellWhy(e))return 0;const v=bldSellValue(e),nm=e.d.nm;if(e.t===1)G.h.cr+=v;else G.bio+=v;
 bldSellFx(e,v);bldRemove(e);if(e.t===G.pt)toast('SOLD '+nm+' +'+v+(e.t?' CREDITS':' BIOMASS'),e.t?UIC.cy:UIC.ac);return v}
// take e off the map like a destroyed building (everything that reads live buildings follows), without the death effects
// and without a bounty for the other side
function bldRemove(e){e.dead=1;e.hp=0;e.sel=0;e.gone=1;e.sold=1;e.bu=0;G.blkDirty=1;
 const i=SEL.indexOf(e);if(i>=0)SEL.splice(i,1);if(UI.info===e)UI.info=null;
 if(e.t===0){if(e.d.creep||e.cr){creepMarkE(e,(e.cr||0)+2);e.cr=0}G.sup=supUsed()}else if(G.hq===e)G.hq=null;
 if(e.type==='hq'&&typeof vxCPCache==='function')vxCPCache();
 if(typeof navInvalidate==='function'){const r=e.r+10;navInvalidate(e.x-r,e.y-r,e.x+r,e.y+r)}}

// ---------------- per-tick: refits, stats after a load, effects ----------------
// module cache (not saved): structures that are refitting or upgraded, rebuilt from ENTS a few times a second
const BLDU={G:null,t:0,list:[],sp:0};
function bldTick(dt){bldReg();if(BLDU.G!==G){BLDU.G=G;BLDU.t=0;BLDU.list.length=0;BLDFX.n=0;UI.bsA=null}
 BLDU.t-=dt;if(BLDU.t<=0){BLDU.t=.25;const l=BLDU.list;l.length=0;for(const e of ENTS){if(e.dead||!e.d.bld)continue;if((e.lvl|0)>1&&(Object.getPrototypeOf(e.s)!==EFF[e.type]||e.d===DEF[e.type]))bldApply(e);if(e.bu)l.push(e)}}
 const l=BLDU.list;for(let i=l.length-1;i>=0;i--){const e=l[i];if(e.dead||!e.bu){l.splice(i,1);continue}e.buT-=dt;if(e.buT<=0){l.splice(i,1);bldUpDone(e);continue}
  if(!G.pre&&Math.random()<dt*10){const a=Math.random()*TAU,r=e.r+1;part(e.x+Math.cos(a)*r,e.y-Math.random()*e.r*1.6,rr(-6,6),rr(-16,-4),rr(.3,.6),e.t?pick(['#4fe3ff','#c9f8ff','#ffe14d']):pick(['#ff5fae','#7cff4f','#d8c9a0']),1,1,e.t?20:30)}}
 for(let i=0;i<BLDFX.n;i++){const f=BLDFX.a[i];f.t-=dt;if(f.t<=0){BLDFX.a[i]=BLDFX.a[--BLDFX.n];BLDFX.a[BLDFX.n]=f;i--;continue}
  if(f.k&&Math.random()<dt*14)part(f.x+rr(-f.w*.4,f.w*.4),f.y-f.h*(1-f.t/f.m)*.6-rr(0,f.h*.5),rr(-6,6),rr(-30,-10),rr(.3,.6),pick(['#4fe3ff','#c9f8ff','#ffffff']),1,1,0);
  else if(!f.k&&Math.random()<dt*16)part(f.x+rr(-f.w*.45,f.w*.45),f.y-rr(0,f.h*.6)*(f.t/f.m),rr(-8,8),rr(-14,4),rr(.4,.8),pick(['#7cff4f','#2fa83f','#ff5fae','#b8337f']),Math.random()<.4?2:1,0,60)}}
// sell effects: the structure lifts off into a salvage beam (VERTX) or melts into goo (brood); drawn by bldDrawTop
const BLDFX={a:[],n:0};
function bldSprOf(e){const lv=bldLevel(e);if(e.d.wall){const n=vxWallSpr(e),sp=SPR[n];return[n,sp?Math.ceil(sp.h/2)-1:0]}
 if(e.type==='hq')return[lv>=2?'hq2':'hq',Math.round(e.r*.5)+1];if(e.type==='turret')return[lv>=3?'turret3':lv>=2?'turret2':'turret',3];if(e.type==='pylon')return['pylon',3];
 return[e.spr||e.d.spr||e.type,Math.round(e.r*.5)+1]}
function bldSellFx(e,v){const s=bldSprOf(e),sp=SPR[s[0]];const i=BLDFX.n<12?BLDFX.n++:0,f=BLDFX.a[i]||(BLDFX.a[i]={});
 f.k=e.t;f.nm=s[0];f.x=e.x;f.y=e.y+s[1];f.t=f.m=e.t?1.3:1.6;f.w=sp?sp.w:e.r*2;f.h=sp?sp.h:e.r*2;f.tm=e.t;
 if(G.pre)return;const x=e.x,y=e.y;
 if(e.t){for(let i=0;i<3;i++)fxBeam(x+rr(-e.r*.6,e.r*.6),y-150,x+rr(-2,2),y-e.r,'#4fe3ff',.6);for(let i=0;i<10+e.r*2;i++){const a=Math.random()*TAU,s2=rr(10,34);part(x+rr(-e.r,e.r),y-rr(0,e.r),Math.cos(a)*s2,Math.sin(a)*s2-14,rr(.25,.6),pick(['#4fe3ff','#c9f8ff','#ffe14d','#ffffff']),1,1,30)}
  fxRing(x,y,2,e.r+10,.45,'#4fe3ff');decal(x,y,3,e.r>5);sfx('beam',x,y);floatT('+'+v+' CR',x,y-e.r-10,'#4fe3ff')}
 else{fxSplat(x,y,Math.min(6,e.r));for(let i=0;i<14+e.r*2;i++)part(x+rr(-e.r,e.r),y-rr(0,e.r*1.5),rr(-14,14),rr(-26,0),rr(.4,.9),pick(['#7cff4f','#2fa83f','#ff5fae','#6b1f5e']),Math.random()<.4?2:1,0,80);
  fxRing(x,y,2,e.r+8,.5,'#7cff4f');sfx('splat',x,y);floatT('+'+v+' BIO',x,y-e.r-10,'#7cff4f')}}
// world overlay (called from vxDrawTop): refit progress bars over refitting structures and the sell effects
function bldDrawTop(cx,cy){const vt=fogView(),hd=hdOn(),u=hd?clamp(1.6/ZM.z,.45,1):1;
 for(const e of BLDU.list){if(e.dead||!e.bu||e.fh||(vt>=0&&e.t!==vt&&!fogVisE(vt,e)))continue;const x=e.x-cx,y=e.y-cy;if(x<VX0-30||x>VX1+30||y<VY0-40||y>VY1+20)continue;
  const w=e.r*2+2,by=y-(e.r*1.7+7)+2+u*3,bx=x-w/2,p=clamp(1-e.buT/Math.max(.01,e.buM),0,1);ctx.fillStyle=UIC.sh;ctx.fillRect(bx-u*.5,by-u*.5,w+u,u*2);ctx.fillStyle=e.t?(((NOW*4)|0)%2?'#4fe3ff':'#c9f8ff'):(((NOW*4)|0)%2?'#ff5fae':'#ffb3dc');ctx.fillRect(bx,by,Math.max(u,w*p),u)}
 for(let i=0;i<BLDFX.n;i++){const f=BLDFX.a[i];if(vt>=0&&f.tm!==vt&&!fogSees(vt,f.x,f.y))continue;const s=SPR[f.nm];if(!s)continue;const p=1-f.t/f.m,x=f.x-cx,y=f.y-cy;if(x<VX0-40||x>VX1+40||y<VY0-50||y>VY1+40)continue;
  if(f.k){const lift=p*p*26,wh=((NOW*10)|0)%3===0;ctx.globalAlpha=Math.max(0,1-p*1.1);dS(f.nm,0,x,y-lift,false,wh);ctx.globalAlpha=1;
   ctx.globalAlpha=.35*(1-p);ctx.fillStyle='#4fe3ff';ctx.fillRect(x-f.w*.35,y-lift-f.h-60,f.w*.7,f.h+60);ctx.globalAlpha=1}
  else{const sink=p*f.h*.9;ctx.save();ctx.beginPath();ctx.rect(x-f.w,y-f.h-4,f.w*2,f.h+4);ctx.clip();ctx.globalAlpha=Math.max(0,1-p*.8);dS(f.nm,0,x,y+sink,false,p>.15&&((NOW*8)|0)%4===0);ctx.restore();ctx.globalAlpha=1;
   ctx.fillStyle='#2fa83f';ctx.globalAlpha=.7*(1-p);ctx.fillRect(x-f.w*.45,y-1,f.w*.9,2);ctx.globalAlpha=1}}}

// ---------------- drawing upgraded structures ----------------
// CP MK II (drawHQ hook): the bigger post, a glow on the antenna and a slow radar glint on the dish
function bldDrawCP(e,x,y,t,wh){const fr=((t*2+e.id)|0)%2;dS('hq2',typeof hbFr==='function'?hbFr('hq2',fr,t,e.id):fr,x,y,false,wh);
 ctx.globalCompositeOperation='lighter';const g=glowSpr(3,fr?'#ff3b4a':'#4fe3ff'),gw=g.lw||g.width,gh=g.lh||g.height;ctx.globalAlpha=.45;dImg(g,rnd(x+11-gw/2),rnd(y-23-gh/2));
 const k=(t*.7+e.id*.3)%1;if(k<.25){ctx.globalAlpha=.6*Math.sin(k/.25*Math.PI);const g2=glowSpr(4,'#c9f8ff'),w2=g2.lw||g2.width,h2=g2.lh||g2.height;dImg(g2,rnd(x-9-w2/2),rnd(y-18-h2/2))}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
// turret MK II (twin barrels) and MK III (heavy barrel with a muzzle brake), aimed at the target like the MK I
function bldDrawTurret(e,x,y,t,wh){const lv=bldLevel(e),nm=lv>=3?'turret3':'turret2';dS(nm,((t*2+e.id)|0)%2,x,y+3,false,wh);
 const tg=e.tgt;let a=e.face<0?Math.PI:0;if(tg&&!tg.dead)a=Math.atan2(tg.y-e.y,tg.x-e.x);const ca=Math.cos(a),sa=Math.sin(a)*.7,oy=y-(lv>=3?4:3.5),L=lv>=3?7:6,px=-sa*1.1,py=ca*1.1;
 const bar=(ox,oy2,len,c,w)=>{ctx.fillStyle=c;if(hdOn()){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x+ox,oy2);ctx.lineTo(x+ox+ca*len,oy2+sa*len);ctx.stroke()}else for(let i=1;i<len;i++)ctx.fillRect((x+ox+ca*i)|0,(oy2+sa*i)|0,1,1)};
 if(lv>=3){bar(px*.6,oy+py*.6,L,'#5f7d9c',1);bar(-px*.6,oy-py*.6,L,'#5f7d9c',1);bar(0,oy,L+1,'#f2f8ff',hdOn()?1:1);ctx.fillStyle='#c9f8ff';ctx.fillRect(rnd(x+ca*(L+.5)-.5),rnd(oy+sa*(L+.5)-.5),1,1)}
 else{bar(px*.8,oy+py*.8,L,'#a9c1d9',.8);bar(-px*.8,oy-py*.8,L,'#a9c1d9',.8)}}

// ---------------- player input: buttons, keys, controller ----------------
// the player's own structures in the selection that can be sold or upgraded
function bldSelList(){const r=[];if(!G||MODE!=='game')return r;for(const e of SEL)if(!e.dead&&e.t===G.pt&&e.d.bld&&!e.sp&&(!bldSellWhy(e)||bldSellWhy(e).indexOf('UNDER')===0||bldUpShown(e)))r.push(e);return r}
function bldKey(l){let k='';for(const e of l)k+=e.id+',';return k}
function bldArmed(l){const A=UI.bsA;return!!(A&&l.length&&A.k===bldKey(l)&&NOW-A.t<BLDC.arm)}
function bldSellBtn(l){let v=0,why='';for(const e of l){const w=bldSellWhy(e);if(w){if(!why)why=w}else v+=bldSellValue(e)}const c=G.pt?'#4fe3ff':'#7cff4f';
 if(!v&&why)return['SELL','bsell',0,1|8,why.indexOf('UNDER')===0?'HIT!':'NO',UIC.dn];
 const arm=bldArmed(l);return[arm?'SURE?':'SELL','bsell',0,16|8,'+'+v,arm&&((NOW*4)|0)%2?UIC.wa:c]}
function bldUpBtn(e){if(!bldUpShown(e))return null;const tw2=e.type==='tower',lb=tw2?'EVOLVE':'UPGRD',a='bup',n=bldUpNext(e),cur=tw2?'BIO':'CR';
 if(e.bu)return[lb,a,0,1,Math.ceil(e.buT)+'S',e.t?UIC.cy:UIC.mg,e.buT/Math.max(.01,e.buM)];
 if(!n)return[e.type==='hq'?'MK II':tw2?'LV III':'MK III',a,0,1|4,'MAX',UIC.ac];
 const w=bldUpOK(e),L=bldLv(e.type,n);if(!w)return[lb,a,0,32,''+L.cost,e.t?'#4fe3ff':'#7cff4f'];
 const sub=w.indexOf('UNLOCK')===0?'PERK':w.indexOf('SHIP')>=0?'MS '+ROMAN[e.type==='hq'?L.tech:L.req]:w.indexOf('QUEEN')>=0?'LV'+L.req:w.indexOf('BUILDING')>=0?'BUILD':''+L.cost;
 return[lb,a,0,1,sub,w.indexOf('NEED ')===0?UIC.dn:UIC.wa]}
// several structures: UPGRD raises each one that can go up, as far as the credits (biomass) reach; its sub-label is the total
// (watch towers have their own MK II, 07j: they count too, up to their limit)
function bldUpW(l){return l.filter(e=>!e.dead&&e.t===1&&e.type==='watch')}
function bldUpBtnN(l){const c=l.filter(e=>bldUpShown(e)&&(e.bu||bldUpNext(e))),w=bldUpW(l);if(!c.length&&!w.length)return null;const ok=c.filter(e=>!bldUpOK(e)),k=w.filter(e=>!watchUpWhy(e)).slice(0,Math.max(0,watchMk2Max()-watchMk2N()));
 if(!ok.length&&!k.length)return c.length?bldUpBtn(c.find(e=>!e.bu)||c[0]):watchUpBtn(w.find(e=>(e.wlv|0)<2&&!(e.wbu>0))||w[0]);
 let v=k.length*WTC.tw2.cost;for(const e of ok)v+=bldLv(e.type,bldUpNext(e)).cost;const all=(G.pt?G.h.cr:G.bio)>=v;return[ok.length&&ok.every(e=>e.type==='tower')?'EVOLVE':'UPGRD','bup',0,32,''+v,!all?UIC.wa:G.pt?'#4fe3ff':'#7cff4f']}
function bldFixBtn(l){const e=l[0],hurt=l.some(o=>o.prog>=1&&o.hp<o.mhp*.97),en=countType('engineer',1);return['FIX','bfix',0,hurt&&en?0:1,hurt?(en?'ENGNR':'NO ENG'):'OK',hurt&&en?UIC.cy:UIC.dim]}
// drawPanel hook: with your structures selected, row 2 becomes [upgrade] [extras other files add] fix build sell x (VERTX) or keeps the
// brood queen buttons (egg, auto, build), adds [evolve] for a spore tower and SELL, and drops scream/frenzy/evolve
function bldPanel(lists,sk){bldReg();if(sk!=='bld'||UI.place||UI.rally||UI.menu||UI.strike)return;const l=bldSelList();if(!l.length)return;
 const up=l.length===1?bldUpBtn(l[0]):bldUpBtnN(l),sell=bldSellBtn(l);
 if(G.pt===1){const r=lists[1].filter(b=>b&&b[1]!=='horb'&&b[1]!=='build'&&b[1]!=='ship'&&b[1]!=='clear');// keeps buttons other files add for structures
  if(up)r.unshift(up);r.push(bldFixBtn(l),['BUILD','build',0,0]);while(r.length>4)r.splice(r.length-1,1);r.push(sell,['X','clear',0,16]);lists[1]=r;return}
 const r=lists[1].filter(b=>b&&b[1]!=='scream'&&b[1]!=='frenzy'&&b[1]!=='evolve'&&b[1]!=='clear');if(up)r.unshift(up);while(r.length>4)r.splice(r.length-1,1);r.push(sell,['X','clear',0,16]);lists[1]=r}
// SELL: the first press arms it (button reads SURE?), a second press within 3 s sells; a long press sells at once
function bldSellAct(src,lng){const l=bldSelList();if(!l.length){toast('SELECT ONE OF YOUR STRUCTURES TO SELL',UIC.wa);sfx('err');return}
 let v=0,why='';const ok=l.filter(e=>{const w=bldSellWhy(e);if(w&&!why)why=w;if(!w)v+=bldSellValue(e);return!w});
 if(!ok.length){toast(why,UIC.wa);sfx('err');UI.bsA=null;return}
 if(lng||bldArmed(l)){UI.bsA=null;let got=0,n=0;const nm=ok[0].d.nm;for(const e of ok){const r=bldSell(e);if(r){got+=r;n++}}
  if(n>1)toast('SOLD '+n+' STRUCTURES +'+got+(G.pt?' CREDITS':' BIOMASS'),G.pt?UIC.cy:UIC.ac);else if(!n){sfx('err');return}sfx('ui2');return}
 UI.bsA={t:NOW,k:bldKey(l)};const what=ok.length>1?ok.length+' STRUCTURES':ok[0].d.nm,cur=G.pt?' CREDITS':' BIOMASS';
 toast((src==='key'?'PRESS '+kbPressed('sell')+' AGAIN':src==='pad'?'PRESS LT+X AGAIN':'TAP SURE?')+' TO SELL '+what+' FOR '+v+cur,UIC.wa);sfx('warn')}
function bldUpAct(){const S=bldSelList(),l=S.filter(e=>bldUpNext(e)&&bldUpShown(e)).concat(bldUpW(S)),wt=e=>e.type==='watch',why=e=>wt(e)?watchUpWhy(e):bldUpOK(e);if(!l.length){toast('SELECT A COMMAND POST, TURRET OR SPORE TOWER TO UPGRADE',UIC.wa);sfx('err');return}
 if(l.length>1||wt(l[0])){let n=0,cut=0,left=G.pt?G.h.cr:G.bio;for(const o of l){const w=why(o),c=wt(o)?WTC.tw2.cost:bldLv(o.type,bldUpNext(o)).cost;if(w?w.indexOf('NEED ')===0:c>left)cut++;else if(!w&&(wt(o)?watchUp(o):bldUp(o))!==false){n++;left-=c}}
  if(n){toast('UPGRADING '+n+(cut?' OF '+(n+cut)+' - NOT ENOUGH '+(G.pt?'CREDITS':'BIOMASS'):n>1?' STRUCTURES':' STRUCTURE'),G.pt?UIC.cy:UIC.ac);return}}
 const e=l[0],w=why(e);if(w){toast(w,UIC.wa);sfx('err');return}
 const n=bldUpNext(e),L=bldLv(e.type,n);bldUp(e);toast((e.t?'REFITTING TO ':'EVOLVING TO ')+BLDNM[e.type][n]+' - '+L.t+'S',e.t?UIC.cy:UIC.ac)}
function bldFixAct(){const l=bldSelList().filter(e=>e.t===1&&(e.prog<1||e.hp<e.mhp*.97));if(!l.length){toast('NOTHING NEEDS REPAIR',UIC.ac);return}
 const c=centroid(l);l.sort((p,q)=>dd(p.x,p.y,c[0],c[1])-dd(q.x,q.y,c[0],c[1]));let b=l[0];const eng=typeof hEngFor==='function'?hEngFor(b.x,b.y):null;if(!eng){toast('NO ENGINEERS - DROP ONE FROM THE SHIP',UIC.wa);sfx('err');return}
 // the engineer takes the nearest one first and goes on to the others by itself (bldNextFix, 07_director updEngineer)
 for(const o of l)if(dd(o.x,o.y,eng[0].x,eng[0].y)<dd(b.x,b.y,eng[0].x,eng[0].y))b=o;
 bldFix(b,eng,l);toast('ENGINEER ON THE WAY'+(l.length>1?' - '+l.length+' TO REPAIR':''),UIC.cy)}
// sends the engineers to b, and on to the others in l. A round nobody works on any more (STOP, a new order, a dead engineer) is over
function bldFix(b,eng,l){if(!ENTS.some(o=>!o.dead&&o.type==='engineer'&&o.fx))for(const o of ENTS)if(o.fxq)o.fxq=0;
 for(const o of l||[b])o.fxq=1;for(const e of eng){e.site=b;e.fx=1;e.ord='idle';e.tgt=null;e.ptx=NaN}marker(b.x,b.y,3);sfx('cmd')}
// the nearest structure the player sent engineers to repair (o.fxq) that is still damaged, for an engineer that just finished one
function bldNextFix(e){let b=null,bs=1e18;for(const o of ENTS){if(!o.fxq||o.dead||o.t!==e.t)continue;if(o.prog>=1&&o.hp>=o.mhp*.97){o.fxq=0;continue}const s=dd(o.x,o.y,e.x,e.y);if(s<bs){bs=s;b=o}}return b}
// controller: LT + X sells the selected structure (press twice). Returns true when it handled the press.
function bldPadSell(){if(!bldSelList().length)return false;doAct('bsell','pad');return true}
let BLDREG=0;
function bldReg(){if(BLDREG||typeof ACTS==='undefined')return;BLDREG=1;const inG=()=>G&&MODE==='game';
 ACTS.bsell=(arg,lng)=>{if(!inG())return false;bldSellAct(arg,lng)};
 // UPGRADE / REINFORCE (key Y unless rebound, 09f_keys) upgrades the selected structure; with none selected it calls
 // reinforcements (07u rfcall) in the campaign. SELL is key BACKSPACE (the Mac DELETE key) or DELETE, press twice
 ACTS.bup=()=>{if(!inG())return false;if(G.cmp&&!bldSelList().some(bldUpShown)&&!bldUpW(bldSelList()).length){doAct('rfcall');return}bldUpAct()};
 ACTS.bfix=()=>{if(!inG()||!G.pt)return false;bldFixAct()}}
