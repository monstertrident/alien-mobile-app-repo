// ===================== 01e_hi_vx: HI-BIT VERTX units and vehicles =====================
// Hand-detailed versions of every VERTX unit and vehicle sprite, painted with the 01c_hi toolkit at the screen's own
// resolution (q canvas pixels per world pixel). Same footprints and anchors as the plain sprites; everything faces RIGHT.
// Hard-surface look: armour parts are filled as MASKS with a bevel (lit edge up-left, shaded edge down-right), hue-shifted
// ramps, panel lines and rivets at 1 hi pixel, emissive lights (visors, lamps, thrusters) added after the outline.
// hiVx() registers them (called after buildSprites, and again after lazily built sprites such as the Commander).
// hvxFr(e,name,fr,t,mv) is the 10_render hook that picks the richer frames: idle, a walk cycle paced by speed, shooting,
// aiming, welding (plain frames are kept when the hi art is off).
// ---- ramps (dark to light; shadows lean violet, highlights warm) ----
const HVXR={
 st:['#0a0d1b','#141d33','#22304d','#33486c','#4a6890','#6d8eb4','#9fbcda','#d9ebff'],// steel armour
 gm:['#07070d','#11121b','#1d1f2b','#2d303e','#434757','#62687d','#959cb0'],// gunmetal
 su:['#08081a','#121428','#1d213a','#2b3150','#3e4668','#58628a'],// undersuit
 cy:['#08303f','#0f5f78','#1aa0c2','#4fe3ff','#aef5ff','#ffffff'],// cyan light
 or:['#3d1205','#7a2a08','#c24e0e','#ff7a1a','#ffae42','#ffe39a'],// hazard orange
 rd:['#30040e','#6e0d1d','#b81c30','#ff3b4a','#ff8c8c','#ffe0d8'],
 wh:['#262c40','#465068','#717d96','#9eabbf','#c9d4e2','#eef4fb','#ffffff'],// medic white
 yl:['#33200a','#664610','#a87414','#e0a222','#ffc23d','#ffe27a','#fff7d0'],// engineer yellow
 gd:['#36220a','#6a4612','#a4761e','#d8a63a','#ffd25a','#fff0a8'],// officer gold
 tl:['#051c24','#0a3340','#115060','#18707e','#2898a0','#5ccdc4'],// raider teal
 cr:['#24040c','#480a1a','#741328','#a21f3a','#cf3a54','#f2788a'],// commander crimson
 hd:['#0b0d14','#151a24','#20283a','#2e394f','#41506a','#5d6f8a'],// sniper hood
 bn:['#21180e','#3e2f1c','#5e4a2e','#82694a','#a88d66','#d2bb92']};
// ---- masks: a Uint8Array over the hi canvas with its bounding box (x0..x1, y0..y1); shapes take WORLD units ----
function hvxM(P){const m=new Uint8Array(P.w*P.h);m.x0=P.w;m.y0=P.h;m.x1=-1;m.y1=-1;return m}
function hvxSet(P,m,x,y,v){m[y*P.w+x]=v;if(v){if(x<m.x0)m.x0=x;if(x>m.x1)m.x1=x;if(y<m.y0)m.y0=y;if(y>m.y1)m.y1=y}}
function hvxMP(P,m,pts,v){v=v===undefined?1:v;const q=P.q,n=pts.length,X=[],Y=[];let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
 for(let i=0;i<n;i++){const a=pts[i][0]*q,b=pts[i][1]*q;X.push(a);Y.push(b);if(a<x0)x0=a;if(a>x1)x1=a;if(b<y0)y0=b;if(b>y1)y1=b}
 const xa=Math.max(0,Math.floor(x0)),xb=Math.min(P.w-1,Math.ceil(x1)),ya=Math.max(0,Math.floor(y0)),yb=Math.min(P.h-1,Math.ceil(y1));
 for(let y=ya;y<=yb;y++){const py=y+.5;for(let x=xa;x<=xb;x++){const px=x+.5;let ins=false;
  for(let i=0,j=n-1;i<n;j=i++)if((Y[i]>py)!==(Y[j]>py)&&px<(X[j]-X[i])*(py-Y[i])/(Y[j]-Y[i])+X[i])ins=!ins;if(ins)hvxSet(P,m,x,y,v)}}return m}
function hvxME(P,m,cx,cy,rx,ry,v){v=v===undefined?1:v;const q=P.q;cx*=q;cy*=q;rx=Math.max(.6,rx*q);ry=Math.max(.6,ry*q);
 for(let y=Math.max(0,Math.floor(cy-ry));y<=Math.min(P.h-1,Math.ceil(cy+ry));y++)for(let x=Math.max(0,Math.floor(cx-rx));x<=Math.min(P.w-1,Math.ceil(cx+rx));x++){
  const nx=(x+.5-cx)/rx,ny=(y+.5-cy)/ry;if(nx*nx+ny*ny<=1)hvxSet(P,m,x,y,v)}return m}
// capsule (a thick line with round ends), radius r
function hvxMC(P,m,x0,y0,x1,y1,r,v){v=v===undefined?1:v;const q=P.q;x0*=q;y0*=q;x1*=q;y1*=q;r=Math.max(.55,r*q);const dx=x1-x0,dy=y1-y0,l2=dx*dx+dy*dy||1e-6;
 for(let y=Math.max(0,Math.floor(Math.min(y0,y1)-r));y<=Math.min(P.h-1,Math.ceil(Math.max(y0,y1)+r));y++)for(let x=Math.max(0,Math.floor(Math.min(x0,x1)-r));x<=Math.min(P.w-1,Math.ceil(Math.max(x0,x1)+r));x++){
  const px=x+.5,py=y+.5;let t=((px-x0)*dx+(py-y0)*dy)/l2;t=t<0?0:t>1?1:t;const ex=x0+dx*t-px,ey=y0+dy*t-py;if(ex*ex+ey*ey<=r*r)hvxSet(P,m,x,y,v)}return m}
function hvxMR(P,m,x,y,w,h,v){return hvxMP(P,m,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],v)}
function hvxAnd(m,a){for(let i=0;i<m.length;i++)if(m[i]&&!a[i])m[i]=0;return m}
function hvxSub(m,a){for(let i=0;i<m.length;i++)if(a[i])m[i]=0;return m}
// paint a mask with ramp R as a bevelled hard-surface part. o: b base tone, s sphere shading, gy/gx gradient (tones per
// world unit, positive = lighter toward the top / left), f(wx,wy,hx,hy) extra tone, hl/sh lit/shaded edge, bw bevel width,
// d dither, io inner outline colour where the part overlaps what is already painted, R2+sel second ramp where sel(hx,hy).
function hvxF(P,m,R,o){o=o||{};if(m.x1<0)return m;const w=P.w,h=P.h,q=P.q,b=o.b===undefined?(R.length-1)/2:o.b,bw=o.bw||(q>=5?2:1),hl=o.hl===undefined?1:o.hl,sh=o.sh===undefined?1:o.sh;
 const x0=m.x0,x1=m.x1,y0=m.y0,y1=m.y1,cx=(x0+x1+1)/2,cy=(y0+y1+1)/2,rx=Math.max(1,(x1-x0+1)/2),ry=Math.max(1,(y1-y0+1)/2),D=P.d;
 const at=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&m[y*w+x];
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){if(!m[y*w+x])continue;let t=b;
  if(o.s){const nx=(x+.5-cx)/rx,ny=(y+.5-cy)/ry;t+=(-nx*.5-ny*.85)*o.s}
  if(o.gy)t-=(y+.5-cy)/q*o.gy;if(o.gx)t-=(x+.5-cx)/q*o.gx;if(o.f)t+=o.f(x/q,y/q,x,y)||0;
  let L=0,S=0;for(let k=1;k<=bw;k++){if(!at(x-k,y)||!at(x,y-k))L=1;if(!at(x+k,y)||!at(x,y+k))S=1}
  if(L&&!S)t+=hl;else if(S&&!L)t-=sh;
  if(o.io){let ov=0;for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(xx>=0&&yy>=0&&xx<w&&yy<h&&!m[yy*w+xx]&&D[(yy*w+xx)*4+3]>200){ov=1;break}}if(ov){P.px(x,y,o.io);continue}}
  const RR=o.R2&&o.sel(x,y)?o.R2:R,n=RR.length;let i=o.d?Math.floor(t+hpDith(x,y)):Math.round(t);i=i<0?0:i>=n?n-1:i;P.px(x,y,RR[i])}return m}
// details at 1 hi pixel (crisp at any q): lines, dots, a line kept inside a mask, small squares that grow with q, glows
function hvxL(P,x0,y0,x1,y1,c,a){const q=P.q;P.line(x0*q,y0*q,x1*q,y1*q,c,a)}
function hvxLm(P,m,x0,y0,x1,y1,c,a){hvxL(P,x0,y0,x1,y1,(x,y)=>m[y*P.w+x]?c:null,a)}
function hvxD(P,x,y,c,a){P.px(x*P.q,y*P.q,c,a)}
function hvxB(P,x,y,c,s,a){const n=Math.max(1,Math.round((s||.34)*P.q)),X=Math.round(x*P.q-n/2),Y=Math.round(y*P.q-n/2);P.rect(X,Y,n,n,c,a)}
function hvxG(P,x,y,r,c,a){P.glow(x*P.q,y*P.q,Math.max(1.6,r*P.q),c,a)}
// a plus sign (medic cross) centred on x,y; arm length grows with q
function hvxX(P,x,y,c,c2){const q=P.q,a=q>=5?2:1,t=q>=5?2:1,X=Math.round(x*q-t/2),Y=Math.round(y*q-t/2);
 if(c2){P.rect(X-a-1,Y-1,2*a+t+2,t+2,c2);P.rect(X-1,Y-a-1,t+2,2*a+t+2,c2)}P.rect(X-a,Y,2*a+t,t,c);P.rect(X,Y-a,t,2*a+t,c)}
// a little star burst (muzzle flash, sparks, welding): core, cross rays, glow
function hvxStar(P,x,y,r,c1,c2,c3){const q=P.q,X=x*q,Y=y*q,R=Math.max(2,r*q);P.glow(X,Y,R*1.6,c3,.85);
 for(let k=-R;k<=R;k++){const f=1-Math.abs(k)/R;if(f<=0)continue;P.px(X+k,Y,f>.5?c1:c2);if(Math.abs(k)<R*.7)P.px(X,Y+k,f>.5?c1:c2)}
 P.rect(Math.round(X-q*.2),Math.round(Y-q*.2),Math.max(1,Math.round(q*.4)),Math.max(1,Math.round(q*.4)),'#ffffff')}
// knee of a two-bone limb from hip h to ankle a, bending toward +x*fw
function hvxIK(hx,hy,ax,ay,L1,L2,fw){const dx=ax-hx,dy=ay-hy,d=Math.hypot(dx,dy)||1e-6,dl=Math.min(d,L1+L2-1e-3),a=(L1*L1-L2*L2+dl*dl)/(2*dl),hh=Math.sqrt(Math.max(0,L1*L1-a*a)),ux=dx/d,uy=dy/d;
 let px=-uy,py=ux;if(px*fw<0){px=-px;py=-py}return[hx+ux*a+px*hh,hy+uy*a+py*hh]}
