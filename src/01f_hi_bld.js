// ===================== 01f_hi_bld: HI-BIT art for every structure (both sides) =====================
// hiBld() registers a detailed painting (defHi, see 01c_hi.js) for every structure sprite: VERTX command post, CP MK II,
// Command Citadel, turret I-III (+ separate rotating heads), outpost, shield pylon, fences and gates, watch tower I-II;
// brood hive heart (+ ascended), brood sac, gut pit, spore tower I-III, gene pool (+ ascendant), burrow.
// Painting is lazy and cached per zoom scale q (01c_hi.js). Each structure paints its static body ONCE per q (hbBase) and
// every animation frame copies it and adds only what moves (lights, dishes, pulses), so extra frames are cheap.
// Draw-side hooks (all guarded, all fall back to the plain look when the hi art is off):
//   hbFrS(name,fr0,t,id)            frame to draw: the hi frame count at the hi frame rate, else the plain frame fr0
//   hbSite(e,sn,x,fy,t,wh)->bool   a structure under construction (VERTX: hologram + scaffold rising; brood: a fleshy bud)
//   hbDmg(e,sn,x,fy,t)             damage on a hurt structure (scorch, cracks, smoke / wounds, ooze)
//   hbTurret(e,lv,x,y,t,wh)->bool  turret base + a rotating head sprite (16 directions) instead of the line barrels
// Helpers are prefixed hb (painters) and HB (data). Colours are rgb arrays (fast in HP.px).
function hkRm(a){return a.map(hpC)}
const HBP={
 // VERTX
 st:hkRm(['#0c0b1a','#151a2e','#1e2842','#283752','#334663','#425a78','#56718f','#6e8aa8','#8ca6c0','#afc6da','#d6e4f0','#f6fbff']),
 gm:hkRm(['#08070f','#10111c','#181b2a','#22273a','#2e364d','#3d4862','#4f5c78']),
 hz:hkRm(['#3a1c06','#7a420c','#bc7414','#eda222','#ffc23d','#ffe14d','#fff3a8']),
 cy:hkRm(['#061e2c','#0c3c52','#14607c','#2096b8','#4fe3ff','#a2f4ff','#eafeff']),
 rd:hkRm(['#22030c','#5a0c1a','#9a1828','#d82838','#ff3b4a','#ff8c8c','#ffe4e4']),
 cn:hkRm(['#0f0e15','#18171f','#211f29','#2b2934','#363341','#43404f','#535061','#686477','#807c8e']),
 sb:hkRm(['#241a10','#3e3020','#5c4a30','#7c6a4a','#9c8a64','#b8a67e','#d0c098','#e6dab8']),
 // BROOD
 fl:hkRm(['#160418','#28082c','#3e0f3c','#55184f','#6f2262','#8c2c74','#ac3a86','#cc4f98','#ea6dad','#ff9cc8','#ffd2e6']),
 ch:hkRm(['#0c0416','#180a28','#26103c','#341852','#432268','#552e80','#6a3c9a','#8252b4','#9c6ccc','#bf96e6']),
 ac:hkRm(['#061a0c','#0e3618','#185226','#227234','#2e9440','#45be48','#6aea4c','#9cff72','#cfff9c','#f0ffd8']),
 bn:hkRm(['#241a14','#3e3022','#5e4c36','#7e6c50','#9e8c6a','#bcab84','#d6c79e','#ebdfbc','#fff4d8']),
 cr:hkRm(['#100414','#1a0820','#260c2c','#321238','#401846','#521f56']),
 vn:hkRm(['#22051e','#6a2270','#8a3a8a','#c47ac0'])};
const HBW=hpC('#ffffff'),HBK0=hpC('#05030a');
// the light: from the upper left, a little in front
const HKLX=-.45,HKLY=-.6,HKLZ=.66;
// tone t (0..1) on ramp R with an ordered-dither band between neighbours (crisp bands, a pixel-art transition)
function hbT(R,t,x,y){const n=R.length-1;if(!(t>0))return R[0];if(t>=1)return R[n];const f=t*n;let i=f|0;const fr=f-i;
 if(fr>.7)i++;else if(fr>.3&&hpDith(x,y)<(fr-.3)/.4)i++;return R[i]}
function hbN(x,y,s){return hsh(x*7+(s|0)*131,y*13+(s|0)*71)}
// static body of a structure: painted once per q (and size) into a cache, then copied into P
const HBK=new Map();
function hbBase(key,P,fn){const k=key+'|'+P.q;let B=HBK.get(k);if(!B||B.w!==P.w||B.h!==P.h){B=new HP(P.w,P.h);B.q=P.q;fn(B);HBK.set(k,B)}P.d.set(B.d);return B}
// ---------------- primitives (world units in, hi pixels out) ----------------
// shaded ellipsoid; o.amb ambient, o.fl flatness (0..1: lower = flatter top), o.sp specular threshold, o.ao bottom shade,
// o.n noise, o.s seed, o.tm tone map (t)->t
function hbEll(P,cx,cy,rx,ry,R,o){o=o||{};const q=P.q,amb=o.amb===undefined?.2:o.amb,fl=o.fl===undefined?1:o.fl,sp=o.sp||0,ao=o.ao===undefined?.35:o.ao,nn=o.n||0,sd=o.s|0,tm=o.tm;
 P.ell(cx*q,cy*q,rx*q,ry*q,(x,y,nx,ny)=>{const d=Math.min(1,nx*nx+ny*ny),nz=Math.sqrt(1-d)*fl+.0001,m=Math.hypot(nx,ny,nz),l=(HKLX*nx+HKLY*ny+HKLZ*nz)/m;
  let t=amb+(1-amb)*Math.max(0,l);if(ny>.45)t-=(ny-.45)*ao;if(nn)t+=(hbN(x,y,sd)-.5)*nn;if(tm)t=tm(t,x,y,nx,ny);if(sp&&l>1-sp)return R[R.length-1];return hbT(R,t,x,y)})}
// flat rectangle [x0,x1) x [y0,y1) in world units, colour or fn(x,y,u,v) with u,v 0..1 across it
function hbRect(P,x0,y0,x1,y1,c){const q=P.q,X0=Math.round(x0*q),Y0=Math.round(y0*q),X1=Math.round(x1*q),Y1=Math.round(y1*q),w=Math.max(1,X1-X0),h=Math.max(1,Y1-Y0);
 for(let y=Y0;y<Y0+h;y++)for(let x=X0;x<X0+w;x++)P.px(x,y,typeof c==='function'?c(x,y,(x-X0+.5)/w,(y-Y0+.5)/h):c)}
function hbPoly(P,pts,c){const q=P.q;P.poly(pts.map(p=>[p[0]*q,p[1]*q]),c)}
function hbLine(P,x0,y0,x1,y1,c,a){const q=P.q;P.line(x0*q,y0*q,x1*q,y1*q,c,a)}
// a thick line (width w world px) with a light edge on the upper-left side
function hbBar(P,x0,y0,x1,y1,w,R,t){const q=P.q,dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy)||1,nx=-dy/l*w/2,ny=dx/l*w/2;t=t===undefined?.5:t;
 hbPoly(P,[[x0+nx,y0+ny],[x1+nx,y1+ny],[x1-nx,y1-ny],[x0-nx,y0-ny]],(x,y)=>{const s=((x/q-x0)*nx+(y/q-y0)*ny)/(w*w/4);return hbT(R,t-s*.22*(nx*HKLX+ny*HKLY>0?-1:1),x,y)})}
// a lamp: a bright core with a soft additive glow (R: a light ramp; on=0 dim)
function hbLamp(P,x,y,R,on,r){const q=P.q,X=Math.floor(x*q),Y=Math.floor(y*q),n=R.length-1,s=Math.max(1,Math.round(q/3));
 if(on){P.glow(X+s/2,Y+s/2,(r||1.6)*q,R[n-2],.9);P.rect(X,Y,s,s,R[n]);if(s>1)P.px(X,Y,HBW)}else{P.rect(X,Y,s,s,R[2]);P.px(X,Y,R[3])}}
// small rivet / bolt head
function hbBolt(P,x,y,R){const q=P.q,X=Math.floor(x*q),Y=Math.floor(y*q);R=R||HBP.st;if(q>=5){P.px(X,Y,R[9]);P.px(X+1,Y,R[7]);P.px(X,Y+1,R[6]);P.px(X+1,Y+1,R[2])}else{P.px(X,Y,R[9]);P.px(X+1,Y+1,R[2])}}
// engraved seam: a dark hi-pixel line with a lit line below / right of it
function hbSeamH(P,x0,x1,y,R){R=R||HBP.st;const q=P.q,Y=Math.round(y*q);for(let x=Math.round(x0*q);x<Math.round(x1*q);x++){if(!P.on(x,Y))continue;P.px(x,Y,R[2]);P.px(x,Y+1,R[7])}}
function hbSeamV(P,x,y0,y1,R){R=R||HBP.st;const q=P.q,X=Math.round(x*q);for(let y=Math.round(y0*q);y<Math.round(y1*q);y++){if(!P.on(X,y))continue;P.px(X,y,R[2]);P.px(X+1,y,R[6])}}
// diagonal hazard stripes inside a rect (or inside the opaque pixels of a rect when m=1)
function hbHaz(P,x0,y0,x1,y1,o){o=o||{};const q=P.q,per=Math.max(4,Math.round((o.per||2)*q)),Y=P.u(y0),H=P.u(y1)-Y;
 hbRect(P,x0,y0,x1,y1,(x,y,u,v)=>{if(o.m&&!P.on(x,y))return null;const k=((x+y)%per+per)%per<per/2,sh=v<.25?.15:v>.75?-.18:0;return k?hbT(HBP.hz,.66+sh,x,y):hbT(HBP.gm,.35+sh,x,y)})}
// a dark glass window with a cyan glow at the bottom and a diagonal reflection
function hbWin(P,x0,y0,x1,y1,lit,R){R=R||HBP.cy;const q=P.q,X0=P.u(x0)|0,X1=P.u(x1)|0;
 hbRect(P,x0,y0,x1,y1,(x,y,u,v)=>{const ref=Math.abs((x-X0)-(1-v)*(X1-X0)*.6-(X1-X0)*.2)<Math.max(1,q*.35);if(ref&&v<.8)return R[lit?6:4];
  if(u<.08||v<.1)return HBP.gm[1];return hbT(R,(lit?.25:.08)+v*(lit?.55:.3),x,y)})}
// lattice mast from (x,y1) up to (x,y0) with cross bars
function hbMast(P,x,y0,y1,w){const q=P.q;w=w||1;const X=Math.round(x*q),W=Math.max(2,Math.round(w*q)),R=HBP.st;
 for(let y=Math.round(y0*q);y<=Math.round(y1*q);y++){P.px(X-(W>>1),y,R[8]);P.px(X-(W>>1)+W-1,y,R[3]);for(let i=1;i<W-1;i++)if(((y+i)%Math.max(3,W))===0||((y-i)%Math.max(3,W))===0)P.px(X-(W>>1)+i,y,R[5])}}
// a satellite dish facing angle a (radians, 0 = toward the viewer's right), radius r, on a small yoke at (cx,cy)
function hbDish(P,cx,cy,r,a){const q=P.q,ca=Math.cos(a),sa=Math.sin(a),rx=r*(.25+.75*Math.abs(ca)),ry=r*.62,face=sa>-.2;
 hbEll(P,cx,cy,rx,ry,HBP.st,{amb:.35,fl:.5,tm:(t,x,y,nx,ny)=>{const rim=nx*nx+ny*ny>.62;return rim?t+.25:face?.55-ny*.2+nx*ca*.15:.3+t*.3}});
 // feed horn on struts out of the dish face
 const fx=cx+ca*r*.15,fy=cy+(face?.1:-.15)*r,hx=cx+ca*r*.75,hy=cy-r*.35*(face?1:.4);hbLine(P,fx-rx*.5,fy+ry*.3,hx,hy,HBP.st[3]);hbLine(P,fx+rx*.5,fy+ry*.3,hx,hy,HBP.st[3]);
 P.px(Math.floor(hx*q),Math.floor(hy*q),HBP.st[10]);P.px(Math.floor(hx*q)+1,Math.floor(hy*q),HBP.st[6])}
// sandbag pile: rows of rounded tan bags (rows from the bottom up), x0..x1 at ground y1
function hbBags(P,x0,x1,y1,rows,s){const q=P.q;s=s|0;for(let r=0;r<rows;r++){const y=y1-.8-r*1.15,off=(r%2)*.75,n=Math.max(1,Math.floor((x1-x0-off-r*.4)/1.5));
  for(let i=0;i<n;i++){const cx=x0+off+r*.2+.75+i*1.5;hbEll(P,cx,y,.85,.62,HBP.sb,{amb:.3,n:.08,s:s+i+r*7,ao:.5})}}}
// ---------------- organic primitives (brood) ----------------
// a lumpy shaded blob: the radius wobbles with angle (seed s, wob amount, k lobes)
function hbBlob(P,cx,cy,rx,ry,R,o){o=o||{};const q=P.q,sd=o.s|0,wob=o.wob===undefined?.12:o.wob,k=o.k||5,amb=o.amb===undefined?.18:o.amb,sp=o.sp===undefined?.06:o.sp,nn=o.n===undefined?.1:o.n,ao=o.ao===undefined?.4:o.ao,tm=o.tm;
 const ph=hbN(sd,3,sd)*TAU,ph2=hbN(sd,9,sd)*TAU;const X0=Math.floor((cx-rx*1.2)*q),X1=Math.ceil((cx+rx*1.2)*q),Y0=Math.floor((cy-ry*1.2)*q),Y1=Math.ceil((cy+ry*1.2)*q);
 for(let y=Y0;y<=Y1;y++)for(let x=X0;x<=X1;x++){const nx=(x+.5-cx*q)/(rx*q),ny=(y+.5-cy*q)/(ry*q),an=Math.atan2(ny,nx),rr2=1+wob*(Math.sin(an*k+ph)*.6+Math.sin(an*(k+3)+ph2)*.4),d=Math.hypot(nx,ny)/rr2;
  if(d>1)continue;const nz=Math.sqrt(Math.max(0,1-d*d))+.0001,mx=nx/rr2,my=ny/rr2,m=Math.hypot(mx,my,nz),l=(HKLX*mx+HKLY*my+HKLZ*nz)/m;
  let t=amb+(1-amb)*Math.max(0,l)+(hbN(x>>1,y>>1,sd)-.5)*nn;if(my>.4)t-=(my-.4)*ao;if(tm)t=tm(t,x,y,mx,my,d);
  P.px(x,y,sp&&l>1-sp&&hbN(x,y,sd+5)>.25?R[R.length-1]:hbT(R,t,x,y))}}
