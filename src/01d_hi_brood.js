// ===================== 01d_hi_brood: HI-BIT brood art =====================
// Every brood unit painted at the screen's own resolution (toolkit: 01c_hi.js): the castes and their mutations, the queen at
// every level, the royal brood, the Empress, eggs, larvae, cocoons, the borer (and its tunnel mound), the flyers. hiBrood()
// registers them all with defHi; it runs once at boot right after the plain sprites are built. Hit boxes, anchors and facing
// (RIGHT) are the plain sprite's: a painting fills the same footprint, feet on the same row.
// Painting is in world units (x,y in plain-sprite pixels from the top-left of the canvas, outline row included) so shapes
// scale with q; details that must stay crisp (glints, veins, pores) are single hi pixels.
// Walkers have 8 frames: 0/1 = the plain sprite's two walk stances (anything that passes 0/1 still looks right), 2/3 = the
// passing poses between them, 4-6 = idle breathing, 7 = strike (drones: chewing). hbFr() maps time and state to a frame for
// drawEnt (10_render.js); flyers, eggs, larvae and cocoons get smoother cycles the same way.

// ---------- ramps: dark -> light, the last tone is the specular glint; shadows lean violet, lights lean warm ----------
function hbRm(a){return a.map(hex2rgb)}
const HBR={
 skin:hbRm(['#14040e','#2e0a24','#4e1440','#74205e','#9a2e78','#c44892','#ec74b4','#ffd6ee']),
 pur:hbRm(['#0e0418','#1e0d34','#341856','#4f2682','#7a3db0','#9659ca','#bb88e4','#f2e2ff']),
 pud:hbRm(['#0a0314','#170a28','#261244','#3a1c64','#55298a','#7140a8','#9264c8','#e0ccff']),
 mag:hbRm(['#1a0518','#3a0e36','#62194f','#8c2870','#b8337f','#e04c98','#ff80c2','#ffe4f2']),
 acid:hbRm(['#071c0e','#103a1c','#1d5c2c','#2c8c3a','#4cc43e','#7cff4f','#bcff8c','#f4ffe0']),
 bone:hbRm(['#1e1020','#3e2a34','#62504a','#8a7a5a','#b2a27c','#d8c9a0','#efe2bc','#fffcee']),
 crim:hbRm(['#0e0208','#24050f','#420b20','#661434','#8e2042','#b8324f','#e04e6e','#ff8ea8','#ffe6ee']),
 plum:hbRm(['#100410','#22081e','#3a0e34','#5a184c','#82286a','#aa4288','#d070b0','#ffd8f0']),
 dirt:hbRm(['#120a16','#241a2a','#382a3c','#4e3c4e','#665064','#82687a','#a48a98','#e8d8dc']),
 gold:hbRm(['#2e1406','#6a3a0c','#a8661a','#e09a28','#ffc23d','#ffe14d','#fff1b8','#ffffff']),
 vio:hbRm(['#0c030c','#1e0620','#320c34','#4c1450','#6a2068','#8e3486','#b456a8','#f0c0e8'])};
const HBE={// glowing eye ramps: socket, iris dark, iris, core, hot
 y:hbRm(['#1a0610','#7a3a06','#e08c10','#ffd84a','#fffbd8']),
 g:hbRm(['#06180a','#1d6a24','#4cd83a','#b0ff7c','#f6ffe8']),
 r:hbRm(['#1a0208','#7a0a1e','#e0203c','#ff7a8a','#fff0f2']),
 p:hbRm(['#1a0418','#7a1a6a','#e04ab0','#ffa0dc','#fff0fa'])};
// light from the upper left, a little toward the viewer
const HBLX=-.5,HBLY=-.62,HBLZ=.6;
let HBD=.5,HBQ=3,HBN=0,HBC=0;const HBGL=[];
function hbBeg(P){P.mk=new Uint16Array(P.w*P.h);HBN=HBC=0;HBQ=P.q;HBD=P.q>=5?.6:P.q>=4?.5:P.q>=3?.3:.15;HBGL.length=0}
function hbSet(P,x,y,c,a){if(x<0||y<0||x>=P.w||y>=P.h)return;const i=(y*P.w+x)*4,D=P.d;if(P.mk)P.mk[i>>2]=HBC;
 if(a===undefined||a>=1||!D[i+3]){D[i]=c[0];D[i+1]=c[1];D[i+2]=c[2];D[i+3]=a===undefined||a>=1?255:Math.max(D[i+3],a*255|0);return}
 D[i]+=(c[0]-D[i])*a;D[i+1]+=(c[1]-D[i+1])*a;D[i+2]+=(c[2]-D[i+2])*a}
// is (x,y) already painted by an earlier part (not the current one)?
function hbOv(P,x,y){const i=y*P.w+x;return P.d[i*4+3]>200&&(!P.mk||P.mk[i]!==HBC)}
// the gloss curve: gc bends the tone curve (most of a surface in shadow); above 1.5 the diffuse light is held down further and the
// light gathers in a narrow wet band
const HBGT={};function hbGc(t,gc){if(t<=0)return t;let T=HBGT[gc];if(!T){T=HBGT[gc]=new Float32Array(257);for(let i=0;i<=256;i++){const u=i/200,p=Math.pow(u,gc);T[i]=gc>1.5?p*.74+(u>.9?(u-.9)*1.7:0):p}}
 const f=t*200;if(f>=256)return T[256]+(t-1.28)*gc;const i=f|0;return T[i]+(T[i+1]-T[i])*(f-i)}
// tone for lighting value L (-1..1) on ramp R, with an ordered dither between steps; o shifts the ramp
function hbTn(R,L,x,y,o,sp){const n=R.length-2;if(sp&&L>.955)return R[n+1];let v=(L+.46)/1.3*n+(o||0)+(hpDith(x,y)-.5)*HBD;v=Math.round(v);return R[v<0?0:v>n?n:v]}
// shaded ellipse (world units). o: a angle, o tone shift, sp specular, rim bounce light, bx/by plate grooves (local -1..1
// positions; each plate between two grooves is shaded as its own barrel: ridged chitin), bk groove bend, sg ridge strength,
// tx chitin grain, f(v,nx,ny,x,y,r2) custom tone tweak, cl clip (x,y world)->bool, ct contour width over earlier parts
function hbBands(b){if(!b)return null;const r=[-1.5].concat(b.slice().sort((x,y)=>x-y));r.push(1.5);return r}
function hbEl(P,x,y,rx,ry,R,o){o=o||{};HBC=o.id||++HBN;const q=P.q,a=o.a||0,ca=Math.cos(a),sa=Math.sin(a),X=x*q,Y=y*q,RX=Math.max(.5,rx*q),RY=Math.max(.5,ry*q),rm=Math.max(RX,RY)+1,
  n=R.length-2,off=o.o||0,BX=hbBands(o.bx),BY=hbBands(o.by),bk=o.bk||0,sg=o.sg===undefined?.4:o.sg,gw=Math.max(1,q*.3),tx=(o.tx||0)*(q>=4?.65:.45),sd=o.sd||7,
  rim=o.rim===undefined?.6:o.rim,ct=o.ct===undefined?1:o.ct,sp=o.sp,gc=o.gc||0,lw=Math.max(1,q*.28),pit=q>=3?(o.pit||0):0,pc=Math.max(3,Math.round(q*1.3));
 const hw=Math.sqrt(RX*RX*ca*ca+RY*RY*sa*sa)+1,hh=Math.sqrt(RX*RX*sa*sa+RY*RY*ca*ca)+1;
 for(let py=Math.max(0,Math.floor(Y-hh));py<=Math.min(P.h-1,Math.ceil(Y+hh));py++){for(let px=Math.max(0,Math.floor(X-hw));px<=Math.min(P.w-1,Math.ceil(X+hw));px++){
  const dx=px+.5-X,dy=py+.5-Y,lx=dx*ca+dy*sa,ly=-dx*sa+dy*ca,nx=lx/RX,ny=ly/RY,r2=nx*nx+ny*ny;if(r2>1)continue;if(o.cl&&!o.cl(px/q,py/q))continue;
  let pnx=nx,pny=ny,gr=0,lp=0;
  if(BX){const l=nx-bk*ny*ny;let k=1;while(k<BX.length-1&&l>=BX[k])k++;const lo=BX[k-1],hi=BX[k],s=(l-Math.max(lo,-1))/(Math.min(hi,1)-Math.max(lo,-1));pnx+=(s-.5)*sg;
   if(lo>-1.4&&(l-lo)*RX<gw)gr=1;else if(lo>-1.4&&(l-lo)*RX<gw+lw)lp=1}
  if(BY){const l=ny-bk*nx*nx;let k=1;while(k<BY.length-1&&l>=BY[k])k++;const lo=BY[k-1],hi=BY[k],s=(l-Math.max(lo,-1))/(Math.min(hi,1)-Math.max(lo,-1));pny+=(s-.5)*sg*.8;
   if(lo>-1.4&&(l-lo)*RY<gw)gr=1;else if(lo>-1.4&&(l-lo)*RY<gw+lw)lp=1}
  let p2=pnx*pnx+pny*pny;if(p2>1){const k=1/Math.sqrt(p2);pnx*=k;pny*=k;p2=1}
  const wx=pnx*ca-pny*sa,wy=pnx*sa+pny*ca,nz=Math.sqrt(1-p2),L=wx*HBLX+wy*HBLY+nz*HBLZ;
  if(ct&&hbOv(P,px,py)){const g=2*Math.sqrt(nx*nx/(RX*RX)+ny*ny/(RY*RY))+1e-6;if((1-r2)/g<ct){hbSet(P,px,py,R[L>.35?2:L>-.1?1:0]);continue}}
  if(gr){hbSet(P,px,py,R[Math.max(0,Math.min(n,Math.round((L+.46)/1.3*n+off-2.4)))]);continue}
  if(sp&&r2<.86){if(L>(gc?.982:.94)){hbSet(P,px,py,R[n+1]);continue}}
  let t0=(L+.46)/1.3;if(gc)t0=hbGc(t0,gc);let v=t0*n+off+(lp?1.1:0);if(sp&&L>(gc?.955:.91)&&r2<.86)v=Math.max(v,n);
  if(pit){const cx=(px/pc)|0,cy=(py/pc)|0,h1=hsh(cx*7+sd,cy*11);if(h1<pit){const ox=cx*pc+1+((hsh(cx,cy*3+sd)*(pc-2))|0),oy=cy*pc+1+((hsh(cx*5+sd,cy)*(pc-2))|0);if(px===ox&&py===oy)v-=1.8;else if(px===ox+1&&py===oy+1)v+=.9}}
  if(rim&&r2>.55){const f=wx*.62+wy*.78;if(f>.2)v+=rim*(r2-.55)*2.2*(f-.2)}
  if(tx)v+=(hsh(px*3+sd,py*5+sd)-.5)*tx;
  if(o.f)v=o.f(v,nx,ny,px,py,r2);
  v+=(hpDith(px,py)-.5)*HBD;v=Math.round(v);hbSet(P,px,py,R[v<0?0:v>n?n:v])}}}
// tapered capsule from (x0,y0) radius r0 to (x1,y1) radius r1, shaded as a cylinder
function hbCp(P,x0,y0,x1,y1,r0,r1,R,o){o=o||{};HBC=o.id||++HBN;const q=P.q,X0=x0*q,Y0=y0*q,X1=x1*q,Y1=y1*q,R0=Math.max(.55,r0*q),R1=Math.max(.45,r1*q),
  dx=X1-X0,dy=Y1-Y0,l2=dx*dx+dy*dy||1e-6,m=Math.max(R0,R1)+1,n=R.length-2,off=o.o||0,rim=o.rim===undefined?.8:o.rim,ct=o.ct===undefined?1:o.ct;
 for(let py=Math.floor(Math.min(Y0,Y1)-m);py<=Math.ceil(Math.max(Y0,Y1)+m);py++){if(py<0||py>=P.h)continue;
  for(let px=Math.floor(Math.min(X0,X1)-m);px<=Math.ceil(Math.max(X0,X1)+m);px++){if(px<0||px>=P.w)continue;
   const ex=px+.5-X0,ey=py+.5-Y0;let t=(ex*dx+ey*dy)/l2;t=t<0?0:t>1?1:t;const cx=ex-dx*t,cy=ey-dy*t,r=R0+(R1-R0)*t,d2=cx*cx+cy*cy;if(d2>r*r)continue;
   const nx=cx/r,ny=cy/r,r2=nx*nx+ny*ny,nz=Math.sqrt(Math.max(0,1-r2)),L=nx*HBLX+ny*HBLY+nz*HBLZ;
   if(ct&&r>1.2&&r-Math.sqrt(d2)<ct&&hbOv(P,px,py)){hbSet(P,px,py,R[L>.35?2:L>-.1?1:0]);continue}
   if(o.sp&&L>(o.gc?.975:.95)&&r>1.4){hbSet(P,px,py,R[n+1]);continue}
   let t0=(L+.46)/1.3;if(o.gc)t0=hbGc(t0,o.gc);let v=t0*n+off+(o.g?o.g*(t-.5):0);if(rim&&r2>.5){const f=nx*.62+ny*.78;if(f>.2)v+=rim*(r2-.5)*2*(f-.2)}
   v+=(hpDith(px,py)-.5)*HBD;v=Math.round(v);hbSet(P,px,py,R[v<0?0:v>n?n:v])}}}
