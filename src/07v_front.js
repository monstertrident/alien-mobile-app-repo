// ===================== 07v_front: CAMPAIGN BATTLE FRONT (owned by the front agent) =====================
// World tiers in battle, meteor invasions, settle and fortify (instant build) mode. See the agent's API notes.
// Entry: frontMatchInit(N), called at the end of cmpMatchInit (campaign) and by newMatch for o.front (test battles).
// Hooks (guarded one-liners in the shared files): frontEff (end of recalcEff), frontCap (supCap, hCap), frontArmor (hurt),
// frontTick (update), frontHold (matchCheck), frontFrame + frontHUD (tick), frontBars (drawBars), frontDrawWorld (renderWorld).
// State: G.fr (saved with G). Quick play never sets G.fr, so every hook is a no-op there.
// SYMMETRY: the tier, progress, planner, settle and fortify rules are the same for both sides and for the player and the AI.

// ---------- numbers to tune ----------
// world tiers (for the side that holds the world): k = health and damage, cap = extra max capacity (brood supply cap and
// VERTX troop limit), arm = VERTX armor (share of max health), reg = extra brood regeneration, spd = brood speed
const FRT={g:{nm:'GREEN',c:'#7cff4f',k:1,cap:0,arm:0,reg:0,spd:1},o:{nm:'ORANGE',c:'#ff9a2a',k:1.1,cap:0,arm:0,reg:0,spd:1},
 r:{nm:'RED',c:'#ff3b4a',k:1.15,cap:25,arm:0,reg:0,spd:1},b:{nm:'BLACK',c:'#e4dcf4',k:1.25,cap:50,arm:.25,reg:.5,spd:1.2}};
// progress per minute of world time: roughly what an undisturbed side gathers (brood biomass, DNA and queen XP; VERTX credits)
const FRRATE={0:{bio:240,dna:6,xp:60},1:{cr:170}};
// the share of a battle progress budget the planner leaves unspent (the side starts the fight with it)
const FRRES=.1;
// the attacker of a held world brings supplies worth this share of the holder's progress minutes (frBudget, no planner):
// a high tier world (RED 7-10, BLACK 20-30 minutes ahead) is a fortress, and the invasion that comes for it is bigger
const FRATK=.4;
// meteor invasion: warning time, small meteors by source tier, units per small meteor [min,max], their mix, starting
// biomass, the queen level it arrives with (the source world's growth), drones in the big meteor, fall times (small, big), stagger, blast radius / damage (small, big: units / buildings),
// the distance the big meteor tries to keep from VERTX buildings, the small ones' distance from it, impact reveal (s),
// most war chest troops (frMetChest)
const FRMET={warn:30,n:{g:2,o:3,r:4,b:6},k:{g:[3,3],o:[3,4],r:[4,5],b:[5,5]},
 mix:{g:['skitter','spitter','skitter'],o:['spitter','skitter','brute','spitter'],r:['brute','spitter','borer','spitter','skitter'],b:['brute','spitter','borer','brute','spitter']},
 bio:{g:300,o:450,r:600,b:900},lv:{g:2,o:3,r:4,b:5},drones:3,fs:2.2,fb:3.2,gap:.55,rS:16,dS:45,rB:60,dBU:240,dBB:380,far:170,cl:[40,170],rv:3,chest:60};
// Dreadcrown rolls at battle start: commander discount, a 3rd royal (r3), a 4th (r4)
const FRROLL={disc:.25,r3:.25,r4:.01};

// ---------- module state ----------
const FRM={k:[1,1],cap:[0,0],arm:[0,0],reg:[0,0],spd:[1,1]};// per-team cache, rebuilt by frontEff
const FRCR={lo:null,hd:null};// the terrain canvases that already carry this battle's craters
const FRFX=[];// short impact flashes drawn above the fog (not saved)
let FRLAST=null;// the last settle snapshot (tests; also kept when no campaign takes it)

// ---------- tiers ----------
// end of recalcEff: scale the holder's effective stats. EFF is rebuilt from DEF every time, so nothing compounds.
function frontEff(){for(let t=0;t<2;t++){FRM.k[t]=1;FRM.cap[t]=0;FRM.arm[t]=0;FRM.reg[t]=0;FRM.spd[t]=1}
 const F=G&&G.fr;if(!F)return;
 if(F.hx!==undefined&&typeof MAP!=='undefined'&&MAP){MAP.hx=F.hx;MAP.hy=F.hy}
 const T=FRT[F.tier],h=F.hold;if(!T||(h!==0&&h!==1))return;
 FRM.k[h]=T.k;FRM.cap[h]=T.cap;if(h===1)FRM.arm[1]=T.arm;else{FRM.reg[0]=T.reg;FRM.spd[0]=T.spd}
 for(const k in EFF){const d=DEF[k];if(!d||d.t!==h||d.spc)continue;const e=EFF[k];
  if(T.k!==1){if(e.hp)e.hp*=T.k;if(e.dmg)e.dmg*=T.k;if(e.burst)e.burst*=T.k;if(e.sap)e.sapD=(e.sapD||95)*T.k}
  if(h===0&&T.spd!==1){if(e.spd)e.spd*=T.spd;if(e.spdB)e.spdB*=T.spd}}}
// extra max capacity for team (brood supply cap / VERTX troop limit)
function frontCap(t){return FRM.cap[t]|0}
// BLACK VERTX armor: a bar of 25% max health (set on the first hit) that takes damage first, never heals, and throws what
// it absorbs back at the attacker (ranged attackers too). A splash (one attacker hurting several at the same moment: a
// bile bomb, a blast) throws back once, what its primary target (the one that absorbed most) absorbed. Called from hurt()
// after the side modifiers; returns what is left. A heart in its seed nest (07y) takes nothing.
const FRREF={t:-1,m:new Map()};// this moment's reflections by attacker id: the most absorbed so far
function frontArmor(t,a,src){if(t.pfN)return 0;if(!FRM.arm[t.t]||t.sp||!(a>0))return a;
 if(t.armM===undefined){t.armM=Math.round(t.mhp*FRM.arm[t.t]);t.arm=t.armM}
 if(!(t.arm>0))return a;const ab=Math.min(t.arm,a);t.arm-=ab;
 if(!G.pre){for(let i=0;i<2;i++)part(t.x+rr(-2,2),t.y-t.r-t.z-1,rr(-16,16),rr(-24,-6),rr(.2,.35),pick(['#9fc4e8','#dff1ff','#5b8bb8']),1,1,30)}
 if(src&&!src.dead&&src.t!==t.t&&!src.sp&&src.hp>0){if(FRREF.t!==G.t){FRREF.t=G.t;FRREF.m.clear()}const p=FRREF.m.get(src.id)||0,ref=ab-p;
  if(ref>0){FRREF.m.set(src.id,ab);if(!G.pre&&Math.random()<.5)part(src.x,src.y-src.r-src.z,rr(-10,10),rr(-18,-6),.25,'#dff1ff',1,1,10);hurt(src,ref,null,1)}}
 if(t.arm<=0){t.arm=0;if(!G.pre)floatT('ARMOR DOWN',t.x,t.y-t.r-10,'#9fc4e8')}
 return a-ab}
// BLACK brood: +50% of the regeneration they already have, and every brood unit regains .5 hp/s anywhere (every .5 s)
function frRegen(el){const R=FRM.reg[0];if(!R)return;
 for(const e of ENTS){if(e.dead||e.t!==0||e.sp||e.hp>=e.mhp)continue;let r;
  if(e.d.bld){if(e.prog<1)continue;r=(e.type==='heart'?3:.6)*R}
  else if(e===G.queen){r=(1.2+.5*G.lv)*(G.lv>=5?2:1)*(onCreep(e.x,e.y)?1:.25)*R+.5}
  else r=(onCreep(e.x,e.y)?R:0)+.5;
  e.hp=Math.min(e.mhp,e.hp+r*el)}}
// the holder's units and buildings already on the map when the tier is applied
function frLift(h){const k=FRM.k[h];if(k===1)return;for(const e of ENTS){if(e.dead||e.t!==h||e.sp)continue;e.mhp*=k;e.hp*=k}}
function frTierText(F){const T=FRT[F.tier];if(!T)return'';const mine=F.hold===G.pt,p=(mine?'LEVEL ':'THREAT ')+T.nm+': ';
 if(T.k===1)return p+'NO BONUS';let s=p+'+'+Math.round((T.k-1)*100)+'% HEALTH AND DAMAGE';if(T.cap)s+=', +'+T.cap+' CAPACITY';
 if(T.arm&&F.hold===1)s+=', ARMOR THAT REFLECTS';if(T.reg&&F.hold===0)s+=', +50% REGEN, +20% SPEED';return s}

