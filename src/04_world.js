// ===================== WORLD =====================
const WW=288,WH=448;
let MAP=null,terrCv=null,creepCv=null,creepX=null,CREEP=null,NOISE=null;
const CD={on:false,x0:0,y0:0,x1:0,y1:0,t:0};
const PG=8,PGW=WW/PG,PGH=WH/PG,PN=PGW*PGH;
const BLK=new Uint8Array(PN),BLKS=new Uint8Array(PN);

function makeNoise(seed){const R=mulberry32(seed),N=new Float32Array(WW*WH);
 for(const[sc,amp]of[[34,.58],[13,.3],[5,.12]]){const gw=Math.ceil(WW/sc)+2,gh=Math.ceil(WH/sc)+2,g=new Float32Array(gw*gh);for(let i=0;i<g.length;i++)g[i]=R();
  for(let y=0;y<WH;y++){const fy=y/sc,iy=fy|0,ty=fy-iy,sy=ty*ty*(3-2*ty);for(let x=0;x<WW;x++){const fx=x/sc,ix=fx|0,tx=fx-ix,sx=tx*tx*(3-2*tx),i0=iy*gw+ix;
   N[y*WW+x]+=amp*lerp(lerp(g[i0],g[i0+1],sx),lerp(g[i0+gw],g[i0+gw+1],sx),sy)}}}
 return N}

function genMap(seed){const R=mulberry32(seed);const m={seed:seed,rocks:[],pools:[],fields:[],nodes:[],cry:[],bones:[],craters:[],lz:{}};
 m.hx=Math.round(WW/2+(R()-.5)*24);m.hy=Math.round(WH*.57+(R()-.5)*20);
 m.lz.N={x:Math.round(WW/2+(R()-.5)*90),y:30};m.lz.S={x:Math.round(WW/2+(R()-.5)*90),y:WH-28};
 m.lz.W={x:24,y:Math.round(WH*.4+(R()-.5)*110)};m.lz.E={x:WW-24,y:Math.round(WH*.4+(R()-.5)*110)};
 const a0=R()*TAU;
 for(const[a,d]of[[a0,42],[a0+Math.PI*(.75+R()*.5),44]])m.fields.push({x:clamp(m.hx+Math.cos(a)*d,24,WW-24),y:clamp(m.hy+Math.sin(a)*d*.9,24,WH-24),n:3,amt:800,near:1});
 for(const[x,y]of[[46,84],[WW-46,100],[46,WH-100],[WW-48,WH-86]])m.fields.push({x:x+(R()-.5)*24,y:y+(R()-.5)*30,n:4,amt:700,near:0});
 m.fields.forEach((f,fi)=>{for(let i=0;i<f.n;i++){const a=i*TAU/f.n+R()*.6,d=5+R()*3;m.nodes.push({x:Math.round(f.x+Math.cos(a)*d),y:Math.round(f.y+Math.sin(a)*d*.8),f:fi,max:f.amt,amt:f.amt,r:4,n:0})}});
 const lzs=[m.lz.N,m.lz.S,m.lz.W,m.lz.E];
 for(let tries=0;tries<500&&m.rocks.length<16;tries++){const r=4+R()*8,x=10+R()*(WW-20),y=12+R()*(WH-24);
  if(dd(x,y,m.hx,m.hy)<(64+r)*(64+r))continue;let ok=true;
  for(const f of m.fields)if(dd(x,y,f.x,f.y)<(22+r)*(22+r))ok=false;
  for(const l of lzs)if(dd(x,y,l.x,l.y)<(26+r)*(26+r))ok=false;
  for(const k of m.rocks)if(dd(x,y,k.x,k.y)<(r+k.r+14)*(r+k.r+14))ok=false;
  if(ok)m.rocks.push({x:x,y:y,r:r})}
 for(let tries=0;tries<300&&m.pools.length<4;tries++){const rx=8+R()*7,ry=5+R()*3,x=20+R()*(WW-40),y=30+R()*(WH-60);
  if(dd(x,y,m.hx,m.hy)<70*70)continue;let ok=true;for(const f of m.fields)if(dd(x,y,f.x,f.y)<34*34)ok=false;
  for(const k of m.rocks)if(dd(x,y,k.x,k.y)<(k.r+rx+6)*(k.r+rx+6))ok=false;for(const p of m.pools)if(dd(x,y,p.x,p.y)<50*50)ok=false;
  if(ok)m.pools.push({x:x,y:y,rx:rx,ry:ry})}
 for(let i=0;i<14;i++)m.cry.push({x:R()*WW,y:R()*WH,h:3+R()*4|0,c:R()<.6?0:1,n:1+(R()*3|0)});
 for(let i=0;i<4;i++)m.bones.push({x:20+R()*(WW-40),y:20+R()*(WH-40),s:R()<.5?1:-1});
 for(let i=0;i<10;i++)m.craters.push({x:R()*WW,y:R()*WH,r:4+R()*9});
 return m}

