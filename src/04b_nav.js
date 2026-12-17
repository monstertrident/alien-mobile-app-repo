// ===================== 04b_nav: NAVIGATION (owned by the path agent) =====================
// Pathfinding for both sides on the 8 px path grid (PG, the same cells as BLK/BLKS/BLKW in 04_world.js).
//
// ---------------- NAV API (other modules call these; all side-based, the same for player and AI) ----------------
//   navInvalidate(x0,y0,x1,y1)  a world rect changed: a ground obstacle (rock/tree) appeared, was removed (o.off=1) or
//                               became a hive mound (o.ovg=1). Re-reads the obstacle lists in NAVSRC for that rect.
//                               Buildings, fences and gates need no call: G.blkDirty=1 (as before) rebuilds them.
//   rebuildBlockS()             (04_world) full rebuild of the building cells, keeps BLK/BLKS/BLKW for old callers.
//   navMode(e) -> 0|1|2         path mode of a unit: 0 brood ground, 1 VERTX ground, 2 walls ignored (borer)
//   navBlocked(x,y,m) -> bool   is the cell under x,y blocked for mode m
//   navLOS(x0,y0,x1,y1,m,er,ur) straight walkable segment for mode m (er: the last er px may end in a blocked cell;
//                               ur: the walker's radius: round obstacles need that much room, big units a thick check)
//   navReach(x0,y0,x1,y1,m)->bool  same connected region (no breaking through anything)
//   navNearest(x,y,m,fx,fy)->[x,y]|null  nearest walkable cell centre to x,y (in the region of fx,fy when given)
//   navOrder(list,x,y,mode,ai)  (05_ents) a group move/amove order: formation slots (navSlots: reachable cells, units keep
//                               their relative layout), a shared flow field, arrival bookkeeping. cmdMove and aiMove use it.
//   navSlots(list,x,y) -> [[x,y],...]  just the formation slots for the units in list
//   navStats() -> counters      searches, nodes, fields, budget overruns (for tests and perf)
// Cell flags (NV.fs static | NV.fb buildings): rock 1, hive mound 2 (a terra hive blister, breachable by VERTX), brood building 4, VERTX building 8, fence 16,
// gate 32, acid pool 64. Passability per mode (NMB): the brood is blocked by rocks, all buildings, fences and gates and
// walks over hive mounds; VERTX is blocked by rocks, mounds, buildings and fences, walks through its gates and avoids
// acid pools (extra cost); mode 2 (a borer) ignores fences and gates.
// Searches: A* with octile heuristic, a small cost near walls (paths keep off them), a big cost for 1-cell squeezes for
// big units (r>=5) and no way at all through gaps between structures narrower than their body (NV.gq: the real gap in px
// between the fence boxes / building circles on both sides of a cell), string pulling with a grid-exact line test (thick
// for big units; the first NAVSM cells are pulled at plan time, the rest keeps its corners and goTo pulls it on the way). Group orders share one Dijkstra flow
// field per goal (cached, LRU 6). Unreachable goals: connected regions per mode answer at once, the unit goes to the
// nearest reachable cell; attack orders may BREACH: enemy structures (fences, gates, buildings) count as passable at a
// cost of 30 cells + hp/20, the path stops in front of the first one and the unit attacks it (e.brk).
// Pockets: a unit boxed in by its own buildings (a small region, or a big unit behind tight gaps of its own base) plans
// through its own buildings and ghosts through them (e.gh) until it is out. A unit standing inside a blocked cell first
// steps out to the nearest free cell.
// Budget: NAVB node expansions per tick (line tests count NAVLOS each); single fresh orders always plan, units of a
// group order without budget left take one step down their group's flow field and plan on a later tick, periodic
// re-plans wait for budget.
const NF_ROCK=1,NF_MOUND=2,NF_B0=4,NF_B1=8,NF_FENCE=16,NF_GATE=32,NF_POOL=64;
const NMB=[NF_ROCK|NF_B0|NF_B1|NF_FENCE|NF_GATE,NF_ROCK|NF_MOUND|NF_B0|NF_B1|NF_FENCE,NF_ROCK|NF_B0|NF_B1];
const NMBR=[NF_B1|NF_FENCE|NF_GATE,NF_B0|NF_MOUND,0];
// MAP lists that hold ground obstacles {x,y,r} (terra: o.off=1 removed, o.ovg=1 hive mound)
const NAVSRC=['rocks','trees','plants'];
const NAVB=3200,NAVFLD=6,NAVBRK=30,NAVPOCKET=40,NAVSM=24,NAVLOS=6;
const NV={sl:[],nr:null,pn:0,map:null,ver:1,cver:0,fs:null,fb:null,nb:[],nl:[],nc:[],nn:[],gq:[],br:[],bk:null,ent:null,comp:[],compB:[],q:null,gm:null,gs:1,gl:[],
 flds:[],hp:null,ft:-1,bud:NAVB,grp:new Map(),gid:1,st:{a:0,n:0,f:0,tr:0,over:0,inv:0,los:0},
 cg:[],tmp:null};
function navStats(){return Object.assign({ver:NV.ver,fields:NV.flds.length},NV.st)}
function navAlloc(){const n=PN;NV.pn=n;NV.fs=new Uint8Array(n);NV.fb=new Uint8Array(n);NV.bk=new Uint8Array(n);NV.ent=new Array(n).fill(null);
 for(let m=0;m<3;m++){NV.nb[m]=new Uint8Array(n);NV.nl[m]=new Uint8Array(n);NV.nc[m]=new Uint8Array(n);NV.nn[m]=new Uint8Array(n);NV.gq[m]=new Uint8Array(n);NV.br[m]=new Uint8Array(n);NV.comp[m]=new Int32Array(n);NV.compB[m]=new Int32Array(n)}
 NV.cs=new Array(n).fill(null);NV.cl=[new Uint8Array(n),new Uint8Array(n)];NV.q=new Int32Array(n);NV.gm=new Uint32Array(n);NV.tmp=new Uint8Array(n);NV.sq=new Uint8Array(n);NV.nr=new Uint8Array(n);NV.hp=new Int32Array(n*8);NV.hk=new Float32Array(n*8);NV.flds.length=0;NV.map=null;NV.cver=0;navSaveSkip()}