// ---------- small helpers ----------
// run fn with every toast, banner and sound muted (the planner places a lot at once)
function frQuiet(fn){const p=G.pre,b=G.bot;G.pre=p||{q:1};G.bot=b||1;try{return fn()}finally{G.pre=p;G.bot=b}}
function frNear(x,y,r0,r1){for(let k=0;k<24;k++){const a=Math.random()*TAU,d=rr(r0,r1),px=clamp(x+Math.cos(a)*d,8,WW-8),py=clamp(y+Math.sin(a)*d*.8,8,WH-8);
  if(inPool(px,py))continue;let ok=true;for(const q of MAP.rocks)if(dd(px,py,q.x,q.y)<(q.r+4)*(q.r+4)){ok=false;break}if(ok)return[px,py]}return[clamp(x,8,WW-8),clamp(y+r0,8,WH-8)]}
function frUnit(t,x,y){const e=spawn(t,clamp(x,6,WW-6),clamp(y,6,WH-6));e.gx=e.tx=e.x;e.gy=e.ty=e.y;e.ord='idle';e.ptx=NaN;if(t==='drone'){e.st='gather';e.node=nearestNode(e.x,e.y)}return e}
// a finished building (no cost here, no build time); brood buildings spread their full creep at once
function frPlace(type,x,y){const d=DEF[type],b=spawn(type,x,y);b.prog=1;if(d.t===0){b.cr=d.creep||0;if(b.cr)creepMarkE(b,b.cr)}else if(type==='outpost')b.heal=1;G.blkDirty=1;return b}
function frWPick(W){let s=0;for(const k in W)s+=W[k];let r=Math.random()*s;for(const k in W){r-=W[k];if(r<=0)return k}return Object.keys(W)[0]}
function frWorld(){return G.cmp&&G.cmp.pnm?G.cmp.pnm:'THIS WORLD'}
function frSrcTier(N){const s=N.stier!==undefined?N.stier:N.src;if(typeof s==='string'&&FRT[s])return s;if(s&&typeof s==='object'&&FRT[s.tier])return s.tier;return'g'}
// remove every planet entity of team t (settle: the other side is not there; meteors: the brood rides them)
function frClearTeam(t){for(let i=ENTS.length-1;i>=0;i--){const e=ENTS[i];if(e.t===t&&!e.sp){e.sel=0;ENTS.splice(i,1)}}
 SEL.length=0;UI.info=null;if(t===0){G.heart=null;G.queen=null;G.qT=-1}else G.hq=null;
 creepMark(0,0,WW,WH);creepFlush();rebuildBlockS();G.sup=supUsed()}
function frExplore(t){try{fogReady();const X=FOG.ex[t?1:0];if(X)X.fill(1)}catch(e){}}

// ---------- budgets ----------
// the resources of min minutes of progress for team (survey = SURVEY CORPS / SPORE BLOOM perk level, settles only)
function frBudget(team,min,survey){const m=Math.max(0,+min||0)*(1+.2*(survey|0)),R=FRRATE[team?1:0];
 return team?{cr:Math.round(R.cr*m)}:{bio:Math.round(R.bio*m),dna:Math.round(R.dna*m),xp:Math.round(R.xp*m)}}
function frontSettleBudget(team,min,survey){return frBudget(team,min,survey)}
function frAdd(team,B){if(!B)return;if(team===1){G.h.cr+=B.cr|0;return}G.bio+=B.bio|0;G.dna+=B.dna|0;if(B.xp>0)frQuiet(()=>addXP(B.xp))}

// ---------- the instant build planner ----------
// frontAutoBuild(team,budget,res): add budget ({bio,dna,xp} for the brood, {cr} for VERTX, or a number of minutes; null =
// nothing new) and spend what the side then has (minus the share res, default FRRES) on a sensible base and army, built at once.
function frontAutoBuild(team,budget,res){if(!G)return;if(typeof budget==='number')budget=frBudget(team,budget,0);res=res===undefined?FRRES:res;
 frQuiet(()=>{if(team===1)frPlanVx(budget,res);else frPlanBrood(budget,res)});
 creepMark(0,0,WW,WH);creepFlush();rebuildBlockS();G.blkDirty=0;G.sup=supUsed();if(G.h){vxHQ();vxCPCache()}}
// --- brood: drones, gene pool, gut pits, ascension, spore towers, burrows, DNA, then the army (sacs as supply needs)
function frBSpot(type,ax,ay,r0,r1,ang,spr){for(let k=0;k<16;k++){const a=ang===undefined?Math.random()*TAU:ang+rr(-spr,spr),d=rr(r0,r1),x=Math.round(ax+Math.cos(a)*d),y=Math.round(ay+Math.sin(a)*d*.85);
  if(canBuildAt(type,x,y))return[x,y];if(k%4===3){const p=findBuildSpot(type,x,y);if(p)return p}}return null}
function frBroodMix(){const lv=G.lv,W={skitter:1};if(lv>=2){W.skitter=.55;W.spitter=.45}if(lv>=3){W.skitter=.35;W.spitter=.35;W.brute=.3}
 if(lv>=4){W.skitter=.3;W.spitter=.3;W.brute=.25;W.borer=.15}if(typeof brSuperOK==='function'&&brSuperOK()){W.reaver=.15;W.lancer=.12}return W}
// DNA: the cheapest carapace / claw / acid level first, then one mutation for each caste the queen can make
const FRMUT={skitter:0,spitter:-1,brute:-1,borer:1};
function frBroodDNA(){for(let g=0;g<12;g++){let best=null,bc=1e9;for(const k in UPG){const l=G.up[k]|0;if(l<3&&UPG[k].cost[l]<bc){bc=UPG[k].cost[l];best=k}}if(!best||G.dna<bc)break;buyUpg(best)}
 for(const c in FRMUT){if(G.mut[c]||G.lv<(DEF[c].lv||1)||!MUTS[c])continue;const i=FRMUT[c]<0?(Math.random()*2)|0:FRMUT[c],m=MUTS[c][i];if(m&&G.dna>=m.cost)buyMut(c,i)}}
function frPlanBrood(B,res){B=B||{};G.bio+=B.bio|0;G.dna+=B.dna|0;if(B.xp>0)addXP(B.xp);
 const h=G.heart&&!G.heart.dead?G.heart:null,q=G.queen&&!G.queen.dead?G.queen:null,o=h||q;if(!o)return;const ax=o.x,ay=o.y;
 const tot=Math.max(0,G.bio*(1-res)-(res>0?30:0));let left=tot;
 const pay=c=>{if(c>left||c>G.bio)return false;G.bio-=c;left-=c;return true};
 const bld=(type,r0,r1,ang,spr)=>{const d=DEF[type];if(d.max&&countType(type,0)>=d.max)return null;if(left<d.cost)return null;const p=frBSpot(type,ax,ay,r0,r1,ang,spr);if(!p||!pay(d.cost))return null;const b=frPlace(type,p[0],p[1]);creepFlush();return b};
 const room=s=>{for(let k=0;k<20&&supUsed()+s>supCap();k++){const c0=supCap();if(!bld('sac',16,64))return false;if(supCap()<=c0)return false}return supUsed()+s<=supCap()};
 const fa=Math.atan2(WH/2-ay,WW/2-ax);// threats come from the open map: face its centre
 // 1. drones
 const nd=clamp(Math.round(8+tot/260),8,22);for(let i=countType('drone',0);i<nd;i++){if(!room(1)||!pay(DEF.drone.cost+10))break;const p=frNear(ax,ay+6,12,40);frUnit('drone',p[0],p[1])}
 // 2. the gene pool
 if(tot>=450&&!countType('pool',0))bld('pool',18,46);
 // 3. gut pits at the nearest far fungus fields
 const np=tot>=4000?2:tot>=1600?1:0;
 if(np>countType('pit',0)){const fs=MAP.fields.filter(f=>!f.near).sort((a,b)=>dd(a.x,a.y,ax,ay)-dd(b.x,b.y,ax,ay));
  for(const f of fs){if(countType('pit',0)>=np||left<DEF.pit.cost)break;const p=findBuildSpot('pit',Math.round(f.x+(ax-f.x)*.15),Math.round(f.y+(ay-f.y)*.15));if(p&&pay(DEF.pit.cost)){frPlace('pit',p[0],p[1]);creepFlush()}}}
 // 4. ascension (instant): the ascendant pool, then the heart (super broods); big budgets only, the army comes first
 if(h&&typeof brPool==='function'&&G.lv>=BRC.pool.lv&&G.dna>=BRC.pool.dna+BRC.heart.dna&&tot>=4500){const pl=brPool();
  if(pl&&!pl.bAsc&&pay(BRC.pool.bio)){G.dna-=BRC.pool.dna;brAscDone(pl)}
  if(brPoolAsc()&&!G.brHA&&pay(BRC.heart.bio)){G.dna-=BRC.heart.dna;brAscDone(h)}}
 // 5. spore towers in front of the hive
 const nt=clamp(Math.round(2+tot/450),2,16);for(let i=countType('tower',0),k=0;i<nt&&k<nt+6;k++){if(bld('tower',28,72,fa,1.4))i++;else if(left<DEF.tower.cost)break}
 // 6. burrows for the borers
 if(G.lv>=4&&tot>=1500){const nb=tot>=4000?2:1;for(let i=countType('burrow',0),k=0;i<nb&&k<4;k++)if(bld('burrow',24,60,fa,1.2))i++}
 // 6b. the underhive: found it, dig and furnish it in proportion to the budget (07k_under)
 if(typeof ugFrontBuild==='function')ugFrontBuild(tot,pay);
 // 7. DNA
 frBroodDNA();
 // 8. the army, while biomass and supply (and room for sacs) last
 const W=frBroodMix();
 for(let g=0;g<220;g++){let c=frWPick(W);if(left<DEF[c].cost+10)c='skitter';const d=DEF[c];if(left<d.cost+10)break;
  if(!room(d.sup||1)||!pay(d.cost+10))break;const p=frNear(ax+Math.cos(fa)*26,ay+Math.sin(fa)*22,4,42);frUnit(c,p[0],p[1])}
 G.sup=supUsed()}
