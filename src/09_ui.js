// ===================== UI CORE, HUD, INPUT =====================
const L={top:0,btnH:22,hudB:22,panelY:300,panelH:80,infoH:9,viewT:22,viewB:300,viewR:180,land:0,px:0,mx:0,my:0,mw:36,mh:56,ms:8};
const UI={press:null,place:'',px:0,py:0,pok:false,rally:0,menu:'',info:null,infoT:0,lastTapE:null,lastTapT:0,lastAct:'',lastActT:0,conf:null,helpPg:0,evo:null,newDiff:1,newTut:1,newSlot:0,toasts:[],banner:null,selStr:'',selT:0,hintI:0,hintT:0,saveFlash:0};
let NOW=0,SCR='main';
const BTN=[];let nB=0,BOY=0;
function rectO(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,1);ctx.fillRect(x,y+h-1,w,1);ctx.fillRect(x,y,1,h);ctx.fillRect(x+w-1,y,1,h)}
function panel(x,y,w,h,bg,bd){x|=0;y|=0;w|=0;h|=0;uiPanel(x,y,w,h,bg,bd)}// beveled, with ornaments (09d_uiart.js)
// flags: 1 disabled look, 2 tutorial highlight, 4 toggled on, 8 long-press, 16 danger, 32 primary, 64 auto badge, 256 invisible
function button(x,y,w,h,label,act,arg,fl,sub,subc,cdf){fl=fl||0;
 if(G&&MODE==='game'&&G.tut>=0&&!G.pre&&tutHL(act,arg))fl|=2;
 const b=BTN[nB]||(BTN[nB]={});nB++;b.x=x|0;b.y=(y|0)+BOY;b.w=w|0;b.h=h|0;b.act=act;b.arg=arg;b.fl=fl;if(UI.mTrack)UI.mY=Math.max(UI.mY,(y|0)+b.h);if(fl&256)return b;
 const P=UI.press,pr=P&&P.act===act&&P.arg===arg&&P.inside,dis=fl&1,X=b.x,Y=(y|0)+(pr?1:0),bw=b.w,bh=b.h-1;
 uiBtn(X,y|0,bw,b.h,fl,pr,cdf);// the body, states, cooldown and hover (09d_uiart.js)
 if(fl&2){const bl=((NOW*4)|0)%2;if(!bl)rectO(X,Y,bw,bh,UIC.wa);ctx.fillStyle=bl?UIC.wa:UIC.ac;ctx.fillRect(X-1,Y-1,bw+2,1);ctx.fillRect(X-1,Y+bh,bw+2,1)}
 const tc=dis?UIC.dk:(fl&32)?'#d4ff9a':(fl&16)?'#ffd0d8':UIC.tx;
 let ty=Y+((bh-5)>>1);if(sub)ty=Y+((bh-12)>>1);if(label)txt(label,X+(bw>>1),ty,tc,1,1);if(sub)txt(sub,X+(bw>>1),ty+7,subc||UIC.dim,1,1);
 if(fl&512){const cx=X+(bw>>1),cy=Y+(bh>>1);uiGlyphAt('menu',tc,cx-4,cy-4,9,8)}
 if(fl&1024){const cx=X+(bw>>1)-2,cy=Y+(bh>>1);uiGlyphAt('play',UIC.ac,cx,cy-4,6,9)}
 if(fl&2048){const cx=X+(bw>>1),cy=Y+(bh>>1);uiGlyphAt('pause',tc,cx-3,cy-3,7,8)}
 if(fl&64){uiGlyphAt('auto',UIC.ac,X+bw-6,Y+1,5,7);txt('A',X+bw-5,Y+2,UIC.sh)}
 return b}
function hitBtn(x,y){for(let i=nB-1;i>=0;i--){const b=BTN[i];if(x>=b.x&&y>=b.y&&x<b.x+b.w&&y<b.y+b.h)return b}return null}
function toast(s,c){if(G&&(G.bot||G.aiq||G.pre))return;UI.lt={s:s,c:c||UIC.tx,t:NOW};for(const t of UI.toasts)if(t.s===s&&t.t>1){t.t=2.6;return}UI.toasts.push({s:s,c:c||UIC.tx,t:2.6});if(UI.toasts.length>4)UI.toasts.shift()}
function banner(a,b,c){if(G&&(G.bot||G.aiq||G.pre))return;UI.banner={a:a,b:b||'',c:c||UIC.ac,t:3.4}}
// warnP: a toast the PLAYER must see even when raised from inside an AI turn (G.aiq); still silent for test bots and the pre-sim
function warnP(s,c){if(!G||G.bot||G.pre)return;const q=G.aiq;G.aiq=0;toast(s,c);G.aiq=q}
// Registries for feature modules (so they need not edit the shared switch statements):
// ACTS[act](arg,longPress,doubleTap) handles a button/key action (return false to fall through to the built-in handling);
// SCRS[name](dt) draws an in-game overlay screen opened with SCR=name (e.g. SCRS.sky for the brood SKY view).
const ACTS={},SCRS={};
function layout(){const land=W>H*1.15;L.land=land?1:0;L.top=SAFE.t+(OPT.topPad|0);L.btnH=clamp(Math.ceil(44*DPR/S),20,28);L.hudB=L.top+L.btnH+1;L.infoH=10;L.viewT=L.hudB;
 L.ms=Math.max(WW/36,WH/56);L.mw=Math.round(WW/L.ms);L.mh=Math.round(WH/L.ms);
 // the side panel holds the 8 fixed buttons (5 + the 3 powers) and, on fresh lines under them, up to 7 for the selection
 if(land){const rows=Math.max(3,Math.floor((H-L.hudB-6-SAFE.b)/(L.btnH+3)));let cols=2;while(cols<7&&Math.ceil(8/cols)+Math.ceil(7/cols)>rows)cols++;
  const bw=cols>2?clamp(Math.floor(W*.075),36,40):clamp(Math.floor(W*.09),34,46);L.rows=rows;L.gap=clamp(Math.floor(H-L.hudB-6-SAFE.b-rows*(L.btnH+3)),0,6);L.cols=cols;L.bw=bw;L.pw=cols*(bw+3)+4+SAFE.r;L.px=W-L.pw;L.viewR=L.px;L.panelY=L.hudB;L.panelH=H-L.hudB;L.viewB=H;
  L.mx=L.px-L.mw-4;L.my=L.hudB+3}
 else{const sb=Math.max(2,Math.round(SAFE.b*.85));L.panelH=L.infoH+L.btnH*3+8+sb;L.panelY=H-L.panelH;L.viewB=L.panelY;L.viewR=W;L.px=0;L.mx=W-L.mw-3-SAFE.r;L.my=L.hudB+3}
 const zb=Math.min(L.btnH,24);L.zb=zb;L.zx=L.mx+L.mw-zb+2;L.zy=L.my+L.mh+5;miniCv=null}
function clampCam(){const z=ZM.z,vw=L.viewR/z,vt=L.viewT/z,vb=L.viewB/z,vh=vb-vt;if(typeof ugClampCam==='function'&&ugClampCam(vw,vt,vb,vh))return;
 if(vw>=WW+16)CAM.x=(WW-vw)/2;else CAM.x=clamp(CAM.x,-8,WW-vw+8);
 if(vh>=WH+20)CAM.y=(WH-vt-vb)/2;else CAM.y=clamp(CAM.y,-vt-6,WH-vb+6)}
function centerOn(x,y){typeof ugViewFor==='function'&&ugViewFor(y);CAM.x=x-L.viewR/ZM.z/2;CAM.y=y-(L.viewT+L.viewB)/2/ZM.z;clampCam()}
function s2wx(sx){return sx/ZM.z+CAM.x}function s2wy(sy){return sy/ZM.z+CAM.y}
function inView(o,m){const z=ZM.z;m=m===undefined?4:m;return o.x>CAM.x-m&&o.x<CAM.x+L.viewR/z+m&&o.y>CAM.y+L.viewT/z-m&&o.y<CAM.y+L.viewB/z+m}
// zoom: z = k/R is the zoom the player sees (1 = classic size). k rests on crisp scales (whole for pixel art);
// it is fractional while pinching or easing (smooth zoom lives in 09c_ux.js)
function zoomRange(){return[Math.max(1,Math.round(ZM.R*.34)),Math.max(2,Math.round(ZM.R*4))]}
function setZoomK(k,ax,ay){UX.za=0;UX.hold=0;uxSetK(uxCrisp(k),ax,ay);UX.live=UX.pin}
function zoomStep(d,ax,ay){const k=Math.round(uxZoomTarget());uxZoomTo(uxCrisp(d>0?k+Math.max(1,Math.round(k*.25)):k-Math.max(1,Math.round(k*.2))),ax,ay);sfx('ui')}
function zoomReset(){uxZoomTo(uxCrisp(Math.round(ZM.R)));sfx('ui2')}
// ---------- selection ----------
function selectOnly(list){for(const e of SEL)e.sel=0;SEL.length=0;for(const e of list)if(!e.dead){e.sel=1;SEL.push(e)}UI.menu='';UI.selT=0;UI.info=null;typeof ugSelView==='function'&&ugSelView()}
// hold a unit (or shift-click, or LT + A on a controller) to add it to the group or take it out. Returns false when
// nothing there can join a group, so the caller falls back to a plain tap.
// a tip that may run long: up to 2 centered lines
function tip2(s,cx,y,w,c){const ws=wrap(s,w);for(let i=0;i<ws.length&&i<2;i++)txt(ws[i],cx,y+i*7,c,1,1)}
function selCand(sx,sy){const e=pickAt(s2wx(sx),s2wy(sy));return e&&e.t===G.pt&&!e.d.bld&&!e.sp&&e.type!=='dropship'&&e.type!=='egg'&&e.type!=='cocoon'&&e.type!=='ucocoon'&&canCmd(e)?e:null}
// structures join a group of structures only (units and structures are never mixed)
function selBldOK(e){return!e.dead&&!e.hid&&!e.gone&&!e.sp&&e.t===G.pt&&!!e.d.bld&&canCmd(e)}
function selAllBld(){let n=0;for(const e of SEL)if(!e.dead){if(!e.d.bld)return false;n++}return n>0}
function selBldTog(sx,sy){if(!selAllBld())return false;const e=pickAt(s2wx(sx),s2wy(sy));if(!e||!selBldOK(e))return false;const l=SEL.filter(o=>!o.dead),i=l.indexOf(e);
 if(i>=0)l.splice(i,1);else l.push(e);if(i>=0){e.sel=0}selectOnly(l);sfx(i>=0?'ui2':'sel');toast((i>=0?'REMOVED ':'ADDED ')+nameOf(e)+' - '+SEL.length+' SELECTED',i>=0?UIC.wa:UIC.ac);return true}
