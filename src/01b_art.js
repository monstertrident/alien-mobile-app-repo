// ===================== 01b_art: v3 sprites + art helpers =====================
// All sprites face RIGHT (dS flips them for e.face<0). Row strings use the PAL characters from 00_core.
// Painter helpers
function artPF(rows){rows=padRows(rows);const P=new Painter(rows[0].length,rows.length);P.g=rows.join('').split('');return P}
function artPoly(P,pts,c){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}
 for(let y=Math.floor(y0);y<=Math.ceil(y1);y++)for(let x=Math.floor(x0);x<=Math.ceil(x1);x++){const px=x+.5,py=y+.5;let ins=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a[1]>py)!==(b[1]>py)&&px<(b[0]-a[0])*(py-a[1])/(b[1]-a[1])+a[0])ins=!ins}
  if(ins)P.px(x,y,typeof c==='function'?c(x,y):c)}}
function artRep(P,from,to){for(let i=0;i<P.g.length;i++)if(from.indexOf(P.g[i])>=0)P.g[i]=to}

// ---------- BROOD ----------
const ART_ROYAL_TOP=[
 '..d.d.d...........',
 '.dpdpdpdd.........',
 '..pPPPddpqqqq.....',
 '.pPPPdpPPPPPPqq...',
 'pPPppPPPPPPPPPPq..',
 'dPPPpPPPPPPPPPPBq.',
 'dPPPPpPPPPPPPPPBBw',
 'dpPPPPpPPPPPPPpBBb',
 '.pPPPPPpPPPPPpMww.',
 '.MMhMMMhMMMhMM....',
 '.mmmmmmmmmmmmm....'];
const ART_ROYAL=[ART_ROYAL_TOP.concat(['..mm..mm...mm.....','.mm..mm...mm......','.b...b....b.......']),
 ART_ROYAL_TOP.concat(['...mm..mm...mm....','...mm...mm..mm....','...b.....b...b....'])];
function artBorerRows(fr){const P=artPF([
 '...pPPPp.....',
 '..pPqqPPP....',
 '.pPqPPPPP....',
 'pPPPPPPPP....',
 'pMPMPMPMP....',
 'mmMmMmMmm....',
 '.mmmmmmmm....',
 fr?'d.d.d.d......':'.d.d.d.d.....']);
 // drill cone (spiral grooves rotate between frames) + mandibles
 const cone=[[8,1,6],[9,1,6],[10,2,5],[11,3,4],[12,3,3]];
 for(const c of cone)for(let y=c[1];y<=c[2];y++){const g=(c[0]+y+fr)%3===0;P.px(c[0],y,c[0]===12?'w':g?'b':(y<=c[1]?'w':'B'))}
 P.px(9,7,'w');P.px(10,7,'w');P.px(11,6,'w');P.px(8,7,'B');
 return P.rows()}
function artBorerVar(fr,kind){const P=artPF(artBorerRows(fr));
 if(kind==='sapper'){const g=[[2,0,'G'],[3,0,'a'],[4,0,'G'],[6,0,'G'],[1,1,'G'],[2,1,fr?'A':'a'],[3,1,'A'],[4,1,'a'],[5,1,'G'],[6,1,fr?'a':'A'],[7,1,'G'],[1,2,'G'],[2,2,'a'],[3,2,'a'],[4,2,'G'],[5,2,'a'],[6,2,'a'],[7,2,'G'],[0,3,'g'],[3,3,'G'],[6,3,'G']];for(const q of g)P.px(q[0],q[1],q[2])}
 if(kind==='tremor'){for(let x=1;x<8;x++){P.px(x,1,x%3===0?'b':'B');P.px(x,2,x%3===0?'b':(x<4?'w':'B'))}for(const x of[2,4,6]){P.px(x,0,'w');P.px(x+1,0,'B')}
  for(let x=0;x<9;x++)if(P.get(x,3)==='P')P.px(x,3,x%3===0?'b':'B')}
 return P.rows()}
const ART_MOUND=[
 ['....eEe.....','..neEbEEe...','.neEEEEbEe..','nneeEeoeeen.','.n.nnnnnn.n.'],
 ['...b.eE.....','..neEEEbe...','.neEbEEEEe..','nneeEoeeeen.','..nnnnnnn.n.'],
 ['.....eEb....','..neEEEEe.b.','.nbEEEEEEe..','nneeeEoeeen.','.n.nnnnnnn..']];
const ART_REAVER_B=['x.mmpPPPPPPPPPaww','.x.mmmPPPPPPPmw..','......m...m......'],ART_REAVER=[
 ['..wB.............','..hMB............','..hMMB...........','...hMMB..........','...hMMMB.....Bq..','....hMMBpPPPPqqp.'].concat(ART_REAVER_B,['.................','.................']),
 ['.................','.................','.................','.................','hhhMMMMBB....Bq..','..hhMMMMBPPPPqqp.'].concat(ART_REAVER_B,['.................','.................']),
 ['.................','.................','.................','.................','.............Bq..','.......pPPPPPqqp.','x.mmpPPPPPPPPPaww','.x.mmhMMMBPPPmw..','....hMMMB.m......','...hMMB..........','..hMB............','..wB.............']];
function artLancer(fr,charge){const rows=[
 fr?'...............':'..qZ............',
 fr?'...............':'..qZZq..........',
 fr?'...............':'...qZZq.........',
 fr?'..qZZZq........':'...pPqZq........',
 fr?'.pPPPPPp...pq..':'.pPPPPPPp...pq..',
 'pPPGaaPPPPPPPqp...',
 'pPGaAAaPPPPPPaBBBw',
 'pPPGaaPPPp....b...',
 fr?'.mPPPPPPm.qZZq....':'.mPPPPPPm.........',
 fr?'..m.m.m...qZq.....':'..m.m.m...........',
 fr?'.h..h.h...........':'..h..h.h..........'];
 const P=artPF(rows);
 if(charge){artRep(P,'Ga','A');artRep(P,'A','W');P.px(2,5,'A');P.px(2,7,'A');P.px(13,6,'A');P.px(14,6,'A');P.px(15,6,'w');P.px(16,6,'W');P.px(17,6,'W');P.px(17,5,'A');P.px(17,7,'A');P.px(4,6,'W');P.px(5,6,'W')}
 return P.rows()}