function hvxSpd(e){const s=e.s||e.d;return s&&s.spd||20}

// ===================== INFANTRY =====================
// one rig for every trooper: a side view facing right. C: arm (armour ramp), ab (armour base tone), helm, pack, gun,
// pad (shoulder decoration), cape, ox/oy/sc (placement in the sprite box), tip (gun tip x). Frames: 0 idle, 1-4 walk,
// 5 fire, 6 idle (visor glint), 7-8 extra (aim, welding).
const HVXWALK=[// [back foot dx, back foot lift, front foot dx, front foot lift, body bob]
 [-.55,0,.6,0,0],[-.95,.12,1.0,0,.06],[.3,.6,-.1,0,-.2],[1.0,0,-.95,.12,.06],[-.1,0,.3,.6,-.2]];
function hvxTroop(P,fr,C){const q=P.q,sc=C.sc||1,ox=C.ox||0,oy=C.oy||0,A=C.arm,ab=C.ab===undefined?5:C.ab;
 const wk=fr>=1&&fr<=4?HVXWALK[fr]:HVXWALK[0],fire=fr===5,kneel=C.kneel&&fr===7;
 const bob=wk[4]+(kneel?.55:0),rx=fire?-.18:0;
 const X=v=>ox+v*sc,Y=v=>oy+v*sc;const T=pts=>pts.map(p=>[X(p[0]),Y(p[1])]);const U=pts=>pts.map(p=>[X(p[0]+rx),Y(p[1]+bob)]);
 const ux=v=>X(v+rx),uy=v=>Y(v+bob);
 const GY=6.32,hx=3.1,hy=4.3+bob,L1=1.08,L2=1.08,lr=.46;
 // legs: back (darker) then front
 const leg=(dx,lift,front)=>{const ax=hx+dx,ay=GY-.36-lift;let k=hvxIK(hx,hy,ax,ay,L1,L2,1);if(kneel&&front){k=[hx+.95,hy+.35]}
  const ax2=kneel&&front?k[0]+.15:ax,ay2=kneel&&front?GY-.25:ay;
  // thigh (undersuit with an armour plate on the front leg), shin armour, boot
  const m=hvxM(P);hvxMC(P,m,X(hx),Y(hy),X(k[0]),Y(k[1]),lr*sc);hvxF(P,m,front?A:HVXR.su,{b:front?ab-1.2:2.2,gx:.3});
  const s=hvxM(P);hvxMC(P,s,X(k[0]),Y(k[1]),X(ax2),Y(ay2-.1),lr*.9*sc);hvxF(P,s,A,{b:front?ab-.3:ab-2.2,gx:.4});
  if(q>=4){const kp=hvxM(P);hvxME(P,kp,X(k[0]+.08),Y(k[1]),.36*sc,.34*sc);hvxF(P,kp,A,{b:front?ab+.4:ab-1.5,s:.8})}
  const bt=hvxM(P);hvxMP(P,bt,T([[ax2-.42,ay2-.32],[ax2+.25,ay2-.3],[ax2+.68,ay2+.08],[ax2+.68,ay2+.36],[ax2-.45,ay2+.36]]));hvxF(P,bt,HVXR.gm,{b:front?3.4:2.4,gy:.6});
  if(q>=4)hvxLm(P,bt,X(ax2-.45),Y(ay2+.3),X(ax2+.66),Y(ay2+.3),HVXR.gm[1])};
 leg(wk[0],wk[1],0);
 // cape / cloak behind the body
 if(C.cape){const cf=fr>=1&&fr<=4?(fr%2?.25:-.15):0,R=C.cape;const m=hvxM(P);
  hvxMP(P,m,U([[2.4,2.3],[3.3,2.3],[2.95,4.6],[2.0,5.5+cf*.5],[1.05+cf,5.25],[1.3,3.4]]));hvxF(P,m,R,{b:2.4,gy:.35,gx:.25,d:1});
  hvxLm(P,m,ux(2.1),uy(3.0),ux(1.5+cf*.6),uy(5.1),R[1]);hvxLm(P,m,ux(2.6),uy(3.2),ux(2.4),uy(5.2),R[1])}
 // backpack
 hvxPack(P,C,ux,uy,U,fr);
 leg(wk[2],wk[3],1);
 // torso: undersuit, chest plate (bright, lit from the top), belt with a buckle and pouches
 {const m=hvxM(P);hvxMP(P,m,U([[2.3,2.4],[3.9,2.35],[4.15,3.3],[3.95,4.55],[2.45,4.55],[2.2,3.4]]));hvxF(P,m,HVXR.su,{b:2.6,gy:.3})}
 const ch=hvxM(P);hvxMP(P,ch,U([[2.3,2.3],[3.9,2.25],[4.25,3.1],[3.95,3.9],[2.45,3.95],[2.25,3.2]]));hvxF(P,ch,A,{b:ab+.2,gy:.75,gx:.3});
 hvxLm(P,ch,ux(2.4),uy(3.45),ux(4.0),uy(3.4),A[Math.max(0,ab-2)]);
 if(q>=5){hvxLm(P,ch,ux(3.3),uy(2.4),ux(3.25),uy(3.4),A[Math.max(0,ab-1)]);hvxD(P,ux(2.55),uy(2.55),A[7]||A[A.length-1]);hvxD(P,ux(3.75),uy(2.5),A[A.length-1])}
 {const m=hvxM(P);hvxMR(P,m,ux(2.4),uy(3.95),1.6*sc,.42*sc);hvxF(P,m,HVXR.gm,{b:2.6});hvxB(P,ux(3.55),uy(4.15),C.buckle||HVXR.gd[3],.22);if(q>=4){const pc=hvxM(P);hvxMR(P,pc,ux(2.55),uy(4.05),.5*sc,.42*sc);hvxF(P,pc,HVXR.gm,{b:3.4})}}
 // head
 hvxHead(P,C,ux,uy,fr);
 // weapon, the upper arm under the shoulder pad, the forearm and hand over the weapon
 hvxGun(P,C,ux,uy,U,fr);
 {const m=hvxM(P);hvxMC(P,m,ux(3.0),uy(2.75),ux(3.3),uy(3.55),.34*sc);hvxF(P,m,A,{b:ab-.8})}
 {const m=hvxM(P);hvxME(P,m,ux(2.95),uy(2.62),.92*sc,.62*sc);hvxF(P,m,C.padR||A,{b:(C.padB===undefined?ab+.5:C.padB),s:1.1});hvxPad(P,C,m,ux,uy)}
 {const m=hvxM(P);hvxMC(P,m,ux(3.3),uy(3.55),ux(C.hand||4.3),uy(3.5),.3*sc);hvxF(P,m,A,{b:ab-.3,io:HVXR.su[1]})}
 {const m=hvxM(P);hvxME(P,m,ux((C.hand||4.3)+.08),uy(3.52),.29*sc,.27*sc);hvxF(P,m,HVXR.gm,{b:3.4})}
 if(C.hand2){const m=hvxM(P);hvxME(P,m,ux(C.hand2),uy(3.62),.28*sc,.26*sc);hvxF(P,m,HVXR.gm,{b:3,io:HVXR.gm[0]})}
 if(C.post)C.post(P,fr,ux,uy,U);
 P.outline(OUT_H,1);
 hvxLights(P,C,ux,uy,fr)}
// helmets
function hvxHead(P,C,ux,uy,fr){const q=P.q,sc=C.sc||1,A=C.arm,ab=C.ab===undefined?5:C.ab,hk=C.helm||'std',HR=C.helmR||A;
 const hx=3.32,hy=1.45;
 if(hk==='cap'){// officer: face, peaked cap with a gold band and badge
  const f=hvxM(P);hvxME(P,f,ux(hx+.15),uy(hy+.35),.95*sc,.9*sc);hvxF(P,f,HVXR.su,{b:3,s:1});
  const v=hvxM(P);hvxMP(P,v,[[ux(hx+.2),uy(hy+.2)],[ux(hx+1.12),uy(hy+.18)],[ux(hx+1.05),uy(hy+.62)],[ux(hx+.25),uy(hy+.66)]]);hvxF(P,v,HVXR.cy,{b:2.3,hl:1.5});
  const c=hvxM(P);hvxMP(P,c,[[ux(hx-1.05),uy(hy-.05)],[ux(hx-.7),uy(hy-1.0)],[ux(hx+.6),uy(hy-1.15)],[ux(hx+1.05),uy(hy-.5)],[ux(hx+.95),uy(hy+.05)]]);hvxF(P,c,HVXR.su,{b:3,gy:.4});
  const bd=hvxM(P);hvxMR(P,bd,ux(hx-1.0),uy(hy-.38),2.0*sc,.36*sc);hvxF(P,bd,HVXR.gd,{b:3.2});
  const br=hvxM(P);hvxMP(P,br,[[ux(hx+.3),uy(hy-.06)],[ux(hx+1.45),uy(hy+.02)],[ux(hx+1.35),uy(hy+.22)],[ux(hx+.3),uy(hy+.16)]]);hvxF(P,br,HVXR.gm,{b:1.5});
  hvxB(P,ux(hx+.55),uy(hy-.62),HVXR.gd[5],.3);hvxD(P,ux(hx+.5),uy(hy-.68),'#ffffff');return}
 const m=hvxM(P);hvxME(P,m,ux(hx),uy(hy),1.1*sc,(hk==='heavy'?1.06:1.0)*sc);
 if(hk==='hood'){hvxMP(P,m,[[ux(hx-1.2),uy(hy)],[ux(hx-1.0),uy(hy+1.25)],[ux(hx-.2),uy(hy+1.0)]])}
 hvxF(P,m,hk==='hood'?HVXR.hd:HR,{b:hk==='hood'?2.6:(C.helmB===undefined?ab+.3:C.helmB),s:1.15});
 if(hk==='hard'){// hard hat brim and lamp
  const br=hvxM(P);hvxMP(P,br,[[ux(hx-1.25),uy(hy-.05)],[ux(hx+1.5),uy(hy-.1)],[ux(hx+1.45),uy(hy+.22)],[ux(hx-1.2),uy(hy+.25)]]);hvxF(P,br,HR,{b:2.4});
  hvxLm(P,m,ux(hx-.2),uy(hy-1.0),ux(hx+.9),uy(hy-.55),HR[HR.length-1]);
  const lp=hvxM(P);hvxME(P,lp,ux(hx+.95),uy(hy-.42),.3*sc,.26*sc);hvxF(P,lp,HVXR.gm,{b:3})}
 else if(q>=4)hvxLm(P,m,ux(hx-.95),uy(hy-.25),ux(hx+.65),uy(hy-.85),HR[Math.min(HR.length-1,ab+2)]);// crest
 // visor (sniper: a red scope monocle under the hood)
 if(hk==='hood'){const e=hvxM(P);hvxME(P,e,ux(hx+.7),uy(hy+.15),.42*sc,.42*sc);hvxF(P,e,HVXR.gm,{b:2.5});const l=hvxM(P);hvxME(P,l,ux(hx+.78),uy(hy+.15),.24*sc,.24*sc);hvxF(P,l,HVXR.rd,{b:3,hl:1.5});
  const hm=hvxM(P);hvxMP(P,hm,[[ux(hx-1.1),uy(hy-.3)],[ux(hx+.4),uy(hy-1.05)],[ux(hx+1.2),uy(hy-.45)],[ux(hx+.85),uy(hy-.25)],[ux(hx-.2),uy(hy-.55)],[ux(hx-.95),uy(hy+.4)]]);hvxF(P,hm,HVXR.hd,{b:3.4,d:1});return}
 const vy=hk==='hard'?hy+.28:hy-.05,VR=C.visR||HVXR.cy,v=hvxM(P);
 hvxMP(P,v,[[ux(hx+.05),uy(vy-.22)],[ux(hx+1.35),uy(vy-.3)],[ux(hx+1.35),uy(vy+.55)],[ux(hx+.15),uy(vy+.5)]]);hvxAnd(v,m);
 hvxF(P,v,VR,{b:2.1,gy:.9,hl:1.2,sh:.8});
 if(fr===6){const gx=hx+.3+((P.q*7)%3)*.1;hvxLm(P,v,ux(gx),uy(vy-.3),ux(gx+.4),uy(vy+.6),VR[VR.length-1])}else hvxD(P,ux(hx+.42),uy(vy-.05),VR[VR.length-1]);
 if(hk==='heavy'){// respirator under the visor
  const r=hvxM(P);hvxMP(P,r,[[ux(hx+.3),uy(hy+.55)],[ux(hx+1.2),uy(hy+.5)],[ux(hx+1.05),uy(hy+1.12)],[ux(hx+.35),uy(hy+1.15)]]);hvxF(P,r,HVXR.gm,{b:2.6});
  for(let i=0;i<3;i++)hvxD(P,ux(hx+.5+i*.22),uy(hy+.85),HVXR.gm[1])}
 if(hk==='medic'){hvxX(P,ux(hx-.35),uy(hy-.25),HVXR.rd[3],HVXR.wh[6])}
 if(hk==='scout'){hvxL(P,ux(hx-.7),uy(hy-.8),ux(hx-1.15),uy(hy-1.55),HVXR.gm[4]);hvxD(P,ux(hx-1.17),uy(hy-1.6),HVXR.tl[5])}
 if(q>=4){hvxB(P,ux(hx-.55),uy(hy+.28),HVXR.gm[2],.36);// ear piece
  if(hk!=='hard')hvxD(P,ux(hx-.55),uy(hy+.28),C.ear||HVXR.cy[3])}}
