// ===================== 07u_campaign: UNIVERSE CAMPAIGN v4 - THE WAR FOR THE SYSTEM (owned by the campaign agent) =====================
// NEW GAME creates a UNIVERSE: one star system of 5-30 worlds. Each save slot holds one universe (save layer in 08_save.js).
// v4 turns it into a turn-based war. The BROOD starts with 3 green seed worlds (O-187 + 2), VERTX with a fleet of 3
// MOTHERSHIPS and no world. The first battle is always O-187 (VERTX attacks); its winner takes the first turn. Then the sides
// alternate. On its turn a side ATTACKS an enemy world (VERTX from orbit with a mothership, the brood by meteors from one of
// its worlds), CLAIMS a free world (settle time 1-30 min: the claimer builds that much, every enemy world grows as much) or
// HOLDS (its worlds grow +5 min). Both sides follow the same rules (SYMMETRY RULE): the AI side takes its turns with the
// same actions, rolls on the same tier table and picks from the same upgrade tree.
//
// TIERS: an owned world is GREEN, ORANGE, RED or BLACK (u.planets[i].tier 'g'|'o'|'r'|'b'). A conquest (battle won or
//  claim) makes it BLACK while the side holds fewer black worlds than its limit (3, +1 per BLACK SITES/BLOOM level, the
//  EXTREME AI side 5), else it ROLLS green 60% / orange 30% / red 10%. The tier sets progress minutes (p.tm: 0 / 2-3 / 7-10 /
//  20-30) and the battle bonuses (front agent). p.gm = minutes the world grew since. Progress = tm + gm.
// DREADCROWN: a side's first black world (u.dc[team] = planet index, -1 none). It holds the side's special unit (elite
//  agent). If the unit dies there the Dreadcrown is lost for good (u.dcl[team]=1) unless the side has SUCCESSION: then it
//  crowns another black world. If the world falls but the unit lives, the side crowns another black world (or the next one).
// MOTHERSHIPS: u.ms = VERTX motherships left (3 + RESERVE FLEET). One is lost whenever the VERTX mothership is destroyed in
//  a battle. 0 left: VERTX gives up, the brood wins the universe. VERTX wins the universe when the brood holds no world,
//  or when VERTX holds CVXWIN worlds (half the system if that is fewer) and no fewer than the brood (cmpVxNeed).
//
// Public API (team = 0 brood / 1 VERTX), for the AI agents and feature modules:
//  cmpActive()        true while a campaign battle runs. G.cmp describes it (see the hand-off fields at cmpStartBattle).
//  cmpCanCall(team) / cmpCall(team) / cmpRfLeft(team) / cmpRfPower(team): reinforcements (as in v3).
//  cmpSettleDone(team,snap) the front's frontSettleDone calls it when a CLAIM's settle phase is COMPLETE. snap = base
//                     snapshot {s:team,b:[[type,x,y]],u:{type:n}} or null (then the live battle is snapshotted).
//  cmpTierOf(p), cmpTmin(p), cmpBlackLim(u,team), cmpPerkLv(team,k): campaign queries.
// Hooks called by shared code: cmpMatchInit(o) (newMatch), cmpOnBattleEnd(won), cmpEndContinue(won), cmpReinforceTick(dt),
//  cmpDrawHUD() (battle HUD), cmpDrawWorld(cx,cy) (world layer), cmpScreen(name,dt) (title screens), cmpAct(a,arg)
//  (buttons), cmpKey(code) (keys on title screens), cmpBack() (BACK / gamepad B), cmpSaveData()/cmpLoadData(d),
//  cmpUpgradeUni(u) (08_save.js: converts v3 universes).
// G fields: G.cmp (battle descriptor, null outside campaigns), G.rf {0,1} reinforcement offers {t,on,w,n,hold},
//  G.rfq falling seedstones, G.rfh seedstone husks. Planet fields: nm, size, look, owner 'brood'|'vertx'|'none', orb, ang,
//  seed (map seed), base {s,b:[[type,x,y]],u:{type:n}} or null, cq (1 = conquered: counts for reinforcements; seeds are not),
//  tier, tm, gm. Universe fields (v4): turn (team to act, -1 before the first battle), tn (turns taken), ms, dc, dcl,
//  pend {roll,crown,perk,inv} (what the player must see/do before the map).

const CSIDE=['BROOD','VERTX'],CCOL=['#ff5fae','#4fe3ff'],CCOL2=['#ff8fd0','#9ad7ec'];
// the Dreadcrown purple
const CDC='#b04dff',CDC2='#e2b0ff',CDC0='#22083a';
// world tiers: name, colours (c fill, c2 light, c0 dark), progress minutes [min,max], v rank
const CTIER={g:{nm:'GREEN',c:'#3fd04a',c2:'#a6ff8f',c0:'#0f3014',m:[0,0],v:0},o:{nm:'ORANGE',c:'#ff9a2a',c2:'#ffd08a',c0:'#3e1e06',m:[2,3],v:1},
 r:{nm:'RED',c:'#ff3b4a',c2:'#ff9aa2',c0:'#40090f',m:[7,10],v:2},b:{nm:'BLACK',c:'#0a070f',c2:'#d8d0ec',c0:'#000000',m:[20,30],v:3}};
const CROLL=[['g',.6],['o',.3],['r',.1]];
// the slot machine reel (6 green, 3 orange, 1 red: the strip looks like the odds)
const CSTRIP=['g','o','g','g','r','g','o','g','g','o'];
const CTIERUP=[0,0,2,5];// upgrade points spent to open tree tier 1/2/3
const CHOLD=5,CSETMAX=30,CMSBASE=3;
// VERTX takes the system with this many worlds (or half of it, if fewer) when the brood holds no more. Without it VERTX had
// to take every brood world while each lost battle cost a mothership: in AI-vs-AI campaigns it never won a system.
const CVXWIN=5;
// UPGRADE TREE per side. k = perk key (u.perks[team][k] = level; G.perks[team][k] in battle), t = tree tier, a = levels of
// the same key that an earlier node covers (a later node continues the key), mx = levels in this node, ai = how much the
// AI likes it, sp = icon sprite ('#' = drawn here)
const CTREE={0:[
 {k:'soil',t:1,nm:'RICH SOIL',ds:'+50% STARTING BIOMASS',mx:3,ai:2,sp:'i_bio'},
 {k:'clutch',t:1,nm:'BIGGER CLUTCH',ds:'+4 MAX EGGS',mx:3,ai:2,sp:'egg'},
 {k:'chitin',t:1,nm:'THICK CHITIN',ds:'START WITH CHITIN GENE +1',mx:3,ai:2,sp:'brute'},
 {k:'nursery',t:1,nm:'BROOD NURSERY',ds:'+2 LARVA SLOTS',mx:3,ai:2,sp:'larva'},
 {k:'tower',t:1,nm:'VENOM STRAINS',ds:'UNLOCKS SPORE TOWER II IN BATTLE',mx:1,ai:2,sp:'tower'},
 {k:'royal',t:2,nm:'ROYAL LINEAGE',ds:'+1 ROYAL BROOD AT THE START',mx:3,ai:3,sp:'royal'},
 {k:'roots',t:2,nm:'DEEP ROOTS',ds:'HIVE HEART +25% HEALTH',mx:3,ai:3,sp:'heart'},
 {k:'shards',t:2,nm:'SEEDSTONE SHARDS',ds:'VERTX ARRIVES 60 S LATER',mx:3,ai:1,sp:'seedstone'},
 {k:'carry',t:2,nm:'CARRY BROOD',ds:'BRING 6 UNITS FROM THE LAST WORLD',mx:1,ai:1,sp:'skitter'},
 {k:'survey',t:2,nm:'SPORE BLOOM',ds:'+20% SETTLE RESOURCES',mx:2,ai:2,sp:'pool'},
 {k:'tower',t:2,a:1,nm:'VENOM STRAINS II',ds:'UNLOCKS SPORE TOWER III IN BATTLE',mx:1,ai:2,sp:'tower'},
 {k:'blacks',t:3,nm:'BLACK BLOOM',ds:'+1 BLACK WORLD LIMIT',mx:2,ai:2,sp:'#black'},
 {k:'succ',t:3,nm:'SUCCESSION',ds:'IF THE EMPRESS DIES, CROWN ANOTHER BLACK WORLD',mx:1,ai:2,sp:'#skull'},
 {k:'hivel',t:3,nm:'HIVELING BROOD',ds:'+1 HIVELING CAP IN THE UNDERHIVE',mx:1,ai:2,sp:'#hivel'}],
1:[
 {k:'bonus',t:1,nm:'BOARD BONUS',ds:'+150 STARTING CREDITS',mx:3,ai:2,sp:'outpost'},
 {k:'funding',t:1,nm:'LONG FUNDING',ds:'+120 S FUNDING BOOST',mx:3,ai:1,sp:'hq'},
 {k:'armory',t:1,nm:'FIELD ARMORY',ds:'START WITH RIFLING +1',mx:3,ai:2,sp:'marine'},
 {k:'deploy',t:1,nm:'RAPID DEPLOY',ds:'DROPSHIP COOLDOWN -30%',mx:2,ai:2,sp:'dropship'},
 {k:'comms',t:1,nm:'LONG-RANGE COMMS',ds:'+10% COMMAND POST RANGE',mx:2,ai:2,sp:'pylon'},
 {k:'turret',t:1,nm:'TURRET SCHEMATICS',ds:'UNLOCKS TURRET MK II IN BATTLE',mx:1,ai:2,sp:'turret'},
 {k:'hull',t:2,nm:'HULL PLATING',ds:'MOTHERSHIP +20% HEALTH',mx:3,ai:3,sp:'#ms'},
 {k:'aegis',t:2,nm:'AEGIS III',ds:'+1 AEGIS SHIELD SHIP',mx:2,ai:3,sp:'gunship'},
 {k:'hangar',t:2,nm:'WARHAWK HANGAR',ds:'+2 MAX WARHAWKS',mx:3,ai:1,sp:'warhawk'},
 {k:'vets',t:2,nm:'VETERANS',ds:'BRING 6 UNITS FROM THE LAST WORLD',mx:1,ai:1,sp:'sniper'},
 {k:'bays',t:2,nm:'DROP BAYS',ds:'+1 DROPSHIP IN THE AIR AT ONCE',mx:2,ai:2,sp:'dropship'},
 {k:'survey',t:2,nm:'SURVEY CORPS',ds:'+20% SETTLE RESOURCES',mx:2,ai:2,sp:'engineer'},
 {k:'turret',t:2,a:1,nm:'TURRET SCHEMATICS II',ds:'UNLOCKS TURRET MK III IN BATTLE',mx:1,ai:2,sp:'turret'},
 {k:'fwdop',t:2,nm:'FORWARD OUTPOSTS',ds:'OUTPOSTS GO UP ON ANY CLEARED GROUND',mx:1,ai:1,sp:'outpost'},
 {k:'fleet',t:3,nm:'RESERVE FLEET',ds:'+1 MOTHERSHIP FOR THE WAR',mx:1,ai:4,sp:'#fleet'},
 {k:'blacks',t:3,nm:'BLACK SITES',ds:'+1 BLACK WORLD LIMIT',mx:2,ai:2,sp:'#black'},
 {k:'succ',t:3,nm:'SUCCESSION',ds:'IF THE COMMANDER DIES, CROWN ANOTHER BLACK WORLD',mx:1,ai:2,sp:'#skull'},
 {k:'watch',t:3,nm:'WATCH NETWORK',ds:'+1 WATCH TOWER MK II IN BATTLE',mx:1,ai:1,sp:'watch'}]};
const CMP_NP=[[5,12],[8,20],[12,30],[12,30]],CMP_LK=['rock','ice','jungle','desert','ash','ocean'];
const CMP_PR={small:4,medium:5,big:7};
// rough fighting value of a unit (AI carry choice)
const CMP_VAL={drone:.5,skitter:1,spitter:2,brute:4,borer:3,reaver:3,lancer:4,larva:.3,marine:1,raider:1,medic:1.5,engineer:.8,flamer:2,sniper:2,arc:2,mech:6,gunship:5,jeep:1.5};
// never stored in a planet base or carried to another world (they come with every battle, or are one-offs)
const CMP_NOBASE={larva:1,queen:1,royal:1,egg:1,cocoon:1,ucocoon:1,ultra:1,dropship:1,probe:1,mother:1,aegis:1,warhawk:1,hiveling:1,empress:2,commander:2,citadel:2};
// AI turn pacing (s): thinking, then showing its choice on the map
const CAI_T0=1.0,CAI_T1=1.7;
const CMP={u:null,next:null,sel:-1,mode:'',src:-1,anim:null,carry:null,res:null,msg:'',msgT:0,it:0,ai:null,tbn:-1,tbT:-9,tab:0,tn:-1,setm:10,roll:null};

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

// ---------------- universe queries ----------------
function cmpOwnS(t){return t?'vertx':'brood'}
function cmpSideOf(p){return p.owner==='brood'?0:p.owner==='vertx'?1:-1}
function cmpTierOf(p){return cmpSideOf(p)<0?null:(CTIER[p.tier]?p.tier:'g')}
// progress minutes of the holder on a world: tier minutes + minutes grown since
function cmpTmin(p){return cmpSideOf(p)<0?0:(p.tm|0)+(p.gm|0)}
// minutes -> the v3 growth level 0-5 (fallback head start and grown base until the front module builds progress)
function cmpGrowEq(m){return clamp(Math.round((m|0)/6),0,5)}
function cmpCount(u,team){let n=0,c=0,g=0,b=0;for(const p of u.planets)if(cmpSideOf(p)===team){n++;const t=cmpTierOf(p);if(t==='b')b++;
  if(p.cq){c++;g+=CTIER[t].v*1.4+Math.min(2,(p.gm|0)/10)}}return{n:n,c:c,g:g,b:b}}
function cmpOwnList(u,team){if(team===undefined)team=u.side;const r=[];u.planets.forEach((p,i)=>{if(cmpSideOf(p)===team)r.push(i)});return r}
function cmpFree(u){const r=[];u.planets.forEach((p,i)=>{if(cmpSideOf(p)<0)r.push(i)});return r}
function cmpBlackLim(u,team){return(DIFF[u.diff]&&DIFF[u.diff].ext&&team!==u.side?5:3)+(u.perks[team].blacks|0)}
function cmpMsMax(u){return CMSBASE+(u.perks[1].fleet|0)}
function cmpPerkLv(team,k){const u=CMP.u;return u&&u.perks[team]?(u.perks[team][k]|0):0}
// reinforcement power of a team: needs 2+ conquered worlds, grows with their number and tiers
function cmpRfV(u,team){const c=cmpCount(u,team);return c.c>=2?Math.round(Math.min(24,3+2*c.c+.6*c.g)*10)/10:0}
function cmpRollTier(R){R=R||Math.random;let r=R();for(const t of CROLL){r-=t[1];if(r<0)return t[0]}return'g'}
function cmpTierMin(t,R){R=R||Math.random;const m=CTIER[t].m;return m[0]+Math.floor(R()*(m[1]-m[0]+1))}
// the universe is decided: the brood holds no world (VERTX wins) or VERTX has no mothership left (the brood wins)
function cmpUniState(u){const b=cmpCount(u,0).n,v=cmpCount(u,1).n;if(!b)return u.side===0?'lost':'won';if(u.ms<=0)return u.side===1?'lost':'won';
 if(v>=cmpVxNeed(u)&&v>=b)return u.side===0?'lost':'won';return'map'}
// the worlds VERTX needs to take the system (it must also hold no fewer than the brood)
function cmpVxNeed(u){return Math.min(CVXWIN,Math.ceil(u.planets.length/2))}
function cmpLog(u,s){u.log.push(s);if(u.log.length>40)u.log.shift()}
// orbit slots: rings around the star, more planets on the outer rings
function cmpLayout(n,R){const nR=clamp(Math.round(Math.sqrt(n)*1.3),2,7),w=[];let ws=0;for(let i=0;i<nR;i++){w.push(i+1.6);ws+=w[i]}
 const c=w.map(x=>Math.max(1,Math.round(n*x/ws)));let t=c.reduce((a,b)=>a+b,0);
 while(t>n){let b=0;for(let i=1;i<nR;i++)if(c[i]>c[b])b=i;c[b]--;t--}while(t<n){c[nR-1]++;t++}
 const s=[];for(let i=0;i<nR;i++){const a0=R()*TAU,sp=TAU/c[i];for(let k=0;k<c[i];k++)s.push([i,a0+k*sp+(R()-.5)*sp*.4])}return{nR:nR,s:s}}

// ---------------- upgrade tree ----------------
function cmpNodeLv(u,team,n){return clamp((u.perks[team][n.k]|0)-(n.a|0),0,n.mx)}
function cmpSpent(u,team){let s=0;const pk=u.perks[team]||{};for(const k in pk)s+=Math.max(0,pk[k]|0);return s}
function cmpTierOpen(u,team,t){return cmpSpent(u,team)>=CTIERUP[t]}
function cmpNodePrev(team,n){return CTREE[team].find(m=>m.k===n.k&&(m.a|0)+m.mx===(n.a|0))||null}
// why a node cannot be taken now ('' = it can)
function cmpNodeWhy(u,team,n){if(cmpNodeLv(u,team,n)>=n.mx)return'MAXED';if(!cmpTierOpen(u,team,n.t))return'TIER '+ROMAN[n.t]+' OPENS AFTER '+CTIERUP[n.t]+' POINTS SPENT';
 if((u.perks[team][n.k]|0)<(n.a|0)){const p=cmpNodePrev(team,n);return'NEEDS '+(p?p.nm:'THE NODE BEFORE')}return''}
function cmpTake(u,team,n){if(cmpNodeWhy(u,team,n))return false;u.perks[team][n.k]=(u.perks[team][n.k]|0)+1;if(team===1&&n.k==='fleet')u.ms++;return true}
function cmpPkName(team,k,lv){lv=lv||1;for(const n of CTREE[team])if(n.k===k&&lv>(n.a|0)&&lv<=(n.a|0)+n.mx)return n.nm;const n=CTREE[team].find(m=>m.k===k);return n?n.nm:k.toUpperCase()}
// the AI picks a node the way it plays: weighted by what it values, a little random; only nodes a player could take
function cmpAIPerk(u,team,R){R=R||Math.random;const av=CTREE[team].filter(n=>!cmpNodeWhy(u,team,n));if(!av.length)return null;let s=0;
 const w=av.map(n=>{let v=n.ai*(1+R()*.7);if(n.k==='fleet'&&u.ms<=1)v*=2;s+=v;return v});let r=R()*s;for(let i=0;i<av.length;i++){r-=w[i];if(r<=0)return av[i]}return av[av.length-1]}
// a side earns an upgrade point for a battle won: the player picks on the tree, the AI picks at once (returns its node)
function cmpPoint(u,team){if(team===u.side){if(CTREE[team].some(n=>!cmpNodeWhy(u,team,n))){u.pend=u.pend||{};u.pend.perk=(u.pend.perk|0)+1}return null}
 const n=cmpAIPerk(u,team);if(n&&cmpTake(u,team,n)){cmpLog(u,CSIDE[team]+' UPGRADE: '+n.nm);return n}return null}