// a smooth tube through pts with radius tapering r0 -> r1 along the length: one continuous surface (the normal comes from the
// nearest point on the whole spine, so there are no seams at the joints)
const HBX=new Float64Array(8*40);// scratch for hbCh: x, y, radius, length, and the segment boxes (no garbage per call)
function hbCh(P,pts,r0,r1,R,o){o=o||{};HBC=o.id||++HBN;const q=P.q,m=Math.min(40,pts.length),A=HBX,X=0,Y=40,RR=80,S=120,BX0=160,BX1=200,BY0=240,BY1=280;let tot=0;A[S]=0;
 for(let i=1;i<m;i++){tot+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);A[S+i]=tot}tot=tot||1e-6;
 for(let i=0;i<m;i++){A[X+i]=pts[i][0]*q;A[Y+i]=pts[i][1]*q;A[RR+i]=Math.max(.5,(pts[i][2]!==undefined?pts[i][2]:r0+(r1-r0)*A[S+i]/tot)*q)}
 const n=R.length-2,off=o.o||0,rim=o.rim===undefined?.8:o.rim,ct=o.ct===undefined?1:o.ct,gc=o.gc||0,sp=o.sp,og=o.g||0;let y0=1e9,y1=-1e9;
 for(let i=1;i<m;i++){const r=Math.max(A[RR+i-1],A[RR+i])+1;A[BX0+i]=Math.min(A[X+i-1],A[X+i])-r;A[BX1+i]=Math.max(A[X+i-1],A[X+i])+r;A[BY0+i]=Math.min(A[Y+i-1],A[Y+i])-r;A[BY1+i]=Math.max(A[Y+i-1],A[Y+i])+r;
  if(A[BY0+i]<y0)y0=A[BY0+i];if(A[BY1+i]>y1)y1=A[BY1+i]}
 for(let py=Math.max(0,Math.floor(y0));py<=Math.min(P.h-1,Math.ceil(y1));py++){let rx0=1e9,rx1=-1e9;const yc=py+.5;for(let i=1;i<m;i++)if(yc>=A[BY0+i]&&yc<=A[BY1+i]){if(A[BX0+i]<rx0)rx0=A[BX0+i];if(A[BX1+i]>rx1)rx1=A[BX1+i]}
  for(let px=Math.max(0,Math.floor(rx0));px<=Math.min(P.w-1,Math.ceil(rx1));px++){
  const ex0=px+.5,ey0=yc;let best=2,bx=0,by=0,br=1,bt=0;
  for(let i=1;i<m;i++){if(ex0<A[BX0+i]||ex0>A[BX1+i]||ey0<A[BY0+i]||ey0>A[BY1+i])continue;const xa=A[X+i-1],ya=A[Y+i-1],dx=A[X+i]-xa,dy=A[Y+i]-ya,l2=dx*dx+dy*dy||1e-6;let t=((ex0-xa)*dx+(ey0-ya)*dy)/l2;t=t<0?0:t>1?1:t;
   const cx=ex0-xa-dx*t,cy=ey0-ya-dy*t,r=A[RR+i-1]+(A[RR+i]-A[RR+i-1])*t,k=(cx*cx+cy*cy)/(r*r);if(k<best){best=k;bx=cx;by=cy;br=r;bt=(A[S+i-1]+(A[S+i]-A[S+i-1])*t)/tot}}
  if(best>1)continue;const nx=bx/br,ny=by/br,nz=Math.sqrt(Math.max(0,1-best)),L=nx*HBLX+ny*HBLY+nz*HBLZ;
  if(ct&&br>1.2&&br*(1-Math.sqrt(best))<ct&&hbOv(P,px,py)){hbSet(P,px,py,R[L>.35?2:L>-.1?1:0]);continue}
  if(sp&&L>(gc?.975:.95)&&br>1.4){hbSet(P,px,py,R[n+1]);continue}
  let t0=(L+.46)/1.3;if(gc)t0=hbGc(t0,gc);let v=t0*n+off+(og?og*(bt-.5):0);if(rim&&best>.5){const f=nx*.62+ny*.78;if(f>.2)v+=rim*(best-.5)*2*(f-.2)}
  v+=(hpDith(px,py)-.5)*HBD;v=Math.round(v);hbSet(P,px,py,R[v<0?0:v>n?n:v])}}}
// a quadratic curve as a capsule chain (claws, horns, scythes, tails)
function hbCv(P,x0,y0,cx,cy,x1,y1,r0,r1,R,o,n){n=n||6;const pts=[];for(let i=0;i<=n;i++){const t=i/n,u=1-t;pts.push([u*u*x0+2*u*t*cx+t*t*x1,u*u*y0+2*u*t*cy+t*t*y1])}hbCh(P,pts,r0,r1,R,o)}
// 1-hi-pixel line in world units (veins, seams)
function hbLn(P,x0,y0,x1,y1,c,a){const q=P.q;P.line(x0*q,y0*q,x1*q,y1*q,c,a)}
// a crisp glint: one hi pixel (two at q>=5)
function hbGl(P,x,y,c,a){const q=P.q,X=Math.floor(x*q),Y=Math.floor(y*q);if(!P.on(X,Y))return;c=c||[255,252,238];hbSet(P,X,Y,c,a);if(q>=5&&P.on(X+1,Y))hbSet(P,X+1,Y,hpMix(c,P.get(X+1,Y),.45),a)}
// glowing eye: dark socket, iris ramp, hot core and a 1-pixel glint; the bloom is added after the outline
function hbEy(P,x,y,r,E,gl){const q=P.q;hbEl(P,x,y,r*1.35+.5/q,r*1.2+.5/q,[E[0],E[0],E[0]],{rim:0});
 hbEl(P,x,y,r,r*.9,[E[1],E[1],E[2],E[2],E[3],E[3],E[4]],{rim:0});
 const X=Math.floor((x-r*.3)*q),Y=Math.floor((y-r*.35)*q);hbSet(P,X,Y,E[4]);if(q>=4)hbSet(P,X+1,Y+1,E[3]);
 if(gl!==0)HBGL.push([x*q,y*q,Math.max(2,r*q*(gl||3.2)),E[2],.55])}
// soft additive light added after the outline (acid cores, nodes)
function hbLt(x,y,r,c,a){HBGL.push([x*HBQ,y*HBQ,Math.max(2,r*HBQ),c,a])}
// a layer the size of P; hbPut(P,L,k) composes it and darkens P where L's edge lies over it (the separating contour)
function hbLay(P){const L=new HP(P.w,P.h);L.q=P.q;return L}
function hbPut(P,L,k){k=k===undefined?.5:k;const w=P.w,h=P.h,A=L.d,B=P.d,W4=w*4;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;
  if(A[i+3]){const a=A[i+3]/255;if(a>=1||!B[i+3]){B[i]=A[i];B[i+1]=A[i+1];B[i+2]=A[i+2];B[i+3]=Math.max(B[i+3],A[i+3])}else{B[i]+=(A[i]-B[i])*a;B[i+1]+=(A[i+1]-B[i+1])*a;B[i+2]+=(A[i+2]-B[i+2])*a}continue}
  if(!B[i+3]||k<=0)continue;
  if((x>0&&A[i-1])||(x<w-1&&A[i+7])||(y>0&&A[i-W4+3])||(y<h-1&&A[i+W4+3])){B[i]*=1-k;B[i+1]*=1-k*.92;B[i+2]*=1-k*.7}}}
// finish: selective dark outline where the sprite meets the background, then the emissive blooms
function hbFin(P){P.outline(OUT_A,1);for(const g of HBGL)P.glow(g[0],g[1],g[2],g[3],g[4]);HBGL.length=0}

// ---------- the hunter look: dark glossy carapace, long swept-back cranial domes, ribbing, dorsal tubes, whip tails ----------
// dark carapace ramps (wet black-violet, black-magenta, old ivory) for the biomechanical brood; gc (gloss) on hbEl/hbCp bends
// the tone curve so most of a surface sits in shadow and the light gathers in a sharp wet highlight
HBR.xk=hbRm(['#05020c','#0b0416','#130724','#1d0c34','#2a1246','#3a1a5c','#542a7c','#8058aa','#eadcff']);
HBR.xm=hbRm(['#090209','#170514','#290a24','#3e1038','#58184e','#7a2468','#a63a88','#d868b0','#ffe2f4']);
HBR.xb=hbRm(['#0e0812','#1e1424','#342636','#4e3e48','#6e5e5e','#968672','#c0b090','#e6dab6','#fffcee']);
const HBG=1.35;// default gloss
// cubic bezier point
function hbBz(a,b,c,d,t){const u=1-t;return[u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*d[0],u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]]}
// the cranial dome: a long smooth shell from the brow (fx,fy) swept back to (bx,by), bowed upward by bw; radius rf at the brow,
// rb at the back; one part, glossy, with a wet highlight along its crown
function hbDome(P,fx,fy,bx,by,rf,rb,bw,R,o){const dx=bx-fx,dy=by-fy,l=Math.hypot(dx,dy)||1;let nx=dy/l,ny=-dx/l;if(ny>0){nx=-nx;ny=-ny}
 const cx=(fx+bx)/2+nx*bw,cy=(fy+by)/2+ny*bw,pts=[];for(let i=0;i<=7;i++){const t=i/7,u=1-t;pts.push([u*u*fx+2*u*t*cx+t*t*bx,u*u*fy+2*u*t*cy+t*t*by,rf*.8+(rb-rf*.8)*Math.min(1,t*1.5)+rb*.32*Math.pow(Math.sin(Math.PI*Math.min(1,t*1.15)),.8)-rb*.25*Math.max(0,t-.8)/.2])}
 hbCh(P,pts,0,0,R,Object.assign({sp:1,gc:HBG,rim:.7},o||{}))}
// the mouth under the brow: lower jaw, a row of teeth, the inner jaw thrust out on a strike, a strand of drool
// (x,y) the front of the mouth, l its length, s size, op open 0..1, at strike, dr drool 0..1, JR jaw ramp, TC teeth colour
function hbMaw(P,x,y,l,s,op,at,dr,JR,TC){const q=P.q,o2=op*.35*s;
 hbCp(P,x-l,y+.12*s,x-.15*s,y+.22*s+o2,.3*s,.17*s,JR,{o:-.2,gc:HBG,ct:.6});
 TC=TC||HBR.bone[6];const n=Math.max(2,Math.round(l*q/2)),T2=hpMix(TC,[30,10,30],.35),T3=hpMix(TC,[30,10,30],.5);for(let i=0;i<n;i++){const tx=x-.1*s-i*(l*.85)/n,X=Math.floor(tx*q),Y=Math.floor((y+.02*s)*q);hbSet(P,X,Y,i%2?T2:TC);if(op>.3&&s*q>=4)hbSet(P,X,Y+1,T3)}
 if(at){hbCp(P,x-.55*s,y+.1*s,x+.75*s,y+.08*s,.15*s,.1*s,JR,{o:.6,ct:0});hbSet(P,Math.floor((x+.75*s)*q),Math.floor((y+.06*s)*q),TC);hbSet(P,Math.floor((x+.75*s)*q)-1,Math.floor((y+.06*s)*q)+1,hpMix(TC,[30,10,30],.3))}
 if(dr>0){const X=Math.floor((x-.35*s)*q),Y0=Math.floor((y+.3*s+o2)*q),L=Math.max(1,Math.round(dr*.75*s*q));for(let i=0;i<L;i++)hbSet(P,X,Y0+i,[214,255,170],.75-i/L*.4);hbSet(P,X,Y0+L,[240,255,224],.9)}}
// a faint glow under the dome where eyes would be (the hunters have none)
function hbSns(P,x,y,s,c){const q=P.q;hbSet(P,Math.floor(x*q),Math.floor(y*q),hpMix(c,[40,10,40],.35));if(s*q>=3)hbSet(P,Math.floor(x*q)-1,Math.floor(y*q),hpMix(c,[40,10,40],.6));hbLt(x,y,.9*s,c,.22)}
// segmented whip tail along a cubic curve (base p0 -> tip p3): overlapping plates that shrink to the tip, a barbed blade on the end
function hbTail(P,p0,p1,p2,p3,r0,r1,R,o,BR,bs){o=o||{};let len=0,pr=p0;for(let i=1;i<=16;i++){const c=hbBz(p0,p1,p2,p3,i/16);len+=Math.hypot(c[0]-pr[0],c[1]-pr[1]);pr=c}
 const n=Math.max(4,Math.min(P.q<=3?7:12,Math.round(len/Math.max(.45,(r0+r1)*.85))));
 // the barb: a leaf blade on the tip with two hooks thrown back
 const a=hbBz(p0,p1,p2,p3,.9),d0=p3[0]-a[0],d1=p3[1]-a[1],dl=Math.hypot(d0,d1)||1,ux=d0/dl,uy=d1/dl,vx=-uy,vy=ux;BR=BR||HBR.bone;bs=bs||r0;
 hbCp(P,p3[0]-ux*bs*.4,p3[1]-uy*bs*.4,p3[0]+ux*bs*1.5,p3[1]+uy*bs*1.5,bs*.46,.04,BR,{o:.5,sp:1,ct:0});
 for(const sd of[1,-1])hbCp(P,p3[0]+ux*bs*.2+vx*sd*bs*.2,p3[1]+uy*bs*.2+vy*sd*bs*.2,p3[0]-ux*bs*.5+vx*sd*bs*.75,p3[1]-uy*bs*.5+vy*sd*bs*.75,bs*.28,.04,BR,{o:sd>0?.2:-.4,ct:0});
 for(let i=n-1;i>=0;i--){const ta=i/n,tb=(i+1)/n,pa=hbBz(p0,p1,p2,p3,ta),pb=hbBz(p0,p1,p2,p3,tb),r=r0+(r1-r0)*(ta+tb)/2,sl=Math.hypot(pb[0]-pa[0],pb[1]-pa[1]);
  hbEl(P,(pa[0]+pb[0])/2,(pa[1]+pb[1])/2,Math.max(r*.9,sl*.72),r,R,{a:Math.atan2(pb[1]-pa[1],pb[0]-pa[0]),o:(o.o||0)+(i%2?-.25:.15)-i/n*.3,gc:HBG,sp:1,ct:.75,rim:.8,tx:0})}}
