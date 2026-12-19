// ===================== 07f_fog: FOG OF WAR (both sides, the same rules) =====================
// Each team has a vision grid of FC px cells: what its units and buildings see right now (their sight radius), and for
// the brood also the rootmat (creep) plus FOGCR px past its edge, so spreading the creep spreads the hive's eyes.
// Raiders are VERTX scouts: ground a raider saw stays in sight for FOGLIN s after the raider moves on (or dies).
// An enemy that hurts you shows for FOGRV s wherever it stands (you see the shots coming). Orbital strikes light up
// where they land for a moment.
// Cells seen once stay explored (dim on the map, black before that). Enemy buildings seen there stay on your map as
// they were last seen (ghosts) until you look at that spot again.
// Nobody sees through the fog: the VERTX AI and the hive AI read these same grids (fogSees / fogVisE) for everything
// they know about the other side, exactly as a person reads the screen.
// Public: fogTick(dt), fogSees(t,x,y), fogVisE(t,e), fogEx(t,x,y), fogView() (team on screen, -1 = show all),
//   fogReveal(t,x,y,r,s), fogMark(list) (sets e.fh = hidden from the viewer), fogDraw(cx,cy,dt), fogGhosts(cx,cy),
//   fogMini(x,y,w,h), fogMiniGhosts(x,y,M). State: FOG (not saved); G.fogX (explored map of the viewer) and G.fogG
//   (its ghosts) are kept in G so a saved match keeps its map.
const FC=8,FOGLIN=20,FOGRV=2.5,FOGCR=14,FOGEXA=.56,FOGUNA=.93;
const FOG={G:null,w:0,h:0,v:[null,null],ex:[null,null],lin:null,cr:null,cb:null,crT:-99,t:0,a:null,cv:null,cx:null,img:null,
 tmp:[],gh:new Map(),idm:new Map(),svT:0,vt:-2,hs:0};
function fogView(){return!G||G.bot===2?-1:G.pt|0}
function fogInit(){FOG.G=G;FOG.w=Math.ceil(WW/FC);FOG.h=Math.ceil(WH/FC);const n=FOG.w*FOG.h;
 for(let t=0;t<2;t++){FOG.v[t]=new Uint8Array(n);FOG.ex[t]=new Uint8Array(n)}FOG.lin=new Float32Array(n);FOG.cr=new Uint8Array(n);FOG.cb=new Uint8Array(n);
 FOG.crT=-99;FOG.t=0;FOG.a=null;FOG.tmp.length=0;FOG.gh.clear();FOG.svT=0;FOG.vt=fogView();FOG.hs=G.h&&G.h.seen?1:0;
 // a loaded match: the viewer's explored map and remembered enemy buildings
 const vt=FOG.vt;if(vt>=0&&typeof G.fogX==='string')fogUnpack(FOG.ex[vt],G.fogX);
 if(vt!==1&&typeof G.fogV==='string')fogUnpack(FOG.ex[1],G.fogV);// (what the VERTX AI explored: it must not be paid twice)
 if(vt>=0&&Array.isArray(G.fogG))for(const g of G.fogG)if(g&&g.i)FOG.gh.set(g.i,Object.assign({},g));
 fogUpd()}
function fogReady(){if(FOG.G!==G||FOG.w!==Math.ceil(WW/FC)||FOG.h!==Math.ceil(WH/FC))fogInit();else if(FOG.vt!==fogView()){FOG.vt=fogView();FOG.gh.clear()}}
// how far an entity sees on the planet (0: it gives no sight)
function fogSight(e){const ty=e.type;if(ty==='mother'||ty==='aegis')return 0;const s=e.s&&e.s.sight;if(s)return s;
 if(e.d.wall)return ty==='gate'?24:18;if(e.d.bld)return Math.max(34,e.r+28);if(ty==='dropship')return 40;if(ty==='egg'||ty==='cocoon'||ty==='ucocoon')return 22;return 30}