// a wiggly raised vein from (x0,y0) to (x1,y1) (world units), drawn only over opaque pixels: a lit edge toward the light,
// a core, a shadow edge away from it; it tapers to a thin line near its end. R: [shadow, core, core2, lit]; w=1 thick
function hbVein(P,x0,y0,x1,y1,R,s,w,br){const q=P.q,n=Math.max(4,Math.round(Math.hypot(x1-x0,y1-y0)*q/2)),dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy)||1,px=-dy/l,py=dx/l;s=s|0;
 const bow=(hbN(s,1,7)-.5)*.5*l,X=[],Y=[];
 for(let i=0;i<=n;i++){const t=i/n,o=Math.sin(t*Math.PI)*bow+Math.sin(t*6.5+s)*.16*Math.min(1,l/3);X.push((x0+dx*t+px*o)*q);Y.push((y0+dy*t+py*o)*q)}
 hbVeinPath(P,X,Y,R,w);
 if(br&&l>1.2){for(let k=0;k<br;k++){const t=.4+k*.25,i=Math.round(n*t),sg=(k+s)&1?1:-1,a=Math.atan2(dy,dx)+sg*.5,bl=l*.28;
  hbVein(P,X[i]/q,Y[i]/q,X[i]/q+Math.cos(a)*bl,Y[i]/q+Math.sin(a)*bl,R,s+k*13+5,0,0)}}}
// stroke a vein along canvas-px points X,Y: shadow edge away from the light, core, lit edge toward it (edges blend with the
// surface under them so a vein keeps the same contrast on light and dark flesh); w=1 thick, tapering toward the end
function hbVeinPath(P,X,Y,R,w){R=R||HBP.vn;const q=P.q,n=X.length-1,thick=w&&q>=4,edges=q>=3;
 const pass=(sg,c,a,t1,k)=>{const m=Math.max(1,Math.round(n*t1));for(let i=1;i<=m;i++){let dx=X[i]-X[i-1],dy=Y[i]-Y[i-1];const l=Math.hypot(dx,dy)||1;let px=-dy/l,py=dx/l;if(px*HKLX+py*HKLY<0){px=-px;py=-py}
  const ox=(Math.abs(px)>.38?Math.sign(px):0)*sg*k,oy=(Math.abs(py)>.38?Math.sign(py):0)*sg*k;P.line(X[i-1]+ox,Y[i-1]+oy,X[i]+ox,Y[i]+oy,(xx,yy)=>P.on(xx,yy)?c:null,a)}};
 if(edges)pass(-1,R[0],.6,thick?.9:.7,thick?2:1);
 pass(0,R[1],.85,1,0);if(thick)pass(-1,R[2],.85,.8,1);
 if(edges)pass(1,R[3],.5,thick?.75:.55,1)}
// veins running down the curve of a round organ (cx,cy,rx,ry) along meridians phis, from near the top pole to theta t1
function hbMerid(P,cx,cy,rx,ry,phis,R,s,w){const q=P.q;for(let k=0;k<phis.length;k++){const ph=phis[k],t0=.3+hbN(k,s,5)*.45,t1=1.2+hbN(k,s,3)*.6,n=Math.max(5,Math.round(ry*q*(t1-t0)/1.5)),X=[],Y=[];
 for(let i=0;i<=n;i++){const th=t0+(t1-t0)*i/n,wob=Math.sin(th*7+k*2+s)*.05;X.push((cx+rx*Math.sin(th)*Math.sin(ph+wob))*q);Y.push((cy-ry*Math.cos(th)*.92)*q)}
 hbVeinPath(P,X,Y,R,w)}}
// a bone spike / tusk from base (x0,y0) to tip (x1,y1), w wide at the base, curving by c
function hbSpike(P,x0,y0,x1,y1,w,R,c){R=R||HBP.bn;c=c||0;const q=P.q,dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy)||1,px=-dy/l,py=dx/l,L=[],Rt=[];
 for(let i=0;i<=8;i++){const t=i/8,bend=Math.sin(t*Math.PI*.9)*c,hw=w/2*(1-t)*(1-t*.15),x=x0+dx*t+px*bend,y=y0+dy*t+py*bend;L.push([x+px*hw,y+py*hw]);Rt.push([x-px*hw,y-py*hw])}
 const pts=L.concat(Rt.reverse());hbPoly(P,pts,(x,y)=>{const u=((x/q-x0)*dx+(y/q-y0)*dy)/(l*l),v=((x/q-x0)*px+(y/q-y0)*py)/(w/2+.001),lit=(px*HKLX+py*HKLY)>0?v:-v;return hbT(R,.45+u*.35+lit*.28,x,y)});
 P.px(Math.floor(x1*q),Math.floor(y1*q),R[R.length-1])}
// a glowing pustule / nodule: a lit ball of ramp R with a hot core and a glint
function hbPust(P,cx,cy,r,R,on){const q=P.q;hbEll(P,cx,cy,r,r*.9,R,{amb:on?.45:.25,ao:.2,tm:(t,x,y,nx,ny)=>t+(on?.15:0)-(nx*nx+ny*ny)*.1});if(on)P.glow(cx*q,cy*q,r*q*2.2,R[R.length-3],.45);
 P.px(Math.floor((cx-r*.35)*q),Math.floor((cy-r*.4)*q),R[R.length-1])}
// a fleshy tube along a quadratic curve (x0,y0) -> (x1,y1) via (xc,yc), radius r0 -> r1: a chain of shaded discs, far end first
function hbTube(P,x0,y0,xc,yc,x1,y1,r0,r1,R,o){o=o||{};const q=P.q,L=Math.hypot(xc-x0,yc-y0)+Math.hypot(x1-xc,y1-yc),n=Math.max(4,Math.ceil(L*q/Math.max(1,q*.35)));
 for(let i=0;i<=n;i++){const t=i/n,u=1-t,x=u*u*x0+2*u*t*xc+t*t*x1,y=u*u*y0+2*u*t*yc+t*t*y1,r=r0+(r1-r0)*t;hbEll(P,x,y,r,r*.9,R,{amb:o.amb===undefined?.22:o.amb,fl:.9,ao:.4,sp:o.sp||0,tm:o.tm})}}
// a drip of goo hanging from (x,y), len world px
function hbDrip(P,x,y,len,R){const q=P.q,X=Math.floor(x*q),Y=Math.floor(y*q),L=Math.max(2,Math.round(len*q));for(let i=0;i<L;i++){P.px(X,Y+i,R[i<L-1?4:6]);if(q>=4&&i<L-2)P.px(X+1,Y+i,R[2])}P.px(X,Y+L,R[7]||R[R.length-1])}
// ---------------- shared VERTX pieces ----------------
// concrete landing pad: an ellipse with a lit top lip, a hazard-chevron front rim and anchor bolts
function hbPad(P,cx,cy,rx,ry,o){o=o||{};const q=P.q,R=o.R||HBP.cn,per=Math.max(4,Math.round(1.5*q));
 P.ell(cx*q,cy*q,rx*q,ry*q,(x,y,nx,ny)=>{const d=nx*nx+ny*ny;let t=.62-ny*.14-nx*.1+(hbN(x>>1,y>>1,o.s)-.5)*.07;
  if(d>.78&&ny<.1)t+=.2;else if(d>.9)t-=.3;
  // expansion joints
  if(Math.abs(((nx*3+5.5)%1))<.03||Math.abs(((ny*2+5.5)%1))<.04)t-=.12;
  if(o.haz!==0&&d>.6&&d<.88&&ny>.2){return((x+y)%per+per)%per<per/2?hbT(HBP.hz,.7-(d-.6)*.7,x,y):hbT(HBP.gm,.35,x,y)}
  return hbT(R,t,x,y)});
 const n=o.bolts||8;for(let i=0;i<n;i++){const a=Math.PI*(.06+.88*i/(n-1)),bx=cx+Math.cos(a)*rx*.95,by=cy+Math.sin(a)*ry*.93-.2;hbBolt(P,bx,by,HBP.cn)}}
// a steel facade x0..x1, y0..y1: panels between the vertical seams xs[] (each a slightly different tone, lit left edge),
// a horizontal seam at hy, a dark louvred skirt from sy, grime toward the ground, rivets (rv)
function hbFacade(P,x0,y0,x1,y1,o){o=o||{};const R=HBP.st,q=P.q,lift=o.t||0,E=[x0].concat(o.xs||[],[x1]),sd=o.s|0;
 hbRect(P,x0,y0,x1,y1,(x,y,u,v)=>{const wx=(x+.5)/q;let k=0;while(k<E.length-2&&wx>=E[k+1])k++;const pu=(wx-E[k])/(E[k+1]-E[k]);
  let t=.58+lift-v*.24+(1-u)*.06+(hbN(k,3,sd)-.5)*.1+(hbN(x>>1,y,7+sd)-.5)*.035;if(pu<.06)t+=.1;else if(pu>.95)t-=.08;
  if(v>.7&&hpDith(x,y)<(v-.7)*2.2)t-=.12;if(hbN(x,1,sd+k)>.93&&v>.15)t-=.07*(1-v);return hbT(R,t,x,y)});
 if(o.sy)hbRect(P,x0,o.sy,x1,y1,(x,y,u,v)=>{const s=Math.max(2,Math.round(q*.7));return((y%s)===0)?HBP.gm[1]:hbT(HBP.gm,.75-v*.4+(1-u)*.08,x,y)});
 for(const sx of(o.xs||[]))hbSeamV(P,sx,y0+.2,o.sy||y1);if(o.hy)hbSeamH(P,x0+.15,x1-.15,o.hy);if(o.sy)hbSeamH(P,x0,x1,o.sy-.05,HBP.st);
 for(let x=Math.round(x0*q);x<Math.round(x1*q);x++){P.px(x,Math.round(y0*q),R[10]);P.px(x,Math.round(y1*q)-1,R[0])}
 for(let y=Math.round(y0*q);y<Math.round(y1*q);y++){P.px(Math.round(x0*q),y,R[9]);P.px(Math.round(x1*q)-1,y,R[1])}
 if(o.rv)for(const sx of E.slice(1,-1)){hbBolt(P,sx-.5,y0+.55);if(o.hy)hbBolt(P,sx-.5,o.hy+.5)}}
// a flat roof slab seen from above (lit), with a bright front lip and a shadow line under it
function hbRoof(P,x0,y0,x1,y1,o){o=o||{};const R=HBP.st,q=P.q,lip=Math.max(1,Math.round(q*.4));
 hbRect(P,x0,y0,x1,y1,(x,y,u,v)=>{const Y1=Math.round(y1*q);if(y>=Y1-lip)return y===Y1-lip?R[11]:R[9];if(y===Math.round(y0*q))return R[9];return hbT(R,.74+(o.t||0)-u*.16-v*.05+(hbN(x>>1,y>>1,3)-.5)*.05,x,y)});
 const Y=Math.round(y1*q);for(let x=Math.round(x0*q);x<Math.round(x1*q);x++){P.px(x,Y,R[0]);if(q>=4)P.px(x,Y+1,R[2])}}