// a dorsal tube: a hollow spine pipe from (x,y) at angle a, its open end dark
function hbPipe(P,x,y,a,l,r,R,o){const ex=x+Math.cos(a)*l,ey=y+Math.sin(a)*l,q=P.q;hbCp(P,x,y,ex,ey,r,r*.82,R,Object.assign({sp:1,gc:HBG,ct:.7},o||{}));
 if(r*q>=1.5){hbEl(P,ex,ey,r*.42,r*.78,[R[0],R[0],R[1]],{a:a,rim:0,ct:0})}else hbSet(P,Math.floor(ex*q),Math.floor(ey*q),R[0])}
// a digitigrade limb, one part: l = [hipX,hipY, footX,footY, phase, arm (1: elbow back, wrist forward), strike reach]
// hind legs: knee forward, hock back; arms end in long fingers and claws. st stride, li lift, r [thigh, shin, foot] radii
function hbDLeg(P,legs,z,R,o,st,li,r,claw){for(const l of legs){let fx=l[2],fy=l[3];
  if(z.ph>=0){const a=TAU*(z.ph+l[4]);fx+=st*Math.cos(a);fy-=li*Math.max(0,-Math.sin(a))}else if(z.atk&&l[6]){fx+=l[6];fy-=Math.abs(l[6])*.9}
  const hx=l[0],hy=l[1],H=Math.max(.6,fy-hy),arm=l[5],id=++HBN,oo=Object.assign({id:id,gc:HBG},o);
  if(!arm){const kx=hx+H*.36+(fx-hx)*.25,ky=hy+H*.42,ax=fx-H*.3,ay=fy-H*.34;
   hbCp(P,hx,hy,kx,ky,r[0],r[0]*.72,R,oo);hbCp(P,kx,ky,ax,ay,r[1],r[1]*.8,R,oo);hbCp(P,ax,ay,fx,fy,r[1]*.8,r[2],R,oo);
   if(claw){const q=P.q,X=Math.floor((fx+.1)*q),Y=Math.min(P.h-2,Math.floor(fy*q-.5));hbSet(P,X,Y,claw);if(r[2]*q>1.1)hbSet(P,X+1,Y,hpMix(claw,[40,20,50],.25))}}
  else{const ex=hx-H*.22+(fx-hx)*.2,ey=hy+H*.5,wx=fx-H*.12,wy=fy-H*.26;
   hbCp(P,hx,hy,ex,ey,r[0],r[0]*.75,R,oo);hbCp(P,ex,ey,wx,wy,r[1],r[1]*.85,R,oo);
   const cl=claw||HBR.bone[5],CR=[[30,14,30],hpMix(cl,[30,14,30],.6),hpMix(cl,[30,14,30],.35),cl,cl,hpMix(cl,[255,255,255],.4)];
   for(const k of[[.0,.05],[.32,-.12]])hbCp(P,wx,wy,fx+H*(.18+k[0]),fy+k[1]*.6-.05,r[2]*1.1,.04,CR,{o:0,ct:0})}}}

// ---------- poses ----------
// walkers: ph walk phase (-1 idle), br breath 0..1, atk strike
const HBPZ=[{ph:0,br:0},{ph:.5,br:0},{ph:.25,br:0},{ph:.75,br:0},{ph:-1,br:0},{ph:-1,br:.5},{ph:-1,br:1},{ph:-1,br:.4,atk:1}];
function hbPz(fr){return HBPZ[((fr|0)%8+8)%8]}
function hbBob(z){return z.ph<0?-.18*z.br:-.24*Math.abs(Math.sin(TAU*z.ph))}
// legs: each [hipX,hipY, footX,footY, knee bend (+ forward, - back), phase offset, strike reach]; st stride, li lift,
// r [hip,knee,foot] radii, claw: colour of the claw tip
function hbLegs(P,legs,z,R,o,st,li,r,claw){for(const l of legs){let fx=l[2],fy=l[3];
  if(z.ph>=0){const a=TAU*(z.ph+l[5]);fx+=st*Math.cos(a);fy-=li*Math.max(0,-Math.sin(a))}else if(z.atk&&l[6])fx+=l[6],fy-=Math.abs(l[6])*.8;
  const hx=l[0],hy=l[1],mx=(hx+fx)/2,my=(hy+fy)/2,kb=l[4],kx=mx+kb*.75,ky=my-Math.abs(kb)*.9-.3,fm=[(hx+kx)/2,(hy+ky)/2-.1];
  hbCp(P,hx,hy,fm[0],fm[1],r[0],r[0]*1.12,R,o);hbCp(P,fm[0],fm[1],kx,ky,r[0]*1.12,r[1],R,o);
  const tid=++HBN;hbCv(P,kx,ky,(kx+fx)/2+kb*.12,(ky+fy)/2,fx,fy,r[1]*.95,r[2],R,Object.assign({id:tid},o),3);
  if(r[1]*P.q>=2.2){hbEl(P,kx,ky,r[1]*1.12,r[1]*1.05,R,{o:(o.o||0)+.7,sp:1,ct:.8});const tx2=(kx*.45+fx*.55),ty2=(ky*.45+fy*.55),sd=kb>=0?-1:1;
   hbCp(P,tx2,ty2,tx2+sd*r[1]*1.6,ty2+r[1]*.9,r[1]*.4,.04,HBR.bone,{o:(o.o||0)*.4+.2,ct:0})}
  if(claw){const q=P.q,X=Math.floor(fx*q),Y=Math.min(P.h-2,Math.floor(fy*q-.5));hbSet(P,X,Y,claw);if(r[2]*q>1.2){hbSet(P,X+(kb>=0?1:-1),Y,claw);hbSet(P,X,Y-1,hpMix(claw,[40,20,50],.3))}}}}

// ---------- which frame to show (drawEnt hook): fr is the plain frame the renderer picked ----------
const HBWK=[0,2,1,3],HBID=[4,5,6,5];
function hbFr(e,name,fr,t,mv){const s=SPR[name];if(!s||!s.hiF||!hiOn(s))return fr;const n=s.hiN,id=e.id|0;
 if(n===8){if(mv)return HBWK[((t*14+id*.74)|0)&3];
  const c=e.s&&e.s.cd;if(c&&e.cd>c*.5&&e.tgt&&!e.tgt.dead)return 7;
  if(e.type==='drone'&&(e.st==='gather'||e.st==='build')&&(e.carry|0)<1)return((t*5+id)|0)&1?7:4;
  return HBID[((t*2.6+id*.61)|0)&3]}
 if(n===4){const ty=e.type;if(ty==='egg')return HBWK[((t*3.2+id*.6)|0)&3];if(ty==='larva')return HBWK[((t*6+id)|0)&3];if(ty==='cocoon')return HBWK[((t*3+id)|0)&3];
  if(e.d&&e.d.fly)return HBWK[((t*16+id)|0)&3]}
 return fr}

// ---------- registry ----------
const HB_NAMES=[];
function hbDef(name,fn,nf){if(!SPR[name])return;if(defHi(name,(P,fr)=>{hbBeg(P);fn(P,fr);hbFin(P)},nf))HB_NAMES.push(name)}
function hiBrood(){HB_NAMES.length=0;hbTitanPlain();
 hbDef('drone',(P,fr)=>hbDrone(P,fr,0),8);hbDef('drone_gorger',(P,fr)=>hbDrone(P,fr,1),8);hbDef('drone_mender',(P,fr)=>hbDrone(P,fr,2),8);
 hbDef('skitter',(P,fr)=>hbSkit(P,fr,0),8);hbDef('skitter_razor',(P,fr)=>hbSkit(P,fr,1),8);hbDef('skitter_bloat',(P,fr)=>hbSkit(P,fr,2),8);
 hbDef('spitter',(P,fr)=>hbSpit(P,fr,0),8);hbDef('spitter_lancer',(P,fr)=>hbSpit(P,fr,1),8);hbDef('spitter_mortar',(P,fr)=>hbSpit(P,fr,2),8);
 hbDef('brute',(P,fr)=>hbBrute(P,fr,0),8);hbDef('brute_jugg',(P,fr)=>hbBrute(P,fr,1),8);hbDef('brute_ravager',(P,fr)=>hbBrute(P,fr,2),8);
 for(let lv=1;lv<=8;lv++)hbDef('queen'+lv,(P,fr)=>hbQueen(P,fr,lv),8);
 hbDef('royal',hbRoyal,8);
 if(typeof elArtOK==='function')elArtOK();hbDef('empress',hbEmpress,6);
 hbDef('egg',hbEgg,4);hbDef('larva',hbLarva,4);hbDef('cocoon',hbCocoon,4);hbDef('carry',hbCarry,1);
 hbDef('reaver',hbReaver,4);hbDef('lancer',(P,fr)=>hbLancer(P,fr,0),4);hbDef('lancer_charge',(P,fr)=>hbLancer(P,fr,1),2);
 hbDef('ultra',hbUltra,4);hbDef('ucocoon',hbUCocoon,2);hbDef('mound',hbMound,3);
 if(SPR.hiveling)hbDef('hiveling',hbHiv,8);if(SPR.gmound){hbDef('gmound',(P,fr)=>hbGMound(P,fr,0),4);hbDef('gmound_asc',(P,fr)=>hbGMound(P,fr,1),4)}
 hbDef('titan',(P,fr)=>hbTitan(P,fr),8);hbDef('tswell',(P,fr)=>hbTitan(P,4,(fr+1)/4),4);
 hbDef('borer',(P,fr)=>hbBorer(P,fr,0),8);hbDef('borer_sapper',(P,fr)=>hbBorer(P,fr,1),8);hbDef('borer_tremor',(P,fr)=>hbBorer(P,fr,2),8);
}

// ---------- DRONE (worker): a hunched little hunter with an ivory cranial dome, a ribbed black-violet back, two dorsal tubes,
// a curled tail; GORGER a glowing gut sac caged in ribs; MENDER two tall pink-lit tubes ----------
function hbDrone(P,fr,v){const z=hbPz(fr),b=hbBob(z),dy=v===2?1:0,ox=v===1?1:0,y0=dy+b,K=HBR.xk,at=z.atk?1:0;
 const LG=[[3.5+ox,4.7+dy,2.9+ox,6+dy,0],[5.4+ox,4.8+dy,6.3+ox,6+dy,.5,1,.5]];
 hbDLeg(P,LG.map(l=>[l[0]+.5,l[1]-.1,l[2]+.55,l[3]-.15,l[4]+.5,l[5]]),z,K,{o:-.9},.5,.45,[.3,.22,.15],HBR.bone[3]);
 hbTail(P,[2.7+ox,4.1+y0],[1.5+ox,3.9+y0],[.8+ox,4.6+y0],[1.2+ox,5.5+y0],.42,.15,K,{o:-.2},HBR.bone,.4);
 if(v===1){// GORGER: the gut sac of biomass, lit from inside, caged by dark ribs
  hbEl(P,3.1,3.6+y0,2.15,1.75*(1+z.br*.05),HBR.acid,{bx:[-.5,-.1,.3],bk:.35,sg:.15,o:.2,sp:1,f:(v2,nx,ny,x,y)=>v2+(hsh(x>>1,y>>1)>.88?1.2:0)});
  for(let i=0;i<3;i++)hbGl(P,2.2+i*.9,2.6+(i%2)*.8+y0,HBR.acid[7]);hbLt(3.1,3.6+y0,2.2,HBR.acid[5],.3)}
 hbEl(P,4.1+ox,3.9+y0,2.35,1.22*(1+z.br*.04),K,{a:-.12,bx:[-.55,-.25,.05,.35],bk:.35,sg:.22,o:.3,gc:HBG,sp:1,cl:v===1?((x,y)=>x>3.9+ox):null});
 // tubes
 if(v===2){const pu=(fr%2?1:0)+z.br;for(const t of[[3.3,3.0,-2.25,2.0],[4.4,2.7,-1.8,1.8]]){const ex=t[0]+Math.cos(t[2])*t[3],ey=t[1]+y0+Math.sin(t[2])*t[3];
   hbPipe(P,t[0],t[1]+y0,t[2],t[3],.27,HBR.mag,{o:.4});hbEl(P,ex,ey,.5+pu*.06,.5+pu*.06,HBR.mag,{o:1.6+pu*.5,sp:1,rim:0});hbLt(ex,ey,1.5,HBE.p[2],.45+pu*.15)}}
 else for(const t of[[3.7+ox,2.9,-2.3,1.0],[4.6+ox,2.7,-2.0,1.15]])hbPipe(P,t[0],t[1]+y0,t[2],t[3],.24,K,{o:1});
 // head: the ivory dome swept back over the shoulders, the jaw and teeth under its brow
 const hx=at*.3;hbCp(P,5.6+ox,3.9+y0,7.0+ox+hx,4.5+y0,.62,.5,K,{o:-.2,gc:HBG});
 hbDome(P,7.75+ox+hx,4.3+y0,4.6+ox,2.8+y0,.42,.5,.18,HBR.xb,{o:.1,gc:1.15,ct:1.2});
 hbMaw(P,8.25+ox+hx,4.7+y0,1.2,1,z.atk?1:z.br*.3,at,z.br>.9?.6:0,K);hbSns(P,7.5+ox+hx,4.25+y0,1,HBE.y[2]);
 hbDLeg(P,LG,z,K,{o:.1},.5,.45,[.32,.24,.16],HBR.bone[4])}