function navMode(e){return e.t===1?1:(e.bur||e.type==='borer')?2:0}
function navStatics(){const out=[];if(!MAP)return out;for(const k of NAVSRC){const a=MAP[k];if(Array.isArray(a))for(const o of a)if(o&&o.r>0)out.push(o)}return out}
// ---- grid build ----
// a full rebuild when the map or its size changed, else just the building cells
// (terra replaces MAP.rocks when a save is loaded: a new list means a full rebuild too)
function navEnsure(){if(NV.pn!==PN)navAlloc();if(NV.map!==MAP||(MAP&&NV.rk!==MAP.rocks)){NV.map=MAP;NV.rk=MAP?MAP.rocks:null;NV.sl=navStatics();NV.fb.fill(0);NV.grp.clear();navStatic(0,0,PGW-1,PGH-1);navBuildings(1)}}
// static flags (rocks, mounds, pools) for cells cx0..cx1, cy0..cy1
function navStatic(cx0,cy0,cx1,cy1){const F=NV.fs,CS=NV.cs;
 for(let cy=cy0;cy<=cy1;cy++)for(let cx=cx0;cx<=cx1;cx++){F[cy*PGW+cx]=0;CS[cy*PGW+cx]=null}
 if(MAP){const x0=cx0*PG,y0=cy0*PG,x1=(cx1+1)*PG,y1=(cy1+1)*PG;
  for(const o of navStatics()){if(o.off)continue;const R=o.r+3;
   const Q=o.r+14;if(!(o.x+Q<x0||o.x-Q>x1||o.y+Q<y0||o.y-Q>y1))for(let cy=Math.max(cy0,((o.y-Q)/PG)|0);cy<=Math.min(cy1,((o.y+Q)/PG)|0);cy++)for(let cx=Math.max(cx0,((o.x-Q)/PG)|0);cx<=Math.min(cx1,((o.x+Q)/PG)|0);cx++){const i=cy*PGW+cx;(CS[i]||(CS[i]=[])).push(o)}
   if(o.x+R<x0||o.x-R>x1||o.y+R<y0||o.y-R>y1)continue;const b=o.ovg?NF_MOUND:NF_ROCK;
   for(let cy=Math.max(cy0,((o.y-R)/PG)|0);cy<=Math.min(cy1,((o.y+R)/PG)|0);cy++)for(let cx=Math.max(cx0,((o.x-R)/PG)|0);cx<=Math.min(cx1,((o.x+R)/PG)|0);cx++){
    const px=cx*PG+PG/2,py=cy*PG+PG/2;if(dd(px,py,o.x,o.y)<R*R)F[cy*PGW+cx]|=b}}
  if(typeof ugNavStatic==='function')ugNavStatic(cx0,cy0,cx1,cy1,F);// the underhive band: rock, dug tunnels, vine barriers (07k_under)
  if(MAP.pools)for(const p of MAP.pools){if(p.off)continue;for(let cy=Math.max(cy0,((p.y-p.ry)/PG)|0);cy<=Math.min(cy1,((p.y+p.ry)/PG)|0);cy++)for(let cx=Math.max(cx0,((p.x-p.rx)/PG)|0);cx<=Math.min(cx1,((p.x+p.rx)/PG)|0);cx++){
   const nx=(cx*PG+PG/2-p.x)/p.rx,ny=(cy*PG+PG/2-p.y)/p.ry;if(nx*nx+ny*ny<1)F[cy*PGW+cx]|=NF_POOL}}}
 // room around each cell centre to the nearest round obstacle (px, 31 = open): big units keep out of tight gaps
 for(let cy=cy0;cy<=cy1;cy++)for(let cx=cx0;cx<=cx1;cx++){const i=cy*PGW+cx,a=CS[i],px=cx*PG+PG/2,py=cy*PG+PG/2;let c0=31,c1=31;
  if(a)for(const o of a){if(o.off)continue;const d=Math.sqrt(dd(px,py,o.x,o.y))-o.r;if(d<c1)c1=d;if(!o.ovg&&d<c0)c0=d}
  NV.cl[0][i]=Math.max(0,c0);NV.cl[1][i]=Math.max(0,c1)}
 navDerive(cx0-1,cy0-1,cx1+1,cy1+1)}
// building flags from scratch (fences, gates, buildings of both teams); only changed cells are re-derived.
// all=1: derive everything (map change)
function navBuildings(all){const B=NV.fb,O=NV.tmp,E=NV.ent,K=NV.bk;O.set(B);B.fill(0);E.fill(null);
 for(const e of ENTS){if(e.dead||!e.d.bld||e.sp)continue;
  // a hive blister (07g_terra, d.ovl) has no footprint of its own: its overgrown rock is a mound cell (brood walk on it,
  // VERTX are blocked). Its cells point at it so VERTX attack orders breach it like an enemy building.
  if(e.d.ovl){const R=e.r+3;for(let cy=Math.max(0,((e.y-R)/PG)|0);cy<=Math.min(PGH-1,((e.y+R)/PG)|0);cy++)for(let cx=Math.max(0,((e.x-R)/PG)|0);cx<=Math.min(PGW-1,((e.x+R)/PG)|0);cx++){
    const i=cy*PGW+cx;if((NV.fs[i]&NF_MOUND)&&dd(cx*PG+PG/2,cy*PG+PG/2,e.x,e.y)<R*R){E[i]=e;K[i]=Math.min(200,NAVBRK+((e.hp/20)|0))}}continue}
  const r=e.r+2,wb=e.d.wall?(e.d.gate?NF_GATE:NF_FENCE):(e.t===1?NF_B1:NF_B0),bc=Math.min(200,NAVBRK+((e.hp/20)|0));
  for(let cy=Math.max(0,((e.y-r)/PG)|0);cy<=Math.min(PGH-1,((e.y+r)/PG)|0);cy++)for(let cx=Math.max(0,((e.x-r)/PG)|0);cx<=Math.min(PGW-1,((e.x+r)/PG)|0);cx++){
   const px=cx*PG+PG/2,py=cy*PG+PG/2;if(dd(px,py,e.x,e.y)<r*r+16){const i=cy*PGW+cx;B[i]|=wb;E[i]=e;K[i]=bc}}}
 if(all){navDerive(0,0,PGW-1,PGH-1);return}
 let x0=1e9,y0=1e9,x1=-1,y1=-1;for(let i=0;i<PN;i++)if(O[i]!==B[i]){const cx=i%PGW,cy=(i/PGW)|0;if(cx<x0)x0=cx;if(cx>x1)x1=cx;if(cy<y0)y0=cy;if(cy>y1)y1=cy}
 if(x1>=0)navDerive(x0-1,y0-1,x1+1,y1+1)}
