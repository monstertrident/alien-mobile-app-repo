// ===================== 07u_campaign: UNIVERSE CAMPAIGN (owned by the campaign agent) =====================
// NEW GAME creates a UNIVERSE: one star system of 5-30 planets, fought over one planet battle at a time. Each save slot
// holds one universe (save layer in 08_save.js). Both sides follow the same campaign rules (SYMMETRY RULE): perks,
// growth, head start, carried units and reinforcements work the same whether the player or the AI commands a side.
//
// Public API (team = 0 brood / 1 VERTX), for the AI agents and feature modules:
//  cmpActive()        true while a campaign battle runs. G.cmp = {pi,pnm,kind,hold,hg,src,ag,rfv,...} describes it:
//                     planet index/name, kind 'home'|'attack'|'defend', the side holding the planet and its growth,
//                     the attacker's source planet index and growth, reinforcement power per team.
//  cmpCanCall(team)   true while team has a CALL REINFORCEMENTS offer open. Offers appear every 150-300 s and stay
//                     for 30 s once the team holds 2+ conquered worlds (VERTX only after it has arrived).
//  cmpCall(team)      call them (free). Brood: a seedstone crashes near the heart and releases brood. VERTX: a free
//                     dropship of troops. Returns true when called. If the AI does not call, a fallback calls for it
//                     after a short reaction delay (DIFF aiT/aiQ); an AI that wants to decide alone sets G.rf[team].hold=1.
//  cmpRfLeft(team)    seconds left on the open offer (0 = none).   cmpRfPower(team): reinforcement strength (0 = none).
// Hooks called by shared code: cmpMatchInit(o) (newMatch), cmpOnBattleEnd(won), cmpEndContinue(won), cmpReinforceTick(dt),
//  cmpDrawHUD() (battle HUD), cmpDrawWorld(cx,cy) (world layer), cmpScreen(name,dt) (title screens), cmpAct(a,arg)
//  (buttons), cmpKey(code) (keys on title screens), cmpBack() (BACK / gamepad B), cmpSaveData()/cmpLoadData(d).
// G fields: G.cmp (battle descriptor, null outside campaigns), G.rf {0,1} reinforcement offers {t,on,w,n,hold},
//  G.rfq falling seedstones, G.rfh seedstone husks. Planet fields: nm, size, look, owner 'brood'|'vertx'|'none', growth 0-5,
//  orb (orbit ring), ang (angle), seed (map seed), base {s,b:[[type,x,y]],u:{type:n}} or null, cq (1 = conquered: counts for
//  reinforcements; the enemy's starting colonies are not conquered worlds).

const CSIDE=['BROOD','VERTX'],CCOL=['#ff5fae','#4fe3ff'],CCOL2=['#ff8fd0','#9ad7ec'];
// campaign perks: s = side, mx = max level, ai = how much the AI likes it (perk choice weight)
const CPERK={
 royal:{s:0,nm:'ROYAL LINEAGE',ds:'+1 ROYAL BROOD AT THE START',mx:3,ai:3},
 soil:{s:0,nm:'RICH SOIL',ds:'+50% STARTING BIOMASS',mx:3,ai:2},
 clutch:{s:0,nm:'BIGGER CLUTCH',ds:'+4 MAX EGGS',mx:3,ai:2},
 chitin:{s:0,nm:'THICK CHITIN',ds:'START WITH CHITIN GENE +1',mx:3,ai:2},
 shards:{s:0,nm:'SEEDSTONE SHARDS',ds:'VERTX ARRIVES 60 S LATER',mx:3,ai:1},
 roots:{s:0,nm:'DEEP ROOTS',ds:'HIVE HEART +25% HEALTH',mx:3,ai:3},
 carry:{s:0,nm:'CARRY BROOD',ds:'BRING 6 UNITS FROM THE LAST WORLD',mx:1,ai:1},
 hull:{s:1,nm:'HULL PLATING',ds:'MOTHERSHIP +20% HEALTH',mx:3,ai:3},
 aegis:{s:1,nm:'AEGIS III',ds:'+1 AEGIS SHIELD SHIP',mx:2,ai:3},
 hangar:{s:1,nm:'WARHAWK HANGAR',ds:'+2 MAX WARHAWKS',mx:3,ai:1},
 bonus:{s:1,nm:'BOARD BONUS',ds:'+150 STARTING CREDITS',mx:3,ai:2},
 funding:{s:1,nm:'LONG FUNDING',ds:'+120 S FUNDING BOOST',mx:3,ai:1},
 deploy:{s:1,nm:'RAPID DEPLOY',ds:'DROPSHIP COOLDOWN -30%',mx:2,ai:2},
 armory:{s:1,nm:'FIELD ARMORY',ds:'START WITH RIFLING +1',mx:3,ai:2},
 vets:{s:1,nm:'VETERANS',ds:'BRING 6 UNITS FROM THE LAST WORLD',mx:1,ai:1},
 bays:{s:1,nm:'DROP BAYS',ds:'+1 DROPSHIP IN THE AIR AT ONCE',mx:2,ai:2}};
const CPERKSPR={royal:'royal',soil:'i_bio',clutch:'egg',chitin:'brute',shards:'seedstone',roots:'heart',carry:'skitter',
 hull:'turret',aegis:'gunship',hangar:'warhawk',bonus:'outpost',funding:'hq',deploy:'dropship',armory:'marine',vets:'sniper',bays:'dropship'};
const CMP_NP=[[5,12],[8,20],[12,30],[12,30]],CMP_LK=['rock','ice','jungle','desert','ash','ocean'];
const CMP_PR={small:4,medium:5,big:7};
// rough fighting value of a unit (AI carry choice)
const CMP_VAL={drone:.5,skitter:1,spitter:2,brute:4,borer:3,reaver:3,lancer:4,larva:.3,marine:1,raider:1,medic:1.5,engineer:.8,flamer:2,sniper:2,arc:2,mech:6,gunship:5};
// never stored in a planet base or carried to another world (they come with every battle, or are one-offs)
const CMP_NOBASE={larva:1,queen:1,royal:1,egg:1,cocoon:1,ucocoon:1,ultra:1,dropship:1,probe:1,mother:1,aegis:1,warhawk:1};
const CMP={u:null,next:null,sel:-1,mode:'',src:-1,anim:null,carry:null,res:null,msg:'',msgT:0,pk:-1,it:0};

// ---------------- names ----------------
const CMP_ON=['K','T','V','R','S','M','N','D','Z','X','L','B','G','P','TH','KR','TR','VR','SK','DR','ST','KH'],
 CMP_VO=['A','E','I','O','U','A','E','O','AE','IA','Y'],CMP_CO=['N','R','S','X','TH','L','K','RN','SS','M'];
function cmpWord(R,n){let s='';for(let i=0;i<n;i++){let o=CMP_ON[Math.floor(R()*CMP_ON.length)];if(!i&&R()<.15)o='';
  s+=o+CMP_VO[Math.floor(R()*CMP_VO.length)];if(R()<(i===n-1?.55:.25))s+=CMP_CO[Math.floor(R()*CMP_CO.length)]}return s}
// pronounceable uppercase names: sys=1 a star system (5-9 letters), else a planet (<= 10 characters, sometimes numbered)
function cmpName(R,sys){for(let k=0;k<40;k++){let s=cmpWord(R,sys?(R()<.45?3:2):(R()<.3?3:2));
  if(/(.)\1\1/.test(s)||/YY|IY|YI|UU|II|AEA|IAI|YA$|^Y/.test(s))continue;
  if(sys){if(s.length<5||s.length>9)continue;return s}
  if(s.length<3||s.length>8)continue;const r=R();if(r<.12)s+=' '+['II','IV','VI','IX'][Math.floor(R()*4)];else if(r<.24)s+='-'+(2+Math.floor(R()*8));
  if(s.length<=10)return s}return sys?'KESSARIN':'VEKA'}

// ---------------- universe ----------------
function cmpOwnS(t){return t?'vertx':'brood'}
function cmpSideOf(p){return p.owner==='brood'?0:p.owner==='vertx'?1:-1}
function cmpCount(u,team){let n=0,c=0,g=0;for(const p of u.planets)if(cmpSideOf(p)===team){n++;if(p.cq){c++;g+=p.growth}}return{n:n,c:c,g:g}}
// reinforcement power of a team: needs 2+ conquered worlds, grows with their number and growth
function cmpRfV(u,team){const c=cmpCount(u,team);return c.c>=2?Math.round(Math.min(24,3+2*c.c+.6*c.g)*10)/10:0}
// orbit slots: rings around the star, more planets on the outer rings
function cmpLayout(n,R){const nR=clamp(Math.round(Math.sqrt(n)*1.3),2,7),w=[];let ws=0;for(let i=0;i<nR;i++){w.push(i+1.6);ws+=w[i]}
 const c=w.map(x=>Math.max(1,Math.round(n*x/ws)));let t=c.reduce((a,b)=>a+b,0);
 while(t>n){let b=0;for(let i=1;i<nR;i++)if(c[i]>c[b])b=i;c[b]--;t--}while(t<n){c[nR-1]++;t++}
 const s=[];for(let i=0;i<nR;i++){const a0=R()*TAU,sp=TAU/c[i];for(let k=0;k<c[i];k++)s.push([i,a0+k*sp+(R()-.5)*sp*.4])}return{nR:nR,s:s}}
// the AI picks a perk the way it plays: weighted by what it values, a little random; never a maxed one
function cmpAIPerk(u,team,R){R=R||Math.random;const ks=[];let s=0;
 for(const k in CPERK){const P=CPERK[k];if(P.s!==team||(u.perks[team][k]|0)>=P.mx)continue;const w=P.ai*(1+R()*.7);ks.push([k,w]);s+=w}
 if(!ks.length)return null;let r=R()*s;for(const kw of ks){r-=kw[1];if(r<=0)return kw[0]}return ks[ks.length-1][0]}