function selToggle(sx,sy){const e=selCand(sx,sy);if(!e)return selBldTog(sx,sy);UI.info=null;UI.selT=0;UI.menu='';G.tutTog=1;const i=SEL.indexOf(e);
 if(i>=0){SEL.splice(i,1);e.sel=0;sfx('ui2');toast('REMOVED '+nameOf(e)+' - '+SEL.length+' SELECTED',UIC.wa)}
 else{if(SEL.some(o=>o.dead||o.d.bld))selectOnly(SEL.filter(o=>!o.dead&&!o.d.bld));e.sel=1;SEL.push(e);sfx('sel');toast('ADDED '+nameOf(e)+' - '+SEL.length+' SELECTED',UIC.ac)}return true}
// health of everything selected, 0-1 (the bar beside the info line)
function selHp(){let h=0,m=0;for(const e of SEL)if(!e.dead&&e.mhp>0){h+=Math.max(0,e.hp);m+=e.mhp}return m?h/m:-1}
// the player's army: VERTX fighters on the planet, or commandable brood fighters (isBrood)
function isArmy(e){if(G.pt)return vxIsArmy(e);return isBrood(e)}
function vxIsArmy(e){return e.t===1&&!e.dead&&!e.d.bld&&!e.sp&&!e.hid&&e.type!=='commander'&&e.type!=='engineer'&&e.type!=='dropship'&&e.type!=='probe'}
function selArmy(){const a=ENTS.filter(isArmy);if(!a.length){toast('NO ARMY YET - MORPH LARVAE',UIC.wa);sfx('err');return}selectOnly(a);sfx('sel')}
function selDrones(){const a=ENTS.filter(e=>!e.dead&&e.type==='drone');if(!a.length){toast('NO DRONES',UIC.wa);return}selectOnly(a);sfx('sel')}
function selLarva(){const a=ENTS.filter(e=>!e.dead&&e.type==='larva');if(!a.length){toast('NO LARVAE - TAP EGG TO LAY ONE',UIC.wa);sfx('err');return}selectOnly(a);sfx('sel')}
function selQueen(){const q=G.queen;if(!q||q.dead)return;selectOnly([q]);centerOn(q.x,q.y);sfx('sel')}
function centroid(list){let x=0,y=0,n=0;for(const e of list)if(!e.dead){x+=e.x;y+=e.y;n++}return n?[x/n,y/n]:null}
function selKind(){if(G.pt){let en=0,arm=0,bld=0;for(const e of SEL){if(e.dead)continue;if(e.type==='engineer')en++;else if(e.d.bld)bld++;else if(isArmy(e))arm++}return arm?'army':en?'eng':bld?'bld':''}
 let lar=0,dr=0,arm=0,q=0,bld=0,other=0;for(const e of SEL){if(e.dead)continue;if(e.type==='larva')lar++;else if(e.type==='drone')dr++;else if(e.type==='queen')q++;else if(e.d.bld)bld++;else if(isArmy(e))arm++;else other++}
 return lar?'larva':dr&&!arm?'drone':arm||(q&&!bld)?'army':bld?'bld':other?'other':''}
function pickAt(wx,wy){let best=null,bs=1e9;const vt=fogView();for(const e of ENTS){if(e.dead||e.hid||e.gone||e.sp||(vt>=0&&e.t!==vt&&!fogVisE(vt,e)))continue;const cy=e.y-(e.d.bld?e.r*.6:e.r)-e.z,rad=e.d.bld?e.r+3:Math.max(8,e.r+5),d=dd(wx,wy,e.x,cy);
 if(d>rad*rad)continue;const s=d+(e.d.bld?30:0);if(s<bs){bs=s;best=e}}return best}
function pickNode(wx,wy){let b=null,bs=10*10;for(const n of G.fungus){const d=dd(wx,wy,n.x,n.y-2);if(d<bs&&n.amt>=1){bs=d;b=n}}return b}
function tapWorld(sx,sy){const wx=s2wx(sx),wy=s2wy(sy);
 if(typeof ugTap==='function'&&ugTap(wx,wy))return;// DIG / EGG ROOM marking (07k_under)
 if(terTap(wx,wy))return;// aiming OVERGROW / DEMOLISH (07g_terra)
 if(typeof pfTap==='function'&&pfTap(wx,wy))return;// aiming the meteors from orbit (07y_planetfall)
 if(G.pt&&hTap(wx,wy))return;if(!UI.place&&!UI.rally)UI.info=null;
 if(UI.place){UI.px=Math.round(wx);UI.py=Math.round(wy);UI.pok=G.pt?hCanBuild(UI.place,UI.px,UI.py):canBuildAt(UI.place,UI.px,UI.py);sfx('ui');return}
 if(UI.rally){G.rally={x:Math.round(wx),y:Math.round(wy)};UI.rally=0;marker(wx,wy,3);sfx('cmd');toast('RALLY POINT SET - NEW FIGHTERS GO HERE',UIC.ac);return}
 if(typeof ugGoTap==='function'&&ugGoTap(wx,wy))return;// the way down or up with units selected (07k_under)
 const e=pickAt(wx,wy),hasDr=SEL.some(s=>!s.dead&&s.type===(G.pt?'engineer':'drone')),hasArm=SEL.some(s=>!s.dead&&(isArmy(s)||s.type==='queen'));
 if(e){if(e.t===G.pt){if(typeof watchTapOwn==='function'&&watchTapOwn(e))return;
   if(e.type==='dropship'||!canCmd(e)){UI.info=e;UI.infoT=30;sfx('ui');return}
   if(e.d.bld&&hasDr&&(e.prog<1||(G.pt&&e.hp<e.mhp*.97))){cmdHelpBuild(e);return}
   const now=NOW;if(e.d.bld&&UI.lastTapE===e&&now-UI.lastTapT<.4&&selBldOK(e)){const vis=ENTS.filter(o=>o.type===e.type&&selBldOK(o)&&inView(o));selectOnly(vis);toast('SELECTED '+vis.length+' '+nameOf(e)+(vis.length>1?'S':''),UIC.ac)}
   else if(UI.lastTapE&&UI.lastTapE.type===e.type&&now-UI.lastTapT<.4&&!e.d.bld&&e.type!=='queen'){
    const vis=ENTS.filter(o=>!o.dead&&o.type===e.type&&o.t===e.t&&!o.sp&&inView(o));selectOnly(vis);toast('SELECTED '+vis.length+' '+nameOf(e)+(vis.length>1?'S':''),UIC.ac)}
   else{if(SEL.length>1&&!OPT.selTip&&!e.d.bld&&!G.bot){OPT.selTip=1;saveOpts();toast('TIP: HOLD A UNIT TO ADD IT TO THE GROUP',UIC.cy)}selectOnly([e])}UI.lastTapE=e;UI.lastTapT=now;sfx('sel');return}
  if(hasArm&&cmdAttack(e)){G.tutMoved=1;return}
  UI.info=e;UI.infoT=30;sfx('ui');return}
 const n=G.pt?null:pickNode(wx,wy);if(n&&hasDr){cmdGather(n);return}
 if(SEL.some(s=>!s.dead&&!s.d.bld)){cmdMove(wx,wy,'amove');if(hasArm)G.tutMoved=1;return}
 if(SEL.length){selectOnly([]);sfx('ui2')}}
function rightClick(sx,sy){const wx=s2wx(sx),wy=s2wy(sy),e=pickAt(wx,wy);if(G.pt&&hTap(wx,wy))return;if(typeof ugGoTap==='function'&&ugGoTap(wx,wy))return;if(e&&e.t===G.pt&&typeof watchTapOwn==='function'&&watchTapOwn(e))return;const arm=SEL.some(s=>!s.dead&&isArmy(s));if(e&&e.t!==G.pt&&cmdAttack(e)){if(arm)G.tutMoved=1;return}const n=G.pt?null:pickNode(wx,wy);if(n&&cmdGather(n))return;if(SEL.length){cmdMove(wx,wy,'amove');if(arm)G.tutMoved=1}}
function boxSelect(x0,y0,x1,y1,add){if(Math.abs(x1-x0)<4&&Math.abs(y1-y0)<4){if(!selToggle(x0,y0))tapWorld(x1,y1);return}
 const ax=s2wx(Math.min(x0,x1)),bx=s2wx(Math.max(x0,x1)),ay=s2wy(Math.min(y0,y1)),by=s2wy(Math.max(y0,y1)),all=[];
 for(const e of ENTS)if(!e.dead&&!e.hid&&!e.sp&&e.t===G.pt&&!e.d.bld&&e.type!=='dropship'&&canCmd(e)&&e.x>=ax-2&&e.x<=bx+2&&e.y>=ay-2&&e.y-e.z<=by+4)all.push(e);
 const arm=all.filter(e=>isArmy(e)||e.type==='queen');let l=arm.length?arm:all;
 // no unit in the box: your structures in it; with SHIFT they join a group of structures (selected units stay as they are)
 if(!l.length&&!(add&&SEL.some(e=>!e.dead&&!e.d.bld))){const B=ENTS.filter(e=>selBldOK(e)&&e.x>=ax-3&&e.x<=bx+3&&e.y-e.r*.6>=ay-3&&e.y-e.r*.6<=by+3);
  if(B.length){const g=add&&selAllBld()?SEL.filter(e=>!e.dead):[],n0=g.length;selectOnly(g.concat(B.filter(e=>g.indexOf(e)<0)));sfx('sel');toast((n0?'ADDED '+(SEL.length-n0)+' - ':'')+SEL.length+(SEL.length>1?' STRUCTURES':' STRUCTURE')+' SELECTED',UIC.ac);return}}
 if(add){const n0=SEL.length;l=SEL.filter(e=>!e.dead&&!e.d.bld).concat(l.filter(e=>!e.sel));selectOnly(l);if(SEL.length>n0){sfx('sel');toast('ADDED '+(SEL.length-n0)+' - '+SEL.length+' SELECTED',UIC.ac)}return}
 selectOnly(l);if(SEL.length){sfx('sel');toast(SEL.length+' SELECTED',UIC.ac)}}
