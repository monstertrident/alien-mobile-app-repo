// ===================== 09e_uititle: TITLE SCREEN AND LOGO AT THE FINE GRID =====================
// With UIQ>1 the title backdrop is painted once per screen size at UIQ x UIQ pixels per UI pixel: a dithered dusk sky with
// nebula clouds and glinting stars, a banded ringed gas giant with an atmosphere halo, a cratered moon, three layers of alien
// ridges fading into horizon fog, ribbed hive spires with glowing tips, a creep plain laced with glowing veins, and leathery
// eggs. The logo keeps its old footprint (logoCv sets the layout) but is drawn from a fine canvas: beveled slime letters,
// glossy drips, a dark rim and a magenta drop shadow, with a shine that sweeps across now and then. The animation on top
// (twinkles, pulsing tips and egg slits, a rare shooting star) is a few dozen fills per frame.

// smooth value noise 0..1 (deterministic, lattice from hsh)
function uiVN(x,y,s){const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
 const a=hsh(xi+s*131,yi),b=hsh(xi+1+s*131,yi),c=hsh(xi+s*131,yi+1),d=hsh(xi+1+s*131,yi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
function uiSS(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
// a ramp lookup with ordered dither: v 0..1 over the colour list P (arrays)
function uiRamp(P,v,X,Y){const f=clamp(v,0,1)*(P.length-1),i=Math.floor(f);return P[Math.min(P.length-1,i+(f-i>uiBay(X,Y)?1:0))]}
// a soft round glow sprite in colour col (32x32, radial)
function uiGlow(col){return uiGet('glow'+col,()=>{const c=mkCv(32,32),x=c.getContext('2d'),g=x.createRadialGradient(16,16,0,16,16,16),k=uiC(col).slice(0,3).join(',');
 g.addColorStop(0,'rgba('+k+',.9)');g.addColorStop(.3,'rgba('+k+',.45)');g.addColorStop(.65,'rgba('+k+',.12)');g.addColorStop(1,'rgba('+k+',0)');x.fillStyle=g;x.fillRect(0,0,32,32);return c})}

const UIT={tw:[],sp:[],eg:[]};// twinkling stars, spire tips, egg slits (UI coordinates) for the animation
function uiTitleBg(W,H,q){const w=W*q,h=H*q,U=new UB(w,h),D=U.d,R=mulberry32(99),hzU=Math.round(H*.7),hz=hzU*q,L=[-.62,-.55,.56];
 UIT.tw=[];UIT.sp=[];UIT.eg=[];
 const put=(X,Y,c)=>{const i=(Y*w+X)*4;D[i]=c[0];D[i+1]=c[1];D[i+2]=c[2];D[i+3]=255};
 const mix=(c,k,a)=>[c[0]+(k[0]-c[0])*a,c[1]+(k[1]-c[1])*a,c[2]+(k[2]-c[2])*a];
 // ---- sky with nebula clouds (noise sampled on the UI grid, interpolated at the fine grid) ----
 const sky=['#07030b','#0b0412','#10061a','#170822','#200b2c','#2b0f36','#3a1442','#4a1a50'].map(uiC),gw=W+2,N1=new Float32Array(gw*(hzU+2)),N2=new Float32Array(gw*(hzU+2));
 for(let y=0;y<=hzU+1;y++)for(let x=0;x<=W+1;x++){const i=y*gw+x;N1[i]=uiVN(x/42,y/24,11)*.62+uiVN(x/14,y/8,23)*.28+uiVN(x/5,y/4,29)*.1;N2[i]=uiVN(x/50+7,y/30,37)*.7+uiVN(x/16,y/10,41)*.3}
 const MAG=uiC('#7a2366'),TEA=uiC('#1d4f6e'),RIM=uiC('#c44a9a');
 const SKY=new Uint8Array(sky.length*3);sky.forEach((c,i)=>{SKY[i*3]=c[0];SKY[i*3+1]=c[1];SKY[i*3+2]=c[2]});const NS=sky.length-1;
 for(let Y=0;Y<hz;Y++){const t=Y/hz,fy=Y/q,yi=Math.floor(fy),yf=fy-yi,wg=Math.sin(Math.min(1,t*1.15)*Math.PI)*.95,fs=t*.92*NS,si=Math.floor(fs),sf=fs-si;
  for(let X=0;X<w;X++){const fx=X/q,xi=Math.floor(fx),xf=fx-xi,i0=yi*gw+xi;
   const n1=(N1[i0]*(1-xf)+N1[i0+1]*xf)*(1-yf)+(N1[i0+gw]*(1-xf)+N1[i0+gw+1]*xf)*yf,n2=(N2[i0]*(1-xf)+N2[i0+1]*xf)*(1-yf)+(N2[i0+gw]*(1-xf)+N2[i0+gw+1]*xf)*yf;
   const b=HPB[(Y&3)*4+(X&3)]/16+1/32,k=Math.min(NS,si+(sf>b?1:0))*3;let r=SKY[k],g=SKY[k+1],bl=SKY[k+2];
   const m=Math.floor((uiSS(.5,.82,n1)*.5*wg)*6+b)/6,tl=Math.floor((uiSS(.58,.86,n2)*.42*wg)*6+b)/6,co=n1>.8?Math.floor(uiSS(.8,.95,n1)*.3*wg*6+b)/6:0;
   if(m>0){r+=(MAG[0]-r)*m;g+=(MAG[1]-g)*m;bl+=(MAG[2]-bl)*m}if(tl>0){r+=(TEA[0]-r)*tl;g+=(TEA[1]-g)*tl;bl+=(TEA[2]-bl)*tl}if(co>0){r+=(RIM[0]-r)*co;g+=(RIM[1]-g)*co;bl+=(RIM[2]-bl)*co}// brighter cores
   const o=(Y*w+X)*4;D[o]=r;D[o+1]=g;D[o+2]=bl;D[o+3]=255}}
 // ---- stars ----
 const SC=['#8f7aae','#8f7aae','#b9a8d6','#ffb3dc','#c9f8ff','#ffffff'].map(uiC);
 for(let k=0,n=Math.round(W*H/55);k<n;k++){const X=(R()*w)|0,Y=(Math.pow(R(),1.25)*hz*.92)|0,c=SC[(R()*SC.length)|0],a=.25+R()*.75,br=R();
  U.px(X,Y,c,a);if(br>.965&&q>1){U.px(X-1,Y,c,a*.45);U.px(X+1,Y,c,a*.45);U.px(X,Y-1,c,a*.45);U.px(X,Y+1,c,a*.45);
   if(br>.985){for(let s=2;s<=q+1;s++){const f=a*.4*(1-s/(q+2));U.px(X-s,Y,c,f);U.px(X+s,Y,c,f);U.px(X,Y-s,c,f);U.px(X,Y+s,c,f)}}
   if(UIT.tw.length<36)UIT.tw.push([X/q,Y/q,R()*7,1.5+R()*2.5,uiHex(c)])}}
 // ---- the moon: cratered, crescent lit, with a faint halo ----
 {const mx=Math.round(W*.15)*q,my=Math.round(H*.09)*q,mr=Math.max(4,Math.round(W*.04))*q,MP=['#1e0619','#3a0d2e','#6b1f5e','#a02e74','#d04f98','#f08cc4','#ffd9ec'].map(uiC),cr=[];
  for(let k=0;k<6;k++){const a=R()*TAU,d=Math.sqrt(R())*.7;cr.push([Math.cos(a)*d,Math.sin(a)*d,.12+R()*.18])}
  U.ell(mx,my,mr*1.45,mr*1.45,(nx,ny,d)=>[208,79,152,.16*(1-d)]);
  for(let Y=my-mr;Y<=my+mr;Y++)for(let X=mx-mr;X<=mx+mr;X++){const nx=(X+.5-mx)/mr,ny=(Y+.5-my)/mr,d2=nx*nx+ny*ny;if(d2>1)continue;const nz=Math.sqrt(1-d2);
   let lam=nx*L[0]+ny*L[1]+nz*L[2];for(const[cx,cy,r]of cr){const ex=(nx-cx)/r,ey=(ny-cy)/r,e=ex*ex+ey*ey;if(e<1)lam+=(ex*L[0]+ey*L[1])*-.5*(1-e)+(e>.7?.08:-.05)}
   const v=clamp(lam,0,1)*.95+.04+(uiVN(nx*5,ny*5,17)-.5)*.12;if(X>=0&&Y>=0&&X<w&&Y<h)put(X,Y,uiRamp(MP,v,X,Y))}}
 // ---- the ringed gas giant ----
 {const pc=Math.round(W*.74)*q,pcy=Math.round(H*.17)*q,pr=Math.round(W*.2)*q,rx=pr*1.75,ry=pr*.28,sh=pr*.15;
  const PP=['#0a1020','#0e1626','#121c30','#1a2a44','#1d3048','#2a4a66','#3d6f8a','#5a92ae','#7cc0da','#b5e6f5'].map(uiC),RC=uiC('#9ad7ec'),HA=uiC('#6aa8c4');
  const ring=(dx,dy)=>{const u=dx/rx,v=(dy+u*sh)/ry,re=Math.sqrt(u*u+v*v);if(re<.66||re>1)return null;
   let a=re<.75?.3:re<.775?0:re<.9?.78:re<.915?.06:.55;a*=.82+hsh(Math.round(re*520),3)*.3;if(a<=0)return null;const lit=.72+.4*clamp(-u,-.6,1);return[v>0,a,lit,u]};
  const x0=Math.max(0,Math.floor(pc-rx-2)),x1=Math.min(w-1,Math.ceil(pc+rx+2)),y0=Math.max(0,Math.floor(pcy-pr*1.12)),y1=Math.min(h-1,Math.ceil(pcy+pr*1.12));
  for(let Y=y0;Y<=y1;Y++)for(let X=x0;X<=x1;X++){const dx=X+.5-pc,dy=Y+.5-pcy,d=Math.sqrt(dx*dx+dy*dy),rg=ring(dx,dy);
   const drawRing=()=>{if(!rg)return;const[,a,lit]=rg;const lv=Math.floor(clamp(lit,0,1.2)*4+uiBay(X,Y))/4;U.px(X,Y,[RC[0]*lv,RC[1]*lv,RC[2]*lv,1],a)};
   if(d<pr){const nx=dx/pr,ny=dy/pr,nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny)),lam=Math.max(0,nx*L[0]+ny*L[1]+nz*L[2]);
    const lat=ny*.996+nx*.085,tur=uiVN(nx*3.2+4,lat*9,5)*.7+uiVN(nx*9,lat*26,6)*.3,band=Math.sin(lat*10.5+tur*2.4)*.5+.5,fine=Math.sin(lat*34+tur*3)*.5+.5;
    let v=(.3+.5*band+.12*fine)*(.08+.98*lam);
    const sx=(nx-.18)/.2,sy=(lat-.32)/.075,se=sx*sx+sy*sy;if(se<1)v+=.18*(1-se)*lam;// a storm
    v+=Math.pow(1-nz,2.5)*.35*lam;// atmosphere at the limb
    // the ring's shadow on the disc (a band under the front arc)
    const rs=ring(dx+pr*.18,dy-pr*.12);if(rs&&!rs[0]&&rs[1]>.2)v*=.55;
    put(X,Y,uiRamp(PP,v,X,Y));if(rg&&rg[0])drawRing()}
   else{if(rg&&rg[0]===false){// the far half of the ring, behind the planet only where the disc does not cover it
     drawRing()}else if(rg)drawRing();
    if(d<pr*1.12){const f=1-(d-pr)/(pr*.12),dl=-(dx*L[0]+dy*L[1])/d;const a=f*f*(.18+.5*clamp(-dl,0,1));if(a>.01)U.px(X,Y,HA,Math.floor(a*8+uiBay(X,Y))/8)}}}}
 // ---- ridges: far, mid, near (silhouettes with a rim of light), then horizon fog ----
 const ridge=(col,rim,base,amp,sx,sd,spk)=>{const C=uiC(col),RM=uiC(rim);for(let X=0;X<w;X++){const x=X/q;let t=base+amp*uiVN(x/sx,sd,sd)+amp*.32*uiVN(x/(sx*.22),sd+1,sd+3);
   if(spk){const k=Math.floor(x/9),f=x/9-k;if(hsh(k,sd)>.72){const sh2=4+hsh(k,sd+5)*9;t+=Math.max(0,sh2*(1-Math.abs(f-.5)*4))}}
   const top=Math.round(hz-t*q);for(let Y=Math.max(0,top);Y<hz+q;Y++)put(X,Y,Y<top+Math.max(1,q>>1)?RM:C)}};
 ridge('#200a2b','#3d1650',26,22,46,51,0);ridge('#1a0824','#5a1d5e',12,16,24,61,0);
 // fog over the far layers
 {const F=uiC('#4a1a50');for(let Y=Math.max(0,hz-16*q);Y<hz;Y++){const a=Math.pow((Y-(hz-16*q))/(16*q),2)*.55;for(let X=0;X<w;X++)U.px(X,Y,F,Math.floor(a*8+uiBay(X,Y))/8)}}
 // ---- hive spires: curved, ribbed, rim lit, glowing tips and pods ----
 const SB=uiC('#24092b'),SL=uiC('#5a1d5e'),SD=uiC('#12051a'),SR=uiC('#8a2f7a'),TIP=uiC('#7cff4f'),POD=uiC('#ff5fae');
 for(let k=0;k<7;k++){const sxU=R()*W,shU=14+R()*36,swU=3+R()*4,ph=R()*6,cx0=sxU*q,H0=shU*q;let tip=null;
  for(let j=0;j<H0;j++){const f=j/H0,Y=hz-j,cx=cx0+Math.sin(f*2.3+ph)*swU*q*.3*f,hw=Math.max(.6,swU*q*.5*(1-f*.85)+Math.sin(f*Math.PI*4+ph)*q*.25);
   const rib=((j/q+k*1.7)%3.2)<.55;for(let X=Math.floor(cx-hw);X<=Math.ceil(cx+hw);X++){if(X<0||X>=w)continue;const lx=(X+.5-cx)/hw;if(Math.abs(lx)>1)continue;
    let c=lx<-.55?SL:lx>.45?SD:SB;if(rib)c=mix(c,SD,.55);if(lx<-.8&&!rib)c=SR;put(X,Y,c)}
   if(j===Math.floor(H0)-1)tip=[cx,Y]}
  if(tip){U.ell(tip[0],tip[1],q*2.2,q*2.2,TIP,.22);U.ell(tip[0],tip[1],q*.9,q*1.1,TIP);U.px(tip[0]-1,tip[1]-1,uiC('#e8ffc8'));UIT.sp.push([tip[0]/q,tip[1]/q,ph])}
  const py=hz-H0*.5,pxx=cx0+Math.sin(.5*2.3+ph)*swU*q*.15-swU*q*.35;U.ell(pxx,py,q*.8,q*1.1,POD);U.px(pxx-1,py-1,uiC('#ffd0ea'))}
 // the near ridge with alien spikes, in front of the spire roots
 ridge('#16071d','#3a1242',4,9,15,71,1);
 // ---- the creep plain: perspective mottling, glowing vein network, pustules ----
 const G0=uiC('#561a57'),G1=uiC('#3a0d3c'),G2=uiC('#2a0a2e'),G3=uiC('#1e0722'),V1=uiC('#5e1d5c'),V2=uiC('#a8408a');
 // the noise is sampled per UI pixel and interpolated per fine pixel
 const gh=H-hzU+2,GN=new Float32Array(gw*gh),GV=new Float32Array(gw*gh);
 for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const X=x*q,Y=y*q,t=Y/(h-hz),zx=q*(3+t*12),zy=q*(1.2+t*7),px=X/zx,py=Y/zy;
  GN[y*gw+x]=uiVN(px,py,81)*.7+uiVN(px*3,py*3,83)*.3;GV[y*gw+x]=uiVN(px*.8,py*.8,91)*.8+uiVN(px*2.4,py*2.4,93)*.2}
 for(let Y=hz;Y<h;Y++){const t=(Y-hz)/(h-hz),fy=(Y-hz)/q,yi=Math.floor(fy),yf=fy-yi,vw=.006+.012*t,fr=Y-hz<3*q?(1-(Y-hz)/(3*q))*.85:0;
  for(let X=0;X<w;X++){const fx=X/q,xi=Math.floor(fx),xf=fx-xi,i0=yi*gw+xi;
   const n=(GN[i0]*(1-xf)+GN[i0+1]*xf)*(1-yf)+(GN[i0+gw]*(1-xf)+GN[i0+gw+1]*xf)*yf,vv=(GV[i0]*(1-xf)+GV[i0+1]*xf)*(1-yf)+(GV[i0+gw]*(1-xf)+GV[i0+gw+1]*xf)*yf;
   let c=n>.6?G1:n<.36?G3:G2;if(fr)c=mix(c,G0,fr);
   const vn=Math.abs(vv-.5);if(vn<vw){c=vn<vw*.35?V2:V1}
   const o=(Y*w+X)*4;D[o]=c[0];D[o+1]=c[1];D[o+2]=c[2];D[o+3]=255}}
 for(let k=0;k<70;k++){const X=R()*w,t=Math.pow(R(),.8),Y=hz+t*(h-hz),r=(.5+t*1.6)*q;U.ell(X,Y,r*1.2,r,uiC('#7a2a72'));U.ell(X-r*.2,Y-r*.25,r*.55,r*.45,uiC('#b8337f'));U.px(X-r*.35,Y-r*.4,uiC('#ff9ad5'))}
 // ---- eggs: leathery, shaded, veined, a green slit; bigger toward the viewer ----
 const EP=['#3a2c24','#5a4a38','#8a7858','#b8a578','#d8c9a0','#f4ead0'].map(uiC),EV=uiC('#6b2a5e');
 for(let k=0;k<14;k++){let exU=R()*W,eyU=hzU+4+R()*(H-hzU-10);for(let tr=0;tr<8&&Math.abs(exU-W/2)<78&&eyU>H-32;tr++){exU=R()*W;eyU=hzU+4+R()*(H-hzU-10)}// keep the footer text clear
  const t=clamp((eyU-hzU)/(H-hzU),0,1),sc=1+t*1.7,ex=exU*q,ey=eyU*q,rx=1.35*sc*q,ry=1.9*sc*q;
  U.ell(ex+rx*.3,ey+ry*.92,rx*1.25,ry*.32,uiC('#0c0310'),.65);
  U.ell(ex,ey,rx,ry,(nx,ny,d)=>{const nz=Math.sqrt(Math.max(0,1-d)),lam=Math.max(0,nx*L[0]+ny*L[1]+nz*L[2]);return uiRamp(EP,.12+lam*.9,Math.round(ex+nx*rx),Math.round(ey+ny*ry))});
  for(let v=0;v<2;v++){const ox=(v?.45:-.5)*rx;for(let j=-ry*.3;j<ry*.75;j++)U.px(ex+ox+Math.sin(j/(q*1.3)+v)*q*.4,ey+j,EV,.55)}
  for(let j=-ry*.95;j<-ry*.25;j++)U.px(ex,ey+j,TIP);U.ell(ex,ey-ry*.6,q*1.6,ry*.5,TIP,.18);
  UIT.eg.push([exU,(ey-ry*.6)/q,R()*6,sc])}
 return U.cv()}
