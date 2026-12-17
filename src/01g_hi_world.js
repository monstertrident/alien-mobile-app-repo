// ===================== 01g_hi_world: HI-BIT WORLD (ground, creep, effects at the screen's own resolution) =====================
// The planet is painted per pixel at HW.Q canvas pixels per world pixel (3: the default zoom on most phones), so the ground
// matches the hi-bit sprites (01c_hi.js) instead of being a 1x map scaled up. Zoomed in further, tiles of TS world pixels are
// painted at the zoom's own scale (up to HWQX) in spare time and drawn over it (the base map fills in meanwhile).
//
// GROUND (hwGround): per pixel, a tone from the large map noise (NOISE), a light term from its slope (light from the upper
// left), a fine relief lattice and grain, ordered dithering through an 18-tone ramp of the planet look (TLOOK.g), plus
// a second ramp in patches (moss, snow, ash drifts, damp sand) and per-look texture (sand ripples, caustics, frost).
// STAMPS (hwStamps): details placed once per map from its seed, painted into any region they touch (so the base map and the
// zoom tiles agree): pebbles with cast shadows, cracks, grass tufts, lichen, leaf litter, shells, kelp, lava seams, frost,
// bone bits, crystal chips; and the map features: craters, skeletons, acid pools, crystal clusters.
// CREEP (hwCreep): the rootmat membrane: a raised lip and a dark groove at the edge, a wet stain beyond it, embossed veins,
// fine capillaries, glossy pores and wet glints; the Empress creep (07i) uses her own palettes. The HD creep canvas (HDC)
// keeps a full-size buffer; a change repaints only the world pixels whose look can change (the edge ring), visible ones
// first, a few ms per frame.
// Memory (big map, 544x848): base ground 16.6 MB + base creep 16.6 MB (+16.6 MB buffer), zoom tiles <= HWTB bytes.
const HWQX=6,HWTS=32,HWTB=20e6,HWNT=18;
const HW={seed:-1,look:'',LM:null,FL:null,FLL:null,fw:0,fh:0,GR:null,AR:null,st:[],sb:[],tok:0,cb:null,cs:null,cbuf:null,cd:[],cdT:0,
 tl:new Map(),tb:0,tq:0,tms:0,dyn:[],crN:0,P:null,CP:null,CE:null};
const HWB=new Float32Array([0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16));
function hwHash(x,y){let h=(x*374761393+y*668265263)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296}
function hwRGB(c){return typeof c==='string'?hex2rgb(c):c}
function hwMix(a,b,t){return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]}
// an n-tone ramp through the colours cols (dark..light), flat rgb (Uint8Array n*3); ends pushed darker / lighter, hue-shifted
function hwRamp(cols,n,dk,lt){const C=cols.map(hwRGB),R=new Uint8Array(n*3),m=C.length-1;
 for(let i=0;i<n;i++){let c;const t=(i-1)/(n-3)*m;if(i===0)c=hwMix(hwMix(C[0],[0,0,0],dk||.3),[20,8,40],.12);else if(i===n-1)c=hwMix(C[m],[255,246,222],lt||.16);
  else{const a=clamp(Math.floor(t),0,m),b=Math.min(m,a+1);c=hwMix(C[a],C[b],t-a)}R[i*3]=c[0];R[i*3+1]=c[1];R[i*3+2]=c[2]}return R}
// is the hi-bit world on (world layer, 2+ canvas pixels per world pixel, art options on)
function hwOn(){return OPT.hd!==0&&OPT.hib!==0&&ZM.k>=1.75}

// ---- per-look recipe: ground light/fine/grain gains, the patch ramp and its mask, texture mode, stamps per 10k px^2 ----
const HWL={
 rock:{lg:13,fg:2.2,gg:.7,alt:['#1a0f22','#24152f','#2e1c3a','#3a2448','#4a2e58'],am:.64,ax:'lichen',
  s:{peb:14,crk:2.2,dot:7,chip:2.4}},
 jungle:{lg:12,fg:2.4,gg:.8,alt:['#0a1a10','#10261a','#163322','#1d422b','#27553a','#34704a'],am:.5,ax:'moss',
  s:{peb:5,crk:.4,tuft:42,leaf:14,dot:6,root:1.6}},
 ice:{lg:15,fg:1.4,gg:.45,alt:['#2a3550','#3c4a68','#56688a','#7a8eae','#a8bcd8','#d6e6f6'],am:.6,ax:'snow',
  s:{peb:5,crk:3.2,frost:9,dot:3}},
 desert:{lg:12,fg:1.8,gg:.6,alt:['#2a1c14','#38261a','#463022','#563c2a','#684a34'],am:.62,ax:'sand',
  s:{peb:10,crk:1.4,bone:1.2,dot:3,scrub:2}},
 ash:{lg:12,fg:2,gg:.7,alt:['#1e1a1c','#2a2526','#363031','#443c3c','#544a48'],am:.6,ax:'drift',
  s:{peb:9,crk:1,lava:1.5,obs:3,dot:4}},
 ocean:{lg:12,fg:2,gg:.6,alt:['#10202a','#162a36','#1e3644','#284556','#345668'],am:.58,ax:'damp',
  s:{peb:6,crk:.4,shell:7,kelp:3.4,dot:5,pud:.9}}};
function hwLook(){return HWL[(MAP&&MAP.look)||'rock']||HWL.rock}

// ---- per map: light map, fine lattice, ramps, stamps (called by renderTerrain once NOISE exists) ----
function hwPrep(){const L=terL(),H=hwLook(),n=WW*WH,N=NOISE;HW.seed=MAP.seed;HW.look=MAP.look||'rock';HW.dyn.length=0;HW.crN=0;hwTileClear();
 const LM=HW.LM&&HW.LM.length===n?HW.LM:(HW.LM=new Float32Array(n));
 for(let y=0;y<WH;y++)for(let x=0;x<WW;x++){const a=N[Math.max(0,y-1)*WW+Math.max(0,x-1)],b=N[Math.min(WH-1,y+1)*WW+Math.min(WW-1,x+1)];LM[y*WW+x]=a-b}
 const R=mulberry32((MAP.seed^0x6a09e667)>>>0),fw=Math.ceil(WW/1.5)+3,fh=Math.ceil(WH/1.5)+3,FL=new Float32Array(fw*fh),FLL=new Float32Array(fw*fh);
 for(let i=0;i<FL.length;i++)FL[i]=R();for(let y=0;y<fh;y++)for(let x=0;x<fw;x++)FLL[y*fw+x]=FL[y*fw+x]-FL[Math.min(fh-1,y+1)*fw+Math.min(fw-1,x+1)];
 HW.FL=FL;HW.FLL=FLL;HW.fw=fw;HW.fh=fh;
 HW.GR=hwRamp(L.g,HWNT,.3,.14);HW.AR=hwRamp(H.alt,HWNT,.3,.14);
 HW.cb=new Float32Array(n).fill(-99);HW.cs=new Uint8Array(n);HW.cbuf=null;HW.cd.length=0;
 hwStamps();hwCreepPal()}

// ---- stamps ----
// a stamp: {t:type, x,y (world), x0,y0,x1,y1 (world bbox), l:layer, v:seed, ...}; painted by HWP[t](RB,s)
function hwStamps(){const S=HW.st;S.length=0;const H=hwLook(),L=terL(),R=mulberry32((MAP.seed^0x2545f491)>>>0),A=WW*WH/1e4,lk=HW.look;
 const add=(s,r)=>{s.x0=s.x-r;s.y0=s.y-r;s.x1=s.x+r;s.y1=s.y+r*1.2;s.v=(R()*1e9)|0;S.push(s);return s};
 const free=(x,y,r)=>{for(const p of MAP.pools){const nx=(x-p.x)/(p.rx+r+1),ny=(y-p.y)/(p.ry+r+1);if(nx*nx+ny*ny<1.15)return false}return true};
 const rp=()=>[6+R()*(WW-12),6+R()*(WH-12)],cnt=k=>Math.round((H.s[k]||0)*A);
 // the map's features first (layers: 0 crater, 1 flat detail, 2 raised detail, 3 skeleton, 4 pool, 5 crystal)
 for(const c of MAP.craters)add({t:'crater',x:c.x,y:c.y,r:c.r,l:0},c.r*1.9);
 for(let i=0,n=cnt('crk');i<n;i++){const[x,y]=rp();if(!free(x,y,4))continue;const pts=[x,y];let a=R()*TAU,px=x,py=y;const len=3+(R()*7|0);
  for(let k=0;k<len;k++){a+=(R()-.5)*1.3;const st=1.2+R()*1.6;px+=Math.cos(a)*st;py+=Math.sin(a)*st*.75;pts.push(px,py);if(R()<.25&&k>1){const b=a+(R()<.5?1:-1)*(.8+R()*.6);pts.push(NaN,NaN,px,py,px+Math.cos(b)*2.5,py+Math.sin(b)*1.8)}}
  add({t:'crack',x:x,y:y,p:pts,l:1,w:R()<.3?2:1},14)}
 for(let i=0,n=cnt('lava');i<n;i++){const[x,y]=rp();if(!free(x,y,6))continue;const pts=[x,y];let a=R()*TAU,px=x,py=y;const len=4+(R()*7|0);
  for(let k=0;k<len;k++){a+=(R()-.5)*1.1;const st=1.4+R()*1.6;px+=Math.cos(a)*st;py+=Math.sin(a)*st*.75;pts.push(px,py)}add({t:'lava',x:x,y:y,p:pts,l:1},17)}
 for(let i=0,n=cnt('root');i<n;i++){const[x,y]=rp();if(!free(x,y,5))continue;const pts=[x,y];let a=R()*TAU,px=x,py=y;const len=4+(R()*5|0);
  for(let k=0;k<len;k++){a+=(R()-.5)*.9;px+=Math.cos(a)*1.8;py+=Math.sin(a)*1.3;pts.push(px,py)}add({t:'root',x:x,y:y,p:pts,l:1},12)}
 for(let i=0,n=cnt('kelp');i<n;i++){const[x,y]=rp();if(!free(x,y,4))continue;add({t:'kelp',x:x,y:y,a:R()*TAU,n:2+(R()*3|0),len:3+R()*4,l:1},7)}
 for(let i=0,n=cnt('pud');i<n;i++){const[x,y]=rp();if(!free(x,y,6))continue;add({t:'pud',x:x,y:y,rx:2.5+R()*3,ry:1.4+R()*1.5,l:1},7)}
 for(let i=0,n=cnt('dot');i<n;i++){const[x,y]=rp();if(!free(x,y,3))continue;add({t:'dot',x:x,y:y,r:1.5+R()*2.5,n:4+(R()*8|0),l:1},5)}
 for(let i=0,n=cnt('frost');i<n;i++){const[x,y]=rp();if(!free(x,y,3))continue;add({t:'frost',x:x,y:y,r:.8+R()*1.4,l:1},3)}
 for(let i=0,n=cnt('leaf');i<n;i++){const[x,y]=rp();if(!free(x,y,2))continue;add({t:'leaf',x:x,y:y,a:R()*Math.PI,s:.7+R()*.6,l:1},3)}
 for(let i=0,n=cnt('peb');i<n;i++){const[x,y]=rp();if(!free(x,y,2))continue;const big=R()<.15,r=big?1.1+R()*1.3:.45+R()*.7;
  add({t:'peb',x:x,y:y,rx:r*(1+R()*.4),ry:r*(.7+R()*.25),l:2},r*2+1);
  if(R()<.5)for(let k=0;k<1+(R()*3|0);k++){const a=R()*TAU,d=r+.8+R()*2,rr2=.3+R()*.45;add({t:'peb',x:x+Math.cos(a)*d,y:y+Math.sin(a)*d*.7,rx:rr2*1.2,ry:rr2*.8,l:2},rr2*2+1)}}
 for(let i=0,n=cnt('chip');i<n;i++){const[x,y]=rp();if(!free(x,y,2))continue;add({t:'chip',x:x,y:y,h:1.4+R()*1.6,c:R()<.5?1:0,l:2},4)}
 for(let i=0,n=cnt('obs');i<n;i++){const[x,y]=rp();if(!free(x,y,2))continue;add({t:'chip',x:x,y:y,h:1+R()*1.4,c:2,l:2},4)}
 for(let i=0,n=cnt('shell');i<n;i++){const[x,y]=rp();if(!free(x,y,2))continue;add({t:'shell',x:x,y:y,r:.7+R()*.7,c:R()<.5?1:0,a:(R()-.5)*1.4,l:2},3)}
 for(let i=0,n=cnt('bone');i<n;i++){const[x,y]=rp();if(!free(x,y,3))continue;add({t:'bbit',x:x,y:y,a:R()*Math.PI,len:1.6+R()*2,l:2},5)}
 for(let i=0,n=cnt('scrub');i<n;i++){const[x,y]=rp();if(!free(x,y,3))continue;add({t:'tuft',x:x,y:y,n:4+(R()*4|0),h:1.6+R()*1.4,c:2,l:2},6)}
 for(let i=0,n=cnt('tuft');i<n;i++){const[x,y]=rp();if(!free(x,y,3))continue;add({t:'tuft',x:x,y:y,n:3+(R()*5|0),h:1.4+R()*2.2,c:R()<.15?1:0,l:2},6);
  if(R()<.4){const a=R()*TAU;add({t:'tuft',x:x+Math.cos(a)*2.5,y:y+Math.sin(a)*1.6,n:2+(R()*3|0),h:1+R()*1.4,c:0,l:2},5)}}
 for(const b of MAP.bones)add({t:'skel',x:b.x,y:b.y,s:b.s,l:3},22);
 for(const p of MAP.pools)add({t:'pool',x:p.x,y:p.y,rx:p.rx,ry:p.ry,l:4},Math.max(p.rx,p.ry)*1.4+3);
 for(const c of MAP.cry)add({t:'cry',x:c.x,y:c.y,h:c.h,c:c.c,n:c.n,l:5},Math.max(8,c.h*1.6+4));
 S.sort((a,b)=>a.l-b.l||a.y-b.y);hwBucket()}