// ---------- SKITTER: a low fast runner: long flat dome, ribbed black-magenta body, a long whip tail curled high with its barb;
// RAZORLING bone scythes and crimson barbs; BLOATER a swollen acid belly ----------
function hbSkit(P,fr,v){const z=hbPz(fr),b=hbBob(z),ox=v?1:0,oy=v===2?1:0,y0=b+oy,M=HBR.xm,lg=z.atk?.4:0,sw=z.ph>=0?Math.sin(TAU*z.ph)*.25:z.br*.15;
 const LG=[[3.5+ox,4.5+oy,2.6+ox,6+oy,0],[5.6+ox,4.4+oy,6.8+ox,6+oy,.5,1,.7]];
 hbDLeg(P,LG.map(l=>[l[0]+.55,l[1]-.15,l[2]+.6,l[3]-.15,l[4]+.5,l[5]]),z,M,{o:-1.1},.7,.5,[.3,.22,.14],HBR.bone[3]);
 const TB=v===1?HBR.crim:HBR.bone;
 hbTail(P,[2.9+ox,4.0+y0],[1.5+ox,4.7+y0],[.5+ox,3.4+y0+sw],[1.3+ox,1.7+y0+sw],.42,.14,M,{o:-.1},TB,.45);
 if(v===2){// BLOATER: the acid belly slung under the body, ribs over it
  hbEl(P,4.3,4.4+y0,2.6,1.9*(1+z.br*.05),HBR.acid,{bx:[-.45,-.05,.35],bk:.3,sg:.15,sp:1,o:.2,f:(v2,nx,ny,x,y)=>v2+(hsh(x>>1,y>>1)>.9?1.2:0)});
  hbGl(P,3.4,3.4+y0,HBR.acid[7]);hbGl(P,4.6,3.0+y0,HBR.acid[6]);hbLt(4.3,4.4+y0,2.6,HBR.acid[5],.25)}
 hbEl(P,4.25+ox,3.85+y0,2.15,1.0,M,{a:-.1,bx:[-.6,-.3,0,.3],bk:.3,sg:.22,o:.2,gc:HBG,sp:1});
 for(const t of[[4.2+ox,2.95,-2.55,1.2],[5.1+ox,2.85,-2.3,1.35]])hbPipe(P,t[0],t[1]+y0,t[2],t[3],.23,M,{o:1.3});
 if(v===1){for(const k of[[3.0,3.2,2.3,2.3],[3.8,3.0,3.3,1.9]])hbCp(P,k[0]+ox,k[1]+y0,k[2]+ox,k[3]+y0,.26,.04,HBR.crim,{o:1.5,sp:1})}
 hbCp(P,5.8+ox,3.7+y0,7.1+ox+lg,4.2+y0,.55,.45,M,{o:-.3,gc:HBG});hbDome(P,7.9+ox+lg,4.0+y0,4.7+ox+lg*.5,2.5+y0,.4,.48,.15,M,{o:.6,ct:1.3});
 hbMaw(P,8.25+ox+lg,4.3+y0,1.05,1,z.atk?1:z.br*.25,z.atk,z.br>.9?.5:0,M);hbSns(P,7.5+ox+lg,3.8+y0,1,HBE.p[2]);
 if(v===1){// scythes: long bone blades on the forearms, raised for the cut
  const up=z.atk?-.8:z.ph>=0?-.2*Math.sin(TAU*z.ph):-.15*z.br;hbCp(P,6.4+ox,4.3+y0,7.6+ox,4.9+y0,.3,.24,M,{o:-.2,gc:HBG});
  hbCv(P,7.6+ox,4.9+y0,9.4+ox,4.8+y0+up,9.0+ox,2.0+y0+up,.42,.05,HBR.xb,{o:1.2,sp:1,gc:HBG});hbGl(P,9.1+ox,2.7+y0+up,HBR.bone[7])}
 hbDLeg(P,LG,z,M,{o:-.1},.7,.5,[.32,.24,.15],HBR.bone[4])}

// ---------- SPITTER: an acid sac caged in ribs on its back, the head raised high on a ribbed neck, acid drooling from the jaws;
// LANCER a long bone lance swept up from the dome; MORTAR a great bile sac with two vent tubes ----------
function hbSpit(P,fr,v){const z=hbPz(fr),b=hbBob(z),ox=v===2?1:0,oy=v===1?2:0,y0=b+oy,M=HBR.xm,K=HBR.xk,at=z.atk?1:0;
 const LG=[[3.3+ox,6.9+oy,2.7+ox,8+oy,0],[5.3+ox,6.8+oy,6.1+ox,8+oy,.5,1]];
 hbDLeg(P,LG.map(l=>[l[0]+.6,l[1]-.15,l[2]+.6,l[3]-.15,l[4]+.5,l[5]]),z,M,{o:-1.1},.55,.45,[.34,.25,.16],HBR.bone[3]);
 hbTail(P,[2.2+ox,6.5+y0],[1.0+ox,6.9+y0],[.5+ox,5.6+y0],[1.0+ox,4.3+y0],.4,.14,M,{o:-.3},HBR.bone,.4);
 hbEl(P,4.0+ox,6.3+y0,2.45,1.15,M,{bx:[-.5,-.1,.3,.65],bk:.2,sg:.6,o:.2,gc:HBG,sp:1});
 // the sac: acid light caged by dark ribs
 const big=v===2,sx=big?3.4:3.1+ox,sy=big?4.4:4.9,srx=big?2.7:2.05,sry=big?2.4:1.75;
 hbEl(P,sx,sy+y0,srx,sry*(1+z.br*.05),HBR.acid,{bx:[-.5,-.1,.3,.65],bk:.4,sg:.15,sp:1,o:.25,f:(v2,nx,ny,x,y)=>v2+(hsh(x>>1,y>>1)>.9?1.2:0)});
 hbGl(P,sx-srx*.45,sy-sry*.55+y0,HBR.acid[7]);hbLt(sx,sy+y0,srx*1.2,HBR.acid[5],.3);
 if(big)for(const t of[[2.6,2.6,-2.0,1.2],[3.8,2.4,-1.6,1.3]])hbPipe(P,t[0],t[1]+y0,t[2],t[3],.3,K,{o:1});
 // the ribbed neck rising to the head (drawn back before a spit)
 const nb=at?-.35:z.br*.12,hx=7.8+ox+nb,hy=3.7+y0-(at?.25:0);
 hbCv(P,5.1+ox,5.9+y0,5.9+ox+nb*.5,5.4+y0,hx-1.6,hy+.5,.8,.55,M,{o:.1,gc:HBG});
 for(let i=0;i<3;i++){const t=.15+i*.28,x=5.1+ox+(hx-1.6-5.1-ox)*t+.1,y=5.9+y0+(hy+.5-5.9-y0)*t;hbEl(P,x-.2,y-.1,.5,.3,M,{o:.8+i*.2,a:-.9,gc:HBG,sp:1})}
 
 hbDome(P,hx,hy,hx-3.3,hy-1.7,.4,.5,.2,K,{o:.9,ct:1.3});
 if(v===1){hbCv(P,hx-.5,hy-.5,hx-.2,hy-2.6,hx+.5,hy-5.2+(at?.3:0),.4,.04,HBR.xb,{o:1.2,sp:1,gc:HBG});hbGl(P,hx-.15,hy-2.9,HBR.bone[7])}
 hbMaw(P,hx+.6,hy+.4,1.0,1,at?1:.45+z.br*.3,at,1,M,HBR.acid[6]);hbSns(P,hx-.1,hy-.1,1,HBR.acid[5]);
 hbLt(hx+.4,hy+.55,1.1+at*.7,HBR.acid[5],.5+at*.3);
 hbDLeg(P,LG,z,M,{o:-.1},.55,.45,[.36,.26,.17],HBR.bone[4])}

// ---------- BRUTE: a heavy armoured bruiser: a broad wedge crest over the head (the shield it charges behind), massive ribbed
// shoulders with tubes, knuckle-walking clawed arms, a thick barbed tail; JUGGERNAUT ivory armour; RAVAGER horned crest,
// crimson jaws ----------
function hbBrute(P,fr,v){const z=hbPz(fr),b=hbBob(z)*1.4,ox=v===1?.5:0,oy=v===1?1:0,y0=b+oy,K=HBR.xk,AR=v===1?HBR.xb:K,at=z.atk?1:0;
 const LG=[[4.3+ox,7.6+oy,3.6+ox,10+oy,0]];
 hbDLeg(P,LG.map(l=>[l[0]+.8,l[1]-.2,l[2]+.9,l[3]-.2,l[4]+.5]),z,K,{o:-1},.8,.7,[.62,.42,.3],HBR.bone[3]);
 hbTail(P,[2.8+ox,6.6+y0],[1.2+ox,6.9+y0],[.5+ox,8.2+y0],[1.3+ox,9.6+oy],.75,.22,K,{o:-.1},v===2?HBR.crim:HBR.bone,.6);
 // far arm
 const lift=z.ph>=0?.55*Math.max(0,-Math.sin(TAU*(z.ph+.5))):0,sw=z.ph>=0?.5*Math.cos(TAU*(z.ph+.5)):0;
 hbDLeg(P,[[8.6+ox,7.0+oy,9.8+ox,10+oy,.5,1]],z,K,{o:-1},.7,.6,[.6,.48,.36],HBR.bone[3]);
 // abdomen, then the massive shoulders
 hbEl(P,4.2+ox,6.3+y0,2.5,1.9,K,{bx:[-.4,0,.4],bk:.35,sg:.6,o:.4,gc:HBG,sp:1});
 hbEl(P,7.0+ox,5.6+y0,3.2,2.6*(1+z.br*.025),AR,{bx:[-.5,-.15,.2,.55],bk:.4,sg:.6,o:v===1?.2:.6,gc:HBG,sp:1,pit:v===1?0:.2});
 for(const t of(v===1?[[5.0,4.2,-2.3,1.2],[6.3,3.5,-2.1,1.4]]:[[4.8,4.4,-2.4,1.3],[5.9,3.7,-2.2,1.6],[7.1,3.3,-2.0,1.5]]))hbPipe(P,t[0]+ox,t[1]+y0,t[2],t[3],.36,K,{o:1});
 // the crest: a broad armoured wedge swept back from the brow
 const hx=11.0+ox+at*.5,hy=6.2+y0-at*.2,CR=v===1?HBR.xb:v===2?HBR.xm:K;
 hbCp(P,8.6+ox,5.6+y0,hx-1.2,hy+.3,1.1,.9,K,{o:-.1,gc:HBG});
 hbDome(P,hx,hy,hx-4.6,hy-2.7,.8,1.05,.35,CR,{o:v===1?.4:1,ct:1.4});
 if(v!==1)hbCv(P,hx-.5,hy-.95,hx-2.4,hy-2.4,hx-4.9,hy-3.0,.2,.14,HBR.xb,{o:.8,ct:0},6);
 if(v===2)for(const k of[[-1.0,-1.3,1.2,-3.0],[-2.3,-2.2,-.6,-4.3]])hbCv(P,hx+k[0],hy+k[1],hx+k[0]+.5,hy+k[1]-1,hx+k[2],hy+k[3],.44,.05,HBR.xb,{o:1,sp:1,gc:HBG});
 hbMaw(P,hx+.85,hy+.6,1.7,1.35,at?1:z.br*.35,at,z.br>.9?.6:0,v===2?HBR.crim:K,v===2?HBR.crim[7]:null);hbSns(P,hx-.4,hy+.05,1.2,v===2?HBE.r[2]:HBE.y[2]);
 // near arm: a three-clawed hand on the knuckles, raised high for the slam
 const fx=at?12.2+ox:10.6+ox+sw,fy=at?6.0+y0:10+oy-lift*.6;
 hbDLeg(P,[[8.2+ox,6.8+y0,fx,fy,0,1]],{ph:-1,br:0},K,{o:.1},0,0,[.72,.58,.42],HBR.bone[5]);
 hbDLeg(P,LG,z,K,{o:0},.8,.7,[.66,.45,.32],HBR.bone[4])}

// ---------- BILE TITAN (v4.1): a brute swollen into living artillery: a great bile sac caged by black ribs on its back, three
// vent tubes, a long crested skull, a barbed tail; frames 0-3 walk, 4/5 breathe, 6 planted (legs braced, the sac tight and
// lit), 7 the lob (sac squeezed, vents spewing). SWELLING TITAN: the same beast rooted, the sac growing (sw 0..1 = frames) ----------
const HBTI_T=['.....dGGGd.......','....dGaaaGd......','...dGaaAAaGd.....','..dGaAAaaaaGd.d.d','.dGaaaaaaaaGddpdP','.dGaaaaaaaaGpdpPq','..dGGaaaaGGpPPPPw',
 '.dpPPPPPPPPPPPMMb','dpPPPPPPPPPPPPMh.','d.MMMMMMMMMMMMMh.','dmmmmmmmmmmmmmm..'],
 HBTI_L=[['..mm...mm..mm....','.mm...mm..mm.....'],['...mm...mm..mm...','...mm....mm..mm..']],
 HBTS_T=[['.................','.....dGGd........','....dGaaGd.......','...dGaAAaGd...d.d','..dGaaaaaaGd.dpdP','..dGaaaaaGGpdpPPq','...dGGGGGdpPPPPPw'],
  ['.................','....dGGGd........','...dGaaaGd.......','...dGaAAaGd...d.d','..dGaaaaaaGd.dpdP','..dGaaaaaGGpdpPPq','...dGGGGGdpPPPPPw']];
function hbTitanPlain(){if(!SPR.titan)defS('titan',OUT_A,[HBTI_T.concat(HBTI_L[0]),HBTI_T.concat(HBTI_L[1])]);
 if(!SPR.tswell)defS('tswell',OUT_A,[HBTS_T[0].concat(HBTI_T.slice(7),HBTI_L[0]),HBTS_T[1].concat(HBTI_T.slice(7),HBTI_L[0])])}
