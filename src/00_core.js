// ===================== CORE =====================
'use strict';
const TAU=Math.PI*2;
function clamp(v,a,b){return v<a?a:v>b?b:v}
function lerp(a,b,t){return a+(b-a)*t}
function dd(ax,ay,bx,by){const dx=ax-bx,dy=ay-by;return dx*dx+dy*dy}
function rr(a,b){return a+Math.random()*(b-a)}
function ri(a,b){return a+Math.floor(Math.random()*(b-a+1))}
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function fmtT(s){s=Math.max(0,Math.ceil(s));const m=Math.floor(s/60),x=s%60;return m+':'+(x<10?'0':'')+x}
function mkCv(w,h){const c=document.createElement('canvas');c.width=Math.max(1,w|0);c.height=Math.max(1,h|0);return c}
function cx2d(c){const x=c.getContext('2d');x.imageSmoothingEnabled=false;return x}
function hex2rgb(h){const n=parseInt(h.slice(1),16);return[(n>>16)&255,(n>>8)&255,n&255]}
function hsh(x,y){let h=(x*374761393+y*668265263)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967296}

// ---- palette (char -> color) used by sprite strings ----
const PAL={
 o:'#12061a',d:'#2a1140',p:'#4b2072',P:'#7a3db0',q:'#a46ad6',
 m:'#6b1f5e',M:'#b8337f',h:'#ff5fae',H:'#ffb3dc',
 g:'#1f5e2e',G:'#2fa83f',a:'#7cff4f',A:'#d4ff9a',
 b:'#8a7a5a',B:'#d8c9a0',w:'#fff1cc',y:'#ffe14d',
 s:'#1b2638',t:'#2f425e',T:'#5f7d9c',u:'#a9c1d9',W:'#f2f8ff',
 c:'#1a6f8a',C:'#4fe3ff',k:'#c9f8ff',
 r:'#a33a10',R:'#ff7a1a',f:'#ffc23d',x:'#ff3b4a',X:'#8a1424',
 n:'#2e2238',e:'#463452',E:'#62507a',v:'#3a0d3c',V:'#561a57',z:'#7a2a72',Z:'#a8408f',
 K:'#000000'
};
const PALRGB={};for(const k in PAL)PALRGB[k]=hex2rgb(PAL[k]);
const OUT_A='#12061a',OUT_H='#060a16';
const UIC={bg:'#0d0715',pn:'#1a0e27',pn2:'#25143a',pn3:'#331c4d',bd:'#4a2a6e',bd2:'#7a4ab0',tx:'#eadcff',dim:'#8f7aae',dk:'#5a4878',ac:'#7cff4f',ac2:'#2fa83f',wa:'#ffc23d',dn:'#ff3b4a',cy:'#4fe3ff',mg:'#ff5fae',sh:'#08030d'};

// ---- 3x5 pixel font: each glyph = 5 octal rows (bit4=left) ----
const FG={' ':'00000',A:'25755',B:'65656',C:'34443',D:'65556',E:'74647',F:'74644',G:'34553',H:'55755',I:'72227',J:'11152',K:'55655',L:'44447',M:'57755',N:'65555',O:'25552',P:'65644',Q:'25563',R:'65655',S:'34216',T:'72222',U:'55557',V:'55552',W:'55775',X:'55255',Y:'55222',Z:'71247',
'0':'75557','1':'26227','2':'61247','3':'61216','4':'55711','5':'74616','6':'34757','7':'71222','8':'75757','9':'75716',
'.':'00002',',':'00024',':':'02020','!':'22202','?':'61202','-':'00700','+':'02720','/':'11244','%':'51245','(':'24442',')':'21112',"'":'22000','"':'55000','<':'12421','>':'42124','=':'07070','#':'57575','*':'05250','_':'00007','[':'64446',']':'31113','^':'25000','{':'27222','}':'22272','|':'22222','~':'00630'};
const FCH=Object.keys(FG);const FIX=new Int16Array(128).fill(-1);FCH.forEach((c,i)=>{FIX[c.charCodeAt(0)]=i});
const fontC={};
let ctx=null; // internal render context (set in main)
function fontAt(col){let c=fontC[col];if(c)return c;c=mkCv(FCH.length*4,5);const x=cx2d(c);x.fillStyle=col;
 FCH.forEach((ch,i)=>{const g=FG[ch];for(let r=0;r<5;r++){const b=g.charCodeAt(r)-48;for(let k=0;k<3;k++)if(b&(4>>k))x.fillRect(i*4+k,r,1,1)}});return fontC[col]=c}