function artWing(P,sh,tips,cols,spar,fing){let md=0;for(const t of tips)md=Math.max(md,Math.hypot(t[0]-sh[0],t[1]-sh[1]));
 for(let i=0;i<tips.length-1;i++){const a=tips[i],b=tips[i+1],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,k=.2,sc=[mx+(sh[0]-mx)*k,my+(sh[1]-my)*k];
  artPoly(P,[sh,a,sc,b],(x,y)=>{const d=Math.hypot(x+.5-sh[0],y+.5-sh[1])/md;return d<.45?cols[0]:d<.8?cols[1]:cols[2]})}
 for(let i=1;i<tips.length;i++){const t=tips[i];P.line(sh[0],sh[1],t[0]+(sh[0]-t[0])*.12,t[1]+(sh[1]-t[1])*.12,fing)}
 const t0=tips[0];P.line(sh[0],sh[1],t0[0],t0[1],spar);P.px(t0[0],t0[1],'w');for(let i=1;i<tips.length;i++)P.px(tips[i][0],tips[i][1],spar)}
function artUltra(fr){const w=36,h=28,P=new Painter(w,h);
 const shF=[15,11],shN=[17,11];
 const tipsF=[[[9,1],[4,2],[1,6],[5,11]],[[5,6],[0,9],[1,13],[7,14]],[[10,17],[5,22],[8,26],[13,19]]][fr];
 const tipsN=[[[13,0],[8,1],[4,4],[5,9],[11,12]],[[10,5],[4,7],[2,11],[5,14],[11,14]],[[14,16],[11,22],[14,27],[18,25],[20,17]]][fr];
 artWing(P,shF,tipsF,['d','m','M'],'b','d');
 // tail
 for(let i=0;i<9;i++){const x=11-i*1.1,y=15.5+i*.6+Math.sin(i*.9+fr*1.6)*.5;P.ell(x,y,1.9-i*.15,1.4-i*.1,['d','p','P','P'],0)}
 P.px(1,21,'w');P.px(2,20,'B');P.px(2,22,'B');
 for(const lx of[15,21]){const o=fr===1?1:0;P.line(lx,17,lx-1+o,21,'p');P.line(lx-1+o,22,lx+1+o,22,'d');P.px(lx+2+o,22,'f')}
 P.ell(17.5,14.8,7.6,4.4,['d','p','P','q'],.12,3);
 for(let x=11;x<24;x++)if(P.get(x,17)!=='.')P.px(x,17,x%2?'m':'M');
 for(let x=10;x<24;x++)if(P.get(x,18)!=='.')P.px(x,18,'m');
 for(const s of[[12,11],[15,10],[18,10],[21,10]]){P.px(s[0],s[1],'B');P.px(s[0]+1,s[1],'B');P.px(s[0],s[1]-1,'w')}
 P.ell(20,15.4,2.1,1.7,['G','a','A','W'],0);P.px(19,14,'W');
 P.ell(24,12.4,2.6,2.4,['p','P','P','q'],.1,5);
 P.ell(28.6,11.4,3.6,2.8,['d','p','P','q'],.1,6);
 P.ell(28.8,10.4,3.1,1.5,['b','B','B','w'],0);
 P.px(30,11,'A');P.px(29,11,'a');P.px(31,11,'a');
 P.line(30,13,33,12,'w');P.px(33,13,'B');P.px(31,14,'w');P.px(32,14,'B');P.px(29,13,'d');P.px(30,14,'d');
 const hn=[[26,9,24,5],[27,8,26,4],[29,8,29,4],[31,9,32,5]];for(const n of hn){P.line(n[0],n[1],n[2],n[3],'B');P.px(n[2],n[3],'y')}P.px(27,6,'f');P.px(28,5,'f');P.px(29,6,'f');P.px(28,4,'y');
 artWing(P,shN,tipsN,['M','M','h'],'B','m');
 return P.rows()}
function artUCocoon(fr){const P=new Painter(19,22),cx=9.5;
 P.ell(cx,19.2,8.8,2.6,['v','V','z','Z'],.3,2);
 for(const t of[[1,20,4,16],[18,20,15,16],[4,21,6,18],[15,21,13,18]])P.line(t[0],t[1],t[2],t[3],'z');
 P.ell(cx,11,7.3,9.2,['m','M','h','H'],.15,3);
 for(const by of[5,8,11,14,17])for(let x=0;x<19;x++){const y=Math.round(by+(x-cx)*(x-cx)*.035);if(P.get(x,y)!=='.'&&P.get(x,y)!=='H')P.px(x,y,'m')}
 const g=fr?['a','A','W']:['G','a','A'];
 for(let y=4;y<18;y++){if(y%3===1)continue;P.px(9,y,g[0]);P.px(10,y,y%3===0?g[1]:g[0])}
 P.px(9,9,g[2]);P.px(10,12,g[2]);P.px(9,15,g[1]);P.px(10,6,g[1]);
 for(const k of[-4,0,4]){P.line(cx+k*.5,3,cx+k,k?1:0,'B');P.px(cx+k,k?0:-1,'w')}P.px(10,0,'w');
 return P.rows()}
function artHeartAsc(fr){const P=new Painter(32,26);
 P.ell(16,19.5,15.4,6.2,['v','V','z','Z'],.5,3);
 for(const k of[-12,-8,-4,4,8,12]){P.line(16+k,17,16+k*1.25,8+Math.abs(k)/3,'B');P.px(16+k*1.25,7+Math.abs(k)/3,'w')}
 P.ell(16,15.5,10.5,6.6,['m','M','M','h'],.4,7);
 for(let i=0;i<9;i++){const a=Math.PI*(1.1+i*.1),x=16+Math.cos(a)*10,y=14+Math.sin(a)*6;P.px(x,y,'a')}
 const r=3.8+fr*.6;P.ell(16,13.5,r,r*.9,['M','h','H','W'],0);P.px(15,12,'W');P.px(14,12,'W');
 // glowing crown
 for(const c of[[-5,6],[-2,3],[2,3],[5,6],[0,2]]){P.line(16+c[0]*.6,9,16+c[0],c[1],'B');P.px(16+c[0],c[1],fr%2?'A':'a');P.px(16+c[0],c[1]-1,'W')}
 P.px(16,1,'A');P.px(16,0,'W');
 for(let i=0;i<8;i++)P.px(4+i*3.4,21+(i%2),i%2?'a':'Z');
 return P.rows()}