// ---------------- universe ----------------
// a new universe for side (0 brood / 1 VERTX) on difficulty diff, stored in save slot 1-3
function cmpNewUniverse(side,diff,slot,seed){seed=(seed>>>0)||((Math.random()*2147483647)>>>0)||1;
 const R=mulberry32(seed),d=clamp(diff|0,0,DIFF.length-1),np=CMP_NP[d]||CMP_NP[1],n=np[0]+Math.floor(R()*(np[1]-np[0]+1)),me=side?1:0,foe=1-me;
 const used={'O-187':1},pname=()=>{for(let k=0;k<50;k++){const s=cmpName(R,0);if(!used[s]){used[s]=1;return s}}return'X-'+(100+Math.floor(R()*900))};
 const u={v:4,uni:1,id:(((Math.random()*2e9)>>>0).toString(36)+(Date.now()%1e7).toString(36)),side:me,diff:d,sys:cmpName(R,1),seed:seed,slot:slot||1,
  nR:2,planets:[],perks:{0:{},1:{}},cur:0,stats:{bat:0,won:0,lost:0,kills:0,time:0,claims:0},log:[],pend:null,st:'intro',bn:0,surv:{0:[],1:[]},tut:0,at:Date.now(),
  turn:-1,tn:0,ms:CMSBASE,dc:{0:-1,1:-1},dcl:{0:0,1:0}};
 const lay=cmpLayout(n,R);u.nR=lay.nR;const sl=lay.s;
 // O-187 sits on a middle ring; the other slots are shuffled
 const mid=Math.max(0,sl.findIndex(s=>s[0]===Math.floor(lay.nR/2)));const t0=sl[0];sl[0]=sl[mid];sl[mid]=t0;
 for(let i=sl.length-1;i>1;i--){const j=1+Math.floor(R()*i);const t=sl[i];sl[i]=sl[j];sl[j]=t}
 for(let i=0;i<n;i++)u.planets.push({nm:i?pname():'O-187',size:i?(R()<.35?'small':R()<.62?'medium':'big'):'big',look:CMP_LK[Math.floor(R()*CMP_LK.length)],
  owner:'none',orb:sl[i][0],ang:sl[i][1],seed:((R()*2147483647)>>>0)||1,base:null,cq:0,tier:null,tm:0,gm:0});
 // the brood holds O-187 and two more seed worlds (green, not conquered); VERTX holds no world but has the fleet
 const idx=[];for(let i=1;i<n;i++)idx.push(i);for(let i=idx.length-1;i>0;i--){const j=Math.floor(R()*(i+1));const t=idx[i];idx[i]=idx[j];idx[j]=t}
 for(const i of[0,idx[0],idx[1]]){const p=u.planets[i];p.owner='brood';p.tier='g'}
 cmpLog(u,'SEEDS FELL ON O-187, '+u.planets[idx[0]].nm+' AND '+u.planets[idx[1]].nm);cmpLog(u,'VERTX JUMPED IN WITH '+CMSBASE+' MOTHERSHIPS');
 // EXTREME: the AI side already conquered 3 worlds of random tiers (the first black: its Dreadcrown), picked 3 upgrades
 // from its tree, and can call reinforcements from the start. O-187 stays green.
 if(DIFF[d].ext){const w=idx.slice(2,5);
  w.forEach((i,k)=>{const p=u.planets[i];p.owner=cmpOwnS(foe);p.cq=1;const r=R();p.tier=k===0?'b':r<.35?'g':r<.65?'o':r<.85?'r':'b';p.tm=cmpTierMin(p.tier,R);p.gm=Math.floor(R()*6)});
  u.dc[foe]=w[0];const got=[];for(let k=0;k<3;k++){const nd=cmpAIPerk(u,foe,R);if(nd&&cmpTake(u,foe,nd))got.push(nd.nm)}
  cmpLog(u,CSIDE[foe]+' HOLDS 3 CONQUERED WORLDS');cmpLog(u,'ITS DREADCROWN: '+u.planets[w[0]].nm);if(got.length)cmpLog(u,CSIDE[foe]+' HAS '+got.join(', '))}
 return u}
// v3 universes (and any universe missing v4 fields) become v4: owned worlds turn green with their growth as progress,
// VERTX gets its 3 motherships, the player moves next. v3 perk offers become one point to spend on the tree.
function cmpUpgradeUni(u){const v3=(u.v|0)<4;
 for(const p of u.planets){const s=cmpSideOf(p);if(s<0){p.tier=null;p.tm=0;p.gm=0;continue}
  if(v3||!CTIER[p.tier]){p.tier='g';p.tm=0;p.gm=Math.max(p.gm|0,(p.growth|0)*4)}if(p.tm===undefined)p.tm=0;if(p.gm===undefined)p.gm=0}
 if(u.turn===undefined||u.turn===null)u.turn=u.bn>0?u.side:-1;if(u.tn===undefined)u.tn=u.bn>0?1:0;if(!(u.ms>=0))u.ms=CMSBASE;
 if(!u.dc)u.dc={0:-1,1:-1};if(!u.dcl)u.dcl={0:0,1:0};if(!u.stats.claims)u.stats.claims=0;
 if(v3){const pd=u.pend;u.pend=null;if(pd&&pd.perk)u.pend={perk:1};else if(pd&&pd.inv)u.pend={inv:{pi:pd.inv.pi,src:pd.inv.src,by:1-u.side}};
  for(const t of[0,1]){const pk=u.perks[t]||(u.perks[t]={});for(const k in pk)if(!CTREE[t].some(n=>n.k===k))delete pk[k]}
  u.v=4;cmpLog(u,'THE WAR FOR THE SYSTEM BEGINS: TURNS, TIERS, MOTHERSHIPS')}
 return u}
// NEW GAME: create the universe in a slot, save it and show the side's intro
function cmpNewGame(side,diff,slot,tut){const u=cmpNewUniverse(side,diff,slot);u.tut=tut?1:0;CMP.u=u;CMP.sel=-1;CMP.mode='';CMP.res=null;CMP.ai=null;cmpGo('intro')}
// open a universe from a parsed slot object (startLoaded): its running battle, or the screen it was left on
function cmpLoadUni(o,k){const u=uniFrom(o),n=k==='xb1'?1:k==='xb2'?2:k==='xb3'?3:0;if(n)u.slot=n;
 CMP.u=u;CMP.sel=-1;CMP.mode='';CMP.res=null;CMP.anim=null;CMP.carry=null;CMP.ai=null;CMP.roll=null;CMP.tn=-1;UI.conf=null;UI.toasts.length=0;
 if(o.b){deserialize(o.b);G.slot=u.slot;MODE='game';SCR='';UI.place='';UI.menu='';
  const c=slotMeta('xbC');if(!(c&&c.uni&&c.uid===u.id&&c.bn===(G.cmp&&G.cmp.bn)))checkpoint();if(k==='xbC')autosave();
  const pn=G.cmp?G.cmp.pnm:'O-187';if(G.cmp&&G.cmp.mode==='settle')banner('SETTLING '+pn,'BUILD, THEN COMPLETE',UIC.ac);else if(G.pt)banner('THE VANGUARD RETURNS',pn+' - '+fmtT(G.t),UIC.cy);else banner('THE BROOD STIRS',pn+' - '+fmtT(G.t),UIC.ac);sfx('level');return}
 cmpGo(cmpResumeScr(u),k==='xbC');sfx('ui')}
// the screen a universe resumes on: pending things first (the roll, a succession crown, an upgrade pick, an enemy attack)
function cmpResumeScr(u){if(u.st==='lost')return'ulost';if(u.st==='won')return'uwon';if(u.st==='intro')return'intro';const p=u.pend||{};
 if(p.roll)return'roll';if(p.crown)return'crown';if(p.perk)return'tree';if(p.inv)return'invade';return'sysmap'}
// switch campaign screen (title mode); saves the universe on every screen change
function cmpGo(scr,nosave){if((scr==='tree'||scr==='upg'||scr==='perk')&&SCR!==scr)CMP.tn=-1;MODE='title';SCR=scr;UI.conf=null;AU.battle=0;try{PAD.fk=''}catch(e){}if(!nosave)uniSave()}
function cmpMsg(s){CMP.msg=s;CMP.msgT=NOW+4.5}
function cmpPend(u){return u.pend||(u.pend={})}
function cmpPendClr(u,k){if(!u.pend)return;delete u.pend[k];for(const x in u.pend)if(u.pend[x])return;u.pend=null}

// ---------------- conquest, Dreadcrown, claims, holds ----------------
// team takes world pi (battle won or claim): black while under its black limit, else a roll. Returns the roll result.
function cmpConquer(u,pi,team,R){const p=u.planets[pi];p.owner=cmpOwnS(team);p.cq=1;p.gm=0;p.tier=null;
 const t=cmpCount(u,team).b<cmpBlackLim(u,team)?'b':cmpRollTier(R);p.tier=t;p.tm=cmpTierMin(t,R);
 let crown=0;if(t==='b'&&u.dc[team]<0&&!u.dcl[team]){u.dc[team]=pi;crown=1;cmpLog(u,p.nm+' IS THE '+CSIDE[team]+' DREADCROWN')}
 return{team:team,pi:pi,tier:t,min:p.tm,rolled:t==='b'?0:1,crown:crown}}
function cmpCrown(u,team,pi){u.dc[team]=pi;cmpLog(u,CSIDE[team]+' CROWNED '+u.planets[pi].nm);if(team===u.side)cmpMsg(u.planets[pi].nm+' IS YOUR DREADCROWN')}
// team's Dreadcrown fell or its special unit died there (died). Without SUCCESSION a dead unit means: lost for good.
// Otherwise the side crowns another black world (the player picks when there is a choice); with none, the next one.
function cmpDcFall(u,team,died){u.dc[team]=-1;
 if(died&&!(u.perks[team].succ|0)){u.dcl[team]=1;cmpLog(u,CSIDE[team]+' LOST ITS DREADCROWN FOR GOOD');return}
 const bl=cmpOwnList(u,team).filter(i=>cmpTierOf(u.planets[i])==='b');
 if(!bl.length){cmpLog(u,CSIDE[team]+' WILL CROWN ITS NEXT BLACK WORLD');return}
 if(team===u.side&&bl.length>1){cmpPend(u).crown=1;return}
 bl.sort((a,b)=>cmpTmin(u.planets[b])-cmpTmin(u.planets[a]));cmpCrown(u,team,bl[0])}
// did team's special unit die in this battle? (elite agent: eliteState() -> {0:{died},1:{died}}; G.cmp.died as a fallback)
function cmpEliteDied(team){const c=G&&G.cmp;if(c&&c.died&&c.died[team])return true;
 try{if(typeof eliteState!=='function')return false;const s=eliteState();if(!s)return false;
  const t=s[team];if(t===true)return true;if(t&&typeof t==='object')return!!(t.died||t.dead);if(s.died&&typeof s.died==='object')return!!s.died[team]}catch(e){}return false}
// a CLAIM resolves: team takes the free world pi (tier as a conquest). snap = the base built in the settle phase; without
// a settle map (the AI, or no front module) the settle minutes become the world's progress instead. Every world of the
// other side grows by the same minutes. The turn passes.
function cmpClaimResolve(u,pi,team,min,snap){const p=u.planets[pi];min=clamp(min|0,1,CSETMAX);const r=cmpConquer(u,pi,team);
 if(snap&&Array.isArray(snap.b)){p.base={s:team,b:snap.b.slice(0,80),u:Object.assign({},snap.u||{}),x:snap.x||null}}else{p.base=null;p.gm=Math.round(min*(1+.2*(u.perks[team].survey|0)))}
 let n=0;for(const q of u.planets)if(cmpSideOf(q)===1-team){q.gm=(q.gm|0)+min;n++}
 u.stats.claims=(u.stats.claims|0)+1;cmpLog(u,CSIDE[team]+' CLAIMED '+p.nm+' ('+min+' MIN), '+CTIER[r.tier].nm+(n?'. '+n+' '+CSIDE[1-team]+' WORLDS +'+min+' MIN':''));
 u.turn=1-team;u.tn++;cmpPend(u).roll=Object.assign({short:team!==u.side?1:0,claim:1,gm:min,n:n},r);if(u.st==='map')u.st=cmpUniState(u);return r}
// HOLD: every world of team grows CHOLD minutes; the turn passes
function cmpHold(u,team){let n=0;for(const p of u.planets)if(cmpSideOf(p)===team){p.gm=(p.gm|0)+CHOLD;n++}u.turn=1-team;u.tn++;cmpLog(u,CSIDE[team]+' HELD: '+n+' WORLDS +'+CHOLD+' MIN');return n}

// ---------------- the AI side's turn ----------------
// a world's defensive weight in minutes: progress + tier bonus + the Dreadcrown's special unit
function cmpPow(u,i){const p=u.planets[i],t=cmpTierOf(p),s=cmpSideOf(p);return cmpTmin(p)+[0,5,10,20][CTIER[t||'g'].v]+(s>=0&&u.dc[s]===i?12:0)}
// v4.1: THE CAMPAIGN AI WEIGHS EVERY MOVE like a careful player. It estimates its chance in each attack it could make from
// what the system map shows (the world's tier and progress minutes, a Dreadcrown, for the brood the tier of its launch
// world) and from how the attacks of this war went so far (u.aiR, wins and tries of each attacking side: the player sees
// the same battles), then compares the moves in one currency, worlds:
//  - ATTACK: won, the world swings (+1 for it, -1 for the enemy, a Dreadcrown may fall), a brood win also downs a
//    mothership; lost, VERTX loses the mothership. Weakly held worlds (a fresh claim, a green roll) are the best raids, and
//    a world just lost is often one (a counter-attack).
//  - CLAIM: +1 world, but every enemy world grows the settle minutes, so attacks on them get harder.
//  - HOLD: its own worlds grow +5 min, so the enemy's attacks on them get harder (worth most for weak worlds).
//  A move that wins the system comes first; a move that leaves the enemy a sure win next turn comes last.
// Difficulty changes only the judgement (CAIQ): EASY misjudges a lot, fears attacks and misses threats, NORMAL misjudges a
// little, HARD/EXTREME weigh it exactly. Returns {a:'attack'|'claim'|'hold', pi, src, min, s}.
// CAIP: the attacker's chance by the world's power (cmpPow), drop = VERTX from orbit, met = brood meteors (+ the launch
// world's tier). Measured in AI-vs-AI front battles (v4.0), rounded; the war record (u.aiR) corrects it as the war goes on.
const CAIP={drop:[[0,.6],[10,.55],[25,.52],[50,.48],[90,.38]],met:[[0,.5],[10,.42],[25,.22],[50,.08],[90,.04]],src:{g:0,o:.03,r:.06,b:.1}};
const CAIQ=[{nz:.55,fear:.7,see:.6},{nz:.22,fear:.9,see:.9},{nz:0,fear:1,see:1},{nz:0,fear:1,see:1}],CAIWIN=40,CAISTALL=1,CAIGOAL=.3,CAICLM=.6,CAIRET=.3;
function cmpLerp(P,x){if(x<=P[0][0])return P[0][1];for(let i=1;i<P.length;i++)if(x<=P[i][0]){const a=P[i-1],c=P[i];return a[1]+(c[1]-a[1])*(x-a[0])/(c[0]-a[0])}return P[P.length-1][1]}
// the best launch world of the brood: the highest tier (more meteors), then the most progress
function cmpAISrc(u,team){if(team!==0)return-1;const mine=cmpOwnList(u,0);if(!mine.length)return-1;const sv=i=>CTIER[cmpTierOf(u.planets[i])||'g'].v*100+cmpPow(u,i);let s=mine[0];for(const i of mine)if(sv(i)>sv(s))s=i;return s}
// team's chance to take world pi (src: the brood's launch world), with pw = the world's power (default: as it is now)
function cmpAIOdds(u,team,pi,src,pw){if(pw===undefined)pw=cmpPow(u,pi);let p=team?cmpLerp(CAIP.drop,pw):cmpLerp(CAIP.met,pw)+(src>=0?CAIP.src[cmpTierOf(u.planets[src])||'g']:0);
 const r=u.aiR&&u.aiR[team];if(r&&r.n)p*=clamp((r.w+1.5)/(r.e+1.5),.55,1.6);return clamp(p,.02,.92)}
// a battle of the war is over (attacker team, world pi before it changes hands, won by the attacker?): the war record
function cmpAIBattle(u,team,pi,win,src){const R=u.aiR||(u.aiR={0:{n:0,w:0,e:0},1:{n:0,w:0,e:0}}),r=R[team],o=r.n?(r.w+1.5)/(r.e+1.5):1,p=cmpAIOdds(u,team,pi,src===undefined?cmpAISrc(u,team):src)/clamp(o,.55,1.6);
 r.n++;r.e=Math.round((r.e+p)*100)/100;if(win){r.w++;u.aiL={t:1-team,pi:pi,tn:u.tn|0}}}
function cmpAIDecide(u,team){const foe=1-team,K=CAIQ[clamp(u.diff|0,0,CAIQ.length-1)],R=Math.random,mine=cmpOwnList(u,team),theirs=cmpOwnList(u,foe),free=cmpFree(u);
 const nz=()=>1+K.nz*(R()*2-1),need=cmpVxNeed(u),nV=team?mine.length:theirs.length,nB=team?theirs.length:mine.length,ms=u.ms,src=cmpAISrc(u,team),fsrc=cmpAISrc(u,foe);
 const vxWins=(v,b)=>b<=0||(v>=need&&v>=b),msV=m=>m<=1?CAIWIN:m===2?1.6:.8;
 // the race: worlds VERTX still has to gain (its goal) - VERTX wants it smaller, the brood bigger (CAIGOAL per world)
 const D=(v,b)=>Math.max(0,need-v,b-v),gD=(v,b)=>(D(nV,nB)-D(v,b))*CAIGOAL*(team?1:-1);
 // what the holder of world i loses if it falls (in worlds: it and the enemy's gain, a Dreadcrown, a VERTX mothership)
 const stake=i=>2+(u.dc[cmpSideOf(u.planets[i])]===i?.8:0)+(cmpSideOf(u.planets[i])===1?msV(ms):0);
 // the enemy's chance to win the system on its next turn, after a move that leaves v VERTX worlds, b brood worlds, m
 // motherships and f free worlds (VERTX: a claim or a won attack that reaches the goal; the brood: downing the last ship)
 const threat=(v,b,m,f)=>{if(m<=0||vxWins(v,b))return 0;if(foe===1){if(f>0&&vxWins(v+1,b))return 1;let t=0;if(vxWins(v+1,b-1))for(const i of mine)t=Math.max(t,cmpAIOdds(u,1,i));return t}
  if(m>1)return 0;let t=0;for(const i of mine)t=Math.max(t,cmpAIOdds(u,0,i,fsrc));return t};
 const tW=CAIWIN*K.see;
 // HOLD: the enemy's best chances on my worlds drop as they grow
 let hv=.15;for(const i of mine){const pw=cmpPow(u,i);hv+=(cmpAIOdds(u,foe,i,fsrc,pw)-cmpAIOdds(u,foe,i,fsrc,pw+CHOLD))*stake(i)*.8}
 // no free world left: holding only passes the turn, and the side that does not attack cannot win
 if(!free.length)hv-=CAISTALL;
 let best={a:'hold',s:(hv-tW*threat(nV,nB,ms,free.length))*nz()};
 // ATTACK every enemy world; VERTX needs a mothership, the brood a world to launch from
 if(theirs.length&&(team===1?ms>0:mine.length>0))for(const i of theirs){const p=cmpAIOdds(u,team,i,src);
  let g,l,tw=0;
  if(team===1){g=vxWins(nV+1,nB-1)?CAIWIN:stake(i)+.25+gD(nV+1,nB-1);l=ms-1<=0?CAIWIN:msV(ms)+.25;tw=threat(nV+1,nB-1,ms,free.length)*p+threat(nV,nB,ms-1,free.length)*(1-p)}
  else{g=ms-1<=0?CAIWIN:stake(i)+.25+gD(nV-1,nB+1);l=.25;tw=threat(nV-1,nB+1,ms-1,free.length)*p+threat(nV,nB,ms,free.length)*(1-p)}
  // a world it lost lately: retake it before the new holder digs in (a counter-attack)
  const L=u.aiL,re=L&&L.t===team&&L.pi===i&&(u.tn|0)-L.tn<=3?CAIRET:0;
  const s=(p*(g+re)*K.fear-(1-p)*l-tW*tw)*nz();if(s>best.s)best={a:'attack',pi:i,src:src,s:s,why:g>=CAIWIN?'IT GOES FOR THE WIN':tw<threat(nV,nB,ms,free.length)-.2?'TO STOP YOUR WIN':re?'A COUNTER-ATTACK':cmpPow(u,i)<12?'A RAID ON A WEAK WORLD':''}}
 // CLAIM: a world now, but every enemy world grows the settle minutes (my later attacks there get harder)
 if(free.length){const m=cmpAISettle(u,team);let fc=0;for(const i of theirs){const pw=cmpPow(u,i);fc+=(cmpAIOdds(u,team,i,src,pw)-cmpAIOdds(u,team,i,src,pw+m))*stake(i)*.5}
  const v2=nV+(team?1:0),b2=nB+(team?0:1),win=team===1&&vxWins(v2,b2);
  const s=((win?CAIWIN:CAICLM+gD(v2,b2))-fc-tW*threat(v2,b2,ms,free.length-1))*nz();if(s>best.s)best={a:'claim',pi:cmpAIClaimPick(u,free,R),min:m,s:s}}
 return best}
