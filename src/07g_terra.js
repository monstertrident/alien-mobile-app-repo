// ===================== 07g_terra: TERRAIN (owned by the terra agent) =====================
// Rocks, trees and plants: VERTX demolition, brood overgrowth, regrowth. API notes: scratchpad v4/api_terra.md.
//
// OBSTACLES. MAP.obj holds every terrain obstacle of the map (index o.i never changes); MAP.rocks holds the ones that
// stand right now (the list every placement, physics and steering check reads). An obstacle is
//   {x,y,r, k:'rock'|'spire'|'tree'|'plant', v:variant seed, i, ky:draw sort key, g:ridge id (rocks),
//    off:1 removed (rubble, maybe a sapling), ovg:1 HIVE BLISTER (walkable for the brood, bs skitters inside), wm:1 rubble of a blister,
//    rg:-2 does not regrow | -1 waiting to sprout (rgT s left) | 0..1 sapling growth, ch:1 changed (listed in G.ter.o),
//    sv:[s0,s1] the state each team last saw (fog memory)}.
// Rocks and ice spires never regrow; trees and plants do (slower near VERTX: not at all with a VERTX unit or building
// within TERC.rgVx px; faster on creep). Planet looks (TLOOK) set the ground palette, the rock colours, and how many trees,
// plants and spires a map gets (jungle many, ash/desert few, ice spires).
// GRID: BLK bit 1 = solid, bit 2 = hive blister (blkMask in 04_world.js: the brood and burrowed borers ignore bit 2).
// BLISTERS: an overgrown obstacle gets a brood building entity 'blister' (DEF.blister, d.ovl: no BLKS footprint, the brood
// is not pushed out of it, drawn with the terrain) so VERTX can shoot it; e.toi = the obstacle index. When it dies (shot,
// or demolished) the blister bursts: the obstacle becomes goo rubble and its stored skitters (paid with the overgrow cost)
// come out, as many as the brood has supply room for.
// After any change: terChanged(o) updates BLK, rebuildObs (G.blkDirty), navInvalidate (path agent, guarded), unit paths,
// the minimap and the fog memory.
// ORDERS (the same functions for the player buttons and the AIs): terOrder(units,target,kind) with kind 'ovg' (brood
// drones turn a rock/tree into a hive blister: costs biomass) or 'dem' (VERTX engineers blow up a rock, tree, blister, or burn a
// fungus node: costs credits). Costs are paid when the job is created; more workers work faster.
// SAVES: G.ter = {look, o:[changed obstacles], j:[jobs], fb:{node index:{m,l,t}} (burnt fungus), n:next job id, st:stats}.
// Workers carry e.tj (job id); drones e.st='terra', engineers e.ord='terra'.

// ---- numbers to tune ----
const TERC={
 ovg:[15,40],dem:[20,50],// cost small..big (biomass for overgrow, credits for demolishing a rock, spire or tree)
 burnPay:20,burnMax:40,plantPay:5,// VERTX earnings (free to do): 1 credit per burnPay biomass burnt (at most burnMax), a cleared plant; a blister pays its bounty
 ovgT:[4,10],demT:[3,7],burnT:3,// work seconds for one worker, small..big; n workers work n^.75 times as fast (max 5 count)
 fuse:2.6,burnFuse:1.6,// seconds the charges blink before the blast
 blastDmg:18,blastR:10,// damage to anything standing within r+blastR of a blast (both sides; buildings take half)
 rgWait:{tree:75,plant:40},rgGrow:{tree:120,plant:60},rgCreep:2.5,rgVx:40,// tree/plant regrowth (s), creep speed-up, VERTX block radius
 fRg:.12,fCreep:2,fVx:18,// fungus regrowth per s, x on creep, no regrowth with VERTX within fVx px
 burnScorch:30,burnBack:[150,420],// a burnt node: no growth for burnScorch s, then the burnt amount grows back over s (on creep, off creep)
 bsk:12,bn:[2,3],bnR:7,bhp:[180,320]};// blister: biomass per stored skitter (added to the overgrow cost), skitters inside (r<bnR, else), hit points small..big

// ---- planet looks ----
// g ground ramp (dark..light), sp sprinkles, cr crater rims, rk rock ramp (dark..spec), ro rock outline, re rock edge pair,
// rt rock top dot, rx rock extra, n counts (keep: share of free rocks kept; tree/plant/spire: per standard rock count),
// tree/plant painters, nm names, mn minimap colours
const TLOOK={
 rock:{g:['#160b1b','#1c0f23','#22132b','#291833','#301d3b','#382244'],sp:['#3a2646','#120914'],cr:['#3e2a4b','#110812','#140a18'],
  rk:['#2e2238','#463452','#62507a','#7e6a96','#a08cba'],ro:'#0e0712',re:['#3a2a48','#1a1020'],rt:'#9a88b2',rx:'',
  n:{keep:1,tree:.09,plant:.11,spire:0},tree:'stalk',plant:'puff',nm:{tree:'SPORE STALK',plant:'PUFFBALLS'},mn:['#4c3d60','#8a3a7c']},
 jungle:{g:['#0d1513','#111b18','#15221d','#1a2a22','#203228','#283d30'],sp:['#25382e','#070d0b'],cr:['#2a3e33','#070c0a','#0b1210'],
  rk:['#1e2a24','#2e3e34','#435a4a','#5e7a66','#8aa892'],ro:'#060c09',re:['#2a3a30','#10180f'],rt:'#7a9a84',rx:'moss',
  n:{keep:.5,tree:.4,plant:.38,spire:0},tree:'canopy',plant:'fern',nm:{tree:'CANOPY TREE',plant:'FERN'},mn:['#3e5446','#2f8a44']},
 ice:{g:['#10141f','#151a28','#1b2132','#22293d','#2a3349','#353f57'],sp:['#323d55','#0a0d16'],cr:['#36425a','#090c15','#0d111c'],
  rk:['#2a3a58','#3e5478','#5f7ea4','#86a8cc','#c8e4f8'],ro:'#0a1020',re:['#3a4e6e','#141c30'],rt:'#b0d0ee',rx:'snow',
  n:{keep:.7,tree:.09,plant:.12,spire:.3},tree:'pine',plant:'frost',nm:{tree:'FROST PINE',plant:'FROST SHRUB'},mn:['#5a7298','#9ad0f0']},
 desert:{g:['#1a110e','#211612','#291c16','#31221a','#3a2920','#453126'],sp:['#46301f','#0f0907'],cr:['#4a3322','#0e0806','#140d0a'],
  rk:['#4a2c1c','#6a4028','#8c5a38','#b07a4e','#d8a878'],ro:'#140a04',re:['#5a3a24','#24140a'],rt:'#c8986a',rx:'strata',
  n:{keep:.88,tree:.11,plant:.15,spire:0},tree:'cactus',plant:'scrub',nm:{tree:'SPINE CACTUS',plant:'DRY SCRUB'},mn:['#7a5034','#5e7c30']},
 ash:{g:['#110e0f','#171314','#1d1819','#241e1e','#2c2424','#362b2a'],sp:['#3a2c2a','#0a0808'],cr:['#3c2e2c','#090707','#0f0c0c'],
  rk:['#1a1416','#2a2224','#3c3234','#544648','#7a6a68'],ro:'#060404',re:['#30282a','#100c0c'],rt:'#6a5a58',rx:'lava',
  n:{keep:.92,tree:.11,plant:.11,spire:0},tree:'char',plant:'ember',nm:{tree:'CHARRED TREE',plant:'EMBER SHRUB'},mn:['#4a3e40','#a8501a']},
 ocean:{g:['#0b1118','#0f171f','#131d27','#18242f','#1d2b38','#253543'],sp:['#22364a','#060b10'],cr:['#263a4c','#060a0f','#0a1018'],
  rk:['#1a3038','#28454e','#3a5e68','#527c86','#86b4bc'],ro:'#050c10',re:['#2a444c','#0c1a20'],rt:'#78a4ac',rx:'barn',
  n:{keep:.6,tree:.26,plant:.28,spire:0},tree:'coral',plant:'anemone',nm:{tree:'CORAL TREE',plant:'ANEMONE'},mn:['#3a5e68','#c04a5a']}};
const TERP={look:null};// the look of the next map (terPre); consumed by terGen
const TER={spr:new Map(),ord:[],vis:[],vp:0,vk:1e9,acc:0,bms:0,why:'',reg:0,info:null,beep:{},look:'rock',L:null,rgb:{}};

// ---- map generation ----
// terPre(o): remember the planet look for the map newG is about to make. o.look (newMatch option, quick play / tests) or a
// battle save's g.ter.look; a campaign battle uses its planet's look (CMP.next).
function terPre(o){if(o&&o.ter&&o.ter.look)TERP.look=o.ter.look;else if(o&&o.look)TERP.look=o.look}
function terPickLook(){let l=TERP.look;TERP.look=null;
 if(!l)try{const N=CMP.next,u=CMP.u;if(N&&u&&u.planets&&u.planets[N.pi])l=u.planets[N.pi].look}catch(e){}
 return TLOOK[l]?l:'rock'}
function terOkAt(m,x,y,r,gap){if(x<r+6||y<r+8||x>WW-r-6||y>WH-r-8)return false;if(dd(x,y,m.hx,m.hy)<(74+r)*(74+r))return false;
 for(const f of m.fields)if(dd(x,y,f.x,f.y)<(24+r)*(24+r))return false;for(const k in m.lz){const l=m.lz[k];if(dd(x,y,l.x,l.y)<(34+r)*(34+r))return false}
 for(const p of m.pools){const g=Math.max(p.rx,p.ry)+r+4;if(dd(x,y,p.x,p.y)<g*g)return false}
 for(const k of m.rocks){const g=r+k.r+gap;if(dd(x,y,k.x,k.y)<g*g)return false}return true}
// called at the end of genMap: thin the free rocks for the look, add groves of trees and plants (and ice spires)
function terGen(m){const look=terPickLook(),L=TLOOK[look],R=mulberry32((m.seed^0x7ee5a11)>>>0),ka=(WW/432)*(WH/672),N=Math.round(52*ka);m.look=look;
 if(L.n.keep<1)m.rocks=m.rocks.filter(k=>k.g||R()<L.n.keep);
 for(const k of m.rocks){k.k='rock';k.v=(R()*1e6)|0}
 const add=(k,r,x,y,gap)=>{if(!terOkAt(m,x,y,r,gap))return false;m.rocks.push({x:x,y:y,r:r,k:k,v:(R()*1e6)|0});return true};
 // groves: a centre, then 1-5 trees/plants around it
 const want={tree:Math.round(N*L.n.tree),plant:Math.round(N*L.n.plant),spire:Math.round(N*L.n.spire)},got={tree:0,plant:0,spire:0};
 for(let tries=0;tries<1400*ka&&(got.tree<want.tree||got.plant<want.plant||got.spire<want.spire);tries++){
  const gx=14+R()*(WW-28),gy=16+R()*(WH-32),n=1+((R()*R()*5)|0);
  for(let i=0;i<n;i++){const kind=got.spire<want.spire&&R()<.5?'spire':got.tree<want.tree&&(R()<.55||got.plant>=want.plant)?'tree':got.plant<want.plant?'plant':null;if(!kind)break;
   const r=kind==='tree'?6+R()*3:kind==='spire'?5+R()*3.5:3.5+R()*1.6,a=R()*TAU,d=i?10+R()*14:0;
   if(add(kind,r,gx+Math.cos(a)*d,gy+Math.sin(a)*d*.8,i?11:14))got[kind]++}}
 m.obj=m.rocks.slice();m.obj.forEach((o,i)=>{o.i=i;o.ky=o.y+o.r*.35;o.off=0;o.ovg=0;o.rg=-2})}

// ---- palettes ----
function terL(){return TLOOK[(MAP&&MAP.look)||'rock']||TLOOK.rock}
function terPal(){return terL()}
function terGP(){const k=(MAP&&MAP.look)||'rock';return TER.rgb['g'+k]||(TER.rgb['g'+k]=terL().g.map(hex2rgb))}
function terRGB(h){return TER.rgb[h]||(TER.rgb[h]=hex2rgb(h))}

// ---- path grid (BLK) ----
function terBlkMark(o){const r=o.r+3,b=o.ovg?2:1,x0=Math.max(0,((o.x-r)/PG)|0),x1=Math.min(PGW-1,((o.x+r)/PG)|0),y0=Math.max(0,((o.y-r)/PG)|0),y1=Math.min(PGH-1,((o.y+r)/PG)|0);
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){const px=cx*PG+PG/2,py=cy*PG+PG/2;if(dd(px,py,o.x,o.y)<r*r)BLK[cy*PGW+cx]|=b}}
function terBlkAll(){BLK.fill(0);for(const o of MAP.rocks)terBlkMark(o)}
// re-mark the cells of a world rectangle (an obstacle changed there)
function terBlkArea(x0,y0,x1,y1){const cx0=Math.max(0,(x0/PG)|0),cx1=Math.min(PGW-1,(x1/PG)|0),cy0=Math.max(0,(y0/PG)|0),cy1=Math.min(PGH-1,(y1/PG)|0);
 for(let cy=cy0;cy<=cy1;cy++)for(let cx=cx0;cx<=cx1;cx++)BLK[cy*PGW+cx]=0;
 for(const o of MAP.rocks){const r=o.r+3;if(o.x+r<x0||o.x-r>x1||o.y+r<y0||o.y-r>y1)continue;terBlkMark(o)}}