function artPoolAsc(fr){const P=new Painter(26,17);
 P.ell(13,10,12.5,6.4,['b','B','B','w'],.4,2);
 P.ell(13,10.2,9.6,4.4,['g','G','a','A'],.25,fr*5+1);
 P.ell(13,10.4,6,2.6,['m','M','h','H'],.2,fr*3);
 for(let i=0;i<6;i++){const x=9+i*1.6,y=10+Math.sin((i+fr*1.3)*1.6)*1.8;P.px(x,y,'W');P.px(x,20-y,'A')}
 // bone arches / spires
 for(const s of[[2,8],[6,4],[13,2],[20,4],[24,8]]){P.line(s[0],s[1]+5,s[0],s[1],'B');P.px(s[0],s[1],'w');P.px(s[0],s[1]-1,fr===1?'A':'a')}
 P.line(6,4,13,2,'b');P.line(13,2,20,4,'b');
 return P.rows()}
function artLeaf(P,x0,y0,x1,y1,wd,col){const dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy),nx=-dy/l,ny=dx/l,pts=[];
 for(const q of[[0,0],[.25,1],[.6,.9],[.85,.55],[1,0]])pts.push([x0+dx*q[0]+nx*wd*q[1],y0+dy*q[0]+ny*wd*q[1]]);
 for(const q of[[.85,-.35],[.6,-.5],[.25,-.4]])pts.push([x0+dx*q[0]+nx*wd*q[1],y0+dy*q[0]+ny*wd*q[1]]);artPoly(P,pts,col)}
function artQueenHi(lv,fr){const base=queenRows(lv,fr),top=lv>=8?6:0,P=artPF(Array(top).fill('').concat(base)),w=P.w,h=base.length;
 const tx=w*.62,hx=w*.79,hy=h*.38+top,acx=w*.33,acy=h*.56+top,arx=w*.31,ary=h*.31,ty=h*.3+top;
 // empress wings (lv8): raised membranous wings behind the thorax
 if(lv>=8){const g=P.g.slice(),wy=fr?1:0;
  artLeaf(P,tx-2,ty,tx-w*.55,2+wy*2,3.2,(x,y)=>(x+y)%5===0?'P':'p');
  artLeaf(P,tx-1,ty+1,tx-w*.36,wy,3.6,(x,y)=>(x*2+y)%6===0?'P':(y<3?'H':'q'));
  P.line(tx-1,ty+1,tx-w*.36,wy,'B');P.px(tx-w*.36,wy,'w');
  for(let i=0;i<P.g.length;i++){const y=Math.floor(i/w);if(y>=ty+1&&g[i]!=='.')P.g[i]=g[i]}}
 // bone mantle over the thorax
 for(let y=0;y<P.h;y++)for(let x=Math.floor(tx-w*.13);x<=tx+w*.13;x++){const g=P.get(x,y);if((g==='P'||g==='q')&&y>=top&&y<h*.42+top)P.px(x,y,(x+y)%3===0?'b':y<h*.34+top?'w':'B')}
 // gold-tipped spines along the abdomen
 for(let i=0;i<(lv>=8?4:3);i++){const x=acx-arx*.55+i*arx*.42,y=acy-ary-1;P.px(x,y+1,'d');P.px(x,y,'p')}
 // glowing eggs in the abdomen
 for(let i=0;i<lv-1;i++){const x=acx-arx*.6+i*2.4,y=acy-ary*.2+((i%2)?1:-1);if(P.get(x,y)!=='.')P.px(x,y,(i+fr)%2?'A':'a')}
  return P.rows()}
function artSeedRows(fr){const P=new Painter(15,15);
 P.ell(7.5,7.5,7,6.6,['o','n','e','E'],.35,11);
 // facets/cracks
 const cr=[[3,4,7,7],[7,7,11,5],[7,7,6,12],[11,5,13,8],[3,4,2,8],[6,12,10,11]];
 for(const c of cr)P.line(c[0],c[1],c[2],c[3],'g');
 const vg=fr?'A':'a';for(const c of[[4,5],[6,6],[8,7],[10,6],[7,9],[6,11],[12,7]])P.px(c[0],c[1],vg);P.px(7,7,fr?'W':'A');
 P.px(4,2,'u');P.px(5,2,'E');P.px(3,3,'E');P.px(9,1,'E');
 return P.rows()}

// ---------- VERTX ----------
const ART_WARHAWK=[0,1].map(f=>{const e=f?'f':'R';return['...tTt............','....tTTt..........',e+'s.tTTuuTTt.......',e+'ttuuuuuuuuWkCCTt.',e+'stTTTTTTTTTTTTTs.','.'+e+'...tTx...ssssss.','....tTxTTt........','...tTTTTt.........','..ssss............']});
function artAegis(fr){const w=42,h=19,P=new Painter(w,h);
 P.ell(21,12,20.5,5,['s','t','T','u'],.12,4);
 P.ell(21,9,12,3.4,['s','t','T','u'],.12,5);
 for(let x=3;x<w-3;x+=3)P.px(x,12,(x/3+fr)%4?'C':'k');
 for(const ex of[7,35]){P.ell(ex,16,2.6,1.6,['r','R','f','f'],0);if(fr)P.px(ex,17,'W')}
 // pylons
 for(const px of[9,33]){P.line(px,10,px,2,'T');P.line(px+1,10,px+1,3,'t');P.px(px,1,'k');P.px(px,0,fr?'W':'C')}
 // emitter dish
 P.line(20,6,20,9,'t');P.line(21,6,21,9,'T');P.line(22,6,22,9,'t');P.ell(21,4.4,6.6,2.4,['s','t','T','T'],0);P.ell(21,3.4,6,1.3,['c','C','C','k'],0);
 for(let x=15;x<28;x++)if(P.get(x,2)!=='.')P.px(x,2,'u');P.line(21,3,21,0,'u');P.px(21,0,fr?'W':'k');P.px(20,3,fr?'k':'W');P.px(22,3,fr?'W':'k');
 P.ell(21,13.5,3,1.5,['c','C','k','W'],0);
 for(let x=12;x<31;x+=4)P.px(x,10,'C');P.px(5,13,'x');P.px(37,13,'x');
 return P.rows()}
// fence + gate
const ART_FENCE_H=['u...u...u','TtttTtttT','TyysTyysT','TsyyTsyyT','t...t...t'];
const ART_FENCE_V=['.u.','tTu','tTy','tTs','tTy','tTu','tTs','tTy','tTs','.t.'];
function artGate(open){const P=new Painter(12,6),lamp=open?'a':'x';
 for(const px of[0,10]){for(let y=1;y<6;y++){P.px(px,y,'t');P.px(px+1,y,y===1?'u':'T')}P.px(px,0,lamp);P.px(px+1,0,lamp)}
 if(!open){for(let y=1;y<5;y++)for(let x=2;x<10;x++)P.px(x,y,y===1?'u':(Math.abs(x-5.5)+y)%4<2?'y':'s');P.line(6,1,6,4,'C');P.line(5,1,5,4,'c')}
 else{for(let x=2;x<10;x++)P.px(x,5,x%2?'s':'t');P.px(2,1,'T');P.px(9,1,'T');P.px(2,2,'t');P.px(9,2,'t')}
 return P.rows()}
