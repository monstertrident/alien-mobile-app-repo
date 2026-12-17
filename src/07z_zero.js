// ---------------- ZERO HOUR (v4.1): the battle-wide draw-breaker ----------------
// A battle that drags on ends. ZH.t (24 min) after both sides stand on the planet (VERTX landed, no frozen build phase,
// the meteors are down) comes ZERO HOUR, the same for both sides whoever controls them:
//  - the CORES CRACK: the hive heart (a new one too), the queen and the VERTX mothership take double damage, x3 five
//    minutes later, x4 five minutes after that;
//  - the shields fail: the aegis escorts no longer soak the mothership damage, the queen loses her deflect armor;
//  - the cores stop healing: no heart or queen regeneration (any source), no mothership repairs;
//  - no rebirth: a queen who dies now is not reborn (a rebirth already counting down still hatches) and a dead heart
//    is not regrown (VERTX cannot rebuild its mothership either);
//  - the fog no longer hides the cores: the heart and the queen show to VERTX wherever they are, the underhive too (the
//    mothership in orbit always shows).
// It decides nothing by itself: both sides get the same edge against the enemy core, so the side that is ahead closes.
// The bottom bar counts down from 5 minutes before (tap it for the rules); the How to Play MISSION page says it too.
// Hooks (line-local): 05_ents hurt() zhDmg, queen death (no rebirth); 07d brCanRegrow and 07k ugRegrowGo (no new
// heart); 07s_space repairs and the aegis soak; 12_main
// update() zhTick and the HUD; 07e_hiveai one line (zhHive: the hive mind sends its super broods at the mothership);
// 07c_vxai reads zhOn() (pushes and strikes the cores).
// The hive AI musters super broods in ZERO HOUR and sends them at the mothership (zhHive).
// Skipped in the tutorial and in settle battles (no VERTX). State: G.zh {t0: battle clock (G.stats.time) when both sides
// were down, w: the warning was given, on, lv: the damage step, hT: hive order time} - saved with G.
// t: ZERO HOUR after both are down, warn: the countdown shows, must: the hive AI musters (s before), step: the next x
const ZH={t:24*60,warn:5*60,must:0,step:5*60,mul:[2,3,4],reg:0};
function zhS(){let z=G.zh;if(!z||typeof z!=='object')z=G.zh={t0:-1,w:0,on:0,lv:0,hT:-99};return z}
// both sides are down on the planet and the battle clock runs
function zhOK(){if(!G||G.pre||!G.vxOn||G.tut>=0||(G.cmp&&G.cmp.mode==='settle'))return false;const F=G.fr;return!(F&&(F.ph||F.done||(F.met&&F.met.ph!=='done')))}
function zhClock(){const z=G&&G.zh;return z&&z.t0>=0?G.stats.time-z.t0:-1}
// seconds until ZERO HOUR (negative: since), or null while the clock has not started
function zhLeft(){const c=zhClock();return c<0?null:ZH.t-c}
function zhOn(){return!!(G&&G.zh&&G.zh.on)}
function zhMul(){const z=G&&G.zh;return z&&z.on?ZH.mul[Math.min(z.lv|0,ZH.mul.length-1)]:1}
function zhCore(t){return!!t&&(t.type==='heart'&&t.t===0||t.type==='queen'||t===G.ms)}
// hurt(): what a core takes in ZERO HOUR (before the space layer, so a killing blow still starts the mothership's death)
function zhDmg(t,a){if(!(a>0)||!G.zh||!G.zh.on||!zhCore(t))return a;return a*zhMul()}
function zhTick(dt){if(!G||G.over)return;const z=zhS();
 if(z.t0<0){if(zhOK())z.t0=G.stats.time;return}
 if(G.tut>=0)return;
 const left=ZH.t-(G.stats.time-z.t0),vx=G.pt===1;
 if(!z.w&&left<=ZH.warn){z.w=1;if(left>0){banner('ZERO HOUR IN '+fmtT(left),vx?'THEN THE HEART, THE QUEEN AND YOUR SHIP CRACK':'THEN THE HEART, THE QUEEN AND THEIR SHIP CRACK',UIC.wa);sfx('warn')}}
 if(!z.on&&left<=0){z.on=1;z.lv=0;banner('ZERO HOUR','X2 DAMAGE, NO SHIELDS, NO HEALING, NO REBIRTH',UIC.dn);sfx('alarm');shake(3)}
 if(!z.on)return;
 const lv=Math.min(ZH.mul.length-1,Math.floor(-left/ZH.step));if(lv>(z.lv|0)){z.lv=lv;banner('THE CORES CRACK','THEY NOW TAKE X'+zhMul()+' DAMAGE',UIC.dn);sfx('alarm')}
 for(const e of[G.heart,G.queen]){if(!e||e.dead||e.sp)continue;
  // the fog no longer hides the cores, up top or in the dark of the underhive (a revealed target shows to both sides: fogVisE)
  if(!(e.rvT>G.t+.5))e.rvT=G.t+1;
  if(e.dfl>0)e.dfl=0;// the queen's deflect armor fails (as the aegis shields of the mothership do: spHurt)
  // the cores stop healing, whatever the source (regeneration, creep, a level up); a new max health keeps the share. A heart
  // still growing is left to grow.
  if(e.prog<1)continue;const f=e.hp/e.mhp;if(e.zhF===undefined||f<e.zhF)e.zhF=f;else if(f>e.zhF)e.hp=e.zhF*e.mhp}}
