// ===================== 07i_elite: DREADCROWN UNITS (owned by the elite agent) =====================
// The VERTX Commander and his Command Citadel, the Brood Empress. Each side's DREADCROWN world (its home) holds its special
// unit; the front agent calls eliteSetup(team) for that team's Dreadcrown battle. Both AIs use the same calls as the player.
//
// ---------------- ELITE API ----------------
//   eliteSetup(team,o)->bool  team 0: the queen becomes the BROOD EMPRESS (now, or as soon as a queen exists) and the whole
//                              planet turns into Empress creep. team 1: the COMMAND CITADEL stands at o.x,o.y (else by the
//                              first command post, the landing zone or the far landing zone; placed when VERTX is on the
//                              planet, or at once with o.now). Safe to call twice.
//   eliteAlive(team)->bool    the side's special unit (Empress / Citadel or Commander) still lives in this battle
//   eliteState()->{0:{on,alive,dead,hp,mhp},1:{on,alive,dead,cit,cmd,hp,mhp},disc,dom}  for the campaign hand-back
//   eliteDiscount(on)          COMMANDER DISCOUNT: every VERTX building ELC.disc of its price this battle (HBLD costs)
//   eliteRoyals(n)->k          the queen starts with n royal guards instead of 2: spawns k=n-2 extra royal brood
//   eliteBuildAny()->bool      the citadel stands: VERTX may build anywhere (no command post range / cleared ground)
//   eliteDominion()->n         DOMINION (the Empress): turns up to ELC.domN weight of VERTX troops within ELC.domR px for
//                              ELC.domT s (a walker weighs 2); they fight their friends, then collapse. n = troops taken.
//   eliteDominionTargets()->{w,n,list,cd}  what a DOMINION now would take (w weight, n troops) and the cooldown left
//   eliteDominionWhy()->''|reason   '' when DOMINION can be cast now
//   eliteCommander()->e|null  the Commander (after the citadel fell)   eliteCitadel()->e|null   eliteEmpress()->e|null
//   elTestStart(o)             TEST ONLY: a quick match with Dreadcrown units. o={side,diff,seed,size,emp:1,cit:1,bot}
//                              (also: open the page with #dread to give every quick match both units)
// Hooks called by shared code: elUpdate(dt) (12_main update), elDrawEnt(e,x,y,t,left,wh) (10_render drawEnt),
//   elCreepB() (04_world creep flush), elHardCreep(x,y) (07b vxCreepNear), elPanel(lists,hm) (09_ui drawPanel),
//   elInit() (07b vxInit), elDomKill(e) (05_ents killE), elIncome() (07_director hIncome). Save data: G.el (plain) and the
//   entity fields emp, elD, dom, rly, gc0/gc1/gt0/gt1, paid.
//
// The Empress is a 'queen' entity (e.emp=1) with DEF.empress stats, so every queen rule holds for her: royals guard her,
// deflect, scream, frenzy, egg laying (faster), the hive AI and the loss rule (heart AND queen dead; ELC.empLoss=1 makes
// her death end the battle at once). A queen reborn after her death is a normal queen, and the Empress creep withers.
const ELC={
 // VERTX: the Command Citadel and the Commander
 citR:64,            // cleared ground burned around the citadel (Empress creep)
 citHeart:240,       // the default citadel spot keeps this far from the hive heart
 citInc:1,           // credits per second while the citadel stands (a command post pays 1.4)
 gun:{n:2,dmg:24,spl:9,cd:2.3,rng:84,dx:16,h:18},// heavy cannons on the side towers (each picks its own ground target)
 rallyR:64,rally:1.2,// RALLY: VERTX within rallyR px of the Commander deal x rally damage
 disc:.6,            // COMMANDER DISCOUNT price factor
 // brood: the Empress
 lay:.55,            // egg cooldown factor (lays faster than the queen)
 regen:.003,         // health per second (fraction of max) after 3 s out of combat
 empLoss:0,          // 1: the Empress dying ends the battle (brood loses). 0: queen rules (heart + rebirth)
 domR:70,domN:6,domT:20,domCd:100,// DOMINION reach past her body, weight cap (walker = 2), seconds turned, cooldown
 burnPad:3           // cleared zones burn this much past their radius into the Empress creep
};
// module cache (not saved; rebuilt when G changes: new match or load)
const EL={G:null,cit:null,cmd:null,emp:null,dom:[],rl:[],base:null,lay:0,t:0,rt:0,ai:0,reg:0,art:0,tl:[],tc:new Map(),dt:{w:0,n:0,list:[],cd:0},hash:-1};
function elS(){return G.el||(G.el={s0:0,s1:0,wc:0,burn:[],disc:0,roy:0,dcd:0,dn:0})}
// state codes: s0 (brood) 0 none, 1 Empress pending, 2 Empress alive, 3 Empress dead.
//              s1 (VERTX) 0 none, 1 citadel pending, 2 citadel standing, 3 Commander out, 4 Commander dead.
function elSync(){if(EL.G===G)return;EL.G=G;EL.cit=EL.cmd=EL.emp=null;EL.dom.length=0;EL.rl.length=0;EL.t=0;EL.rt=0;EL.ai=0;EL.reg=0;
 if(!G)return;EL.lay=G.layCd||0;elDiscApply();const S=G.el;if(!S)return;
 for(const e of ENTS){if(e.dead)continue;if(e.rly)e.rly=0;if(e.emp)elEmpFix(e);if(e.dom>0){e.t=0;EL.dom.push(e)}
  if(e.type==='citadel')EL.cit=e;else if(e.type==='commander')EL.cmd=e}
 const q=G.queen;if(q&&!q.dead&&q.emp)EL.emp=q}
function elEmpFix(e){e.d=DEF.empress;e.s=EFF.empress||DEF.empress;e.elD=1}
function elOn(){return!!(G&&G.el)}
// vxInit (newMatch): forget the last battle (the COMMANDER DISCOUNT prices go back to normal unless set again)
function elInit(){elSync()}

// ---------------- API ----------------
function eliteSetup(team,o){if(!G)return false;elSync();elReg();elArtOK();const S=elS();o=o||{};
 if(team===0){if(S.s0)return true;S.s0=1;S.wc=1;creepMark(0,0,WW,WH);const q=G.queen;if(q&&!q.dead)elCrown(q,1);return true}
 if(S.s1)return true;S.s1=1;if(o.x!==undefined){S.cx=Math.round(o.x);S.cy=Math.round(o.y)}
 if(G.vxOn||o.now||o.x!==undefined)elCitPlace(1);return true}
