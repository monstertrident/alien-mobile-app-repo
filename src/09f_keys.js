// ===================== 09f_keys: KEYBINDS =====================
// Every battle key can be changed (OPTIONS > KEYBINDS, also in the pause menu); the controller button of each action is
// shown beside it, read only. KBDEF lists the actions in sections: [scope, section name, context, rows].
//  scope: 'g' both sides (the GENERAL tab), 'v' VERTX, 'b' the brood.
//  context: '' always, 'place' while a building is being placed, 'phase' in a campaign build phase. A key runs the context
//  action that applies first, so one key can do two things (VERTX O: rotate a wall while you place one, else demolish).
//  row: [id, name, default key (KeyboardEvent.code), controller button, action ('act' or 'act:arg' for doAct; '' = camera
//  pan or game speed, done here)].
// W A S D pan the camera by default, like the arrows, so no action uses them. Ids are lowercase letters and digits: a text
// names the key of an action as $id (kbFmt), so How to Play, hints, the guide and toasts always show the live binding.
// Two actions clash when they share a context and a side (GENERAL clashes with both sides); binding a key another action
// uses swaps the two. KB.k[id] = the key now ('' = none); OPT.kb keeps only the keys the player changed ({id: code}), so
// old saves and new defaults load the defaults.
const KBDEF=[
 ['g','CAMERA','',[['panu','PAN UP','KeyW','L STICK',''],['pand','PAN DOWN','KeyS','L STICK',''],['panl','PAN LEFT','KeyA','L STICK',''],['panr','PAN RIGHT','KeyD','L STICK',''],
  ['zin','ZOOM IN','Equal','RB','zin'],['zout','ZOOM OUT','Minus','LB','zout'],['zreset','RESET ZOOM','Digit0','L3','zreset']]],
 ['g','TIME AND MENU','',[['tpause','TACTICAL PAUSE','Space','START','tpause'],['menu','MENU','KeyM','SELECT','menu'],
  ['s1','SPEED 1X','Digit1','D-PAD',''],['s2','SPEED 2X','Digit2','D-PAD',''],['s3','SPEED 3X','Digit3','D-PAD','']]],
 ['g','ORDERS','',[['army','ARMY','KeyZ','Y','army'],['hold','HOLD POSITION','KeyH','D-PAD','hold'],['stop','STOP','KeyX','D-PAD','stop'],['build','BUILD MENU','KeyB','D-PAD','build'],['uggo','SEND DOWN OR UP','Digit4','D-PAD','uggo'],
  ['bup','UPGRADE / REINFORCE','KeyY','D-PAD','bup'],['sell','SELL (PRESS TWICE)','Backspace','LT+X','bsell:key'],['sky','SKY VIEW','KeyK','D-PAD','sky']]],
 ['g','WHILE PLACING A BUILDING','place',[['place','PLACE IT','Enter','D-PAD','bok']]],
 ['g','CAMPAIGN BUILD PHASE','phase',[['frauto','AUTO / SKIP','KeyN','D-PAD','frauto'],['frok','COMPLETE / START','Enter','D-PAD','frok']]],
 ['v','SELECT AND VIEW','',[['ship','SHIP','KeyT','R3','ship'],['eng','ENGINEERS','KeyE','X','hsel:eng'],['cp','COMMAND POST','KeyQ','D-PAD','hq'],['vug','UNDERHIVE VIEW','KeyI','LT+RB','ugview']]],
 ['v','ORDERS','',[['vclear','PURGE GROUND','KeyU','D-PAD','vclear'],['demol','DEMOLISH','KeyO','D-PAD','tdem'],['stim','STIM','KeyF','D-PAD','stim'],['rally','RALLY POINT','KeyG','D-PAD','rally'],
  ['jload','LOAD JEEP','KeyL','LT+Y','jload'],['junload','UNLOAD JEEP','KeyJ','LT+Y','junload']]],
 ['v','ORBIT','',[['strike','ORBITAL STRIKE','KeyR','D-PAD','horb:strike'],['pod','TURRET POD','KeyC','D-PAD','horb:pod'],['medevac','MEDEVAC','KeyV','D-PAD','horb:medevac']]],
 ['v','WHILE PLACING A WALL','place',[['wrot','ROTATE WALL','KeyO','D-PAD','wrot'],['wgate','FENCE OR GATE','KeyI','D-PAD','wgate']]],
 ['b','SELECT AND VIEW','',[['queen','QUEEN','KeyQ','D-PAD','queen'],['drone','DRONES','KeyC','D-PAD','drone'],['larva','LARVAE','KeyL','D-PAD','larva'],['bug','UNDERHIVE VIEW','KeyU','LT+RB','ugview']]],
 ['b','HIVE','',[['egg','LAY EGG','KeyE','X','egg'],['autolay','AUTO-LAY','KeyI','D-PAD','autolay'],['evolve','EVOLVE','KeyV','D-PAD','evolve'],['ovg','OVERGROW','KeyO','D-PAD','tovg']]],
 ['b','POWERS','',[['scream','SCREAM','KeyR','D-PAD','scream'],['frenzy','FRENZY','KeyF','D-PAD','frenzy'],['dominion','DOMINION','KeyG','R3','dominion'],['guard','ROYAL GUARD MODE','KeyT','LT+LB','ugguard'],['titan','BILE TITAN','KeyJ','D-PAD','titan']]],
 ['b','METEOR INVASION','',[['pfaim','AIM SEED OR WAR','KeyN','D-PAD','pfsel']]]];