// the hive mind and ZERO HOUR (one hook line in hiveAI, 07e): ZH.must s before ZERO HOUR (0: at it) it musters (zhMuster);
// in ZERO HOUR every super brood that can fly goes up at the mothership (unless the hive is under attack or the flock was just called home
// to heal). The same orders the EGG, MORPH and ASCEND buttons give, out of the same attention budget.
function zhHive(A,Q){const left=zhLeft();if(left===null||left>ZH.must||!G.vxOn||typeof HVA==='undefined'||brCanAscend())return;const z=G.zh,now=G.t;
 if(now-(z.mT||0)>=2){z.mT=now;zhMuster(A)}
 if(!zhOn()||now-(z.hT||0)<3)return;z.hT=now;
 if(now-(A.flT||-99)<25||(A.thr&&A.thr.on&&A.thr.home))return;
 const F=HVA,rd=F.flock.filter(e=>spCanAscend(e));if(!rd.length)return;let rp=0;for(const e of rd)rp+=e.type==='ultra'?8:e.type==='lancer'?1.6:1;
 if((F.up.length||rp>=3)&&hvAct(A,1))brOrderAscend(rd)}
// the muster: the biomass the hive banked goes into super broods (two skyreavers to a void lancer), larvae first, and the
// queen lays eggs for more; it keeps 300 biomass back and stops at the supply limit (the rules of the buttons apply)
function zhMuster(A){if(!brSuperOK())return;const F=HVA;let sup=F.sup;
 for(const e of F.larvae){if(e.dead||e.type!=='larva'||e.sp)continue;const c=(F.have.reaver|0)>=(F.have.lancer|0)*2+1?'lancer':'reaver',d=DEF[c];
  if(G.bio<d.cost+300||sup+d.sup>F.cap||!hvAct(A,1))return;if(brMorph(e,c,true)){F.have[c]=(F.have[c]|0)+1;sup+=d.sup}}
 if(G.bio>=600&&sup+2<=F.cap&&!brCanLay()&&hvAct(A,1))brLayEgg()}
// the bottom bar (from the warning on): the countdown, then the damage step and the next one. Tap: the rules.
function zhHUD(){const z=G&&G.zh;if(!z||!z.w||SCR||G.over||MODE!=='game')return;zhReg();const left=zhLeft();if(left===null)return;
 const bl=((NOW*3)|0)%2;let s,c;
 if(!z.on){s='ZERO HOUR IN '+fmtT(Math.max(0,left));c=left<30?(bl?UIC.dn:UIC.wa):UIC.wa}
 else{const lv=z.lv|0,nx=lv<ZH.mul.length-1?(lv+1)*ZH.step+left:0;s='ZERO HOUR: CORES X'+zhMul()+(nx>0?' - X'+ZH.mul[lv+1]+' IN '+fmtT(nx):'');c=UIC.dn}
 const fm=G.fr&&G.fr.met&&G.fr.met.ph!=='done',w=tw(s)+8,cx=((L.viewR+SAFE.l)>>1),x=cx-(w>>1),y=(L.land?H-SAFE.b-25:L.viewB-14)-(fm?13:0);
 panel(x,y,w,11,'rgba(24,4,8,.88)',c);txt(s,cx,y+3,c,1,1);button(x,y,w,11,'','zhinfo',0,256)}
function zhReg(){if(ZH.reg||typeof ACTS==='undefined')return;ZH.reg=1;
 ACTS.zhinfo=()=>{if(!G)return false;toast('ZERO HOUR: HEART, QUEEN, MOTHERSHIP TAKE X2 TO X4',UIC.wa);toast('NO SHIELDS, NO HEALING, NO REBIRTH, NO FOG OVER THEM',UIC.wa)}}
// for tests and tools
function zhInfo(){const z=G&&G.zh;return{t0:z?z.t0:-1,left:zhLeft(),w:z?z.w|0:0,on:zhOn()?1:0,mul:zhMul()}}