function eliteAlive(team){if(!elOn())return false;elSync();const S=G.el;return team?S.s1>=1&&S.s1<=3:S.s0===1||S.s0===2}
function eliteState(){const S=G&&G.el;if(S)elSync();const q=EL.emp,c=EL.cit,m=EL.cmd;
 const r0=S?{on:S.s0>0?1:0,alive:S.s0===1||S.s0===2?1:0,dead:S.s0===3?1:0,hp:q&&!q.dead?Math.round(q.hp):0,mhp:q?Math.round(q.mhp):0}:{on:0,alive:0,dead:0,hp:0,mhp:0};
 const u=S&&S.s1===3?m:c,r1=S?{on:S.s1>0?1:0,alive:S.s1>=1&&S.s1<=3?1:0,dead:S.s1===4?1:0,cit:S.s1<=2&&S.s1>0?1:0,cmd:S.s1===3?1:0,hp:u&&!u.dead?Math.round(u.hp):0,mhp:u?Math.round(u.mhp):0}:{on:0,alive:0,dead:0,cit:0,cmd:0,hp:0,mhp:0};
 return{0:r0,1:r1,disc:S&&S.disc?1:0,dom:S?S.dn|0:0,wc:S&&S.wc?1:0}}
function eliteDiscount(on){if(!G)return false;elSync();const S=elS(),v=on?1:0;if((S.disc?1:0)!==v)elPaidStamp();S.disc=v;elDiscApply();return true}
// before the price changes mid-battle: every VERTX structure keeps what it really cost in e.paid (selling refunds half of it, 07h_build.js)
function elPaidStamp(){for(const e of ENTS)if(e.t===1&&!e.dead&&e.d.bld&&HBLD[e.type]&&e.paid===undefined)e.paid=HBLD[e.type].cost}
function elDiscApply(){if(!EL.base)EL.base={};const B=EL.base;for(const k in HBLD)if(B[k]===undefined)B[k]=HBLD[k].cost;
 const m=G&&G.el&&G.el.disc?ELC.disc:1;for(const k in B)if(HBLD[k])HBLD[k].cost=Math.round(B[k]*m)}
function eliteRoyals(n){if(!G)return 0;elSync();const k=Math.max(0,(n|0)-2);if(!k)return 0;const a=brAnchor();if(!a){const S=elS();S.roy=(S.roy|0)+k;return 0}return elRoyalSpawn(k,a)}
function elRoyalSpawn(k,a){for(let i=0;i<k;i++){const an=Math.PI*.5+(i+2)*.9*(i%2?1:-1),r=spawn('royal',clamp(a.x+Math.cos(an)*30,8,WW-8),clamp(a.y+Math.sin(an)*24+8,8,WH-8));
  r.gx=r.x;r.gy=r.y;r.dfl=BRC.rdfl;fxHatch(r.x,r.y)}G.sup=supUsed();return k}
function eliteBuildAny(){if(!G||!G.el)return false;elSync();return G.el.s1===2&&!!EL.cit&&!EL.cit.dead}
function eliteCommander(){if(!elOn())return null;elSync();return EL.cmd&&!EL.cmd.dead?EL.cmd:null}
function eliteCitadel(){if(!elOn())return null;elSync();return EL.cit&&!EL.cit.dead?EL.cit:null}
function eliteEmpress(){if(!elOn())return null;elSync();const q=EL.emp;return q&&!q.dead?q:null}

// ---------------- the Empress ----------------
function elCrown(q,quiet){const S=elS();q.emp=1;elEmpFix(q);q.mhp=q.s.hp;q.hp=q.mhp;q.r=q.s.r;q.dfl=BRC.qdfl;EL.emp=q;S.s0=2;
 fxRing(q.x,q.y-q.r,4,46,.9,'#ff2a4a');fxRing(q.x,q.y-q.r,2,30,.7,'#ffd25a');
 if(!quiet){if(G.pt)warnP('THE BROOD EMPRESS HAS RISEN',UIC.dn);else banner('THE EMPRESS RISES','THE WHOLE WORLD IS HER HIVE',UIC.mg)}}
function elEmpDied(q){const S=G.el;S.s0=3;S.wc=0;EL.emp=null;creepMark(0,0,WW,WH);fxBoom(q.x,q.y-6,16);fxRing(q.x,q.y-q.r,4,70,1.2,'#ff2a4a');shake(9);flash('#ff2a4a',.35);
 if(G.pt)banner('THE EMPRESS IS DEAD','HER CREEP WITHERS - NOW KILL THE HEART',UIC.cy);else banner('THE EMPRESS HAS FALLEN','HER CREEP WITHERS',UIC.dn);sfx('alarm');
 if(ELC.empLoss)endMatch(G.pt===1)}
// the Empress creep for the creep painters (04_world.js): null when off. f(x,y,n) = creep strength at x,y (< 0: none),
// p / b: the palettes for hive-structure creep and the Empress ground creep on this world
const ELCRP={p:['#2a0814','#3c0a1e','#4e1029','#5c1530','#84203f','#b8335a','#ff5f84'].map(hex2rgb),b:['#1c050c','#2c0714','#3a0b1d','#481024','#6a1a36','#962a4a','#e04a6c'].map(hex2rgb),f:elCreepF};
function elCreepB(){return G&&G.el&&G.el.wc?ELCRP:null}
function elCreepF(x,y,n){const B=G.el.burn;let v=24;for(let i=0;i<B.length;i++){const b=B[i],dx=x-b[0];if(dx>b[2]+12||dx<-b[2]-12)continue;const dy=(y-b[1])*1.15,s=Math.sqrt(dx*dx+dy*dy)-b[2]+(n-.5)*9;if(s<v)v=s}return v}
// hive-structure creep only (CREEP 1): the VERTX clearing rules ignore the Empress ground creep (CREEP 2)
function elHardCreep(x,y){x|=0;y|=0;return x>=0&&y>=0&&x<WW&&y<WH&&CREEP[y*WW+x]===1}
function elBurn(x,y,r,id){const S=G.el;if(!S)return;S.burn.push([Math.round(x),Math.round(y),Math.round(r),id|0]);creepMark(x-r-14,y-r-14,x+r+14,y+r+14)}