const KBA=[],KBI={},KBKNOWN={rfcall:1};
for(const[s,sec,c,rows]of KBDEF)for(const r of rows){const p=r[4].split(':'),o={id:r[0],nm:r[1],k:r[2],pd:r[3],s:s,sec:sec,c:c,act:p[0],arg:p.length>1?p[1]:undefined};
 if(/^pan/.test(o.id))o.pan=o.id.slice(3);if(/^s[123]$/.test(o.id))o.spd=+o.id[1];if(o.id==='zin'||o.id==='zout')o.rep=1;if(o.act)KBKNOWN[o.act]=1;KBA.push(o);KBI[o.id]=o}
// context actions that apply only in part of their context; sw: in its context its key does nothing else (ROTATE WALL
// while a turret is placed does not start a demolition; FENCE OR GATE falls back to the underhive view, as before v4.1)
KBI.pfaim.ok=()=>typeof pfKbOn==='function'&&pfKbOn();// only while the brood aims from orbit (07y)
KBI.wrot.ok=()=>!!(UI.place&&DEF[UI.place]&&DEF[UI.place].wall);KBI.wrot.sw=1;KBI.wgate.ok=()=>UI.place==='fence'||UI.place==='gate';
const KBNOP={id:'',nm:'',nop:1};
// spare keys: they run the action unless the player bound that key to something else
const KBALT={KeyP:'tpause',Delete:'sell',NumpadAdd:'zin',NumpadSubtract:'zout',Numpad0:'zreset'};
const KB={k:{}};
// screen and input state. tab, cur: the focused item (-1 the tabs, 0..n-1 a row, n RESET, n+1 BACK), wait: the action
// waiting for a key, msg/msgT/msgC: the message line, back: the screen it was opened from, kb: the keyboard was used last
// (not a touch), claim: keys held down that ran a non-pan action (they do not pan), hk/ht: the button under the mouse and
// since when, last: the last key that ran an action, lt/lb/pos: the list layout of the last frame (for scrolling to a row)
const KBS={tab:0,cur:-1,wait:'',msg:'',msgT:0,msgC:'',back:'',kb:0,claim:{},hk:'',ht:0,last:'',lt:0,lb:0,pos:[],n:0};
// the columns of a row: the key cap width, the controller label column
const KBCOL={kw:46,pw:34};
const KBTABS=[{nm:'GENERAL',s:'g',c:'#7cff4f'},{nm:'VERTX',s:'v',c:'#4fe3ff'},{nm:'BROOD',s:'b',c:'#ff5fae'}];

// ---------- bindings ----------
function kbDef(){const k={};for(const o of KBA)k[o.id]=o.k;return k}
function kbClash(a,b){if(a===b)return false;const A=KBI[a],B=KBI[b];return A.c===B.c&&(A.s==='g'||B.s==='g'||A.s===B.s)}
function kbLoad(){KB.k=kbDef();const o=OPT.kb;if(!o||typeof o!=='object')return;const mine={};
 for(const id in o)if(KBI[id]&&typeof o[id]==='string'&&(o[id]===''||!kbRefuse(o[id]))){KB.k[id]=o[id];mine[id]=1}
 // a saved key that clashes with another action (a default changed in a later version): the saved choice keeps it
 for(const a of KBA)for(const b of KBA)if(KB.k[a.id]&&KB.k[a.id]===KB.k[b.id]&&kbClash(a.id,b.id)){if(mine[a.id]&&!mine[b.id])KB.k[b.id]='';else if(!mine[a.id])KB.k[a.id]=''}
 kbHintSync()}