function cmpOffer(u,team){const ks=Object.keys(CPERK).filter(k=>CPERK[k].s===team&&(u.perks[team][k]|0)<CPERK[k].mx);shuffle(ks);return ks.slice(0,3)}
function cmpLog(u,s){u.log.push(s);if(u.log.length>40)u.log.shift()}
// a new universe for side (0 brood / 1 VERTX) on difficulty diff, stored in save slot 1-3
function cmpNewUniverse(side,diff,slot,seed){seed=(seed>>>0)||((Math.random()*2147483647)>>>0)||1;
 const R=mulberry32(seed),d=clamp(diff|0,0,DIFF.length-1),np=CMP_NP[d]||CMP_NP[1],n=np[0]+Math.floor(R()*(np[1]-np[0]+1)),me=side?1:0,foe=1-me;
 const used={'O-187':1},pname=()=>{for(let k=0;k<50;k++){const s=cmpName(R,0);if(!used[s]){used[s]=1;return s}}return'X-'+(100+Math.floor(R()*900))};
 const u={v:3,uni:1,id:(((Math.random()*2e9)>>>0).toString(36)+(Date.now()%1e7).toString(36)),side:me,diff:d,sys:cmpName(R,1),seed:seed,slot:slot||1,
  nR:2,planets:[],perks:{0:{},1:{}},cur:0,stats:{bat:0,won:0,lost:0,kills:0,time:0},log:[],pend:null,st:'intro',bn:0,surv:{0:[],1:[]},tut:0,at:Date.now()};
 const lay=cmpLayout(n,R);u.nR=lay.nR;const sl=lay.s;
 // O-187 sits on a middle ring; the other slots are shuffled
 const mid=Math.max(0,sl.findIndex(s=>s[0]===Math.floor(lay.nR/2)));const t0=sl[0];sl[0]=sl[mid];sl[mid]=t0;
 for(let i=sl.length-1;i>1;i--){const j=1+Math.floor(R()*i);const t=sl[i];sl[i]=sl[j];sl[j]=t}
 for(let i=0;i<n;i++){const home=i===0&&me===0;
  u.planets.push({nm:i?pname():'O-187',size:i?(R()<.35?'small':R()<.62?'medium':'big'):'big',look:CMP_LK[Math.floor(R()*CMP_LK.length)],
   owner:cmpOwnS(home?0:foe),growth:home?0:(R()<.5?0:1),orb:sl[i][0],ang:sl[i][1],seed:((R()*2147483647)>>>0)||1,base:null,cq:home?1:0})}
 if(me===0)cmpLog(u,'THE SEEDSTONE FELL ON O-187');else cmpLog(u,'THE VANGUARD ENTERED THE SYSTEM');
 // EXTREME: the enemy already conquered 3 worlds (developed), picked 3 perks, and can call reinforcements from the start
 if(DIFF[d].ext){const idx=[];for(let i=1;i<n;i++)idx.push(i);for(let i=idx.length-1;i>0;i--){const j=Math.floor(R()*(i+1));const t=idx[i];idx[i]=idx[j];idx[j]=t}
  for(const i of idx.slice(0,3)){const p=u.planets[i];p.owner=cmpOwnS(foe);p.cq=1;p.growth=2+Math.floor(R()*3)}
  const got=[];for(let k=0;k<3;k++){const pk=cmpAIPerk(u,foe,R);if(pk){u.perks[foe][pk]=(u.perks[foe][pk]|0)+1;got.push(CPERK[pk].nm)}}
  cmpLog(u,CSIDE[foe]+' HOLDS 3 CONQUERED WORLDS');if(got.length)cmpLog(u,CSIDE[foe]+' HAS '+got.join(', '))}
 return u}
// NEW GAME: create the universe in a slot, save it and show the side's intro
function cmpNewGame(side,diff,slot,tut){const u=cmpNewUniverse(side,diff,slot);u.tut=tut?1:0;CMP.u=u;CMP.sel=-1;CMP.mode='';CMP.res=null;cmpGo('intro')}
// open a universe from a parsed slot object (startLoaded): its running battle, or the screen it was left on
function cmpLoadUni(o,k){const u=uniFrom(o),n=k==='xb1'?1:k==='xb2'?2:k==='xb3'?3:0;if(n)u.slot=n;
 CMP.u=u;CMP.sel=-1;CMP.mode='';CMP.res=null;CMP.anim=null;CMP.carry=null;CMP.pk=-1;UI.conf=null;UI.toasts.length=0;
 if(o.b){deserialize(o.b);G.slot=u.slot;MODE='game';SCR='';UI.place='';UI.menu='';
  const c=slotMeta('xbC');if(!(c&&c.uni&&c.uid===u.id&&c.bn===(G.cmp&&G.cmp.bn)))checkpoint();if(k==='xbC')autosave();
  const pn=G.cmp?G.cmp.pnm:'O-187';if(G.pt)banner('THE VANGUARD RETURNS',pn+' - '+fmtT(G.t),UIC.cy);else banner('THE BROOD STIRS',pn+' - '+fmtT(G.t),UIC.ac);sfx('level');return}
 cmpGo(cmpResumeScr(u),k==='xbC');sfx('ui')}
function cmpResumeScr(u){const p=u.pend;return p&&p.perk?'perk':p&&p.inv?'invade':u.st==='lost'?'ulost':u.st==='won'?'uwon':u.st==='intro'?'intro':'sysmap'}
// switch campaign screen (title mode); saves the universe on every screen change
function cmpGo(scr,nosave){MODE='title';SCR=scr;UI.conf=null;AU.battle=0;try{PAD.fk=''}catch(e){}if(!nosave)uniSave()}
function cmpMsg(s){CMP.msg=s;CMP.msgT=NOW+4.5}

// ---------------- battle setup ----------------
function cmpActive(){return!!(G&&G.cmp&&CMP.u&&G.cmp.uid===CMP.u.id)}
// start the battle for planet pi. kind 'home'|'attack'|'defend'; src = the attacker's source planet (-1 none; it loses
// 1 growth and its growth is the attacker's starting strength); carry = unit types the player brings (CARRY/VETERANS).
function cmpStartBattle(pi,kind,src,carry){const u=CMP.u,p=u.planets[pi];let hold=cmpSideOf(p);if(hold<0)hold=1-u.side;
 const me=u.side,foe=1-me;let ag=0;if(src>=0&&u.planets[src]){const sp=u.planets[src];ag=sp.growth;sp.growth=Math.max(0,sp.growth-1)}
 const cr={0:[],1:[]};cr[me]=(carry||[]).slice(0,6);if(u.perks[foe][foe?'vets':'carry'])cr[foe]=cmpAutoCarry(u.surv[foe]||[]);
 u.bn++;u.cur=pi;u.stats.bat++;if(u.st==='intro')u.st='map';CMP.res=null;CMP.anim=null;
 CMP.next={uid:u.id,bn:u.bn,pi:pi,pnm:p.nm,kind:kind,hold:hold,hg:p.growth,src:src,ag:ag,carry:cr,base:p.base&&p.base.s===hold?p.base:null,rfv:{0:cmpRfV(u,0),1:cmpRfV(u,1)}};
 const tut=me===0&&u.tut&&u.bn===1?1:0;
 try{newMatch({side:me,diff:u.diff,seed:p.seed,size:p.size,slot:u.slot,perks:u.perks,carry:cr[me],kind:kind,foeGrowth:foe===hold?p.growth:ag,tut:tut})}finally{CMP.next=null}
 if(MODE==='game'&&!G.pre){const at=kind==='attack';banner(at?'THE SEEDSTONE LANDS':kind==='defend'?'DEFEND '+p.nm:'THE BROOD AWAKENS',p.nm+' - VERTX ARRIVES IN '+fmtT(G.vxT),UIC.ac)}}
// newMatch hook (after both starting forces exist, before the head start begins): campaign battle setup
function cmpMatchInit(o){const N=CMP.next;G.cmp=null;G.rf=null;G.rfq=[];G.rfh=[];if(!N||!CMP.u||N.uid!==CMP.u.id)return;
 // key Y calls reinforcements (added at runtime so the key maps stay with their owners; a key already taken wins)
 if(!BKEYS.KeyY)BKEYS.KeyY='rfcall';if(!HKEYS.KeyY)HKEYS.KeyY='rfcall';
 const c=G.cmp={uid:N.uid,bn:N.bn,pi:N.pi,pnm:N.pnm,kind:N.kind,hold:N.hold,hg:N.hg,src:N.src,ag:N.ag,rfv:N.rfv,arr:null};
 G.rf={0:{t:rr(150,300),on:0,w:0,n:0,hold:0},1:{t:rr(150,300),on:0,w:0,n:0,hold:0}};
 // head start: the side holding the planet gets 60 s per growth level (brood holds: VERTX arrives later; VERTX holds: sooner)
 G.vxT=Math.max(120,HEADSTART+60*(G.perks[0].shards|0)+(N.hold===0?60:-60)*N.hg);
 // the holder's base: what it left here, or (a world it never fought on) a base grown from the growth level
 if(N.base)cmpRestore(N.hold,N.base);else cmpGrowBase(N.hold,N.hg);
 // growth extras for the holder, starting strength for the attacker (from its source planet's growth)
 const arr=[];
 if(N.hold===0){G.bio+=30*N.hg;G.h.cr+=80*N.ag;for(let i=0;i<N.ag;i++)arr.push('marine')}
 else{G.h.cr+=60*N.hg;G.bio+=40*N.ag;cmpSpawnNear(0,Array(N.ag).fill('skitter'))}
 // carried units: brood ones wake beside the hive, VERTX veterans ride the first drop
 const cr=N.carry||{};cmpSpawnNear(0,cr[0]||[]);for(const t of cr[1]||[])if(DEF[t])arr.push(t);if(arr.length)c.arr=arr;
 creepMark(0,0,WW,WH);creepFlush();rebuildBlockS();G.sup=supUsed();
 typeof frontMatchInit==='function'&&frontMatchInit(N)}
// a free spot near x,y (r0..r1 px away) that is not in a rock or a pool
function cmpNearSpot(x,y,r0,r1){for(let k=0;k<24;k++){const a=Math.random()*TAU,d=rr(r0,r1),px=clamp(x+Math.cos(a)*d,8,WW-8),py=clamp(y+Math.sin(a)*d*.8,8,WH-8);
  if(inPool(px,py))continue;let ok=true;for(const q of MAP.rocks)if(dd(px,py,q.x,q.y)<(q.r+4)*(q.r+4)){ok=false;break}if(ok)return[px,py]}return[clamp(x,8,WW-8),clamp(y+r0,8,WH-8)]}
function cmpUnitInit(e){e.gx=e.tx=e.x;e.gy=e.ty=e.y;e.ord='idle';e.ptx=NaN;if(e.type==='drone'){e.st='gather';e.node=nearestNode(e.x,e.y)}}
function cmpUnitSpot(team){if(team===0){const h=G.heart&&!G.heart.dead?G.heart:G.queen;return cmpNearSpot(h?h.x:MAP.hx,(h?h.y:MAP.hy)+6,14,46)}
 const hq=vxHQ();if(hq)return cmpNearSpot(hq.x,hq.y+hq.r+6,8,30);const lz=vxFarLZ();return cmpNearSpot(lz.x,lz.y,4,26)}
