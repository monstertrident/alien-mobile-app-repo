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
// tone for lighting value L (-1..1) on ramp R, with an ordered dither between steps; o shifts the ramp
function hbTn(R,L,x,y,o,sp){const n=R.length-2;if(sp&&L>.955)return R[n+1];let v=(L+.46)/1.3*n+(o||0)+(hpDith(x,y)-.5)*HBD;v=Math.round(v);return R[v<0?0:v>n?n:v]}
// shaded ellipse (world units). o: a angle, o tone shift, sp specular, rim bounce light, bx/by plate grooves (local -1..1
// positions; each plate between two grooves is shaded as its own barrel: ridged chitin), bk groove bend, sg ridge strength,
// tx chitin grain, f(v,nx,ny,x,y,r2) custom tone tweak, cl clip (x,y world)->bool, ct contour width over earlier parts
function hbBands(b){if(!b)return null;const r=[-1.5].concat(b.slice().sort((x,y)=>x-y));r.push(1.5);return r}
function hbEl(P,x,y,rx,ry,R,o){o=o||{};HBC=o.id||++HBN;const q=P.q,a=o.a||0,ca=Math.cos(a),sa=Math.sin(a),X=x*q,Y=y*q,RX=Math.max(.5,rx*q),RY=Math.max(.5,ry*q),rm=Math.max(RX,RY)+1,
  n=R.length-2,off=o.o||0,BX=hbBands(o.bx),BY=hbBands(o.by),bk=o.bk||0,sg=o.sg===undefined?.4:o.sg,gw=Math.max(1,q*.3),tx=(o.tx||0)*(q>=4?.65:.45),sd=o.sd||7,
  rim=o.rim===undefined?.6:o.rim,ct=o.ct===undefined?1:o.ct,sp=o.sp,lw=Math.max(1,q*.28),pit=q>=3?(o.pit||0):0,pc=Math.max(3,Math.round(q*1.3));
 for(let py=Math.floor(Y-rm);py<=Math.ceil(Y+rm);py++){if(py<0||py>=P.h)continue;for(let px=Math.floor(X-rm);px<=Math.ceil(X+rm);px++){if(px<0||px>=P.w)continue;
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
  if(sp&&r2<.86){if(L>.94){hbSet(P,px,py,R[n+1]);continue}}
  let v=(L+.46)/1.3*n+off+(lp?1.1:0);if(sp&&L>.91&&r2<.86)v=Math.max(v,n);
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
   if(o.sp&&L>.95&&r>1.4){hbSet(P,px,py,R[n+1]);continue}
   let v=(L+.46)/1.3*n+off+(o.g?o.g*(t-.5):0);if(rim&&r2>.5){const f=nx*.62+ny*.78;if(f>.2)v+=rim*(r2-.5)*2*(f-.2)}
   v+=(hpDith(px,py)-.5)*HBD;v=Math.round(v);hbSet(P,px,py,R[v<0?0:v>n?n:v])}}}
// a chain of capsules through pts with radius tapering r0 -> r1 along the length
function hbCh(P,pts,r0,r1,R,o){o=Object.assign({},o||{});if(!o.id)o.id=++HBN;let tot=0;for(let i=1;i<pts.length;i++)tot+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);let s=0;
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);hbCp(P,a[0],a[1],b[0],b[1],r0+(r1-r0)*s/tot,r0+(r1-r0)*(s+l)/tot,R,o);s+=l}}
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
function hiBrood(){HB_NAMES.length=0;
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
 hbDef('borer',(P,fr)=>hbBorer(P,fr,0),8);hbDef('borer_sapper',(P,fr)=>hbBorer(P,fr,1),8);hbDef('borer_tremor',(P,fr)=>hbBorer(P,fr,2),8);
}

// ---------- DRONE (worker): a bone-domed tick with a soft violet body, a glowing yellow eye, small mandibles ----------
function hbDrone(P,fr,v){const z=hbPz(fr),b=hbBob(z),q=P.q,dy=v===2?1:0,y0=dy+b;
 // far legs, darker
 const LG=[[3.3,4.6+dy,2.6,6,-.6,.5],[4.8,4.7+dy,4.8,6,.2,0],[6.2,4.6+dy,7,6,.7,.5]];
 hbLegs(P,LG.map(l=>[l[0]+.5,l[1],l[2]+.5,l[3]-.15,l[4],l[5]+.5]),z,HBR.pud,{o:-.8},.55,.45,[.32,.26,.16]);
 // tail nub + soft body
 hbEl(P,1.9,3.9+y0,.95,.8,HBR.pur,{o:-.3});
 hbEl(P,4.6,4.45+y0,3.1,1.15*(1+z.br*.04),HBR.pur,{by:[.1],tx:.6,o:-.2});
 // head + mandibles
 const hx=7.1+(z.atk?.25:0);hbEl(P,hx,3.95+y0,1.15,.95,HBR.pur,{o:.3});
 const mo=z.atk?.5:z.br*.25;hbCv(P,hx+.6,4.3+y0,hx+1.4,4.2+y0,hx+1.2,4.9+y0+mo,.22,.08,HBR.bone,{o:.5});
 if(v===1){// GORGER: a swollen translucent gut sac of biomass on the back, bone cap over the front
  hbEl(P,3.2,2.9+y0,2.6,2.05*(1+z.br*.05),HBR.acid,{tx:.9,sp:1,o:.2,f:(v2,nx,ny,x,y)=>v2+(hsh(x>>1,y>>1)>.86?1.4:0)});
  for(let i=0;i<3;i++)hbGl(P,2.2+i*1.1,2.4+(i%2)*.9+y0,HBR.acid[7]);hbLt(3.2,2.9+y0,2.2,HBR.acid[5],.25);
  hbEl(P,5.9,2.9+y0,1.6,1.55,HBR.bone,{bx:[.1],bk:.3,sp:1});
 }else{
  hbEl(P,4.5,2.85+y0,2.75,1.85,HBR.bone,{bx:[-.42,.05,.5],bk:.28,sp:1,tx:.5,cl:(x,y)=>y<4.35+y0});
 }
 hbEy(P,hx+.45,3.6+y0,.42,HBE.y);
 if(v===2){// MENDER: two antenna stalks tipped with pulsing pink healing nodes
  const pu=(fr%2?1:0)+z.br;for(const s of[[2.6,2.1,1.6,1.1],[6.3,2.2,6.9,1.1]]){hbCv(P,s[0],s[1]+y0,(s[0]+s[2])/2,s[3]+.2+y0,s[2],s[3]+y0,.16,.12,HBR.mag,{});
   hbEl(P,s[2],s[3]+y0,.6+pu*.08,.6+pu*.08,HBR.mag,{o:1.2+pu*.6,sp:1});hbLt(s[2],s[3]+y0,1.6,HBE.p[2],.45+pu*.15)}}
 // near legs
 hbLegs(P,LG,z,HBR.pur,{o:.2},.55,.45,[.34,.28,.18],HBR.bone[5])}