// the VERTX chevron emblem, centre (cx,cy), half-width s
function hbChev(P,cx,cy,s,R){R=R||HBP.hz;const q=P.q;for(let k=0;k<2;k++){const o=k*.55*s;hbLine(P,cx-s,cy-s*.55+o,cx,cy+s*.25+o,R[k?3:5]);hbLine(P,cx+s,cy-s*.55+o,cx,cy+s*.25+o,R[k?3:5])}}
// the finish every structure gets: a bevel on the silhouette (lit upper left, dark lower right), then the dark outline
function hbOut(P,c){P.shade(.6);P.outline(c||OUT_H)}
// ---------------- VERTX: COMMAND POST (hq, 24x20) ----------------
function hbHQBody(P){const q=P.q;
 hbPad(P,12,16,11.6,3.5,{s:4,bolts:9});
 // armour buttresses leaning on both ends
 hbPoly(P,[[4.6,9.2],[5.6,9.2],[5.6,16.6],[2.6,16.6]],(x,y)=>hbT(HBP.st,.7-(y/q-9.2)*.035,x,y));
 hbPoly(P,[[18.4,9.2],[19.4,9.2],[21.4,16.6],[18.4,16.6]],(x,y)=>hbT(HBP.st,.34-(y/q-9.2)*.02,x,y));
 hbLine(P,4.6,9.2,2.6,16.6,HBP.st[11]);hbLine(P,19.4,9.2,21.4,16.6,HBP.st[1]);hbHaz(P,2.8,15.2,5.6,16.5,{per:1});hbHaz(P,18.4,15.2,21.2,16.5,{per:1,m:1});
 hbFacade(P,5.2,8.5,18.8,16.4,{xs:[9.6,14.4],hy:11.7,sy:14.8,rv:1,s:2});
 hbRoof(P,4.2,6,19.8,8.6);
 // roof gear: vent grille (left), hatch
 hbRect(P,5.4,6.6,8.4,7.9,(x,y,u,v)=>((y%2)?HBP.gm[1]:HBP.st[8]));
 hbRect(P,9.9,6.5,12.2,7.9,(x,y,u,v)=>u<.1||v<.12?HBP.st[11]:u>.9||v>.88?HBP.st[3]:hbT(HBP.st,.6,x,y));hbBolt(P,10.3,7);hbBolt(P,11.5,7);
 // windows: angled visors with a lit frame; the VERTX chevron between them
 for(const wx of[6.3,14.9]){hbWin(P,wx,9.2,wx+2.8,11.1,1);hbLine(P,wx,9.1,wx+2.8,9.1,HBP.st[11]);hbLine(P,wx,11.2,wx+2.8,11.2,HBP.st[2])}
 hbChev(P,12,10.2,1.2);
 // command band (lights painted per frame) and blast door with hazard stripes
 hbRect(P,5.8,12.2,18.2,13.1,HBP.gm[0]);
 hbRect(P,10.2,12.4,13.8,16.4,HBP.gm[0]);hbHaz(P,10.5,14.5,13.5,16.3,{per:1.1});hbRect(P,10.5,12.7,13.5,14.5,(x,y,u,v)=>hbT(HBP.st,.5-v*.15,x,y));
 hbLine(P,12,12.7,12,16.3,HBP.gm[0]);hbLine(P,10.5,12.7,13.5,12.7,HBP.st[9]);
 // sandbag walls at both ends
 hbBags(P,0.8,5.2,17.2,3,1);hbBags(P,18.8,23.2,17.2,3,5);
 // comm box and whip antenna on the roof
 hbLine(P,11.2,1.6,11.2,6.2,HBP.st[8]);P.px(Math.floor(11.2*q),Math.floor(1.6*q),HBP.st[11]);
 hbRect(P,12,3.2,14.9,6.3,(x,y,u,v)=>u<.1||v<.1?HBP.st[11]:u>.88?HBP.st[2]:hbT(HBP.st,.6-v*.2,x,y));hbSeamH(P,12.1,14.8,4.7);
 // antenna mast (right) and the dish post (left)
 hbMast(P,16.4,1.6,6.4,1);hbLine(P,15.3,3.3,17.5,3.3,HBP.st[7]);hbLine(P,15.7,4.9,17.1,4.9,HBP.st[6]);
 hbRect(P,7.8,4.8,8.6,6.4,(x,y,u)=>u<.5?HBP.st[9]:HBP.st[3])}
function hbHQ(P,fr){const q=P.q;hbBase('hq',P,hbHQBody);
 hbDish(P,8.2,3.8,2.8,fr/8*TAU+.6);
 hbLamp(P,16.1,1,fr%4<2?HBP.rd:HBP.cy,1,1.8);
 for(let i=0;i<10;i++){const x=6.1+i*1.22;if(x>9.6&&x<13.9)continue;const on=(i+10-fr)%4===0;hbRect(P,x,12.4,x+.85,12.9,on?HBP.cy[6]:HBP.cy[3])}
 hbLamp(P,11.7,11.5,HBP.rd,fr%2===0,1.2);hbLamp(P,13.5,4.2,HBP.cy,fr%2===1,1);
 for(let i=0;i<5;i++){const a=Math.PI*(.2+.6*i/4);hbLamp(P,12+Math.cos(a)*10.5,16+Math.sin(a)*3,(i%2)?HBP.hz:HBP.cy,(i+fr)%3===0,1)}
 hbOut(P)}
// ---------------- VERTX: COMMAND POST MK II (hq2, 28x25) ----------------
function hbHQ2Body(P){const q=P.q;
 hbPad(P,14,20.6,13.4,3.7,{s:6,bolts:11});
 // sloped armour skirts, lower hull with a hazard band, upper deck
 hbPoly(P,[[4.2,12.4],[5,12.4],[5,20.8],[2.2,20.8]],(x,y)=>hbT(HBP.st,.7-(y/q-12)*.03,x,y));hbPoly(P,[[23,12.4],[23.8,12.4],[25.8,20.8],[23,20.8]],(x,y)=>hbT(HBP.st,.32,x,y));
 hbLine(P,4.2,12.4,2.2,20.8,HBP.st[11]);hbLine(P,23.8,12.4,25.8,20.8,HBP.st[1]);
 hbFacade(P,4.6,12,23.4,20.8,{xs:[9.2,18.8],sy:18.6,rv:1,s:3});
 hbHaz(P,4.8,16.7,23.2,17.7,{per:1.3});hbLine(P,4.8,16.6,23.2,16.6,HBP.st[10]);hbLine(P,4.8,17.8,23.2,17.8,HBP.st[1]);
 for(const wx of[5.6,19.5]){hbWin(P,wx,13.2,wx+2.9,15.6,1);hbLine(P,wx,13.1,wx+2.9,13.1,HBP.st[11])}
 hbRect(P,10.2,13.4,17.8,14.6,HBP.gm[0]);
 hbRect(P,12,14.6,16,20.8,HBP.gm[0]);hbRect(P,12.3,15.2,15.7,20.7,(x,y,u,v)=>hbT(HBP.st,.48-v*.18,x,y));hbHaz(P,12.3,18.8,15.7,20.6,{per:1});hbLine(P,14,15.2,14,20.6,HBP.gm[0]);
 // upper deck with its roof lip and lit command windows
 hbFacade(P,6.4,8.4,21.6,12.2,{xs:[11,17],t:.06,s:5});hbRoof(P,5.8,6.8,22.2,8.6,{t:.02});
 hbRect(P,7.4,9.3,10.4,10.7,HBP.gm[0]);hbRect(P,17.6,9.3,20.6,10.7,HBP.gm[0]);
 // dish mast (left) and antenna tower (right)
 hbRect(P,4.6,7.6,5.6,12.2,(x,y,u)=>u<.45?HBP.st[9]:HBP.st[3]);hbLine(P,4.2,9.6,6.4,9.6,HBP.st[6]);
 hbMast(P,24.5,1.6,12.2,1.2);hbLine(P,23.3,4.6,25.7,4.6,HBP.st[7]);hbLine(P,23.6,7.6,25.4,7.6,HBP.st[6]);hbLine(P,23.6,10.2,25.4,10.2,HBP.st[5]);
 // twin gun turret: armoured mantlet ring, two barrels with muzzle brakes, ammo feed
 hbEll(P,14,7.4,4.4,1.5,HBP.gm,{amb:.3,fl:.4});
 for(const by of[4.6,6.1]){hbBar(P,16.4,by,22.4,by,.9,HBP.st,.62);hbRect(P,22.1,by-.6,23.2,by+.6,(x,y,u,v)=>hbT(HBP.st,.8-v*.5,x,y));hbRect(P,19,by-.5,19.6,by+.5,HBP.st[3])}
 hbEll(P,14,5.6,3.7,2.5,HBP.st,{amb:.18,fl:.75,sp:.025,tm:(t,x,y,nx,ny)=>ny>.55?t*.5:t*.76+.03});hbSeamH(P,10.8,17.2,6.3);hbRect(P,10.6,6.5,12.4,7.4,HBP.hz[3]);
 hbRect(P,13.2,4.2,15.4,5.1,HBP.gm[0]);
 // sandbag walls
 hbBags(P,.6,4.4,21.4,3,2);hbBags(P,23.6,27.4,21.4,3,8)}
function hbHQ2(P,fr){hbBase('hq2',P,hbHQ2Body);const q=P.q;
 hbDish(P,4.6,5.4,3.2,fr/8*TAU+2);
 hbLamp(P,24.3,1,fr%4<2?HBP.rd:HBP.cy,1,2);hbLamp(P,13.8,4.4,HBP.cy,fr%2===0,1.2);
 for(let i=0;i<6;i++){const on=(i+fr)%3===0;hbRect(P,10.6+i*1.18,13.7,11.4+i*1.18,14.3,on?HBP.cy[6]:HBP.cy[3])}
 for(const wx of[7.6,17.8])for(let i=0;i<3;i++)hbRect(P,wx+i*1,9.5,wx+i*1+.7,10.5,(i+fr)%4?HBP.cy[4]:HBP.cy[6]);
 hbLamp(P,13.6,15.6,HBP.rd,fr%2===1,1.3);
 for(let i=0;i<6;i++){const a=Math.PI*(.16+.68*i/5);hbLamp(P,14+Math.cos(a)*12.4,20.6+Math.sin(a)*3.2,(i%2)?HBP.hz:HBP.cy,(i+fr)%3===0,1)}
 hbOut(P)}
// ---------------- VERTX: COMMAND CITADEL (citadel, 58x50) ----------------
// a fortress twice a command post: plated platform, bastion wall with a blast gate and banners, two cannon towers (the
// cannons are drawn live by 07i_elite.js from the sockets at 13,20.5 and 45,20.5), the command spire with its window
// band and chevron, a mast with a beacon and a turning radar dish
function hbCitTower(P,x0,x1,y0,y1,s){const q=P.q,cx=(x0+x1)/2,r=(x1-x0)/2;
 hbRect(P,x0,y0,x1,y1,(x,y,u,v)=>{const nx=u*2-1,l=-nx*.55+Math.sqrt(Math.max(0,1-nx*nx))*.6;let t=.25+.5*Math.max(0,l)-v*.12+(hbN(x>>1,y,s)-.5)*.04;
  if(((y/q-y0)%5.5)<.22)t-=.2;return hbT(HBP.st,t,x,y)});
 for(let y=y0+5.5;y<y1;y+=5.5)hbSeamH(P,x0,x1,y);hbLine(P,x0,y0,x0,y1,HBP.st[9]);
 // armoured cap with a sensor ring
 hbEll(P,cx,y0+.3,r+.8,2.4,HBP.gm,{amb:.35,fl:.5});hbEll(P,cx,y0-.5,r+.2,3,HBP.st,{amb:.28,fl:.9,sp:.03});
 for(let i=0;i<7;i++){const a=Math.PI*(.05+.9*i/6);hbBolt(P,cx+Math.cos(a)*(r+.2),y0+.4+Math.sin(a)*1.9)}
 hbEll(P,cx-.6,y0-1.4,1.2,.8,HBP.cy,{amb:.5,sp:.1});P.px(Math.floor((cx-1)*q),Math.floor((y0-1.8)*q),HBW)}
function hbCitBody(P){const q=P.q;
 hbPad(P,29,42.4,28,7,{s:9,bolts:15});
 // bastion wall with a parapet
 hbFacade(P,8,27.4,50,42.6,{xs:[13,18,23.5,34.5,40,45],hy:35.2,sy:40.2,rv:1,s:4});
 hbRect(P,7.4,25.8,50.6,27.6,(x,y,u,v)=>v<.3?HBP.st[11]:hbT(HBP.st,.66-v*.2,x,y));
 for(let x=9;x<50;x+=3.5)hbRect(P,x,24.8,x+1.8,26,(xx,yy,u,v)=>u<.2||v<.2?HBP.st[11]:hbT(HBP.st,.6,xx,yy));
 hbRect(P,8.4,31.4,49.6,32.6,HBP.gm[0]);
 // banners either side of the gate
 for(const bx of[15.4,40.2]){hbRect(P,bx,28.2,bx+2.4,34.6,(x,y,u,v)=>hbT(HBP.cy,.22+u*.1-(v>.9?.2:0),x,y));hbPoly(P,[[bx,34.6],[bx+2.4,34.6],[bx+1.2,35.8]],(x,y)=>HBP.cy[1]);
  hbChev(P,bx+1.2,30.4,.8);hbLine(P,bx-.2,28.2,bx+2.6,28.2,HBP.st[10])}
 // the blast gate: hazard frame, heavy door leaves, lights
 hbRect(P,23,32.8,35,42.6,(x,y,u,v)=>{const per=Math.max(4,Math.round(1.4*q));return((x+y)%per)<per/2?HBP.hz[4]:HBP.gm[1]});
 hbRect(P,24,34,34,42.6,(x,y,u,v)=>hbT(HBP.st,.5-v*.22+(u<.5?.04:-.04),x,y));hbLine(P,29,34,29,42.6,HBP.gm[0]);
 for(let y=36;y<42;y+=2)hbSeamH(P,24.2,33.8,y);hbRect(P,24,34,34,34.8,HBP.gm[0]);
 // cannon towers
 hbCitTower(P,4.4,14.2,15.6,42.6,3);hbCitTower(P,43.8,53.6,15.6,42.6,8);
 for(const tx of[9.3,48.7])for(let y=18;y<40;y+=6)hbRect(P,tx-1.2,y,tx+1.2,y+1.6,(x,yy,u,v)=>hbT(HBP.cy,.3+v*.4,x,yy));
 // cannon sockets
 for(const gx of[13,45]){hbEll(P,gx,20.6,2,1.6,HBP.gm,{amb:.3});hbEll(P,gx,20.4,1.1,.8,HBP.gm,{amb:.05,fl:.3})}
 // the command spire
 const sp=[[19,31.6],[19,12.6],[22.6,7],[35.4,7],[39,12.6],[39,31.6]];
 hbPoly(P,sp,(x,y)=>{const wx=x/q,wy=y/q,u=(wx-19)/20;let t=.62-u*.3-(wy-7)/25*.12+(hbN(x>>1,y,6)-.5)*.04;if(wy<12.6&&wx<22.6+(12.6-wy)*-0.64+.9&&wx<29)t+=.18;if(wy<12.6&&wx>35.4+(wy-7)*.64-.9&&wx>29)t-=.15;return hbT(HBP.st,t,x,y)});
 hbLine(P,19,12.6,22.6,7,HBP.st[11]);hbLine(P,22.6,7,35.4,7,HBP.st[11]);hbLine(P,35.4,7,39,12.6,HBP.st[3]);hbLine(P,19,12.6,19,31.6,HBP.st[9]);hbLine(P,38.9,12.6,38.9,31.6,HBP.st[1]);
 hbSeamH(P,19.3,38.7,12.8);hbSeamH(P,19.3,38.7,20);hbSeamV(P,24,20.4,31.4);hbSeamV(P,34,20.4,31.4);
 hbRect(P,20.6,15.6,37.4,19.2,HBP.gm[0]);
 for(let r=0;r<3;r++)for(let i=0;i<5;i++){const x=20.8+i*3.4;if(x>24&&x<33&&r<2)continue;hbRect(P,x,21.4+r*3.6,x+1.8,22.6+r*3.6,(xx,yy,u,v)=>hbT(HBP.cy,.25+v*.35,xx,yy))}
 hbChev(P,29,23,3.4);hbChev(P,29,25.4,2.2,HBP.cy);
 // mast and small antenna
 hbMast(P,29,1.6,7,1.2);hbLine(P,27.8,3.6,30.2,3.6,HBP.st[7]);hbLine(P,35,2,35,7,HBP.st[8]);
 hbRect(P,22.6,5.4,23.6,7.2,(x,y,u)=>u<.5?HBP.st[9]:HBP.st[3])}
