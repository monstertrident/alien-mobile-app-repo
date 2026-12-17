// ===================== 09d_uiart: HI-BIT INTERFACE ART =====================
// The UI canvas keeps its layout grid (W x H UI pixels: every button, panel and hit area where it always was), but it holds
// UIQ x UIQ real pixels per UI pixel (UIQ: a whole divisor of S, the same density as the world layer; 1 turns it all off).
// ctx carries the base transform scale(UIQ), so all the old drawing code works unchanged and the pixel font stays crisp,
// while the interface art below paints its detail at the fine grid: beveled panels and buttons with inner shadows and
// dithered gradients, corner ornaments (brood: chitin thorns, veins and acid glints; VERTX: steel plates, rivets, hazard
// trim, cyan readouts), clear pressed / hover / focus / disabled states, segmented bars with shine, toasts, banner, top bar,
// bottom panel, minimap frame. Everything static is painted once into cached canvases (LRU by pixel count) and blitted, so
// the per-frame cost stays a handful of drawImage calls.
let UIQ=1;
// the UI detail scale for UI scale S when the world layer uses device pixels / m: a whole divisor of S (so every detail pixel
// is a whole number of device pixels), the finest one not finer than the world layer; when S has no such divisor (S 5 or 7 on
// some landscape phones) the smallest one, at SCREEN QUALITY HIGH and within a pixel budget. 1: the plain UI.
function uiQPick(S,m){if(OPT.hib===0)return 1;const t=S/m+1e-6,c=[];for(let d=2;d<=Math.min(6,S);d++)if(S%d===0&&W*H*d*d<=4.2e6)c.push(d);
 let q=1;for(const d of c)if(d<=t)q=d;if(q===1&&c.length&&OPT.hq)q=c[0];return q}
// the UI canvas base transform (use instead of setTransform(1,0,0,1,0,0) on the UI context)
function uiBase(){ctx.setTransform(UIQ,0,0,UIQ,0,0)}
// theme: 0 brood (chitin, veins), 1 VERTX (steel, rivets). Battle: the side you command; the universe screens and the world
// view: your universe side; the ship screen is VERTX; title and menus: the brood.
function uiTh(){if((MODE==='game'||MODE==='over'||MODE==='victory'||MODE==='load')&&G)return G.pt?1:0;
 if((MODE==='view'||(typeof CMPSCR!=='undefined'&&CMPSCR[SCR]))&&typeof CMP!=='undefined'&&CMP.u)return CMP.u.side?1:0;return 0}

// ---------- colours ----------
const UICOL=new Map();
// '#rrggbb', '#rgb', 'rgb(...)', 'rgba(...)' -> [r,g,b,a 0-1]
function uiC(c){let v=UICOL.get(c);if(v)return v;if(Array.isArray(c))return c;
 if(c[0]==='#'){let h=c.slice(1);if(h.length===3)h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];const n=parseInt(h,16);v=[(n>>16)&255,(n>>8)&255,n&255,1]}
 else{const m=c.match(/[\d.]+/g)||[0,0,0];v=[+m[0],+m[1],+m[2],m[3]===undefined?1:+m[3]]}UICOL.set(c,v);return v}
function uiMix(a,b,t){a=uiC(a);b=uiC(b);return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,a[3]+(b[3]-a[3])*t]}
function uiMul(a,k){a=uiC(a);return[a[0]*k,a[1]*k,a[2]*k,a[3]]}
function uiHex(a){a=uiC(a);return'#'+((1<<24)|(clamp(Math.round(a[0]),0,255)<<16)|(clamp(Math.round(a[1]),0,255)<<8)|clamp(Math.round(a[2]),0,255)).toString(16).slice(1)}
function uiRgba(a,al){a=uiC(a);return'rgba('+(a[0]|0)+','+(a[1]|0)+','+(a[2]|0)+','+(al===undefined?a[3]:al)+')'}

// ---------- a small RGBA painter for cached art ----------
function UB(w,h){this.w=Math.max(1,w|0);this.h=Math.max(1,h|0);this.d=new Uint8ClampedArray(this.w*this.h*4)}
// paint colour c ([r,g,b,a]) over pixel x,y with extra alpha a ("over" compositing, so translucent bodies stay translucent)
UB.prototype.px=function(x,y,c,a){x|=0;y|=0;if(x<0||y<0||x>=this.w||y>=this.h||!c)return;const s=(a===undefined?1:a)*(c[3]===undefined?1:c[3]);if(s<=0)return;
 const D=this.d,i=(y*this.w+x)*4,da=D[i+3]/255;if(s>=1||da<=0){D[i]=c[0];D[i+1]=c[1];D[i+2]=c[2];D[i+3]=Math.max(s,da)*255;if(s>=1)D[i+3]=255;return}
 const oa=s+da*(1-s),k=da*(1-s);D[i]=(c[0]*s+D[i]*k)/oa;D[i+1]=(c[1]*s+D[i+1]*k)/oa;D[i+2]=(c[2]*s+D[i+2]*k)/oa;D[i+3]=oa*255};
UB.prototype.set=function(x,y,c){x|=0;y|=0;if(x<0||y<0||x>=this.w||y>=this.h)return;const D=this.d,i=(y*this.w+x)*4;D[i]=c[0];D[i+1]=c[1];D[i+2]=c[2];D[i+3]=(c[3]===undefined?1:c[3])*255};
UB.prototype.clr=function(x,y){x|=0;y|=0;if(x>=0&&y>=0&&x<this.w&&y<this.h)this.d[(y*this.w+x)*4+3]=0};
UB.prototype.rect=function(x,y,w,h,c,a){for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.px(x+i,y+j,c,a)};
// multiply the colour of opaque pixels (k<1 darker, >1 lighter)
UB.prototype.tone=function(x,y,k){x|=0;y|=0;if(x<0||y<0||x>=this.w||y>=this.h)return;const D=this.d,i=(y*this.w+x)*4;if(!D[i+3])return;
 if(k<1){D[i]*=k;D[i+1]*=k;D[i+2]*=k}else{const t=k-1;D[i]+=(255-D[i])*t;D[i+1]+=(255-D[i+1])*t;D[i+2]+=(255-D[i+2])*t}};
UB.prototype.ell=function(cx,cy,rx,ry,c,a){for(let y=Math.floor(cy-ry);y<=Math.ceil(cy+ry);y++)for(let x=Math.floor(cx-rx);x<=Math.ceil(cx+rx);x++){
 const nx=(x+.5-cx)/rx,ny=(y+.5-cy)/ry,d=nx*nx+ny*ny;if(d<=1)this.px(x,y,typeof c==='function'?c(nx,ny,d):c,a)}};
