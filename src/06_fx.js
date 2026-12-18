// ===================== FX: particles, projectiles, decals =====================
const NP=900,PX=new Float32Array(NP),PY=new Float32Array(NP),PVX=new Float32Array(NP),PVY=new Float32Array(NP),PL=new Float32Array(NP),PML=new Float32Array(NP),PGR=new Float32Array(NP),PSZ=new Uint8Array(NP),PTY=new Uint8Array(NP),PC=new Array(NP).fill('#fff');let pHead=0;
// type 0 normal, 1 additive glow. While the space layer simulates (SPX, 07s_space) these fx calls go to the orbit fx lists.
function part(x,y,vx,vy,life,col,size,type,grav){if(SPX){spPart(x,y,vx,vy,life,col,size,type===1);return}const i=pHead;pHead=(pHead+1)%NP;PX[i]=x;PY[i]=y;PVX[i]=vx;PVY[i]=vy;PL[i]=life;PML[i]=life;PC[i]=col;PSZ[i]=size||1;PTY[i]=type||0;PGR[i]=grav||0}
function partsUpd(dt){for(let i=0;i<NP;i++){if(PL[i]<=0)continue;PL[i]-=dt;PX[i]+=PVX[i]*dt;PY[i]+=PVY[i]*dt;PVY[i]+=PGR[i]*dt;const dr=1-dt*1.5;PVX[i]*=dr;PVY[i]*=dr}}
function partsDraw(cx,cy,add){if(hwFxOn()){hwPartsDraw(cx,cy,add);return}const hd=hdOn(),hs=hd?.62:1,vt=fogView();for(let i=0;i<NP;i++){if(PL[i]<=0||(PTY[i]===1)!==add)continue;let x=PX[i]-cx,y=PY[i]-cy;if(x<VX0-4||y<VY0-4||x>VX1+4||y>VY1+4)continue;if(vt>=0&&!fogSees(vt,PX[i],PY[i]))continue;
 let s=PL[i]<PML[i]*.3&&PSZ[i]>1?PSZ[i]-1:PSZ[i];ctx.fillStyle=PC[i];if(add)ctx.globalAlpha=Math.min(1,PL[i]/PML[i]*1.6);if(hd){s*=hs;x-=s*.2;y-=s*.2}else{x|=0;y|=0}ctx.fillRect(x,y,s,s)}if(add)ctx.globalAlpha=1}
// ---- projectiles ----
const NQ=400,QX=new Float32Array(NQ),QY=new Float32Array(NQ),QSX=new Float32Array(NQ),QSY=new Float32Array(NQ),QTX=new Float32Array(NQ),QTY=new Float32Array(NQ),QT=new Float32Array(NQ),QD=new Float32Array(NQ),QA=new Float32Array(NQ),QDM=new Float32Array(NQ),QSP=new Float32Array(NQ),QTM=new Uint8Array(NQ),QK=new Uint8Array(NQ),QL=new Uint8Array(NQ),QPI=new Uint8Array(NQ),QOX=new Float32Array(NQ),QOY=new Float32Array(NQ);
const QTG=new Array(NQ).fill(null),QSRC=new Array(NQ).fill(null);let qHead=0;
const PK={acid:[1,95,5],dart:[2,135,0],spore:[3,75,5],glob:[4,72,16],bullet:[5,240,0],shell:[6,110,9]};
function fireProj(e,t,pr,dmg,spl,pierce){const k=PK[pr]||PK.bullet;let i=-1;for(let n=0;n<NQ;n++){const j=(qHead+n)%NQ;if(!QL[j]){i=j;break}}if(i<0)return;qHead=(i+1)%NQ;
 const sx=e.x+e.face*(e.r*.6),sy=e.y-3-e.z-(e.type==='queen'?e.r*.6:0),tx=t.x+(spl?grr(-2,2):0),ty=t.y-2-t.z,d=Math.sqrt(dd(sx,sy,tx,ty));
 QL[i]=1;QK[i]=k[0];QX[i]=QOX[i]=QSX[i]=sx;QY[i]=QOY[i]=QSY[i]=sy;QTX[i]=tx;QTY[i]=ty;QT[i]=0;QD[i]=Math.max(.06,d/k[1]);QA[i]=k[2]*Math.min(1,d/40);QDM[i]=dmg;QSP[i]=spl;QTM[i]=e.t;QPI[i]=pierce||0;
 QTG[i]=spl?null:t;QSRC[i]=e;if(spl&&t.z>3)QTG[i]=t}
