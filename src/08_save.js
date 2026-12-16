// ===================== SAVE / STORAGE =====================
// In Scriptable, saves are injected into window.__XB_SAVES before load and written back to
// files by the Scriptable script, which polls window.__xbBridge.drain() via evaluateJavaScript.
// In a normal browser localStorage is used. Every storage call is wrapped in try/catch.
const NATIVE=(function(){try{return!!window.__XB_NATIVE}catch(e){return false}})();
const MEMS={};
try{const s=window.__XB_SAVES;if(s&&typeof s==='object')for(const k in s)if(typeof s[k]==='string')MEMS[k]=s[k]}catch(e){}
let LS_OK=false;if(!NATIVE){try{const k='__xbt';localStorage.setItem(k,'1');localStorage.removeItem(k);LS_OK=true}catch(e){LS_OK=false}}
const PEND={};const SAVEST={lastAck:0,lastWrite:0,acks:0,lastSave:0};
function sGet(k){try{if(k in MEMS)return MEMS[k];if(LS_OK){const v=localStorage.getItem(k);if(v!=null){MEMS[k]=v;return v}}}catch(e){}return null}
function sSet(k,v){try{if(v==null)delete MEMS[k];else MEMS[k]=v}catch(e){}
 if(NATIVE){PEND[k]=(v==null?null:v);SAVEST.lastWrite=Date.now()}
 if(LS_OK){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}}}
window.__xbBridge={
 drain:function(){try{const ks=Object.keys(PEND);if(!ks.length)return'';const o={};for(const k of ks){o[k]=PEND[k];delete PEND[k]}return JSON.stringify(o)}catch(e){return''}},
 ack:function(){SAVEST.lastAck=Date.now();SAVEST.acks++;return 1},
 ping:function(){return'xenobrood'}};
function storageLabel(){return NATIVE?'SAVES: IPHONE FILES (SCRIPTABLE)':LS_OK?'SAVES: THIS BROWSER':'SAVES: THIS SESSION ONLY - USE EXPORT'}
function savedToDevice(){return NATIVE?(SAVEST.lastAck>=SAVEST.lastWrite&&SAVEST.lastWrite>0):LS_OK}

const OPT={sfx:1,mus:1,crt:1,shake:1,tips:1,topPad:0,firstRun:1,hd:1,hq:1,musVol:8,sfxVol:8,seenV:''};
function loadOpts(){try{const s=sGet('xbO');if(s){const o=JSON.parse(s);for(const k in OPT)if(k in o)OPT[k]=o[k];if(o.musVol===undefined&&o.mus===0)OPT.musVol=0;if(o.sfxVol===undefined&&o.sfx===0)OPT.sfxVol=0}}catch(e){}}
function saveOpts(){try{sSet('xbO',JSON.stringify(OPT))}catch(e){}}

const SLOTK={A:'xbA',1:'xb1',2:'xb2',3:'xb3',C:'xbC'};
const SF=['prog','cr','tm','into','wave','raid','rtm','gar','ph','lx','ly','ex','ey','gx','gy','tx','ty','ord','carry','untarg','shield','cyc','spT','job','st','face','z','heal','cd','rise','idleT'];
function serEnt(e){const o={k:e.type,x:+e.x.toFixed(1),y:+e.y.toFixed(1),h:+e.hp.toFixed(1),m:Math.round(e.mhp),i:e.id};
 for(const f of SF){const v=e[f];if(v===0||v===''||v==null||v!==v||v===false)continue;o[f]=typeof v==='number'?+v.toFixed(2):v}
 if(e.cargo&&e.cargo.length)o.cg=e.cargo.slice();if(e.site&&!e.site.dead)o.si=e.site.id;if(e.node)o.nd=G.fungus.indexOf(e.node);if(e.pyl)o.py=e.pyl;return o}