// --- VERTX: ship level, armory, command posts (each on its own cleared ground), turrets, outposts, pylons, a fence line
// with a gate, engineers, then troops up to the troop limit
const FRVXT=[0,0,600,1600,3000,5000];// budget that buys ship level n
const FRVXINF=.75;// share of a VERTX budget for infrastructure (the rest buys troops)
function frVxOk(type,x,y){if(typeof cmpVxOk==='function')return cmpVxOk(type,x,y);if(onCreep(x,y))return false;const m=type==='hq'?200:130;return dd(x,y,MAP.hx,MAP.hy)>=m*m}
function frCPs(){const r=[];for(const e of ENTS)if(!e.dead&&e.t===1&&e.type==='hq'&&e.prog>=1&&!e.sp)r.push(e);return r}
function frNearN(c,type){let n=0;for(const e of ENTS)if(!e.dead&&e.type===type&&e.t===1&&dd(e.x,e.y,c.x,c.y)<VXCPR*VXCPR)n++;return n}
function frZone(x,y){const hs=G.h;if(!Array.isArray(hs.zones))hs.zones=[];hs.zones.push({id:++hs.zid,x:Math.round(x),y:Math.round(y),r:VXZR,p:1,s:4,n:0,nb:0,t:G.t,cr:0})}
function frCPOk(x,y,cps){if(vxPlaceWhy('hq',x,y,1)||!frVxOk('hq',x,y))return false;const h=G.heart;if(h&&!h.dead&&dd(x,y,h.x,h.y)<VXCPHEART*VXCPHEART)return false;
 for(const c of cps)if(dd(x,y,c.x,c.y)<150*150)return false;return true}
function frCPSpot(cps){let best=null,bs=-1e9;const main=cps[0];
 const cand=EDGES.map(k=>{const z=MAP.lz[k],dx=WW/2-z.x,dy=WH/2-z.y,dl=Math.hypot(dx,dy)||1;return[z.x+dx/dl*46,z.y+dy/dl*46]});
 for(let i=0;i<40;i++)cand.push([rr(40,WW-40),rr(40,WH-40)]);
 for(const c0 of cand)for(let k=0;k<4;k++){const x=Math.round(c0[0]+(k?rr(-30,30):0)),y=Math.round(c0[1]+(k?rr(-30,30):0));if(!frCPOk(x,y,cps))continue;
  const s=main?-Math.abs(Math.sqrt(dd(x,y,main.x,main.y))-175)+rr(0,30):Math.sqrt(dd(x,y,MAP.hx,MAP.hy))+rr(0,40);if(s>bs){bs=s;best=[x,y]}break}
 return best}
function frVSpot(type,c,r0,r1,ang,spr){for(let k=0;k<40;k++){const a=k<28?ang+rr(-spr,spr):Math.random()*TAU,d=rr(r0,r1),x=Math.round(c.x+Math.cos(a)*d),y=Math.round(c.y+Math.sin(a)*d*.85);
  if(!vxPlaceWhy(type,x,y)&&frVxOk(type,x,y))return[x,y]}return null}
function frFenceLine(c,pay){const a=Math.atan2(WH/2-c.y,WW/2-c.x),cx=c.x+Math.cos(a)*44,cy=c.y+Math.sin(a)*40,hz=Math.abs(Math.cos(a))<Math.abs(Math.sin(a));
 const Ln=hz?vxWallLine(cx-40,cy,cx+40,cy,0):vxWallLine(cx,cy-40,cx,cy+40,1),mid=Ln.length>>1;
 for(let i=0;i<Ln.length;i++){const w=Ln[i],t=i===mid?'gate':'fence';if(vxWallWhy(t,w[0],w[1])||!frVxOk(t,w[0],w[1]))continue;if(!pay(HBLD[t].cost))break;const b=frPlace(t,w[0],w[1]);b.wo=w[2]}}
function frVxMix(t){const W={marine:6,raider:1.2,medic:1.3};if(t>=2){W.marine=3.5;W.flamer=1.4;W.arc=1.4;W.sniper=1.1;W.raider=.8}if(t>=3)W.mech=1;if(t>=4)W.gunship=.8;return W}
function frPlanVx(B,res){const hs=G.h;B=B||{};hs.cr+=B.cr|0;const tot=Math.max(0,hs.cr*(1-res)-(res>0?40:0));let left=tot,inf=Math.max(tot*FRVXINF,Math.min(tot,HBLD.hq.cost+150));
 // infrastructure (posts, defences, ship level, armory) may use FRVXINF of the budget; troops get the rest
 const payI=c=>{if(c>inf||c>left||c>hs.cr)return false;hs.cr-=c;left-=c;inf-=c;return true},pay=c=>{if(c>left||c>hs.cr)return false;hs.cr-=c;left-=c;return true};
 const nT=clamp(2+Math.floor(tot/1200),2,6);
 const post=c=>{const a=Math.atan2(WH/2-c.y,WW/2-c.x);for(let i=frNearN(c,'turret');i<nT;i++){const p=frVSpot('turret',c,18,58,a,1.6);if(!p||!payI(HBLD.turret.cost))break;frPlace('turret',p[0],p[1])}};
 const newCP=cps=>{const p=frCPSpot(cps);if(!p||!payI(HBLD.hq.cost))return null;frZone(p[0],p[1]);const c=frPlace('hq',p[0],p[1]);vxHQ();vxCPCache();return c};
 // 1. the main command post and its turrets
 let cps=frCPs();if(!cps.length&&newCP(cps))cps=frCPs();if(!cps.length)return;const main=vxHQ()||cps[0];post(main);
 // 2. ship level and armory
 while(hs.tech<HTECH.length&&tot>=FRVXT[hs.tech+1]&&payI(HTECH[hs.tech].cost))hs.tech++;
 const A=tot>=5000?3:tot>=2600?2:tot>=1100?1:0;
 for(const k of['wpn','arm','med']){const lim=Math.min(hs.tech,k==='med'?A-1:A);while(hs.arm[k]<lim&&payI(HARM[k].cost[hs.arm[k]]))hs.arm[k]++}
 recalcEff();hApplyHp();
 // 3. more posts (1 per 2400 credits of budget, max 3), each with its turrets
 const want=clamp(1+Math.floor(tot/2400),1,3);while(cps.length<want){const c=newCP(cps);if(!c)break;cps=frCPs();post(c)}
 for(const c of cps)post(c);
 // 4. an outpost (ship II) and a shield pylon (ship III) per post, then a fence line with a gate in front of the main post
 for(const c of cps){const a=Math.atan2(WH/2-c.y,WW/2-c.x);
  if(hs.tech>=2&&tot>=1000&&countType('outpost',1)<3&&!frNearN(c,'outpost')){const p=frVSpot('outpost',c,28,60,a+Math.PI,1.5);if(p&&payI(HBLD.outpost.cost))frPlace('outpost',p[0],p[1])}
  if(hs.tech>=3&&tot>=2500&&countType('pylon',1)<3&&!frNearN(c,'pylon')){const p=frVSpot('pylon',c,16,42,a,1.2);if(p&&payI(HBLD.pylon.cost))frPlace('pylon',p[0],p[1])}}
 if(tot>=700)frFenceLine(main,payI);
 // 5. engineers, then troops up to the troop limit
 const ne=2+(tot>=2000?1:0)+(tot>=4000?1:0);
 for(let i=countType('engineer',1);i<ne;i++){if(hPop()+1>hCap()||!pay(HCOST.engineer))break;const p=frNear(main.x,main.y+main.r+8,6,30);frUnit('engineer',p[0],p[1])}
 const W=frVxMix(hs.tech);
 for(let g=0;g<140;g++){let u=frWPick(W);if(left<HCOST[u]||hPop()+(HLOAD[u]||1)>hCap())u='marine';if(hPop()+1>hCap()||!pay(HCOST[u]))break;
  const c=cps[g%cps.length],p=frNear(c.x,c.y+c.r+10,8,42);frUnit(u,p[0],p[1])}}