function kbSave(){const d=kbDef(),o={};let n=0;for(const id in KB.k)if(KB.k[id]!==d[id]){o[id]=KB.k[id];n++}OPT.kb=n?o:null;saveOpts();kbHintSync()}
// bind action id to key code: the actions that clash take its old key (GENERAL moved onto it: a side action already on that key
// takes the new one, the sides never clash with each other). Returns the ids that moved.
function kbBind(id,code){const k0=KB.k[id]||'',moved=[];if(code===k0)return moved;KB.k[id]=code;
 for(const o of KBA)if(o.id!==id&&KB.k[o.id]===code&&kbClash(id,o.id)){KB.k[o.id]=k0;moved.push(o.id)}
 for(let i=0;i<moved.length;i++){const m=moved[i];if(KBI[m].s!=='g'||!k0)continue;for(const o of KBA)if(o.id!==m&&o.id!==id&&moved.indexOf(o.id)<0&&KB.k[o.id]===k0&&kbClash(m,o.id)){KB.k[o.id]=code;moved.push(o.id)}}
 kbSave();return moved}
function kbReset(){KB.k=kbDef();OPT.kb=null;saveOpts();kbHintSync()}
// keys that can never be bound: the reason, else ''
function kbRefuse(c){if(!c||c==='Unidentified')return'THAT KEY CANNOT BE BOUND';if(c==='Escape')return'ESC CANNOT BE BOUND: IT ALWAYS CANCELS AND GOES BACK';
 if(/^Arrow/.test(c))return'THE ARROWS ALWAYS PAN AND MOVE IN MENUS';
 if(/^(Shift|Control|Alt|Meta|OS|CapsLock|Fn|ContextMenu|NumLock|ScrollLock|Pause|PrintScreen|Lang|Audio|Media|Browser|Launch|Power|Sleep|Wake|Eject)/.test(c))return'SHIFT, CTRL, ALT, CMD AND SYSTEM KEYS CANNOT BE BOUND';return''}

// ---------- names ----------
const KBMAC=(function(){try{return/Mac|iPhone|iPad|iPod/.test(navigator.platform||'')}catch(e){return false}})();
const KBNM={Space:'SPACE',Enter:'ENTER',NumpadEnter:'NUM ENTER',Tab:'TAB',Backspace:KBMAC?'DELETE':'BACKSPACE',Delete:KBMAC?'FWD DEL':'DELETE',Escape:'ESC',
 Equal:'+',Minus:'-',Comma:',',Period:'.',Slash:'/',Semicolon:'SEMICOLON',Quote:'QUOTE',Backquote:'~',BracketLeft:'[',BracketRight:']',Backslash:'BACKSLASH',IntlBackslash:'ISO KEY',
 ArrowUp:'UP',ArrowDown:'DOWN',ArrowLeft:'LEFT',ArrowRight:'RIGHT',Home:'HOME',End:'END',PageUp:'PG UP',PageDown:'PG DN',Insert:'INSERT',
 NumpadAdd:'NUM +',NumpadSubtract:'NUM -',NumpadMultiply:'NUM *',NumpadDivide:'NUM /',NumpadDecimal:'NUM .',NumpadEqual:'NUM ='};
// the name of a key code in the pixel font
function kbCodeName(c){if(!c)return'NONE';const n=KBNM[c];if(n)return n;let m=/^Key([A-Z])$/.exec(c)||/^Digit([0-9])$/.exec(c);if(m)return m[1];
 m=/^Numpad([0-9])$/.exec(c);if(m)return'NUM '+m[1];if(/^F[0-9]{1,2}$/.test(c))return c;return c.toUpperCase().replace(/[^A-Z0-9 ]/g,'').slice(0,9)||'?'}
// the name of the key action id runs on now
function keyName(id){return kbCodeName(KB.k[id])}
// the key that ran the last keyboard action (a toast that says PRESS ... AGAIN), else the binding of id
function kbPressed(id){return KBS.last?kbCodeName(KBS.last):keyName(id)}
// a text with $id marks, as the player reads it
function kbFmt(s){return typeof s!=='string'||s.indexOf('$')<0?s:s.replace(/\$([a-z0-9]+)/g,(m,id)=>KBI[id]?keyName(id):m)}
// the info line hints (HINTS / HHINTS) may name a key as $id: the array holds the line as shown (the info line and the QA
// text checks compare with it) and KBHT remembers its template, so a new binding rewrites it
const KBHT=new Map();
function kbHintSync(){for(const A of[typeof HINTS!=='undefined'?HINTS:null,typeof HHINTS!=='undefined'?HHINTS:null]){if(!A)continue;
 for(let i=0;i<A.length;i++){const t=KBHT.get(A[i])||(A[i].indexOf('$')>=0?A[i]:null);if(!t)continue;const s=kbFmt(t);KBHT.set(s,t);A[i]=s}}}