// ---------------- DOMINION ----------------
function elDomOK(o){return o.t===1&&!o.dead&&!o.d.bld&&!o.sp&&!o.hid&&!o.asc&&o.z<=3&&!o.gone&&o.type!=='dropship'&&o.type!=='probe'&&o.type!=='medic'&&o.type!=='commander'&&!(o.dom>0)}
function eliteDominionTargets(){elSync();const R=EL.dt,q=EL.emp,L=EL.tl;R.w=0;R.n=0;R.list.length=0;R.cd=G&&G.el?Math.max(0,G.el.dcd||0):0;L.length=0;
 if(!q||q.dead||q.sp)return R;const r=ELC.domR;// a plain scan: the panel asks before the first gridBuild of a match
 for(let i=0;i<ENTS.length;i++){const o=ENTS[i];if(o.t!==1||!elDomOK(o))continue;const s=dd(o.x,o.y,q.x,q.y),lim=r+q.r+o.r;if(s<=lim*lim){o.elK=s;L.push(o)}}
 L.sort(elByK);for(const o of L){const w=o.type==='mech'?2:1;if(R.w+w>ELC.domN)continue;R.w+=w;R.n++;R.list.push(o)}L.length=0;return R}
function elByK(a,b){return a.elK-b.elK}
function eliteDominionWhy(){if(!G||G.over)return'NO BATTLE';elSync();const q=EL.emp;if(!q||q.dead)return'ONLY THE EMPRESS CAN DO THAT';if(q.sp)return'THE EMPRESS IS IN ORBIT';
 const S=G.el;if(S.dcd>0)return'DOMINION RECHARGES IN '+Math.ceil(S.dcd)+'S';if(!eliteDominionTargets().n)return'NO VERTX TROOPS NEAR THE EMPRESS';return''}
function eliteDominion(){const w=eliteDominionWhy();if(w)return 0;const q=EL.emp,S=G.el,T=eliteDominionTargets();let n=0;
 for(const o of T.list){elDomTurn(o);n++}T.list.length=0;S.dcd=ELC.domCd;S.dn=(S.dn|0)+n;
 fxRing(q.x,q.y-q.r,4,ELC.domR+8,.9,'#ff5fae');fxRing(q.x,q.y-q.r,2,ELC.domR*.7,.7,'#ffb3dc');fxRing(q.x,q.y-q.r,1,ELC.domR*.4,.5,'#ff2a4a');shake(5);sfx('scream');
 for(let i=0;i<26;i++){const a=i/26*TAU;part(q.x+Math.cos(a)*10,q.y-q.r+Math.sin(a)*6,Math.cos(a)*70,Math.sin(a)*45,.6,i%2?'#ff5fae':'#ffb3dc',1,1,0)}
 if(G.pt){warnP('DOMINION! '+n+' TROOP'+(n>1?'S':'')+' TURNED AGAINST US',UIC.dn);ping(q.x,q.y)}else banner('DOMINION',n+' VERTX TROOP'+(n>1?'S':'')+' NOW SERVE THE EMPRESS',UIC.mg);
 return n}
function elDomTurn(o){o.t=0;o.dom=ELC.domT;o.elD=1;o.tgt=null;o.ord='idle';o.gx=o.x;o.gy=o.y;o.ptx=NaN;o.path=null;o.stun=0;o.aim=0;o.aimT=null;o.site=null;o.raid=0;o.rly=0;
 if(o.sel){o.sel=0;const i=SEL.indexOf(o);if(i>=0)SEL.splice(i,1)}if(UI.info===o)UI.info=null;EL.dom.push(o);
 fxRing(o.x,o.y-3,1,9,.5,'#ff5fae');for(let i=0;i<6;i++)part(o.x+rr(-3,3),o.y-4,rr(-12,12),rr(-24,-6),.5,'#ff5fae',1,1,0)}
// a turned troop's time is up (or it was killed): it is a VERTX loss again (05_ents.js killE calls this before the loss is counted)
function elDomKill(e){if(e.dom>0){e.t=e.d.t;e.dom=0}}
function elDomTick(dt){const L=EL.dom;let j=0;for(let i=0;i<L.length;i++){const o=L[i];if(o.dead||!(o.dom>0))continue;o.dom-=dt;
  if(o.dom<=0){elDomKill(o);for(let k=0;k<8;k++)part(o.x,o.y-3,rr(-20,20),rr(-30,-4),rr(.4,.8),k%2?'#ff5fae':'#6b1f5e',1,0,60);killE(o,null);continue}
  if(RUN&&Math.random()<dt*3)part(o.x+rr(-2,2),o.y-o.r*2-2,0,-10,.5,'#ff5fae',1,1,0);L[j++]=o}L.length=j}

// ---------------- the Command Citadel and the Commander ----------------
function elCitOK(x,y){const r=DEF.citadel.r;if(x<r+10||y<r+14||x>WW-r-10||y>WH-r-8)return false;const h=G.heart;if(h&&!h.dead&&dd(x,y,h.x,h.y)<ELC.citHeart*ELC.citHeart)return false;
 for(const k of MAP.rocks)if(dd(x,y,k.x,k.y)<(k.r+r+4)*(k.r+r+4))return false;for(let a=0;a<8;a++){const px=x+Math.cos(a*TAU/8)*r,py=y+Math.sin(a*TAU/8)*r*.8;if(inPool(px,py)||elHardCreep(px,py))return false}
 if(inPool(x,y)||elHardCreep(x,y))return false;for(const n of G.fungus)if(dd(x,y,n.x,n.y)<(r+10)*(r+10))return false;
 for(const e of ENTS)if(!e.dead&&e.d.bld&&!e.sp&&dd(x,y,e.x,e.y)<(e.r+r+6)*(e.r+r+6))return false;return true}
function elCitSpot(x,y){x=Math.round(x);y=Math.round(y);if(elCitOK(x,y))return[x,y];for(let rad=8;rad<260;rad+=8)for(let a=0;a<TAU;a+=.35){const px=Math.round(x+Math.cos(a)*rad),py=Math.round(y+Math.sin(a)*rad);if(elCitOK(px,py))return[px,py]}return null}
function elCitPlace(quiet){const S=G.el;let x=S.cx,y=S.cy;
 if(x===undefined){const c=vxHQ();if(c){x=c.x;y=c.y-30}else if(G.h.lz){x=G.h.lz.x;y=G.h.lz.y}else{const z=vxFarLZ();x=z.x;y=z.y}}
 const sp=elCitSpot(x,y)||elCitSpot(WW/2,WH/2);if(!sp)return null;const c=spawn('citadel',sp[0],sp[1]);c.prog=1;c.elD=1;c.face=1;EL.cit=c;S.s1=2;S.cx=sp[0];S.cy=sp[1];G.blkDirty=1;
 elBurn(c.x,c.y,ELC.citR,0);fxRing(c.x,c.y,6,c.r+18,.9,'#4fe3ff');fxDust(c.x,c.y);
 if(G.pt)banner('THE COMMAND CITADEL STANDS','THE WHOLE PLANET IS OPEN TO BUILD',UIC.cy);else if(!quiet)warnP('THE VERTX COMMAND CITADEL STANDS',UIC.wa);return c}