// ---------- saved bases: the levels a side reached on a world ----------
// frontBaseX(team): stored by cmpSnapBase with a base (as base.x) next to its buildings and units: pm = the progress minutes
// already built into it (a holder that kept its world; 0 after a conquest or a settle), brood queen XP and level, upgrades,
// mutations, pool upgrades and ascension; VERTX ship level and armory. Same for both sides, the player and the AI.
function frontBaseX(team){if(!G)return null;const F=G.fr,x={pm:F&&F.hold===team&&F.mode!=='settle'?Math.round(F.tmin||0):0};
 if(team===0){x.lv=G.lv;x.xp=Math.round(G.xp);x.up=Object.assign({},G.up);x.mut=Object.assign({},G.mut);if(G.brUp)x.bu=Object.assign({},G.brUp);x.asc=G.brHA?1:0}
 else if(G.h){x.tech=G.h.tech|0;x.arm=Object.assign({},G.h.arm)}return x}
// cmpMatchInit calls this right before it restores a saved base: the levels come back first, so supply, troop room and
// stats count them, and the tier's extra capacity is open for the restore (frontMatchInit then applies the whole tier).
function frontPreBase(N){if(!G||!N||!N.base)return;const h=N.hold;if(h!==0&&h!==1||N.base.s!==h)return;
 frQuiet(()=>frBaseApply(h,N.base.x));const T=FRT[N.tier];if(T)FRM.cap[h]=T.cap}
// put saved levels back on team (they only raise what the side has; unknown keys from other versions are skipped)
function frBaseApply(team,x){if(!x||typeof x!=='object')return;
 if(team===0){if(+x.xp>G.xp)addXP(+x.xp-G.xp);
  for(const k in x.up||{})if(k in G.up)G.up[k]=Math.max(G.up[k]|0,clamp(x.up[k]|0,0,3));
  for(const k in x.mut||{}){const id=x.mut[k];if(id&&!G.mut[k]&&MUTS[k]&&MUTS[k].some(m=>m.id===id))G.mut[k]=id}
  if(x.bu&&typeof brU==='function'){const u=brU();for(const k in x.bu)if(k in u)u[k]=Math.max(u[k]|0,x.bu[k]|0)}
  recalcEff();applyHp()}
 else{const hs=G.h;if(!hs)return;if((x.tech|0)>hs.tech)hs.tech=Math.min(HTECH.length,x.tech|0);
  for(const k in x.arm||{})if(k in hs.arm)hs.arm[k]=Math.max(hs.arm[k]|0,clamp(x.arm[k]|0,0,3));recalcEff();hApplyHp()}}
// a saved ascended hive: the restored gene pool and the heart ascend again at once
function frAscBack(){const h=G.heart;if(typeof brPool!=='function'||!h||h.dead)return;const pl=brPool();if(pl&&!pl.bAsc)brAscDone(pl);if(!G.brHA&&brPoolAsc())brAscDone(h)}

// ---------- battle start ----------
// frontMatchInit(N): N = the campaign hand-off (CMP.next) or a hand-made test object. Fields read: tier ('g'|'o'|'r'|'b'|null),
// hold (0|1|null), tmin (holder progress minutes), home (the world is the holder's Dreadcrown), mode ('battle'|'settle'),
// settle {team,min}, survey (perk level, else G.perks[team].survey), inv ('drop'|'meteor'; default: meteor when VERTX holds),
// stier or src (the attacker's source world tier for the meteor count), elite {0:bool,1:bool}, ms (motherships left).
function frontMatchInit(N){if(!N||!G)return;
 frActs();
 const hold=N.hold===0||N.hold===1?N.hold:null;
 const F=G.fr={tier:FRT[N.tier]&&hold!==null?N.tier:null,hold:hold,tmin:Math.max(0,+N.tmin||0),home:N.home?1:0,mode:N.mode==='settle'?'settle':'battle',
  inv:'drop',src:frSrcTier(N),ms:N.ms|0,elite:{0:!!(N.elite&&N.elite[0]),1:!!(N.elite&&N.elite[1])},
  ph:'',st:null,met:null,roll:{disc:0,roy:0},msg:[],intro:0,rT:0,cr:[],pm:0};
 const BX=N.base&&N.base.s===hold&&N.base.x;if(BX)F.pm=clamp(+BX.pm||0,0,F.tmin);
 if(G.h&&(hold===1||F.mode==='settle'))G.h.brief=4;// the O-187 landing brief does not fit a world VERTX already holds
 if(F.mode==='settle'){frSettleInit(N);return}
 F.inv=hold===1&&N.inv!=='drop'?'meteor':'drop';
 let B=null;
 frQuiet(()=>{
  // 1. the tier: new stats for everything spawned from now on, then lift what already stands
  if(F.tier){recalcEff();frLift(hold)}
  if(BX&&BX.asc&&hold===0)frAscBack();
  // 2. the Dreadcrown and its special unit
  if(F.home&&hold!==null&&typeof eliteSetup==='function')eliteSetup(hold);
  // 3. rolls (2.5): the commander discount (before the planner spends anything)
  if(F.elite[1]&&Math.random()<FRROLL.disc){F.roll.disc=1;if(typeof eliteDiscount==='function')eliteDiscount(1);F.msg.push(['t','COMMANDER DISCOUNT: VERTX BUILDINGS 40% CHEAPER HERE',UIC.cy])}
  // 4. progress: the AI holder builds at once; the player holder gets the FORTIFY phase with the same budget
  // (a saved base already holds F.pm of them: its buildings, units and levels came back in cmpMatchInit via frontPreBase)
  const dm=Math.max(0,F.tmin-F.pm);if(hold!==null&&dm>0){B=frBudget(hold,dm,0);if(hold!==G.pt){frontAutoBuild(hold,B,FRRES);B=null}}
  // 5. the Empress roll: a 3rd (or 4th) royal guard for the queen
  if(F.elite[0]&&G.queen&&!G.queen.dead){const r=Math.random(),n=r<FRROLL.r4?4:r<FRROLL.r3?3:0;if(n){F.roll.roy=n;frRoyals(n);F.msg.push(['t',n===4?'THE EMPRESS SENDS TWO MORE ROYAL GUARDS':'THE EMPRESS SENDS A THIRD ROYAL GUARD',UIC.mg])}}
  // 6. how the attacker arrives
  if(F.inv==='meteor')frMetInit();
  // 7. the attacker's war chest: supplies worth FRATK of the holder's progress (credits, or brood in the meteors and DNA)
  if(hold!==null&&F.tmin>0){const W=frBudget(1-hold,F.tmin*FRATK,0);if(hold===0)G.h.cr+=W.cr|0;else{G.bio+=frMetChest(W.bio|0);G.dna+=W.dna|0}}
 });
 if(B)frFortInit(B);
 if(F.tier)F.msg.push(['t',frTierText(F),FRT[F.tier].c]);
 if(F.inv==='meteor'&&!F.ph)F.msg.unshift(G.pt===1?['b','BROOD METEORS INBOUND','DEFEND '+frWorld()+' - IMPACT IN '+fmtT(FRMET.warn),UIC.dn]:['b','METEOR STRIKE','THE BROOD FALLS ON '+frWorld()+' IN '+fmtT(FRMET.warn),UIC.ac]);
 creepMark(0,0,WW,WH);creepFlush();rebuildBlockS();G.sup=supUsed()}
// royal guards: the elite module owns the effect (eliteRoyals(n) = the queen should have n royals); without it spawn them here
function frRoyals(n){if(typeof eliteRoyals==='function'){eliteRoyals(n);return}const q=G.queen;if(!q)return;
 for(let i=countType('royal',0);i<n;i++){const r=spawn('royal',clamp(q.x+(i%2?18:-18),8,WW-8),clamp(q.y+18+(i>>1)*8,8,WH-8));r.gx=r.x;r.gy=r.y}}

// ---------- SETTLE (claim) and FORTIFY: a frozen build phase where everything builds at once ----------
function frSettleInit(N){const F=G.fr,s=N.settle||{},team=s.team===1||s.team===0?s.team:(N.hold===1?1:0),min=Math.max(0,+s.min||0);
 const sv=N.survey!==undefined?N.survey|0:((G.perks[team]||{}).survey|0);
 F.hold=team;F.tier=null;F.inv='';frClearTeam(1-team);
 if(team===1)frVxLand();else G.vxHold=1;
 const B=frBudget(team,min,sv);frAdd(team,B);
 F.ph='settle';F.st={team:team,min:min,bud:B};frExplore(team);
 F.msg.push(['b','SETTLE '+frWorld(),'TIME IS FROZEN - EVERYTHING YOU BUY BUILDS AT ONCE',team?UIC.cy:UIC.ac]);
 F.msg.push(['t','AUTO LETS THE PLANNER SPEND THE REST. COMPLETE CLAIMS THE WORLD.',UIC.tx])}