function hwBucket(){const S=HW.st,nb=Math.ceil(WH/16)+1,B=[];for(let i=0;i<nb;i++)B.push([]);
 for(let i=0;i<S.length;i++){const s=S[i],a=clamp(Math.floor(s.y0/16),0,nb-1),b=clamp(Math.floor(s.y1/16),0,nb-1);for(let k=a;k<=b;k++)B[k].push(i)}
 for(const s of HW.dyn){const a=clamp(Math.floor(s.y0/16),0,nb-1),b=clamp(Math.floor(s.y1/16),0,nb-1);for(let k=a;k<=b;k++)B[k].push(-1-HW.dyn.indexOf(s))}
 for(const b of B)b.sort((i,j)=>{const A=i<0?HW.dyn[-1-i]:HW.st[i],C=j<0?HW.dyn[-1-j]:HW.st[j];return A.l-C.l||(i<0)-(j<0)||A.y-C.y});HW.sb=B}

// ---- region buffers: RB = {D (rgba), w, h (hi pixels), gx0, gy0 (global hi pixel of the top-left), q} ----
function hwRB(D,w,h,gx0,gy0,q){return{D:D,w:w,h:h,gx0:gx0,gy0:gy0,q:q}}
// paint the ground (base + stamps) into RB
function hwGround(RB){hwGroundBase(RB);hwStampsIn(RB)}
function hwGroundBase(RB){const q=RB.q,w=RB.w,h=RB.h,D=RB.D,gx0=RB.gx0,gy0=RB.gy0,H=hwLook(),N=NOISE,LM=HW.LM,FL=HW.FL,FLL=HW.FLL,fw=HW.fw,fh=HW.fh,GR=HW.GR,AR=HW.AR,
 lg=H.lg,fg=H.fg,gg=H.gg/(q>1?1:1.6),am=H.am,ax=H.ax,mode=ax==='sand'?1:ax==='damp'?2:ax==='snow'?3:ax==='drift'?4:ax==='moss'?5:0,NT=HWNT-1,iq=1/q;
 for(let py=0;py<h;py++){const gy=gy0+py,wy=(gy+.5)*iq,fy=Math.min(Math.max(wy-.5,0),WH-1.001),iy=fy|0,ty=fy-iy,r0=iy*WW,r1=Math.min(iy+1,WH-1)*WW,
  ly=wy/1.5,ily=ly|0,tly=ly-ily,sly=tly*tly*(3-2*tly),l0=ily*fw,l1=l0+fw,by=(gy&3)*4;let o=py*w*4;
  for(let px=0;px<w;px++,o+=4){const gx=gx0+px,wx=(gx+.5)*iq,fx=Math.min(Math.max(wx-.5,0),WW-1.001),ix=fx|0,tx=fx-ix,i1=ix<WW-1?1:0,
   a=r0+ix,b=r1+ix,n=(N[a]+(N[a+i1]-N[a])*tx)*(1-ty)+(N[b]+(N[b+i1]-N[b])*tx)*ty,l=(LM[a]+(LM[a+i1]-LM[a])*tx)*(1-ty)+(LM[b]+(LM[b+i1]-LM[b])*tx)*ty,
   lx=wx/1.5,ilx=lx|0,tlx=lx-ilx,slx=tlx*tlx*(3-2*tlx),c0=l0+ilx,c1=l1+ilx,
   fr=(FL[c0]+(FL[c0+1]-FL[c0])*slx)*(1-sly)+(FL[c1]+(FL[c1+1]-FL[c1])*slx)*sly,fl=(FLL[c0]+(FLL[c0+1]-FLL[c0])*tlx)*(1-tly)+(FLL[c1]+(FLL[c1+1]-FLL[c1])*tlx)*tly;
   let hh=(gx*374761393+gy*668265263)|0;hh=Math.imul(hh^(hh>>>13),1274126177);const g=((hh^(hh>>>16))>>>0)/4294967296-.5;
   // a finer octave (0.6 px) of the same lattice, offset: breaks up the patch edges and adds grit at the zoomed scales
   const mx=wx*2.5+7.3,my=wy*2.5+3.1,imx=(mx|0)%(fw-2),imy=(my|0)%(fh-2),tmx=mx-(mx|0),tmy=my-(my|0),m0=imy*fw+imx,m1=m0+fw,
    f2=(FL[m0]+(FL[m0+1]-FL[m0])*tmx)*(1-tmy)+(FL[m1]+(FL[m1+1]-FL[m1])*tmx)*tmy-.5;
   let v=.6+(n-.18)*18.6+l*lg+fl*fg+g*gg+(fr-.5)*1.1+f2*(q>3?.9:.5),alt=n+(fr-.5)*.16+f2*.07-am;
   if(mode===1){const r=Math.sin((wx*.62+wy*.86)*1.55+n*14+fr*.8);if(r>.8)v+=2.2;else if(r>.55)v+=.9;else if(r<-.7)v-=1.1}
   else if(mode===2){const c=Math.sin(wx*.8+Math.sin(wy*.55+n*6)*2.2)+Math.sin(wy*1.05+Math.sin(wx*.5)*2);if(c>-.06&&c<.06)v+=2;if(alt>0)v+=Math.sin((wx*.3+wy)*1.3+n*10)>.85?1.6:0}
   else if(mode===3){if(alt>0)v+=1.2*(1-Math.abs(Math.sin(wx*.18+wy*.5+n*8)))}
   v+=HWB[by+(gx&3)]-.5;let k=v<0?0:v>NT?NT:v|0;let R=GR;
   if(alt>0&&alt*9+HWB[by+(gx&3)]>.55){R=AR;if(mode===5&&g>.35)k=Math.min(NT,k+2)}
   k*=3;D[o]=R[k];D[o+1]=R[k+1];D[o+2]=R[k+2];D[o+3]=255;
   if(mode===3&&g>.497&&n>.4){D[o]=236;D[o+1]=248;D[o+2]=255}}}}
// every stamp that touches RB (base map bands and zoom tiles share them)
function hwStampsIn(RB){const q=RB.q,x0=RB.gx0/q,y0=RB.gy0/q,x1=(RB.gx0+RB.w)/q,y1=(RB.gy0+RB.h)/q,B=HW.sb,tok=++HW.tok;if(!B.length)return;
 const a=clamp(Math.floor(y0/16),0,B.length-1),b=clamp(Math.floor(y1/16),0,B.length-1),L=[];
 for(let k=a;k<=b;k++)for(const i of B[k]){const s=i<0?HW.dyn[-1-i]:HW.st[i];if(!s||s.tk===tok)continue;s.tk=tok;if(s.x1<x0||s.x0>x1||s.y1<y0||s.y0>y1)continue;L.push(s)}
 L.sort((A,C)=>A.l-C.l||A.y-C.y);for(const s of L){const f=HWP[s.t];if(f)f(RB,s)}}

// ---- raster helpers for stamp painters (global hi pixel coords) ----
function hwRbI(RB,gx,gy){const x=gx-RB.gx0,y=gy-RB.gy0;return x<0||y<0||x>=RB.w||y>=RB.h?-1:(y*RB.w+x)*4}
function hwRbSet(RB,gx,gy,c){const i=hwRbI(RB,gx,gy);if(i<0)return;RB.D[i]=c[0];RB.D[i+1]=c[1];RB.D[i+2]=c[2];RB.D[i+3]=255}
function hwRbMix(RB,gx,gy,c,a){const i=hwRbI(RB,gx,gy);if(i<0)return;const D=RB.D;D[i]+=(c[0]-D[i])*a;D[i+1]+=(c[1]-D[i+1])*a;D[i+2]+=(c[2]-D[i+2])*a}
function hwRbMul(RB,gx,gy,f){const i=hwRbI(RB,gx,gy);if(i<0)return;const D=RB.D;D[i]*=f;D[i+1]*=f;D[i+2]*=f}
function hwRbLit(RB,gx,gy,f){const i=hwRbI(RB,gx,gy);if(i<0)return;const D=RB.D;D[i]+=(255-D[i])*f;D[i+1]+=(250-D[i+1])*f;D[i+2]+=(235-D[i+2])*f}
function hwRbAdd(RB,gx,gy,c,a){const i=hwRbI(RB,gx,gy);if(i<0)return;const D=RB.D;D[i]=Math.min(255,D[i]+c[0]*a);D[i+1]=Math.min(255,D[i+1]+c[1]*a);D[i+2]=Math.min(255,D[i+2]+c[2]*a)}
// fn(gx,gy,wx,wy) for every hi pixel of RB inside the world rectangle
function hwRbEach(RB,ax,ay,bx,by,fn){const q=RB.q,X0=Math.max(RB.gx0,Math.floor(ax*q)),X1=Math.min(RB.gx0+RB.w-1,Math.ceil(bx*q)),Y0=Math.max(RB.gy0,Math.floor(ay*q)),Y1=Math.min(RB.gy0+RB.h-1,Math.ceil(by*q));
 for(let gy=Y0;gy<=Y1;gy++){const wy=(gy+.5)/q;for(let gx=X0;gx<=X1;gx++)fn(gx,gy,(gx+.5)/q,wy)}}
// a line in hi pixels between world points (Bresenham), fn(gx,gy,t)
function hwRbLine(RB,ax,ay,bx,by,fn){const q=RB.q;let x0=Math.floor(ax*q),y0=Math.floor(ay*q);const x1=Math.floor(bx*q),y1=Math.floor(by*q),dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1,n=Math.max(dx,-dy)||1;let e=dx+dy;
 for(let i=0;i<=n+1;i++){fn(x0,y0,i/n);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}}
const HWC={};function hwC(h){return HWC[h]||(HWC[h]=hex2rgb(h))}
function hwRampC(a){return a.map(hwC)}