function elCitFell(c){const S=G.el;S.s1=3;EL.cit=null;const m=spawn('commander',clamp(c.x,8,WW-8),clamp(c.y+c.r+5,8,WH-8));m.elD=1;m.face=1;EL.cmd=m;
 fxBoom(c.x,c.y-10,26);fxBoom(c.x-12,c.y-4,14);fxBoom(c.x+12,c.y-4,14);fxRing(c.x,c.y,6,60,1,'#ffc23d');shake(10);flash('#ffc23d',.3);decal(c.x,c.y,2,true);
 const a=elCmdHome();if(a){m.ord='move';m.tx=a[0];m.ty=a[1];m.gx=a[0];m.gy=a[1];m.ptx=NaN}
 if(G.pt){banner('THE CITADEL HAS FALLEN','PROTECT THE COMMANDER - IF HE DIES WE LOSE',UIC.dn);sfx('alarm');ping(m.x,m.y)}
 else{banner('THE CITADEL HAS FALLEN','KILL THE COMMANDER TO WIN',UIC.ac);sfx('level');ping(m.x,m.y)}}
function elCmdDied(m){const S=G.el;S.s1=4;EL.cmd=null;fxBoom(m.x,m.y-3,8);
 if(G.pt)toast('THE COMMANDER IS DEAD',UIC.dn);else toast('THE VERTX COMMANDER IS DEAD',UIC.ac);endMatch(G.pt===0)}
// where the Commander goes to be safe: the nearest finished command post, else the landing zone
function elCmdHome(){const m=EL.cmd,c=vxHQ();let b=null,bs=1e18;const x=m?m.x:WW/2,y=m?m.y:WH/2;
 for(const e of ENTS)if(!e.dead&&e.t===1&&e.type==='hq'&&e.prog>=1&&!e.sp){const s=dd(e.x,e.y,x,y);if(s<bs){bs=s;b=e}}
 if(b)return[b.x,b.y+b.r+6];if(c)return[c.x,c.y+c.r+6];const z=G.h.lz;return z?[z.x,z.y]:null}
// the side towers' heavy cannons: each keeps its own ground target (the main gun is the citadel's normal attack)
function elCitGuns(c,dt){const g=ELC.gun;for(let k=0;k<g.n;k++){const ck='gc'+k,tk='gt'+k;c[ck]=(c[ck]||0)-dt;let t=c[tk];
  if(t&&(t.dead||!canHit(c,t)||t.z>3||dd(c.x,c.y,t.x,t.y)>(g.rng+t.r)*(g.rng+t.r)))t=c[tk]=null;
  if(!t&&c[ck]<=0){t=c[tk]=elGunPick(c,k)}
  if(t&&c[ck]<=0){c[ck]=g.cd;const gx=c.x+(k?g.dx:-g.dx),ox=c.x,oz=c.z,of=c.face;c.face=1;c.x=gx-c.r*.6;c.z=g.h;
   fireProj(c,t,'shell',g.dmg*(c.s.dmg/c.d.dmg)*dmgMul(c,t),g.spl,0);c.x=ox;c.z=oz;c.face=of;
   part(gx+(t.x<gx?-3:3),c.y-g.h-2,0,-6,.12,'#ffe14d',2,1,0);sfx('shell',c.x,c.y)}}}
function elGunPick(c,k){const g=ELC.gun,h=GHEAD[0],r=g.rng,gx=c.x+(k?g.dx:-g.dx);let best=null,bs=1e18;
 const x0=clamp(((c.x-r-8)/GC)|0,0,GCW-1),x1=clamp(((c.x+r+8)/GC)|0,0,GCW-1),y0=clamp(((c.y-r-8)/GC)|0,0,GCH-1),y1=clamp(((c.y+r+8)/GC)|0,0,GCH-1);
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(!canHit(c,o)||o.z>3)continue;
  const d=dd(c.x,c.y,o.x,o.y),lim=r+o.r;if(d>lim*lim)continue;let s=dd(gx,c.y,o.x,o.y);if(o.d.bld)s+=4000;if(o===c['gt'+(1-k)])s+=1500;if(o.s.big)s-=800;if(s<bs){bs=s;best=o}}}
 return best}
// RALLY: refresh the +20% damage mark on VERTX units near the Commander (05_ents.js dmgMul reads e.rly)
function elRally(){const L=EL.rl;for(let i=0;i<L.length;i++)L[i].rly=0;L.length=0;const m=EL.cmd;if(!m||m.dead)return;const r=ELC.rallyR,h=GHEAD[1],
 x0=clamp(((m.x-r-8)/GC)|0,0,GCW-1),x1=clamp(((m.x+r+8)/GC)|0,0,GCW-1),y0=clamp(((m.y-r-8)/GC)|0,0,GCH-1),y1=clamp(((m.y+r+8)/GC)|0,0,GCH-1);
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const o=ENTS[i];i=GNEXT[i];if(o.dead||o.d.bld||o.t!==1||dd(o.x,o.y,m.x,m.y)>r*r)continue;o.rly=ELC.rally;L.push(o)}}}

// ---------------- per tick (12_main.js update, both sides, whoever controls them) ----------------
function elUpdate(dt){if(!G.el){elHash();return}elSync();const S=G.el;
 if(S.dcd>0)S.dcd=Math.max(0,S.dcd-dt);
 // the Empress: crown a waiting queen, faster eggs, regen, upgrades, death
 if(S.s0===1){const q=G.queen;if(q&&!q.dead)elCrown(q)}
 const q=EL.emp;if(q){if(q.dead||G.queen!==q)elEmpDied(q);else{
   if(G.layCd>EL.lay+.01)G.layCd*=ELC.lay;
   if(q.hurt<=0&&q.hp<q.mhp)q.hp=Math.min(q.mhp,q.hp+q.mhp*ELC.regen*dt);
   if(q.mhp!==q.s.hp&&q.s.hp>0){const f=q.hp/q.mhp;q.mhp=q.s.hp;q.hp=Math.max(1,f*q.mhp)}}}
 EL.lay=G.layCd;
 if(S.roy>0){const a=brAnchor();if(a){elRoyalSpawn(S.roy,a);S.roy=0}}
 // the citadel: placed once VERTX is on the planet; income; guns; the Commander walks out when it falls
 if(S.s1===1&&G.vxOn)elCitPlace();
 const c=EL.cit;if(c){if(c.dead)elCitFell(c);else{elCitGuns(c,dt);
   if(RUN&&c.hp<c.mhp*.5&&Math.random()<dt*(c.hp<c.mhp*.25?8:3))part(c.x+rr(-14,14),c.y-rr(14,30),rr(-4,4),rr(-16,-8),rr(.6,1.2),pick(ELSMK),2,0,-6)}}
 const m=EL.cmd;if(m&&m.dead)elCmdDied(m);
 EL.rt-=dt;if(EL.rt<=0){EL.rt=.25;elRally()}
 elDomTick(dt);
 // cleared zones burn the Empress creep away
 EL.t-=dt;if(EL.t<=0){EL.t=.5;if(S.wc&&G.h&&G.h.zones)for(const z of G.h.zones)if(z.p>=1&&!elBurnt(z.id))elBurn(z.x,z.y,z.r+ELC.burnPad,z.id)}
 elAI(dt)}