function inPool(x,y){for(const p of MAP.pools){const nx=(x-p.x)/p.rx,ny=(y-p.y)/p.ry;if(nx*nx+ny*ny<1)return true}return false}

function renderTerrain(){
 NOISE=makeNoise(MAP.seed^0x9e3779b9);
 terrCv=mkCv(WW,WH);const x=cx2d(terrCv),img=x.createImageData(WW,WH),D=img.data;
 const GP=['#160b1b','#1c0f23','#22132b','#291833','#301d3b','#382244'].map(hex2rgb);
 for(let y=0;y<WH;y++)for(let i=0;i<WW;i++){const j=y*WW+i,n=NOISE[j],h=hsh(i,y);let k=Math.floor((n-.18)*6.2+(h-.5)*.9);k=clamp(k,0,4);
  if(h>.993)k=5;const c=GP[k];D[j*4]=c[0];D[j*4+1]=c[1];D[j*4+2]=c[2];D[j*4+3]=255}
 x.putImageData(img,0,0);const R=mulberry32(MAP.seed^0x1234);
 for(let i=0;i<60;i++){x.fillStyle=R()<.5?'#3a2646':'#120914';let cx=R()*WW,cy=R()*WH;for(let k=0;k<6+R()*10;k++){x.fillRect(cx|0,cy|0,1,1);cx+=R()<.5?1:-1;cy+=R()<.6?1:0}}
 for(const c of MAP.craters){for(let a=0;a<TAU;a+=.12){const px=c.x+Math.cos(a)*c.r,py=c.y+Math.sin(a)*c.r*.6;x.fillStyle=Math.sin(a)<0?'#3e2a4b':'#110812';x.fillRect(px|0,py|0,1,1)}
  x.fillStyle='#140a18';x.globalAlpha=.6;for(let k=0;k<c.r*1.5;k++)x.fillRect(c.x+(R()-.5)*c.r*1.3|0,c.y+(R()-.5)*c.r*.7|0,1,1);x.globalAlpha=1}
 for(const b of MAP.bones){x.fillStyle='#8a7a5a';for(let k=0;k<5;k++){const bx=b.x+k*4*b.s;for(let t=0;t<7;t++){x.fillRect(bx+Math.sin(t*.45)*3*b.s|0,b.y-6+t*2,1,1)}}x.fillStyle='#d8c9a0';x.fillRect(b.x-2,b.y-7,14*b.s|0||1,1);
  x.fillStyle='#d8c9a0';for(let k=0;k<5;k++)x.fillRect(b.x+k*4*b.s,b.y-6,1,1)}
 for(const p of MAP.pools){for(let y=-p.ry-1;y<=p.ry+1;y++)for(let i=-p.rx-1;i<=p.rx+1;i++){const nx=i/p.rx,ny=y/p.ry,d=nx*nx+ny*ny;if(d>1.15)continue;
   x.fillStyle=d>1?'#0c2a1a':d>.7?'#1f5e2e':d>.35?'#2a8a40':'#37b24a';if(d<.12&&hsh(i,y)>.5)x.fillStyle='#7cff4f';x.fillRect(p.x+i|0,p.y+y|0,1,1)}}
 for(const k of MAP.rocks){const r=k.r;x.fillStyle='rgba(8,3,12,.55)';for(let y=-r*.5;y<=r*.5;y++)for(let i=-r;i<=r;i++){if((i*i)/(r*r)+(y*y)/(r*r*.25)<=1)x.fillRect(k.x+i+2|0,k.y+y+r*.35|0,1,1)}
  for(let y=-r;y<=r*.6;y++)for(let i=-r;i<=r;i++){const nx=i/r,ny=y/(r*.8),d=nx*nx+ny*ny+(hsh(i+(k.x|0),y)-.5)*.25;if(d>1)continue;
   const s=-nx*.5-ny*.8;x.fillStyle=d>.82?'#0e0712':s>.5?'#7e6a96':s>.1?'#62507a':s>-.4?'#463452':'#2e2238';x.fillRect(k.x+i|0,k.y+y|0,1,1)}
  x.fillStyle='#9a88b2';x.fillRect(k.x-r*.4|0,k.y-r*.55|0,1,1)}
 for(const c of MAP.cry){const col=c.c?['#ff5fae','#ffb3dc','#6b1f5e']:['#4fe3ff','#c9f8ff','#1a6f8a'];for(let n=0;n<c.n;n++){const cx=(c.x+n*3)|0,h=c.h-n;
  x.fillStyle='#0b0410';x.fillRect(cx-1,c.y-h-1,3,h+2);x.fillStyle=col[2];x.fillRect(cx,c.y-h,1,h);x.fillStyle=col[0];x.fillRect(cx,c.y-h,1,h-1);x.fillStyle=col[1];x.fillRect(cx,c.y-h,1,1)}}
 creepCv=mkCv(WW,WH);creepX=cx2d(creepCv);CREEP=new Uint8Array(WW*WH);
 BLK.fill(0);for(let cy=0;cy<PGH;cy++)for(let cx=0;cx<PGW;cx++){const px=cx*PG+PG/2,py=cy*PG+PG/2;for(const k of MAP.rocks)if(dd(px,py,k.x,k.y)<(k.r+3)*(k.r+3))BLK[cy*PGW+cx]=1}
}
const CRC=['#2a0a2e','#3a0d3c','#4a1449','#561a57','#7a2a72','#a8408f','#ff5fae'].map(hex2rgb);
function creepMark(x0,y0,x1,y1){if(!CD.on){CD.on=true;CD.x0=x0;CD.y0=y0;CD.x1=x1;CD.y1=y1}else{CD.x0=Math.min(CD.x0,x0);CD.y0=Math.min(CD.y0,y0);CD.x1=Math.max(CD.x1,x1);CD.y1=Math.max(CD.y1,y1)}}
function creepMarkE(e,r){r=(r||e.d.creep||0)+8;creepMark(e.x-r,e.y-r,e.x+r,e.y+r)}
function creepFlush(){if(!CD.on)return;CD.on=false;
 const x0=clamp(Math.floor(CD.x0),0,WW-1),y0=clamp(Math.floor(CD.y0),0,WH-1),x1=clamp(Math.ceil(CD.x1),0,WW-1),y1=clamp(Math.ceil(CD.y1),0,WH-1);
 const w=x1-x0+1,h=y1-y0+1;if(w<1||h<1)return;const src=[];
 for(const e of ENTS)if(!e.dead&&e.t===0&&e.d.bld&&e.cr>0&&e.x+e.cr+8>=x0&&e.x-e.cr-8<=x1&&e.y+e.cr+8>=y0&&e.y-e.cr-8<=y1)src.push(e);
 const img=creepX.createImageData(w,h),D=img.data;
 for(let y=0;y<h;y++)for(let i=0;i<w;i++){const px=x0+i,py=y0+y,j=py*WW+px,n=NOISE[j];let best=-99;
  for(let s=0;s<src.length;s++){const e=src[s],dx=px-e.x,dy=(py-e.y)*1.15,v=e.cr+(n-.5)*9-Math.sqrt(dx*dx+dy*dy);if(v>best)best=v}
  const o=(y*w+i)*4;if(best<0){CREEP[j]=0;continue}CREEP[j]=1;
  let k;if(best<1.2)k=4;else if(best<2.4)k=3;else{const vein=Math.abs(((n*9)%1)-.5);k=vein<.05?4:(n+hsh(px,py)*.25>.62?2:1);if(hsh(py,px)>.996)k=6;else if(vein<.02)k=5}
  const c=CRC[k];D[o]=c[0];D[o+1]=c[1];D[o+2]=c[2];D[o+3]=255}
 creepX.putImageData(img,x0,y0)}