// ---------- SKITTER: a lithe magenta runner, pink crest spines, long legs; RAZORLING bone scythes + red barbs; BLOATER acid belly ----------
function hbSkit(P,fr,v){const z=hbPz(fr),b=hbBob(z),ox=v?1:0,oy=v===2?1:0,y0=b+oy,M=HBR.mag,lg=z.atk?.35:0;
 const LG=[[2.6+ox,4.7+oy,1.3+ox,6+oy,-.7,.5],[4.1+ox,4.9+oy,3.9+ox,6+oy,-.2,0],[5.6+ox,4.8+oy,6.8+ox,6+oy,.7,.5,.8]];
 hbLegs(P,LG.map(l=>[l[0]+.6,l[1]-.2,l[2]+.7,l[3]-.15,l[4],l[5]+.5]),z,M,{o:-2.8},.7,.5,[.34,.28,.16]);
 if(v===1){for(const k of[[2.7,3.7,1.4,2.7],[3.5,3.3,2.5,2.0]])hbCp(P,k[0]+ox,k[1]+y0,k[2]+ox,k[3]+y0,.38,.05,HBR.crim,{o:1.5})}
 if(v===2){// BLOATER: a swollen acid belly with veins, sloshing
  hbCp(P,1.7,4.6+y0,1.0,5.4+y0,.4,.22,M,{o:-1});
  hbEl(P,4.0,3.5+y0,3.1,2.5*(1+z.br*.05),HBR.acid,{sp:1,o:.2,tx:.8,f:(v2,nx,ny,x,y)=>v2+(hsh(x>>1,y>>1)>.9?1.3:0)});
  for(const c of[[2.2,2.3,3.4,3.1,4.6,2.6],[2.6,4.6,3.8,3.9,5.4,4.4]])hbLn(P,c[0],c[1]+y0,c[2],c[3]+y0,HBR.acid[2]);
  hbGl(P,3,2.2+y0,HBR.acid[7]);hbGl(P,4.2,1.8+y0,HBR.acid[6]);hbLt(4,3.4+y0,2.8,HBR.acid[5],.22);
  hbEl(P,7.5+lg,4.3+y0,1.4,1.15,M,{o:.3,sp:1});hbEy(P,8.15+lg,3.9+y0,.42,HBE.y);
  hbCv(P,8.5+lg,4.6+y0,9.3+lg,4.7+y0,9.1+lg,5.4+y0,.22,.07,HBR.bone,{o:.6})}
 else{
  hbCp(P,2.1+ox,4.1+y0,1.0+ox,4.7+y0,.6,.28,M,{o:-.9});
  hbEl(P,4.3+ox,4.55+y0,3.1,.8,M,{o:-1.6,bx:[-.5,-.15,.2,.55],rim:.5});
  hbEl(P,3.0+ox,3.95+y0,2.0,1.42*(1+z.br*.05),M,{bx:[-.35,.25],bk:.3,o:-.2,tx:.5});
  hbEl(P,4.9+ox+lg*.5,3.45+y0,2.2,1.45,M,{a:-.15,bx:[-.05],bk:.2,o:.2,sp:1});
  // two swept crest spines (the plain sprite's pink tuft)
  for(const k of[[4.1,2.5,3.0,1.1],[5.2,2.3,4.6,.9]])hbCv(P,k[0]+ox,k[1]+y0,k[0]-.3+ox,(k[1]+k[3])/2+y0-.2,k[2]+ox,k[3]+y0,.45,.07,M,{o:2.3,sp:1});
  const hx=6.8+ox+lg;hbEl(P,hx,3.1+y0,1.35,1.02,M,{o:.5,sp:1});hbEy(P,hx+.6,2.92+y0,.44,HBE.y);
  const mo=z.atk?.55:z.br*.2;hbCv(P,hx+.7,3.6+y0,hx+1.6,3.6+y0,hx+1.5,4.3+y0+mo,.24,.07,HBR.bone,{o:.6});
  if(v===1){// bone scythes
   const up=z.atk?-.9:z.ph>=0?-.2*Math.sin(TAU*z.ph):-.15*z.br;hbCp(P,6.6,4.1+y0,8.0,4.5+y0,.36,.3,M,{o:-.4});
   hbCv(P,8.0,4.5+y0,10.2,4.3+y0+up,9.7,1.6+y0+up,.5,.06,HBR.bone,{o:.9,sp:1});hbGl(P,9.8,2.3+y0+up,HBR.bone[7])}}
 hbLegs(P,LG,z,M,{o:-1.5},.7,.5,[.36,.3,.17],HBR.bone[4])}

// ---------- SPITTER: a squat body, an S-necked head that spits acid; LANCER a bone horn and longer neck; MORTAR a bile sac ----------
function hbSpit(P,fr,v){const z=hbPz(fr),b=hbBob(z),ox=v===2?1:0,oy=v===1?2:0,y0=b+oy,M=HBR.mag,at=z.atk?1:0;
 const LG=[[2.4+ox,6.95+oy,1.7+ox,8+oy,-.5,.5],[5.0+ox,7.05+oy,5.4+ox,8+oy,.5,0]];
 hbLegs(P,LG.map(l=>[l[0]+.8,l[1]-.2,l[2]+.8,l[3]-.15,l[4],l[5]+.5]),z,M,{o:-2.8},.55,.45,[.42,.34,.2]);
 // body + purple dorsal plates
 hbEl(P,3.9+ox,6.05+y0,3.15,1.55*(1+z.br*.04),M,{o:-.2,by:[.35],tx:.5});
 hbEl(P,3.0+ox,5.3+y0,2.45,1.4,HBR.pur,{bx:[-.45,0,.45],bk:.35,o:.3,sp:1,cl:(x,y)=>y<6.15+y0});
 if(v===2){// bile sac
  hbEl(P,3.1,2.9+y0,2.3,2.0*(1+z.br*.06),HBR.acid,{sp:1,o:.2,tx:.8,f:(v2,nx,ny,x,y)=>v2+(hsh(x>>1,y>>1)>.9?1.3:0)});
  hbLn(P,1.8,2.6+y0,3.4,3.6+y0,HBR.acid[2]);hbGl(P,2.4,1.8+y0,HBR.acid[7]);hbLt(3.1,2.9+y0,2.4,HBR.acid[5],.25);
  hbCp(P,3.6,4.2+y0,4.6,4.9+y0,.45,.4,HBR.acid,{o:-.5})}
 // neck: plates curving up to the head (pulled back before a spit)
 const nb=at?-.35:z.br*.12,hx=6.2+ox+nb,hy=2.15+y0-(at?.25:0);
 hbCv(P,4.6+ox,5.0+y0,5.6+ox+nb*.5,3.9+y0,hx-.2,hy+.6,.85,.62,M,{o:0});
 for(let i=0;i<3;i++){const t=.2+i*.25,x=4.6+ox+(hx-.2-4.6-ox)*t+.15,y=5.0+y0+(hy+.6-5.0-y0)*t;hbEl(P,x-.3,y,.62,.45,HBR.pur,{o:.5+i*.2,a:-.7})}
 // head: frill, eye, acid maw
 hbCv(P,hx-.8,hy-.2,hx-1.5,hy-.5,hx-1.7,hy-1.2,.36,.07,M,{o:2.2});
 hbEl(P,hx,hy,1.4,1.05,M,{o:.5,sp:1});
 hbEl(P,hx+.9,hy+.6,.6,.48,HBR.acid,{o:1.5+at,rim:0});hbLt(hx+.95,hy+.65,1.2+at*.6,HBR.acid[5],.55+at*.3);
 if(z.br>.6||at){hbCp(P,hx+.95,hy+.95,hx+1,hy+1.7+at*.5,.16,.09,HBR.acid,{o:2})}
 hbEy(P,hx+.45,hy-.38,.42,HBE.y);
 if(v===1){hbCv(P,hx+.2,hy-.7,hx+.9,hy-1.6,hx+1.3,hy-3.0+(at?.3:0),.38,.05,HBR.bone,{o:.9,sp:1});hbGl(P,hx+.9,hy-1.6,HBR.bone[7])}
 hbLegs(P,LG,z,M,{o:-1.5},.55,.45,[.44,.36,.2],HBR.bone[4])}

