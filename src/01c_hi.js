// ===================== 01c_hi: HI-BIT art toolkit =====================
// Any sprite can carry a hand-detailed version (s.hiF) that is PAINTED AT THE SCREEN'S OWN RESOLUTION: a painter function
// fn(P,fr) draws frame fr into P, an HP of (s.w*q) x (s.h*q) pixels, where q = canvas pixels per world pixel at the current
// zoom (2..HIQX=6; 3 on most phones at the default zoom). The result is drawn into the same footprint (s.w x s.h world pixels), so every painted
// pixel is a real screen pixel at every zoom: true 1:1 pixel art, no blur, no uneven pixels. Frames are painted lazily per q
// and cached (hiWarm paints ahead in spare time). Hit boxes and anchors never change: only the look does. The UI layer
// (icons, ship screen) and zoom levels below 2 keep the plain pixel sprite.
//
// Painting: P.q is the scale; P.u(v) = v*q converts world pixels to hi pixels. Colours are '#rrggbb', [r,g,b] or PAL letters.
//   defHi('marine',(P,fr)=>{const q=P.q; P.ell(P.u(4),P.u(3),P.u(2),P.u(2.5),(x,y,nx,ny)=>...); P.px(...); P.shade(); P.outline()},2);
//   P.ell / P.rect / P.poly / P.line / P.px / P.glow / P.blit draw; a colour may be a function (x,y[,nx,ny]) -> colour.
//   hpBase(name,fr,q): the plain frame scaled to q (nearest) as a starting point; hpRamp(base,n): a hue-shifted tone ramp.
// Style rules (all art agents): light from the upper left; hue-shifted ramps (shadows cooler and purpler, highlights warmer);
// a 1-pixel dark outline only where the sprite meets the background (P.outline); no pillow shading; silhouettes that read at
// the default zoom; small specular glints and emissive lights (eyes, visors, lamps, acid) that make it feel alive; keep team
// colours (brood: purples, magentas, acid greens; VERTX: steel blues, cyan lights, orange hazard stripes). Paint details at
// 1 hi pixel where they should stay crisp at any q (rivets, glints, veins) and shapes in world units (P.u) so they scale.
const HIQ=2,HIQX=6;
function hpC(c){if(typeof c==='string'){if(c.length===1)return PALRGB[c]||[255,0,255];return hex2rgb(c)}return c}
function hpMix(a,b,t){a=hpC(a);b=hpC(b);return[Math.round(a[0]+(b[0]-a[0])*t),Math.round(a[1]+(b[1]-a[1])*t),Math.round(a[2]+(b[2]-a[2])*t)]}
function hpHex(c){c=hpC(c);return'#'+((1<<24)|(c[0]<<16)|(c[1]<<8)|c[2]).toString(16).slice(1)}
// n tones from dark to light around a base colour, hue-shifted: shadows lean to deep violet, highlights to warm white
function hpRamp(base,n){n=n||5;const b=hpC(base),dk=hpMix(b.map(v=>v*.38),[34,12,60],.3),lt=hpMix(b,[255,248,226],.62),r=[];
 for(let i=0;i<n;i++){const t=n===1?.5:i/(n-1);r.push(t<.5?hpMix(dk,b,t*2):hpMix(b,lt,(t-.5)*2))}return r}
// 4x4 Bayer threshold: hpDith(x,y)<t gives an ordered dither of density t
const HPB=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];function hpDith(x,y){return(HPB[(y&3)*4+(x&3)]+.5)/16}
function HP(w,h){this.w=Math.max(1,w|0);this.h=Math.max(1,h|0);this.d=new Uint8ClampedArray(this.w*this.h*4)}
HP.prototype.px=function(x,y,c,a){x=Math.floor(x);y=Math.floor(y);if(x<0||y<0||x>=this.w||y>=this.h)return;
 if(typeof c==='function')c=c(x,y);if(c===null||c===undefined)return;const k=hpC(c),i=(y*this.w+x)*4,D=this.d,al=a===undefined?1:a;
 if(al>=1||D[i+3]===0){D[i]=k[0];D[i+1]=k[1];D[i+2]=k[2];D[i+3]=al>=1?255:Math.max(D[i+3],al*255);return}
 D[i]+=(k[0]-D[i])*al;D[i+1]+=(k[1]-D[i+1])*al;D[i+2]+=(k[2]-D[i+2])*al};
