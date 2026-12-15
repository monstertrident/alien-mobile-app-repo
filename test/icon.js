// Renders the Home Screen icon (xenobrood-icon.png) from the game's own sprites.
const ROOT = require('path').resolve(__dirname, '..');
const fs = require('fs');
const { chromium } = require('playwright');
const N = 48, SCALE = 22; // 48x48 art pixels, scaled to 1056x1056
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + ROOT + '/xenobrood.html'); await p.waitForTimeout(800);
  const url = await p.evaluate(([N, SCALE]) => XBT.run(`(N,SCALE)=>{
    const c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d');x.imageSmoothingEnabled=false;
    // sky: banded gradient with a checker dither between bands
    const sky=['#3a1760','#30134f','#270f42','#1e0b35','#170828','#11061e'];
    for(let y=0;y<N;y++){const t=y/(N-1)*(sky.length-1),i=Math.floor(t),f=t-i;
      for(let k=0;k<N;k++){const j=(f>.5)!==(((k+y)&1)===1&&Math.abs(f-.5)<.25)?Math.min(i+1,sky.length-1):i;x.fillStyle=sky[j];x.fillRect(k,y,1,1)}}
    // stars
    const st=[[21,4,'#fff'],[28,9,'#b9a6d6'],[35,3,'#fff'],[43,7,'#b9a6d6'],[19,13,'#7a5aa0'],[40,14,'#7a5aa0'],[4,22,'#7a5aa0'],[31,15,'#b9a6d6'],[45,19,'#7a5aa0']];
    for(const s of st){x.fillStyle=s[2];x.fillRect(s[0],s[1],1,1)}
    // ringed planet, top right
    const pcx=10,pcy=11,pr=7;
    for(let y=-pr;y<=pr;y++)for(let k=-pr;k<=pr;k++){const d=k*k+y*y;if(d>pr*pr)continue;const lit=(k+y)<-3;x.fillStyle=d>(pr-1)*(pr-1)?'#1a4a6a':lit?'#7fd4ff':(((k+y)&1)&&(k+y)<0?'#4aa6d6':'#2d7aa8');x.fillRect(pcx+k,pcy+y,1,1)}
    // tilted oval ring: the back half hides behind the planet, the front half crosses it
    const seen={};for(let a=0;a<Math.PI*2;a+=.02){const ex=Math.cos(a)*11.5,ey=Math.sin(a)*3,rx=Math.round(pcx+ex),ry=Math.round(pcy+1+ey+ex*.3),k=rx+','+ry;if(seen[k])continue;seen[k]=1;
      const back=Math.sin(a)<0,inDisk=(rx-pcx)*(rx-pcx)+(ry-pcy)*(ry-pcy)<=pr*pr;if(back&&inDisk)continue;x.fillStyle=back?'#5fb0d6':'#bff0ff';x.fillRect(rx,ry,1,1)}
    // hive ground: creep mound with veins
    for(let k=0;k<N;k++){const h=Math.round(N-10+Math.sin(k*.35)*1.2+Math.cos(k*.9)*.6);
      for(let y=h;y<N;y++){x.fillStyle=y===h?'#c25fd6':y===h+1?'#7a2a8c':(((k*7+y*3)%11)===0?'#9a3aa8':'#4a1758');x.fillRect(k,y,1,1)}}
    // glowing fungus
    for(const [fx,fy] of [[4,38],[45,38],[8,42]]){x.fillStyle='#1d5a17';x.fillRect(fx-1,fy,3,1);x.fillStyle='#7cff4f';x.fillRect(fx,fy-1,1,1);x.fillStyle='#d4ff9a';x.fillRect(fx,fy-2,1,1)}
    // sprite with a soft acid-green rim so it pops off the background
    function glowDraw(img,dx,dy,col,a){const t=document.createElement('canvas');t.width=img.width;t.height=img.height;const g=t.getContext('2d');g.drawImage(img,0,0);g.globalCompositeOperation='source-in';g.fillStyle=col;g.fillRect(0,0,t.width,t.height);
      x.globalAlpha=a;for(const [ox,oy] of [[1,0],[-1,0],[0,1],[0,-1]])x.drawImage(t,dx+ox,dy+oy);x.globalAlpha=1;x.drawImage(img,dx,dy)}
    // the queen, slightly left, head (facing right) watching over her eggs
    const q=SPR.queen6.f[0],qx=4,qy=N-q.height-8;
    x.fillStyle='rgba(124,255,79,.18)';x.fillRect(qx+3,qy+q.height-1,q.width-6,2);
    glowDraw(q,qx,qy,'#7cff4f',.55);
    // crown on her head (head spans sprite x 21-29)
    const cr=SPR.i_crown.f[0];glowDraw(cr,qx+22,qy-5,'#ffe14d',.45);
    // two glowing eggs at her feet, front right
    const egg=SPR.egg.f[0];glowDraw(egg,34,N-15,'#7cff4f',.45);glowDraw(egg,39,N-13,'#7cff4f',.45);
    const big=document.createElement('canvas');big.width=big.height=N*SCALE;const bx=big.getContext('2d');bx.imageSmoothingEnabled=false;bx.drawImage(c,0,0,N*SCALE,N*SCALE);
    return big.toDataURL('image/png')}`, [N, SCALE]), [N, SCALE]);
  fs.writeFileSync(ROOT + '/xenobrood-icon.png', Buffer.from(url.split(',')[1], 'base64'));
  console.log('icon written', N * SCALE + 'px');
  await b.close();
})();