// ---- stamp painters ----
const HWP={
 // pebble: lit from the upper left, a dark rim below, a soft cast shadow to the lower right, a 1-pixel glint
 peb(RB,s){const L=terL(),rk=hwRampC(L.rk),ol=hwC(L.ro),q=RB.q,rx=s.rx,ry=s.ry,sx=rx*.45,sy=ry*.6;
  hwRbEach(RB,s.x-rx+sx-1,s.y-ry+sy-1,s.x+rx+sx+1,s.y+ry+sy+1,(gx,gy,wx,wy)=>{const nx=(wx-s.x-sx)/(rx*1.05),ny=(wy-s.y-sy)/(ry*1.1);if(nx*nx+ny*ny<1){const ax=(wx-s.x)/rx,ay=(wy-s.y)/ry;if(ax*ax+ay*ay>1)hwRbMul(RB,gx,gy,.62)}});
  hwRbEach(RB,s.x-rx-1,s.y-ry-1,s.x+rx+1,s.y+ry+1,(gx,gy,wx,wy)=>{const nx=(wx-s.x)/rx,ny=(wy-s.y)/ry,d=nx*nx+ny*ny+(hwHash(gx+s.v,gy)-.5)*(q>2?.12:.05);if(d>1)return;
   const sh=-nx*.55-ny*.85+(1-d)*.35+(hwHash(gx*3,gy*7+s.v)-.5)*.25;let c=sh>.62?rk[4]:sh>.25?rk[3]:sh>-.15?rk[2]:sh>-.55?rk[1]:rk[0];if(d>.78&&sh<-.1)c=ol;hwRbSet(RB,gx,gy,c)});
  if(q>=3&&rx>.7)hwRbSet(RB,Math.floor((s.x-rx*.42)*q),Math.floor((s.y-ry*.5)*q),[255,250,236])},
 // crack: a dark seam with a lit lip on its lower side; w 2: wider at the start
 crack(RB,s){const p=s.p,dk=[8,4,10],q=RB.q;for(let i=2;i+1<p.length;i+=2){if(p[i]!==p[i]||p[i-2]!==p[i-2])continue;const ax=p[i-2],ay=p[i-1],bx=p[i],by=p[i+1],wd=q>=3&&(s.w===2||i<p.length/2);
  hwRbLine(RB,ax,ay,bx,by,(gx,gy)=>{hwRbLit(RB,gx,gy+1,.16);hwRbMul(RB,gx+1,gy,.8)});hwRbLine(RB,ax,ay,bx,by,(gx,gy)=>{hwRbMix(RB,gx,gy,dk,.85);if(wd)hwRbMix(RB,gx,gy-1,dk,.6)})}},
 // lava seam (ash): a dark crust, a glowing core, warm light on the ground around it
 lava(RB,s){const p=s.p,q=RB.q,o=[255,122,26],y=[255,214,90];let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let i=0;i<p.length;i+=2){x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);y0=Math.min(y0,p[i+1]);y1=Math.max(y1,p[i+1])}
  hwRbEach(RB,x0-2.5,y0-2.5,x1+2.5,y1+2.5,(gx,gy,wx,wy)=>{let d=9;for(let i=2;i<p.length;i+=2){const ax=p[i-2],ay=p[i-1],dx=p[i]-ax,dy=p[i+1]-ay,L2=dx*dx+dy*dy||1,t=clamp(((wx-ax)*dx+(wy-ay)*dy)/L2,0,1),ex=wx-ax-dx*t,ey=wy-ay-dy*t,e=ex*ex+ey*ey;if(e<d)d=e}
   d=Math.sqrt(d);if(d<2.4)hwRbAdd(RB,gx,gy,o,(1-d/2.4)*(1-d/2.4)*.35)});
  for(let i=2;i<p.length;i+=2){hwRbLine(RB,p[i-2],p[i-1],p[i],p[i+1],(gx,gy)=>{hwRbMix(RB,gx-1,gy,[14,6,4],.8);hwRbMix(RB,gx+1,gy,[20,8,6],.7);hwRbMix(RB,gx,gy+1,[30,12,6],.6)});
   hwRbLine(RB,p[i-2],p[i-1],p[i],p[i+1],(gx,gy,t)=>hwRbSet(RB,gx,gy,hwHash(gx,gy)>.7?y:o))}},
 // root (jungle): a surface root, lit on top
 root(RB,s){const p=s.p,c=hwRampC(['#160f0a','#2e2014','#4a3420','#5e442a']);for(let i=2;i<p.length;i+=2){const w=i<p.length/2?1:0;
  hwRbLine(RB,p[i-2],p[i-1],p[i],p[i+1],(gx,gy)=>{hwRbMul(RB,gx+1,gy+2,.7);hwRbSet(RB,gx,gy+1,c[0]);hwRbSet(RB,gx,gy,c[1]);if(w)hwRbSet(RB,gx,gy-1,c[2]);if(hwHash(gx,gy)>.8)hwRbSet(RB,gx,gy-w,c[3])})}},
 // kelp (ocean): wavy strands, dark below, light edge
 kelp(RB,s){const c=hwRampC(['#0c2a22','#174a36','#24704a','#4aa070']);for(let k=0;k<s.n;k++){const a=s.a+(k-(s.n-1)/2)*.45;let px=s.x,py=s.y;
  for(let i=0;i<10;i++){const t=i/9,nx=s.x+Math.cos(a)*s.len*t+Math.sin(t*7+k)*.5,ny=s.y+Math.sin(a)*s.len*t*.6+Math.cos(t*6+k)*.3;
   hwRbLine(RB,px,py,nx,ny,(gx,gy)=>{hwRbMul(RB,gx+1,gy+1,.75);hwRbSet(RB,gx,gy,c[1+(i>6?1:0)]);if(hwHash(gx+k,gy)>.75)hwRbSet(RB,gx,gy-1,c[3])});px=nx;py=ny}}},
 // tidal puddle (ocean): still water with a sky glint
 pud(RB,s){const w=hwC('#16303e'),d=hwC('#0c1c26'),hi=hwC('#8ad0e0'),q=RB.q;hwRbEach(RB,s.x-s.rx-1,s.y-s.ry-1,s.x+s.rx+1,s.y+s.ry+1,(gx,gy,wx,wy)=>{const nx=(wx-s.x)/s.rx,ny=(wy-s.y)/s.ry,e=nx*nx+ny*ny+(hwHash(gx>>1,gy>>1)-.5)*.15;
  if(e>1.25)return;if(e>1){hwRbMul(RB,gx,gy,.8);return}hwRbSet(RB,gx,gy,e>.8?d:w);if(ny<-.2&&ny>-.55&&nx<.3&&nx>-.6&&hwHash(gx,gy*3)>.45)hwRbMix(RB,gx,gy,hi,.6)})},
 // lichen / flowers / specks
 dot(RB,s){const lk=HW.look,q=RB.q,P=lk==='jungle'?['#ff8fd0','#ffd25a','#c9f8ff']:lk==='rock'?['#7a3a6a','#3a7a7a','#a8508f']:lk==='ice'?['#c9f8ff','#ffffff']:lk==='desert'?['#8a6a48','#b08a5a']:lk==='ash'?['#ff5a1a','#6a5a58']:['#e8d8c0','#7ad0c0'];
  const R=mulberry32(s.v>>>0);for(let i=0;i<s.n;i++){const a=R()*TAU,d=R()*s.r,x=s.x+Math.cos(a)*d,y=s.y+Math.sin(a)*d*.7,c=hwC(P[(R()*P.length)|0]),gx=Math.floor(x*q),gy=Math.floor(y*q);
   if(lk==='jungle'&&q>=3&&R()<.5){hwRbSet(RB,gx,gy,c);hwRbSet(RB,gx+1,gy,c);hwRbSet(RB,gx,gy+1,c);hwRbSet(RB,gx+1,gy+1,[255,240,200]);hwRbMul(RB,gx+1,gy+2,.6)}
   else{hwRbMix(RB,gx,gy,c,lk==='rock'?.55:.85);if(q>=4)hwRbMix(RB,gx+1,gy,c,.4)}}},
 // frost flake (ice)
 frost(RB,s){const q=RB.q,c=[220,240,255],cx=Math.floor(s.x*q),cy=Math.floor(s.y*q),r=Math.max(1,Math.round(s.r*q*.7));
  for(let i=-r;i<=r;i++){hwRbMix(RB,cx+i,cy,c,.5*(1-Math.abs(i)/(r+1)));hwRbMix(RB,cx,cy+i,c,.5*(1-Math.abs(i)/(r+1)));if(Math.abs(i)<r*.7){hwRbMix(RB,cx+i,cy+i,c,.3);hwRbMix(RB,cx+i,cy-i,c,.3)}}hwRbSet(RB,cx,cy,[255,255,255])},
 // leaf litter (jungle)
 leaf(RB,s){const R=mulberry32(s.v>>>0),c=hwRampC(R()<.5?['#2a2010','#4a3a1a','#6a5a2a']:['#14301a','#1f5e2e','#2f7a3a']),ca=Math.cos(s.a),sa=Math.sin(s.a),L=1.1*s.s,W=.5*s.s;
  hwRbEach(RB,s.x-L-1,s.y-L-1,s.x+L+1,s.y+L+1,(gx,gy,wx,wy)=>{const dx=wx-s.x,dy=(wy-s.y)/.7,u=(dx*ca+dy*sa)/L,v=(-dx*sa+dy*ca)/W;if(u*u+v*v>1)return;hwRbSet(RB,gx,gy,Math.abs(v)<.18?c[2]:v<0?c[1]:c[0])})},
 // crystal chip (rock: cyan/pink; ash: obsidian)
 chip(RB,s){const q=RB.q,P=s.c===2?['#06060c','#1a1a2a','#3a3a5a','#9a9ac8']:s.c?['#4a1040','#a8408f','#ff5fae','#ffd0ec']:['#0e3a4a','#1a6f8a','#4fe3ff','#e0fcff'],c=hwRampC(P),h=s.h,w=.55;
  hwRbEach(RB,s.x-w-1,s.y-h-1,s.x+w+1,s.y+1,(gx,gy,wx,wy)=>{const dx=wx-s.x,t=(s.y-wy)/h;if(t<0||t>1)return;const hw=w*(1-t*.85);if(Math.abs(dx)>hw)return;hwRbSet(RB,gx,gy,dx<-hw*.2?c[2]:dx<hw*.45?c[1]:c[0])});
  hwRbEach(RB,s.x-.2,s.y-.3,s.x+1.4,s.y+.5,(gx,gy)=>hwRbMul(RB,gx,gy,.7));if(q>=3)hwRbSet(RB,Math.floor((s.x-.25)*q),Math.floor((s.y-h*.7)*q),c[3])},
 // shell (ocean): a ribbed fan
 shell(RB,s){const c=hwRampC(s.c?['#6a4a40','#b08070','#e0b8a0','#fff0e0']:['#5a5040','#a89878','#d8c8a8','#fffbe8']),r=s.r;
  hwRbEach(RB,s.x-r-1,s.y-r-1,s.x+r+1,s.y+r*.6+1,(gx,gy,wx,wy)=>{const dx=wx-s.x,dy=wy-s.y+r*.25,d=Math.hypot(dx,dy*1.3)/r;if(d>1||dy>r*.3)return;const a=Math.atan2(dy,dx)+s.a,rib=Math.sin(a*7)>.3;
   hwRbSet(RB,gx,gy,d>.85?c[0]:rib?c[3-(dx>0?1:0)]:c[1])});hwRbEach(RB,s.x-r*.4,s.y+r*.35,s.x+r*.7,s.y+r*.7,(gx,gy)=>hwRbMul(RB,gx,gy,.75))},
 // bone bit (desert)
 bbit(RB,s){const c=hwRampC(['#3a3020','#8a7a5a','#d8c9a0','#f4ecd4']),ca=Math.cos(s.a),sa=Math.sin(s.a)*.7,ax=s.x-ca*s.len/2,ay=s.y-sa*s.len/2,bx=s.x+ca*s.len/2,by=s.y+sa*s.len/2;
  hwRbLine(RB,ax,ay,bx,by,(gx,gy)=>{hwRbMul(RB,gx+1,gy+2,.65);hwRbSet(RB,gx,gy+1,c[1]);hwRbSet(RB,gx,gy,c[2])});
  for(const[x,y]of[[ax,ay],[bx,by]])hwRbEach(RB,x-.5,y-.5,x+.5,y+.5,(gx,gy,wx,wy)=>hwRbSet(RB,gx,gy,wy<y?c[3]:c[1]))},
 // grass / scrub tuft: blades from a shaded base, tips lighter
 tuft(RB,s){const q=RB.q,R=mulberry32(s.v>>>0),lk=HW.look,P=s.c===2?['#2a1c10','#4a3420','#6e5432','#9a7a4a']:s.c===1?['#2a3a10','#4a6a1a','#7aa030','#c8e070']:lk==='jungle'?['#0b2414','#145028','#1f7a36','#5ab04a']:['#20301a','#30482a','#4a6a3a','#7a9a5a'],c=hwRampC(P);
  hwRbEach(RB,s.x-1.2,s.y-.3,s.x+1.4,s.y+.6,(gx,gy,wx,wy)=>{const nx=(wx-s.x-.2)/1.3,ny=(wy-s.y-.15)/.45;if(nx*nx+ny*ny<1)hwRbMul(RB,gx,gy,.6)});
  for(let i=0;i<s.n;i++){const a=-Math.PI/2+(i/(Math.max(1,s.n-1))-.5)*1.5+(R()-.5)*.4,len=s.h*(.6+R()*.5),bend=(R()-.5)*.8,bx=s.x+(R()-.5)*.8;let px=bx,py=s.y;
   for(let k=1;k<=4;k++){const t=k/4,nx=bx+Math.cos(a+bend*t)*len*t,ny=s.y+Math.sin(a+bend*t)*len*t;hwRbLine(RB,px,py,nx,ny,(gx,gy)=>hwRbSet(RB,gx,gy,c[Math.min(3,k-1+(i%2))]));px=nx;py=ny}
   if(q>=3)hwRbSet(RB,Math.floor(px*q),Math.floor(py*q),c[3])}},
 // impact crater: a bowl (floor in shade, far wall lit), a raised broken rim lit on the upper left, scattered ejecta
 crater(RB,s){const r=s.r,ry=r*.6,q=RB.q,fresh=s.fresh,GM=HW.GR,j=(HWNT-2)*3,LC=[GM[j],GM[j+1],GM[j+2]],lt=(gx,gy,f)=>hwRbMix(RB,gx,gy,LC,Math.min(1,f*2.2));hwRbEach(RB,s.x-r*1.9,s.y-ry*1.9,s.x+r*1.9,s.y+ry*1.9,(gx,gy,wx,wy)=>{const nx=(wx-s.x)/r,ny=(wy-s.y)/ry,d0=Math.sqrt(nx*nx+ny*ny),
   d=d0+(hwHash(Math.floor(wx*1.3)+s.v,Math.floor(wy*1.3))-.5)*.12,lit=-(nx*.6+ny*.8)/(d0||1);
   if(d<.86){const wall=d>.5;if(fresh){hwRbMul(RB,gx,gy,.35+d*.2);if(d<.45&&hwHash(gx,gy)>.9)hwRbAdd(RB,gx,gy,[255,110,30],.35)}else hwRbMul(RB,gx,gy,.62+d*.12);if(wall){if(lit<-.2)lt(gx,gy,.14*(-lit));else if(lit>.3)hwRbMul(RB,gx,gy,.8)}}
   else if(d<1.14){if(lit>.1)lt(gx,gy,.2*lit+.04);else hwRbMul(RB,gx,gy,.72);if(d>1.08&&lit<0)hwRbMul(RB,gx,gy,.7)}
   else if(d<1.85){const e=hwHash(gx>>1,gy>>1);if(e>.93-(fresh?.05:0))hwRbMul(RB,gx,gy,.55);else if(e<.04)lt(gx,gy,.18);else if(fresh&&d<1.4)hwRbMul(RB,gx,gy,.86)}})},
 // the bones of something huge: a curved spine, rib pairs, a skull; shaded bone with a dark rim and a shadow
 skel(RB,s){const c=hwRampC(['#2a2016','#6a5a40','#a8987a','#d8c9a0','#f6eed6']),q=RB.q,dir=s.s||1,pts=[];
  for(let i=0;i<=8;i++){const t=i/8;pts.push([s.x+(t*18-2)*dir,s.y-6+Math.sin(t*3)*1.6])}
  const bone=(ax,ay,bx,by,w)=>{const L=Math.hypot(bx-ax,by-ay)||1,nx=-(by-ay)/L,ny=(bx-ax)/L;
   hwRbEach(RB,Math.min(ax,bx)-w-1,Math.min(ay,by)-w-1,Math.max(ax,bx)+w+1.5,Math.max(ay,by)+w+1.5,(gx,gy,wx,wy)=>{const dx=bx-ax,dy=by-ay,t=clamp(((wx-ax)*dx+(wy-ay)*dy)/(L*L),0,1),ex=wx-ax-dx*t,ey=wy-ay-dy*t,e=Math.hypot(ex,ey);
    if(e<=w){const sd=(ex*nx+ey*ny)/w;hwRbSet(RB,gx,gy,e>w*.7?c[1]:sd<-.2?c[4]:sd<.3?c[3]:c[2])}else if(e<=w+.9&&ey>0)hwRbMul(RB,gx,gy,.6)})};
  for(let i=1;i<pts.length;i+=1){const p=pts[i];if(i<8&&i>1){const len=4.5-Math.abs(i-4.5)*.5;for(const sd of[-1,1]){let px=p[0],py=p[1];for(let k=1;k<=4;k++){const t=k/4,nx=p[0]+Math.sin(t*1.9)*1.6*dir*(sd>0?.3:-.3)+sd*.2,ny=p[1]+sd*len*t*.75+(sd>0?Math.sin(t*2.4)*1.2:-Math.sin(t*2.4)*1.2);bone(px,py,nx,ny,.42-t*.12);px=nx;py=ny}}}}
  for(let i=1;i<pts.length;i++)bone(pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1],.6);
  for(let i=1;i<pts.length;i+=1)hwRbEach(RB,pts[i][0]-.5,pts[i][1]-.5,pts[i][0]+.5,pts[i][1]+.5,(gx,gy,wx,wy)=>hwRbSet(RB,gx,gy,wy<pts[i][1]?c[4]:c[2]));
  const hx=pts[0][0]-2.4*dir,hy=pts[0][1]+.4;hwRbEach(RB,hx-3,hy-2.5,hx+3,hy+3,(gx,gy,wx,wy)=>{const nx=(wx-hx)/2.6,ny=(wy-hy)/1.9,d=nx*nx+ny*ny;if(d>1){if(d<1.5&&ny>.3)hwRbMul(RB,gx,gy,.65);return}
   const eye=Math.hypot(wx-(hx-dir*.6),wy-hy+.2)<.6,jaw=ny>.45&&Math.abs(nx+dir*.5)<.5;hwRbSet(RB,gx,gy,eye?[10,6,8]:jaw?c[1]:d>.75?c[1]:(-nx*.5-ny*.8)>.2?c[4]:c[3])})},
 // acid pool: a dark wet shore, a crusty rim, glowing depths, a reflection band and bubbles (the shimmer moves on top: hwPoolFx)
 pool(RB,s){const q=RB.q,P=hwRampC(['#071a10','#0c2a1a','#123d1e','#1b5a28','#257a34','#33a042','#46c654','#6ae070','#b4ff96']),crust=hwRampC(['#16301a','#2a5a2a','#4a8a3a','#7ab05a']);
  hwRbEach(RB,s.x-s.rx*1.35,s.y-s.ry*1.4,s.x+s.rx*1.35,s.y+s.ry*1.4,(gx,gy,wx,wy)=>{const nx=(wx-s.x)/s.rx,ny=(wy-s.y)/s.ry,e=hwHash(Math.floor(wx*1.2),Math.floor(wy*1.2))-.5,d=nx*nx+ny*ny+e*.1;
   if(d>1.3)return;if(d>1.05){hwRbMix(RB,gx,gy,[6,22,12],.45*(1.3-d)/.25);return}
   if(d>.86){const lt=-nx*.6-ny*.8;hwRbSet(RB,gx,gy,crust[clamp(Math.floor((lt+1)*1.6+e*2),0,3)]);return}
   let k=Math.floor((1-d)*7.4+e*.8);if(d<.86&&d>.74)k=1;const refl=nx-ny*.7;if(refl<-.55&&d>.25&&d<.62)k+=2;if(refl>.6&&d>.4)k-=1;
   hwRbSet(RB,gx,gy,P[clamp(k,0,8)])});
  const R=mulberry32(s.v>>>0);for(let i=0;i<3+(s.rx/3|0);i++){const a=R()*TAU,d=R()*.6,bx=s.x+Math.cos(a)*s.rx*d,by=s.y+Math.sin(a)*s.ry*d,br=.35+R()*.45;
   hwRbEach(RB,bx-br-.5,by-br-.5,bx+br+.5,by+br+.5,(gx,gy,wx,wy)=>{const e=Math.hypot(wx-bx,(wy-by)*1.2)/br;if(e>1)return;hwRbSet(RB,gx,gy,e>.7?P[8]:wy<by-br*.2&&wx<bx?[240,255,220]:P[5])})}},
 // crystal cluster: faceted prisms (lit face, shade face, bright cap, dark rim), a glint, light on the ground around them
 cry(RB,s){const q=RB.q,P=s.c?['#2a0a24','#6b1f5e','#b8337f','#ff5fae','#ffb3dc','#fff0f8']:['#06222c','#1a6f8a','#2ab0d0','#4fe3ff','#c9f8ff','#f4ffff'],c=hwRampC(P),gl=c[3];
  hwRbEach(RB,s.x-5,s.y-2.5,s.x+3+s.n*3,s.y+3,(gx,gy,wx,wy)=>{const d=Math.hypot((wx-s.x-s.n)/(3+s.n*1.5),(wy-s.y-.3)/2.2);if(d<1)hwRbAdd(RB,gx,gy,gl,(1-d)*(1-d)*.32)});
  for(let n=0;n<s.n;n++){const bx=s.x+n*3,h=s.h-n,w=1+(n===0?.25:0),tilt=(n-.5)*.25;
   hwRbEach(RB,bx-w-1.5,s.y-h-1.5,bx+w+1.5,s.y+1,(gx,gy,wx,wy)=>{const t=(s.y-wy)/h;if(t<-.05||t>1.15)return;const cx=bx+tilt*t*h*.3,hw=w*(t>.8?(1.15-t)/.35:1),dx=wx-cx;
    if(Math.abs(dx)>hw+.34/q*q*.34){if(Math.abs(dx)<=hw+.5&&t>=0)hwRbSet(RB,gx,gy,c[0]);return}const cap=t>.78;hwRbSet(RB,gx,gy,cap?(dx<0?c[5]:c[4]):dx<-hw*.25?c[4]:dx<hw*.3?c[3]:c[2])});
   hwRbEach(RB,bx-w,s.y-.2,bx+w+1.6,s.y+.8,(gx,gy)=>hwRbMul(RB,gx,gy,.72));
   if(q>=3){const gx=Math.floor((bx-w*.55)*q),gy=Math.floor((s.y-h*.62)*q);hwRbSet(RB,gx,gy,[255,255,255]);hwRbSet(RB,gx,gy+1,c[5])}}}};