function onCreep(x,y){x|=0;y|=0;return x>=0&&y>=0&&x<WW&&y<WH&&CREEP[y*WW+x]>0}

// ---- path grid ----
function rebuildBlockS(){BLKS.fill(0);for(const e of ENTS){if(e.dead||!e.d.bld)continue;const r=e.r+2;
 for(let cy=Math.max(0,((e.y-r)/PG)|0);cy<=Math.min(PGH-1,((e.y+r)/PG)|0);cy++)for(let cx=Math.max(0,((e.x-r)/PG)|0);cx<=Math.min(PGW-1,((e.x+r)/PG)|0);cx++){
  const px=cx*PG+PG/2,py=cy*PG+PG/2;if(dd(px,py,e.x,e.y)<r*r+16)BLKS[cy*PGW+cx]=1}}}
function blockedAt(x,y){const cx=(x/PG)|0,cy=(y/PG)|0;if(cx<0||cy<0||cx>=PGW||cy>=PGH)return true;const i=cy*PGW+cx;return BLK[i]||BLKS[i]}
function lineClear(x0,y0,x1,y1){const dx=x1-x0,dy=y1-y0,d=Math.sqrt(dx*dx+dy*dy),n=Math.ceil(d/4);
 for(let k=1;k<n;k++){const t=k/n,x=x0+dx*t,y=y0+dy*t;if(t*d<9||(1-t)*d<9)continue;if(blockedAt(x,y))return false}return true}