// mark the cells within s px of x,y in V; L/lu: the raider trail (time each cell stays lit until)
function fogStamp(V,x,y,s,L,lu){const w=FOG.w,h=FOG.h,cx=x/FC,cy=y/FC,k=s/FC,r2=k*k,x0=Math.max(0,Math.floor(cx-k)),x1=Math.min(w-1,Math.floor(cx+k)),
 y0=Math.max(0,Math.floor(cy-k)),y1=Math.min(h-1,Math.floor(cy+k));
 for(let yy=y0;yy<=y1;yy++){const dy=yy+.5-cy,dy2=dy*dy;if(dy2>r2)continue;const row=yy*w;
  for(let xx=x0;xx<=x1;xx++){const dx=xx+.5-cx;if(dx*dx+dy2<=r2){V[row+xx]=1;if(L)L[row+xx]=lu}}}}
// the rootmat's sight: cells on the creep, plus FOGCR px past its edge (refreshed every second)
function fogCreep(){const w=FOG.w,h=FOG.h,C=FOG.cr,B=FOG.cb;C.fill(0);if(!CREEP)return;B.fill(0);
 for(let y=0;y<h;y++){const py=Math.min(WH-1,y*FC+(FC>>1))*WW;for(let x=0;x<w;x++){const px=Math.min(WW-1,x*FC+(FC>>1));if(CREEP[py+px]===1)B[y*w+x]=1}}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!B[i])continue;C[i]=1;
  if((x>0&&!B[i-1])||(x<w-1&&!B[i+1])||(y>0&&!B[i-w])||(y<h-1&&!B[i+w]))fogStamp(C,(x+.5)*FC,(y+.5)*FC,FOGCR+FC*.5)}}
// a short reveal for team t (an orbital strike landing, ...)
function fogReveal(t,x,y,r,s){if(!G)return;FOG.tmp.push({t:t,x:x,y:y,r:r,u:G.t+(s||3)})}
function fogTick(dt){fogReady();FOG.t-=dt;if(FOG.t<=0){FOG.t=.2;fogUpd()}}
// exploring pays VERTX HEXP credits for each 1% of the surface seen for the first time. What is seen by the time the first
// squad is down and its dropship gone is free (land 1; h.exB cells), and so is what a campaign build phase lights up
// (G.fr.ph: settling shows the whole map); h.exP: the percent already paid. cnt: cells explored, last: the newest one
const HEXP=5;
function fogPay(cnt,last,land){const h=G.h;if(!h)return;if(G.fr&&G.fr.ph){if(h.exP!==undefined)h.exB=cnt-Math.ceil(h.exP*FOG.w*FOG.h/100);return}if(h.exP===undefined){if(!(land&1))return;if(!h.exT)h.exT=G.t;if(land&2&&G.t-h.exT<15)return;h.exB=cnt;h.exP=0;return}
 const p=Math.floor((cnt-h.exB)*100/(FOG.w*FOG.h));if(p<=h.exP)return;const v=(p-h.exP)*HEXP,first=!h.exP;h.exP=p;h.cr+=v;if(G.pt!==1)return;
 if(last>=0)floatT('+'+v,(last%FOG.w+.5)*FC,(((last/FOG.w)|0)+.5)*FC,'#4fe3ff');if(first&&!G.bot&&!(G.tut>=0))toast('EXPLORING PAYS: +'+HEXP+' CREDITS FOR EACH 1% OF THE MAP',UIC.cy)}