// shoulder pad decorations
function hvxPad(P,C,m,ux,uy){const k=C.pad,q=P.q;if(!k)return;
 if(k==='haz'||k==='hazY'){const R=k==='hazY'?HVXR.yl:HVXR.or,per=Math.max(3,Math.round(q*.75));for(let y=m.y0;y<=m.y1;y++)for(let x=m.x0;x<=m.x1;x++)if(m[y*P.w+x]&&y>m.y0+(m.y1-m.y0)*.45&&((x+y)%per)<per/2)P.px(x,y,R[(y<(m.y0+m.y1)/2+q*.3)?4:3])}
 else if(k==='cross')hvxX(P,ux(2.95),uy(2.62),HVXR.rd[3]);
 else if(k==='bolt'){hvxL(P,ux(2.7),uy(2.35),ux(3.0),uy(2.62),HVXR.cy[4]);hvxL(P,ux(3.0),uy(2.62),ux(2.85),uy(2.7),HVXR.cy[4]);hvxL(P,ux(2.85),uy(2.7),ux(3.2),uy(2.95),HVXR.cy[4])}
 else if(k==='gold'){for(let i=0;i<4;i++)hvxL(P,ux(2.3+i*.38),uy(2.95),ux(2.25+i*.38),uy(3.25),HVXR.gd[i%2?3:4]);hvxLm(P,m,ux(2.1),uy(2.3),ux(3.8),uy(2.3),HVXR.gd[5])}
 else if(k==='red'){hvxLm(P,m,ux(2.2),uy(2.75),ux(3.8),uy(2.75),HVXR.rd[2])}
 else if(k==='teal'){hvxLm(P,m,ux(2.2),uy(2.55),ux(3.8),uy(2.55),HVXR.tl[4]);hvxLm(P,m,ux(2.2),uy(2.6),ux(3.8),uy(2.6),HVXR.tl[3])}}
// back packs
function hvxPack(P,C,ux,uy,U,fr){const k=C.pack||'std',A=C.arm,ab=C.ab===undefined?5:C.ab,sc=C.sc||1;
 if(k==='std'||k==='med'){const m=hvxM(P);hvxMP(P,m,U([[1.25,2.55],[2.5,2.42],[2.6,4.15],[1.35,4.25]]));hvxF(P,m,k==='med'?HVXR.wh:A,{b:k==='med'?4:ab-1,gy:.4});
  if(k==='med')hvxX(P,ux(1.9),uy(3.3),HVXR.rd[3]);else{hvxLm(P,m,ux(1.3),uy(3.35),ux(2.55),uy(3.3),A[1]);hvxL(P,ux(1.55),uy(2.5),ux(1.55),uy(1.55),HVXR.gm[4])}}
 else if(k==='tank'){// flamer: twin fuel tanks with hazard bands
  for(const tx of[1.15,1.9]){const m=hvxM(P);hvxMC(P,m,ux(tx+.32),uy(2.45),ux(tx+.32),uy(4.25),.42*sc);hvxF(P,m,HVXR.or,{b:3,gx:.9,hl:1});
   hvxLm(P,m,ux(tx-.2),uy(3.05),ux(tx+.8),uy(3.05),HVXR.gm[1]);hvxLm(P,m,ux(tx-.2),uy(3.75),ux(tx+.8),uy(3.75),HVXR.gm[1])}
  const v=hvxM(P);hvxMR(P,v,ux(1.35),uy(2.05),.5*sc,.45*sc);hvxF(P,v,HVXR.gm,{b:4})}
 else if(k==='coil'){// arc trooper: a tesla coil on the back, rings and a glowing orb on top
  const m=hvxM(P);hvxMR(P,m,ux(1.0),uy(2.3),1.45*sc,2.0*sc);hvxF(P,m,A,{b:ab-1.2,gy:.3});
  for(let i=0;i<4;i++){const r=hvxM(P);hvxME(P,r,ux(1.7),uy(1.15+i*.38),(.55-i*.06)*sc,.2*sc);hvxF(P,r,i%2?HVXR.bn:HVXR.or,{b:i%2?4:3.2,hl:1.4})}
  const o=hvxM(P);hvxME(P,o,ux(1.7),uy(.6),.42*sc,.4*sc);hvxF(P,o,HVXR.cy,{b:3,s:1.2})}
 else if(k==='tool'){// engineer: a tool pack, a wrench and an antenna with a light
  const m=hvxM(P);hvxMP(P,m,U([[1.05,2.45],[2.5,2.4],[2.65,4.2],[1.15,4.3]]));hvxF(P,m,HVXR.bn,{b:3,gy:.4});
  hvxLm(P,m,ux(1.1),uy(3.0),ux(2.6),uy(3.0),HVXR.bn[1]);hvxLm(P,m,ux(1.1),uy(3.75),ux(2.6),uy(3.75),HVXR.bn[1]);
  const w=hvxM(P);hvxMC(P,w,ux(1.3),uy(2.4),ux(1.0),uy(1.15),.16*sc);hvxME(P,w,ux(.98),uy(1.0),.3*sc,.25*sc);hvxMC(P,w,ux(.98),uy(.7),ux(.98),uy(.82),.12*sc,0);hvxF(P,w,HVXR.gm,{b:4.6,hl:1.5});
  hvxL(P,ux(2.2),uy(2.45),ux(2.5),uy(.75),HVXR.gm[4])}
 else if(k==='jet'){// raider: a jump-jet booster
  const m=hvxM(P);hvxMP(P,m,U([[1.3,2.5],[2.45,2.45],[2.55,3.9],[1.4,4.05]]));hvxF(P,m,A,{b:ab-1,gy:.4});
  const n=hvxM(P);hvxMP(P,n,U([[1.15,3.85],[1.95,3.8],[1.85,4.35],[1.25,4.38]]));hvxF(P,n,HVXR.gm,{b:3});
  hvxLm(P,m,ux(1.35),uy(3.2),ux(2.5),uy(3.15),HVXR.tl[3])}}