// ---- creep palettes: 12-tone ramps from the 7 creep colours (hive, Empress structure creep, Empress ground creep) ----
function hwCreepPal(){HW.CP=hwRamp(CRC.slice(0,6),12,.45,.05);HW.CH=CRC[6];
 if(typeof ELCRP!=='undefined'){HW.CEP=hwRamp(ELCRP.p.slice(0,6),12,.45,.05);HW.CEB=hwRamp(ELCRP.b.slice(0,6),12,.45,.05)}}
// the creep look for world rectangle RB: sources = brood buildings with creep (e.cr), EC = the Empress creep (or null);
// transparent where there is no creep (a faint wet stain just outside the edge)
function hwCreep(RB,src,EC){const q=RB.q,w=RB.w,h=RB.h,D=RB.D,gx0=RB.gx0,gy0=RB.gy0,iq=1/q,LM=HW.LM,FL=HW.FL,fw=HW.fw,ns=src.length,N=NOISE,
 CP=HW.CP,CEP=HW.CEP||CP,CEB=HW.CEB||CP,HI=HW.CH;
 for(let py=0;py<h;py++){const gy=gy0+py,wy=(gy+.5)*iq,fy=Math.min(Math.max(wy-.5,0),WH-1.001),iy=fy|0,ty=fy-iy,r0=iy*WW,r1=Math.min(iy+1,WH-1)*WW,by=(gy&3)*4,
  ly=wy/1.5,ily=ly|0,tly=ly-ily,l0=ily*fw,l1=l0+fw;let o=py*w*4;
  for(let px=0;px<w;px++,o+=4){const gx=gx0+px,wx=(gx+.5)*iq,fx=Math.min(Math.max(wx-.5,0),WW-1.001),ix=fx|0,tx=fx-ix,i1=ix<WW-1?1:0,a=r0+ix,b=r1+ix,
   n=(N[a]+(N[a+i1]-N[a])*tx)*(1-ty)+(N[b]+(N[b+i1]-N[b])*tx)*ty;let best=-99;
   for(let s=0;s<ns;s++){const e=src[s],dx=wx-e.x,dy=(wy-e.y)*1.15,v=e.cr+(n-.5)*9-Math.sqrt(dx*dx+dy*dy);if(v>best)best=v}
   let R=CP;if(EC&&best<0){const v=EC.f(wx,wy,n);if(v>best){best=v;R=CEB}}else if(EC)R=CEP;
   if(best<-.9){D[o+3]=0;continue}
   if(best<0){D[o]=R[3];D[o+1]=R[4];D[o+2]=R[5];D[o+3]=((.9+best)*150+HWB[by+(gx&3)]*40)|0;continue}
   const l=(LM[a]+(LM[a+i1]-LM[a])*tx)*(1-ty)+(LM[b]+(LM[b+i1]-LM[b])*tx)*ty,lx=wx/1.5,ilx=lx|0,tlx=lx-ilx,c0=l0+ilx,c1=l1+ilx,
    fr=(FL[c0]+(FL[c0+1]-FL[c0])*tlx)*(1-tly)+(FL[c1]+(FL[c1+1]-FL[c1])*tlx)*tly;
   let hh=(gx*374761393+gy*668265263)|0;hh=Math.imul(hh^(hh>>>13),1274126177);const g=((hh^(hh>>>16))>>>0)/4294967296;
   let k;
   if(best<.55)k=best<.18?4:8+(l>0?2:0)+(g>.85?1:0);// the lip: a raised rim, lit on its upper side
   else if(best<1.25)k=2+(g>.8?1:0);// the groove inside the lip
   else{const vv=n*9,sd=vv-Math.floor(vv)-.5,vein=Math.abs(sd),cap=Math.abs(fr*6-Math.floor(fr*6)-.5);
    k=6+l*18+(fr-.5)*2.4+(n-.5)*2+HWB[by+(gx&3)]-.5;
    // embossed veins: a bright core, lit on the side toward the light, a dark shadow line on the far side
    if(vein<.05)k=vein<.022?10.5:8.6;else if(vein<.085)k=sd*l<0?2:k+1.2;
    else if(cap<.03)k-=2.4;
    // glossy pores on a jittered 6 px grid: dark hole, a bright lower rim
    const cx=Math.floor(wx/6),cy=Math.floor(wy/6);let ph=(cx*73856093^cy*19349663)|0;ph=Math.imul(ph^(ph>>>13),1274126177);const pj=((ph^(ph>>>16))>>>0)/4294967296;
    if(pj<.55){const pxc=cx*6+1.5+pj*5.4,pyc=cy*6+1.5+((pj*7.31)%1)*3,pr=.55+pj*.9,dd2=((wx-pxc)*(wx-pxc)+(wy-pyc)*(wy-pyc)*1.5)/(pr*pr);
     if(dd2<1)k=dd2<.45?0:(wy>pyc?7:1);else if(dd2<1.6&&wy<pyc)k+=1.5}
    if(l>.045&&g>.93)k=11;// wet glints
    k=k<0?0:k>11?11:k|0}
   if(k===11&&best>1.25&&g>.985){D[o]=HI[0];D[o+1]=HI[1];D[o+2]=HI[2];D[o+3]=255;continue}
   k*=3;D[o]=R[k];D[o+1]=R[k+1];D[o+2]=R[k+2];D[o+3]=255}}}
// brood buildings whose creep reaches the world rectangle
function hwCreepSrc(x0,y0,x1,y1){const out=[];for(const e of ENTS)if(!e.dead&&e.t===0&&e.d.bld&&e.cr>0&&e.x+e.cr+8>=x0&&e.x-e.cr-8<=x1&&e.y+e.cr+8>=y0&&e.y-e.cr-8<=y1)out.push(e);return out}

// ---- base HD creep (HDC): a full-size buffer; dirty world rects are repainted a slice at a time, visible ones first ----
function hwCreepMark(x0,y0,x1,y1){x0=clamp(Math.floor(x0),0,WW-1);y0=clamp(Math.floor(y0),0,WH-1);x1=clamp(Math.ceil(x1),0,WW-1);y1=clamp(Math.ceil(y1),0,WH-1);if(x1<x0||y1<y0)return;
 const full=x0===0&&y0===0&&x1===WW-1&&y1===WH-1;if(full&&HW.cs)HW.cs.fill(255);
 const L=HW.cd;for(let i=0;i<L.length;i++){const r=L[i];if(x0<=r[2]+2&&x1>=r[0]-2&&y0<=r[3]+2&&y1>=r[1]-2){r[0]=Math.min(r[0],x0);r[1]=Math.min(r[1],y0);r[2]=Math.max(r[2],x1);r[3]=Math.max(r[3],y1);hwTileDirty(x0,y0,x1,y1,1);return}}
 L.push([x0,y0,x1,y1]);hwTileDirty(x0,y0,x1,y1,1)}
// repaint dirty HD creep for up to ms milliseconds (the view first). Only world pixels whose look can change are repainted:
// a deep inside pixel (strength > 2.6) looks the same whatever the strength, so it is skipped while it stays deep.
function hwCreepStep(ms,cx,cy){if(!HDC.cv||!HW.cd.length)return;const q=HDC.q,W3=WW*q,t0=performance.now();
 if(!HW.cbuf||HW.cbuf.length!==W3*WH*q*4){HW.cbuf=new Uint8ClampedArray(W3*WH*q*4);HW.cs.fill(255)}
 const vx0=cx+VX0-4,vy0=cy+VY0-4,vx1=cx+VX1+4,vy1=cy+VY1+4,L=HW.cd,CS=HW.cs,CB=HW.cb,CR=CREEP,EC=typeof elCreepB==='function'?elCreepB():null,B=HW.cbuf;
 L.sort((a,b)=>{const va=a[2]>=vx0&&a[0]<=vx1&&a[3]>=vy0&&a[1]<=vy1?0:1,vb=b[2]>=vx0&&b[0]<=vx1&&b[3]>=vy0&&b[1]<=vy1?0:1;return va-vb});
 let px0=1e9,py0=1e9,px1=-1,py1=-1;if(!HW.rowb||HW.rowb.length<W3*q*4)HW.rowb=new Uint8ClampedArray(W3*q*4);
 while(L.length&&performance.now()-t0<ms){const r=L[0];let y=r[1];
  // a visible rect is done from its visible rows first
  if(r[3]>=vy0&&r[1]<=vy1&&r[1]<vy0)y=Math.max(r[1],Math.floor(vy0));
  const ye=Math.min(r[3],y+3),src=hwCreepSrc(r[0],y,r[2],ye);
  for(let wy=y;wy<=ye;wy++){let run=-1;
   for(let wx=r[0];wx<=r[2]+1;wx++){let need=false;if(wx<=r[2]){const j=wy*WW+wx,b=CB[j],c=b<-2.4?0:b>2.8?(CR[j]===2?3:2):1;
     if(c!==CS[j]||c===1){CS[j]=c;if(c===0){for(let yy=0;yy<q;yy++){let o=((wy*q+yy)*W3+wx*q)*4;for(let xx=0;xx<q;xx++,o+=4)B[o+3]=0}}else need=true}}
    if(need){if(run<0)run=wx;continue}
    if(run>=0){const n=wx-run,RB=hwRB(HW.rowb,n*q,q,run*q,wy*q,q);hwCreep(RB,src,EC);const D=HW.rowb;
     for(let yy=0;yy<q;yy++){let o=((wy*q+yy)*W3+run*q)*4,s=yy*n*q*4;for(let xx=0;xx<n*q*4;xx++)B[o++]=D[s++]}run=-1}}}
  px0=Math.min(px0,r[0]);px1=Math.max(px1,r[2]);py0=Math.min(py0,y);py1=Math.max(py1,ye);
  // drop the rows just done
  if(y===r[1]){r[1]=ye+1;if(r[1]>r[3])L.shift()}else{if(ye>=r[3])r[3]=y-1;else{L.push([r[0],ye+1,r[2],r[3]]);r[3]=y-1}if(r[3]<r[1])L.shift()}}
 if(px1>=0){if(!HW.cimg||HW.cimg.width!==W3)HW.cimg=new ImageData(B,W3,WH*q);HDC.x.putImageData(HW.cimg,0,0,px0*q,py0*q,(px1-px0+1)*q,(py1-py0+1)*q)}}

