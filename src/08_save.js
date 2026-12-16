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
// ---- battle saves, format v3 ----
// Generic: every G key and every entity field that differs from a fresh entity is stored, so fields added by feature
// modules are saved without extra code. Entity references become {$e:id}, fungus nodes {$n:index}. v1/v2 saves are
// shown as OLD VERSION SAVE and cannot be loaded.
const SAVEV=3;
// G keys never stored (transient, or stored another way)
const GSKIP={fungus:1,bot:1,aiq:1,pre:1,paused:1,tp:1,over:1,overT:1,autoT:0};
// entity fields never stored (derived from the type/stats, path-finding caches, animation and transient UI state)
const ESKIP={id:1,type:1,d:1,s:1,t:1,x:1,y:1,hp:1,mhp:1,dead:1,sel:1,path:1,pi:1,ptx:1,pty:1,pT:1,lk:1,lcT:1,lcV:1,dT:1,dtx:1,dty:1,stk:1,stkD:1,stkT:1,inD:1,fl:1,an:1,scan:1,vx:1,vy:1};
const ETPL={};
function isEnt(v){return v&&typeof v==='object'&&v.d&&v.type&&typeof v.id==='number'}
function toJ(v,dep){if(v===null||v===undefined)return null;const ty=typeof v;
 if(ty==='number')return v===v&&isFinite(v)?Math.round(v*100)/100:null;if(ty==='string'||ty==='boolean')return v;if(ty!=='object'||(dep|0)>8)return null;
 if(isEnt(v))return v.dead?null:{$e:v.id};
 if(v.amt!==undefined&&G.fungus){const i=G.fungus.indexOf(v);if(i>=0)return{$n:i}}
 if(Array.isArray(v))return v.map(x=>toJ(x,(dep|0)+1));
 const o={};for(const k in v){const x=v[k];if(typeof x==='function')continue;o[k]=toJ(x,(dep|0)+1)}return o}
function fromJ(v,idm){if(v===null||typeof v!=='object')return v;if(Array.isArray(v))return v.map(x=>fromJ(x,idm));
 if(v.$e!==undefined)return idm[v.$e]||null;if(v.$n!==undefined)return G.fungus[v.$n]||null;
 const o={};for(const k in v)o[k]=fromJ(v[k],idm);return o}
function serEnt(e){const o={k:e.type,x:Math.round(e.x*10)/10,y:Math.round(e.y*10)/10,h:Math.round(e.hp*10)/10,m:Math.round(e.mhp),i:e.id},f={},T=ETPL[e.type]||(ETPL[e.type]=JSON.parse(JSON.stringify(toJ(mkEnt(e.type,0,0)))));
 for(const k in e){if(ESKIP[k])continue;const v=e[k];if(typeof v==='function')continue;const j=toJ(v);if(JSON.stringify(j)===JSON.stringify(T[k]===undefined?null:T[k]))continue;f[k]=j}
 o.f=f;return o}
function serialize(){const g={};for(const k in G){if(GSKIP[k]!==undefined)continue;g[k]=toJ(G[k])}
 g.ww=WW;g.wh=WH;g.eid=EID;g.cam=[Math.round(CAM.x),Math.round(CAM.y)];
 return JSON.stringify({v:SAVEV,
  meta:{side:G.pt,d:G.diff,lv:G.lv,tech:G.h.tech,t:Math.round(G.stats.time),at:Date.now(),k:G.stats.kills,won:G.won?1:0,slot:G.slot,vx:G.vxOn?1:0,sz:G.size},
  g:g,f:G.fungus.map(n=>Math.round(n.amt)),e:ENTS.filter(e=>!e.dead&&!e.gone).map(serEnt),cmp:cmpSaveData()})}
function deserialize(str){const o=JSON.parse(str);if(!o||o.v!==SAVEV||!o.g||!Array.isArray(o.e))throw new Error('BAD SAVE');
 const g=o.g;newG(g.diff|0,g.seed,[g.ww|0,g.wh|0]);
 // plain G values first (stats need lv/mut/up/h before units spawn), entity references after the entities exist
 const refs=[];for(const k in g){if(k==='ww'||k==='wh'||k==='eid'||k==='cam'||GSKIP[k]!==undefined)continue;if(/"\$e"|"\$n"/.test(JSON.stringify(g[k])))refs.push(k);else G[k]=fromJ(g[k],{})}
 if(!G.h)G.h=hDefault();else G.h=hLoadState(G.h);if(!(G.spd>=1&&G.spd<=3))G.spd=1;
 recalcEff();if(Array.isArray(o.f))o.f.forEach((a,i)=>{if(G.fungus[i])G.fungus[i].amt=a});
 const idm={};let maxId=0;const made=[];
 for(const s of o.e){if(!DEF[s.k])continue;const e=spawn(s.k,s.x,s.y);e.id=s.i|0;maxId=Math.max(maxId,e.id);idm[e.id]=e;made.push([e,s])}
 for(const[e,s]of made){const f=s.f||{};for(const k in f)e[k]=fromJ(f[k],idm);if(s.m)e.mhp=s.m;e.hp=Math.min(e.mhp,s.h);e.ptx=NaN;e.path=null}
 for(const k of refs)G[k]=fromJ(g[k],idm);
 for(const k of['queen','heart','hq','ms'])if(G[k]&&G[k].dead)G[k]=null;if(!Array.isArray(G.aeg))G.aeg=[];
 EID=Math.max(g.eid|0,maxId)+1;
 creepMark(0,0,WW,WH);creepFlush();rebuildBlockS();
 if(g.cam){CAM.x=g.cam[0];CAM.y=g.cam[1]}clampCam();
 cmpLoadData(o.cmp===undefined?null:o.cmp);
 AU.battle=0;G.sup=supUsed();return true}
function saveTo(k){if(!G||G.over)return false;try{const s=serialize();sSet(k,s);SAVEST.lastSave=Date.now();return true}catch(e){toast('SAVE FAILED',UIC.dn);return false}}
function autosave(){if(!G||G.over||G.bot)return;saveTo(SLOTK[G.slot]||'xb1');saveTo('xbA');G.autoT=Date.now()}
function checkpoint(){if(!G||G.over||G.bot)return;saveTo('xbC')}
const metaC={};
function slotMeta(k){const s=sGet(k);if(!s)return null;const c=metaC[k];if(c&&c.s===s)return c.m;let m=null;try{const o=JSON.parse(s);m=o.meta||{};if(o.v!==SAVEV)m={old:1,side:m.side|0,d:m.d|0}}catch(e){m={bad:1}}metaC[k]={s:s,m:m};return m}
function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)}
function exportCode(k){const s=sGet(k);if(!s)return null;const b=btoa(unescape(encodeURIComponent(s)));return'XENOBROOD1:'+b.length.toString(36)+':'+b+':'+hashStr(b)}
function importCode(code){code=(code||'').replace(/\s+/g,'');const m=code.match(/^XENOBROOD1:([0-9a-z]+):([A-Za-z0-9+\/=]+):([0-9a-z]+)$/);
 if(!m)throw new Error('NOT A XENOBROOD SAVE CODE');if(hashStr(m[2])!==m[3]||parseInt(m[1],36)!==m[2].length)throw new Error('CODE IS DAMAGED OR INCOMPLETE');
 const s=decodeURIComponent(escape(atob(m[2])));const o=JSON.parse(s);if(!o||!o.meta||!Array.isArray(o.e))throw new Error('NOT A XENOBROOD SAVE');if(o.v!==SAVEV)throw new Error('OLD VERSION SAVE - IT CANNOT BE LOADED');return s}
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