function projUpd(dt){for(let i=0;i<NQ;i++){if(!QL[i])continue;const t=QTG[i];if(t&&!t.dead&&!t.hid){QTX[i]=t.x;QTY[i]=t.y-2-t.z}
 QT[i]+=dt/QD[i];const p=Math.min(1,QT[i]);QOX[i]=QX[i];QOY[i]=QY[i];QX[i]=lerp(QSX[i],QTX[i],p);QY[i]=lerp(QSY[i],QTY[i],p)-Math.sin(p*Math.PI)*QA[i];
 const k=QK[i];if((k===1||k===4)&&Math.random()<.5)part(QX[i],QY[i],rr(-4,4),rr(-2,6),.3,k===4?'#2fa83f':'#7cff4f',1,0,20);if(k===3&&Math.random()<.4)part(QX[i],QY[i],0,0,.25,'#d4ff9a',1,1,0);
 if(QT[i]<1)continue;QL[i]=0;const x=QTX[i],y=QTY[i],src=QSRC[i];QSRC[i]=null;QTG[i]=null;
 if(QSP[i]>0){blast(x,y+2,QSP[i],QDM[i],QTM[i],src&&!src.dead?src:null,k===3&&t&&t.z>3);if(k===6){fxBoom(x,y,QSP[i]*.8);sfx('boom',x,y)}else{fxAcidSplash(x,y,QSP[i]);sfx('splat',x,y)}}
 else if(t&&!t.dead&&!t.hid){hurt(t,QDM[i],src&&!src.dead?src:null,QPI[i]);if(QTM[i]===0){for(let n=0;n<4;n++)part(x,y,rr(-25,25),rr(-25,10),.35,k===2?'#a46ad6':'#7cff4f',1,0,60)}else{part(x,y,rr(-15,15),rr(-15,15),.15,'#ffc23d',1,1,0);hwFx(5,x,y,2.5,.14);sfx('hit',x,y)}}
 else{part(x,y,0,0,.3,QTM[i]?'#ffc23d':'#7cff4f',1,0,0)}}}
function projDraw(cx,cy){const vt=fogView(),hi=hwFxOn();for(let i=0;i<NQ;i++){if(!QL[i])continue;const x=(QX[i]-cx)|0,y=(QY[i]-cy)|0;if(x<VX0-6||y<VY0-6||x>VX1+6||y>VY1+6)continue;if(vt>=0&&!fogSees(vt,QX[i],QY[i]))continue;
 if(hi){hwProjDraw(cx,cy,i,QX[i]-cx,QY[i]-cy);continue}// hi-bit tracers and blobs (01g)
 switch(QK[i]){case 1:ctx.fillStyle='#2fa83f';ctx.fillRect(x-1,y-1,2,2);ctx.fillStyle='#d4ff9a';ctx.fillRect(x,y-1,1,1);break;
 case 2:ctx.fillStyle='#a46ad6';ctx.fillRect(x-1,y,2,1);ctx.fillStyle='#ffb3dc';ctx.fillRect(x,y,1,1);break;
 case 3:dImg(glowSpr(3,'#7cff4f'),x-3,y-3);ctx.fillStyle='#d4ff9a';ctx.fillRect(x-1,y-1,2,2);break;
 case 4:ctx.fillStyle='#1f5e2e';ctx.fillRect(x-2,y-1,4,3);ctx.fillStyle='#7cff4f';ctx.fillRect(x-1,y-1,2,2);ctx.fillStyle='#d4ff9a';ctx.fillRect(x-1,y-1,1,1);break;
 case 5:{const ox=(QOX[i]-cx)|0,oy=(QOY[i]-cy)|0;ctx.fillStyle='#ffe14d';ctx.fillRect(x,y,1,1);ctx.fillStyle='#ffc23d';ctx.fillRect((x+ox)>>1,(y+oy)>>1,1,1);break}
 case 6:ctx.fillStyle='#ff7a1a';ctx.fillRect(x-1,y-1,2,2);ctx.fillStyle='#ffe14d';ctx.fillRect(x,y-1,1,1);break}}}