// the animated layer over the title backdrop (cheap: fills and a few glow sprites)
function uiTitleFx(){const d=1/UIQ,t=NOW;ctx.save();ctx.globalCompositeOperation='lighter';
 for(const s of UIT.tw){const a=Math.sin(t*s[3]+s[2]);if(a<.3)continue;ctx.globalAlpha=(a-.3)*.9;ctx.fillStyle=s[4];ctx.fillRect(s[0]-d*2,s[1],d*5,d);ctx.fillRect(s[0],s[1]-d*2,d,d*5)}
 const g=uiGlow('#7cff4f');for(const p of UIT.sp){ctx.globalAlpha=.3+.25*Math.sin(t*2.2+p[2]);ctx.drawImage(g,p[0]-4,p[1]-4,8,8)}
 for(const e of UIT.eg){const a=.5+.5*Math.sin(t*1.6+e[2]);ctx.globalAlpha=a*.45;const r=2+e[3];ctx.drawImage(g,e[0]-r,e[1]-r*1.3,r*2,r*2.6)}
 // a rare shooting star
 const ph=(t%11)/11;if(ph<.06){const f=ph/.06,sx=W*(.1+.5*hsh(Math.floor(t/11),5)),sy=H*(.05+.2*hsh(Math.floor(t/11),6)),x=sx+f*W*.35,y=sy+f*H*.08;
  for(let k=0;k<10;k++){ctx.globalAlpha=(1-k/10)*(1-f)*.9;ctx.fillStyle=k<2?'#ffffff':'#c9f8ff';ctx.fillRect(x-k*3.5*.97,y-k*.8,d*2,d)}}
 ctx.restore()}