// spare keys that still work (not bound to anything), for the fixed key notes
function kbSpare(){const l=[];for(const c in KBALT)if(!KBA.some(o=>KB.k[o.id]===c))l.push(kbCodeName(c)+' '+(KBALT[c]==='tpause'?'PAUSES':KBALT[c]==='sell'?'SELLS':KBI[KBALT[c]].nm));return l}

// ---------- battle input ----------
function kbSide(){return G&&G.pt?'v':'b'}
function kbUsed(c,sd){for(const o of KBA)if(KB.k[o.id]===c&&(o.s==='g'||o.s===sd))return o;return null}
// the action key c runs in battle now: a context action that applies, then the side and GENERAL keys, then a spare key
function kbFind(c){if(!c)return null;const sd=kbSide(),cx=[];if(UI.place)cx.push('place');if(G&&G.fr&&G.fr.ph)cx.push('phase');cx.push('');
 for(const x of cx)for(const o of KBA)if(o.c===x&&(o.s==='g'||o.s===sd)&&KB.k[o.id]===c){if(!o.ok||o.ok())return o;if(o.sw)return KBNOP}
 const al=KBALT[c];return al&&!kbUsed(c,sd)?KBI[al]:null}
function kbRun(o,c){if(o.nop)return;KBS.last=c;if(o.pan)return;// held: inputTick pans
 KBS.claim[c]=1;if(o.spd){if(G.mp!==1)G.spd=o.spd;return}if(o.id==='zin'||o.id==='zout'){zoomStep(o.id==='zin'?1:-1);return}if(o.id==='zreset'){zoomReset();return}doAct(o.act,o.arg)}
// zoom keys outside the battle map (world view, sky view): 'zin' / 'zout' / 'zreset' or ''
function kbZoomKey(c){for(const id of['zin','zout','zreset'])if(KB.k[id]===c)return id;const al=KBALT[c];return al&&/^z/.test(al)&&!KBA.some(o=>KB.k[o.id]===c)?al:''}
function kbHeld(id){const c=KB.k[id];return!!(c&&KEYS[c]&&!KBS.claim[c])}
// the camera pan the keys hold now: the arrows and the pan bindings, [-1..1, -1..1]
function kbPanVec(){const l=KEYS.ArrowLeft||kbHeld('panl'),r=KEYS.ArrowRight||kbHeld('panr'),u=KEYS.ArrowUp||kbHeld('panu'),d=KEYS.ArrowDown||kbHeld('pand');return[(r?1:0)-(l?1:0),(d?1:0)-(u?1:0)]}
function kbPanKey(c){return!!c&&(KB.k.panu===c||KB.k.pand===c||KB.k.panl===c||KB.k.panr===c)}
// every key let go (the window lost focus; macOS sends no keyup for keys let go while CMD is held)
function kbClearKeys(){for(const k in KEYS)KEYS[k]=0;KBS.claim={}}
try{window.addEventListener('blur',kbClearKeys)}catch(e){}
// the key of a button (act, arg) on the side the player commands: the hover hint and the guide; '' when it has none
function kbBtnKey(act,arg){if(act==='bx'||act==='clear'||act==='back')return'ESC';if(act==='rfcall')act='bup';
 if(act==='bpick'){if(UI.menu!=='build'||UI.place)return'';let n=0;for(let i=0;i<nB;i++){const b=BTN[i];if(b.act==='bpick'&&!(b.fl&256)){n++;if(String(b.arg)===String(arg))return n<=9?''+n:''}}return''}
 const sd=kbSide();for(const o of KBA)if(o.act===act&&(o.s==='g'||o.s===sd)&&(o.arg===undefined||arg===undefined||String(o.arg)===String(arg)))return KB.k[o.id]?keyName(o.id):'';return''}
// the guide (tutorial) names the key of the button it points at once the keyboard is in use
function kbTutKey(){if(!KBS.kb||UI.pad)return'';if(TUTH.n!==NOW||TUTH.g!==G)tutHLC();
 for(const h of TUTH.l){const i=h.indexOf(':'),k=kbBtnKey(i<0?h:h.slice(0,i),i<0?undefined:h.slice(i+1));if(k&&k!=='ESC')return k}return''}