function serialize(){const D=G.dir;
 return JSON.stringify({v:2,
  meta:{w:G.pt?G.h.sw.n:D.wave,md:G.pt?1:0,ph:D.ph,d:G.diff,lv:G.pt?G.h.tech:G.lv,t:Math.round(G.stats.time),at:Date.now(),k:G.stats.kills,end:G.endless?1:0,won:G.won?1:0,slot:G.slot,army:supUsed()},
  g:{seed:G.seed,diff:G.diff,ww:WW,wh:WH,bio:Math.floor(G.bio),dna:Math.floor(G.dna),xp:+G.xp.toFixed(1),lv:G.lv,mut:G.mut,up:G.up,layCd:G.layCd,scrCd:G.scrCd,frzCd:G.frzCd,frz:G.frz,rally:G.rally,autoM:G.autoM,tut:G.tut,
   stats:G.stats,ws:G.ws,dryW:G.dryW||0,endless:G.endless,won:G.won,best:G.best,eid:EID,cam:[Math.round(CAM.x),Math.round(CAM.y)],slot:G.slot,spd:G.spd,t:+G.t.toFixed(2),mode:G.mode,h:G.pt?G.h:null,bios:G.botS?{ev:G.botS.ev|0}:null},
  f:G.fungus.map(n=>Math.round(n.amt)),e:ENTS.filter(e=>!e.dead&&!e.gone).map(serEnt),
  dir:{wave:D.wave,ph:D.ph,tm:+D.tm.toFixed(2),intel:D.intel,raidT:D.raidT,outT:D.outT,outCd:D.outCd,scoutT:D.scoutT,strikeT:D.strikeT,act:D.act,mo:D.mo,seen:D.seen,comp:D.comp,q:D.q,hold:D.hold,boomT:D.boomT,boomX:D.boomX,boomY:D.boomY,push:D.push}})}
function deserialize(str){const o=JSON.parse(str);if(!o||(o.v!==1&&o.v!==2)||!o.g||!Array.isArray(o.e))throw new Error('BAD SAVE');
 const g=o.g;newG(g.diff|0,g.seed,o.v===1||!(g.ww>0)?MAPSZ.small:[g.ww|0,g.wh|0]);
 if(g.mode==='human'){G.mode='human';G.pt=1;G.h=hLoadState(g.h)}if(g.bios)G.botS={t:0,c:0,ev:g.bios.ev|0};
 for(const k of['bio','dna','xp','lv','layCd','scrCd','frzCd','frz','rally','autoM','tut','endless','won','best','slot','spd','t','dryW'])if(g[k]!==undefined)G[k]=g[k];
 G.mut=g.mut||{};G.up=Object.assign({chitin:0,claws:0,acid:0},g.up||{});G.stats=Object.assign(G.stats,g.stats||{});G.ws=g.ws||null;G.tut=g.tut===undefined?-1:g.tut;
 if(!(G.spd>=1&&G.spd<=3))G.spd=1;
 recalcEff();if(Array.isArray(o.f))o.f.forEach((a,i)=>{if(G.fungus[i])G.fungus[i].amt=a});
 const idm={};let maxId=0;
 for(const s of o.e){if(!DEF[s.k])continue;const e=spawn(s.k,s.x,s.y);if(s.i){e.id=s.i;maxId=Math.max(maxId,s.i)}idm[e.id]=e;
  for(const f of SF)if(s[f]!==undefined)e[f]=s[f];if(s.m)e.mhp=s.m;e.hp=Math.min(e.mhp,s.h);if(s.cg)e.cargo=s.cg.slice();
  if(s.nd!==undefined&&s.nd>=0)e.node=G.fungus[s.nd]||null;e._si=s.si||0;if(s.py)e.pyl=s.py;
  if(e.type==='queen')G.queen=e;if(e.type==='heart')G.heart=e;if(e.type==='hq')G.hq=e}
 for(const e of ENTS){if(e._si)e.site=idm[e._si]||null;delete e._si;e.ptx=NaN;if((e.t===0||G.pt)&&!e.d.bld&&e.type!=='queen'){e.mhp=e.s.hp;e.hp=Math.min(e.hp,e.mhp)}}
 EID=Math.max(g.eid||0,maxId)+1;
 Object.assign(G.dir,o.dir||{});G.dir.plan=null;G.dir.strikes=[];if(!Array.isArray(G.dir.q))G.dir.q=[];
 if(G.queen){const q=G.queen;q.mhp=q.s.hp;q.hp=Math.min(q.hp,q.mhp);q.r=q.s.r}
 creepMark(0,0,WW,WH);creepFlush();rebuildBlockS();
 if(g.cam){CAM.x=g.cam[0];CAM.y=g.cam[1]}clampCam();
 AU.battle=G.dir.ph==='active'?1:0;G.sup=supUsed();return true}