// derived per-mode arrays for a cell rect (+1 ring for the near-wall cost), the compat grids, then a new version
// ring offsets and the 'two blocked ring cells on opposite sides' table (angle over 90 degrees)
const NRX=[-1,0,1,1,1,0,-1,-1],NRY=[-1,-1,-1,0,1,1,1,0],NTT=new Uint8Array(256);
for(let q=0;q<256;q++)for(let a=0;a<8;a++)for(let b=a+1;b<8;b++)if((q>>a&1)&&(q>>b&1)&&NRX[a]*NRX[b]+NRY[a]*NRY[b]<0)NTT[q]=1;
// the smallest real gap (px) between two structures on opposite sides of cell i (ring mask ms)
function navGap(i,ms){const E=NV.ent;let g=255;
 for(let a=0;a<8;a++){if(!(ms>>a&1))continue;const A=E[i+NRY[a]*PGW+NRX[a]];if(!A)continue;
  for(let b=a+1;b<8;b++){if(!(ms>>b&1)||NRX[a]*NRX[b]+NRY[a]*NRY[b]>=0)continue;const Bs=E[i+NRY[b]*PGW+NRX[b]];if(!Bs)continue;g=Math.min(g,navShapeGap(A,Bs))}}
 return g}
// fences/gates are 8x3 boxes (wallPush), buildings circles pushed at r+1
function navShapeGap(a,b){if(a===b)return 0;const aw=a.d.wall,bw=b.d.wall;let d;
 if(aw||bw){const p=aw?a:b,q=aw?b:a,hx=p.wo===1?1.5:4,hy=p.wo===1?4:1.5;
  if(q.d.wall){const qx=q.wo===1?1.5:4,qy=q.wo===1?4:1.5;const dx=Math.max(0,Math.abs(p.x-q.x)-hx-qx),dy=Math.max(0,Math.abs(p.y-q.y)-hy-qy);d=Math.sqrt(dx*dx+dy*dy)}
  else{const dx=Math.max(0,Math.abs(p.x-q.x)-hx),dy=Math.max(0,Math.abs(p.y-q.y)-hy);d=Math.sqrt(dx*dx+dy*dy)-q.r-1}}
 else d=Math.sqrt(dd(a.x,a.y,b.x,b.y))-a.r-b.r-2;
 return Math.max(0,Math.min(254,Math.floor(d)))}
function navDerive(cx0,cy0,cx1,cy1){cx0=Math.max(0,cx0-1);cy0=Math.max(0,cy0-1);cx1=Math.min(PGW-1,cx1+1);cy1=Math.min(PGH-1,cy1+1);
 const FS=NV.fs,FB=NV.fb;
 for(let cy=cy0;cy<=cy1;cy++)for(let cx=cx0;cx<=cx1;cx++){const i=cy*PGW+cx,f=FS[i]|FB[i];
  BLK[i]=(f&NF_ROCK?1:0)|(f&NF_MOUND?2:0);BLKS[i]=f&(NF_B0|NF_B1)?1:0;BLKW[i]=(f&NF_FENCE?1:0)|(f&NF_GATE?2:0);
  for(let m=0;m<3;m++){const b=f&NMB[m]?1:0;NV.nb[m][i]=b;NV.br[m][i]=b&&(f&NMBR[m])&&!(f&NMB[m]&~NMBR[m])?1:0;NV.nl[m][i]=b|(m===1&&(f&NF_POOL)?2:0)}}
 for(let cy=cy0;cy<=cy1;cy++)for(let cx=cx0;cx<=cx1;cx++){let v=0;for(let oy=-1;oy<=1&&!v;oy++){const ny=cy+oy;if(ny<0||ny>=PGH)continue;for(let ox=-1;ox<=1;ox++){const nx=cx+ox;if(nx>=0&&nx<PGW&&(FS[ny*PGW+nx]&(NF_ROCK|NF_MOUND))){v=1;break}}}NV.nr[cy*PGW+cx]=v}
 for(let m=0;m<3;m++){const Bm=NV.nb[m],C=NV.nc[m],N=NV.nn[m],GQ=NV.gq[m];
  for(let cy=cy0;cy<=cy1;cy++)for(let cx=cx0;cx<=cx1;cx++){const i=cy*PGW+cx;if(Bm[i]){C[i]=0;N[i]=0;GQ[i]=255;continue}
   const L=cx>0?Bm[i-1]:1,R=cx<PGW-1?Bm[i+1]:1,U=cy>0?Bm[i-PGW]:1,D=cy<PGH-1?Bm[i+PGW]:1;
   let near=L|R|U|D;if(!near)near=(cx>0&&cy>0?Bm[i-PGW-1]:1)|(cx<PGW-1&&cy>0?Bm[i-PGW+1]:1)|(cx>0&&cy<PGH-1?Bm[i+PGW-1]:1)|(cx<PGW-1&&cy<PGH-1?Bm[i+PGW+1]:1);
   C[i]=(near?3:0)+(m===1&&((FS[i]|FB[i])&NF_POOL)?50:0);N[i]=((L&&R)||(U&&D))&&!(m===1&&(FB[i]&NF_GATE))?1:0;
   // squeezed between structures (buildings, fences) on opposite sides within one cell: the real gap between their
   // shapes in px (255 = no squeeze). Big units (r>=5) need 2r. VERTX slip past fences next to a gate.
   let gq=255;if(cx>0&&cy>0&&cx<PGW-1&&cy<PGH-1){const sb=NMB[m];let ms=0;for(let k=0;k<8;k++){const ni=i+NRY[k]*PGW+NRX[k];if(Bm[ni]&&(FB[ni]&sb))ms|=1<<k}
    if(NTT[ms]&&!(m===1&&((FB[i]|FB[i-1]|FB[i+1]|FB[i-PGW]|FB[i+PGW])&NF_GATE)))gq=navGap(i,ms)}
   GQ[i]=gq;NV.nl[m][i]=(NV.nl[m][i]&3)|(gq<10?4:0)|(gq<12?8:0)}}
 NV.ver++;NV.st.inv++}
// a world rect changed (terrain objects): re-read obstacles there. Paths and fields re-plan lazily.
function navInvalidate(x0,y0,x1,y1){if(!MAP)return;navEnsure();
 const cx0=clamp(Math.floor(Math.min(x0,x1)/PG)-1,0,PGW-1),cy0=clamp(Math.floor(Math.min(y0,y1)/PG)-1,0,PGH-1),cx1=clamp(Math.floor(Math.max(x0,x1)/PG)+1,0,PGW-1),cy1=clamp(Math.floor(Math.max(y0,y1)/PG)+1,0,PGH-1);
 NV.sl=navStatics();navStatic(cx0,cy0,cx1,cy1);if(typeof rebuildObs==='function')rebuildObs()}