function hbTitan(P,fr,sw){const sv=sw!==undefined,pl=!sv&&fr>=6,fi=!sv&&fr===7,z=sv||pl?{ph:-1,br:sv?.5:0}:hbPz(fr),K=HBR.xk,M=HBR.xm,BO=HBR.xb;
 const b=hbBob(z)*1.6+(pl?.35:0)+(sv?.25:0),y0=b,S=sv?.42+.5*sw:fi?.9:pl?1.06:1+z.br*.04,sp=pl?.7:0;
 // far legs and the tail
 hbDLeg(P,[[6.4,10.6,5.4-sp*.5,14,0]],z,K,{o:-1.1},.9,.8,[.82,.56,.4],HBR.bone[3]);
 hbTail(P,[3.9,10.0+y0],[2.0,10.2+y0],[.9,12.0+y0],[1.9,13.6],1.0,.28,K,{o:-.15},HBR.bone,.8);
 hbDLeg(P,[[12.8,10.0,14.2+sp,14,.5,1]],z,K,{o:-1.1},.8,.7,[.78,.6,.46],HBR.bone[3]);
 // the hulking body: haunches, then the shoulders
 hbEl(P,6.2,10.4+y0,3.7,2.5,K,{bx:[-.45,-.05,.35],bk:.35,sg:.6,o:.35,gc:HBG,sp:1});
 hbEl(P,10.6,9.8+y0,4.2,3.0*(1+z.br*.025),K,{bx:[-.5,-.15,.2,.55],bk:.4,sg:.6,o:.55,gc:HBG,sp:1,pit:.2});
 // the bile sac: acid light caged by black ribs, lumps of biomass glowing inside
 const cx=7.4,cy=5.9+y0+(1-S)*2.2,rx=5.0*S,ry=4.0*S;
 hbEl(P,cx,cy,rx,ry,HBR.acid,{sp:1,gc:1.15,o:fi?.6:pl?.2:-.35,tx:.7,pit:.15,f:(v2,nx,ny,x,y)=>v2+(hsh(x>>1,y>>1)>.92?1.1:0)+ny*.35+(pl?(1-Math.hypot(nx,ny))*.9:0)});
 for(let i=0;i<3;i++){const t=i/2,x=cx-rx*.62+t*rx*1.24,top=cy-ry*Math.sqrt(Math.max(0,1-Math.pow((x-cx)/rx,2)))-.1;
  hbCv(P,x-.5,cy+ry*.82,x-1.1-S*.4,cy-ry*.2,x+.3,top,.4*S+.14,.22,K,{o:.7,sp:1,gc:HBG,ct:.9},7)}
 hbGl(P,cx-rx*.45,cy-ry*.6,HBR.acid[7]);hbGl(P,cx+rx*.2,cy-ry*.3,HBR.acid[6]);hbLt(cx,cy,rx*1.15,HBR.acid[5],fi?.6:pl?.45:.3);
 if(sv){// the membrane still stretching: veins and a dim skin over the young sac
  hbLn(P,cx-rx*.7,cy+ry*.2,cx-rx*.1,cy-ry*.7,HBR.acid[2]);hbLn(P,cx+rx*.1,cy+ry*.5,cx+rx*.6,cy-ry*.4,HBR.acid[2])}
 // the vent tubes on the sac's front shoulder, lit at the mouth
 const V=[[cx+rx*.62,cy-ry*.35,-1.2,2.0*S+.4,.46],[cx+rx*.85,cy+ry*.15,-.85,1.7*S+.3,.4],[cx+rx*.25,cy-ry*.75,-1.55,1.7*S+.3,.38]];
 for(const v of V){hbPipe(P,v[0],v[1],v[2],v[3],v[4],K,{o:1});const ex=v[0]+Math.cos(v[2])*v[3],ey=v[1]+Math.sin(v[2])*v[3];hbLt(ex,ey,fi?2.4:1.1,HBR.acid[fi?6:5],fi?.8:pl?.5:.3)}
 if(fi){const v=V[0],ex=v[0]+Math.cos(v[2])*v[3],ey=v[1]+Math.sin(v[2])*v[3];hbEl(P,ex+.5,ey-1.1,1.0,.95,HBR.acid,{o:2.2,sp:1,rim:0});hbGl(P,ex+.2,ey-1.5,HBR.acid[7]);hbLt(ex+.5,ey-1.1,3.2,HBR.acid[6],.8)}
 // dorsal spines along the spine below the sac
 for(let i=0;i<3;i++)hbCv(P,4.2+i*1.7,8.6+y0,3.8+i*1.7,7.7+y0,3.0+i*1.7,7.4+y0,.3,.05,BO,{o:.9,sp:1,ct:.6},4);
 // the neck and the long crested skull, the jaws under its brow
 const at=fi?1:0,hx=16.6+at*.3,hy=9.4+y0-at*.5;
 hbCp(P,12.8,9.0+y0,hx-1.4,hy+.35,1.3,1.0,K,{o:-.1,gc:HBG});
 hbDome(P,hx,hy,hx-5.2,hy-3.4,.85,1.15,.42,K,{o:1,ct:1.4});
 hbCv(P,hx-.6,hy-1.0,hx-2.8,hy-2.7,hx-5.5,hy-3.5,.24,.16,BO,{o:.8,ct:0},6);
 hbMaw(P,hx+.85,hy+.65,1.9,1.4,fi?1:pl?.55:z.br*.35,at,1,K,HBR.acid[6]);hbSns(P,hx-.4,hy+.05,1.2,HBR.acid[5]);hbLt(hx+.5,hy+.8,1.3+at,HBR.acid[5],.45+at*.3);
 // near legs: the knuckled arm braced forward when planted, the hind leg dug in
 const lift=z.ph>=0?.6*Math.max(0,-Math.sin(TAU*(z.ph+.5))):0,swg=z.ph>=0?.55*Math.cos(TAU*(z.ph+.5)):0;
 hbDLeg(P,[[12.2,9.9+y0,14.6+swg+sp*1.1,14-lift*.6,0,1]],{ph:-1,br:0},K,{o:.1},0,0,[.82,.64,.46],HBR.bone[5]);
 hbDLeg(P,[[5.6,10.8,4.6-sp*.8,14,0]],z,K,{o:0},.9,.8,[.86,.58,.42],HBR.bone[4])}
// ---------- BORER: an armoured dome on many short legs with a spinning bone drill; SAPPER acid sac; TREMOR quake horns ----------
function hbBorer(P,fr,v){const z=hbPz(fr),b=hbBob(z)*.6,y0=b,M=HBR.xm,K=HBR.xk,at=z.atk?1:0;
 const LG=[[2.6,7.4,1.9,8.9,-.5,.5],[4.4,7.6,4.2,8.9,-.2,0],[6.2,7.6,6.4,8.9,.2,.5],[8.0,7.4,8.8,8.9,.5,0]];
 hbLegs(P,LG.map(l=>[l[0]+.6,l[1]-.15,l[2]+.7,l[3]-.15,l[4],l[5]+.5]),z,K,{o:-.6,gc:HBG},.45,.4,[.26,.2,.12]);
 hbEl(P,5.4,6.9+y0,4.1,1.35,M,{o:.3,bx:[-.6,-.3,0,.3,.6],bk:0,gc:HBG});
 hbEl(P,5.2,4.6+y0,4.4,3.3*(1+z.br*.02),K,{bx:[-.7,-.45,-.2,.05,.3,.55],bk:.45,sg:.3,o:.9,gc:1.6,sp:1,pit:.2,cl:(x,y)=>y<6.8+y0});
 if(v!==2)for(const t of[[3.6,1.9,-2.4,1.4],[5.0,1.5,-2.15,1.6],[6.4,1.7,-1.95,1.3]])hbPipe(P,t[0],t[1]+y0,t[2],t[3],.3,K,{o:1});
 if(v===1){hbEl(P,4.6,3.3+y0,3.2,2.3*(1+z.br*.06),HBR.acid,{sp:1,o:.3,tx:.8,f:(v2,nx,ny,x,y)=>v2+(hsh(x>>1,y>>1)>.9?1.3:0)});
  hbLn(P,2.4,3.4+y0,4.4,4.6+y0,HBR.acid[2]);hbLn(P,4.4,2.0+y0,6.2,3.4+y0,HBR.acid[2]);hbGl(P,3.4,2.0+y0,HBR.acid[7]);hbLt(4.6,3.3+y0,3,HBR.acid[5],.25)}
 if(v===2){for(const k of[[2.8,2.6,2.0,1.1],[4.6,1.8,4.2,.4],[6.6,2.2,6.9,.8]])hbCv(P,k[0],k[1]+y0,k[0]-.5,(k[1]+k[3])/2+y0,k[2],k[3]+y0,.55,.06,HBR.bone,{o:.9,sp:1});
  hbEl(P,4.6,3.2+y0,3.4,1.4,HBR.xb,{bx:[-.5,0,.5],bk:.3,o:.3,gc:1.15,sp:1,cl:(x,y)=>y<3.6+y0})}
 // drill: a cone of bone with spiral grooves that turn every frame
 const sp=(fr*.125+(at?.06:0))%1,cx0=9.6+at*.4,cy=4.6+y0,L=4.0,R0=2.4,q=P.q,BR=HBR.bone,n=BR.length-2;HBC=++HBN;
 for(let py=Math.floor((cy-R0)*q);py<=Math.ceil((cy+R0)*q);py++)for(let px=Math.floor(cx0*q);px<=Math.ceil((cx0+L)*q);px++){
  const t=(px+.5)/q-cx0,r=R0*(1-t/L),dy=(py+.5)/q-cy;if(t<0||t>L||Math.abs(dy)>r)continue;const ny=dy/Math.max(.01,r),nz=Math.sqrt(Math.max(0,1-ny*ny)),Lt=-ny*.75+nz*.55-.1;
  const gro=((t*.9+Math.asin(Math.max(-1,Math.min(1,ny)))/Math.PI*1.2-sp)%1+1)%1;let v2=(Lt+.32)/1.3*n+.6+(gro<.22?-2.2:gro<.34?.9:0)+(hpDith(px,py)-.5)*HBD;v2=Math.round(v2);
  hbSet(P,px,py,BR[v2<0?0:v2>n?n:v2])}
 hbGl(P,cx0+L-.35,cy-.1,BR[7]);
 hbCv(P,9.2,6.6+y0,10.4,7.6+y0,11.4,7.1+y0,.3,.06,BR,{o:.6});hbCv(P,9.0,7.0+y0,10,8.0+y0,10.9,7.9+y0,.26,.06,BR,{o:.3});
 hbSns(P,8.9,5.6+y0,1,HBE.y[2]);
 hbLegs(P,LG,z,K,{o:.4,gc:HBG},.45,.4,[.28,.22,.13],HBR.bone[4])}

// ---------- QUEEN (levels 1-8): a ribbed egg sac glowing with eggs, a black thorax with dorsal tubes, long clawed arms and a
// great crested head: a fan of ribbed plates spread behind a long glossy dome. Rank shows in the crest (more plates, longer
// spines), the tubes, ivory plating from level 6, glowing veins from 7, raised membrane wings at 8 ----------
function hbQueen(P,fr,lv){const z=hbPz(fr),b=hbBob(z)*1.2,w=13+lv*3,h=10+lv*2,top=lv>=8?6:0,O=1,y0=b+top+O,M=HBR.xm,K=HBR.xk,BO=HBR.xb,at=z.atk?1:0,br=z.br,
  sc=Math.min(1.55,.72+lv*.11),acx=O+w*.29,acy=y0+h*.6,arx=w*.28+.35,ary=h*.28+.35,tx=O+w*.6,ty=y0+h*.56,trx=w*.12+.8,try_=h*.2+.5,fy=top+O+h-.1,
  hx=O+w*.88+at*.4,hy=y0+h*.5-at*.3;
 if(lv>=8){const wy=top+O-5+(z.ph>=0?.4*Math.sin(TAU*z.ph):-.5*br);hbWing(P,tx-1,ty-try_*.6,[[tx-w*.6,wy+3.4],[tx-w*.44,wy+.8],[tx-w*.22,wy]],HBR.pud,BO,.2);
  hbWing(P,tx+.2,ty-try_*.4,[[tx-w*.48,wy+4.4],[tx-w*.3,wy+1.4],[tx-w*.08,wy+.6]],K,BO,1)}
 const LG=[[tx-trx*.5,ty+try_*.4,tx-trx*1.1,fy,0],[tx+trx*.45,ty+try_*.35,tx+trx*1.25,fy,.5,1]];
 hbDLeg(P,LG.map(l=>[l[0]+.8,l[1]-.3,l[2]+.9,l[3]-.2,l[4]+.5,l[5]]),z,K,{o:-1.1},.9,.8,[.5*sc,.36*sc,.26*sc],BO[3]);
 // the egg sac: dark ribs, eggs glowing through the membrane, a tail-like ovipositor
 hbCv(P,acx-arx*.9,acy+ary*.1,acx-arx-.9,acy+ary*.55,acx-arx-.5,acy+ary*.95,.55*sc,.14,K,{o:-.3,gc:HBG});
 const sw=1+br*.035,bands=[];for(let k=-.72;k<.75;k+=Math.max(.2,2.2/arx))bands.push(k);
 hbEl(P,acx,acy,arx*sw,ary*sw,M,{bx:bands,bk:.18,sg:.3,o:.3,gc:1.6,sp:1,pit:.3,sd:lv});
 if(lv>=2){const ne=Math.min(lv+1,8);for(let i=0;i<ne;i++){const ex=acx-arx*.6+i*arx*1.15/Math.max(1,ne-1),ey=acy+ary*(.05+.18*Math.sin(i*2.1)),on=(i+fr)%3===0;
   hbEl(P,ex,ey,.6+lv*.04,.46+lv*.03,HBR.acid,{o:on?1.6:.2,rim:0,ct:0});if(on)hbLt(ex,ey,1.5,HBR.acid[5],.35)}}
 if(lv>=7)for(let i=0;i<3+(lv-7)*2;i++){const vx=acx-arx*.7+i*arx*.38;hbLn(P,vx,acy-ary*.6,vx+arx*.15,acy+ary*.3,HBR.acid[5],.35)}
 // thorax: black, ribbed, ivory plated from level 6; dorsal tubes
 hbEl(P,tx,ty,trx,try_,K,{bx:[-.45,-.1,.25,.6],bk:.3,sg:.3,o:.8,gc:1.6,sp:1});
 if(lv>=6)hbEl(P,tx-.1,ty-try_*.35,trx*.92,try_*.6,BO,{bx:[-.4,0,.4],bk:.4,o:.1,gc:1.15,sp:1,cl:(x,y)=>y<ty+try_*.05});
 const nt=lv<3?2:lv<5?3:4;for(let i=0;i<nt;i++){const x=tx-trx*.55+i*trx*.42,y=ty-try_*.78;hbPipe(P,x,y,-2.35+i*.12,1.1+lv*.22,.26+lv*.025,K,{o:1})}
 // long arms reaching forward from the chest, claws hooked
 const reach=at?1.4:br*.2;hbDLeg(P,[[tx+trx*.65,ty-try_*.1,hx-.3+reach,hy+h*.28-reach*.6,0,1]],{ph:-1,br:0},K,{o:-.5},0,0,[.34*sc,.26*sc,.2*sc],BO[5]);
 // the crest: a fan of plates spread behind the head, the dome over it, the jaws under the brow
 const hl=Math.min(w*.42+lv*.35,(hy-top-O+1.2)/.48);hbHead(P,hx,hy,Math.PI+.28,{L:w*.26+1,r:.9*sc,hl:hl,hw:.3,hc:.42,ha:.24,ml:2*sc,nr:3+(lv+1>>1),R:K,SR:lv>=6?BO:HBR.pur,vg:lv>=7?HBR.acid[5]:null,s:sc*1.15,op:at?1:br*.3,at:at,dr:br>.9?.7:0,ho:-.6,so:lv>=6?0:.4,o:.5});
 hbSns(P,hx-.3*sc,hy-.1*sc,sc,HBE.y[2]);
 hbDLeg(P,LG,z,K,{o:-.1},.9,.8,[.54*sc,.38*sc,.28*sc],BO[4])}