// ---- state ----
// a fresh match: called by renderTerrain (newG); a loaded battle replaces G.ter and calls terLoad
// the blister entity (a brood building without a sprite of its own: the terrain draws it)
DEF.blister={t:0,nm:'HIVE BLISTER',bld:1,ovl:1,hp:200,ar:1,r:6,cost:0,spr:'blister'};HBOUNTY.blister=25;
function terReset(){TER.spr.clear();TER.sb=0;TER.look=MAP.look||'rock';TER.L=terL();TER.acc=0;TER.info=null;TER.beep={};TER.vis.length=0;TER.fires=[];TER.cp={};TER.wi=0;TER.wq=0;TER.bl=new Map();TER.splits=[];
 TER.ord=MAP.obj.slice().sort((a,b)=>a.ky-b.ky);if(G)G.ter={look:TER.look,o:[],j:[],fb:{},n:1,st:{dem:0,ovg:0,burn:0,rg:0}};terReg()}
// after a battle save is restored (08_save deserialize): put the saved obstacle states back on the map
function terLoad(){const T=G.ter;if(!T||!Array.isArray(T.o)){terReset();return}
 const list=[];for(const s of T.o){const o=s&&MAP.obj[s.i];if(!o)continue;o.off=s.off|0;o.ovg=s.ovg|0;o.wm=s.wm|0;o.rg=typeof s.rg==='number'?s.rg:-2;o.rgT=+s.rgT||0;o.bs=s.bs|0;
  o.sv=Array.isArray(s.sv)?[s.sv[0]|0,s.sv[1]|0]:[0,0];o.ch=1;list.push(o)}
 T.o=list;if(!Array.isArray(T.j))T.j=[];if(!T.fb||typeof T.fb!=='object')T.fb={};T.n=Math.max(T.n|0,1);if(!T.st)T.st={dem:0,ovg:0,burn:0,rg:0};
 for(const j of T.j)j.wn=0;
 MAP.rocks=MAP.obj.filter(o=>!o.off);terBlkAll();miniCv=null;TER.bl=new Map();TER.splits=[];
 for(const e of ENTS)if(!e.dead&&e.type==='blister'&&MAP.obj[e.toi])TER.bl.set(e.toi,e);
 for(const o of list)if(o.ovg&&!o.off&&!TER.bl.has(o.i))terBlisterEnt(o)}
// state code: 0 standing, 1 hive blister, 2 rubble, 3-5 sapling (small, young, almost grown)
function terCode(o){return o.off?(o.rg>=0?3+Math.min(2,(o.rg*3)|0):2):o.ovg?1:0}
// what the team on screen sees of o (its fog memory while the spot is out of sight)
function terShow(o,vt){if(!o.ch||vt<0)return terCode(o);return fogSees(vt,o.x,o.y)?terCode(o):o.sv[vt]}
// what team t knows of obstacle o (AI helper: the same fog rules as the screen)
function terKnown(t,o){return o.ch?o.sv[t?1:0]:0}
function terFlora(o){return o.k==='tree'||o.k==='plant'}
function terName(o){const L=terL();if(o.ovg)return'HIVE BLISTER';if(o.off)return o.rg>=0?'SAPLING':'RUBBLE';
 return o.k==='rock'?'ROCK':o.k==='spire'?'ICE SPIRE':L.nm[o.k]}

// ---- sprites: obstacles are painted per pixel into small canvases at detail q (1, or 3 for the HD zoom) ----
// A raster spans world units [x0,x1]x[y0,y1] around the obstacle centre; m marks body (1), outline (2), ground (3) pixels.
function tRas(x0,y0,x1,y1,q){const w=Math.max(1,Math.ceil((x1-x0)*q)),h=Math.max(1,Math.ceil((y1-y0)*q));return{x0:x0,y0:y0,q:q,w:w,h:h,d:new Uint8ClampedArray(w*h*4),m:new Uint8Array(w*h)}}
// fn(px,py,wx,wy) for every raster pixel whose centre lies in the world rectangle
function tEach(S,ax,ay,bx,by,fn){const q=S.q,p0=Math.max(0,Math.floor((ax-S.x0)*q)),p1=Math.min(S.w-1,Math.ceil((bx-S.x0)*q)),r0=Math.max(0,Math.floor((ay-S.y0)*q)),r1=Math.min(S.h-1,Math.ceil((by-S.y0)*q));
 for(let py=r0;py<=r1;py++){const wy=S.y0+(py+.5)/q;for(let px=p0;px<=p1;px++)fn(px,py,S.x0+(px+.5)/q,wy)}}
function tSet(S,px,py,c,m,a){const j=py*S.w+px,k=j*4;S.d[k]=c[0];S.d[k+1]=c[1];S.d[k+2]=c[2];S.d[k+3]=a===undefined?255:a;S.m[j]=m===undefined?1:m}
function tRamp(a){return a.map(terRGB)}
// shaded ellipse (light from the upper left); o: nz edge noise, sd seed, cut (no pixels below this y), ol outline colour, lit bias
function tBlob(S,cx,cy,rx,ry,ramp,o){o=o||{};const q=S.q,nz=o.nz===undefined?.22:o.nz,sd=o.sd|0,cut=o.cut===undefined?1e9:o.cut,n=ramp.length,lit=o.lit||0;
 tEach(S,cx-rx,cy-ry,cx+rx,Math.min(cy+ry,cut),(px,py,wx,wy)=>{if(wy>cut)return;const nx=(wx-cx)/rx,ny=(wy-cy)/ry;
  const d=nx*nx+ny*ny+(hsh(Math.floor(wx*1.5)+sd,Math.floor(wy*1.5)+sd*3)-.5)*nz+(q>1?(hsh(px+sd*7,py+sd)-.5)*.05:0);if(d>1)return;
  let s=-nx*.5-ny*.75+(1-d)*.25+lit+(hsh(px*3+sd,py*7)-.5)*(q>1?.16:.1);
  // leafy clumps (q > 1): round bumps on a jittered grid, each lit on its upper left, dark gaps between them
  if(q>1&&o.lf){const cs=o.lf,gy=wy/cs,iy=Math.floor(gy),ox=hsh(iy+sd,7)*.5,gx=wx/cs+ox,ix=Math.floor(gx),fx=gx-ix-.5,fy=gy-iy-.5,b=fx*fx+fy*fy;
   s+=b<.2?(-fx*.7-fy*.9)*.9+.05:-.32;if(d>.8&&b>.2)return}
  tSet(S,px,py,ramp[clamp(Math.floor((s+.75)/1.6*n),0,n-1)])})}
// tapered segment with round ends (trunks, branches, fronds), lit on its left
function tSeg(S,x0,y0,x1,y1,w0,w1,ramp,sd){const dx=x1-x0,dy=y1-y0,L2=dx*dx+dy*dy||1e-4,L=Math.sqrt(L2),mw=Math.max(w0,w1)/2+.6,n=ramp.length;sd=sd|0;
 tEach(S,Math.min(x0,x1)-mw,Math.min(y0,y1)-mw,Math.max(x0,x1)+mw,Math.max(y0,y1)+mw,(px,py,wx,wy)=>{const t=clamp(((wx-x0)*dx+(wy-y0)*dy)/L2,0,1),
  lx=wx-x0-dx*t,ly=wy-y0-dy*t,hw=Math.max(.35,(w0+(w1-w0)*t)/2),dist=Math.sqrt(lx*lx+ly*ly);if(dist>hw)return;
  const side=(dx*ly-dy*lx)/L/hw,s=-side*(dy<=0?.8:-.8)+(hsh(px+sd,py*5)-.5)*.2;tSet(S,px,py,ramp[clamp(Math.floor((s+1)/2*n),0,n-1)])})}
// filled triangle a-b-c, shaded by s(wx,wy) -> -1..1
function tTri(S,ax,ay,bx,by,cx,cy,ramp,sh){const n=ramp.length,x0=Math.min(ax,bx,cx),x1=Math.max(ax,bx,cx),y0=Math.min(ay,by,cy),y1=Math.max(ay,by,cy),
 e=(x,y,px1,py1,px2,py2)=>(px2-px1)*(y-py1)-(py2-py1)*(x-px1),ar=e(cx,cy,ax,ay,bx,by);
 tEach(S,x0,y0,x1,y1,(px,py,wx,wy)=>{const w0=e(wx,wy,bx,by,cx,cy),w1=e(wx,wy,cx,cy,ax,ay),w2=e(wx,wy,ax,ay,bx,by);
  if(ar>0?(w0<0||w1<0||w2<0):(w0>0||w1>0||w2>0))return;tSet(S,px,py,ramp[clamp(Math.floor((sh(wx,wy,px,py)+1)/2*n),0,n-1)])})}
function tDot(S,wx,wy,c,sz){sz=sz||1;tEach(S,wx-sz/2+.01,wy-sz/2+.01,wx+sz/2-.01,wy+sz/2-.01,(px,py)=>tSet(S,px,py,c))}
// a dark rim around the body (1 raster pixel)
function tOutline(S,c){const w=S.w,h=S.h,M=S.m;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=y*w+x;if(M[j]===1||M[j]===2)continue;
 if((x>0&&M[j-1]===1)||(x<w-1&&M[j+1]===1)||(y>0&&M[j-w]===1)||(y<h-1&&M[j+w]===1))tSet(S,x,y,c,2)}}
function tCanvas(S){const c=mkCv(S.w,S.h),x=cx2d(c),img=x.createImageData(S.w,S.h);img.data.set(S.d);x.putImageData(img,0,0);c.lw=S.w/S.q;c.lh=S.h/S.q;c.ox=S.x0;c.oy=S.y0;return c}
// world extents of an obstacle sprite around its centre (sc: sapling scale)
function terExt(o,sc){const r=o.r*(sc||1);switch(o.k){case'tree':return[Math.floor(-1.8*r-2),Math.floor(-3.3*r-2),Math.ceil(1.8*r+2),Math.ceil(.9*r+2)];
 case'plant':return[Math.floor(-1.8*r-2),Math.floor(-2.6*r-2),Math.ceil(1.8*r+2),Math.ceil(.9*r+2)];case'spire':return[Math.floor(-1.4*r-2),Math.floor(-3*r-2),Math.ceil(1.4*r+2),Math.ceil(.8*r+2)];
 default:return[Math.floor(-r-2),Math.floor(-r-2),Math.ceil(r+3),Math.ceil(.6*r+2)]}}

// ROCK: the classic boulder (same pixels as the v3 terrain for the 'rock' look), tinted and dressed per look
function tpRock(S,o,L,R){if(S.q>1){tpRockHi(S,o,L,R);return}const r=o.r,q=S.q,rk=tRamp(L.rk),ol=terRGB(L.ro),e0=terRGB(L.re[0]),e1=terRGB(L.re[1]),ox=Math.round(o.x),oy=Math.round(o.y);
 tEach(S,-r,-r,r,r*.6,(px,py,wx,wy)=>{const ii=q>1?wx:Math.floor(wx),yy=q>1?wy:Math.floor(wy),nx=ii/r,ny=yy/(r*.8);
  const d=nx*nx+ny*ny+(hsh((ii|0)+ox,yy|0)-.5)*.25+(q>1?(hsh(px+ox*q,py)-.5)*.06:0);if(d>1)return;
  const s=-nx*.5-ny*.8+(q>1?(hsh(px*3,py*7+oy)-.5)*.18:0);let c=d>(q>1?.9:.82)?ol:s>.5?rk[3]:s>.1?rk[2]:s>-.4?rk[1]:rk[0];
  if(q>1&&d>.82&&d<=.9)c=s>0?e0:e1;if(q>1&&s>.75&&d<.5)c=rk[4];
  if(L.rx==='moss'&&d<.8&&s>.15&&hsh((wx*.8|0)+o.v,(wy*.8|0))>.45)c=terRGB(s>.45?'#5ab04a':'#2f7a32');
  else if(L.rx==='snow'&&d<.86&&ny<-.25+(hsh(wx|0,o.v)-.5)*.3)c=terRGB(s>.3?'#ffffff':'#d8ecfa');
  else if(L.rx==='strata'&&d<.82&&((Math.floor((wy+r)*1.1+Math.sin(wx*.7)*.6)&1)===0))c=s>.1?rk[2]:rk[1];
  else if(L.rx==='lava'&&d<.72&&Math.sin(wy*.7+wx*.2+o.v*3)>.1&&Math.abs(Math.sin(wx*.8+Math.sin(wy*1.1+o.v)*1.7+wy*.25))<.1)c=terRGB(d<.35?'#ffc23d':'#ff7a1a');
  else if(L.rx==='barn'&&d<.85&&ny>.05&&hsh(wx*2|0,wy*2|0)>.86)c=terRGB('#c8d8c0');
  tSet(S,px,py,c)});
 tDot(S,Math.floor(-r*.4)+.5,Math.floor(-r*.55)+.5,terRGB(L.rt),q>1?.8:1)}