// ---------- actions ----------
// doAct runs a button, key or pad action. One that takes long (a new match or a load built inside a tap handler) marks
// UI.busy: the next frame may come with a stale time stamp, and runFrame must not read our own work as the app sleeping.
function doAct(a,arg,lng){const t0=performance.now();try{doAct1(a,arg,lng)}finally{if(performance.now()-t0>250)UI.busy=performance.now()}}
function doAct1(a,arg,lng){const tap2=(UI.lastAct===a&&NOW-UI.lastActT<.45);UI.lastAct=a;UI.lastActT=NOW;
 if(a!=='rally'&&a!=='bok'&&a!=='bx'&&MODE==='game')UI.rally=0;
 if(ACTS[a]&&ACTS[a](arg,lng,tap2)!==false)return;
 if(G&&G.pt&&MODE==='game'&&hAct(a,arg,lng,tap2))return;
 switch(a){
 case'army':if(tap2&&SEL.length){const c=centroid(SEL);if(c)centerOn(c[0],c[1])}else selArmy();break;
 case'drone':if(tap2&&SEL.length){const c=centroid(SEL);if(c)centerOn(c[0],c[1])}else selDrones();break;
 case'larva':if(tap2&&SEL.length){const c=centroid(SEL);if(c)centerOn(c[0],c[1])}else selLarva();break;
 case'queen':selQueen();break;
 case'rally':UI.rally=UI.rally?0:1;UI.place='';sfx('ui');break;
 case'rallyclr':G.rally=null;UI.rally=0;toast('RALLY POINT CLEARED');sfx('ui2');break;
 case'egg':layEgg();break;
 case'scream':scream();break;
 case'frenzy':frenzy();break;
 case'build':UI.menu=UI.menu==='build'?'':'build';UI.place='';sfx('ui');break;
 case'bpick':{const d=DEF[arg];if(d.max&&countType(arg,0)>=d.max){toast('ONLY ONE '+d.nm+' ALLOWED',UIC.wa);sfx('err');break}if(G.bio<d.cost){toast('NEED '+d.cost+' BIOMASS',UIC.wa);sfx('err');break}
  let ox=s2wx(L.viewR/2),oy=s2wy((L.viewT+L.viewB)/2);const dr=SEL.find(e=>!e.dead&&e.type==='drone');if(dr&&inView(dr,-2)){ox=dr.x;oy=dr.y}if(!d.anyw&&!onCreep(ox,oy)&&G.heart&&!G.heart.dead){ox=G.heart.x;oy=G.heart.y+18}
  const sp=findBuildSpot(arg,Math.round(ox),Math.round(oy));UI.place=arg;if(sp){UI.px=sp[0];UI.py=sp[1];UI.pok=true;if(!inView({x:sp[0],y:sp[1]},-10))centerOn(sp[0],sp[1])}else{UI.px=Math.round(ox);UI.py=Math.round(oy);UI.pok=false}sfx('ui');break}
 case'bok':if(!UI.place)break;if(startBuild(UI.place,UI.px,UI.py)){UI.place='';UI.menu=''}break;
 case'bx':UI.place='';UI.menu='';UI.rally=0;UI.strike=0;sfx('ui2');break;
 case'morph':{if(lng){G.autoM=G.autoM===arg?'':arg;toast(G.autoM?'AUTO-MORPH: NEW LARVAE BECOME '+DEF[arg].nm+'S':'AUTO-MORPH OFF',UIC.ac);sfx('ui');break}
  const lv=SEL.find(e=>!e.dead&&e.type==='larva')||ENTS.find(e=>!e.dead&&e.type==='larva');if(!lv){toast('NO LARVAE LEFT',UIC.wa);sfx('err');break}morphLarva(lv,arg,false);break}
 case'evolve':SCR='evolve';UI.evo=null;sfx('ui');break;
 case'gather':for(const e of SEL)if(!e.dead&&e.type==='drone'){e.st='gather';e.node=nearestNode(e.x,e.y);e.ptx=NaN}sfx('cmd');break;
 case'stop':cmdStop(false);break;case'hold':cmdStop(true);toast('HOLDING POSITION');break;
 case'retreat':{const q=G.queen;if(q&&!q.dead){const keep=SEL.slice();cmdMove(q.x,q.y+6,'move');selectOnly(keep)}break}
 case'clear':selectOnly([]);UI.info=null;sfx('ui2');break;
 case'pause':case'menu':SCR='pause';autosave();sfx('ui');break;
 case'tpause':G.tp=G.tp?0:1;if(G.tp){toast('PAUSED - GIVE ORDERS, THEY START ON RESUME',UIC.cy);sfx('ui')}else{toast('RESUMED',UIC.ac);sfx('cmd')}break;
 case'zin':zoomStep(1);break;case'zout':zoomStep(-1);break;case'zreset':zoomReset();break;
 case'speed':G.spd=G.spd%3+1;sfx('ui');break;
 case'tutskip':tutEnd();sfx('ui2');break;
 case'tutok':tutEnd();sfx('ui');break;
 default:menuAct(a,arg)}}
// ---------- input ----------
const PT={id:null,sx:0,sy:0,x:0,y:0,t0:0,mode:'',moved:0,lx:0,ly:0,vx:0,vy:0,lt:0};const PTRS=new Map();
function evPos(ev){const r=cv.getBoundingClientRect();return[(ev.clientX-r.left)*W/r.width,(ev.clientY-r.top)*H/r.height]}
function ptrCentroid(){let x=0,y=0;for(const p of PTRS.values()){x+=p.x;y+=p.y}return[x/PTRS.size,y/PTRS.size]}
function inMini(x,y){return MODE==='game'&&!SCR&&x>=L.mx-2&&y>=L.my-2&&x<L.mx+L.mw+2&&y<L.my+L.mh+2}
function miniJump(x,y){if(typeof ugMiniJump==='function'&&ugMiniJump(x,y))return;centerOn((x-L.mx)/L.mw*WW,(y-L.my)/L.mh*WH)}
function inMenu(){return MODE!=='game'||!!SCR||!!UI.conf}
function ptrDist(){const a=[...PTRS.values()];return a.length<2?1:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)}
function onDown(ev){if(DLG.open)return;ev.preventDefault();auUnlock();const p=evPos(ev);PTRS.set(ev.pointerId,{x:p[0],y:p[1]});if(ev.pointerType==='touch')KBS.kb=0;
 if(MODE==='view'&&typeof wvDown==='function'&&wvDown(ev,p))return;// the world view (07w_view)
 if(PTRS.size===2&&MODE==='game'&&!SCR&&(PT.mode==='pend'||PT.mode==='pan'||PT.mode==='box')){PT.mode='pan2';uxPinchStart();return}
 if(PTRS.size===2&&MODE==='game'&&SCR==='sky'&&PT.mode==='skypan'){PT.mode='skypinch';SKYC.pd=Math.max(8,ptrDist());SKYC.pz=skyZoom();return}
 if(PTRS.size>1)return;
 PT.id=ev.pointerId;PT.sx=PT.x=PT.lx=p[0];PT.sy=PT.y=PT.ly=p[1];PT.t0=performance.now();PT.lt=PT.t0;PT.moved=0;PT.vx=PT.vy=0;PT.sc0=UI.sy||0;
 const b=hitBtn(p[0],p[1]);
 if(b){PT.mode='btn';UI.press={act:b.act,arg:b.arg,inside:true,t0:PT.t0,long:false,lp:!!(b.fl&8),x:b.x,y:b.y,w:b.w,h:b.h};return}
 if(MODE==='game'&&!SCR&&!UI.conf){if(inMini(p[0],p[1])){PT.mode='mini';miniJump(p[0],p[1]);return}
  if(p[1]<L.hudB||(L.land?p[0]>=L.px:p[1]>=L.panelY)){PT.mode='none';return}
  PT.add=!!ev.shiftKey;PT.mode=ev.button===2?'rc':ev.shiftKey?'box':'pend';CAM.vx=CAM.vy=0;return}
 if(MODE==='game'&&SCR==='sky'&&skyIn(p[0],p[1])){PT.mode='skypan';return}
 PT.mode=inMenu()&&UI.smax>0?'mscroll':'none'}
function onMove(ev){if(ev.pointerType==='mouse'){const q=evPos(ev);UI.hx=q[0];UI.hy=q[1];UI.hT=NOW}if(!PTRS.has(ev.pointerId))return;const p=evPos(ev);PTRS.set(ev.pointerId,{x:p[0],y:p[1]});
 if(PT.mode==='pan2'){uxPinchMove();return}
 if(PT.mode==='skypinch'){skySetZ(SKYC.pz*ptrDist()/SKYC.pd);return}
 if(ev.pointerId!==PT.id)return;PT.x=p[0];PT.y=p[1];const dx=p[0]-PT.sx,dy=p[1]-PT.sy;if(dx*dx+dy*dy>16)PT.moved=1;
 if(PT.mode==='btn'){const P=UI.press;if(P)P.inside=p[0]>=P.x&&p[1]>=P.y&&p[0]<P.x+P.w&&p[1]<P.y+P.h;if(inMenu()&&UI.smax>0&&Math.abs(dy)>7){PT.mode='mscroll';UI.press=null}}
 else if(PT.mode==='pend'&&PT.moved)PT.mode=typeof ugDragStart==='function'&&ugDragStart(PT.sx,PT.sy)?'udrag':G&&G.pt===1&&hDragStart(PT.sx,PT.sy)?'wdrag':'pan';
 else if(PT.mode==='wpend'&&PT.moved)PT.mode='pan';// a drag on the world view map
 if(PT.mode==='mscroll'){UI.sy=clamp(PT.sc0-dy,0,UI.smax)}
 else if(PT.mode==='pan'){const now=performance.now(),mx=p[0]-PT.lx,my=p[1]-PT.ly,z=ZM.z;CAM.x-=mx/z;CAM.y-=my/z;clampCam();const dtm=Math.max(8,now-PT.lt);PT.vx=lerp(PT.vx,-mx/dtm*1000,.5);PT.vy=lerp(PT.vy,-my/dtm*1000,.5);PT.lt=now}
 else if(PT.mode==='mini')miniJump(p[0],p[1]);
 else if(PT.mode==='skypan')skyPan(p[0]-PT.lx,p[1]-PT.ly);
 else if(PT.mode==='wdrag')hDragMove(p[0],p[1]);
 else if(PT.mode==='udrag')ugDragMove(p[0],p[1]);
 PT.lx=p[0];PT.ly=p[1]}