HP.prototype.get=function(x,y){x|=0;y|=0;if(x<0||y<0||x>=this.w||y>=this.h)return null;const i=(y*this.w+x)*4,D=this.d;return D[i+3]?[D[i],D[i+1],D[i+2],D[i+3]]:null};
HP.prototype.on=function(x,y){x|=0;y|=0;return x>=0&&y>=0&&x<this.w&&y<this.h&&this.d[(y*this.w+x)*4+3]>0};
HP.prototype.clr=function(x,y){x|=0;y|=0;if(x>=0&&y>=0&&x<this.w&&y<this.h)this.d[(y*this.w+x)*4+3]=0};
HP.prototype.rect=function(x,y,w,h,c,a){for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.px(x+i,y+j,c,a)};
// filled ellipse; c may be a function (x,y,nx,ny) with nx,ny in -1..1 across the ellipse (use it for round shading)
HP.prototype.ell=function(cx,cy,rx,ry,c,a){for(let y=Math.floor(cy-ry);y<=Math.ceil(cy+ry);y++)for(let x=Math.floor(cx-rx);x<=Math.ceil(cx+rx);x++){
  const nx=(x+.5-cx)/rx,ny=(y+.5-cy)/ry;if(nx*nx+ny*ny<=1)this.px(x,y,typeof c==='function'?c(x,y,nx,ny):c,a)}};
HP.prototype.line=function(x0,y0,x1,y1,c,a){x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
 const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy;
 for(let i=0;i<999;i++){this.px(x0,y0,c,a);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}};
HP.prototype.poly=function(pts,c,a){let y0=1e9,y1=-1e9,x0=1e9,x1=-1e9;for(const p of pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}
 for(let y=Math.floor(y0);y<=Math.ceil(y1);y++)for(let x=Math.floor(x0);x<=Math.ceil(x1);x++){const px=x+.5,py=y+.5;let ins=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){const p=pts[i],q=pts[j];if((p[1]>py)!==(q[1]>py)&&px<(q[0]-p[0])*(py-p[1])/(q[1]-p[1])+p[0])ins=!ins}
  if(ins)this.px(x,y,c,a)}};
HP.prototype.blit=function(o,ox,oy,a){for(let y=0;y<o.h;y++)for(let x=0;x<o.w;x++){const v=o.get(x,y);if(v)this.px(ox+x,oy+y,v,(a===undefined?1:a)*v[3]/255)}};
// additive soft light (glows, eyes, lamps)
HP.prototype.glow=function(cx,cy,r,c,a){const k=hpC(c),D=this.d;a=a===undefined?1:a;for(let y=Math.floor(cy-r);y<=Math.ceil(cy+r);y++)for(let x=Math.floor(cx-r);x<=Math.ceil(cx+r);x++){
  if(x<0||y<0||x>=this.w||y>=this.h)continue;const d=Math.hypot(x+.5-cx,y+.5-cy)/r;if(d>=1)continue;const f=(1-d)*(1-d)*a,i=(y*this.w+x)*4;
  if(!D[i+3]){D[i]=k[0];D[i+1]=k[1];D[i+2]=k[2];D[i+3]=f*255;continue}D[i]+=k[0]*f;D[i+1]+=k[1]*f;D[i+2]+=k[2]*f}};
// bevel light from the upper left on every opaque pixel (edges facing up-left lighter, down-right darker); s = strength
HP.prototype.shade=function(s){s=s===undefined?1:s;const w=this.w,h=this.h,D=this.d,src=new Uint8ClampedArray(D),on=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&src[(y*w+x)*4+3]>0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(!src[i+3])continue;const ul=!on(x-1,y-1)||!on(x,y-1),dr=!on(x+1,y+1)||!on(x,y+1);
  if(ul&&!dr){for(let k=0;k<3;k++)D[i+k]=src[i+k]+(255-src[i+k])*.22*s}else if(dr&&!ul){for(let k=0;k<3;k++)D[i+k]=src[i+k]*(1-.28*s)}}};