// ---------- BRUTE: a hulking armoured hump with bone spines, heavy clawed forelimbs, tusks; JUGGERNAUT bone plate; RAVAGER horns ----------
function hbBrute(P,fr,v){const z=hbPz(fr),b=hbBob(z)*1.4,ox=v===1?.5:0,oy=v===1?1:0,y0=b+oy,M=HBR.mag,AR=v===1?HBR.bone:HBR.pur,at=z.atk?1:0;
 const LG=[[3.4+ox,7.3+oy,2.6+ox,9+oy,-.7,.5],[7.6+ox,7.3+oy,8.0+ox,9+oy,.7,0]];
 hbLegs(P,LG.map(l=>[l[0]+.8,l[1]-.2,l[2]+.9,l[3]-.2,l[4],l[5]+.5]),z,M,{o:-2.8},.8,.7,[.7,.58,.38]);
 // underside, hump
 hbEl(P,5.9+ox,6.5+y0,4.5,1.5,M,{o:-.4,by:[.1],tx:.5});
 hbEl(P,4.9+ox,5.0+y0,4.4,2.75*(1+z.br*.025),AR,{a:.08,bx:[-.45,0],bk:.4,o:v===1?.3:0,sp:1,tx:.8,cl:(x,y)=>y<6.7+y0});
 hbEl(P,7.1+ox,4.1+y0,2.9,2.55*(1+z.br*.025),AR,{bx:[-.2,.4],bk:.45,o:v===1?.5:.25,sp:1,tx:.8,cl:(x,y)=>y<6.7+y0});
 if(v===1){for(let i=0;i<4;i++)hbGl(P,2.6+i*2.1,3.1+(i%2)*.4+y0,HBR.bone[7])}
 // ridge spines / horns
 const SP=v===2?[[5.6,2.2,5.4,.4],[8.4,2.5,9.0,.8]]:v===1?[[4.2,2.1,3.8,1.0],[6.3,1.6,6.4,.4],[8.2,2.1,8.8,1.1]]:[[5.0,2.0,4.6,1.0],[6.9,1.7,7.2,.5],[8.4,2.4,9.2,1.6]];
 for(const k of SP)hbCv(P,k[0]+ox,k[1]+y0,(k[0]+k[2])/2+ox-.3,(k[1]+k[3])/2+y0,k[2]+ox,k[3]+y0,v===2?.55:.42,.05,HBR.bone,{o:.8,sp:1});
 // face
 const hx=10.3+ox+at*.5;hbEl(P,hx,5.4+y0,1.8,1.45,M,{o:.3,sp:1,bx:[.2],bk:.3});
 hbEy(P,hx+.6,4.75+y0,.45,v===2?HBE.r:HBE.y);
 const tk=v===2?HBR.crim:HBR.bone;hbCv(P,hx+.8,5.9+y0,hx+2,5.6+y0,hx+1.9,6.8+y0+at*.3,.32,.06,tk,{o:v===2?2:.8});
 if(v===2)hbCv(P,hx+.3,6.4+y0,hx+1.4,6.6+y0,hx+1.2,7.4+y0,.3,.06,HBR.crim,{o:1.5});
 // forelimb: shoulder -> elbow -> a three-clawed fist on the ground; raised high for the slam
 const lift=z.ph>=0?.55*Math.max(0,-Math.sin(TAU*(z.ph+.5))):0,sw=z.ph>=0?.5*Math.cos(TAU*(z.ph+.5)):0;
 hbLegs(P,[[3.4+ox,7.1+oy,2.6+ox,9+oy,-.7,0]],z,M,{o:-1.2},.8,.7,[.75,.62,.4],HBR.bone[5]);
 const sx=8.0+ox,sy=6.3+y0,ex=at?9.9+ox:9.3+ox+sw*.5,ey=at?5.2+y0:7.4+y0-lift*.6,wx=at?11.0+ox:9.2+ox+sw,wy=at?4.1+y0:8.75-lift;
 hbCp(P,sx,sy,ex,ey,.95,.78,M,{o:-.5});hbCp(P,ex,ey,wx,wy,.78,.6,M,{o:-.7});
 for(const c of(at?[[.9,-.9],[1.1,-.3],[.8,.3]]:[[1.0,.15],[1.2,-.25],[.5,.25]]))hbCv(P,wx,wy,wx+c[0]*.6,wy+c[1]*.3-.15,wx+c[0],wy+c[1],.3,.05,HBR.bone,{o:.7})}