UB.prototype.line=function(x0,y0,x1,y1,c,a){const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));for(let i=0;i<=n;i++)this.px(Math.round(x0+(x1-x0)*i/n),Math.round(y0+(y1-y0)*i/n),c,a)};
UB.prototype.cv=function(){const c=mkCv(this.w,this.h),x=c.getContext('2d'),img=x.createImageData(this.w,this.h);img.data.set(this.d);x.putImageData(img,0,0);return c};
// ordered dither threshold (4x4 Bayer), 0..1
function uiBay(x,y){return HPB[(y&3)*4+(x&3)]/16+1/32}

// ---------- cache: LRU by pixel count ----------
const UIK=new Map();let UIKpx=0;const UIKMAX=6e6;
function uiGet(k,mk){let c=UIK.get(k);if(c){UIK.delete(k);UIK.set(k,c);return c}c=mk();UIK.set(k,c);UIKpx+=c.width*c.height;
 while(UIKpx>UIKMAX&&UIK.size>1){const k0=UIK.keys().next().value,c0=UIK.get(k0);UIK.delete(k0);UIKpx-=c0.width*c0.height}return c}
function uiFlush(){UIK.clear();UIKpx=0}

// ---------- themes ----------
// slab styles per theme: face top/bottom (ft fb), border (bd), border inner bevel light (lit), highlight band (hl), bottom lip (lp)
const UITH=[{
 n:{ft:'#432868',fb:'#24133b',bd:'#8d5ccc',lit:'#c9a2f8',hl:'#6a4796',lp:'#170a26',rim:'#0b0414'},
 p:{ft:'#1f1032',fb:'#2c1846',bd:'#a878e6',lit:'#3a2258',hl:'#160a24',lp:'#2c1846',rim:'#0b0414'},
 d:{ft:'#1d1129',fb:'#150c20',bd:'#3e2658',lit:'#4a2f68',hl:'#22142f',lp:'#0e0716',rim:'#0b0414'},
 g:{ft:'#2f8034',fb:'#17421c',bd:'#7cff4f',lit:'#d4ff9a',hl:'#55b357',lp:'#0b260f',rim:'#061208'},
 x:{ft:'#84203a',fb:'#430c1a',bd:'#ff3b4a',lit:'#ffa0a8',hl:'#b23e56',lp:'#22040c',rim:'#16030a'},
 orn:'#a274e0',orn2:'#f0dcff',ornk:'#1a0a2a',vein:'#d0408f',glint:'#7cff4f',sh:'#08030d',rim:'#0b0414'
},{
 n:{ft:'#38506f',fb:'#1b293c',bd:'#7f9fc4',lit:'#d0e2f4',hl:'#5a7598',lp:'#0b131e',rim:'#03060b'},
 p:{ft:'#131e2e',fb:'#22324a',bd:'#9cc2e6',lit:'#1c2a3c',hl:'#0c1420',lp:'#22324a',rim:'#03060b'},
 d:{ft:'#18212e',fb:'#111823',bd:'#2c3c54',lit:'#3a4c64',hl:'#1d2836',lp:'#0a0f17',rim:'#03060b'},
 g:{ft:'#2f8034',fb:'#17421c',bd:'#7cff4f',lit:'#d4ff9a',hl:'#55b357',lp:'#0b260f',rim:'#061208'},
 x:{ft:'#84203a',fb:'#430c1a',bd:'#ff3b4a',lit:'#ffa0a8',hl:'#b23e56',lp:'#22040c',rim:'#16030a'},
 orn:'#9fb8d4',orn2:'#f2f8ff',ornk:'#05080e',vein:'#4fe3ff',glint:'#4fe3ff',sh:'#04070d',rim:'#03060b'}];

// ---------- painted building blocks (detail pixels; D = detail pixels per UI pixel) ----------
// inside the chamfer of a corner of the rect x,y,w,h?
function ubCut(i,j,x,y,w,h,cf){if(cf<=0)return false;const dx=Math.min(i-x,x+w-1-i),dy=Math.min(j-y,y+h-1-j);return dx+dy<cf}
// a SLAB: a beveled plate in x,y,w,h (detail px). Ring of one UI pixel (dark rim, border, lit inner edge on the top/left),
// then a highlight band fading into a dithered face gradient, and a darker lip at the bottom (o.lip, in UI px).
// o: {cf chamfer, lip, tex (0 none, 1 theme texture), th, seed, pr (pressed: shadow at the top instead of light)}
function ubSlab(U,x,y,w,h,D,S,o){const cf=o.cf||0,lipH=Math.round((o.lip||0)*D),th=o.th|0,seed=o.seed|0,n=7,
 rim=uiC(S.rim),bd=uiC(S.bd),lit=uiC(S.lit),bdk=uiMix(S.bd,'#000000',.42),hl=uiC(S.hl),lp=uiC(S.lp),ft=uiC(S.ft),fb=uiC(S.fb),
 hb=Math.max(1,D),fh=h-2*D-lipH;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){if(ubCut(i,j,0,0,w,h,cf))continue;const et=j,eb=h-1-j,el=i,er=w-1-i,e=Math.min(et,eb,el,er);let c;
  if(e<D){if(D>=3&&e===0)c=rim;else if(D>=2&&e===D-1)c=(et===e||el===e)&&!(eb===e||er===e)?lit:bdk;else c=bd;
   if(D>=2&&e===D-1&&ubCut(i,j,0,0,w,h,cf+1)&&!(et===e&&el===e))c=bd}
  else if(lipH&&eb<D+lipH){c=eb===D+lipH-1&&D>1?uiMix(lp,'#000000',.35):lp}
  else{const fj=j-D,t=fh>1?fj/(fh-1):0;
   if(fj<hb){const k=fj/hb;c=o.pr?uiMix(hl,ft,k*.7):uiMix(hl,ft,k*k)}
   else{const lv=Math.floor(t*n+uiBay(x+i,y+j));c=uiMix(ft,fb,Math.min(1,lv/n))}
   if(o.tex){const r=hsh(x+i+seed,y+j*3+seed);let k=1;
    if(th){k=1+((hsh(y+j+seed,7)-.5)*.09);if(r>.986)k*=1.12}// brushed steel rows, bright specks
    else{if(r>.987)k=.72;else if(r>.975)k=.86;else if(r<.01)k=1.16}// chitin pores
    if(k!==1)c=[c[0]*k,c[1]*k,c[2]*k,c[3]]}}
  U.px(x+i,y+j,c)}
 // a crisp 1-pixel glint line under the top edge (not when pressed)
 if(D>1&&!o.pr){const g=uiMix(S.hl,'#ffffff',.45);for(let i=D+cf;i<w-D-cf;i++)U.px(x+i,y+D,g,.55)}}