function navCell(x,y){return clamp((y/PG)|0,0,PGH-1)*PGW+clamp((x/PG)|0,0,PGW-1)}
function navBlocked(x,y,m){const cx=Math.floor(x/PG),cy=Math.floor(y/PG);if(cx<0||cy<0||cx>=PGW||cy>=PGH)return true;navEnsure();return NV.nb[m|0][cy*PGW+cx]===1}
// physics helpers: is a gate next to this VERTX unit (fences beside a gate let VERTX squeeze through), and the
// wall cells a mode may never be pushed into (fence for all, gate for the brood)
// a unit squeezing out of a pocket (navPlan e.sq): ghost through own units/buildings while still in the pocket
function navSqueeze(e,m){const c=navCell(e.x,e.y),C=NV.comp[m],B=NV.nb[m],cx=c%PGW,cy=(c/PGW)|0;let t=B[c]||NV.gq[m][c]<e.r*2||!C.sz||(C.sz[C[c]]|0)<NAVPOCKET;
 if(!t&&cx>0&&cy>0&&cx<PGW-1&&cy<PGH-1)for(let k=0;k<8&&!t;k++)if(B[c+NRY[k]*PGW+NRX[k]])t=true;
 if(t)e.gh=Math.max(e.gh,.3)}
function navGateNear(e){const cx=(e.x/PG)|0,cy=(e.y/PG)|0,F=NV.fb;if(cx<1||cy<1||cx>=PGW-1||cy>=PGH-1)return false;const i=cy*PGW+cx;
 return((F[i]|F[i-1]|F[i+1]|F[i-PGW]|F[i+PGW])&NF_GATE)!==0}
function navWallBits(m){return m===0?NF_FENCE|NF_GATE:m===1?NF_FENCE:0}
// ---- connected regions per mode (8-neighbour moves, no corner cutting), rebuilt lazily after a change ----
function navComps(){if(NV.cver===NV.ver)return;NV.cver=NV.ver;
 for(let m=0;m<3;m++){navFill(NV.nb[m],null,NV.comp[m]);if(m<2)navFill(NV.nb[m],NV.br[m],NV.compB[m])}}
// label the regions of grid B (R: cells of B that count as open anyway)
function navFill(B,R,C){const Q=NV.q,SZ=C.sz||(C.sz=[]);C.fill(0);SZ.length=1;SZ[0]=0;let lab=0;
 for(let s=0;s<PN;s++){if((B[s]&&!(R&&R[s]))||C[s])continue;lab++;let h=0,t=0;Q[t++]=s;C[s]=lab;
  while(h<t){const c=Q[h++],cx=c%PGW,cy=(c/PGW)|0;
   for(let oy=-1;oy<=1;oy++){const ny=cy+oy;if(ny<0||ny>=PGH)continue;for(let ox=-1;ox<=1;ox++){if(!ox&&!oy)continue;const nx=cx+ox;if(nx<0||nx>=PGW)continue;const ni=ny*PGW+nx;
    if(C[ni]||(B[ni]&&!(R&&R[ni])))continue;if(ox&&oy){const a=cy*PGW+nx,b=ny*PGW+cx;if((B[a]&&!(R&&R[a]))||(B[b]&&!(R&&R[b])))continue}C[ni]=lab;Q[t++]=ni}}}SZ[lab]=t}}
function navReach(x0,y0,x1,y1,m){navEnsure();navComps();const C=NV.comp[m|0],a=C[navCell(x0,y0)],b=C[navCell(x1,y1)];return a>0&&a===b}
// nearest unblocked cell to cell c (rings up to rmax); comp>0: only cells of that region. -1 if none.
function navFree(c,m,rmax,comp){const B=NV.nb[m],C=NV.comp[m];if(!B[c]&&(!comp||C[c]===comp))return c;const cx=c%PGW,cy=(c/PGW)|0;
 for(let r=1;r<=rmax;r++){let best=-1,bs=1e9;
  for(let oy=-r;oy<=r;oy++){const ny=cy+oy;if(ny<0||ny>=PGH)continue;const step=(oy===-r||oy===r)?1:2*r;for(let ox=-r;ox<=r;ox+=step){const nx=cx+ox;if(nx<0||nx>=PGW)continue;const ni=ny*PGW+nx;
   if(B[ni]||(comp&&C[ni]!==comp))continue;const s=ox*ox+oy*oy;if(s<bs){bs=s;best=ni}}}
  if(best>=0)return best}
 return-1}
// a walker standing inside a blocked cell (a fence was built on it, a crowd shoved it in): the free cell it can step
// out to soonest (distance to the cell's edge, then its centre)
function navOut(x,y,m){const B=NV.nb[m],cx=Math.floor(x/PG),cy=Math.floor(y/PG);let best=-1,bs=1e9;
 for(let r=1;r<=3&&best<0;r++)for(let oy=-r;oy<=r;oy++){const ny=cy+oy;if(ny<0||ny>=PGH)continue;for(let ox=-r;ox<=r;ox++){const nx=cx+ox;if(nx<0||nx>=PGW||Math.max(Math.abs(ox),Math.abs(oy))!==r)continue;const ni=ny*PGW+nx;if(B[ni])continue;
  const qx=clamp(x,nx*PG,nx*PG+PG),qy=clamp(y,ny*PG,ny*PG+PG),s=(qx-x)*(qx-x)+(qy-y)*(qy-y)+.01*dd(x,y,nx*PG+PG/2,ny*PG+PG/2);if(s<bs){bs=s;best=ni}}}
 return best}
function navNearest(x,y,m,fx,fy){navEnsure();navComps();m=m|0;const comp=fx!==undefined?NV.comp[m][navCell(fx,fy)]:0;const c=navFree(navCell(x,y),m,40,comp);return c<0?null:[(c%PGW)*PG+PG/2,((c/PGW)|0)*PG+PG/2]}
// ---- line test: grid-exact (DDA, both cells at an exact corner) ----
// cells blocked right at the start are ignored while the ray is still inside them (a unit pushed into a blocked cell);
// cells entered within er px of the end are allowed (a building target). VERTX (m 1) also treat acid pools as blocked
// unless the ray starts or ends in one.
function navLOS(x0,y0,x1,y1,m,er,ur){navEnsure();m=m|0;NV.st.los++;er=er===undefined?4:er;NV.ur=ur>0?ur:0;const rad=ur>=5?ur-1:0;
 if(ur>0&&!navRound(x0,y0,x1,y1,m,ur,er))return false;
 if(rad>0){const dx=x1-x0,dy=y1-y0,d=Math.sqrt(dx*dx+dy*dy);if(d>1){const ox=-dy/d*rad,oy=dx/d*rad;if(!navRay(x0+ox,y0+oy,x1+ox,y1+oy,m,er)||!navRay(x0-ox,y0-oy,x1-ox,y1-oy,m,er))return false}}
 return navRay(x0,y0,x1,y1,m,er)}