function saveTo(k){if(!G||G.over)return false;try{const s=serialize();sSet(k,s);SAVEST.lastSave=Date.now();return true}catch(e){toast('SAVE FAILED',UIC.dn);return false}}
function autosave(){if(!G||G.over||G.bot)return;saveTo(SLOTK[G.slot]||'xb1');saveTo('xbA');G.autoT=Date.now()}
function checkpoint(){if(!G||G.over||G.bot)return;saveTo('xbC')}
const metaC={};
function slotMeta(k){const s=sGet(k);if(!s)return null;const c=metaC[k];if(c&&c.s===s)return c.m;let m=null;try{m=JSON.parse(s).meta||null}catch(e){m={bad:1}}metaC[k]={s:s,m:m};return m}
function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)}
function exportCode(k){const s=sGet(k);if(!s)return null;const b=btoa(unescape(encodeURIComponent(s)));return'XENOBROOD1:'+b.length.toString(36)+':'+b+':'+hashStr(b)}
function importCode(code){code=(code||'').replace(/\s+/g,'');const m=code.match(/^XENOBROOD1:([0-9a-z]+):([A-Za-z0-9+\/=]+):([0-9a-z]+)$/);
 if(!m)throw new Error('NOT A XENOBROOD SAVE CODE');if(hashStr(m[2])!==m[3]||parseInt(m[1],36)!==m[2].length)throw new Error('CODE IS DAMAGED OR INCOMPLETE');
 const s=decodeURIComponent(escape(atob(m[2])));const o=JSON.parse(s);if(!o||(o.v!==1&&o.v!==2)||!o.meta||!Array.isArray(o.e))throw new Error('UNSUPPORTED SAVE VERSION');return s}
// ---- DOM dialog for export / import (text input needs real DOM) ----
const DLG={open:false};
function dlgShow(title,sub,text,readonly,btns){const d=document.getElementById('dlg');document.getElementById('dlgT').textContent=title;document.getElementById('dlgS').textContent=sub;
 const x=document.getElementById('dlgX');x.value=text||'';x.readOnly=!!readonly;x.style.display=text===null?'none':'block';
 ['dlgA','dlgB','dlgC'].forEach((id,i)=>{const b=document.getElementById(id),o=btns[i];if(!o){b.style.display='none';b.onclick=null;return}b.style.display='block';b.textContent=o.l;b.className=o.p?'p':'';b.onclick=function(ev){ev.preventDefault();sfx('ui');o.fn(x.value,b)}});
 d.style.display='flex';DLG.open=true;if(!readonly&&text!==null)setTimeout(()=>{try{x.focus()}catch(e){}},50)}
function dlgClose(){document.getElementById('dlg').style.display='none';DLG.open=false;try{document.activeElement&&document.activeElement.blur()}catch(e){}}
function copyText(t,btn){const done=ok=>{if(btn)btn.textContent=ok?'COPIED!':'SELECT + COPY';};
 try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(()=>done(true),()=>{done(legacyCopy(t))});return}}catch(e){}done(legacyCopy(t))}
function legacyCopy(t){try{const x=document.getElementById('dlgX');x.readOnly=false;x.value=t;x.focus();x.select();x.setSelectionRange(0,t.length);const ok=document.execCommand('copy');x.readOnly=true;return ok}catch(e){return false}}
function openExport(k,label){const c=exportCode(k);if(!c){toast('THAT SLOT IS EMPTY',UIC.wa);return}
 dlgShow('EXPORT '+label,'BACKUP CODE ('+Math.ceil(c.length/1024)+' KB). COPY IT INTO NOTES. IMPORT IT LATER FROM LOAD BROOD.',c,true,[{l:'COPY',p:1,fn:(v,b)=>copyText(c,b)},{l:'CLOSE',fn:()=>dlgClose()}])}
function openImport(){dlgShow('IMPORT SAVE CODE','PASTE A XENOBROOD1 CODE, THEN PICK A SLOT. THE SLOT IS OVERWRITTEN.','',false,[
 {l:'TO SLOT 1',p:1,fn:v=>doImport(v,1)},{l:'TO SLOT 2',fn:v=>doImport(v,2)},{l:'TO SLOT 3',fn:v=>doImport(v,3)}]);
 const d=document.getElementById('dlg');d.onclick=function(ev){if(ev.target===d)dlgClose()}}
function doImport(v,slot){try{const s=importCode(v);let o=JSON.parse(s);o.meta.slot=slot;o.g.slot=slot;sSet(SLOTK[slot],JSON.stringify(o));dlgClose();toast('IMPORTED INTO SLOT '+slot,UIC.ac);sfx('save')}
 catch(e){document.getElementById('dlgS').textContent='ERROR: '+(e.message||e)+'. CHECK THE CODE AND TRY AGAIN.';sfx('err')}}
