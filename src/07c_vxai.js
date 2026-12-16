// ===================== 07c_vxai: THE VERTX AI (owned by the VERTX AI agent) =====================
// vxAI(dt): plays VERTX when the player commands the brood (and drives the VERTX autoplay test bot). Called every
// battle tick once VERTX has arrived (G.vxOn); throttled here to one decision every DIFF[diff].aiT seconds.
// SYMMETRY RULE: it acts only through the same VERTX actions the player's buttons use (vxBuy, vxLaunch, vxBuildAt,
// vxTech, vxArmory, vxOrb, vxStim, move orders via aiMove) with the same costs, cooldowns and limits. It never touches
// player UI state (SEL, UI, SCR, G.rally). State lives in G.vai.
// This is the foundation port of the v2 invasion bot: buys troops, drops them at its base (command post, else the
// landing zone), engineers build a command post then turrets/outposts, defends its base, attacks the heart (then the
// queen) when strong, and uses medevac/strike.
const VXAI_BUY=['marine','marine','flamer','sniper','medic','mech','gunship'];
function vxAI(dt){if(!G.vxOn)return;const A=G.vai||(G.vai={t:0,c:0,push:0});A.t-=dt;if(A.t>0)return;A.t=DIFF[G.diff].aiT;A.c++;
 const hs=G.h,hq=vxHQ(),base=hq||hs.lz;if(!base)return;const bx=base.x,by=base.y+(hq?hq.r+14:0);
 // ship level and armory (both wait while the first command post is being saved for)
 const cpRes=!hq&&countType('hq',1)<1?HBLD.hq.cost:0;
 if(hs.tech<HTECH.length&&hs.cr>=HTECH[hs.tech].cost+60+cpRes&&G.t-(A.t0||(A.t0=G.t))>20)vxTech();
 for(const k of['wpn','arm','med'])if(hs.arm[k]<3&&hs.cr>=HARM[k].cost[hs.arm[k]]+140+cpRes){vxArmory(k);break}
 // troops: keep 2 engineers, fill the manifest, launch it to the base
 let nEng=0;for(const e of ENTS){if(e.dead||e.t!==1)continue;if(e.type==='engineer')nEng++;else if(e.type==='dropship'&&e.cargo)for(const c of e.cargo)if(c==='engineer')nEng++}
 for(const u of hs.man)if(u==='engineer')nEng++;
 let asup=0;for(const e of ENTS)if(vxIsArmy(e)&&!e.s.noatk)asup+=HLOAD[e.type]||1;
 const res=cpRes&&asup>=6?HBLD.hq.cost:0;// save up for the first command post once there is an army to guard it
 if(nEng<2&&hs.cr>=HCOST.engineer+(nEng?res:0))vxBuy('engineer');
 for(let k=0;k<3;k++){const u=pick(VXAI_BUY);if(hs.tech>=HUTECH[u]&&hs.cr>=HCOST[u]+40+res)vxBuy(u)}
 if(hs.man.length&&(hLoad()>=4||hs.cr<40+res))vxLaunch(bx,by);
 // clearing: a command post needs purged ground, so with none standing the army first clears a zone at the base
 const ncp0=countType('hq',1);let zn=null;
 if(ncp0<1&&!hs.zones.some(z=>z.p>=1)){zn=hs.zones.find(z=>z.p<1)||null;if(!zn&&A.c%4===0){const sp=vxFindZoneSpot(base.x,base.y);if(sp)zn=vxClearStart(ENTS.filter(vxArmed),sp[0],sp[1])}}
 // engineers: a command post first, then turrets and outposts around it
 const eng=ENTS.filter(e=>!e.dead&&e.type==='engineer'&&!e.sp);
 if(eng.length&&!eng.some(e=>e.site&&!e.site.dead&&e.site.prog<1)){let t=null;const no=countType('outpost',1),nt=countType('turret',1),ncp=countType('hq',1);
  if(ncp<1&&hs.cr>=HBLD.hq.cost)t='hq';
  else if(hq&&hs.tech>=2&&no<2&&hs.cr>=HBLD.outpost.cost+30)t='outpost';else if(hq&&nt<2+no*2&&hs.cr>=HBLD.turret.cost+60)t='turret';
  const cz=t==='hq'?hs.zones.find(z=>z.p>=1&&!ENTS.some(o=>!o.dead&&o.type==='hq'&&dd(o.x,o.y,z.x,z.y)<z.r*z.r)):null;if(t==='hq'&&!cz)t=null;
  if(t){const a=Math.random()*TAU,d=t==='hq'?rr(0,24):t==='outpost'?rr(40,60):rr(26,42),sp=cz?hFindSpot(t,cz.x,cz.y):hFindSpot(t,base.x+Math.cos(a)*d,base.y+Math.sin(a)*d);
   if(sp){let b=null,bs=1e18;for(const e of eng){const s2=dd(e.x,e.y,sp[0],sp[1]);if(s2<bs){bs=s2;b=e}}vxBuildAt(t,sp[0],sp[1],[b])}}}
 // the army: defend the base, else gather, then push the heart (then the queen) when strong enough
 const army=ENTS.filter(e=>vxIsArmy(e)&&!e.s.noatk&&e.type!=='medic'),medics=ENTS.filter(e=>!e.dead&&e.type==='medic'&&!e.sp);let sup=0;for(const e of army)sup+=HLOAD[e.type]||1;
 if(A.c%3===0){const tgt=objective();let thr=null,ts=110*110;
  for(const o of ENTS){if(o.dead||o.t!==0||o.d.bld||o.sp||o.hid)continue;const s2=dd(o.x,o.y,bx,by);if(s2<ts){ts=s2;thr=o}}
  if(sup>=14+hs.tech*4)A.push=1;else if(sup<6)A.push=0;
  const all=army.concat(medics);
  if(thr)aiMove(all,thr.x,thr.y);
  else if(A.push&&tgt)aiMove(all,tgt.x,tgt.y);
  else if(zn)aiMove(all.filter(e=>dd(e.x,e.y,zn.x,zn.y)>(zn.r-10)*(zn.r-10)),zn.x,zn.y);
  else aiMove(all.filter(e=>dd(e.x,e.y,bx,by+16)>50*50),bx,by+16)}
 // orbital support
 if(hs.cd.medevac<=0&&hs.cr>=HORB.medevac.cost+20&&army.filter(e=>e.hp<e.mhp*.5).length>=5)vxOrb('medevac');
 const h=objective();if(hs.cd.strike<=0&&hs.cr>=HORB.strike.cost+40&&h&&army.some(e=>dd(e.x,e.y,h.x,h.y)<90*90))vxOrb('strike',h.x,h.y);
 if(hs.cd.stim<=0&&hs.tech>=3&&A.push&&h&&army.filter(e=>dd(e.x,e.y,h.x,h.y)<60*60).length>=6)vxStim(army.filter(e=>dd(e.x,e.y,h.x,h.y)<70*70))}