// weapons
function hvxGun(P,C,ux,uy,U,fr){const k=C.gun,sc=C.sc||1,G=HVXR.gm,io=G[0];
 if(k==='rifle'||k==='smg'||k==='pistol'||k==='weld'){const L=k==='rifle'?7.0:k==='smg'?6.35:k==='weld'?6.0:5.25,y0=3.02;
  if(k!=='pistol'){const s=hvxM(P);hvxMP(P,s,U([[2.55,2.95],[3.4,2.98],[3.4,3.66],[2.65,3.82]]));hvxF(P,s,G,{b:3,io})}
  const r=hvxM(P);hvxMR(P,r,ux(k==='pistol'?3.7:3.3),uy(y0),(k==='pistol'?1.0:k==='smg'?1.85:2.25)*sc,.7*sc);hvxF(P,r,k==='weld'?HVXR.yl:G,{b:k==='weld'?3:3.4,gy:.6,io});
  const bl=hvxM(P);const bx=k==='pistol'?4.7:k==='smg'?5.15:k==='weld'?5.0:5.55;hvxMR(P,bl,ux(bx),uy(y0+.14),(L-bx)*sc,.36*sc);hvxF(P,bl,G,{b:3.6,io});
  if(k==='rifle'){const mz=hvxM(P);hvxMR(P,mz,ux(L-.32),uy(y0+.06),.32*sc,.5*sc);hvxF(P,mz,G,{b:2,io});
   const mg=hvxM(P);hvxMP(P,mg,U([[4.15,3.68],[4.72,3.68],[4.58,4.38],[4.05,4.3]]));hvxF(P,mg,G,{b:2.2,io});
   const sg=hvxM(P);hvxMR(P,sg,ux(3.85),uy(2.72),.85*sc,.32*sc);hvxF(P,sg,G,{b:2.6,io});hvxD(P,ux(4.62),uy(2.86),HVXR.cy[3]);
   hvxLm(P,r,ux(3.0),uy(y0+.42),ux(5.45),uy(y0+.42),HVXR.or[3])}
  if(k==='smg'){const dr=hvxM(P);hvxME(P,dr,ux(4.35),uy(3.98),.42*sc,.42*sc);hvxF(P,dr,HVXR.tl,{b:3,s:1,io});hvxD(P,ux(4.25),uy(3.85),HVXR.tl[5])}
  if(k==='weld'){const tp=hvxM(P);hvxMP(P,tp,U([[5.6,3.0],[6.05,3.1],[6.05,3.55],[5.6,3.66]]));hvxF(P,tp,HVXR.or,{b:3,io});hvxLm(P,r,ux(3),uy(y0+.35),ux(5),uy(y0+.35),HVXR.gm[1])}
  if(k==='pistol'){const g=hvxM(P);hvxMP(P,g,U([[3.75,3.6],[4.2,3.6],[4.1,4.15],[3.75,4.1]]));hvxF(P,g,G,{b:2,io});hvxD(P,ux(4.5),uy(3.1),HVXR.gd[4])}
  return}
 if(k==='med'){// heal emitter: white body, a glowing cyan vial, emitter ring
  const r=hvxM(P);hvxMP(P,r,U([[3.1,3.0],[5.0,2.95],[5.25,3.25],[5.0,3.62],[3.1,3.66]]));hvxF(P,r,HVXR.wh,{b:4,gy:.6,io});
  const vl=hvxM(P);hvxMR(P,vl,ux(3.55),uy(2.62),.85*sc,.38*sc);hvxF(P,vl,HVXR.cy,{b:fr===5?4:3,hl:1.5,io});
  const em=hvxM(P);hvxME(P,em,ux(5.35),uy(3.3),.28*sc,.4*sc);hvxF(P,em,HVXR.cy,{b:fr===5?4.5:3,s:.8,io});hvxLm(P,r,ux(3.2),uy(3.45),ux(4.95),uy(3.45),HVXR.cy[2]);return}
 if(k==='flame'){// flamethrower: fuel hose, chunky body, nozzle, pilot light
  hvxL(P,ux(1.6),uy(4.2),ux(2.6),uy(4.55),HVXR.gm[3]);hvxL(P,ux(2.6),uy(4.55),ux(3.7),uy(3.9),HVXR.gm[3]);hvxL(P,ux(1.6),uy(4.3),ux(2.6),uy(4.65),HVXR.gm[1]);
  const r=hvxM(P);hvxMP(P,r,U([[2.6,2.95],[4.9,2.9],[5.1,3.85],[2.7,3.95]]));hvxF(P,r,G,{b:3.2,gy:.5,io});
  const ca=hvxM(P);hvxME(P,ca,ux(3.7),uy(3.95),.42*sc,.42*sc);hvxF(P,ca,HVXR.or,{b:3,s:1,io});
  const nz=hvxM(P);hvxMP(P,nz,U([[4.9,3.05],[6.4,3.12],[6.6,2.98],[6.65,3.7],[6.4,3.6],[4.9,3.7]]));hvxF(P,nz,G,{b:3.8,gy:.4,io});
  hvxLm(P,r,ux(2.7),uy(3.4),ux(4.9),uy(3.4),HVXR.or[3]);return}
 if(k==='rail'){// long rail rifle with cyan coils and a red scope
  const s=hvxM(P);hvxMP(P,s,U([[2.2,3.05],[3.0,3.0],[3.0,3.75],[2.3,3.95]]));hvxF(P,s,HVXR.hd,{b:3,io});
  const r=hvxM(P);hvxMR(P,r,ux(2.95),uy(3.0),2.4*sc,.66*sc);hvxF(P,r,G,{b:3.2,gy:.5,io});
  const bl=hvxM(P);hvxMR(P,bl,ux(5.3),uy(3.12),(C.tip-5.3)*sc,.42*sc);hvxF(P,bl,G,{b:3.6,io});
  for(let i=0;i<3;i++){const cx=5.75+i*.72;hvxLm(P,bl,ux(cx),uy(3.0),ux(cx),uy(3.7),fr===5||fr===7?HVXR.cy[4]:HVXR.cy[2])}
  const sp=hvxM(P);hvxMR(P,sp,ux(3.55),uy(2.55),1.45*sc,.42*sc);hvxF(P,sp,G,{b:2.4,io});const ln=hvxM(P);hvxME(P,ln,ux(5.0),uy(2.76),.2*sc,.22*sc);hvxF(P,ln,HVXR.rd,{b:fr===7?5:3.4,io});
  const bp=hvxM(P);hvxMC(P,bp,ux(5.6),uy(3.6),ux(5.25),uy(4.3),.12*sc);hvxF(P,bp,G,{b:3});return}
 if(k==='arc'){// arc projector: insulated body, coil rings, a fork of prongs
  const r=hvxM(P);hvxMP(P,r,U([[2.7,2.95],[5.4,2.9],[5.6,3.85],[2.8,3.95]]));hvxF(P,r,G,{b:3.3,gy:.5,io});
  for(let i=0;i<3;i++){const cx=3.6+i*.55,c=hvxM(P);hvxMR(P,c,ux(cx),uy(2.82),.28*sc,1.2*sc);hvxF(P,c,HVXR.or,{b:2.8,hl:1.5,io})}
  const pr=hvxM(P);hvxMP(P,pr,U([[5.4,2.85],[C.tip,2.75],[C.tip,3.05],[5.9,3.2],[5.9,3.55],[C.tip,3.7],[C.tip,4.0],[5.4,3.95]]));hvxF(P,pr,G,{b:4,io});
  hvxD(P,ux(C.tip-.1),uy(2.85),HVXR.cy[4]);hvxD(P,ux(C.tip-.1),uy(3.88),HVXR.cy[4]);return}}
// emissive lights painted after the outline
function hvxLights(P,C,ux,uy,fr){const k=C.gun,hk=C.helm||'std';
 if(hk!=='hood'&&hk!=='cap')hvxG(P,ux(4.25),uy(hk==='hard'?1.85:1.5),.7,HVXR.cy[3],.35);
 if(hk==='hard'){hvxG(P,ux(4.3),uy(1.1),.9,'#fff1cc',.7);hvxD(P,ux(4.32),uy(1.1),'#ffffff')}
 if(hk==='hood'){hvxG(P,ux(4.1),uy(1.67),fr===7?1.2:.7,HVXR.rd[3],fr===7?.9:.5)}
 if(C.pack==='coil'){const a=fr===5?1:fr===6?.8:.55;hvxG(P,ux(1.7),uy(.6),1.1,HVXR.cy[3],a);hvxD(P,ux(1.6),uy(.5),'#ffffff');
  if(fr===6||fr===5||fr===2){const z=[[1.2,1.1],[1.45,1.4],[1.25,1.75],[1.5,2.0]];for(let i=0;i<z.length-1;i++)hvxL(P,ux(z[i][0]),uy(z[i][1]),ux(z[i+1][0]),uy(z[i+1][1]),HVXR.cy[4])}}
 if(C.pack==='jet'){const fl=fr>=1&&fr<=4?(fr%2?1:.7):.35;hvxG(P,ux(1.55),uy(4.6),.8*fl+.3,HVXR.or[3],.8);if(fl>.5){hvxL(P,ux(1.5),uy(4.4),ux(1.45),uy(4.4+fl*.75),HVXR.or[4]);hvxD(P,ux(1.5),uy(4.45),'#ffffff')}}
 if(k==='flame'){const big=fr===5;hvxG(P,ux(6.8),uy(3.35),big?1.4:.55,big?'#ffae42':'#6ad0ff',big?.95:.8);hvxD(P,ux(6.75),uy(3.35),big?'#ffffff':'#c9f8ff')}
 if(k==='med'&&fr===5){hvxG(P,ux(5.45),uy(3.3),1.3,HVXR.cy[3],.9);hvxD(P,ux(5.5),uy(3.3),'#ffffff')}
 if(fr===5&&(k==='rifle'||k==='smg'||k==='pistol'||k==='weld')){const L=k==='rifle'?7.0:k==='smg'?6.35:k==='weld'?6.0:5.25;hvxStar(P,ux(L+.35),uy(3.33),.55,'#fff7d0','#ffc23d','#ff7a1a');hvxD(P,ux(4.1),uy(2.5),HVXR.gd[4])}
 if(k==='rail'&&fr===5){hvxStar(P,ux(C.tip+.3),uy(3.33),.55,'#ffffff','#aef5ff','#4fe3ff')}
 if(k==='rail'&&fr===7){hvxD(P,ux(5.0),uy(2.76),'#ffffff')}
 if(k==='arc'){const t=C.tip,big=fr===5;const z=big?[[t-.05,2.85],[t+.3,3.15],[t+.05,3.35],[t+.35,3.6],[t-.05,3.88]]:[[t-.1,2.9],[t+.08,3.2],[t-.12,3.5],[t-.1,3.85]];
  for(let i=0;i<z.length-1;i++)hvxL(P,ux(z[i][0]),uy(z[i][1]),ux(z[i+1][0]),uy(z[i+1][1]),big?'#ffffff':HVXR.cy[4]);hvxG(P,ux(t+.1),uy(3.35),big?1.3:.6,HVXR.cy[3],big?.9:.55)}
 if(k==='weld'&&(fr===7||fr===8)){const o=fr===8?.2:0;hvxStar(P,ux(6.35),uy(3.35-o),.45+o,'#ffffff','#c9f8ff','#4fe3ff');for(let i=0;i<3;i++)hvxD(P,ux(6.0+i*.35+o),uy(3.7+((i+fr)%3)*.22),'#ffe27a')}}
// the configs (sprite box: 8 x 7 world px unless noted)
const HVXTROOP={
 marine:{arm:HVXR.st,gun:'rifle',pad:'haz',hand2:5.45},
 raider:{arm:HVXR.st,ab:5.4,gun:'smg',pad:'teal',pack:'jet',helm:'scout',visR:HVXR.tl,ear:HVXR.tl[5],cape:HVXR.tl,hand2:4.95},
 flamer:{arm:HVXR.st,ab:4.4,gun:'flame',pad:'haz',pack:'tank',helm:'heavy',hand:4.15,hand2:5.4},
 sniper:{arm:HVXR.hd,ab:3.8,gun:'rail',tip:8.75,pad:'red',helm:'hood',cape:HVXR.hd,hand2:5.55},
 medic:{arm:HVXR.wh,ab:4.6,gun:'med',pad:'cross',pack:'med',helm:'medic',hand:3.95},
 engineer:{arm:HVXR.st,gun:'weld',pad:'hazY',pack:'tool',helm:'hard',helmR:HVXR.yl,helmB:4,hand2:4.9},
 arc:{arm:HVXR.st,ab:4.6,gun:'arc',tip:8.35,pad:'bolt',pack:'coil',helm:'heavy',ox:1.4,hand2:5.0},
 commander:{arm:HVXR.wh,ab:4.4,gun:'pistol',pad:'gold',helm:'cap',cape:HVXR.cr,buckle:HVXR.gd[4],ox:.35,oy:.45,sc:1.1,hand:3.9}};
function hvxTroopDef(name){const C=HVXTROOP[name];if(!C)return;const nf=name==='engineer'?9:name==='sniper'?8:7;
 const s=defHi(name,(P,fr)=>hvxTroop(P,fr,C),nf);if(s)s.hvxK=name==='engineer'?'eng':name==='sniper'?'snp':'inf'}