function tw(s,sc){sc=sc||1;return s.length?(s.length*4-1)*sc:0}
function txt0(s,x,y,col,sc){const a=fontAt(col);for(let i=0;i<s.length;i++){let cc=s.charCodeAt(i);if(cc>=97&&cc<=122)cc-=32;const k=cc<128?FIX[cc]:-1;if(k>=0)ctx.drawImage(a,k*4,0,3,5,x+i*4*sc,y,3*sc,5*sc)}}
// align: 0 left, 1 center, 2 right; sh: shadow color
function txt(s,x,y,col,sc,al,sh){sc=sc||1;s=''+s;if(al===1)x-=Math.floor(tw(s,sc)/2);else if(al===2)x-=tw(s,sc);x=Math.round(x);y=Math.round(y);if(sh)txt0(s,x,y+sc,sh,sc);txt0(s,x,y,col,sc)}
const wrapC=new Map();
function wrap(s,maxw){const key=s+'|'+maxw;let r=wrapC.get(key);if(r)return r;r=[];
 for(const para of s.split('\n')){const words=para.split(' ');let line='';for(const w of words){const t=line?line+' '+w:w;if(tw(t)>maxw&&line){r.push(line);line=w}else line=t}r.push(line)}
 wrapC.set(key,r);return r}

// ---- tiny pixel painter used to build procedural sprites ----
function Painter(w,h){this.w=w|0;this.h=h|0;this.g=new Array(this.w*this.h).fill('.')}
Painter.prototype.px=function(x,y,c){x=Math.round(x);y=Math.round(y);if(x>=0&&y>=0&&x<this.w&&y<this.h)this.g[y*this.w+x]=c};
Painter.prototype.get=function(x,y){x=Math.round(x);y=Math.round(y);return(x>=0&&y>=0&&x<this.w&&y<this.h)?this.g[y*this.w+x]:'.'};
Painter.prototype.ell=function(cx,cy,rx,ry,cols,noise,seed){seed=seed||0;
 for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++){const nx=(x+.5-cx)/rx,ny=(y+.5-cy)/ry,d=nx*nx+ny*ny;if(d>1)continue;
  const s=-nx*.45-ny*.8+(noise?(hsh(x+seed,y)-.5)*noise:0)+(d>.75?-.25:0);
  const c=(s>.6&&cols[3])?cols[3]:s>.15?cols[2]:s>-.4?cols[1]:cols[0];this.g[y*this.w+x]=c}};
Painter.prototype.line=function(x0,y0,x1,y1,c){x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
 const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy;
 for(let i=0;i<200;i++){this.px(x0,y0,c);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}};
Painter.prototype.rows=function(){const r=[];for(let y=0;y<this.h;y++)r.push(this.g.slice(y*this.w,(y+1)*this.w).join(''));return r};

