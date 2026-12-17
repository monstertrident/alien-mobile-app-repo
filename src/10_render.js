// ===================== WORLD RENDER =====================
let DRAW=[];
function drawListSync(){let j=0;for(let i=0;i<DRAW.length;i++){const e=DRAW[i];if(!e.dead&&!e.sp)DRAW[j++]=e;else e.inD=0}DRAW.length=j;
 for(const e of ENTS)if(!e.inD&&!e.dead&&!e.sp){e.inD=1;DRAW.push(e)}
 for(const e of DRAW)e.sk=e.y+(e.z>3?1000+e.z:0);
 for(let i=1;i<DRAW.length;i++){const e=DRAW[i],k=e.sk;let j=i-1;while(j>=0&&DRAW[j].sk>k){DRAW[j+1]=DRAW[j];j--}DRAW[j+1]=e}}
function blitWorld(img,cx,cy,q){q=q||1;const x0=Math.max(0,Math.floor(cx+VX0)),y0=Math.max(0,Math.floor(cy+VY0)),x1=Math.min(WW,Math.ceil(cx+VX1)),y1=Math.min(WH,Math.ceil(cy+VY1));
 if(x1>x0&&y1>y0)ctx.drawImage(img,x0*q,y0*q,(x1-x0)*q,(y1-y0)*q,x0-cx,y0-cy,x1-x0,y1-y0)}