// ROCK at q > 1: a dome cut by 4-6 flat faces (a chiselled boulder): each face lit by its own slope, bright creases where
// faces meet, speckles, cracks, a lit rim on the upper left, a dark selective outline below, contact shade at the ground;
// per look: moss and snow on the faces turned up, sandstone strata, glowing lava seams, barnacles near the ground
function tpRockHi(S,o,L,R){const r=o.r,q=S.q,rk=tRamp(L.rk),ol=terRGB(L.ro),K=4+((R()*3)|0),P=[],sd=o.v|0;
 for(let i=0;i<K;i++){const a=(i+R()*.7)/K*TAU,t=.5+R()*.7,h=.62+R()*.32;P.push([Math.cos(a)*t,Math.sin(a)*t*.9-.12,h])}
 const T=[rk[0],rk[1],rk[2],rk[3],rk[4],hpMix(rk[4],[255,250,236],.45)],ow=2.4/(q*r),lx=-.48,ly=-.66,lz=.58,
  moss=tRamp(['#123a20','#1f5e2e','#2f7a32','#5ab04a','#9ad872']),snow=tRamp(['#7a96b8','#b8d4ec','#e4f2fc','#ffffff']),lava=[terRGB('#ff7a1a'),terRGB('#ffc23d'),terRGB('#fff0a0')];
 tEach(S,-r,-r,r,r*.6,(px,py,wx,wy)=>{const nx=wx/r,ny=wy/(r*.8),d=nx*nx+ny*ny+(hsh(Math.floor(wx*1.1)+sd,Math.floor(wy*1.1)-sd)-.5)*.22;if(d>1)return;
  let z=Math.sqrt(Math.max(0,1-d))*1.12,f=-1,z2=9;for(let i=0;i<K;i++){const p=P[i],zz=p[2]-(p[0]*nx+p[1]*ny);if(zz<z){z2=z;z=zz;f=i}else if(zz<z2)z2=zz}
  let Nx,Ny,Nz;if(f<0){Nx=nx;Ny=ny;Nz=Math.sqrt(Math.max(.08,1-d))}else{Nx=P[f][0];Ny=P[f][1];Nz=1}
  const nl=Math.sqrt(Nx*Nx+Ny*Ny+Nz*Nz),sh=(Nx*lx+Ny*ly+Nz*lz)/nl,up=-Ny/nl,g=hsh(px*7+sd,py*3-sd),dth=ART_BAYER[(py&3)*4+(px&3)];
  let k=(sh+.3)*3.3+dth*.9+(g-.5)*.5;if(ny>.4)k-=(ny-.4)*3;// contact shade near the ground
  if(z2-z<.8/(q*r)&&f>=0)k+=sh>.1?1.3:-1;// creases: lit ridges, shaded grooves
  if(g>.955)k-=1.2;else if(g<.025)k+=1;// speckles
  let c=T[clamp(Math.floor(k),0,4)];if(k>=4.6&&up>.2&&d<.5)c=T[5];
  if(d>1-ow){if(nx+ny*.8>-.35){tSet(S,px,py,ol);return}c=T[Math.min(5,clamp(Math.floor(k),0,4)+1)]}// dark outline below, lit rim on the upper left
  else if(d>1-ow*2.2&&nx+ny*.8>.2)c=T[Math.max(0,clamp(Math.floor(k),0,4)-1)];
  const n2=hsh(Math.floor(wx*.9)+o.v,Math.floor(wy*.9));
  if(L.rx==='moss'&&up>.05&&n2>.38&&d<.9)c=moss[clamp(Math.floor(k*.9+(n2>.7?.6:0)),0,4)];
  else if(L.rx==='snow'&&(up>.28||ny<-.42)&&d<.94&&n2>.2)c=snow[clamp(Math.floor(k*.8)-(up<.4?1:0),0,3)];
  else if(L.rx==='strata'){const b=(wy+r)*1.25+Math.sin(wx*.55+sd)*.7,bi=Math.floor(b);if((bi&1)===0&&d<.92)c=T[clamp(Math.floor(k)-1,0,4)];if(b-bi<1/(q*.8)&&d<.92)c=T[clamp(Math.floor(k)+1,0,5)]}
  else if(L.rx==='lava'&&d<.72&&Math.sin(wy*.7+wx*.2+o.v*3)>.1){const v=Math.abs(Math.sin(wx*.8+Math.sin(wy*1.1+o.v)*1.7+wy*.25));if(v<.07)c=lava[d<.3?2:1];else if(v<.13)c=lava[0];else if(v<.2)c=hpMix(c,[255,90,20],.25)}
  else if(L.rx==='barn'&&d<.9&&ny>.1&&n2>.55){const b=hsh(Math.floor(wx*2.4),Math.floor(wy*2.4));if(b>.8)c=terRGB(b>.93?'#f4fff0':'#a8c0b0');else if(b>.74)c=terRGB('#2a3a3a')}
  tSet(S,px,py,c)});
 // cracks: a dark line with a lit lower lip, only on the body
 for(let i=0;i<1+(r>6?1:0)+(R()<.4?1:0);i++){let x=(R()-.5)*r*.9,y=(R()-.6)*r*.6,a=R()*TAU;const n=3+((R()*3)|0);
  for(let k=0;k<n;k++){const st=r*(.15+R()*.12),x2=x+Math.cos(a)*st,y2=y+Math.sin(a)*st*.8;
   tEach(S,Math.min(x,x2)-.2,Math.min(y,y2)-.2,Math.max(x,x2)+.2,Math.max(y,y2)+.2,(px,py,wx,wy)=>{const dx=x2-x,dy=y2-y,L2=dx*dx+dy*dy||1,t=clamp(((wx-x)*dx+(wy-y)*dy)/L2,0,1),ex=wx-x-dx*t,ey=wy-y-dy*t;
    if(ex*ex+ey*ey>(.55/q)*(.55/q)||S.m[py*S.w+px]!==1)return;tSet(S,px,py,rk[0]);if(py+1<S.h&&S.m[(py+1)*S.w+px]===1)tSet(S,px,py+1,rk[3])});x=x2;y=y2;a+=(R()-.5)*1.2}}
 // glints on the brightest face
 for(let i=0;i<2;i++){const gx=-r*(.25+R()*.3),gy=-r*(.35+R()*.25),px=Math.floor((gx-S.x0)*q),py=Math.floor((gy-S.y0)*q);if(px>=0&&py>=0&&px<S.w&&py<S.h&&S.m[py*S.w+px]===1)tSet(S,px,py,[255,252,240])}}
// ICE SPIRE (rock class): 2-4 crystal shards
function tpSpire(S,o,L,R){const r=o.r,ramp=tRamp(['#14243c','#24446a','#3a6a98','#5e9ac6','#9ad0ee','#e6f8ff']),n=2+((R()*3)|0),hi=terRGB('#ffffff');
 const sh=[];for(let i=0;i<n;i++){const bx=(i-(n-1)/2)*r*.62+(R()-.5)*r*.3,w=r*(.36+R()*.2)*(i===((n/2)|0)?1.2:1),h=r*(1.5+R()*1.2)*(i===((n/2)|0)?1.15:.85),tilt=(bx/r)*.45+(R()-.5)*.3;sh.push([bx,w,h,tilt])}
 sh.sort((a,b)=>a[2]-b[2]);
 for(const[bx,w,h,tilt]of sh){const ty=-h+r*.2,tx=bx+tilt*h,by=r*.3;
  tTri(S,bx-w,by,bx+w,by,tx,ty,ramp,(wx,wy,px,py)=>{const mid=bx+(tx-bx)*((by-wy)/(by-ty));return(wx<mid?.55:-.45)+(wy-ty)/(by-ty)*-.3+(hsh(px,py*3)-.5)*.15});
  tSeg(S,bx-w*.55,by-.4,tx-.2,ty+.6,.5,.3,[hi],0)}}
// TREES by look; sc < 1 draws a sapling of the same tree
function tpTree(S,o,L,R,sc){const r=o.r*(sc||1),k=L.tree;
 if(k==='stalk'){const st=tRamp(['#24162a','#3c2846','#58406a','#76608a']),cap=tRamp(['#3a1236','#5a1e52','#80306e','#a84c8c','#d07ab0']),lean=(R()-.5)*.5*r;
  if(o.v%3===0&&r>4){tSeg(S,r*.7,r*.3,r*.9+lean*.4,-r*.8,r*.4,r*.28,st,o.v);tBlob(S,r*.9+lean*.4,-r*.95,r*.62,r*.36,cap,{sd:o.v+5})}
  tSeg(S,0,r*.35,lean*.3,-r*1.45,r*.75,r*.48,st,o.v);tBlob(S,lean*.3,-r*1.62,r*1.22,r*.72,cap,{sd:o.v});
  tBlob(S,lean*.3,-r*1.32,r*.9,r*.2,tRamp(['#1e0a1e','#2e1030','#3e1640']),{nz:.1,sd:o.v+1});
  for(let i=0;i<5+(r>6?2:0);i++){const a=R()*Math.PI+Math.PI,d=R()*.85;tDot(S,lean*.3+Math.cos(a)*d*r*1.05,-r*1.62+Math.sin(a)*d*r*.6,terRGB(R()<.25?'#4fe3ff':'#ff8fd0'),S.q>1?.8:1)}}
 else if(k==='canopy'){const tr=tRamp(['#160f0a','#2e2014','#4a3420','#664a2e']),lf=tRamp(['#08241a','#0f3a26','#185632','#247a40','#3aa452','#6ad070']);
  tSeg(S,0,r*.4,0,-r*1.1,r*.62,r*.34,tr,o.v);tSeg(S,-r*.1,r*.3,-r*.6,r*.5,r*.3,r*.12,tr,o.v+1);tSeg(S,r*.1,r*.3,r*.6,r*.45,r*.3,r*.12,tr,o.v+2);
  const bl=[];for(let i=0;i<6;i++){const a=i/6*TAU+R()*.6;bl.push([Math.cos(a)*r*.72,-r*1.75+Math.sin(a)*r*.42,r*(.55+R()*.22)])}bl.push([0,-r*1.95,r*.7]);
  bl.sort((a,b)=>a[1]-b[1]);for(const b of bl)tBlob(S,b[0],b[1],b[2],b[2]*.85,lf,{sd:o.v+((b[0]*7)|0),lit:-.05,lf:.95});
  for(let i=0;i<3;i++)tDot(S,(R()-.5)*r*1.6,-r*(1.4+R()*.8),terRGB(R()<.5?'#4fe3ff':'#ff8fd0'),S.q>1?.8:1)}
 else if(k==='pine'){const tr=tRamp(['#141820','#262c38','#3a4252']),ice=tRamp(['#1a3a54','#2a5a7a','#4a86a8','#86c0dc','#d8f4ff']),snow=terRGB('#ffffff');
  tSeg(S,0,r*.35,0,-r*.5,r*.42,r*.3,tr,o.v);const hq=S.q>1;
  for(let t=0;t<3;t++){const by=-r*.2-t*r*.78,hw=r*(1.25-t*.3),ty=by-r*1.15;
   // hi: the tier above casts a dithered shadow band onto the tier below, then needle striations and drooping branch tips
   if(hq&&t)tEach(S,-hw,by-.1,hw,by+1.2,(px,py,wx,wy)=>{if(S.m[py*S.w+px]!==1||Math.abs(wx)>hw*.95-(wy-by)*.7)return;tSet(S,px,py,ice[HWB[(py&3)*4+(px&3)]>(wy-by)/1.2?0:1])});
   tTri(S,-hw,by,hw,by,0,ty,ice,(wx,wy,px,py)=>(wx<0?.45:-.4)+(wy-ty)/(by-ty)*-.25+(hsh(px*5,py)-.5)*.25+(hq&&((wy-ty)*.85+Math.abs(wx)*.55)%1<.26?-.32:0));
   if(hq){const nT=Math.max(3,Math.round(hw*1.5)),d=hw/nT*.95;for(let i=0;i<nT;i++){const x=-hw+(i+.5)*2*hw/nT;
    tTri(S,x-d,by-.25,x+d,by-.25,x+(x<0?-.3:.3),by+.5+((i*7+o.v)%3)*.18,ice,(wx)=>wx<0?.15:-.6)}}
   tSeg(S,-hw*.9,by-.3,-.2,ty+.5,.55,.3,[snow],0)}}
 else if(k==='cactus'){const gr=tRamp(['#1a2410','#2c3c18','#425a22','#5e7c30','#86a44a']),sp=terRGB('#e8deb0');
  tSeg(S,0,r*.35,0,-r*2,r*.82,r*.72,gr,o.v);const sd=o.v%2?1:-1;
  tSeg(S,sd*r*.3,-r*.9,sd*r*.95,-r*.9,r*.42,r*.42,gr,o.v+1);tSeg(S,sd*r*.95,-r*.85,sd*r*.95,-r*1.55,r*.42,r*.38,gr,o.v+2);
  if(o.v%3===0){tSeg(S,-sd*r*.3,-r*1.25,-sd*r*.8,-r*1.25,r*.36,r*.36,gr,o.v+3);tSeg(S,-sd*r*.8,-r*1.2,-sd*r*.8,-r*1.7,r*.36,r*.32,gr,o.v+4)}
  for(let i=0;i<14;i++){const y=-r*2+R()*r*2.2,x=(R()<.5?-1:1)*r*.43;tDot(S,x,y,sp,S.q>1?.6:1)}
  if(o.v%2===0){tBlob(S,0,-r*2.05,r*.32,r*.24,tRamp(['#a01e5a','#ff5fae','#ffb3dc']),{nz:.1})}}
 else if(k==='char'){const tr=tRamp(['#080606','#161212','#241c1c','#342a28']),em=[terRGB('#ff7a1a'),terRGB('#ffc23d')];
  tSeg(S,0,r*.4,r*.1,-r*1.7,r*.66,r*.28,tr,o.v);
  const br=[[.1,-1.2,-.9,-2.2],[.1,-1.4,.9,-2.4],[.05,-.8,-.8,-1.3],[.08,-1.0,.7,-1.5]];
  for(let i=0;i<br.length;i++){const b=br[i];if(i>=2&&R()<.4)continue;tSeg(S,b[0]*r,b[1]*r,b[2]*r+(R()-.5)*r*.3,b[3]*r,r*.24,r*.08,tr,o.v+i)}
  tEach(S,-r*.4,-r*1.6,r*.45,r*.3,(px,py,wx,wy)=>{if(S.m[py*S.w+px]!==1)return;if(Math.abs(Math.sin(wy*1.7+o.v)*r*.18-(wx-r*.05*(-wy/r)))<(S.q>1?.25:.5))tSet(S,px,py,em[hsh(px,py)>.6?1:0])})}
 else{const pal=o.v%2?['#0a2a30','#145058','#227a80','#40aab0','#90e0e0']:['#3a0c1a','#6a1a30','#a8304a','#e0606a','#ffa898'],cr=tRamp(pal),tip=terRGB(o.v%2?'#d0fff8':'#ffd8c8');
  const br=(x,y,a,len,w,dep)=>{const x2=x+Math.cos(a)*len,y2=y+Math.sin(a)*len;tSeg(S,x,y,x2,y2,w,w*.7,cr,o.v+dep);
   if(dep<3){br(x2,y2,a-.45-R()*.2,len*.72,w*.7,dep+1);br(x2,y2,a+.45+R()*.2,len*.72,w*.7,dep+1)}else tDot(S,x2,y2,tip,S.q>1?.9:1)};
  br(0,r*.35,-Math.PI/2+(R()-.5)*.2,r*1.05,r*.5,0)}}