// ---------- BORER: an armoured dome on many short legs with a spinning bone drill; SAPPER acid sac; TREMOR quake horns ----------
function hbBorer(P,fr,v){const z=hbPz(fr),b=hbBob(z)*.6,y0=b,M=HBR.mag,at=z.atk?1:0;
 const LG=[[2.6,7.4,1.9,8.9,-.5,.5],[4.4,7.6,4.2,8.9,-.2,0],[6.2,7.6,6.4,8.9,.2,.5],[8.0,7.4,8.8,8.9,.5,0]];
 hbLegs(P,LG.map(l=>[l[0]+.6,l[1]-.15,l[2]+.7,l[3]-.15,l[4],l[5]+.5]),z,M,{o:-2.6},.45,.4,[.28,.22,.13]);
 hbEl(P,5.4,6.9+y0,4.1,1.35,M,{o:-.3,bx:[-.6,-.3,0,.3,.6],bk:0,tx:.4});
 hbEl(P,5.2,4.6+y0,4.4,3.3*(1+z.br*.02),HBR.pur,{bx:[-.45,-.05,.35],bk:.45,o:.15,sp:1,tx:.7,cl:(x,y)=>y<6.8+y0});
 if(v===1){hbEl(P,4.6,3.3+y0,3.2,2.3*(1+z.br*.06),HBR.acid,{sp:1,o:.3,tx:.8,f:(v2,nx,ny,x,y)=>v2+(hsh(x>>1,y>>1)>.9?1.3:0)});
  hbLn(P,2.4,3.4+y0,4.4,4.6+y0,HBR.acid[2]);hbLn(P,4.4,2.0+y0,6.2,3.4+y0,HBR.acid[2]);hbGl(P,3.4,2.0+y0,HBR.acid[7]);hbLt(4.6,3.3+y0,3,HBR.acid[5],.25)}
 if(v===2){for(const k of[[2.8,2.6,2.0,1.1],[4.6,1.8,4.2,.4],[6.6,2.2,6.9,.8]])hbCv(P,k[0],k[1]+y0,k[0]-.5,(k[1]+k[3])/2+y0,k[2],k[3]+y0,.55,.06,HBR.bone,{o:.9,sp:1});
  hbEl(P,4.6,3.2+y0,3.4,1.4,HBR.bone,{bx:[-.5,0,.5],bk:.3,o:.3,cl:(x,y)=>y<3.6+y0})}
 // drill: a cone of bone with spiral grooves that turn every frame
 const sp=(fr*.125+(at?.06:0))%1,cx0=9.6+at*.4,cy=4.6+y0,L=4.0,R0=2.4,q=P.q,BR=HBR.bone,n=BR.length-2;HBC=++HBN;
 for(let py=Math.floor((cy-R0)*q);py<=Math.ceil((cy+R0)*q);py++)for(let px=Math.floor(cx0*q);px<=Math.ceil((cx0+L)*q);px++){
  const t=(px+.5)/q-cx0,r=R0*(1-t/L),dy=(py+.5)/q-cy;if(t<0||t>L||Math.abs(dy)>r)continue;const ny=dy/Math.max(.01,r),nz=Math.sqrt(Math.max(0,1-ny*ny)),Lt=-ny*.75+nz*.55-.1;
  const gro=((t*.9+Math.asin(Math.max(-1,Math.min(1,ny)))/Math.PI*1.2-sp)%1+1)%1;let v2=(Lt+.32)/1.3*n+.6+(gro<.22?-2.2:gro<.34?.9:0)+(hpDith(px,py)-.5)*HBD;v2=Math.round(v2);
  hbSet(P,px,py,BR[v2<0?0:v2>n?n:v2])}
 hbGl(P,cx0+L-.35,cy-.1,BR[7]);
 hbCv(P,9.2,6.6+y0,10.4,7.6+y0,11.4,7.1+y0,.3,.06,BR,{o:.6});hbCv(P,9.0,7.0+y0,10,8.0+y0,10.9,7.9+y0,.26,.06,BR,{o:.3});
 hbEy(P,8.9,5.6+y0,.36,HBE.y);
 hbLegs(P,LG,z,M,{o:-1.4},.45,.4,[.3,.24,.14],HBR.bone[4])}

// ---------- QUEEN (levels 1-8): a banded egg sac that glows with eggs, an armoured thorax, a crested head; the crest grows with
// her level, gold crown from level 6, bone mantle and gold-tipped spines from 7, raised membrane wings at 8 ----------
function hbQueen(P,fr,lv){const z=hbPz(fr),b=hbBob(z)*1.2,w=13+lv*3,h=10+lv*2,top=lv>=8?6:0,O=1,y0=b+top+O,M=HBR.mag,PU=HBR.pur,at=z.atk?1:0,br=z.br;
 const acx=O+w*.33,acy=y0+h*.56,arx=w*.31+.35,ary=h*.31+.3,tx=O+w*.62,ty=y0+h*.5,trx=w*.13+.9,try_=h*.25+.4,hx=O+w*.79+at*.5,hy=y0+h*.38-at*.4,hrx=w*.1+1.2,hry=h*.19+.75,
  fy=top+O+h-.1,sc=Math.min(1.4,.75+lv*.09);
 // legs: three pairs under the thorax
 const LG=[];for(let i=0;i<3;i++){const sx=tx-2.2+i*2.3,ex=sx-2+i*1.6;LG.push([sx,ty+try_*.55,ex,fy,i<1?-1.2:i>1?1.2:-.3,i%2?.5:0])}
 if(lv>=8){// wings raised behind the thorax, flexing with the breath
  const wy=top+O-5.6+(z.ph>=0?.4*Math.sin(TAU*z.ph):-.5*br);hbWing(P,tx-1,ty-try_*.6,[[tx-w*.62,wy+3.2],[tx-w*.44,wy+.6],[tx-w*.2,wy-.2]],HBR.plum,HBR.bone,.5);
  hbWing(P,tx+.2,ty-try_*.4,[[tx-w*.5,wy+4.2],[tx-w*.3,wy+1.2],[tx-w*.06,wy+.4]],HBR.mag,HBR.bone,1)}
 hbLegs(P,LG.map(l=>[l[0]+.9,l[1]-.3,l[2]+1.1,l[3]-.2,l[4],l[5]+.5]),z,PU,{o:-2.6},.9,.8,[.58*sc,.48*sc,.24*sc]);
 // the egg sac: segment bands, eggs glowing through the membrane, veins
 const sw=1+br*.035,bands=[];for(let k=-.72;k<.75;k+=Math.max(.2,2.6/arx))bands.push(k);
 hbEl(P,acx,acy,arx*sw,ary*sw,M,{bx:bands,bk:.18,o:-.3,sp:1,tx:.6,sd:lv,pit:.3});
 if(lv>=2){const ne=Math.min(lv+1,8);for(let i=0;i<ne;i++){const ex=acx-arx*.6+i*arx*1.15/Math.max(1,ne-1),ey=acy+ary*(.05+.18*Math.sin(i*2.1)),on=(i+fr)%3===0;
   hbEl(P,ex,ey,.65+lv*.04,.5+lv*.03,HBR.acid,{o:on?1.6:.4,rim:0,ct:0});if(on)hbLt(ex,ey,1.5,HBR.acid[5],.35)}}
 for(let i=0;i<2+(lv>>1);i++){const vx=acx-arx*.7+i*arx*.55;hbLn(P,vx,acy-ary*.55,vx+arx*.2,acy+ary*.2,M[6],.3)}
 hbCv(P,acx-arx*.92,acy+ary*.1,acx-arx-.8,acy+ary*.5,acx-arx-.6,acy+ary*.9,.5*sc,.15,M,{o:-.6});
 if(lv>=7){for(let i=0;i<(lv>=8?5:4);i++){const x=acx-arx*.62+i*arx*.36,y=acy-ary*.86-Math.sin((i+.5)/4*Math.PI)*.4;hbCp(P,x,y+.6,x-.4,y-1.1,.34,.06,HBR.bone,{o:.7});hbSet(P,Math.floor((x-.4)*P.q),Math.floor((y-1.15)*P.q),HBR.gold[5])}}
 // thorax: a smooth armoured dome with a lighter dorsal plate
 hbEl(P,tx,ty,trx,try_,PU,{o:.1,sp:1,tx:.7,by:[-.15],bk:-.3,sg:.2});
 if(lv<7)hbEl(P,tx-.2,ty-try_*.38,trx*.8,try_*.5,PU,{o:.9,sp:1,bx:[-.2,.35],bk:.35,cl:(x,y)=>y<ty-try_*.12});
 if(lv>=7){hbEl(P,tx,ty-try_*.35,trx*.95,try_*.62,HBR.bone,{bx:[-.35,.1,.5],bk:.4,o:.5,sp:1,cl:(x,y)=>y<ty+try_*.05})}
 // head: crest spines fan back, eyes, mandibles, crown
 const ns=Math.min(lv+1,6);for(let i=0;i<ns;i++){const bx=hx-.4-i*1.45*sc*.8,by=hy-hry*.75,l=1.6+(i%2?.4:1)+lv*.18,ang=-1.95-i*.16;
  hbCp(P,bx,by,bx+Math.cos(ang)*l,by+Math.sin(ang)*l,.36*sc,.05,i%2?HBR.bone:HBR.bone,{o:i%2?0:.8,sp:1})}
 hbEl(P,hx,hy,hrx,hry,HBR.pud,{o:.9,sp:1,bx:[-.35],bk:.25,ct:1.6});
 hbEl(P,hx+hrx*.3,hy-hry*.2,hrx*.55,hry*.5,HBR.pud,{o:.2,rim:0,ct:0});
 const mo=at?.8:br*.3;hbCv(P,hx+hrx*.6,hy+hry*.45,hx+hrx+1.2,hy+hry*.3,hx+hrx+.9,hy+hry+.9+mo,.36*sc,.08,HBR.bone,{o:.7});
 hbCv(P,hx+hrx*.4,hy+hry*.7,hx+hrx+.4,hy+hry+.6,hx+hrx-.1,hy+hry+1.3+mo*.6,.3*sc,.08,HBR.bone,{o:.2});
 if(at){hbEl(P,hx+hrx*.85,hy+hry*.75,.55*sc,.45*sc,HBR.acid,{o:2,rim:0});hbLt(hx+hrx,hy+hry,2.2,HBR.acid[5],.6)}
 hbEy(P,hx+hrx*.45,hy-hry*.12,.36+lv*.035,HBE.y);if(lv>=3)hbEy(P,hx+hrx*.05,hy-hry*.3,.25+lv*.02,HBE.y,2);
 if(lv>=6){const cy=hy-hry-.15,cx=hx-.2;hbCp(P,cx-1.8,cy+.5,cx+1.6,cy+.3,.35,.35,HBR.gold,{o:.5});
  for(let i=-2;i<=2;i++){const ht=i===0?1.7:Math.abs(i)===1?1.2:.8;hbCp(P,cx+i*.85,cy+.3,cx+i*.95,cy-ht,.3,.05,HBR.gold,{o:1,sp:1})}
  if(lv>=8){hbEl(P,cx,cy+.3,.42,.38,HBE.r[2]?[HBE.r[0],HBE.r[1],HBE.r[2],HBE.r[3],HBE.r[4],HBE.r[4]]:HBR.crim,{o:.5,rim:0});hbLt(cx,cy+.3,1.4,HBE.r[2],.5)}}
 hbLegs(P,LG,z,PU,{o:-.8},.9,.8,[.62*sc,.5*sc,.26*sc],HBR.bone[5])}