const CSPK=[];for(let i=0;i<40;i++)CSPK.push({x:0,y:0,t:0,m:1});
// The world is drawn on its own canvas (#w) at near device resolution, scaled by the zoom (ZM.k pixels per
// world pixel). The HUD, menus, minimap and screen-space markers stay on the crisp low-res UI canvas above it.
function renderWorld(dt){const D=G.dir;let sx=0,sy=0;if(SHK.t>0){SHK.t-=dt;sx=(Math.random()-.5)*SHK.m*2;sy=(Math.random()-.5)*SHK.m*2;if(SHK.t<=0)SHK.m=0}
 const uctx=ctx;ctx=wctx;const k=ZM.k,hd=ZM.hd;uxWorldPre(sx,sy);const cx=ZM.cx,cy=ZM.cy,t=G.t;
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#07030b';ctx.fillRect(0,0,wcv.width,wcv.height);ctx.setTransform(k,0,0,k,ZM.tx,ZM.ty);
 const th=hd&&HDT.done;ctx.imageSmoothingEnabled=th&&k%HDT.q!==0;blitWorld(th?HDT.cv:terrCv,cx,cy,th?HDT.q:1);
 const ch=hd&&HDC.done;ctx.imageSmoothingEnabled=ch&&k%HDC.q!==0;blitWorld(ch?HDC.cv:creepCv,cx,cy,ch?HDC.q:1);ctx.imageSmoothingEnabled=hd&&k%4!==0;
 if(hd&&!HDT.done)hdJob();
 if(typeof ugDrawGround==='function')ugDrawGround(cx,cy,dt);// the underhive band (07k_under)
 ctx.fillStyle='#2a1838';const lw=hd?1/k*2:1;if(cx<0)ctx.fillRect(-cx-lw,VY0,lw,VY1-VY0);if(cx+VX1>WW)ctx.fillRect(WW-cx,VY0,lw,VY1-VY0);if(cy<0)ctx.fillRect(VX0,-cy-lw,VX1-VX0,lw);if(cy+VY1>WH)ctx.fillRect(VX0,WH-cy,VX1-VX0,lw);
 ctx.globalCompositeOperation='lighter';const ps=hd?.6:1;
 for(const s of CSPK){s.t-=dt;if(s.t<=0){s.x=cx+VX0+Math.random()*(VX1-VX0);s.y=cy+VY0+Math.random()*(VY1-VY0);s.m=s.t=rr(.7,1.6);if(!onCreep(s.x,s.y))s.t=-1}if(s.t>0){ctx.globalAlpha=Math.sin(s.t/s.m*Math.PI)*.8;ctx.fillStyle='#ff5fae';ctx.fillRect(hd?s.x-cx:(s.x-cx)|0,hd?s.y-cy:(s.y-cy)|0,ps,ps)}}
 for(const p of MAP.pools){for(let q=0;q<3;q++){const a=NOW*(.6+q*.3)+q*2,x=p.x+Math.cos(a)*p.rx*.6-cx,y=p.y+Math.sin(a*1.3)*p.ry*.5-cy;ctx.globalAlpha=.5+.4*Math.sin(NOW*3+q);ctx.fillStyle='#d4ff9a';ctx.fillRect(hd?x:x|0,hd?y:y|0,ps,ps)}}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 terDrawGround(cx,cy);decDraw(cx,cy);// rubble, blisters, saplings, obstacle shadows (07g_terra), then decals
 if(typeof vxDrawGround==='function')vxDrawGround(cx,cy);
 for(const n of G.fungus){const x=n.x-cx,y=n.y-cy;if(x<VX0-10||x>VX1+10||y<VY0-12||y>VY1+10)continue;const r=n.amt/n.max,nm=r>.6?'fungus2':r>.3?'fungus1':n.amt>=3?'fungus0':'fungusX';
  if(n.amt>=3){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.3+.15*Math.sin(NOW*2+n.x);dImg(glowSpr(7,'#7cff4f'),rnd(x-7),rnd(y-9));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
  dS(nm,((NOW*1.5+n.x)|0)%2,x,y+3,false)}
 for(const s of D.strikes){const x=s.x-cx,y=s.y-cy,p=s.t/2.7;ctx.fillStyle=((NOW*8)|0)%2?'#ff3b4a':'#ffc23d';circDraw(x,y,s.r,.6);circDraw(x,y,Math.max(1,s.r*p),.6);ctx.fillRect((x-s.r-3)|0,y|0,5,1);ctx.fillRect((x+s.r-1)|0,y|0,5,1);ctx.fillRect(x|0,(y-4)|0,1,9);
  ctx.globalAlpha=.25*(1-p);ctx.fillRect((x-2)|0,VY0,5,y-VY0);ctx.globalAlpha=1}
 if(G.rally){const x=G.rally.x-cx,y=G.rally.y-cy;ctx.fillStyle='#ffe14d';circDraw(x,y,3,.6);dS('flag',0,x+2,y,false)}
 drawListSync();fogMark(DRAW);fogGhosts(cx,cy);
 for(const e of DRAW)drawUnder(e,cx,cy);
 if(G.tp)drawPlans(cx,cy);
 terDrawBegin(cx,cy);for(const e of DRAW){if(e.sk>=TER.vk)terDrawTo(e.sk);drawEnt(e,cx,cy,t)}terDrawTo(1e9);// rocks and trees sorted in with the units
 if(typeof spDrawPods==='function')spDrawPods(cx,cy);// orbital drop pods (07s_space)
 projDraw(cx,cy);partsDraw(cx,cy,false);ctx.globalCompositeOperation='lighter';partsDraw(cx,cy,true);ctx.globalCompositeOperation='source-over';
 fxDraw(cx,cy);cmpDrawWorld(cx,cy);fogDraw(cx,cy,dt);if(typeof ugDrawDark==='function')ugDrawDark(cx,cy);if(typeof frontDrawWorld==='function')frontDrawWorld(cx,cy);if(typeof watchDrawWorld==='function')watchDrawWorld(cx,cy);// searchlights, jeep loads (07j)
 for(const e of DRAW)drawBars(e,cx,cy);
 if(typeof vxDrawTop==='function')vxDrawTop(cx,cy);
 if(UI.place&&!DEF[UI.place].wall){const d=DEF[UI.place],x=UI.px-cx,y=UI.py-cy;ctx.globalAlpha=.55+.2*Math.sin(NOW*6);dS(UI.place,0,x,y+Math.round(d.r*.5)+1,false);ctx.globalAlpha=1;ctx.fillStyle=UI.pok?'#7cff4f':'#ff3b4a';circDraw(x,y,d.r+3,.6);
  if(d.rng){ctx.globalAlpha=.45;circDraw(x,y,d.rng,.75);ctx.globalAlpha=1}if(d.creep&&d.t===0){ctx.globalAlpha=.3;ctx.fillStyle='#ff5fae';circDraw(x,y,d.creep,.87);ctx.globalAlpha=1}}
 if(UI.strike&&UI.strike<3){const x=UI.ax-cx,y=UI.ay-cy;ctx.fillStyle=((NOW*6)|0)%2?'#4fe3ff':'#c9f8ff';circDraw(x,y,18,.6);circDraw(x,y,10,.6)}
 uxWorldPost(dt);ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingEnabled=false;ctx=uctx;VX0=0;VY0=0;VX1=W;VY1=H;
 // ---- screen-space layer on the UI canvas ----
 ctx.clearRect(0,0,W,H);
 if(G.tp){const a=.5+.5*Math.sin(NOW*4);ctx.fillStyle='rgba(79,227,255,'+(.25+.35*a).toFixed(2)+')';ctx.fillRect(0,L.viewT,W,1);ctx.fillRect(0,L.viewB-1,W,1);ctx.fillRect(0,L.viewT,1,L.viewB-L.viewT);ctx.fillRect(L.viewR-1,L.viewT,1,L.viewB-L.viewT)}
 const z=ZM.z;
 const fvt=fogView();for(const f of FT){if(f.t<=0||(fvt>=0&&!fogSees(fvt,f.x,f.y)))continue;ctx.globalAlpha=Math.min(1,f.t*2);txt(f.s,(f.x-cx)*z,(f.y-cy)*z,f.c,1,1,UIC.sh)}ctx.globalAlpha=1;
 if(G.mode!=='human'||G.vxOn)brDrawUI(cx,cy,z);
 terDrawUI(cx,cy,z);typeof ugDrawUI==='function'&&ugDrawUI(cx,cy,z);
 if(PT.mode==='box'&&Math.abs(PT.x-PT.sx)<4&&Math.abs(PT.y-PT.sy)<4&&MODE==='game'&&G){const e=selCand(PT.sx,PT.sy),r=6+((NOW*8)|0)%3,c=e?(e.sel?UIC.wa:'#7cff4f'):UIC.dim;ctx.fillStyle=c;for(let i=0;i<24;i++){const a=i/24*TAU;ctx.fillRect(Math.round(PT.sx+Math.cos(a)*r),Math.round(PT.sy+Math.sin(a)*r),1,1)}
  txt(e?(e.sel?'- REMOVE ':'+ ADD ')+nameOf(e):'DRAG FOR A BOX',PT.sx,PT.sy-r-9,c,1,1,UIC.sh)}
 else if(PT.mode==='box'){const x0=Math.min(PT.sx,PT.x)|0,y0=Math.min(PT.sy,PT.y)|0,w=Math.abs(PT.x-PT.sx)|0,h=Math.abs(PT.y-PT.sy)|0;ctx.globalAlpha=.15;ctx.fillStyle='#7cff4f';ctx.fillRect(x0,y0,w,h);ctx.globalAlpha=1;rectO(x0,y0,Math.max(1,w),Math.max(1,h),'#7cff4f')}
 if(PT.mode==='pend'&&!PT.moved){const p=(performance.now()-PT.t0)/320;if(p>.35){ctx.fillStyle='#7cff4f';circDraw(PT.sx,PT.sy,2+p*6,1)}}
 for(const p of PING)if(p.t>0)edgeArrow(p.x,p.y,'#ffe14d');
 if(FLASH.t>0){FLASH.t-=dt;ctx.globalAlpha=Math.min(.7,FLASH.t*2);ctx.fillStyle=FLASH.c;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1}}
// orders queued during a tactical pause: dotted lines from each selected unit to where it will go
function drawPlans(cx,cy){ctx.globalAlpha=.75;const st=hdOn()?.5:1;
 for(const e of SEL){if(e.dead||e.d.bld)continue;let tx,ty,c='#7cff4f';const tg=e.tgt&&!e.tgt.dead&&e.ord==='attack'?e.tgt:null;
  if(tg){tx=tg.x;ty=tg.y;c='#ff3b4a'}else if(e.type==='drone'||e.type==='larva'){if(e.st==='move'){tx=e.tx;ty=e.ty}else if(e.st==='build'&&e.site){tx=e.site.x;ty=e.site.y;c='#ffe14d'}else if(e.st==='gather'&&e.node){tx=e.node.x;ty=e.node.y;c='#2fa83f'}}
  else if(e.ord==='move'||e.ord==='amove'){tx=e.tx;ty=e.ty;if(e.ord==='move')c='#4fe3ff'}
  if(tx===undefined)continue;const dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy);if(d<4)continue;ctx.fillStyle=c;const off=(NOW*8)%4;
  for(let s=off;s<d;s+=4){const x=e.x+dx*s/d-cx,y=e.y+dy*s/d-cy;ctx.fillRect(hdOn()?x:x|0,hdOn()?y:y|0,st,st)}}ctx.globalAlpha=1}