// the standing citadel pays like a command post (07_director.js hIncome adds it)
function elIncome(){const c=EL.G===G?EL.cit:null;return c&&!c.dead&&!c.sp?ELC.citInc:0}
function elBurnt(id){const B=G.el.burn;for(let i=0;i<B.length;i++)if(B[i][3]===id)return true;return false}
// TEST ONLY: #dread in the page address gives every quick match (not the campaign) both Dreadcrown units
function elHash(){if(EL.hash===G.seed)return;EL.hash=G.seed;let h='';try{h=String(location.hash||'')}catch(e){}
 if(h.indexOf('dread')<0||(typeof cmpActive==='function'&&cmpActive()))return;eliteSetup(0);eliteSetup(1)}

// ---------------- AI (the same calls as the buttons; difficulty = reaction time and judgement only) ----------------
function elAI(dt){EL.ai-=dt;if(EL.ai>0)return;const D=DIFF[G.diff]||DIFF[1];EL.ai=D.aiT;const Q=D.aiQ;
 const bAI=G.pt===1||(G.pt===0&&G.bot),vAI=G.pt===0||(G.pt===1&&G.bot);
 // brood: DOMINION when enough troops are close (a sharper AI waits for a better catch, or saves a hurt Empress)
 if(bAI&&EL.emp&&G.el.dcd<=0&&Math.random()<.45+.55*Q){const T=eliteDominionTargets(),q=EL.emp,need=Q>=1?5:Q>=.7?4:3;
  if(T.n&&(T.w>=need||(q.hp<q.mhp*.5&&T.w>=2)||T.list.some(o=>o.type==='mech')&&T.w>=need-1)){const a=G.aiq;G.aiq=1;eliteDominion();G.aiq=a}}
 // VERTX: keep the Commander out of the fight
 const m=EL.cmd;if(vAI&&m&&!m.dead)elCmdAI(m,Q)}
function elCmdAI(m,Q){let th=null,ts=1e18;for(const o of ENTS){if(o.dead||o.t!==0||o.sp||o.hid||o.d.bld&&!o.s.dmg||o.type==='egg'||o.type==='larva')continue;const s=dd(o.x,o.y,m.x,m.y);if(s<ts&&s<110*110&&fogVisE(1,o)){ts=s;th=o}}
 const home=elCmdHome();
 if(th&&Math.random()<.5+.5*Q){const dx=m.x-th.x,dy=m.y-th.y,dl=Math.sqrt(ts)||1;let tx=m.x+dx/dl*60,ty=m.y+dy/dl*60;
  if(home&&dd(home[0],home[1],th.x,th.y)>ts+900){tx=home[0];ty=home[1]}m.ord='move';m.tx=clamp(tx,8,WW-8);m.ty=clamp(ty,8,WH-8);m.gx=m.tx;m.gy=m.ty;m.tgt=null;m.ptx=NaN;return}
 if(m.ord==='amove'||m.ord==='attack'){m.ord='hold';m.tgt=null}
 if(!th&&home&&m.ord!=='move'&&dd(m.x,m.y,home[0],home[1])>36*36){m.ord='move';m.tx=home[0];m.ty=home[1];m.gx=home[0];m.gy=home[1];m.ptx=NaN}}

// ---------------- UI: DOMINION button (+ key G, controller RS) ----------------
function elReg(){if(EL.reg||typeof ACTS==='undefined')return;EL.reg=1;
 ACTS.dominion=()=>{if(!G||MODE!=='game'||G.pt||!G.el||!eliteEmpress())return false;const w=eliteDominionWhy();if(w){toast(w,UIC.wa);sfx('err');return}eliteDominion()};
 if(typeof BKEYS!=='undefined'&&!BKEYS.KeyG)BKEYS.KeyG='dominion'}
function elPanel(lists,hm){if(hm||!G.el||!EL.emp)return;elReg();const r2=lists[1];if(UI.place||UI.rally||UI.menu||!r2||r2.length>=7)return;const sk=selKind();if(sk==='larva'||sk==='drone'||sk==='bld')return;
 const cd=G.el.dcd,T=cd>0?null:eliteDominionTargets(),b=['DOMIN','dominion',0,cd>0?1:T.n?4:0,cd>0?Math.ceil(cd)+'S':T.n?T.n+' IN RANGE':'READY',cd>0?UIC.dim:T.n?'#ff5fae':UIC.mg,cd/ELC.domCd];
 let i=r2.findIndex(x=>x&&x[1]==='scream');i=i<0?r2.length:i+1;r2.splice(i,0,b)}