function hbCit(P,fr){hbBase('citadel',P,hbCitBody);const q=P.q;
 hbDish(P,23.1,4.2,3.2,fr/8*TAU);
 hbLamp(P,28.8,1,fr%2?HBP.rd:HBP.rd,fr%2===0,2.4);hbLamp(P,34.8,1.6,HBP.cy,fr%4<2,1.2);
 for(let i=0;i<14;i++){const x=21+i*1.18,on=(i+fr*2)%7<2;hbRect(P,x,16.2,x+.9,18.6,on?HBP.cy[6]:HBP.cy[3+(i%2)])}
 for(let i=0;i<20;i++){const x=9+i*2.1;if(x>22&&x<35)continue;hbRect(P,x,31.7,x+1.3,32.3,(i+fr)%5===0?HBP.cy[6]:HBP.cy[3])}
 for(const gx of[26.4,31.6])hbLamp(P,gx,35.2,HBP.hz,(fr>>1)%2===0,1.4);hbLamp(P,28.6,37.4,HBP.rd,fr%2===1,1.4);
 for(let i=0;i<8;i++){const a=Math.PI*(.1+.8*i/7);hbLamp(P,29+Math.cos(a)*26.6,42.4+Math.sin(a)*6.4,(i%2)?HBP.hz:HBP.cy,(i+fr)%4===0,1.2)}
 hbOut(P)}
// ---------------- VERTX: AUTOTURRET I-III (turret 11x8, turret2 13x9, turret3 15x10) ----------------
// The base sprite carries a resting dome (the sell effect and the build preview draw the base alone); in the world the
// head is drawn on top from hbth1..3 (16 directions, see hbTurret), so the guns turn smoothly toward their targets.
const HBTU=[null,{w:11,h:8,hx:5.5,hy:3,rx:2.5,ry:1.8,hw:17,hh:13,L:5.4},{w:13,h:9,hx:6.5,hy:3.2,rx:3,ry:2.1,hw:19,hh:15,L:6.2},{w:15,h:10,hx:7.5,hy:3.5,rx:3.3,ry:2.4,hw:21,hh:15,L:7.2}];
function hbTurBase(P,lv){const q=P.q,T=HBTU[lv],cx=T.w/2,by=T.h-1.4,rx=T.w/2-1.3;
 // stabiliser legs with foot pads
 for(const s of[-1,1]){hbBar(P,cx+s*(rx-.8),by-1.4,cx+s*(rx+.4),by+.6,.8,HBP.st,s<0?.6:.35);hbRect(P,cx+s*(rx+.4)-.7,by+.3,cx+s*(rx+.4)+.7,by+.9,HBP.gm[3])}
 if(lv>=2)for(const s of[-1,1])hbBar(P,cx+s*(rx-2.2),by-1,cx+s*(rx-1.4),by+.7,.7,HBP.st,.4);
 // the drum: a short cylinder with a hazard band and a turret ring on top
 const y0=by-2.6-(lv>=3?.5:0);hbRect(P,cx-rx,y0,cx+rx,by,(x,y,u,v)=>{const nx=u*2-1,l=-nx*.6+Math.sqrt(Math.max(0,1-nx*nx))*.55;let t=.22+.55*Math.max(0,l)-v*.1;return hbT(HBP.st,t,x,y)});
 P.ell(cx*q,by*q,rx*q,.9*q,(x,y,nx,ny)=>ny>0?hbT(HBP.st,.25+(-nx)*.2,x,y):null);
 hbRect(P,cx-rx,y0+1,cx+rx,y0+1.7,(x,y,u,v)=>{const per=Math.max(4,Math.round(.9*q));return((x+y)%per)<per/2?hbT(HBP.hz,.75-Math.abs(u-.35)*.5,x,y):HBP.gm[1]});
 hbEll(P,cx,y0,rx,1.1,HBP.st,{amb:.45,fl:.25});hbEll(P,cx,y0-.1,rx-.9,.65,HBP.gm,{amb:.2,fl:.3});
 if(lv>=3)for(const s of[-1,1])hbRect(P,cx+s*rx-(s>0?1.1:0),y0+.2,cx+s*rx+(s<0?1.1:0),y0+2.4,(x,y,u,v)=>hbT(HBP.st,.55-v*.25,x,y));
 hbBolt(P,cx-rx+.6,by-.9);hbBolt(P,cx+rx-1,by-.9)}
// a turret head at angle a (radians, screen space) into P centred at (cx,cy)
function hbTurHead(P,lv,cx,cy,a){const q=P.q,T=HBTU[lv],dx=Math.cos(a),dy=Math.sin(a)*.7,back=Math.sin(a)<-.05,ox=cx,oy=cy-.5,px=-dy,py=dx,pl=Math.hypot(px,py)||1;
 const gun=()=>{const L=T.L;if(lv===1){hbBar(P,ox+dx*1.2,oy+dy*1.2,ox+dx*L,oy+dy*L,.85,HBP.st,.48);hbBar(P,ox+dx*(L-1.1),oy+dy*(L-1.1),ox+dx*(L+.2),oy+dy*(L+.2),1.15,HBP.gm,.75)}
  else if(lv===2){for(const s of[-.75,.75]){const sx=px/pl*s,sy=py/pl*s;hbBar(P,ox+sx+dx,oy+sy+dy,ox+sx+dx*L,oy+sy+dy*L,.75,HBP.st,.5);hbBar(P,ox+sx+dx*(L-.9),oy+sy+dy*(L-.9),ox+sx+dx*(L+.15),oy+sy+dy*(L+.15),1,HBP.gm,.7)}}
  else{for(const s of[-1.1,1.1]){const sx=px/pl*s,sy=py/pl*s;hbBar(P,ox+sx+dx,oy+sy+dy,ox+sx+dx*(L-2),oy+sy+dy*(L-2),.55,HBP.st,.45)}
   hbBar(P,ox+dx*.8,oy+dy*.8,ox+dx*L,oy+dy*L,1.25,HBP.st,.52);hbBar(P,ox+dx*(L-1.2),oy+dy*(L-1.2),ox+dx*(L+.4),oy+dy*(L+.4),1.75,HBP.gm,.75);
   for(let k=1;k<3;k++){const kx=ox+dx*(L-.9+k*.4),ky=oy+dy*(L-.9+k*.4);P.px(Math.floor(kx*q),Math.floor(ky*q),HBP.gm[0])}}};
 if(back)gun();
 hbEll(P,cx,cy,T.rx,T.ry,HBP.st,{amb:.16,fl:.7,sp:.025,tm:(t,x,y,nx,ny)=>ny>.5?t*.45:ny>.38?.62:t*.74+.03});
 // a top hatch ring, set back from the gun
 const hx=cx-dx*T.rx*.28,hy=cy-T.ry*.38-dy*T.ry*.15;P.ell(hx*q,hy*q,T.rx*.36*q,T.ry*.3*q,(x,y,nx,ny)=>{const d=nx*nx+ny*ny;return d>.55?(ny<0?HBP.st[3]:HBP.st[8]):hbT(HBP.st,.5-ny*.15,x,y)});
 if(q>=4)P.px(Math.floor((hx-T.rx*.12)*q),Math.floor((hy-T.ry*.08)*q),HBP.st[10]);
 // armour seam, sensor on the side the gun faces, a hazard tag (MK III) and a vent
 P.ell(cx*q,cy*q,T.rx*q,T.ry*q,(x,y,nx,ny)=>{if(Math.abs(ny-.25)<.09)return HBP.st[3];if(lv>=3&&ny>.35&&ny<.6&&nx<-.2&&nx>-.75)return((x+y)%4<2)?HBP.hz[4]:HBP.gm[1];return null});
 if(!back){const sx=cx+dx*T.rx*.62,sy=cy-.2+dy*T.ry*.4;hbRect(P,sx-.55,sy-.35,sx+.55,sy+.35,HBP.gm[0]);P.glow(sx*q,sy*q,q*1.4,lv>=3?HBP.rd[4]:HBP.cy[4],.6);P.px(Math.floor(sx*q),Math.floor(sy*q),lv>=3?HBP.rd[5]:HBP.cy[6])}
 else{const sx=cx-dx*T.rx*.5,sy=cy+.1;hbRect(P,sx-.6,sy-.3,sx+.6,sy+.3,(x,y)=>((x+y)&1)?HBP.gm[1]:HBP.st[6])}
 if(!back){// the mantlet: an armoured block the barrels come out of
  const mx=cx+dx*T.rx*.62,my=cy-.25+dy*T.ry*.5;gun();hbBar(P,mx-dx*.45,my-dy*.45,mx+dx*.35,my+dy*.35,lv>=3?2.3:1.8,HBP.st,.4);hbBar(P,mx+dx*.25,my+dy*.25,mx+dx*.4,my+dy*.4,lv>=3?2.3:1.8,HBP.st,.2)}}
function hbTurret1(P,fr){hbBase('turret',P,B=>{hbTurBase(B,1);hbTurHead(B,1,HBTU[1].hx,HBTU[1].hy,.3)});hbLamp(P,2.4,5.8,fr%2?HBP.cy:HBP.rd,1,1);hbOut(P)}
function hbTurret2(P,fr){hbBase('turret2',P,B=>{hbTurBase(B,2);hbTurHead(B,2,HBTU[2].hx,HBTU[2].hy,.3)});hbLamp(P,2.6,6.6,HBP.cy,fr%2===0,1.1);hbLamp(P,10.2,6.6,HBP.cy,fr%2===1,1.1);hbOut(P)}
function hbTurret3(P,fr){hbBase('turret3',P,B=>{hbTurBase(B,3);hbTurHead(B,3,HBTU[3].hx,HBTU[3].hy,.3)});hbLamp(P,1.6,5.6,HBP.hz,fr%2===0,1.4);hbLamp(P,13.2,5.6,HBP.hz,fr%2===1,1.4);hbOut(P)}
function hbTurHeadP(lv){return(P,fr)=>{const T=HBTU[lv];hbTurHead(P,lv,T.hw/2,T.hh/2,fr/16*TAU);hbOut(P)}}
// world draw (10_render hook): base + the head turned toward the target. false = not drawn (hi art off: plain look)
function hbTurret(e,lv,x,y,t,wh){lv=clamp(lv|0,1,3);const bn=lv>=3?'turret3':lv>=2?'turret2':'turret',hn='hbth'+lv,s=SPR[bn],h=SPR[hn];if(!s||!h||!hiOn(s)||!hiOn(h))return false;
 if(e.prog<1)return hbSite(e,bn,x,y+3,t,wh);
 dS(bn,((t*2+e.id)|0)%2,x,y+3,false,wh);const T=HBTU[lv],tg=e.tgt;let a=e.face<0?Math.PI:0;if(tg&&!tg.dead)a=Math.atan2(tg.y-e.y,tg.x-e.x);
 const fi=((Math.round(a/TAU*16)%16)+16)%16,hy=y+3-T.h+1+T.hy;ctx.drawImage(hiS(h,fi,false,wh),hiR(x-h.w/2),hiR(hy-h.h/2),h.w,h.h);hbDmg(e,bn,x,y+3,t);return true}
// ---------------- VERTX: OUTPOST (outpost, 22x14) ----------------
// a quonset barracks: a corrugated barrel-vault hab with a lit front wall and door, a generator annex, crates, an antenna
function hbOutBody(P){const q=P.q,cx=9.4,hr=7.9;
 hbRect(P,.6,11.8,21.4,13.4,(x,y,u,v)=>v<.3?HBP.cn[7]:hbT(HBP.cn,.5-v*.3,x,y));hbHaz(P,1,12.6,21,13.2,{per:1.2});
 // generator annex (right)
 hbFacade(P,16.4,7.4,21.2,12,{xs:[18.8],sy:10.6,s:7,t:-.08});hbRoof(P,16,6.2,21.6,7.6,{t:-.04});
 P.ell(19.6*q,9.1*q,1.1*q,1.1*q,(x,y,nx,ny)=>((Math.atan2(ny,nx)*3/Math.PI+4)|0)%2?HBP.gm[0]:HBP.gm[3]);
 hbRect(P,16.8,8.2,18.2,10.2,(x,y)=>(y%2)?HBP.gm[1]:HBP.st[6]);
 // the vault: ribbed, lit from the left
 for(let X=Math.round((cx-hr)*q);X<Math.round((cx+hr)*q);X++){const wx=(X+.5)/q,nx=(wx-cx)/hr,top=8.2-Math.sqrt(Math.max(0,1-nx*nx))*5.2;
  for(let Y=Math.round(top*q);Y<Math.round(8.6*q);Y++){const wy=(Y+.5)/q,ny=-Math.sqrt(Math.max(0,1-nx*nx)),l=-nx*.6-ny*.55;let t=.3+.5*Math.max(0,l)+(wy-top)/6*-.1;
   const rib=((wx*1.4)%1);if(rib<.16)t+=.16;else if(rib<.3)t-=.12;P.px(X,Y,hbT(HBP.st,t,X,Y))}}
 hbLine(P,cx-hr+.3,8.6,cx+hr-.3,8.6,HBP.st[10]);
 // front wall: lit window strip, door with a canopy, a side window
 hbFacade(P,1.6,8.7,17.2,12,{xs:[5,10.4,14],s:9,t:.02});
 hbRect(P,6,9.3,9.2,12,HBP.gm[0]);hbRect(P,6.4,9.8,8.8,12,(x,y,u,v)=>v<.4?hbT(HBP.cy,.3+v,x,y):hbT(HBP.st,.45-v*.2,x,y));hbLine(P,7.6,9.8,7.6,12,HBP.gm[0]);
 hbRect(P,5.6,8.8,9.6,9.4,HBP.st[10]);hbWin(P,11.2,9.6,13.4,10.9,1);
 // supply crates (left)
 hbRect(P,.6,10,2.6,12.2,(x,y,u,v)=>u<.12||v<.12?HBP.hz[5]:hbT(HBP.hz,.42-v*.2,x,y));hbLine(P,.6,10,2.6,12.2,HBP.hz[1]);
 hbRect(P,1.2,8.6,2.6,10,(x,y,u,v)=>u<.15||v<.15?HBP.st[9]:hbT(HBP.st,.45,x,y));
 hbLine(P,10.1,1.4,10.1,3.4,HBP.st[8]);hbLine(P,9.4,2.6,10.8,2.6,HBP.st[6])}