// ---------- the logo ----------
// the fine logo canvas for the logo built by buildLogo(s): (logoCv size + 3) UI px at UIQ, the logo at offset 1,1 UI px
function uiLogo(s,q){return uiGet('logo'+s+'@'+q,()=>uiPaintLogo(s,q))}
function uiLogoMask(s){const str='XENOBROOD',cw=str.length*4-1,M=new Uint8Array(cw*5);
 for(let i=0;i<str.length;i++){const g=FG[str[i]];for(let r=0;r<5;r++){const b=g.charCodeAt(r)-48;for(let k=0;k<3;k++)if(b&(4>>k))M[r*cw+i*4+k]=1}}return[M,cw]}
function uiPaintLogo(s,q){const str='XENOBROOD',[M,cw]=uiLogoMask(s),lw=cw*s,lh=9*s,U=new UB((lw+2+3)*q,(lh+2+3)*q),cs=s*q,O=q*2,R=mulberry32(11);
 const at=(c,r)=>c>=0&&r>=0&&c<cw&&r<5&&M[r*cw+c];
 const LP=['#123e1c','#1f5e2e','#2fa83f','#4fd84a','#7cff4f','#b4ff7a','#e2ffbf'].map(uiC);
 // coverage at the fine grid: the glyph cells, diagonal bridges (so X, N, O and friends read as strokes), then an opening
 // with a small disc that rounds the outer corners and keeps the inner ones crisp
 const W2=U.w,H2=U.h,drips=[];
 for(let i=0;i<str.length;i++)for(let r=0;r<5;r++)for(let k=0;k<3;k++){const c=i*4+k;if(!at(c,r)||at(c,r+1))continue;
  if(R()<.4){const len=1+Math.floor(R()*s*2.2),dx=1+Math.floor(R()*Math.max(1,s-2));drips.push([c,r,dx,len]);R()}}
 const F=uiCover(M,cw,5,cs,O,W2,H2,.22);
 // drips: streams that leave the letter wide and taper into a round drop
 for(const[c,r,dx,len]of drips){const cx=O+c*cs+dx*q+q*.5,Y0=O+(r+1)*cs-q,lenD=len*q+q,w0=Math.min(cs*.62,q*2.6);
  for(let j=0;j<lenD;j++){const f=j/lenD,hw=Math.max(q*.42,w0*.5*(1-f)*(1-f)+q*.4*f);for(let x=Math.floor(cx-hw);x<=Math.ceil(cx+hw);x++)if(Math.abs(x+.5-cx)<=hw&&x>=0&&x<W2)F[(Y0+j)*W2+x]=1}
  const dr=Math.max(1.2,q*.8),cy=Y0+lenD+dr*.5;for(let y=Math.floor(cy-dr);y<=Math.ceil(cy+dr);y++)for(let x=Math.floor(cx-dr);x<=Math.ceil(cx+dr);x++){const ex=x+.5-cx,ey=y+.5-cy;if(ex*ex+ey*ey<=dr*dr&&x>=0&&y>=0&&x<W2&&y<H2)F[y*W2+x]=1}}
 // the magenta drop shadow (2 UI px down-right), then the dark rim, then the body
 const SH=uiC('#6b1f5e'),SH2=uiC('#3a0d2e'),RIM=uiC('#0b0410'),o2=2*q;
 for(let Y=0;Y<U.h;Y++)for(let X=0;X<U.w;X++){if(F[Y*U.w+X])continue;const sx=X-o2,sy=Y-o2;if(sx>=0&&sy>=0&&F[sy*U.w+sx])U.px(X,Y,(X+Y)%3===0?SH2:SH)}
 const rimW=q;for(let Y=0;Y<U.h;Y++)for(let X=0;X<U.w;X++){if(F[Y*U.w+X])continue;let n=0;for(let k=1;k<=rimW&&!n;k++)if((X>=k&&F[Y*U.w+X-k])||(X+k<U.w&&F[Y*U.w+X+k])||(Y>=k&&F[(Y-k)*U.w+X])||(Y+k<U.h&&F[(Y+k)*U.w+X]))n=1;if(n)U.set(X,Y,RIM)}
 const top=O,bot=O+5*cs,lv=(X,Y,v)=>uiRamp(LP,v,X,Y);
 for(let Y=0;Y<U.h;Y++)for(let X=0;X<U.w;X++){if(!F[Y*U.w+X])continue;
  // distance to the edge (up to 3 fine px) on each side, for the bevel
  const e=(dx,dy)=>{for(let k=1;k<=Math.max(2,q);k++){const x=X+dx*k,y=Y+dy*k;if(x<0||y<0||x>=U.w||y>=U.h||!F[y*U.w+x])return k}return 9};
  const eu=e(0,-1),ed=e(0,1),el=e(-1,0),er=e(1,0);let t=clamp((Y-top)/(bot-top),0,1.4);
  let v=.92-t*.55;// light at the top of the word, deep green at the foot
  if(Y>=bot)v=.42-(Y-bot)/(q*s*4)*.2;// the drips
  if(eu<=1||el<=1)v+=.32;else if(eu<=q*.67||el<=q*.67)v+=.16;
  if(ed<=1||er<=1)v-=.34;else if(ed<=q*.67)v-=.15;
  const n=hsh(X,Y*7);if(n>.985)v+=.2;else if(n<.02)v-=.18;// slime specks
  U.set(X,Y,lv(X,Y,v))}
 // bubbles inside the strokes and a glossy streak on the drops
 for(let k=0;k<26;k++){const X=Math.floor(R()*U.w),Y=Math.floor(top+R()*(bot-top));if(!F[Y*U.w+X])continue;const r=Math.max(1,q*.45);U.ell(X,Y,r,r,uiC('#1f5e2e'),.55);U.px(X-1,Y-1,uiC('#e2ffbf'),.9)}
 for(const[c,r,dx,len]of drips){const X=Math.floor(O+c*cs+dx*q+q*.5-q*.35),Y=Math.floor(O+(r+1)*cs+len*q+q*.3);U.px(X,Y,uiC('#e2ffbf'));if(q>2)U.px(X,Y+1,uiC('#b4ff7a'),.8)}
 const cv=U.cv();cv.F=F;return cv}