// ---------------- drawing (10_render.js drawEnt calls this for entities with e.elD) ----------------
function elDrawEnt(e,x,y,t,left,wh){elSync();elArtOK();
 if(e.dom>0){elDrawDom(e,x,y,t,left,wh);return true}
 if(e.type==='queen'){if(!e.emp)return false;elDrawEmp(e,x,y,t,left,wh);return true}
 if(e.type==='citadel'){elDrawCit(e,x,y,t,wh);return true}
 if(e.type==='commander'){const mv=Math.abs(e.vx)+Math.abs(e.vy)>3,fr=mv?((t*7+e.id*.37)|0)%2:0;
  if(e.sel||UI.info===e){ctx.globalAlpha=.35;ctx.fillStyle='#ffd25a';const n=40;for(let i=0;i<n;i++){const a=i/n*TAU+t*.4;ctx.fillRect(rnd(x+Math.cos(a)*ELC.rallyR-.5),rnd(y+Math.sin(a)*ELC.rallyR*.6-.5),1,1)}ctx.globalAlpha=1}
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.25+.1*Math.sin(t*4);const g=glowSpr(5,'#ffd25a'),gw=g.lw||g.width;dImg(g,rnd(x-gw/2),rnd(y-5-gw/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  dS('commander',typeof hvxFr==='function'?hvxFr(e,'commander',fr,t,mv):fr,x,y+1,left,wh);if(((t*2)|0)%2===0){ctx.fillStyle='#ffd25a';ctx.fillRect(rnd(x-.5),rnd(y-10),1,1)}return true}
 return false}
function elDrawEmp(e,x,y,t,left,wh){const mv=Math.abs(e.vx)+Math.abs(e.vy)>3,fr=mv?4+((t*5+e.id)|0)%2:ELIDLE[((t*3+e.id)|0)%6],yy=y-e.z;
 ctx.globalCompositeOperation='lighter';const rdy=G.el&&G.el.dcd<=0;ctx.globalAlpha=.22+.08*Math.sin(t*2.4);let g=glowSpr(e.r+12,G.frz>0?'#ff3b4a':'#c0204a'),gw=g.lw||g.width;dImg(g,rnd(x-gw/2),rnd(yy-e.r-4-gw/2));
 if(rdy){ctx.globalAlpha=.14+.1*Math.sin(t*5);g=glowSpr(e.r+4,'#ff5fae');gw=g.lw||g.width;dImg(g,rnd(x+(left?-10:10)-gw/2),rnd(yy-28-gw/2))}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 dS('empress',fr,x,yy+1,left,wh);
 // jewel and eyes glow on top (crisp in HD)
 const s=SPR.empress,ox=x-s.w/2,oy=yy+1-s.h+1,J=ELART.jw,E=ELART.ey,jx=left?s.w-1-J[0]:J[0],ex=left?s.w-1-E[0]:E[0];
 ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.55+.35*Math.sin(t*3);g=glowSpr(3,'#ff5fae');gw=g.lw||g.width;dImg(g,rnd(ox+jx+.5-gw/2),rnd(oy+J[1]+.5-gw/2));
 ctx.globalAlpha=.5+.3*Math.sin(t*5+1);g=glowSpr(2,'#ff2a4a');gw=g.lw||g.width;dImg(g,rnd(ox+ex+.5-gw/2),rnd(oy+E[1]+.5-gw/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 if(RUN&&Math.random()<.08)part(e.x+rr(-12,12),e.y-rr(2,10),rr(-3,3),rr(-10,-4),rr(.6,1.1),pick(ELSPK),1,1,0)}
function elDrawCit(e,x,y,t,wh){const fy=y+Math.round(e.r*.5)+1,fr=((t*2+e.id*.3)|0)%4,s=SPR.citadel;
 dS('citadel',typeof hbFr==='function'?hbFr('citadel',fr,t,e.id):fr,x,fy,false,wh);typeof hbDmg==='function'&&hbDmg(e,'citadel',x,fy,t);
 // tower cannons aim at their targets; the bridge lights pulse
 const g=ELC.gun,hd=hdOn();for(let k=0;k<g.n;k++){const gx=x+(k?g.dx:-g.dx),gy=y-g.h+1.5,tg=e['gt'+k];let a=k?-.25:Math.PI+.25;if(tg&&!tg.dead)a=Math.atan2(tg.y-e.y+g.h*.3,tg.x-e.x-(k?g.dx:-g.dx));
  const rec=Math.max(0,(e['gc'+k]||0)-g.cd+.25)*8;ctx.fillStyle='#1b2638';if(hd){ctx.strokeStyle='#1b2638';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(gx,gy);ctx.lineTo(gx+Math.cos(a)*(8-rec),gy+Math.sin(a)*(5.6-rec*.7));ctx.stroke();
   ctx.strokeStyle='#a9c1d9';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(gx,gy-.3);ctx.lineTo(gx+Math.cos(a)*(8-rec),gy-.3+Math.sin(a)*(5.6-rec*.7));ctx.stroke()}
  else for(let i=1;i<8-rec;i++){ctx.fillStyle=i<3?'#2f425e':'#a9c1d9';ctx.fillRect((gx+Math.cos(a)*i)|0,(gy+Math.sin(a)*i*.7)|0,1,1)}}
 if(((t*1.5)|0)%2){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.45;const gl=glowSpr(3,'#ff3b4a'),gw=gl.lw||gl.width;dImg(gl,rnd(x+ELART.bc[0]-s.w/2+.5-gw/2),rnd(fy-s.h+1+ELART.bc[1]+.5-gw/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
 ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.18+.08*Math.sin(t*2);const gl=glowSpr(8,'#4fe3ff'),gw=gl.lw||gl.width;dImg(gl,rnd(x-gw/2),rnd(fy-s.h*.62-gw/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
// a turned troop: its own sprite under a pulsing pink sheen, a psychic sigil above it
function elDrawDom(e,x,y,t,left,wh){const mv=Math.abs(e.vx)+Math.abs(e.vy)>3,fr=e.d.fly?((t*9+e.id)|0)%2:mv?((t*7+e.id*.37)|0)%2:0,yy=y-e.z,nm=e.type,s=SPR[nm];
 ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.35+.15*Math.sin(t*6+e.id);const g=glowSpr(e.r+4,'#ff5fae'),gw=g.lw||g.width;dImg(g,rnd(x-gw/2),rnd(yy-e.r-1-gw/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 dS(nm,fr,x,yy+1,left,wh);if(!s)return;
 const hd=hdOn();if(!(typeof hvxTint==='function'&&hvxTint(s,fr,x,yy+1,left,t,e))){let A=EL.tc.get(s);if(!A){A=[];EL.tc.set(s,A)}const ki=((fr|0)*2+(left?1:0))*2+(hd?1:0);let c=A[ki];if(!c){const n=s.f.length,f=((fr|0)%n+n)%n,src=hd?hdS(s,f,left,false):(left?s.l[f]:s.f[f]);c=tintC(src,'#ff5fae');if(hd){c.lw=s.w;c.lh=s.h}A[ki]=c}
 ctx.globalAlpha=.3+.2*Math.sin(t*8+e.id);if(hd)ctx.drawImage(c,rnd(x-s.w/2),rnd(yy+1-s.h+1),s.w,s.h);else ctx.drawImage(c,Math.round(x-s.w/2),Math.round(yy+1-s.h+1));ctx.globalAlpha=1}// HI-BIT tint (01e_hi_vx.js)
 if(typeof hwDomAura==='function'&&hwDomAura(s,x,yy,t,e))return;// hi-bit embers and crown (01g_hi_world.js)
 const sy=yy-s.h-3+(hd?Math.sin(t*4):Math.round(Math.sin(t*4))),blink=((t*4+e.id)|0)%4;ctx.fillStyle=blink?'#ff5fae':'#ffb3dc';ctx.fillRect(rnd(x-1.5),rnd(sy),1,1);ctx.fillRect(rnd(x-.5),rnd(sy-1),1,1);ctx.fillRect(rnd(x+.5),rnd(sy),1,1)}

// ---------------- art: the Empress, the Command Citadel, the Commander (pixel sprites; HD comes from hdUp) ----------------
// sprite chars from the shared PAL plus a private crimson ramp, used only while these sprites are built
const ELPAL={i:'#1c040c',j:'#3a0a1c',l:'#5c1230',F:'#86203f',I:'#b0304f',J:'#dc4a6c',L:'#ff8aa6',N:'#3e0f36',O:'#62194f',Q:'#8e2f72',D:'#5a4636',U:'#ffd25a',Y:'#ff2a4a'};
const ELART={jw:[0,0],ey:[0,0],bc:[0,0]},ELIDLE=[0,1,2,3,2,1],ELSPK=['#ff5f84','#b8335a','#ffd25a'],ELSMK=['#2e2238','#463452','#1b2638'];
function elDef(name,ol,frames){const sv={};for(const k in ELPAL){sv[k]=PALRGB[k];PALRGB[k]=hex2rgb(ELPAL[k])}
 try{return defS(name,ol,frames)}finally{for(const k in sv){if(sv[k]===undefined)delete PALRGB[k];else PALRGB[k]=sv[k]}}}
function elArtOK(){if(EL.art)return;EL.art=1;elArt()}
function elArt(){const A=OUT_A,Hh=OUT_H;
 elDef('empress',A,[0,1,2,3,4,5].map(elEmpRows));
 elDef('citadel',Hh,[0,1,2,3].map(elCitRows));
 elDef('commander',Hh,[
  ['..ttt..','.tUyUt.','..uCC..','.XWWWss','XXWUW..','.XTT...','..t.t..'],
  ['..ttt..','.tUyUt.','..uCC..','.XWWWss','XXWUW..','.XTT...','.t...t.']]);
 typeof hiVx==='function'&&hiVx()}// HI-BIT Commander (01e_hi_vx.js)
// the Empress, facing right: a great crimson egg-sac, an armoured thorax, a raised torso with scythe arms, a membrane
// mantle, and a tall bone-and-gold crown with a glowing jewel. fr 0-3 idle (breathing), 4-5 walking.
function elEmpRows(fr){const w=56,h=40,P=new Painter(w,h),br=fr<4?Math.sin(fr*Math.PI/2):0,wk=fr>=4?fr-4:-1;
 // mantle (membrane wings) behind the torso
 const wy=fr<4?(fr===1||fr===2?1:0):1;
 artLeaf(P,35,15,11,2+wy,5.6,(x,y)=>(x+y*2)%7===0?'F':(y<7?'O':'N'));
 artLeaf(P,37,14,22,wy,4.6,(x,y)=>(x*2+y)%6===0?'L':(y<5?'Q':'O'));
 P.line(35,15,11,2+wy,'D');P.line(37,14,22,wy,'B');P.px(11,2+wy,'w');P.px(22,wy,'w');
 // legs (back pair, then front pair) under the body, two pixels thick
 const L=[[12,29,8,38],[19,31,17,39],[27,31,28,39],[33,28,38,39]];
 for(let i=0;i<L.length;i++){const l=L[i],o=wk<0?0:((i+wk)%2?1.5:-1.5),kx=(l[0]+l[2])/2+(i<2?-2.5:2.5)+o*.5,ky=l[1]+3;
  P.line(l[0],l[1],kx,ky,'j');P.line(l[0]+1,l[1],kx+1,ky,'l');P.line(kx,ky,l[2]+o,l[3],'j');P.line(kx+1,ky,l[2]+o+1,l[3],'l');P.px(l[2]+o,l[3],'i');P.px(l[2]+o+1,l[3],'D');P.px(kx,ky,'I')}
 // abdomen: the egg sac
 const ary=10.5+br*.6;P.ell(17,24,15.5,ary,['j','l','I','J'],.16,7);
 for(const sx of[7,12,17,22,27])for(let y=0;y<h;y++){const g=P.get(sx,y);if(g==='I'||g==='J')P.px(sx,y,'l');else if(g==='l')P.px(sx,y,'j')}
 for(let i=0;i<5;i++){const ex=8+i*5,ey=Math.round(27+Math.abs(i-2)*-.6);if(P.get(ex,ey)==='.'||P.get(ex+1,ey+1)==='.')continue;const on=(i+fr)%4===0;P.px(ex,ey,on?'W':'L');P.px(ex+1,ey,'L');P.px(ex,ey+1,'J');P.px(ex+1,ey+1,on?'L':'J');P.px(ex-1,ey,'F');P.px(ex+2,ey+1,'F')}
 for(let x=3;x<32;x++){const y=Math.round(24+Math.sqrt(Math.max(0,1-((x-17)/15.5)**2))*ary)-1;if(P.get(x,y)!=='.')P.px(x,y,'i');if(P.get(x,y-1)!=='.'&&x%2)P.px(x,y-1,'j')}
 for(let i=0;i<5;i++){const x=7+i*5,y=Math.round(24-ary+1.5+Math.abs(i-2)*.6);P.px(x,y-1,'B');P.px(x,y-2,'B');P.px(x,y-3,i%2?'U':'w')}
 P.px(1,26,'D');P.px(0,27,'B');P.px(2,27,'D');
 // thorax with bone plates
 P.ell(33,22,7.2,7,['N','O','Q','L'],.12,3);
 for(let x=28;x<39;x++){const y=17+Math.round(Math.abs(x-33)*.35);if(P.get(x,y)!=='.')P.px(x,y,x%2?'B':'w')}
 for(let x=28;x<39;x++){const y=21+Math.round(Math.abs(x-33)*.3);if(P.get(x,y)!=='.')P.px(x,y,'D')}
 // raised torso
 P.ell(39,15,4.8,6.8,['j','l','I','J'],.1,5);for(let y=11;y<21;y+=3)for(let x=35;x<44;x++)if(P.get(x,y)==='I'||P.get(x,y)==='J')P.px(x,y,'l');
 // scythe arms: bone blades
 P.line(41,15,46,20,'j');P.line(42,15,47,20,'l');P.line(46,20,50,18,'B');P.line(47,21,51,18,'D');P.line(50,18,53,13,'B');P.line(51,18,54,14,'w');P.px(53,12,'W');
 P.line(39,18,43,23,'j');P.line(40,18,44,23,'l');P.line(43,23,49,25,'B');P.line(44,24,49,26,'D');P.px(50,25,'w');
 // head
 const hx=45,hy=10;P.ell(hx,hy,5.4,4.4,['j','l','I','J'],.08,9);
 for(let x=hx-1;x<=hx+5;x++)P.px(x,hy+2,x%2?'B':'D');
 P.px(hx+2,hy,'Y');P.px(hx+3,hy,'Y');P.px(hx+3,hy-1,'x');P.px(hx-1,hy-1,'Y');P.px(hx,hy-1,'x');
 P.line(hx+4,hy+3,hx+8,hy+5,'B');P.px(hx+8,hy+6,'w');P.line(hx+3,hy+4,hx+5,hy+7,'w');
 // crown: tall bone spikes tipped with gold, a gold band and a jewel at the front
 const cs=[[-4,4,1],[-2,7,1],[0,9,0],[2,8,0],[4,6,-1],[6,3,-1]];for(const c of cs){const bx=hx+c[0],by=hy-4;P.line(bx,by,bx-c[2],by-c[1],c[1]>6?'w':'B');P.px(bx-c[2],by-c[1],'U');P.px(bx-c[2],by-c[1]-1,c[1]>=8?'y':'U')}
 for(let x=hx-4;x<=hx+6;x++){P.px(x,hy-4,x%2?'U':'y');P.px(x,hy-3,x%3?'f':'U')}
 const jx=hx+1,jy=hy-5;P.px(jx,jy,fr%2?'L':'h');P.px(jx+1,jy,'Y');P.px(jx,jy-1,'Y');ELART.jw=[jx+1,jy];ELART.ey=[hx+3,hy];
 return P.rows()}
// the Command Citadel: a fortress twice a command post. A plated platform, two cannon towers, a central command spire with
// a window band, an antenna mast with a radar dish (turns through the 4 frames) and a red beacon.
function elCitRows(fr){const w=56,h=48,P=new Painter(w,h);
 // platform with hazard rim
 P.ell(28,41,27.4,6.6,['s','t','T','u'],.06,4);for(let x=3;x<54;x+=3){const y=Math.round(41+Math.sqrt(Math.max(0,1-((x-28)/27.4)**2))*6.6)-1;P.px(x,y,'f');P.px(x+1,y,'s')}
 for(const lx of[9,19,37,47]){P.px(lx,44,fr%2?'C':'c')}
 // bastion wall (front face) with plating
 for(let y=26;y<41;y++)for(let x=7;x<49;x++){const e=x===7||x===48,top=y===26;P.px(x,y,top?'u':e?'s':(y>=38?'t':(x+y*3)%11===0?'t':'T'))}
 for(let x=8;x<48;x+=5)for(let y=28;y<38;y++)if(P.get(x,y)==='T')P.px(x,y,'t');
 for(let x=9;x<47;x++)if(x<22||x>33)P.px(x,31,((x+fr)%4)<2?'C':'c');
 // gate
 for(let y=33;y<41;y++)for(let x=23;x<33;x++)P.px(x,y,y===33||x===23||x===32?'t':'s');for(let x=24;x<32;x+=2)P.px(x,35,'f');P.px(27,37,'x');P.px(28,37,'x');
 // corner towers
 for(const tx of[4,43]){for(let y=15;y<41;y++)for(let x=tx;x<tx+9;x++){const e=x===tx,r=x===tx+8;P.px(x,y,y===15?'u':e?'u':r?'s':(y%5===0?'t':'T'))}
  for(let y=16;y<41;y++){P.px(tx+7,y,'t');P.px(tx+1,y,P.get(tx+1,y)==='T'?'T':P.get(tx+1,y))}
  for(let y=18;y<38;y+=6){P.px(tx+3,y,'C');P.px(tx+4,y,(y+fr*6)%12?'k':'W');P.px(tx+5,y,'c')}
  P.ell(tx+4.5,14,5,3,['t','T','u','W'],0);P.px(tx+4,12,'W')}
 // command spire
 for(let y=6;y<31;y++)for(let x=18;x<38;x++){const sl=y<12?Math.round((12-y)*.7):0;if(x<18+sl||x>37-sl)continue;const e=x===18+sl,r=x===37-sl;P.px(x,y,y===6+0?'u':e?'u':r?'s':(x+y)%9===0?'t':'T')}
 for(let y=8;y<31;y++){const sl=y<12?Math.round((12-y)*.7):0;P.px(36-sl,y,'t');P.px(35-sl,y,(y%4)?'t':'T')}
 for(let x=20;x<36;x++){P.px(x,15,'k');P.px(x,16,((x+fr)%3)?'C':'k');P.px(x,17,'c')}
 for(let y=20;y<29;y+=4)for(let x=21;x<35;x+=3){P.px(x,y,((x+y+fr)%5)?'c':'C')}
 // VERTX chevron on the spire
 P.line(24,21,28,25,'f');P.line(32,21,28,25,'f');P.px(28,25,'y');
 // mast, radar dish and beacon
 P.line(28,6,28,0,'T');P.px(29,1,'t');P.px(28,0,fr%2?'x':'X');ELART.bc=[28,0];
 const dsh=[[22,3,3,1],[22,4,2,1.6],[22,4,1,1.8],[22,4,2,1.6]][fr],dx=dsh[0],dy=dsh[1];P.ell(dx,dy,dsh[2]+.5,dsh[3]+.4,['t','T','u','W'],0);P.line(dx,dy+1,dx+2,6,'t');P.px(dx,dy,fr===2?'C':'k');
 P.line(34,6,34,2,'u');P.px(34,1,fr<2?'C':'k');
 return P.rows()}

// ---------------- TEST ONLY ----------------
// elTestStart(o): a quick match with Dreadcrown units. o={side:0|1, diff, seed, size:'small'|'medium'|'big', emp:1, cit:1,
// bot:0|1|2 (as XBT.start / XBT.startH)}. For a VERTX-player match the hive head start runs at once (like XBT.startH).
function elTestStart(o){o=o||{};const side=o.side?1:0;newMatch({side:side,diff:o.diff|0,seed:o.seed||7,size:o.size||'big',slot:1});
 if(o.emp!==0)eliteSetup(0);if(o.cit!==0)eliteSetup(1,o.citNow?{now:1}:null);
 if(side){while(G.pre)preRun(1e9);G.bot=o.bot===2?2:o.bot?1:0}else G.bot=o.bot?1:0;MODE='game';SCR='';lastTs=0;return eliteState()}