// round ground obstacles (rocks, trees) near the segment must leave ur px of room (cells alone can clip a rock's edge).
// A walker already touching one may move away from it; the last er px may end at one (a target there).
function navRound(x0,y0,x1,y1,m,ur,er){const CS=NV.cs,dx=x1-x0,dy=y1-y0,l2=dx*dx+dy*dy,L=Math.sqrt(l2);
 const n=Math.ceil(L/6);let last=null;
 for(let k=0;k<=n;k++){const t=n?k/n:0,c=navCell(x0+dx*t,y0+dy*t),a=CS[c];if(!a||a===last)continue;last=a;
  for(let j=0;j<a.length;j++){const o=a[j];if(o.off||(o.ovg&&m!==1))continue;const R=o.r+ur-.6,fx=o.x-x0,fy=o.y-y0;
   let q=l2>0?(fx*dx+fy*dy)/l2:0;q=q<0?0:q>1?1:q;const qx=x0+dx*q-o.x,qy=y0+dy*q-o.y;if(qx*qx+qy*qy>=R*R)continue;
   if(fx*fx+fy*fy<R*R+2){if(fx*dx+fy*dy<=0)continue;return false}
   if((x1-o.x)*(x1-o.x)+(y1-o.y)*(y1-o.y)<(R+er)*(R+er)&&er>4)continue;
   return false}}
 return true}
function nbl(L,mask,x,y){return x<0||y<0||x>=PGW||y>=PGH||(L[y*PGW+x]&mask)!==0}
function navRay(x0,y0,x1,y1,m,er){const L=NV.nl[m];let cx=Math.floor(x0/PG),cy=Math.floor(y0/PG);const ex=Math.floor(x1/PG),ey=Math.floor(y1/PG);
 let mask=1;if(m===1)mask=(nbl(L,2,cx,cy)&&cx>=0&&cy>=0&&cx<PGW&&cy<PGH)||(ex>=0&&ey>=0&&ex<PGW&&ey<PGH&&(L[ey*PGW+ex]&2))?1:3;if(NV.ur>=6)mask|=12;else if(NV.ur>=5)mask|=4;
 if(cx===ex&&cy===ey)return true;
 const dx=x1-x0,dy=y1-y0,D=Math.sqrt(dx*dx+dy*dy),sx=dx>0?1:-1,sy=dy>0?1:-1,adx=Math.abs(dx),ady=Math.abs(dy);
 const tdx=adx>1e-9?PG/adx:1e9,tdy=ady>1e-9?PG/ady:1e9;let tmx=adx>1e-9?(sx>0?(cx+1)*PG-x0:x0-cx*PG)/adx:1e9,tmy=ady>1e-9?(sy>0?(cy+1)*PG-y0:y0-cy*PG)/ady:1e9;
 const erT=D>0?1-er/D:0;let lead=nbl(L,mask,cx,cy),n=0;
 while((cx!==ex||cy!==ey)&&n++<600){let t;
  if(Math.abs(tmx-tmy)<1e-7){t=tmx;if(t>1)break;if(!lead&&t<erT&&(nbl(L,mask,cx+sx,cy)||nbl(L,mask,cx,cy+sy)))return false;cx+=sx;cy+=sy;tmx+=tdx;tmy+=tdy}
  else if(tmx<tmy){t=tmx;if(t>1)break;cx+=sx;tmx+=tdx}else{t=tmy;if(t>1)break;cy+=sy;tmy+=tdy}
  if(nbl(L,mask,cx,cy)){if(lead)continue;return t>=erT}lead=0}
 return true}
// ---- A* over cells. Goal cells carry the stamp NV.gs in NV.gm. Returns the end cell (found) or -(best+1) ----
// br: breachable enemy structures are passable at their breach cost; big: 1-cell squeezes cost extra
function navAStar(s,tcx,tcy,m,br,big,cap){const B=NV.nb[m],C=NV.nc[m],N=NV.nn[m],GQ=NV.gq[m],bw=big?big*2+1:0,SQ=br===2?NV.sq:null,R=br===2?NV.sq:br?NV.br[m]:null,K=NV.bk,GM=NV.gm,gs=NV.gs,CL=NV.cl[m===1?1:0];
 AST++;const st=AST;let hn=0,it=0;
 const H=i=>{const dx=Math.abs(i%PGW-tcx),dy=Math.abs(((i/PGW)|0)-tcy);return dx+dy-.586*Math.min(dx,dy)};
 const pass=i=>!B[i]||(R!==null&&R[i]===1);
 // keyed heap: an entry keeps the f it was pushed with (a later better g pushes again; the stale one is skipped as closed)
 const HK=NV.hk,HM=Math.min(AH.length,HK.length);
 AS[s]=st;AG[s]=0;AF[s]=H(s);AC[s]=-1;AH[0]=s;HK[0]=AF[s];hn=1;let best=s,bh=AF[s],found=-1;
 while(hn>0){const c=AH[0];hn--;if(hn>0){const lc=AH[hn],lk=HK[hn];let k=0;for(;;){const l=k*2+1,r=l+1;let q=-1,qk=lk;if(l<hn&&HK[l]<qk){q=l;qk=HK[l]}if(r<hn&&HK[r]<qk)q=r;if(q<0)break;AH[k]=AH[q];HK[k]=HK[q];k=q}AH[k]=lc;HK[k]=lk}
  if(ACL[c]===st)continue;ACL[c]=st;if(GM[c]===gs){found=c;break}if(++it>cap)break;
  const hc=AF[c]-AG[c];if(hc<bh){bh=hc;best=c}const cx=c%PGW,cy=(c/PGW)|0,gc=AG[c];
  for(let oy=-1;oy<=1;oy++){const ny=cy+oy;if(ny<0||ny>=PGH)continue;for(let ox=-1;ox<=1;ox++){if(!ox&&!oy)continue;const nx=cx+ox;if(nx<0||nx>=PGW)continue;const ni=ny*PGW+nx;
   if(!pass(ni)||ACL[ni]===st||(GQ[ni]<bw&&!(SQ&&(SQ[ni-1]|SQ[ni+1]|SQ[ni-PGW]|SQ[ni+PGW]))))continue;if(ox&&oy&&(!pass(cy*PGW+nx)||!pass(ny*PGW+cx)))continue;
   let w=(ox&&oy?1.414:1)*(1+C[ni]*.1);if(big){if(N[ni]||CL[ni]<big)w+=40;else if(C[ni]>=3)w+=3}if(B[ni])w+=K[ni];
   const g=gc+w;if(AS[ni]===st&&g>=AG[ni])continue;AS[ni]=st;AG[ni]=g;AF[ni]=g+H(ni);AC[ni]=c;
   if(hn>=HM)continue;const fk=AF[ni];let k=hn++;while(k>0){const p=(k-1)>>1;if(HK[p]<=fk)break;AH[k]=AH[p];HK[k]=HK[p];k=p}AH[k]=ni;HK[k]=fk}}}
 NV.st.a++;NV.st.n+=it;NV.bud-=it+20;return found>=0?found:-(best+1)}