// PLANTS by look
function tpPlant(S,o,L,R,sc){const r=o.r*(sc||1),k=L.plant;
 if(k==='puff'){const st=tRamp(['#2a1a30','#4a3050','#6a4870']),cap=tRamp(['#4a1446','#6e2464','#963a86','#c262a8','#ec9ad0']);const n=2+((R()*3)|0);
  for(let i=0;i<n;i++){const x=(i-(n-1)/2)*r*.75+(R()-.5)*r*.3,h=r*(.6+R()*.9),cr=r*(.42+R()*.22);tSeg(S,x,r*.3,x,-h,r*.26,r*.2,st,o.v+i);tBlob(S,x,-h-cr*.3,cr,cr*.8,cap,{sd:o.v+i*7})}
  tDot(S,(R()-.5)*r,-r*.9,terRGB('#ffd0ec'),S.q>1?.7:1)}
 else if(k==='fern'){const lf=tRamp(['#0b2a18','#145028','#1f7a36','#3aa452','#7ad870']);const n=6+((R()*4)|0);
  for(let i=0;i<n;i++){const a=-Math.PI/2+(i/(n-1)-.5)*2.4+(R()-.5)*.2,len=r*(1.4+R()*.8);tSeg(S,0,r*.25,Math.cos(a)*len,r*.25+Math.sin(a)*len*.8,r*.4,r*.1,lf,o.v+i)}}
 else if(k==='frost'){const ramp=tRamp(['#1a2e4a','#2e5478','#5a92c0','#9ad0ee','#e6f8ff']);const n=3+((R()*2)|0);
  for(let i=0;i<n;i++){const bx=(i-(n-1)/2)*r*.6,w=r*.32,h=r*(1+R()*.9),tx=bx+(bx/r)*h*.5;tTri(S,bx-w,r*.3,bx+w,r*.3,tx,r*.3-h,ramp,(wx,wy,px,py)=>(wx<bx+(tx-bx)*((r*.3-wy)/h)?.5:-.4)+(hsh(px,py)-.5)*.2)}}
 else if(k==='scrub'){const tw=tRamp(['#2a1c10','#4a3420','#6e5432','#9a7a4a']);
  for(let i=0;i<11;i++){const a=R()*TAU,b=a+1.6+R()*1.6,rr2=r*.9;tSeg(S,Math.cos(a)*rr2,-r*.55+Math.sin(a)*rr2*.75,Math.cos(b)*rr2,-r*.55+Math.sin(b)*rr2*.75,r*.2,r*.14,tw,o.v+i)}}
 else if(k==='ember'){const tw=tRamp(['#0c0808','#1e1616','#30242a']),em=[terRGB('#ff7a1a'),terRGB('#ffe14d')];
  for(let i=0;i<7;i++){const a=-Math.PI/2+(i/6-.5)*2.2+(R()-.5)*.3,len=r*(1+R()*.8),x2=Math.cos(a)*len,y2=r*.2+Math.sin(a)*len*.85;tSeg(S,0,r*.25,x2,y2,r*.3,r*.1,tw,o.v+i);tDot(S,x2,y2,em[i%2],S.q>1?.8:1)}}
 else{const bulb=tRamp(['#0e3036','#18545a','#2a8088','#4ab0b4','#8ae0dc']),ten=tRamp(['#5a1a40','#a8306a','#ff6aa8']);
  for(let i=0;i<7;i++){const a=-Math.PI/2+(i/6-.5)*2+(R()-.5)*.2,len=r*(1+R()*.5),mx=Math.cos(a)*len*.5+(R()-.5)*r*.3,my=-r*.4+Math.sin(a)*len*.5;
   tSeg(S,0,-r*.4,mx,my,r*.24,r*.18,ten,o.v+i);tSeg(S,mx,my,Math.cos(a)*len,-r*.4+Math.sin(a)*len,r*.18,r*.1,ten,o.v+i+9)}
  tBlob(S,0,-r*.1,r*.62,r*.5,bulb,{sd:o.v})}}
// RUBBLE: what a blast leaves (stump and splinters of a tree, chips of a rock, goo of a blister)
function tpRubble(S,o,L,R){const r=o.r,q=S.q,sc=terRGB('#08040a');
 tEach(S,-r-1,-r*.5,r+1,r*.6,(px,py,wx,wy)=>{const nx=wx/(r+1),ny=(wy-r*.05)/(r*.55),d=nx*nx+ny*ny+(hsh(wx*2|0,wy*2|0)-.5)*.3;if(d<1)tSet(S,px,py,sc,3,d<.5?120:70)});
 if(terFlora(o)){const L2=TLOOK[TER.look]||L,wood=tRamp(L2.tree==='canopy'||L2.tree==='char'?['#160f0a','#2e2014','#4a3420','#664a2e']:L2.tree==='coral'?['#3a0c1a','#6a1a30','#a8304a','#e0606a']:L2.tree==='cactus'?['#1a2410','#2c3c18','#425a22','#5e7c30']:L2.tree==='pine'?['#141820','#262c38','#3a4252','#5a6478']:['#24162a','#3c2846','#58406a','#76608a']);
  const sw=o.k==='tree'?r*.62:r*.4;tSeg(S,0,r*.3,0,-r*.3,sw,sw,wood,o.v);tBlob(S,0,-r*.32,sw*.5,sw*.22,tRamp(['#8a6a48','#b08a5a','#d0aa70']),{nz:.05});
  for(let i=0;i<4;i++){const a=R()*TAU,d=r*(.6+R()*.4),x=Math.cos(a)*d,y=Math.sin(a)*d*.5;tSeg(S,x,y,x+Math.cos(a+1.4)*r*.5,y+Math.sin(a+1.4)*r*.2,r*.16,r*.1,wood,o.v+i)}}
 else{const rk=tRamp(o.k==='spire'?['#24446a','#3a6a98','#5e9ac6','#9ad0ee']:L.rk.slice(0,4));
  for(let i=0;i<7+(r>8?3:0);i++){const a=R()*TAU,d=R()*r*.9,cr=r*(.14+R()*.16);tBlob(S,Math.cos(a)*d,Math.sin(a)*d*.5,cr,cr*.75,rk,{sd:o.v+i,nz:.15})}}
 if(o.wm){const goo=[CRC[3],CRC[4],CRC[5],CRC[6]];for(let i=0;i<6;i++){const a=R()*TAU,d=R()*r,cr=r*(.12+R()*.14);tBlob(S,Math.cos(a)*d,Math.sin(a)*d*.5,cr,cr*.7,goo,{sd:o.v+i*3,nz:.1})}}
 tOutline(S,terRGB('#060308'))}
// HIVE BLISTER: the obstacle's own shape covered in hive membrane (creep colours by brightness, veins, glowing pores),
// sitting in a puddle of creep
function tMound(S,o,R){if(S.q>1&&typeof HW!=='undefined'&&HW.CP){tMoundHi(S,o,R);return}const w=S.w,h=S.h,D=S.d,M=S.m;let lo=1e9,hi=-1e9;
 for(let j=0;j<w*h;j++)if(M[j]===1){const l=D[j*4]*.3+D[j*4+1]*.55+D[j*4+2]*.15;if(l<lo)lo=l;if(l>hi)hi=l}const span=Math.max(1,hi-lo),q=S.q;
 for(let py=0;py<h;py++)for(let px=0;px<w;px++){const j=py*w+px;if(!M[j])continue;if(M[j]===2){tSet(S,px,py,[22,4,26],2);continue}
  const wx=S.x0+(px+.5)/q,wy=S.y0+(py+.5)/q,g=clamp(.95-(py+.5)/h*.8-(wx/(o.r*1.4))*.18,0,1),l=(D[j*4]*.3+D[j*4+1]*.55+D[j*4+2]*.15-lo)/span*.55+g*.45;let k=clamp(Math.floor(l*5.6),0,5);
  const vein=Math.abs(Math.sin(wx*1.1+Math.sin(wy*.8+o.v)*2.2+wy*.35));if(vein<.1)k=Math.min(6,k+2);else if(vein<.2)k=Math.min(5,k+1);
  if(hsh(px*7+o.v,py*3)>.985)k=6;tSet(S,px,py,CRC[k])}
 for(let i=0;i<3+((o.r/3)|0);i++){for(let t=0;t<20;t++){const px=(R()*w)|0,py=(R()*h)|0;if(M[py*w+px]!==1)continue;const wx=S.x0+(px+.5)/q,wy=S.y0+(py+.5)/q,pr=.6+R()*.7;
  tBlob(S,wx,wy,pr+.4,pr+.3,[CRC[1],CRC[1]],{nz:0});tBlob(S,wx,wy,pr,pr*.85,[CRC[5],CRC[6],terRGB('#ffd0ec')],{nz:0});break}}
 const r=o.r;tEach(S,-r*1.3,-r*.2,r*1.3,r*.75,(px,py,wx,wy)=>{const j=py*w+px;if(M[j])return;const nx=wx/(r*1.25),ny=(wy-r*.28)/(r*.42),d=nx*nx+ny*ny+(hsh(wx*1.5|0,wy*1.5|0)-.5)*.35;if(d>1)return;
  tSet(S,px,py,CRC[d>.8?2:hsh(px,py*3)>.8?3:1],3)})}