function fogUpd(){const n=FOG.w*FOG.h,now=G.t,L=FOG.lin,V0=FOG.v[0],V1=FOG.v[1];V0.fill(0);V1.fill(0);
 if(now-FOG.crT>=1||now<FOG.crT){FOG.crT=now;fogCreep()}
 const C=FOG.cr;for(let i=0;i<n;i++)if(C[i])V0[i]=1;
 const idm=FOG.idm;let land=0;idm.clear();
 for(const e of ENTS){if(e.dead)continue;idm.set(e.id,e);if(e.sp||e.asc||e.hid||e.gone||(e.t!==0&&e.t!==1))continue;const s=fogSight(e);if(e.t&&s>0)land|=e.type==='dropship'?2:e.d.fly?0:1;if(s>0)fogStamp(e.t?V1:V0,e.x,e.y,s,e.type==='raider'?L:null,now+FOGLIN)}
 for(let i=0;i<n;i++)if(L[i]>now)V1[i]=1;
 if(typeof watchFog==='function')watchFog(V1,now);// watch tower searchlights (07j)
 for(let i=FOG.tmp.length-1;i>=0;i--){const r=FOG.tmp[i];if(r.u<now){FOG.tmp.splice(i,1);continue}fogStamp(FOG.v[r.t],r.x,r.y,r.r)}
 let cnt=0,last=-1;const X0=FOG.ex[0],X1=FOG.ex[1];for(let i=0;i<n;i++){if(V0[i])X0[i]=1;if(X1[i])cnt++;else if(V1[i]){X1[i]=1;cnt++;last=i}}fogPay(cnt,last,land);
 // VERTX finds the hive heart (the VERTX player gets told once)
 const H=G.heart;if(G.h&&H&&!H.dead&&!H.sp&&fogVisE(1,H)){G.h.seen=1;if(!FOG.hs){FOG.hs=1;if(G.pt===1&&!G.bot){toast('YOUR TROOPS FOUND THE HIVE HEART',UIC.ac);ping(H.x,H.y);sfx('warn')}}}
 const vt=fogView(),sv=now-FOG.svT>=4||now<FOG.svT;if(sv){FOG.svT=now;if(vt!==1)G.fogV=fogPack(X1)}if(vt<0)return;
 if(UI.info&&UI.info.t!==vt&&!fogVisE(vt,UI.info))UI.info=null;
 fogGhostUpd(vt);
 if(sv){G.fogX=fogPack(FOG.ex[vt]);G.fogG=[...FOG.gh.values()]}}
function fogCell(x,y){return clamp((y/FC)|0,0,FOG.h-1)*FOG.w+clamp((x/FC)|0,0,FOG.w-1)}
function fogSees(t,x,y){if(!G)return true;if(y>UGB&&typeof ugSees==='function')return ugSees(t,x,y);fogReady();return FOG.v[t?1:0][fogCell(x,y)]===1}
function fogEx(t,x,y){if(!G)return true;if(y>UGB&&typeof ugSees==='function')return ugSees(t,x,y,1);fogReady();return FOG.ex[t?1:0][fogCell(x,y)]===1}
// can team t see entity e (its own always; buildings show when any part is in sight; attackers show for FOGRV s)
function fogVisE(t,e){if(!e||e.t===t||!G)return true;if(e.rvT>G.t)return true;if(e.y>UGB&&typeof ugVis==='function')return ugVis(t,e);fogReady();const V=FOG.v[t?1:0];if(V[fogCell(e.x,e.y)])return true;
 if(e.d&&e.d.bld){const r=Math.max(0,e.r-2);return V[fogCell(e.x-r,e.y)]===1||V[fogCell(e.x+r,e.y)]===1||V[fogCell(e.x,e.y-r)]===1||V[fogCell(e.x,e.y+r)]===1}return false}
// the draw list: e.fh = hidden from the team on screen
function fogMark(list){const vt=fogView();if(vt<0){for(const e of list)e.fh=0;return}fogReady();for(const e of list)e.fh=e.t!==vt&&!fogVisE(vt,e)?1:0}
// ---- remembered enemy buildings (the viewer's) ----
function fogGhostUpd(vt){const M=FOG.gh,idm=FOG.idm;
 for(const e of ENTS){if(e.dead||e.t===vt||!e.d||!e.d.bld||e.sp||e.gone||e.hid)continue;if(!fogVisE(vt,e))continue;let g=M.get(e.id);if(!g){g={i:e.id};M.set(e.id,g)}
  const wall=e.d.wall&&typeof vxWallSpr==='function';g.k=e.type;g.x=Math.round(e.x);g.y=Math.round(e.y);g.r=e.r;g.s=wall?vxWallSpr(e):(e.spr||e.d.spr||e.type);g.w=wall?1:0;g.p=e.prog==null?1:Math.round(e.prog*100)/100}
 for(const [id,g] of M){if(!fogSees(vt,g.x,g.y))continue;const e=idm.get(id);if(!e||e.dead||e.gone)M.delete(id)}}