function hbOutpost(P,fr){hbBase('outpost',P,hbOutBody);
 hbLamp(P,9.8,1,fr%2?HBP.rd:HBP.cy,1,1.6);
 for(let i=0;i<7;i++){const x=3.2+i*1.9,on=(i+fr)%4===0;hbRect(P,x,7.6,x+.8,8.2,on?HBP.cy[6]:HBP.cy[3])}
 hbLamp(P,14.6,9.4,HBP.rd,fr%2===0,1.2);hbLamp(P,20.8,6.8,HBP.hz,fr>>1&1,1);hbOut(P)}
// ---------------- VERTX: SHIELD PYLON (pylon, 9x15) ----------------
function hbPylBody(P){const q=P.q;
 hbEll(P,4.5,12.9,3.9,1.3,HBP.cn,{amb:.4,fl:.3});for(const fx of[1.2,7.8])hbRect(P,fx-.6,12.4,fx+.6,13.6,HBP.gm[3]);
 hbRect(P,2.5,10.6,6.5,12.8,(x,y,u,v)=>hbT(HBP.st,.28+.45*Math.max(0,.6-u)+.1-v*.1,x,y));hbEll(P,4.5,10.6,2,.6,HBP.st,{amb:.5,fl:.2});
 hbHaz(P,2.6,11.6,6.4,12.2,{per:.9});
 // tapered shaft with ribs and a glowing conduit
 hbPoly(P,[[3.1,10.6],[3.8,4.4],[5.2,4.4],[5.9,10.6]],(x,y)=>{const wx=(x+.5)/q,wy=(y+.5)/q,hw=.7+(wy-4.4)/6.2*.7,u=(wx-4.5)/hw;let t=.4-u*.3;if(((wy*.9)%1)<.12)t-=.15;return hbT(HBP.st,t,x,y)});
 hbLine(P,3.1,10.6,3.8,4.4,HBP.st[10]);hbLine(P,5.9,10.6,5.2,4.4,HBP.st[2]);
 hbRect(P,4.3,5,4.75,10.4,HBP.cy[2]);
 // emitter cradle
 hbBar(P,3.4,4.6,2.6,3.2,.5,HBP.st,.55);hbBar(P,5.6,4.6,6.4,3.2,.5,HBP.st,.35)}
function hbPylon(P,fr){hbBase('pylon',P,hbPylBody);const q=P.q,ph=fr/4*TAU,pw=.5+.5*Math.sin(ph);
 // energy running up the conduit
 for(let k=0;k<3;k++){const y=10.2-((fr*1.5+k*2)%6);hbRect(P,4.3,y,4.75,y+.7,HBP.cy[6])}
 // the floating crystal: faceted, lit inside, a halo ring and orbiting sparks
 const cy=2.5-(fr%2)*.15;P.glow(4.5*q,cy*q,(3+pw)*q,HBP.cy[4],.35+.25*pw);
 hbPoly(P,[[4.5,cy-2],[6.3,cy],[4.5,cy+1.9],[2.7,cy]],(x,y)=>{const wx=(x+.5)/q,wy=(y+.5)/q,l=wx<4.5;const up=wy<cy;return hbT(HBP.cy,(l?(up?.95:.7):(up?.62:.38))+pw*.06,x,y)});
 hbLine(P,4.5,cy-2,4.5,cy+1.9,HBP.cy[6]);P.px(Math.floor(3.9*q),Math.floor((cy-.9)*q),HBW);
 for(let k=0;k<3;k++){const a=ph+k*TAU/3,sx=4.5+Math.cos(a)*3.1,sy=cy+Math.sin(a)*.9;if(Math.sin(a)<0&&Math.abs(sx-4.5)<1.6)continue;P.px(Math.floor(sx*q),Math.floor(sy*q),HBP.cy[6]);P.glow(sx*q,sy*q,q*.9,HBP.cy[4],.5)}
 hbOut(P)}
// ---------------- VERTX: FENCES AND GATES ----------------
// fence segments sit on 8 px cells and overlap their neighbours: posts at x 1.5, 5.5, 9.5 (horizontal) / y 1.5, 6.5 (vertical)
function hbPost(P,x,y0,y1,w){const q=P.q;w=w||1;hbRect(P,x-w/2,y0,x+w/2,y1,(xx,yy,u,v)=>hbT(HBP.st,(u<.35?.78:u>.7?.3:.55)-v*.12,xx,yy));hbRect(P,x-w/2-.15,y0-.35,x+w/2+.15,y0+.35,(xx,yy,u,v)=>v<.5?HBP.st[11]:HBP.st[7])}
function hbFenceH(P){const q=P.q;
 for(const s of[[1.5,5.5],[5.5,9.5]]){hbRect(P,s[0],2.1,s[1],4.7,(x,y,u,v)=>{const per=Math.max(4,Math.round(1.3*q));const k=((x+y)%per)<per/2;return k?hbT(HBP.hz,.72-v*.3,x,y):hbT(HBP.gm,.4-v*.2,x,y)});
  hbRect(P,s[0],1.7,s[1],2.3,(x,y,u,v)=>v<.5?HBP.st[10]:HBP.st[5]);hbRect(P,s[0],4.6,s[1],5.1,HBP.st[2])}
 for(const x of[1.5,5.5,9.5])hbPost(P,x,1.2,5.8,.95);
 hbLine(P,1.5,1.05,9.5,1.05,HBP.st[7]);hbOut(P)}
function hbFenceV(P){const q=P.q;
 hbRect(P,1.4,1.6,2.6,10.4,(x,y,u,v)=>hbT(HBP.st,.32-v*.08,x,y));
 hbRect(P,2.6,1.6,3.6,10.4,(x,y,u,v)=>{const per=Math.max(4,Math.round(1.3*q));return((x+y)%per)<per/2?hbT(HBP.hz,.7-u*.2,x,y):hbT(HBP.gm,.42,x,y)});
 hbRect(P,2.2,1.6,2.7,10.4,HBP.st[10]);
 for(const y of[1.4,6.4]){hbRect(P,1.2,y,3.8,y+1.1,(x,yy,u,v)=>v<.35?HBP.st[11]:u<.4?HBP.st[6]:HBP.st[3])}
 hbRect(P,1.4,10.2,3.6,10.8,HBP.st[1]);hbOut(P)}
function hbGateH(open){return(P)=>{const q=P.q,lamp=open?HBP.ac:HBP.rd;
 hbRect(P,2.6,6,11.4,6.8,(x,y,u,v)=>((x>>1)%2)?HBP.gm[1]:HBP.st[5]);
 if(!open){hbRect(P,3,2,11,5.9,(x,y,u,v)=>{const per=Math.max(4,Math.round(1.4*q));const m=Math.abs(u-.5)<.07;if(m)return null;return((x+y)%per)<per/2?hbT(HBP.hz,.74-v*.3,x,y):hbT(HBP.gm,.42-v*.2,x,y)});
  hbRect(P,3,1.8,11,2.4,HBP.st[10]);hbRect(P,6.6,2.2,7.4,5.9,(x,y,u,v)=>hbT(HBP.cy,.55+(1-Math.abs(u-.5)*2)*.4,x,y));P.glow(7*q,4*q,2*q,HBP.cy[4],.4)}
 else{hbRect(P,3,1.8,4.2,2.4,HBP.st[9]);hbRect(P,9.8,1.8,11,2.4,HBP.st[9]);hbRect(P,3,5.4,11,6,HBP.gm[2])}
 for(const x of[2,12]){hbRect(P,x-1.1,1.8,x+1.1,6.8,(xx,y,u,v)=>hbT(HBP.st,(u<.3?.8:u>.7?.3:.58)-v*.15,xx,y));hbRect(P,x-1.3,1.2,x+1.3,2.2,(xx,y,u,v)=>v<.4?HBP.st[11]:HBP.st[6]);hbLamp(P,x-.3,1.3,lamp,1,1.6)}
 hbOut(P)}}
function hbGateV(open){return(P)=>{const q=P.q,lamp=open?HBP.ac:HBP.rd;
 if(!open){hbRect(P,2,4.6,5,10.4,(x,y,u,v)=>{const per=Math.max(4,Math.round(1.3*q));return((x+y)%per)<per/2?hbT(HBP.hz,.7-u*.3,x,y):hbT(HBP.gm,.4,x,y)});hbRect(P,3.2,4.6,3.8,10.4,HBP.cy[5]);P.glow(3.5*q,7.5*q,1.8*q,HBP.cy[4],.4)}
 else for(const x of[2,4.4])hbRect(P,x,4.6,x+.6,10.4,(xx,y)=>((y>>1)%2)?HBP.gm[1]:HBP.st[5]);
 for(const y of[1.6,10.6]){hbRect(P,1.4,y,5.6,y+3,(x,yy,u,v)=>hbT(HBP.st,(u<.3?.75:u>.7?.3:.55)-v*.12,x,yy));hbRect(P,1.2,y-.2,5.8,y+.6,(x,yy,u,v)=>v<.5?HBP.st[11]:HBP.st[6]);hbLamp(P,3.2,y-.4,lamp,1,1.5)}
 hbOut(P)}}
// ---------------- VERTX: WATCH TOWER I-II (watch 19x33, watch2 23x37) ----------------
// same geometry as watchRows (07j): the lamp lens (A.lx, A.ly) and the snipers (A.sn) are where the live overlays expect
// them; frames: fr&1 beacons, fr>>1 pennant, fr 2 turns the first sniper around
function hbWatch(lv){return(P,fr)=>{const A=lv>=2?WART.watch2:WART.watch,W=A.w,H=A.h,cx=(W-1)/2+1,py=(lv>=2?9:8)+1,base=H-3+1,q=P.q;
 hbBase('watch'+lv,P,B=>{
  const lx=y=>3.5+(base-1-y)*((cx-1-3.5)/(base-1-py-2)),rx=y=>W-2.5-(base-1-y)*((cx-1-3.5)/(base-1-py-2));
  hbPad(B,cx+.5,base+.7,W/2-.4,2.5,{s:lv,bolts:6});
  // back legs, braces, front legs (I-beams with lit edges)
  hbBar(B,lx(base-1)+2,base-.5,cx-1,py+2,.7,HBP.st,.25);hbBar(B,rx(base-1)-2,base-.5,cx+1,py+2,.7,HBP.st,.2);
  const hs=lv>=2?[base-2,base-8,base-14,base-20,py+2]:[base-2,base-8,base-14,py+2];
  for(let i=0;i<hs.length-1;i++){const ya=hs[i],yb=hs[i+1];hbBar(B,lx(ya)+.5,ya,rx(yb)-.5,yb,.5,HBP.st,.35);hbBar(B,rx(ya)-.5,ya,lx(yb)+.5,yb,.5,HBP.st,.3);hbBar(B,lx(yb),yb,rx(yb),yb,.6,HBP.st,.45)}
  hbBar(B,lx(base),base,lx(py+2)+.2,py+2,1.1,HBP.st,.62);hbBar(B,rx(base),base,rx(py+2)-.2,py+2,1.1,HBP.st,.32);
  for(const fx of[lx(base),rx(base)])hbRect(B,fx-1.2,base-.3,fx+1.2,base+.6,(x,y,u,v)=>v<.4?HBP.st[9]:HBP.st[3]);
  // the deck: underside struts, floor grating, armoured rail plates
  hbRect(B,1,py+1,W+1,py+2.4,(x,y,u,v)=>((x>>1)%3===0)?HBP.gm[0]:hbT(HBP.st,.35-v*.2,x,y));
  hbRect(B,.6,py-1.4,W+1.4,py+1,(x,y,u,v)=>{let t=.6-v*.25+(hbN(x>>1,1,lv)-.5)*.04;if(v<.2)t=.85;return hbT(HBP.st,t,x,y)});
  for(let x=2.5;x<W;x+=4)hbSeamV(B,x,py-1.2,py+.9);
  if(lv>=2){hbHaz(B,.8,py+.2,W+1.2,py+.9,{per:1.2});hbBags(B,.2,2.6,py-1.2,1,3);hbBags(B,W-.6,W+1.8,py-1.2,1,9)}
  // searchlight post and housing (the lens is drawn live, turning with the beam)
  const L=A.lx+1,ly=A.ly+1;hbRect(B,L-.25,ly+1,L+.6,py-1.2,HBP.st[4]);
  hbRect(B,L-1.4,ly-1,L+2.4,ly+2,(x,y,u,v)=>hbT(HBP.st,.72-u*.35-v*.15,x,y));hbRect(B,L-1.6,ly-1.4,L+2.6,ly-.7,HBP.st[10]);
  if(lv>=2){hbRect(B,L-2.2,ly,L-1.4,ly+1.2,HBP.st[4]);hbRect(B,L+2.4,ly,L+3.2,ly+1.2,HBP.st[3])}
  // antenna mast
  hbLine(B,A.ax+1.5,A.ay+1.6,A.ax+1.5,py-1.2,HBP.st[7]);hbLine(B,A.ax+.9,A.ay+3.2,A.ax+2.1,A.ay+3.2,HBP.st[5]);
  if(lv>=2){hbLine(B,1.5,2.6,1.5,py-1.2,HBP.st[7]);hbDish(B,1.9,2.3,1.6,.4)}});
 // snipers behind the rail (helmet, visor, shoulders) - fr 2 turns the first one around
 A.sn.forEach((s,i)=>{const x=s[0]+1,y=s[1]+1,lf=x<cx,turn=fr===2&&i===0,fc=lf!==turn,fx=fc?-1:1;
  hbEll(P,x+1,y+1.15,1.25,.85,HBP.gm,{amb:.35,fl:.6});hbRect(P,x+.3,y+.9,x+1.7,y+1.2,HBP.st[5]);
  hbEll(P,x+1,y-.15,.95,.85,[HBP.st[1],HBP.st[3],HBP.st[4],HBP.st[5],HBP.st[7]],{amb:.2,sp:.04});hbRect(P,x+.2,y+.35,x+1.8,y+.6,HBP.gm[1]);
  if(!turn){hbRect(P,x+(fc?0:.9),y-.1,x+(fc?1.1:2),y+.45,HBP.cy[5]);P.px(Math.floor((x+(fc?.2:1.6))*q),Math.floor(y*q),HBW)}
  else hbRect(P,x+.3,y-.2,x+1.7,y+.3,HBP.st[3]);
  hbRect(P,x+(lf?-1:1.8),y+1,x+(lf?.4:3.2),y+1.5,HBP.gm[1])});
 hbLamp(P,A.ax+1,A.ay+.9,fr&1?HBP.rd:HBP.rd,fr&1,2);
 const pf=(fr>>1);hbPoly(P,[[A.ax+1.2,A.ay+1.8+pf*.4],[A.ax-1.4,A.ay+2.4+pf*.6],[A.ax+1.2,A.ay+3+pf*.3]],(x,y)=>hbT(HBP.cy,.55,x,y));
 hbLamp(P,(A.lx+1)-4.5,py-.6,HBP.cy,fr&1,1.2);hbLamp(P,(A.lx+1)+5.5,py-.6,HBP.cy,!(fr&1),1.2);
 if(lv>=2){hbLamp(P,1.4,1.8,HBP.cy,fr&1,1.2);for(let x=3;x<W-1;x+=5)hbLamp(P,x+1,py-1.1,HBP.cy,((x+fr)&1),1)}
 hbOut(P)}}