// a dithered vertical gradient from ct to cb (colour arrays) with the theme texture (brushed steel rows or chitin pores)
function ubBody(U,x,y,w,h,ct,cb,th,tex,seed){const n=8;for(let j=0;j<h;j++){const t=h>1?j/(h-1):0;const rk=th?1+((hsh(y+j+seed,7)-.5)*.08):1;
 for(let i=0;i<w;i++){const lv=Math.floor(t*n+uiBay(x+i,y+j)),f=Math.min(1,lv/n);let c=[ct[0]+(cb[0]-ct[0])*f,ct[1]+(cb[1]-ct[1])*f,ct[2]+(cb[2]-ct[2])*f,ct[3]+(cb[3]-ct[3])*f];
  if(tex){let k=rk;const r=hsh(x+i+seed,y+j*3+seed);if(th){if(r>.988)k*=1.18}else{if(r>.986)k=.7;else if(r>.972)k=.85;else if(r<.012)k=1.25}if(k!==1)c=[c[0]*k,c[1]*k,c[2]*k,c[3]]}
  U.px(x+i,y+j,c)}}}
// the drop shadow ring around a slab (x,y,w,h outer, rounded corners)
function ubShadow(U,x,y,w,h,D,c,a){for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(!ubCut(i,j,0,0,w,h,D>1?D:0))U.px(x+i,y+j,c,a===undefined?1:a)}
// a rivet: d x d disc lit from the upper left
function ubRivet(U,x,y,d,th){const L=uiC(th?'#e8f2ff':'#f0dcff'),M=uiC(th?'#7f9fc4':'#9a6ad8'),K=uiC(th?'#05080e':'#12061a');
 if(d<=1){U.px(x,y,L);U.px(x+1,y+1,K,.8);return}U.ell(x+d/2,y+d/2,d/2+.15,d/2+.15,M);U.px(x+Math.floor(d*.25),y+Math.floor(d*.25),L);if(d>2)U.px(x+Math.floor(d*.25)+1,y+Math.floor(d*.25),L,.6);
 for(let k=0;k<d;k++){U.px(x+d,y+k+1,K,.75);U.px(x+k+1,y+d,K,.75)}}
// diagonal hazard stripes in x,y,w,h
function ubHazard(U,x,y,w,h,D,a){const Y=uiC('#ffc23d'),Y2=uiC('#ffe9a0'),K=uiC('#17110a');const p=Math.max(3,D*2);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const s=((i+j+p*8)%(p*2));U.px(x+i,y+j,s<p?(s===0&&j===0?Y2:Y):K,a)}}
// a curved chitin thorn from (x,y) along (dx,dy), hooking to the side (hk +1/-1); len detail px; with a dark edge
function ubThorn(U,x,y,dx,dy,len,T,hk){hk=hk||1;const o=uiC(T.orn),o2=uiC(T.orn2),k=uiC(T.ornk),pts=[];
 for(let i=0;i<=len;i++){const f=i/len,bx=x+dx*i+(-dy)*hk*f*f*len*.45,by=y+dy*i+dx*hk*f*f*len*.45,wd=Math.max(1,(1-f)*Math.max(1.4,len*.5));pts.push([bx,by,wd])}
 for(const[bx,by,wd]of pts)for(let a=-1;a<=Math.ceil(wd);a++){U.px(Math.round(bx+(-dy)*hk*a),Math.round(by+dx*hk*a),k,.85)}
 for(const[bx,by,wd]of pts)for(let a=0;a<Math.ceil(wd);a++){U.px(Math.round(bx+(-dy)*hk*a),Math.round(by+dx*hk*a),a===0?o2:o)}}
// a small glowing node (acid / magenta vein bulb)
function ubBulb(U,x,y,r,c,c2){U.ell(x,y,r+1,r+1,uiC(c),.28);U.ell(x,y,r,r,uiC(c));U.ell(x+r*.15,y+r*.2,r*.55,r*.55,uiMix(c,'#000000',.25),.5);U.px(Math.round(x-r*.45),Math.round(y-r*.45),uiC(c2||'#ffffff'),.95)}
// a thin vein (1 detail pixel) wandering from (x,y) for n steps in direction (dx,dy)
function ubVein(U,x,y,dx,dy,n,c,a,seed){let px=x,py=y;const col=uiC(c);for(let i=0;i<n;i++){const w=(hsh(i+seed,seed*3)-.5)*1.3;px+=dx+(-dy)*w*.5;py+=dy+dx*w*.5;U.px(Math.round(px),Math.round(py),col,a*(1-i/n*.7))}}
// corner ornaments for a slab at x,y,w,h (detail px). size: 0 small (buttons) 1 big (panels)
function ubCorners(U,x,y,w,h,D,th,T,size,acc){const x1=x+w-1,y1=y+h-1;
 if(th===1){const r=Math.max(2,D),o=D*2;// rivets in the four corners of the face
  for(const[cx,cy]of[[x+o-1,y+o-1],[x1-o-r+1,y+o-1],[x+o-1,y1-o-r+1-D],[x1-o-r+1,y1-o-r+1-D]])ubRivet(U,cx,cy,r,1);
  if(size&&w>D*40){const c=uiC(acc||'#4fe3ff');for(let i=x+D*7;i<x+D*7+Math.min(w*.25,D*16);i++){U.px(i,y+D+1,c,.9);U.px(i,y+D+2,c,.3)}}}
 else{const L=Math.round(D*(size?4.6:3.4));// chitin thorns clamp the top corners; vein bulbs sit in the bottom ones
  ubThorn(U,x+D-1,y+D-1,1,0,L,T,-1);ubThorn(U,x1-D+1,y+D-1,-1,0,L,T,1);
  if(size){ubThorn(U,x+D-1,y+D-1,0,1,L,T,1);ubThorn(U,x1-D+1,y+D-1,0,1,L,T,-1)}
  if(h>=D*14){const c=acc||T.vein,r=Math.max(.8,D*.42);ubBulb(U,x+D*2.2,y1-D*2.6,r,c,'#ffffff');ubBulb(U,x1-D*2.2,y1-D*2.6,r,c,'#ffffff')}}}