function edgeArrow(wx,wy,col){const z=ZM.z,sx=(wx-CAM.x)*z,sy=(wy-CAM.y)*z,top=L.viewT+8,bot=L.viewB-8,lft=6,rgt=L.viewR-6;if(sx>=lft&&sx<=rgt&&sy>=top&&sy<=bot)return;
 const mx=(lft+rgt)/2,my=(top+bot)/2,dx=sx-mx,dy=sy-my,k=Math.min(((rgt-lft)/2-2)/Math.max(.001,Math.abs(dx)),((bot-top)/2)/Math.max(.001,Math.abs(dy))),ax=(mx+dx*k)|0,ay=(my+dy*k)|0;
 if(((NOW*4)|0)%2)return;const a=Math.atan2(dy,dx),ux=Math.cos(a),uy=Math.sin(a);ctx.fillStyle=UIC.sh;ctx.fillRect(ax-3,ay-3,7,7);ctx.fillStyle=col;
 for(let i=0;i<4;i++){const w=3-i;for(let j=-w;j<=w;j++)ctx.fillRect((ax+ux*(i-1)-uy*j*.6)|0,(ay+uy*(i-1)+ux*j*.6)|0,1,1)}}
function drawUnder(e,cx,cy){if(e.hid||e.fh)return;const x=e.x-cx,y=e.y-cy;if(x<VX0-60||x>VX1+60||y<VY0-40||y>VY1+40)return;
 if(!e.d.bld){if(e.z>3){const rx=Math.max(2,e.r),ry=Math.max(1,(e.r*.4)|0);dImg(ellSpr(rx,ry,'#000000',false,.22),rnd(x-rx),rnd(y-ry))}
  else{const rx=e.r+1,ry=Math.max(1,(e.r*.45)|0);dImg(ellSpr(rx,ry,'#000000',false,.35),rnd(x-rx),rnd(y-ry+1))}}
 if(e.sel||UI.info===e){const rx=e.r+(e.d.bld?4:2),ry=Math.ceil(rx*.55),c=e.t===G.pt?'#7cff4f':'#ff3b4a';dImg(ellSpr(rx,ry,c,true,1),rnd(x-rx),rnd(y-ry+1))}}