// ===================== registration =====================
const HVX_LIST=['marine','medic','engineer','raider','flamer','arc','sniper','commander','mech','jeep','jeep2','probe','gunship','warhawk','dropship','aegis','mother'];
function hiVx(){for(const n in HVXTROOP){const s=SPR[n];if(s&&!s.hvxK)hvxTroopDef(n)}
 typeof hvxVehicles==='function'&&hvxVehicles()}
// 10_render drawEnt hook (and the Commander's): the hi frame for a VERTX unit; plain frames stay when hi art is off
function hvxFr(e,nm,fr,t,mv){const s=SPR[nm];if(!s||!s.hvxK||!hiOn(s))return fr;const k=s.hvxK,id=e.id||0;
 if(k==='fly')return((t*12+id)|0)%s.hiN;
 if(k==='veh')return fr;
 if(mv)return 1+((t*clamp(hvxSpd(e)*.45,6,14)+id*.37)|0)%4;
 if(k==='eng'&&!e.tgt&&(e.site&&!e.site.dead||e.tj))return 7+(((t*9+id)|0)&1);
 const S=e.s||e.d,cd=S.cd||1,tg=e.tgt&&!e.tgt.dead;
 if(e.aim>0)return k==='snp'?7:0;
 if(tg&&(e.type==='flamer'?e.cd>-.25:e.type==='medic'?e.cd>cd-.3:e.cd>cd-.1))return 5;
 return((t*.7+id*.31)%4<.22)?6:0}

// ===================== WALKER (mech, 14 x 11) =====================
// a reverse-knee assault walker: plated cockpit pod, cyan visor slit, missile rack on the back, twin shell cannon.
// Frames: 0 idle, 1-4 walk (heavy stomps), 5 fire (recoil + flash), 6 idle (lights blink).
const HVXMWALK=[[-.9,0,.95,0,0],[-1.45,.1,1.5,0,.22],[.35,.95,.05,0,-.12],[1.5,0,-1.45,.1,.22],[.05,0,.35,.95,-.12]];
function hvxMech(P,fr){const S=HVXR.st,G=HVXR.gm,wk=fr>=1&&fr<=4?HVXMWALK[fr]:HVXMWALK[0],bob=wk[4],fire=fr===5,rc=fire?-.45:0,io=G[0];
 const GY=10.4,hx=6.0,hy=6.35+bob,U=pts=>pts.map(p=>[p[0],p[1]+bob]),Y=v=>v+bob;
 const leg=(dx,lift,front)=>{const ax=hx+dx,ay=GY-.95-lift,k=hvxIK(hx,hy,ax,ay,1.95,2.05,1);
  const th=hvxM(P);hvxMC(P,th,hx,hy,k[0],k[1],.62);hvxF(P,th,S,{b:front?4.6:3.2,gx:.3});
  if(front){hvxLm(P,th,hx+.1,hy+.35,k[0]-.1,k[1]+.1,S[6]);const st=(x,y)=>((x+y)%Math.max(3,Math.round(P.q*.8)))<Math.max(2,P.q*.4);for(let y=th.y0;y<=th.y1;y++)for(let x=th.x0;x<=th.x1;x++)if(th[y*P.w+x]&&y>(th.y0+th.y1)/2&&st(x,y))P.px(x,y,HVXR.or[3])}
  const sh=hvxM(P);hvxMC(P,sh,k[0],k[1],ax,ay,.5);hvxF(P,sh,G,{b:front?4:3,gx:.3});
  hvxL(P,(hx+k[0])/2+.25,(hy+k[1])/2+.2,(k[0]+ax)/2+.35,(k[1]+ay)/2,front?G[6]:G[5]);// piston
  const kn=hvxM(P);hvxME(P,kn,k[0],k[1],.5,.5);hvxF(P,kn,S,{b:front?5:3.6,s:1});
  const ft=hvxM(P);hvxMP(P,ft,[[ax-.95,ay+.2],[ax+.75,ay+.15],[ax+1.45,ay+.55],[ax+1.5,ay+.98],[ax-1.15,ay+.98],[ax-1.2,ay+.6]]);hvxF(P,ft,front?S:G,{b:front?4:3.4,gy:.6});
  hvxLm(P,ft,ax-1.1,ay+.9,ax+1.45,ay+.9,G[1])};
 leg(wk[0],wk[1],0);
 // missile rack on the back
 {const m=hvxM(P);hvxMP(P,m,U([[.9,1.6],[3.3,1.3],[3.5,4.3],[1.1,4.5]]));hvxF(P,m,S,{b:3.4,gy:.4});
  for(const[tx,ty]of[[1.6,2.25],[2.6,2.15],[1.65,3.45],[2.65,3.35]]){const t=hvxM(P);hvxME(P,t,tx,Y(ty),.36,.36);hvxF(P,t,G,{b:1,hl:0,sh:0});hvxB(P,tx,Y(ty),HVXR.rd[fr===6?4:3],.22)}}
 // hull pod
 const hu=hvxM(P);hvxMP(P,hu,U([[2.7,2.1],[4.3,.95],[8.3,.85],[10.0,1.95],[10.35,4.2],[9.5,5.85],[4.1,6.15],[2.6,4.85]]));hvxF(P,hu,S,{b:4.8,gy:.4,s:.6});
 {const m=hvxM(P);hvxMP(P,m,U([[3.6,1.35],[8.1,1.12],[9.35,2.05],[4.0,2.45]]));hvxF(P,m,S,{b:6,gy:.3})}
 hvxLm(P,hu,3.0,Y(4.3),9.9,Y(4.0),S[2]);hvxLm(P,hu,6.2,Y(2.5),6.4,Y(4.15),S[3]);
 for(const[rx,ry]of[[3.4,3.0],[3.5,4.0],[5.8,2.9],[5.9,3.8]])hvxD(P,rx,Y(ry),S[7]);
 // visor slit (cyan) and a lamp
 {const v=hvxM(P);hvxMP(P,v,U([[7.5,2.65],[10.15,2.85],[10.1,3.7],[7.6,3.6]]));hvxAnd(v,hu);hvxF(P,v,HVXR.cy,{b:2.3,gy:1,hl:1.2});hvxLm(P,v,7.9,Y(2.8),9.9,Y(2.95),HVXR.cy[5])}
 // chevron
 hvxL(P,4.3,Y(3.1),4.9,Y(3.6),HVXR.cy[3]);hvxL(P,4.9,Y(3.6),4.3,Y(4.1),HVXR.cy[3]);
 // hip skirt with hazard band, hip joint
 {const m=hvxM(P);hvxMP(P,m,U([[4.0,4.75],[8.3,4.6],[8.05,6.35],[4.35,6.45]]));hvxF(P,m,G,{b:4.2,gy:.5,R2:HVXR.or,sel:(x,y)=>y>(m.y0+m.y1)/2&&((x+y)%Math.max(3,Math.round(P.q*.8)))<Math.max(2,P.q*.4)})}
 leg(wk[2],wk[3],1);
 {const m=hvxM(P);hvxME(P,m,hx,hy,.8,.8);hvxF(P,m,G,{b:4.5,s:1.2})}
 // twin cannon
 {const m=hvxM(P);hvxMP(P,m,U([[8.2,3.95],[10.9,3.85],[11.1,5.65],[8.35,5.75]]));hvxF(P,m,S,{b:4.4,gy:.5,io});hvxLm(P,m,8.4,Y(4.8),11,Y(4.75),S[2])}
 for(const by of[4.08,4.86]){const m=hvxM(P);hvxMR(P,m,10.9+rc,Y(by),2.35,.42);hvxF(P,m,G,{b:3.8,io});const z=hvxM(P);hvxMR(P,z,12.75+rc,Y(by-.08),.55,.58);hvxF(P,z,G,{b:2.4,io})}
 for(let i=0;i<4;i++)hvxD(P,8.7+i*.5,Y(5.45),HVXR.gd[i%2?3:4]);
 // antenna
 hvxL(P,4.1,Y(1.1),3.55,Y(.15),G[5]);
 P.outline(OUT_H,1);
 const blink=fr===6||fr===2;hvxB(P,3.55,Y(.2),blink?HVXR.rd[5]:HVXR.rd[3],.26);if(blink)hvxG(P,3.55,Y(.2),.7,HVXR.rd[3],.7);
 hvxG(P,9.2,Y(3.2),1.4,HVXR.cy[3],.35);
 hvxG(P,10.2,Y(2.35),.6,'#fff1cc',.8);hvxD(P,10.15,Y(2.35),'#ffffff');
 if(fire){hvxStar(P,13.55,Y(4.3),.75,'#fff7d0','#ffc23d','#ff7a1a');hvxStar(P,13.55,Y(5.08),.5,'#fff7d0','#ffc23d','#ff7a1a')}}

// ===================== SCOUT PROBE (7 x 7, flying) =====================
function hvxProbe(P,fr){const S=HVXR.st,G=HVXR.gm;
 for(const[x0,x1]of[[2.5,2.0],[4.5,5.0]]){const m=hvxM(P);hvxMC(P,m,x0,4.6,x1,6.0,.28);hvxF(P,m,G,{b:3.5})}
 const b=hvxM(P);hvxME(P,b,3.5,3.15,2.3,2.15);hvxF(P,b,S,{b:4.4,s:1.5});
 hvxLm(P,b,1.2,3.45,5.8,3.45,S[2]);hvxLm(P,b,3.0,1.0,2.6,5.3,S[3]);
 for(const[x,y]of[[2.0,2.4],[2.2,4.3],[4.0,1.5]])hvxD(P,x,y,S[7]);
 const ex=4.55+[0,.12,.22,.12][fr%4],e=hvxM(P);hvxME(P,e,ex,3.05,.95,.95);hvxF(P,e,G,{b:2,s:1});
 const l=hvxM(P);hvxME(P,l,ex+.08,3.05,.58,.58);hvxF(P,l,HVXR.rd,{b:fr%2?4:3.2,s:1,hl:1.5});
 hvxL(P,2.7,1.15,2.15,.25,G[5]);
 P.outline(OUT_H,1);
 hvxD(P,ex-.05,2.85,'#ffffff');hvxG(P,ex+.1,3.05,1.1,HVXR.rd[3],fr%2?.75:.5);
 hvxB(P,2.15,.3,fr<2?HVXR.cy[4]:HVXR.cy[2],.25);hvxG(P,3.5,6.4,1.1,HVXR.cy[3],.25+.1*(fr%2))}