// ---------- buttons ----------
// style: n normal, d disabled, g primary (32), x danger (16); tog: toggled (4) look; pr: pressed
function uiBtnCv(w,h,st,tog,pr,th,q){return uiGet('b'+th+st+(tog?1:0)+(pr?1:0)+w+'x'+h+'@'+q,()=>uiPaintBtn(w,h,st,tog,pr,th,q))}
function uiPaintBtn(w,h,st,tog,pr,th,D){const T=UITH[th],S0=T[st]||T.n,U=new UB((w+2)*D,(h+2)*D),sh=uiC(T.sh);
 let S=S0;if(pr)S=st==='n'?T.p:Object.assign({},S0,{ft:uiHex(uiMul(S0.fb,.85)),fb:uiHex(uiMul(S0.ft,.85)),hl:S0.lp,lit:uiHex(uiMul(S0.bd,.6))});
 if(tog)S=Object.assign({},S,{bd:UIC.ac,lit:'#e8ffc8',hl:th?'#3f6a6a':'#4f5a6a'});
 ubShadow(U,0,0,U.w,U.h,D,sh);
 const bx=D,by=D+(pr?D:0),bw=w*D,bh=(h-1)*D,cf=D>1?D-1:0;
 if(tog&&D>1){const g=uiC(UIC.ac);for(let j=0;j<U.h;j++)for(let i=0;i<U.w;i++){const ins=i>=bx-1&&i<bx+bw+1&&j>=by-1&&j<by+bh+1;if(ins&&!ubCut(i,j,0,0,U.w,U.h,D))U.px(i,j,g,.4)}}
 ubSlab(U,bx,by,bw,bh,D,S,{cf:cf,lip:pr||bh<D*9?0:1,tex:st!=='g'&&st!=='x'?1:0,th:th,seed:w*7+h,pr:pr});
 if(st==='d'&&D>1)for(let j=by+D;j<by+bh-D;j++)for(let i=bx+D;i<bx+bw-D;i++)if(((i+j)%(D*2+1))===0)U.px(i,j,sh,.32);// disabled hatch
 if(st==='x'&&th===1&&w>=24&&D>1){const hw=Math.max(D,Math.round(D*1.4));ubHazard(U,bx+D,by+D,hw,bh-2*D-(pr?0:D),D,.9);ubHazard(U,bx+bw-D-hw,by+D,hw,bh-2*D-(pr?0:D),D,.9)}
 if(D>1&&w>=16&&h>=13&&st!=='d')ubCorners(U,bx,by,bw,bh-(pr?0:D),D,th,T,0,st==='g'?'#d4ff9a':st==='x'?'#ffb3dc':tog?UIC.ac:null);
 return U.cv()}
// small glyphs for the HUD buttons (menu, play, pause, auto badge), painted at detail resolution with a bevel
function uiGlyph(kind,col,D){return uiGet('g'+kind+col+'@'+D,()=>{const c=uiC(col),dk=uiMix(c,'#000000',.55),lt=uiMix(c,'#ffffff',.6),h2=Math.max(1,D>>1);let U;
 if(kind==='menu'){U=new UB(9*D,8*D);for(let k=0;k<3;k++){const y=k*3*D;U.rect(0,y,9*D,D,c);U.rect(0,y,9*D,h2,lt);U.rect(1,y+D,9*D-1,h2,dk,.9)}}
 else if(kind==='play'){U=new UB(6*D,9*D);for(let j=0;j<9*D;j++){const hw=Math.round((1-Math.abs(j+.5-(9*D)/2)/(4.5*D))*6*D);for(let i=0;i<hw;i++)U.px(i,j,i<h2||j<(9*D)/2&&i>=hw-h2?lt:i>=hw-h2?dk:c)}}
 else if(kind==='pause'){U=new UB(7*D,8*D);for(const x of[0,5*D]){U.rect(x,0,2*D,7*D,c);U.rect(x,0,h2,7*D,lt);U.rect(x,0,2*D,h2,lt);U.rect(x+h2,7*D,2*D-h2,h2,dk);U.rect(x+2*D,h2,h2,7*D,dk,.8)}}
 else{U=new UB(5*D,7*D);U.rect(0,0,5*D,7*D,uiC(UIC.ac));U.rect(0,0,5*D,h2,uiC('#e8ffc8'));U.rect(0,7*D-h2,5*D,h2,uiC('#1f5e2e'))}
 return U.cv()})}
// draw a button body (called from button() in 09_ui.js); X,y0 its top-left (unpressed), the pressed body sits 1 lower
function uiBtn(X,y0,bw,h,fl,pr,cdf){const th=uiTh(),dis=fl&1,st=dis?'d':(fl&32)?'g':(fl&16)?'x':'n',tog=!dis&&(fl&4),D=UIQ;
 const c=uiBtnCv(bw,h,st,tog,pr,th,D);ctx.drawImage(c,X-1,y0-1,bw+2,h+2);
 const Y=y0+(pr?1:0),bh=h-1;
 if(cdf>0){const ch=Math.ceil((bh-2)*Math.min(1,cdf)),cy=Y+bh-1-ch;ctx.fillStyle='rgba(5,2,9,.62)';ctx.fillRect(X+1,cy,bw-2,ch);
  ctx.fillStyle=th?'rgba(79,227,255,.8)':'rgba(255,95,174,.8)';ctx.fillRect(X+1,cy,bw-2,1/D)}
 // hover (mouse): a bright inner edge
 if(!pr&&!dis&&UI.hx!==undefined&&UI.hx>=X&&UI.hy>=y0&&UI.hx<X+bw&&UI.hy<y0+h&&NOW-(UI.hT||0)<4){const d=1/D;
  ctx.fillStyle=th?'rgba(201,248,255,.6)':'rgba(236,214,255,.6)';ctx.fillRect(X+1,Y+1,bw-2,d);ctx.fillRect(X+1,Y+bh-1-d,bw-2,d);ctx.fillRect(X+1,Y+1,d,bh-2);ctx.fillRect(X+bw-1-d,Y+1,d,bh-2);
  ctx.fillStyle=th?'rgba(79,227,255,.08)':'rgba(255,95,174,.08)';ctx.fillRect(X+1,Y+1,bw-2,bh-2)}}
function uiGlyphAt(kind,col,cx,cy,w,h){const g=uiGlyph(kind,col,UIQ);ctx.drawImage(g,cx,cy,w,h)}