// a crest hood: a broad plate (ellipse cx,cy rx,ry turned by a) fanned with nr ribs that radiate from the pivot (px,py), its rim
// scalloped between the ribs; ribs raised in SR, vg glowing veins between them
function hbHood(P,cx,cy,rx,ry,a,px,py,nr,R,SR,o,vg){o=o||{};HBC=++HBN;const q=P.q,ca=Math.cos(a),sa=Math.sin(a),k=nr/1.9,a0=Math.atan2(cy-py,cx-px),X=cx*q,Y=cy*q,RX=rx*q,RY=ry*q,PX=px*q,PY=py*q,
  n=R.length-2,m=SR.length-2,off=o.o||0,so=o.so||0,hw=Math.sqrt(RX*RX*ca*ca+RY*RY*sa*sa)+1,hh=Math.sqrt(RX*RX*sa*sa+RY*RY*ca*ca)+1,vw=.5/(k*Math.max(1,RX*.4));
 for(let y=Math.max(0,Math.floor(Y-hh));y<=Math.min(P.h-1,Math.ceil(Y+hh));y++)for(let x=Math.max(0,Math.floor(X-hw));x<=Math.min(P.w-1,Math.ceil(X+hw));x++){
  const dx=x+.5-X,dy=y+.5-Y,lx=(dx*ca+dy*sa)/RX,ly=(-dx*sa+dy*ca)/RY,r2=lx*lx+ly*ly;if(r2>1)continue;
  const ex=x+.5-PX,ey=y+.5-PY;let d=Math.atan2(ey,ex)-a0;d=((d+Math.PI)%TAU+TAU)%TAU-Math.PI;const s=d*k+.5,f=s-Math.floor(s),fd=Math.min(f,1-f),pd=Math.hypot(ex,ey),al=ex*ca+ey*sa;
  if(al>RX*.3){const e=1-.17*Math.pow(1-Math.abs(2*f-1),1.5);if(r2>e*e)continue}
  // a broad plate: flattened dome normal, held toward the middle tones; the ribs raised, a groove either side
  const nx=lx*.55,ny=ly*.55,nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny)),wx=nx*ca-ny*sa,wy=nx*sa+ny*ca,L=wx*HBLX+wy*HBLY+nz*HBLZ,t=hbGc((L+.46)/1.3,HBG),dt=(hpDith(x,y)-.5)*HBD;
  let c;if(fd<.1&&pd>RX*.25){let v=t*m+so+(fd<.04?.6:0)+dt;v=Math.round(v);c=SR[v<0?0:v>m?m:v]}
  else{let v=n*.3+(t*n-n*.3)*.62+off+(fd<.16?-1.2:0)+(r2>.82?-.6:0)+dt;v=Math.round(v);c=R[v<0?0:v>n?n:v];if(vg&&Math.abs(f-.5)<vw&&pd>RX*.35)c=vg}
  if(hbOv(P,x,y)&&(1-r2)*Math.min(RX,RY)<1.2)c=R[1];hbSet(P,x,y,c)}}
// a crested head: the hood behind, the long dome over it from the brow F back along angle ang, the jaws under the brow
// h: {L dome length, r dome radius, hl hood length, hw hood width (fraction), nr ribs, R, SR, vg, s size, op, at, dr, JR, TC, o}
function hbHead(P,fx,fy,ang,h){const dx=Math.cos(ang),dy=Math.sin(ang);let ux=-dy,uy=dx;if(uy>0){ux=-ux;uy=-uy}const s=h.s||1;
 if(h.hl){const hc=h.hc||.55,ha=h.ha||0,ex=Math.cos(ang+ha),ey=Math.sin(ang+ha),cx=fx+dx*h.L*.35+ex*h.hl*hc+ux*h.hl*.12,cy=fy+dy*h.L*.35+ey*h.hl*hc+uy*h.hl*.12;
  hbHood(P,cx,cy,h.hl*.62,h.hl*(h.hw||.36),ang+(h.ha||0),fx+dx*h.L*.25,fy+dy*h.L*.25,h.nr||5,h.R,h.SR||h.R,{o:h.ho||0,so:h.so||0},h.vg)}
 hbDome(P,fx,fy,fx+dx*h.L,fy+dy*h.L,h.r*.85,h.r,h.r*.35,h.DR||h.R,{o:h.o===undefined?.8:h.o,ct:1.5});
 hbMaw(P,fx+.75*s,fy+.45*s,h.ml||1.4*s,s,h.op||0,h.at||0,h.dr||0,h.JR||h.R,h.TC)}

// membrane wing: from the shoulder s out to the tips (leading edge first); scalloped membrane between bony finger spars
function hbWing(P,sx,sy,tips,R,SR,o){const q=P.q,n=R.length-2;HBC=++HBN;let md=0;for(const t of tips)md=Math.max(md,Math.hypot(t[0]-sx,t[1]-sy));
 const pts=[[sx*q,sy*q]];for(let i=0;i<tips.length;i++){const t=tips[i];pts.push([t[0]*q,t[1]*q]);if(i<tips.length-1){const c=tips[i+1],mx=(t[0]+c[0])/2,my=(t[1]+c[1])/2;pts.push([(sx+(mx-sx)*.8)*q,(sy+(my-sy)*.8)*q])}}
 P.poly(pts,(x,y)=>{const d=Math.hypot(x/q-sx,y/q-sy)/md;let v=(1-d)*n*.55+o+1.2+(hpDith(x,y)-.5)*HBD+(hsh(x>>1,y>>1)>.94?.7:0);v=Math.round(v);return R[v<0?0:v>n?n:v]});
 // finger spars thin, the leading edge thick bone
 for(let i=tips.length-1;i>=0;i--){const t=tips[i];hbCv(P,sx,sy,(sx+t[0])/2,(sy+t[1])/2-(i?0:.25),t[0],t[1],i?.2:.36,.06,i?R:SR,{o:i?o+2.4:.4,ct:0},4)}
 hbGl(P,tips[0][0],tips[0][1],SR[7])}

// ---------- ROYAL BROOD: the queen's knight, its head a battering ram: a huge armoured ivory crest swept back over a black ribbed
// body, a heavy brow plate in front, a fringe of spines, great jaws; thick legs, a barbed tail ----------
function hbRoyal(P,fr){const z=hbPz(fr),b=hbBob(z)*1.3,y0=b,K=HBR.xk,BO=HBR.xb,at=z.atk?1:0;
 const LG=[[6.6,11.3,5.6,15,0],[11.6,11.1,13.0,15,.5,1,1.2]];
 hbDLeg(P,LG.map(l=>[l[0]+1,l[1]-.3,l[2]+1.1,l[3]-.2,l[4]+.5,l[5]]),z,K,{o:-1.1},.9,.85,[.72,.5,.38],BO[3]);
 hbTail(P,[4.4,10.0+y0],[2.0,9.3+y0],[.6,11.6+y0],[1.5,13.8+y0],.85,.24,K,{o:-.1},BO,.75);
 hbEl(P,6.0,9.9+y0,3.1,2.1,K,{a:-.06,bx:[-.5,-.15,.2,.55],bk:.3,sg:.3,o:.8,gc:1.6,sp:1});
 hbEl(P,9.8,9.6+y0,2.7,2.4,K,{bx:[-.4,0,.4],bk:.35,sg:.3,o:1,gc:1.6,sp:1});
 for(const t of[[6.2,8.0,-2.45,2.0],[7.5,7.5,-2.25,2.3],[8.9,7.3,-2.05,2.0]])hbPipe(P,t[0],t[1]+y0,t[2],t[3],.42,K,{o:1});
 hbCp(P,10.8,9.5+y0,14.4,10.2+y0,1.35,1.1,K,{o:0,gc:HBG});
 // the crest: fringe spines behind, the great dome, ridges along it, the ram plate on the brow
 const hx=17.2+at*.8,hy=10.0+y0-at*.3;
 hbHead(P,hx,hy,Math.PI+.42,{L:8.6,r:1.55,hl:11,hw:.27,hc:.5,nr:5,R:K,SR:BO,s:1.8,ml:3,op:at?1:z.br*.35,at:at,dr:z.br>.9?.8:0,ho:-.5,o:.4});
 hbCv(P,hx-.3,hy-1.25,hx-4.2,hy-3.9,hx-8.4,hy-5.3,.55,.3,BO,{o:.6,sp:1,gc:1.1,ct:.8},8);hbCv(P,hx+.2,hy-.4,hx-.6,hy-1.6,hx-1.9,hy-2.2,.5,.4,BO,{o:1,sp:1,gc:1.1,ct:.8},4);hbSns(P,hx-.4,hy+.4,1.4,HBE.g[2]);
 hbDLeg(P,LG,z,K,{o:0},.9,.85,[.76,.52,.4],BO[5])}

