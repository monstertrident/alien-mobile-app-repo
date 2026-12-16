// ===================== 07e_hiveai: the hive AI (plays the brood when the player commands VERTX) =====================
function aiBuild(type,px,py){const h=G.heart;if(!h||h.dead)return false;const d=DEF[type];if(G.bio<d.cost||(d.max&&countType(type,0)>=d.max))return false;
 const a=Math.random()*TAU,r=type==='tower'?rr(20,36):rr(14,30),sp=px!==undefined?findBuildSpot(type,Math.round(px),Math.round(py)):findBuildSpot(type,Math.round(h.x+Math.cos(a)*r),Math.round(h.y+Math.sin(a)*r*.8));
 if(!sp||!canBuildAt(type,sp[0],sp[1]))return false;let dr=null,bs=1e18;for(const e of ENTS)if(!e.dead&&e.type==='drone'&&e.st!=='build'){const s=dd(e.x,e.y,sp[0],sp[1]);if(s<bs){bs=s;dr=e}}if(!dr)return false;
 G.bio-=d.cost;const b=spawn(type,sp[0],sp[1]);b.prog=.02;b.hp=Math.max(10,b.mhp*.1);b.cr=0;dr.st='build';dr.site=b;dr.ptx=NaN;G.blkDirty=1;return true}
function hiveAI(dt){const B=G.botS||(G.botS={t:0,c:0,ev:0});B.t-=dt;if(B.t>0)return;B.t=.5;B.c++;
 const h=G.heart,q=G.queen;if(!h||h.dead)return;const sw=G.h.sw,cnt={};let bld=0;
 for(const e of ENTS)if(!e.dead&&e.t===0){const k=e.type==='cocoon'?e.into:e.type;cnt[k]=(cnt[k]||0)+1;if(e.d.bld&&e.prog<1)bld++}
 const cap=supCap(),sup=supUsed(),lv=G.lv,hx=h.x,hy=h.y;
 if(sup>=cap-2&&cap<120&&!bld&&G.bio>=75)aiBuild('sac');
 if(G.t>70&&!cnt.pool&&!bld)aiBuild('pool');
 {let a=0,m=0;for(const n of G.fungus)if(MAP.fields[n.f].near){a+=n.amt;m+=n.max}const want=(a/m<.55?1:0)+(sw.n>=4?1:0);
  if((cnt.pit||0)<want&&!bld&&G.bio>=50){const pits=liveBlds('pit');let b=null,bs=1e18;for(const f of MAP.fields)if(!f.near&&!pits.some(p=>dd(p.x,p.y,f.x,f.y)<40*40)){const s=dd(f.x,f.y,hx,hy);if(s<bs){bs=s;b=f}}
   if(b){const dx=hx-b.x,dy=hy-b.y,dl=Math.hypot(dx,dy)||1;aiBuild('pit',b.x+dx/dl*16,b.y+dy/dl*16)}}}
 if((cnt.tower||0)<Math.min(7,1+G.diff+Math.floor(sw.n*.6)+(G.bio>220?2:0))&&G.bio>=100&&!bld)aiBuild('tower');
 if(liveBlds('pool').length){const order=[['skitter',(B.c>>4)%2],['spitter',0],['brute',(B.c>>5)%2],['drone',0],['flyer',0]];
  for(const[c,i]of order)if(!G.mut[c]&&G.dna>=MUTS[c][i].cost+10){buyMut(c,i);break}
  const u=['chitin','claws','acid'][B.ev%3];if(G.up[u]<3&&G.dna>=UPG[u].cost[G.up[u]]+25){buyUpg(u);B.ev++}}
 if(q&&!q.dead){const res=(!cnt.pool&&G.t>70)?90:(sup>=cap-2&&cap<120)?60:0,lar=cnt.larva||0,eggs=cnt.egg||0;if(lar+eggs<3&&G.bio>=10+res*.5&&sup<cap)layEgg();
  const dT=Math.min(16,6+sw.n*1.5),dif=HDIF[G.diff],acap=dif.cap+sw.n*dif.capN;let asup=0;for(const e of ENTS)if(!e.dead&&e.t===0&&(isBrood(e)||(e.type==='cocoon'&&e.into!=='drone')))asup+=e.type==='cocoon'?DEF[e.into].sup:(e.s.sup||1);
  for(const e of ENTS){if(e.dead||e.type!=='larva')continue;let c;
   if((cnt.drone||0)<dT)c='drone';
   else{const w={skitter:3,spitter:lv>=2?3:0,brute:lv>=3?1.4:0,flyer:lv>=4?1:0};let best=null,bs=1e9;for(const k in w){if(!w[k])continue;const s=(cnt[k]||0)/w[k];if(s<bs){bs=s;best=k}}c=best}
   if(c&&c!=='drone'&&asup+DEF[c].sup>acap&&!G.h.def)continue;
   if(c&&G.bio>=DEF[c].cost+(c==='drone'?res*.3:res)){if(morphLarva(e,c,true)){cnt[c]=(cnt[c]||0)+1;if(c!=='drone')asup+=DEF[c].sup}}}}
 const army=ENTS.filter(isBrood);let foe=null,fs=1e18,near=0;
 for(const o of ENTS){if(o.dead||o.t!==1||o.untarg||o.hid||(o.type==='dropship'&&o.z>3))continue;const s=Math.min(dd(o.x,o.y,hx,hy),q&&!q.dead?dd(o.x,o.y,q.x,q.y):1e18);if(s<140*140&&s<fs){fs=s;foe=o}if(q&&!q.dead&&!o.d.bld&&dd(o.x,o.y,q.x,q.y)<48*48)near++}
 G.h.def=foe?1:0;
 if(q&&!q.dead){if(near>=3&&G.scrCd<=0)scream();if(near>=5&&lv>=3&&G.frzCd<=0&&army.length>=6){frenzy();G.aiq=0;toast('THE BROOD IS IN A FRENZY!',UIC.dn);G.aiq=1}}
 if(B.c%3===0){
  if(foe)aiMove(army,foe.x,foe.y);
  else if(sw.ph==='attack'){const t=hTarget();if(t)aiMove(army,t.x,t.y)}
  else aiMove(army.filter(e=>dd(e.x,e.y,hx,hy+20)>44*44),hx,hy+20)}
 if(q&&!q.dead){if(q.hp<q.mhp*.45&&near>0&&foe){const dx=q.x-foe.x,dy=q.y-foe.y,d=Math.hypot(dx,dy)||1;q.ord='move';q.tx=clamp(q.x+dx/d*45,10,WW-10);q.ty=clamp(q.y+dy/d*45,10,WH-10);q.ptx=NaN}
  else if(dd(q.x,q.y,hx,hy)>35*35&&near===0&&q.ord==='idle'){q.ord='move';q.tx=hx;q.ty=hy+14;q.ptx=NaN}}}