function artGateV(open){const P=new Painter(5,13),lamp=open?'a':'x';
 for(const py of[0,9]){P.px(2,py,lamp);for(let y=py+1;y<py+4;y++){P.px(1,y,'t');P.px(2,y,y===py+1?'u':'T');P.px(3,y,'s')}P.px(1,py,'T');P.px(3,py,'T')}
 if(!open){for(let y=4;y<9;y++){P.px(1,y,'t');P.px(2,y,(y%2)?'y':'s');P.px(3,y,'s')}P.px(2,6,'C')}
 else for(let y=4;y<9;y++){P.px(1,y,y%2?'s':'.');P.px(3,y,y%2?'s':'.')}
 return P.rows()}

// ---------- non-outlined glow sprite (aegis shield) ----------
function artDefGlow(name,w,h,frames){
 const f=frames.map(fn=>{const c=mkCv(w,h),x=c.getContext('2d');fn(x,1);return c});
 const hd=frames.map(fn=>{const c=mkCv(w*4,h*4),x=c.getContext('2d');x.scale(4,4);fn(x,4);c.lw=w;c.lh=h;return c});
 const s={f:f,l:f.map(flipC),wf:null,wl:null,w:w,h:h,ol:null,hd:[hd,[],[],[]]};s.wf=f.map(c=>tintC(c,'#ffffff'));s.wl=s.wf.map(flipC);SPR[name]=s;return s}
function artShieldFr(ph){return (x,q)=>{const w=48,h=26,cx=w/2,cy=h/2;
 if(q>1){x.save();x.translate(cx,cy);x.scale(1,h/w);const g=x.createRadialGradient(-w*.12,-w*.12,1,0,0,w/2);g.addColorStop(0,'rgba(79,227,255,0)');g.addColorStop(.6,'rgba(79,227,255,'+(.06+ph*.04)+')');g.addColorStop(.9,'rgba(79,227,255,.3)');g.addColorStop(1,'rgba(201,248,255,.5)');
  x.beginPath();x.arc(0,0,w/2-.3,0,TAU);x.fillStyle=g;x.fill();x.lineWidth=.35;x.strokeStyle='rgba(201,248,255,.55)';x.stroke();x.restore();
  x.fillStyle='rgba(201,248,255,'+(.35+ph*.2)+')';for(let i=0;i<16;i++){const a=i/16*TAU+ph*.2;x.fillRect(cx+Math.cos(a)*(w/2-1.2)-.25,cy+Math.sin(a)*(h/2-1)-.25,.5,.5)}return}
 const img=x.createImageData(w,h),D=img.data;
 for(let y=0;y<h;y++)for(let i=0;i<w;i++){const nx=(i+.5-cx)/(w/2),ny=(y+.5-cy)/(h/2),d=Math.sqrt(nx*nx+ny*ny);if(d>1)continue;
  let a=0,c=[79,227,255];if(d>.9){a=.55;c=[201,248,255]}else if(d>.78)a=((i+y)&1)?.32:.18;else if(d>.6)a=((i+y+ph)&1)?.14:0;else a=((i*3+y*5+ph*7)%11===0)?.12:0;
  if(nx<-.3&&ny<-.3&&d>.7&&d<.86)a=Math.max(a,.4);
  const j=(y*w+i)*4;D[j]=c[0];D[j+1]=c[1];D[j+2]=c[2];D[j+3]=a*255}
 x.putImageData(img,0,0)}}

// ===================== build =====================
function artBuild(){const A=OUT_A,Hh=OUT_H;
 defS('royal',A,ART_ROYAL);
 defS('borer',A,[artBorerRows(0),artBorerRows(1)]);
 defS('borer_sapper',A,[artBorerVar(0,'sapper'),artBorerVar(1,'sapper')]);
 defS('borer_tremor',A,[artBorerVar(0,'tremor'),artBorerVar(1,'tremor')]);
 defS('mound',A,ART_MOUND);
 defS('reaver',A,[ART_REAVER[0],ART_REAVER[1],ART_REAVER[2],ART_REAVER[1]]);
 defS('lancer',A,[artLancer(0,0),artLancer(1,0)]);
 defS('lancer_charge',A,[artLancer(0,1),artLancer(1,1)]);
 defS('ultra',A,[artUltra(0),artUltra(1),artUltra(2),artUltra(1)]);
 defS('ucocoon',A,[artUCocoon(0),artUCocoon(1)]);
 defS('heart_asc',A,[0,1,2,1].map(artHeartAsc));
 defS('pool_asc',A,[artPoolAsc(0),artPoolAsc(1),artPoolAsc(2)]);
 defS('queen7',A,[artQueenHi(7,0),artQueenHi(7,1)]);
 defS('queen8',A,[artQueenHi(8,0),artQueenHi(8,1)]);
 defS('seedstone',A,[artSeedRows(0),artSeedRows(1)]);
 // VERTX
 defS('arc',Hh,[
  ['k..TT....','Cc.TCC...','cCtWWsTkC','c..TT....','...t.t...'],
  ['C..TT....','kc.TCC...','ckCWWsTCk','c..TT....','..t...t..']]);
 defS('warhawk',Hh,ART_WARHAWK);
 defS('aegis',Hh,[artAegis(0),artAegis(1)]);
 artDefGlow('aegis_shield',48,26,[artShieldFr(0),artShieldFr(1)]);
 defS('fence_h',Hh,[ART_FENCE_H]);
 defS('fence_v',Hh,[ART_FENCE_V]);
 defS('gate_c',Hh,[artGate(0)]);
 defS('gate_o',Hh,[artGate(1)]);
 defS('gate_cv',Hh,[artGateV(0)]);
 defS('gate_ov',Hh,[artGateV(1)]);
}

