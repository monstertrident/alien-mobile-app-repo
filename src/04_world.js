// ===================== WORLD =====================
// The map size is set per game: new games use the big map, saves from v1 keep the original small one.
let WW=432,WH=672;const MAPSZ={big:[432,672],small:[288,448]};
let MAP=null,terrCv=null,creepCv=null,creepX=null,CREEP=null,NOISE=null;
const CD={on:false,x0:0,y0:0,x1:0,y1:0,t:0};
const PG=8;let PGW=WW/PG,PGH=WH/PG,PN=PGW*PGH;
let BLK=new Uint8Array(PN),BLKS=new Uint8Array(PN);const OBS=[];
function setWorld(w,h){if(w===WW&&h===WH)return;WW=w;WH=h;PGW=WW/PG;PGH=WH/PG;PN=PGW*PGH;BLK=new Uint8Array(PN);BLKS=new Uint8Array(PN);
 AG=new Float32Array(PN);AF=new Float32Array(PN);AC=new Int32Array(PN);AS=new Int32Array(PN);ACL=new Int32Array(PN);AH=new Int32Array(PN*8);AST=0;gridAlloc();miniCv=null}

function makeNoise(seed){const R=mulberry32(seed),N=new Float32Array(WW*WH);
 for(const[sc,amp]of[[34,.58],[13,.3],[5,.12]]){const gw=Math.ceil(WW/sc)+2,gh=Math.ceil(WH/sc)+2,g=new Float32Array(gw*gh);for(let i=0;i<g.length;i++)g[i]=R();
  for(let y=0;y<WH;y++){const fy=y/sc,iy=fy|0,ty=fy-iy,sy=ty*ty*(3-2*ty);for(let x=0;x<WW;x++){const fx=x/sc,ix=fx|0,tx=fx-ix,sx=tx*tx*(3-2*tx),i0=iy*gw+ix;
   N[y*WW+x]+=amp*lerp(lerp(g[i0],g[i0+1],sx),lerp(g[i0+gw],g[i0+gw+1],sx),sy)}}}
 return N}