function cmpSpawnNear(team,list){for(const t of list){if(!DEF[t]||DEF[t].t!==team)continue;const p=cmpUnitSpot(team);cmpUnitInit(spawn(t,p[0],p[1]))}}
// can a building of type stand at x,y (bounds, rocks, pools, fungus, other buildings; creep is not required here)
function cmpSpotOk(type,x,y){const d=DEF[type],r=d.r;if(x<r+4||y<r+4||x>WW-r-4||y>WH-r-4||inPool(x,y))return false;
 for(const k of MAP.rocks)if(dd(x,y,k.x,k.y)<(k.r+r+2)*(k.r+r+2))return false;
 for(const n of G.fungus)if(dd(x,y,n.x,n.y)<(r+8)*(r+8))return false;
 for(const e of ENTS){if(e.dead||!e.d.bld||e.sp)continue;const m=d.wall&&e.d.wall?3:e.r+r+3;if(dd(x,y,e.x,e.y)<m*m)return false}return true}
function cmpVxOk(type,x,y){if(onCreep(x,y))return false;const m=type==='hq'?200:130;return dd(x,y,MAP.hx,MAP.hy)>=m*m}
function cmpRingSpot(type,x,y,r0,r1,team){for(let k=0;k<50;k++){const a=Math.random()*TAU,d=rr(r0,r1),px=Math.round(x+Math.cos(a)*d),py=Math.round(y+Math.sin(a)*d*.85);
  if(cmpSpotOk(type,px,py)&&(team!==1||cmpVxOk(type,px,py)))return[px,py]}return null}
// a finished building of the holder (no cost, no build time)
function cmpPlace(type,x,y){const d=DEF[type],b=spawn(type,x,y);b.prog=1;if(d.t===0)b.cr=d.creep||0;else if(type==='outpost')b.heal=1;G.blkDirty=1;return b}
// restore a base snapshot {s,b:[[type,x,y]],u:{type:n}} for team
function cmpRestore(team,base){if(!base)return;
 for(const it of base.b||[]){const t=it[0],d=DEF[t],x=it[1],y=it[2];if(!d||!d.bld||d.t!==team||t==='heart')continue;
  if(d.max&&countType(t,team)>=d.max)continue;if(team===1&&!cmpVxOk(t,x,y))continue;if(!cmpSpotOk(t,x,y))continue;cmpPlace(t,x,y)}
 if(team===0){creepMark(0,0,WW,WH);creepFlush()}else vxHQ();
 cmpRestoreUnits(team,base.u||{})}
// units come back round-robin (so a capped restore keeps the army mix) while there is supply / troop room
function cmpRestoreUnits(team,U){const types=Object.keys(U).filter(t=>DEF[t]&&DEF[t].t===team&&!DEF[t].bld&&!CMP_NOBASE[t]),left={};let n=0,more=true;
 for(const t of types)left[t]=Math.min(60,U[t]|0);
 while(more&&n<60){more=false;for(const t of types){if(left[t]<=0)continue;const s=team?(HLOAD[t]||1):(DEF[t].sup||0);
   if(team===0?supUsed()+s>supCap():hPop()+s>hCap()){left[t]=0;continue}
   left[t]--;more=true;n++;const p=cmpUnitSpot(team);cmpUnitInit(spawn(t,p[0],p[1]))}}}
// a world the holder never fought on grows a base from its growth level (same rule for both sides)
function cmpGrowBase(team,g){g=clamp(g|0,0,5);if(!g)return;const U={};
 if(team===0){const h=G.heart;if(!h)return;for(const t of['sac','tower','pool','sac','tower','tower','sac','tower'].slice(0,[0,1,2,4,6,8][g])){const sp=cmpRingSpot(t,h.x,h.y,18,50,0);if(sp)cmpPlace(t,sp[0],sp[1])}
  creepMark(0,0,WW,WH);creepFlush();U.drone=g;U.skitter=2*g;U.spitter=Math.max(0,g-1);U.brute=Math.max(0,g-3)}
 else{const lzs=EDGES.map(k=>MAP.lz[k]).sort((a,b)=>dd(b.x,b.y,MAP.hx,MAP.hy)-dd(a.x,a.y,MAP.hx,MAP.hy));
  const cp=z=>{const dx=WW/2-z.x,dy=WH/2-z.y,dl=Math.hypot(dx,dy)||1,sp=cmpRingSpot('hq',z.x+dx/dl*46,z.y+dy/dl*46,0,70,1);return sp?cmpPlace('hq',sp[0],sp[1]):null};
  const near=(c,t,k,r0,r1)=>{for(let i=0;i<k;i++){const sp=cmpRingSpot(t,c.x,c.y,r0,r1,1);if(sp)cmpPlace(t,sp[0],sp[1])}};
  const c1=cp(lzs[0]);if(c1){if(g>=2)near(c1,'turret',2,22,40);if(g>=3)near(c1,'outpost',1,34,58);if(g>=4){near(c1,'turret',2,22,46);near(c1,'pylon',1,20,40)}}
  if(g>=5){const c2=cp(lzs[1]);if(c2)near(c2,'turret',2,22,40)}
  vxHQ();U.marine=2*g;U.engineer=1;if(g>=2)U.medic=1;if(g>=3)U.flamer=1;if(g>=4)U.sniper=1;if(g>=5)U.mech=1}
 cmpRestoreUnits(team,U)}
// compact base snapshot of team: finished buildings [type,x,y] + unit counts
function cmpSnapBase(team){const b=[],u={};for(const e of ENTS){if(e.dead||e.gone||e.t!==team||e.sp)continue;
  if(e.d.bld){if(e.type!=='heart'&&e.prog>=1&&b.length<80)b.push([e.type,Math.round(e.x),Math.round(e.y)]);continue}
  if(CMP_NOBASE[e.type])continue;u[e.type]=(u[e.type]|0)+1}return{s:team,b:b,u:u}}
function cmpSurv(team){const r=[];for(const e of ENTS)if(!e.dead&&!e.gone&&e.t===team&&!e.sp&&!e.d.bld&&!CMP_NOBASE[e.type]&&e.type!=='larva'&&r.length<200)r.push(e.type);return r}
function cmpAutoCarry(list){return list.slice().sort((a,b)=>(CMP_VAL[b]||1)-(CMP_VAL[a]||1)).slice(0,6)}

// ---------------- reinforcements ----------------
function cmpCanCall(team){return!!(G&&G.cmp&&G.rf&&!G.over&&G.rf[team]&&G.rf[team].on>0)}
function cmpRfLeft(team){return cmpCanCall(team)?G.rf[team].on:0}
function cmpRfPower(team){return G&&G.cmp&&G.cmp.rfv?(G.cmp.rfv[team]||0):0}
// the units of a call: worth v (brood: supply, VERTX: rough value), trimmed so the side ends at most 50% over its
// supply / troop limit, or half the call over its current army (never fewer than 2): free units, but no flood that
// blocks production for minutes
function cmpRfUnits(team,v){const out=[],mix=team?[['mech',6,.12],['sniper',2,.14],['flamer',2,.2],['medic',1.5,.12],['marine',1,1]]:[['brute',3,.18],['borer',2,.1],['spitter',2,.32],['skitter',1,1]];
 let b=v;while(b>=1&&out.length<18){let k=mix[mix.length-1];for(const m of mix)if(m[1]<=b&&Math.random()<m[2]){k=m;break}out.push(k[0]);b-=k[1]}
 const sz=t=>team?(HLOAD[t]||1):(DEF[t].sup||1),used=team?hPop():supUsed(),lim=Math.max(used+Math.max(4,v*.5),(team?hCap():supCap())*1.5),r=[];let s=used;
 for(const t of out){if(s+sz(t)>lim&&r.length>=2)continue;r.push(t);s+=sz(t)}return r}
function cmpVxLZ(){const hq=vxHQ();if(hq)return{x:hq.x,y:hq.y+hq.r+14};if(G.h.lz)return G.h.lz;return vxFarLZ()}
function cmpCall(team){if(!cmpCanCall(team))return false;const r=G.rf[team];r.on=0;r.t=rr(150,300);r.n=(r.n|0)+1;
 const list=cmpRfUnits(team,cmpRfPower(team)),mine=team===G.pt&&!G.bot;
 if(team===0){const h=G.heart&&!G.heart.dead?G.heart:G.queen,sp=cmpNearSpot(h?h.x:MAP.hx,h?h.y:MAP.hy,28,54),s={t:2.6,x:Math.round(sp[0]),y:Math.round(sp[1]),a:(Math.random()<.5?-1:1)*rr(.3,.65),u:list};
  if(G.pre)cmpImpact(s);else{G.rfq.push(s);if(!mine)ping(s.x,s.y)}}
 else{const lz=cmpVxLZ();vxDrop(list,lz.x,lz.y)}
 if(mine){toast(team?'REINFORCEMENTS INBOUND: '+list.length+' TROOPS':'A SEEDSTONE FALLS: '+list.length+' BROOD',UIC.ac);sfx('level')}
 else{warnP(team?'VERTX CALLED REINFORCEMENTS':'THE HIVE CALLED A SEEDSTONE',UIC.wa);sfx('warn')}
 return true}
// a falling seedstone hits the ground: crater, debris, and the brood inside crawls out
function cmpImpact(s){const x=s.x,y=s.y;
 if(!G.pre){fxBoom(x,y,8);fxRing(x,y,2,28,.6,'#ffc23d');decal(x,y,2,true);shake(5);sfx('boom',x,y);
  for(let i=0;i<16;i++)part(x,y-2,rr(-45,45),rr(-55,-10),rr(.4,.9),pick(['#5a4c50','#7e6e6a','#a33a10','#ff7a1a','#ffc23d']),Math.random()<.4?2:1,0,90)}
 for(const t of s.u){if(!DEF[t])continue;const e=spawn(t,clamp(x+rr(-12,12),6,WW-6),clamp(y+rr(-6,12),6,WH-6));cmpUnitInit(e);if(!G.pre)fxHatch(e.x,e.y)}
 G.rfh.push({x:x,y:y,t:24});G.sup=supUsed()}