// shine frames: a diagonal light band crossing the letters (k of n)
// the shine: a diagonal light band (p 0..1 across the word) masked to the letters, composed on one reused canvas
function uiLogoMaskCv(s,q){return uiGet('lmk'+s+'@'+q,()=>{const base=uiLogo(s,q),F=base.F,U=new UB(base.width,base.height),Wc=[255,255,255,1];for(let i=0;i<F.length;i++)if(F[i])U.set(i%U.w,(i/U.w)|0,Wc);return U.cv()})}
function uiLogoShine(s,q,p){const m=uiLogoMaskCv(s,q),w=m.width,h=m.height;let c=UIT.shc;if(!c||c.width!==w||c.height!==h){c=UIT.shc=mkCv(w,h);UIT.shx=c.getContext('2d')}
 const x=UIT.shx,cx=p*(w+h*.6)-h*.3,k=Math.max(4,q*5)/1.14,dx=k,dy=k*.55;x.globalCompositeOperation='source-over';x.clearRect(0,0,w,h);
 const g=x.createLinearGradient(cx-dx,-dy,cx+dx,dy);g.addColorStop(0,'rgba(255,255,230,0)');g.addColorStop(.5,'rgba(255,255,230,.85)');g.addColorStop(1,'rgba(255,255,230,0)');
 x.fillStyle=g;x.fillRect(Math.max(0,cx-dx*3-h),0,Math.min(w,dx*6+h*2),h);x.globalCompositeOperation='destination-in';x.drawImage(m,0,0);x.globalCompositeOperation='source-over';return c}