// ---------- panels ----------
function uiPanelCv(w,h,bg,bd,th,q){return uiGet('p'+th+w+'x'+h+bg+bd+'@'+q,()=>uiPaintPanel(w,h,bg,bd,th,q))}
function uiPaintPanel(w,h,bg,bd,th,D){const T=UITH[th],U=new UB((w+2)*D,(h+3)*D),sh=uiC(T.sh),B=uiC(bg||UIC.pn),E=uiC(bd||UIC.bd);
 ubShadow(U,0,0,U.w,U.h-D,D,sh);for(let i=D;i<U.w-D;i++)for(let k=0;k<D;k++)U.px(i,U.h-D+k,sh,.5*(1-k/D));
 // the face: the given colour, lighter at the top, darker at the bottom (translucent stays translucent)
 const S={ft:[Math.min(255,B[0]*1.25+6),Math.min(255,B[1]*1.25+4),Math.min(255,B[2]*1.25+9),B[3]],fb:[B[0]*.78,B[1]*.78,B[2]*.78,B[3]],
  hl:[Math.min(255,B[0]*1.6+22),Math.min(255,B[1]*1.6+16),Math.min(255,B[2]*1.6+30),Math.max(B[3],.9)],lp:B,bd:E,lit:uiMix(E,'#ffffff',.5),rim:T.rim};
 ubSlab(U,D,D,w*D,h*D,D,S,{cf:D>1?D-1:0,lip:0,tex:1,th:th,seed:w*3+h*5});
 if(D>1&&w>=22&&h>=14){const big=w>=60&&h>=28;ubCorners(U,D,D,w*D,h*D,D,th,T,1,null);
  const x0=D,y0=D,x1=(w+1)*D-1,y1=(h+1)*D-1;
  if(th===1){if(w>=90&&h>=30)ubHazard(U,x1-D*16,y0,D*12,D,D,.95)}
  else if(big){for(const[cx,cy,sx,sy]of[[x0,y0,1,1],[x1,y0,-1,1],[x0,y1,1,-1],[x1,y1,-1,-1]]){ubVein(U,cx+sx*D*3,cy+sy*D*2,sx*.95,sy*.3,D*8,T.vein,.5,cx+cy);ubVein(U,cx+sx*D*2,cy+sy*D*3,sx*.3,sy*.95,D*6,T.vein,.45,cx*3+cy)}}}
 return U.cv()}
// draw a panel (called from panel() in 09_ui.js); the purple default borders turn steel on VERTX screens
function uiPanel(x,y,w,h,bg,bd){if(w<1||h<1)return;const th=uiTh();let b2=bd||UIC.bd;if(th===1&&(b2===UIC.bd||b2===UIC.bd2))b2=b2===UIC.bd?'#3a5272':'#7f9fc4';
 const c=uiPanelCv(w,h,bg||UIC.pn,b2,th,UIQ);ctx.drawImage(c,x-1,y-1,w+2,h+3)}

// ---------- bars ----------
// a segmented bar with a recessed track, a lit top edge and a glint at the end. f 0..1; seg: UI pixels per segment (0: none)
function uiBar(x,y,w,h,f,col,bg,seg){const d=1/UIQ,fw=f<=0?0:Math.max(UIQ>1?d*2:1,w*clamp(f,0,1));
 ctx.fillStyle=bg||'#0a0612';ctx.fillRect(x,y,w,h);
 if(UIQ>1){ctx.fillStyle='rgba(0,0,0,.45)';ctx.fillRect(x,y,w,d)}
 if(fw>0){ctx.fillStyle=col;ctx.fillRect(x,y,fw,h);
  if(UIQ>1){ctx.fillStyle='rgba(255,255,255,.38)';ctx.fillRect(x,y,fw,d);if(h>=2){ctx.fillStyle='rgba(0,0,0,.28)';ctx.fillRect(x,y+h-d,fw,d)}
   if(seg>0&&w>=seg*3){ctx.fillStyle='rgba(0,0,0,.35)';for(let s=x+seg;s<x+fw-d;s+=seg)ctx.fillRect(Math.round(s*UIQ)/UIQ,y,d,h)}
   if(f<1){ctx.fillStyle='rgba(255,255,255,.85)';ctx.fillRect(x+fw-d,y,d,Math.max(d,h-d))}}}}

// ---------- HUD: top bar, bottom panel, side panel, info slot, minimap frame ----------
function uiHudBar(){const th=uiTh(),hb=L.hudB,c=uiGet('hb'+th+W+'x'+hb+'@'+UIQ,()=>uiPaintHudBar(W,hb,th,UIQ));ctx.drawImage(c,0,0,W,hb+3)}
function uiPaintHudBar(w,hb,th,D){const T=UITH[th],U=new UB(w*D,(hb+3)*D),H0=hb*D;
 const ct=th?[14,22,36,.93]:[20,10,32,.92],cb=th?[8,13,22,.95]:[10,5,17,.94];ubBody(U,0,0,w*D,H0-D,ct,cb,th,true,w);
 // bottom lip: border with bevel, then a soft shadow onto the world
 const E=uiC(th?'#3a5272':UIC.bd),lt=uiMix(E,'#ffffff',.35),dk=uiMix(E,'#000000',.5);
 for(let i=0;i<w*D;i++){for(let k=0;k<D;k++)U.px(i,H0-D+k,D>=3&&k===D-1?dk:k===0&&D>=2?lt:E);for(let k=0;k<D*2;k++)U.px(i,H0+k,[0,0,0,1],.35*(1-k/(D*2)))}
 if(D>1){if(th===1){for(let x=D*16;x<w*D-D*8;x+=D*34)ubRivet(U,x,H0-D*3,Math.max(1,D-1),1);
   ubHazard(U,0,H0-D,D*12,D,D,.9);ubHazard(U,w*D-D*12,H0-D,D*12,D,D,.9);const c=uiC('#4fe3ff');for(let i=D*14;i<D*40&&i<w*D;i++)U.px(i,H0-D-1,c,.5)}
  else{// a segmented chitin spine along the lip (plates with seams, lit from above) and fangs hanging under it, veins along it
   const O=uiC(T.orn),O2=uiC(T.orn2),K=uiC(T.ornk),V=uiC(T.vein);
   for(let i=0;i<w*D;i++){const sg=i%(D*14),seam=sg<Math.max(1,D>>1);for(let k=0;k<D;k++){const y=H0-2*D+k;if(seam){U.px(i,y,K,.9);continue}
     U.px(i,y,k===0?O2:k<D-1?uiMix(T.orn,'#000000',.25+.25*(sg/(D*14))):K,k===0?.55:.85)}}
   for(let x=D*5;x<w*D-D*3;x+=D*9+((x*7)%(D*5))){const big=hsh(x,5)>.55,len=Math.round(D*(big?2.4+hsh(x,3)*.8:1.3+hsh(x,3)*.6)),w0=D*(big?1.5:1);
    for(let k=0;k<len;k++){const f=k/len,ww=Math.max(1,Math.round((1-f)*w0)),x0=x-(ww>>1);U.px(x0-1,H0+k,K,.8);U.px(x0+ww,H0+k,K,.8);
     for(let m=0;m<ww;m++)U.px(x0+m,H0+k,m===0&&ww>1?O2:O)}
    U.px(x,H0+len,big?V:K,big?.95:.7);if(big)U.px(x,H0+len-1,uiMix(T.vein,'#ffffff',.3),.8)}
   for(let x=D*3;x<w*D;x+=D*23)ubVein(U,x,H0-D*3,1,0,D*9,T.vein,.4,x)}}
 return U.cv()}