// ===================== PLANETS =====================
// artDrawPlanet(c,x,y,r,look,seed,owner,t): pixel-art planet centred on x,y. The surface is a cylindrical texture
// built once per (look,seed,r,owner); the disc is re-projected only when the slow rotation moves one texel.
const ART_BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16-.5);
const ART_RAMP={
 rock:['#0d0a10','#1e1820','#3a3036','#5a4c50','#7e6e6a','#a8968a','#d0c0ae'],
 ice:['#070d18','#122238','#24486a','#4a7ea4','#7fb4d2','#b4e0f0','#eefaff'],
 jungle:['#06100a','#0f2a18','#1a4a24','#2a7a32','#46a83a','#7cd04a','#c4f088'],
 water:['#040a14','#0a1c30','#123050','#1d4a70','#2a6890','#4a90b0','#8cc8e0'],
 desert:['#120a06','#2e1a0c','#5a3416','#8a5a2a','#b8823e','#e0b060','#fae0a0'],
 ash:['#060506','#141012','#262022','#3a3032','#54464a','#706064','#90807e'],
 lava:['#3a0a04','#7a1a08','#a33a10','#ff7a1a','#ffc23d','#ffe880','#fff4c0'],
 sea:['#030818','#081a3a','#0e2c5c','#164684','#2266aa','#3a8ccc','#7ac0ec'],
 cloud:['#0a0c14','#1c2030','#3a4050','#6a7080','#a0a8b8','#d8e0ea','#ffffff'],
 brood:['#08020c','#2a0a2e','#3a0d3c','#561a57','#7a2a72','#a8408f','#d060b0']};
const ART_RAMPS=['rock','ice','jungle','water','desert','ash','lava','sea','cloud','brood'],ART_RRGB=ART_RAMPS.map(k=>ART_RAMP[k].map(hex2rgb));
const ART_ATM={rock:'#b0a0a0',ice:'#aee8ff',jungle:'#9fe8a0',desert:'#ffd9a0',ash:'#ff9a60',ocean:'#9ad0ff'};
const ART_OWN={brood:['#ff5fae','#7cff4f'],vertx:['#4fe3ff','#c9f8ff']};
function artVN(seed,fx,fy,u,v){const x=u*fx,y=v*fy,ix=Math.floor(x),iy=Math.floor(y),tx=x-ix,ty=y-iy,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty),i0=((ix%fx)+fx)%fx,i1=(i0+1)%fx,s=seed*101;
 const a=hsh(i0+s,iy+seed*37),b=hsh(i1+s,iy+seed*37),c=hsh(i0+s,iy+1+seed*37),d=hsh(i1+s,iy+1+seed*37);return a+(b-a)*sx+(c-a)*sy+(a-b-c+d)*sx*sy}
function artFbm(seed,u,v,oct,f){let s=0,amp=.5,t=0;for(let o=0;o<oct;o++){s+=artVN(seed+o*13,f,Math.max(2,f>>1),u,v)*amp;t+=amp;amp*=.5;f*=2}return s/t}
function artPlGrid(seed,tw,th,oct,f,ws){const g=new Float32Array(tw*th);for(let y=0;y<th;y++){const v=(y+.5)/th;for(let x=0;x<tw;x++)g[y*tw+x]=artFbm(seed,x/tw+(ws?Math.sin(v*ws)*.03:0),v,oct,f)}return g}
// 1-texel contour of the .5 level of a noise grid: crisp cracks / veins at any radius
function artPlEdge(g,tw,th,j){const x=j%tw,y=(j-x)/tw,a=g[j]>.5;return a!==(g[y*tw+(x+1)%tw]>.5)||(y+1<th&&a!==(g[j+tw]>.5))}
function artPlTex(look,seed,r,owner){const tw=Math.max(24,Math.round(TAU*r)),th=Math.max(12,r*2),n=tw*th,
 R=new Uint8Array(n),Lv=new Uint8Array(n),F=new Uint8Array(n),CL=new Uint8Array(n),RI=k=>ART_RAMPS.indexOf(k);
 const rng=mulberry32(seed*7919+look.length),cr=[];for(let i=0;i<5+(seed%5);i++)cr.push([rng(),.22+rng()*.56,.04+rng()*.09]);
 const iRock=RI('rock'),iIce=RI('ice'),iJ=RI('jungle'),iW=RI('water'),iD=RI('desert'),iA=RI('ash'),iL=RI('lava'),iS=RI('sea'),iC=RI('cloud'),iB=RI('brood');
 const base=artPlGrid(seed,tw,th,4,4,0),crk=(look==='ice'||look==='ash')?artPlGrid(seed+5,tw,th,3,look==='ice'?5:4,0):null,
  cld=(look==='ice'||look==='jungle'||look==='ocean'||look==='ash')?artPlGrid(seed+9,tw,th,4,look==='ash'?5:6,look==='ash'?0:10):null,
  crp=owner==='brood'?artPlGrid(seed+21,tw,th,4,3,0):null,vein=owner==='brood'?artPlGrid(seed+31,tw,th,3,7,0):null,
  city=owner==='vertx'?artPlGrid(seed+41,tw,th,2,Math.max(6,Math.round(r/3)),0):null;
 for(let ty=0;ty<th;ty++){const v=(ty+.5)/th,lat=Math.abs(v-.5)*2,cphi=Math.cos((v-.5)*Math.PI);
  for(let tx=0;tx<tw;tx++){const u=tx/tw,j=ty*tw+tx,nn=base[j];let ramp=iRock,lv=3,cl=0;const cn=cld?cld[j]:0;
   if(look==='rock'){lv=clamp(2+Math.floor((nn-.3)*8),1,5);
    for(const c of cr){let du=Math.abs(u-c[0]);du=Math.min(du,1-du);const d=Math.hypot(du*2*cphi,v-c[1])/c[2];if(d<.72)lv=Math.max(1,lv-1);else if(d<1)lv=Math.min(6,lv+(v<c[1]?1:0))}}
   else if(look==='ice'){ramp=iIce;lv=clamp(4+Math.floor((nn-.5)*5),2,5);if(artPlEdge(crk,tw,th,j))lv=2;if(lat>.78)lv=6;if(cn>.66)cl=5}
   else if(look==='jungle'){if(nn<.44){ramp=iW;lv=clamp(3+Math.floor((nn-.3)*8),2,4)}else{ramp=iJ;lv=clamp(2+Math.floor((nn-.44)*11),2,5)}
    if(lat>.86){ramp=iC;lv=6}if(cn>.6)cl=cn>.67?6:5}
   else if(look==='desert'){ramp=iD;const b=Math.sin(v*Math.PI*7+nn*7);lv=clamp(4+Math.round(b*1.1),2,6);if(artFbm(seed+3,u,v,3,5)>.64)lv=2;if(lat>.9){ramp=iC;lv=6}}
   else if(look==='ash'){ramp=iA;lv=clamp(1+Math.floor(nn*4.2),1,4);
    if(artPlEdge(crk,tw,th,j)){ramp=iL;lv=r>=14?5:4;F[j]|=1}else if(r>=14&&Math.abs(crk[j]-.5)<.02){ramp=iL;lv=2;F[j]|=1}else if(nn>.72){ramp=iL;lv=hsh(tx*7+seed,ty*5)>.75?2:1;F[j]|=1}
    if(cn>.68)cl=2}
   else{if(nn<.6){ramp=iS;lv=clamp(2+Math.floor(nn*4.2),2,4)}else if(nn<.625){ramp=iD;lv=5}else{ramp=iJ;lv=clamp(3+Math.floor((nn-.62)*14),3,5)}
    if(lat>.82){ramp=iC;lv=6}if(cn>.58)cl=cn>.66?6:5}
   const land=ramp!==iW&&ramp!==iS;
   if(crp){const c=crp[j]+(artFbm(seed+61,u,v,2,14)-.5)*.16;if(c>.53&&!(F[j]&1)){ramp=iB;lv=clamp(2+Math.floor((c-.53)*12)+(hsh(tx*5+seed,ty*3)>.82?1:0)-(hsh(tx+seed,ty*9)>.9?1:0),1,5);if(hsh(tx*13+seed,ty*17)>.985)F[j]|=2}
    if(c>.4&&artPlEdge(vein,tw,th,j))F[j]|=2}
   else if(city){const c=city[j];if((land||c>.6)&&c>.55&&(tx%2===0&&ty%2===0||tx%7===0||ty%5===0)&&hsh(tx*3+seed,ty*7)>(c>.6?.3:.62))F[j]|=4;else if(land&&hsh(tx+seed*5,ty*11)>.97)F[j]|=4}
   R[j]=ramp;Lv[j]=lv;CL[j]=cl}}
 return{tw:tw,th:th,R:R,L:Lv,F:F,CL:CL,iC:iC}}