// ---- sprite building ----
const SPR={};
function padRows(rows){let w=0;for(const r of rows)w=Math.max(w,r.length);return rows.map(r=>r.padEnd(w,'.'))}
function rowsToCanvas(rows,outline){rows=padRows(rows);const h=rows.length,w=rows[0].length,o=outline?1:0;
 const c=mkCv(w+2*o,h+2*o),x=cx2d(c),cw=c.width,img=x.createImageData(cw,c.height),D=img.data,F=new Uint8Array(cw*c.height);
 for(let y=0;y<h;y++)for(let i=0;i<w;i++){const ch=rows[y][i];if(ch==='.'||ch===' ')continue;const col=PALRGB[ch];if(!col)continue;
  const j=(y+o)*cw+i+o;D[j*4]=col[0];D[j*4+1]=col[1];D[j*4+2]=col[2];D[j*4+3]=255;F[j]=1}
 if(outline){const oc=hex2rgb(outline);for(let y=0;y<c.height;y++)for(let i=0;i<cw;i++){const j=y*cw+i;if(F[j])continue;
  if((i>0&&F[j-1])||(i<cw-1&&F[j+1])||(y>0&&F[j-cw])||(y<c.height-1&&F[j+cw])){D[j*4]=oc[0];D[j*4+1]=oc[1];D[j*4+2]=oc[2];D[j*4+3]=255}}}
 x.putImageData(img,0,0);return c}
function flipC(c){const n=mkCv(c.width,c.height),x=cx2d(n);x.translate(c.width,0);x.scale(-1,1);x.drawImage(c,0,0);return n}
function tintC(c,col){const n=mkCv(c.width,c.height),x=cx2d(n);x.drawImage(c,0,0);x.globalCompositeOperation='source-in';x.fillStyle=col;x.fillRect(0,0,c.width,c.height);return n}
function defS(name,outline,frames){const f=frames.map(r=>rowsToCanvas(r,outline));const s={f:f,l:f.map(flipC),wf:null,wl:null,w:f[0].width,h:f[0].height};
 s.wf=f.map(c=>tintC(c,'#ffffff'));s.wl=s.wf.map(flipC);SPR[name]=s;return s}
// draw sprite anchored at feet (bottom-center)
function dS(name,fr,x,y,left,white){const s=SPR[name];if(!s)return;const n=s.f.length;fr=((fr|0)%n+n)%n;
 const img=white?(left?s.wl[fr]:s.wf[fr]):(left?s.l[fr]:s.f[fr]);ctx.drawImage(img,Math.round(x-s.w/2),Math.round(y-s.h+1))}
// centered draw
function dSc(name,fr,x,y,left){const s=SPR[name];if(!s)return;const n=s.f.length;fr=((fr|0)%n+n)%n;ctx.drawImage(left?s.l[fr]:s.f[fr],Math.round(x-s.w/2),Math.round(y-s.h/2))}

// cached ellipses (shadows, selection rings, glows)
const ellC={};
function ellSpr(rx,ry,col,ring,alpha){const k=rx+'_'+ry+'_'+col+'_'+(ring?1:0)+'_'+alpha;let c=ellC[k];if(c)return c;
 const w=rx*2+1,h=ry*2+1;c=mkCv(w,h);const x=cx2d(c);x.fillStyle=col;x.globalAlpha=alpha||1;
 for(let y=0;y<h;y++)for(let i=0;i<w;i++){const nx=(i-rx)/(rx+.3),ny=(y-ry)/(ry+.3),d=nx*nx+ny*ny;
  if(ring){const nx2=(i-rx)/(rx-.9),ny2=(y-ry)/(ry-.9),d2=nx2*nx2+ny2*ny2;if(d<=1&&d2>1)x.fillRect(i,y,1,1)}else if(d<=1)x.fillRect(i,y,1,1)}
 return ellC[k]=c}
const glowC={};
function glowSpr(r,col){const k=r+col;let c=glowC[k];if(c)return c;const w=r*2+1;c=mkCv(w,w);const x=cx2d(c);x.fillStyle=col;
 for(let y=0;y<w;y++)for(let i=0;i<w;i++){const d=Math.sqrt((i-r)*(i-r)+(y-r)*(y-r))/r;if(d>1)continue;
  const a=d<.35?.55:d<.65?.3:.14;const dith=((i+y)&1)?1:.8;x.globalAlpha=a*dith;x.fillRect(i,y,1,1)}
 return glowC[k]=c}