// VERTX settlers: the fleet is in orbit and the first squad stands on cleared ground at the far landing zone
function frVxLand(){const hs=G.h;G.vxOn=1;G.vxT=0;G.vxHold=0;spSpawnFleet();hs.dsMax=vxDsMax();const lz=vxFarLZ();hs.lz=lz;frZone(lz.x,lz.y);
 VXSQUAD.forEach((t,i)=>{frUnit(t,lz.x+FORM[i*2+2],lz.y+10+FORM[i*2+3])});vxCPCache()}
function frFortInit(B){const F=G.fr;frAdd(F.hold,B);F.ph='fort';F.st={team:F.hold,min:F.tmin,bud:B};
 F.msg.unshift(['b','FORTIFY '+frWorld(),'SPEND THE BANKED RESOURCES - TIME IS FROZEN',UIC.cy]);
 F.msg.push(['t','SKIP LETS THE PLANNER BUILD. START BEGINS THE BATTLE.',UIC.tx])}
// what the phase owner still holds (biomass or credits) and its budget
function frLeft(t){return Math.floor(t?G.h.cr:G.bio)}
function frBudTot(st){const b=st&&st.bud||{};return st.team?(b.cr|0):(b.bio|0)}
// finish everything under way at once: eggs, cocoons, buildings, ascension, dropships, gunships, pods, clearing zones
function frResolve(){let ch=0;G.layCd=0;if(typeof BRRM!=='undefined')BRRM.t=-1;
 const n=ENTS.length;
 for(let i=0;i<n;i++){const e=ENTS[i];if(!e||e.dead||e.sp)continue;
  if(e.t===0){
   if(e.type==='egg'){if(typeof brTakeRoom!=='function'||brTakeRoom()){e.wt=0;setType(e,'larva');e.tm=1;e.idleT=0;fxHatch(e.x,e.y);G.sup=supUsed();if(typeof brOnHatch==='function')brOnHatch(e,e);ch=1}}
   else if(e.type==='cocoon'&&e.into){hatchCaste(e);ch=1}
   else if(e.type==='ucocoon'&&typeof brUltraHatch==='function'){brUltraHatch(e);ch=1}
   else if(e.d.bld){if(e.prog<1){if(e.rg&&typeof brHeartDone==='function')brHeartDone(e);else completeBld(e);ch=1}
    if(e.d.creep&&e.cr<e.d.creep){e.cr=e.d.creep;creepMarkE(e,e.cr);ch=1}if(e.bAscT>0&&typeof brAscDone==='function'){brAscDone(e);ch=1}}}
  else{
   if(e.type==='dropship'){if(e.cargo&&e.cargo.length){for(const ty of e.cargo){if(!DEF[ty])continue;const u=spawn(ty,e.lx,e.ly);hLanded(u,e);u.x=u.tx;u.y=u.ty;u.ord='idle';u.gx=u.x;u.gy=u.y;u.ptx=NaN}}e.cargo=null;e.dead=1;e.gone=1;ch=1}
   else if(e.d.bld&&e.prog<1){hBuildDone(e);for(const o of ENTS)if(o.site===e)o.site=null;ch=1}
   else if(e.d.fly&&(e.x<0||e.y<0||e.x>WW||e.y>WH)){e.x=clamp(e.tx,8,WW-8);e.y=clamp(e.ty,8,WH-8);e.gx=e.x;e.gy=e.y;ch=1}}}
 const hs=G.h;if(hs){hs.cd.drop=0;if(Array.isArray(hs.zones))for(const z of hs.zones)if(z.p<1&&!vxCreepNear(z.x,z.y,VXZCREEP)){vxZoneDone(z);ch=1}
  const D=G.dir;if(D&&D.q.length){const q=D.q.splice(0);for(const it of q)hSpawnItem(it);ch=1}}
 if(ch){creepFlush();rebuildBlockS();G.blkDirty=0;G.sup=supUsed();if(hs){vxHQ();vxCPCache()}}}
function frAutoFinish(){const F=G.fr;if(F.ph==='fort')frontFortDone(1);else if(F.ph==='settle'){frResolve();frontAutoBuild(F.st.team,null,0);frontSettleDone()}}
// AUTO / SKIP (key N): the planner spends what is left (fortify: then the battle starts)
function frAuto(){const F=G&&G.fr;if(!F||!F.ph)return;if(F.ph==='fort'){frontFortDone(1);return}
 frResolve();const l0=frLeft(F.st.team);frontAutoBuild(F.st.team,null,0);frResolve();sfx('build');
 toast(frLeft(F.st.team)<l0?'THE PLANNER SPENT THE REST':'NOTHING LEFT TO SPEND',UIC.ac)}
// COMPLETE / START (key Enter)
function frOk(){const F=G&&G.fr;if(!F||!F.ph)return;if(UI.conf){doAct('cyes');return}if(F.ph==='fort'){frontFortDone(0);return}
 const l=frLeft(F.st.team),T=frBudTot(F.st);
 if(l>Math.max(60,T*.2)){confirmBox('COMPLETE THE CLAIM?',l+(F.st.team?' CREDITS':' BIOMASS')+' ARE STILL UNSPENT. AUTO CAN SPEND THEM FOR YOU.',()=>frontSettleDone(),'COMPLETE');return}
 frontSettleDone()}
// end FORTIFY (skip: the planner spends the banked resources first, keeping FRRES like an AI holder)
function frontFortDone(skip){const F=G&&G.fr;if(!F||F.ph!=='fort')return false;F.msg=(F.msg||[]).filter(x=>x[0]!=='b');frResolve();if(skip)frontAutoBuild(F.st.team,null,FRRES);frResolve();
 F.ph='';G.tp=0;creepMark(0,0,WW,WH);creepFlush();rebuildBlockS();G.sup=supUsed();
 if(!G.bot){if(F.inv==='meteor')banner('FORTIFIED','BROOD METEORS INBOUND - IMPACT IN '+fmtT(F.met?F.met.t:FRMET.warn),UIC.dn);else banner('FORTIFIED','THE ENEMY IS COMING',UIC.cy);sfx('level')}return true}
// end SETTLE: snapshot the world for the campaign. cmpSettleDone(team,snap) takes it (and leaves the battle); without a
// campaign the snapshot stays in FRLAST and the game returns to the title.
function frontSettleDone(){const F=G&&G.fr;if(!F||F.ph!=='settle')return null;const t=F.st.team;frResolve();
 const s=frSnap(t);s.min=F.st.min;F.ph='';F.done=1;G.tp=0;FRLAST=s;
 if(!(typeof cmpSettleDone==='function'&&cmpSettleDone(t,s))){G.over=1;G.overT=1e9;if(!G.bot)goTitle()}return s}
// snapshot: the 07u base format {s,b:[[type,x,y]],u:{type:n}} plus the side's progress and what is left unspent
function frSnap(t){let s;if(typeof cmpSnapBase==='function')s=cmpSnapBase(t);else{const b=[],u={};for(const e of ENTS){if(e.dead||e.gone||e.t!==t||e.sp)continue;if(e.d.bld){if(e.type!=='heart'&&e.prog>=1&&b.length<80)b.push([e.type,Math.round(e.x),Math.round(e.y)]);continue}u[e.type]=(u[e.type]|0)+1}s={s:t,b:b,u:u,x:frontBaseX(t)}}
 if(t===0){s.lv=G.lv;s.xp=Math.round(G.xp);s.mut=Object.assign({},G.mut);s.up=Object.assign({},G.up);s.asc=G.brHA?1:0;s.bio=Math.floor(G.bio);s.dna=Math.floor(G.dna)}
 else{const hs=G.h;s.tech=hs.tech;s.arm=Object.assign({},hs.arm);s.cr=Math.floor(hs.cr)}
 return s}
// AI claims: the campaign may simply add the settle minutes (x the survey bonus) to the world's progress minutes; the
// planner then builds them when a battle is fought there. frontAISettle builds a real snapshot instead, headless, on the
// campaign screens only (never during a running battle: it replaces the battle globals and puts G back afterwards).
function frontAISettle(team,min,o){o=o||{};if(G&&!G.over&&MODE==='game')return null;const pG=G,pM=MODE,pS=SCR;let s=null;
 try{newG(o.diff|0,o.seed,o.size&&MAPSZ[o.size]||MAPSZ.big);G.bot=1;G.pre={q:1};G.pt=team;G.perks={0:Object.assign({},(o.perks||{})[0]||{}),1:Object.assign({},(o.perks||{})[1]||{})};
  if(team===0){const h=spawn('heart',MAP.hx,MAP.hy);h.cr=h.d.creep;G.heart=h;G.queen=spawn('queen',MAP.hx,MAP.hy+17);for(let i=0;i<3;i++)frUnit('drone',MAP.hx+(i-1)*14,MAP.hy+12);for(let i=0;i<2;i++)frUnit('royal',MAP.hx+(i?14:-14),MAP.hy+27);creepMark(0,0,WW,WH);creepFlush()}
  else{G.pre=null;frQuiet(frVxLand)}
  const sv=o.survey!==undefined?o.survey|0:(G.perks[team].survey|0);
  frontAutoBuild(team,frBudget(team,min,sv),0);s=frSnap(team);s.min=min}
 catch(e){s=null}
 finally{G=pG;MODE=pM;SCR=pS}return s}