const ART_PRJ={};
function artPrj(r){let p=ART_PRJ[r];if(p)return p;const S=r*2+4,o=2,ix=[],u=[],ty=[],l=[],rim=[],th=Math.max(12,r*2),lx=-.8,ly=-.38,lz=.46;
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const nx=(x+.5-o-r)/r,ny=(y+.5-o-r)/r,d2=nx*nx+ny*ny;
  if(d2>1){const d=Math.sqrt(d2);if(d<=1+1.2/r){const ll=-(nx*lx+ny*ly)/d;rim.push(y*S+x,ll)}continue}
  const nz=Math.sqrt(1-d2);ix.push(y*S+x);u.push(Math.atan2(nx,nz)/TAU);ty.push(clamp(Math.floor((Math.asin(ny)/Math.PI+.5)*th),0,th-1));
  let L=nx*lx+ny*ly+nz*lz;if(nz<.35&&L>.15)L+=.25;l.push(L+ART_BAYER[(y&3)*4+(x&3)]*.16)}
 return ART_PRJ[r]={S:S,ix:Int32Array.from(ix),u:Float32Array.from(u),ty:Int16Array.from(ty),l:Float32Array.from(l),rim:rim}}
const ART_PLC=new Map(),ART_PLB={t:0,ms:0};
function artDrawPlanet(c,x,y,r,look,seed,owner,t,q){r=Math.max(3,Math.round(r));q=q||(c===ctx&&c!==wctx?UIQ:1);const r0=r;r*=q;// q: fine pixels per pixel of clook=ART_ATM[look]?look:'rock';owner=owner||'none';seed=seed|0;t=t||0;
 const key=look+'|'+seed+'|'+r+'|'+owner;let P=ART_PLC.get(key);
 if(!P){const now=performance.now();if(now-ART_PLB.t>25){ART_PLB.t=now;ART_PLB.ms=0}
  // spread texture generation over frames: past the budget, draw a plain disc this frame
  if(ART_PLB.ms>10){const d=artDisc(r0,ART_RAMP[look==='ocean'?'sea':look][3]);c.drawImage(d,Math.round(x-r0),Math.round(y-r0));return}
  if(ART_PLC.size>160)ART_PLC.delete(ART_PLC.keys().next().value);const pr=artPrj(r),cv=mkCv(pr.S,pr.S),cx=cv.getContext('2d');
  P={tex:artPlTex(look,seed,r,owner),pr:pr,cv:cv,cx:cx,img:cx.createImageData(pr.S,pr.S),rot:-1,crot:-1,look:look,owner:owner};ART_PLC.set(key,P);ART_PLB.ms+=performance.now()-now}
 const T=P.tex,tw=T.tw,rot=Math.floor(t*tw/120+seed*3.7)%tw,crot=Math.floor(t*tw/75+seed*1.3)%tw;
 if(rot!==P.rot||crot!==P.crot){P.rot=rot;P.crot=crot;artPlRender(P,rot,crot);P.cx.putImageData(P.img,0,0)}
 const sm=c.imageSmoothingEnabled;c.imageSmoothingEnabled=false;if(q>1)c.drawImage(P.cv,Math.round(x*q-r-2)/q,Math.round(y*q-r-2)/q,P.pr.S/q,P.pr.S/q);else c.drawImage(P.cv,Math.round(x-r-2),Math.round(y-r-2));c.imageSmoothingEnabled=sm}
function artPlRender(P,rot,crot){const T=P.tex,pr=P.pr,D=P.img.data,tw=T.tw,n=pr.ix.length,RR=ART_RRGB,CR=RR[T.iC],own=ART_OWN[P.owner],
 vein1=hex2rgb('#7cff4f'),vein0=hex2rgb('#2fa83f'),city=[hex2rgb('#4fe3ff'),hex2rgb('#c9f8ff'),hex2rgb('#1a6f8a'),hex2rgb('#4fe3ff')];
 for(let i=0;i<n;i++){const L=pr.l[i],ty=pr.ty[i],uu=pr.u[i]*tw,tx=(((Math.floor(uu+rot))%tw)+tw)%tw,j=ty*tw+tx,
  sh=L>.74?1:L>.4?0:L>.16?-1:L>-.04?-2:L>-.2?-3:-5,f=T.F[j];let col;
  const ctx2=(((Math.floor(uu+crot))%tw)+tw)%tw,cl=T.CL[ty*tw+ctx2];
  if(cl){col=CR[clamp(cl+sh,0,6)]}
  else if(f&1)col=RR[T.R[j]][clamp(T.L[j]+(sh<-2?-1:0),0,6)];
  else if(f&2)col=sh<-1?vein0:vein1;
  else if((f&4)&&sh<=-3)col=city[(tx*7+ty*3)&3];else if((f&4)&&sh===-2)col=city[2];
  else col=RR[T.R[j]][clamp(T.L[j]+sh,0,6)];
  const o=pr.ix[i]*4;D[o]=col[0];D[o+1]=col[1];D[o+2]=col[2];D[o+3]=255}
 const atm=hex2rgb(own?own[0]:ART_ATM[P.look]),rim=pr.rim;
 for(let k=0;k<rim.length;k+=2){const o=rim[k]*4,ll=rim[k+1];let a=ll>.2?.7:ll>-.2?.4:own?.3:.08;
  let c2=atm;if(own&&P.owner==='brood'&&(rim[k]%7===0))c2=hex2rgb(own[1]);D[o]=c2[0];D[o+1]=c2[1];D[o+2]=c2[2];D[o+3]=a*255}}