function onUp(ev,cancel){if(!PTRS.has(ev.pointerId))return;PTRS.delete(ev.pointerId);auUnlock();
 if(PT.mode==='pan2'){uxPinchUp(ev.pointerId);return}
 if(PT.mode==='skypinch'){if(!PTRS.size){PT.mode='';PT.id=null}else PT.mode='none';return}
 if(ev.pointerId!==PT.id)return;const p=evPos(ev),m=PT.mode;PT.mode='';PT.id=null;if(cancel){UI.press=null;return}
 if(m==='btn'){const P=UI.press;UI.press=null;if(P&&P.inside&&!P.long)doAct(P.act,P.arg,false)}
 else if(m==='pend'){if(MODE==='game'&&!SCR)tapWorld(p[0],p[1])}
 else if(m==='wpend'){if(typeof wvTap==='function')wvTap(p[0],p[1])}
 else if(m==='rc'){if(MODE==='game'&&!SCR)rightClick(p[0],p[1])}
 else if(m==='box')boxSelect(PT.sx,PT.sy,p[0],p[1],PT.add);
 else if(m==='wdrag')hDragEnd(p[0],p[1]);
 else if(m==='udrag')ugDragEnd(p[0],p[1]);
 else if(m==='pan'){if(performance.now()-PT.lt<90){CAM.vx=clamp(PT.vx,-500,500);CAM.vy=clamp(PT.vy,-500,500)}}}
function onWheel(ev){ev.preventDefault();const p=evPos(ev);
 if(MODE==='game'&&SCR==='sky'){skySetZ(skyZoom()*(ev.deltaY<0?1.1:1/1.1));return}
 if(MODE==='view'&&typeof wvWheel==='function'&&wvWheel(ev,p))return;
 if(inMenu()){if(UI.smax>0)UI.sy=clamp((UI.sy||0)+ev.deltaY*.4,0,UI.smax);return}
 if(MODE!=='game'||!G)return;const z=ZM.z;
 if(ev.ctrlKey){uxWheelPinch(ev.deltaY,p[0],p[1]);return}if(Math.abs(ev.deltaY)>=40&&!ev.deltaX){UI.wAcc=(UI.wAcc||0)+ev.deltaY;if(Math.abs(UI.wAcc)>=40){zoomStep(UI.wAcc<0?1:-1,p[0],p[1]);UI.wAcc=0}return}
 CAM.x+=ev.deltaX*.5/z;CAM.y+=ev.deltaY*.5/z;clampCam()}
function inputTick(dt){const now=performance.now();
 if(PT.mode==='pend'&&!PT.moved&&now-PT.t0>320&&!(typeof ugDragOK==='function'&&ugDragOK())){PT.mode='box';sfx('ui')}
 const P=UI.press;if(P&&P.lp&&!P.long&&P.inside&&now-P.t0>480){P.long=true;doAct(P.act,P.arg,true)}
 const z=ZM.z;if(PT.mode!=='pan'&&PT.mode!=='pan2'&&(CAM.vx||CAM.vy)){CAM.x+=CAM.vx*dt/z;CAM.y+=CAM.vy*dt/z;const k=Math.pow(.02,dt);CAM.vx*=k;CAM.vy*=k;if(Math.abs(CAM.vx)<3&&Math.abs(CAM.vy)<3)CAM.vx=CAM.vy=0;clampCam()}
 // the arrows and the pan keys (W A S D unless rebound, 09f_keys) pan the battle camera (both sides, the underhive too) and the SKY view
 if(MODE==='game'&&(!SCR||SCR==='sky')){const v=kbPanVec();if(v[0]||v[1]){if(SCR==='sky')skyPan(-v[0]*160*dt,-v[1]*160*dt);else{const sp=180*dt/z;CAM.x+=v[0]*sp;CAM.y+=v[1]*sp;clampCam()}}}
 padTick(dt);uxTick(dt)}
const KEYS={};
// battle keys live in 09f_keys (KBDEF, rebindable in OPTIONS > KEYBINDS). BKEYS (brood) and HKEYS (VERTX, 07b) stay as
// legacy maps (key code -> action[:arg]): a key a module adds there still works when it is free and its action has no binding
const BKEYS={};
const KBMETA={MetaLeft:1,MetaRight:1,OSLeft:1,OSRight:1};
function onKey(ev){if(DLG.open)return;const c=ev.code;
 if(ev.type==='keyup'){KEYS[c]=0;delete KBS.claim[c];if(KBMETA[c])kbClearKeys();return}
 // CMD / CTRL shortcuts belong to the browser and the system (and macOS sends no keyup for keys let go while CMD is held)
 if(ev.metaKey||ev.ctrlKey)return;
 KEYS[c]=1;KBS.kb=1;auUnlock();
 // a question (YES / NO): ENTER says yes, ESC no; other keys wait
 if(UI.conf){if(c==='Enter'||c==='NumpadEnter'){doAct('cyes');ev.preventDefault()}else if(c==='Escape'){doAct('cno');ev.preventDefault()}return}
 if(SCR==='keys'&&kbKey(ev))return;
 if(SCR==='ulog'&&ulKey(c)){ev.preventDefault();return}
 if(SCR==='help'&&helpKey(c)){ev.preventDefault();return}
 // the SKY view (07s_space): the sky key goes back, the zoom keys zoom it, the pan keys pan it (inputTick)
 if(MODE==='game'&&SCR==='sky'){if(c===KB.k.sky){doAct('skyback');ev.preventDefault();return}const zk=kbZoomKey(c);
  if(zk){ev.preventDefault();if(zk==='zreset')skySetZ(1);else doAct('skyz',zk==='zin'?1:-1);return}if(kbPanKey(c)){ev.preventDefault();return}}
 if((MODE==='view'||MODE==='title')&&typeof wvKey==='function'&&wvKey(c)){ev.preventDefault();return}// the world view and intel (07w_view)
 if(MODE==='title'&&cmpKey(c)){ev.preventDefault();return}
 if(MODE==='game'&&!SCR){
  if(c==='Escape'){if(UI.place||UI.menu||UI.rally||UI.strike){doAct('bx');return}if(SEL.length){doAct('clear');return}doAct('menu');return}
  // in the build menu 1-9 pick the building on that button, left to right (not the game speed)
  if(UI.menu==='build'&&!UI.place&&/^(Digit|Numpad)[1-9]$/.test(c)){ev.preventDefault();const l=[];for(let i=0;i<nB;i++){const b=BTN[i];if(b.act==='bpick'&&!(b.fl&256))l.push(b)}
   const b=l[+c.slice(-1)-1];if(b)doAct(b.act,b.arg);return}
  const o=kbFind(c);if(o){ev.preventDefault();if(!ev.repeat||o.rep)kbRun(o,c);return}
  const a=(G.pt?HKEYS:BKEYS)[c];if(!a||KBKNOWN[a.split(':')[0]]||kbUsed(c,kbSide()))return;ev.preventDefault();if(ev.repeat)return;KBS.last=c;KBS.claim[c]=1;const p=a.split(':');doAct(p[0],p[1])}
 else if(c==='Escape'||c==='Space'||c==='Enter'){if(MODE==='game'&&SCR){doAct(SCR==='pause'?'resume':'back');ev.preventDefault()}}}
// ---------- tutorial ----------
// Two opt-in guides (NEW GAME > TUTORIAL ON, the first battle of a universe): TUT for the brood, VTUT for VERTX, picked by
// the side the player commands. A step: t = text (string or function), p = the text while a controller is used (optional),
// hl = the button(s) to highlight: 'act' (any arg) or 'act:arg', an array of them in order of preference (the first that is
// on screen gets the controller focus), or a function returning that. done() completes the step on the real action, enter()
// runs when the step starts, ok:1 = the last step, closed with GOT IT. While a guide runs the enemy waits: the brood guide
// holds the VERTX countdown, the VERTX guide holds the hive AI (for at most TUTHOLD s of battle time).
// G fields (saved): tut (step, -1 = off), tutB {e:first entity id after the step began, sc:strike cooldown seen},
// tutMoved / tutTog (a move order / a group add or remove since the step began), tutI (VERTX guide started), tutX (hold over).
const TUT=[
 {t:'WELCOME, MY QUEEN. TAP EGG TO LAY AN EGG. EGGS COST 10 BIOMASS.',p:'WELCOME, MY QUEEN. PRESS A ON EGG (OR X) TO LAY AN EGG. EGGS COST 10 BIOMASS.',hl:'egg',done:()=>(G.tutEggs||0)>=1},
 {t:'THE EGG HATCHES INTO A LARVA. TAP LARVA, THEN TAP DRONE TO MORPH A WORKER.',hl:['morph:drone','larva'],done:()=>countType('drone',0)+ENTS.filter(e=>!e.dead&&e.type==='cocoon'&&e.into==='drone').length>=4},
 {t:'DRONES GATHER GLOWING BIOMASS ON THEIR OWN. LAY MORE EGGS AND MORPH 4 SKITTERS (SKITR).',hl:['morph:skitter','egg'],done:()=>countType('skitter',0)+ENTS.filter(e=>!e.dead&&e.type==='cocoon'&&e.into==='skitter').length>=4},
 {t:'TAP ARMY TO SELECT YOUR FIGHTERS, THEN TAP THE GROUND TO SEND THEM. TAP AN ENEMY TO ATTACK IT.',p:'PRESS Y (ARMY) TO SELECT YOUR FIGHTERS, THEN AIM THE CROSSHAIR WITH THE LEFT STICK AND PRESS A TO SEND THEM.',hl:'army',done:()=>!!G.tutMoved},
 {t:'GROUPS: TAP A UNIT TO PICK ONLY IT. HOLD A UNIT FOR A MOMENT, THEN LET GO, TO ADD IT TO THE GROUP OR TAKE IT OUT. HOLD AND DRAG TO GRAB A BOX. TRY HOLDING ONE NOW.',
  p:'GROUPS: AIM AT A UNIT, HOLD LT AND PRESS A TO ADD IT TO THE GROUP OR TAKE IT OUT. TRY IT NOW.',done:()=>!!G.tutTog},
 {t:'GROW THE HIVE: MORE DRONES, A BROOD SAC FOR SUPPLY (DRONE > BUILD > SAC) AND A GENE POOL TO EVOLVE. VERTX ARRIVES WHEN THE TIMER RUNS OUT. DEFEND THE HEART AND THE QUEEN.',ok:1,hl:'tutok',done:()=>false}];