// membrane wing: from the shoulder s out to the tips (leading edge first); scalloped membrane between bony finger spars
function hbWing(P,sx,sy,tips,R,SR,o){const q=P.q,n=R.length-2;HBC=++HBN;let md=0;for(const t of tips)md=Math.max(md,Math.hypot(t[0]-sx,t[1]-sy));
 const pts=[[sx*q,sy*q]];for(let i=0;i<tips.length;i++){const t=tips[i];pts.push([t[0]*q,t[1]*q]);if(i<tips.length-1){const c=tips[i+1],mx=(t[0]+c[0])/2,my=(t[1]+c[1])/2;pts.push([(sx+(mx-sx)*.8)*q,(sy+(my-sy)*.8)*q])}}
 P.poly(pts,(x,y)=>{const d=Math.hypot(x/q-sx,y/q-sy)/md;let v=(1-d)*n*.55+o+1.2+(hpDith(x,y)-.5)*HBD+(hsh(x>>1,y>>1)>.94?.7:0);v=Math.round(v);return R[v<0?0:v>n?n:v]});
 // finger spars thin, the leading edge thick bone
 for(let i=tips.length-1;i>=0;i--){const t=tips[i];hbCv(P,sx,sy,(sx+t[0])/2,(sy+t[1])/2-(i?0:.25),t[0],t[1],i?.2:.36,.06,i?R:SR,{o:i?o+2.4:.4,ct:0},4)}
 hbGl(P,tips[0][0],tips[0][1],SR[7])}

// ---------- ROYAL BROOD: the queen's knight: one great violet shell banded with bone, a bone helm under a gold crown, a green
// eye, tusks, short heavy legs with gold claws ----------
function hbRoyal(P,fr){const z=hbPz(fr),b=hbBob(z)*1.3,y0=b,M=HBR.mag,PU=HBR.pur,BO=HBR.bone,at=z.atk?1:0;
 const LG=[[4.2,11.6,2.8,14.9,-.9,.5],[8.4,11.9,8.4,14.9,-.2,0],[12.2,11.6,13.6,14.9,.9,.5,1.2]];
 hbLegs(P,LG.map(l=>[l[0]+1,l[1]-.3,l[2]+1.2,l[3]-.2,l[4],l[5]+.5]),z,PU,{o:-2.6},.9,.85,[.85,.7,.42]);
 // belly, then the shell with three bone bands and spines on the ridge
 hbEl(P,8.0,11.2+y0,6.5,1.5,M,{o:-.5,bx:[-.6,-.3,0,.3,.6],tx:.5,sg:.25});
 hbEl(P,7.4,7.4+y0,7.0,4.8*(1+z.br*.02),PU,{bx:[-.42,.02,.46],bk:.42,o:.15,sp:1,tx:.8,pit:.3,cl:(x,y)=>y<11.3+y0,
  f:(v,nx,ny)=>{const l=nx-.42*ny*ny;for(const g of[-.42,.02,.46]){const d=(l-g)*7;if(d>.25&&d<.95)return v+(ny<.2?2.6:1.6)}return v}});
 for(const p of[[3.8,4.4,2.6,1.6],[7.4,2.9,6.9,.6],[11.0,3.6,11.3,1.5]])hbCv(P,p[0],p[1]+y0,p[0]-.6,(p[1]+p[3])/2+y0,p[2],p[3]+y0,.55,.06,BO,{o:.9,sp:1});
 // bone collar where the shell meets the head
 hbEl(P,13.1,8.0+y0,1.6,3.4,BO,{o:.2,sp:1,by:[-.3,.3],bk:0});
 // head: magenta jaw, bone helm, crown, tusks, eye
 const hx=15.6+at*.6,hy=6.0+y0-at*.3;hbEl(P,hx+.2,hy+2.2,2.1,1.6,M,{o:-.1});
 hbEl(P,hx,hy,2.75,2.15,BO,{o:.4,sp:1,bx:[.35],bk:.3});
 hbEl(P,hx+1.1,hy+.3,.85,.7,[[20,6,16],[20,6,16],[40,10,30]],{rim:0});hbEy(P,hx+1.15,hy+.3,.48,HBE.g);
 hbCv(P,hx+1.3,hy+1.6,hx+3.1,hy+1.2,hx+3.0,hy+3.0+at*.4,.46,.07,BO,{o:1,sp:1});hbCv(P,hx+.6,hy+2.4,hx+1.8,hy+3.1,hx+1.8,hy+3.8,.32,.07,BO,{o:.3});
 const cy=hy-1.95;hbCp(P,hx-1.9,cy+.45,hx+1.9,cy+.25,.42,.42,HBR.gold,{o:.4,sp:1});for(let i=-2;i<=2;i++){const ht=i%2?.95:1.55;hbCp(P,hx+i*.9,cy+.2,hx+i*1.02,cy-ht,.34,.05,HBR.gold,{o:1.1,sp:1})}
 hbLt(hx,cy-.6,1.8,HBR.gold[5],.3);
 hbLegs(P,LG,z,PU,{o:-1},.9,.85,[.9,.74,.45],HBR.gold[4])}