// ===================== GUNSHIP (15 x 7, flying) =====================
function hvxGunship(P,fr){const S=HVXR.st,G=HVXR.gm,io=G[0],fl=[1,.75,.9,.6][fr%4];
 {const m=hvxM(P);hvxMP(P,m,[[.6,.45],[1.6,.35],[3.2,2.0],[1.6,2.3]]);hvxF(P,m,S,{b:4,gx:.4})}
 const hu=hvxM(P);hvxMP(P,hu,[[.9,2.05],[3.6,1.5],[7.6,1.0],[10.4,1.25],[12.6,2.15],[14.0,3.05],[12.9,3.85],[8.4,4.35],[3.6,3.9],[.9,3.05]]);hvxF(P,hu,S,{b:5,gy:.6,s:.4});
 hvxLm(P,hu,1.2,3.0,12.6,3.15,HVXR.cy[2]);hvxLm(P,hu,1.2,3.15,12.6,3.3,S[2]);
 {const per=Math.max(3,Math.round(P.q*.7));for(let y=hu.y0;y<=hu.y1;y++)for(let x=hu.x0;x<=Math.round(3.4*P.q);x++)if(hu[y*P.w+x]&&y<3*P.q&&((x+y)%per)<per/2)P.px(x,y,HVXR.or[3])}
 hvxLm(P,hu,6.0,1.1,6.0,4.3,S[3]);hvxLm(P,hu,9.0,1.15,9.2,4.2,S[3]);for(const x of[4.6,7.2,10.3])hvxD(P,x,1.9,S[7]);
 {const c=hvxM(P);hvxMP(P,c,[[8.9,1.35],[10.6,1.38],[12.25,2.22],[11.6,2.62],[9.1,2.55]]);hvxF(P,c,HVXR.cy,{b:2.2,gy:1,hl:1.3});hvxLm(P,c,9.4,1.6,10.3,1.6,'#ffffff')}
 // stub wing with two thruster nacelles
 {const m=hvxM(P);hvxMP(P,m,[[3.9,3.55],[10.1,3.5],[9.7,4.55],[4.3,4.6]]);hvxF(P,m,G,{b:4.3,gy:.5,io})}
 for(const nx of[5.2,8.9]){const m=hvxM(P);hvxMP(P,m,[[nx-.85,4.2],[nx+.85,4.2],[nx+.6,5.15],[nx-.6,5.15]]);hvxF(P,m,S,{b:3.8,io});hvxLm(P,m,nx-.6,5.0,nx+.6,5.0,G[1])}
 // chin cannon
 {const m=hvxM(P);hvxME(P,m,12.2,4.0,.58,.55);hvxF(P,m,G,{b:3.6,s:1,io});const b=hvxM(P);hvxMR(P,b,12.4,3.84,2.35,.36);hvxF(P,b,G,{b:3.8,io});hvxD(P,13.8,3.9,G[6])}
 P.outline(OUT_H,1);
 for(const nx of[5.2,8.9]){hvxG(P,nx,5.6,1.2*fl,HVXR.cy[3],.85);hvxL(P,nx-.3,5.3,nx+.3,5.3,HVXR.cy[4]);if(fl>.8)hvxD(P,nx,5.45,'#ffffff')}
 hvxG(P,.7,2.6,.9*fl,HVXR.cy[3],.6);
 hvxB(P,.75,.45,fr<2?HVXR.rd[4]:HVXR.rd[2],.24);hvxB(P,13.9,3.05,fr>=2?'#7cff4f':'#2fa83f',.2)}

// ===================== WARHAWK (20 x 11, flying) =====================
function hvxWarhawk(P,fr){const S=HVXR.st,G=HVXR.gm,io=G[0],fl=[1,.7,.9,.55][fr%4];
 // tail fins (far one darker)
 {const m=hvxM(P);hvxMP(P,m,[[4.0,.6],[5.2,.5],[7.9,2.8],[5.0,2.9]]);hvxF(P,m,S,{b:3,gx:.3})}
 {const m=hvxM(P);hvxMP(P,m,[[2.5,.35],[3.9,.3],[6.6,2.7],[3.4,2.85]]);hvxF(P,m,S,{b:4.6,gx:.4});hvxLm(P,m,2.7,.45,3.9,.4,HVXR.rd[3]);hvxLm(P,m,2.8,.6,4.0,.55,HVXR.rd[2])}
 const hu=hvxM(P);hvxMP(P,hu,[[1.2,3.0],[4.0,2.6],[10.2,2.45],[15.2,2.85],[19.5,4.25],[15.6,5.2],[10.0,5.65],[4.0,5.45],[1.2,4.95]]);hvxF(P,hu,S,{b:5,gy:.6,s:.35});
 hvxLm(P,hu,4.0,4.2,17.5,4.35,S[3]);hvxLm(P,hu,8.6,2.5,8.4,5.6,S[3]);hvxLm(P,hu,4.0,2.7,4.0,5.4,S[3]);for(const x of[5.2,7.0,11.0,13.0])hvxD(P,x,3.3,S[7]);
 // intake under the canopy
 {const m=hvxM(P);hvxMP(P,m,[[10.6,4.55],[14.8,4.6],[14.2,5.3],[10.8,5.45]]);hvxF(P,m,G,{b:1.5,hl:1})}
 {const c=hvxM(P);hvxMP(P,c,[[10.9,2.62],[13.3,2.55],[15.3,3.4],[14.6,3.85],[11.1,3.65]]);hvxF(P,c,HVXR.cy,{b:2.2,gy:1,hl:1.3});hvxLm(P,c,11.5,2.85,12.9,2.8,'#ffffff');hvxLm(P,c,13.0,2.6,13.2,3.75,G[2])}
 // engine nozzle
 {const m=hvxM(P);hvxMP(P,m,[[.35,3.1],[1.6,2.95],[1.6,5.05],[.35,4.85]]);hvxF(P,m,G,{b:3.2,io});const n=hvxM(P);hvxME(P,n,.7,3.98,.35,.65);hvxF(P,n,HVXR.or,{b:3+fl,hl:0,sh:0})}
 // near wing: swept back and down, red tip, cyan chevron, two missiles under it
 const wg=hvxM(P);hvxMP(P,wg,[[6.0,4.85],[10.8,4.95],[8.0,8.2],[5.0,9.85],[3.0,9.8],[4.6,7.6]]);hvxF(P,wg,S,{b:4.8,gy:.3,gx:.25,io,R2:HVXR.rd,sel:(x,y)=>y>8.95*P.q});
 hvxLm(P,wg,6.2,5.2,4.0,9.2,S[3]);hvxL(P,6.9,6.3,7.4,6.9,HVXR.cy[3]);hvxL(P,7.4,6.9,6.5,7.3,HVXR.cy[3]);
 for(const[mx,my,ln]of[[6.5,7.45,2.3],[5.2,8.85,2.0]]){const m=hvxM(P);hvxMC(P,m,mx,my,mx+ln,my,.26);hvxF(P,m,HVXR.wh,{b:4.4,io});hvxB(P,mx+ln+.1,my,HVXR.rd[3],.3)}
 P.outline(OUT_H,1);
 hvxG(P,.45,3.98,1.5*fl,HVXR.or[3],.9);hvxG(P,.5,3.98,.8*fl,'#fff1cc',.8);hvxD(P,.4,3.95,'#ffffff');
 hvxB(P,4.2,9.75,fr<2?HVXR.rd[5]:HVXR.rd[2],.24);hvxB(P,19.3,4.3,fr>=2?'#7cff4f':'#2fa83f',.2)}

// ===================== DROPSHIP (22 x 11): fr 0 closed, fr 1 unloading (bay open, red light) =====================
function hvxDrop(P,fr){const S=HVXR.st,G=HVXR.gm,io=G[0],op=fr===1;
 const strut=(x0,x1)=>{const m=hvxM(P);hvxMC(P,m,x0,6.6,x1,9.5,.32);hvxF(P,m,G,{b:3.6});const f=hvxM(P);hvxMP(P,f,[[x1-1.05,9.45],[x1+1.05,9.45],[x1+1.2,10.25],[x1-1.2,10.25]]);hvxF(P,f,G,{b:3.2,gy:.5})};
 strut(4.6,2.6);strut(17.4,19.4);
 const hu=hvxM(P);hvxMP(P,hu,[[1.0,6.4],[1.4,4.6],[3.6,2.35],[7.6,.95],[14.2,.9],[18.2,2.3],[20.6,4.5],[21.1,6.4]]);hvxF(P,hu,S,{b:5,gy:.5,s:.35});
 {const m=hvxM(P);hvxMP(P,m,[[5.2,1.55],[8.0,1.1],[14.0,1.05],[16.8,1.6],[14.2,2.1],[7.8,2.1]]);hvxF(P,m,S,{b:6.2})}
 hvxLm(P,hu,2.0,4.1,20.4,4.0,S[3]);hvxLm(P,hu,6.8,1.2,6.4,6.3,S[3]);hvxLm(P,hu,15.2,1.2,15.6,6.3,S[3]);
 for(let x=2.4;x<20;x+=1.6)hvxD(P,x,5.85,S[7]);
 for(let i=0;i<4;i++){const w=hvxM(P);hvxMR(P,w,3.3+i*.95,3.1,.55,.5);hvxF(P,w,HVXR.cy,{b:2.6,hl:1.2})}
 {const c=hvxM(P);hvxMP(P,c,[[16.1,2.45],[18.3,2.75],[19.9,4.55],[16.4,4.45]]);hvxAnd(c,hu);hvxF(P,c,HVXR.cy,{b:2.2,gy:1,hl:1.3});hvxLm(P,c,17.6,2.6,18.0,4.5,G[2]);hvxLm(P,c,16.5,2.8,17.2,2.85,'#ffffff')}
 // side door / open bay
 const dr=hvxM(P);hvxMR(P,dr,8.0,2.75,5.6,3.6);
 if(!op){hvxF(P,dr,S,{b:4.2,gy:.3});hvxLm(P,dr,10.8,2.8,10.8,6.3,S[2]);hvxB(P,11.4,4.4,HVXR.or[4],.3);
  const per=Math.max(3,Math.round(P.q*.7));for(let y=dr.y0;y<=dr.y1;y++)for(let x=dr.x0;x<=dr.x1;x++)if(dr[y*P.w+x]&&(x<dr.x0+per*.6||x>dr.x1-per*.6)&&((x+y)%per)<per/2)P.px(x,y,HVXR.or[3])}
 else{hvxF(P,dr,G,{b:1,hl:0,sh:0,f:(x,y)=>(y-2.75)*.35});for(let y=dr.y0;y<=dr.y1;y++)for(let x=dr.x0;x<=dr.x1;x++)if(dr[y*P.w+x])P.px(x,y,HVXR.rd[2],.18+.3*(y-dr.y0)/(dr.y1-dr.y0+1));
  const r=hvxM(P);hvxMP(P,r,[[8.0,6.3],[13.6,6.3],[15.0,8.7],[9.4,8.7]]);hvxF(P,r,G,{b:3.4,gy:.4,R2:HVXR.or,sel:(x,y)=>((x-y)%Math.max(3,Math.round(P.q*.8)))<P.q*.35});hvxLm(P,r,9.4,8.6,15,8.6,G[1])}
 // skirt with hazard stripes, thruster nozzles under it
 const sk=hvxM(P);hvxMR(P,sk,1.15,6.05,19.7,1.05);hvxF(P,sk,G,{b:3.4,gy:.4,R2:HVXR.or,sel:(x,y)=>!op&&((x+y)%Math.max(4,Math.round(P.q*1.1)))<P.q*.45});
 for(const nx of[5.0,17.0]){const m=hvxM(P);hvxMP(P,m,[[nx-1.0,7.0],[nx+1.0,7.0],[nx+.7,8.0],[nx-.7,8.0]]);hvxF(P,m,S,{b:3.4,io});hvxLm(P,m,nx-.65,7.85,nx+.65,7.85,HVXR.or[2])}
 hvxL(P,11,1.0,11.2,.2,G[5]);
 P.outline(OUT_H,1);
 if(op){for(let x=2.0;x<20.5;x+=2.2){hvxB(P,x,6.6,HVXR.rd[4],.3);hvxG(P,x,6.6,.7,HVXR.rd[3],.6)}hvxG(P,10.8,4.6,2.4,HVXR.rd[3],.35)}
 else for(let x=3.0;x<20;x+=4.2)hvxB(P,x,4.05,HVXR.cy[3],.22);
 for(const nx of[5.0,17.0]){hvxG(P,nx,8.15,1.1,HVXR.or[3],.7);hvxL(P,nx-.4,8.0,nx+.4,8.0,HVXR.or[5])}
 hvxB(P,11.2,.25,op?HVXR.rd[5]:HVXR.rd[3],.26);hvxG(P,11.2,.25,.8,HVXR.rd[3],op?.8:.4)}