// mark the goal cells for a target at x,y: its cell, or (when blocked) the free cells around it (first ring found)
function navGoals(x,y,m){const gs=++NV.gs,GM=NV.gm,B=NV.nb[m],c=navCell(x,y),L=NV.gl;L.length=0;if(!B[c]){GM[c]=gs;L.push(c);return 1}
 const cx=c%PGW,cy=(c/PGW)|0;
 for(let r=1;r<=6&&!L.length;r++)for(let oy=-r;oy<=r;oy++){const ny=cy+oy;if(ny<0||ny>=PGH)continue;const step=(oy===-r||oy===r)?1:2*r;for(let ox=-r;ox<=r;ox+=step){const nx=cx+ox;if(nx<0||nx>=PGW)continue;const ni=ny*PGW+nx;if(!B[ni]){GM[ni]=gs;L.push(ni)}}}
 if(!L.length){GM[c]=gs;L.push(c)}return L.length}
// ---- flow fields (Dijkstra from a goal, shared by group orders) ----
function navFieldKey(x,y,m,br){return navCell(x,y)*8+m*2+(br?1:0)}
function navFieldFind(key){for(let k=0;k<NV.flds.length;k++){const f=NV.flds[k];if(f.key===key){if(f.ver===NV.ver){f.t=G?G.t:0;return f}NV.flds.splice(k,1);return null}}return null}
function navField(x,y,m,br){navEnsure();const key=navFieldKey(x,y,m,br),old=navFieldFind(key);if(old)return old;
 let f=null;if(NV.flds.length>=NAVFLD){let o=0;for(let k=1;k<NV.flds.length;k++)if(NV.flds[k].t<NV.flds[o].t)o=k;f=NV.flds.splice(o,1)[0];if(f.d.length!==PN)f=null}
 if(!f)f={d:new Float32Array(PN)};f.key=key;f.m=m;f.br=br?1:0;f.x=x;f.y=y;f.ver=NV.ver;f.t=G?G.t:0;
 const D=f.d,B=NV.nb[m],C=NV.nc[m],R=br?NV.br[m]:null,K=NV.bk,HP=NV.hp;D.fill(1e9);
 navGoals(x,y,m);const GM=NV.gm,gs=NV.gs;let hn=0;
 const pass=i=>!B[i]||(R!==null&&R[i]===1);
 const HK=NV.hk,push=(i,g)=>{if(hn>=HP.length)return;let k=hn++;while(k>0){const p=(k-1)>>1;if(HK[p]<=g)break;HP[k]=HP[p];HK[k]=HK[p];k=p}HP[k]=i;HK[k]=g};
 for(const i of NV.gl){D[i]=0;push(i,0)}
 let it=0;
 while(hn>0){const c=HP[0],ck=HK[0];hn--;if(hn>0){const lc=HP[hn],lk=HK[hn];let k=0;for(;;){const l=k*2+1,r=l+1;let q=-1,qk=lk;if(l<hn&&HK[l]<qk){q=l;qk=HK[l]}if(r<hn&&HK[r]<qk)q=r;if(q<0)break;HP[k]=HP[q];HK[k]=HK[q];k=q}HP[k]=lc;HK[k]=lk}
  if(ck>D[c])continue;it++;const cx=c%PGW,cy=(c/PGW)|0,dc=D[c],ec=1+C[c]*.1,eb=B[c]?K[c]:0;if(B[c]&&!(R&&R[c]))continue;
  for(let oy=-1;oy<=1;oy++){const ny=cy+oy;if(ny<0||ny>=PGH)continue;for(let ox=-1;ox<=1;ox++){if(!ox&&!oy)continue;const nx=cx+ox;if(nx<0||nx>=PGW)continue;const ni=ny*PGW+nx;
   if(!pass(ni))continue;if(ox&&oy&&(!pass(cy*PGW+nx)||!pass(ny*PGW+cx)))continue;
   const g=dc+(ox&&oy?1.414:1)*ec+eb;if(g<D[ni]){D[ni]=g;push(ni,g)}}}}
 NV.flds.push(f);NV.st.f++;NV.bud-=it+PN/8;return f}
// the downhill cell chain from cell c on field f (raw cells into NV.cg); stops before a breachable cell (returns it) or at the goal
function navTrace(f,c){const D=f.d,B=NV.nb[f.m],C=NV.nc[f.m],K=NV.bk,R=f.br?NV.br[f.m]:null,out=NV.cg;out.length=0;NV.st.tr++;
 const pass=i=>!B[i]||(R!==null&&R[i]===1);let brk=-1,n=0;
 while(D[c]>0&&n++<PN){const cx=c%PGW,cy=(c/PGW)|0;let best=-1,bv=D[c]+1e-3;
  // the next cell is the one the field was built through: its distance plus the cost of stepping (and breaking) into it
  for(let oy=-1;oy<=1;oy++){const ny=cy+oy;if(ny<0||ny>=PGH)continue;for(let ox=-1;ox<=1;ox++){if(!ox&&!oy)continue;const nx=cx+ox;if(nx<0||nx>=PGW)continue;const ni=ny*PGW+nx;
   if(!pass(ni)||D[ni]>=D[c])continue;if(ox&&oy&&(!pass(cy*PGW+nx)||!pass(ny*PGW+cx)))continue;const v=D[ni]+(ox&&oy?1.414:1)*(1+C[ni]*.1)+(B[ni]?K[ni]:0);if(v<bv){bv=v;best=ni}}}
  if(best<0)break;if(B[best]){brk=best;break}out.push(best);c=best}
 return brk}
// ---- turning raw cells into a smooth waypoint list ----
// cells: raw cell indices (from the start onward, the start cell excluded); returns [x,y,...] with LOS string pulling
function navSmooth(sx,sy,cells,n,m,rad,ex,ey,er){const pts=[];
 const X=k=>k<n?(cells[k]%PGW)*PG+PG/2:ex,Y=k=>k<n?((cells[k]/PGW)|0)*PG+PG/2:ey,last=ex===undefined?n-1:n;
 if(last<0)return pts;let ax=sx,ay=sy,i=0;
 while(i<=last){
  // past the first NAVSM cells keep only the corners: goTo's look-ahead pulls those straight on the way (cheap plans)
  if(i>NAVSM){let px=ax,py=ay;for(let k=i;k<=last;k++){const x=X(k),y=Y(k);if(k===last){pts.push(x,y);break}const nx=X(k+1),ny=Y(k+1);
    if(Math.sign(x-px)!==Math.sign(nx-x)||Math.sign(y-py)!==Math.sign(ny-y))pts.push(x,y);px=x;py=y}break}
  let j=i;while(j<last&&j-i<NAVSM&&navLOS(ax,ay,X(j+1),Y(j+1),m,j+1===last&&ex!==undefined?er:4,rad))j++;
  // a far jump may hide a skipped corner: the greedy scan only extends while every step stays visible
  pts.push(X(j),Y(j));ax=X(j);ay=Y(j);i=j+1}
 return pts}