// mouse over a battle button for a moment: a small KEY X tag above it
function kbHover(){if(UI.pad||UI.hx===undefined||!(NOW-(UI.hT||0)<4)||PT.mode||UI.conf)return;const b=hitBtn(UI.hx,UI.hy),k=b?b.act+'|'+b.arg:'';
 if(k!==KBS.hk){KBS.hk=k;KBS.ht=NOW}if(!b||b.fl&256||NOW-KBS.ht<.35)return;const nm=kbBtnKey(b.act,b.arg);if(!nm)return;
 const s='KEY '+nm,w=tw(s)+8,x=clamp(b.x+(b.w>>1)-(w>>1),2+SAFE.l,W-w-2-SAFE.r),y=b.y>=L.top+12?b.y-11:b.y+b.h+2;uiPill(x,y,w,9,UIC.wa,.95);txt(s,x+4,y+2,UIC.wa)}

// ---------- the KEYBINDS screen ----------
function kbItems(t){const s=KBTABS[t].s,l=[];let sec='';for(const o of KBA){if(o.s!==s)continue;if(o.sec!==sec){sec=o.sec;l.push({h:sec,c:o.c})}l.push({o:o})}return l}
function kbRows(t){return KBA.filter(o=>o.s===KBTABS[t].s)}
// fixed keys, read only, under the GENERAL list
function kbNotes(t){if(t)return['TAP A UNIT, A BUTTON OR THE MAP AS ALWAYS. HOLD LT ON A CONTROLLER FOR THE LT COMBOS.'];const sp=kbSpare();
 return['ALWAYS: THE ARROWS PAN AND MOVE IN MENUS. ESC CANCELS, GOES BACK OR OPENS THE MENU. 1-9 PICK A BUILDING WHILE THE BUILD MENU IS OPEN.',
  'MOUSE: RIGHT-CLICK MOVES OR ATTACKS, SHIFT+CLICK ADDS TO A GROUP, SHIFT+DRAG ADDS A BOX, THE WHEEL ZOOMS.'+(sp.length?' SPARE KEYS: '+sp.join(', ')+'.':''),
  'UNIVERSE MAP: ARROWS PICK A WORLD, ENTER ATTACKS OR CLAIMS, H HOLD, C CLAIM, U UPGRADES, V VIEW. WORLD VIEW: TAB OR E NEXT TAB, H HIDE, U UNDERHIVE, ESC BACK.']}
function kbOpen(){if(SCR!=='keys'){KBS.back=SCR;KBS.wait='';KBS.cur=-1;KBS.msgT=0;KBS.tab=clamp(KBS.tab|0,0,2)}SCR='keys';UI.sy=0;PAD.fk='';sfx('ui')}
function kbClose(){KBS.wait='';SCR=KBS.back&&KBS.back!=='keys'?KBS.back:(MODE==='title'?'main':'pause');KBS.back='';sfx('ui2')}
// BACK, Escape, controller B: first stop waiting for a key
function kbBack(){if(KBS.wait){KBS.wait='';kbMsg('NOTHING CHANGED',UIC.dim);sfx('ui2');return}kbClose()}
function kbMsg(s,c){KBS.msg=s;KBS.msgC=c||UIC.tx;KBS.msgT=4;toast(s,c)}
function kbTab(t){t=clamp(t,0,KBTABS.length-1);if(t===KBS.tab)return;KBS.tab=t;KBS.wait='';UI.sy=0;if(KBS.cur>=0)KBS.cur=0;sfx('ui')}
function kbRowAct(id){const i=kbRows(KBS.tab).findIndex(o=>o.id===id);if(i<0)return;KBS.cur=i;if(KBS.wait===id){KBS.wait='';sfx('ui2');return}KBS.wait=id;sfx('ui')}
// a key pressed while an action waits for one
function kbTry(c){const id=KBS.wait,o=KBI[id];if(!o)return;const no=kbRefuse(c);if(no){kbMsg(no,UIC.wa);sfx('err');return}
 KBS.wait='';if(KB.k[id]===c){kbMsg(o.nm+' IS ON '+kbCodeName(c)+' ALREADY',UIC.dim);sfx('ui');return}
 const mv=kbBind(id,c);kbMsg(o.nm+' NOW ON '+kbCodeName(c)+(mv.length?'. SWAPPED: '+mv.map(m=>KBI[m].nm+' NOW ON '+keyName(m)).join(', '):''),mv.length?UIC.wa:UIC.ac);sfx(mv.length?'warn':'save')}