// settle time: EASY short and careless, NORMAL roughly judged, HARD/EXTREME judged: short when the enemy holds many worlds
// (each of them grows as much), and short when the claimed world turns BLACK anyway (it starts with 20-30 minutes)
function cmpAISettle(u,team){const foeN=Math.max(1,cmpOwnList(u,1-team).length),blk=cmpCount(u,team).b<cmpBlackLim(u,team),j=blk?clamp(Math.round(2+10/foeN),2,8):clamp(Math.round(4+26/foeN),4,25);
 if(u.diff===0)return clamp(Math.round(2+Math.random()*7),1,CSETMAX);if(u.diff===1)return clamp(Math.round(j*(.7+Math.random()*.5)),2,CSETMAX);return j}
function cmpAIClaimPick(u,free,R){let b=free[0],bs=-1;for(const i of free){const s=({small:1,medium:1.4,big:1.8}[u.planets[i].size]||1)*(.6+R()*.8);if(s>bs){bs=s;b=i}}return b}
// runs while the system map shows the AI's turn: think, show the choice, then resolve it
function cmpAITick(dt){const u=CMP.u,ai=1-u.side;let A=CMP.ai;if(!A||A.tn!==u.tn)A=CMP.ai={t:0,tn:u.tn,dec:null};A.t+=dt;
 if(!A.dec&&A.t>=CAI_T0){A.dec=cmpAIDecide(u,ai);if(A.dec.pi>=0)CMP.sel=A.dec.pi;sfx(A.dec.a==='attack'?'warn':'ui')}
 if(A.dec&&A.t>=CAI_T0+CAI_T1)cmpAIResolve(u,ai,A.dec)}
function cmpAIResolve(u,ai,d){CMP.ai=null;const P=d.pi>=0?u.planets[d.pi]:null;
 if(d.a==='attack'&&P){u.pend={inv:{pi:d.pi,src:d.src,by:ai}};CMP.it=NOW;cmpLog(u,CSIDE[ai]+' ATTACKS '+P.nm);cmpGo('invade');sfx('alarm');return}
 if(d.a==='claim'&&P){cmpClaimResolve(u,d.pi,ai,d.min,null);CMP.sel=d.pi;cmpGo('roll');return}
 const n=cmpHold(u,ai);cmpMsg(CSIDE[ai]+' HOLDS: '+n+' WORLDS +'+CHOLD+' MIN');sfx('evolve');uniSave()}

// ---------------- battle setup ----------------
function cmpActive(){return!!(G&&G.cmp&&CMP.u&&G.cmp.uid===CMP.u.id)}
// start the battle (or the settle phase) of action D = {pi, kind 'home'|'attack'|'defend'|'claim', src (the brood attacker's
// source world, -1 none), carry (unit types the player brings), by (the team whose action it is), first (the O-187 opener),
// mode 'battle'|'settle', min (settle minutes)}.
// Hand-off in CMP.next (and G.cmp) for the front agent: hold (team holding the world; the claimer in a settle), att (the
// attacker, -1 in a settle), tier 'g'|'o'|'r'|'b' (the holder's tier, null in a settle), tmin (holder progress minutes),
// home 0|1 (the world is the holder's Dreadcrown), mode, settle {team,min} or null, inv 'drop'|'meteor' (how the attacker
// arrives), src {pi,nm,tier,min,str 0..1} of the brood attacker's source world or null, elite {0,1} (that side's special
// unit lives on its Dreadcrown), ms (VERTX motherships left), base (the holder's saved base or null), perks (universe perks).
function cmpStartBattle(D){const u=CMP.u,pi=D.pi,p=u.planets[pi],me=u.side,foe=1-me,settle=D.mode==='settle';
 let hold=cmpSideOf(p);if(settle)hold=D.by;else if(hold<0)hold=1-D.by;const att=settle?-1:1-hold;
 const sp=D.src>=0&&u.planets[D.src]&&cmpSideOf(u.planets[D.src])===att?u.planets[D.src]:null,sm=sp?cmpTmin(sp):0;
 const src=sp?{pi:D.src,nm:sp.nm,tier:cmpTierOf(sp),min:sm,str:Math.round(clamp(sm/30,0,1)*100)/100}:null;
 const tmin=settle?0:cmpTmin(p),hg=cmpGrowEq(tmin),ag=cmpGrowEq(sm);
 const cr={0:[],1:[]};if(!settle){cr[me]=(D.carry||[]).slice(0,6);if(u.perks[foe][foe?'vets':'carry'])cr[foe]=cmpAutoCarry(u.surv[foe]||[])}
 if(u.pend&&u.pend.inv&&u.pend.inv.pi===pi&&D.kind==='defend')cmpPendClr(u,'inv');
 u.bn++;u.cur=pi;if(!settle)u.stats.bat++;if(u.st==='intro')u.st='map';CMP.res=null;CMP.anim=null;CMP.ai=null;
 CMP.next={uid:u.id,bn:u.bn,pi:pi,pnm:p.nm,kind:D.kind,hold:hold,att:att,by:D.by,first:D.first?1:0,hg:hg,src:src,ag:ag,carry:cr,
  base:!settle&&p.base&&p.base.s===hold?p.base:null,rfv:{0:cmpRfV(u,0),1:cmpRfV(u,1)},
  tier:settle?null:cmpTierOf(p),tmin:tmin,home:!settle&&u.dc[hold]===pi?1:0,mode:settle?'settle':'battle',settle:settle?{team:D.by,min:clamp(D.min|0,1,CSETMAX)}:null,
  inv:settle?null:att===0?'meteor':'drop',elite:{0:u.dc[0]>=0,1:u.dc[1]>=0},ms:u.ms,perks:u.perks};
 const tut=me===0&&u.tut&&u.bn===1?1:0;
 try{newMatch({side:me,diff:u.diff,seed:p.seed,size:p.size,slot:u.slot,perks:u.perks,carry:cr[me],kind:D.kind,foeGrowth:foe===hold?hg:ag,tut:tut})}finally{CMP.next=null}
 if(MODE==='game'&&!G.pre){if(settle)banner('SETTLE '+p.nm,'BUILD WHAT YOU NEED, THEN COMPLETE',UIC.ac);else if(att===0)banner('METEORS ON '+p.nm,'THE BROOD FALLS FROM THE SKY',UIC.ac);
  else banner(D.first?'THE BROOD AWAKENS':'DEFEND '+p.nm,p.nm+' - VERTX ARRIVES IN '+fmtT(G.vxT),UIC.ac)}}