// ---------- the EMPRESS: crimson queen of the Dreadcrown: egg sac of light, armoured thorax, raised torso with scythe arms,
// membrane mantle, a tall bone-and-gold crown with a jewel. 0-3 idle (breathing), 4-5 walking. The jewel and the eyes stay where
// 07i_elite.js puts its glows (ELART.jw / ELART.ey). ----------
function hbEmpress(P,fr){const br=fr<4?Math.sin(fr*Math.PI/2):0,wk=fr>=4?fr-4:-1,O=1,C=HBR.crim,PL=HBR.plum,BO=HBR.bone,GO=HBR.gold;
 const wy=fr<4?(fr===1||fr===2?1:0):1;
 // mantle wings
 hbWing(P,O+35,O+15,[[O+10,O+3+wy],[O+16,O+1+wy],[O+22,O+wy]],PL,BO,.3);
 hbWing(P,O+37,O+14,[[O+18,O+5+wy],[O+22,O+2+wy],[O+29,O+.5+wy]],C,BO,1.2);
 // legs
 const L=[[12,29,8,39],[19,31,17,39],[27,31,28,39],[33,28,38,39]];
 const leg=(i,far)=>{const l=L[i],o=wk<0?0:((i+wk)%2?1.5:-1.5),kx=(l[0]+l[2])/2+(i<2?-2.5:2.5)+o*.5,ky=l[1]+3,lift=wk>=0&&(i+wk)%2?-.8:0;
  const f=far?1:0,hx2=O+l[0]+f,hy2=O+l[1],kx2=O+kx+f,ky2=O+ky+lift,fx2=O+l[2]+o+f*1.2,fy2=O+l[3]+lift*.5-.2;
  hbCp(P,hx2,hy2,kx2,ky2,1.05,.8,PL,{o:far?-2.2:-.1});hbEl(P,kx2,ky2,.95,.9,PL,{o:far?-1.6:.6,sp:!far,ct:.8});
  hbCv(P,kx2,ky2,(kx2+fx2)/2+(i<2?-.4:.4),(ky2+fy2)/2,fx2,fy2,.75,.22,PL,{o:far?-2.4:-.4});
  if(!far){const mx2=kx2*.45+fx2*.55,my2=ky2*.45+fy2*.55,sd=i<2?1:-1;hbCp(P,mx2,my2,mx2+sd*1.3,my2+.7,.32,.04,BO,{o:.3,ct:0});hbCv(P,fx2,fy2,fx2+.6,fy2-.2,fx2+1.3,fy2+.15,.36,.06,GO,{o:.8})}};
 for(let i=0;i<4;i++)leg(i,1);
 // the egg sac
 const ary=10.5+br*.6;hbEl(P,O+17,O+24,15.8,ary,C,{bx:[-.66,-.34,-.02,.3,.62],bk:.15,o:-1.4,sp:1,tx:.9,pit:.35});
 for(let i=0;i<5;i++){const ex=O+8+i*5,ey=O+27-Math.abs(i-2)*.6,on=(i+fr)%4===0;hbEl(P,ex+.5,ey+.5,1.5,1.1,C,{o:on?3.5:2,rim:0,ct:.6,sp:1});if(on)hbLt(ex+.5,ey+.5,2.6,C[6],.4)}
 for(let i=0;i<5;i++){const x=O+7+i*5,y=O+24-ary+1.5+Math.abs(i-2)*.6;hbCp(P,x,y,x-.5,y-3.2,.42,.06,BO,{o:.7});hbSet(P,Math.floor((x-.5)*P.q),Math.floor((y-3.3)*P.q),i%2?GO[5]:BO[7])}
 hbCv(P,O+2,O+26,O+.4,O+27,O+.6,O+28.5,.7,.2,C,{o:-.5});
 // thorax with bone plates
 hbEl(P,O+33,O+22,7.4,7.2,PL,{bx:[-.4,.1,.55],bk:.3,o:.4,sp:1,tx:.7});
 hbEl(P,O+33,O+19,6.6,3.6,BO,{bx:[-.5,-.1,.3,.7],bk:.4,o:.3,sp:1,cl:(x,y)=>y<O+20.2});
 // raised torso
 hbEl(P,O+39,O+15,5,7,C,{by:[-.5,-.05,.4],bk:.25,o:.3,sp:1,tx:.6});
 // scythe arms (the near one lifts on the breath)
 const ar=br*.8;hbCp(P,O+39.5,O+18,O+43.5,O+23,.9,.75,PL,{o:-.6});hbCv(P,O+43.5,O+23,O+48.5,O+26.2,O+50.2,O+23.4,.95,.06,BO,{o:.4,sp:1});
 hbCp(P,O+41.5,O+15,O+46.5,O+20-ar,1.05,.85,PL,{o:.3});hbEl(P,O+46.5,O+20-ar,.95,.9,PL,{o:.8,sp:1,ct:.8});hbCp(P,O+46.5,O+20-ar,O+50.5,O+18.5-ar,.85,.7,PL,{o:0});
 hbCv(P,O+50.5,O+18.5-ar,O+55.4,O+18.4-ar,O+54.6,O+11.6-ar,1.15,.06,BO,{o:.9,sp:1});hbCv(P,O+51.6,O+18.0-ar,O+54,O+17.4-ar,O+54.2,O+13.6-ar,.3,.05,BO,{o:2.2,ct:0});hbGl(P,O+54.5,O+12.6-ar,BO[7]);
 // head, eyes, jaw
 const hx=O+45,hy=O+10;hbEl(P,hx,hy,5.6,4.6,C,{o:.5,sp:1,bx:[.35],bk:.3});
 hbCp(P,hx-1,hy+2.6,hx+5,hy+2.6,.45,.45,BO,{o:.2,ct:.6});
 hbCv(P,hx+3.6,hy+3.2,hx+7.6,hy+3.6,hx+8.2,hy+6.4,.6,.08,BO,{o:.8});hbCv(P,hx+3,hy+4,hx+5.2,hy+5.4,hx+5.6,hy+7.3,.5,.08,BO,{o:.3});
 const E=ELART.ey||[48,10];hbEy(P,O+E[0]+.5,O+E[1]+.5,.75,HBE.r);hbEy(P,O+E[0]-2.6,O+E[1]-.4,.55,HBE.r,2);
 // crown: tall bone spikes tipped with gold, a gold band and the jewel
 const cs=[[-4,4,1],[-2,7,1],[0,9,0],[2,8,0],[4,6,-1],[6,3,-1]];for(const c of cs){const bx=hx+c[0],by=hy-4;hbCp(P,bx,by,bx-c[2],by-c[1],.55,.12,BO,{o:c[1]>6?1:.4});hbEl(P,bx-c[2],by-c[1]-.2,.5,.6,GO,{o:1,sp:1,rim:0})}
 hbCp(P,hx-4.4,hy-3.6,hx+6.4,hy-3.6,.75,.75,GO,{o:.3,sp:1});for(let x=-4;x<=6;x+=2)hbGl(P,hx+x,hy-4,GO[7]);
 const J=ELART.jw||[47,5];hbEl(P,O+J[0]-.2,O+J[1]+.3,1,1.1,HBE.r.concat([HBE.r[4],HBE.r[4]]),{o:fr%2?1.5:.8,rim:0,sp:1});hbLt(O+J[0],O+J[1]+.5,2.6,HBE.p[2],.45);
 for(let i=0;i<4;i++)leg(i,0)}