// every battle tick (both sides): the VERTX arrival extras, falling seedstones, reinforcement offers (+ the AI fallback)
function cmpReinforceTick(dt){const c=G.cmp;if(!c||!G.rf)return;
 if(c.arr&&G.vxOn){const a=c.arr;c.arr=null;if(a.length){const lz=G.h.lz||vxFarLZ();vxDrop(a,lz.x,lz.y)}}
 for(let i=G.rfq.length-1;i>=0;i--){const s=G.rfq[i];s.t-=dt;if(s.t<=0){G.rfq.splice(i,1);cmpImpact(s)}}
 for(let i=G.rfh.length-1;i>=0;i--){G.rfh[i].t-=dt;if(G.rfh[i].t<=0)G.rfh.splice(i,1)}
 for(let tm=0;tm<2;tm++){const r=G.rf[tm];if(!r||!(c.rfv&&c.rfv[tm]))continue;if(tm===1&&!G.vxOn)continue;
  const ai=tm!==G.pt||G.bot;
  if(r.on>0){r.on-=dt;if(r.on<=0){r.on=0;r.t=rr(150,300);if(!ai)toast('REINFORCEMENTS MISSED',UIC.dim)}
   else if(ai&&!r.hold){r.w-=dt;if(r.w<=0)cmpCall(tm)}}
  else{r.t-=dt;if(r.t<=0){r.on=30;const D=DIFF[G.diff];r.w=D.aiT*6+rr(1,10)*(1.4-D.aiQ);if(!ai){toast('REINFORCEMENTS READY: 30 S',UIC.ac);sfx('level')}}}}}
// the CALL REINFORCEMENTS button (player side only; drawn over the battle view)
function cmpDrawHUD(){if(!G||!G.cmp||!G.rf||SCR||G.over)return;const r=G.rf[G.pt];if(!r||!(r.on>0))return;
 const bh=L.btnH+4,bw=Math.min(124,L.viewR-SAFE.l-16),x=(((L.viewR+SAFE.l)-bw)>>1),y=(L.land?H-SAFE.b-14:L.viewB-5)-bh,bl=((NOW*3)|0)%2;
 button(x,y,bw,bh,'CALL REINFORCEMENTS','rfcall',0,32|(bl?4:0),'FREE - '+Math.ceil(r.on)+' S - '+(G.pt?'DROPSHIP':'SEEDSTONE'),bl?'#fff1cc':'#d4ff9a',1-r.on/30)}
// falling seedstones (heat trail) and the husks they leave, in world space
function cmpDrawWorld(cx,cy){if(!G||!G.rfq||!G.rfh)return;
 for(const h of G.rfh){const x=h.x-cx,y=h.y-cy;if(x<VX0-30||x>VX1+30||y<VY0-30||y>VY1+30)continue;ctx.globalAlpha=Math.min(1,h.t/4)*.95;artSeedstone(ctx,x,y-5,1,0,h.t>20?(h.t-20)/4*.5:0,Math.PI/2)}ctx.globalAlpha=1;
 for(const s of G.rfq){const f=clamp(1-s.t/2.6,0,1),hgt=(1-f)*(1-f*.25)*120,dx=Math.sin(s.a)*hgt*.9,x=s.x-cx-dx,y=s.y-cy-hgt-4;
  ctx.globalAlpha=.25+.5*f;dImg(ellSpr(Math.round(3+f*6),Math.round(1+f*3),'#000000',false,.5),rnd(s.x-cx-3-f*6),rnd(s.y-cy-1-f*3));ctx.globalAlpha=1;
  ctx.fillStyle='#ff7a1a';if(f>.5){ctx.globalAlpha=(f-.5)*1.2;circDraw(s.x-cx,s.y-cy,Math.round(4+(1-f)*16),.55);ctx.globalAlpha=1}
  artSeedstone(ctx,x,y,1,NOW,.35+.65*f,Math.atan2(1,Math.sin(s.a)*.9))}}

// ---------------- battle end ----------------
// cmpOnBattleEnd(won): won=1 if the PLAYER won. The winner holds the planet; its base and both sides' survivors are kept.
function cmpOnBattleEnd(won){if(!cmpActive())return;const u=CMP.u,c=G.cmp,p=u.planets[c.pi];if(!p)return;const me=u.side,W=won?me:1-me;
 p.base=cmpSnapBase(W);u.surv={0:cmpSurv(0),1:cmpSurv(1)};
 const chg=cmpSideOf(p)!==W;
 // a planet changed hands: it starts over for its new owner, and every owned world (both sides) grows +1
 if(chg){p.owner=cmpOwnS(W);p.cq=1;p.growth=0;for(const q of u.planets)if(cmpSideOf(q)>=0)q.growth=Math.min(5,q.growth+1)}
 u.stats.kills+=G.stats.kills|0;u.stats.time+=G.stats.time||0;if(won)u.stats.won++;else u.stats.lost++;
 let pk=null;if(W!==me){pk=cmpAIPerk(u,W);if(pk)u.perks[W][pk]=(u.perks[W][pk]|0)+1}
 const own=cmpCount(u,me).n,foe=cmpCount(u,1-me).n;u.st=own===0?'lost':foe===0?'won':'map';
 u.pend=null;if(W===me&&u.st==='map'){const of=cmpOffer(u,me);if(of.length)u.pend={perk:of}}
 cmpLog(u,won?(chg?'TOOK '+p.nm:'HELD '+p.nm):(chg?CSIDE[W]+' TOOK '+p.nm:'FAILED TO TAKE '+p.nm)+(pk?' (+'+CPERK[pk].nm+')':''));
 CMP.res={won:won?1:0,pnm:p.nm,chg:chg?1:0,pk:pk,st:u.st,W:W};CMP.sel=c.pi;CMP.mode='';
 uniSave()}
// the CONTINUE button of the battle end screen
function cmpEndContinue(won){if(!cmpActive()){MODE='title';SCR='main';AU.battle=0;return}const u=CMP.u;
 if(CMP.res&&!CMP.res.won)cmpMsg(CMP.res.pk?CSIDE[CMP.res.W]+' GAINED '+CPERK[CMP.res.pk].nm:'');
 cmpGo(cmpResumeScr(u))}
// battle saves keep the campaign battle in G.cmp (saved with G), so nothing extra is needed here
function cmpSaveData(){return null}
function cmpLoadData(d){}
// end-screen lines for a campaign battle: [lines], color
function cmpEndLines(won){const R=CMP.res;if(!R||!cmpActive())return null;const u=CMP.u,me=u.side,l=[];
 if(won)l.push(R.chg?R.pnm+' IS NOW A '+CSIDE[me]+' WORLD':R.pnm+' HOLDS');else l.push(R.chg?R.pnm+' FALLS TO '+CSIDE[1-me]:'THE ATTACK ON '+R.pnm+' FAILED');
 if(R.pk)l.push(CSIDE[1-me]+' GAINS '+CPERK[R.pk].nm);
 if(R.st==='lost')l.push(me?'NO WORLDS LEFT. THE BOARD FIRES YOU':'NO WORLDS LEFT. THE BROOD IS GONE');else if(R.st==='won')l.push('THE WHOLE SYSTEM IS YOURS');
 return l}
// the end screen story line for this planet (the skirmish text names O-187 and assumes the brood holds it)
function cmpEndText(t,won){const R=CMP.res,me=CMP.u.side,pn=R.pnm;t=t.replace('O-187',pn);
 if(!won&&me===0&&!R.chg)t='THE HEART AND THE QUEEN ARE DEAD. PURGE CHARGES BURN THE ROOTMAT. '+pn+' STAYS IN VERTX HANDS.';
 if(!won&&me===1&&R.chg)t='THE MOTHERSHIP BURNS UP IN THE SKY OF '+pn+'. THE BROOD TAKES THE WORLD.';
 if(won&&me===0&&!R.chg)t='THE VANGUARD BREAKS APART IN ORBIT AND THE CONSORTIUM FLEES. '+pn+' STAYS A BROOD WORLD. ALL HAIL THE QUEEN.';
 return t}
function cmpEndSub(){const R=CMP.res;if(!R)return'';return R.st==='lost'?'THE UNIVERSE IS LOST':R.st==='won'?'SYSTEM CONQUERED':CMP.u.pend&&CMP.u.pend.perk?'CHOOSE AN UPGRADE':'TO THE SYSTEM MAP'}
function cmpRetryOk(){if(!cmpActive())return true;const m=slotMeta('xbC');return!!(m&&m.uni&&m.uid===CMP.u.id&&m.bn===G.cmp.bn)}

// ---------------- system map geometry ----------------
function cmpGeo(full){const u=CMP.u,g={};
 if(L.land){const rw=clamp(Math.floor(W*.34),150,200);g.land=1;g.x0=SAFE.l;g.x1=full?W-SAFE.r:W-rw-SAFE.r-6;g.y0=L.top+22;g.y1=H-SAFE.b-(full?12:2);g.rx0=g.x1+4;g.rw=rw}
 else{g.land=0;g.by=H-SAFE.b-bH()*2-12;g.py=g.by-52;g.x0=SAFE.l;g.x1=W-SAFE.r;g.y0=L.top+24;g.y1=full?H-SAFE.b-14:g.py-4}
 // the orbits fill the box: flattened on wide screens, tall on portrait phones
 const Rx=(g.x1-g.x0)/2-10,Ry=(g.y1-g.y0)/2-10,tilt=clamp(Ry/Math.max(1,Rx),.55,1.5);g.cx=(g.x0+g.x1)/2;g.cy=(g.y0+g.y1)/2;
 g.rx=Math.min(Rx,Ry/tilt);g.ry=g.rx*tilt;g.nR=u.nR||5;const n=u.planets.length;g.sc=clamp(Math.min(g.rx,g.ry)/70,.8,1.7)*(n>20?.72:n>12?.86:1);return g}
function cmpRing(g,i){const s=.24+.76*(i+1)/g.nR;return[g.rx*s,g.ry*s]}
function cmpPPos(g,p,t){const r=cmpRing(g,p.orb),a=p.ang+t*.04/(1+p.orb*.5);return[g.cx+Math.cos(a)*r[0],g.cy+Math.sin(a)*r[1],Math.max(3,Math.round((CMP_PR[p.size]||5)*g.sc))]}
function cmpBg(){artSpaceBg(ctx,0,0,W,H,NOW*.8)}
function cmpSun(x,y,r){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.35+.08*Math.sin(NOW*2);ctx.drawImage(glowSpr(r*3,'#ffc23d'),Math.round(x-r*3),Math.round(y-r*3));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 const d=artDisc(r,'#ff7a1a');ctx.drawImage(d,Math.round(x-r),Math.round(y-r));const d2=artDisc(Math.max(1,r-1),'#ffc23d');ctx.drawImage(d2,Math.round(x-r+1),Math.round(y-r+1));
 const d3=artDisc(Math.max(1,r-3),'#fff1cc');ctx.drawImage(d3,Math.round(x-r+2),Math.round(y-r+2))}