// ---------- METEOR INVASION (the brood attacks a world VERTX holds) ----------
// everything of the brood boards the meteors: the queen, the royals and FRMET.drones drones ride the big one with the hive
// seed; the rest (and FRMET.n[src] meteors of FRMET.mix units) ride the small ones. VERTX is on its world with its fleet.
function frMetInit(){const F=G.fr,src=F.src||'g',big=[],pas=[];let qT='queen',nd=0;
 for(const e of ENTS){if(e.dead||e.t!==0||e.sp||e.d.bld)continue;if(e===G.queen){qT=e.type;continue}
  if(e.type==='royal'){big.push('royal');continue}if(e.type==='drone'&&nd<FRMET.drones){nd++;big.push('drone');continue}
  if(e.type==='egg'||e.type==='larva'||e.type==='cocoon'||e.type==='ucocoon')continue;pas.push(e.type)}
 for(;nd<FRMET.drones;nd++)big.push('drone');
 frClearTeam(0);
 const n=FRMET.n[src]||2,K=FRMET.k[src]||[3,3],mix=FRMET.mix[src]||FRMET.mix.g,list=[];
 for(let i=0;i<n;i++){const k=K[0]+((Math.random()*(K[1]-K[0]+1))|0),u=[];for(let j=0;j<k;j++)u.push(mix[(i+j)%mix.length]);list.push({big:0,u:u,hit:0})}
 pas.forEach((t,i)=>list[i%n].u.push(t));list.push({big:1,u:big,q:qT,hit:0});
 F.met={ph:'warn',t:FRMET.warn,ft:0,list:list};G.bio+=FRMET.bio[src]||150;const lv=FRMET.lv[src]||1;if(G.lv<lv)addXP(QXP[lv-1]-G.xp);
 const hs=G.h;G.vxOn=1;G.vxT=0;G.vxHold=0;spSpawnFleet();hs.dsMax=vxDsMax();const hq=vxHQ();hs.lz=hq?{x:hq.x,y:clamp(hq.y+hq.r+16,20,WH-20)}:vxFarLZ();pfInit()}
// the brood war chest rides the small meteors as troops of the source mix (VERTX buys its troops at once with credits,
// the brood could not hatch biomass that fast under fire); at most FRMET.chest of them, the rest comes as biomass
function frMetChest(bio){const M=G.fr.met,sm=M?M.list.filter(m=>!m.big):[];if(!sm.length)return bio;
 const mix=FRMET.mix[G.fr.src]||FRMET.mix.g;for(let k=0;k<FRMET.chest;k++){const d=DEF[mix[k%mix.length]];if(!d||d.cost>bio)break;bio-=d.cost;sm[k%sm.length].u.push(mix[k%mix.length])}
 return bio}
// a landing spot: never inside a building, a rock, a pool or a fungus patch, never at the very edge. The big meteor needs room
// for the heart and keeps (when it can) FRMET.far px away from VERTX buildings.
function frMetSpot(big,c){let best=null,bs=-1e9;
 for(let k=0;k<(big?48:30);k++){let x,y;if(c&&k<24){const a=Math.random()*TAU,d=rr(FRMET.cl[0],FRMET.cl[1]);x=Math.round(clamp(c[0]+Math.cos(a)*d,40,WW-40));y=Math.round(clamp(c[1]+Math.sin(a)*d*.85,44,WH-40))}else{x=Math.round(rr(40,WW-40));y=Math.round(rr(44,WH-40))}
  if(big){if(!brHeartOK(x,y))continue}else{if(inPool(x,y))continue;let ok=true;for(const q of MAP.rocks)if(dd(x,y,q.x,q.y)<(q.r+6)*(q.r+6)){ok=false;break}if(!ok)continue;for(const f of G.fungus)if(dd(x,y,f.x,f.y)<64){ok=false;break}if(!ok)continue}
  let nb=1e9;for(const e of ENTS){if(e.dead||e.sp||!e.d.bld)continue;const d=Math.sqrt(dd(x,y,e.x,e.y))-e.r;if(d<nb)nb=d}
  if(nb<(big?24:8))continue;const s=big?Math.min(nb,FRMET.far)+rr(0,30):rr(0,1);if(s>bs){bs=s;best=[x,y]}}
 return best||[Math.round(rr(60,WW-60)),Math.round(rr(60,WH-60))]}
// the big meteor picks its spot first; the small ones scatter around it (FRMET.cl px away)
function frMetAim(M){let last=0,i=0,c=null;for(const m of M.list)if(m.big){const p=frMetSpot(1);m.x=p[0];m.y=p[1];m.a=rr(-.4,.4);c=p}
 for(const m of M.list){if(m.big)continue;const p=frMetSpot(0,c);m.x=p[0];m.y=p[1];m.at=FRMET.fs+i*FRMET.gap+rr(0,.35);m.a=rr(-.6,.6);last=Math.max(last,m.at);i++}
 for(const m of M.list)if(m.big)m.at=Math.max(FRMET.fb,last+1)}
function frMetTick(M,dt){
 if(M.ph==='warn'){const o=M.t;M.t-=dt;pfWarn(M);if(o>10&&M.t<=10){if(G.pt===1)toast('METEORS IN 10 SECONDS',UIC.dn);sfx('warn')}
  if(M.t<=0){M.ph='fall';M.ft=0;if(!M.lk)frMetAim(M);sfx('alarm');if(G.pt===1)toast('BRACE FOR IMPACT',UIC.dn);else toast('THE BROOD FALLS',UIC.ac)}return}
 if(M.ph!=='fall')return;M.ft+=dt;let left=0;
 for(const m of M.list){if(m.hit)continue;if(M.ft>=m.at){m.hit=1;frImpact(m);continue}left++;
  const fd=m.big?FRMET.fb:FRMET.fs,s=m.at-fd;if(M.ft>s&&Math.random()<(m.big?.8:.4)){const f=(M.ft-s)/fd,hgt=(1-f)*(m.big?220:150),dx=Math.sin(m.a)*hgt*.9;part(m.x-dx,m.y-hgt,rr(-8,8),rr(-6,6),rr(.3,.6),pick(['#ffc23d','#ff7a1a','#a33a10']),1,1,0)}}
 if(!left){M.ph='done';G.sup=supUsed();G.blkDirty=1}}
// heavy blast on VERTX ground units and buildings (no source: armor absorbs it but has nobody to reflect it to)
function frBlast(x,y,r,du,db){for(const o of ENTS){if(o.dead||o.t!==1||o.sp||o.hid||o.untarg)continue;if(o.z>3&&!o.d.bld)continue;const lim=r+o.r,d=dd(x,y,o.x,o.y);if(d>lim*lim)continue;
  const f=1-.5*Math.sqrt(d)/lim;hurt(o,(o.d.bld?db:du)*f,null,1)}}
function frImpact(m){const x=m.x,y=m.y,big=m.big,bb=big?0:pfBomb();// bb: a heavy war meteor flattens buildings (07y)
 frBlast(x,y,big?FRMET.rB:bb?PFC.bR:FRMET.rS,big?FRMET.dBU:FRMET.dS,big?FRMET.dBB:bb||FRMET.dS);
 fxBoom(x,y,big?14:5);fxRing(x,y,2,big?FRMET.rB+8:FRMET.rS+8,big?.8:.5,'#ffc23d');fxRing(x,y,1,big?FRMET.rB*.6:FRMET.rS,big?.6:.4,'#fff1cc');
 for(let i=0;i<(big?40:14);i++){const a=Math.random()*TAU,s=rr(14,big?90:45);part(x,y-2,Math.cos(a)*s,Math.sin(a)*s*.6-rr(10,30),rr(.5,1.2),pick(['#5a3c1c','#3e2a16','#2a2024','#ff7a1a']),2,0,70)}
 decal(x,y,2,true);shake(big?9:4);if(big)flash('#ffe1a0',.25);sfx('boom',x,y);if(big)sfx('strike',x,y);
 frCrater(x,y,big?20:6);FRFX.push({x:x,y:y,t:big?1.2:.7,m:big?1.2:.7,big:big});
 fogReveal(0,x,y,big?56:30,FRMET.rv);fogReveal(1,x,y,big?56:30,FRMET.rv);
 if(big)frSeed(m);else for(const t of m.u){if(!DEF[t]||DEF[t].t!==0)continue;const p=frNear(x,y,3,14);frUnit(t,p[0],p[1]).free=1}
 G.sup=supUsed()}