// HIVE BLISTER at q > 1: the membrane in the 12-tone creep ramp (01g), a soft dome light over the obstacle's own shading,
// embossed veins (bright core, shadowed side), glossy pores, wet highlights, a pooled skirt with a raised lip
function tMoundHi(S,o,R){const w=S.w,h=S.h,D=S.d,M=S.m,q=S.q,CP=HW.CB||(HW.CB=hwRamp(CRC,12,.4,.14)),r=o.r;let lo=1e9,hi=-1e9;const c12=(k)=>{k=clamp(k|0,0,11)*3;return[CP[k],CP[k+1],CP[k+2]]};
 for(let j=0;j<w*h;j++)if(M[j]===1){const l=D[j*4]*.3+D[j*4+1]*.55+D[j*4+2]*.15;if(l<lo)lo=l;if(l>hi)hi=l}const span=Math.max(1,hi-lo);
 const L=new Float32Array(w*h);for(let j=0;j<w*h;j++)if(M[j]===1)L[j]=(D[j*4]*.3+D[j*4+1]*.55+D[j*4+2]*.15-lo)/span;
 for(let py=0;py<h;py++)for(let px=0;px<w;px++){const j=py*w+px;if(!M[j])continue;if(M[j]===2){tSet(S,px,py,[22,4,26],2);continue}
  // smooth the source light over a small cross so facets and speckles do not show through the skin
  let sl=L[j],n=1;for(const d of[-1,1,-w,w,-2,2,-2*w,2*w]){const jj=j+d;if(jj>=0&&jj<w*h&&M[jj]===1){sl+=L[jj];n++}}sl/=n;
  const wx=S.x0+(px+.5)/q,wy=S.y0+(py+.5)/q,g=clamp(1.05-(py+.5)/h*1.1-(wx/(r*1.4))*.25,0,1),l=sl*.25+g*.75,dth=HWB[(py&3)*4+(px&3)]-.5;
  let k=1.2+l*10+dth*.55;const vs=o.v*17,vv=hwVN(wx*.42,wy*.55,vs)+hwVN(wx*.95,wy*1.15,vs+5)*.5-.75,v=Math.abs(vv);
  if(v<.035)k=Math.max(k+3,9);else if(v<.075)k=vv>0?k+1.2:k-2.2;
  if(l>.72&&hsh(px*7+o.v,py*3)>.93)k=11;tSet(S,px,py,c12(k))}
 // pores: a dark hole, a lit lower rim, a glint
 for(let i=0;i<3+((r/2.5)|0);i++){for(let t=0;t<24;t++){const px=(R()*w)|0,py=(R()*h)|0;if(M[py*w+px]!==1)continue;const wx=S.x0+(px+.5)/q,wy=S.y0+(py+.5)/q,pr=.45+R()*.55;
  tEach(S,wx-pr-.5,wy-pr-.5,wx+pr+.5,wy+pr+.5,(xx,yy,ax,ay)=>{if(M[yy*w+xx]!==1)return;const dx=(ax-wx)/pr,dy=(ay-wy)/(pr*.8),d=dx*dx+dy*dy;if(d>1.5)return;
   tSet(S,xx,yy,d<.55?c12(0):d<1?(dy>0?c12(9):c12(1)):c12(dy<0?2:7))});const gx=Math.floor((wx-S.x0-pr*.3)*q),gy=Math.floor((wy-S.y0+pr*.2)*q);if(gx>=0&&gy>=0&&gx<w&&gy<h&&M[gy*w+gx]===1)tSet(S,gx,gy,[255,208,236]);break}}
 // the skirt of membrane pooled around the base: a lit lip, a groove inside it, wet glints
 tEach(S,-r*1.3,-r*.2,r*1.3,r*.75,(px,py,wx,wy)=>{const j=py*w+px;if(M[j])return;const nx=wx/(r*1.25),ny=(wy-r*.28)/(r*.42),d=nx*nx+ny*ny+(hsh(wx*1.5|0,wy*1.5|0)-.5)*.3;if(d>1)return;
  const lip=d>.8,up=ny<0;tSet(S,px,py,lip?c12(up?9:5):d>.62?c12(2):c12(4+(hsh(px,py*3)>.85?3:0)+(HWB[(py&3)*4+(px&3)]>.5?1:0)),3)})}
// cached sprite of obstacle o in state st ('n' standing, 'm' hive blister, 'r' rubble, 's0'-'s2' sapling) at detail q
const TSPS=[.32,.55,.8];
function terSpr(o,st,q){const key=o.i+st+q;let c=TER.spr.get(key);if(c)return c;
 if(q>1&&TER.bms>3){// hi sprites: a few per frame (the nearest scale already painted, or the classic one, fills in meanwhile)
  for(let d=1;d<6;d++){c=TER.spr.get(o.i+st+(q+d))||(q-d>1?TER.spr.get(o.i+st+(q-d)):null);if(c)return c}return terSpr(o,st,1)}
 const t0=performance.now(),R=mulberry32((o.v*7+13)>>>0),L=TER.L||terL();let S;
 if(st==='r'){S=tRas(Math.floor(-o.r-3),Math.floor(-o.r*.8-2),Math.ceil(o.r+3),Math.ceil(o.r*.8+2),q);tpRubble(S,o,L,R)}
 else{const sc=st[0]==='s'?TSPS[+st[1]]:1,e=terExt(o,sc);if(st==='m'){e[0]=Math.min(e[0],Math.floor(-o.r*1.35));e[2]=Math.max(e[2],Math.ceil(o.r*1.35));e[3]=Math.max(e[3],Math.ceil(o.r*.8+1))}
  S=tRas(e[0],e[1],e[2],e[3],q);
  if(o.k==='rock')tpRock(S,o,L,R);else if(o.k==='spire')tpSpire(S,o,L,R);else if(o.k==='tree')tpTree(S,o,L,R,sc);else tpPlant(S,o,L,R,sc);
  if(o.k!=='rock')tOutline(S,terRGB(L.ro));if(st==='m')tMound(S,o,R)}
 c=tCanvas(S);c.q=q;TER.spr.set(key,c);TER.sb=(TER.sb||0)+S.w*S.h*4;TER.bms+=performance.now()-t0;
 // memory: past TERSB bytes, drop the sprites of other hi scales (they repaint if that zoom comes back)
 if(TER.sb>TERSB)for(const[k,v]of TER.spr)if(v.q>1&&v.q!==q){TER.spr.delete(k);TER.sb-=v.width*v.height*4}
 return c}
const TERSB=14e6;
// spare time in a frame: draw the sprites of obstacles not yet seen, so panning finds them ready
function terWarm(q){const O=TER.ord,vt=fogView();let n=0;while(TER.bms<1.2&&n<O.length){if(TER.wq!==q){TER.wq=q;TER.wi=0}if(TER.wi>=O.length)return;const o=O[TER.wi++],s=terShow(o,vt);n++;
 if(s===0)terSpr(o,'n',q);else if(s===1)terSpr(o,'m',q);else{terSpr(o,'r',q);if(s>2)terSpr(o,'s'+(s-3),q)}}}
function terBlit(c,x,y){if(c.q>1)ctx.drawImage(c,hiR(x+c.ox),hiR(y+c.oy),c.lw,c.lh);else ctx.drawImage(c,x+c.ox,y+c.oy,c.lw,c.lh)}
function terShadow(o,x,y){const r=o.r,t=o.k==='tree'?[r*.5,r*.25,r*1.4,r*.55]:o.k==='plant'?[r*.3,r*.25,r*1.2,r*.5]:o.k==='spire'?[r*.6,r*.3,r*1.3,r*.45]:[2,r*.35,r,r*.5];
 const rx=Math.max(1,Math.round(t[2])),ry=Math.max(1,Math.round(t[3]));
 if(TER.q>1&&typeof hwShadowSpr==='function'){const c=hwShadowSpr(rx,ry,TER.q);ctx.drawImage(c,x+t[0]-c.lw/2,y+t[1]-c.lh/2,c.lw,c.lh);return}// soft, dithered (01g)
 dImg(ellSpr(rx,ry,'#08030c',false,.5),rnd(x+t[0]-rx),rnd(y+t[1]-ry))}
// ground pass (before decals and units): obstacle shadows, hive blisters, rubble, saplings, burnt fungus; collects the
// standing obstacles in view (sorted) for terDrawTo
function terDrawGround(cx,cy){const V=TER.vis;V.length=0;if(!G||!G.ter||!MAP||!MAP.obj)return;TER.bms=0;const hd=hdOn(),q=typeof hwOn==='function'&&hwOn()&&ctx===wctx?hiQ():hd?3:1,vt=fogView(),T=G.ter;TER.q=q;
 TER.jo={};for(const j of T.j){const k=j.o<0?'n'+j.nd:j.o;(TER.jo[k]||(TER.jo[k]=[])).push(j)}
 for(const k in T.fb){const n=G.fungus[k],b=T.fb[k];if(!n)continue;const x=n.x-cx,y=n.y-cy;if(x<VX0-12||x>VX1+12||y<VY0-12||y>VY1+12)continue;
  dImg(ellSpr(7,4,'#050203',false,.7),rnd(x-7),rnd(y-2));if(b.t>0&&(vt<0||fogSees(vt,n.x,n.y))){ctx.globalCompositeOperation='lighter';
   for(let i=0;i<5;i++){const a=i*1.3+n.x,fl=Math.sin(NOW*5+i*2.1)>.2;if(!fl)continue;ctx.fillStyle=i%2?'#ff7a1a':'#ffc23d';ctx.fillRect(rnd(x+Math.cos(a)*4.5),rnd(y+2+Math.sin(a)*2),hd?.6:1,hd?.6:1)}ctx.globalCompositeOperation='source-over'}}
 const x0=cx+VX0-40,x1=cx+VX1+40,y0=cy+VY0-10,y1=cy+VY1+70;
 for(const o of TER.ord){if(o.x<x0||o.x>x1||o.y<y0||o.y>y1)continue;const s=terShow(o,vt),x=Math.round(o.x)-cx,y=Math.round(o.y)-cy;
  if(s===0){V.push(o);terShadow(o,x,y);continue}
  if(s===1){terShadow(o,x,y);const sp=terSpr(o,'m',q);terBlit(sp,x,y);terBlisterFx(o,sp,x,y,vt);const js=TER.jo[o.i];if(js&&(vt<0||fogSees(vt,o.x,o.y)))for(const j of js)if(j.k==='dem')terDrawCharges(o,j,x,y);continue}
  terBlit(terSpr(o,'r',q),x,y);if(s>=3)terBlit(terSpr(o,'s'+(s-3),q),x,y)}
 for(let i=TER.splits.length-1;i>=0;i--){const S=TER.splits[i];S.t+=1/60;if(S.t>.55){TER.splits.splice(i,1);continue}terDrawSplit(S.o,S.t,cx,cy,q,vt)}
 TER.cx=cx;TER.cy=cy;TER.q=q;if(TER.bms<1.2)terWarm(q)}
// a living blister breathes (a soft pink glow pulses over it) and flashes when hit
function terBlisterFx(o,sp,x,y,vt){const e=TER.bl&&TER.bl.get(o.i);if(vt>=0&&!fogSees(vt,o.x,o.y))return;const ph=Math.sin(NOW*2.2+o.v);
 ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.1+.08*ph;const g=glowSpr(Math.max(4,Math.round(o.r*.8)),'#ff5fae'),gw=g.lw||g.width,gh=g.lh||g.height;dImg(g,rnd(x-gw/2),rnd(y-o.r*.5-gh/2));
 if(e&&e.fl>0){ctx.globalAlpha=.7;ctx.drawImage(sp,x+sp.ox,y+sp.oy,sp.lw,sp.lh)}ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 if(e&&e.hp<e.mhp*.5){const n=e.hp<e.mhp*.25?3:2,hd=hdOn(),w=hd?.67:1;for(let k=0;k<n;k++){let cx0=x+(k-1)*o.r*.5,cy0=y-o.r*.45;// cracks: dark zigzags with a glowing seam
  for(let t=0;t<5;t++){cx0+=((t+k+o.v)%2?w:-w);ctx.fillStyle='#1a0418';ctx.fillRect(rnd(cx0),rnd(cy0+t*w),w,w);if(t%2){ctx.fillStyle='#ff5fae';ctx.fillRect(rnd(cx0+w),rnd(cy0+t*w),w*.5,w)}}}}}
// the burst: the blister skin splits in two halves that fall apart
function terDrawSplit(o,t,cx,cy,q,vt){if(vt>=0&&!fogSees(vt,o.x,o.y))return;const sp=terSpr(o,'m',q),x=Math.round(o.x)-cx,y=Math.round(o.y)-cy,u=t/.55,dx=2+u*o.r*.9,hw=sp.width/2,lw=sp.lw/2;
 ctx.globalAlpha=Math.max(0,1-u*u);ctx.drawImage(sp,0,0,hw,sp.height,x+sp.ox-dx,y+sp.oy+u*3,lw,sp.lh);ctx.drawImage(sp,hw,0,sp.width-hw,sp.height,x+sp.ox+lw+dx,y+sp.oy+u*3,sp.lw-lw,sp.lh);ctx.globalAlpha=1}
function terDrawBegin(cx,cy){TER.vp=0;TER.vk=TER.vis.length?TER.vis[0].ky:1e9}
// draw the standing obstacles whose sort key is <= sk (called between the units, which are sorted by y)
function terDrawTo(sk){const V=TER.vis;while(TER.vp<V.length&&V[TER.vp].ky<=sk){terDrawObs(V[TER.vp]);TER.vp++}TER.vk=TER.vp<V.length?V[TER.vp].ky:1e9}
function terDrawObs(o){const x=Math.round(o.x)-TER.cx,y=Math.round(o.y)-TER.cy,q=TER.q;terBlit(terSpr(o,'n',q),x,y);
 const js=TER.jo&&TER.jo[o.i];if(!js)return;const vt=fogView();if(vt>=0&&!fogSees(vt,o.x,o.y))return;
 for(const j of js){if(j.k==='ovg'&&j.p>0)terDrawOvg(o,j,x,y,q);else if(j.k==='dem')terDrawCharges(o,j,x,y)}}
// overgrow in progress: the hive skin creeps up the obstacle from the ground (the blister sprite under a rising wavy edge)
function terDrawOvg(o,j,x,y,q){const m=terSpr(o,'m',q),lx=x+m.ox,top=y+m.oy,bot=top+m.lh,cut=bot-(bot-top+2)*Math.min(1,j.p*1.05+.04);
 ctx.save();ctx.beginPath();ctx.moveTo(lx-1,bot+1);for(let i=0;i<=10;i++)ctx.lineTo(lx+m.lw*i/10,cut+Math.sin(i*1.9+NOW*3.2+o.v)*1.4);ctx.lineTo(lx+m.lw+1,bot+1);ctx.closePath();ctx.clip();
 ctx.drawImage(m,lx,top,m.lw,m.lh);ctx.restore();
 const hd=hdOn(),s=hd?.6:1;ctx.fillStyle='#ff5fae';
 for(let i=0;i<5;i++){const tx=lx+m.lw*(.15+.7*((i*.37+o.v*.13)%1)),ty=cut+Math.sin(i*1.9+NOW*3.2+o.v)*1.4,len=2+((NOW*2+i)%1)*3;
  for(let k=0;k<len;k++)ctx.fillRect(hd?tx+Math.sin(NOW*4+i+k)*.6:Math.round(tx+Math.sin(NOW*4+i+k)*.6),hd?ty-k*s:Math.round(ty-k),s,s)}}