// remaining length of a waypoint list from index pi
function navLen(P,pi){let s=0;for(let k=pi;k+3<P.length;k+=2)s+=Math.sqrt(dd(P[k],P[k+1],P[k+2],P[k+3]));return s}
// ---- planning for one unit: sets e.path/e.pi, e.pend (1: the path ends short of the goal, 2: no way closer),
// e.brk (an enemy structure in the way to break). br: may break through enemy structures; fk: a shared field key ----
function navPlan(e,tx,ty,br,fk,ox,oy){navEnsure();navComps();const m=navMode(e),big=e.r>=5,rad=e.r,B=NV.nb[m];
 e.path=null;e.pi=0;e.pend=0;e.brk=null;e.sq=0;e.pv=NV.ver;
 const sx=ox===undefined?e.x:ox,sy=ox===undefined?e.y:oy,tc=navCell(tx,ty),er=B[tc]?16:4;
 let s=navCell(sx,sy);
 // standing inside a blocked cell: step out to the nearest free cell first, plan from there
 if(B[s]&&ox===undefined){const f=navOut(sx,sy,m);if(f>=0){const fx=(f%PGW)*PG+PG/2,fy=((f/PGW)|0)*PG+PG/2;navPlan(e,tx,ty,br,fk,fx,fy);
  e.path=[fx,fy].concat(e.path||(e.pend?[]:[tx,ty]));if(e.pend===2)e.pend=1;return}}
 if(navLOS(sx,sy,tx,ty,m,er,rad))return;
 if(B[s]){const f=navFree(s,m,3,0);if(f>=0)s=f}
 if(br&&!NMBR[m])br=0;
 // follow a shared group field when this unit is in its region; leave it where the own slot is in sight
 const fld=fk&&!big?navFieldFind(fk):null;
 if(fld&&fld.d[s]<1e8){const D=fld.d,bk=navTrace(fld,s),cells=NV.cg;
  if(bk>=0){const b=NV.ent[bk];if(b&&!b.dead&&b.t!==e.t){e.brk=b;e.pend=1;e.path=navSmooth(sx,sy,cells,cells.length,m,rad);if(!e.path.length)e.path=null;return}}
  else{const ds=D[tc]<1e8?D[tc]+1.5:2;
   for(let k=0;k<cells.length;k++){const c=cells[k];if(D[c]>ds)continue;if(navLOS((c%PGW)*PG+PG/2,((c/PGW)|0)*PG+PG/2,tx,ty,m,er,rad)){e.path=navSmooth(sx,sy,cells,k+1,m,rad,tx,ty,er);return}}}}
 const C=NV.comp[m],CB=m<2?NV.compB[m]:C;navGoals(tx,ty,m);const GL=NV.gl,tcx=tc%PGW,tcy=(tc/PGW)|0;
 let reach=false,breach=false;for(const g of GL){if(C[g]&&C[g]===C[s])reach=true;else if(br&&CB[g]&&CB[g]===CB[s])breach=true}
 let end=-1,partial=0,sq=0;const bg=big?e.r-.5:0;
 // boxed into a small pocket by own buildings (placed around the unit): squeeze out through them
 if(!reach&&!breach&&m<2&&C.sz&&(C.sz[C[s]]|0)<NAVPOCKET){const own=m===0?NF_B0:NF_B1,M=NMB[m]&~own,S=NV.sq,FS=NV.fs,FB=NV.fb;
  for(let i=0;i<PN;i++)S[i]=B[i]&&(FB[i]&own)&&!((FS[i]|FB[i])&M)?1:0;
  end=navAStar(s,tcx,tcy,m,2,bg,PN*1.5);if(end>=0){sq=1;e.sq=1}else end=-1}
 if(reach||breach){end=navAStar(s,tcx,tcy,m,br?1:0,bg,PN*1.5);if(end<0){end=-end-1;partial=1}}
 // a big unit shut in by tight gaps between its own buildings (a packed base): squeeze through them
 if(partial&&reach&&bg&&m<2){const own=m===0?NF_B0:NF_B1,M=NMB[m]&~own,S=NV.sq,FS=NV.fs,FB=NV.fb;
  for(let i=0;i<PN;i++)S[i]=B[i]&&(FB[i]&own)&&!((FS[i]|FB[i])&M)?1:0;
  const e2=navAStar(s,tcx,tcy,m,2,bg,PN*1.5);if(e2>=0){end=e2;partial=0;sq=1;e.sq=1}}
 if(end<0||(partial&&!reach)){
  // unreachable: walk to the nearest cell of the own region
  const g=navFree(tc,m,40,C[s]);if(g<0||g===s){e.pend=2;return}
  const gs2=++NV.gs;NV.gm[g]=gs2;end=navAStar(s,g%PGW,(g/PGW)|0,m,0,bg,PN*1.5);partial=1;if(end<0)end=-end-1}
 const raw=NV.cg;raw.length=0;let c=end;while(c!==-1&&c!==s){raw.push(c);c=AC[c]}raw.reverse();
 if(!raw.length){if(partial)e.pend=2;return}
 // breach: stop in front of the first enemy structure on the way and break it
 for(let k=0;k<raw.length;k++){const q=raw[k];if(!B[q])continue;const b=NV.ent[q];if(b&&b.dead)continue;// just destroyed: open next rebuild
  if(!b){raw.length=k;partial=1;break}
  if(b.t!==e.t){e.brk=b;e.pend=1;e.path=k?navSmooth(sx,sy,raw,k,m,rad):null;return}if(sq)continue;raw.length=k;partial=1;break}
 if(partial){e.pend=1;e.path=navSmooth(sx,sy,raw,raw.length,m,rad);if(!e.path.length){e.path=null;e.pend=2}return}
 e.path=navSmooth(sx,sy,raw,raw.length,m,rad,tx,ty,er)}