function genMap(seed){return WW===288&&WH===448?genMapSmall(seed):genMapBig(seed)}
function genMapSmall(seed){const R=mulberry32(seed);const m={seed:seed,rocks:[],pools:[],fields:[],nodes:[],cry:[],bones:[],craters:[],lz:{}};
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

// Big map: more fungus fields, rock ridges with gaps that armies must route around, more pools.
function genMapBig(seed){const R=mulberry32(seed);const m={seed:seed,rocks:[],pools:[],fields:[],nodes:[],cry:[],bones:[],craters:[],lz:{}};
 m.hx=Math.round(WW/2+(R()-.5)*36);m.hy=Math.round(WH*.56+(R()-.5)*30);
 m.lz.N={x:Math.round(WW/2+(R()-.5)*150),y:34};m.lz.S={x:Math.round(WW/2+(R()-.5)*150),y:WH-32};
 m.lz.W={x:28,y:Math.round(WH*.38+(R()-.5)*160)};m.lz.E={x:WW-28,y:Math.round(WH*.38+(R()-.5)*160)};
 const a0=R()*TAU;
 for(const[a,d]of[[a0,42],[a0+Math.PI*(.75+R()*.5),44]])m.fields.push({x:clamp(m.hx+Math.cos(a)*d,24,WW-24),y:clamp(m.hy+Math.sin(a)*d*.9,24,WH-24),n:3,amt:800,near:1});
 for(const[x,y]of[[62,112],[WW-62,128],[60,WH-128],[WW-64,WH-112],[WW*.5,96],[WW*.5,WH-80]])m.fields.push({x:Math.round(x+(R()-.5)*30),y:Math.round(y+(R()-.5)*34),n:4,amt:700,near:0});
 m.fields.forEach((f,fi)=>{for(let i=0;i<f.n;i++){const a=i*TAU/f.n+R()*.6,d=5+R()*3;m.nodes.push({x:Math.round(f.x+Math.cos(a)*d),y:Math.round(f.y+Math.sin(a)*d*.8),f:fi,max:f.amt,amt:f.amt,r:4,n:0})}});
 const lzs=[m.lz.N,m.lz.S,m.lz.W,m.lz.E];
 const okRock=(x,y,r,skip)=>{if(x<r+6||y<r+8||x>WW-r-6||y>WH-r-8)return false;if(dd(x,y,m.hx,m.hy)<(74+r)*(74+r))return false;
  for(const f of m.fields)if(dd(x,y,f.x,f.y)<(24+r)*(24+r))return false;for(const l of lzs)if(dd(x,y,l.x,l.y)<(34+r)*(34+r))return false;
  for(const k of m.rocks)if(k.g!==skip&&dd(x,y,k.x,k.y)<(r+k.r+14)*(r+k.r+14))return false;return true};
 // ridges: a wall of overlapping boulders with a gap
 for(let g=1,tries=0;g<=4&&tries<200;tries++){const x0=40+R()*(WW-80),y0=50+R()*(WH-100),a=R()*TAU,n=5+(R()*3|0),gap=1+(R()*(n-2)|0),pts=[];let px=x0,py=y0,ok=true;
  for(let i=0;i<n;i++){const r=6+R()*3;if(i!==gap){if(!okRock(px,py,r,g)){ok=false;break}pts.push({x:px,y:py,r:r,g:g})}const st=i===gap-1||i===gap?r+9:r*1.45;px+=Math.cos(a)*st;py+=Math.sin(a)*st*.8}
  if(ok&&pts.length>=4){for(const p of pts)m.rocks.push(p);g++}}
 for(let tries=0;tries<900&&m.rocks.length<52;tries++){const r=4+R()*9,x=10+R()*(WW-20),y=12+R()*(WH-24);if(okRock(x,y,r,-1))m.rocks.push({x:x,y:y,r:r})}
 for(let tries=0;tries<500&&m.pools.length<7;tries++){const rx=8+R()*8,ry=5+R()*3,x=24+R()*(WW-48),y=30+R()*(WH-60);
  if(dd(x,y,m.hx,m.hy)<80*80)continue;let ok=true;for(const f of m.fields)if(dd(x,y,f.x,f.y)<34*34)ok=false;for(const l of lzs)if(dd(x,y,l.x,l.y)<30*30)ok=false;
  for(const k of m.rocks)if(dd(x,y,k.x,k.y)<(k.r+rx+6)*(k.r+rx+6))ok=false;for(const p of m.pools)if(dd(x,y,p.x,p.y)<60*60)ok=false;
  if(ok)m.pools.push({x:x,y:y,rx:rx,ry:ry})}
 for(let i=0;i<30;i++)m.cry.push({x:R()*WW,y:R()*WH,h:3+R()*4|0,c:R()<.6?0:1,n:1+(R()*3|0)});
 for(let i=0;i<8;i++)m.bones.push({x:20+R()*(WW-40),y:20+R()*(WH-40),s:R()<.5?1:-1});
 for(let i=0;i<22;i++)m.craters.push({x:R()*WW,y:R()*WH,r:4+R()*10});
 return m}

function inPool(x,y){for(const p of MAP.pools){const nx=(x-p.x)/p.rx,ny=(y-p.y)/p.ry;if(nx*nx+ny*ny<1)return true}return false}

function renderTerrain(){
 NOISE=makeNoise(MAP.seed^0x9e3779b9);
 terrCv=mkCv(WW,WH);const x=cx2d(terrCv),img=x.createImageData(WW,WH),D=img.data;
 const GP=['#160b1b','#1c0f23','#22132b','#291833','#301d3b','#382244'].map(hex2rgb);
 for(let y=0;y<WH;y++)for(let i=0;i<WW;i++){const j=y*WW+i,n=NOISE[j],h=hsh(i,y);let k=Math.floor((n-.18)*6.2+(h-.5)*.9);k=clamp(k,0,4);
  if(h>.993)k=5;const c=GP[k];D[j*4]=c[0];D[j*4+1]=c[1];D[j*4+2]=c[2];D[j*4+3]=255}
 x.putImageData(img,0,0);terrainFeatures(x,1);hdReset();
 creepCv=mkCv(WW,WH);creepX=cx2d(creepCv);CREEP=new Uint8Array(WW*WH);
 BLK.fill(0);for(let cy=0;cy<PGH;cy++)for(let cx=0;cx<PGW;cx++){const px=cx*PG+PG/2,py=cy*PG+PG/2;for(const k of MAP.rocks)if(dd(px,py,k.x,k.y)<(k.r+3)*(k.r+3))BLK[cy*PGW+cx]=1}
}
const CRC=['#2a0a2e','#3a0d3c','#4a1449','#561a57','#7a2a72','#a8408f','#ff5fae'].map(hex2rgb);
function creepMark(x0,y0,x1,y1){if(!CD.on){CD.on=true;CD.x0=x0;CD.y0=y0;CD.x1=x1;CD.y1=y1}else{CD.x0=Math.min(CD.x0,x0);CD.y0=Math.min(CD.y0,y0);CD.x1=Math.max(CD.x1,x1);CD.y1=Math.max(CD.y1,y1)}}
function creepMarkE(e,r){r=(r||e.d.creep||0)+8;creepMark(e.x-r,e.y-r,e.x+r,e.y+r)}
function creepFlush(){if(!CD.on)return;CD.on=false;if(HDC.done)hdCreepMark(CD.x0,CD.y0,CD.x1,CD.y1);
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
// ---- HD terrain + creep (3x detail), built in slices across frames the first time the player zooms in ----
const HDT={q:3,cv:null,done:0,row:0,img:null,seed:-1},HDC={q:3,cv:null,x:null,done:0,dirty:null};
function hdReset(){HDT.cv=null;HDT.done=0;HDT.row=0;HDT.img=null;HDT.seed=-1;HDC.cv=null;HDC.done=0;HDC.dirty=null}
function noiseAt(x,y){x=clamp(x,0,WW-1.001);y=clamp(y,0,WH-1.001);const ix=x|0,iy=y|0,fx=x-ix,fy=y-iy,i=iy*WW+ix,i2=Math.min(ix+1,WW-1)-ix;
 const a=NOISE[i],b=NOISE[i+i2],c=iy<WH-1?NOISE[i+WW]:a,d=iy<WH-1?NOISE[i+WW+i2]:b;return lerp(lerp(a,b,fx),lerp(c,d,fx),fy)}
function hdJob(){if(HDT.done)return;const q=HDT.q,w=WW*q,h=WH*q;
 if(!HDT.cv||HDT.seed!==MAP.seed){HDT.cv=mkCv(w,h);HDT.img=cx2d(HDT.cv).createImageData(w,h);HDT.row=0;HDT.seed=MAP.seed}
 const D=HDT.img.data,GP=HDGP,t0=performance.now();
 while(HDT.row<h&&performance.now()-t0<7){const y=HDT.row++,wy=(y+.5)/q;for(let x=0;x<w;x++){const wx=(x+.5)/q,n=noiseAt(wx,wy)+(hsh(x*3+1,y*5+7)-.5)*.05,hc=hsh(wx|0,wy|0),hf=hsh(x,y);
  let k=(n-.18)*6.2+(hc*.6+hf*.4-.5)*.9;let ki=clamp(Math.floor(k),0,4);if(hc>.993&&hf>.3)ki=5;const fr=k-Math.floor(k),c=GP[ki],c2=GP[Math.min(5,ki+1)],m=ki<4&&fr>.82?.5:0,j=(y*w+x)*4;
  D[j]=c[0]+(c2[0]-c[0])*m;D[j+1]=c[1]+(c2[1]-c[1])*m;D[j+2]=c[2]+(c2[2]-c[2])*m;D[j+3]=255}}
 if(HDT.row>=h){const x=cx2d(HDT.cv);x.putImageData(HDT.img,0,0);HDT.img=null;terrainFeatures(x,q);HDT.done=1;hdCreepAll()}}
const HDGP=['#160b1b','#1c0f23','#22132b','#291833','#301d3b','#382244'].map(hex2rgb);
// rocks, pools, craters, bones and crystals, drawn at any detail level q (1 = the classic map)
function terrainFeatures(x,q){const R=mulberry32(MAP.seed^0x1234),P=(px,py,w,h)=>{const ww=Math.round((w===undefined?1:w)*q)||1,hh=Math.round((h===undefined?1:h)*q)||1;x.fillRect(Math.round(px*q),Math.round(py*q),ww,hh)};
 const f=1/q;
 for(let i=0;i<60;i++){const c1=R()<.5;let cx=R()*WW,cy=R()*WH;const n=6+R()*10;for(let k=0;k<n;k++){x.fillStyle=c1?'#3a2646':'#120914';if(q>1){x.globalAlpha=.85;P(cx+.15,cy+.15,.7,.7);x.globalAlpha=1}else P(cx|0,cy|0);cx+=R()<.5?1:-1;cy+=R()<.6?1:0}}
 for(const c of MAP.craters){for(let a=0;a<TAU;a+=.12*f){const px=c.x+Math.cos(a)*c.r,py=c.y+Math.sin(a)*c.r*.6;x.fillStyle=Math.sin(a)<0?'#3e2a4b':'#110812';if(q>1)P(px,py,f*1.6,f*1.6);else P(px|0,py|0)}
  x.fillStyle='#140a18';x.globalAlpha=.6;for(let k=0;k<c.r*1.5;k++)P(q>1?c.x+(R()-.5)*c.r*1.3:c.x+(R()-.5)*c.r*1.3|0,q>1?c.y+(R()-.5)*c.r*.7:c.y+(R()-.5)*c.r*.7|0,q>1?.8:1,q>1?.6:1);x.globalAlpha=1}
 for(const b of MAP.bones){x.fillStyle='#8a7a5a';for(let k=0;k<5;k++){const bx=b.x+k*4*b.s;for(let t=0;t<7*q;t++){const tt=t/q;P(q>1?bx+Math.sin(tt*.45)*3*b.s:bx+Math.sin(t*.45)*3*b.s|0,b.y-6+tt*2,q>1?f*1.5:1,q>1?f*1.5:1)}}
  x.fillStyle='#d8c9a0';P(b.x-2,b.y-7,14*b.s||1,q>1?.7:1);for(let k=0;k<5;k++)P(b.x+k*4*b.s,b.y-6,1,1)}
 for(const p of MAP.pools){for(let y=(-p.ry-1)*q;y<=(p.ry+1)*q;y++)for(let i=(-p.rx-1)*q;i<=(p.rx+1)*q;i++){const nx=i/q/p.rx,ny=y/q/p.ry,d=nx*nx+ny*ny;if(d>1.15)continue;
   x.fillStyle=d>1?'#0c2a1a':d>.7?'#1f5e2e':d>.35?'#2a8a40':'#37b24a';if(d<.12&&hsh((i/q)|0,(y/q)|0)>.5)x.fillStyle='#7cff4f';
   if(q>1){if(d<=1&&d>.6&&hsh(i,y)>.9)x.fillStyle='#4fc864';if(d<.55&&(nx-ny*.6)<-.35&&d>.2)x.fillStyle='#5ad46a'}
   x.fillRect((p.x*q+i)|0,(p.y*q+y)|0,1,1)}}
 for(const k of MAP.rocks){const r=k.r;x.fillStyle='rgba(8,3,12,.55)';for(let y=-r*.5*q;y<=r*.5*q;y++)for(let i=-r*q;i<=r*q;i++){const ii=i/q,yy=y/q;if((ii*ii)/(r*r)+(yy*yy)/(r*r*.25)<=1)x.fillRect(((k.x+2)*q+i)|0,((k.y+r*.35)*q+y)|0,1,1)}
  for(let y=-r*q;y<=r*.6*q;y++)for(let i=-r*q;i<=r*q;i++){const ii=q>1?i/q:i,yy=q>1?y/q:y,nx=ii/r,ny=yy/(r*.8),d=nx*nx+ny*ny+(hsh((ii|0)+(k.x|0),yy|0)-.5)*.25+(q>1?(hsh(i+(k.x*q|0),y)-.5)*.06:0);if(d>1)continue;
   const s=-nx*.5-ny*.8+(q>1?(hsh(i*3,y*7+(k.y|0))-.5)*.18:0);x.fillStyle=d>(q>1?.9:.82)?'#0e0712':s>.5?'#7e6a96':s>.1?'#62507a':s>-.4?'#463452':'#2e2238';
   if(q>1&&d>.82&&d<=.9)x.fillStyle=s>0?'#3a2a48':'#1a1020';if(q>1&&s>.75&&d<.5)x.fillStyle='#a08cba';x.fillRect((k.x*q+i)|0,(k.y*q+y)|0,1,1)}
  x.fillStyle='#9a88b2';P(k.x-r*.4|0,k.y-r*.55|0,q>1?.8:1,q>1?.8:1)}
 for(const c of MAP.cry){const col=c.c?['#ff5fae','#ffb3dc','#6b1f5e']:['#4fe3ff','#c9f8ff','#1a6f8a'];for(let n=0;n<c.n;n++){const cx=(c.x+n*3)|0,h=c.h-n;
  x.fillStyle='#0b0410';P(cx-1,c.y-h-1,3,h+2);if(q>1){x.fillStyle=col[2];P(cx-.3,c.y-h,1.6,h);x.fillStyle=col[0];P(cx,c.y-h+.4,1,h-1);x.fillStyle=col[1];P(cx+.1,c.y-h,.5,h*.6)}else{x.fillStyle=col[2];P(cx,c.y-h,1,h);x.fillStyle=col[0];P(cx,c.y-h,1,h-1);x.fillStyle=col[1];P(cx,c.y-h,1,1)}}}}
// HD creep: same veins and edges as the classic creep, sampled at 3x so edges and veins come out fine and smooth
function hdCreepAll(){const q=HDC.q;if(!HDC.cv){HDC.cv=mkCv(WW*q,WH*q);HDC.x=cx2d(HDC.cv)}HDC.done=1;HDC.dirty=[0,0,WW-1,WH-1];hdCreepFlush()}
function hdCreepMark(x0,y0,x1,y1){const d=HDC.dirty;if(!d)HDC.dirty=[x0,y0,x1,y1];else{d[0]=Math.min(d[0],x0);d[1]=Math.min(d[1],y0);d[2]=Math.max(d[2],x1);d[3]=Math.max(d[3],y1)}}
function hdCreepFlush(){const d=HDC.dirty;if(!d||!HDC.cv)return;HDC.dirty=null;const q=HDC.q,x0=clamp(Math.floor(d[0]),0,WW-1),y0=clamp(Math.floor(d[1]),0,WH-1),x1=clamp(Math.ceil(d[2]),0,WW-1),y1=clamp(Math.ceil(d[3]),0,WH-1);
 const w=(x1-x0+1)*q,h=(y1-y0+1)*q;if(w<1||h<1)return;const src=[];
 for(const e of ENTS)if(!e.dead&&e.t===0&&e.d.bld&&e.cr>0&&e.x+e.cr+8>=x0&&e.x-e.cr-8<=x1&&e.y+e.cr+8>=y0&&e.y-e.cr-8<=y1)src.push(e);
 const img=HDC.x.createImageData(w,h),D=img.data;
 if(src.length)for(let y=0;y<h;y++){const py=y0+(y+.5)/q;for(let i=0;i<w;i++){const px=x0+(i+.5)/q,n=noiseAt(px,py);let best=-99;
  for(let s=0;s<src.length;s++){const e=src[s],dx=px-e.x,dy=(py-e.y)*1.15,v=e.cr+(n-.5)*9-Math.sqrt(dx*dx+dy*dy);if(v>best)best=v}
  if(best<0)continue;const o=(y*w+i)*4;let k;
  if(best<.45)k=4;else if(best<1.3)k=3;else{const vein=Math.abs(((n*9)%1)-.5);k=vein<.035?4:(n+hsh(px|0,py|0)*.15+hsh(i+x0*q,y+y0*q)*.1>.62?2:1);if(hsh(y+y0*q,i+x0*q)>.9985)k=6;else if(vein<.014)k=5}
  const c=CRC[k];D[o]=c[0];D[o+1]=c[1];D[o+2]=c[2];D[o+3]=255}}
 HDC.x.putImageData(img,x0*q,y0*q)}

function onCreep(x,y){x|=0;y|=0;return x>=0&&y>=0&&x<WW&&y<WH&&CREEP[y*WW+x]>0}

// ---- path grid ----
function rebuildObs(){OBS.length=0;if(MAP)for(const k of MAP.rocks)OBS.push(k);for(const e of ENTS)if(!e.dead&&e.d.bld)OBS.push(e)}
function rebuildBlockS(){BLKS.fill(0);rebuildObs();for(const e of ENTS){if(e.dead||!e.d.bld)continue;const r=e.r+2;
 for(let cy=Math.max(0,((e.y-r)/PG)|0);cy<=Math.min(PGH-1,((e.y+r)/PG)|0);cy++)for(let cx=Math.max(0,((e.x-r)/PG)|0);cx<=Math.min(PGW-1,((e.x+r)/PG)|0);cx++){
  const px=cx*PG+PG/2,py=cy*PG+PG/2;if(dd(px,py,e.x,e.y)<r*r+16)BLKS[cy*PGW+cx]=1}}}
function blockedAt(x,y){const cx=(x/PG)|0,cy=(y/PG)|0;if(cx<0||cy<0||cx>=PGW||cy>=PGH)return true;const i=cy*PGW+cx;return BLK[i]||BLKS[i]}
// A straight line is clear when no blocked cell lies on it. Blocked cells right at the start are ignored
// until the line has left them (a unit standing next to a wall); er lets the line end inside a blocked target.
function lineClear(x0,y0,x1,y1,er){const dx=x1-x0,dy=y1-y0,d=Math.sqrt(dx*dx+dy*dy),n=Math.ceil(d/3);let free=0;er=er||4;
 for(let k=1;k<n;k++){const t=k/n,x=x0+dx*t,y=y0+dy*t;if(blockedAt(x,y)){if(!free&&t*d<10)continue;if((1-t)*d<er)continue;return false}free=1}return true}
let AG=new Float32Array(PN),AF=new Float32Array(PN),AC=new Int32Array(PN),AS=new Int32Array(PN),ACL=new Int32Array(PN),AH=new Int32Array(PN*8),AST=0;
function findPath(sx,sy,tx,ty,force){
 tx=clamp(tx,1,WW-1);ty=clamp(ty,1,WH-1);const er=blockedAt(tx,ty)?14:4;if(!force&&lineClear(sx,sy,tx,ty,er))return null;
 const s=clamp((sy/PG)|0,0,PGH-1)*PGW+clamp((sx/PG)|0,0,PGW-1),t=clamp((ty/PG)|0,0,PGH-1)*PGW+clamp((tx/PG)|0,0,PGW-1);if(s===t)return null;
 AST++;let hn=0;const tcx=t%PGW,tcy=(t/PGW)|0;
 const H=i=>{const dx=Math.abs(i%PGW-tcx),dy=Math.abs(((i/PGW)|0)-tcy);return dx+dy-.59*Math.min(dx,dy)};
 const push=i=>{let k=hn++;AH[k]=i;while(k>0){const p=(k-1)>>1;if(AF[AH[p]]<=AF[AH[k]])break;const tmp=AH[p];AH[p]=AH[k];AH[k]=tmp;k=p}};
 const pop=()=>{const top=AH[0];hn--;if(hn>0){AH[0]=AH[hn];let k=0;for(;;){const l=k*2+1,r=l+1;let m=k;if(l<hn&&AF[AH[l]]<AF[AH[m]])m=l;if(r<hn&&AF[AH[r]]<AF[AH[m]])m=r;if(m===k)break;const tmp=AH[m];AH[m]=AH[k];AH[k]=tmp;k=m}}return top};
 AS[s]=AST;AG[s]=0;AF[s]=H(s);AC[s]=-1;push(s);let found=false,iter=0,best=s,bh=H(s);
 while(hn>0&&iter++<7000){const c=pop();if(c===t){found=true;break}if(ACL[c]===AST)continue;ACL[c]=AST;const hc=AF[c]-AG[c];if(hc<bh){bh=hc;best=c}const cx=c%PGW,cy=(c/PGW)|0;
  for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){if(!ox&&!oy)continue;const nx=cx+ox,ny=cy+oy;if(nx<0||ny<0||nx>=PGW||ny>=PGH)continue;const ni=ny*PGW+nx;
   if(ni!==t&&(BLK[ni]||BLKS[ni]))continue;if(ox&&oy&&(BLK[cy*PGW+nx]||BLK[ny*PGW+cx]))continue;
   const g=AG[c]+(ox&&oy?1.414:1);if(AS[ni]===AST&&g>=AG[ni])continue;AS[ni]=AST;AG[ni]=g;AF[ni]=g+H(ni);AC[ni]=c;push(ni)}}
 let end=t;if(!found){if(best===s)return null;end=best}
 const pts=[];let c=end;while(c!==-1&&c!==s){pts.push((c%PGW)*PG+PG/2,((c/PGW)|0)*PG+PG/2);c=AC[c]}if(!pts.length)return null;
 const rev=[];for(let i=pts.length-2;i>=0;i-=2)rev.push(pts[i],pts[i+1]);if(found){rev[rev.length-2]=tx;rev[rev.length-1]=ty}
 const out=[];let cx=sx,cy=sy,i=0;const n=rev.length/2;
 while(i<n){let j=n-1;while(j>i&&!lineClear(cx,cy,rev[j*2],rev[j*2+1],j===n-1?er:4))j--;out.push(rev[j*2],rev[j*2+1]);cx=rev[j*2];cy=rev[j*2+1];i=j+1}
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