const TUTHOLD=600;
function tutRaid(sel){for(const e of sel?SEL:ENTS)if(!e.dead&&e.t===1&&e.type==='raider'&&!e.sp)return e;return null}
// a raider anywhere: on the ground, in a dropship or in the manifest
function tutRaidAny(){if(tutRaid())return true;if(G.h.man.indexOf('raider')>=0)return true;for(const e of ENTS)if(!e.dead&&e.type==='dropship'&&e.t===1&&e.cargo&&e.cargo.indexOf('raider')>=0)return true;return false}
function tutArmySel(){return SEL.some(e=>!e.dead&&isArmy(e))}
function tutShipNo(){return SCR!=='ship'}
const VTUT=[
 {t:'WELCOME, COMMANDER. THE HIVE WAITS WHILE THIS GUIDE RUNS. YOUR FIRST SQUAD IS LANDING. TAP SHIP TO OPEN THE MOTHERSHIP.',
  p:'WELCOME, COMMANDER. THE HIVE WAITS WHILE THIS GUIDE RUNS. YOUR FIRST SQUAD IS LANDING. PRESS A ON SHIP (OR R3) TO OPEN THE MOTHERSHIP.',hl:'ship:0',done:()=>SCR==='ship'},
 {t:()=>tutShipNo()?'TAP SHIP TO OPEN THE MOTHERSHIP.':(UI.shipTab||'drop')!=='drop'?'TAP THE DROP TAB.':'BUY TROOPS: TAP RAIDER (A FAST SCOUT) AND MARINE. THEY FILL THE MANIFEST, 6 SEATS. HOLD A TROOP TO READ WHAT IT DOES.',
  p:()=>tutShipNo()?'PRESS A ON SHIP (OR R3) TO OPEN THE MOTHERSHIP.':(UI.shipTab||'drop')!=='drop'?'PRESS A ON THE DROP TAB.':'BUY TROOPS: PRESS A ON RAIDER (A FAST SCOUT), THEN ON MARINE. THEY FILL THE MANIFEST, 6 SEATS.',
  hl:()=>tutShipNo()?'ship:0':(UI.shipTab||'drop')!=='drop'?'stab:drop':G.h.man.indexOf('raider')<0?'hbuy:raider':'hbuy:marine',done:()=>G.h.man.indexOf('raider')>=0&&G.h.man.length>=2},
 {enter:()=>{G.tutB.e=EID},
  t:()=>UI.strike===4?'TAP THE MAP WHERE THE DROPSHIP SHOULD LAND (NOT NEAR THE HIVE HEART), THEN TAP LAND.':tutShipNo()?'TAP SHIP, THEN LAUNCH YOUR TROOPS.':!G.h.man.length?'THE MANIFEST IS EMPTY: BUY A TROOP.'
   :'LAUNCH FLIES THEM TO YOUR LANDING ZONE (OR RALLY POINT, OR COMMAND POST). PICK SPOT: YOU TAP WHERE THEY LAND. UP TO 3 DROPSHIPS FLY AT ONCE.',
  hl:()=>UI.strike===4?'hfire':tutShipNo()?'ship:0':!G.h.man.length?'hbuy:marine':['hlaunch','hpick'],done:()=>ENTS.some(e=>!e.dead&&e.t===1&&e.type==='dropship'&&e.id>=G.tutB.e)},
 {t:()=>!tutShipNo()?'THE DROPSHIP IS ON ITS WAY. TAP BACK TO BATTLE.':!ENTS.some(e=>isArmy(e))?'YOUR FIRST SQUAD IS STILL LANDING. WAIT A MOMENT.':'TAP ARMY TO SELECT ALL YOUR FIGHTERS.',
  p:()=>!tutShipNo()?'THE DROPSHIP IS ON ITS WAY. PRESS A ON BACK TO BATTLE.':!ENTS.some(e=>isArmy(e))?'YOUR FIRST SQUAD IS STILL LANDING. WAIT A MOMENT.':'PRESS Y (OR A ON ARMY) TO SELECT ALL YOUR FIGHTERS.',
  hl:()=>!tutShipNo()?'back':'army',done:()=>tutShipNo()&&tutArmySel()},
 {enter:()=>{G.tutMoved=0},t:()=>tutArmySel()?'TAP THE GROUND TO MOVE THEM. THEY FIGHT ON THE WAY. TAP AN ENEMY TO ATTACK IT.':'TAP ARMY TO SELECT YOUR FIGHTERS.',
  p:()=>tutArmySel()?'AIM THE CROSSHAIR WITH THE LEFT STICK, PRESS A (OR RT) TO MOVE THEM THERE. THEY FIGHT ON THE WAY.':'PRESS Y TO SELECT YOUR FIGHTERS.',
  hl:()=>tutArmySel()?null:'army',done:()=>!!G.tutMoved},
 {enter:()=>{G.tutTog=0},t:'GROUPS: TAP A TROOP TO PICK ONLY IT. HOLD A TROOP FOR A MOMENT, THEN LET GO, TO ADD IT TO THE GROUP OR TAKE IT OUT. HOLD AND DRAG ON THE GROUND TO GRAB A BOX. TRY HOLDING A TROOP NOW.',
  p:'GROUPS: AIM AT A TROOP, HOLD LT AND PRESS A TO ADD IT TO THE GROUP OR TAKE IT OUT. TRY IT NOW.',done:()=>!!G.tutTog},
 {t:()=>UI.strike===3?'THE RING MUST SIT 30 OR MORE FROM THE CREEP. TAP THE MAP TO MOVE IT, THEN TAP PURGE.':!SEL.some(vxArmed)?'ROOTMAT EATS METAL: BURN THE GROUND CLEAN BEFORE YOU BUILD. TAP ARMY, THEN PURGE.'
   :'ROOTMAT EATS METAL: BURN THE GROUND CLEAN BEFORE YOU BUILD. TAP PURGE TO PLANT THE CHARGES.',
  p:()=>UI.strike===3?'THE RING MUST SIT 30 OR MORE FROM THE CREEP. TO MOVE IT: STICK, THEN A ON THE MAP. THEN A ON PURGE.':null,
  hl:()=>UI.strike===3?'hfire':!SEL.some(vxArmed)?'army':'vclear',done:()=>G.h.zones.length>0},
 {t:()=>{const Z=G.h.zones;if(!Z.length)return'THE ZONE FIZZLED OUT. SELECT TROOPS AND TAP PURGE AGAIN.';let z=Z[0];for(const q of Z)if(q.p>z.p)z=q;
   return z.s===3?'THE CREEP REACHED THE ZONE. TAP PURGE AGAIN FARTHER FROM IT.':z.s===2?'BROOD INSIDE THE ZONE! KILL THEM: THE PURGE WAITS WHILE THEY ARE THERE.'
    :z.s===1?'HOLD THE ZONE: KEEP YOUR TROOPS INSIDE UNTIL THE PURGE BURNS IT CLEAN (ABOUT 25 S, FASTER WITH MORE TROOPS).':'MOVE 2 OR MORE ARMED TROOPS INTO THE RING TO START THE PURGE.'},
  hl:()=>{const Z=G.h.zones;return!Z.length||Z.every(z=>z.s===3)?(SEL.some(vxArmed)?'vclear':'army'):null},done:()=>G.h.zones.some(z=>z.p>=1)},
 {t:()=>UI.place==='hq'?'THE CURSOR JUMPED TO YOUR CLEARED GROUND. TAP ANOTHER SPOT THERE IF YOU LIKE, THEN PLACE.':G.h.cr<HBLD.hq.cost?'CLEARED! A COMMAND POST COSTS 300 CREDITS. THEY COME IN EVERY SECOND: WAIT A MOMENT.'
   :UI.menu==='build'?'TAP CP: THE COMMAND POST.':'CLEARED! NOW A COMMAND POST: IT EARNS CREDITS AND YOU BUILD AROUND IT. '+(SEL.length&&!SEL.some(e=>!e.dead&&e.type==='engineer')?'TAP ENGNR, THEN BUILD.':'TAP BUILD.'),
  hl:()=>UI.place==='hq'?'bok':UI.place?'bx':UI.menu==='build'?'bpick:hq':SEL.length&&!SEL.some(e=>!e.dead&&e.type==='engineer')?'hsel:eng':'build',
  done:()=>ENTS.some(e=>!e.dead&&e.t===1&&e.type==='hq')},
 {enter:()=>{G.tutMoved=0;const r=tutRaid();if(r)ping(r.x,r.y)},
  t:()=>{const r=tutRaid(),s=tutRaid(1);return s?'NOW TAP FAR AWAY IN THE DARK FOG. GROUND YOUR RAIDER SEES STAYS LIT FOR 20 S. FIND THE HIVE.':r?'THE ENGINEERS BUILD THE POST (30 S). MEANWHILE, SCOUT: TAP YOUR RAIDER, THE FAST ONE, TO SELECT IT.'
   :tutRaidAny()?'YOUR RAIDER IS ON ITS WAY DOWN. WAIT FOR IT.':'SCOUT: BUY A RAIDER ON THE SHIP AND LAND IT.'},
  p:()=>tutRaid(1)?'AIM FAR AWAY IN THE DARK FOG AND PRESS A. GROUND YOUR RAIDER SEES STAYS LIT FOR 20 S. FIND THE HIVE.':tutRaid()?'SCOUT: AIM AT YOUR RAIDER, THE FAST ONE, AND PRESS A TO SELECT IT (AT THE MAP EDGE: Y FOR THE WHOLE ARMY).':null,
  hl:()=>tutRaidAny()?null:'ship:0',done:()=>!!G.tutMoved&&(!!tutRaid(1)||!tutRaidAny())},
 {str:1,enter:()=>{G.tutB.sc=G.h.cd.strike},
  t:()=>UI.strike===1?UI.sok?'AIM: TAP THE MAP WHERE IT SHOULD HIT, THEN FIRE. BEST ON BROOD YOU HAVE FOUND.':'TOO FAR AWAY. TAP THE MAP CLOSE TO YOUR OWN TROOPS OR BUILDINGS.':G.h.cr<HORB.strike.cost&&G.h.cd.strike<=0?'AN ORBITAL STRIKE COSTS 80 CREDITS. WAIT FOR THEM.'
   :'ORBITAL STRIKE (80 CREDITS): TAP STRIKE. IT BLASTS A CIRCLE FROM ORBIT. IN A BATTLE THIS NEEDS SHIP LEVEL III.',
  p:()=>UI.strike===1?UI.sok?'AIM WITH THE LEFT STICK, THEN PRESS A ON FIRE. BEST ON BROOD YOU HAVE FOUND.':'TOO FAR AWAY. AIM CLOSE TO YOUR OWN TROOPS OR BUILDINGS.':null,
  hl:()=>UI.strike===1?UI.sok?'hfire':null:UI.place||UI.strike||UI.rally?'bx':'horb:strike',
  done:()=>{const c=G.h.cd.strike,f=c>(G.tutB.sc||0)+1;G.tutB.sc=c;return f}},
 {t:'WELL DONE! TURRETS, FENCES AND GATES GO UP INSIDE THE COMMAND POST RING. TO WIN, KILL THE HIVE HEART AND THE QUEEN: SHE HATCHES AGAIN AT A LIVING HEART. LOSE THE MOTHERSHIP AND YOU LOSE. TAP GOT IT AND THE HIVE WAKES UP.',
  p:'WELL DONE! TURRETS, FENCES AND GATES GO UP INSIDE THE COMMAND POST RING. TO WIN, KILL THE HIVE HEART AND THE QUEEN. LOSE THE MOTHERSHIP AND YOU LOSE. PRESS A ON GOT IT AND THE HIVE WAKES UP.',ok:1,hl:'tutok',done:()=>false}];