function fogGhosts(cx,cy){const vt=fogView();if(vt<0||!FOG.gh.size)return;const idm=FOG.idm;
 for(const g of FOG.gh.values()){const e=idm.get(g.i);if(e&&!e.dead&&!e.fh)continue;const x=g.x-cx,y=g.y-cy;if(x<VX0-40||x>VX1+40||y<VY0-40||y>VY1+40)continue;const s=SPR[g.s];if(!s)continue;
  ctx.globalAlpha=g.p<1?.45:.9;dS(g.s,0,x,g.w?y+Math.ceil(s.h/2)-1:y+Math.round(g.r*.5)+1,false);ctx.globalAlpha=1}}
// ---- drawing: a soft fog over the world (black where never seen, dim where seen before) ----
function fogDraw(cx,cy,dt){const vt=fogView();if(vt<0)return;fogReady();const w=FOG.w,h=FOG.h,n=w*h,V=FOG.v[vt],X=FOG.ex[vt];
 if(!FOG.cv||FOG.cv.width!==w||FOG.cv.height!==h){FOG.cv=mkCv(w,h);FOG.cx=cx2d(FOG.cv);FOG.img=FOG.cx.createImageData(w,h);FOG.a=null}
 const D=FOG.img.data;let A=FOG.a,k=Math.min(1,(dt||.016)*7);
 if(!A||A.length!==n){A=FOG.a=new Float32Array(n);for(let i=0;i<n;i++)A[i]=V[i]?0:X[i]?FOGEXA:FOGUNA;k=1}
 // only cells still fading are written, and the texture is re-sent only when one changed (a settled fog costs nothing)
 let ch=k===1;for(let i=0;i<n;i++){const tg=V[i]?0:X[i]?FOGEXA:FOGUNA;let a=A[i];if(a!==tg||k===1){a+=(tg-a)*k;if(Math.abs(tg-a)<.01)a=tg;A[i]=a;const j=i<<2;D[j]=7;D[j+1]=3;D[j+2]=12;D[j+3]=(a*255)|0;ch=true}}
 if(ch)FOG.cx.putImageData(FOG.img,0,0);
 const x0=Math.max(0,Math.floor((cx+VX0)/FC)-2),y0=Math.max(0,Math.floor((cy+VY0)/FC)-2),x1=Math.min(w,Math.ceil((cx+VX1)/FC)+2),y1=Math.min(h,Math.ceil((cy+VY1)/FC)+2);if(x1<=x0||y1<=y0)return;
 const sm=ctx.imageSmoothingEnabled;ctx.imageSmoothingEnabled=true;ctx.drawImage(FOG.cv,x0,y0,x1-x0,y1-y0,x0*FC-cx,y0*FC-cy,(x1-x0)*FC,(y1-y0)*FC);ctx.imageSmoothingEnabled=sm}
// the minimap: remembered enemy buildings, then the fog over everything
function fogMiniGhosts(x,y,M){const vt=fogView();if(vt<0)return;const idm=FOG.idm,bl=((NOW*4)|0)%2;
 for(const g of FOG.gh.values()){const e=idm.get(g.i);if(g.y>UGB||(e&&!e.dead&&!e.fh&&fogVisE(vt,e)))continue;ctx.fillStyle=g.k==='heart'&&bl?'#ffffff':'#a0303e';ctx.fillRect(x+(g.x/M|0),y+(g.y/M|0),2,2)}}
function fogMini(x,y,w,h){const vt=fogView();if(vt<0||!FOG.cv)return;const sm=ctx.imageSmoothingEnabled;ctx.imageSmoothingEnabled=true;ctx.drawImage(FOG.cv,0,0,FOG.w,FOG.h,x,y,FOG.w*FC*w/WW,FOG.h*FC*h/WH);ctx.imageSmoothingEnabled=sm}
// explored map <-> text (6 cells a character) for saves
function fogPack(X){let s='';for(let i=0;i<X.length;i+=6){let v=0;for(let b=0;b<6;b++)if(X[i+b])v|=1<<b;s+=String.fromCharCode(48+v)}return s}
function fogUnpack(X,s){for(let c=0;c<s.length;c++){const v=s.charCodeAt(c)-48;for(let b=0;b<6;b++){const i=c*6+b;if(i<X.length&&(v>>b)&1)X[i]=1}}}