// ---------- EGG: a leathery bone egg with a four-lobed lid, veins, and an embryo glowing through it (4-step pulse) ----------
const HBEGG=[0,1,.5,.5];
function hbEgg(P,fr){const g=HBEGG[fr&3],sq=fr===1?.06:0,q=P.q,BO=HBR.bone;
 hbEl(P,3.5,6.55,2.9,.75,HBR.vio,{o:.5,rim:0,ct:0,cl:(x,y)=>y>6.2});
 hbEl(P,3.5,4.05+sq,2.55+sq,2.85-sq,BO,{o:.2,sp:1,tx:.7,by:[.45],bk:-.25,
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
 hbEl(P,4,4.2,2.75,3.2,SK,{o:.1,sp:1,by:[-.45,0,.45],bk:.3,sg:.4,f:(v,nx,ny)=>v+Math.max(0,1-Math.hypot(nx*1.2,ny+.1-st*.25))*1.2*st});
 // binding strands spiral round the pod
 for(let i=0;i<4;i++){const y=1.6+i*1.55;hbCv(P,1.4,y+.6,4,y-.4+(i%2)*.4,6.6,y+.9,.18,.18,HBR.pur,{o:-.4,ct:0})}
 hbCp(P,4,1.0,4,.35,.3,.12,HBR.pur,{o:-.3});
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

// ---------- SKYREAVER: a fast violet wasp-wyrm; membrane wings flap through 4 frames (up, level, down, level) ----------
const HBRV=[[[4.2,.6],[1.0,2.0],[1.4,5.0],[5.4,5.8]],[[1.2,3.6],[.8,5.6],[2.4,7.2],[6.0,7.2]],[[4.4,12.2],[1.0,11.2],[1.2,8.8],[5.2,8.2]],[[1.2,3.6],[.8,5.6],[2.4,7.2],[6.0,7.2]]];
function hbReaver(P,fr){const W=HBRV[fr&3],M=HBR.mag,PU=HBR.pur,y0=fr===0?.25:fr===2?-.25:0;
 // far wing (behind, darker)
 hbWing(P,10.2,6.4+y0,W.map(t=>[t[0]+2.4,t[1]+(t[1]<6?.6:-.2)+y0]),HBR.pud,HBR.bone,-.6);
 // legs dangling
 hbCv(P,9.2,8.4+y0,8.6,9.3+y0,8.0,10.2+y0,.26,.1,M,{o:-1.5});hbCv(P,11.4,8.4+y0,11.6,9.3+y0,11.0,10.3+y0,.26,.1,M,{o:-1.2});
 // tail: segments tapering to a red stinger
 const tp=[];for(let i=0;i<7;i++){const t=i/6;tp.push([10.2-t*8,7.6+Math.sin(t*3+fr*1.57)*.35*t+y0])}
 for(let i=6;i>=0;i--){const t=i/6;hbEl(P,tp[i][0],tp[i][1],1.0-t*.45,.9-t*.4,i%2?M:PU,{o:i%2?-.5:-.1,sp:1,ct:.7})}
 hbCv(P,tp[6][0],tp[6][1],tp[6][0]-1,tp[6][1]+.2,tp[6][0]-1.2,tp[6][1]+1,.36,.05,HBR.crim,{o:2});
 // thorax, head, crest, fangs
 hbEl(P,10.8,7.0+y0,2.8,1.55,PU,{bx:[-.2,.35],bk:.3,o:.3,sp:1});
 hbEl(P,14.7,7.0+y0,1.7,1.25,PU,{o:.4,sp:1});hbCp(P,14.2,6.0+y0,15.8,4.9+y0,.45,.06,HBR.bone,{o:.8});
 hbEy(P,15.45,6.75+y0,.42,HBE.g);
 hbCv(P,15.8,7.6+y0,17.2,7.4+y0,17.6,8.2+y0,.26,.05,HBR.bone,{o:.8});hbCv(P,15.6,7.9+y0,16.6,8.4+y0,16.7,8.9+y0,.22,.05,HBR.bone,{o:.3});
 // near wing
 hbWing(P,9.6,6.6+y0,W.map(t=>[t[0],t[1]+y0]),M,HBR.bone,.4)}

// ---------- VOID LANCER: a floating siege beast with a glowing core, a bone lance, back wings and dangling tentacles ----------
function hbLancer(P,fr,ch){const up=(fr&3)===0?1:(fr&3)===1?-1:0,PU=HBR.pur,M=HBR.mag,y0=up*.2;
 const wing=(far)=>{const s=far?[6.4,5.4]:[5.6,5.6],tips=up>0?[[2.0,1.2],[3.6,.6],[5.4,1.6]]:up<0?[[2.2,11.2],[3.8,11.8],[5.6,10.4]]:[[1.0,4.6],[1.8,3.2],[3.6,2.6]];
  hbWing(P,s[0],s[1]+y0,tips.map(t=>[t[0]+(far?1.4:0),t[1]+(far?(up<0?-.5:.5):0)+y0]),far?HBR.pud:HBR.vio,HBR.bone,far?-.4:.8)};
 wing(1);
 // tentacles
 for(let i=0;i<3;i++){const x=2.8+i*2.2,sw=Math.sin(fr*1.6+i)*.5;hbCv(P,x,9+y0,x-.4+sw,10.3+y0,x-.2+sw*1.4,11.8+y0,.36,.12,M,{o:-.4});hbSet(P,Math.floor((x-.2+sw*1.4)*P.q),Math.floor((11.8+y0)*P.q),HBR.mag[6])}
 // body
 hbEl(P,6.0,7.1+y0,5.1,2.65,PU,{bx:[.2,.55],by:[.45],bk:.3,o:.2,sp:1,tx:.7});
 // the core: a glowing iris in a ring of bone
 const cx=4.8,cy=7.1+y0;hbEl(P,cx,cy,2.2,2.05,HBR.bone,{o:0,sp:1});
 hbEl(P,cx,cy,1.65,1.55,HBR.acid,{o:ch?3:1.4,rim:0,f:(v,nx,ny)=>v+(1-Math.hypot(nx,ny))*2.2});
 hbEl(P,cx+.2,cy,.55,.85,ch?[[255,255,255],[255,255,255],[255,255,255]]:[[10,40,16],[10,40,16],[10,40,16]],{rim:0,ct:0});
 hbGl(P,cx-.6,cy-.7,[255,255,255]);hbLt(cx,cy,ch?4.6:3,HBR.acid[ch?6:5],ch?.75:.45);
 // neck, head, crest, eye, lance
 hbCp(P,9.5,6.6+y0,12.4,6.4+y0,1.3,1.0,PU,{o:0});
 hbEl(P,13.5,6.6+y0,1.75,1.45,PU,{o:.4,sp:1});hbCp(P,13.2,5.6+y0,14.6,4.7+y0,.45,.06,HBR.mag,{o:2});
 hbEy(P,14.1,6.3+y0,.38,HBE.g);
 const LR=ch?HBR.acid:HBR.bone;hbCp(P,14.6,7.0+y0,19.3,7.1+y0,.72,.08,LR,{o:ch?2.2:.6,sp:1});hbCp(P,15.6,7.9+y0,16.4,7.6+y0,.3,.1,HBR.bone,{o:0});
 if(ch){hbLt(19,7.1+y0,2.4,[255,255,255],.7);hbLt(17,7.1+y0,3,HBR.acid[6],.4)}
 wing(0)}

// ---------- ULTRA BROOD: the great winged brood: tail, gold-clawed legs, a spined back, a glowing core, horned head ----------
const HBUW=[{f:[[9,1],[4,2],[1,6],[5,11]],n:[[13,0],[8,1],[4,4],[5,9],[11,12]]},{f:[[5,6],[0,9],[1,13],[7,14]],n:[[10,5],[4,7],[2,11],[5,14],[11,14]]},
 {f:[[10,17],[5,22],[8,26],[13,19]],n:[[14,16],[11,22],[14,27],[18,25],[20,17]]},{f:[[5,6],[0,9],[1,13],[7,14]],n:[[10,5],[4,7],[2,11],[5,14],[11,14]]}];
function hbUltra(P,fr){const O=1,W=HBUW[fr&3],PU=HBR.pur,M=HBR.mag,BO=HBR.bone,y0=(fr&3)===0?.3:(fr&3)===2?-.3:0;
 hbWing(P,O+15,O+11+y0,W.f.map(t=>[O+t[0],O+t[1]+y0]),HBR.pud,BO,-.4);
 // tail
 for(let i=8;i>=0;i--){const x=O+11-i*1.1,y=O+15.5+i*.6+Math.sin(i*.9+fr*1.6)*.5+y0;hbEl(P,x,y,1.95-i*.15,1.45-i*.1,i%2?PU:HBR.pud,{o:.2,sp:1,ct:.7})}
 hbCv(P,O+2,O+20.5+y0,O+.6,O+21+y0,O+.4,O+22.4+y0,.5,.06,BO,{o:.8});
 // legs with gold claws
 for(const lx of[15,21]){const o=(fr&3)===1?1:0;hbCp(P,O+lx,O+17+y0,O+lx-1+o,O+21+y0,.75,.55,PU,{o:-.8});hbCp(P,O+lx-1+o,O+21+y0,O+lx+1.4+o,O+22.4+y0,.5,.2,PU,{o:-1});hbCp(P,O+lx+1.4+o,O+22.4+y0,O+lx+2.4+o,O+22.6+y0,.3,.06,HBR.gold,{o:.8})}
 // body, belly bands, back spines
 hbEl(P,O+17.5,O+14.8+y0,7.8,4.6,PU,{bx:[-.5,-.15,.2,.52],bk:.35,o:.2,sp:1,tx:.8,pit:.3});
 hbEl(P,O+17.2,O+17.6+y0,6.6,1.4,M,{bx:[-.6,-.3,0,.3,.6],o:-.3,cl:(x,y)=>y>O+16.6+y0});
 for(const sp of[[12,11],[15,10],[18,10],[21,10]])hbCp(P,O+sp[0]+.5,O+sp[1]+.8+y0,O+sp[0]-.4,O+sp[1]-1.6+y0,.55,.06,BO,{o:.8,sp:1});
 // the core
 hbEl(P,O+20,O+15.4+y0,2.3,1.9,BO,{o:0,ct:.8});hbEl(P,O+20,O+15.4+y0,1.7,1.4,HBR.acid,{o:1.6,rim:0,f:(v,nx,ny)=>v+(1-Math.hypot(nx,ny))*2});hbGl(P,O+19.3,O+14.6+y0,[255,255,255]);hbLt(O+20,O+15.4+y0,3.6,HBR.acid[5],.5);
 // neck, head, jaw, horns, eyes, teeth
 hbEl(P,O+24,O+12.4+y0,2.7,2.5,PU,{o:.2,bx:[0],bk:.3});
 hbEl(P,O+28.6,O+11.6+y0,3.7,2.9,PU,{o:.35,sp:1});
 hbEl(P,O+29,O+10.4+y0,3.2,1.6,BO,{o:.5,sp:1,bx:[-.3,.3],bk:.3});
 const hn=[[26,9,24,5],[27,8,26,4],[29,8,29,4],[31,9,32,5]];for(const n of hn){hbCp(P,O+n[0],O+n[1]+y0,O+n[2],O+n[3]+y0,.5,.08,BO,{o:.7});hbSet(P,Math.floor((O+n[2])*P.q),Math.floor((O+n[3]+y0)*P.q),HBR.gold[5])}
 hbEy(P,O+30.5,O+11.6+y0,.6,HBE.g);hbEy(P,O+28.6,O+11.3+y0,.42,HBE.g,2);
 hbCv(P,O+30,O+13+y0,O+32,O+12.4+y0,O+34,O+12.3+y0,.42,.1,BO,{o:.9});for(let i=0;i<3;i++)hbCp(P,O+31+i,O+13.6+y0,O+31.3+i,O+14.6+y0,.24,.06,BO,{o:.6});
 hbWing(P,O+17,O+11+y0,W.n.map(t=>[O+t[0],O+t[1]+y0]),M,BO,.6)}

// ---------- ULTRA COCOON: a great banded pod on a creep root mat, a seam of acid light, bone spikes on top ----------
function hbUCocoon(P,fr){const O=1,cx=O+9.5,M=HBR.skin,g=fr?1:0;
 hbEl(P,cx,O+19.4,9,2.6,HBR.vio,{o:.3,tx:1,ct:0,rim:0});
 for(const t of[[1,20,4,16],[18,20,15,16],[4,21,6,18],[15,21,13,18]])hbCv(P,O+t[0],O+t[1],O+(t[0]+t[2])/2,O+(t[1]+t[3])/2+.6,O+t[2],O+t[3],.5,.3,HBR.vio,{o:.6});
 hbEl(P,cx,O+11,7.5,9.4,M,{by:[-.62,-.3,0,.3,.6],bk:-.35,sg:.5,o:0,sp:1,tx:.7});
 HBC=++HBN;const q=P.q;for(let y=Math.floor((O+3.4)*q);y<(O+18.4)*q;y++){const yy=y/q-O,w=.42+.18*Math.sin(yy*1.3+fr*2);for(let x=Math.floor((cx-w)*q);x<=(cx+w)*q;x++){const d=Math.abs(x/q-cx)/w;if(d>1)continue;
  const v=Math.round(3+(1-d)*3+g*.6+(hpDith(x,y)-.5)*HBD);hbSet(P,x,y,HBR.acid[Math.min(7,v)])}}
 hbLt(cx,O+11,6,HBR.acid[5],.22+g*.15);
 for(const k of[-4,0,4]){hbCp(P,cx+k*.5,O+3.2,cx+k,O+(k?1:0)-.2,.55,.07,HBR.bone,{o:.8,sp:1})}}