// the big meteor: the heart roots where it lands (its creep grows from nothing), the queen and her guard climb out
function frSeed(m){const F=G.fr,x=m.x,y=m.y,h=spawn('heart',x,y);h.cr=0;h.prog=1;G.heart=h;
 const q=spawn(DEF[m.q]&&DEF[m.q].t===0?m.q:'queen',x,clamp(y+17,8,WH-8));q.gx=q.x;q.gy=q.y;G.queen=q;G.qT=-1;
 let ri=0;for(const t of m.u){if(!DEF[t]||DEF[t].t!==0)continue;let p;if(t==='royal'){p=[x+(ri%2?14:-14)+(ri>1?(ri%2?8:-8):0),y+27];ri++}else p=frNear(x,y+8,10,26);frUnit(t,p[0],p[1])}
 MAP.hx=F.hx=Math.round(x);MAP.hy=F.hy=Math.round(y);G.blkDirty=1;ping(x,y);for(const f of MAP.fields)f.near=dd(f.x,f.y,x,y)<70*70?1:0;// the fungus by the new heart is its near fungus (dry hint, AIs)
 pfNest(h);const nt=fmtT(G.fr.pf?G.fr.pf.nT:0);
 if(G.pt===0){centerOn(x,y);banner('THE HIVE SEED HAS LANDED','THE HEART NESTS SAFE FOR '+nt+' - GROW THE BROOD',UIC.ac)}else banner('THE HIVE SEED HAS LANDED','IT NESTS FOR '+nt+' - STRIKE IT, KILL THE QUEEN',UIC.dn)}
// craters: kept in G.fr.cr and painted into the terrain (classic and HD canvases), again after a load
function frCrater(x,y,r){const F=G.fr;if(!F.cr)F.cr=[];const c={x:Math.round(x),y:Math.round(y),r:r,t:G.t};F.cr.push(c);
 if(FRCR.lo===terrCv&&terrCv)frCraterPaint(cx2d(terrCv),1,c);if(HDT.done&&HDT.cv&&FRCR.hd===HDT.cv)frCraterPaint(cx2d(HDT.cv),HDT.q,c)}
function frCraterSync(){const F=G.fr;if(!F||!F.cr)return;
 if(terrCv&&FRCR.lo!==terrCv){FRCR.lo=terrCv;const x=cx2d(terrCv);for(const c of F.cr)frCraterPaint(x,1,c)}
 if(HDT.done&&HDT.cv&&FRCR.hd!==HDT.cv){FRCR.hd=HDT.cv;const x=cx2d(HDT.cv);for(const c of F.cr)frCraterPaint(x,HDT.q,c)}}
function frCraterPaint(x,q,c){if(q>1&&typeof hwCraterPaint==='function'){hwCraterPaint(x,q,c);return}// hi-bit crater (01g)
 const r=c.r,ry=r*.6,R=Math.ceil((r+3)*q),RY=Math.ceil((ry+3)*q);
 for(let j=-RY;j<=RY;j++)for(let i=-R;i<=R;i++){const wx=i/q,wy=j/q,nx=wx/r,ny=wy/ry,d=nx*nx+ny*ny;let col=null;
  if(d<=1){const n=hsh(c.x+Math.floor(wx),c.y+Math.floor(wy));col=d>.72?'#1a0f16':d>.4?(n>.8?'#24141c':'#100810'):(n>.85?'#3a1a12':'#0a0508')}
  else if(d<=1.45){const up=wy<0,n=hsh(c.x*3+Math.floor(wx*2),c.y*5+Math.floor(wy*2));if(n>.35)col=up?(d<1.2?'#4a3446':'#3a2a3e'):(d<1.2?'#120a10':null)}
  else if(d<=2.6&&hsh(c.x+i*7,c.y+j*13)>.93)col=hsh(i,j)>.5?'#2a1c10':'#3e2a16';
  if(col){x.fillStyle=col;x.fillRect(Math.round(c.x*q)+i,Math.round(c.y*q)+j,1,1)}}}

// ---------- per tick / per frame ----------
// inside update(): regeneration, meteors, impact flashes. Bots finish a build phase at once (the planner decides).
function frontTick(dt){const F=G.fr;if(!F)return;if(F.ph){if(G.bot)frAutoFinish();return}
 for(let i=FRFX.length-1;i>=0;i--){FRFX[i].t-=dt;if(FRFX[i].t<=0)FRFX.splice(i,1)}
 if(FRM.reg[0]){F.rT=(F.rT||0)-dt;if(F.rT<=0){F.rT=.5;frRegen(.5)}}
 const M=F.met;if(M&&M.ph!=='done')frMetTick(M,dt);if(M)pfTick(dt)}
// matchCheck waits while a build phase runs, or while the brood is still in its meteors (no heart yet: a lost mothership
// still ends it, as a brood win)
function frontHold(){const F=G&&G.fr;if(!F)return false;if(F.ph||F.done)return true;
 if(F.met&&F.met.ph!=='done'){if(G.msDead||(G.ms&&G.ms.dead))endMatch(G.pt===0);return true}return false}
// every frame in MODE game (before the battle steps): intro messages, the frozen build phase (G.tp), cosmetic time
function frontFrame(dt){const F=G&&G.fr;if(!F||G.over)return;
 if(!F.intro){F.intro=1;frIntro()}
 if(F.ph){if(G.bot){frAutoFinish();return}G.tp=1;frResolve();partsUpd(dt);fxUpd(dt);decUpd(dt);fogTick(dt)}}
function frIntro(){const F=G.fr,m=F.msg||[];F.msg=[];if(G.bot)return;let b=0;for(const x of m){if(x[0]==='b'){if(!b){b=1;banner(x[1],x[2],x[3])}}else toast(x[1],x[2])}}
// a result for the campaign (cmpOnBattleEnd): tier facts, the mothership, the special units (elite module)
function frontResult(){const F=G&&G.fr,r={tier:F?F.tier:null,hold:F?F.hold:null,inv:F?F.inv:null,home:F?F.home|0:0,roll:F?Object.assign({},F.roll):null,
  msLost:!!(G&&(G.msDead||(G.ms&&G.ms.dead))),elite:null};
 if(typeof eliteState==='function'){try{r.elite=eliteState()}catch(e){}}return r}

// ---------- actions and keys ----------
// registered at the first campaign battle (ACTS is created after this file); keys N (AUTO / SKIP) and Enter (COMPLETE / START)
function frActs(){if(!BKEYS.KeyN)BKEYS.KeyN='frauto';if(!HKEYS.KeyN)HKEYS.KeyN='frauto';if(!BKEYS.Enter)BKEYS.Enter='frok';if(!HKEYS.Enter)HKEYS.Enter='frok';
 if(ACTS.frok)return;ACTS.frauto=()=>{frAuto()};ACTS.frok=()=>{frOk()};
 ACTS.frinfo=()=>{const F=G&&G.fr;if(F&&F.tier)toast(frTierText(F),FRT[F.tier].c)};
 // SPACE / START during a build phase: time stays frozen, say how to leave it
 const prev=ACTS.tpause;ACTS.tpause=(a,l,t)=>{const F=G&&G.fr;if(F&&F.ph&&MODE==='game'){toast(F.ph==='settle'?'BUILD PHASE: TAP COMPLETE WHEN DONE':'FORTIFY: TAP START WHEN READY',UIC.wa);return}return prev?prev(a,l,t):false}}

// ---------- drawing ----------
// the armor bar (steel blue) above the health bar; full until the first hit, gone once broken
function frontBars(e,bx,by,w,u){if(e.t!==1||!FRM.arm[1]||e.sp)return;if(e.armM!==undefined&&!(e.arm>0))return;const f=e.armM===undefined?1:clamp(e.arm/e.armM,0,1),hd=hdOn(),y=by-u*2-(hd?u:1);
 ctx.fillStyle=UIC.sh;ctx.fillRect(bx-(hd?u*.5:1),y-(hd?u*.5:1),w+(hd?u:2),u*2+(hd?u:2));ctx.fillStyle='#16222e';ctx.fillRect(bx,y,w,u*2);
 ctx.fillStyle='#7fa8d0';ctx.fillRect(bx,y,hd?Math.max(.3,w*f):Math.max(1,Math.ceil(w*f)),u*2);ctx.fillStyle='#dff1ff';ctx.fillRect(bx,y,hd?Math.max(.3,w*f):Math.max(1,Math.ceil(w*f)),hd?u*.5:1)}