function kbAskReset(){KBS.wait='';confirmBox('RESET ALL KEYS?','EVERY ACTION GOES BACK TO ITS DEFAULT KEY. W A S D PAN THE CAMERA AGAIN.',()=>{kbReset();kbMsg('ALL KEYS ARE BACK TO THEIR DEFAULTS',UIC.ac)},'RESET',true)}
// keyboard and controller focus: -1 the tabs, 0..n-1 the rows, n RESET, n+1 BACK
function kbNav(d){const n=kbRows(KBS.tab).length;let c=KBS.cur;
 if(d[0]){if(c>=n){c=c===n?n+1:n}else{kbTab(KBS.tab+d[0]);c=KBS.cur;if(c>=0)c=Math.min(c,kbRows(KBS.tab).length-1)}}
 else if(d[1]>0)c=c<0?0:c<n-1?c+1:c<n?n:c;else c=c>=n?n-1:c>=0?c-1:-1;
 KBS.cur=c;KBS.wait='';kbSeen();sfx('ui')}
// scroll so the focused row is in the list
function kbSeen(){const p=KBS.pos[KBS.cur];if(!p||!(KBS.lb>KBS.lt))return;const sy=UI.sy||0,top=KBS.lt+p[0]-sy,bot=top+p[1];
 if(top<KBS.lt+2)UI.sy=clamp(sy-(KBS.lt+2-top)-(KBS.cur===0?14:0),0,UI.smax||0);else if(bot>KBS.lb-2)UI.sy=clamp(sy+(bot-KBS.lb+2),0,UI.smax||0)}
function kbActivate(){const l=kbRows(KBS.tab),n=l.length,c=KBS.cur;if(c<0){kbTab((KBS.tab+1)%KBTABS.length);KBS.cur=-1;return}if(c<n){kbRowAct(l[c].id);return}if(c===n)kbAskReset();else kbClose()}
// keys on the screen (from onKey, before anything else); true when used
// (keys the screen does not use, F5 or F12 say, are left to the browser)
function kbKey(ev){const c=ev.code;if(SCR!=='keys'||UI.conf)return false;const used=()=>{ev.preventDefault();return true};
 if(KBS.wait){if(c==='Escape')kbBack();else kbTry(c);return used()}
 if(c==='Escape'||c==='Backspace'){kbClose();return used()}
 const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[c];if(d){kbNav(d);return used()}
 if(c==='Tab'){kbTab((KBS.tab+(ev.shiftKey?KBTABS.length-1:1))%KBTABS.length);return used()}
 if(/^Digit[1-3]$/.test(c)){kbTab(+c[5]-1);return used()}
 if(c==='Enter'||c==='Space'||c==='NumpadEnter'){kbActivate();return used()}
 const st={PageUp:-96,PageDown:96,Home:-1e4,End:1e4}[c];if(st){UI.sy=clamp((UI.sy||0)+st,0,UI.smax||0);return used()}return true}
// controller D-pad / left stick on the screen (09b_pad); true when used
function kbPadDir(d){if(SCR!=='keys'||UI.conf)return false;kbNav(d);return true}
ACTS.kbopen=()=>kbOpen();ACTS.kbtab=a=>{kbTab(a|0);KBS.cur=-1};ACTS.kbrow=a=>kbRowAct(a);ACTS.kbreset=()=>{KBS.cur=kbRows(KBS.tab).length;kbAskReset()};
// a key cap: a beveled key with a lip; st 'n' default key, 'c' changed by the player, 'w' waiting for a key
function kbCap(x,y,w,h,st){const th=uiTh(),D=UIQ,cv=uiGet('kc'+th+st+w+'x'+h+'@'+D,()=>{const T=UITH[th],U=new UB((w+2)*D,(h+2)*D);ubShadow(U,0,0,U.w,U.h,D,uiC(T.sh));
  const S=st==='w'?{ft:'#6a4a14',fb:'#3a2808',bd:UIC.wa,lit:'#fff1cc',hl:'#8a6420',lp:'#1c1204',rim:T.rim}:st==='c'?{ft:th?'#2c3a4c':'#33224c',fb:th?'#18222f':'#1e1230',bd:'#d8a43c',lit:'#ffe9a0',hl:th?'#3a4c62':'#45305f',lp:th?'#0a0f16':'#0f0818',rim:T.rim}
   :{ft:th?'#2c3a4c':'#33224c',fb:th?'#18222f':'#1e1230',bd:th?'#6f8fb0':'#7a52b4',lit:th?'#c9dcf0':'#c9a8f0',hl:th?'#3a4c62':'#45305f',lp:th?'#0a0f16':'#0f0818',rim:T.rim};
  ubSlab(U,D,D,w*D,(h-1)*D,D,S,{cf:D>1?D-1:0,lip:2,tex:0,th:th,seed:w+h});return U.cv()});ctx.drawImage(cv,x-1,y-1,w+2,h+2)}