// ===================== SPACE BACKDROP =====================
// artSpaceBg(c,x,y,w,h,t): parallax starfield + distant nebula; layers are cached per size and scroll slowly left.
const ART_SBG={};
function artMkSpace(w,h){const R=mulberry32(w*31+h*17),q=w*h>40000?2:1,nw=Math.ceil(w/q),nh=Math.ceil(h/q);
 const P1=['#04020a','#0a0414','#120720','#1c0b2e','#28103c','#36164a','#4a1f5c'].map(hex2rgb),P2=['#04020a','#040a12','#06121c','#081a28','#0c2434','#103042','#164058'].map(hex2rgb);
 const fx=Math.max(3,Math.round(w/60));
 // the noise runs on a coarse grid; the nebula is interpolated and dithered per pixel, so it shows no blocks
 const QV=new Float32Array(nw*nh),MV=new Float32Array(nw*nh);
 for(let y=0;y<nh;y++)for(let x=0;x<nw;x++){const u=x/nw,v=y/nw*2,d=artFbm(17,u,v+.1,4,fx),m=artFbm(29,u,v+.3,3,Math.max(2,fx>>1)),dk=artFbm(41,u,v,3,fx*2),kn=artFbm(53,u,v,2,fx*3);
  let q=Math.max(0,(d-.4)*2.5);q=q*q;if(dk>.6)q*=.45;if(kn>.64&&q>.2)q+=.25;QV[y*nw+x]=q;MV[y*nw+x]=m}
 const neb=mkCv(w,h),n2=cx2d(neb),im2=n2.createImageData(w,h),D2=im2.data;
 for(let y=0;y<h;y++){const fy=Math.min(nh-1.001,y/q),y0=Math.floor(fy),ty=fy-y0,y1=Math.min(nh-1,y0+1);for(let x=0;x<w;x++){const fx2=Math.min(nw-1.001,x/q),x0=Math.floor(fx2),tx=fx2-x0,x1=Math.min(nw-1,x0+1);
  const bl=A=>(A[y0*nw+x0]*(1-tx)+A[y0*nw+x1]*tx)*(1-ty)+(A[y1*nw+x0]*(1-tx)+A[y1*nw+x1]*tx)*ty,lv=clamp(Math.floor(bl(QV)*6+ART_BAYER[(y&3)*4+(x&3)]+.5),0,6),c=(bl(MV)>.55?P2:P1)[lv],o=(y*w+x)*4;D2[o]=c[0];D2[o+1]=c[1];D2[o+2]=c[2];D2[o+3]=255}}
 n2.putImageData(im2,0,0);
 const lay=[[w*h/55,['#232a48','#2c3456','#3a2c56'],0],[w*h/260,['#6a7598','#8f9ab8','#b07aa0','#7a9ab8'],0],[w*h/1400,['#f2f8ff','#c9f8ff','#ffe1f0'],1]].map(L=>{const cv=mkCv(w,h),x=cv.getContext('2d');
  for(let i=0;i<L[0];i++){const sx=Math.floor(R()*w),sy=Math.floor(R()*h);x.fillStyle=L[1][Math.floor(R()*L[1].length)];x.fillRect(sx,sy,1,1);
   if(L[2]&&R()<.35){x.globalAlpha=.45;x.fillRect(sx-1,sy,1,1);x.fillRect(sx+1,sy,1,1);x.fillRect(sx,sy-1,1,1);x.fillRect(sx,sy+1,1,1);x.globalAlpha=1}}return cv});
 const tw=[];for(let i=0;i<Math.max(4,Math.round(w*h/2500));i++)tw.push([R()*w,R()*h,R()*6,R()<.5?'#c9f8ff':'#ffb3dc']);
 return{neb:neb,s:lay,tw:tw}}
function artWrap(c,img,x,y,w,h,off){off=((Math.floor(off)%w)+w)%w;if(off<w)c.drawImage(img,off,0,w-off,h,x,y,w-off,h);if(off>0)c.drawImage(img,0,0,off,h,x+w-off,y,off,h)}
function artSpaceBg(c,x,y,w,h,t){w=Math.max(8,w|0);h=Math.max(8,h|0);x=Math.round(x);y=Math.round(y);t=t||0;const k=w+'x'+h;let L=ART_SBG[k];if(!L)L=ART_SBG[k]=artMkSpace(w,h);
 artWrap(c,L.neb,x,y,w,h,t*.5);artWrap(c,L.s[0],x,y,w,h,t*1.5);artWrap(c,L.s[1],x,y,w,h,t*3.5);artWrap(c,L.s[2],x,y,w,h,t*8);
 const ga=c.globalAlpha;for(let i=0;i<L.tw.length;i++){const s=L.tw[i],a=Math.sin(t*2.2+s[2]);if(a<.2)continue;const sx=x+((Math.floor(s[0]-t*3.5)%w)+w)%w,sy=y+Math.floor(s[1]);
  c.globalAlpha=ga*a;c.fillStyle=s[3];c.fillRect(sx,sy,1,1);if(a>.8){c.globalAlpha=ga*.5*a;c.fillRect(sx-1,sy,1,1);c.fillRect(sx+1,sy,1,1);c.fillRect(sx,sy-1,1,1);c.fillRect(sx,sy+1,1,1)}}c.globalAlpha=ga}