// ---- zoom tiles: TS x TS world pixels painted at the zoom's own scale (ground, and creep where there is any) ----
function hwTileClear(){HW.tl.clear();HW.tb=0}
function hwTileDirty(x0,y0,x1,y1,creep){for(const[k,t]of HW.tl){if(creep&&!t.c)continue;if(!creep&&t.c)continue;const tx=t.tx*HWTS,ty=t.ty*HWTS;if(tx>x1+1||tx+HWTS<x0-1||ty>y1+1||ty+HWTS<y0-1)continue;t.d=1}}
function hwTileKey(tx,ty,q,c){return((c?1:0)*64+q)*1e6+ty*1000+tx}
function hwTileGet(tx,ty,q,c){return HW.tl.get(hwTileKey(tx,ty,q,c))}
function hwTileMake(tx,ty,q,c){const k=hwTileKey(tx,ty,q,c);let t=HW.tl.get(k);const S=HWTS*q;
 if(!t){t={tx:tx,ty:ty,q:q,c:c,cv:null,x:null,d:0,u:NOW,e:0};HW.tl.set(k,t)}
 let src=null,EC=null;
 if(c){// a creep tile with no creep keeps no canvas
  const x0=tx*HWTS,y0=ty*HWTS;src=hwCreepSrc(x0,y0,x0+HWTS,y0+HWTS);EC=typeof elCreepB==='function'?elCreepB():null;let any=!!EC;
  if(!any)for(let y=y0;y<y0+HWTS&&!any;y+=2)for(let x=x0;x<x0+HWTS;x+=2)if(HW.cb[Math.min(y,WH-1)*WW+Math.min(x,WW-1)]>-1.5){any=true;break}
  t.e=any?0:1;if(!any){t.d=0;t.u=NOW;return t}}
 if(!t.cv){t.cv=mkCv(S,S);t.x=cx2d(t.cv);HW.tb+=S*S*4;hwTileEvict(t)}
 const img=HW.timg&&HW.timg.width===S?HW.timg:(HW.timg=new ImageData(S,S)),RB=hwRB(img.data,S,S,tx*HWTS*q,ty*HWTS*q,q);
 if(c){img.data.fill(0);hwCreep(RB,src,EC)}else hwGround(RB);
 t.x.putImageData(img,0,0);t.d=0;t.u=NOW;return t}
// least recently drawn tiles go first (never the one being made)
function hwTileEvict(keep){if(HW.tb<=HWTB)return;const a=[...HW.tl.values()].sort((x,y)=>x.u-y.u);
 for(const t of a){if(HW.tb<=HWTB*.8)break;if(t===keep)continue;HW.tl.delete(hwTileKey(t.tx,t.ty,t.q,t.c));if(t.cv){HW.tb-=t.cv.width*t.cv.height*4;t.cv.width=t.cv.height=1}}}
// the tile scale for the current zoom (0: the base map is fine)
function hwTileQ(){const k=ZM.k;return k<3.6?0:clamp(Math.round(k),4,HWQX)}

// ---- drawing (renderWorld): ground and creep layers ----
// base maps at q 3 (or the 1x maps below 2 canvas px per world px / while they build); tiles over them when zoomed in
function hwDrawGround(cx,cy){const k=ZM.k,on=hwOn();
 if(on&&!HDT.done&&!(G&&G.bot))hdJob();
 const th=on&&HDT.done;ctx.imageSmoothingEnabled=th?k%HDT.q!==0:false;
 const tq=th?hwTileQ():0;
 if(tq)hwDrawTiles(cx,cy,tq,0);else blitWorld(th?HDT.cv:terrCv,cx,cy,th?HDT.q:1);
 const ch=th&&HDC.done;if(ch&&HW.cd.length)hwCreepStep(uxZooming()?1.5:3.5,cx,cy);
 ctx.imageSmoothingEnabled=ch?k%HDC.q!==0:false;
 if(tq&&ch)hwDrawTiles(cx,cy,tq,1);else blitWorld(ch?HDC.cv:creepCv,cx,cy,ch?HDC.q:1);
 ctx.imageSmoothingEnabled=ZM.hd&&k%4!==0}
// tiles in view; a missing or stale tile is painted in spare time (a few per frame, never while pinching) and the base
// map shows through until it is ready
function hwDrawTiles(cx,cy,q,c){const k=ZM.k,x0=Math.max(0,Math.floor((cx+VX0)/HWTS)),y0=Math.max(0,Math.floor((cy+VY0)/HWTS)),x1=Math.min(Math.ceil(WW/HWTS)-1,Math.floor((cx+VX1)/HWTS)),y1=Math.min(Math.ceil(WH/HWTS)-1,Math.floor((cy+VY1)/HWTS));
 const base=c?HDC.cv:HDT.cv,bq=c?HDC.q:HDT.q,busy=uxZooming(),T=ctx.getTransform();if(!c)HW.tms=0;const t0=performance.now();
 ctx.setTransform(1,0,0,1,0,0);
 for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++){let t=hwTileGet(tx,ty,q,c);
  if((!t||t.d)&&(HW.fz>0||!busy&&HW.tms<(c?4:3))){const s=performance.now();t=hwTileMake(tx,ty,q,c);HW.tms+=performance.now()-s}
  const wx=tx*HWTS,wy=ty*HWTS,X0=Math.round((wx-cx)*k+T.e),Y0=Math.round((wy-cy)*k+T.f),X1=Math.round((Math.min(WW,wx+HWTS)-cx)*k+T.e),Y1=Math.round((Math.min(WH,wy+HWTS)-cy)*k+T.f);
  if(t&&!t.d){t.u=NOW;if(t.e)continue;ctx.imageSmoothingEnabled=Math.abs(k-q)>.01;const sw=Math.min(WW,wx+HWTS)-wx,sh=Math.min(WH,wy+HWTS)-wy;ctx.drawImage(t.cv,0,0,sw*q,sh*q,X0,Y0,X1-X0,Y1-Y0);continue}
  if(t&&t.d&&!t.e){ctx.imageSmoothingEnabled=Math.abs(k-q)>.01;const sw=Math.min(WW,wx+HWTS)-wx,sh=Math.min(WH,wy+HWTS)-wy;ctx.drawImage(t.cv,0,0,sw*q,sh*q,X0,Y0,X1-X0,Y1-Y0);continue}
  ctx.imageSmoothingEnabled=true;const sw=Math.min(WW,wx+HWTS)-wx,sh=Math.min(WH,wy+HWTS)-wy;ctx.drawImage(base,wx*bq,wy*bq,sw*bq,sh*bq,X0,Y0,X1-X0,Y1-Y0)}
 ctx.setTransform(T);if(c&&HW.fz>0)HW.fz--}
// a meteor crater painted into a terrain canvas (07v_front frCraterPaint) and remembered for the zoom tiles
function hwCraterPaint(x,q,c){const r=c.r,R=Math.ceil(r*2+2),x0=Math.max(0,Math.floor((c.x-R)*q)),y0=Math.max(0,Math.floor((c.y-R)*q)),x1=Math.min(Math.floor(WW*q),Math.ceil((c.x+R)*q)),y1=Math.min(Math.floor(WH*q),Math.ceil((c.y+R)*q));
 if(x1<=x0||y1<=y0)return;const img=x.getImageData(x0,y0,x1-x0,y1-y0),RB=hwRB(img.data,x1-x0,y1-y0,x0,y0,q),s={t:'crater',x:c.x,y:c.y,r:r,l:0,v:(c.x*7+c.y*13)|0,fresh:1,x0:c.x-r*1.9,y0:c.y-r*1.2,x1:c.x+r*1.9,y1:c.y+r*1.2};
 HWP.crater(RB,s);x.putImageData(img,x0,y0);
 if(!HW.dyn.some(d=>d.x===s.x&&d.y===s.y&&d.r===s.r)){HW.dyn.push(s);hwBucket();hwTileDirty(s.x0,s.y0,s.x1,s.y1,0)}}
// finish every background job now (tests, screenshots): the HD ground, the HD creep, the zoom tiles of the next frame
function hwFinish(){if(!MAP)return;while(!HDT.done)hdJob();if(!HDC.done)hdCreepAll();hwCreepStep(1e9,ZM.cx||0,ZM.cy||0);HW.fz=2}

// ---- soft shadows: an ellipse whose darkness falls off toward the rim in dithered steps (pixel art, no blur), at scale q ----
const HWSH=new Map();
function hwShadowSpr(rx,ry,q,a){a=a||.55;const k=rx*1e4+ry*100+q*10+Math.round(a*9);let c=HWSH.get(k);if(c)return c;
 const w=(rx*2+2)*q,h=(ry*2+2)*q,cv=mkCv(w,h),x=cx2d(cv),img=x.createImageData(w,h),D=img.data;
 for(let y=0;y<h;y++)for(let i=0;i<w;i++){const nx=(i+.5-w/2)/(rx*q+.5),ny=(y+.5-h/2)/(ry*q+.5),d=nx*nx+ny*ny;if(d>=1)continue;
  const v=(1-d)*3.2+HWB[(y&3)*4+(i&3)]-.5,lv=clamp(Math.floor(v),0,3),o=(y*w+i)*4;if(v<0)continue;D[o]=8;D[o+1]=3;D[o+2]=12;D[o+3]=Math.round(255*a*[.34,.58,.8,1][lv])}
 x.putImageData(img,0,0);cv.lw=rx*2+2;cv.lh=ry*2+2;if(HWSH.size>400)HWSH.clear();HWSH.set(k,cv);return cv}

// ---- hi art registered after the plain sprites (boot): fungus nodes ----
function hiWorld(){
 const caps=[[[4.5,4.5,2]],[[3,3.5,2.3],[6,4.5,2]],[[2.5,3,2.4],[6.5,2.5,2.2],[4.5,5.5,2]]];
 for(let sz=0;sz<3;sz++){const C=caps[sz];defHi('fungus'+sz,(P,fr)=>hwFungus(P,C,fr),2)}
 defHi('fungusX',(P)=>hwFungusX(P),1)}
// a fungus node: pale stalks under glossy acid-green caps with glowing spots (they pulse: frame 1 brighter), dark gills
// beneath, a rim light, spore specks, a soft outline; same footprint as the plain sprite (1 pixel padding)
function hwFungus(P,caps,fr){const q=P.q,u=v=>(v+1)*q,stalk=['#2a2018','#6a5a40','#b8a882','#e4dcc0'],cap=['#06280e','#0e4418','#1a6a24','#2fa83f','#5ad04a','#a8f070'],
 spot=fr?['#d4ff9a','#f6ffe0']:['#9cff6a','#d4ff9a'],gill='#04160a',S=caps.slice().sort((a,b)=>a[1]-b[1]);
 for(const c of S){const x=u(c[0]-.5),y0=u(c[1]+.3),y1=u(8.2),w=Math.max(1,q*.42);
  for(let y=Math.floor(y0);y<y1;y++){const t=(y-y0)/(y1-y0),hw=w*(.8+t*.45);for(let xx=Math.floor(x-hw);xx<=Math.ceil(x+hw);xx++){const s=(xx-x)/hw;if(Math.abs(s)>1)continue;P.px(xx,y,stalk[s<-.4?3:s<.2?2:s<.7?1:0])}}}
 for(const c of S){const cx=u(c[0]-.5),cy=u(c[1]-.5),rx=c[2]*q,ry=c[2]*.8*q;
  P.ell(cx,cy,rx,ry,(x,y,nx,ny)=>{if(ny>.55)return Math.abs(Math.sin((x-cx)/q*3.2))<.35?gill:cap[0];const l=-nx*.55-ny*.85+(1-nx*nx-ny*ny)*.35+(hpDith(x,y)-.5)*.3;
   return cap[clamp(Math.floor((l+.6)*3.2),0,5)]});
  // rim light along the upper left edge, glowing spots, a glint
  P.ell(cx,cy,rx,ry,(x,y,nx,ny)=>{const d=nx*nx+ny*ny;return d>.72&&nx+ny<-.55?cap[5]:null});
  const R=mulberry32((c[0]*31+c[1]*7)|0);for(let i=0;i<2+(c[2]>2.1?1:0);i++){const a=R()*TAU,d=R()*.55,sx=cx+Math.cos(a)*rx*d,sy=cy-ry*.2+Math.sin(a)*ry*d*.6,sr=Math.max(.8,q*.32);
   P.ell(sx,sy,sr,sr*.85,spot[0]);P.px(sx-sr*.3,sy-sr*.3,spot[1]);if(fr)P.glow(sx,sy,sr*3,'#7cff4f',.35)}
  P.px(cx-rx*.45,cy-ry*.5,'#ffffff')}
 P.outline('#06120a',1);
 if(fr)for(let i=0;i<3;i++){const R=mulberry32(i*17+caps.length),x=u(1.5+R()*6),y=u(.2+R()*1.6);P.px(x,y,'#d4ff9a',.8)}}
// a picked-clean node: broken stalks and the dark stubs of caps
function hwFungusX(P){const q=P.q,u=v=>(v+1)*q;for(const x of[1.2,3.2]){P.rect(u(x-.4),u(.2),Math.max(1,q*.8),q*1.6,'#6a5a40');P.rect(u(x-.4),u(.2),Math.max(1,q*.3),q*1.6,'#b8a882');
  P.ell(u(x),u(.3),q*.9,q*.45,(xx,yy,nx,ny)=>ny<-.2?'#1a6a24':'#0e4418')}
 P.ell(u(2.2),u(1.6),q*1.6,q*.5,(x,y,nx,ny)=>nx<0?'#2a2018':'#1a140e',.8);P.outline('#06120a',1)}