function cmpCirc(x,y,r,col,sq){ctx.fillStyle=col;const n=Math.max(12,Math.round(r*6));for(let i=0;i<n;i++){const a=i/n*TAU;ctx.fillRect(Math.round(x+Math.cos(a)*r),Math.round(y+Math.sin(a)*r*(sq||1)),1,1)}}
function cmpPips(x,y,n,col){if(n<=0)return;const x0=Math.round(x-(n*3-1)/2);for(let i=0;i<n;i++){ctx.fillStyle=UIC.sh;ctx.fillRect(x0+i*3-1,y-1,4,4);ctx.fillStyle=col;ctx.fillRect(x0+i*3,y,2,2)}}
// the orbit diagram. o: {btn: register planet tap targets, hi: function(i)->highlight colour or '', dim: function(i)->bool,
// lbl: function(i)->bool (show name)}. Returns the planet screen positions [{i,x,y,r}]
function cmpDrawSys(g,o){o=o||{};const u=CMP.u,t=NOW;
 for(let i=0;i<g.nR;i++){const r=cmpRing(g,i),n=Math.max(24,Math.round((r[0]+r[1])*1.6));ctx.fillStyle='#9a88e0';for(let k=0;k<n;k+=2){const a=k/n*TAU;ctx.globalAlpha=.5+.25*Math.sin(a);ctx.fillRect(Math.round(g.cx+Math.cos(a)*r[0]),Math.round(g.cy+Math.sin(a)*r[1]),1,1)}}ctx.globalAlpha=1;
 const ps=u.planets.map((p,i)=>{const q=cmpPPos(g,p,t);return{i:i,p:p,x:q[0],y:q[1],r:q[2]}});ps.sort((a,b)=>a.y-b.y);let sun=0;
 for(const s of ps){if(!sun&&s.y>g.cy){sun=1;cmpSun(g.cx,g.cy,Math.round(5*g.sc+1))}const p=s.p,x=Math.round(s.x),y=Math.round(s.y),r=s.r,sd=cmpSideOf(p),dim=o.dim&&o.dim(s.i);
  if(dim)ctx.globalAlpha=.4;artDrawPlanet(ctx,x,y,r,p.look,p.seed,p.owner,t);
  cmpPips(x,y+r+3,p.growth,sd>=0?CCOL[sd]:UIC.dim);ctx.globalAlpha=1;
  const hc=o.hi?o.hi(s.i):'';if(hc)cmpCirc(x,y,r+3+(((NOW*3)|0)%2),hc,1);
  if(o.lbl&&o.lbl(s.i))txt(p.nm,x,y-r-8,sd>=0?CCOL2[sd]:UIC.tx,1,1,UIC.sh);
  if(o.btn){const h=Math.max(7,r+4);button(x-h,y-h,h*2,h*2+3,'','cmpsel',s.i,256)}}
 if(!sun)cmpSun(g.cx,g.cy,Math.round(5*g.sc+1));return ps}
function cmpSysHdr(g){const u=CMP.u,cx=g.land?Math.round((g.x0+g.x1)/2):W>>1,nm=u.sys+' SYSTEM',sc=tw(nm,2)<=(g.x1-g.x0)-8?2:1,y=L.top+3;
 txt(nm,cx,y,UIC.wa,sc,1,UIC.sh);const c=cmpCount(u,u.side);txt(CSIDE[u.side]+' - '+c.n+'/'+u.planets.length+' WORLDS - '+DIFF[u.diff].nm,cx,y+(sc===2?13:8),u.side?'#4fe3ff':'#ff8fd0',1,1,UIC.sh)}
function cmpOwnTxt(u,p){const s=cmpSideOf(p);if(s<0)return['UNCLAIMED WORLD',UIC.dim];if(s===u.side)return['YOUR WORLD',CCOL2[s]];return[p.cq?CSIDE[s]+' STRONGHOLD':s?'VERTX COLONY':'INFESTED WORLD',CCOL2[s]]}
function cmpBaseTxt(u,p){const b=p.base;if(!b||b.s!==cmpSideOf(p))return p.growth?'BASE GROWN FROM GROWTH '+p.growth:'NO BASE YET';let n=0;for(const k in b.u)n+=b.u[k];return(b.s===u.side?'YOUR BASE: ':'BASE: ')+b.b.length+' BUILDINGS '+n+' UNITS'}
function cmpPlanetPanel(x,y,w,h,p,hint,hc){const u=CMP.u,sd=cmpSideOf(p),ot=cmpOwnTxt(u,p);panel(x,y,w,h,'rgba(16,8,28,.88)',sd>=0?(sd===u.side?CCOL[sd]:UIC.bd2):UIC.bd);
 txt(p.nm,x+5,y+4,sd>=0?CCOL2[sd]:UIC.tx,1,0);const sz=p.size.toUpperCase()+' '+p.look.toUpperCase();txt(sz,x+w-5,y+4,UIC.dim,1,2);
 txt(ot[0],x+5,y+12,ot[1]);const gx=x+w-5-24;txt('GROW',gx-tw('GROW')-3,y+12,UIC.dim);for(let i=0;i<5;i++){ctx.fillStyle=i<p.growth?(sd>=0?CCOL[sd]:UIC.dim):'#2a2040';ctx.fillRect(gx+i*5,y+12,4,4)}
 txt(cmpBaseTxt(u,p),x+5,y+20,UIC.dim);if(hint){const l=wrap(hint,w-10);l.slice(0,Math.max(1,Math.floor((h-30)/7))).forEach((s,i)=>txt(s,x+5,y+29+i*7,hc||UIC.tx))}}
function cmpOwnList(u){const r=[];u.planets.forEach((p,i)=>{if(cmpSideOf(p)===u.side)r.push(i)});return r}

// ---------------- screens ----------------
const CMPSCR={intro:cmpScrIntro,sysmap:cmpScrMap,perk:cmpScrPerk,carry:cmpScrCarry,upg:cmpScrUpg,launch:cmpScrLaunch,invade:cmpScrInvade,ulost:cmpScrEnd,uwon:cmpScrEnd};
function cmpScreen(name,dt){if(!CMP.u){SCR='main';return}const f=CMPSCR[name];if(f)f(dt);if(name==='sysmap'||name==='launch')UI.mY=0}
// height of a cmpTxtBlock without drawing it
function cmpTxtH(lines,w){let n=0;for(const s of lines)n+=wrap(s[0],w).length+.6;return Math.round(n*7)}
function cmpTxtBlock(lines,x,y,w,col,al){let n=0;for(const s of lines){const l=wrap(s[0],w);l.forEach((q,i)=>txt(q,al===1?x+(w>>1):x,y+(n+i)*7,s[1]||col,1,al||0));n+=l.length+.6}return y+Math.round(n*7)}
// intro: the seedstone (brood) or the VERTX briefing (artVertxLogo), then the first battle on O-187
function cmpScrIntro(dt){const u=CMP.u,me=u.side,p0=u.planets[0],n=u.planets.length;cmpBg();
 const by=H-SAFE.b-bH()-10,land=L.land,cw=land?Math.min(Math.floor((W-SAFE.l-SAFE.r)*.5)-16,250):mW(),ax=land?SAFE.l+Math.round((W-SAFE.l-SAFE.r)*.26):W>>1,tx=land?(W>>1)+6:mX();
 const ext=DIFF[u.diff].ext?[[(me?'THE BROOD':'VERTX')+' HAS ALREADY CONQUERED 3 WORLDS. YOU ARE NEXT.',UIC.dn]]:[];
 const T=me?[['THE BOARD GAVE YOU ONE MOTHERSHIP, THE VANGUARD, AND A LARGE BUDGET. YOUR ORDERS: TAKE THE '+u.sys+' SYSTEM AND READY ITS '+n+' WORLDS FOR THE COLONY SHIPS.','#c9f8ff'],
   ['EVERY WORLD IS INFESTED BY THE BROOD. HOLD GROUND WITH ARMED TROOPS, BURN OUT THE ROOTMAT, KILL THE HIVE HEART AND THE QUEEN.',UIC.tx],
   ['FIRST TARGET: O-187. WIN: REWARDS. FAIL: YOU ARE FIRED.',UIC.wa]].concat(ext)
  :[['A LIVING ROCK, HURLED INTO SPACE BY A DYING HIVE. INSIDE SLEEPS A YOUNG QUEEN WITH TWO ROYAL BROOD GUARDIANS.','#ffd0e8'],
   ['IT FALLS ON O-187 IN THE '+u.sys+' SYSTEM. '+(n-1)+' MORE WORLDS CIRCLE THE STAR, HELD BY VERTX, A MINING MEGACORP.',UIC.tx],
   ['GROW IN SILENCE. WHEN VERTX FINDS THE HIVE, SHOOT DOWN ITS MOTHERSHIP. THEN TAKE THEIR WORLDS ONE BY ONE.',UIC.wa]].concat(ext);
 const th=cmpTxtH(T,cw),top=L.top+6,avail=by-top-8;
 // art: the VERTX logo + the mothership crossing, or the seedstone falling onto O-187
 const pr=land?clamp(Math.round(Math.min(W*.11,(H-60)*.2)),16,40):clamp(Math.round(Math.min(W*.19,(avail-th-60)*.3)),14,40);
 const artH=me?(W>=300?3:2)*12+16+(SPR.mother?SPR.mother.h+8:0):pr*2+36,tot=land?Math.max(artH,th+18):artH+th+6;let y=top+Math.max(0,Math.round((avail-tot)/2.4));
 let ay=land?top+Math.max(0,Math.round((avail-artH)/2.4)):y;
 if(me){const lg=artVertxLogo(ctx,ax,ay,W>=300?3:2,1);ay+=lg.h+4;txt('BRIEFING FOR THE COMMANDER',ax,ay,'#9ad7ec',1,1,UIC.sh);ay+=12;
  // the mothership drifts in orbit above O-187's horizon
  const ms=SPR.mother;if(ms){const mx=Math.round(ax-ms.w/2+Math.sin(NOW*.3)*Math.min(12,W*.04)),my=Math.round(ay+2+Math.sin(NOW*.8)*1.5),hr=Math.round(Math.min(W*.5,160));
   const hy=Math.round(ay+ms.h-6);ctx.save();ctx.beginPath();ctx.rect(0,hy,W,20);ctx.clip();artDrawPlanet(ctx,ax,hy+hr,hr,p0.look,p0.seed,'brood',NOW*.2);ctx.restore();
   ctx.drawImage(ms.f[((NOW*3)|0)%ms.f.length],mx,my);ay=hy+24}}
 else{const py=ay+pr+20,ph=(NOW*.36)%1,sx=ax-pr*2.4,sy=ay-4,tx2=ax-pr*.45,ty=py-pr*.82,f=Math.min(1,ph/.72);
  artDrawPlanet(ctx,ax,py,pr,p0.look,p0.seed,'none',NOW);
  if(ph<.72)artSeedstone(ctx,sx+(tx2-sx)*f*f,sy+(ty-sy)*f*f,1,NOW,.3+.7*f,Math.atan2(ty-sy,tx2-sx));
  else{const k=(ph-.72)/.28;ctx.globalAlpha=1-k;cmpCirc(tx2,ty,2+k*pr*.8,'#ffc23d',.6);if(k<.3){ctx.fillStyle='#fff1cc';ctx.fillRect(Math.round(tx2)-1,Math.round(ty)-1,3,3)}ctx.globalAlpha=1}
  txt('O-187',ax,py+pr+5,UIC.dim,1,1,UIC.sh);ay=py+pr+16}
 if(land){y=top+Math.max(0,Math.round((avail-th-16)/2.4));txt(me?'THE MISSION':'THE SEEDSTONE',tx+(cw>>1),y,me?'#4fe3ff':'#ff8fd0',tw(me?'THE MISSION':'THE SEEDSTONE',2)<=cw?2:1,1,UIC.sh);y+=16}
 else{if(!me){txt('THE SEEDSTONE',W>>1,y-2,'#ff8fd0',tw('THE SEEDSTONE',2)<=W-8?2:1,1,UIC.sh);}y=ay+(me?0:2)}
 cmpTxtBlock(T,tx,y,cw,UIC.tx,land?0:1);
 const bx=land?tx:mX(),bw=land?cw:mW();button(bx,by,bw,bH(),me?'JUMP TO O-187':'AWAKEN','cmpgo',0,32,me?'THE VANGUARD JUMPS IN':'THE BATTLE FOR O-187','#d4ff9a')}