// ---- decals ----
const DEC=[];for(let i=0;i<150;i++)DEC.push({x:0,y:0,t:0,k:0,s:0});let dHead=0;
const decSpr=[];
function buildDecals(){const cols=[['#3e1a3a','#6b1f5e','#8a2a6e'],['#123b1c','#1f5e2e','#2a7a36'],['#0e0a0c','#1c1418','#2a2024'],['#2a1c10','#3e2a16','#5a3c1c']];
 for(let k=0;k<4;k++)for(let v=0;v<3;v++){const s=7+v*2,c=mkCv(s,s),x=cx2d(c),R=mulberry32(k*31+v*7+1);for(let n=0;n<s*2.2;n++){const a=R()*TAU,d=R()*s*.45;x.fillStyle=cols[k][(R()*3)|0];x.fillRect(Math.round(s/2+Math.cos(a)*d),Math.round(s/2+Math.sin(a)*d*.6),1+(R()<.3?1:0),1)}decSpr.push(c)}}
function decal(x,y,k,big){if(SPX)return;const d=DEC[dHead];dHead=(dHead+1)%DEC.length;d.x=x;d.y=y;d.t=big?40:22;d.k=k*3+(big?2:(Math.random()*2|0));d.s=0}
function decUpd(dt){for(const d of DEC)if(d.t>0)d.t-=dt}
function decDraw(cx,cy){const hi=hwFxOn(),q=hi?hiQ():0;for(const d of DEC){if(d.t<=0)continue;if(hi){const c=hwDecSpr(d.k,q),x=d.x-cx-c.lw/2,y=d.y-cy-c.lh/2;if(x<VX0-12||y<VY0-12||x>VX1||y>VY1)continue;ctx.globalAlpha=Math.min(1,d.t/6)*.9;ctx.drawImage(c,hiR(x),hiR(y),c.lw,c.lh);continue}const c=decSpr[d.k];const x=(d.x-cx-c.width/2)|0,y=(d.y-cy-c.height/2)|0;if(x<VX0-12||y<VY0-12||x>VX1||y>VY1)continue;ctx.globalAlpha=Math.min(1,d.t/6)*.85;const h=hdC(c);if(h!==c)ctx.drawImage(h,x,y,c.width,c.height);else ctx.drawImage(c,x,y)}ctx.globalAlpha=1}
// ---- float texts, beams, rings, markers, pings ----
const FT=[];for(let i=0;i<30;i++)FT.push({x:0,y:0,t:0,s:'',c:''});let ftH=0;
function floatT(s,x,y,c){if(SPX){spFloat(s,x,y,c);return}const f=FT[ftH];ftH=(ftH+1)%FT.length;f.x=x;f.y=y;f.t=1.1;f.s=s;f.c=c}
const BM=[];for(let i=0;i<24;i++)BM.push({x0:0,y0:0,x1:0,y1:0,t:0,m:1,c:''});let bmH=0;
function fxBeam(x0,y0,x1,y1,c,t){if(SPX){spBeam(x0,y0,x1,y1,c,t,1);return}const b=BM[bmH];bmH=(bmH+1)%BM.length;b.x0=x0;b.y0=y0;b.x1=x1;b.y1=y1;b.t=t;b.m=t;b.c=c}
const RG=[];for(let i=0;i<16;i++)RG.push({x:0,y:0,r0:0,r1:0,t:0,m:1,c:''});let rgH=0;
function fxRing(x,y,r0,r1,t,c){if(SPX){spRing(x,y,r0,r1,t,c);return}const g=RG[rgH];rgH=(rgH+1)%RG.length;g.x=x;g.y=y;g.r0=r0;g.r1=r1;g.t=t;g.m=t;g.c=c}
const MK=[];for(let i=0;i<8;i++)MK.push({x:0,y:0,t:0,k:0});let mkH=0;
function marker(x,y,k){if(MP.mute)return;const m=MK[mkH];mkH=(mkH+1)%MK.length;m.x=x;m.y=y;m.t=.6;m.k=k}
const PING=[];for(let i=0;i<6;i++)PING.push({x:0,y:0,t:0});let pgH=0;
function ping(x,y){if(SPX)return;const p=PING[pgH];pgH=(pgH+1)%PING.length;p.x=x;p.y=y;p.t=3}
const SHK={t:0,m:0};function shake(m){if(!OPT.shake||SPX||MP.mute===1)return;SHK.t=Math.max(SHK.t,.3);SHK.m=Math.max(SHK.m,m)}
const FLASH={t:0,c:'#fff'};function flash(c,t){FLASH.c=c;FLASH.t=t||.2}
function fxUpd(dt){hwFxUpd(dt);for(const f of FT)if(f.t>0){f.t-=dt;f.y-=dt*12}for(const b of BM)if(b.t>0)b.t-=dt;for(const g of RG)if(g.t>0)g.t-=dt;for(const m of MK)if(m.t>0)m.t-=dt;for(const p of PING)if(p.t>0)p.t-=dt}
function lineDraw(x0,y0,x1,y1){if(hdOn()||hwFxOn()){ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=Math.max(.45,1.2/ZM.z);ctx.beginPath();ctx.moveTo(x0+.5,y0+.5);ctx.lineTo(x1+.5,y1+.5);ctx.stroke();return}x0|=0;y0|=0;x1|=0;y1|=0;const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy;for(let i=0;i<400;i++){ctx.fillRect(x0,y0,1,1);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}}
function circDraw(x,y,r,sq){if(hdOn()||hwFxOn()){ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=Math.max(.4,1.1/ZM.z);ctx.beginPath();ctx.ellipse(x+.5,y+.5,Math.max(.5,r),Math.max(.3,r*(sq||1)),0,0,TAU);ctx.stroke();return}const n=Math.max(8,(r*5)|0);for(let i=0;i<n;i++){const a=i/n*TAU;ctx.fillRect((x+Math.cos(a)*r)|0,(y+Math.sin(a)*r*(sq||1))|0,1,1)}}
function fxDraw(cx,cy){
 const hi=hwFxOn();if(hi)hwBeamsDraw(cx,cy);else// hi-bit beams with a glow and an impact star (01g)
 for(const b of BM){if(b.t<=0)continue;ctx.globalAlpha=Math.min(1,b.t/b.m*1.5);ctx.fillStyle=b.c;lineDraw(b.x0-cx,b.y0-cy,b.x1-cx,b.y1-cy);if(b.t>b.m*.6){ctx.fillStyle='#fff';ctx.fillRect((b.x1-cx)|0,(b.y1-cy)|0,1,1)}}ctx.globalAlpha=1;
 for(const g of RG){if(g.t<=0)continue;const p=1-g.t/g.m;ctx.globalAlpha=1-p*.8;ctx.fillStyle=g.c;if(hi){const r=lerp(g.r0,g.r1,p),u=1/ZM.k;hwRingPx(g.x-cx,g.y-cy,r,u,.6);ctx.globalAlpha*=.35;hwRingPx(g.x-cx,g.y-cy,r*.92,u,.6)}else circDraw(g.x-cx,g.y-cy,lerp(g.r0,g.r1,p),.6)}ctx.globalAlpha=1;
 for(const m of MK){if(m.t<=0)continue;const r=2+m.t*10,c=['#7cff4f','#4fe3ff','#ff3b4a','#ffe14d'][m.k];ctx.fillStyle=c;ctx.globalAlpha=Math.min(1,m.t*3);circDraw(m.x-cx,m.y-cy,r,.55);
  const x=(m.x-cx)|0,y=(m.y-cy)|0;ctx.fillRect(x-1,y,3,1);ctx.fillRect(x,y-1,1,3)}ctx.globalAlpha=1;
 if(hi)hwFxDraw(cx,cy);// explosions, splashes, muzzle flashes, strike columns, hit sparks (01g)
}
// ---- composite effects ----
function fxSplat(x,y,r){hwFx(6,x,y-1,3+r,.3);for(let i=0;i<6+r*2;i++)part(x,y-2,rr(-30,30),rr(-40,5),rr(.3,.7),pick(['#ff5fae','#b8337f','#7cff4f','#6b1f5e']),Math.random()<.3?2:1,0,90);decal(x,y,0,r>4)}
function fxBigSplat(x,y,r){hwFx(6,x,y-2,6+r,.4);for(let i=0;i<40;i++)part(x+rr(-r,r),y-rr(0,r),rr(-40,40),rr(-60,0),rr(.5,1),pick(['#ff5fae','#b8337f','#7a2a72','#d8c9a0']),2,0,90);decal(x,y,0,true);decal(x+4,y+2,0,true)}
function fxHumanDeath(e){if(e.d.bld||e.type==='mech'||e.type==='gunship'||e.type==='dropship'||e.type==='probe'){fxBoom(e.x,e.y-e.z,e.r+4);sfx('boom',e.x,e.y);shake(e.r>6?3:1.5);if(!e.d.fly)decal(e.x,e.y,2,true)}
 else{for(let i=0;i<7;i++)part(e.x,e.y-3,rr(-25,25),rr(-35,0),rr(.3,.6),pick(['#a9c1d9','#5f7d9c','#4fe3ff','#ff3b4a']),1,0,80);decal(e.x,e.y,3,false)}}