// one row: the action, its key cap and its controller button; vis: registered as a button (else drawn only)
function kbRow(o,x,y,w,h,vis){const id=o.id,wait=KBS.wait===id,P=UI.press,pr=vis&&P&&P.act==='kbrow'&&P.arg===id&&P.inside?1:0,fl=wait?4:0;
 if(vis)button(x,y,w,h,'','kbrow',id,fl);else uiBtn(x,y,w,h,fl,false);
 const kw=KBCOL.kw,pw=KBCOL.pw,ty=y+pr+((h-6)>>1),kc=KB.k[id],def=kc===o.k,ky=y+pr+3,kh=h-6;
 txt(o.nm,x+6,ty,wait?UIC.wa:UIC.tx);
 const kx=x+w-pw-kw-6,bl=((NOW*3)|0)%2;kbCap(kx,ky,kw,kh,wait?'w':def?'n':'c');
 txt(wait?(bl?'PRESS':'A KEY'):kbCodeName(kc),kx+(kw>>1),ky+((kh-7)>>1),wait?'#fff1cc':!kc?UIC.dk:def?UIC.tx:UIC.wa,1,1);
 txt(o.pd,x+w-5,ty,o.pd==='D-PAD'?UIC.dk:UIC.dim,1,2)}
// The screen: the title and the tabs pinned at the top, the message line and RESET DEFAULTS / BACK pinned at the bottom, the
// list scrolling between them (menuScroll: touch drag, wheel, keys, D-pad, right stick). Rows that are not wholly in the
// list are drawn but not buttons, so nothing hides under the pinned parts.
function kbDraw(dt){if(MODE!=='title')dimBg(.9);if(KBS.msgT>0)KBS.msgT-=dt||1/60;
 const so=-BOY,P=v=>v+so,mt=UI.mTrack;UI.mTrack=0;
 const w=Math.max(150,Math.min(W-12-SAFE.l-SAFE.r,L.land?330:240)),x=((W-w)>>1)+((SAFE.l-SAFE.r)>>1),tb=KBS.tab,T=KBTABS[tb],short=H<300;
 const rh=Math.max(16,L.btnH-(short?10:6)),gap=short?2:3,th=Math.max(16,L.btnH-(short?8:6)),fh=short?L.btnH:bH();let y=L.top+(short?4:8);
 // ---- header (positions on the screen) ----
 const one=L.land&&w>=300,tx=one?x+tw('KEYBINDS',2)+10:x,tws=one?w-(tx-x):w;
 if(one)txt('KEYBINDS',x,P(y)+((th-10)>>1),UIC.ac,2,0,UIC.sh);else{txt('KEYBINDS',W>>1,P(y),UIC.ac,2,1,UIC.sh);y+=15}
 const ty=y;y+=th+5;const hy=y;y+=9;const lt=y;
 // ---- footer ----
 const by=H-SAFE.b-fh-(short?5:8),ml=wrap(KBS.msgT>0?KBS.msg:kbHint(),w-10).slice(0,2),my=by-5-ml.length*7-(KBS.msgT>0?2:0),lb=my-5;
 KBS.lt=lt;KBS.lb=lb;
 // ---- the list (content coordinates: the first row at lt when not scrolled) ----
 const sy=UI.sy||0,L0=kbItems(tb),rows=kbRows(tb),pos=[];let cy=0;
 ctx.save();ctx.beginPath();ctx.rect(0,lt+so,W,Math.max(0,lb-lt));ctx.clip();
 for(const it of L0){if(it.h){const yy=lt+cy+3;if(yy+9>sy+lt-4&&yy<sy+lb){txt(it.h,x+2,yy,T.c,1,0,UIC.sh);const lx=x+tw(it.h)+6;ctx.fillStyle=T.c;ctx.globalAlpha=.35;ctx.fillRect(lx,yy+2,x+w-lx,1);ctx.globalAlpha=1}cy+=12;continue}
  const i=rows.indexOf(it.o),yy=lt+cy;pos[i]=[cy,rh];const s0=yy-sy;
  if(s0+rh>lt&&s0<lb)kbRow(it.o,x,yy,w,rh,s0>=lt-.5&&s0+rh<=lb+.5);cy+=rh+gap}
 cy+=4;for(const s of kbNotes(tb)){const nl=wrap(s,w-14);const yy=lt+cy;if(yy+nl.length*7>sy+lt-8&&yy<sy+lb){uiBullet(x+3,yy+1,UIC.dim);nl.forEach((l,i)=>txt(l,x+10,yy+i*7,UIC.dim))}cy+=nl.length*7+4}
 ctx.restore();
 KBS.pos=pos;KBS.n=rows.length;
 // scroll range: the end of the list can reach the bottom of the list area
 UI.mY=lt+cy-lb+H-6-SAFE.b;
 // ---- pinned parts, drawn over the list, at screen positions ----
 for(let i=0;i<KBTABS.length;i++){const Q=KBTABS[i],n=KBTABS.length,g=4,cw=Math.floor((tws-g*(n-1))/n),bx=tx+i*(cw+g),bw=i===n-1?tws-i*(cw+g):cw,on=i===tb,Pp=UI.press,pr=Pp&&Pp.act==='kbtab'&&Pp.arg===i&&Pp.inside?1:0;
  button(bx,P(ty),bw,th,'','kbtab',i,on?4:0);txt(Q.nm,bx+(bw>>1),P(ty)+pr+((th-6)>>1),on?Q.c:UIC.dim,1,1,on?UIC.sh:null)}
 txt('ACTION',x+6,P(hy),UIC.dk);txt('KEY',x+w-KBCOL.pw-KBCOL.kw-6+(KBCOL.kw>>1),P(hy),UIC.dk,1,1);txt('PAD',x+w-5,P(hy),UIC.dk,1,2);
 ctx.fillStyle=T.c;ctx.globalAlpha=.5;ctx.fillRect(x,P(lt-2),w,1);ctx.fillRect(x,P(lb+1),w,1);ctx.globalAlpha=1;
 // more list below / above: a blinking arrow on the edge line
 const sm=UI.smax||0,bl=((NOW*2)|0)%2;if(sm>0){ctx.fillStyle=UIC.wa;if(sy<sm-2){const ax=x+w-7,ay=P(lb-1)+bl;for(let i=0;i<3;i++)ctx.fillRect(ax-2+i,ay+i,5-i*2,1)}
  if(sy>2){const ax=x+w-7,ay=P(lt)+1-bl;for(let i=0;i<3;i++)ctx.fillRect(ax-2+i,ay+2-i,5-i*2,1)}
  const tr=lb-lt-6,tk=Math.max(10,tr*tr/(tr+sm)),tyb=lt+3+(sy/sm)*(tr-tk);ctx.fillStyle='rgba(122,74,176,.8)';ctx.fillRect(x+w+3,P(tyb),2,tk)}
 if(KBS.msgT>0){const mw=Math.min(w,Math.max(...ml.map(l=>tw(l)))+12),mx=x+((w-mw)>>1),a=Math.min(1,KBS.msgT*2);uiPill(mx,P(my-2),mw,ml.length*7+4,KBS.msgC,a);ctx.globalAlpha=a;ml.forEach((l,i)=>txt(l,x+(w>>1),P(my+1)+i*7,KBS.msgC,1,1));ctx.globalAlpha=1}
 else ml.forEach((l,i)=>txt(l,x+(w>>1),P(my)+i*7,KBS.wait?(((NOW*3)|0)%2?UIC.wa:'#fff1cc'):UIC.dim,1,1));
 const hw=(w-4)>>1;button(x,P(by),hw,fh,'RESET DEFAULTS','kbreset',0,16);button(x+w-hw,P(by),hw,fh,'BACK','back',0,0);
 // the focused item: the controller ring follows it; with the keyboard, brackets on it
 const n=rows.length,c=KBS.cur,fk=c<0?'kbtab|'+tb:c<n?'kbrow|'+rows[c].id:c===n?'kbreset|0':'back|0';
 if(c>=-1&&(UI.pad||KBS.kb)&&!UI.conf){let fb=null;for(let i=0;i<nB;i++){const b=BTN[i];if(b.act+'|'+b.arg===fk){fb=b;break}}
  if(fb){if(UI.pad)PAD.fk=fk;else uiFocus(fb)}}
 UI.mTrack=mt}
// the line above the buttons: what to do now
function kbHint(){const o=KBI[KBS.wait];if(o)return'PRESS A KEY FOR '+o.nm+(UI.pad?' - B CANCELS':' - ESC CANCELS');
 return UI.pad?'A PICKS AN ACTION, THEN PRESS A KEY ON A KEYBOARD':KBS.kb?'PICK AN ACTION (ARROWS, ENTER), THEN PRESS ITS NEW KEY':'TAP AN ACTION, THEN PRESS ITS NEW KEY ON A KEYBOARD'}