// ===================== VERTX WORDMARK =====================
// artVertxLogo(c,x,y,scale,al): draws the logo with its top-left at x,y (al=1: x is the centre). Returns {w,h}.
const ART_VG={V:['XX...XX','XX...XX','.XX.XX.','.XX.XX.','..XXX..','..XXX..','...X...'],E:['XXXXXX','XX....','XX....','XXXXX.','XX....','XX....','XXXXXX'],
 R:['XXXXX.','XX..XX','XX..XX','XXXXX.','XX.XX.','XX..XX','XX..XX'],T:['XXXXXX','XXXXXX','..XX..','..XX..','..XX..','..XX..','..XX..'],X:['XX..XX','XX..XX','.XXXX.','..XX..','.XXXX.','XX..XX','XX..XX']};
let artLogoCv=null;
function artMkLogo(){const word='VERTX',gap=1,lw=word.split('').reduce((a,ch)=>a+ART_VG[ch][0].length+gap,-gap)+2,sub='CONSORTIUM',sw=sub.length*4-1,W2=Math.max(lw,sw)+2,P=new Painter(W2,16),ox=Math.floor((W2-lw)/2);
 const shade=['W','k','C','C','C','c','c'];let cx=ox;
 for(let i=0;i<word.length;i++){const g=ART_VG[word[i]],gw=g[0].length;for(let r=0;r<7;r++){const sh=Math.floor((6-r)/3);for(let k=0;k<gw;k++)if(g[r][k]==='X')P.px(cx+k+sh,r,r===3&&k%2?'k':shade[r])}cx+=gw+gap}
 for(let x=ox;x<ox+lw;x++)P.px(x,8,x<ox+3?'W':x<ox+lw*.55?'C':'c');
 const sx=Math.floor((W2-sw)/2);for(let i=0;i<sub.length;i++){const gl=FG[sub[i]];for(let r=0;r<5;r++){const b=gl.charCodeAt(r)-48;for(let k=0;k<3;k++)if(b&(4>>k))P.px(sx+i*4+k,10+r,'u')}}
 const base=rowsToCanvas(P.rows(),OUT_H),c=mkCv(base.width+1,base.height+1),x=cx2d(c);x.drawImage(tintC(base,'#0e3a4a'),1,1);x.drawImage(base,0,0);return c}
function artVertxLogo(c,x,y,scale,al){if(!artLogoCv)artLogoCv=artMkLogo();scale=Math.max(1,scale||1);const w=artLogoCv.width*scale,h=artLogoCv.height*scale;if(al===1)x-=w/2;
 const sm=c.imageSmoothingEnabled;c.imageSmoothingEnabled=false;c.drawImage(artLogoCv,Math.round(x),Math.round(y),w,h);c.imageSmoothingEnabled=sm;return{w:w,h:h}}

// ===================== SEEDSTONE (falling / flying) =====================
// artSeedstone(c,x,y,sc,t,heat,ang): the living rock centred on x,y at integer scale sc. heat 0..1 adds a fiery entry
// trail streaming behind it (ang = direction of travel in radians, e.g. Math.PI/2 for straight down).
const ART_DISC={};
function artDisc(r,col){r=Math.max(0,Math.round(r));const k=r+col;let c=ART_DISC[k];if(c)return c;const w=r*2+1;c=mkCv(w,w);const x=cx2d(c);x.fillStyle=col;
 for(let y=0;y<w;y++)for(let i=0;i<w;i++){const dx=i-r,dy=y-r;if(dx*dx+dy*dy<=r*r+r*.8)x.fillRect(i,y,1,1)}return ART_DISC[k]=c}
function artSeedstone(c,x,y,sc,t,heat,ang){const s=SPR.seedstone;if(!s)return;sc=Math.max(1,Math.round(sc||1));t=t||0;heat=clamp(heat||0,0,1);ang=ang===undefined?Math.PI/2:ang;
 const ga=c.globalAlpha,sm=c.imageSmoothingEnabled;c.imageSmoothingEnabled=false;const fx=Math.cos(ang),fy=Math.sin(ang),R0=(s.w-2)*.5;
 const hw=c===ctx&&typeof hwDiscSpr==='function'&&hwOn();// hi-bit: the heat discs painted at the screen's own resolution (01g)
 const disc=(px,py,r,col,a)=>{c.globalAlpha=ga*a;if(hw){const d=hwDiscSpr(r*sc,col);c.drawImage(d,hiR(px-d.lw/2),hiR(py-d.lh/2),d.lw,d.lh);return}const d=artDisc(r,col),w=d.width;c.drawImage(d,Math.round(px/sc-w/2)*sc,Math.round(py/sc-w/2)*sc,w*sc,w*sc)};
 if(heat>0){const n=12,len=R0*(2.5+heat*4.5),hot=['#fff1cc','#ffe14d','#ffc23d','#ff7a1a','#a33a10'];
  for(let pass=0;pass<2;pass++)for(let i=n;i>=0;i--){const f=i/n,wob=Math.sin(t*19+i*1.7)*f*1.2,d=R0*.3+f*len,px=x-fx*d*sc-fy*wob*sc,py=y-fy*d*sc+fx*wob*sc;
   const r=R0*(pass?.75:1.05)*(1-f*.72),col=pass?hot[Math.min(4,Math.floor(f*4.2))]:hot[Math.min(4,3+Math.floor(f*2))];disc(px,py,r,col,heat*(pass?1-f*.7:.75*(1-f*.5)))}
  disc(x+fx*sc,y+fy*sc,R0+1,'#ffc23d',heat*.7)}
 c.globalAlpha=ga;const fr=((t*3)|0)%s.f.length,hd=c===ctx&&hdOn();if(c===ctx&&typeof hiOn==='function'&&hiOn(s))c.drawImage(hiS(s,fr,false,false),hiR(x-s.w*sc/2),hiR(y-s.h*sc/2),s.w*sc,s.h*sc);else c.drawImage(hd?hdS(s,fr,false,false):s.f[fr],hd?x-s.w*sc/2:Math.round(x/sc-s.w/2)*sc,hd?y-s.h*sc/2:Math.round(y/sc-s.h/2)*sc,s.w*sc,s.h*sc);
 if(heat>.25){c.globalAlpha=ga*(heat-.25)*.55;c.globalCompositeOperation='lighter';const hc=s.hot||(s.hot=tintC(s.f[0],'#ff7a1a'));
  c.save();c.beginPath();c.arc(x+fx*R0*sc*.9,y+fy*R0*sc*.9,R0*sc*1.15,0,TAU);c.clip();c.drawImage(hc,Math.round(x/sc-s.w/2)*sc,Math.round(y/sc-s.h/2)*sc,s.w*sc,s.h*sc);c.restore();c.globalCompositeOperation='source-over'}
 c.globalAlpha=ga;c.imageSmoothingEnabled=sm}