function tutList(){return G&&G.pt?VTUT:TUT}
// the VERTX guide stands at its orbital strike lesson (which needs no ship level, 07 vxOrbLv)
function tutStrike(){return!!(G&&G.pt===1&&G.tut>=0&&VTUT[G.tut]&&VTUT[G.tut].str)}
function tutCur(){return G&&G.tut>=0?tutList()[G.tut]||null:null}
// a guide for this battle? o.tut, or (VERTX) the first battle of a universe made with the tutorial on
function tutWant(o,side){if(o&&o.tut)return true;try{const u=CMP.u;return!!(side&&CMP.next&&u&&u.tut&&u.bn===1)}catch(e){return false}}
// the VERTX guide holds the hive AI until it ends (newMatch / aiTurn); the brood guide holds G.vxT instead
function tutHoldAI(){return!!(G&&G.pt===1&&G.tut>=0&&!G.pre&&!G.tutX)}
function tutEnd(){const v=G.pt===1&&G.tut>=0&&!G.tutX;G.tut=-1;G.vxHold=0;TUTH.pk='';if(PAD.fk===TUTH.pf)PAD.fk='';if(v)toast('THE HIVE WAKES UP - GOOD LUCK, COMMANDER',UIC.wa)}
function tutTick(){if(!G||G.tut<0||G.pre)return;const L0=tutList();
 if(G.pt&&!G.tutI){G.tutI=1;G.tutB=G.tutB||{};G.h.brief=4;const s0=L0[G.tut];if(s0&&s0.enter)s0.enter()}// the VERTX guide starts after the head-start scan
 if(!G.tutB)G.tutB={};
 if(G.pt&&!G.tutX&&G.stats.time>=TUTHOLD){G.tutX=1;toast('THE HIVE STIRS: IT WILL NOT WAIT ANY LONGER',UIC.wa)}
 const s=L0[G.tut];if(!s){tutEnd();return}if(s.done()){G.tut++;const n=L0[G.tut];if(n){if(n.enter)n.enter();sfx('save')}else tutEnd()}}
// the highlighted buttons of the current step, worked out once per frame (button() asks for every button it draws)
const TUTH={n:-1,g:null,l:[],pk:'',pf:'',box:null};
function tutHLC(){TUTH.n=NOW;TUTH.g=G;const s=tutCur();let h=s?s.hl:null;if(typeof h==='function')h=h();TUTH.l=h?(Array.isArray(h)?h:[h]):[]}
function tutHL(act,arg){if(TUTH.n!==NOW||TUTH.g!==G)tutHLC();const l=TUTH.l;for(let i=0;i<l.length;i++){const h=l[i];if(h===act||h===act+':'+arg)return true}return false}
// with a controller a step without its own pad text says PRESS A ON where the touch text says TAP (cached per text)
const PADT=new Map();
function padify(s){let r=PADT.get(s);if(r===undefined){r=s.replace(/TAP THE MAP/g,'AIM WITH THE LEFT STICK, PRESS A').replace(/TAP ANOTHER SPOT/g,'AIM AT ANOTHER SPOT, PRESS A').replace(/\bTAP\b/g,'PRESS A ON');PADT.set(s,r)}return r}
function tutText(s){let t=UI.pad&&s.p?s.p:s.t;if(typeof t==='function')t=t();if(!t&&s.p){t=s.t;if(typeof t==='function')t=t()}t=t||'';return UI.pad?padify(t):t}
// controller: the focus ring jumps to the highlighted button when the step (or what it points at) changes
function tutPad(){if(!UI.pad)return;if(TUTH.n!==NOW||TUTH.g!==G)tutHLC();let k='',fb=null;
 for(const h of TUTH.l){const i=h.indexOf(':'),a=i<0?h:h.slice(0,i),g=i<0?null:h.slice(i+1);for(let j=0;j<nB;j++){const b=BTN[j];if(!(b.fl&256)&&b.act===a&&(g===null||''+b.arg===g)){k=b.act+'|'+b.arg;fb=b;break}}if(k)break}
 if(k===TUTH.pk)return;TUTH.pk=k;if(k)PAD.fk=k;else if(TUTH.pf&&PAD.fk===TUTH.pf)PAD.fk='';TUTH.pf=k;
 // a scrolled screen (the SHIP): bring the button into view, below the guide box when they share a column
 if(fb&&SCR&&UI.smax>0){const q=TUTH.box,top=q&&fb.x<q[0]+q[2]&&fb.x+fb.w>q[0]?q[1]+q[3]+4:L.top+10;
  if(fb.y<top)UI.sy=clamp((UI.sy||0)-(top-fb.y),0,UI.smax);else if(fb.y+fb.h>H-SAFE.b-6)UI.sy=clamp((UI.sy||0)+(fb.y+fb.h-H+SAFE.b+6),0,UI.smax)}}
// the guide box: a panel with GUIDE n/m, SKIP (GOT IT on the last step) and the text; taps on it do not reach the map
function tutBox(x,y,w,s,top){const L0=tutList(),lines=wrap(tutText(s),w-12),hb=L.btnH-2,h=lines.length*7+hb+9;if(!top)y-=h;
 button(x,y,w,h,'','none',0,256);panel(x,y,w,h,'#140a1f',G.pt?UIC.cy:UIC.ac2);const gt='GUIDE '+(G.tut+1)+'/'+L0.length;txt(gt,x+6,y+3+((hb-5)>>1),G.pt?UIC.cy:UIC.ac);
 const bw=48,kk=kbTutKey(),ks=kk?'KEY '+kk:'';if(ks&&x+tw(gt)+12+tw(ks)<x+w-bw-8)txt(ks,x+tw(gt)+12,y+3+((hb-5)>>1),UIC.wa);// the keyboard key of the button it points at (09f_keys)
 button(x+w-bw-3,y+3,bw,hb,s.ok?'GOT IT':'SKIP',s.ok?'tutok':'tutskip',0,s.ok?32:0);
 for(let i=0;i<lines.length;i++)txt(lines[i],x+6,y+hb+7+i*7,UIC.tx);return h}
// (a menu over the battle resets the controller focus key, so the guide focuses its button again when it closes)
function drawTutorial(){if(!G||G.tut<0||G.pre)return;if(SCR){if(SCR!=='ship')TUTH.pk='';return}tutTick();const s=tutCur();if(!s)return;const lx=L.land?SAFE.l:0;
 tutBox(4+lx,(L.land?H-SAFE.b-12:L.panelY)-4,L.viewR-8-lx,s,0);tutPad()}
// on the SHIP screen the guide sits at the top of its left column (over the space view), fixed while the screen scrolls
function tutShip(){if(!G||G.tut<0||G.pre||!G.pt||UI.hInfoU)return;tutTick();const s=tutCur();if(!s||SCR!=='ship')return;let bk=null;for(let i=0;i<nB;i++)if(BTN[i].act==='back'){bk=BTN[i];break}if(!bk)return;
 const by=BOY,mt=UI.mTrack;ctx.save();uiBase();BOY=0;UI.mTrack=0;try{const h=tutBox(bk.x,L.top+3,bk.w,s,1);TUTH.box=[bk.x,L.top+3,bk.w,h]}finally{ctx.restore();BOY=by;UI.mTrack=mt}tutPad()}
// ---------- HUD ----------
// menu, tactical pause and speed buttons at the top right; returns the x where other buttons can go
function hudRight(y,bh){const rx=W-SAFE.r-2,tp=G.tp,bl=tp&&((NOW*2)|0)%2;button(rx-bh,y,bh,bh,'','menu',0,512);button(rx-bh*2-3,y,bh,bh,'','tpause',0,tp?(1024|(bl?4:0)):2048);
 button(rx-bh*3-6,y,bh,bh,G.spd+'X','speed',0,G.spd>1?4:0);return rx-bh*3-9}
function drawZoomBtns(){const b=L.zb,x=L.zx;let y=L.zy;const kd=Math.max(1,Math.round(ZM.R)),one=ZM.k===kd,zr=zoomRange();
 button(x,y,b,b,'+','zin',0,ZM.k>=zr[1]?1:0);y+=b+3;button(x,y,b,b,'-','zout',0,ZM.k<=zr[0]?1:0);y+=b+3;button(x,y,b,b,one?'1X':(Math.round(ZM.k/kd*10)/10)+'X','zreset',0,one?0:4);
 if(ZM.hd&&!HDT.done&&((NOW*3)|0)%2)txt('HD',x+(b>>1),y+b+3,UIC.dim,1,1)}