const AG=new Float32Array(PN),AF=new Float32Array(PN),AC=new Int32Array(PN),AS=new Int32Array(PN),ACL=new Int32Array(PN),AH=new Int32Array(PN*8);let AST=0;
function findPath(sx,sy,tx,ty){
 tx=clamp(tx,1,WW-1);ty=clamp(ty,1,WH-1);if(lineClear(sx,sy,tx,ty))return null;
 const s=clamp((sy/PG)|0,0,PGH-1)*PGW+clamp((sx/PG)|0,0,PGW-1),t=clamp((ty/PG)|0,0,PGH-1)*PGW+clamp((tx/PG)|0,0,PGW-1);if(s===t)return null;
 AST++;let hn=0;const tcx=t%PGW,tcy=(t/PGW)|0;
 const H=i=>{const dx=Math.abs(i%PGW-tcx),dy=Math.abs(((i/PGW)|0)-tcy);return dx+dy-.59*Math.min(dx,dy)};
 const push=i=>{let k=hn++;AH[k]=i;while(k>0){const p=(k-1)>>1;if(AF[AH[p]]<=AF[AH[k]])break;const tmp=AH[p];AH[p]=AH[k];AH[k]=tmp;k=p}};
 const pop=()=>{const top=AH[0];hn--;if(hn>0){AH[0]=AH[hn];let k=0;for(;;){const l=k*2+1,r=l+1;let m=k;if(l<hn&&AF[AH[l]]<AF[AH[m]])m=l;if(r<hn&&AF[AH[r]]<AF[AH[m]])m=r;if(m===k)break;const tmp=AH[m];AH[m]=AH[k];AH[k]=tmp;k=m}}return top};
 AS[s]=AST;AG[s]=0;AF[s]=H(s);AC[s]=-1;push(s);let found=false,iter=0;
 while(hn>0&&iter++<2500){const c=pop();if(c===t){found=true;break}if(ACL[c]===AST)continue;ACL[c]=AST;const cx=c%PGW,cy=(c/PGW)|0;
  for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){if(!ox&&!oy)continue;const nx=cx+ox,ny=cy+oy;if(nx<0||ny<0||nx>=PGW||ny>=PGH)continue;const ni=ny*PGW+nx;
   if(ni!==t&&(BLK[ni]||BLKS[ni]))continue;if(ox&&oy&&(BLK[cy*PGW+nx]||BLK[ny*PGW+cx]))continue;
   const g=AG[c]+(ox&&oy?1.414:1);if(AS[ni]===AST&&g>=AG[ni])continue;AS[ni]=AST;AG[ni]=g;AF[ni]=g+H(ni);AC[ni]=c;push(ni)}}
 if(!found)return null;
 const pts=[];let c=t;while(c!==-1&&c!==s){pts.push((c%PGW)*PG+PG/2,((c/PGW)|0)*PG+PG/2);c=AC[c]}
 const rev=[];for(let i=pts.length-2;i>=0;i-=2)rev.push(pts[i],pts[i+1]);rev[rev.length-2]=tx;rev[rev.length-1]=ty;
 const out=[];let cx=sx,cy=sy,i=0;const n=rev.length/2;
 while(i<n){let j=n-1;while(j>i&&!lineClear(cx,cy,rev[j*2],rev[j*2+1]))j--;out.push(rev[j*2],rev[j*2+1]);cx=rev[j*2];cy=rev[j*2+1];i=j+1}
 return out}