function cmpScrMap(dt){const u=CMP.u;if(u.pend||u.st!=='map'){SCR=cmpResumeScr(u);return}cmpBg();const g=cmpGeo(),own=cmpOwnList(u),n=u.planets.length;
 if(!(CMP.sel>=0&&CMP.sel<n))CMP.sel=clamp(u.cur|0,0,n-1);const src=CMP.mode==='src';if(src&&own.indexOf(CMP.src)<0)CMP.src=own[0];
 const sel=CMP.sel,P=u.planets[sel],mine=cmpSideOf(P)===u.side,bl=((NOW*3)|0)%2;
 cmpSysHdr(g);
 cmpDrawSys(g,{btn:1,hi:i=>i===sel?(bl?'#fff1cc':UIC.wa):src&&i===CMP.src?(bl?'#7cff4f':'#d4ff9a'):'',dim:i=>src&&i!==sel&&cmpSideOf(u.planets[i])!==u.side,lbl:i=>i===sel||(src&&i===CMP.src)||n<=6||(own.length<=4&&cmpSideOf(u.planets[i])===u.side)});
 // the launch line from the chosen source to the target
 if(src&&CMP.src>=0){const a=cmpPPos(g,u.planets[CMP.src],NOW),b=cmpPPos(g,P,NOW),d=Math.hypot(b[0]-a[0],b[1]-a[1]);ctx.fillStyle=u.side?'#4fe3ff':'#ff8fd0';const off=(NOW*10)%5;
  for(let s=a[2]+3+off;s<d-b[2]-3;s+=5)ctx.fillRect(Math.round(a[0]+(b[0]-a[0])*s/d),Math.round(a[1]+(b[1]-a[1])*s/d),1,1)}
 if(CMP.msg&&NOW<CMP.msgT){const my=g.land?H-SAFE.b-12:g.y1-8;const mw=tw(CMP.msg)+8,mx=Math.round((g.x0+g.x1)/2);ctx.fillStyle='rgba(8,3,13,.8)';ctx.fillRect(mx-(mw>>1),my-2,mw,9);txt(CMP.msg,mx,my,UIC.wa,1,1)}
 // panel + actions
 const S=src?u.planets[CMP.src]:null;let hint,hc=UIC.tx;
 if(src){hint='LAUNCH FROM '+S.nm+': GROWTH '+S.growth+' = YOUR STARTING STRENGTH. '+S.nm+' LOSES 1 GROWTH.';hc='#d4ff9a'}
 else if(mine)hint=P.growth<5?'GROW TO MAKE IT STRONGER':'FULLY GROWN';else{hint='ATTACK IT FROM ONE OF YOUR WORLDS';hc=UIC.wa}
 const atkFl=mine?1:32,atkL=src?'LAUNCH':'ATTACK',atkS=src?'FROM '+S.nm:mine?'PICK AN ENEMY WORLD':'INVADE '+P.nm;
 if(g.land){const x=g.rx0,w=g.rw;let y=L.top+4;cmpPlanetPanel(x,y,w,62,P,hint,hc);y+=67;const b=bH(),hw=(w-4)>>1;
  button(x,y,hw,b,'<','cmpprev',0,0);button(x+w-hw,y,hw,b,'>','cmpnext',0,0);y+=b+4;
  button(x,y,w,b,atkL,src?'cmplaunch':'cmpatk',0,src?32:atkFl,atkS,src?'#d4ff9a':mine?UIC.dk:'#ffd0a0');y+=b+4;
  if(src){button(x,y,w,b,'CANCEL','cmpcancel',0,16);return}
  button(x,y,w,b,'GROW','cmpgrow',0,0,'ALL YOUR WORLDS +1',UIC.dim);y+=b+4;button(x,y,hw,b,'UPGRADES','cmpupg',0,0);button(x+w-hw,y,hw,b,'SAVE+QUIT','cmpquit',0,0);return}
 const x=4+SAFE.l,w=W-8-SAFE.l-SAFE.r;cmpPlanetPanel(x,g.py,w,48,P,hint,hc);
 const b=bH(),y1=g.by,y2=y1+b+4,aw=26;button(x,y1,aw,b,'<','cmpprev',0,0);button(x+w-aw,y1,aw,b,'>','cmpnext',0,0);
 button(x+aw+3,y1,w-aw*2-6,b,atkL,src?'cmplaunch':'cmpatk',0,src?32:atkFl,atkS,src?'#d4ff9a':mine?UIC.dk:'#ffd0a0');
 if(src){button(x,y2,w,b,'CANCEL','cmpcancel',0,16);return}
 const tw3=Math.floor((w-6)/3);button(x,y2,tw3,b,'GROW','cmpgrow',0,0);button(x+tw3+3,y2,tw3,b,'UPGRADES','cmpupg',0,0);button(x+w-tw3,y2,tw3,b,'SAVE+QUIT','cmpquit',0,0)}
// a perk card: icon, name, level, description
function cmpPerkCard(x,y,w,h,k,lv,act,arg,on){const P=CPERK[k];button(x,y,w,h,'',act,arg,on?4:0);const sp=CPERKSPR[k],s=SPR[sp];
 if(s){ctx.save();ctx.beginPath();ctx.rect(x+2,y+2,26,h-5);ctx.clip();ctx.drawImage(glowSpr(10,P.s?'#4fe3ff':'#ff5fae'),x+5,y+((h-21)>>1));dS(sp,((NOW*3)|0)%s.f.length,x+15,y+Math.round(h/2+Math.min(s.h,22)/2),false);ctx.restore()}
 txt(P.nm,x+31,y+5,on?UIC.ac:(P.s?'#9ad7ec':'#ff8fd0'));txt(lv>0?'LV '+lv+'>'+(lv+1):'NEW',x+w-5,y+5,lv>0?UIC.wa:UIC.ac,1,2);
 wrap(P.ds,w-36).slice(0,2).forEach((s2,i)=>txt(s2,x+31,y+14+i*7,UIC.tx))}
function cmpScrPerk(dt){const u=CMP.u,pd=u.pend;if(!pd||!pd.perk){cmpGo(cmpResumeScr(u));return}cmpBg();const x=mX(),w=L.land?Math.min(W-20,260):mW(),cx=W>>1,xx=(W-w)>>1;let y=L.top+8;
 y=hTitle('UPGRADE',y,UIC.ac);txt('PICK ONE FOR THE WHOLE UNIVERSE',cx,y,UIC.dim,1,1);y+=8;txt('IT LASTS IN EVERY BATTLE',cx,y,UIC.dim,1,1);y+=12;
 const ch=clamp(Math.floor((H-y-SAFE.b-bH()-24)/pd.perk.length)-4,28,38);
 pd.perk.forEach((k,i)=>{cmpPerkCard(xx,y,w,ch,k,u.perks[u.side][k]|0,'cmppk',i,CMP.pk===i);y+=ch+4});
 y=Math.max(y+4,H-SAFE.b-bH()-10);const ok=CMP.pk>=0&&CMP.pk<pd.perk.length;button(x,y,mW(),bH(),ok?'TAKE '+CPERK[pd.perk[CMP.pk]].nm:'TAP AN UPGRADE','cmppkok',0,ok?32:1)}