// ---------------- shared BROOD pieces ----------------
const HBCR=hkRm(['#12041a','#200a2a','#33103a','#46174c','#5c1f5e','#742a72','#93398a','#b856a6','#d888c4']);
// creep mat under a hive structure: a flat, lumpy organic skin with roots creeping out, wet glints and glowing pores
function hbCreep(P,cx,cy,rx,ry,s,o){o=o||{};const q=P.q,W=P.w/q,H=P.h/q,n=o.roots===undefined?9:o.roots;
 for(let i=0;i<n;i++){const a=(i+.5)/n*TAU+(hbN(i,s,s)-.5)*.5,len=.8+hbN(i,s+1,s)*1.8;let x1=cx+Math.cos(a)*(rx+len),y1=cy+Math.sin(a)*(ry+len*.45);
  x1=clamp(x1,.6,W-.6);y1=clamp(y1,.6,H-.7);hbSpike(P,cx+Math.cos(a)*rx*.75,cy+Math.sin(a)*ry*.75,x1,y1,1.1,HBCR,(hbN(i,s+2,s)-.5)*.8)}
 hbBlob(P,cx,cy,rx,ry,HBCR,{s:s,wob:.09,k:7,amb:.28,sp:0,n:.16,ao:.25,tm:(t,x,y,nx,ny,d)=>.34+(t-.5)*.45+(d>.86?-.12:0)});
 // wet glints and pores
 const N=Math.round(rx*ry*.5);for(let i=0;i<N;i++){const a=hbN(i,s+3,s)*TAU,r=Math.sqrt(hbN(i,s+4,s))*.85,x=cx+Math.cos(a)*rx*r,y=cy+Math.sin(a)*ry*r;
  if(!P.on(x*q,y*q))continue;const k=hbN(i,s+5,s);if(k<.35){P.px(Math.floor(x*q),Math.floor(y*q),HBCR[7]);if(q>=5)P.px(Math.floor(x*q)+1,Math.floor(y*q),HBCR[6])}
  else if(k<.5&&o.pores!==0){P.px(Math.floor(x*q),Math.floor(y*q),HBCR[0]);P.px(Math.floor(x*q),Math.floor(y*q)-1,HBCR[2])}}}
// a cluster of glowing pores (acid green or pink) on a body, lit when on
function hbPores(P,pts,R,on){const q=P.q;for(const p of pts){const lit=on===undefined?1:on(p);hbEll(P,p[0],p[1],p[2]||.5,(p[2]||.5)*.8,R,{amb:lit?.6:.25,ao:0,fl:.7});if(lit){P.glow(p[0]*q,p[1]*q,(p[2]||.5)*q*2.6,R[R.length-3],.5);P.px(Math.floor(p[0]*q),Math.floor(p[1]*q),R[R.length-1])}}}
// a translucent membrane sphere (organ, sac, spore bulb): rim darker, inside glowing, a soft wet highlight
function hbOrgan(P,cx,cy,rx,ry,R,glow,s,o){o=o||{};const q=P.q,G=glow||0;
 hbBlob(P,cx,cy,rx,ry,R,{s:s,wob:o.wob===undefined?.05:o.wob,k:o.k||4,amb:.3,sp:.04,n:.06,ao:.3,tm:(t,x,y,nx,ny,d)=>{const core=1-d;return t*.7+core*(.25+G*.25)+(d>.88?-.18:0)}});
 if(G>0)P.glow(cx*q,(cy+ry*.1)*q,Math.max(rx,ry)*q*1.1,R[R.length-2],G*.45);
 const hx=cx-rx*.38,hy=cy-ry*.45;hbEll(P,hx,hy,Math.max(.35,rx*.22),Math.max(.25,ry*.13),[R[R.length-2],R[R.length-1]],{amb:.7,ao:0});P.px(Math.floor((hx-rx*.08)*q),Math.floor(hy*q),HBW)}
// ---------------- BROOD: HIVE HEART (heart 28x22, 4 plain frames: pulse) and ASCENDED HEART (heart_asc 34x28) ----------------
// 8 hi frames, a double heartbeat (lub-dub): the core swells, the veins flare, the pores glow
const HBBEAT=[0,.75,.4,1,.45,.18,.06,0];
function hbHeartBody(P,asc){const q=P.q,S=asc?{cx:17,cy:20.6,rx:16,ry:6.4,mx:17,my:16.4,mrx:10.9,mry:6.9,ks:[-12,-8,-4,4,8,12],ky:18,kt:9,kk:1.25}:{cx:14,cy:15.2,rx:12.9,ry:5.8,mx:14,my:12.2,mrx:8.6,mry:5.8,ks:[-9,-5,5,9],ky:13,kt:6,kk:1.2};
 hbCreep(P,S.cx,S.cy,S.rx,S.ry,asc?11:5,{roots:asc?13:11});
 // tusks behind the mound (the far pair first)
 const tusk=k=>{const x0=S.mx+k,y0=S.ky,x1=S.mx+k*S.kk,y1=S.kt+Math.abs(k)/3+(asc?1:1);hbSpike(P,x0,y0,x1,y1,1.5,HBP.bn,k<0?-.7:.7);hbSpike(P,x0,y0,x1,y1,.6,[HBP.bn[5],HBP.bn[6],HBP.bn[7],HBP.bn[8]],k<0?-.7:.7)};
 for(const k of S.ks)if(Math.abs(k)<=5)tusk(k);
 // the mound: lobed flesh with ridges, darker folds and veins
 hbBlob(P,S.mx,S.my,S.mrx,S.mry,HBP.fl,{s:asc?21:7,wob:.11,k:6,amb:.16,sp:.05,n:.12,ao:.5,tm:(t,x,y,nx,ny,d)=>{const fold=Math.sin(Math.atan2(ny,nx)*9+d*4);return t+(fold>.8?-.14:fold<-.85?.06:0)-(d>.9?.1:0)}});
 hbBlob(P,S.mx-S.mrx*.35,S.my+S.mry*.2,S.mrx*.4,S.mry*.45,HBP.fl,{s:31,wob:.1,amb:.2,sp:.05,ao:.45});hbBlob(P,S.mx+S.mrx*.4,S.my+S.mry*.25,S.mrx*.38,S.mry*.42,HBP.fl,{s:37,wob:.1,amb:.14,sp:.04,ao:.5});
 for(let i=0;i<5;i++){const a=Math.PI*(.12+i*.19),r=.92;hbVein(P,S.mx+Math.cos(a)*S.mrx*.42,S.my+Math.sin(a)*S.mry*.3,S.mx+Math.cos(a)*S.mrx*r,S.my+Math.sin(a)*S.mry*r,HBP.vn,i*3+1,1,1)}
 for(const k of S.ks)if(Math.abs(k)>5)tusk(k);
 if(asc){// crown of bone spikes with acid tips
  for(const c of[[-5,6],[-2,3],[2,3],[5,6],[0,2]]){hbSpike(P,S.mx+c[0]*.6,11,S.mx+c[0],c[1]+.6,1.3,HBP.bn,c[0]*.05)}}
 // the cavity the heart sits in
 hbEll(P,S.mx,S.my-S.mry*.28,asc?5.2:4.3,asc?3.1:2.6,HBP.fl,{amb:.05,fl:.4,ao:0,tm:t=>t*.4})}
function hbHeart(asc){return(P,fr)=>{const q=P.q,b=HBBEAT[fr%8],S=asc?{mx:17,my:16.4,mrx:10.9,mry:6.9,r:4,cy:14.4}:{mx:14,my:12.2,mrx:8.6,mry:5.8,r:3.3,cy:10.6};
 hbBase(asc?'heart_asc':'heart',P,B=>hbHeartBody(B,asc));
 // glowing pores around the mound
 const N=asc?9:7,pts=[];for(let i=0;i<N;i++){const a=Math.PI*(1.12+i*(.76/(N-1))),x=S.mx+Math.cos(a)*S.mrx*.95,y=S.my+Math.sin(a)*S.mry*.75+S.mry*.75;pts.push([x,y,.45+(i%2)*.15,i])}
 hbPores(P,pts,asc?HBP.ac:HBP.fl,p=>(p[3]+fr)%3===0||b>.6);
 if(asc)for(const c of[[-5,6],[-2,3],[2,3],[5,6],[0,2]]){const x=S.mx+c[0],y=c[1]+.4;P.glow(x*q,y*q,(1.6+b*.8)*q,HBP.ac[6],.55+b*.3);hbEll(P,x,y,.55,.5,HBP.ac,{amb:.7,ao:0});P.px(Math.floor(x*q),Math.floor((y-.2)*q),HBW)}
 // the heart: a swelling translucent organ with a vein net, fed by arteries that plunge into the mound
 const r=S.r*(1+b*.2),cy=S.cy-b*.25,ar=(asc?.7:.58)*(1+b*.3),atm=t=>t*.72+b*.16;
 for(const k of[-1,1]){// a back pair diving into the mound behind, a front pair arching out and down
  hbTube(P,S.mx+k*r*.35,cy-r*.45,S.mx+k*r*.95,cy-r*1.05,S.mx+k*r*1.35,cy-r*.75,ar*.85,ar*.7,HBP.fl,{tm:atm});
  hbTube(P,S.mx+k*r*.7,cy+r*.15,S.mx+k*r*1.4,cy-r*.1,S.mx+k*r*1.6,cy+r*.6,ar,ar*.85,HBP.fl,{tm:atm,sp:.04});
  P.ell((S.mx+k*r*1.6)*q,(cy+r*.6+ar*.6)*q,ar*1.15*q,ar*.5*q,(x,y,nx,ny)=>ny>-.1?HBP.fl[ny>.5?1:2]:null)}
 hbOrgan(P,S.mx,cy,r,r*.88,HBP.fl,.5+b*.6,9,{wob:.07,k:3});
 const VR=b>.5?[HBP.fl[5],HBP.fl[9],HBP.fl[8],HBP.fl[10]]:[HBP.fl[4],HBP.vn[1],HBP.vn[2],HBP.fl[9]];
 hbMerid(P,S.mx,cy,r*.97,r*.86,[-1.15,-.5,.15,.8],VR,9,1);
 hbOut(P,OUT_A)}}