function drawHUD(){if(G.mode==='human'){hHUD();typeof ugHUD==='function'&&ugHUD();return}const y=L.top,bh=L.btnH;
 hudBar();
 const x0=3+SAFE.l,ty=y+3;let x=x0;
 uiIcon('i_bio',x,ty-1);x+=9;const bs=''+Math.floor(G.bio);txt(bs,x,ty,'#7cff4f');x+=tw(bs)+5;
 uiIcon('i_dna',x,ty-2);x+=8;const ds=''+Math.floor(G.dna);txt(ds,x,ty,'#ff8fd0');x+=tw(ds)+5;
 uiIcon('i_sup',x,ty-1);x+=7;const cap=supCap(),us=G.sup,ss=us+'/'+cap;txt(ss,x,ty,us>=cap?(((NOW*3)|0)%2?UIC.dn:UIC.wa):'#e8d7a8');
 const rx=hudRight(y,bh);
 // line 2: the head-start countdown until VERTX arrives, then the match clock + the mothership hp bar (and the SKY button, 07s)
 if(!G.vxOn){const ws='VERTX IN '+fmtT(Math.max(0,G.vxT)),warn=G.vxT<=60&&!G.vxHold;txt(ws,x0,ty+8,warn?(((NOW*3)|0)%2?UIC.dn:UIC.wa):UIC.wa)}
 else{const cs2=fmtT(G.stats.time);txt(cs2,x0,ty+8,UIC.dim);const mx=x0+tw(cs2)+5,sx=spSkyBtn(rx,y,bh);spHudBar(mx,ty+8,Math.min(56,sx-mx-4))}
 // queen bar
 const q=G.queen;
 if(!q||q.dead){const qy=L.hudB+3,qx=3+SAFE.l;panel(qx,qy,52,13,'rgba(12,6,20,.82)',UIC.dn);txt(G.qT>0?'QUEEN '+Math.ceil(G.qT)+'S':'NO QUEEN',qx+3,qy+4,((NOW*2)|0)%2?UIC.dn:UIC.wa);UI.hudTx=brHUD(qx,qy+16)}
 else{const qy=L.hudB+3,qx=3+SAFE.l;panel(qx,qy,52,13,'rgba(12,6,20,.82)',UIC.bd);uiIcon('i_crest',qx+2,qy+1);txt('LV'+G.lv,qx+10,qy+2,UIC.wa);
  const hp=q.hp/q.mhp;uiBar(qx+2,qy+8,48,2,Math.ceil(48*hp)/48,hp>.5?'#ff5fae':hp>.25?'#ffc23d':(((NOW*4)|0)%2?'#ff3b4a':'#fff'),'#2a0a1a',6);
  const xn=G.lv<QMAX?(G.xp-QXP[G.lv-1])/(QXP[G.lv]-QXP[G.lv-1]):1;uiBar(qx+2,qy+11,48,1,Math.ceil(48*clamp(xn,0,1))/48,'#ffe14d','#2a2208',0);
  txt(G.lv<QMAX?Math.floor(clamp(xn,0,1)*100)+'%':'MAX',qx+50,qy+2,UIC.dim,1,2);button(qx,qy,52,13,'','queen',0,256);
  const fy=brHUD(qx,qy+16);UI.hudTx=fy+(G.frz>0?7:0);if(G.frz>0)txt('FRENZY '+Math.ceil(G.frz),qx,fy,UIC.dn)}
 drawMinimap();drawZoomBtns();typeof ugHUD==='function'&&ugHUD()}
function hudBar(){uiHudBar()}
let miniCv=null;
function drawMinimap(){const x=L.x0m=L.mx,y=L.my,w=L.mw,h=L.mh,M=L.ms;if(typeof ugMiniDraw==='function'&&ugMiniDraw(x,y,w,h,M))return;if(!miniCv||miniCv.width!==w||miniCv.height!==h){miniCv=mkCv(w,h);const m=cx2d(miniCv);m.imageSmoothingEnabled=true;m.drawImage(terrCv,0,0,WW,WH,0,0,w,h);terMini(m,w,h)}
 ctx.fillStyle=UIC.sh;ctx.fillRect(x,y,w,h);ctx.globalAlpha=.85;ctx.drawImage(miniCv,x,y);ctx.drawImage(creepCv,0,0,WW,WH,x,y,w,h);ctx.globalAlpha=1;
 for(const n of G.fungus)if(n.amt>5){ctx.fillStyle='#2fa83f';ctx.fillRect(x+(n.x/M|0),y+(n.y/M|0),1,1)}
 if(G.vxOn)vxMini(x,y,M);
 const pt=G.pt||0,bl=((NOW*4)|0)%2;
 const fv=fogView();if(fv>=0)fogMiniGhosts(x,y,M);
 for(const e of ENTS){if(e.dead||e.hid||e.gone||e.sp||(fv>=0&&e.t!==fv&&!fogVisE(fv,e)))continue;const px=x+(e.x/M|0),py=y+(e.y/M|0);if(px<x||py<y||px>=x+w||py>=y+h)continue;
  if(e.t===pt){ctx.fillStyle=e.type==='queen'||e.type==='hq'?'#ffe14d':e.d.bld?(pt?'#4fe3ff':'#ff5fae'):e.sel?'#ffffff':'#7cff4f';const s=e.d.bld||e.type==='queen'||e.type==='mech'?2:1;ctx.fillRect(px,py,s,s)}
  else{ctx.fillStyle=(bl&&(e.d.bld||e.type==='queen'))?'#ffffff':'#ff3b4a';const s=e.d.bld||e.type==='mech'||e.type==='dropship'||e.type==='queen'?2:1;ctx.fillRect(px,py,s,s)}}
 fogMini(x,y,w,h);
 for(const p of PING)if(p.t>0){ctx.fillStyle=((NOW*6)|0)%2?'#ffe14d':'#ff3b4a';circDraw(x+p.x/M,y+p.y/M,2+(3-p.t)*1.5,1)}
 const z=ZM.z,rx=Math.round(CAM.x/M),ry=Math.round((CAM.y+L.viewT/z)/M),rw=Math.round(L.viewR/z/M),rh=Math.round((L.viewB-L.viewT)/z/M);
 ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();rectO(x+rx,y+ry,Math.max(2,rw),Math.max(2,rh),'rgba(255,255,255,.7)');ctx.restore();uiMiniFrame(x,y,w,h)}
function selSummary(){if(UI.selT>0)return UI.selStr;UI.selT=.4;const c={};let n=0;for(const e of SEL)if(!e.dead){const k=nameOf(e);c[k]=(c[k]||0)+1;n++}
 if(n===1){const e=SEL.find(o=>!o.dead);let s=nameOf(e)+' '+Math.ceil(e.hp)+'/'+Math.round(e.mhp);const bi=brSelInfo(e)||(typeof watchSelInfo==='function'&&watchSelInfo(e));if(bi)return UI.selStr=bi;
  if(e.type==='cocoon')s='COCOON: '+DEF[e.into].nm+' IN '+Math.ceil(e.tm)+'S';else if(e.type==='egg')s='EGG: HATCHES IN '+Math.ceil(e.tm)+'S';
  else if(e.d.bld&&e.prog<1)s=e.d.nm+' BUILDING '+Math.floor(e.prog*100)+'%';else if(e.type==='drone')s+=e.st==='build'?' - BUILDING':e.carry?' - CARRYING':e.st==='gather'?' - GATHERING':' - IDLE';
  else if(e.type==='queen')s+=' - XP '+Math.floor(G.xp);return UI.selStr=s}
 const bs=typeof brSelSum==='function'?brSelSum(n):'';if(bs)return UI.selStr=bs;
 UI.selStr=Object.keys(c).map(k=>k+' X'+c[k]).join('  ');if(tw(UI.selStr)>infoW())UI.selStr=n+' SELECTED';return UI.selStr}
// the info line text, with a small health bar in front of it when hr (0-1) is given
function infoTxt(s,cx,y,c,hr){const hs=UI.hintS;if(hs&&hs[0]===s){UI.hintS=null;const x=Math.round(cx-hs[1]/2);ctx.save();ctx.beginPath();ctx.rect(x,y-2,hs[1],10);ctx.clip();txt(s,x-Math.round(hs[2]),y,c,1,0);ctx.restore();return}
 if(!(hr>=0)||!s){txt(s,cx,y,c,1,1);return}const bw=20,x=Math.round(cx-(tw(s)+bw+4)/2),f=clamp(hr,0,1);
 ctx.fillStyle='#000';ctx.fillRect(x-1,y,bw+2,5);uiBar(x,y+1,bw,3,Math.max(1,Math.round(bw*f))/bw,f>.6?'#7cff4f':f>.3?'#ffe14d':'#ff3b4a','#3a2347',4);
 txt(s,x+bw+4,y,c,1,0)}