function terBlink(j){const F=j.o<0?TERC.burnFuse:TERC.fuse,e=Math.max(0,F-j.f);return(3.2*e+2.2*e*e)%1}
// demolition charges: planted one by one while engineers work, then blinking faster and faster until the blast
function terChargePts(tg,j){const key=j.o<0?'n'+j.nd:j.o;TER.cp=TER.cp||{};let P=TER.cp[key];if(P)return P;P=[];
 if(j.o<0){for(let k=0;k<3;k++){const a=-Math.PI/2+(k-1)*1.9;P.push(Math.cos(a)*5,Math.sin(a)*3+1)}}
 else{const r=tg.r,R=mulberry32(tg.v+99),n=tg.k==='plant'?2:r>7.5?5:3;for(let k=0;k<n;k++){const f=n>1?k/(n-1)-.5:0;
  if(tg.k==='tree')P.push((k%2?.3:-.3)*r,-r*(.05+k*.32));else if(tg.k==='plant')P.push(f*r,-r*.1);else P.push(f*r*1.25,-r*(.12+R()*.35))}}
 return TER.cp[key]=P}
function terDrawCharges(tg,j,x,y){const P=terChargePts(tg,j),n=P.length/2,sh=j.f>=0?n:Math.min(n,Math.ceil(j.p*n-.001));if(sh<=0)return;
 const hd=hdOn(),on=j.f>=0&&terBlink(j)<.45;
 for(let k=0;k<sh;k++){const cx=x+P[k*2],cy=y+P[k*2+1];ctx.fillStyle='#0a0a10';ctx.fillRect(rnd(cx-1.5),rnd(cy-1.5),3,3);ctx.fillStyle='#3a3e4a';ctx.fillRect(rnd(cx-1),rnd(cy-1),2,2);
  ctx.fillStyle=j.f<0?'#ffc23d':on?'#ff3b4a':'#4a1010';ctx.fillRect(rnd(cx),rnd(cy-1),hd?.8:1,hd?.8:1);
  if(on){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.75;dImg(glowSpr(3,'#ff3b4a'),rnd(cx-3),rnd(cy-4));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}}}
// screen-space layer: target rings while aiming, job progress bars and fuse countdowns
function terDrawUI(cx,cy,z){if(!G||!G.ter||!MAP||!MAP.obj||MODE!=='game')return;const vt=fogView(),m=UI.menu,T=G.ter;
 if(m==='tovg'||m==='tdem'){const k=m==='tovg'?'ovg':'dem',t=k==='ovg'?0:1,blk=((NOW*3)|0)%2;let n=0;const lab=[];
  for(const o of MAP.obj){const s=terShow(o,vt);if(k==='ovg'?s!==0:s>1)continue;const sx=(o.x-cx)*z,sy=(o.y-o.r*.2-cy)*z;if(sx<-20||sy<L.viewT-10||sx>L.viewR+20||sy>L.viewB+20)continue;
   const g=t?terGain(o):0,c=terCost(o,k),ok=g>0||terAfford(t,c);ctx.fillStyle=ok?(s===1?'#ff5fae':g?'#7cff4f':t?'#4fe3ff':'#7cff4f'):'#ff3b4a';ctx.globalAlpha=blk?.9:.55;circDraw(sx,sy,o.r*z*1.1+2,.65);ctx.globalAlpha=1;if(n++<30)lab.push([g?'+'+g:c,sx,sy+o.r*z*.7+3,ok,g])}
  if(k==='dem')for(const nd of G.fungus){if(nd.amt<3)continue;const sx=(nd.x-cx)*z,sy=(nd.y-1-cy)*z;if(sx<-20||sy<L.viewT-10||sx>L.viewR+20||sy>L.viewB+20)continue;const g=terGain(nd);
   ctx.fillStyle='#ff7a1a';ctx.globalAlpha=blk?.9:.55;circDraw(sx,sy,6*z,.65);ctx.globalAlpha=1;if(n++<30)lab.push(['+'+g,sx,sy+4*z+3,1,g])}
  if(n<=30)for(const l of lab)txt(''+l[0],l[1],l[2],l[3]?(t&&!l[4]?'#4fe3ff':'#7cff4f'):UIC.dn,1,1,UIC.sh)}
 for(const j of T.j){const tg=terTgt(j);if(!tg)continue;const seen=j.t===vt||vt<0||fogSees(vt,tg.x,tg.y);if(!seen)continue;
  const sx=(tg.x-cx)*z,sy=(tg.y-cy)*z,hh=(j.o<0?6:tg.k==='tree'?tg.r*3:tg.k==='spire'?tg.r*2.6:tg.k==='plant'?tg.r*2.2:tg.r*1.2)*z+5;if(sx<-20||sy<L.viewT||sx>L.viewR+20||sy>L.viewB+30)continue;
  if(j.f>=0){if(terBlink(j)<.6)txt(Math.ceil(j.f)+'',sx,sy-hh-2,'#ff3b4a',1,1,UIC.sh);continue}
  if(j.t!==vt&&vt>=0)continue;const w=14,bx=Math.round(sx-w/2),by=Math.round(sy-hh);ctx.fillStyle=UIC.sh;ctx.fillRect(bx-1,by-1,w+2,4);ctx.fillStyle='#2a1a3a';ctx.fillRect(bx,by,w,2);
  ctx.fillStyle=j.k==='ovg'?'#ff5fae':'#ffc23d';ctx.fillRect(bx,by,Math.max(1,Math.round(w*j.p)),2)}}
// minimap (drawn once into its cached canvas): standing obstacles and hive blisters as the viewer knows them
function terMini(m,w,h){if(!MAP||!MAP.obj||!G)return;const L=terL(),vt=fogView(),sx=w/WW,sy=h/WH;
 for(const o of MAP.obj){const s=terShow(o,vt);if(s>1)continue;m.fillStyle=s===1?'#a8408f':terFlora(o)?L.mn[1]:L.mn[0];m.globalAlpha=.85;m.fillRect(Math.floor(o.x*sx),Math.floor(o.y*sy),o.r>7.5?2:1,1)}m.globalAlpha=1}

// ---- logic ----
function terJob(id){const J=G.ter.j;for(let i=0;i<J.length;i++)if(J[i].id===id)return J[i];return null}
function terTgt(j){return j.o>=0?MAP.obj[j.o]:G.fungus[j.nd]}
function terIsNode(tg){return!!tg&&tg.amt!==undefined}
function terSize(o){return clamp((o.r-3.5)/6,0,1)}
// what VERTX earns for blowing tg up (0: nothing, it costs credits): burnt fungus, hive blisters and plants. Those cost nothing
function terGain(tg){if(!tg)return 0;if(terIsNode(tg))return Math.round(clamp(tg.amt/TERC.burnPay,1,TERC.burnMax));return tg.ovg?HBOUNTY.blister:tg.k==='plant'?TERC.plantPay:0}
function terEarn(v,x,y){if(!(v>0))return;G.h.cr+=v;if(G.pt===1)floatT('+'+v,x,y-10,'#4fe3ff')}
// cost of an order (biomass for 'ovg', credits for 'dem'), and the seconds one worker needs
function terCost(tg,kind){if(kind==='dem'&&terGain(tg))return 0;const f=terSize(tg),c=kind==='ovg'?TERC.ovg:TERC.dem;return Math.round((c[0]+(c[1]-c[0])*f)/5)*5+(kind==='ovg'?TERC.bsk*terBn(tg):0)}
// skitters a blister made from o holds
function terBn(o){return o.r<TERC.bnR?TERC.bn[0]:TERC.bn[1]}
function terWorkT(tg,kind){if(terIsNode(tg))return TERC.burnT;const f=terSize(tg),c=kind==='ovg'?TERC.ovgT:TERC.demT;return c[0]+(c[1]-c[0])*f}
// why team t cannot do kind ('ovg'|'dem') to target tg ('' = it can). Who may: the brood overgrows rocks, spires, trees and
// plants (drones); VERTX demolishes rocks, spires, trees, plants and hive blisters, and burns fungus nodes (engineers).
function terWhy(t,tg,kind){if(!tg)return'NOTHING THERE';
 if(kind==='ovg'){if(t!==0)return'ONLY THE BROOD CAN OVERGROW';if(terIsNode(tg))return'TAP A ROCK OR TREE';if(tg.off)return'NOTHING LEFT TO OVERGROW';if(tg.ovg)return'ALREADY A HIVE BLISTER';return''}
 if(kind==='dem'){if(t!==1)return'ONLY VERTX CAN DEMOLISH';if(terIsNode(tg))return tg.amt<3?'NOTHING LEFT TO BURN':'';if(tg.off)return'NOTHING LEFT TO BLOW UP';return''}
 return'UNKNOWN ORDER'}
function terCanOvergrow(t,tg){return!terWhy(t,tg,'ovg')}
function terCanDemolish(t,tg){return!terWhy(t,tg,'dem')}
function terAfford(t,c){return t?G.h.cr>=c:G.bio>=c}
function terPay(t,c){if(!terAfford(t,c))return false;if(t)G.h.cr-=c;else G.bio-=c;return true}
function terJobAt(tg,kind,t){const nd=terIsNode(tg),i=nd?G.fungus.indexOf(tg):tg.i;for(const j of G.ter.j)if(j.k===kind&&j.t===t&&(nd?j.o<0&&j.nd===i:j.o===i))return j;return null}
// the units of a list that can do the work: drones for the brood, engineers for VERTX
function terWorkers(units,t){const wk=t?'engineer':'drone',r=[];for(const e of units||[])if(e&&!e.dead&&e.t===t&&e.type===wk&&!e.sp&&!e.asc&&!e.gone)r.push(e);return r}
// THE order (buttons and AIs): send the workers among units to overgrow ('ovg') or demolish ('dem') target tg (an obstacle
// from MAP.obj, or a fungus node from G.fungus for 'dem'). Pays the cost when it starts a new job (joining a job on the same
// target is free). Returns the job, or null with the reason in TER.why. TER.newJob tells whether it paid.
// would the order work? The running job, {c: cost} of a new one, or null with the reason in TER.why
function terTry(units,tg,kind){TER.why='';TER.newJob=0;const t=kind==='ovg'?0:1;
 if(!terWorkers(units,t).length){TER.why=t?'SELECT ENGINEERS FIRST':'SELECT DRONES FIRST';return null}
 const w=terWhy(t,tg,kind);if(w){TER.why=w;return null}
 const j=terJobAt(tg,kind,t);if(j)return j;const c=terCost(tg,kind);if(!terAfford(t,c)){TER.why='NEED '+c+(t?' CREDITS':' BIOMASS');return null}
 TER.newJob=1;return{c:c}}
function terOrder(units,tg,kind){const g=terTry(units,tg,kind);if(!g)return null;const t=kind==='ovg'?0:1;let j=g;
 if(TER.newJob){const c=g.c,nd=terIsNode(tg);terPay(t,c);j={id:G.ter.n++,o:nd?-1:tg.i,nd:nd?G.fungus.indexOf(tg):-1,k:kind,t:t,p:0,f:-1,c:c,wn:0};G.ter.j.push(j)}
 for(const e of terWorkers(units,t))terAssign(e,j,tg);return j}
function terAssign(e,j,tg){e.tj=j.id;e.tja=Math.atan2(e.y-tg.y,e.x-tg.x);e.ptx=NaN;
 if(e.t===0){e.st='terra';e.site=null;e.nf=3;e.fle=0}else{e.ord='terra';e.tgt=null;e.site=null;e.gx=tg.x;e.gy=tg.y}}
// a worker's step (05_ents updEnt hook while e.tj is set): walk to the target, then work on it. false = not terrain work
function terWork(e,dt){if(e.t===0?e.st!=='terra':e.ord!=='terra'){e.tj=0;return false}
 const j=terJob(e.tj),tg=j&&terTgt(j);if(!j||!tg||j.f>=0){terFree(e,j,tg);return true}
 const nd=j.o<0,R=nd?4:tg.r,reach=R+e.r+(nd?3:4.5);
 if(dd(e.x,e.y,tg.x,tg.y)<=reach*reach){stopMove(e);e.face=tg.x<e.x?-1:1;j.wn++;
  if(Math.random()<dt*8){const a=Math.random()*TAU,px=tg.x+Math.cos(a)*R*.7,py=tg.y-Math.random()*R*(nd?.5:1.2);
   if(e.t===0)part(e.x,e.y-2,(px-e.x)*3,(py-e.y)*3-8,.35,pick(['#ff5fae','#a8408f','#7a2a72']),1,0,20);else part(px,py,rr(-12,12),rr(-18,-4),.25,pick(['#ffe14d','#4fe3ff','#ffffff']),1,1,40)}
  if(e.t===1&&Math.random()<dt*1.2)terSfx('plant',tg.x,tg.y);else if(e.t===0&&Math.random()<dt*.8)terSfx('goo',tg.x,tg.y);
  return true}
 const a=e.tja||0,px=clamp(tg.x+Math.cos(a)*(R+e.r+2),4,WW-4),py=clamp(tg.y+Math.sin(a)*(R+e.r+2),4,WH-4);
 if((e.t===0?routeTo:goTo)(e,px,py,dt,2)){e.tja=a+1.1;e.ptx=NaN}// arrived short of it (blocked): try another side
 return true}