// draw the logo (old footprint lx,y with the logoCv size); returns true when drawn at the fine grid
function uiDrawLogo(lx,y,s){if(UIQ<2)return false;const q=UIQ,c=uiLogo(s,q),bob=Math.round(Math.sin(NOW*1.5)*q*1.2)/q,w=c.width/q,h=c.height/q;
 // glow behind the word
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.16+.06*Math.sin(NOW*2);ctx.drawImage(uiGlow('#7cff4f'),lx-w*.04,y-h*.35+bob,w*1.08,h*1.7);ctx.restore();
 ctx.drawImage(c,lx-1,y-1+bob,w,h);
 const per=6,ph=(NOW%per)/1.1;if(ph<1){ctx.save();ctx.globalCompositeOperation='lighter';ctx.drawImage(uiLogoShine(s,q,ph),lx-1,y-1+bob,w,h);ctx.restore()}
 return true}

// ===================== THE UNIVERSE MAP AT THE FINE GRID =====================
// Planets come from artDrawPlanet (01b_art.js), which renders at UIQ on the UI canvas. Here: the halo and tier glow around
// a world, the sun (limb darkened, granulated, with a corona), the Dreadcrown skull, the tier bar, all cached per size.
// a soft atmosphere halo around a planet of radius r (UI px) at x,y in colour col, lit from the upper left
function uiPlHalo(x,y,r,col,a){if(UIQ<2)return;const q=UIQ,cv=uiGet('ph'+r+col+'@'+q,()=>{const R=r*q,M=Math.ceil(R*.45+q*2),S=(R+M)*2,U=new UB(S,S),C=uiC(col),L=[-.8,-.38];
  for(let Y=0;Y<S;Y++)for(let X=0;X<S;X++){const dx=X+.5-S/2,dy=Y+.5-S/2,d=Math.sqrt(dx*dx+dy*dy);if(d<R-.5||d>R+M)continue;const f=1-(d-R)/M,ll=-(dx*L[0]+dy*L[1])/(d||1);
   const k=(d<R+.5?.5:f*f*.55)*(.45+.55*clamp(-ll*1.4+.2,0,1));if(k>.01)U.px(X,Y,C,Math.floor(k*10+uiBay(X,Y))/10)}return U.cv()});
 const S=cv.width/q;ctx.save();ctx.globalAlpha*=a===undefined?1:a;ctx.drawImage(cv,x-S/2,y-S/2,S,S);ctx.restore()}