// ---------- the EMPRESS: the Dreadcrown queen in black-violet chitin barred with blood red and scarlet: a vast red-ribbed crest
// fanned over her back, a long dome, scythe arms, a banded egg sac, membrane mantle. 0-3 idle (breathing), 4-5 walking. Her
// glows (ELART.jw on the crest's heart gland, ELART.ey under the brow) are drawn by 07i_elite.js on top. ----------
HBR.ek=hbRm(['#040108','#0a0312','#12051c','#1c0828','#280c36','#361246','#4c1c5e','#7a3488','#f0c8ff']);
HBR.er=hbRm(['#160104','#320308','#56050e','#820a16','#b0101e','#dc1a26','#ff3a30','#ff8064','#ffe2d6']);
function hbEmpress(P,fr){const br=fr<4?Math.sin(fr*Math.PI/2):0,wk=fr>=4?fr-4:-1,O=1,K=HBR.ek,RD=HBR.er,BO=HBR.xb;
  // stripes: the red pattern laid over the black chitin (same light, clipped to bands)
 const bar=(k,w2,ph)=>(x,y)=>{const u=((x*.55+y*.9)/k+ph)%1;return u>=0&&u<w2};
 const L=[[12,29,8,39],[19,31,17,39],[27,31,28,39],[33,28,38,39]];
 const leg=(i,far)=>{const l=L[i],o=wk<0?0:((i+wk)%2?1.5:-1.5),lift=wk>=0&&(i+wk)%2?-.8:0,f=far?1:0;
  const lg=[O+l[0]+f,O+l[1],O+l[2]+o+f*1.2,O+l[3]+lift*.5-.2,0,i>=2?1:0];hbDLeg(P,[lg],{ph:-1,br:0},K,{o:far?-1.4:0},0,0,[1.05,.75,.5],RD[6]);
  if(!far){const hx2=lg[0],hy2=lg[1],kx=hx2+(lg[2]-hx2)*.5+(i<2?1.6:-1.4),ky=hy2+(lg[3]-hy2)*.42;hbCp(P,kx,ky,kx+(i<2?-1.4:1.4),ky+.6,.3,.04,RD,{o:1,ct:0,gc:1.7})}};
 for(let i=0;i<4;i++)leg(i,1);
 hbTail(P,[O+4,O+26],[O+1,O+27],[O+.4,O+31],[O+2.4,O+35],1.3,.4,K,{o:.1},RD,1.2);
 // the egg sac: black, ribbed, barred red, eggs glowing scarlet
 const ary=10.2+br*.6;hbEl(P,O+17,O+24,15.6,ary,K,{bx:[-.66,-.34,-.02,.3,.62],bk:.15,sg:.3,o:.3,gc:1.7,sp:1,pit:.3});
 hbEl(P,O+17,O+24,15.6,ary,RD,{bx:[-.66,-.34,-.02,.3,.62],bk:.15,sg:.3,o:-.4,gc:1.7,sp:1,ct:0,cl:(x,y)=>{const nx=(x-O-17)/15.6;for(const g of[-.66,-.34,-.02,.3,.62]){const d=nx-g-.15*((y-O-24)/ary)*((y-O-24)/ary);if(d>.03&&d<.1)return y<O+24+ary*.55}return false}});
 for(let i=0;i<5;i++){const ex=O+8+i*5,ey=O+27-Math.abs(i-2)*.6,on=(i+fr)%4===0;hbEl(P,ex+.5,ey+.5,1.4,1.0,RD,{o:on?2.5:.8,rim:0,ct:.6,sp:1});if(on)hbLt(ex+.5,ey+.5,2.6,RD[6],.4)}
 for(let i=0;i<5;i++){const x=O+7+i*5,y=O+24-ary+1.8+Math.abs(i-2)*.6;hbPipe(P,x,y,-2.0,2.6,.55,K,{o:.8})}
 // thorax and the raised torso
 hbEl(P,O+33,O+22,7.4,7.2,K,{bx:[-.4,.1,.55],bk:.3,sg:.3,o:.4,gc:1.7,sp:1});
 hbEl(P,O+33,O+22,7.4,7.2,RD,{bx:[-.4,.1,.55],bk:.3,sg:.3,o:-.2,gc:1.7,sp:1,ct:0,cl:bar(2.2,.28,.1)});
 hbEl(P,O+39,O+16,5,7,K,{by:[-.5,-.05,.4],bk:.25,sg:.3,o:.4,gc:1.7,sp:1});
 hbEl(P,O+39,O+16,5,7,RD,{by:[-.5,-.05,.4],bk:.25,sg:.3,o:-.1,gc:1.7,sp:1,ct:0,cl:(x,y)=>{const ny=(y-O-16)/7;for(const g of[-.5,-.05,.4])if(ny>g+.04&&ny<g+.13)return true;return false}});
 // scythe arms: black limbs, red-edged blades
 const ar=br*.8;hbCp(P,O+39.5,O+18,O+43.5,O+23,.9,.75,K,{o:-.4,gc:1.7});hbCv(P,O+43.5,O+23,O+48.5,O+26.2,O+50.2,O+23.4,.95,.06,RD,{o:.3,sp:1,gc:1.7});
 hbCp(P,O+41.5,O+15,O+46.5,O+20-ar,1.05,.85,K,{o:.3,gc:1.7});hbCp(P,O+46.5,O+20-ar,O+50.5,O+18.5-ar,.85,.7,K,{o:.2,gc:1.7});
 hbCv(P,O+50.5,O+18.5-ar,O+55.4,O+18.4-ar,O+54.6,O+11.6-ar,1.15,.06,RD,{o:.9,sp:1,gc:1.7});hbCv(P,O+51.6,O+18.0-ar,O+54,O+17.4-ar,O+54.2,O+13.6-ar,.3,.05,RD,{o:2.6,ct:0});hbGl(P,O+54.5,O+12.6-ar,RD[8]);
 // the crest: a vast fan of red-ribbed black plates, the dome, the jaws
 const E=ELART.ey||[48,10],J=ELART.jw||[47,5],hx=O+E[0]+2.6,hy=O+E[1]+1.6;
 hbHead(P,hx,hy,Math.PI+.4,{L:12,r:2.2,hl:24,hw:.33,hc:.42,nr:8,R:K,SR:RD,vg:RD[6],s:2.6,ml:5.2,op:br*.4,dr:br>.9?1:.4,ho:-.6,so:.4,o:.2});
 hbCv(P,hx-1.2,hy-1.6,hx-6.5,hy-4.6,hx-11.5,hy-5.6,.36,.2,RD,{o:1.2,ct:0,gc:1.1},8);
 // the heart gland on the crest (the jewel glow) and the glow under the brow (the eye glow)
 hbEl(P,O+J[0]+.5,O+J[1]+.5,1.15,1.0,RD,{o:fr%2?2.6:1.8,rim:0,sp:1});hbLt(O+J[0]+.5,O+J[1]+.5,2.4,RD[6],.4);
 hbSns(P,O+E[0]+.5,O+E[1]+.5,2.2,RD[6]);
 for(let i=0;i<4;i++)leg(i,0)}

// ---------- EGG: a leathery bone egg with a four-lobed lid, veins, and an embryo glowing through it (4-step pulse) ----------
const HBEGG=[0,1,.5,.5];
function hbEgg(P,fr){const g=HBEGG[fr&3],sq=fr===1?.06:0,q=P.q,BO=HBR.bone;
 hbEl(P,3.5,6.55,2.9,.75,HBR.vio,{o:.5,rim:0,ct:0,cl:(x,y)=>y>6.2});
 hbEl(P,3.5,4.05+sq,2.55+sq,2.85-sq,HBR.xb,{o:.1,sp:1,tx:.7,by:[.45],bk:-.25,
  f:(v,nx,ny,x,y,r2)=>{const e=Math.max(0,1-Math.hypot(nx*1.25,(ny-.12)*1.1));return v+e*(.6+g*1.4)-(r2>.8&&ny>.3?.6:0)}});
 // embryo glow through the shell, veins over it
 HBC=++HBN;for(let y=Math.floor(2.6*q);y<6*q;y++)for(let x=Math.floor(2*q);x<5*q;x++){const nx=(x+.5)/q-3.5,ny=(y+.5)/q-4.4,d=Math.hypot(nx/1.15,ny/1.35);if(d>1||!P.on(x,y))continue;
  const c=hpMix(P.get(x,y),d<.45?HBR.acid[5+(g>.6?1:0)]:HBR.acid[4],(1-d)*(.35+g*.45));hbSet(P,x,y,c)}
 for(const v of[[2.1,2.6,2.6,4.2,2.2,5.6],[4.9,2.8,4.5,4.4,4.9,5.6],[3.0,5.9,3.6,5.1,4.2,6.1]]){hbLn(P,v[0],v[1],v[2],v[3],BO[2]);hbLn(P,v[2],v[3],v[4],v[5],BO[2])}
 // the lid: a cross slit
 hbLn(P,2.3,1.9,3.5,2.6,BO[1]);hbLn(P,4.7,1.9,3.5,2.6,BO[1]);hbLn(P,3.5,1.3,3.5,2.6,BO[1]);
 hbGl(P,2.5,2.4,BO[7]);hbLt(3.5,4.4,2.4,HBR.acid[5],.18+g*.32)}

// ---------- LARVA: a soft segmented grub that crawls with a wave through its body (4 frames) ----------
function hbLarva(P,fr){const ph=[0,.5,.25,.75][fr&3],q=P.q,SK=HBR.skin;
 const seg=5;for(let i=0;i<seg;i++){const t=i/(seg-1),x=1.6+t*4.2,w=Math.sin(TAU*(ph-t*.8)),y=3.0-w*.28-(i===seg-1?.1:0),r=.95+Math.sin(t*Math.PI)*.25;
  hbEl(P,x,y,r*1.05,r*(1+.08*w),SK,{o:-.2+t*.3,sp:i>1,ct:.8,rim:.6})}
 hbCp(P,1.3,3.3,.6,3.7+Math.sin(TAU*ph)*.2,.4,.15,SK,{o:-1});
 const hx=6.4,hy=2.85-Math.sin(TAU*(ph-.8))*.28;hbEl(P,hx,hy,.95,.9,SK,{o:.6,sp:1});
 for(let i=0;i<3;i++){const x=2.6+i*1.2;hbEl(P,x,1.9-Math.sin(TAU*(ph-(x-1.6)/4.2*.8))*.28,.38,.3,HBR.mag,{o:1.8,rim:0})}
 hbEy(P,hx+.35,hy-.25,.3,HBE.y,2);hbCp(P,hx+.6,hy+.4,hx+1.0,hy+.75,.16,.06,HBR.bone,{o:.5})}

// ---------- COCOON: a glossy pod bound in violet strands; the caste inside stirs (4 frames) ----------
function hbCocoon(P,fr){const q=P.q,st=[0,1,.5,.5][fr&3],SK=HBR.skin;
 hbEl(P,4,7.45,2.6,.6,HBR.vio,{o:.4,rim:0,ct:0,cl:(x,y)=>y>7.1});
 hbEl(P,4,4.2,2.75,3.2,HBR.xm,{o:.6,gc:HBG,sp:1,by:[-.45,0,.45],bk:.3,sg:.4,f:(v,nx,ny)=>v+Math.max(0,1-Math.hypot(nx*1.2,ny+.1-st*.25))*1.2*st});
 // binding strands spiral round the pod
 for(let i=0;i<4;i++){const y=1.6+i*1.55;hbCv(P,1.4,y+.6,4,y-.4+(i%2)*.4,6.6,y+.9,.2,.2,HBR.xk,{o:.6,ct:0,gc:HBG})}
 hbCp(P,4,1.0,4,.35,.3,.12,HBR.xk,{o:.6});
 hbGl(P,2.6,2.2,SK[7]);hbLt(4,4.3+st*.2,1.8,HBE.p[2],.12+st*.25)}

// ---------- CARRY: a lump of biomass a drone hauls home ----------
function hbCarry(P,fr){hbEl(P,2.5,2.2,1.85,1.4,HBR.acid,{o:.3,sp:1,tx:.8});hbEl(P,1.6,2.9,.6,.45,HBR.acid,{o:-.3});hbGl(P,1.9,1.5,HBR.acid[7]);hbLt(2.5,2.2,1.6,HBR.acid[5],.25)}

// ---------- MOUND: the dirt a burrowed borer heaves up as it tunnels (3 frames) ----------
function hbMound(P,fr){const q=P.q,D=HBR.dirt,ph=fr%3;
 hbEl(P,7,5.3,5.8,2.6,D,{o:-.2,tx:1.4,sd:ph*5+3,cl:(x,y)=>y<6.05,f:(v,nx,ny,x,y)=>v+(hsh((x>>1)+ph*9,y>>1)>.86?1:0)-(hsh(x+ph,y*3)>.93?1.2:0)});
 const cr=[[4,3.6,6.2,4.8,8.4,3.8],[5.6,2.4,7.2,3.4,9.6,2.6],[3.4,4.4,5.4,5.2,7.6,4.6]][ph];hbLn(P,cr[0],cr[1],cr[2],cr[3],D[0]);hbLn(P,cr[2],cr[3],cr[4],cr[5],D[0]);
 hbEl(P,cr[2]+.2,cr[3]+.15,.55,.3,HBR.pur,{o:-.5,rim:0,ct:0});
 for(let i=0;i<6;i++){const a=hsh(i*7+ph*31,3),b=hsh(i*5,ph*17+1),x=2+a*10,y=6.1-Math.sin(a*Math.PI)*2.4*b-.3;hbEl(P,x,y,.4+b*.25,.32+b*.18,i%3?D:HBR.bone,{o:i%3?.8:.2,sp:1,ct:.6})}
 for(let i=0;i<3;i++){const a=hsh(i*3+ph*7,9),x=1.4+a*11;hbEl(P,x,6.1-(i%2)*.4-ph*.25,.3,.25,D,{o:.4,rim:0})}}

// ---------- SKYREAVER: a fast flying hunter: a long dome, a ribbed black body, a whip tail with a crimson barb, membrane wings
// that flap through 4 frames (up, level, down, level) ----------
const HBRV=[[[4.2,.6],[1.0,2.0],[1.4,5.0],[5.4,5.8]],[[1.2,3.6],[.8,5.6],[2.4,7.2],[6.0,7.2]],[[4.4,12.2],[1.0,11.2],[1.2,8.8],[5.2,8.2]],[[1.2,3.6],[.8,5.6],[2.4,7.2],[6.0,7.2]]];
function hbReaver(P,fr){const W=HBRV[fr&3],M=HBR.xm,K=HBR.xk,y0=fr===0?.25:fr===2?-.25:0,sw=Math.sin(fr*1.57)*.4;
 hbWing(P,10.2,6.4+y0,W.map(t=>[t[0]+2.4,t[1]+(t[1]<6?.6:-.2)+y0]),HBR.pud,HBR.xb,-.4);
 hbCv(P,9.2,8.2+y0,8.6,9.3+y0,8.0,10.2+y0,.22,.08,K,{o:-.4,gc:HBG});hbCv(P,11.4,8.2+y0,11.6,9.3+y0,11.0,10.3+y0,.22,.08,K,{o:-.2,gc:HBG});
 hbTail(P,[9.4,7.5+y0],[6.6,7.3+y0+sw],[3.8,8.8+y0-sw],[1.5,7.4+y0+sw],.85,.22,K,{o:.2},HBR.crim,.75);
 hbEl(P,11.0,7.0+y0,2.9,1.55,K,{bx:[-.45,-.1,.25,.6],bk:.3,sg:.3,o:.7,gc:HBG,sp:1});
 for(const t of[[10.0,5.7,-2.4,1.2],[11.2,5.6,-2.2,1.3]])hbPipe(P,t[0],t[1]+y0,t[2],t[3],.28,K,{o:1});
 hbCp(P,12.8,7.0+y0,14.6,7.4+y0,.8,.6,K,{o:.2,gc:HBG});
 hbDome(P,16.3,7.4+y0,12.9,5.6+y0,.5,.72,.25,M,{o:.7,ct:1.3});hbMaw(P,16.9,7.85+y0,1.3,1,.4,0,.4,K);hbSns(P,16.0,7.3+y0,1,HBE.g[2]);
 hbWing(P,9.6,6.6+y0,W.map(t=>[t[0],t[1]+y0]),HBR.mag,HBR.xb,.2)}