function cmpScrCarry(dt){const C=CMP.carry,u=CMP.u;if(!C){cmpGo('sysmap',1);return}cmpBg();const me=u.side,cx=W>>1;let y=L.top+8;
 y=hTitle(me?'VETERANS':'CARRY BROOD',y,me?'#4fe3ff':'#ff8fd0');txt('PICK UP TO '+C.max+' FROM THE LAST WORLD',cx,y,UIC.dim,1,1);y+=8;
 let n=0;for(const k in C.pick)n+=C.pick[k];txt(n+'/'+C.max+' PICKED',cx,y,n?UIC.ac:UIC.dim,1,1);y+=11;
 // one row per unit type (two columns on wide screens), best units first
 const b=bH(),ks=Object.keys(C.have).sort((a,c)=>(CMP_VAL[c]||1)-(CMP_VAL[a]||1)),col2=L.land&&W>=360&&ks.length>2,tw2=col2?Math.min(W-20-SAFE.l-SAFE.r,360):mW(),w=col2?(tw2-6)>>1:tw2,x0=(W-tw2)>>1;
 ks.forEach((k,i)=>{const x=col2&&i%2?x0+w+6:x0,ry=y+(col2?i>>1:i)*(b+3),pk=C.pick[k]|0;panel(x,ry,w,b,'#140a1f',pk?UIC.ac2:UIC.bd);const s=SPR[k];if(s)dS(k,((NOW*3)|0)%2,x+12,ry+Math.round(b/2+Math.min(s.h,b-4)/2)-1,false);
  txt(DEF[k].nm,x+24,ry+4,UIC.tx);txt('HAVE '+C.have[k],x+24,ry+12,UIC.dim);txt(''+pk,x+w-b-14,ry+((b-5)>>1),pk?UIC.ac:UIC.dim,1,1);
  button(x+w-b*2-24,ry+2,b-4,b-4,'-','cmpcm',k,pk?0:1);button(x+w-b+2,ry+2,b-4,b-4,'+','cmpcp',k,pk<C.have[k]&&n<C.max?0:1)});
 y+=(col2?(ks.length+1)>>1:ks.length)*(b+3);
 if(!ks.length){txt('NO SURVIVORS TO BRING',cx,y+4,UIC.dim,1,1);y+=14}
 if(col2){y=Math.max(y+6,H-SAFE.b-bH()-10);const hw=(tw2-6)>>1;button(x0,y,hw,bH(),'BACK','cmpcback',0,0);button(x0+hw+6,y,hw,bH(),'LAUNCH','cmpcgo',0,32,n?'WITH '+n+' UNITS':'WITHOUT EXTRA UNITS','#d4ff9a');return}
 y=Math.max(y+6,H-SAFE.b-bH()*2-16);y=mbtn(y,'LAUNCH','cmpcgo',0,32,n?'WITH '+n+' UNITS':'WITHOUT EXTRA UNITS','#d4ff9a');mbtn(y,'BACK','cmpcback',0,0)}
function cmpScrUpg(dt){const u=CMP.u;cmpBg();const x=mX(),w=L.land?Math.min(W-16,300):mW(),xx=(W-w)>>1,cx=W>>1;let y=L.top+8;y=hTitle('UPGRADES',y,UIC.ac);
 const col2=L.land&&W>=360,cw=col2?(w-6)>>1:w;let yy=y,ym=y;
 for(const tm of[u.side,1-u.side]){const bx=col2&&tm!==u.side?xx+cw+6:xx;let ty=col2?yy:y;const c=cmpCount(u,tm),rv=cmpRfV(u,tm);
  txt(CSIDE[tm]+(tm===u.side?' (YOU)':' (ENEMY)'),bx,ty,CCOL[tm]);ty+=8;
  txt(c.n+(c.n===1?' WORLD, ':' WORLDS, ')+c.c+' CONQUERED',bx,ty,UIC.dim);ty+=7;txt(rv?'REINFORCE: POWER '+Math.round(rv):'REINFORCE: HOLD 2 CONQUERED',bx,ty,rv?UIC.ac:UIC.dk);ty+=9;
  let any=0;for(const k in CPERK){const lv=u.perks[tm][k]|0;if(CPERK[k].s!==tm||!lv)continue;any=1;txt(CPERK[k].nm,bx+4,ty,UIC.tx);txt('LV '+lv+'/'+CPERK[k].mx,bx+cw-2,ty,UIC.wa,1,2);ty+=7}
  if(!any){txt('NONE YET',bx+4,ty,UIC.dk);ty+=7}ty+=6;if(col2)ym=Math.max(ym,ty);else y=ty}
 if(col2)y=ym;txt('RECENT EVENTS',xx,y,UIC.dim);y+=8;const lg=u.log.slice(-Math.max(2,Math.min(6,Math.floor((H-SAFE.b-bH()-20-y)/7))));
 for(const s of lg.reverse()){const l=wrap(s,w-4);txt(l[0],xx+4,y,'#c8b8e8');y+=7}
 y=Math.max(y+6,H-SAFE.b-bH()-10);mbtn(y,'BACK','cmpback',0,0)}
// launch animation: a seedstone flight (brood) or a fleet jump (VERTX) from the source planet to the target, then the battle
function cmpScrLaunch(dt){const A=CMP.anim,u=CMP.u;if(!A){cmpGo('sysmap',1);return}A.t+=dt;cmpBg();const g=cmpGeo(1);cmpSysHdr(g);
 const D=A.D,P=u.planets[D.pi];cmpDrawSys(g,{hi:i=>i===D.pi?(((NOW*4)|0)%2?'#ff3b4a':'#ffc23d'):i===D.src?'#d4ff9a':'',lbl:i=>i===D.pi||i===D.src});
 const f=clamp(A.t/A.d,0,1),e=f<.5?2*f*f:1-2*(1-f)*(1-f),b=cmpPPos(g,P,NOW);let a;if(D.src>=0)a=cmpPPos(g,u.planets[D.src],NOW);else a=A.k==='seed'?[g.x0-10,g.y0-10,0]:[g.x0-16,g.cy-30,0];
 const x=a[0]+(b[0]-a[0])*e,y=a[1]+(b[1]-a[1])*e-Math.sin(e*Math.PI)*16,ang=Math.atan2(b[1]-a[1]-Math.cos(e*Math.PI)*16*Math.PI,b[0]-a[0]);
 if(f<1){if(A.k==='seed')artSeedstone(ctx,x,y,1,NOW,.3+.7*e,ang);
  else{const s=SPR.dropship,lt=b[0]<a[0];for(let i=1;i<7;i++){ctx.globalAlpha=.5-i*.06;ctx.fillStyle=i%2?'#4fe3ff':'#c9f8ff';ctx.fillRect(Math.round(x-Math.cos(ang)*i*5),Math.round(y-Math.sin(ang)*i*5),3,1)}ctx.globalAlpha=1;
   const ca=Math.cos(ang),sa=Math.sin(ang);for(let k=0;k<3;k++){const bk=k?-13:0,sd=k===1?-9:k===2?9:0;ctx.drawImage(lt?s.l[0]:s.f[0],Math.round(x+bk*ca-sd*sa-s.w/2),Math.round(y+bk*sa+sd*ca-s.h/2))}
   if(f<.12){ctx.globalAlpha=1-f/.12;cmpCirc(a[0],a[1],4+f*80,'#c9f8ff',1);ctx.globalAlpha=1}}}
 const lb=(A.att===u.side?(u.side?'FLEET JUMP TO ':'SEEDSTONE TO '):CSIDE[A.att]+' ATTACKS ')+P.nm;txt(lb,W>>1,H-SAFE.b-14,A.att===u.side?UIC.ac:UIC.dn,1,1,UIC.sh);
 if(A.t>A.d){const fl=clamp((A.t-A.d)/.35,0,1);ctx.globalAlpha=fl;ctx.fillStyle='#fff1cc';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;if(fl>=1&&!A.go){A.go=1;cmpStartBattle(D.pi,D.kind,D.src,D.carry)}}
 button(0,0,W,H,'','cmpskip',0,256)}
function cmpScrInvade(dt){const u=CMP.u,iv=u.pend&&u.pend.inv;if(!iv){cmpGo(cmpResumeScr(u));return}cmpBg();const P=u.planets[iv.pi],S=iv.src>=0?u.planets[iv.src]:null,foe=1-u.side,cx=W>>1;
 const T=[[CSIDE[foe]+' IS ATTACKING '+P.nm+(S?' FROM '+S.nm:'')+'.',UIC.wa],['DEFEND YOUR WORLD. LOSE IT AND IT BECOMES A '+CSIDE[foe]+' WORLD.',UIC.tx],
  ['YOUR BASE AND GROWTH '+P.growth+' DEFEND IT. THE ENEMY BRINGS GROWTH '+(S?S.growth:0)+' FROM '+(S?S.nm:'SPACE')+'.',UIC.dim]];
 const by=H-SAFE.b-bH()-10,w=mW(),th=cmpTxtH(T,w),pr=clamp(Math.round(Math.min(W*.16,(by-L.top-th-60)*.28)),12,36),tot=18+pr*2+16+th;let y=L.top+6+Math.max(0,Math.round((by-L.top-8-tot)/2.4));
 txt('INVASION!',cx,y,((NOW*3)|0)%2?UIC.dn:'#ff8f9a',2,1,UIC.sh);y+=18;
 const py=y+pr+6;artDrawPlanet(ctx,cx,py,pr,P.look,P.seed,P.owner,NOW);cmpCirc(cx,py,pr+4+(((NOW*4)|0)%2),'#ff3b4a',1);
 const ph=(NOW*.5)%1;if(foe===0)artSeedstone(ctx,cx+pr*2.2-ph*pr*1.2,py-pr*2.2+ph*pr*1.5,1,NOW,.8,Math.atan2(1.5,-1.2));
 else{const s=SPR.dropship;for(let k=0;k<3;k++)ctx.drawImage(s.l[0],Math.round(cx+pr*2.4-ph*pr*1.4-s.w/2+k*9),Math.round(py-pr*1.5+ph*pr*.6+(k===1?-7:k===2?7:0)))}
 y=py+pr+10;cmpTxtBlock(T,mX(),y,w,UIC.tx,1);
 mbtn(by,'DEFEND '+P.nm,'cmpdef',0,32,'TO BATTLE','#d4ff9a')}
function cmpScrEnd(dt){const u=CMP.u,won=SCR==='uwon',me=u.side,cx=W>>1;cmpBg();
 const g=cmpGeo(1);cmpDrawSys(g,{});dimBg(.6);let y=L.top+Math.round(H*.07);
 if(won){y=hTitle('SYSTEM',y,'#ffe14d');y=hTitle('CONQUERED',y,'#ffe14d')}else{y=hTitle('UNIVERSE',y,UIC.dn);y=hTitle('LOST',y,UIC.dn)}y+=4;
 const n=u.planets.length,t=won?[['ALL '+n+' WORLDS OF THE '+u.sys+' SYSTEM BELONG TO THE '+CSIDE[me]+'.',UIC.tx],[me?'THE BOARD IS PLEASED: REWARDS ARE ON THE WAY.':'ALL HAIL THE QUEEN.',UIC.ac]]
  :[['THE '+u.sys+' SYSTEM BELONGS TO '+CSIDE[1-me]+'.',UIC.tx],[me?'THE BOARD FIRES YOU.':'THE LAST SEEDSTONE IS DUST.',UIC.wa]];
 y=cmpTxtBlock(t,mX(),y,mW(),UIC.tx,1)+4;
 if(won&&((NOW*2)|0)%2)txt('MORE SYSTEMS COMING SOON',cx,y,UIC.cy,1,1,UIC.sh);if(won)y+=12;
 panel(mX(),y,mW(),8*5+6,'#140a1f',UIC.bd);y+=4;const S=u.stats;y=statRow(y,'DIFFICULTY',DIFF[u.diff].nm,UIC.wa);y=statRow(y,'BATTLES WON',S.won+' / '+S.bat,UIC.ac);
 y=statRow(y,'WORLDS HELD',cmpCount(u,me).n+' / '+n,UIC.tx);y=statRow(y,me?'ALIENS SLAIN':'INVADERS SLAIN',S.kills,UIC.tx,1);y=statRow(y,'TIME IN BATTLE',fmtT(S.time));y+=10;
 y=Math.max(y,H-SAFE.b-bH()*2-16);y=mbtn(y,won?'TO TITLE':'KEEP AS RECORD','cmpkeep',0,32,'THE SLOT KEEPS THIS UNIVERSE',UIC.dim);if(!won)mbtn(y,'CLEAR SLOT','cmpclear',0,16)}