// a tier glow behind an owned world (orange, red and black tiers glow; green stays plain)
function uiTierGlow(x,y,r,t){if(UIQ<2||t==='g'||!CTIER[t])return;const c=t==='b'?'#8a6ad0':CTIER[t].c,k=r*(t==='b'?3.4:3);ctx.save();ctx.globalCompositeOperation='lighter';
 ctx.globalAlpha*=(t==='b'?.32:.26)+.06*Math.sin(NOW*2+x);ctx.drawImage(uiGlow(c),x-k,y-k,k*2,k*2);ctx.restore()}
// the sun (replaces the three plain discs of cmpSun when UIQ>1)
function uiSun(x,y,r){if(UIQ<2)return false;const q=UIQ,cv=uiGet('sun'+r+'@'+q,()=>{const R=r*q,M=Math.ceil(R*.7),S=(R+M)*2,U=new UB(S,S),P=['#7a1a08','#c4400e','#ff7a1a','#ffa22e','#ffc23d','#ffe07a','#fff1cc','#ffffff'].map(uiC),CO=uiC('#ffb040');
  for(let Y=0;Y<S;Y++)for(let X=0;X<S;X++){const dx=X+.5-S/2,dy=Y+.5-S/2,d=Math.sqrt(dx*dx+dy*dy);
   if(d<R){const mu=Math.sqrt(1-(d/R)*(d/R)),g=uiVN(X/(q*1.6),Y/(q*1.6),71)*.6+uiVN(X/(q*.7),Y/(q*.7),73)*.4;U.set(X,Y,uiRamp(P,.18+mu*.72+(g-.5)*.22-(dx+dy)/(R*14),X,Y))}
   else if(d<R+M){const f=1-(d-R)/M,an=Math.atan2(dy,dx),ray=.6+.4*Math.pow(Math.abs(Math.sin(an*5+Math.sin(an*3)*.6)),3);U.px(X,Y,CO,Math.floor(f*f*f*ray*.75*8+uiBay(X,Y))/8)}}return U.cv()});
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.35+.08*Math.sin(NOW*2);ctx.drawImage(glowSpr(r*3,'#ffc23d'),Math.round(x-r*3),Math.round(y-r*3));ctx.restore();
 const S=cv.width/q;ctx.drawImage(cv,x-S/2,y-S/2,S,S);return true}