// the portrait bottom panel background (y = its top) with the recessed info slot
function uiBotPanel(y){const th=uiTh(),h=H-y,c=uiGet('bp'+th+W+'x'+h+'i'+L.infoH+'@'+UIQ,()=>uiPaintBot(W,h,L.infoH,th,UIQ));ctx.drawImage(c,0,y-2,W,h+2)}
function uiPaintBot(w,h,ih,th,D){const T=UITH[th],U=new UB(w*D,(h+2)*D),Y0=2*D;
 const ct=th?[16,24,38,.95]:[22,11,35,.95],cb=th?[7,11,19,.97]:[9,4,15,.97];ubBody(U,0,Y0,w*D,h*D,ct,cb,th,true,w*3);
 const E=uiC(th?'#6f8fb0':UIC.bd2),lt=uiMix(E,'#ffffff',.4),dk=uiMix(E,'#000000',.5);
 for(let i=0;i<w*D;i++){for(let k=0;k<D;k++)U.px(i,D+k,uiC(T.sh),.8);for(let k=0;k<D;k++)U.px(i,Y0+k,D>=2&&k===0?lt:D>=3&&k===D-1?dk:E)}
 // the info slot: a recessed screen
 const sx=D*2,sy=Y0+D+(D>1?1:0),sw=w*D-D*4,sh=(ih-2)*D;if(D>1&&sh>2){const sc=th?[4,14,20,.96]:[12,5,20,.96];
  for(let j=0;j<sh;j++)for(let i=0;i<sw;i++){let c=sc;if(th&&(j%2))c=[6,20,28,.96];U.px(sx+i,sy+j,c)}
  for(let i=0;i<sw;i++){U.px(sx+i,sy,[0,0,0,1],.55);U.px(sx+i,sy+sh-1,uiMix(E,'#000000',.2),.45)}for(let j=0;j<sh;j++){U.px(sx,sy+j,[0,0,0,1],.4);U.px(sx+sw-1,sy+j,uiMix(E,'#000000',.2),.3)}}
 if(D>1){if(th===1){ubHazard(U,0,Y0,D*14,D,D,.9);ubHazard(U,w*D-D*14,Y0,D*14,D,D,.9)}
  else{const O=uiC(T.orn),O2=uiC(T.orn2),K=uiC(T.ornk);for(let i=0;i<w*D;i+=D*14)for(let k=0;k<D;k++)U.px(i,Y0+k,K,.9);// plate seams
   for(let x=D*6;x<w*D-D*2;x+=D*11){const len=Math.round(D*(1+hsh(x,7)*.9)),w0=D*1.2;for(let k=1;k<=len;k++){const ww=Math.max(1,Math.round((1-k/(len+1))*w0)),x0=x-(ww>>1);U.px(x0-1,Y0-k,K,.7);U.px(x0+ww,Y0-k,K,.7);for(let m=0;m<ww;m++)U.px(x0+m,Y0-k,m===0&&ww>1?O2:O)}}}}
 return U.cv()}
// the landscape side panel background (x0 = its left edge)
function uiSidePanel(x0){const th=uiTh(),w=W-x0,h=H-L.hudB,c=uiGet('sp'+th+w+'x'+h+'@'+UIQ,()=>uiPaintSide(w,h,th,UIQ));ctx.drawImage(c,x0-2,L.hudB,w+2,h)}
function uiPaintSide(w,h,th,D){const T=UITH[th],U=new UB((w+2)*D,h*D),X0=2*D;
 const ct=th?[16,24,38,.95]:[22,11,35,.95],cb=th?[7,11,19,.97]:[9,4,15,.97];ubBody(U,X0,0,w*D,h*D,ct,cb,th,true,w*5);
 const E=uiC(th?'#6f8fb0':UIC.bd2),lt=uiMix(E,'#ffffff',.4),dk=uiMix(E,'#000000',.5);
 for(let j=0;j<h*D;j++){for(let k=0;k<D;k++)U.px(D+k,j,uiC(T.sh),.6);for(let k=0;k<D;k++)U.px(X0+k,j,D>=2&&k===0?lt:D>=3&&k===D-1?dk:E)}
 if(D>1){if(th===1){ubHazard(U,X0,h*D-D*16,D,D*14,D,.9);for(let y=D*12;y<h*D-D*20;y+=D*30)ubRivet(U,X0+D*2,y,Math.max(1,D-1),1)}
  else{const O=uiC(T.orn),O2=uiC(T.orn2),K=uiC(T.ornk);for(let j=0;j<h*D;j+=D*14)for(let k=0;k<D;k++)U.px(X0+k,j,K,.9);
   for(let y=D*6;y<h*D-D*2;y+=D*13){const len=Math.round(D*(1+hsh(y,5)*.9)),w0=D*1.2;for(let k=1;k<=len;k++){const ww=Math.max(1,Math.round((1-k/(len+1))*w0)),y0=y-(ww>>1);U.px(X0-k,y0-1,K,.7);U.px(X0-k,y0+ww,K,.7);for(let m=0;m<ww;m++)U.px(X0-k,y0+m,m===0&&ww>1?O2:O)}}}}
 return U.cv()}
// a translucent label box (toasts, the landscape info line): a pill with end caps in colour c
function uiPill(x,y,w,h,c,al){const th=uiTh(),cv=uiGet('pl'+th+w+'x'+h+(c||'')+'@'+UIQ,()=>uiPaintPill(w,h,c,th,UIQ));const a=ctx.globalAlpha;if(al!==undefined)ctx.globalAlpha=a*al;ctx.drawImage(cv,x-1,y-1,w+2,h+2);ctx.globalAlpha=a}
function uiPaintPill(w,h,c,th,D){const U=new UB((w+2)*D,(h+2)*D),A=uiC(c||(th?'#4fe3ff':'#b98cf0'));
 const cf=Math.max(0,Math.min(D*2,Math.floor((h*D)/2)));
 for(let j=0;j<U.h;j++)for(let i=0;i<U.w;i++){if(ubCut(i,j,0,0,U.w,U.h,cf+D))continue;const inn=!ubCut(i,j,D,D,w*D,h*D,cf)&&i>=D&&j>=D&&i<(w+1)*D&&j<(h+1)*D;
  if(!inn){U.px(i,j,[4,2,8,1],.75);continue}const t=(j-D)/(h*D);let col=th?[8,14,24,.86]:[14,6,22,.86];if(t<.18)col=th?[18,30,46,.9]:[30,14,44,.9];U.px(i,j,col)}
 if(D>1){for(let i=D+cf;i<(w+1)*D-cf;i++){U.px(i,D,uiMix(A,'#ffffff',.3),.45);U.px(i,(h+1)*D-1,A,.35)}
  for(let j=D+1;j<(h+1)*D-1;j++)for(let k=0;k<Math.max(1,D-1);k++){U.px(D+k+(ubCut(D+k,j,D,D,w*D,h*D,cf)?cf:0),j,A,.9-k*.3);U.px((w+1)*D-1-k-(ubCut((w+1)*D-1-k,j,D,D,w*D,h*D,cf)?cf:0),j,A,.9-k*.3)}}
 return U.cv()}