// the job is done or gone: drones go back to gathering, engineers stand clear of the blast
function terFree(e,j,tg){e.tj=0;e.ptx=NaN;
 if(e.t===0){e.st='gather';e.node=nearestNode(e.x,e.y);return}
 if(j&&j.f>=0&&tg){const a=Math.atan2(e.y-tg.y,e.x-tg.x),d=(j.o<0?4:tg.r)+TERC.blastR+e.r+7;e.ord='move';e.tx=clamp(tg.x+Math.cos(a)*d,4,WW-4);e.ty=clamp(tg.y+Math.sin(a)*d,4,WH-4);e.gx=e.tx;e.gy=e.ty}
 else{e.ord='idle';e.gx=e.x;e.gy=e.y}}
// per simulation step (12_main update): jobs every step; fungus, regrowth and the fog memory 4 times a second
function terUpdate(dt){const T=G.ter;if(!T||!MAP||!MAP.obj)return;
 for(let i=T.j.length-1;i>=0;i--){const j=T.j[i],tg=terTgt(j);
  if(!tg||(j.o>=0&&(tg.off||(j.k==='ovg'&&tg.ovg)))){if(j.p<=0&&j.f<0)terRefund(j);T.j.splice(i,1);continue}
  if(j.f>=0){const f0=j.f;j.f-=dt;if(Math.floor(3.2*(TERC.fuse-j.f))!==Math.floor(3.2*(TERC.fuse-f0))||terBlink(j)<terBlinkPrev(j,f0))terSfx('beep',tg.x,tg.y);if(j.f<=0){T.j.splice(i,1);terBlast(j,tg)}continue}
  if(j.wn<=0){j.id2=(j.id2||0)+dt;if(j.p<=0&&j.id2>30){terRefund(j);T.j.splice(i,1)}continue}j.id2=0;// an untouched job is called off after 30 s
  {j.p=Math.min(1,j.p+dt*Math.pow(Math.min(j.wn,5),.75)/terWorkT(tg,j.k));j.wn=0;
   if(j.p>=1){if(j.k==='ovg'){T.j.splice(i,1);terMakeBlister(tg,j)}else{j.f=j.o<0?TERC.burnFuse:TERC.fuse;terSfx('arm',tg.x,tg.y);if(j.t===G.pt)toast(j.o<0?'INCENDIARIES SET':'CHARGES SET - STAND CLEAR',UIC.wa)}}}}
 if(TER.fires)for(let i=TER.fires.length-1;i>=0;i--){const f=TER.fires[i];f.t-=dt;if(f.t<=0){TER.fires.splice(i,1);continue}
  if(Math.random()<dt*30)part(f.x+rr(-5,5),f.y+rr(-2,2),rr(-6,6),rr(-30,-12),rr(.3,.6),pick(['#ffe14d','#ffc23d','#ff7a1a','#ff3b4a']),Math.random()<.4?2:1,1,-20)}
 for(const[i,e]of TER.bl)if(e.dead){const o=MAP.obj[i];if(o&&o.ovg&&!o.off){if(e.sold){TER.bl.delete(i);o.bs=0;terRemove(o);terFx('burst',o)}else terBurst(o)}else TER.bl.delete(i)}// a blister shot down (sold: it dissolves, no skitters)
 TER.acc+=dt;if(TER.acc<.25)return;const st=TER.acc;TER.acc=0;terFungus(st);terRegrow(st);terMemo()}
function terBlinkPrev(j,f0){const F=j.o<0?TERC.burnFuse:TERC.fuse,e=Math.max(0,F-f0);return(3.2*e+2.2*e*e)%1}
function terRefund(j){if(j.t)G.h.cr+=j.c;else G.bio+=j.c}
// is a VERTX unit or building (on the ground) within R px of x,y
function terVxNear(x,y,R){if(!GHEAD)return false;const h=GHEAD[1],x0=clamp(((x-R-8)/GC)|0,0,GCW-1),x1=clamp(((x+R+8)/GC)|0,0,GCW-1),y0=clamp(((y-R-8)/GC)|0,0,GCH-1),y1=clamp(((y+R+8)/GC)|0,0,GCH-1);
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){let i=h[cy*GCW+cx];while(i!==-1){const e=ENTS[i];i=GNEXT[i];if(!e||e.dead||e.sp||e.z>3||e.t!==1)continue;const g=R+e.r;if(dd(x,y,e.x,e.y)<g*g)return true}}return false}
// fungus nodes regrow (faster on creep, not with VERTX on top); burnt nodes stay scorched, then grow back what burnt
function terFungus(dt){const fb=G.ter.fb;
 for(let i=0;i<G.fungus.length;i++){const n=G.fungus[i],b=fb[i];if(n.amt>=n.max){if(b)delete fb[i];continue}
  if(b&&b.t>0){b.t-=dt;continue}// scorched
  if(terVxNear(n.x,n.y,TERC.fVx))continue;const cr=onCreep(n.x,n.y);let add=TERC.fRg*(cr?TERC.fCreep:1)*dt;
  if(b){{const g=Math.min(b.l,b.m/(cr?TERC.burnBack[0]:TERC.burnBack[1])*dt);add+=g;b.l-=g;if(b.l<=.01)delete fb[i]}}
  n.amt=Math.min(n.max,n.amt+add)}}
// trees and plants: rubble -> sprout (rgWait) -> sapling (rgGrow) -> standing again once nothing stands on the spot
function terRegrow(dt){for(const o of G.ter.o){if(!o.off||o.rg<-1)continue;if(terVxNear(o.x,o.y,TERC.rgVx))continue;const f=onCreep(o.x,o.y)?TERC.rgCreep:1;
 if(o.rg<0){o.rgT-=dt*f;if(o.rgT<=0){o.rg=0;o.rgT=0;terFx('sprout',o)}}
 else if(o.rg<1)o.rg=Math.min(1,o.rg+dt*f/TERC.rgGrow[o.k]);
 else if(terClear(o))terRegrown(o)}}
function terClear(o){for(const e of ENTS){if(e.dead||e.sp||e.hid||e.z>3)continue;const g=o.r+e.r+(e.d.bld?2:0);if(dd(e.x,e.y,o.x,o.y)<g*g)return false}
 for(const k of MAP.rocks){const g=(o.r+k.r)*.8;if(dd(k.x,k.y,o.x,o.y)<g*g)return false}return true}
// the fog memory: what each team last saw of every changed obstacle
function terMemo(){const vt=fogView();for(const o of G.ter.o)for(let t=0;t<2;t++){if(!fogSees(t,o.x,o.y))continue;const c=terCode(o);if(o.sv[t]!==c){if(t===vt&&(o.sv[t]<2||c<2))miniCv=null;o.sv[t]=c}}}
// an obstacle changed state: path grid, obstacle list, nav, paths nearby, minimap, fog memory
function terChanged(o,prev){const T=G.ter;if(!o.ch){o.ch=1;o.sv=[prev,prev];T.o.push(o)}
 for(let t=0;t<2;t++)if(fogSees(t,o.x,o.y))o.sv[t]=terCode(o);
 const r=o.r+12;terBlkArea(o.x-r,o.y-r,o.x+r,o.y+r);G.blkDirty=1;rebuildObs();
 if(typeof navInvalidate==='function')navInvalidate(o.x-r,o.y-r,o.x+r,o.y+r);
 for(const e of ENTS)if(!e.dead&&!e.d.bld&&!e.d.fly&&!e.sp&&dd(e.x,e.y,o.x,o.y)<110*110)e.ptx=NaN;
 miniCv=null}
function terRemove(o){const prev=terCode(o);o.wm=o.ovg?1:0;o.ovg=0;o.off=1;const fl=terFlora(o);o.rg=fl?-1:-2;o.rgT=fl?TERC.rgWait[o.k]:0;
 const i=MAP.rocks.indexOf(o);if(i>=0)MAP.rocks.splice(i,1);G.ter.st.dem++;terChanged(o,prev)}
function terMakeBlister(o,j){const prev=terCode(o);o.ovg=1;o.bs=terBn(o);G.ter.st.ovg++;terChanged(o,prev);const be=terBlisterEnt(o);if(j&&j.c>0)be.paid=j.c;terFx('mound',o);
 if(j&&j.t===G.pt)toast('HIVE BLISTER READY - '+o.bs+' SKITTERS INSIDE',UIC.mg)}
function terBlisterEnt(o){if(!SPR.blister)defS('blister',null,[['.']]);const e=spawn('blister',o.x,o.y),f=terSize(o);e.r=o.r;e.mhp=e.hp=Math.round(TERC.bhp[0]+(TERC.bhp[1]-TERC.bhp[0])*f);
 e.toi=o.i;e.ovg=1;e.prog=1;e.cr=0;TER.bl.set(o.i,e);return e}
// the blister is gone (shot down, or blown up): goo rubble, and the skitters inside scramble out. They take no supply but
// wither after a while (07j watchFreeSkitter)
function terBurst(o){const be=TER.bl.get(o.i);TER.bl.delete(o.i);if(be&&!be.dead){be.dead=1;be.hp=0;be.sel=0;G.blkDirty=1}
 const n=o.bs|0;o.bs=0;terRemove(o);TER.splits.push({o:o,t:0});
 const k=n,out=[];
 for(let i=0;i<k;i++){const a=-Math.PI/2+(i-(k-1)/2)*1.25+grr(-.3,.3),e=spawn('skitter',o.x+Math.cos(a)*o.r*.35,o.y+Math.sin(a)*o.r*.25);
  e.vx=Math.cos(a)*70;e.vy=Math.sin(a)*45;e.stun=.25;e.ord='idle';e.gx=e.x+Math.cos(a)*14;e.gy=e.y+Math.sin(a)*10;if(typeof watchFreeSkitter==='function')watchFreeSkitter(e);out.push(e)}
 let f=null,fs=90*90;for(const v of ENTS)if(!v.dead&&v.t===1&&!v.sp&&!v.hid&&v.z<=3){const d=dd(v.x,v.y,o.x,o.y);if(d<fs){fs=d;f=v}}
 if(f)for(const e of out){e.ord='amove';e.tx=f.x;e.ty=f.y;e.gx=f.x;e.gy=f.y;e.ptx=NaN}
 G.sup=supUsed();terFx('burst',o);for(let i=k;i<n;i++)fxSplat(o.x+rr(-o.r,o.r)*.5,o.y+rr(-2,2),2);
 const vt=fogView(),seen=vt<0||fogSees(vt,o.x,o.y);
 if(G.pt===0)toast(k?'BLISTER BURST - '+k+' FREE SKITTER'+(k>1?'S':'')+' OUT, THEY WITHER IN '+WTC.bl.wither+' S':'BLISTER BURST - IT WAS EMPTY',k?UIC.mg:UIC.wa);
 else if(seen&&k)toast('SKITTERS BURST FROM THE BLISTER',UIC.wa);return out}
function terRegrown(o){const prev=terCode(o);o.off=0;o.rg=-2;o.wm=0;MAP.rocks.push(o);G.ter.st.rg++;terChanged(o,prev);terFx('grown',o)}
function terBurn(i,n){const fb=G.ter.fb,m=n.amt+(fb[i]?fb[i].l:0);fb[i]={m:Math.round(m),l:Math.round(m),t:TERC.burnScorch};n.amt=0;G.ter.st.burn++;
 (TER.fires||(TER.fires=[])).push({x:n.x,y:n.y,t:2.2});for(const e of ENTS)if(!e.dead&&e.type==='drone'&&e.node===n)e.node=null}
// the charges go off: the obstacle (or the fungus) is gone; anything standing close takes a little damage
function terBlast(j,tg){const nd=j.o<0,x=tg.x,y=tg.y,r=nd?5:tg.r,mound=!nd&&tg.ovg,be=mound&&TER.bl.get(tg.i);terEarn(terGain(tg),x,y);
 if(be&&!be.dead){be.dead=1;be.hp=0;be.sel=0;G.blkDirty=1}// the blister entity goes with the blast (its skitters come out after it)
 if(nd)terBurn(j.nd,tg);else if(!mound)terRemove(tg);
 const R=r+TERC.blastR;for(const e of ENTS){if(e.dead||e.sp||e.hid||e.z>3||e.untarg)continue;const g=R+e.r,d=dd(e.x,e.y,x,y);if(d>g*g)continue;hurt(e,TERC.blastDmg*(e.d.bld?.5:1)*(1-Math.sqrt(d)/g*.5),null)}
 if(mound)terBurst(tg);
 if(nd){fxBoom(x,y,4);fxRing(x,y,2,16,.35,'#ff7a1a');sfx('flame',x,y);terSfx('burn',x,y);return}
 terFx(mound?'blastm':'blast',tg)}