// dark outline where the sprite meets the background (sel=1: tinted by the neighbour colour, softer)
HP.prototype.outline=function(c,sel){const w=this.w,h=this.h,D=this.d,src=new Uint8ClampedArray(D),k=hpC(c||OUT_A);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(src[i+3])continue;let n=-1;
  for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(xx>=0&&yy>=0&&xx<w&&yy<h&&src[(yy*w+xx)*4+3]>200){n=(yy*w+xx)*4;break}}
  if(n<0)continue;const col=sel?hpMix(k,[src[n],src[n+1],src[n+2]],.28):k;D[i]=col[0];D[i+1]=col[1];D[i+2]=col[2];D[i+3]=255}};
// recolour: every opaque pixel through f([r,g,b,a],x,y) -> colour or null (keep)
HP.prototype.map=function(f){for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++){const v=this.get(x,y);if(!v)continue;const c=f(v,x,y);if(c)this.px(x,y,c)}};
HP.prototype.cv=function(){const c=mkCv(this.w,this.h),x=cx2d(c),img=x.createImageData(this.w,this.h);img.data.set(this.d);x.putImageData(img,0,0);return c};
HP.prototype.copy=function(){const o=new HP(this.w,this.h);o.d.set(this.d);return o};
HP.prototype.u=function(v){return v*this.q};
// frame fr of a plain sprite scaled to q (nearest), outline included: a base to repaint with detail
function hpBase(name,fr,q){const s=SPR[name];if(!s)return null;const c=s.f[((fr|0)%s.f.length+s.f.length)%s.f.length],w=c.width,h=c.height,D=cx2d(c).getImageData(0,0,w,h).data,P=new HP(w*q,h*q);P.q=q;
 for(let y=0;y<h*q;y++)for(let x=0;x<w*q;x++){const i=((y/q|0)*w+(x/q|0))*4;if(D[i+3])P.px(x,y,[D[i],D[i+1],D[i+2]])}return P}
// register hi art for a sprite: fn(P,fr) paints frame fr into P (P.q = scale); nf frames (default: as many as the plain sprite)
function defHi(name,fn,nf){const s=SPR[name];if(!s||typeof fn!=='function')return null;s.hiF=fn;s.hiN=nf||s.f.length;s.hq={};return s}
function hiQ(){return clamp(Math.ceil(ZM.k-1e-3),HIQ,HIQX)}
function hiPaint(s,q,fr){const P=new HP(s.w*q,s.h*q);P.q=q;try{s.hiF(P,fr)}catch(e){if(!hiPaint.err){hiPaint.err=1;console.error(e)}}return P.cv()}
// the hi canvas to draw for frame fr (left: mirrored, white: hit flash) at the current zoom
function hiS(s,fr,left,white){const n=s.hiN;fr=((fr|0)%n+n)%n;const q=hiQ(),C=s.hq[q]||(s.hq[q]={f:[],l:[],w:[],wl:[]});
 const f=C.f[fr]||(C.f[fr]=hiPaint(s,q,fr));if(!left&&!white)return f;
 if(!white)return C.l[fr]||(C.l[fr]=flipC(f));const A=left?C.wl:C.w;return A[fr]||(A[fr]=tintC(left?(C.l[fr]||(C.l[fr]=flipC(f))):f,'#ffffff'))}
// should this draw use the hi art? (world layer, hi art present, at least HIQ canvas pixels per world pixel)
function hiOn(s){return s.hiF&&ctx===wctx&&ZM.k>=HIQ&&OPT.hib!==0}
// sub-pixel placement for hi art: whole canvas pixels instead of whole world pixels (smoother movement)
function hiR(v){return Math.round(v*ZM.k)/ZM.k}
// paint ahead: up to ms milliseconds of frames for the current zoom (call from idle time, e.g. the loading screen)
function hiWarm(ms){const t0=performance.now(),q=hiQ();for(const k in SPR){const s=SPR[k];if(!s.hiF)continue;const C=s.hq[q]||(s.hq[q]={f:[],l:[],w:[],wl:[]});
  for(let i=0;i<s.hiN;i++){if(!C.f[i])C.f[i]=hiPaint(s,q,i);if(performance.now()-t0>ms)return false}}return true}
// called every frame: paints ahead for the current zoom, 2 ms at a time, until every hi sprite is ready
function hiIdle(){const q=hiQ();if(hiIdle.q===q)return;if(hiWarm(2))hiIdle.q=q}