// newMatch hook (after both starting forces exist, before the head start begins): campaign battle setup
function cmpMatchInit(o){const N=CMP.next;G.cmp=null;G.rf=null;G.rfq=[];G.rfh=[];if(!N||!CMP.u||N.uid!==CMP.u.id)return;
 // key Y calls reinforcements (added at runtime so the key maps stay with their owners; a key already taken wins)
 if(!BKEYS.KeyY)BKEYS.KeyY='rfcall';if(!HKEYS.KeyY)HKEYS.KeyY='rfcall';
 const c=G.cmp={uid:N.uid,bn:N.bn,pi:N.pi,pnm:N.pnm,kind:N.kind,hold:N.hold,att:N.att,by:N.by,first:N.first,hg:N.hg,src:N.src,ag:N.ag,rfv:N.rfv,arr:null,
  tier:N.tier,tmin:N.tmin,home:N.home,mode:N.mode,settle:N.settle,inv:N.inv,elite:N.elite,ms:N.ms};
 const front=typeof frontMatchInit==='function';
 if(N.mode!=='settle'){G.rf={0:{t:rr(150,300),on:0,w:0,n:0,hold:0},1:{t:rr(150,300),on:0,w:0,n:0,hold:0}};
  // the holder's base: what it left here (the front module adds the progress of its tier and growth on top)
  if(N.base){typeof frontPreBase==='function'&&frontPreBase(N);cmpRestore(N.hold,N.base)}
  // fallback until the front module exists: the v3 rules from a growth level (head start, a grown base, starting extras)
  if(!front){G.vxT=Math.max(120,HEADSTART+60*(G.perks[0].shards|0)+(N.hold===0?60:-60)*N.hg);if(!N.base)cmpGrowBase(N.hold,N.hg);
   const arr=[];if(N.hold===0){G.bio+=30*N.hg;G.h.cr+=80*N.ag;for(let i=0;i<N.ag;i++)arr.push('marine')}else{G.h.cr+=60*N.hg;G.bio+=40*N.ag;cmpSpawnNear(0,Array(N.ag).fill('skitter'))}
   if(arr.length)c.arr=arr}
  // carried units: brood ones wake beside the hive, VERTX veterans ride the first drop
  const cr=N.carry||{};cmpSpawnNear(0,cr[0]||[]);const arr=c.arr||[];for(const t of cr[1]||[])if(DEF[t])arr.push(t);if(arr.length)c.arr=arr}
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
 for(const it of base.b||[]){const t=it[0],d=DEF[t],x=it[1],y=it[2];if(!d||!d.bld||d.t!==team||t==='heart'||d.boss||CMP_NOBASE[t])continue;
  if(d.max&&countType(t,team)>=d.max)continue;if(team===1&&!cmpVxOk(t,x,y))continue;if(!cmpSpotOk(t,x,y))continue;cmpPlace(t,x,y)}
 if(team===0){creepMark(0,0,WW,WH);creepFlush();if(base.ug&&typeof ugRestore==='function')ugRestore(base.ug)}else vxHQ();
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
function cmpSnapBase(team){const b=[],u={};for(const e of ENTS){if(e.dead||e.gone||e.t!==team||e.sp||e.elite||e.d.boss||CMP_NOBASE[e.type]===2)continue;
  if(e.d.bld){if(e.type!=='heart'&&e.prog>=1&&b.length<80&&!e.d.ug&&e.type!=='mgate')b.push([e.type,Math.round(e.x),Math.round(e.y)]);continue}
  if(CMP_NOBASE[e.type])continue;u[e.type]=(u[e.type]|0)+1}
 const o={s:team,b:b,u:u,x:typeof frontBaseX==='function'?frontBaseX(team):null};if(team===0&&typeof ugSnap==='function'){const s=ugSnap();if(s)o.ug=s}return o}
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
// cmpOnBattleEnd(won): won=1 if the PLAYER won. The winner holds the world (a conquest sets its tier), its base and both
// sides' survivors are kept; a destroyed VERTX mothership costs the fleet one; a dead special unit costs the Dreadcrown.
// The winner gets an upgrade point. The turn passes from the side that acted (the opener's winner moves first).
function cmpOnBattleEnd(won){if(!cmpActive())return;const u=CMP.u,c=G.cmp,pi=c.pi,p=u.planets[pi];if(!p||c.mode==='settle')return;
 const me=u.side,W=won?me:1-me,hold=c.hold,by=c.by!=null?c.by:(c.kind==='attack'?me:1-me);
 const msLost=!!(G.msDead||(G.ms&&G.ms.dead)||c.msLost),died=!!c.home&&cmpEliteDied(hold),wasDc=u.dc[hold]===pi;
 p.base=cmpSnapBase(W);u.surv={0:cmpSurv(0),1:cmpSurv(1)};
 typeof wvIntelEnd==='function'&&wvIntelEnd(u,p);// what the player saw here, for the INTEL card (07w_view)
 const R={won:won?1:0,pnm:p.nm,pi:pi,W:W,hold:hold,chg:cmpSideOf(p)!==W?1:0,ms:0,died:died?1:0,roll:null,pk:null,dcf:0,st:'map',pt:0};
 if(c.att===0||c.att===1)cmpAIBattle(u,c.att,pi,W===c.att,c.src?c.src.pi:-1);// the war record (before the world changes hands)
 if(msLost){u.ms=Math.max(0,u.ms-1);R.ms=1;cmpLog(u,'A VERTX MOTHERSHIP WAS DESTROYED ('+u.ms+' LEFT)')}
 if(R.chg){R.roll=cmpConquer(u,pi,W);if(wasDc){R.dcf=1;cmpDcFall(u,hold,died)}}
 else if(died&&wasDc){R.dcf=1;cmpDcFall(u,hold,true)}
 u.stats.kills+=G.stats.kills|0;u.stats.time+=G.stats.time||0;if(won)u.stats.won++;else u.stats.lost++;
 R.pk=cmpPoint(u,W);R.pt=W===me&&u.pend&&u.pend.perk?1:0;
 cmpLog(u,won?(R.chg?'TOOK '+p.nm:'HELD '+p.nm):(R.chg?CSIDE[W]+' TOOK '+p.nm:'FAILED TO TAKE '+p.nm));
 R.st=u.st=cmpUniState(u);u.turn=c.first?W:1-by;u.tn++;
 if(R.roll&&u.st==='map')cmpPend(u).roll=Object.assign({short:W!==me?1:0},R.roll);
 if(u.st!=='map')u.pend=null;
 CMP.res=R;CMP.sel=pi;CMP.mode='';CMP.ai=null;uniSave()}
// the front's frontSettleDone(snapshot) calls this when a claim's settle phase is COMPLETE: the world becomes team's
function cmpSettleDone(team,snap){if(!cmpActive()||G.cmp.mode!=='settle')return false;const u=CMP.u,c=G.cmp,s=c.settle||{team:u.side,min:10};
 if(team===undefined||team===null||team<0)team=s.team;if(!(snap&&Array.isArray(snap.b)))snap=cmpSnapBase(team);
 u.stats.time+=G.stats.time||0;cmpClaimResolve(u,c.pi,team,s.min,snap);
 G.over=1;G.won=1;G.cmp=null;CMP.res=null;CMP.sel=c.pi;UI.place='';UI.menu='';selectOnly([]);cmpGo(cmpResumeScr(u));sfx('level');return true}
// the CONTINUE button of the battle end screen
function cmpEndContinue(won){if(!cmpActive()){MODE='title';SCR='main';AU.battle=0;return}const u=CMP.u,R=CMP.res;
 if(R&&R.pk&&R.W!==u.side)cmpMsg(CSIDE[R.W]+' GAINED '+R.pk.nm);
 cmpGo(cmpResumeScr(u))}
// battle saves keep the campaign battle in G.cmp (saved with G), so nothing extra is needed here
function cmpSaveData(){return null}
function cmpLoadData(d){}
// end-screen lines for a campaign battle: [lines], color
function cmpEndLines(won){const R=CMP.res;if(!R||!cmpActive())return null;const u=CMP.u,me=u.side,l=[];
 if(won)l.push(R.chg?R.pnm+' IS NOW A '+CSIDE[me]+' WORLD':R.pnm+' HOLDS');else l.push(R.chg?R.pnm+' FALLS TO '+CSIDE[1-me]:'THE ATTACK ON '+R.pnm+' FAILED');
 if(R.ms)l.push('A VERTX MOTHERSHIP IS DOWN: '+u.ms+' LEFT');
 if(R.died)l.push((R.hold?'THE COMMANDER':'THE EMPRESS')+' IS DEAD');
 if(R.dcf)l.push(R.hold===me?'YOUR DREADCROWN IS LOST'+(u.dcl[me]?' FOR GOOD':''):CSIDE[R.hold]+' LOST ITS DREADCROWN');
 if(R.pk)l.push(CSIDE[1-me]+' GAINS '+R.pk.nm);else if(R.pt)l.push('+1 UPGRADE POINT');
 const vh='VERTX HOLDS '+cmpCount(u,1).n+' WORLDS TO '+cmpCount(u,0).n;
 if(R.st==='lost')l.push(me?'NO MOTHERSHIPS LEFT. THE BOARD GIVES UP':cmpCount(u,0).n?vh+': THE SYSTEM IS LOST':'NO WORLDS LEFT. THE BROOD IS GONE');
 else if(R.st==='won')l.push(me?(cmpCount(u,0).n?vh+': THE SYSTEM IS YOURS':'THE BROOD HOLDS NO WORLD. THE SYSTEM IS YOURS'):'ALL MOTHERSHIPS DOWN. VERTX FLEES THE SYSTEM');
 return l}
// the end screen story line for this planet (the skirmish text names O-187 and assumes the brood holds it)
function cmpEndText(t,won){const R=CMP.res,me=CMP.u.side,pn=R.pnm;t=t.replace('O-187',pn);
 if(!won&&me===0&&!R.chg)t='THE HEART AND THE QUEEN ARE DEAD. PURGE CHARGES BURN THE ROOTMAT. '+pn+' STAYS IN VERTX HANDS.';
 if(!won&&me===1&&R.chg)t='THE MOTHERSHIP BURNS UP IN THE SKY OF '+pn+'. THE BROOD TAKES THE WORLD.';
 if(won&&me===0&&!R.chg)t='THE VANGUARD BREAKS APART IN ORBIT. '+pn+' STAYS A BROOD WORLD. ALL HAIL THE QUEEN.';
 if(won&&me===1&&!R.chg)t='THE BROOD ASSAULT IS BROKEN. '+pn+' STAYS IN VERTX HANDS.';
 return t}
function cmpEndSub(){const R=CMP.res;if(!R)return'';const p=CMP.u.pend||{};return R.st==='lost'?'THE UNIVERSE IS LOST':R.st==='won'?'THE SYSTEM IS YOURS':p.roll?'TO THE TIER ROLL':p.crown?'CROWN A NEW DREADCROWN':p.perk?'CHOOSE AN UPGRADE':'TO THE SYSTEM MAP'}
function cmpRetryOk(){if(!cmpActive())return true;const m=slotMeta('xbC');return!!(m&&m.uni&&m.uid===CMP.u.id&&m.bn===G.cmp.bn)}

// ---------------- sounds (campaign screens) ----------------
function cmpSnd(n){try{if(!AU.ok||auLv('sfx')<=0||!AU.ctx||AU.ctx.state!=='running')return;const t=AU.ctx.currentTime;
 switch(n){case'tick':osc('square',1250,900,t,.022,.045);break;
  case'stop':osc('square',240,110,t,.14,.12);nz(t,.09,.14,'lowpass',900,200);break;
  case'win':osc('square',523,523,t,.09,.09);osc('square',784,784,t+.09,.16,.09);break;
  case'jack':[523,659,784,1047,1319].forEach((f,i)=>osc('square',f,f,t+i*.065,.12,.075));osc('triangle',1047,1047,t+.34,.45,.08);break;
  case'black':osc('sawtooth',98,38,t,.8,.14);nz(t,.7,.24,'lowpass',700,60);osc('square',62,40,t+.05,.6,.08);break;
  case'crown':[392,523,659,784,1047].forEach((f,i)=>osc('triangle',f,f*1.003,t+i*.11,.4,.085));break;
  case'turn':osc('triangle',330,660,t,.12,.08);osc('triangle',660,990,t+.1,.14,.06);break;
  case'lever':nz(t,.12,.12,'bandpass',1400,500,null,3);osc('square',180,90,t+.05,.08,.06);break}}catch(e){}}

// ---------------- small pixel art for the campaign screens ----------------
const CSKULL=['0111110','1111111','1001001','1001001','1110111','0111110','0101010'];
// the Dreadcrown skull (7x7 at scale sc), eyes and nose dark so it reads on any background
function cmpSkull(x,y,col,sc){sc=sc||1;if(uiSkull(x,y,col,sc))return;x=Math.round(x);y=Math.round(y);ctx.fillStyle=UIC.sh;
 for(let j=0;j<7;j++)for(let i=0;i<7;i++)if(CSKULL[j][i]==='1'){ctx.fillRect(x+i*sc-sc,y+j*sc,sc,sc);ctx.fillRect(x+i*sc+sc,y+j*sc,sc,sc);ctx.fillRect(x+i*sc,y+j*sc+sc,sc,sc)}
 for(let j=0;j<7;j++)for(let i=0;i<7;i++){if(CSKULL[j][i]==='1'){ctx.fillStyle=j<2&&i<3?'#ffffff':col;ctx.fillRect(x+i*sc,y+j*sc,sc,sc)}else if(j>=2&&j<=4&&i>0&&i<6){ctx.fillStyle=j<4&&((NOW*2)|0)%2?'#ff5fae':'#14051f';ctx.fillRect(x+i*sc,y+j*sc,sc,sc)}}}
function cmpLock(x,y,col){x=Math.round(x);y=Math.round(y);ctx.fillStyle=UIC.sh;ctx.fillRect(x-1,y-1,7,8);ctx.fillStyle=col;ctx.fillRect(x+1,y,3,1);ctx.fillRect(x,y+1,1,2);ctx.fillRect(x+4,y+1,1,2);ctx.fillRect(x,y+3,5,3);ctx.fillStyle=UIC.sh;ctx.fillRect(x+2,y+4,1,1)}
// a VERTX mothership icon (13x6); on=0 draws a lost one (dark, red cross)
function cmpMsIcon(x,y,on){x=Math.round(x);y=Math.round(y);const R=['....aaaaa....','..bbbbbbbbb..','bbbbbbbbbbbbb','.ccccccccccc.','...l.l.l.l...'];
 const C=on?{a:'#c9f8ff',b:'#6aa8c8',c:'#2a4a66',l:((NOW*4)|0)%2?'#4fe3ff':'#c9f8ff'}:{a:'#4a4458',b:'#363044',c:'#221c2e',l:'#221c2e'};
 ctx.fillStyle=UIC.sh;ctx.fillRect(x,y+1,13,5);for(let j=0;j<5;j++)for(let i=0;i<13;i++){const k=R[j][i];if(k==='.')continue;ctx.fillStyle=C[k];ctx.fillRect(x+i,y+j,1,1)}
 if(!on){ctx.fillStyle='#ff3b4a';for(let i=0;i<5;i++){ctx.fillRect(x+4+i,y+i,1,1);ctx.fillRect(x+8-i,y+i,1,1)}}}
// the VERTX fleet: one icon per mothership (lost ones crossed out), right-aligned at x; returns the width
function cmpFleet(x,y,u){const n=Math.max(cmpMsMax(u),u.ms),w=n*15-2;for(let i=0;i<n;i++)cmpMsIcon(x-w+i*15,y,i<u.ms);return w}
// tier chip "LEVEL RED" (al 0 left, 1 center, 2 right); returns its width
function cmpChip(x,y,s,t,al){const T=CTIER[t]||CTIER.g,w=tw(s)+6;if(al===1)x-=w>>1;else if(al===2)x-=w;x=Math.round(x);y=Math.round(y);
 ctx.fillStyle=UIC.sh;ctx.fillRect(x-1,y-1,w+2,11);ctx.fillStyle=T.c;ctx.fillRect(x,y,w,9);rectO(x,y,w,9,t==='b'?'#9a90b0':T.c2);
 txt(s,x+3,y+2,t==='b'?T.c2:t==='r'?'#fff1f2':'#0c0612');return w}
// a small tier bar under a planet on the map
function cmpTierMark(x,y,t){if(uiTierMark(x,y,t))return;const T=CTIER[t]||CTIER.g;x=Math.round(x);y=Math.round(y);ctx.fillStyle=UIC.sh;ctx.fillRect(x-5,y-1,11,5);
 ctx.fillStyle=t==='b'?'#b8aed0':T.c2;ctx.fillRect(x-4,y,9,3);ctx.fillStyle=T.c;ctx.fillRect(x-3,y+1,7,1)}
function cmpTierBn(t,team){return t==='o'?'+10% HEALTH AND DAMAGE':t==='r'?'+15% HEALTH AND DAMAGE, +25 CAPACITY':t==='b'?'+25% HEALTH AND DAMAGE, +50 CAPACITY, '+(team?'ARMOR BAR':'+50% REGEN, +20% SPEED'):'NO BONUS'}
const CMETN={g:2,o:3,r:4,b:6};
const CMP_TC={};
// a planet; a Dreadcrown gets a purple tint and a pulsing purple aura
function cmpPlanet(x,y,r,p,t,dc){if(!dc){artDrawPlanet(ctx,x,y,r,p.look,p.seed,p.owner,t);uiPlHalo(x,y,r,ART_OWN[p.owner]?ART_OWN[p.owner][0]:ART_ATM[p.look]||'#b0a0a0',.8);return}
 const sz=r*2+9,q=UIQ;let c=CMP_TC[r+'@'+q];if(!c){c=CMP_TC[r+'@'+q]=mkCv(sz*q,sz*q);c.k2=cx2d(c)}const k=c.k2;k.setTransform(1,0,0,1,0,0);k.globalCompositeOperation='source-over';k.clearRect(0,0,sz*q,sz*q);k.setTransform(q,0,0,q,0,0);
 artDrawPlanet(k,r+4,r+4,r,p.look,p.seed,p.owner,t,q);k.globalCompositeOperation='source-atop';k.globalAlpha=.42;k.fillStyle=CDC;k.fillRect(0,0,sz,sz);k.globalAlpha=1;k.globalCompositeOperation='source-over';
 const gr=Math.round(r*1.9);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.32+.14*Math.sin(NOW*2.4);ctx.drawImage(glowSpr(gr,CDC),Math.round(x-gr),Math.round(y-gr));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 ctx.drawImage(c,Math.round(x-r-4),Math.round(y-r-4),sz,sz);uiPlHalo(x,y,r,CDC2,.9)}
// a line of 1 px dots from a to b (dash: gap between dots, off: animation offset)
function cmpDots(ax,ay,bx,by,col,dash,off,a0,b0){const d=Math.hypot(bx-ax,by-ay)||1;ctx.fillStyle=col;for(let s=(a0||0)+(off||0)%dash;s<d-(b0||0);s+=dash)ctx.fillRect(Math.round(ax+(bx-ax)*s/d),Math.round(ay+(by-ay)*s/d),1,1)}
function cmpLine(ax,ay,bx,by,col){const n=Math.max(Math.abs(bx-ax),Math.abs(by-ay))|0;ctx.fillStyle=col;for(let i=0;i<=n;i++){const f=n?i/n:0;ctx.fillRect(Math.round(ax+(bx-ax)*f),Math.round(ay+(by-ay)*f),1,1)}}
// an upgrade tree icon centred at cx,cy that fits a box of w x h
function cmpIcon(sp,cx,cy,w,h){if(sp==='#skull'){cmpSkull(cx-3,cy-4,CDC2,1);return}
 // hivelings: the unit sprite once it exists, else three small workers
 if(sp==='#hivel'){if(SPR.hiveling){cmpIcon('hiveling',cx,cy,w,h);return}for(const q of[[-4,2],[4,2],[0,-3]]){const x=Math.round(cx+q[0]),y=Math.round(cy+q[1]);
  ctx.fillStyle='#3a0c2a';ctx.fillRect(x-3,y+1,1,2);ctx.fillRect(x+2,y+1,1,2);ctx.drawImage(artDisc(3,'#5a1a4a'),x-3,y-3);ctx.drawImage(artDisc(2,'#ff8fd0'),x-2,y-2);ctx.fillStyle='#120408';ctx.fillRect(x-1,y-1,1,1);ctx.fillRect(x+1,y-1,1,1)}return}
 if(sp==='#black'){ctx.drawImage(artDisc(6,'#b8aed0'),Math.round(cx-6),Math.round(cy-6));ctx.drawImage(artDisc(5,'#0a070f'),Math.round(cx-5),Math.round(cy-5));ctx.fillStyle='#3a3050';ctx.fillRect(Math.round(cx-3),Math.round(cy-3),2,1);return}
 if(sp==='#fleet'){cmpMsIcon(cx-6,cy-5,1);cmpMsIcon(cx-6,cy+1,1);return}if(sp==='#ms'){cmpMsIcon(cx-6,cy-3,1);return}
 const s=SPR[sp];if(!s)return;const k=Math.min(1,w/s.w,h/s.h),img=s.f[((NOW*3)|0)%s.f.length];
 if(k>=1){ctx.drawImage(img,Math.round(cx-s.w/2),Math.round(cy-s.h/2));return}const sm=ctx.imageSmoothingEnabled;ctx.imageSmoothingEnabled=true;
 ctx.drawImage(img,Math.round(cx-s.w*k/2),Math.round(cy-s.h*k/2),Math.round(s.w*k),Math.round(s.h*k));ctx.imageSmoothingEnabled=sm}

// ---------------- system map geometry ----------------
function cmpGeo(full){const u=CMP.u,g={},hh=37;
 if(L.land){const rw=clamp(Math.floor(W*.34),150,200);g.land=1;g.x0=SAFE.l;g.x1=full?W-SAFE.r:W-rw-SAFE.r-6;g.y0=L.top+hh;g.y1=H-SAFE.b-(full?12:2);g.rx0=g.x1+4;g.rw=rw}
 else{g.land=0;g.by=H-SAFE.b-bH()*2-12;g.py=g.by-52;g.x0=SAFE.l;g.x1=W-SAFE.r;g.y0=L.top+hh;g.y1=full?H-SAFE.b-14:g.py-4}
 // the orbits fill the box: flattened on wide screens, tall on portrait phones
 const Rx=(g.x1-g.x0)/2-10,Ry=(g.y1-g.y0)/2-10,tilt=clamp(Ry/Math.max(1,Rx),.55,1.5);g.cx=(g.x0+g.x1)/2;g.cy=(g.y0+g.y1)/2;
 g.rx=Math.min(Rx,Ry/tilt);g.ry=g.rx*tilt;g.nR=u.nR||5;const n=u.planets.length;g.sc=clamp(Math.min(g.rx,g.ry)/70,.8,1.7)*(n>20?.72:n>12?.86:1);return g}
function cmpRing(g,i){const s=.24+.76*(i+1)/g.nR;return[g.rx*s,g.ry*s]}
function cmpPPos(g,p,t){const r=cmpRing(g,p.orb),a=p.ang+t*.04/(1+p.orb*.5);return[g.cx+Math.cos(a)*r[0],g.cy+Math.sin(a)*r[1],Math.max(3,Math.round((CMP_PR[p.size]||5)*g.sc))]}
function cmpBg(){artSpaceBg(ctx,0,0,W,H,NOW*.8)}
function cmpSun(x,y,r){if(uiSun(x,y,r))return;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.35+.08*Math.sin(NOW*2);ctx.drawImage(glowSpr(r*3,'#ffc23d'),Math.round(x-r*3),Math.round(y-r*3));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 const d=artDisc(r,'#ff7a1a');ctx.drawImage(d,Math.round(x-r),Math.round(y-r));const d2=artDisc(Math.max(1,r-1),'#ffc23d');ctx.drawImage(d2,Math.round(x-r+1),Math.round(y-r+1));
 const d3=artDisc(Math.max(1,r-3),'#fff1cc');ctx.drawImage(d3,Math.round(x-r+2),Math.round(y-r+2))}
function cmpCirc(x,y,r,col,sq){ctx.fillStyle=col;const q=UIQ,n=Math.max(12,Math.round(r*6*q));for(let i=0;i<n;i++){const a=i/n*TAU;ctx.fillRect(Math.round((x+Math.cos(a)*r)*q)/q,Math.round((y+Math.sin(a)*r*(sq||1))*q)/q,1,1)}}
// the orbit diagram. o: {btn: register planet tap targets, hi: function(i)->highlight colour or '', dim: function(i)->bool,
// lbl: function(i)->bool (show name)}. Owned worlds show their tier bar; the Dreadcrowns glow purple with a skull.
function cmpDrawSys(g,o){o=o||{};const u=CMP.u,t=NOW,lb=[];
 const oq=UIQ>1?UIQ:1,od=UIQ>1?2/UIQ:1;for(let i=0;i<g.nR;i++){const r=cmpRing(g,i),n=Math.max(24,Math.round((r[0]+r[1])*1.6));ctx.fillStyle='#9a88e0';for(let k=0;k<n;k+=2){const a=k/n*TAU;ctx.globalAlpha=.5+.25*Math.sin(a);ctx.fillRect(Math.round((g.cx+Math.cos(a)*r[0])*oq)/oq,Math.round((g.cy+Math.sin(a)*r[1])*oq)/oq,od,od)}}ctx.globalAlpha=1;
 const ps=u.planets.map((p,i)=>{const q=cmpPPos(g,p,t);return{i:i,p:p,x:q[0],y:q[1],r:q[2]}});ps.sort((a,b)=>a.y-b.y);let sun=0;
 for(const s of ps){if(!sun&&s.y>g.cy){sun=1;cmpSun(g.cx,g.cy,Math.round(5*g.sc+1))}const p=s.p,x=Math.round(s.x),y=Math.round(s.y),r=s.r,sd=cmpSideOf(p),dim=o.dim&&o.dim(s.i),dc=sd>=0&&u.dc[sd]===s.i;
  ctx.globalAlpha=dim?.35:sd<0?.8:1;if(sd>=0)uiTierGlow(x,y,r,cmpTierOf(p));cmpPlanet(x,y,r,p,t,dc);if(sd>=0)cmpTierMark(x,y+r+3,cmpTierOf(p));ctx.globalAlpha=1;
  if(dc)cmpSkull(x+r-2,y-r-5,CDC2,1);
  const hc=o.hi?o.hi(s.i):'';if(hc)cmpCirc(x,y,r+3+(((NOW*3)|0)%2),hc,1);
  if(o.lbl&&o.lbl(s.i))lb.push({x:x,y:y,r:r,s:dc?'DREADCROWN':p.nm,c:dc?CDC2:sd>=0?CCOL2[sd]:UIC.dim,dc:dc,k:(hc?4:0)+(dc?2:0)+(sd===u.side?1:0)});
  if(o.btn){const h=Math.max(7,r+4);button(x-h,y-h,h*2,h*2+3,'','cmpsel',s.i,256)}}
 if(!sun)cmpSun(g.cx,g.cy,Math.round(5*g.sc+1));
 // the labels last, so no world hides one: above the world, else below it, else left out
 const put=[],dsk=ps.map(z=>[z.x-z.r,z.y-z.r,z.r*2,z.r*2+5]);lb.sort((a,b)=>b.k-a.k);for(const q of lb){const w=tw(q.s)+2;let ok=0;
  for(const ly of[q.y-q.r-(q.dc?13:8),q.y+q.r+7]){const R=[q.x-(w>>1),ly-1,w,7];if(R[1]<g.y0-2||R[1]+7>g.y1+2)continue;const hit=z=>R[0]<z[0]+z[2]&&z[0]<R[0]+R[2]&&R[1]<z[1]+z[3]&&z[1]<R[1]+R[3];if(put.some(hit)||dsk.some(z=>hit(z)&&!(Math.abs(z[0]+z[2]/2-q.x)<1&&Math.abs(z[1]+z[2]/2-q.y)<1)))continue;
   put.push(R);txt(q.s,q.x,ly,q.c,1,1,UIC.sh);ok=1;break}
  if(!ok&&q.k>=4)txt(q.s,q.x,q.y-q.r-(q.dc?13:8),q.c,1,1,UIC.sh)}
 return ps}
// header: system name, turn chip, the VERTX fleet, worlds per side
function cmpSysHdr(g){const u=CMP.u,x0=g.x0+4,x1=g.x1-4,cx=Math.round((g.x0+g.x1)/2),nm=u.sys+' SYSTEM',y=L.top+3,me=u.side,lw=tw('LOG')+10;
 // the update log (also in OPTIONS and the pause menu): a small LOG button left of the system name, with a wider touch area
 let sc=tw(nm,2)<=(x1-x0)-(lw+6)*2?2:1;if(sc===1&&tw(nm)>(x1-x0)-(lw+6)*2)sc=0;
 if(sc){button(x0-4,y-4,lw+8,19,'','ulog',0,256);button(x0,y-2,lw,13,'LOG','ulog',0,4096)}else sc=1;
 txt(nm,cx,y,UIC.wa,sc,1,UIC.sh);const y2=y+(sc===2?13:8);
 txt(u.turn<0?'OPENER':'TURN '+u.tn,x0,y2+2,UIC.dim);
 const my=u.turn===me,s=u.turn<0?'FIRST BATTLE':my?'YOUR TURN':CSIDE[u.turn]+' TURN',cw=tw(s)+8,bx=Math.round(cx-cw/2),bl=((NOW*2)|0)%2;
 ctx.fillStyle=UIC.sh;ctx.fillRect(bx-1,y2-1,cw+2,12);ctx.fillStyle=u.turn<0?'#2a1a3a':my?'#123a18':'#3a0c14';ctx.fillRect(bx,y2,cw,10);rectO(bx,y2,cw,10,u.turn<0?UIC.bd2:my?(bl?UIC.ac:UIC.ac2):(bl?UIC.dn:'#7a1a30'));
 txt(s,cx,y2+3,u.turn<0?UIC.tx:my?'#d4ff9a':'#ffb0b8',1,1);
 cmpFleet(x1,y2+2,u);
 const y3=y2+13,c0=cmpCount(u,0).n,c1=cmpCount(u,1).n,cf=cmpFree(u).length,w3=(x1-x0)/3;
 txt('BROOD '+c0,x0+w3*.5,y3,'#ff8fd0',1,1);txt('VERTX '+c1+'/'+cmpVxNeed(u),x0+w3*1.5,y3,'#9ad7ec',1,1);txt('FREE '+cf,x0+w3*2.5,y3,UIC.dim,1,1)}
function cmpOwnTxt(u,p){const s=cmpSideOf(p);if(s<0)return['FREE WORLD',UIC.dim];if(s===u.side)return[p.cq?'YOUR WORLD':'YOUR SEED WORLD',CCOL2[s]];return[CSIDE[s]+(p.cq?' WORLD':' SEED WORLD'),CCOL2[s]]}
function cmpBaseTxt(u,p){const b=p.base,s=cmpSideOf(p);if(s<0)return'NOBODY HOLDS IT';if(!b||b.s!==s)return'NO BASE YET';let n=0;for(const k in b.u)n+=b.u[k];return(s===u.side?'YOUR BASE: ':'BASE: ')+b.b.length+' BUILDINGS, '+n+' UNITS'}
// the planet panel: name (or DREADCROWN), owner, LEVEL / THREAT tier chip, progress minutes, base, hint
function cmpPlanetPanel(x,y,w,h,i,hint,hc){const u=CMP.u,p=u.planets[i],sd=cmpSideOf(p),me=u.side,dc=sd>=0&&u.dc[sd]===i,t=cmpTierOf(p),ot=cmpOwnTxt(u,p);
 panel(x,y,w,h,dc?'rgba(34,8,58,.92)':'rgba(16,8,28,.88)',dc?CDC:sd>=0?(sd===me?CCOL[sd]:UIC.bd2):UIC.bd);
 let nx=x+5;if(dc){cmpSkull(x+4,y+3,CDC2,1);nx+=10;txt('DREADCROWN',nx,y+4,CDC2);nx+=tw('DREADCROWN')+4;txt(p.nm,nx,y+4,UIC.dim);nx+=tw(p.nm)+4}else{txt(p.nm,nx,y+4,sd>=0?CCOL2[sd]:UIC.tx);nx+=tw(p.nm)+4}
 const sz=p.size.toUpperCase()+' '+p.look.toUpperCase();if(typeof wvPanel==='function'&&wvPanel(x,y,w,h,i)){}else if(x+w-5-tw(sz)>nx)txt(sz,x+w-5,y+4,UIC.dim,1,2);// the INTEL tag (07w_view)
 txt(ot[0],x+5,y+13,ot[1]);if(sd>=0)cmpChip(x+w-4,y+11,(sd===me?'LEVEL ':'THREAT ')+CTIER[t].nm,t,2);
 let ly=y+22;if(sd>=0){const m=cmpTmin(p),s='PROGRESS '+m+' MIN',d=p.tm||p.gm?' ('+CTIER[t].nm+' '+(p.tm|0)+' + GROWN '+(p.gm|0)+')':'';txt(tw(s+d)<=w-10?s+d:s,x+5,ly,m?UIC.wa:UIC.dim)}
 else txt('FREE WORLD: CLAIM IT TO SETTLE',x+5,ly,UIC.dim);ly+=8;
 const hn=hint?wrap(hint,w-10).length:0,nl=Math.floor((y+h-ly-2)/7);if(nl>=2&&nl-1>=hn){txt(cmpBaseTxt(u,p),x+5,ly,UIC.dim);ly+=8}
 if(hint){const l=wrap(hint,w-10);l.slice(0,Math.max(1,Math.floor((y+h-ly)/7))).forEach((s,k)=>txt(s,x+5,ly+k*7,hc||UIC.tx))}}

// ---------------- screens ----------------
const CMPSCR={intro:cmpScrIntro,sysmap:cmpScrMap,crown:cmpScrMap,claim:cmpScrClaim,roll:cmpScrRoll,tree:cmpScrTree,perk:cmpScrTree,upg:cmpScrTree,carry:cmpScrCarry,launch:cmpScrLaunch,invade:cmpScrInvade,ulost:cmpScrEnd,uwon:cmpScrEnd};
function cmpScreen(name,dt){if(!CMP.u){SCR='main';return}const f=CMPSCR[name];if(f)f(dt);if(name==='sysmap'||name==='crown'||name==='launch'||name==='roll')UI.mY=0}
// height of a cmpTxtBlock without drawing it
function cmpTxtH(lines,w){let n=0;for(const s of lines)if(s)n+=wrap(s[0],w).length+.6;return Math.round(n*7)}
function cmpTxtBlock(lines,x,y,w,col,al){let n=0;for(const s of lines){if(!s)continue;const l=wrap(s[0],w);l.forEach((q,i)=>txt(q,al===1?x+(w>>1):x,y+(n+i)*7,s[1]||col,1,al||0));n+=l.length+.6}return y+Math.round(n*7)}
// intro: the seedstone (brood) or the VERTX briefing with the fleet, then the first battle on O-187
function cmpScrIntro(dt){const u=CMP.u,me=u.side,p0=u.planets[0],n=u.planets.length;cmpBg();
 const by=H-SAFE.b-bH()-10,land=L.land,cw=land?Math.min(Math.floor((W-SAFE.l-SAFE.r)*.5)-16,250):mW(),ax=land?SAFE.l+Math.round((W-SAFE.l-SAFE.r)*.26):W>>1,tx=land?(W>>1)+6:mX();
 const seeds=cmpOwnList(u,0).filter(i=>i>0&&!u.planets[i].cq).map(i=>u.planets[i].nm).slice(0,2).join(' AND ');
 const ext=DIFF[u.diff].ext?[[(me?'THE BROOD':'VERTX')+' ALREADY CONQUERED 3 WORLDS AND CROWNED A DREADCROWN. YOU ARE NEXT.',UIC.dn]]:[];
 const T=me?[['THE BOARD GAVE YOU A FLEET OF '+u.ms+' MOTHERSHIPS AND A LARGE BUDGET. ORDERS: TAKE THE '+u.sys+' SYSTEM ('+n+' WORLDS) FROM THE BROOD.','#c9f8ff'],
   ['THE BROOD HOLDS O-187 AND TWO SEED WORLDS. FIGHT IN TURNS: ATTACK, CLAIM FREE WORLDS OR HOLD. EVERY LOST MOTHERSHIP COSTS THE FLEET ONE.',UIC.tx],
   ['FIRST TARGET: O-187. LOSE ALL MOTHERSHIPS AND YOU ARE FIRED.',UIC.wa]].concat(ext)
  :[['A LIVING ROCK, HURLED INTO SPACE BY A DYING HIVE. ITS SEEDS FELL ON O-187'+(seeds?' AND ON '+seeds:'')+' IN THE '+u.sys+' SYSTEM.','#ffd0e8'],
   ['VERTX, A MINING MEGACORP, IS COMING WITH '+u.ms+' MOTHERSHIPS. FIGHT IN TURNS: ATTACK, CLAIM FREE WORLDS OR HOLD.',UIC.tx],
   ['SHOOT DOWN EVERY MOTHERSHIP AND THE SYSTEM IS YOURS. FIRST THEY COME FOR O-187.',UIC.wa]].concat(ext);
 const th=cmpTxtH(T,cw),top=L.top+6,avail=by-top-8;
 // art: the VERTX logo + the fleet crossing, or the seedstone falling onto O-187
 const pr=land?clamp(Math.round(Math.min(W*.11,(H-60)*.2)),16,40):clamp(Math.round(Math.min(W*.19,(avail-th-60)*.3)),14,40);
 const artH=me?(W>=300?3:2)*12+16+(SPR.mother?SPR.mother.h+18:0):pr*2+36,tot=land?Math.max(artH,th+18):artH+th+6;let y=top+Math.max(0,Math.round((avail-tot)/2.4));
 let ay=land?top+Math.max(0,Math.round((avail-artH)/2.4)):y;
 if(me){const lg=artVertxLogo(ctx,ax,ay,W>=300?3:2,1);ay+=lg.h+4;txt('BRIEFING FOR THE COMMANDER',ax,ay,'#9ad7ec',1,1,UIC.sh);ay+=12;
  // the mothership drifts in orbit above O-187's horizon, the fleet behind it
  const ms=SPR.mother;if(ms){const mx=Math.round(ax-ms.w/2+Math.sin(NOW*.3)*Math.min(12,W*.04)),my=Math.round(ay+2+Math.sin(NOW*.8)*1.5),hr=Math.round(Math.min(W*.5,160));
   const hy=Math.round(ay+ms.h-6);ctx.save();ctx.beginPath();ctx.rect(0,hy,W,20);ctx.clip();artDrawPlanet(ctx,ax,hy+hr,hr,p0.look,p0.seed,'brood',NOW*.2);ctx.restore();
   ctx.drawImage(ms.f[((NOW*3)|0)%ms.f.length],mx,my);ay=hy+22;const fw=u.ms*15-2;for(let i=0;i<u.ms;i++)cmpMsIcon(ax-fw/2+i*15,ay-4,1);ay+=8}}
 else{const py=ay+pr+20,ph=(NOW*.36)%1,sx=ax-pr*2.4,sy=ay-4,tx2=ax-pr*.45,ty=py-pr*.82,f=Math.min(1,ph/.72);
  artDrawPlanet(ctx,ax,py,pr,p0.look,p0.seed,'brood',NOW);
  if(ph<.72)artSeedstone(ctx,sx+(tx2-sx)*f*f,sy+(ty-sy)*f*f,1,NOW,.3+.7*f,Math.atan2(ty-sy,tx2-sx));
  else{const k=(ph-.72)/.28;ctx.globalAlpha=1-k;cmpCirc(tx2,ty,2+k*pr*.8,'#ffc23d',.6);if(k<.3){ctx.fillStyle='#fff1cc';ctx.fillRect(Math.round(tx2)-1,Math.round(ty)-1,3,3)}ctx.globalAlpha=1}
  txt('O-187',ax,py+pr+5,UIC.dim,1,1,UIC.sh);ay=py+pr+16}
 if(land){y=top+Math.max(0,Math.round((avail-th-16)/2.4));txt(me?'THE MISSION':'THE SEEDSTONE',tx+(cw>>1),y,me?'#4fe3ff':'#ff8fd0',tw(me?'THE MISSION':'THE SEEDSTONE',2)<=cw?2:1,1,UIC.sh);y+=16}
 else{if(!me){txt('THE SEEDSTONE',W>>1,y-2,'#ff8fd0',tw('THE SEEDSTONE',2)<=W-8?2:1,1,UIC.sh);}y=ay+(me?0:2)}
 cmpTxtBlock(T,tx,y,cw,UIC.tx,land?0:1);
 const bx=land?tx:mX(),bw=land?cw:mW();button(bx,by,bw,bH(),me?'JUMP TO O-187':'AWAKEN','cmpgo',0,32,me?'THE FLEET JUMPS IN':'THE BATTLE FOR O-187','#d4ff9a')}
// the SYSTEM MAP: the turn, the worlds, the panel and the actions. SCR 'crown' = the succession pick on the same map.
// On the AI side's turn the map plays its move: thinking, then its choice drawn on the map, then it resolves.
function cmpScrMap(dt){const u=CMP.u,crown=SCR==='crown';
 if(crown){if(!(u.pend&&u.pend.crown)){SCR=cmpResumeScr(u);return}}else{const rs=cmpResumeScr(u);if(rs!=='sysmap'){SCR=rs;return}}
 const me=u.side,ai=1-me,myT=crown||u.turn===me||u.turn<0,n=u.planets.length;
 if(!myT){cmpAITick(dt);if(SCR!=='sysmap'||MODE!=='title')return}
 if(CMP.tbn!==u.tn){CMP.tbn=u.tn;CMP.tbT=NOW;if(u.turn>=0&&!crown)cmpSnd('turn')}
 cmpBg();const g=cmpGeo(),own=cmpOwnList(u);if(!myT)button(0,0,W,H,'','cmpaiskip',0,256);
 if(!(CMP.sel>=0&&CMP.sel<n))CMP.sel=own.length?own[0]:0;
 if(crown){CMP.mode='';if(!(cmpSideOf(u.planets[CMP.sel])===me&&cmpTierOf(u.planets[CMP.sel])==='b')){const b=own.find(i=>cmpTierOf(u.planets[i])==='b');if(b!==undefined)CMP.sel=b}}
 if(CMP.mode==='src'&&(!myT||own.indexOf(CMP.src)<0))CMP.mode='';
 const src=CMP.mode==='src',sel=CMP.sel,P=u.planets[sel],sd=cmpSideOf(P),bl=((NOW*3)|0)%2,A=!myT?CMP.ai:null,dec=A&&A.dec,af=A?clamp((A.t-CAI_T0)/CAI_T1,0,1):0;
 const isBl=i=>cmpSideOf(u.planets[i])===me&&cmpTierOf(u.planets[i])==='b',nOw=cmpCount(u,0).n+cmpCount(u,1).n;
 cmpSysHdr(g);
 const ps=cmpDrawSys(g,{btn:myT,hi:i=>dec&&i===dec.pi?(bl?'#ff3b4a':'#ffc23d'):i===sel&&myT?(bl?'#fff1cc':UIC.wa):src&&i===CMP.src?(bl?'#7cff4f':'#d4ff9a'):crown&&isBl(i)?(bl?CDC:CDC2):'',
  dim:i=>src?i!==sel&&cmpSideOf(u.planets[i])!==me:crown?!isBl(i):false,
  lbl:i=>i===sel||(src&&i===CMP.src)||(dec&&i===dec.pi)||(crown&&isBl(i))||n<=8||u.dc[0]===i||u.dc[1]===i||(nOw<=8&&cmpSideOf(u.planets[i])>=0)});
 const pos=i=>cmpPPos(g,u.planets[i],NOW);
 // the launch line from the chosen source world to the target
 if(src&&CMP.src>=0){const a=pos(CMP.src),b=pos(sel);cmpDots(a[0],a[1],b[0],b[1],'#ff8fd0',5,NOW*10,a[2]+3,b[2]+3)}
 // the AI's choice: a strike line, a colony ship, or its worlds pulsing
 if(dec){const b=dec.pi>=0?pos(dec.pi):null;
  if(dec.a==='attack'&&b){const a=dec.src>=0?pos(dec.src):[g.x0-4,g.cy-20,0],e=af*af*(3-2*af),x=a[0]+(b[0]-a[0])*e,y=a[1]+(b[1]-a[1])*e;cmpDots(a[0],a[1],b[0],b[1],'#ff3b4a',4,NOW*14,a[2]+3,b[2]+3);
   if(ai)cmpMsIcon(x-6,y-3,1);else artSeedstone(ctx,x,y,1,NOW,.9,Math.atan2(b[1]-a[1],b[0]-a[0]))}
  else if(dec.a==='claim'&&b){const mine=cmpOwnList(u,ai),a=mine.length?pos(mine[0]):[g.x0-4,g.cy,0],e=af*af*(3-2*af),x=a[0]+(b[0]-a[0])*e,y=a[1]+(b[1]-a[1])*e;cmpDots(a[0],a[1],b[0],b[1],CCOL[ai],4,NOW*10,a[2]+3,b[2]+3);
   if(ai){const s=SPR.dropship;if(s)ctx.drawImage(b[0]<a[0]?s.l[0]:s.f[0],Math.round(x-s.w/2),Math.round(y-s.h/2))}else artSeedstone(ctx,x,y,1,NOW,.6,Math.atan2(b[1]-a[1],b[0]-a[0]))}
  else if(dec.a==='hold')for(const i of cmpOwnList(u,ai)){const q=pos(i);ctx.globalAlpha=1-af;cmpCirc(q[0],q[1],q[2]+3+af*10,CCOL[ai],1);ctx.globalAlpha=1;if(af>.2)txt('+'+CHOLD,q[0],q[1]-q[2]-10-af*6,CCOL2[ai],1,1,UIC.sh)}}
 // the big turn banner when the turn changes
 const bt=NOW-CMP.tbT;if(bt<1.7&&u.turn>=0&&!crown){const k=bt<.25?bt/.25:bt>1.35?Math.max(0,1-(bt-1.35)/.35):1,my=u.turn===me,s=my?'YOUR TURN':CSIDE[u.turn]+' TURN',cy=Math.round((g.y0+g.y1)/2),bw=g.x1-g.x0,cx=Math.round((g.x0+g.x1)/2);
  ctx.globalAlpha=k*.85;ctx.fillStyle=my?'#0c2a10':'#2a0a10';ctx.fillRect(g.x0,cy-13,bw,26);ctx.globalAlpha=k;ctx.fillStyle=my?UIC.ac:UIC.dn;ctx.fillRect(g.x0,cy-13,bw,1);ctx.fillRect(g.x0,cy+12,bw,1);
  const ox=Math.round((1-Math.min(1,bt/.25))*-80);txt(s,cx+ox,cy-8,my?'#d4ff9a':'#ffb0b8',tw(s,2)<=bw-8?2:1,1,UIC.sh);txt('TURN '+u.tn+(my?' - ATTACK, CLAIM OR HOLD':''),cx-ox,cy+4,UIC.dim,1,1);ctx.globalAlpha=1}
 if(CMP.msg&&NOW<CMP.msgT){const my=g.land?H-SAFE.b-12:g.y1-8;const mw=tw(CMP.msg)+8,mx=Math.round((g.x0+g.x1)/2);ctx.fillStyle='rgba(8,3,13,.85)';ctx.fillRect(mx-(mw>>1),my-2,mw,9);txt(CMP.msg,mx,my,UIC.wa,1,1)}
 // panel text and the actions
 let hint='',hc=UIC.tx;
 if(crown){hint='YOUR '+(me?'COMMANDER':'EMPRESS')+' NEEDS A NEW HOME. PICK ONE OF YOUR BLACK WORLDS.';hc=CDC2}
 else if(src){const S=u.planets[CMP.src],st=cmpTierOf(S);hint='METEORS FROM '+S.nm+': '+CTIER[st].nm+' WORLD = '+CMETN[st]+' METEORS. TAP ANOTHER OF YOUR WORLDS OR LAUNCH.';hc='#d4ff9a'}
 else if(sd===ai){hint=me?'ATTACK FROM ORBIT WITH A MOTHERSHIP. IF IT FALLS, THE FLEET LOSES IT.':'ATTACK BY METEORS FROM ONE OF YOUR WORLDS. A STRONGER WORLD SENDS MORE.';hc=UIC.wa}
 else if(sd<0){hint='CLAIM IT: PICK A SETTLE TIME. EVERY ENEMY WORLD GROWS AS MUCH.';hc='#d4ff9a'}
 else hint='HOLD: ALL YOUR WORLDS GROW +'+CHOLD+' MIN. THE TURN PASSES.';
 let act='cmpnop',lab='',sub='',fl=1,subc=UIC.dim;
 if(!myT){lab=CSIDE[ai]+' TURN';sub=dec?(dec.a==='attack'?'ATTACKING':dec.a==='claim'?'CLAIMING':'HOLDING'):'PLANNING'+'...'.slice(0,((NOW*3)|0)%4)}
 else if(crown){const ok=isBl(sel);act='cmpcrown';lab='CROWN';sub=ok?P.nm:'PICK A BLACK WORLD';fl=ok?32:1;subc=CDC2}
 else if(src){act='cmplaunch';lab='LAUNCH';sub='METEORS FROM '+u.planets[CMP.src].nm;fl=32;subc='#d4ff9a'}
 else if(u.turn<0){lab='FIRST BATTLE';sub='O-187 DECIDES WHO MOVES';fl=1}
 else if(sd===ai){act='cmpatk';lab='ATTACK';sub=me?'FROM ORBIT':'BY METEORS';fl=32;subc='#ffd0a0'}
 else if(sd<0){act='cmpclaim';lab='CLAIM';sub='SETTLE '+P.nm;fl=32;subc='#d4ff9a'}
 else if(typeof wvOpen==='function'){act='wvview';lab='VIEW';sub='BASE, ARMY AND THREATS';fl=0;subc=CCOL2[me]}// the world view (07w_view)
 else{lab='YOUR WORLD';sub='PICK ANOTHER WORLD'}
 const hAct=!myT?'cmpaiskip':src?'cmpcancel':crown?'cmpnop':'cmphold',hLab=!myT?'SKIP':src?'CANCEL':'HOLD',hFl=!myT?0:src?16:crown||u.turn<0?1:0,hSub=!myT?'':src?'':'+'+CHOLD+' MIN ALL';
 const panelI=()=>{if(!myT)return null;return sel};
 const drawAI=(x,y,w,h)=>{panel(x,y,w,h,'rgba(30,8,16,.9)',UIC.dn);txt(CSIDE[ai]+' TURN',x+5,y+4,CCOL2[ai]);
  const line=!dec?'PLANNING'+'...'.slice(0,((NOW*3)|0)%4):dec.a==='attack'?'ATTACKS '+u.planets[dec.pi].nm+'!':dec.a==='claim'?'CLAIMS '+u.planets[dec.pi].nm+' ('+dec.min+' MIN)':'HOLDS: ITS WORLDS +'+CHOLD+' MIN';
  txt(line,x+5,y+14,dec&&dec.a==='attack'?(bl?UIC.dn:'#ff8f9a'):UIC.wa,1,0);
  const sub2=!dec?'THE ENEMY PLAYS BY YOUR RULES':dec.a==='attack'?(dec.why||'YOU WILL DEFEND IT'):dec.a==='claim'?'YOUR WORLDS WILL GROW +'+dec.min+' MIN':'';if(sub2)txt(sub2,x+5,y+23,UIC.dim);txt('TAP TO SKIP',x+w-5,y+h-9,UIC.dk,1,2)};
 if(g.land){const x=g.rx0,w=g.rw;let y=L.top+4;if(panelI()===null)drawAI(x,y,w,62);else cmpPlanetPanel(x,y,w,62,sel,hint,hc);y+=67;const b=bH(),hw=(w-4)>>1;
  button(x,y,hw,b,'<','cmpprev',0,myT?0:1);button(x+w-hw,y,hw,b,'>','cmpnext',0,myT?0:1);y+=b+4;
  button(x,y,w,b,lab,act,0,fl,sub,subc);y+=b+4;button(x,y,w,b,hLab,hAct,0,hFl,hSub,UIC.dim);y+=b+4;
  button(x,y,hw,b,'UPGRADES','cmpupg',0,myT&&!crown?0:1);button(x+w-hw,y,hw,b,'SAVE+QUIT','cmpquit',0,0);return}
 const x=4+SAFE.l,w=W-8-SAFE.l-SAFE.r;if(panelI()===null)drawAI(x,g.py,w,48);else cmpPlanetPanel(x,g.py,w,48,sel,hint,hc);
 const b=bH(),y1=g.by,y2=y1+b+4,aw=26;button(x,y1,aw,b,'<','cmpprev',0,myT?0:1);button(x+w-aw,y1,aw,b,'>','cmpnext',0,myT?0:1);
 button(x+aw+3,y1,w-aw*2-6,b,lab,act,0,fl,sub,subc);
 const tw3=Math.floor((w-6)/3);button(x,y2,tw3,b,hLab,hAct,0,hFl,hSub,UIC.dim);button(x+tw3+3,y2,tw3,b,'UPGRADES','cmpupg',0,myT&&!crown?0:1);button(x+w-tw3,y2,tw3,b,'SAVE+QUIT','cmpquit',0,0)}
// CLAIM: pick the settle time and see the trade-off before confirming
function cmpScrClaim(dt){const u=CMP.u,me=u.side,foe=1-me,i=CMP.sel,P=u.planets[i];if(!P||cmpSideOf(P)>=0||u.turn!==me||u.st!=='map'){cmpGo('sysmap',1);return}
 cmpBg();const m=CMP.setm=clamp(CMP.setm|0,1,CSETMAX),sv=u.perks[me].survey|0,res=Math.round(m*(1+.2*sv)),fw=cmpOwnList(u,foe),land=L.land,b=bH(),bl=((NOW*3)|0)%2;
 const nb=cmpCount(u,me).b,lim=cmpBlackLim(u,me),black=nb<lim,crown=black&&u.dc[me]<0&&!u.dcl[me];
 let cw,lx,rx;if(land){cw=Math.min(230,Math.floor((W-SAFE.l-SAFE.r-24)/2));lx=SAFE.l+Math.round((W-SAFE.l-SAFE.r-cw*2-12)/2);rx=lx+cw+12}else{cw=mW();lx=rx=mX()}
 // the trade-off lines (measured first: portrait centres the whole column above the buttons)
 const lines=[['YOU GET '+res+' MIN OF RESOURCES'+(sv?' (+'+sv*20+'% '+(me?'SURVEY CORPS':'SPORE BLOOM')+')':''),'#d4ff9a'],['YOU BUILD '+P.nm+' AT ONCE, THEN IT IS YOURS',UIC.dim],
  [fw.length?'BUT EVERY '+CSIDE[foe]+' WORLD GROWS +'+m+' MIN ('+fw.length+')':CSIDE[foe]+' HOLDS NO WORLD: NOTHING GROWS',fw.length?'#ff9aa2':UIC.dim]];
 const lw=cw-10,ph0=cmpTxtH(lines,lw),showN=Math.min(fw.length,land?5:3),ph=ph0+showN*8+(fw.length>showN?8:0)+24;
 const ttl='CLAIM '+P.nm,big=tw(ttl,2)<=cw,pr=land?clamp(Math.round(H*.07),10,20):clamp(Math.round(H*.05),10,22);
 let y=L.top+6,byB=H-SAFE.b-b*2-13,yR=L.top+8;if(!land){const cH=(big?15:9)+pr*2+18+39+b+7+ph;y+=Math.max(0,Math.floor((byB-8-y-cH)*.45))}
 else{const av=H-SAFE.b-6-y;y+=Math.max(0,Math.floor((av-((big?15:9)+pr*2+18+39+b))/2));yR+=Math.max(0,Math.floor((av-(ph+b*2+11))/2))}
 txt(ttl,lx+(cw>>1),y,'#d4ff9a',big?2:1,1,UIC.sh);y+=big?15:9;
 // the world with the colony craft hovering over it
 const pcx=lx+(cw>>1),pcy=y+pr+4;artDrawPlanet(ctx,pcx,pcy,pr,P.look,P.seed,'none',NOW);
 const hx=pcx+pr+12,hy=pcy-Math.round(pr*.3)+Math.sin(NOW*2)*2;if(me){const s=SPR.dropship;if(s)ctx.drawImage(s.l[((NOW*6)|0)%2],Math.round(hx-s.w/2),Math.round(hy-s.h/2))}else artSeedstone(ctx,hx,hy,1,NOW,.4,Math.PI*.75);
 txt(P.size.toUpperCase()+' '+P.look.toUpperCase(),pcx,pcy+pr+4,UIC.dim,1,1);y=pcy+pr+14;
 txt('SETTLE TIME',lx+(cw>>1),y,UIC.dim,1,1);y+=9;const ms=m+' MIN';txt(ms,lx+(cw>>1),y,'#fff1cc',3,1,UIC.sh);y+=19;
 // a 1-30 bar (tap a segment to set it)
 const bw=cw-8,sw=bw/CSETMAX,bx=lx+4;for(let k=0;k<CSETMAX;k++){const sx=Math.round(bx+k*sw),ex=Math.round(bx+(k+1)*sw)-1,on=k<m;
   ctx.fillStyle=UIC.sh;ctx.fillRect(sx,y,ex-sx+1,7);ctx.fillStyle=on?(k<10?'#7cff4f':k<20?'#ffc23d':'#ff7a4a'):'#2a2040';ctx.fillRect(sx,y+1,Math.max(1,ex-sx),5);button(sx,y-3,ex-sx+1,13,'','cmpsetm',k+1,256)}
 y+=11;const qw=Math.floor((cw-9)/4);[['-5',-5],['-1',-1],['+1',1],['+5',5]].forEach((q,k)=>button(lx+k*(qw+3),y,qw,b,q[0],'cmpsetd',q[1],(q[1]<0?m<=1:m>=CSETMAX)?1:0));y+=b+7;
 if(land)y=yR;
 // the trade-off
 panel(rx,y,cw,ph,'rgba(16,8,28,.9)',UIC.bd2);let ty=cmpTxtBlock(lines,rx+5,y+5,lw,UIC.tx,0);
 for(let k=0;k<showN;k++){const q=u.planets[fw[k]],t=cmpTierOf(q),a=cmpTmin(q);ctx.fillStyle=CTIER[t].c;ctx.fillRect(rx+7,ty+1,3,3);if(t==='b')rectO(rx+6,ty,5,5,'#9a90b0');
  txt(q.nm,rx+14,ty,u.dc[foe]===fw[k]?CDC2:'#9ad7ec');txt(a+' > '+(a+m)+' MIN',rx+cw-6,ty,'#ff9aa2',1,2);ty+=8}
 if(fw.length>showN){txt('+'+(fw.length-showN)+' MORE WORLDS',rx+14,ty,UIC.dim);ty+=8}
 ty+=3;if(black){cmpChip(rx+5,ty,'BLACK','b',0);txt('WORLD ('+(nb+1)+'/'+lim+')'+(crown?' - YOUR DREADCROWN':''),rx+5+tw('BLACK')+10,ty+2,crown?CDC2:'#d8d0ec')}
 else{txt('TIER ROLL:',rx+5,ty+2,UIC.dim);let cx=rx+5+tw('TIER ROLL:')+4;for(const r of CROLL){const s=Math.round(r[1]*100)+'%';cx+=cmpChip(cx,ty,s,r[0],0)+3}}
 y+=ph+6;if(!land)y=Math.max(y,byB);
 const bx2=land?rx:mX(),bw2=land?cw:mW();button(bx2,y,bw2,b,'CLAIM '+P.nm,'cmpclaimok',0,32,'SETTLE '+m+' MIN',bl?'#fff1cc':'#d4ff9a');y+=b+5;button(bx2,y,bw2,b,'BACK','cmpback',0,0)}
// ---- the TIER ROLL: a slot machine for rolled tiers, a black stamp (and the crowning) for black worlds ----
function cmpSym(x,y,w,h,t){const T=CTIER[t];x=Math.round(x);y=Math.round(y);ctx.fillStyle=T.c0;ctx.fillRect(x,y,w,h);ctx.fillStyle=T.c;ctx.fillRect(x+1,y+1,w-2,h-2);
 ctx.fillStyle=T.c2;ctx.fillRect(x+2,y+1,w-4,1);ctx.fillStyle=T.c0;ctx.fillRect(x+2,y+h-2,w-4,1);
 const gy=y+((h-5)>>1);for(const gx of[x+4,x+w-9]){ctx.fillStyle=T.c0;ctx.fillRect(gx+2,gy,1,5);ctx.fillRect(gx,gy+2,5,1);ctx.fillRect(gx+1,gy+1,3,3);ctx.fillStyle='#fff1cc';ctx.fillRect(gx+2,gy+1,1,2);ctx.fillRect(gx+1,gy+2,1,1)}
 txt(T.nm,x+(w>>1),gy,t==='r'?'#fff1f2':'#0c0612',1,1)}
function cmpReelPos(A,f){return A.T*(1-Math.pow(1-f,4))+(f>.86?-.32*Math.sin((f-.86)/.14*Math.PI):0)}
function cmpReel(cx,cy,sw,sh,pos,done,res,pull){const fw=sw+24,fh=sh*3+16,x0=Math.round(cx-fw/2),y0=Math.round(cy-fh/2);
 panel(x0,y0,fw,fh,'#24123a',UIC.bd2);ctx.fillStyle='#3a1e5a';ctx.fillRect(x0+2,y0+2,fw-4,2);ctx.fillRect(x0+2,y0+fh-4,fw-4,2);
 // chasing lights round the cabinet (all blinking in the result colour once it stops)
 const per=2*(fw+fh),nL=Math.floor(per/7),ph=(NOW*10)|0,rc=done?(res==='b'?CDC2:CTIER[res].c2):null;
 for(let k=0;k<nL;k++){const d=k*per/nL;let lx,ly;if(d<fw){lx=x0+d;ly=y0}else if(d<fw+fh){lx=x0+fw-1;ly=y0+d-fw}else if(d<2*fw+fh){lx=x0+fw-1-(d-fw-fh);ly=y0+fh-1}else{lx=x0;ly=y0+fh-1-(d-2*fw-fh)}
  const on=done?((NOW*6)|0)%2===k%2:(k+ph)%3===0;ctx.fillStyle=on?(rc||'#ffe14d'):'#4a2a6e';ctx.fillRect(Math.round(lx)-1,Math.round(ly)-1,2,2)}
 const wx=x0+12,wy=y0+8,wh=sh*3;ctx.fillStyle='#07030b';ctx.fillRect(wx-1,wy-1,sw+2,wh+2);
 ctx.save();ctx.beginPath();ctx.rect(wx,wy,sw,wh);ctx.clip();const b=Math.floor(pos);
 for(let k=-2;k<=2;k++){const i=b+k,yc=wy+wh/2+(pos-i)*sh;cmpSym(wx+2,yc-sh/2+1,sw-4,sh-2,CSTRIP[((i%10)+10)%10])}
 const s6=Math.round(sh*.6),s3=Math.round(sh*.3);ctx.fillStyle='rgba(7,3,11,.6)';ctx.fillRect(wx,wy,sw,s6);ctx.fillRect(wx,wy+wh-s6,sw,s6);ctx.fillStyle='rgba(7,3,11,.3)';ctx.fillRect(wx,wy+s6,sw,s3);ctx.fillRect(wx,wy+wh-s6-s3,sw,s3);
 ctx.restore();
 // the payline arrows, the result frame
 const pc=done?(((NOW*4)|0)%2?CTIER[res].c2:'#fff1cc'):'#ffe14d',ccy=Math.round(cy);ctx.fillStyle=pc;
 for(let i=0;i<4;i++){ctx.fillRect(wx-6+i,ccy-3+i,1,7-i*2);ctx.fillRect(wx+sw+5-i,ccy-3+i,1,7-i*2)}
 if(done)rectO(wx,Math.round(wy+wh/2-sh/2),sw,sh,pc);
 // the lever on the right: pulled at the start
 const lx=x0+fw+3,by=ccy+2,top=y0+3,ballY=Math.round(top+pull*(by-top-6));ctx.fillStyle=UIC.sh;ctx.fillRect(lx-1,by-1,5,7);ctx.fillStyle='#7a7090';ctx.fillRect(lx,by,3,5);
 ctx.fillStyle='#b8aed0';ctx.fillRect(lx+1,ballY,1,by-ballY);ctx.drawImage(artDisc(3,'#a01020'),lx-2,ballY-4);ctx.drawImage(artDisc(2,'#ff3b4a'),lx-1,ballY-3);ctx.fillStyle='#ffd0d8';ctx.fillRect(lx,ballY-2,1,1);
 return{x0:x0,y0:y0,fw:fw,fh:fh}}
function cmpScrRoll(dt){const u=CMP.u,R=u.pend&&u.pend.roll;if(!R){cmpGo(cmpResumeScr(u));return}const P=u.planets[R.pi];if(!P||!CTIER[R.tier]){cmpPendClr(u,'roll');cmpGo(cmpResumeScr(u));return}
 let A=CMP.roll;if(!A||A.R!==R){A=CMP.roll={R:R,t:0,d:R.tier==='b'?(R.short?1.2:2.4):(R.short?1.3:3.2),tick:-1,tkT:0,done:0,sp:[],cx:0,cy:0};
  if(R.tier!=='b'){const js=[];CSTRIP.forEach((s,j)=>{if(s===R.tier)js.push(j)});A.T=(R.short?2:5)*CSTRIP.length+js[Math.floor(Math.random()*js.length)]}
  cmpSnd(R.tier==='b'?'black':'lever')}
 A.t+=dt;const f=clamp(A.t/A.d,0,1),me=u.side,mine=R.team===me,T=CTIER[R.tier],b=bH(),cx=W>>1,land=L.land;
 if(f>=1&&!A.done){A.done=1;cmpSnd(R.tier==='b'?(R.crown?'crown':'stop'):R.tier==='r'?'jack':R.tier==='o'?'win':'stop');
  const nn=R.tier==='r'?48:R.tier==='b'?(R.crown?40:18):R.tier==='o'?22:8;for(let k=0;k<nn;k++){const a=Math.random()*TAU,s=rr(25,95);A.sp.push({x:0,y:0,vx:Math.cos(a)*s,vy:Math.sin(a)*s-35,l:rr(.6,1.5),c:pick(R.tier==='b'?[CDC,CDC2,'#ffffff']:[T.c,T.c2,'#fff1cc'])})}}
 cmpBg();dimBg(.3);
 let y=L.top+6;const ttl=R.claim?(mine?'WORLD SETTLED':CSIDE[R.team]+' CLAIMED'):(mine?'WORLD CONQUERED':CSIDE[R.team]+' CONQUERED'),big=tw(ttl,2)<=W-8;
 txt(ttl,cx,y,mine?UIC.ac:UIC.dn,big?2:1,1,UIC.sh);y+=big?14:8;txt(P.nm+(R.tier==='b'?' - UNDER THE BLACK LIMIT':' - TIER ROLL'),cx,y,CCOL2[R.team],1,1);y+=11;
 const by=H-SAFE.b-b-10;let ry;
 // the result lines (measured first so the whole block sits centred above the button)
 const l=[[R.min?'+'+R.min+' MIN OF PROGRESS FOR '+(mine?'YOU':CSIDE[R.team]):'NO EXTRA PROGRESS',R.min?UIC.wa:UIC.dim],[(mine?'LEVEL ':'THREAT ')+T.nm+': '+cmpTierBn(R.tier,R.team),UIC.tx]];
 if(R.crown)l.push([mine?'YOUR DREADCROWN: THE '+(me?'COMMANDER':'EMPRESS')+' RULES FROM HERE':'THE '+CSIDE[R.team]+' DREADCROWN: THE '+(R.team?'COMMANDER':'EMPRESS')+' RULES FROM HERE',CDC2]);
 if(R.claim&&R.n)l.push([(mine?CSIDE[1-me]+' WORLDS':'YOUR WORLDS')+' GREW +'+R.gm+' MIN ('+R.n+')',mine?'#ff9aa2':UIC.wa]);
 if(R.tier==='b'){const nb=cmpCount(u,R.team).b,lim=cmpBlackLim(u,R.team);l.push(['BLACK WORLDS '+nb+'/'+lim+(nb>=lim?': THE NEXT CONQUESTS ROLL':''),UIC.dim])}
 const resH=15+cmpTxtH(l,mW()),tall=!land&&H>380,pr=clamp(Math.round(Math.min(W*(tall?.16:.13),(by-y-80)*.3)),12,34),sh=land?15:tall?22:18;
 let cH=(R.tier==='b'?(R.crown?20:8)+pr*2+12:sh*3+22)+resH;const wp=R.tier!=='b'&&by-6-y-cH>pr*2+24;if(wp)cH+=pr*2+12;y+=Math.max(0,Math.floor((by-6-y-cH)*.42));
 // a rolled world: the world itself above the reel when there is room
 if(wp){cmpPlanet(cx,y+pr+2,pr,P,NOW,0);if(A.done){ctx.globalAlpha=.5+.3*Math.sin(NOW*5);cmpCirc(cx,y+pr+2,pr+3,T.c2,1);ctx.globalAlpha=1}y+=pr*2+12}
 if(R.tier==='b'){const pcy=y+pr+(R.crown?20:8);A.cx=cx;A.cy=pcy;
  const cr=R.crown&&f>.7;if(cr)cmpPlanet(cx,pcy,pr,P,NOW,1);else artDrawPlanet(ctx,cx,pcy,pr,P.look,P.seed,P.owner,NOW);
  ctx.globalAlpha=Math.min(.72,f*1.3)*(cr?.6:1);ctx.drawImage(artDisc(pr,'#000000'),cx-pr,pcy-pr);ctx.globalAlpha=1;cmpCirc(cx,pcy,pr+2,cr?CDC2:'#9a90b0',1);
  if(f>.4){const k=clamp((f-.4)/.1,0,1);ctx.globalAlpha=k;txt('BLACK',cx,pcy-7,'#e8e0fa',k<1?4:3,1,'#000000');ctx.globalAlpha=1;if(f<.52){ctx.globalAlpha=(.52-f)*5;ctx.fillStyle='#ffffff';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1}}
  if(cr){const k=clamp((f-.7)/.18,0,1);cmpSkull(cx-7,pcy-pr-18-Math.round((1-k)*16),CDC2,2)}
  ry=pcy+pr+12}
 else{const sw=clamp(Math.round(W*(tall?.5:.42)),78,120),pos=A.done?A.T:cmpReelPos(A,f),cy=Math.round(y+sh*1.5+10);A.cx=cx;A.cy=cy;
  const ci=Math.floor(pos+.5);if(ci!==A.tick&&!A.done){A.tick=ci;if(NOW-A.tkT>.045){A.tkT=NOW;cmpSnd('tick')}}
  cmpReel(cx,cy,sw,sh,pos,A.done,R.tier,A.t<.25?A.t/.25:A.t<.55?1-(A.t-.25)/.3:0);
  if(!wp&&land){const pr2=Math.min(pr,Math.round(sh*1.6)),px=cx-Math.round(sw/2)-22-pr2;if(px-pr2>SAFE.l+4){cmpPlanet(px,cy,pr2,P,NOW,0);if(A.done){ctx.globalAlpha=.5+.3*Math.sin(NOW*5);cmpCirc(px,cy,pr2+3,T.c2,1);ctx.globalAlpha=1}}}ry=cy+Math.round(sh*1.5)+12;
  if(!A.done){let ox=cx-((tw('60%')+6)*3+6)/2;for(const r of CROLL)ox+=cmpChip(ox,ry,Math.round(r[1]*100)+'%',r[0],0)+3;txt('ROLLING'+'...'.slice(0,((NOW*4)|0)%4),cx,ry+13,UIC.dim,1,1)}}
 for(const s of A.sp){if(s.l<=0)continue;s.l-=dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=70*dt;ctx.globalAlpha=Math.min(1,s.l*2);ctx.fillStyle=s.c;ctx.fillRect(Math.round(A.cx+s.x),Math.round(A.cy+s.y),2,2)}ctx.globalAlpha=1;
 if(A.done){const nm=T.nm+' WORLD',sc=tw(nm,2)<=W-8?2:1;txt(nm,cx,ry,R.tier==='b'?'#e8e0fa':T.c2,sc,1,UIC.sh);ry+=sc===2?15:9;cmpTxtBlock(l,mX(),ry,mW(),UIC.tx,1)}
 button(0,0,W,H,'','cmprollok',1,256);
 button(mX(),Math.max(by,0),mW(),b,A.done?'CONTINUE':'SKIP','cmprollok',0,A.done?32:0,A.done?(mine?'':'THE TURN PASSES'):'',UIC.dim)}
// ---- the UPGRADE TREE: tiers as rows, a trunk and branches, locked nodes greyed with a lock ----
function cmpTreeLay(x,y,w,team,ns,ex){ex=ex|0;const nodes=CTREE[team],gut=16,gap=4,aw=w-gut,cap=Math.max(1,Math.floor((aw+gap)/(ns+gap))),pos=[],rows=[],tiers=[];let yy=y+9;
 for(let t=1;t<=3;t++){const ix=[];nodes.forEach((n,i)=>{if(n.t===t)ix.push(i)});if(!ix.length)continue;const nr=Math.ceil(ix.length/cap),per=Math.ceil(ix.length/nr),t0=yy;
  for(let r=0;r<nr;r++){const part=ix.slice(r*per,(r+1)*per),rw=part.length*ns+(part.length-1)*gap,x0=Math.round(x+gut+(aw-rw)/2);
   part.forEach((i,k)=>{pos[i]={x:x0+k*(ns+gap),y:yy}});rows.push({t:t,y:yy,x0:x0,x1:x0+rw});yy+=ns+9+ex}
  tiers.push({t:t,y0:t0,y1:yy-9-ex});yy+=4+ex}
 return{pos:pos,rows:rows,tiers:tiers,h:yy-y-ex*2,cx:Math.round(x+gut+aw/2)}}
function cmpDrawTree(u,team,x,y,w,ns,pick,sel,ex){const Ly=cmpTreeLay(x,y,w,team,ns,ex),nodes=CTREE[team],h2=ns>>1,bl=((NOW*3)|0)%2;CMP.tpos=Ly.pos;
 // the root, the trunk and the branches
 const rc=CCOL[team];ctx.fillStyle=UIC.sh;ctx.fillRect(Ly.cx-3,y-1,7,6);ctx.fillStyle=rc;ctx.fillRect(Ly.cx-2,y,5,4);ctx.fillStyle='#fff1cc';ctx.fillRect(Ly.cx-1,y+1,1,1);
 let prevB=y+4;for(const r of Ly.rows){const open=cmpTierOpen(u,team,r.t),c=open?'#7a4ab0':'#2e2040',by=r.y-5;ctx.fillStyle=c;ctx.fillRect(Ly.cx,prevB,1,by-prevB+1);
  const a=Math.min(r.x0+h2,Ly.cx),z=Math.max(r.x1-h2,Ly.cx);ctx.fillRect(a,by,z-a+1,1);nodes.forEach((n,i)=>{const p=Ly.pos[i];if(p&&p.y===r.y)ctx.fillRect(p.x+h2,by,1,5)});prevB=r.y+ns}
 // a node that continues another one (level II of the same upgrade): its own branch from the first
 nodes.forEach((n,i)=>{if(!n.a)return;const pn=cmpNodePrev(team,n),pi=nodes.indexOf(pn),a=Ly.pos[pi],b=Ly.pos[i];if(!a||!b)return;const lv=cmpNodeLv(u,team,pn);cmpLine(a.x+h2+2,a.y+ns,b.x+h2+2,b.y-1,lv>=pn.mx?UIC.wa:'#5a4878')});
 for(const t of Ly.tiers){const open=cmpTierOpen(u,team,t.t),my=Math.round((t.y0+t.y1+ns)/2)-3;txt(ROMAN[t.t],x+1,my-(open?0:4),open?UIC.wa:UIC.dk);if(!open)cmpLock(x+1,my+4,UIC.dk)}
 nodes.forEach((n,i)=>{const p=Ly.pos[i];if(!p)return;const lv=cmpNodeLv(u,team,n),why=cmpNodeWhy(u,team,n),maxed=lv>=n.mx,lock=!!why&&!maxed,av=!why;
  button(p.x,p.y,ns,ns,'','cmptn',i,(i===sel?4:0)|(pick&&av?32:0));
  ctx.save();ctx.beginPath();ctx.rect(p.x+1,p.y+1,ns-2,ns-7);ctx.clip();if(lock)ctx.globalAlpha=.3;cmpIcon(n.sp,p.x+h2,p.y+Math.round((ns-6)/2)+1,ns-4,ns-8);ctx.restore();ctx.globalAlpha=1;
  const pw=n.mx*4-1,px=Math.round(p.x+(ns-pw)/2),py=p.y+ns-5;for(let k=0;k<n.mx;k++){ctx.fillStyle=k<lv?(maxed?'#ffe14d':rc):'#2a2040';ctx.fillRect(px+k*4,py,3,2)}
  if(maxed)rectO(p.x+1,p.y+1,ns-2,ns-3,'#ffe14d');if(lock)cmpLock(p.x+ns-7,p.y+2,'#8f7aae');if(i===sel)rectO(p.x-2,p.y-2,ns+4,ns+4,bl?'#fff1cc':UIC.wa)});
 return Ly}
function cmpTreeInfo(x,y,w,h,u,team,n,pick){const lv=cmpNodeLv(u,team,n),why=cmpNodeWhy(u,team,n),maxed=lv>=n.mx;panel(x,y,w,h,'rgba(16,8,28,.92)',maxed?'#ffe14d':why?UIC.bd:CCOL[team]);
 ctx.save();ctx.beginPath();ctx.rect(x+3,y+3,22,h-6>22?22:h-6);ctx.clip();ctx.drawImage(glowSpr(10,CCOL[team]),x+3,y+3);cmpIcon(n.sp,x+14,y+14,20,20);ctx.restore();
 txt(n.nm,x+29,y+4,CCOL2[team]);txt('LV '+lv+'/'+n.mx,x+w-5,y+4,maxed?'#ffe14d':UIC.wa,1,2);
 const tl=['TIER '+ROMAN[n.t],UIC.dim];wrap(n.ds,w-34).slice(0,Math.max(1,Math.floor((h-22)/7))).forEach((s,i)=>txt(s,x+29,y+12+i*7,UIC.tx));
 const st=maxed?['MAXED','#ffe14d']:!why?(pick?['READY: TAKE IT',UIC.ac]:['OPEN: TAKE IT AFTER A WIN',UIC.ac]):[why,UIC.dn];txt(st[0],x+5,y+h-9,st[1]);txt(tl[0],x+w-5,y+h-9,tl[1],1,2)}
function cmpScrTree(dt){const u=CMP.u,me=u.side,pick=!!(u.pend&&u.pend.perk),tm=pick?me:(CMP.tab?1-me:me),nodes=CTREE[tm],land=L.land,b=bH();
 let sel=CMP.tn;if(!(sel>=0&&sel<nodes.length)||CMP.tnT!==tm){sel=0;CMP.tnT=tm;if(pick&&cmpNodeWhy(u,tm,nodes[sel])){const f=nodes.findIndex(n=>!cmpNodeWhy(u,tm,n));if(f>=0)sel=f}}CMP.tn=sel;
 cmpBg();dimBg(.3);const sp=cmpSpent(u,tm),n=nodes[sel];
 const rw=land?clamp(Math.floor(W*.34),150,200):0,tx=land?SAFE.l+6:4+SAFE.l,tw2=land?W-rw-SAFE.l-SAFE.r-18:W-8-SAFE.l-SAFE.r,rx=W-SAFE.r-rw-4,ccx=tx+(tw2>>1);
 let y=L.top+5;const t1='UPGRADE TREE';txt(t1,ccx,y,UIC.ac,tw(t1,2)<=tw2?2:1,1,UIC.sh);y+=tw(t1,2)<=tw2?14:8;
 txt(pick?'BATTLE WON: SPEND '+u.pend.perk+' POINT'+(u.pend.perk>1?'S':''):CSIDE[tm]+(tm===me?' - YOUR TREE':' - ENEMY TREE'),ccx,y,pick?(((NOW*3)|0)%2?'#d4ff9a':UIC.ac):CCOL2[tm],1,1);y+=8;
 txt('SPENT '+sp+(sp<2?' - TIER II AT 2':sp<5?' - TIER III AT 5':' - ALL TIERS OPEN'),ccx,y,UIC.dim,1,1);y+=9;
 let ry=L.top+6;
 if(!pick){const bw=land?(rw-3)>>1:Math.min(84,(tw2-3)>>1),bx=land?rx:Math.round(ccx-bw-1),by=land?ry:y;
  button(bx,by,bw,b-4,'YOURS','cmptab',0,CMP.tab?0:4);button(bx+bw+3,by,bw,b-4,'ENEMY','cmptab',1,CMP.tab?4:0);if(land)ry+=b+2;else y+=b+2}
 const ns=land?clamp(Math.floor((H-y-14)/3)-13,20,28):clamp(Math.floor((tw2-16-20)/6),20,26);
 // tall portrait: spread the rows and grow the info panel into the spare height
 let ex=0,ih=44;if(land){const L0=cmpTreeLay(tx,y,tw2,tm,ns,0),nr=L0.rows.length+L0.tiers.length-2,fr=H-SAFE.b-8-y-L0.h;if(fr>0)ex=Math.min(14,Math.floor(fr*.7/Math.max(1,nr)))}else{const L0=cmpTreeLay(tx,y,tw2,tm,ns,0),nr=L0.rows.length+L0.tiers.length-2,fr=H-SAFE.b-b-8-6-y-ih-6-L0.h;if(fr>0){ex=Math.min(14,Math.floor(fr*.55/Math.max(1,nr)));ih=Math.min(ih+Math.floor((fr-ex*nr)*.4),Math.max(ih,wrap(n.ds,W-8-SAFE.l-SAFE.r-34).length*7+28))}}
 const Ly=cmpDrawTree(u,tm,tx,y,tw2,ns,pick,sel,ex);y+=Ly.h+2;
 if(land){const ih=clamp(H-ry-SAFE.b-b-18,40,64);cmpTreeInfo(rx,ry,rw,ih,u,tm,n,pick);ry+=ih+6;
  // the rules of the tree, when there is room for them
  const hl=[['ONE POINT FOR EVERY BATTLE WON',UIC.wa],['TIER II OPENS AFTER 2 POINTS SPENT, TIER III AFTER 5',UIC.dim],['THE ENEMY BUYS FROM ITS OWN TREE BY THE SAME RULES',UIC.dim]];
  if(H-SAFE.b-b-14-ry>=cmpTxtH(hl,rw-10)+6)cmpTxtBlock(hl,rx+5,ry+3,rw-10,UIC.tx,0);
  if(pick){const ok=!cmpNodeWhy(u,tm,n);button(rx,Math.max(ry,H-SAFE.b-b-8),rw,b,ok?'TAKE':'PICK A GREEN NODE','cmptake',0,ok?32:1,ok?n.nm:'',UIC.dim)}
  else button(rx,Math.max(ry,H-SAFE.b-b-8),rw,b,'BACK','cmpback',0,0);return}
 const x=4+SAFE.l,w=W-8-SAFE.l-SAFE.r;y=Math.max(y,Math.round((y+H-SAFE.b-b-14-ih)/2));cmpTreeInfo(x,y,w,ih,u,tm,n,pick);y+=ih+6;
 y=Math.max(y,H-SAFE.b-b-8);if(pick){const ok=!cmpNodeWhy(u,tm,n);button(mX(),y,mW(),b,ok?'TAKE '+n.nm:'PICK A GREEN NODE','cmptake',0,ok?32:1)}else button(mX(),y,mW(),b,'BACK','cmpback',0,0)}
function cmpTreeMove(d){const P=CMP.tpos;if(!P)return;const c=P[CMP.tn];if(!c){CMP.tn=0;return}let best=-1,bs=1e9;
 P.forEach((p,i)=>{if(!p||i===CMP.tn)return;const dx=p.x-c.x,dy=p.y-c.y,al=dx*d[0]+dy*d[1];if(al<=2)return;const s=al+Math.abs(dx*d[1]-dy*d[0])*2.2;if(s<bs){bs=s;best=i}});if(best>=0){CMP.tn=best;sfx('ui')}}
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
// the launch animation: a mothership jump (VERTX attack), a meteor shower from the source world (brood attack), a colony
// dropship or a seedstone (claim). Then the battle (or the settle phase; without the front module a claim settles here).
function cmpScrLaunch(dt){const A=CMP.anim,u=CMP.u;if(!A){cmpGo('sysmap',1);return}A.t+=dt;cmpBg();const g=cmpGeo(1);cmpSysHdr(g);
 const D=A.D,P=u.planets[D.pi],bl=((NOW*4)|0)%2;cmpDrawSys(g,{hi:i=>i===D.pi?(bl?'#ff3b4a':'#ffc23d'):i===D.src?'#d4ff9a':'',lbl:i=>i===D.pi||i===D.src});
 const f=clamp(A.t/A.d,0,1),b=cmpPPos(g,P,NOW),e=f<.5?2*f*f:1-2*(1-f)*(1-f);
 if(A.k==='meteor'){const S=D.src>=0?u.planets[D.src]:null,a=S?cmpPPos(g,S,NOW):[g.x0-10,g.y0-10,0],nm=S?CMETN[cmpTierOf(S)]:3,ang=Math.atan2(b[1]-a[1],b[0]-a[0]);
  for(let k=0;k<nm;k++){const fk=clamp((A.t-k*.13)/(A.d-.55),0,1);if(fk<=0||fk>=1)continue;const ek=fk*fk,off=(k-(nm-1)/2)*7*(1-ek);
   artSeedstone(ctx,a[0]+(b[0]-a[0])*ek-Math.sin(ang)*off,a[1]+(b[1]-a[1])*ek+Math.cos(ang)*off-Math.sin(ek*Math.PI)*12,1,NOW,.35+.65*ek,ang)}
  if(f>.8){ctx.globalAlpha=(1-f)*5;cmpCirc(b[0],b[1],b[2]+(f-.8)*60,'#ffc23d',1);ctx.globalAlpha=1}}
 else if(A.k==='fleet'){const a=[g.x0-24,g.y0+8],x=a[0]+(b[0]-a[0])*e,y=a[1]+(b[1]-a[1])*e-Math.sin(e*Math.PI)*14;
  for(let i=1;i<8;i++){ctx.globalAlpha=.5-i*.06;ctx.fillStyle=i%2?'#4fe3ff':'#c9f8ff';const ang=Math.atan2(b[1]-a[1],b[0]-a[0]);ctx.fillRect(Math.round(x-Math.cos(ang)*i*5),Math.round(y+3-Math.sin(ang)*i*5),3,1)}ctx.globalAlpha=1;
  if(f<1){cmpMsIcon(x-6,y,1);const s=SPR.dropship;if(s&&f>.15){ctx.drawImage(s.f[0],Math.round(x-18-s.w/2),Math.round(y+8));ctx.drawImage(s.f[0],Math.round(x-26-s.w/2),Math.round(y-6))}}
  if(f>.85){ctx.globalAlpha=(1-f)*6;cmpCirc(b[0],b[1],4+(f-.85)*120,'#c9f8ff',1);ctx.globalAlpha=1}}
 else{const mine=cmpOwnList(u,A.att).filter(i=>i!==D.pi),a=mine.length?cmpPPos(g,u.planets[mine[0]],NOW):[g.x0-10,g.cy,0],x=a[0]+(b[0]-a[0])*e,y=a[1]+(b[1]-a[1])*e-Math.sin(e*Math.PI)*12,ang=Math.atan2(b[1]-a[1],b[0]-a[0]);
  cmpDots(a[0],a[1],b[0],b[1],CCOL[A.att],5,NOW*8,a[2]+3,b[2]+3);if(f<1){if(A.k==='ship'){const s=SPR.dropship;if(s)ctx.drawImage(b[0]<a[0]?s.l[0]:s.f[0],Math.round(x-s.w/2),Math.round(y-s.h/2))}else artSeedstone(ctx,x,y,1,NOW,.3+.7*e,ang)}
  if(f>.85){ctx.globalAlpha=(1-f)*6;cmpCirc(b[0],b[1],b[2]+(f-.85)*50,CCOL2[A.att],1);ctx.globalAlpha=1}}
 const lb=D.kind==='claim'?(A.att===u.side?'SETTLING ':CSIDE[A.att]+' SETTLES ')+P.nm:A.att===u.side?(A.k==='fleet'?'FLEET JUMP TO ':'METEORS TO ')+P.nm:CSIDE[A.att]+' ATTACKS '+P.nm;
 txt(lb,W>>1,H-SAFE.b-14,A.att===u.side?UIC.ac:UIC.dn,1,1,UIC.sh);
 if(A.t>A.d){const fl=clamp((A.t-A.d)/.35,0,1);ctx.globalAlpha=fl;ctx.fillStyle='#fff1cc';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;
  if(fl>=1&&!A.go){A.go=1;if(D.fb){CMP.anim=null;cmpClaimResolve(u,D.pi,D.by,D.min,null);CMP.sel=D.pi;cmpGo('roll')}else cmpStartBattle(D)}}
 button(0,0,W,H,'','cmpskip',0,256)}
// the enemy attacks one of your worlds: the alert screen, then the defence battle
function cmpScrInvade(dt){const u=CMP.u,iv=u.pend&&u.pend.inv;if(!iv||!u.planets[iv.pi]){cmpPendClr(u,'inv');cmpGo(cmpResumeScr(u));return}cmpBg();
 const P=u.planets[iv.pi],S=iv.src>=0?u.planets[iv.src]:null,me=u.side,foe=1-me,cx=W>>1,t=cmpTierOf(P)||'g',dc=u.dc[me]===iv.pi,st=S?cmpTierOf(S):'g';
 const T=[[foe?'VERTX IS ATTACKING '+P.nm+' FROM ORBIT WITH A MOTHERSHIP.':'THE BROOD IS ATTACKING '+P.nm+' WITH METEORS'+(S?' FROM '+S.nm+' ('+CTIER[st].nm+': '+CMETN[st]+' METEORS)':'')+'.',UIC.wa],
  ['YOUR WORLD: LEVEL '+CTIER[t].nm+', '+cmpTmin(P)+' MIN OF PROGRESS. '+cmpTierBn(t,me)+'.',UIC.tx],
  dc?['IT IS YOUR DREADCROWN. IF YOUR '+(me?'COMMANDER':'EMPRESS')+' DIES THERE, IT IS LOST'+((u.perks[me].succ|0)?'.':' FOR GOOD.'),CDC2]:null,
  me?['IF YOUR MOTHERSHIP FALLS, THE FLEET LOSES IT ('+u.ms+' LEFT).',UIC.dim]:['SHOOT DOWN THE MOTHERSHIP AND VERTX LOSES IT ('+u.ms+' LEFT).',UIC.dim],
  ['LOSE THE BATTLE AND '+P.nm+' BECOMES A '+CSIDE[foe]+' WORLD.',UIC.dim]];
 const by=H-SAFE.b-bH()-10,w=mW(),th=cmpTxtH(T,w),pr=clamp(Math.round(Math.min(W*.16,(by-L.top-th-60)*.28)),12,36),tot=18+pr*2+16+th;let y=L.top+6+Math.max(0,Math.round((by-L.top-8-tot)/2.4));
 txt('INVASION!',cx,y,((NOW*3)|0)%2?UIC.dn:'#ff8f9a',2,1,UIC.sh);y+=18;
 const py=y+pr+6;cmpPlanet(cx,py,pr,P,NOW,dc);cmpCirc(cx,py,pr+4+(((NOW*4)|0)%2),'#ff3b4a',1);if(dc)cmpSkull(cx+pr-2,py-pr-6,CDC2,1);
 cmpChip(cx,py+pr+5,'LEVEL '+CTIER[t].nm,t,1);
 const ph=(NOW*.5)%1;if(foe===0){for(let k=0;k<3;k++){const q=(ph+k*.33)%1;artSeedstone(ctx,cx+pr*2.4-q*pr*1.3-k*6,py-pr*1.5+q*pr*.9,1,NOW,.8,Math.atan2(.9,-1.3))}}
 else{const q=ph;cmpMsIcon(Math.round(cx+pr*2.2-q*pr*1.2-6),Math.round(py-pr*1.6+q*pr*.5),1);const s=SPR.dropship;for(let k=1;k<3;k++)ctx.drawImage(s.l[0],Math.round(cx+pr*2.4-q*pr*1.4-s.w/2+k*9),Math.round(py-pr*1.2+q*pr*.6+(k===1?-7:7)))}
 y=py+pr+18;cmpTxtBlock(T,mX(),y,w,UIC.tx,1);
 mbtn(by,'DEFEND '+P.nm,'cmpdef',0,32,'TO BATTLE','#d4ff9a')}
function cmpScrEnd(dt){const u=CMP.u,won=SCR==='uwon',me=u.side,cx=W>>1;cmpBg();
 const g=cmpGeo(1);cmpDrawSys(g,{});dimBg(.6);let y=L.top+Math.round(H*.07);
 if(won){y=hTitle(me?'SYSTEM':'VERTX FLEES',y,'#ffe14d');y=hTitle(me?'CONQUERED':'THE SYSTEM',y,'#ffe14d')}else{y=hTitle('UNIVERSE',y,UIC.dn);y=hTitle('LOST',y,UIC.dn)}y+=4;
 if(me||!won){const fw=Math.max(cmpMsMax(u),u.ms)*15-2;cmpFleet(cx+fw/2,y,u);y+=10}
 const n=u.planets.length,nb=cmpCount(u,0).n,vh='VERTX HOLDS '+cmpCount(u,1).n+' OF THE '+n+' WORLDS, THE BROOD '+nb+'.',t=won?[[me?(nb?vh+' THE '+u.sys+' SYSTEM IS YOURS.':'THE BROOD HOLDS NO WORLD OF THE '+u.sys+' SYSTEM ANY MORE.'):'ALL VERTX MOTHERSHIPS ARE DOWN. THE BOARD GIVES UP THE '+u.sys+' SYSTEM.',UIC.tx],[me?'THE BOARD IS PLEASED: REWARDS ARE ON THE WAY.':'ALL HAIL THE QUEEN.',UIC.ac]]
  :[[me?'THE LAST MOTHERSHIP IS GONE. THE '+u.sys+' SYSTEM BELONGS TO THE BROOD.':(nb?vh:'THE BROOD HOLDS NO WORLD.')+' THE '+u.sys+' SYSTEM BELONGS TO VERTX.',UIC.tx],[me?'THE BOARD FIRES YOU.':'THE LAST SEEDSTONE IS DUST.',UIC.wa]];
 y=cmpTxtBlock(t,mX(),y,mW(),UIC.tx,1)+4;
 if(won&&((NOW*2)|0)%2)txt('MORE SYSTEMS COMING SOON',cx,y,UIC.cy,1,1,UIC.sh);if(won)y+=12;
 panel(mX(),y,mW(),8*6+6,'#140a1f',UIC.bd);y+=4;const S=u.stats;y=statRow(y,'DIFFICULTY',DIFF[u.diff].nm,UIC.wa);y=statRow(y,'BATTLES WON',S.won+' / '+S.bat,UIC.ac);
 y=statRow(y,'WORLDS HELD',cmpCount(u,me).n+' / '+n,UIC.tx);y=statRow(y,'TURNS',''+(u.tn|0),UIC.tx);y=statRow(y,me?'ALIENS SLAIN':'INVADERS SLAIN',S.kills,UIC.tx,1);y=statRow(y,'TIME IN BATTLE',fmtT(S.time));y+=10;
 y=Math.max(y,H-SAFE.b-bH()*2-16);y=mbtn(y,won?'TO TITLE':'KEEP AS RECORD','cmpkeep',0,32,'THE SLOT KEEPS THIS UNIVERSE',UIC.dim);if(!won)mbtn(y,'CLEAR SLOT','cmpclear',0,16)}

// ---------------- actions ----------------
function cmpMyTurn(u){return u.st==='map'&&u.turn===u.side&&!u.pend}
function cmpCycle(d){const u=CMP.u,n=u.planets.length;if(CMP.mode==='src'){const own=cmpOwnList(u);if(!own.length)return;const i=own.indexOf(CMP.src);CMP.src=own[((i<0?0:i)+d+own.length)%own.length];return}
 if(SCR==='crown'){const bl=cmpOwnList(u).filter(i=>cmpTierOf(u.planets[i])==='b');if(!bl.length)return;const i=bl.indexOf(CMP.sel);CMP.sel=bl[((i<0?0:i)+d+bl.length)%bl.length];return}
 // cycle in on-screen order (left to right by current position) so the arrows feel spatial
 const g=cmpGeo(),ord=u.planets.map((p,i)=>[i,cmpPPos(g,p,NOW)[0]]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]),k=ord.indexOf(CMP.sel);CMP.sel=ord[((k<0?0:k)+d+n)%n]}