// a unit of a group order that has no plan yet (budget spent this tick): one downhill step on the group field, so a
// big order starts moving at once while the plans spread over the next ticks
function navFieldStep(e,tx,ty){if(!e.fk||tx!==e.fkx||ty!==e.fky)return null;const f=navFieldFind(e.fk);if(!f)return null;
 const D=f.d,B=NV.nb[f.m],c=navCell(e.x,e.y);if(B[c]||D[c]>=1e8||D[c]<=0)return null;const cx=c%PGW,cy=(c/PGW)|0;let best=-1,bv=D[c];
 for(let oy=-1;oy<=1;oy++){const ny=cy+oy;if(ny<0||ny>=PGH)continue;for(let ox=-1;ox<=1;ox++){const nx=cx+ox;if((!ox&&!oy)||nx<0||nx>=PGW)continue;const ni=ny*PGW+nx;
  if(B[ni]||(ox&&oy&&(B[cy*PGW+nx]||B[ny*PGW+cx])))continue;if(D[ni]<bv){bv=D[ni];best=ni}}}
 return best<0?null:[(best%PGW)*PG+PG/2,((best/PGW)|0)*PG+PG/2]}
// ---- per-tick budget ----
function navTick(){if(!G)return;if(NV.ft!==G.t){NV.ft=G.t;NV.bud=Math.min(NAVB,NV.bud+NAVB);if(NV.bud<0)NV.st.over++}}
// ---- group orders: formation slots ----
// Every ground unit gets a reachable cell near x,y: cells are taken in walking-distance order from the goal (so a cell
// behind a fence is never picked), units keep their place in the group (left stays left), big units get room around
// them. Fliers use the old ring layout. Sets e.tx,e.ty (the caller sets gx/gy). Returns the field key info per team.
const NOX=[1,-1,0,0,1,1,-1,-1],NOY=[0,0,1,-1,1,-1,1,-1];
function navSlots(list,x,y){navEnsure();navComps();const out=new Array(list.length);let fi=0;
 const fly=[],gnd=[[],[],[]];for(let i=0;i<list.length;i++){const e=list[i];if(e.d.fly)fly.push(i);else gnd[navMode(e)].push(i)}
 for(const i of fly){out[i]=[clamp(x+(FORM[fi*2]||0),4,WW-4),clY(y+(FORM[fi*2+1]||0),4)];fi++}
 for(let m=0;m<3;m++){const idx=gnd[m];if(!idx.length)continue;const B=NV.nb[m],N=NV.nn[m];
  // goal cell: the target cell, or the nearest walkable cell to it
  let gc=navCell(x,y);if(B[gc]){const f=navFree(gc,m,8,0);if(f>=0)gc=f}
  if(B[gc]){for(const i of idx)out[i]=[x,y];continue}
  let big=0;for(const i of idx)if(list[i].r>=5)big++;
  const want=Math.ceil(idx.length*1.6+big*6)+3,cells=[],Q=NV.q,seen=++NV.gs,GM=NV.gm;let h=0,t=0;Q[t++]=gc;GM[gc]=seen;
  while(h<t&&cells.length<want){const c=Q[h++];cells.push(c);const cx=c%PGW,cy=(c/PGW)|0;
   for(let k=0;k<8;k++){const ox=NOX[k],oy=NOY[k],nx=cx+ox,ny=cy+oy;if(nx<0||ny<0||nx>=PGW||ny>=PGH)continue;const ni=ny*PGW+nx;
    if(B[ni]||GM[ni]===seen)continue;if(ox&&oy&&(B[cy*PGW+nx]||B[ny*PGW+cx]))continue;GM[ni]=seen;Q[t++]=ni}}
  // keep the group's shape: each unit's offset from the group centre, squeezed into the slot area
  let mx=0,my=0;for(const i of idx){mx+=list[i].x;my+=list[i].y}mx/=idx.length;my/=idx.length;let sp=0;for(const i of idx)sp=Math.max(sp,Math.sqrt(dd(list[i].x,list[i].y,mx,my)));
  const gx=(gc%PGW)*PG+PG/2,gy=((gc/PGW)|0)*PG+PG/2,area=Math.sqrt(cells.length/Math.PI)*PG*.8,k=sp>area?area/sp:1;
  const ord=idx.slice().sort((a,b)=>dd(list[a].x,list[a].y,mx,my)-dd(list[b].x,list[b].y,mx,my)),used=NV.tmp;for(const c of cells)used[c]=0;
  for(const i of ord){const e=list[i],wx=gx+(e.x-mx)*k,wy=gy+(e.y-my)*k;let best=-1,bs=1e18;
   for(let j=0;j<cells.length;j++){const c=cells[j];if(used[c])continue;if(e.r>=5&&(N[c]||NV.cl[m===1?1:0][c]<e.r||NV.gq[m][c]<e.r*2))continue;const px=(c%PGW)*PG+PG/2,py=((c/PGW)|0)*PG+PG/2,s=dd(px,py,wx,wy)+j*6;if(s<bs){bs=s;best=c}}
   if(best<0){out[i]=[x,y];continue}
   used[best]=1;if(e.r>=5){const bx=best%PGW,by=(best/PGW)|0;for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){const nx=bx+ox,ny=by+oy;if(nx>=0&&ny>=0&&nx<PGW&&ny<PGH)used[ny*PGW+nx]=1}}
   // a little jitter inside the cell so groups do not look like a grid
   const j1=((e.id*37)%7-3)*.5,j2=((e.id*53)%7-3)*.4;
   out[i]=[clamp((best%PGW)*PG+PG/2+j1,4,WW-4),clY(((best/PGW)|0)*PG+PG/2+j2,4)]}}
 return out}
// a group order id: arrival bookkeeping ("the group has mostly arrived")
function navGroup(list,x,y,mode){const id=NV.gid++;let n=0;for(const e of list)if(!e.d.fly)n++;
 NV.grp.set(id,{n:n,a:0,x:x,y:y,r:12+Math.sqrt(n)*7,t:G?G.t:0,m:mode});if(NV.grp.size>64){for(const[k,g]of NV.grp)if(G&&G.t-g.t>90)NV.grp.delete(k)}return id}
// called once when a unit reaches its slot
function navArrived(e){if(!e.grp||e.garr)return;e.garr=1;const g=NV.grp.get(e.grp);if(g)g.a++}
// the unit is close to its group's goal and most of the group is there: count as arrived
function navGroupDone(e){if(!e.grp)return false;const g=NV.grp.get(e.grp);if(!g||!g.n)return false;return g.a>=g.n*.6&&dd(e.x,e.y,g.x,g.y)<g.r*g.r}
// transient nav fields are not saved
function navSaveSkip(){try{if(typeof ESKIP==='object')Object.assign(ESKIP,{pend:1,brk:1,otg:1,eng:1,eT:1,fk:1,fkx:1,fky:1,pv:1,pvd:1,fld:1,grp:1,garr:1,stF:1,prem:1,sd:1,gu:1,gh:1,sq:1,ggx:1,ggy:1})}catch(err){}}