// the minimap frame (x,y,w,h = the map itself)
function uiMiniFrame(x,y,w,h){const th=uiTh(),c=uiGet('mf'+th+w+'x'+h+'@'+UIQ,()=>uiPaintMini(w,h,th,UIQ));ctx.drawImage(c,x-3,y-3,w+6,h+6)}
function uiPaintMini(w,h,th,D){const T=UITH[th],U=new UB((w+6)*D,(h+6)*D),E=uiC(th?'#6f8fb0':UIC.bd2),lt=uiMix(E,'#ffffff',.45),dk=uiMix(E,'#000000',.5),sh=uiC(T.sh);
 const X0=3*D,Y0=3*D,X1=(w+3)*D,Y1=(h+3)*D;
 for(let j=0;j<U.h;j++)for(let i=0;i<U.w;i++){const ins=i>=X0&&j>=Y0&&i<X1&&j<Y1;if(ins)continue;const o=i<D||j<D||i>=U.w-D||j>=U.h-D;if(o&&ubCut(i,j,0,0,U.w,U.h,D*2))continue;
  const r=Math.min(i-D,j-D,U.w-1-D-i,U.h-1-D-j);// distance into the frame
  let c=sh,a=o?.6:1;if(!o){if(r>=D*2-1){c=(i<X0&&j>=Y0&&j<Y1)||(j<Y0)?lt:dk;if(i>=X1||j>=Y1)c=dk}else if(r>=D)c=E;else c=uiC(T.rim)}U.px(i,j,c,a)}
 // inner shadow over the map edge
 if(D>1){for(let i=X0;i<X1;i++){U.px(i,Y0,[0,0,0,1],.5);U.px(i,Y0+1,[0,0,0,1],.2)}for(let j=Y0;j<Y1;j++){U.px(X0,j,[0,0,0,1],.5);U.px(X0+1,j,[0,0,0,1],.2)}
  // corner ornaments
  const L2=D*5;for(const[cx,cy,sx,sy]of[[D,D,1,1],[U.w-1-D,D,-1,1],[D,U.h-1-D,1,-1],[U.w-1-D,U.h-1-D,-1,-1]]){
   if(th===1){for(let k=0;k<L2;k++){U.px(cx+sx*k,cy,lt);U.px(cx,cy+sy*k,lt);U.px(cx+sx*k,cy+sy,E);U.px(cx+sx,cy+sy*k,E)}ubRivet(U,cx+sx*D*2-(sx<0?D-1:0),cy+sy*D*2-(sy<0?D-1:0),Math.max(1,D-1),1)}
   else{ubThorn(U,cx,cy,sx,0,Math.round(D*3.5),T);ubThorn(U,cx,cy,0,sy,Math.round(D*3.5),T);ubBulb(U,cx+sx*D*1.6,cy+sy*D*1.6,Math.max(.6,D*.35),T.vein,'#ffffff')}}
  if(th===1){const c=uiC('#4fe3ff');for(let i=X0+D*4;i<Math.min(X1-D*4,X0+D*14);i++)U.px(i,Y1+D+Math.floor(D/2),c,.8)}}
 return U.cv()}
// controller focus ring: animated corner brackets around b
function uiFocus(b){const t=NOW*4,p=((t|0)%2),d=1/UIQ,c=p?UIC.wa:'#fff1cc',x0=b.x-3,y0=b.y-3,x1=b.x+b.w+2,y1=b.y+b.h+1,L0=Math.min(6,Math.floor(b.w/3)),M0=Math.min(5,Math.floor(b.h/3));
 const o=(Math.sin(NOW*6)+1)*.5*(UIQ>1?.67:0);
 ctx.fillStyle=UIC.sh;for(const[x,y,sx,sy]of[[x0-o,y0-o,1,1],[x1+o,y0-o,-1,1],[x0-o,y1+o,1,-1],[x1+o,y1+o,-1,-1]]){ctx.fillRect(sx>0?x-d:x-L0+1-d,sy>0?y-d:y-d,L0+d*2,1+d*2);ctx.fillRect(sx>0?x-d:x-d,sy>0?y-d:y-M0+1-d,1+d*2,M0+d*2)}
 ctx.fillStyle=c;for(const[x,y,sx,sy]of[[x0-o,y0-o,1,1],[x1+o,y0-o,-1,1],[x0-o,y1+o,1,-1],[x1+o,y1+o,-1,-1]]){ctx.fillRect(sx>0?x:x-L0+1,y,L0,1);ctx.fillRect(x,sy>0?y:y-M0+1,1,M0)}
 ctx.globalAlpha=.55;ctx.fillStyle=c;ctx.fillRect(b.x-1,b.y-1,b.w+2,d);ctx.fillRect(b.x-1,b.y+b.h-d,b.w+2,d);ctx.fillRect(b.x-1,b.y-1,d,b.h);ctx.fillRect(b.x+b.w+1-d,b.y-1,d,b.h);ctx.globalAlpha=1}
// the battle banner band (y top, w wide, h tall) in colour c; sl 0..1 slides the accent lines in
function uiBanner(y,w,h,c,sl){const th=uiTh(),cv=uiGet('bn'+th+w+'x'+h+c+'@'+UIQ,()=>uiPaintBanner(w,h,c,th,UIQ));ctx.drawImage(cv,0,y-2,w,h+4);
 const d=1/UIQ,lw=Math.round(w*sl);ctx.fillStyle=c;ctx.fillRect(0,y,lw,1);ctx.fillRect(w-lw,y+h-1,lw,1);
 if(UIQ>1){ctx.fillStyle='rgba(255,255,255,.7)';ctx.fillRect(0,y+d,lw,d);ctx.fillRect(w-lw,y+h-1+d,lw,d);
  ctx.globalAlpha*=.35;ctx.fillStyle=c;ctx.fillRect(0,y-1,lw,1);ctx.fillRect(0,y+1,lw,1);ctx.fillRect(w-lw,y+h-2,lw,1);ctx.fillRect(w-lw,y+h,lw,1);ctx.globalAlpha/=.35;
  // a bright spark runs ahead of each line while it slides in
  if(sl<1){ctx.fillStyle='#ffffff';ctx.fillRect(lw-2,y-d,2,1+2*d);ctx.fillRect(w-lw,y+h-1-d,2,1+2*d)}}}