function cmpBestSrc(u){const own=cmpOwnList(u);let b=own[0];for(const i of own)if(cmpPow(u,i)>cmpPow(u,b))b=i;return b}
// a launch (attack or defend): the carry/veterans pick first when the perk is owned and there are survivors
function cmpPrepLaunch(D){const u=CMP.u,me=u.side;D.carry=D.carry||[];
 if(D.kind!=='claim'&&(u.perks[me][me?'vets':'carry']|0)>0&&u.surv[me]&&u.surv[me].length){const have={};for(const t of u.surv[me])if(DEF[t])have[t]=(have[t]|0)+1;CMP.carry={D:D,have:have,pick:{},max:6};cmpGo('carry',1);return}
 cmpLaunch(D)}
function cmpLaunch(D){const u=CMP.u,P=u.planets[D.pi],claim=D.kind==='claim',hold=cmpSideOf(P),att=claim||hold<0?D.by:1-hold;
 CMP.anim={D:D,t:0,d:claim?2.0:2.4,att:att,k:claim?(att?'ship':'seed'):(att?'fleet':'meteor')};CMP.carry=null;cmpGo('launch',1);sfx(att?'drop':'evolve')}
function cmpAct(a,arg){const u=CMP.u;
 if(a==='rfcall'){if(G&&MODE==='game'&&!cmpCall(G.pt)){toast('NO REINFORCEMENTS RIGHT NOW',UIC.wa);sfx('err')}return}
 if(!u)return;const me=u.side;
 switch(a){
 case'cmpgo':{if(u.st!=='intro'||SCR!=='intro')break;cmpLaunch({pi:0,kind:me?'attack':'home',src:-1,carry:[],by:1,first:1});break}
 case'cmpsel':{const i=arg|0;if(CMP.mode==='src'){if(cmpSideOf(u.planets[i])===me)CMP.src=i;else CMP.sel=i}else CMP.sel=i;sfx('ui');break}
 case'cmpprev':cmpCycle(-1);sfx('ui');break;
 case'cmpnext':cmpCycle(1);sfx('ui');break;
 case'cmpatk':{const P=u.planets[CMP.sel];if(!cmpMyTurn(u)||!P||cmpSideOf(P)!==1-me){sfx('err');break}
  if(me===1){const t=cmpTierOf(P);confirmBox('ATTACK '+P.nm+'?','THREAT '+CTIER[t].nm+', '+cmpTmin(P)+' MIN OF PROGRESS'+(u.dc[0]===CMP.sel?', THE EMPRESS DREADCROWN':'')+'. A MOTHERSHIP JUMPS IN. IF IT IS DESTROYED THE FLEET LOSES IT ('+u.ms+' LEFT).',()=>cmpPrepLaunch({pi:CMP.sel,kind:'attack',src:-1,by:me}),'ATTACK');break}
  const own=cmpOwnList(u);if(!own.length){sfx('err');break}if(own.length===1){cmpPrepLaunch({pi:CMP.sel,kind:'attack',src:own[0],by:me});break}CMP.mode='src';CMP.src=cmpBestSrc(u);sfx('ui');break}
 case'cmplaunch':if(CMP.mode==='src'&&CMP.src>=0&&cmpMyTurn(u)){CMP.mode='';cmpPrepLaunch({pi:CMP.sel,kind:'attack',src:CMP.src,by:me})}break;
 case'cmpcancel':CMP.mode='';sfx('ui2');break;
 case'cmpclaim':{const P=u.planets[CMP.sel];if(!cmpMyTurn(u)||!P||cmpSideOf(P)>=0){sfx('err');break}if(!(CMP.setm>=1))CMP.setm=10;cmpGo('claim',1);sfx('ui');break}
 case'cmpsetd':CMP.setm=clamp((CMP.setm|0)+(arg|0),1,CSETMAX);sfx('ui');break;
 case'cmpsetm':CMP.setm=clamp(arg|0,1,CSETMAX);sfx('ui');break;
 case'cmpclaimok':{const P=u.planets[CMP.sel];if(SCR!=='claim'||!cmpMyTurn(u)||!P||cmpSideOf(P)>=0){sfx('err');break}
  cmpLaunch({pi:CMP.sel,kind:'claim',src:-1,carry:[],by:me,mode:'settle',min:clamp(CMP.setm|0,1,CSETMAX),fb:typeof frontMatchInit!=='function'});break}
 case'cmphold':if(!cmpMyTurn(u)){sfx('err');break}confirmBox('HOLD?','ALL YOUR WORLDS GROW +'+CHOLD+' MIN. NO ENEMY WORLD GROWS. THEN IT IS THE '+CSIDE[1-me]+' TURN.',()=>{const n=cmpHold(u,me);cmpMsg(n+' WORLDS +'+CHOLD+' MIN');sfx('evolve');uniSave()},'HOLD');break;
 case'cmpaiskip':{const A=CMP.ai;if(A)A.t=A.dec?CAI_T0+CAI_T1:CAI_T0;break}
 case'cmpcrown':{if(!(u.pend&&u.pend.crown))break;const P=u.planets[CMP.sel];if(!P||cmpSideOf(P)!==me||cmpTierOf(P)!=='b'){sfx('err');break}cmpCrown(u,me,CMP.sel);cmpPendClr(u,'crown');cmpSnd('crown');cmpGo(cmpResumeScr(u));break}
 case'cmpupg':if(u.turn!==me&&u.turn>=0&&u.st==='map'){sfx('err');break}CMP.tab=0;cmpGo('upg');sfx('ui');break;
 case'cmptab':CMP.tab=arg?1:0;sfx('ui');break;
 case'cmptn':CMP.tn=arg|0;sfx('ui');break;
 case'cmptake':{const pd=u.pend,n=CTREE[me][CMP.tn];if(!pd||!pd.perk)break;if(!n||!cmpTake(u,me,n)){sfx('err');break}
  pd.perk--;if(pd.perk<=0||!CTREE[me].some(m=>!cmpNodeWhy(u,me,m)))cmpPendClr(u,'perk');cmpLog(u,'UPGRADE: '+n.nm);cmpMsg(n.nm+(n.k==='fleet'?': A NEW MOTHERSHIP JOINS':''));sfx('evolve');cmpGo(cmpResumeScr(u));break}
 case'cmpback':cmpGo('sysmap');sfx('ui2');break;
 case'cmpquit':uniSave();MODE='title';SCR='main';sfx('ui2');break;
 case'cmprollok':{const A=CMP.roll;if(A&&!A.done){A.t=A.d;break}if(arg)break;cmpPendClr(u,'roll');CMP.roll=null;cmpGo(cmpResumeScr(u));sfx('ui');break}
 case'cmpcp':case'cmpcm':{const C=CMP.carry;if(!C)break;let n=0;for(const k in C.pick)n+=C.pick[k];const v=C.pick[arg]|0;
  if(a==='cmpcp'&&v<(C.have[arg]|0)&&n<C.max)C.pick[arg]=v+1;else if(a==='cmpcm'&&v>0)C.pick[arg]=v-1;else{sfx('err');break}sfx('ui');break}
 case'cmpcgo':{const C=CMP.carry;if(!C)break;const l=[];for(const k in C.pick)for(let i=0;i<C.pick[k];i++)l.push(k);C.D.carry=l;cmpLaunch(C.D);break}
 case'cmpcback':CMP.carry=null;cmpGo(cmpResumeScr(u),1);sfx('ui2');break;
 case'cmpskip':if(CMP.anim&&CMP.anim.t<CMP.anim.d)CMP.anim.t=CMP.anim.d;break;
 case'cmpdef':{const iv=u.pend&&u.pend.inv;if(!iv)break;cmpPrepLaunch({pi:iv.pi,kind:'defend',src:iv.src,by:iv.by==null?1-me:iv.by});break}
 case'cmpkeep':uniSave();MODE='title';SCR='main';sfx('ui2');break;
 case'cmpclear':confirmBox('CLEAR SLOT '+u.slot+'?','THE '+u.sys+' UNIVERSE WILL BE DELETED. THIS CANNOT BE UNDONE.',()=>{sSet(SLOTK[u.slot],null);const pm=sGet('xbA');if(pm&&pm.indexOf('"ptr"')>=0)sSet('xbA',null);CMP.u=null;MODE='title';SCR='main';toast('SLOT CLEARED',UIC.wa)},'CLEAR',true);break;
 }}