function nearestNode(x,y,avoid){let best=null,bs=1e18;for(const n of G.fungus){if(n.amt<3)continue;const s=dd(x,y,n.x,n.y)+n.n*n.n*90+(avoid&&n===avoid?400:0);if(s<bs){bs=s;best=n}}return best}
function nearestDrop(x,y){let best=null,bs=1e18;for(const e of ENTS){if(e.dead||e.t!==0||!e.d.drop||e.prog<1)continue;const s=dd(x,y,e.x,e.y);if(s<bs){bs=s;best=e}}return best}
function canBuildAt(type,x,y){const d=DEF[type],r=d.r;if(x<r+4||y<r+4||x>WW-r-4||y>WH-r-4)return false;
 if(!d.anyw){for(let a=0;a<8;a++){if(!onCreep(x+Math.cos(a*TAU/8)*r,y+Math.sin(a*TAU/8)*r*.8))return false}if(!onCreep(x,y))return false}else if(inPool(x,y))return false;
 for(const k of MAP.rocks)if(dd(x,y,k.x,k.y)<(k.r+r+2)*(k.r+r+2))return false;
 for(const n of G.fungus)if(dd(x,y,n.x,n.y)<(r+8)*(r+8))return false;
 for(const e of ENTS)if(!e.dead&&e.d.bld&&dd(x,y,e.x,e.y)<(e.r+r+3)*(e.r+r+3))return false;
 return true}
function findBuildSpot(type,x,y){if(canBuildAt(type,x,y))return[x,y];for(let rad=6;rad<80;rad+=5)for(let a=0;a<TAU;a+=.5){const px=Math.round(x+Math.cos(a)*rad),py=Math.round(y+Math.sin(a)*rad);if(canBuildAt(type,px,py))return[px,py]}return null}