// ---------------- actions ----------------
function cmpCycle(d){const u=CMP.u,n=u.planets.length;if(CMP.mode==='src'){const own=cmpOwnList(u);if(!own.length)return;const i=own.indexOf(CMP.src);CMP.src=own[((i<0?0:i)+d+own.length)%own.length];return}
 // cycle in on-screen order (left to right by current position) so the arrows feel spatial
 const g=cmpGeo(),ord=u.planets.map((p,i)=>[i,cmpPPos(g,p,NOW)[0]]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]),k=ord.indexOf(CMP.sel);CMP.sel=ord[((k<0?0:k)+d+n)%n]}
function cmpBestSrc(u){const own=cmpOwnList(u);let b=own[0];for(const i of own)if(u.planets[i].growth>u.planets[b].growth)b=i;return b}
// a launch (attack or defend): the carry/veterans pick first when the perk is owned and there are survivors
function cmpPrepLaunch(pi,kind,src){const u=CMP.u,me=u.side,D={pi:pi,kind:kind,src:src,carry:[]};
 if((u.perks[me][me?'vets':'carry']|0)>0&&u.surv[me]&&u.surv[me].length){const have={};for(const t of u.surv[me])if(DEF[t])have[t]=(have[t]|0)+1;CMP.carry={D:D,have:have,pick:{},max:6};cmpGo('carry',1);return}
 cmpLaunch(D)}
function cmpLaunch(D){const u=CMP.u,P=u.planets[D.pi];let att=1-cmpSideOf(P);if(cmpSideOf(P)<0)att=u.side;CMP.anim={D:D,t:0,d:D.src>=0?2.2:2.6,att:att,k:att?'jump':'seed'};CMP.carry=null;cmpGo('launch',1);sfx(att?'drop':'evolve')}
// the enemy picks a world of yours to invade (weaker ones more often) and launches from its most grown world
function cmpPickInvasion(u){const me=u.side,mine=cmpOwnList(u);let src=-1,bg=-1;u.planets.forEach((p,i)=>{if(cmpSideOf(p)===1-me&&(p.growth>bg||(p.growth===bg&&Math.random()<.5))){bg=p.growth;src=i}});
 if(!mine.length||src<0)return null;let s=0;for(const i of mine)s+=6-u.planets[i].growth;let r=Math.random()*s;for(const i of mine){r-=6-u.planets[i].growth;if(r<=0)return{pi:i,src:src}}return{pi:mine[0],src:src}}
function cmpGrow(){const u=CMP.u,me=u.side;let up=0;for(const p of u.planets)if(cmpSideOf(p)===me&&p.growth<5){p.growth++;up++}
 cmpLog(u,up?'YOUR WORLDS GREW':'TIME PASSED');sfx('evolve');
 if(Math.random()<.35){const iv=cmpPickInvasion(u);if(iv){u.pend={inv:iv};CMP.it=NOW;cmpLog(u,CSIDE[1-me]+' INVADED '+u.planets[iv.pi].nm);cmpGo('invade');sfx('alarm');return}}
 cmpMsg(up?up+' WORLD'+(up>1?'S':'')+' GREW +1':'YOUR WORLDS ARE FULLY GROWN');uniSave()}
function cmpAct(a,arg){const u=CMP.u;
 if(a==='rfcall'){if(G&&MODE==='game'&&!cmpCall(G.pt)){toast('NO REINFORCEMENTS RIGHT NOW',UIC.wa);sfx('err')}return}
 if(!u)return;
 switch(a){
 case'cmpgo':{if(u.st!=='intro'||SCR!=='intro')break;const me=u.side;if(me===0){let s=-1,bg=-1;u.planets.forEach((p,i)=>{if(cmpSideOf(p)===1&&p.growth>bg){bg=p.growth;s=i}});cmpLaunch({pi:0,kind:'home',src:s,carry:[]});CMP.anim.att=1;CMP.anim.k='jump'}
  else cmpLaunch({pi:0,kind:'attack',src:-1,carry:[]});break}
 case'cmpsel':{const i=arg|0;if(CMP.mode==='src'){if(cmpSideOf(u.planets[i])===u.side)CMP.src=i;else CMP.sel=i}else CMP.sel=i;sfx('ui');break}
 case'cmpprev':cmpCycle(-1);sfx('ui');break;
 case'cmpnext':cmpCycle(1);sfx('ui');break;
 case'cmpatk':{const P=u.planets[CMP.sel];if(!P||cmpSideOf(P)===u.side){sfx('err');break}const own=cmpOwnList(u);if(!own.length){sfx('err');break}
  if(own.length===1){cmpPrepLaunch(CMP.sel,'attack',own[0]);break}CMP.mode='src';CMP.src=cmpBestSrc(u);sfx('ui');break}
 case'cmplaunch':if(CMP.mode==='src'&&CMP.src>=0){CMP.mode='';cmpPrepLaunch(CMP.sel,'attack',CMP.src)}break;
 case'cmpcancel':CMP.mode='';sfx('ui2');break;
 case'cmpgrow':confirmBox('GROW YOUR WORLDS?','ALL YOUR WORLDS GAIN +1 GROWTH. 35% CHANCE '+CSIDE[1-u.side]+' INVADES ONE OF THEM.',cmpGrow,'GROW');break;
 case'cmpupg':cmpGo('upg');sfx('ui');break;
 case'cmpback':cmpGo('sysmap');sfx('ui2');break;
 case'cmpquit':uniSave();MODE='title';SCR='main';sfx('ui2');break;
 case'cmppk':CMP.pk=arg|0;sfx('ui');break;
 case'cmppkok':{const pd=u.pend;if(!pd||!pd.perk||!(CMP.pk>=0)||!pd.perk[CMP.pk]){sfx('err');break}const k=pd.perk[CMP.pk];u.perks[u.side][k]=(u.perks[u.side][k]|0)+1;
  cmpLog(u,'UPGRADE: '+CPERK[k].nm+' LV '+u.perks[u.side][k]);u.pend=null;CMP.pk=-1;cmpMsg(CPERK[k].nm+' LV '+u.perks[u.side][k]);sfx('evolve');cmpGo(cmpResumeScr(u));break}
 case'cmpcp':case'cmpcm':{const C=CMP.carry;if(!C)break;let n=0;for(const k in C.pick)n+=C.pick[k];const v=C.pick[arg]|0;
  if(a==='cmpcp'&&v<(C.have[arg]|0)&&n<C.max)C.pick[arg]=v+1;else if(a==='cmpcm'&&v>0)C.pick[arg]=v-1;else{sfx('err');break}sfx('ui');break}
 case'cmpcgo':{const C=CMP.carry;if(!C)break;const l=[];for(const k in C.pick)for(let i=0;i<C.pick[k];i++)l.push(k);C.D.carry=l;cmpLaunch(C.D);break}
 case'cmpcback':CMP.carry=null;cmpGo('sysmap',1);sfx('ui2');break;
 case'cmpskip':if(CMP.anim&&CMP.anim.t<CMP.anim.d)CMP.anim.t=CMP.anim.d;break;
 case'cmpdef':{const iv=u.pend&&u.pend.inv;if(!iv)break;u.pend=null;cmpPrepLaunch(iv.pi,'defend',iv.src);break}
 case'cmpkeep':uniSave();MODE='title';SCR='main';sfx('ui2');break;
 case'cmpclear':confirmBox('CLEAR SLOT '+u.slot+'?','THE '+u.sys+' UNIVERSE WILL BE DELETED. THIS CANNOT BE UNDONE.',()=>{sSet(SLOTK[u.slot],null);const pm=sGet('xbA');if(pm&&pm.indexOf('"ptr"')>=0)sSet('xbA',null);CMP.u=null;MODE='title';SCR='main';toast('SLOT CLEARED',UIC.wa)},'CLEAR',true);break;
 }}
// BACK / Escape / gamepad B on a campaign screen. Returns true when handled (false: the title BACK goes to the main menu)
function cmpBack(){if(!CMPSCR[SCR])return false;
 if(SCR==='sysmap'){if(CMP.mode){CMP.mode='';sfx('ui2')}return true}
 if(SCR==='upg'){cmpGo('sysmap');return true}if(SCR==='carry'){cmpAct('cmpcback');return true}
 if(SCR==='intro'||SCR==='ulost'||SCR==='uwon'){uniSave();return false}return true}
function cmpKey(c){if(!CMPSCR[SCR]||UI.conf)return false;
 if(SCR==='sysmap'){const m={ArrowLeft:'cmpprev',ArrowRight:'cmpnext',ArrowUp:'cmpprev',ArrowDown:'cmpnext',KeyG:'cmpgrow',KeyU:'cmpupg'}[c];if(m){cmpAct(m);return true}
  if(c==='Enter'||c==='Space'){cmpAct(CMP.mode==='src'?'cmplaunch':'cmpatk');return true}if(c==='Escape'){return cmpBack()}return false}
 if(c==='Escape'){if(cmpBack())return true;SCR='main';return true}
 if(c==='Enter'||c==='Space'){const m={intro:'cmpgo',perk:'cmppkok',carry:'cmpcgo',invade:'cmpdef',launch:'cmpskip',upg:'cmpback'}[SCR];if(m){cmpAct(m);return true}}
 if(SCR==='perk'&&(c==='Digit1'||c==='Digit2'||c==='Digit3')){CMP.pk=+c.slice(5)-1;sfx('ui');return true}
 return false}