function infoW(){return(L.land?L.viewR-SAFE.l:W)-8}
const HINTS=['GUT PITS GROW ANYWHERE: EXPAND TO FAR FUNGUS.','SPREAD THE CREEP TO SEE FARTHER: THE HIVE SEES ALL OVER IT.','DRAG TO PAN. HOLD + DRAG TO BOX-SELECT.','HOLD A UNIT TO ADD IT TO OR DROP IT FROM A GROUP.','DOUBLE-TAP A UNIT TO SELECT ITS WHOLE CASTE.','HOLD A CASTE BUTTON TO AUTO-MORPH LARVAE.','TAP THE MINIMAP TO JUMP THE CAMERA.','BUILD 2 BURROWS: ARMIES TUNNEL BETWEEN THEM.','SHOOT DOWN SCOUT PROBES TO HIDE YOUR BROOD.','VERTX TROOPS IN ACID POOLS SLOWLY MELT.','THE BROOD HEALS ON CREEP. FIGHT AT HOME.','OUTPOSTS AND COMMAND POSTS GIVE DNA. RAZE THEM.','DROPSHIPS ARE EXPOSED WHILE UNLOADING.'];
function drawPanel(){const hm=G.mode==='human';
 let info,ic=UIC.dim,hr=-1,hint=0;// hint: a rotating tip (one too wide for the bar scrolls: 1.4 s still, then 18 px/s)
 const hi=terInfo()||(hm?hInfo():null);
 if(hi){info=hi[0];ic=hi[1]}
 else if(UI.place){const d=DEF[UI.place];info=hm?'TAP CLEAR GROUND OFF THE CREEP: '+d.nm+(UI.pok?'':' (BAD SPOT)'):(d.anyw?'TAP ANY CLEAR GROUND: ':'TAP CREEP TO PLACE ')+d.nm+(UI.pok?'':' (BAD SPOT)');ic=UI.pok?UIC.ac:UIC.wa}
 else if(UI.strike){info='TAP THE GROUND TO AIM THE ORBITAL STRIKE';ic=UIC.cy}
 else if(UI.rally){info='TAP THE GROUND TO SET A RALLY POINT';ic=UIC.wa}
 else if(UI.info&&!UI.info.dead&&UI.infoT>0){const e=UI.info;hr=e.mhp>0?e.hp/e.mhp:-1;info=brSelInfo(e)||nameOf(e)+' '+Math.ceil(e.hp)+'/'+Math.round(e.mhp)+' HP'+(e.d.fly?' - FLYING':'')+(e.shield?' - SHIELDED':'');ic=e.t===0&&!hm?UIC.tx:'#ff8f9a'}
 else if(G.tp){info='TACTICAL PAUSE - ORDERS RUN WHEN YOU RESUME';ic=UIC.cy}
 else if(SEL.length){info=selSummary();ic=UIC.tx;hr=selHp()}
 else if(OPT.tips){UI.hintT-=1/60;const HS=hm?HHINTS:HINTS;if(UI.hintT<=0){UI.hintT=7;UI.hintI=(UI.hintI+1)%HS.length}info=HS[UI.hintI%HS.length];if(info.indexOf('$')>=0){kbHintSync();info=HS[UI.hintI%HS.length]}hint=1}else info='';
 const iw=infoW()-(hr>=0?24:0);if(tw(info)>iw){if(hint)UI.hintS=[info,iw,clamp((5.6-UI.hintT)*18,0,tw(info)-iw)];else info=info.slice(0,Math.floor(iw/4))}
 const lists=hm?hPanelLists():aPanelLists();if(!hm)brPanelExtra(lists,selKind());terPanel(lists,hm);if(typeof watchPanel==='function')watchPanel(lists,hm);if(typeof bldPanel==='function')bldPanel(lists,selKind());typeof elPanel==='function'&&elPanel(lists,hm);typeof ugPanel==='function'&&ugPanel(lists,hm,selKind());
 const pow=panelPow(hm);
 if(L.land){const x0=L.px,bh=L.btnH,bw=L.bw,cols=L.cols,rows=L.rows;
  uiSidePanel(x0);
  if(info){const iy=H-SAFE.b-10,cx=(SAFE.l+L.viewR)>>1;uiPill(SAFE.l+2,iy-2,L.viewR-SAFE.l-4,9,null,.92);infoTxt(info,cx,iy,ic,hr)}
  const r1=lists[0].concat(pow),r2=lists[1];let s2=Math.ceil(r1.length/cols)*cols;if(s2+r2.length>rows*cols)s2=r1.length;
  const gp=s2%cols?0:L.gap|0;if(gp>2&&r2.length){ctx.fillStyle=hm?'#2f5a78':UIC.bd2;ctx.fillRect(x0+5,L.hudB+4+(s2/cols)*(bh+3)-2+(gp>>1),cols*(bw+3)-5,1)}
  const slot=(i,t)=>{const c=i%cols,r=(i/cols)|0,x=x0+4+c*(bw+3),y=L.hudB+4+r*(bh+3)+(i>=s2?gp:0);if(t)button(x,y,bw,bh,t[0],t[1],t[2],t[3],t[4],t[5],t[6])};
  r1.forEach((t,i)=>slot(i,t));r2.forEach((t,i)=>slot(s2+i,t));return}
 const y=L.panelY,bh=L.btnH;
 uiBotPanel(y);
 infoTxt(info,W>>1,y+3,ic,hr);
 const r1y=y+L.infoH,r2y=r1y+bh+3,pad=3+SAFE.l,row=(list,ry)=>{const n=list.length;if(!n)return;const g=n===2?4:2,av=W-pad*2-SAFE.r-g*(n-1),bw=Math.floor(av/n);
  // a narrow phone and a long row (7 buttons): a word like TURRET would run over the frames, so each button gets the width
  // its words need (short ones like X and CP give some up) and the rest is shared; equal widths whenever all words fit.
  // Every button keeps at least 23 px to tap when that leaves room for the words, else 20
  const nd=list.map(t=>t?Math.max(tw(''+(t[0]||'')),t[4]?tw(''+t[4]):0):0);let ws=null;
  if(nd.some(v=>v+4>bw))for(const[m,f]of[[6,23],[4,23],[6,20],[4,20]]){const q=nd.map(v=>Math.max(v+m,Math.min(f,bw))),s=q.reduce((a,b)=>a+b,0);if(s<=av){const ex=(av-s)/n;let a=0;ws=q.map(v=>{const x0=Math.round(a);a+=v+ex;return Math.round(a)-x0});break}}
  let x=pad;list.forEach((t,i)=>{const w=ws?ws[i]:bw;if(t)button(x,ry,w,bh,t[0],t[1],t[2],t[3],t[4],t[5],t[6]);x+=w+g})};
 row(lists[0],r1y);row(pow,r2y);row(lists[1],r2y+bh+3)}
// the powers that never move: they come after the first row whatever is selected, so nothing has to be dropped to use them
function panelPow(hm){if(hm)return[orbT('strike','STRIKE'),orbT('pod','POD'),orbT('medevac','MEDVAC')];
 const fl=G.lv<3;return[brEggBtn(),screamT(),['FRENZY','frenzy',0,fl||G.frzCd>0?1:0,fl?'LV3':G.frzCd>0?Math.ceil(G.frzCd)+'S':'READY',fl?UIC.wa:G.frzCd>0?UIC.dim:UIC.ac,fl?0:G.frzCd/50]]}
function aPanelLists(){const nl=countType('larva',0),r1=[['ARMY','army',0,0],['DRONE','drone',0,0],['QUEEN','queen',0,0],['LARVA','larva',0,nl?0:1,nl?'X'+nl:'',UIC.mg],['RALLY','rally',0,UI.rally||G.rally?4:0]];
 let r2;const sk=selKind();
 if(UI.place)r2=[['PLACE','bok',0,UI.pok?32:1,DEF[UI.place].cost+' BIO','#7cff4f'],['CANCEL','bx',0,16]];
 else if(UI.rally)r2=[['REMOVE','rallyclr',0,G.rally?0:1,'RALLY',UIC.dim],['CANCEL','bx',0,16]];
 else if(UI.menu==='build'){r2=BLDS.map(t=>{const d=DEF[t],lim=d.max&&countType(t,0)>=d.max;return[BLDLBL[t],'bpick',t,lim||G.bio<d.cost?1:0,lim?'MAX':''+d.cost,G.bio>=d.cost?'#7cff4f':UIC.dn]});r2.push(['X','bx',0,16])}
 else if(sk==='larva')r2=CASTES.map(c=>{const d=DEF[c],lock=G.lv<(d.lv||1),ok=!lock&&G.bio>=d.cost;return[CASTELBL[c],'morph',c,(ok?0:1)|8|(G.autoM===c?64:0),lock?'LV'+d.lv:''+d.cost,lock?UIC.wa:G.bio>=d.cost?'#7cff4f':UIC.dn]});
 else if(sk==='drone')r2=[['BUILD','build',0,0],['GATHR','gather',0,0],['STOP','stop',0,0],['X','clear',0,16]];
 else if(sk==='army')r2=[['STOP','stop',0,0],['HOLD','hold',0,0],['HOME','retreat',0,0],['X','clear',0,16]];
 else{const hasPool=liveBlds('pool').length>0;r2=[['BUILD','build',0,0],['EVOLV','evolve',0,hasPool&&G.dna>=20?4:0,hasPool?Math.floor(G.dna)+'':'POOL',hasPool?'#ff8fd0':UIC.dim]]}
 return[r1,r2]}
function screamT(){return['SCREAM','scream',0,G.scrCd>0?1:0,G.scrCd>0?Math.ceil(G.scrCd)+'S':'READY',G.scrCd>0?UIC.dim:UIC.mg,G.scrCd/30]}
// toasts start under the brood lines (EGG, LARVA, AUTO...) left of them, so they never cover those lines
function drawToasts(dt){let y=Math.max(L.hudB+20,G&&!G.pt?(UI.hudTx|0)+3:0);const VW=L.viewR,cx=VW>>1;for(let i=UI.toasts.length-1;i>=0;i--){const t=UI.toasts[i];t.t-=dt;if(t.t<=0){UI.toasts.splice(i,1);continue}}
 for(let i=Math.max(0,UI.toasts.length-3);i<UI.toasts.length;i++){const t=UI.toasts[i],lines=wrap(t.s,Math.min(VW-70,240));ctx.globalAlpha=Math.min(1,t.t*2);
  let mw=0;for(const l of lines)mw=Math.max(mw,tw(l)+8);uiPill(cx-(mw>>1),y-2,mw,lines.length*9,t.c);
  for(const l of lines){txt(l,cx,y,t.c,1,1);y+=9}ctx.globalAlpha=1;y+=1}
 const b=UI.banner;if(b){b.t-=dt;if(b.t<=0)UI.banner=null;else{const by=Math.round(L.viewT+(L.viewB-L.viewT)*.32),sl=Math.min(1,(3.4-b.t)*5),a=Math.min(1,b.t*2);ctx.globalAlpha=a;
  const lines=wrap(b.b,VW-20);const bh=20+lines.length*7;uiBanner(by-4,VW,bh,b.c,sl);
  const sc=tw(b.a,2)>VW-8?1:2;txt(b.a,cx,by,b.c,sc,1,UIC.sh);lines.forEach((l,i)=>txt(l,cx,by+13+i*7,UIC.tx,1,1));ctx.globalAlpha=1}}}
