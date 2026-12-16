// ===================== 07s_space: THE SPACE LAYER (owned by the space agent) =====================
// Entities with e.sp=1 live in orbit, in their own SPW x SPH arena (x,y are space coordinates). The planet ignores them:
// no planet drawing, minimap, grid, pathing, physics, creep or fog, and canHit only pairs units on the same layer.
// updEnt returns early for them: spUpdate moves and fights them. G.ms = the mothership, G.aeg = the aegis list.
const SPW=240,SPH=140;
// spInit(): called by newMatch (before either side acts) to reset space state.
function spInit(){G.ms=null;G.aeg=[]}
// spSpawnFleet(): the VERTX fleet enters orbit (called by vxArrive): the mothership (G.ms) and 2 aegis (G.aeg).
function spSpawnFleet(){if(G.ms&&!G.ms.dead)return;const m=spawn('mother',200,70);m.z=0;G.ms=m;
 G.aeg=[];for(const y of[28,112]){const a=spawn('aegis',188,y);a.z=0;G.aeg.push(a)}}
// spUpdate(dt): every battle tick (both modes): move/fight space entities, repairs, transitions.
function spUpdate(dt){}
// spAscend(e): send a planet unit up to space (rise/fade, then appear at the left edge of space).
function spAscend(e){}
// spDescend(e,x,y): bring a space unit down to the planet at x,y.
function spDescend(e,x,y){}
// spHurt(t,amt,src): t is a space entity about to take amt damage (after armor and side modifiers).
// Return the damage t itself takes (e.g. aegis soak part of the mothership's damage).
function spHurt(t,amt,src){return amt}
// drawSpaceView(x,y,w,h): draw the live orbit view (stars, mothership, hp bar) into the screen rect x,y,w,h.
function drawSpaceView(x,y,w,h){ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.fillStyle='#03040c';ctx.fillRect(x,y,w,h);
 for(let i=0;i<60;i++){const sx=x+((i*97.31+NOW*(2+(i%4)*3))%(w+4))-2,sy=y+(i*57.17+i*i*.31)%h;ctx.fillStyle=i%9===0?'#4fe3ff':i%4===0?'#c9f8ff':'#3a4466';ctx.fillRect(sx|0,sy|0,1,1)}
 const k=Math.min(w/SPW,h/SPH),ox=x+((w-SPW*k)>>1),oy=y+((h-SPH*k)>>1);
 for(const e of ENTS){if(e.dead||!e.sp)continue;const s=SPR[e.type];if(!s)continue;const f=s.f[((NOW*3+e.id)|0)%s.f.length],sc=k*(e.type==='mother'?.6:1),dw=Math.round(f.width*sc),dh=Math.round(f.height*sc);
  ctx.drawImage(e.fl>0?s.wf[0]:f,Math.round(ox+e.x*k-dw/2),Math.round(oy+e.y*k-dh/2),dw,dh)}
 ctx.restore();const m=G.ms;if(m&&!m.dead)spBar(x+3,y+h-6,w-6,'MOTHERSHIP',m.hp/m.mhp,'#4fe3ff')}
// a labelled hp bar (used by the space view and the HUDs)
function spBar(x,y,w,lb,f,col){f=clamp(f,0,1);ctx.fillStyle='#0a1a2a';ctx.fillRect(x,y,w,3);ctx.fillStyle=f>.25?col:(((NOW*4)|0)%2?'#ff3b4a':'#fff');ctx.fillRect(x,y,Math.ceil(w*f),3);if(lb)txt(lb,x,y-7,UIC.dim)}