// ---- ambient (renderWorld, after the ground): creep sparkles, acid pool shimmer and bubbles ----
// Below the hi-bit zoom the classic one-world-pixel versions are drawn.
const HWA={b:[],m:[],lk:'',lt:0};
function hwAmbient(cx,cy,dt){const hd=ZM.hd,ps=hd?.6:1,on=hwOn()&&ctx===wctx,u=1/ZM.k;ctx.globalCompositeOperation='lighter';
 for(const s of CSPK){s.t-=dt;if(s.t<=0){s.x=cx+VX0+Math.random()*(VX1-VX0);s.y=cy+VY0+Math.random()*(VY1-VY0);s.m=s.t=rr(.7,1.6);if(!onCreep(s.x,s.y))s.t=-1}if(s.t<=0)continue;
  const a=Math.sin(s.t/s.m*Math.PI);
  if(!on){ctx.globalAlpha=a*.8;ctx.fillStyle='#ff5fae';ctx.fillRect(hd?s.x-cx:(s.x-cx)|0,hd?s.y-cy:(s.y-cy)|0,ps,ps);continue}
  // a wet glint: one canvas pixel, a small cross at its brightest
  const x=Math.round((s.x-cx)*ZM.k)*u,y=Math.round((s.y-cy)*ZM.k)*u;ctx.globalAlpha=a*.9;ctx.fillStyle='#ff9ad0';ctx.fillRect(x,y,u,u);
  if(a>.75){ctx.globalAlpha=(a-.75)*3;ctx.fillStyle='#ffd0ec';ctx.fillRect(x-u,y,u*3,u);ctx.fillRect(x,y-u,u,u*3)}}
 for(const p of MAP.pools){const px=p.x-cx,py=p.y-cy;if(px<VX0-p.rx-4||px>VX1+p.rx+4||py<VY0-p.ry-4||py>VY1+p.ry+4)continue;
  if(!on){for(let q=0;q<3;q++){const a=NOW*(.6+q*.3)+q*2,x=px+Math.cos(a)*p.rx*.6,y=py+Math.sin(a*1.3)*p.ry*.5;ctx.globalAlpha=.5+.4*Math.sin(NOW*3+q);ctx.fillStyle='#d4ff9a';ctx.fillRect(hd?x:x|0,hd?y:y|0,ps,ps)}continue}
  // glints sliding along the reflection band (upper left), each a 4-point star that twinkles
  for(let q=0;q<3;q++){const t=(NOW*(.13+q*.05)+q*.37+p.x*.01)%1,a=-2.3+(t-.5)*1.6,d=.42+.12*Math.sin(q*2+p.y),x=px+Math.cos(a)*p.rx*d,y=py+Math.sin(a)*p.ry*d,
    tw=Math.sin(t*Math.PI)*(.55+.45*Math.sin(NOW*5+q*2.1));if(tw<=.05)continue;const sx=Math.round(x*ZM.k)*u,sy=Math.round(y*ZM.k)*u;
   ctx.globalAlpha=tw;ctx.fillStyle='#e8ffd0';ctx.fillRect(sx,sy,u,u);if(tw>.5){ctx.globalAlpha=tw*.6;ctx.fillStyle='#9cff6a';ctx.fillRect(sx-u,sy,u*3,u);ctx.fillRect(sx,sy-u,u,u*3);
    if(tw>.8){ctx.globalAlpha=tw*.3;ctx.fillRect(sx-u*2,sy,u*5,u);ctx.fillRect(sx,sy-u*2,u,u*5)}}}
  // bubbles: rise from the depths, swell and pop in a ring of droplets
  for(let q=0;q<2;q++){const per=2.2+q*.9+(p.x%7)*.1,t=((NOW+q*1.3+p.y*.07)%per)/per;if(t>.5)continue;const tt=t/.5,R=mulberry32(((NOW/per)|0)*31+q*7+(p.x|0)),
    bx=px+(R()-.5)*p.rx*1.1,by=py+(R()-.5)*p.ry*.9-tt*.6,r=.35+tt*.5;
   if(tt<.82){ctx.globalAlpha=.55;ctx.fillStyle='#b4ff96';hwRingPx(bx,by,r,u);ctx.globalAlpha=.8;ctx.fillStyle='#f0ffe0';ctx.fillRect(Math.round((bx-r*.4)*ZM.k)*u,Math.round((by-r*.45)*ZM.k)*u,u,u)}
   else{const k=(tt-.82)/.18;ctx.globalAlpha=(1-k)*.8;ctx.fillStyle='#d4ff9a';for(let i=0;i<6;i++){const a=i/6*TAU,rr2=r+k*1.4;ctx.fillRect(Math.round((bx+Math.cos(a)*rr2)*ZM.k)*u,Math.round((by+Math.sin(a)*rr2*.6)*ZM.k)*u,u,u)}}}}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
// a one-canvas-pixel ring of radius r (world units) at x,y
function hwRingPx(x,y,r,u,sq){const k=ZM.k,n=Math.max(6,Math.round(r*k*2.6)),s=sq||.8;for(let i=0;i<n;i++){const a=i/n*TAU;ctx.fillRect(Math.round((x+Math.cos(a)*r)*k)*u,Math.round((y+Math.sin(a)*r*s)*k)*u,u,u)}}

// ---- drifting motes over the world (after the units): dust, fireflies, snow, sand, embers, spray by planet look ----
const HWMO={rock:{n:18,c:['#b89ad8','#7a5a9a'],vx:[2,5],vy:[-2,2],a:.35,k:0},jungle:{n:16,c:['#d4ff6a','#9cff6a'],vx:[-3,3],vy:[-3,2],a:.8,k:1},
 ice:{n:34,c:['#ffffff','#c8e4f8'],vx:[6,12],vy:[10,18],a:.7,k:2},desert:{n:22,c:['#e0b888','#a07850'],vx:[22,40],vy:[-2,3],a:.45,k:3},
 ash:{n:24,c:['#ff8a2a','#ffc23d','#8a7a78'],vx:[-3,4],vy:[-14,-5],a:.85,k:4},ocean:{n:16,c:['#a8e0f0','#e0fbff'],vx:[-2,3],vy:[-6,-2],a:.5,k:5}};
function hwMotes(cx,cy,dt){if(!hwOn()||ctx!==wctx)return;const lk=(MAP&&MAP.look)||'rock',S=HWMO[lk]||HWMO.rock,M=HWA.m,u=1/ZM.k,w=VX1-VX0,h=VY1-VY0;
 if(HWA.lk!==lk){HWA.lk=lk;M.length=0}const n=Math.round(S.n*Math.min(1.3,w*h/(140*300)));
 while(M.length<n)M.push({x:cx+VX0+Math.random()*w,y:cy+VY0+Math.random()*h,vx:rr(S.vx[0],S.vx[1]),vy:rr(S.vy[0],S.vy[1]),t:Math.random()*4,l:rr(3,7),c:S.c[(Math.random()*S.c.length)|0],s:Math.random()<.25?2:1});
 ctx.globalCompositeOperation=S.k===4||S.k===1?'lighter':'source-over';
 for(const m of M){m.t+=dt;m.x+=m.vx*dt;m.y+=m.vy*dt;if(S.k===2||S.k===5)m.x+=Math.sin(m.t*1.7+m.l)*dt*4;
  let x=m.x-cx,y=m.y-cy;if(m.t>m.l||x<VX0-4||x>VX1+4||y<VY0-4||y>VY1+4){m.t=0;m.l=rr(3,7);m.x=cx+VX0+Math.random()*w;m.y=cy+VY0+Math.random()*h;x=m.x-cx;y=m.y-cy}
  let a=Math.min(1,m.t*1.5,(m.l-m.t)*1.5)*S.a;if(S.k===1)a*=Math.max(0,Math.sin(m.t*2.2+m.l*3));if(S.k===4)a*=.6+.4*Math.sin(m.t*13+m.l);if(a<=.02)continue;
  const sx=Math.round(x*ZM.k)*u,sy=Math.round(y*ZM.k)*u,sz=u*m.s;ctx.globalAlpha=a;ctx.fillStyle=m.c;
  if(S.k===3)ctx.fillRect(sx-sz*2,sy,sz*3,sz);else ctx.fillRect(sx,sy,sz,sz);
  if(S.k===1&&a>.5){ctx.globalAlpha=(a-.5)*.5;ctx.fillRect(sx-u,sy,u*3,u);ctx.fillRect(sx,sy-u,u,u*3)}}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}

// ===================== HI-BIT FX =====================
// Drawing only: the effects keep their game-side calls and their Math.random use exactly as before (so the game's random
// sequence and every outcome are unchanged); extra visual layers use their own generator (hwR). Below the hi-bit zoom
// (or on other layers) the classic one-world-pixel effects are drawn.
let HWRS=0x2545f491;function hwR(){HWRS^=HWRS<<13;HWRS^=HWRS>>>17;HWRS^=HWRS<<5;return(HWRS>>>0)/4294967296}
function hwFxOn(){return ctx===wctx&&hwOn()}
// pooled visual effects: k 1 explosion, 2 acid splash, 3 muzzle flash, 4 orbital strike column, 5 hit spark, 6 goo burst
const HWX=[];for(let i=0;i<64;i++)HWX.push({k:0,x:0,y:0,r:0,t:1,m:1,a:0,s:0});let hwxH=0;
function hwFx(k,x,y,r,m,a){if(typeof SPX!=='undefined'&&SPX)return;const o=HWX[hwxH];hwxH=(hwxH+1)%HWX.length;o.k=k;o.x=x;o.y=y;o.r=r;o.t=0;o.m=m;o.a=a||0;o.s=(hwR()*1e6)|0}
function hwFxUpd(dt){for(const o of HWX)if(o.t<o.m)o.t+=dt}
function hwFxReset(){for(const o of HWX)o.t=o.m}

// ---- cached FX sprites (painted per pixel at scale q; lw/lh = world size) ----
const HWFS=new Map();
function hwFsGet(key,w,h,q,paint){let c=HWFS.get(key);if(c)return c;const W=Math.max(1,Math.ceil(w*q)),H=Math.max(1,Math.ceil(h*q)),cv=mkCv(W,H),x=cx2d(cv),img=x.createImageData(W,H);
 paint(img.data,W,H,q);x.putImageData(img,0,0);cv.lw=W/q;cv.lh=H/q;if(HWFS.size>600){const it=HWFS.keys();for(let i=0;i<200;i++)HWFS.delete(it.next().value)}HWFS.set(key,cv);return cv}
function hwPut(D,W,i,c,a){const o=i*4;D[o]=c[0];D[o+1]=c[1];D[o+2]=c[2];D[o+3]=a===undefined?255:a}
// smooth value noise on a 1-unit lattice (seeded), for fire and smoke
function hwVN(x,y,s){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),a=hwHash(ix+s,iy),b=hwHash(ix+1+s,iy),c=hwHash(ix+s,iy+1),d=hwHash(ix+1+s,iy+1);
 return(a+(b-a)*sx)*(1-sy)+(c+(d-c)*sx)*sy}
const HWFIRE=['#3a0a10','#7a1408','#c0300c','#ff6a1a','#ffa030','#ffd658','#fff6c8','#ffffff'].map(hex2rgb),HWSMK=['#120c16','#221a28','#352c3c','#4c4252','#665c6a'].map(hex2rgb);
// fireball frame f of F for radius R: a boiling ball, white-hot core, cooling to a ragged red-black rim with holes late
function hwFireSpr(R,f,F,q){return hwFsGet('fb'+R+'_'+f+'_'+q,R*2+2,R*2+2,q,(D,W,H)=>{const t=f/(F-1),rad=R*(.5+.5*Math.sqrt(t)),cx=W/2,cy=H/2,s=R*13+f;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const wx=(x+.5-cx)/q,wy=(y+.5-cy)/q,d=Math.hypot(wx,wy*1.08)/rad;if(d>1.25)continue;
  const n=hwVN(wx*1.1/Math.max(1,R*.22)+t*1.7,wy*1.1/Math.max(1,R*.22)-t*2.3,s)*.7+hwVN(wx*2.6/Math.max(1,R*.22),wy*2.6/Math.max(1,R*.22),s+9)*.3;
  let h=(1-d)*1.35+(n-.5)*.9-t*.95+(-wx-wy)/(rad*6);if(h<=0)continue;const dth=HWB[(y&3)*4+(x&3)]-.5;
  const k=clamp(Math.floor(h*6.2+dth),0,7);if(k===0&&t>.5&&n<.45)continue;hwPut(D,W,y*W+x,k<1&&t>.4?HWSMK[1]:HWFIRE[k])}})}
// smoke puff (radius R): a lumpy grey-violet ball lit from the upper left, dithered rim
function hwSmokeSpr(R,v,q){return hwFsGet('sm'+R+'_'+v+'_'+q,R*2+2,R*2+2,q,(D,W,H)=>{const cx=W/2,cy=H/2;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const wx=(x+.5-cx)/q,wy=(y+.5-cy)/q,n=hwVN(wx/Math.max(.8,R*.35),wy/Math.max(.8,R*.35),v*31+R),d=Math.hypot(wx,wy)/R+(n-.5)*.5;
  const dth=HWB[(y&3)*4+(x&3)];if(d>1||(d>.82&&dth>(1-d)*5.5))continue;const l=(-wx-wy*1.2)/(R*1.6)+(1-d)*.4+(n-.5)*.4;hwPut(D,W,y*W+x,HWSMK[clamp(Math.floor((l+.35)*3.4+dth-.5),0,4)])}})}
// a soft additive light disc (radius R, colour c): dithered steps
function hwGlowSpr(R,c,q){return hwFsGet('gl'+R+c+'_'+q,R*2+2,R*2+2,q,(D,W,H)=>{const C=hex2rgb(c),cx=W/2,cy=H/2;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const d=Math.hypot(x+.5-cx,y+.5-cy)/(R*q);if(d>=1)continue;const v=(1-d)*(1-d)*7.5+HWB[(y&3)*4+(x&3)]-.5,lv=clamp(Math.floor(v),0,7);if(v<.5)continue;
  hwPut(D,W,y*W+x,C,[10,24,44,72,108,150,196,240][lv])}})}
// muzzle flash: a forward cone with side spikes (frame f 0/1), facing right; drawn mirrored for the left
function hwMuzzleSpr(L,f,q){return hwFsGet('mz'+L+'_'+f+'_'+q,L+2,L*.9+1,q,(D,W,H)=>{const cy=H/2,x0=q;const C=[hex2rgb('#ff7a1a'),hex2rgb('#ffc23d'),hex2rgb('#fff1a0'),[255,255,255]];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const wx=(x+.5-x0)/q,wy=(y+.5-cy)/q;let v=-1;
  if(wx>=0&&wx<=L){const hw=(1-wx/L)*(f?.55:.75)*(L*.32)+.15;if(Math.abs(wy)<=hw)v=(1-Math.abs(wy)/hw)*1.4+(1-wx/L)*1.6}
  if(Math.abs(wx-L*.18)<.35/q*q*.3+.18&&Math.abs(wy)<L*(f?.42:.3))v=Math.max(v,1.2-Math.abs(wy)/(L*.45));
  if(v<0)continue;hwPut(D,W,y*W+x,C[clamp(Math.floor(v*1.6+HWB[(y&3)*4+(x&3)]-.3),0,3)])}})}