// fine coverage of a cell mask M (cw x ch cells of cs fine px, origin O) with diagonal bridges and rounded outer corners
function uiCover(M,cw,ch,cs,O,W2,H2,rf){const at=(c,r)=>c>=0&&r>=0&&c<cw&&r<ch&&M[r*cw+c];let F=new Uint8Array(W2*H2);
 for(let r=0;r<ch;r++)for(let c=0;c<cw;c++){if(!at(c,r))continue;const X0=O+c*cs,Y0=O+r*cs;for(let j=0;j<cs;j++)F.fill(1,(Y0+j)*W2+X0,(Y0+j)*W2+X0+cs);
  for(const sd of[1,-1])if(at(c+sd,r+1)&&!at(c+sd,r)&&!at(c,r+1)){const ax=X0+cs/2,ay=Y0+cs/2,bx=ax+sd*cs,by=ay+cs,hw=cs*.5;
   for(let y=Math.floor(ay);y<=Math.ceil(by);y++)for(let x=Math.floor(Math.min(ax,bx)-hw);x<=Math.ceil(Math.max(ax,bx)+hw);x++){const px=x+.5-ax,py=y+.5-ay,t=clamp((px*sd*cs+py*cs)/(2*cs*cs),0,1),ex=px-sd*cs*t,ey=py-cs*t;if(ex*ex+ey*ey<=hw*hw&&x>=0&&y>=0&&x<W2&&y<H2)F[y*W2+x]=1}}}
 const rad=Math.max(1,cs*(rf||.22)),ri=Math.ceil(rad),DK=[];for(let j=-ri;j<=ri;j++)for(let i=-ri;i<=ri;i++)if(i*i+j*j<=rad*rad)DK.push(i,j);
 const E2=new Uint8Array(W2*H2);for(let y=0;y<H2;y++)for(let x=0;x<W2;x++){if(!F[y*W2+x])continue;let ok=1;for(let k=0;k<DK.length&&ok;k+=2){const xx=x+DK[k],yy=y+DK[k+1];if(xx<0||yy<0||xx>=W2||yy>=H2||!F[yy*W2+xx])ok=0}E2[y*W2+x]=ok}
 const F2=new Uint8Array(W2*H2);for(let y=0;y<H2;y++)for(let x=0;x<W2;x++){if(!E2[y*W2+x])continue;for(let k=0;k<DK.length;k+=2){const xx=x+DK[k],yy=y+DK[k+1];if(xx>=0&&yy>=0&&xx<W2&&yy<H2)F2[yy*W2+xx]=1}}
 for(let i=0;i<F.length;i++)if(!F[i])F2[i]=0;return F2}