// ---------------- BROOD: BROOD SAC (sac 18x16) ----------------
// three breathing egg-sacs on a creep mat, embryos curled inside, veins, wet highlights; 6 frames
function hbSacSac(P,cx,cy,rx,ry,s,ph,emb){const q=P.q,k=1+.06*Math.sin(ph),RX=rx*k,RY=ry*(1+.05*Math.sin(ph));
 hbOrgan(P,cx,cy,RX,RY,HBP.fl,.35+.2*Math.sin(ph),s,{wob:.06,k:3});
 // the embryo, seen through the membrane: a curled segmented body with a big head and a dark eye, glowing faintly
 const ex=cx+RX*.05,ey=cy+RY*.15;P.glow(ex*q,ey*q,RX*q*.9,HBP.ac[5],.3+.15*Math.sin(ph+1));
 for(let i=6;i>=0;i--){const a=-.6+i*.62+emb,x=ex+Math.cos(a)*RX*.33*(1-i*.06),y=ey+Math.sin(a)*RY*.3*(1-i*.06),rr=i===0?.8:Math.max(.3,.62-i*.05);hbEll(P,x,y,rr,rr*.88,HBP.ac,{amb:.4,ao:.3,fl:.7,tm:t=>t*.9})}
 {const a=-.6+emb,x=ex+Math.cos(a)*RX*.33+.15,y=ey+Math.sin(a)*RY*.3-.1;P.px(Math.floor(x*q),Math.floor(y*q),HBP.ac[0]);if(q>=5)P.px(Math.floor(x*q)+1,Math.floor(y*q),HBP.ac[1])}
 // the membrane over it: a pink veil, a lit crescent on the upper left rim, the wet highlight again on top
 P.ell(cx*q,cy*q,RX*.82*q,RY*.82*q,(x,y,nx,ny)=>P.on(x,y)?HBP.fl[6]:null,.28);
 P.ell(cx*q,cy*q,RX*q,RY*q,(x,y,nx,ny)=>{const d=nx*nx+ny*ny;return d>.62&&d<.86&&nx+ny<-.55&&P.on(x,y)?HBP.fl[9]:null},.55);
 hbMerid(P,cx,cy,RX*.96,RY*.96,[-1.05,-.2,.85],[HBP.fl[3],HBP.vn[1],HBP.vn[2],HBP.fl[10]],s,1);
 const hx=cx-RX*.38,hy=cy-RY*.45;hbEll(P,hx,hy,Math.max(.35,RX*.2),Math.max(.25,RY*.12),[HBP.fl[9],HBP.fl[10]],{amb:.7,ao:0});P.px(Math.floor((hx-RX*.08)*q),Math.floor(hy*q),HBW)}
function hbSac(P,fr){const q=P.q,ph=fr/6*TAU;hbBase('sac',P,B=>{hbCreep(B,9,12.6,8.2,3.1,3,{roots:9})});
 hbSacSac(P,9,6.4,3.5,3.7,4,ph+2.1,.4);
 hbSacSac(P,5.4,9.5,3.8,4,2,ph,0);hbSacSac(P,12.6,9.5,3.8,4,3,ph+4.2,.9);
 // sinew holding the sacs down
 for(const x of[2.2,7.9,10.1,15.8])hbBar(P,x,12.4,x+(x<9?.8:-.8),10.6,.6,HBCR,.55);
 hbDrip(P,4.4,13.2,.8+(fr%3)*.3,HBP.fl);hbOut(P,OUT_A)}
// ---------------- BROOD: GUT PIT (pit 18x13) ----------------
// a fleshy crater ringed with teeth around a bubbling acid gut; 6 frames of bubbles
function hbPitBody(P){const q=P.q;
 hbCreep(P,9,8.4,8.4,3.8,13,{roots:8,pores:0});
 hbBlob(P,9,7,8.1,4.9,HBP.fl,{s:14,wob:.07,k:7,amb:.15,sp:.04,ao:.35,tm:(t,x,y,nx,ny,d)=>{const lip=d>.55&&d<.8;return lip?t+.1:t-(d<.55?.2:0)}});
 // the gut: a dark throat, then the acid surface
 hbEll(P,9,7.4,6,3.3,HBP.fl,{amb:0,fl:.3,ao:0,tm:(t,x,y,nx,ny)=>.1+(ny<0?.1:0)});
 hbEll(P,9,7.9,5.3,2.6,HBP.ac,{amb:.35,fl:.35,ao:.2,tm:(t,x,y,nx,ny)=>.45+(-nx*.1-ny*.15)+(hbN(x>>1,y>>1,4)-.5)*.1});
 // teeth around the inner lip, pointing in
 for(let i=0;i<12;i++){const a=i/12*TAU+.2,x=9+Math.cos(a)*6.1,y=7.4+Math.sin(a)*3.4;if(Math.sin(a)>.75)continue;hbSpike(P,x,y,9+Math.cos(a)*4.6,7.6+Math.sin(a)*2.4,.9,HBP.bn,0)}
 for(let i=0;i<6;i++){const a=Math.PI*(1.15+i*.14);hbVein(P,9+Math.cos(a)*6.8,7+Math.sin(a)*4.2,9+Math.cos(a)*7.9,7+Math.sin(a)*4.8+.8,HBP.vn,i,0)}}
function hbPit(P,fr){const q=P.q;hbBase('pit',P,hbPitBody);
 P.glow(9*q,7.9*q,5*q,HBP.ac[5],.25+.1*Math.sin(fr));
 // bubbles: rise, swell, pop; a ripple ring where one popped
 const B=[[6.4,7.6,0],[10.8,8.4,2],[8.6,7.2,4],[11.6,7.4,1],[7.4,8.8,3]];
 for(const b of B){const k=(fr+b[2])%6,r=[.25,.45,.65,.8,0,0][k];if(r>0){hbEll(P,b[0],b[1]-r*.3,r,r*.8,HBP.ac,{amb:.5,ao:0,sp:.15});P.px(Math.floor((b[0]-r*.4)*q),Math.floor((b[1]-r*.7)*q),HBW)}
  else if(k===4){P.ell(b[0]*q,b[1]*q,1.1*q,.55*q,(x,y,nx,ny)=>nx*nx+ny*ny>.6?HBP.ac[8]:null)}}
 hbDrip(P,3.6,9.6,.6+(fr%2)*.4,HBP.ac);hbOut(P,OUT_A)}
// ---------------- BROOD: SPORE TOWER I-III (tower 13x20, tower2 15x23, tower3 17x27) ----------------
const HBTW=[null,{w:13,h:20,cx:6.5,by:16.6,top:8,r:4.1,bw:2.6,pods:[]},{w:15,h:23,cx:7.5,by:19.4,top:8.4,r:4.7,bw:3,pods:[[2.8,12],[11.8,14]]},
 {w:17,h:27,cx:8.5,by:23.4,top:10,r:5.5,bw:3.6,pods:[[2.6,12.2],[14.2,14.4],[2.6,17.4]]}];
function hbTowerBody(P,lv){const q=P.q,T=HBTW[lv],cx=T.cx;
 hbCreep(P,cx,T.by,T.w/2-.6,2.5,lv*7,{roots:7});
 // stems to the side pods (behind the stalk)
 for(const p of T.pods)hbBar(P,p[0]+(p[0]<cx?.8:-.8),p[1]+.6,cx,p[1]+2.4,.7,HBP.ch,.45);
 // the stalk: segmented chitin, twisted sinew, lit from the left
 const y0=T.top+T.r*.5,y1=T.by;hbPoly(P,[[cx-T.bw*.38,y0],[cx+T.bw*.38,y0],[cx+T.bw*.6,y1],[cx-T.bw*.6,y1]],(x,y)=>{const wx=(x+.5)/q,wy=(y+.5)/q,hw=T.bw*(.38+.22*(wy-y0)/(y1-y0)),u=(wx-cx)/hw;
  let t=.5-u*.32+(Math.abs(u)>.8?-.12:0);const seg=((wy-y0)*.75)%1;if(seg<.14)t-=.2;else if(seg<.3)t+=.1;if(Math.abs(((wy*.8+u*1.2)%2)-1)<.12)t-=.1;return hbT(HBP.ch,t,x,y)});
 // bone spikes along the stalk
 for(let i=0;i<lv+2;i++){const y=y1-2.4-i*((y1-y0-1)/(lv+2)),l=i%2===0,x=cx+(l?-1:1)*T.bw*.45;hbSpike(P,x,y,x+(l?-1.6:1.6),y-1.3,.8,HBP.bn,l?-.2:.2)}
 for(const p of T.pods)hbEll(P,p[0],p[1]+1.3,.9,.4,HBP.ch,{amb:.3})}
function hbTower(lv){return(P,fr)=>{const q=P.q,T=HBTW[lv],cx=T.cx,ph=fr/4*TAU,pw=.5+.5*Math.sin(ph);hbBase('tower'+lv,P,B=>hbTowerBody(B,lv));
 for(const p of T.pods){hbOrgan(P,p[0],p[1],1.35,1.25,HBP.ac,.4+.4*((fr+p[0])%2),p[0]|0,{wob:.05})}
 // the spore bulb: translucent acid membrane, spores swirling inside, a crown of spikes
 const r=T.r*(1+.035*Math.sin(ph)),by=T.top-T.r*.1+.2;
 const cs=lv===3?HBP.fl:HBP.bn;for(let i=0;i<(lv===3?7:5);i++){const a=Math.PI*(1.1+i*(.8/((lv===3?7:5)-1))),x0=cx+Math.cos(a)*r*.8,y0=by+Math.sin(a)*r*.8,x1=cx+Math.cos(a)*(r+1.6),y1=by+Math.sin(a)*(r+1.2)-.4;
  hbSpike(P,x0,y0,clamp(x1,.7,T.w-.7),Math.max(.7,y1),.9,cs,0)}
 hbOrgan(P,cx,by,r,r*.95,HBP.ac,.45+.45*pw,lv*5,{wob:.05,k:5});
 for(let i=0;i<6;i++){const a=ph*.5+i*1.05,d=.25+.5*hbN(i,lv,3),x=cx+Math.cos(a)*r*d,y=by+Math.sin(a)*r*d*.8;P.px(Math.floor(x*q),Math.floor(y*q),HBP.ac[9]);if(q>=4)P.px(Math.floor(x*q)+1,Math.floor(y*q),HBP.ac[7])}
 hbMerid(P,cx,by,r*.97,r*.92,[-1.1,-.25,.7],[HBP.ac[2],HBP.ac[3],HBP.ac[4],HBP.ac[9]],lv,0);
 if(lv===3){for(let i=0;i<3;i++){const x=cx+(i-1)*2.2,y=by-r-.2+Math.abs(i-1)*.9;P.glow(x*q,y*q,1.4*q,HBP.fl[8],.5+.3*pw);P.px(Math.floor(x*q),Math.floor(y*q),HBP.fl[10])}}
 hbOut(P,OUT_A)}}
// ---------------- BROOD: GENE POOL (pool 22x14) and ASCENDANT POOL (pool_asc 28x19) ----------------
// a rim of ribbed bone and chitin around glowing gene fluid; ripples spread and a double helix of light turns; 6 frames
function hbPoolRim(P,cx,cy,rx,ry,s){const q=P.q;
 hbBlob(P,cx,cy,rx,ry,HBP.bn,{s:s,wob:.04,k:9,amb:.2,sp:.03,n:.1,ao:.4,tm:(t,x,y,nx,ny,d)=>{const rib=Math.sin(Math.atan2(ny,nx)*14);return t+(rib>.6?.1:rib<-.7?-.14:0)+(d<.7?-.25:0)}})}
function hbFluid(P,cx,cy,rx,ry,R,fr,s){const q=P.q,ph=fr/6*TAU;
 hbEll(P,cx,cy,rx,ry,R,{amb:.3,fl:.25,ao:0,tm:(t,x,y,nx,ny)=>{const d=Math.hypot(nx,ny);let v=.42+(-ny*.12)+(1-d)*.25;
  const rp=Math.sin(d*9-ph*1.6+s);if(rp>.82)v+=.22;else if(rp<-.9)v-=.06;if(d>.9)v-=.2;return v}});
 // the turning helix of light
 for(let i=0;i<14;i++){const u=i/13,x=cx-rx*.75+u*rx*1.5,a=u*TAU*1.2+ph;for(const k of[0,Math.PI]){const y=cy+Math.sin(a+k)*ry*.4,front=Math.cos(a+k)>0;P.px(Math.floor(x*q),Math.floor(y*q),front?R[R.length-1]:R[R.length-3])}}}
function hbPool(asc){return(P,fr)=>{const q=P.q;
 if(!asc){hbBase('pool',P,B=>{hbCreep(B,11,8.6,10.3,4.6,17,{roots:10,pores:0});hbPoolRim(B,11,7.6,10,5.3,19)});
  hbFluid(P,11,7.9,7.5,3.5,HBP.fl,fr,0);P.glow(11*q,7.9*q,6*q,HBP.fl[7],.25);
  for(const b of[[7.6,8.4,0],[13.8,7.2,3]]){const k=(fr+b[2])%6;if(k<3){const r=.3+k*.18;hbEll(P,b[0],b[1],r,r*.8,HBP.fl,{amb:.6,ao:0});P.px(Math.floor((b[0]-r*.3)*q),Math.floor((b[1]-r*.5)*q),HBW)}}}
 else{hbBase('pool_asc',P,B=>{hbCreep(B,14,12,13.3,5.8,23,{roots:12,pores:0});hbPoolRim(B,14,11,13,6.8,29);
   hbEll(B,14,11.3,10.2,4.8,HBP.ac,{amb:.3,fl:.3,ao:0,tm:(t,x,y,nx,ny)=>{const d=Math.hypot(nx,ny);return .5+(1-d)*.2-(d>.9?.25:0)+(hbN(x>>1,y>>1,2)-.5)*.1}})});
  hbFluid(P,14,11.5,6.6,2.9,HBP.fl,fr,1);P.glow(14*q,11.5*q,8*q,HBP.ac[6],.22);
  for(const s of[[3,9],[7,5],[14,3],[21,5],[25,9]])hbSpike(P,s[0]+(s[0]<14?.6:s[0]>14?-.6:0),s[1]+5.4,s[0],s[1],1.3,HBP.bn,s[0]<14?-.25:s[0]>14?.25:0);
  hbBar(P,7,5.2,14,3.2,.7,HBP.bn,.6);hbBar(P,14,3.2,21,5.2,.7,HBP.bn,.4);
  for(const s of[[3,9],[7,5],[14,3],[21,5],[25,9]]){const on=(fr+s[0])%3!==0;P.glow(s[0]*q,(s[1]-.4)*q,(on?1.8:1.1)*q,HBP.ac[6],on?.7:.35);hbEll(P,s[0],s[1]-.4,.55,.5,HBP.ac,{amb:on?.8:.4,ao:0})}}
 hbOut(P,OUT_A)}}