function terFx(k,o){const x=o.x,y=o.y,r=o.r||4,L=TER.L||terL();
 if(k==='blast'||k==='blastm'){const cols=o.k==='rock'?L.rk.slice(0,4):o.k==='spire'?['#3a6a98','#9ad0ee','#e6f8ff']:['#2e2014','#4a3420',L.mn[1],L.mn[1]];
  fxBoom(x,y-r*.4,r+2);fxRing(x,y,2,r*2.4,.45,'#ffc23d');for(let i=0;i<14+r*2;i++){const a=-Math.PI*Math.random(),s=rr(20,60+r*4);part(x+rr(-r,r)*.6,y-rr(0,r),Math.cos(a)*s,Math.sin(a)*s,rr(.5,1.1),pick(cols),2,0,160)}
  for(let i=0;i<10;i++)part(x+rr(-r,r),y+rr(-r*.4,r*.3),rr(-10,10),rr(-14,-4),rr(.9,1.8),pick(['#2a2024','#3e3436','#1c1418','#4a3e40']),2,0,-4);
  if(k==='blastm')for(let i=0;i<16;i++)part(x,y-r*.5,rr(-50,50),rr(-70,-10),rr(.4,.9),pick(['#ff5fae','#a8408f','#7a2a72']),2,0,150);
  shake(r>7?4:2.5);sfx('boom',x,y);terSfx('crack',x,y);decal(x,y,2,true);return}
 if(k==='mound'){fxRing(x,y,2,r*2.2,.5,'#ff5fae');for(let i=0;i<18;i++){const a=Math.random()*TAU;part(x+Math.cos(a)*r,y-r*.4+Math.sin(a)*r*.5,Math.cos(a)*18,-rr(10,30),rr(.4,.8),pick(['#ff5fae','#a8408f','#d8c9a0']),1,0,60)}terSfx('goo',x,y);sfx('morph',x,y);return}
 if(k==='burst'){fxRing(x,y-r*.3,2,r*2.6,.4,'#ff5fae');fxRing(x,y-r*.3,1,r*1.6,.3,'#d8c9a0');shake(r>7?3.5:2.5);
  for(let i=0;i<26+r*2;i++){const a=-Math.PI*Math.random()*1.1+.05,sp=rr(25,70+r*3);part(x+rr(-r,r)*.5,y-rr(0,r*.8),Math.cos(a)*sp,Math.sin(a)*sp,rr(.4,.9),pick(['#ff5fae','#a8408f','#7a2a72','#d8c9a0','#ffd0ec']),Math.random()<.35?2:1,0,170)}
  for(let i=0;i<8;i++)part(x+rr(-r,r),y+rr(-2,2),rr(-12,12),rr(-6,0),rr(1,1.8),pick(['#561a57','#3a0d3c']),2,0,10);
  decal(x,y,0,true);sfx('splat',x,y);sfx('hatch',x,y);terSfx('burst',x,y);return}
 if(k==='sprout'){for(let i=0;i<6;i++)part(x+rr(-2,2),y,rr(-8,8),rr(-16,-6),rr(.4,.7),pick(['#7cff4f','#2fa83f','#d4ff9a']),1,0,30);return}
 if(k==='grown'){for(let i=0;i<14;i++){const a=Math.random()*TAU;part(x+Math.cos(a)*r,y-r*1.2+Math.sin(a)*r*.6,Math.cos(a)*14,rr(-18,4),rr(.5,1),pick([L.mn[1],'#7cff4f','#d4ff9a']),1,0,40)}terSfx('sprout',x,y)}}
// little synth sounds (02_audio helpers osc/nz), gated like sfx()
function terSfx(name,wx,wy){try{if(G&&(G.pre||G.bot))return;if(!AU.ok||auLv('sfx')<=0||!AU.ctx||AU.ctx.state!=='running')return;const t=AU.ctx.currentTime,sl=TER.sl||(TER.sl={});if(sl[name]&&t-sl[name]<.06)return;sl[name]=t;
 let v=1;if(wx!==undefined){if(G&&fogView()>=0&&!fogSees(fogView(),wx,wy))return;const dx=wx-(CAM.x+W/2),dy=wy-(CAM.y+H/2),d=Math.sqrt(dx*dx+dy*dy);v=d<130?1:d>320?0:1-(d-130)/190;if(v<=0)return}
 switch(name){case'beep':osc('square',1250,1250,t,.05,.05*v);break;case'arm':osc('square',700,1400,t,.12,.06*v);osc('square',1400,1400,t+.13,.05,.05*v);break;
 case'plant':osc('square',900,600,t,.03,.035*v);nz(t,.03,.05*v,'highpass',3000);break;case'goo':nz(t,.22,.09*v,'lowpass',700,200);osc('sine',170,90,t,.2,.06*v);break;
 case'crack':nz(t,.35,.22*v,'bandpass',320,90,null,2);osc('square',90,40,t,.3,.07*v);break;case'burn':nz(t,.6,.14*v,'bandpass',500,1600,null,1.5);break;
 case'burst':nz(t,.3,.26*v,'lowpass',1100,140);osc('sine',240,55,t,.25,.1*v);for(let i=0;i<4;i++)osc('square',1700+i*260,2500+i*200,t+.08+i*.05,.04,.025*v);break;
 case'sprout':osc('triangle',400,900,t,.16,.05*v);osc('sine',800,1200,t+.08,.12,.04*v);break}}catch(e){}}

// ---- player UI ----
// actions and hints are added once (the registries live in later files); the keys (OVERGROW, DEMOLISH) are in 09f_keys
function terReg(){if(TER.reg)return;TER.reg=1;
 ACTS.tovg=function(){if(!G||G.pt!==0)return false;terAim('tovg');return true};
 ACTS.tdem=function(){if(!G||G.pt!==1)return false;terAim('tdem');return true};
 ACTS.tnop=function(){return true};
 try{HINTS.push('DRONES CAN OVERGROW ROCKS AND TREES INTO HIVE BLISTERS: THE BROOD WALKS OVER THEM, SKITTERS WAIT INSIDE.');if(typeof HHINTS!=='undefined')HHINTS.push('ENGINEERS CAN BLOW UP ROCKS, TREES, BLISTERS AND FUNGUS (DEMOL). BLISTERS HIDE SKITTERS.','SHORT OF CREDITS? ENGINEERS BURN FUNGUS (UP TO +'+TERC.burnMax+'), BLISTERS PAY '+HBOUNTY.blister+', PLANTS '+TERC.plantPay+'.','EXPLORING PAYS: +'+HEXP+' CREDITS FOR EACH 1% OF THE MAP YOU SEE FOR THE FIRST TIME.')}catch(e){}}
function terAim(m){const t=m==='tovg'?0:1;if(UI.menu===m){UI.menu='';sfx('ui2');return}
 if(!terWorkers(SEL,t).length){toast(t?'SELECT ENGINEERS FIRST':'SELECT DRONES FIRST',UIC.wa);sfx('err');return}
 UI.place='';UI.rally=0;UI.strike=0;UI.menu=m;TER.info=null;sfx('ui')}
// command panel hook (09_ui drawPanel): OVGRW in the drone row, DEMOL in the engineer row, the aiming row
function terPanel(lists,hm){if(!G||!MAP||!MAP.obj)return;const m=UI.menu;
 if(m==='tovg'||m==='tdem'){const o=m==='tovg',c=o?TERC.ovg:TERC.dem;lists[1]=[['TARGET','tnop',0,1,o?c[0]+'-'+c[1]+' BIO':'0-'+c[1]+' CR',o?'#7cff4f':'#4fe3ff'],['CANCEL','bx',0,16]];return}
 if(UI.place||UI.rally||UI.strike||m)return;const sk=selKind(),r2=lists[1],at=()=>{const i=r2.findIndex(b=>b&&b[1]==='clear');return i<0?r2.length:i};
 if(!hm&&sk==='drone')r2.splice(at(),0,['OVGRW','tovg',0,0,TERC.ovg[0]+'+',G.bio>=TERC.ovg[0]?'#7cff4f':UIC.dn]);
 else if(hm&&sk==='eng')r2.splice(at(),0,['DEMOL','tdem',0,0,'EARN','#7cff4f'])}
// info line hook: what to tap while aiming; the obstacle last tapped (nothing selected)
function terInfo(){if(!G||!MAP||!MAP.obj)return null;const m=UI.menu;
 if(m==='tovg')return['TAP A ROCK OR TREE TO OVERGROW IT',UIC.mg];if(m==='tdem')return['TAP A TARGET: + PAYS YOU, THE REST COST CR',UIC.wa];
 const I=TER.info;if(!I||NOW>I.t||SEL.length||UI.place||UI.strike||UI.rally)return null;const o=I.o,vt=fogView(),s=terShow(o,vt<0?G.pt:vt),nm=s===1?'HIVE BLISTER':s===2?'RUBBLE':s>2?'SAPLING':terName(o);
 if(s>1)return[nm+(terFlora(o)?' - IT WILL GROW BACK':''),UIC.dim];
 if(G.pt)return[s===1?nm+' - SHOOT OR DEMOLISH IT: +'+HBOUNTY.blister+' CR':terGain(o)?nm+' - ENGINEERS CLEAR IT: +'+terGain(o)+' CR':nm+' - DEMOLISH '+terCost(o,'dem')+' CR',UIC.tx];return[nm+(s===1?' - '+(o.bs|0)+' SKITTERS INSIDE':' - OVERGROW '+terCost(o,'ovg')+' BIO'),UIC.tx]}
// tap hook (09_ui tapWorld): while aiming, the tap picks the target and gives the order. true = the tap was used
function terTap(wx,wy){if(!G||!MAP||!MAP.obj)return false;const m=UI.menu;
 if(m!=='tovg'&&m!=='tdem'){TER.info=null;if(!SEL.length&&!UI.place&&!UI.strike&&!UI.rally&&!pickAt(wx,wy)){const o=terPick(wx,wy);if(o)TER.info={o:o,t:NOW+4}}return false}
 const k=m==='tovg'?'ovg':'dem',t=k==='ovg'?0:1;if(G.pt!==t){UI.menu='';return false}
 const tg=terPick(wx,wy,k);if(!tg){toast(k==='ovg'?'TAP A ROCK OR TREE':'TAP A ROCK, TREE, BLISTER OR FUNGUS',UIC.wa);sfx('err');return true}
 const j=terOrder(SEL,tg,k);if(!j){toast(TER.why,UIC.wa);sfx('err');return true}
 UI.menu='';marker(tg.x,tg.y,3);sfx('cmd');const nd=terIsNode(tg);
 toast((k==='ovg'?'OVERGROWING ':nd?'BURNING ':'DEMOLISHING ')+(nd?'FUNGUS':terName(tg))+(t&&terGain(tg)?' - PAYS '+terGain(tg)+' CR':TER.newJob?' - '+j.c+(t?' CR':' BIO'):''),t?UIC.cy:UIC.mg);return true}
// the obstacle (or, for 'dem', fungus node) under a tap, as the player sees it; k: 'ovg' | 'dem' | undefined (any)
function terPick(wx,wy,k){const vt=fogView();let best=null,bs=1;
 for(const o of MAP.obj){const s=terShow(o,vt<0?G.pt:vt);if(s>1)continue;if(k==='ovg'&&s!==0)continue;
  const up=s===1?o.r*.4:o.k==='tree'?o.r*1.5:o.k==='spire'?o.r*1.2:o.k==='plant'?o.r*.9:o.r*.3,rb=(o.k==='tree'&&s===0?o.r*1.35:o.r)+4,ra=o.r+4;
  const sc=Math.min(dd(wx,wy,o.x,o.y-up)/(rb*rb),dd(wx,wy,o.x,o.y)/(ra*ra));if(sc<bs){bs=sc;best=o}}
 if(k==='dem')for(const n of G.fungus){if(n.amt<3)continue;const sc=dd(wx,wy,n.x,n.y-2)/64;if(sc<bs){bs=sc;best=n}}
 return best}

// ---- helpers for the AIs (the same rules and fog as the player) ----
// terTargets(t,kind,x,y,r): what team t knows it could overgrow ('ovg') or demolish/burn ('dem'), nearest first when x,y,r given
function terTargets(t,kind,x,y,r){const out=[],near=x!==undefined;
 for(const o of MAP.obj){const s=terKnown(t,o);if(kind==='ovg'?(t!==0||s!==0):(t!==1||s>1))continue;if(near&&dd(x,y,o.x,o.y)>r*r)continue;out.push(o)}
 if(kind==='dem'&&t===1)for(const n of G.fungus)if(n.amt>=3&&(!near||dd(x,y,n.x,n.y)<=r*r)&&fogEx(1,n.x,n.y))out.push(n);
 if(near)out.sort((a,b)=>dd(a.x,a.y,x,y)-dd(b.x,b.y,x,y));return out}
// standing obstacles (as team t knows them) within w px of the segment x0,y0-x1,y1 (e.g. what blocks a short cut)
function terOnLine(x0,y0,x1,y1,w,t){const dx=x1-x0,dy=y1-y0,L2=dx*dx+dy*dy||1,out=[];
 for(const o of MAP.obj){const s=terKnown(t|0,o);if(s>1)continue;const u=clamp(((o.x-x0)*dx+(o.y-y0)*dy)/L2,0,1),px=x0+dx*u,py=y0+dy*u,g=o.r+(w||0);if(dd(o.x,o.y,px,py)<=g*g)out.push(o)}return out}
function terNear(x,y,r){const out=[];for(const o of MAP.rocks)if(dd(o.x,o.y,x,y)<=(r+o.r)*(r+o.r))out.push(o);return out}
function terJobs(t){return G.ter?G.ter.j.filter(j=>t===undefined||j.t===t):[]}
function terObj(i){return MAP&&MAP.obj?MAP.obj[i]||null:null}