// above the fog: falling meteors (with their shadow and target ring), the shower before the fall, impact flashes, hot craters
function frontDrawWorld(cx,cy){const F=G&&G.fr;if(!F)return;frCraterSync();const M=F.met;if(M)pfDrawWorld(cx,cy);
 if(M&&M.ph==='warn'&&M.t<8)frShower(M.t<4?4:2);
 if(M&&M.ph==='fall')for(const m of M.list)if(!m.hit)frDrawMet(m,M.ft,cx,cy);
 if(F.cr)for(const c of F.cr){const a=G.t-c.t;if(a<0||a>8)continue;const x=c.x-cx,y=c.y-cy;if(x<VX0-30||x>VX1+30||y<VY0-30||y>VY1+30)continue;
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-a/8)*.6;const g=glowSpr(Math.max(4,Math.round(c.r*.8)),'#ff7a1a'),gw=g.lw||g.width;dImg(g,rnd(x-gw/2),rnd(y-gw/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
 for(const f of FRFX){const x=f.x-cx,y=f.y-cy,p=1-f.t/f.m;ctx.globalAlpha=(1-p)*.8;ctx.fillStyle=p<.3?'#fff1cc':'#ffc23d';circDraw(x,y,Math.round((f.big?FRMET.rB:FRMET.rS+6)*(.3+.7*p)),.6);ctx.globalAlpha=1}}
function frDrawMet(m,ft,cx,cy){const fd=m.big?FRMET.fb:FRMET.fs,s=m.at-fd;if(ft<s)return;const f=clamp((ft-s)/fd,0,1),H0=m.big?220:150,hgt=(1-f)*(1-f*.2)*H0,dx=Math.sin(m.a)*hgt*.9,
  gx=m.x-cx,gy=m.y-cy,x=gx-dx,y=gy-hgt-(m.big?8:4);if(gx<VX0-260||gx>VX1+260||gy<VY0-40||gy>VY1+260)return;
 const sr=Math.round((m.big?6:3)+f*(m.big?16:6)),sy=Math.round((m.big?2:1)+f*(m.big?6:3));
 if(typeof hwMetDraw==='function'&&hwMetDraw(m,f,gx,gy,x,y,sr,sy)){}else{// hi-bit shadow, target rings, fire and smoke trail (01g)
 ctx.globalAlpha=.2+.5*f;dImg(ellSpr(sr,sy,'#000000',false,.5),rnd(gx-sr),rnd(gy-sy));ctx.globalAlpha=1;
 if(f>.25){ctx.fillStyle=((NOW*8)|0)%2?'#ff3b4a':'#ffc23d';ctx.globalAlpha=Math.min(1,(f-.25)*1.4);circDraw(gx,gy,m.big?FRMET.rB:FRMET.rS+4,.6);if(m.big)circDraw(gx,gy,Math.round(FRMET.rB*.5),.6);ctx.globalAlpha=1}
 ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.45+.45*f;const g=glowSpr(m.big?16:7,'#ff7a1a'),gw=g.lw||g.width;dImg(g,rnd(x-gw/2),rnd(y-gw/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
 artSeedstone(ctx,x,y,m.big?3:1,NOW,.45+.55*f,Math.atan2(1,Math.sin(m.a)*.9))}
// distant meteors streaking across the sky in the last seconds of the warning (screen space, no state)
function frShower(n){if(typeof hwShower==='function'&&hwShower(n))return;// hi-bit streaks (01g)
 const w=Math.max(1,VX1-VX0),h=Math.max(1,VY1-VY0);
 for(let i=0;i<n;i++){const T=NOW*.7+i*.31,k=Math.floor(T),p=T-k,sx=VX0+hsh(k*7+i,3)*w,sy=VY0+hsh(k*13+i,5)*h*.45,hx=sx+p*70,hy=sy+p*46;
  for(let j=0;j<9;j++){ctx.globalAlpha=(1-j/9)*(1-p)*.9;ctx.fillStyle=j<2?'#fff1cc':j<5?'#ffc23d':'#ff7a1a';ctx.fillRect(Math.round(hx-j*3),Math.round(hy-j*2),j<2?2:1,j<2?2:1)}}
 ctx.globalAlpha=1}
// a small purple Dreadcrown skull
function frSkull(x,y){const P=['.XXXXX.','XXXXXXX','X..X..X','XXXXXXX','.XXXXX.','.X.X.X.'];ctx.fillStyle=UIC.sh;ctx.fillRect(x-1,y-1,9,8);
 for(let j=0;j<P.length;j++)for(let i=0;i<7;i++)if(P[j][i]==='X'){ctx.fillStyle=j<2?'#e0a8ff':'#b45cf0';ctx.fillRect(x+i,y+j,1,1)}}
// the HUD: tier tag (THREAT RED / LEVEL BLACK) left of the minimap with the Dreadcrown skull, the meteor countdown, the build phase
function frontHUD(){const F=G&&G.fr;if(!F||SCR)return;frTierTag(F);if(F.met&&F.met.ph!=='done'&&!F.ph)frMetHUD(F.met);if(F.ph)frPhaseUI(F);if(F.met&&!F.ph)pfHUD(F);
 if(F.ph&&G.pt===0&&!G.vxOn){const x0=3+SAFE.l,y=L.top+11,s=F.ph==='settle'?'SETTLING - NO VERTX HERE':'FROZEN - VERTX IN '+fmtT(Math.max(0,G.vxT));ctx.fillStyle='#0c0614';ctx.fillRect(x0-1,y-1,Math.max(tw('VERTX IN 00:00'),tw(s))+2,8);txt(s,x0,y,UIC.cy)}
 if(F.ph==='settle'&&G.pt===1){const ox=3+SAFE.l+38,oy=L.hudB+3,ow=34*3+14-38;panel(ox,oy,ow,14,'rgba(6,12,22,.95)',UIC.bd);txt('NO BROOD HERE',ox+(ow>>1),oy+2,UIC.ac,1,1);txt('UNCLAIMED',ox+(ow>>1),oy+8,UIC.dim,1,1)}}
function frTierTag(F){const T=FRT[F.tier];if(!T||F.hold===null||F.ph==='settle')return;const mine=F.hold===G.pt,l1=mine?'LEVEL':'THREAT',sk=F.home?10:0,tw0=Math.max(tw(l1),tw(T.nm))+6,w=tw0+sk,h=15,x=L.mx-5-w,y=L.my,blk=F.tier==='b',c=x+sk+(tw0>>1);
 panel(x,y,w,h,blk?'rgba(3,1,6,.94)':'rgba(12,6,20,.85)',blk?'#8a7aa8':T.c);txt(l1,c,y+2,UIC.dim,1,1);txt(T.nm,c,y+8,T.c,1,1);
 if(F.home)frSkull(x+3,y+4);button(x,y,w,h,'','frinfo',0,256)}
function frMetHUD(M){const vx=G.pt===1,bl=((NOW*3)|0)%2;let s,c;
 if(M.ph==='warn'){s=(vx?'BROOD METEORS INBOUND ':'METEOR STRIKE IN ')+fmtT(Math.max(0,M.t));c=M.t<10?(bl?UIC.dn:UIC.wa):UIC.wa}else{s=vx?'METEORS FALLING':'IMPACT';c=bl?UIC.dn:'#fff1cc'}
 const w=tw(s)+8,cx=((L.viewR+SAFE.l)>>1),x=cx-(w>>1),y=L.land?H-SAFE.b-25:L.viewB-14;panel(x,y,w,11,'rgba(20,6,6,.88)',c);txt(s,cx,y+3,c,1,1);
 const qx=3+SAFE.l,qy=L.hudB+3,t2=M.ph==='warn'?'IMPACT IN '+fmtT(Math.max(0,M.t)):'FALLING NOW';
 if(vx){const ox=qx+38,ow=34*3+14-38;panel(ox,qy,ow,14,'rgba(20,6,6,.95)',UIC.dn);txt('BROOD INBOUND',ox+(ow>>1),qy+2,UIC.dn,1,1);txt(t2,ox+(ow>>1),qy+8,UIC.wa,1,1)}
 else if(!G.queen||G.queen.dead){panel(qx,qy,52,13,'rgba(12,6,20,.95)',UIC.wa);txt('IN ORBIT',qx+26,qy+4,UIC.wa,1,1)}}
function frPhaseUI(F){const st=F.st,set=F.ph==='settle',team=st.team,bh=L.btnH+2,pw=Math.min(236,L.viewR-SAFE.l-8),px=(((L.viewR+SAFE.l)-pw)>>1),ph=bh+20,py=(L.land?H-SAFE.b-4:L.viewB-4)-ph;
 const col=set?UIC.ac:UIC.cy;panel(px,py,pw,ph,'rgba(10,5,18,.92)',col);
 txt((set?'SETTLE ':'FORTIFY ')+frWorld(),px+4,py+3,col);
 const ls=team?frLeft(1)+' CR':frLeft(0)+' BIO'+(G.dna>=1?' '+Math.floor(G.dna)+' DNA':'');txt(ls,px+pw-4,py+3,team?UIC.cy:'#7cff4f',1,2);
 txt('TIME FROZEN - EVERYTHING BUILDS AT ONCE',px+(pw>>1),py+11,UIC.dim,1,1);
 const bw=(pw-12)>>1,by=py+ph-bh-3;
 button(px+4,by,bw,bh,set?'AUTO':'SKIP','frauto',0,0,set?'SPEND THE REST':'PLANNER BUILDS');
 button(px+pw-4-bw,by,bw,bh,set?'COMPLETE':'START','frok',0,32,set?'CLAIM THIS WORLD':'BEGIN THE BATTLE')}