// ===================== JEEP / JEEP MK II (18 x 11) =====================
// Live overlays drawn by 07j_watch keep their places: passenger heads in the open cabin (x 5..11, y 2..4), the MK II
// turret barrel from (2.5, 2.5). fr: hover glow pulse.
function hvxJeep(P,fr,lv){const S=HVXR.st,G=HVXR.gm,io=G[0],mk2=lv>=2;
 for(const px of[3.7,12.7]){const m=hvxM(P);hvxME(P,m,px,8.25,1.9,.62);hvxF(P,m,G,{b:3.4,s:.8});hvxLm(P,m,px-1.5,8.55,px+1.5,8.55,HVXR.cy[2])}
 // cabin recess with seat backs (the heads sit here), roll cage
 {const m=hvxM(P);hvxMR(P,m,4.3,3.45,8.0,.9);hvxF(P,m,G,{b:1.2,hl:.5,sh:0});for(const x of[5.5,8.5,11.2]){const s=hvxM(P);hvxMC(P,s,x-.6,3.15,x+.6,3.15,.32);hvxMR(P,s,x-.9,3.15,1.8,1.0);hvxF(P,s,HVXR.su,{b:3,gy:.6})}}
 // hull
 const hu=hvxM(P);hvxMP(P,hu,[[.75,4.15],[2.0,3.85],[4.3,3.9],[4.4,4.3],[12.3,4.3],[12.6,3.95],[15.6,4.5],[17.25,5.55],[16.9,7.45],[1.4,7.65],[.65,6.4]]);
 hvxF(P,hu,S,{b:mk2?5.2:5,gy:.55});
 // cyan band, hazard chevrons on the nose, armour plates, rivets
 const bd=hvxM(P);hvxMR(P,bd,2.2,5.95,11.0,.5);hvxAnd(bd,hu);hvxF(P,bd,HVXR.cy,{b:2.4,hl:1});
 {const per=Math.max(3,Math.round(P.q*.75));for(let y=hu.y0;y<=hu.y1;y++)for(let x=Math.round(14.6*P.q);x<=hu.x1;x++)if(hu[y*P.w+x]&&y>=6.0*P.q&&y<7.1*P.q&&((x-y)%per)<per/2)P.px(x,y,HVXR.or[3])}
 hvxLm(P,hu,1.0,7.0,16.8,7.05,S[2]);hvxLm(P,hu,8.2,4.4,8.1,7.5,S[3]);for(let x=2;x<16;x+=2.3)hvxD(P,x,4.85,S[7]);
 if(mk2){const m=hvxM(P);hvxMP(P,m,[[4.6,6.55],[11.6,6.55],[11.3,7.55],[4.9,7.55]]);hvxF(P,m,S,{b:6,gy:.3});for(const x of[5.2,7.6,10.0,11.0])hvxD(P,x,6.95,S[2])}
 // roll cage
 {const m=hvxM(P);hvxMC(P,m,4.05,1.25,12.25,1.25,.24);hvxMC(P,m,4.05,1.25,4.05,4.0,.24);hvxMC(P,m,12.25,1.25,12.25,4.0,.22);hvxMC(P,m,8.1,1.25,8.1,2.6,.18);hvxF(P,m,G,{b:4.6,io})}
 // windshield
 {const w=hvxM(P);hvxMP(P,w,[[12.55,2.05],[13.2,1.95],[14.95,3.95],[12.9,4.05]]);hvxF(P,w,HVXR.cy,{b:2.4,gy:.8,hl:1.4,io});hvxL(P,13.1,2.3,13.4,3.3,'#ffffff')}
 // rear: MK I cargo crate, MK II robot turret housing
 if(!mk2){const c=hvxM(P);hvxMR(P,c,1.35,2.45,2.5,1.5);hvxF(P,c,HVXR.bn,{b:3.4,gy:.4});hvxLm(P,c,1.4,3.2,3.8,3.2,HVXR.bn[1]);hvxLm(P,c,2.6,2.5,2.6,3.9,HVXR.bn[1])}
 else{const r=hvxM(P);hvxMR(P,r,1.3,3.05,2.6,.95);hvxF(P,r,G,{b:3.2,io});const d=hvxM(P);hvxME(P,d,2.55,2.55,1.25,1.0);hvxF(P,d,S,{b:5.4,s:1.2,io});hvxLm(P,d,1.4,2.95,3.7,2.95,S[3])}
 P.outline(OUT_H,1);
 const g=fr?1:.75;for(const px of[3.7,12.7]){hvxG(P,px,9.05,1.5*g,HVXR.cy[3],.7);hvxL(P,px-1.1,8.95,px+1.1,8.95,fr?HVXR.cy[5]:HVXR.cy[4])}
 hvxG(P,16.95,5.75,1.1,'#fff1cc',.85);hvxB(P,16.95,5.75,'#ffffff',.26);
 hvxB(P,.85,6.25,HVXR.rd[4],.26);hvxG(P,.85,6.25,.6,HVXR.rd[3],.6);
 if(mk2)hvxG(P,2.55,2.55,.9,HVXR.cy[3],.3)}

function hvxVehicles(){const reg=(n,fn,nf,k)=>{const s=SPR[n];if(!s||s.hvxK)return;const r=defHi(n,fn,nf);if(r)r.hvxK=k};
 reg('mech',hvxMech,7,'inf');reg('probe',hvxProbe,4,'fly');reg('gunship',hvxGunship,4,'fly');reg('warhawk',hvxWarhawk,4,'fly');
 reg('dropship',hvxDrop,2,'veh');reg('jeep',(P,fr)=>hvxJeep(P,fr,1),2,'veh');reg('jeep2',(P,fr)=>hvxJeep(P,fr,2),2,'veh');
 typeof hvxShips==='function'&&hvxShips()}

// ===================== AEGIS (44 x 21) and MOTHERSHIP (126 x 44): the orbit view =====================
function hvxAegis(P,fr){const S=HVXR.st,G=HVXR.gm,io=G[0],fl=fr?1:.7;
 for(const ex of[8,36]){const m=hvxM(P);hvxME(P,m,ex,16.9,3.0,1.75);hvxF(P,m,G,{b:3.4,s:1});const n=hvxM(P);hvxME(P,n,ex,17.9,1.6,.7);hvxF(P,n,HVXR.or,{b:3+fl,hl:0,sh:0})}
 const hu=hvxM(P);hvxME(P,hu,22,13.2,20.6,5.0);hvxF(P,hu,S,{b:3.9,s:1.25,d:1});
 {const m=hvxM(P);hvxME(P,m,22,15.3,15.5,2.6);hvxAnd(m,hu);hvxF(P,m,S,{b:2.3,gy:.3,hl:0,d:1})}
 {const m=hvxM(P);hvxMR(P,m,1.4,12.45,41.2,1.25);hvxAnd(m,hu);hvxF(P,m,G,{b:2.4,hl:.5});for(let x=4;x<41;x+=2.6)hvxB(P,x,13.05,(Math.round(x/2.6)+fr)%3?HVXR.cy[3]:HVXR.cy[5],.3)}
 const dk=hvxM(P);hvxME(P,dk,22,10.2,12.2,3.4);hvxF(P,dk,S,{b:4.8,s:1.1,d:1});
 for(const a of[-.6,-.2,.2,.6])hvxLm(P,dk,22+a*4,8.0,22+a*14,12.6,S[3]);
 for(const x of[12,17,27,32])hvxD(P,x,10.6,S[7]);
 // pylons
 for(const px of[10,34]){const m=hvxM(P);hvxMP(P,m,[[px-1.0,11.6],[px+1.0,11.6],[px+.55,2.0],[px-.55,2.0]]);hvxF(P,m,S,{b:5,gx:.5,io});
  for(let y=4;y<11;y+=2.2)hvxLm(P,m,px-1,y,px+1,y,S[2]);const b=hvxM(P);hvxMR(P,b,px-1.25,10.6,2.5,1.0);hvxF(P,b,G,{b:3.2,R2:HVXR.or,sel:(x,y)=>(x+y)%Math.max(3,Math.round(P.q*.7))<P.q*.35});
  const t=hvxM(P);hvxME(P,t,px,1.6,.75,.75);hvxF(P,t,HVXR.cy,{b:3+fl,s:1})}
 // emitter dish on its column
 {const m=hvxM(P);hvxMR(P,m,20.9,5.4,2.2,4.6);hvxF(P,m,G,{b:3.8,gx:.6})}
 {const m=hvxM(P);hvxME(P,m,22,4.6,6.7,2.4);hvxF(P,m,G,{b:3.6,gy:.6});const n=hvxM(P);hvxME(P,n,22,3.9,5.6,1.25);hvxF(P,n,HVXR.cy,{b:2.4+fl,s:1,hl:.5})}
 hvxL(P,22,3.6,22,.5,S[6]);
 {const m=hvxM(P);hvxME(P,m,22,15.0,3.2,1.5);hvxF(P,m,HVXR.cy,{b:3,s:1.2})}
 P.outline(OUT_H,1);
 for(const ex of[8,36])hvxG(P,ex,18.3,2.2*fl,HVXR.or[3],.75);
 for(const px of[10,34]){hvxG(P,px,1.6,1.6*fl,HVXR.cy[3],.7);hvxD(P,px-.2,1.3,'#ffffff')}
 hvxG(P,22,3.8,3.4,HVXR.cy[3],.25+.15*fl);hvxB(P,22,.5,fr?'#ffffff':HVXR.cy[4],.3);hvxG(P,22,15.0,2.4,HVXR.cy[3],.5);
 hvxB(P,3.0,13.7,HVXR.rd[fr?4:3],.3);hvxB(P,41.0,13.7,HVXR.rd[fr?3:4],.3)}