function fxBoom(x,y,r){hwFx(1,x,y,r,.95+r*.04);for(let i=0;i<10+r*3;i++){const a=Math.random()*TAU,s=rr(10,40+r*4);part(x,y,Math.cos(a)*s,Math.sin(a)*s-10,rr(.25,.7),pick(['#ffe14d','#ffc23d','#ff7a1a','#a33a10']),Math.random()<.5?2:1,1,0)}
 for(let i=0;i<6;i++)part(x+rr(-r,r),y+rr(-r,r),rr(-8,8),rr(-20,-5),rr(.6,1.2),pick(['#2a2024','#3e2a3a','#1c1418']),2,0,-5);fxRing(x,y,1,r*1.4,.3,'#ffc23d')}
function fxAcidSplash(x,y,r){hwFx(2,x,y,4+r*.6,.35);for(let i=0;i<10+r;i++){const a=Math.random()*TAU,s=rr(10,30+r*2);part(x,y,Math.cos(a)*s,Math.sin(a)*s*.6-8,rr(.3,.6),pick(['#7cff4f','#2fa83f','#d4ff9a']),1,0,40)}decal(x,y+2,1,r>10)}
function fxBurst(x,y){fxAcidSplash(x,y,16);fxRing(x,y,2,18,.35,'#7cff4f');shake(1.5)}
function fxSlash(x,y,f,team){const c=team?'#ffc23d':'#fff1cc';for(let i=0;i<3;i++)part(x+f*(i-1),y-1+i,f*rr(10,30),rr(-10,10),.15,c,1,1,0)}
function fxHatch(x,y){for(let i=0;i<10;i++)part(x,y-2,rr(-20,20),rr(-30,0),rr(.3,.6),pick(['#d8c9a0','#7cff4f','#ff5fae']),1,0,80)}
function fxMorph(x,y){for(let i=0;i<12;i++){const a=i/12*TAU;part(x+Math.cos(a)*7,y+Math.sin(a)*5-3,-Math.cos(a)*14,-Math.sin(a)*10,.5,'#ff5fae',1,1,0)}}
function fxTunnel(x,y){for(let i=0;i<10;i++)part(x+rr(-3,3),y,rr(-20,20),rr(-30,-5),rr(.3,.6),pick(['#3a0d3c','#561a57','#2e2238']),2,0,80)}
function fxStun(o){for(let i=0;i<3;i++)part(o.x+rr(-3,3),o.y-o.r*2-4,rr(-6,6),-6,.8,'#ffb3dc',1,1,0)}
function fxDust(x,y){for(let i=0;i<6;i++)part(x,y,rr(-25,25),rr(-10,0),.4,'#463452',2,0,0)}
function fxMuzzle(e){const x=e.x+e.face*(e.type==='mech'?7:4),y=e.y-3-e.z;hwFx(3,x,y,e.type==='mech'?6:4,.08,e.face);part(x,y,e.face*30,0,.06,'#ffe14d',2,1,0);part(x,y,0,0,.05,'#ffffff',1,1,0)}
function fxFlame(x,y,ang,R){for(let i=0;i<3;i++){const a=ang+rr(-.45,.45),s=rr(R*1.6,R*3);part(x,y,Math.cos(a)*s,Math.sin(a)*s,rr(.2,.38),pick(['#ffe14d','#ffc23d','#ff7a1a','#ff3b4a']),Math.random()<.4?2:1,1,-20)}}
function fxShieldHit(t){part(t.x+rr(-t.r,t.r),t.y-t.z+rr(-8,8),0,0,.25,'#4fe3ff',2,1,0)}
function fxQueenDeath(q){for(let i=0;i<80;i++)part(q.x,q.y-4,rr(-60,60),rr(-80,10),rr(.6,1.4),pick(['#ff5fae','#b8337f','#7cff4f','#ffe14d','#d8c9a0']),2,0,90);fxRing(q.x,q.y,4,90,1.2,'#ff5fae');shake(8);flash('#ff5fae',.4)}
function dnaFly(x,y){}