// a round blob (acid, glob, shell): dark rim, lit body, bright glint; P = 4 colours dark..light
function hwBlobSpr(R,P,q){return hwFsGet('bl'+R+P.join('')+'_'+q,R*2+1,R*2+1,q,(D,W,H)=>{const C=P.map(hex2rgb),cx=W/2,cy=H/2,r=R*q;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const nx=(x+.5-cx)/r,ny=(y+.5-cy)/r,d=nx*nx+ny*ny;if(d>1)continue;const l=-nx*.6-ny*.8+(1-d)*.5;
  hwPut(D,W,y*W+x,d>.7&&l<.2?C[0]:C[clamp(Math.floor((l+.6)*2),1,3)])}
 const gx=Math.floor(cx-r*.35),gy=Math.floor(cy-r*.4);if(gx>=0&&gy>=0)hwPut(D,W,gy*W+gx,[255,255,255])})}

// ---- drawing the pooled effects (fxDraw, above the units) ----
function hwFxDraw(cx,cy){const k=ZM.k,u=1/k,sn=v=>Math.round(v*k)/k;
 for(const o of HWX){if(o.t>=o.m)continue;const x=o.x-cx,y=o.y-cy,p=o.t/o.m;if(x<VX0-40||x>VX1+40||y<VY0-60||y>VY1+40)continue;
  if(o.k===1){// explosion: flash, ground light, fireball, shock ring, smoke
   const R=o.r<=5?4:o.r<=8?7:o.r<=12?11:16,q=hiQ(),tf=o.t/.42;
   ctx.globalCompositeOperation='lighter';
   if(o.t<.5){const g=hwGlowSpr(Math.round(R*1.6),'#ff7a1a',q);ctx.globalAlpha=(1-o.t/.5)*.55;ctx.drawImage(g,sn(x-g.lw/2),sn(y+R*.2-g.lh/2),g.lw,g.lh)}
   if(o.t<.07){const g=hwGlowSpr(Math.round(R*1.2),'#fff6c8',q);ctx.globalAlpha=1-o.t/.07;ctx.drawImage(g,sn(x-g.lw/2),sn(y-g.lh/2),g.lw,g.lh)}
   ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
   // smoke puffs rise and spread from a quarter in
   if(o.t>.12){const n=2+(R>7?2:0)+(R>11?1:0),st=(o.t-.12)/(o.m-.12);for(let i=0;i<n;i++){const h1=hwHash(o.s+i,3),h2=hwHash(o.s+i,9),a=h1*TAU,dd2=R*(.3+.5*h2)*(.6+st),
     px=x+Math.cos(a)*dd2+st*R*.3,py=y+Math.sin(a)*dd2*.6-st*(R*1.1+6)-R*.2,pr=Math.max(2,Math.round(R*(.32+.2*h2)*(.7+st*.7)));const sp=hwSmokeSpr(Math.min(9,pr),(o.s+i)%3,q);
     ctx.globalAlpha=Math.min(1,(1-st)*1.5)*.7;ctx.drawImage(sp,sn(px-sp.lw/2),sn(py-sp.lh/2),sp.lw,sp.lh)}ctx.globalAlpha=1}
   if(tf<1){const f=Math.min(5,Math.floor(tf*6)),fb=hwFireSpr(R,f,6,q);ctx.drawImage(fb,sn(x-fb.lw/2),sn(y-fb.lh/2-tf*R*.3),fb.lw,fb.lh)}
}
  else if(o.k===2||o.k===6){// acid splash / goo burst: a crown of droplets thrown out and down, a fading ring
   const C=o.k===2?['#2fa83f','#7cff4f','#d4ff9a']:['#7a2a72','#ff5fae','#ffd0ec'],n=8+Math.min(8,o.r|0);ctx.globalAlpha=1-p*.7;
   for(let i=0;i<n;i++){const a=i/n*TAU+hwHash(o.s,i)*.5,sp=o.r*(.5+hwHash(o.s+i,7)*.8)*(.4+p*1.1),dx=Math.cos(a)*sp,dy=Math.sin(a)*sp*.55-Math.sin(p*Math.PI)*o.r*.35;
    const sx=sn(x+dx),sy=sn(y+dy);ctx.fillStyle=C[1];ctx.fillRect(sx,sy,u*2,u*2);ctx.fillStyle=C[2];ctx.fillRect(sx,sy,u,u);ctx.fillStyle=C[0];ctx.fillRect(sx,sy+u*2,u*2,u)}
   ctx.globalAlpha=(1-p)*.7;ctx.fillStyle=C[1];hwRingPx(x,y,o.r*(.3+p*.8),u);ctx.globalAlpha=1}
  else if(o.k===3){// muzzle flash: cone + spikes, additive, two frames
   const L=o.r,f=o.t<o.m*.5?0:1,sp=hwMuzzleSpr(L,f,hiQ()),dir=o.a<0?-1:1;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=1;
   ctx.save();ctx.translate(sn(x),sn(y));ctx.scale(dir,1);ctx.drawImage(sp,-1/hiQ(),-sp.lh/2,sp.lw,sp.lh);ctx.restore();
   const g=hwGlowSpr(Math.round(L*.9),'#ffc23d',hiQ());ctx.globalAlpha=.5;ctx.drawImage(g,sn(x+dir*L*.3-g.lw/2),sn(y-g.lh/2),g.lw,g.lh);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
  else if(o.k===4){// orbital strike: a column of light from the sky, a ground flare, a wide shock ring
   ctx.globalCompositeOperation='lighter';const a=1-p,w=o.r*(.35+.65*(1-p)),top=VY0-4;
   ctx.globalAlpha=a*.35;ctx.fillStyle='#4fe3ff';ctx.fillRect(sn(x-w),top,sn(w*2),y-top);ctx.globalAlpha=a*.55;ctx.fillStyle='#c9f8ff';ctx.fillRect(sn(x-w*.45),top,sn(w*.9),y-top);
   ctx.globalAlpha=a;ctx.fillStyle='#ffffff';ctx.fillRect(sn(x-w*.12),top,Math.max(u*2,sn(w*.24)),y-top);
   const g=hwGlowSpr(Math.round(o.r*1.4),'#4fe3ff',hiQ());ctx.globalAlpha=a;ctx.drawImage(g,sn(x-g.lw/2),sn(y-g.lh/2),g.lw,g.lh);
   ctx.globalAlpha=a*.9;ctx.fillStyle='#c9f8ff';hwRingPx(x,y,o.r*(.6+p*2.4),u);ctx.globalAlpha=a*.5;hwRingPx(x,y,o.r*(.4+p*1.6),u);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
  else if(o.k===5){// hit spark: a white star with orange arms
   ctx.globalCompositeOperation='lighter';const s=sn(x),t=sn(y),L=Math.max(1,Math.round((1-p)*o.r*k))*u;ctx.globalAlpha=1-p;ctx.fillStyle='#ffc23d';ctx.fillRect(s-L,t,L*2+u,u);ctx.fillRect(s,t-L,u,L*2+u);
   ctx.fillStyle='#ffffff';ctx.fillRect(s-u,t,u*3,u);ctx.fillRect(s,t-u,u,u*3);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}}}

// ---- projectiles: tracers, acid blobs, dart spines, spores, globs, shells (drawn in canvas pixels along their flight) ----
function hwProjDraw(cx,cy,i,x,y){const k=ZM.k,u=1/k,sn=v=>Math.round(v*k)/k,K=QK[i];let dx=QX[i]-QOX[i],dy=QY[i]-QOY[i],L=Math.hypot(dx,dy);
 if(L<.01){dx=QTX[i]-QSX[i];dy=QTY[i]-QSY[i];L=Math.hypot(dx,dy)||1}const ux=dx/L,uy=dy/L,px=sn(x),py=sn(y),q=hiQ();
 // a line of canvas pixels back along the flight: n pixels from the head, colour by position
 // a trail back along the flight in len world px, one span-line per colour band (tail first, fading)
 const trail=(len,cols,w)=>{const n=cols.length;for(let j=n-1;j>=0;j--){const a=len*(j+1)/n,b=len*j/n;ctx.fillStyle=cols[j];ctx.globalAlpha=1-j/n*.7;hwSpan(x-ux*a,y-uy*a,x-ux*b,y-uy*b,w)}ctx.globalAlpha=1};
 switch(K){
 case 5:ctx.globalCompositeOperation='lighter';ctx.fillStyle='#ff7a1a';ctx.globalAlpha=.55;hwSpan(x-ux*4.5,y-uy*4.5,x-ux*2,y-uy*2,1);ctx.fillStyle='#ffe14d';ctx.globalAlpha=1;hwSpan(x-ux*2,y-uy*2,x,y,1);
  ctx.fillStyle='#ffffff';ctx.fillRect(px,py,u*2,u);ctx.globalCompositeOperation='source-over';break;
 case 2:trail(3.2,['#ffb3dc','#a46ad6','#6a3a96','#3a1a5a'],1.4);ctx.fillStyle='#ffffff';ctx.fillRect(px,py,u,u);break;
 case 1:case 4:{const R=K===4?1.6:1.05,sp=hwBlobSpr(R,K===4?['#0b3a14','#1f5e2e','#7cff4f','#d4ff9a']:['#0e4418','#2fa83f','#7cff4f','#e0ffc0'],q),wob=K===4?1+Math.sin(NOW*18+i)*.12:1;
  for(let j=1;j<=3;j++){ctx.globalAlpha=.7-j*.18;ctx.fillStyle=j===1?'#7cff4f':'#2fa83f';ctx.fillRect(sn(x-ux*(j*1.3+R)),sn(y-uy*(j*1.3+R)+(j&1)*.3),u*(4-j)*.7+u,u*(4-j)*.7+u)}ctx.globalAlpha=1;
  ctx.drawImage(sp,sn(x-sp.lw*wob/2),sn(y-sp.lh/wob/2),sp.lw*wob,sp.lh/wob);break}
 case 3:{ctx.globalCompositeOperation='lighter';const g=hwGlowSpr(3,'#7cff4f',q);ctx.globalAlpha=.6+.3*Math.sin(NOW*14+i);ctx.drawImage(g,sn(x-g.lw/2),sn(y-g.lh/2),g.lw,g.lh);ctx.globalAlpha=1;
  for(let j=0;j<3;j++){const a=NOW*6+j*2.1+i;ctx.fillStyle='#d4ff9a';ctx.fillRect(sn(x+Math.cos(a)*1.6),sn(y+Math.sin(a)*1.1),u,u)}ctx.globalCompositeOperation='source-over';
  const sp=hwBlobSpr(1,['#1f5e2e','#7cff4f','#d4ff9a','#f6ffe0'],q);ctx.drawImage(sp,sn(x-sp.lw/2),sn(y-sp.lh/2),sp.lw,sp.lh);break}
 case 6:{ctx.globalCompositeOperation='lighter';trail(3.5,['#ffc23d','#ff7a1a','#a33a10'],1.6);const g=hwGlowSpr(2,'#ff7a1a',q);ctx.globalAlpha=.8;ctx.drawImage(g,sn(x-g.lw/2),sn(y-g.lh/2),g.lw,g.lh);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  const sp=hwBlobSpr(.9,['#1a1418','#4a3a34','#8a7060','#e0d0b0'],q);ctx.drawImage(sp,sn(x-sp.lw/2),sn(y-sp.lh/2),sp.lw,sp.lh);break}}}

// ---- particles: snapped to canvas pixels; glowing ones get a faint halo, droplets a highlight ----
function hwPartsDraw(cx,cy,add){const k=ZM.k,u=1/k,vt=fogView();
 for(let i=0;i<NP;i++){if(PL[i]<=0||(PTY[i]===1)!==add)continue;const x=PX[i]-cx,y=PY[i]-cy;if(x<VX0-4||y<VY0-4||x>VX1+4||y>VY1+4)continue;if(vt>=0&&!fogSees(vt,PX[i],PY[i]))continue;
  const lf=PL[i]/PML[i],big=PSZ[i]>1&&lf>.3,n=Math.max(1,Math.round((big?.9:.55)*k*.6)),s=n*u,sx=Math.round(x*k)*u,sy=Math.round(y*k)*u;ctx.fillStyle=PC[i];
  // glowing: a core with short soft arms (a twinkle), a white heart while young
  if(add){const a=Math.min(1,lf*1.6);ctx.globalAlpha=a;ctx.fillRect(sx,sy,s,s);if(big&&lf>.5){const L=Math.max(1,n>>1)*u;ctx.globalAlpha=a*.45;ctx.fillRect(sx-L,sy+u*(n>>1),s+L*2,u);ctx.fillRect(sx+u*(n>>1),sy-L,u,s+L*2);
   if(lf>.75){ctx.fillStyle='#ffffff';ctx.globalAlpha=a*.8;ctx.fillRect(sx+u*(n>>1),sy+u*(n>>1),u,u)}}}
  else{ctx.fillRect(sx,sy,s,s);if(PGR[i]>0&&n>1){ctx.globalAlpha=.7;ctx.fillStyle='#ffffff';ctx.fillRect(sx,sy,u,u);ctx.globalAlpha=1}}}
 if(add)ctx.globalAlpha=1}

// ---- decals: hand-painted splats per kind (0 brood goo, 1 acid burn, 2 scorch, 3 VERTX blood), 3 sizes, at scale q ----
const HWDP=[['#2a0a26','#4e1446','#7a2a72','#b8337f','#ff8fd0'],['#081a0c','#123b1c','#1f5e2e','#3a8a3a','#9cff6a'],['#050304','#0e0a0c','#1c1418','#2e2428','#ff7a1a'],['#1a0806','#3a120c','#5a1c10','#7a2a18','#c05a3a']];
function hwDecSpr(k,q){const kind=(k/3)|0,v=k%3,s=7+v*2;return hwFsGet('dc'+k+'_'+q,s+2,s+2,q,(D,W,H)=>{const C=HWDP[kind].map(hex2rgb),cx=W/2,cy=H/2,R=mulberry32(k*977+13),r=s*.42;
 // blobs: a main body and satellites, splatter droplets flung outward
 const B=[[0,0,r*.62]];for(let i=0;i<3+v;i++){const a=R()*TAU,d=r*(.35+R()*.4);B.push([Math.cos(a)*d,Math.sin(a)*d*.62,r*(.18+R()*.22)])}
 const S=[];for(let i=0;i<6+v*3;i++){const a=R()*TAU,d=r*(.75+R()*.5);S.push([Math.cos(a)*d,Math.sin(a)*d*.6,.25+R()*.3])}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const wx=(x+.5-cx)/q,wy=(y+.5-cy)/q;let f=0,nx=0,ny=0;
  for(const b of B){const dx=(wx-b[0])/b[2],dy=(wy-b[1])/(b[2]*.68),e=1-(dx*dx+dy*dy);if(e>f){f=e;nx=dx;ny=dy}}
  let drop=0;for(const b of S){const dx=wx-b[0],dy=(wy-b[1])/.7;if(dx*dx+dy*dy<b[2]*b[2])drop=1}
  if(f<=0&&!drop)continue;const dth=HWB[(y&3)*4+(x&3)]-.5;
  if(kind===2){// scorch: a black heart, a burnt brown ring, a few embers
   const c=f>.55?C[0]:f>.25?C[1]:f>0?C[2]:C[1];if(f>0&&f<.2&&dth>.2)continue;hwPut(D,W,y*W+x,c,f>.25?235:170);if(v===2&&f>.5&&hwHash(x,y+k)>.985)hwPut(D,W,y*W+x,C[4]);continue}
  if(kind===1){// acid burn: a pitted green crust, a bright wet rim, a darker eaten centre
   const c=drop?C[3]:f>.75?C[0]:f>.45?(hwHash(x>>1,y>>1)>.7?C[1]:C[2]):f>.12?C[3]:C[4];hwPut(D,W,y*W+x,c,f>.12||drop?235:200);continue}
  // goo / blood: a wet pool lit from the upper left, a glossy highlight, darker edge
  const l=-nx*.4-ny*.55+f*.6+dth*.3;let c=drop?C[2]:f<.18?C[1]:C[clamp(Math.floor((l+.2)*2.4),1,3)];if(f>.5&&nx<-.1&&ny<-.25&&nx>-.55&&ny>-.7)c=C[4];hwPut(D,W,y*W+x,c,235)}})}
// beams (rails, arcs, the strike): a soft wide glow, a bright core one canvas pixel wide, a flaring star where they land
function hwBeamsDraw(cx,cy){const k=ZM.k,u=1/k;ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
 for(const b of BM){if(b.t<=0)continue;const a=Math.min(1,b.t/b.m*1.5),x0=b.x0-cx,y0=b.y0-cy,x1=b.x1-cx,y1=b.y1-cy;
  ctx.strokeStyle=b.c;ctx.globalAlpha=a*.28;ctx.lineWidth=u*5;ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();
  ctx.globalAlpha=a*.8;ctx.lineWidth=u*2.2;ctx.stroke();ctx.strokeStyle='#ffffff';ctx.globalAlpha=a*(b.t>b.m*.4?1:.5);ctx.lineWidth=u;ctx.stroke();
  if(b.t>b.m*.45){const sx=Math.round(x1*k)*u,sy=Math.round(y1*k)*u,L=Math.round(3+a*4)*u;ctx.globalAlpha=a;ctx.fillStyle=b.c;ctx.fillRect(sx-L,sy,L*2+u,u);ctx.fillRect(sx,sy-L,u,L*2+u);
   ctx.fillStyle='#ffffff';ctx.fillRect(sx-u,sy-u,u*3,u*3)}}
 ctx.globalAlpha=1;ctx.lineCap='butt';ctx.globalCompositeOperation='source-over'}

// ---- meteors (07v): soft shadow, pixel target rings, a fire and smoke trail; the shower before the fall ----
function hwMetDraw(m,f,gx,gy,x,y,sr,sy){if(!hwFxOn())return false;const k=ZM.k,u=1/k,q=hiQ(),sn=v=>Math.round(v*k)/k;
 const sh=hwShadowSpr(sr,sy,q,.5);ctx.globalAlpha=.3+.6*f;ctx.drawImage(sh,sn(gx-sh.lw/2),sn(gy-sh.lh/2),sh.lw,sh.lh);ctx.globalAlpha=1;
 if(f>.25){const blink=((NOW*8)|0)%2,R=m.big?FRMET.rB:FRMET.rS+4;ctx.globalAlpha=Math.min(1,(f-.25)*1.4);ctx.fillStyle=blink?'#ff3b4a':'#ffc23d';hwRingPx(gx,gy,R,u,.6);
  ctx.globalAlpha*=.4;hwRingPx(gx,gy,R+u*2,u,.6);if(m.big){ctx.globalAlpha=Math.min(1,(f-.25)*1.4);hwRingPx(gx,gy,Math.round(FRMET.rB*.5),u,.6)}
  // crosshair ticks turning on the ring
  ctx.globalAlpha=Math.min(1,(f-.25)*1.4);for(let i=0;i<4;i++){const a=i*Math.PI/2+NOW*.8;for(let j=0;j<3;j++)ctx.fillRect(sn(gx+Math.cos(a)*(R+1+j*u*2)),sn(gy+Math.sin(a)*(R+1+j*u*2)*.6),u*2,u*2)}ctx.globalAlpha=1}
 // the trail: smoke puffs left behind along the fall line, a hot glow around the stone
 const dx=x-gx+Math.sin(m.a)*0,dy=y-gy,L=Math.hypot(x-gx,y-gy)||1,ux=(x-gx)/L,uy=(y-gy)/L,n=m.big?7:4;
 for(let i=n;i>=1;i--){const d=i*(m.big?7:5),px=x+ux*d,py=y+uy*d-(m.big?2:1),sp=hwSmokeSpr(Math.max(2,Math.round((m.big?4:2)+i*.6)),(i+(m.x|0))%3,q);
  ctx.globalAlpha=(1-i/(n+1))*.55;ctx.drawImage(sp,sn(px-sp.lw/2+Math.sin(NOW*3+i)*.5),sn(py-sp.lh/2),sp.lw,sp.lh)}ctx.globalAlpha=1;
 ctx.globalCompositeOperation='lighter';const g=hwGlowSpr(m.big?16:7,'#ff7a1a',q);ctx.globalAlpha=.45+.45*f;ctx.drawImage(g,sn(x-g.lw/2),sn(y-g.lh/2),g.lw,g.lh);
 const g2=hwGlowSpr(m.big?8:4,'#ffe14d',q);ctx.globalAlpha=.5*f;ctx.drawImage(g2,sn(x-g2.lw/2),sn(y-g2.lh/2),g2.lw,g2.lh);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';return true}
function hwShower(n){if(!hwFxOn())return false;const k=ZM.k,u=1/k,w=Math.max(1,VX1-VX0),h=Math.max(1,VY1-VY0);ctx.globalCompositeOperation='lighter';
 for(let i=0;i<n;i++){const T=NOW*.7+i*.31,kk=Math.floor(T),p=T-kk,sx=VX0+hsh(kk*7+i,3)*w,sy=VY0+hsh(kk*13+i,5)*h*.45,hx=sx+p*70,hy=sy+p*46,a=1-p,len=Math.round(28*k);
  for(let j=len;j>=0;j--){const t=j/len;ctx.globalAlpha=(1-t)*a*.9;ctx.fillStyle=t<.08?'#fff1cc':t<.3?'#ffc23d':'#ff7a1a';const X=Math.round((hx-t*28*.84)*k)*u,Y=Math.round((hy-t*28*.55)*k)*u;ctx.fillRect(X,Y,u,u)}
  ctx.globalAlpha=a;ctx.fillStyle='#ffffff';const X=Math.round(hx*k)*u,Y=Math.round(hy*k)*u;ctx.fillRect(X-u,Y,u*3,u);ctx.fillRect(X,Y-u,u,u*3);
  const g=hwGlowSpr(3,'#ffc23d',hiQ());ctx.globalAlpha=a*.7;ctx.drawImage(g,hx-g.lw/2,hy-g.lh/2,g.lw,g.lh)}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';return true}

// ---- searchlight (07j): the shaft from the lamp to the ground as a cached tapered strip, a soft pool of light where it lands ----
let HWSHC=null;
function hwShaftCv(){if(HWSHC)return HWSHC;const W=64,H=16,c=mkCv(W,H),x=cx2d(c),img=x.createImageData(W,H),D=img.data;
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const t=i/(W-1),hw=.08+t*.92,e=Math.abs((j+.5)/H*2-1);if(e>hw)continue;const a=(1-t)*(1-t)*(1-Math.pow(e/hw,3)*.7);const o=(j*W+i)*4;D[o]=255;D[o+1]=244;D[o+2]=214;D[o+3]=a*255}
 x.putImageData(img,0,0);return HWSHC=c}
function hwShaft(lx,ly,gx,gy,a,px,py,dark){const c=hwShaftCv(),L=Math.hypot(gx-lx,gy-ly)||1,an=Math.atan2(gy-ly,gx-lx);
 ctx.save();ctx.globalCompositeOperation='lighter';const sm=ctx.imageSmoothingEnabled;ctx.imageSmoothingEnabled=true;ctx.globalAlpha=Math.min(1,a);ctx.translate(lx,ly);ctx.rotate(an);ctx.drawImage(c,0,-6,L,12);
 ctx.restore();ctx.imageSmoothingEnabled=sm;
 // the lit pool on the ground: a dithered ellipse that breathes with the lamp
 const g=hwShadowSpr(9,5,hiQ(),.9);ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.min(1,(.1+.03*Math.sin(NOW*7))*dark);
 const t=hwPoolTint(g);ctx.drawImage(t,px-t.lw/2,py-t.lh/2,t.lw,t.lh);ctx.restore()}
// a warm-white copy of a soft shadow sprite (its alpha steps make a dithered light pool)
const HWPT=new WeakMap();function hwPoolTint(c){let t=HWPT.get(c);if(t)return t;t=tintC(c,'#fff1cc');t.lw=c.lw;t.lh=c.lh;HWPT.set(c,t);return t}

// ---- DOMINION (07i): the crimson tint over the same hi-bit frame the unit is drawn with, and a ring of embers ----
const HWDT=new WeakMap();
function hwDomTint(s,fr,left,x,yy,t,e){if(!(typeof hiOn==='function'&&hiOn(s)))return false;const c0=hiS(s,fr,left,false);let c=HWDT.get(c0);if(!c){c=tintC(c0,'#ff5fae');HWDT.set(c0,c)}
 const k=ZM.k,u=1/k;ctx.globalAlpha=.3+.2*Math.sin(t*8+e.id);ctx.drawImage(c,hiR(x-s.w/2),hiR(yy+1-s.h+1),s.w,s.h);ctx.globalAlpha=1;
 // embers circling the feet, a small crown of three pixels above the head
 ctx.globalCompositeOperation='lighter';for(let i=0;i<6;i++){const a=t*1.6+i/6*TAU+e.id,r=e.r+2,ex=x+Math.cos(a)*r,ey=yy+Math.sin(a)*r*.45-1,fl=.5+.5*Math.sin(t*9+i*2);
  ctx.globalAlpha=fl;ctx.fillStyle=i%2?'#ff5fae':'#ffb3dc';ctx.fillRect(Math.round(ex*k)*u,Math.round(ey*k)*u,u*2,u*2)}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 const sy=yy-s.h-3+Math.sin(t*4),blink=((t*4+e.id)|0)%4,cx=Math.round(x*k)*u,cy=Math.round(sy*k)*u,p=Math.max(1,Math.round(k*.6))*u;ctx.fillStyle=blink?'#ff5fae':'#ffb3dc';
 ctx.fillRect(cx-p*2,cy,p,p*2);ctx.fillRect(cx-p*.5,cy-p,p,p*3);ctx.fillRect(cx+p,cy,p,p*2);ctx.fillRect(cx-p*2,cy+p*2,p*4,p);ctx.fillStyle='#ffffff';ctx.fillRect(cx-p*.5+u*0,cy-p,u,u);return true}
// a filled disc of radius r world pixels at the current hi scale, rim dithered (the seedstone's heat trail, 01b)
function hwDiscSpr(r,col){const q=hiQ(),rq=Math.max(.5,Math.round(r*2)/2);return hwFsGet('dk'+rq+col+'_'+q,rq*2+1,rq*2+1,q,(D,W,H)=>{const C=hex2rgb(col),cx=W/2,cy=H/2,R=rq*q;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const d=Math.hypot(x+.5-cx,y+.5-cy)/R;if(d>1)continue;if(d>.86&&HWB[(y&3)*4+(x&3)]>(1-d)*7)continue;hwPut(D,W,y*W+x,C)}})}

// a line in canvas pixels drawn as runs (one rect per row of a shallow line, per column of a steep one): crisp and cheap;
// w = thickness in canvas pixels
function hwSpan(x0,y0,x1,y1,w){const k=ZM.k,u=1/k;let ax=Math.round(x0*k),ay=Math.round(y0*k),bx=Math.round(x1*k),by=Math.round(y1*k);const dx=bx-ax,dy=by-ay,t=Math.max(1,Math.round(w||1))*u;
 if(Math.abs(dx)>=Math.abs(dy)){if(dx<0){let tx=ax;ax=bx;bx=tx;tx=ay;ay=by;by=tx}const n=Math.abs(by-ay)+1,sy=by>=ay?1:-1;let xs=ax;
  for(let i=0;i<n;i++){const xe=i===n-1?bx+1:Math.round(ax+(bx-ax+1)*(i+1)/n);ctx.fillRect(xs*u,(ay+i*sy)*u,Math.max(1,xe-xs)*u,t);xs=xe}}
 else{if(dy<0){let tx=ax;ax=bx;bx=tx;tx=ay;ay=by;by=tx}const n=Math.abs(bx-ax)+1,sx=bx>=ax?1:-1;let ys=ay;
  for(let i=0;i<n;i++){const ye=i===n-1?by+1:Math.round(ay+(by-ay+1)*(i+1)/n);ctx.fillRect((ax+i*sx)*u,ys*u,t,Math.max(1,ye-ys)*u);ys=ye}}}