// ---------------- BROOD: BURROW (burrow 14x11) ----------------
function hbBurBody(P){const q=P.q;
 hbCreep(P,7,7.2,6.4,3.1,27,{roots:7});
 hbBlob(P,7,6.4,6.1,4,HBP.ch,{s:33,wob:.08,k:6,amb:.18,sp:.05,ao:.4,tm:(t,x,y,nx,ny,d)=>{const ring=Math.sin(Math.atan2(ny,nx)*7);return t+(ring>.7?.1:0)}});
 // the tunnel mouth: darkness deepening inward, a wet lip
 hbEll(P,7,6.5,3.7,2.3,HBP.fl,{amb:0,fl:.2,ao:0,tm:(t,x,y,nx,ny)=>{const d=Math.hypot(nx,ny);return d>.82?.32:d>.6?.12:0}});
 for(let i=0;i<9;i++){const a=i/9*TAU+.3,x=7+Math.cos(a)*3.6,y=6.5+Math.sin(a)*2.2;if(Math.sin(a)>.6)continue;hbSpike(P,x,y,7+Math.cos(a)*2.4,6.6+Math.sin(a)*1.3,.7,HBP.bn,0)}}
function hbBurrow(P,fr){const q=P.q;hbBase('burrow',P,hbBurBody);
 if(fr===1||fr===2){for(const ex of[6.2,7.8]){P.glow(ex*q,6.9*q,.9*q,HBP.hz[5],.6);P.px(Math.floor(ex*q),Math.floor(6.9*q),HBP.hz[6])}}
 if(fr===3)hbDrip(P,9.2,7.8,.7,HBP.ac);hbOut(P,OUT_A)}
// ---------------- draw hooks: construction sites and damage ----------------
// cached overlays derived from frame 0 of a sprite's hi art at scale q: 'v' VERTX hologram (cyan wireframe with scan
// lines), 'b' brood membrane (a fleshy translucent bud with veins), 'd1'/'d2' damage (scorch and cracks / wounds and ooze)
function hbOver(s,kind){const q=hiQ(),key=kind+q;if(!s.hbo)s.hbo={};let c=s.hbo[key];if(c)return c;
 const src=hiS(s,0,false,false),w=src.width,h=src.height;c=mkCv(w,h);const x=cx2d(c);x.drawImage(src,0,0);const img=x.getImageData(0,0,w,h),D=img.data,O=new Uint8Array(w*h);
 for(let i=0;i<w*h;i++)O[i]=D[i*4+3]>0?1:0;const on=(i,j)=>i>=0&&j>=0&&i<w&&j<h&&O[j*w+i];
 const vx=kind==='v',dmg=kind[0]==='d',lv=dmg?+kind[1]:0,sd=(s.w*31+s.h*17)|0,isV=s.ol===OUT_H;
 // damage blotches: a few scorch / wound centres inside the body
 const spots=[];if(dmg){const n=lv===2?6:3;for(let k=0;k<n*5&&spots.length<n;k++){const px=Math.floor(hsh(k,sd)*w),py=Math.floor((.25+.65*hsh(sd,k))*h);if(on(px,py)&&on(px-q,py)&&on(px+q,py))spots.push([px,py,(1+hsh(k+7,sd)*1.6)*q*(lv===2?1.3:1)])}}
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=(j*w+i)*4;if(!O[j*w+i]){D[k+3]=0;continue}const edge=!on(i-1,j)||!on(i+1,j)||!on(i,j-1)||!on(i,j+1),r=D[k],g=D[k+1],b=D[k+2],lum=(r+g+b)/765;
  if(vx){if(edge){D[k]=150;D[k+1]=250;D[k+2]=255;D[k+3]=235}else if(j%3===0){D[k]=79;D[k+1]=227;D[k+2]=255;D[k+3]=110}else{D[k]=20;D[k+1]=110+lum*90;D[k+2]=150+lum*80;D[k+3]=60+lum*90}continue}
  if(!dmg){const v=Math.sin(i*.35/q*3+Math.sin(j*.5/q)*2)>.92;if(edge){D[k]=255;D[k+1]=120;D[k+2]=190;D[k+3]=210}else if(v){D[k]=60;D[k+1]=10;D[k+2]=50;D[k+3]=170}else{D[k]=150+lum*80;D[k+1]=40+lum*60;D[k+2]=120+lum*60;D[k+3]=120}continue}
  // damage: inside the blotches only (never on the outline), with a ragged edge; VERTX scorch black-brown, brood wounds dark red
  let a=0,best=1e9;if(edge){D[k+3]=0;continue}for(const sp of spots){const d=Math.hypot(i-sp[0],(j-sp[1])*1.3)/sp[2];if(d<best)best=d}
  const rag=best+(hsh(i>>1,j>>1)-.5)*.5;if(rag<1){a=rag<.55?.85:.55;if(isV){const crack=hsh(i,j*3)>.93;D[k]=crack?255:28;D[k+1]=crack?160:20;D[k+2]=crack?60:24}else{D[k]=rag<.45?40:110;D[k+1]=rag<.45?120:12;D[k+2]=rag<.45?40:40}}
  else if(isV&&rag<1.3&&((i+j)%3===0)){a=.4;D[k]=20;D[k+1]=16;D[k+2]=22}
  D[k+3]=a*255}
 x.putImageData(img,0,0);return s.hbo[key]=c}
// a structure under construction (prog < 1): VERTX - a hologram of the finished building with the built part rising inside
// a scaffold, a welding line with sparks; brood - a fleshy translucent bud, the living structure growing up from the creep
// behind a wavy glowing front. true = drawn (else the caller draws its plain site)
function hbSite(e,sn,x,fy,t,wh){const s=SPR[sn];if(!s||!hiOn(s))return false;const q=hiQ(),p=clamp(e.prog,0,1),vx=e.t===1,C=hiS(s,0,false,wh),
 X=hiR(x-s.w/2),Y=hiR(fy-s.h+1),W=s.w,H=s.h,cut=H*(1-p),fyB=Y+cut;
 ctx.globalAlpha=(vx?.42:.55)+.12*Math.sin(t*(vx?11:3)+e.id);ctx.drawImage(hbOver(s,vx?'v':'b'),X,Y,W,H);ctx.globalAlpha=1;
 if(vx){const sy=Math.floor(cut*q);if(sy<C.height)ctx.drawImage(C,0,sy,C.width,C.height-sy,X,Y+sy/q,W,(C.height-sy)/q);
  // scaffold poles and bars up to just above the build front
  const u=1/q,top=Math.max(Y,fyB-2);ctx.fillStyle='#5f7d9c';for(const px of[X+.6,X+W-1.2]){ctx.fillRect(px,top,u*2,Y+H-top-1);ctx.fillStyle='#a9c1d9';ctx.fillRect(px,top,u,Y+H-top-1);ctx.fillStyle='#5f7d9c'}
  for(let yy=Y+H-2;yy>top;yy-=3){ctx.fillStyle='#2f425e';ctx.fillRect(X+.6,yy,W-1.2,u*2);ctx.fillStyle='#ffc23d';for(let xx=X+1.5;xx<X+W-1.5;xx+=2)ctx.fillRect(xx,yy,u*2,u)}
  // the welding line with sparks
  ctx.globalCompositeOperation='lighter';ctx.fillStyle='#4fe3ff';ctx.globalAlpha=.8;ctx.fillRect(X+.6,fyB-u,W-1.2,u*2);ctx.globalAlpha=1;
  for(let i=0;i<3;i++){const sx=X+1+((t*(9+i*5)+i*7.3+e.id)%(W-2)),fl=((t*14+i)|0)%2;ctx.fillStyle=fl?'#ffffff':'#ffe14d';ctx.fillRect(sx,fyB-u*2,u*2,u*2);ctx.fillStyle='#ffc23d';ctx.fillRect(sx+u*(i-1)*2,fyB-u*4-((t*20+i*3)%2)*u,u,u)}
  ctx.globalCompositeOperation='source-over'}
 else{// living tissue grows up in strips behind a wavy front
  const sw=1;for(let i=0;i<W;i+=sw){const c=cut+Math.sin(i*.9+t*2.4+e.id)*.8+Math.sin(i*.37-t*1.3)*.5,sy=Math.max(0,Math.floor(c*q));if(sy>=C.height)continue;ctx.drawImage(C,Math.floor(i*q),sy,Math.floor(sw*q),C.height-sy,X+i,Y+sy/q,sw,(C.height-sy)/q)}
  ctx.globalCompositeOperation='lighter';const u=1/q;for(let i=1;i<W-1;i+=1.5){const c=cut+Math.sin(i*.9+t*2.4+e.id)*.8+Math.sin(i*.37-t*1.3)*.5;if(c<0||c>H-1)continue;const lit=((i*3+t*6+e.id)|0)%5===0;
   ctx.fillStyle=lit?'#d4ff9a':'#7cff4f';ctx.globalAlpha=lit?.9:.45;ctx.fillRect(X+i,Y+c,u*2,u*2)}ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
 return true}
// damage on a finished structure below 60% health: scorch and cracks with smoke (and fire below 30%) for VERTX; open
// wounds with ooze and dripping for the brood. Draw-only (no particles, nothing random): positions come from the id.
const HBSMK=['#2a2430','#3a3240','#4a4050'];
function hbDmg(e,sn,x,fy,t){if(e.prog<1||e.fl>0)return;const f=e.hp/Math.max(1,e.mhp);if(f>=.6)return;const s=SPR[sn];if(!s||!hiOn(s))return;
 const lv=f<.3?2:1,X=hiR(x-s.w/2),Y=hiR(fy-s.h+1),vx=e.t===1,id=e.id|0;ctx.drawImage(hbOver(s,'d'+lv),X,Y,s.w,s.h);
 const n=lv+(s.w>30?1:0);for(let i=0;i<n;i++){const px=X+s.w*(.25+.5*hsh(id,i+3)),py=Y+s.h*(.3+.3*hsh(i+5,id));
  if(vx){// smoke puffs rising and growing, fire at the root below 30%
   for(let k=0;k<3;k++){const ph=((t*.45+k/3+hsh(id,i))%1),r=1+Math.round(ph*3),g=glowSpr(r,HBSMK[k%3]);ctx.globalAlpha=(1-ph)*.6;dImg(g,hiR(px+Math.sin(t*1.3+k+i)*1.2+ph*2-r),hiR(py-ph*12-r))}
   if(lv===2){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.55+.35*Math.sin(t*17+i*2);const g=glowSpr(2,((t*9+i)|0)%2?'#ff7a1a':'#ffc23d');dImg(g,hiR(px-2),hiR(py-2.5));
    ctx.fillStyle='#ffe14d';ctx.globalAlpha=.9;ctx.fillRect(hiR(px-.3+Math.sin(t*23+i)*.5),hiR(py-1-((t*3+i)%1)*3),1/ZM.k*2,1/ZM.k*2);ctx.globalCompositeOperation='source-over'}}
  else{// ooze drips running down and falling
   for(let k=0;k<2;k++){const ph=((t*.6+k*.5+hsh(i,id))%1),dx=px+(k-.5)*1.5;ctx.globalAlpha=1-ph*.6;ctx.fillStyle=lv===2?'#7cff4f':'#2fa83f';ctx.fillRect(hiR(dx),hiR(py+ph*5),1/ZM.k*2,1/ZM.k*(2+ph*4))}
   if(lv===2){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.25+.15*Math.sin(t*4+i);const g=glowSpr(3,'#7cff4f');dImg(g,hiR(px-3),hiR(py-3));ctx.globalCompositeOperation='source-over'}}}
 ctx.globalAlpha=1}
// the sprite a structure is drawn with (for the generic hooks)
function hbSprOf(e){if(e.type==='hq')return(e.lvl|0)>=2?'hq2':'hq';if(e.type==='turret')return(e.lvl|0)>=3?'turret3':(e.lvl|0)>=2?'turret2':'turret';if(e.type==='watch')return(e.wlv|0)>=2?'watch2':'watch';return e.spr||e.d.spr||e.type}
// ---------------- registration ----------------
// [name, painter, hi frames, hi frame rate (frames per second; 0 = the plain timing)]
const HB_LIST=[['hq',hbHQ,8,4],['hq2',hbHQ2,8,4],['citadel',hbCit,8,4],['turret',hbTurret1,2,0],['turret2',hbTurret2,2,0],['turret3',hbTurret3,2,0],
 ['hbth1',hbTurHeadP(1),16,0],['hbth2',hbTurHeadP(2),16,0],['hbth3',hbTurHeadP(3),16,0],['outpost',hbOutpost,4,3],['pylon',hbPylon,4,6],
 ['fence_h',hbFenceH,1,0],['fence_v',hbFenceV,1,0],['gate_c',hbGateH(0),1,0],['gate_o',hbGateH(1),1,0],['gate_cv',hbGateV(0),1,0],['gate_ov',hbGateV(1),1,0],
 ['watch',hbWatch(1),4,0],['watch2',hbWatch(2),4,0],
 ['heart',hbHeart(0),8,4.4],['heart_asc',hbHeart(1),8,4.4],['sac',hbSac,6,3],['pit',hbPit,6,4],['tower',hbTower(1),4,4],['tower2',hbTower(2),4,4],['tower3',hbTower(3),4,4],
 ['pool',hbPool(0),6,4],['pool_asc',hbPool(1),6,4],['burrow',hbBurrow,4,1.5]];
function hiBld(){if(typeof elArtOK==='function'&&typeof EL!=='undefined')try{elArtOK()}catch(e){}
 for(let lv=1;lv<=3;lv++){const T=HBTU[lv];if(!SPR['hbth'+lv])defS('hbth'+lv,null,[Array(T.hh).fill('.'.repeat(T.hw))])}
 for(const r of HB_LIST){const s=defHi(r[0],r[1],r[2]);if(s)s.hbFps=r[3]||0}}
// the frame to draw: hi art on and a hi frame rate set -> the hi frame at that rate, else the plain frame fr0
function hbFrS(name,fr0,t,id){const s=SPR[name];if(!s||!s.hbFps||!hiOn(s))return fr0;return((t*s.hbFps+(id|0)*.37)|0)%s.hiN}