// BACK / Escape / gamepad B on a campaign screen. Returns true when handled (false: the title BACK goes to the main menu)
function cmpBack(){if(!CMPSCR[SCR])return false;const u=CMP.u;
 if(SCR==='sysmap'){if(CMP.mode){CMP.mode='';sfx('ui2')}return true}
 if(SCR==='claim'){cmpGo('sysmap',1);sfx('ui2');return true}
 if(SCR==='tree'||SCR==='upg'||SCR==='perk'){if(!(u&&u.pend&&u.pend.perk))cmpGo('sysmap');return true}
 if(SCR==='carry'){cmpAct('cmpcback');return true}if(SCR==='roll'){cmpAct('cmprollok');return true}
 if(SCR==='intro'||SCR==='ulost'||SCR==='uwon'){uniSave();return false}return true}
function cmpKey(c){if(!CMPSCR[SCR]||UI.conf)return false;const u=CMP.u;
 if(SCR==='sysmap'||SCR==='crown'){const m={ArrowLeft:'cmpprev',ArrowRight:'cmpnext',ArrowUp:'cmpprev',ArrowDown:'cmpnext',KeyA:'cmpprev',KeyD:'cmpnext',KeyW:'cmpprev',KeyS:'cmpnext',KeyH:'cmphold',KeyU:'cmpupg',KeyC:'cmpclaim'}[c];if(m){cmpAct(m);return true}
  if(c==='KeyL'&&typeof ulOpen==='function'){ulOpen(0);return true}// the update log (the LOG button)
  if(c==='Enter'||c==='Space'){if(SCR==='crown')cmpAct('cmpcrown');else if(u.turn!==u.side&&u.turn>=0)cmpAct('cmpaiskip');else if(CMP.mode==='src')cmpAct('cmplaunch');else{const P=u.planets[CMP.sel];cmpAct(P&&cmpSideOf(P)<0?'cmpclaim':'cmpatk')}return true}
  if(c==='Escape')return cmpBack();return false}
 if(SCR==='claim'){const m={ArrowLeft:-1,ArrowRight:1,ArrowUp:5,ArrowDown:-5,KeyA:-1,KeyD:1,KeyW:5,KeyS:-5,Minus:-1,Equal:1}[c];if(m){cmpAct('cmpsetd',m);return true}if(c==='Enter'||c==='Space'){cmpAct('cmpclaimok');return true}if(c==='Escape')return cmpBack();return false}
 if(SCR==='tree'||SCR==='upg'||SCR==='perk'){const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],KeyA:[-1,0],KeyD:[1,0],KeyW:[0,-1],KeyS:[0,1]}[c];if(d){cmpTreeMove(d);return true}
  if(c==='Enter'||c==='Space'){cmpAct(u.pend&&u.pend.perk?'cmptake':'cmpback');return true}if(c==='Tab'||c==='KeyE'){if(!(u.pend&&u.pend.perk)){CMP.tab=CMP.tab?0:1;sfx('ui')}return true}
  if(c==='Escape')return cmpBack();return false}
 if(c==='Escape'){if(cmpBack())return true;SCR='main';return true}
 if(c==='Enter'||c==='Space'){const m={intro:'cmpgo',carry:'cmpcgo',invade:'cmpdef',launch:'cmpskip',roll:'cmprollok'}[SCR];if(m){cmpAct(m);return true}}
 return false}
