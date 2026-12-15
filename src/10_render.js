// ===================== WORLD RENDER =====================
let DRAW=[];
function drawListSync(){let j=0;for(let i=0;i<DRAW.length;i++){const e=DRAW[i];if(!e.dead)DRAW[j++]=e;else e.inD=0}DRAW.length=j;
 for(const e of ENTS)if(!e.inD&&!e.dead){e.inD=1;DRAW.push(e)}
 for(const e of DRAW)e.sk=e.y+(e.z>3?1000+e.z:0)+(e.type==='mother'?5000:0);
 for(let i=1;i<DRAW.length;i++){const e=DRAW[i],k=e.sk;let j=i-1;while(j>=0&&DRAW[j].sk>k){DRAW[j+1]=DRAW[j];j--}DRAW[j+1]=e}}
function blitWorld(img,cx,cy){const sx0=Math.max(0,cx),sy0=Math.max(0,cy),sx1=Math.min(WW,cx+W),sy1=Math.min(WH,cy+H);if(sx1>sx0&&sy1>sy0)ctx.drawImage(img,sx0,sy0,sx1-sx0,sy1-sy0,sx0-cx,sy0-cy,sx1-sx0,sy1-sy0)}
const CSPK=[];for(let i=0;i<24;i++)CSPK.push({x:0,y:0,t:0,m:1});
function renderWorld(dt){const D=G.dir;let sx=0,sy=0;if(SHK.t>0){SHK.t-=dt;sx=(Math.random()-.5)*SHK.m*2;sy=(Math.random()-.5)*SHK.m*2;if(SHK.t<=0)SHK.m=0}
 const cx=Math.round(CAM.x+sx),cy=Math.round(CAM.y+sy),t=G.t;
 ctx.fillStyle='#07030b';ctx.fillRect(0,0,W,H);
 blitWorld(terrCv,cx,cy);blitWorld(creepCv,cx,cy);
 ctx.fillStyle='#2a1838';if(cx<0)ctx.fillRect(-cx-1,0,1,H);if(cx+W>WW)ctx.fillRect(WW-cx,0,1,H);if(cy<0)ctx.fillRect(0,-cy-1,W,1);if(cy+H>WH)ctx.fillRect(0,WH-cy,W,1);
 ctx.globalCompositeOperation='lighter';
 for(const s of CSPK){s.t-=dt;if(s.t<=0){s.x=cx+Math.random()*W;s.y=cy+Math.random()*H;s.m=s.t=rr(.7,1.6);if(!onCreep(s.x,s.y))s.t=-1}if(s.t>0){ctx.globalAlpha=Math.sin(s.t/s.m*Math.PI)*.8;ctx.fillStyle='#ff5fae';ctx.fillRect((s.x-cx)|0,(s.y-cy)|0,1,1)}}
 for(const p of MAP.pools){for(let k=0;k<3;k++){const a=NOW*(.6+k*.3)+k*2,x=(p.x+Math.cos(a)*p.rx*.6-cx)|0,y=(p.y+Math.sin(a*1.3)*p.ry*.5-cy)|0;ctx.globalAlpha=.5+.4*Math.sin(NOW*3+k);ctx.fillStyle='#d4ff9a';ctx.fillRect(x,y,1,1)}}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 decDraw(cx,cy);
 for(const n of G.fungus){const x=n.x-cx,y=n.y-cy;if(x<-10||x>W+10||y<-12||y>H+10)continue;const r=n.amt/n.max,nm=r>.6?'fungus2':r>.3?'fungus1':n.amt>=3?'fungus0':'fungusX';
  if(n.amt>=3){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.3+.15*Math.sin(NOW*2+n.x);ctx.drawImage(glowSpr(7,'#7cff4f'),(x-7)|0,(y-9)|0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
  dS(nm,((NOW*1.5+n.x)|0)%2,x,y+3,false)}
 for(const s of D.strikes){const x=s.x-cx,y=s.y-cy,p=s.t/2.7;ctx.fillStyle=((NOW*8)|0)%2?'#ff3b4a':'#ffc23d';circDraw(x,y,s.r,.6);circDraw(x,y,Math.max(1,s.r*p),.6);ctx.fillRect((x-s.r-3)|0,y|0,5,1);ctx.fillRect((x+s.r-1)|0,y|0,5,1);ctx.fillRect(x|0,(y-4)|0,1,9);
  ctx.globalAlpha=.25*(1-p);ctx.fillRect((x-2)|0,0,5,y|0);ctx.globalAlpha=1}
 if(D.plan)for(const g of D.plan.groups){const x=g.lx-cx,y=g.ly-cy;ctx.fillStyle=((NOW*4)|0)%2?'#ff3b4a':'#8a1424';circDraw(x,y,9,.6);ctx.fillRect((x-3)|0,y|0,7,1);ctx.fillRect(x|0,(y-2)|0,1,5);txt(Math.ceil(D.tm)+'',x,y-12,'#ff3b4a',1,1,UIC.sh)}
 if(G.rally){const x=G.rally.x-cx,y=G.rally.y-cy;ctx.fillStyle='#ffe14d';circDraw(x,y,3,.6);dS('flag',0,x+2,y,false)}
 drawListSync();
 for(const e of DRAW)drawUnder(e,cx,cy);
 for(const e of DRAW)drawEnt(e,cx,cy,t);
 projDraw(cx,cy);partsDraw(cx,cy,false);ctx.globalCompositeOperation='lighter';partsDraw(cx,cy,true);ctx.globalCompositeOperation='source-over';
 fxDraw(cx,cy);
 for(const e of DRAW)drawBars(e,cx,cy);
 if(UI.place){const d=DEF[UI.place],x=UI.px-cx,y=UI.py-cy;ctx.globalAlpha=.55+.2*Math.sin(NOW*6);dS(UI.place,0,x,y+Math.round(d.r*.5)+1,false);ctx.globalAlpha=1;ctx.fillStyle=UI.pok?'#7cff4f':'#ff3b4a';circDraw(x,y,d.r+3,.6);
  if(d.rng){ctx.globalAlpha=.45;circDraw(x,y,d.rng,.75);ctx.globalAlpha=1}if(d.creep){ctx.globalAlpha=.3;ctx.fillStyle='#ff5fae';circDraw(x,y,d.creep,.87);ctx.globalAlpha=1}}
 if(PT.mode==='box'){const x0=Math.min(PT.sx,PT.x)|0,y0=Math.min(PT.sy,PT.y)|0,w=Math.abs(PT.x-PT.sx)|0,h=Math.abs(PT.y-PT.sy)|0;ctx.globalAlpha=.15;ctx.fillStyle='#7cff4f';ctx.fillRect(x0,y0,w,h);ctx.globalAlpha=1;rectO(x0,y0,Math.max(1,w),Math.max(1,h),'#7cff4f')}
 if(PT.mode==='pend'&&!PT.moved){const p=(performance.now()-PT.t0)/320;if(p>.35){ctx.fillStyle='#7cff4f';circDraw(PT.sx,PT.sy,2+p*6,1)}}
 if(D.plan)for(const g of D.plan.groups)edgeArrow(g.lx,g.ly,'#ff3b4a');
 for(const p of PING)if(p.t>0)edgeArrow(p.x,p.y,'#ffe14d');
 if(FLASH.t>0){FLASH.t-=dt;ctx.globalAlpha=Math.min(.7,FLASH.t*2);ctx.fillStyle=FLASH.c;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1}}
function edgeArrow(wx,wy,col){const sx=wx-CAM.x,sy=wy-CAM.y,top=L.viewT+8,bot=L.viewB-8;if(sx>=6&&sx<=W-6&&sy>=top&&sy<=bot)return;
 const mx=W/2,my=(top+bot)/2,dx=sx-mx,dy=sy-my,k=Math.min((W/2-8)/Math.max(.001,Math.abs(dx)),((bot-top)/2)/Math.max(.001,Math.abs(dy))),ax=(mx+dx*k)|0,ay=(my+dy*k)|0;
 if(((NOW*4)|0)%2)return;const a=Math.atan2(dy,dx),ux=Math.cos(a),uy=Math.sin(a);ctx.fillStyle=UIC.sh;ctx.fillRect(ax-3,ay-3,7,7);ctx.fillStyle=col;
 for(let i=0;i<4;i++){const w=3-i;for(let j=-w;j<=w;j++)ctx.fillRect((ax+ux*(i-1)-uy*j*.6)|0,(ay+uy*(i-1)+ux*j*.6)|0,1,1)}}
function drawUnder(e,cx,cy){if(e.hid)return;const x=e.x-cx,y=e.y-cy;if(x<-60||x>W+60||y<-40||y>H+40)return;
 if(e.type==='mother'){ctx.drawImage(ellSpr(44,9,'#000000',false,.3),(x-44)|0,(y-9)|0);return}
 if(!e.d.bld){if(e.z>3)ctx.drawImage(ellSpr(Math.max(2,e.r),Math.max(1,(e.r*.4)|0),'#000000',false,.22),(x-Math.max(2,e.r))|0,(y-Math.max(1,(e.r*.4)|0))|0);
  else{const rx=e.r+1,ry=Math.max(1,(e.r*.45)|0);ctx.drawImage(ellSpr(rx,ry,'#000000',false,.35),(x-rx)|0,(y-ry+1)|0)}}
 if(e.sel||UI.info===e){const rx=e.r+(e.d.bld?4:2),ry=Math.ceil(rx*.55),c=e.t===0?'#7cff4f':'#ff3b4a';ctx.drawImage(ellSpr(rx,ry,c,true,1),(x-rx)|0,(y-ry+1)|0)}}
function drawEnt(e,cx,cy,t){if(e.hid||e.dead)return;const x=e.x-cx,y=e.y-cy;if(x<-70||x>W+70||y<-60||y>H+70)return;const left=e.face<0,wh=e.fl>0;
 switch(e.type){
 case'mother':drawMother(e,x,y,t);return;
 case'dropship':{const yy=y-e.z;dS('dropship',e.ph==='unload'?1:0,x,yy+5,left,wh);if(RUN&&e.z>1&&Math.random()<.8){part(e.x-6,e.y-e.z+5,rr(-5,5),rr(10,25),.2,pick(['#ff7a1a','#ffc23d']),1,1,0);part(e.x+6,e.y-e.z+5,rr(-5,5),rr(10,25),.2,pick(['#ff7a1a','#ffc23d']),1,1,0)}return}
 case'turret':{dS('turret',0,x,y+3,false,wh);const tg=e.tgt;let a=e.face<0?Math.PI:0;if(tg&&!tg.dead)a=Math.atan2(tg.y-e.y,tg.x-e.x);ctx.fillStyle='#a9c1d9';for(let i=1;i<6;i++)ctx.fillRect((x+Math.cos(a)*i)|0,(y-3+Math.sin(a)*i*.7)|0,1,1);return}
 case'pylon':{dS('pylon',((t*5+e.id)|0)%2,x,y+3,false,wh);const m=ENTS.find(o=>o.type==='mother'&&!o.dead);if(m&&((t*12+e.id)|0)%3){ctx.globalAlpha=.4;ctx.fillStyle='#4fe3ff';lineDraw(x,y-14,m.x-cx+(e.x<m.x?-20:20),m.y-m.z-cy+8);ctx.globalAlpha=1}return}
 }
 if(e.d.bld){const n=SPR[e.type].f.length,fr=e.type==='heart'?((t*2.2)|0)%4:((t*2+e.id)|0)%n,fy=y+Math.round(e.r*.5)+1;
  if(e.prog<1){ctx.globalAlpha=.35+.45*e.prog;dS(e.type,0,x,fy,false,wh);ctx.globalAlpha=1;ctx.fillStyle=e.t===0?'#d8c9a0':'#4fe3ff';const s=SPR[e.type];
   for(let i=0;i<5;i++){const a=i*1.3+t,r=s.w*.4;ctx.fillRect((x+Math.cos(a)*r)|0,(fy-s.h*.5+Math.sin(a)*s.h*.35)|0,1,1)}return}
  if(e.type==='tower'||e.type==='heart'||e.type==='pool'){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.25+.12*Math.sin(t*3+e.id);const g=e.type==='tower'?glowSpr(6,'#7cff4f'):glowSpr(9,'#ff5fae');ctx.drawImage(g,(x-g.width/2)|0,(fy-SPR[e.type].h*.6-g.height/2)|0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
  dS(e.type,fr,x,fy,e.t===1?false:false,wh);return}
 let name=e.t===0?sprName(e):e.type,fr=0;const mv=Math.abs(e.vx)+Math.abs(e.vy)>3;
 if(e.type==='egg')fr=((t*1.6+e.id*.3)|0)%2;else if(e.type==='larva')fr=((t*3+e.id)|0)%2;else if(e.type==='cocoon')fr=((t*2+e.id)|0)%2;
 else if(e.d.fly)fr=((t*9+e.id)|0)%2;else if(mv)fr=((t*7+e.id*.37)|0)%2;
 const bob=e.d.fly?Math.round(Math.sin(t*4+e.id)):0,yy=y-e.z+bob;
 if(e.type==='queen'){if(G.lv>=6||G.frz>0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.3+.1*Math.sin(t*4);const g=glowSpr(e.r+6,G.frz>0?'#ff3b4a':'#ffe14d');ctx.drawImage(g,(x-g.width/2)|0,(yy-e.r-g.height/2)|0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}}
 else if(RUN&&G.frz>0&&e.t===0&&((t*6+e.id)|0)%5===0)part(e.x+rr(-2,2),e.y-e.r,0,-10,.3,'#ff3b4a',1,1,0);
 dS(name,fr,x,yy+1,left,wh);
 if(e.type==='drone'&&e.carry>0)ctx.drawImage(SPR.carry.f[0],(x+(left?0:-3))|0,(yy-7)|0);
 if(e.stun>0&&((t*6)|0)%2){ctx.fillStyle='#ffb3dc';ctx.fillRect((x-2)|0,(yy-e.r*2-4)|0,1,1);ctx.fillRect((x+2)|0,(yy-e.r*2-5)|0,1,1)}
 if(e.aim>0&&e.aimT&&!e.aimT.dead){ctx.globalAlpha=.6;ctx.fillStyle='#ff3b4a';lineDraw(x+e.face*3,yy-3,e.aimT.x-cx,e.aimT.y-cy-2-e.aimT.z);ctx.globalAlpha=1}
 if(e.inPool){e.inPool=0;if(RUN&&Math.random()<.3)part(e.x+rr(-2,2),e.y-2,0,-12,.4,'#7cff4f',1,1,0)}}
function drawMother(e,x,y,t){const s=SPR.mother,yy=y-e.z;
 if(e.shield){ctx.globalAlpha=.25+.15*Math.sin(t*5);ctx.fillStyle='#4fe3ff';for(let i=0;i<90;i++){const a=i/90*TAU+t*.3;if(((i+((t*8)|0))%3)===0)continue;ctx.fillRect((x+Math.cos(a)*66)|0,(yy-16+Math.sin(a)*26)|0,1,1)}ctx.globalAlpha=1}
 dS('mother',((t*3)|0)%2,x,yy+4,false,e.fl>0);
 if(!e.shield){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.5+.3*Math.sin(t*10);const g=glowSpr(9,'#ff3b4a');ctx.drawImage(g,(x-9)|0,(yy-23)|0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
 if(RUN&&Math.random()<.5)part(e.x+pick([-48,-28,28,48]),e.y-e.z+2,rr(-4,4),rr(15,30),.25,pick(['#ff7a1a','#ffc23d']),1,1,0)}
function drawBars(e,cx,cy){if(e.hid||e.dead)return;const show=e.sel||e.hurt>0||(e.d.bld&&(e.hp<e.mhp*.995||e.prog<1))||e.type==='mother'||(e.t===1&&e.d.bld);if(!show)return;
 if(e.type==='egg'&&!e.sel&&e.hurt<=0)return;const x=e.x-cx,y=e.y-cy;if(x<-30||x>W+30||y<-60||y>H+20)return;
 const w=e.type==='mother'?60:e.d.bld?e.r*2+2:Math.max(6,e.r*2+1),top=e.type==='mother'?y-e.z-42:y-e.z-(e.d.bld?e.r*1.7+7:e.r*2+6),bx=(x-w/2)|0,by=top|0,f=clamp(e.hp/e.mhp,0,1);
 ctx.fillStyle=UIC.sh;ctx.fillRect(bx-1,by-1,w+2,4);ctx.fillStyle=e.t===0?'#2a0a1a':'#0a1a2a';ctx.fillRect(bx,by,w,2);
 ctx.fillStyle=e.shield?'#4fe3ff':f>.55?(e.t===0?'#7cff4f':'#4fe3ff'):f>.28?'#ffc23d':'#ff3b4a';ctx.fillRect(bx,by,Math.max(1,Math.ceil(w*f)),2);
 if(e.prog<1){ctx.fillStyle='#ffe14d';ctx.fillRect(bx,by+3,Math.ceil(w*e.prog),1)}
 else if(e.type==='cocoon'&&e.into){ctx.fillStyle='#ffe14d';ctx.fillRect(bx,by+3,Math.ceil(w*(1-e.tm/DEF[e.into].mt)),1)}}
// ===================== TITLE ART =====================
let titleBg=null,logoCv=null,logoSh=null;const TSP=[];for(let i=0;i<40;i++)TSP.push({x:Math.random()*400,y:Math.random()*600,v:rr(3,10),p:Math.random()*6});
const TSHIP={x:-40,y:60,t:3};
function buildLogo(s){const str='XENOBROOD',w=(str.length*4-1)*s,h=5*s+4*s,P=new Painter(w,h),R=mulberry32(11);
 for(let i=0;i<str.length;i++){const g=FG[str[i]];for(let r=0;r<5;r++){const b=g.charCodeAt(r)-48,nb=r<4?g.charCodeAt(r+1)-48:0;for(let k=0;k<3;k++){if(!(b&(4>>k)))continue;const ox=(i*4+k)*s,oy=r*s;
  for(let yy=0;yy<s;yy++)for(let xx=0;xx<s;xx++){let ch=r===0?(yy===0?'A':'a'):r===4?(yy>=s-1?'g':'G'):'a';if(xx===0&&r>0&&r<4)ch='A';if(r===3&&yy===s-1)ch='G';P.px(ox+xx,oy+yy,ch)}
  if(!(nb&(4>>k))&&R()<.4){const len=1+Math.floor(R()*s*2.2),dx=ox+1+Math.floor(R()*Math.max(1,s-2));for(let d=0;d<len;d++)P.px(dx,oy+s+d,d<len-1?'G':'a');if(R()<.5)P.px(dx,oy+s+len+1,'a')}}}}
 return rowsToCanvas(P.rows(),'#0b0410')}
function buildTitleBg(){titleBg=mkCv(W,H);const x=cx2d(titleBg),R=mulberry32(99),hz=Math.round(H*.7);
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
function drawTitleBg(dt){if(!titleBg||titleBg.width!==W||titleBg.height!==H)buildTitleBg();ctx.drawImage(titleBg,0,0);
 ctx.globalCompositeOperation='lighter';for(const s of TSP){s.y-=s.v*dt;s.p+=dt;if(s.y<0){s.y=H;s.x=Math.random()*W}ctx.globalAlpha=.4+.3*Math.sin(s.p*2);ctx.fillStyle=s.v>7?'#7cff4f':'#ff5fae';ctx.fillRect((s.x+Math.sin(s.p)*3)%W|0,s.y|0,1,1)}ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 TSHIP.t-=dt;if(TSHIP.t<0){TSHIP.x+=dt*45;TSHIP.y+=dt*9;dS('dropship',0,TSHIP.x,TSHIP.y,false);part(TSHIP.x-11,TSHIP.y-5,-20,0,.3,'#ffc23d',1,1,0);if(TSHIP.x>W+30){TSHIP.x=-30;TSHIP.y=H*.25+Math.random()*H*.2;TSHIP.t=6+Math.random()*6}}
 partsUpd(dt);ctx.globalCompositeOperation='lighter';partsDraw(0,0,true);ctx.globalCompositeOperation='source-over'}
function drawLogo(y){const lx=(W-logoCv.width)>>1;const bob=Math.round(Math.sin(NOW*1.5));ctx.drawImage(logoSh,lx+2,y+2+bob);ctx.drawImage(logoCv,lx,y+bob);return logoCv.height}