function hvxMother(P,fr){const S=HVXR.st,G=HVXR.gm,io=G[0],fl=fr?1:.7,cx=63;
 const eng=()=>{for(const ex of[15,35,91,111]){const m=hvxM(P);hvxME(P,m,ex,35.0,4.6,2.6);hvxF(P,m,G,{b:3.4,s:1,d:1,io});const n=hvxM(P);hvxME(P,n,ex,36.2,2.9,1.1);hvxF(P,n,HVXR.or,{b:3+fl,hl:0,sh:0})}};
 // main hull lens, underside, rim band with window lights
 const hu=hvxM(P);hvxME(P,hu,cx,26.4,61.6,12.3);hvxF(P,hu,S,{b:3.7,s:1.3,d:1});
 {const m=hvxM(P);hvxME(P,m,cx,30.5,50,6.5);hvxAnd(m,hu);hvxF(P,m,S,{b:2.2,gy:.15,hl:0,d:1})}
 for(let i=-7;i<=7;i++){const a=i/7.5;hvxLm(P,hu,cx+a*22,20,cx+a*60,27.5+Math.abs(a)*2.5,S[2])}
 {const m=hvxM(P);hvxMR(P,m,2,25.2,122,1.8);hvxAnd(m,hu);hvxF(P,m,G,{b:2.4,hl:.6})}
 for(let x=8;x<119;x+=3.2)hvxB(P,x,26.1,(Math.round(x/3.2)+fr*2)%5?HVXR.cy[3]:HVXR.cy[5],.32);
 // mid tier with a window row and hangar bays
 const md=hvxM(P);hvxME(P,md,cx,18.4,40.6,9.0);hvxF(P,md,S,{b:4.4,s:1.2,d:1});
 for(let i=-5;i<=5;i++){const a=i/5.5;hvxLm(P,md,cx+a*12,11,cx+a*40,21,S[3])}
 for(let x=30;x<97;x+=3.6)hvxB(P,x,19.0,HVXR.cy[(Math.round(x/3.6)+fr)%4?2:4],.28);
 for(const bx of[40,78]){const m=hvxM(P);hvxMR(P,m,bx,21.0,8,2.6);hvxF(P,m,G,{b:1,hl:0,sh:0,f:(x,y)=>(y-21)*.4});hvxLm(P,m,bx,23.3,bx+8,23.3,HVXR.or[3]);for(let k=0;k<3;k++)hvxB(P,bx+1.6+k*2.4,21.6,HVXR.or[4],.22)}
 eng();
 // turret sockets (the guns are drawn live on top)
 for(const[tx,ty]of[[27.5,13.2],[96.5,13.2],[12,26.6],[112,26.6]]){const m=hvxM(P);hvxME(P,m,tx,ty,2.4,1.2);hvxF(P,m,G,{b:2.2})}
 // bridge dome
 const dm=hvxM(P);hvxME(P,dm,cx,11.4,14.5,6.4);hvxF(P,dm,S,{b:5,s:1.3,d:1});
 {const m=hvxM(P);hvxMR(P,m,cx-11,11.2,22,1.6);hvxAnd(m,dm);hvxF(P,m,HVXR.cy,{b:2.6,gy:.5,hl:1});hvxLm(P,m,cx-9,11.5,cx-3,11.5,'#ffffff')}
 hvxL(P,cx,5.2,cx,1.2,S[6]);hvxL(P,cx-6,6.5,cx-7.5,3.0,S[5]);
 // chevrons on the hull flanks
 for(const s of[-1,1]){const x=cx+s*44;hvxL(P,x-1.5,22.5,x,24,HVXR.cy[3]);hvxL(P,x,24,x+1.5,22.5,HVXR.cy[3])}
 // reactor core
 {const m=hvxM(P);hvxME(P,m,cx,31.4,7.6,4.7);hvxF(P,m,G,{b:2.5,s:1});const n=hvxM(P);hvxME(P,n,cx,31.4,5.8,3.4);hvxF(P,n,HVXR.cy,{b:3,s:1.4})}
 P.outline(OUT_H,1);
 for(const ex of[15,35,91,111])hvxG(P,ex,36.3,3.2*fl,HVXR.or[3],.7);
 hvxG(P,cx,31.4,6,HVXR.cy[3],.35+.15*fl);hvxD(P,cx-2.5,29.8,'#ffffff');
 hvxB(P,cx,1.2,fr?HVXR.rd[5]:HVXR.rd[3],.4);hvxG(P,cx,1.2,1.5,HVXR.rd[3],fr?.8:.4);
 hvxB(P,2.4,26.6,HVXR.rd[4],.34);hvxB(P,123.6,26.6,'#7cff4f',.34)}
// the ships live only in the orbit view: their paintings are kept off the world's paint-ahead (hiWarm) and cached here
function hvxShips(){for(const[n,fn]of[['aegis',hvxAegis],['mother',hvxMother]]){const s=SPR[n];if(!s||s.hvxK)continue;s.hvxP=fn;s.hvxN=2;s.hvxC={};s.hvxK='ship'}}
// the orbit view (07s_space spSpr) draws on the world canvas at sc canvas pixels per sprite pixel: hi art painted at q
function hvxSpPaint(s,q,fr){if(!s.hvxP)return hiPaint(s,q,fr);const P=new HP(s.w*q,s.h*q);P.q=q;try{s.hvxP(P,fr)}catch(e){if(!hvxSpPaint.err){hvxSpPaint.err=1;console.error(e)}}return P.cv()}
function hvxSpS(s,fr,left,white,q){const n=s.hvxP?s.hvxN:s.hiN,H=s.hvxP?s.hvxC:s.hq;fr=((fr|0)%n+n)%n;const C=H[q]||(H[q]={f:[],l:[],w:[],wl:[]}),f=C.f[fr]||(C.f[fr]=hvxSpPaint(s,q,fr));if(!left&&!white)return f;
 if(!white)return C.l[fr]||(C.l[fr]=flipC(f));const A=left?C.wl:C.w;return A[fr]||(A[fr]=tintC(left?(C.l[fr]||(C.l[fr]=flipC(f))):f,'#ffffff'))}
// 07s_space spSpr hook: draw sprite s centred on x,y at scale sc with its hi art (true = drawn). The VERTX paintings take any
// scale (q = sc to the nearest 0.05, drawn 1:1, crisp); other hi art needs a whole q of 2 or more.
function hvxSpDraw(c,s,fr,x,y,sc,left,white){if(OPT.hib===0||!(s.hiF||s.hvxP))return false;
 if(s.hvxK){if(sc<.9)return false;const q=clamp(Math.round(sc*20)/20,1,HIQX),img=hvxSpS(s,fr,left,white,q);c.drawImage(img,Math.round(x-img.width/2),Math.round(y-img.height/2));return true}
 if(sc<1.5)return false;const w=Math.round(s.w*sc),h=Math.round(s.h*sc);c.drawImage(hvxSpS(s,fr,left,white,clamp(Math.round(sc),2,HIQX)),Math.round(x-w/2),Math.round(y-h/2),w,h);return true}

// ===================== live overlays in hi art =====================
// 07j_watch jeepDraw hooks: the passengers as tiny helmets (instead of 1-pixel blocks) and the MK II turret barrel,
// placed with the same sub-pixel origin the hi sprite uses (true = drawn).
const HVXHC={};
function hvxHelm(col,vis,q,left,white){const k=col+vis+q+(left?'l':'r')+(white?'w':'');let c=HVXHC[k];if(c)return c;
 const P=new HP(Math.ceil(1.5*q)+2,Math.ceil(2.0*q)+2);P.q=q;const o=1/q,R=hpRamp(col,6);
 const n=hvxM(P);hvxMR(P,n,.1+o,1.25+o,1.3,.75);hvxF(P,n,HVXR.su,{b:2.4,gy:.6,hl:1});
 const m=hvxM(P);hvxME(P,m,.72+o,.78+o,.6,.66);hvxF(P,m,R,{b:3.2,s:1.4,hl:1});
 const v=hvxM(P);hvxMR(P,v,.85+o,.62+o,.55,.38);hvxAnd(v,m);hvxF(P,v,hpRamp(vis,5),{b:2.4,gy:.8});
 P.outline(OUT_H,1);c=P.cv();if(left)c=flipC(c);if(white)c=tintC(c,'#ffffff');return HVXHC[k]=c}
function hvxJeepPas(s,x,yy,left,wh,L,J){if(!hiOn(s))return false;const q=hiQ(),X0=hiR(x-s.w/2),Y0=hiR(yy-s.h+1),hy=Y0+J.hy+1;
 const put=(px,col,vis)=>{const c=hvxHelm(col,vis,q,left,wh),cx=left?X0+s.w-1-px-.5:X0+px+1.5;ctx.drawImage(c,cx-c.width/q/2,hy+2.1-c.height/q,c.width/q,c.height/q)};
 if(L)for(let i=Math.min(L.length,J.hx.length)-1;i>=0;i--)put(J.hx[i],WHEAD[L[i].type]||'#a9c1d9','#1b2638');
 put(J.dx,'#a9c1d9','#4fe3ff');return true}
function hvxJeepGun(e,s,x,yy,left,wh,J,t){if(!hiOn(s))return false;const X0=hiR(x-s.w/2),Y0=hiR(yy-s.h+1),tx=left?X0+s.w-1-J.tx-.5:X0+J.tx+1.5,ty=Y0+J.ty+1.5,a=e.ta||(left?Math.PI:0),c=Math.cos(a),sn=Math.sin(a)*.6,u=1/ZM.k;
 ctx.lineCap='butt';ctx.strokeStyle=wh?'#ffffff':OUT_H;ctx.lineWidth=.62+u*2;ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(tx+c*3.4,ty+sn*3.4);ctx.stroke();
 ctx.strokeStyle=wh?'#ffffff':'#7f9fbe';ctx.lineWidth=.62;ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(tx+c*3.3,ty+sn*3.3);ctx.stroke();
 ctx.strokeStyle=wh?'#ffffff':'#d9ebff';ctx.lineWidth=u;ctx.beginPath();ctx.moveTo(tx,ty-.2);ctx.lineTo(tx+c*3.2,ty-.2+sn*3.2);ctx.stroke();
 const fire=e.tt&&!e.tt.dead&&((t*8)|0)%2;ctx.fillStyle=wh?'#ffffff':fire?'#ff3b4a':'#4fe3ff';ctx.fillRect(tx-.4,ty-.4,.8,.8);
 if(fire){ctx.fillStyle='#fff7d0';ctx.fillRect(tx+c*3.6-.35,ty+sn*3.6-.35,.7,.7)}return true}
// 07i_elite elDrawDom hook: the pink dominion tint over hi art, cut from the hi painting itself so it fits it (true = drawn)
const HVXTW=new WeakMap();
function hvxTint(s,fr,x,y,left,t,e){if(!hiOn(s))return false;const c=hiS(s,fr,left,false);let k=HVXTW.get(c);if(!k){k=tintC(c,'#ff5fae');HVXTW.set(c,k)}
 ctx.globalAlpha=.3+.2*Math.sin(t*8+e.id);ctx.drawImage(k,hiR(x-s.w/2),hiR(y-s.h+1),s.w,s.h);ctx.globalAlpha=1;return true}