function uiPaintBanner(w,h,c,th,D){const U=new UB(w*D,(h+4)*D),A=uiC(c),base=th?[6,12,22]:[12,5,20];
 for(let j=0;j<U.h;j++){const yy=j-2*D,t=yy<0?0:yy>=h*D?0:1,e=Math.min(yy,h*D-1-yy)/(D*3);let a=t?.86:0;if(t&&e<1)a*=.55+.45*Math.max(0,e);
  if(!t){const o=yy<0?-yy:yy-h*D+1;a=.4*(1-o/(2*D+1))}for(let i=0;i<w*D;i++){const ed=Math.min(i,w*D-1-i)/(D*14);let aa=a;if(ed<1&&uiBay(i,j)>ed)aa*=.6;U.px(i,j,[base[0],base[1],base[2],1],aa)}}
 if(D>1){// faint scan rows in the band colour, and a diamond at each end of the band
  for(let j=2*D+D*2;j<(h+2)*D-D*2;j+=D*2)for(let i=0;i<w*D;i++)U.px(i,j,A,.035);
  for(const cx of[D*5,w*D-D*5]){const cy=(h*D>>1)+2*D;for(let k=0;k<=D*2;k++){U.rect(cx-k,cy-(D*2-k),k*2+1,1,A,.85);U.rect(cx-k,cy+(D*2-k),k*2+1,1,A,.85)}U.px(cx-1,cy-D,[255,255,255,1],.8)}}
 return U.cv()}
// ---------- small marks: list bullets and page dots ----------
// a list bullet: a beveled 3x3 gem with a drop shadow (old footprint x,y 3x3 plus the shadow row)
function uiBullet(x,y,col){if(UIQ<2){ctx.fillStyle=col;ctx.fillRect(x,y,3,3);ctx.fillStyle=UIC.sh;ctx.fillRect(x+1,y+3,3,1);return}
 const q=UIQ,cv=uiGet('bul'+col+'@'+q,()=>{const U=new UB(5*q,5*q),C=uiC(col),HI=uiMix(col,'#ffffff',.6),LO=uiMix(col,'#000000',.45),K=uiC(UIC.sh),c=2*q,r=1.5*q+.5;
  for(let Y=0;Y<U.h;Y++)for(let X=0;X<U.w;X++){const dx=Math.abs(X+.5-c-q*.6),dy=Math.abs(Y+.5-c-q*.6);if(dx+dy<=r)U.px(X,Y,K,.85)}
  for(let Y=0;Y<U.h;Y++)for(let X=0;X<U.w;X++){const sx=X+.5-c,sy=Y+.5-c;if(Math.abs(sx)+Math.abs(sy)>r)continue;U.set(X,Y,sy<-.2&&sx<.5?HI:sy>.3||sx>.8?LO:C)}
  U.px(c-q*.5,c-q*.5,uiC('#ffffff'),.95);return U.cv()});ctx.drawImage(cv,x-.5,y-.5,5,5)}
// page dots: n marks of 4x2 every 6 px from dx, the current one lit (a glowing pill) in colour col
function uiDots(dx,y,n,cur,col){for(let i=0;i<n;i++){const x=dx+i*6;if(UIQ<2){ctx.fillStyle=i===cur?col:UIC.bd;ctx.fillRect(x,y,4,2);continue}
 const on=i===cur,q=UIQ,cv=uiGet('dot'+(on?col:'off')+'@'+q,()=>{const U=new UB(6*q,4*q),C=uiC(on?col:UIC.bd),HI=uiMix(on?col:UIC.bd,'#ffffff',.55),LO=uiMix(on?col:UIC.bd,'#000000',.4);
   if(on)for(let Y=0;Y<U.h;Y++)for(let X=0;X<U.w;X++){if(ubCut(X,Y,0,0,U.w,U.h,q))continue;U.px(X,Y,C,.25)}
   for(let Y=q;Y<3*q;Y++)for(let X=q;X<5*q;X++){if(ubCut(X-q,Y-q,0,0,4*q,2*q,Math.max(1,q-1)))continue;U.set(X,Y,Y<q+Math.max(1,q>>1)?HI:Y>=3*q-Math.max(1,q>>1)?LO:C)}return U.cv()});
 ctx.drawImage(cv,x-1,y-1,6,4)}}
// ---------- HUD icons at the fine grid ----------
// uiIcon(name,x,y): a small UI sprite (i_bio, i_dna, i_sup, i_crown ...) redrawn at UIQ in its own footprint: the shape is
// smoothed (diagonals joined, outer corners rounded), coloured from the plain sprite, beveled (lit from the upper left), with a
// fine dark rim and a glint. Falls back to the plain frame at UIQ 1 or for sprites larger than 12 px.
function uiIcon(name,x,y){const s=SPR[name];if(!s)return;const f=s.f[0];if(UIQ<2||f.width>12||f.height>12){ctx.drawImage(f,x,y);return}
 const q=UIQ,cv=uiGet('ic'+name+'@'+q,()=>{const w=f.width,h=f.height,src=cx2d(mkCv(w,h));src.drawImage(f,0,0);const SD=src.getImageData(0,0,w,h).data,M=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++)M[i]=SD[i*4+3]>100?1:0;const O=q,W2=(w+2)*q,H2=(h+2)*q,F=uiCover(M,w,h,q,O,W2,H2,.34),U=new UB(W2,H2),K=uiC(UIC.sh);
  const col=(X,Y)=>{const cx=clamp(Math.floor((X-O)/q),0,w-1),cy=clamp(Math.floor((Y-O)/q),0,h-1);let best=null,bd=1e9;
   for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const a=cx+i,b=cy+j;if(a<0||b<0||a>=w||b>=h||!M[b*w+a])continue;const ex=(a+.5)*q+O-X,ey=(b+.5)*q+O-Y,d=ex*ex+ey*ey;if(d<bd){bd=d;best=b*w+a}}
   return best===null?null:[SD[best*4],SD[best*4+1],SD[best*4+2],1]};
  for(let Y=0;Y<H2;Y++)for(let X=0;X<W2;X++){if(F[Y*W2+X])continue;let n=0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1],[1,1]]){const xx=X-a,yy=Y-b;if(xx>=0&&yy>=0&&xx<W2&&yy<H2&&F[yy*W2+xx]){n=1;break}}if(n)U.px(X,Y,K,.75)}
  let gl=null;for(let Y=0;Y<H2;Y++)for(let X=0;X<W2;X++){if(!F[Y*W2+X])continue;const c=col(X,Y);if(!c)continue;const up=!F[(Y-1)*W2+X],lf=!F[Y*W2+X-1],dn=!F[(Y+1)*W2+X],rt=!F[Y*W2+X+1];
   let cc=c;if(up||lf)cc=uiMix(c,'#ffffff',.3);else if(dn||rt)cc=uiMix(c,'#000000',.35);U.set(X,Y,cc);if(!gl&&!up&&!lf&&F[(Y-1)*W2+X]&&F[Y*W2+X-1])gl=[X,Y]}
  if(gl)U.px(gl[0],gl[1],uiC('#ffffff'),.9);return U.cv()});ctx.drawImage(cv,x-1,y-1,cv.width/q,cv.height/q)}