function drawEnt(e,cx,cy,t){if(e.hid||e.dead||e.fh)return;const x=e.x-cx,y=e.y-cy;if(x<VX0-70||x>VX1+70||y<VY0-60||y>VY1+70)return;const left=e.face<0,wh=e.fl>0;
 if(e.elD&&typeof elDrawEnt==='function'&&elDrawEnt(e,x,y,t,left,wh))return;// Dreadcrown units, turned troops (07i_elite.js)
 if((e.d.wdraw||e.wth>0)&&typeof watchDrawEnt==='function'&&watchDrawEnt(e,x,y,t,left,wh))return;// watch towers, jeeps, withering skitters (07j)
 switch(e.type){
 case'dropship':{const yy=y-e.z;dS('dropship',e.ph==='unload'?1:0,x,yy+5,left,wh);if(RUN&&e.z>1&&Math.random()<.8){part(e.x-6,e.y-e.z+5,rr(-5,5),rr(10,25),.2,pick(['#ff7a1a','#ffc23d']),1,1,0);part(e.x+6,e.y-e.z+5,rr(-5,5),rr(10,25),.2,pick(['#ff7a1a','#ffc23d']),1,1,0)}return}
 case'turret':{if(typeof hbTurret==='function'&&hbTurret(e,e.lvl,x,y,t,wh))return;// hi-bit turret: base + a turning head (01f_hi_bld.js)
  if((e.lvl|0)>1&&typeof bldDrawTurret==='function'){bldDrawTurret(e,x,y,t,wh);return}dS('turret',0,x,y+3,false,wh);const tg=e.tgt;let a=e.face<0?Math.PI:0;if(tg&&!tg.dead)a=Math.atan2(tg.y-e.y,tg.x-e.x);ctx.fillStyle='#a9c1d9';if(hdOn()){ctx.fillRect(x-.5,y-3.5,1,1);ctx.strokeStyle='#a9c1d9';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(x,y-3);ctx.lineTo(x+Math.cos(a)*5.5,y-3+Math.sin(a)*3.9);ctx.stroke()}else for(let i=1;i<6;i++)ctx.fillRect((x+Math.cos(a)*i)|0,(y-3+Math.sin(a)*i*.7)|0,1,1);return}
 case'pylon':if(e.prog<1&&typeof hbSite==='function'&&hbSite(e,'pylon',x,y+3,t,wh))return;dS('pylon',typeof hbFrS==='function'?hbFrS('pylon',((t*5+e.id)|0)%2,t,e.id):((t*5+e.id)|0)%2,x,y+3,false,wh);typeof hbDmg==='function'&&hbDmg(e,'pylon',x,y+3,t);return;
 }
 if(e.d.wall&&typeof vxDrawWall==='function'){vxDrawWall(e,x,y,t,wh);return}
 if(e.d.bld){const sn=e.spr||e.d.spr||e.type,n=SPR[sn].f.length,fr0=e.type==='heart'?((t*2.2)|0)%4:((t*2+e.id)|0)%n,fr=typeof hbFrS==='function'?hbFrS(sn,fr0,t,e.id):fr0,fy=y+Math.round(e.r*.5)+1;
  if(e.prog<1){if(typeof hbSite==='function'&&hbSite(e,e.type==='hq'?'hq':sn,x,fy,t,wh))return;// hi-bit construction sites (01f_hi_bld.js)
   ctx.globalAlpha=.35+.45*e.prog;dS(sn,0,x,fy,false,wh);ctx.globalAlpha=1;ctx.fillStyle=e.t===0?'#d8c9a0':'#4fe3ff';const s=SPR[sn];
   for(let i=0;i<5;i++){const a=i*1.3+t,r=s.w*.4;ctx.fillRect((x+Math.cos(a)*r)|0,(fy-s.h*.5+Math.sin(a)*s.h*.35)|0,1,1)}return}
  if(e.type==='tower'||e.type==='heart'||e.type==='pool'){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.25+.12*Math.sin(t*3+e.id);const g=e.type==='tower'?glowSpr(6,'#7cff4f'):glowSpr(9,'#ff5fae');const gw=g.lw||g.width,gh=g.lh||g.height;dImg(g,rnd(x-gw/2),rnd(fy-SPR[e.type].h*.6-gh/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
  if(e.type==='hq')drawHQ(e,x,fy,t,wh);else dS(sn,fr,x,fy,false,wh);typeof hbDmg==='function'&&hbDmg(e,typeof hbSprOf==='function'?hbSprOf(e):sn,x,fy,t);return}
 let name=e.t===0?sprName(e):e.type,fr=0;const mv=Math.abs(e.vx)+Math.abs(e.vy)>3;
 if(e.type==='egg')fr=((t*1.6+e.id*.3)|0)%2;else if(e.type==='larva')fr=((t*3+e.id)|0)%2;else if(e.type==='cocoon')fr=((t*2+e.id)|0)%2;
 else if(e.d.fly)fr=((t*9+e.id)|0)%2;else if(mv)fr=((t*7+e.id*.37)|0)%2;
 if(e.t===1&&typeof hvxFr==='function')fr=hvxFr(e,name,fr,t,mv);// HI-BIT VERTX frames: walk cycle, firing, idle (01e_hi_vx.js)
 const bob=e.d.fly?(hdOn()?Math.sin(t*4+e.id):Math.round(Math.sin(t*4+e.id))):0,yy=y-e.z+bob;
 if(e.type==='queen'){if(G.lv>=6||G.frz>0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.3+.1*Math.sin(t*4);const g=glowSpr(e.r+6,G.frz>0?'#ff3b4a':'#ffe14d');const gw=g.lw||g.width,gh=g.lh||g.height;dImg(g,rnd(x-gw/2),rnd(yy-e.r-gh/2));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}}
 else if(RUN&&G.frz>0&&e.t===0&&((t*6+e.id)|0)%5===0)part(e.x+rr(-2,2),e.y-e.r,0,-10,.3,'#ff3b4a',1,1,0);
 if(e.t===0&&typeof hbFr==='function')fr=hbFr(e,name,fr,t,mv);// hi-bit brood frames: passing poses, breathing, strikes (01d_hi_brood.js)
 if(!(e.t===0&&brDrawEnt(e,x,y,t,left,wh)))dS(name,fr,x,yy+1,left,wh);// special brood looks (07d_brood.js)
 if(e.type==='drone'&&e.carry>0)dSc('carry',0,x+(left?0:-3)+1.5,yy-5.5,false);
 if(e.stun>0&&((t*6)|0)%2){ctx.fillStyle='#ffb3dc';ctx.fillRect((x-2)|0,(yy-e.r*2-4)|0,1,1);ctx.fillRect((x+2)|0,(yy-e.r*2-5)|0,1,1)}
 if(e.aim>0&&e.aimT&&!e.aimT.dead){ctx.globalAlpha=.6;ctx.fillStyle='#ff3b4a';lineDraw(x+e.face*3,yy-3,e.aimT.x-cx,e.aimT.y-cy-2-e.aimT.z);ctx.globalAlpha=1}
 if(e.inPool){e.inPool=0;if(RUN&&Math.random()<.3)part(e.x+rr(-2,2),e.y-2,0,-12,.4,'#7cff4f',1,1,0)}}
function drawBars(e,cx,cy){if(e.hid||e.dead||e.fh)return;const show=e.sel||e.hurt>0||UI.info===e||(e.d.bld&&(e.hp<e.mhp*.995||e.prog<1))||(e.t===1&&e.d.bld&&!e.d.wall);if(!show)return;
 if(e.type==='egg'&&!e.sel&&e.hurt<=0)return;const x=e.x-cx,y=e.y-cy;if(x<VX0-30||x>VX1+30||y<VY0-60||y>VY1+20)return;
 const hd=hdOn(),u=hd?clamp(1.6/ZM.z,.45,1):1,o=hd?u*.5:1;
 const w=e.d.bld?e.r*2+2:Math.max(6,e.r*2+1),top=y-e.z-(e.d.bld?e.d.barY||e.r*1.7+7:e.r*2+6),bx=hd?rnd(x-w/2):(x-w/2)|0,by=hd?rnd(top+2-2*u):top|0,f=clamp(e.hp/e.mhp,0,1);
 ctx.fillStyle=UIC.sh;ctx.fillRect(bx-o,by-o,w+o*2,u*2+o*2);ctx.fillStyle=e.t===0?'#2a0a1a':'#0a1a2a';ctx.fillRect(bx,by,w,u*2);
 ctx.fillStyle=e.shield?'#4fe3ff':f>.55?(e.t===0?'#7cff4f':'#4fe3ff'):f>.28?'#ffc23d':'#ff3b4a';ctx.fillRect(bx,by,hd?Math.max(.3,w*f):Math.max(1,Math.ceil(w*f)),u*2);
 if(e.prog<1){ctx.fillStyle='#ffe14d';ctx.fillRect(bx,by+u*3,hd?w*e.prog:Math.ceil(w*e.prog),u)}
 else if(e.type==='cocoon'&&e.into){ctx.fillStyle='#ffe14d';ctx.fillRect(bx,by+u*3,hd?w*(1-e.tm/DEF[e.into].mt):Math.ceil(w*(1-e.tm/DEF[e.into].mt)),u)}
 if(e.t===0)brBars(e,bx,by,w,u);if(typeof frontBars==='function')frontBars(e,bx,by,w,u)}
// ===================== TITLE ART =====================
let titleBg=null,logoCv=null,logoSh=null;const TSP=[];for(let i=0;i<40;i++)TSP.push({x:Math.random()*400,y:Math.random()*600,v:rr(3,10),p:Math.random()*6});
const TSHIP={x:-40,y:60,t:3};
function buildLogo(s){const str='XENOBROOD',w=(str.length*4-1)*s,h=5*s+4*s,P=new Painter(w,h),R=mulberry32(11);
 for(let i=0;i<str.length;i++){const g=FG[str[i]];for(let r=0;r<5;r++){const b=g.charCodeAt(r)-48,nb=r<4?g.charCodeAt(r+1)-48:0;for(let k=0;k<3;k++){if(!(b&(4>>k)))continue;const ox=(i*4+k)*s,oy=r*s;
  for(let yy=0;yy<s;yy++)for(let xx=0;xx<s;xx++){let ch=r===0?(yy===0?'A':'a'):r===4?(yy>=s-1?'g':'G'):'a';if(xx===0&&r>0&&r<4)ch='A';if(r===3&&yy===s-1)ch='G';P.px(ox+xx,oy+yy,ch)}
  if(!(nb&(4>>k))&&R()<.4){const len=1+Math.floor(R()*s*2.2),dx=ox+1+Math.floor(R()*Math.max(1,s-2));for(let d=0;d<len;d++)P.px(dx,oy+s+d,d<len-1?'G':'a');if(R()<.5)P.px(dx,oy+s+len+1,'a')}}}}
 return rowsToCanvas(P.rows(),'#0b0410')}
function buildTitleBg(){if(UIQ>1){titleBg=uiTitleBg(W,H,UIQ);titleBg.k=W+'x'+H+'@'+UIQ;logoCv=buildLogo(clamp(Math.floor((W-14)/35),2,6));logoSh=tintC(logoCv,'#6b1f5e');return}
 titleBg=mkCv(W,H);titleBg.k=W+'x'+H+'@1';const x=cx2d(titleBg),R=mulberry32(99),hz=Math.round(H*.7);
 const sky=['#07030b','#0b0412','#10061a','#170822','#200b2c','#2b0f36','#3a1442'];
 for(let y=0;y<hz;y++){const f=y/hz*(sky.length-1),i=Math.floor(f),fr=f-i;for(let i2=0;i2<W;i2++){const c=(fr>((i2+y)%2?.6:.3)&&i<sky.length-1)?sky[i+1]:sky[i];x.fillStyle=c;x.fillRect(i2,y,1,1)}}
 for(let i=0;i<W*H/90;i++){const sy=R()*hz*.9;x.fillStyle=R()<.15?'#c9f8ff':R()<.3?'#ffb3dc':'#8f7aae';x.globalAlpha=.4+R()*.6;x.fillRect((R()*W)|0,sy|0,1,1)}x.globalAlpha=1;
 const px=Math.round(W*.74),py=Math.round(H*.17),pr=Math.round(W*.2);
 for(let y=-pr;y<=pr;y++)for(let i=-pr;i<=pr;i++){const d=Math.sqrt(i*i+y*y);if(d>pr)continue;const band=Math.sin((y/pr)*7+Math.sin(i/pr*2))*.5+.5,sh=(i+y*.6)/pr;
  let c=band>.6?'#3d6f8a':band>.3?'#2a4a66':'#1d3048';if(sh>.45)c=band>.5?'#1a2a44':'#121c30';if(sh<-.55)c='#6aa8c4';if(d>pr-1.2)c='#0e1626';x.fillStyle=c;x.fillRect(px+i,py+y,1,1)}
 x.fillStyle='#9ad7ec';for(let a=0;a<TAU;a+=.01){const rx=pr*1.75,ry=pr*.28,xx=px+Math.cos(a)*rx,yy=py+Math.sin(a)*ry-Math.cos(a)*pr*.15;if(Math.sin(a)<0&&Math.hypot(xx-px,yy-py)<pr)continue;x.globalAlpha=.65;x.fillRect(xx|0,yy|0,1,1);x.fillRect(xx|0,(yy+1)|0,1,1)}x.globalAlpha=1;
 const mr=Math.max(4,Math.round(W*.04));for(let y=-mr;y<=mr;y++)for(let i=-mr;i<=mr;i++){if(i*i+y*y>mr*mr)continue;x.fillStyle=i+y<-mr*.5?'#ffd9ec':'#b8337f';x.fillRect(Math.round(W*.15)+i,Math.round(H*.09)+y,1,1)}
 let h=hz-8;for(let i=0;i<W;i++){h+=R()<.5?-1:1;if(R()<.08)h-=3;if(R()<.08)h+=3;h=clamp(h,hz-26,hz);x.fillStyle='#1a0a22';x.fillRect(i,h,1,H-h)}
 for(let k=0;k<7;k++){const sx=Math.round(R()*W),sh=Math.round(14+R()*36),sw=3+Math.round(R()*4);for(let y=0;y<sh;y++){const ww=Math.max(1,Math.round(sw*(1-y/sh*.8)));x.fillStyle='#24092b';x.fillRect(sx-(ww>>1),hz-y,ww,1)}x.fillStyle='#7cff4f';if(R()<.7)x.fillRect(sx,hz-sh+4,1,1);x.fillStyle='#ff5fae';x.fillRect(sx-1,hz-(sh>>1),1,1)}
 for(let y=hz;y<H;y++)for(let i=0;i<W;i++){const n=hsh(i,y);x.fillStyle=n>.97?'#7a2a72':n>.8?'#3a0d3c':y-hz<3?'#561a57':'#2a0a2e';x.fillRect(i,y,1,1)}
 for(let k=0;k<14;k++){const ex=R()*W,ey=hz+4+R()*(H-hz-10);x.fillStyle='#d8c9a0';x.fillRect(ex|0,ey|0,2,3);x.fillStyle='#7cff4f';x.fillRect((ex|0),(ey|0)+1,1,1)}
 logoCv=buildLogo(clamp(Math.floor((W-14)/35),2,6));logoSh=tintC(logoCv,'#6b1f5e')}
function drawTitleBg(dt){if(!titleBg||titleBg.k!==W+'x'+H+'@'+UIQ)buildTitleBg();ctx.drawImage(titleBg,0,0,W,H);if(UIQ>1)uiTitleFx();
 ctx.globalCompositeOperation='lighter';for(const s of TSP){s.y-=s.v*dt;s.p+=dt;if(s.y<0){s.y=H;s.x=Math.random()*W}ctx.globalAlpha=.4+.3*Math.sin(s.p*2);ctx.fillStyle=s.v>7?'#7cff4f':'#ff5fae';ctx.fillRect((s.x+Math.sin(s.p)*3)%W|0,s.y|0,1,1)}ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 TSHIP.t-=dt;if(TSHIP.t<0){TSHIP.x+=dt*45;TSHIP.y+=dt*9;dS('dropship',0,TSHIP.x,TSHIP.y,false);part(TSHIP.x-11,TSHIP.y-5,-20,0,.3,'#ffc23d',1,1,0);if(TSHIP.x>W+30){TSHIP.x=-30;TSHIP.y=H*.25+Math.random()*H*.2;TSHIP.t=6+Math.random()*6}}
 partsUpd(dt);ctx.globalCompositeOperation='lighter';partsDraw(0,0,true);ctx.globalCompositeOperation='source-over'}
function drawLogo(y){const lx=(W-logoCv.width)>>1;if(uiDrawLogo(lx,y,(logoCv.width-2)/35))return logoCv.height;const bob=Math.round(Math.sin(NOW*1.5));ctx.drawImage(logoSh,lx+2,y+2+bob);ctx.drawImage(logoCv,lx,y+bob);return logoCv.height}