// the Dreadcrown skull (same footprint as cmpSkull: cells of sc UI px, a 1-cell dark rim); bl: eyes lit
function uiSkull(x,y,col,sc){if(UIQ<2)return false;const q=UIQ,bl=((NOW*2)|0)%2,cv=uiGet('sk'+col+sc+bl+'@'+q,()=>{
  const cs=sc*q,O=cs,W2=cs*9,H2=cs*9,M=new Uint8Array(49),E=new Uint8Array(49);for(let j=0;j<7;j++)for(let i=0;i<7;i++){M[j*7+i]=CSKULL[j][i]==='1'?1:0;E[j*7+i]=!M[j*7+i]&&j>=2&&j<=4&&i>0&&i<6?1:0}
  const F=uiCover(M,7,7,cs,O,W2,H2,.3),U=new UB(W2,H2),K=uiC(UIC.sh),C=uiC(col),HI=uiMix(col,'#ffffff',.75),LO=uiMix(col,'#1a0a2a',.55),EY=uiC(bl?'#ff5fae':'#14051f');
  // sockets, the dark rim (one cell), then the bone with a bevel
  for(let j=0;j<7;j++)for(let i=0;i<7;i++)if(E[j*7+i]){const ey=j<4&&bl;U.rect(O+i*cs,O+j*cs,cs,cs,ey?EY:uiC('#14051f'))}
  const rim=Math.max(1,cs);for(let Y=0;Y<H2;Y++)for(let X=0;X<W2;X++){if(F[Y*W2+X])continue;let n=0;for(let k=1;k<=rim&&!n;k++)for(const[a,b]of[[k,0],[-k,0],[0,k],[0,-k]]){const xx=X+a,yy=Y+b;if(xx>=0&&yy>=0&&xx<W2&&yy<H2&&F[yy*W2+xx]){n=1;break}}if(n&&!(U.d[(Y*W2+X)*4+3]))U.set(X,Y,K)}
  for(let Y=0;Y<H2;Y++)for(let X=0;X<W2;X++){if(!F[Y*W2+X])continue;const up=Y>0&&!F[(Y-1)*W2+X],lf=X>0&&!F[Y*W2+X-1],dn=Y<H2-1&&!F[(Y+1)*W2+X],rt=X<W2-1&&!F[Y*W2+X+1];
   const t=(Y-O)/(7*cs);let c=uiMix(C,LO,clamp(t*.7,0,1));if(up||lf)c=HI;else if(dn||rt)c=LO;if(t<.28&&X<O+cs*3)c=uiMix(c,'#ffffff',.45);U.set(X,Y,c)}
  if(bl)for(let j=2;j<4;j++)for(let i=1;i<6;i++)if(E[j*7+i]){const cx=O+i*cs+cs/2,cy=O+j*cs+cs/2;U.px(cx,cy,uiC('#ffd0ea'))}
  return U.cv()});
 x=Math.round(x);y=Math.round(y);ctx.drawImage(cv,x-sc,y-sc,sc*9,sc*9);return true}
// the small tier bar under a world (same footprint as cmpTierMark)
function uiTierMark(x,y,t){if(UIQ<2)return false;const q=UIQ,T=CTIER[t]||CTIER.g,cv=uiGet('tm'+t+'@'+q,()=>{const U=new UB(11*q,5*q),K=uiC(UIC.sh),B=uiC(t==='b'?'#b8aed0':T.c2),C=uiC(T.c);
  for(let Y=0;Y<U.h;Y++)for(let X=0;X<U.w;X++){if(ubCut(X,Y,0,0,U.w,U.h,q))continue;U.set(X,Y,K)}
  for(let Y=q;Y<4*q;Y++)for(let X=q;X<10*q;X++){if(ubCut(X-q,Y-q,0,0,9*q,3*q,q-1))continue;const ty=(Y-q)/(3*q);U.set(X,Y,ty<.3?uiMix(B,'#ffffff',.4):ty>.75?uiMix(B,'#000000',.35):B)}
  for(let Y=2*q;Y<3*q;Y++)for(let X=2*q;X<9*q;X++)U.set(X,Y,Y===2*q?uiMix(C,'#ffffff',.3):C);
  U.px(9*q-2,q+1,uiC('#ffffff'),.9);return U.cv()});x=Math.round(x);y=Math.round(y);ctx.drawImage(cv,x-5,y-1,11,5);return true}