// ---------- VOID LANCER: a floating siege beast: a ribbed black hull around a glowing core, a long dome that ends in the bone
// lance, back wings, dangling whip tendrils ----------
function hbLancer(P,fr,ch){const up=(fr&3)===0?1:(fr&3)===1?-1:0,K=HBR.xk,M=HBR.xm,y0=up*.2;
 const wing=(far)=>{const s=far?[6.4,5.4]:[5.6,5.6],tips=up>0?[[2.0,1.2],[3.6,.6],[5.4,1.6]]:up<0?[[2.2,11.2],[3.8,11.8],[5.6,10.4]]:[[1.0,4.6],[1.8,3.2],[3.6,2.6]];
  hbWing(P,s[0],s[1]+y0,tips.map(t=>[t[0]+(far?1.4:0),t[1]+(far?(up<0?-.5:.5):0)+y0]),far?HBR.pud:HBR.vio,HBR.xb,far?-.4:.8)};
 wing(1);
 for(let i=0;i<3;i++){const x=2.8+i*2.2,sw=Math.sin(fr*1.6+i)*.5;hbTail(P,[x,8.8+y0],[x-.4+sw,10.0+y0],[x-.6+sw*1.2,11.0+y0],[x-.1+sw*1.4,11.7+y0],.34,.1,M,{o:-.2},HBR.xb,.22)}
 hbEl(P,6.0,7.1+y0,5.1,2.65,K,{bx:[-.7,-.45,.2,.45,.7],bk:.3,sg:.3,o:.6,gc:HBG,sp:1});
 const cx=4.8,cy=7.1+y0;hbEl(P,cx,cy,2.2,2.05,HBR.xb,{o:0,sp:1,gc:1.15});
 hbEl(P,cx,cy,1.65,1.55,HBR.acid,{o:ch?3:1.4,rim:0,f:(v,nx,ny)=>v+(1-Math.hypot(nx,ny))*2.2});
 hbEl(P,cx+.2,cy,.55,.85,ch?[[255,255,255],[255,255,255],[255,255,255]]:[[10,40,16],[10,40,16],[10,40,16]],{rim:0,ct:0});
 hbGl(P,cx-.6,cy-.7,[255,255,255]);hbLt(cx,cy,ch?4.6:3,HBR.acid[ch?6:5],ch?.75:.45);
 for(const t of[[7.6,4.8,-2.2,1.3],[9.0,5.0,-2.0,1.2]])hbPipe(P,t[0],t[1]+y0,t[2],t[3],.32,K,{o:1});
 hbCp(P,9.5,6.8+y0,12.2,6.7+y0,1.25,.95,K,{o:.3,gc:HBG});
 const LR=ch?HBR.acid:HBR.xb;hbCp(P,14.6,7.0+y0,19.3,7.1+y0,.72,.08,LR,{o:ch?2.2:.8,sp:1,gc:1.15});
 hbDome(P,14.9,6.9+y0,11.2,5.2+y0,.6,.85,.3,K,{o:.9,ct:1.3});hbMaw(P,15.3,7.6+y0,1.6,1,.3,0,0,K);hbSns(P,14.4,6.9+y0,1,HBE.g[2]);
 if(ch){hbLt(19,7.1+y0,2.4,[255,255,255],.7);hbLt(17,7.1+y0,3,HBR.acid[6],.4)}
 wing(0)}

// ---------- ULTRA BROOD: the great winged brood: a crested head, a ribbed black body with dorsal tubes and a glowing core, clawed
// digitigrade legs, a long barbed whip tail ----------
const HBUW=[{f:[[9,1],[4,2],[1,6],[5,11]],n:[[13,0],[8,1],[4,4],[5,9],[11,12]]},{f:[[5,6],[0,9],[1,13],[7,14]],n:[[10,5],[4,7],[2,11],[5,14],[11,14]]},
 {f:[[10,17],[5,22],[8,26],[13,19]],n:[[14,16],[11,22],[14,27],[18,25],[20,17]]},{f:[[5,6],[0,9],[1,13],[7,14]],n:[[10,5],[4,7],[2,11],[5,14],[11,14]]}];
function hbUltra(P,fr){const O=1,W=HBUW[fr&3],K=HBR.xk,M=HBR.xm,BO=HBR.xb,y0=(fr&3)===0?.3:(fr&3)===2?-.3:0,sw=Math.sin(fr*1.57)*.6;
 hbWing(P,O+15,O+11+y0,W.f.map(t=>[O+t[0],O+t[1]+y0]),HBR.pud,BO,-.4);
 hbTail(P,[O+11,O+16+y0],[O+6,O+17+y0+sw],[O+2,O+20+y0-sw],[O+1,O+24+y0],1.6,.4,K,{o:.3},HBR.crim,1.2);
 const z={ph:-1,br:0},LG=[[O+15,O+17+y0,O+14+((fr&3)===1?1:0),O+23+y0,0],[O+21,O+17+y0,O+22.5+((fr&3)===1?1:0),O+23+y0,0,1]];
 hbDLeg(P,LG.map(l=>[l[0]+1,l[1],l[2]+1.2,l[3]-.2,0,l[5]]),z,K,{o:-1},0,0,[.8,.55,.4],BO[4]);
 hbEl(P,O+17.5,O+14.8+y0,7.8,4.6,K,{bx:[-.6,-.35,-.1,.15,.4,.62],bk:.35,sg:.3,o:.6,gc:1.6,sp:1,pit:.25});
 for(const t of[[12.5,10.6,-2.4,2.4],[15,10,-2.25,2.8],[17.5,9.9,-2.1,2.7],[20,10.2,-1.95,2.2]])hbPipe(P,O+t[0],O+t[1]+y0,t[2],t[3],.55,K,{o:1});
 hbEl(P,O+20,O+15.4+y0,2.3,1.9,BO,{o:0,ct:.8,gc:1.15,sp:1});hbEl(P,O+20,O+15.4+y0,1.7,1.4,HBR.acid,{o:1.6,rim:0,f:(v,nx,ny)=>v+(1-Math.hypot(nx,ny))*2});hbGl(P,O+19.3,O+14.6+y0,[255,255,255]);hbLt(O+20,O+15.4+y0,3.6,HBR.acid[5],.5);
 hbCp(P,O+23,O+13.4+y0,O+27,O+12.6+y0,2.2,1.7,K,{o:.4,gc:HBG});
 hbHead(P,O+32.6,O+12.4+y0,Math.PI+.42,{L:7,r:1.6,hl:10,hw:.34,hc:.45,ha:.15,nr:5,R:K,SR:BO,s:1.6,ml:3,op:.4,dr:.4,ho:-.4,o:.6});hbSns(P,O+32,O+12.6+y0,1.4,HBE.g[2]);
 hbDLeg(P,LG,z,K,{o:0},0,0,[.85,.6,.42],BO[5]);
 hbWing(P,O+17,O+11+y0,W.n.map(t=>[O+t[0],O+t[1]+y0]),HBR.mag,BO,.4)}

// ---------- ULTRA COCOON: a great banded pod of black resin on a root mat, a seam of acid light, vent tubes on top ----------
function hbUCocoon(P,fr){const O=1,cx=O+9.5,g=fr?1:0;
 hbEl(P,cx,O+19.4,9,2.6,HBR.vio,{o:.3,tx:1,ct:0,rim:0});
 for(const t of[[1,20,4,16],[18,20,15,16],[4,21,6,18],[15,21,13,18]])hbCv(P,O+t[0],O+t[1],O+(t[0]+t[2])/2,O+(t[1]+t[3])/2+.6,O+t[2],O+t[3],.5,.3,HBR.xk,{o:.6,gc:HBG});
 hbEl(P,cx,O+11,7.5,9.4,HBR.xm,{by:[-.62,-.3,0,.3,.6],bk:-.35,sg:.4,o:.6,gc:1.6,sp:1});
 HBC=++HBN;const q=P.q;for(let y=Math.floor((O+3.4)*q);y<(O+18.4)*q;y++){const yy=y/q-O,w=.42+.18*Math.sin(yy*1.3+fr*2);for(let x=Math.floor((cx-w)*q);x<=(cx+w)*q;x++){const d=Math.abs(x/q-cx)/w;if(d>1)continue;
  const v=Math.round(3+(1-d)*3+g*.6+(hpDith(x,y)-.5)*HBD);hbSet(P,x,y,HBR.acid[Math.min(7,v)])}}
 hbLt(cx,O+11,6,HBR.acid[5],.22+g*.15);
 for(const k of[-3.4,0,3.4])hbPipe(P,cx+k*.6,O+3.4,-Math.PI/2+k*.12,2.2-Math.abs(k)*.2,.6,HBR.xk,{o:.8})}

// ---------- HIVELING (the underhive's little worker, latched off the queen): an oversized smooth dome on a tiny ribbed body, a
// glowing acid sac, a stub of a barbed tail, scuttling legs ----------
function hbHiv(P,fr){const z=hbPz(fr),b=hbBob(z)*.7,y0=b,M=HBR.xm,K=HBR.xk,at=z.atk?1:0;
 const LG=[[2.9,4.0,2.3,5,0],[4.4,3.9,5.1,5,.5,1]];
 hbDLeg(P,LG.map(l=>[l[0]+.4,l[1]-.1,l[2]+.45,l[3]-.1,l[4]+.5,l[5]]),z,K,{o:-.6},.4,.35,[.18,.13,.1],HBR.bone[3]);
 hbTail(P,[2.2,3.5+y0],[1.3,3.7+y0],[.7,3.2+y0],[1.0,2.4+y0],.28,.1,M,{o:.2},HBR.bone,.24);
 hbEl(P,3.3,3.55+y0,1.35,.82,M,{bx:[-.4,0,.4],bk:.3,sg:.3,o:.6,gc:HBG,sp:1});
 hbEl(P,2.8,3.95+y0,.75,.55,HBR.acid,{o:.6+(fr&1)*.6,rim:0,ct:.5,sp:1});hbLt(2.8,3.95+y0,1.2,HBR.acid[5],.3+(fr&1)*.12);
 hbDome(P,5.9+at*.3,3.5+y0,3.6,1.95+y0,.5,.62,.2,K,{o:1.2,ct:1.2});
 hbMaw(P,6.4+at*.3,3.85+y0,.8,.8,at?1:0,at,0,K);hbSns(P,5.7+at*.3,3.4+y0,.8,HBE.y[2]);
 hbDLeg(P,LG,z,K,{o:.2},.4,.35,[.2,.14,.1],HBR.bone[4])}

// ---------- the GREAT MOUND (the heart over the underhive): a dome of black resin walls on spreading roots, a ribcage of bone
// arching over it, vent tubes on the crown, the heart glowing through a membrane window, the shaft's toothed mouth
// (asc: the ascended heart burns gold) ----------
function hbGMound(P,fr,asc){const pf=[0,1,2,1][fr&3],K=HBR.xk,M=HBR.xm,BO=HBR.xb,HC=asc?HBR.gold:HBR.mag,O=1;
 hbEl(P,O+17,O+25,16.4,5.2,HBR.vio,{o:.2,tx:1.2,rim:.3,sd:3,bx:[-.8,-.55,-.3,0,.3,.55,.8],bk:-.5,sg:.25});
 for(let i=0;i<9;i++){const a=Math.PI*(.04+i*.115),x0=O+17+Math.cos(a)*9,y0=O+24+Math.sin(a)*2.4;hbCv(P,x0,y0,x0+Math.cos(a)*3.5,y0+Math.sin(a)*1.4+.6,O+17+Math.cos(a)*15.4,O+25.4+Math.sin(a)*4.2,.75,.25,K,{o:.4,gc:HBG},4)}
 hbEl(P,O+17,O+16.5,12.6,12,K,{by:[-.6,-.25,.1,.45],bx:[-.62,-.3,0,.3,.62],bk:.25,sg:.25,o:.8,gc:1.6,sp:1,pit:.2,sd:9});
 // the membrane window and the heart inside
 const hr=3.4+pf*.45;hbEl(P,O+17,O+13,5.2,6,M,{o:-.6,rim:0,ct:1.2,gc:HBG});
 hbEl(P,O+17,O+13.2,hr,hr*1.05,HC,{o:1+pf*.5,rim:0,sp:1,f:(v,nx,ny)=>v+(1-Math.hypot(nx,ny))*1.8});hbLt(O+17,O+13,hr+3.5,HC[5],.4+pf*.08);
 for(let i=0;i<4;i++){const x=O+14.6+i*1.6;hbLn(P,x,O+8.6,x+(i-1.5)*.4,O+17.6,M[1],.7)}
 // the ribcage
 for(const k of[-10.4,-5.6,5.6,10.4]){const x0=O+17+k,x1=O+17+k*.42;hbCv(P,x0,O+23.6,O+17+k*1.12,O+13,x1,O+6.6+Math.abs(k)*.1,.7,.18,BO,{o:-.4,sp:1,gc:1.15,ct:1},8)}
 // vent tubes on the crown
 for(const t of[[-3.2,-2.05,4.4],[-1.1,-1.75,5],[1.1,-1.4,5],[3.2,-1.1,4.4]]){const x=O+17+t[0],y=O+6.2+Math.abs(t[0])*.25;hbPipe(P,x,y,t[1],t[2]*.8,.62,K,{o:.8});
  const ex=x+Math.cos(t[1])*t[2]*.8,ey=y+Math.sin(t[1])*t[2]*.8;hbLt(ex,ey,1.4,asc?HBR.gold[5]:HBR.acid[5],.35+(pf&1)*.15)}
 // the shaft mouth: a ring of teeth around the dark
 hbEl(P,O+17,O+24.2,4.9,3.0,BO,{o:-.2,gc:1.15,rim:.4});hbEl(P,O+17,O+24.5,3.8,2.1,[[6,2,10],[6,2,10],[18,6,26]],{rim:0,ct:0});
 const q=P.q;for(let i=0;i<9;i++){const a=Math.PI*(1.1+i*.1),X=Math.floor((O+17+Math.cos(a)*3.6)*q),Y=Math.floor((O+24.5+Math.sin(a)*2.0)*q);hbSet(P,X,Y,BO[7]);if(q>=4)hbSet(P,X,Y+1,BO[5])}
 hbLt(O+17,O+25,2.4,HBR.acid[5],.22);
 for(let i=0;i<8;i++){const x=O+3+i*4,y=O+25+(i%2);hbEl(P,x,y,.6,.48,i%2?HBR.acid:HBR.mag,{o:1,rim:0,sp:1});if(i%2)hbLt(x,y,1.3,HBR.acid[5],.25)}}

