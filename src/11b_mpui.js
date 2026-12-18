// ===================== 11b_mpui: MULTIPLAYER SCREENS, USERNAMES AND CHAT =====================
// Only in the PC app (window.__XB_NET, see 08b_mpnet). Title screens, SCR:
//   'mp'  MULTIPLAYER: host or join      'mpname'  YOUR NAME      'mpaddr'  JOIN BY ADDRESS
//   'mplobby'  connecting, waiting for a player, and both players before START
// In battle: 'mplost' (the other game is gone: go on against the computer, or quit), the MENU instead of PAUSED,
// CHAT instead of the pause and speed buttons, VS <NAME>, and the waiting line.
// Nothing here touches the network before the MULTIPLAYER screen is open. Tests: test/mp_ui.js.
const MUI={on:0,gen:0,poll:0,stat:null,games:[],err:'',from:'',code:'',addr:'',side:1,size:'medium',bad:0,copied:-1,copyS:'',copyT:0},MPSCR={};
const MPCOL=['#ff8fd0','#4fe3ff'],MPSIDE=['THE BROOD','VERTX'];

// ---------------- text field ----------------
// The game's font has no input of its own: a hidden <input> takes the keys (so paste, arrows and selection work) and
// tfDraw draws its text. While it is open the game keys and the controller do nothing (onKey, padTick).
// tfOpen({id, val, live(): still wanted?, done(text): false = keep it open, fix(text): cleaned, input(text), cancel()})
const TF={on:0,id:'',o:null,el:null,off:0};
function tfOpen(o){if(TF.on&&TF.id===o.id)return;if(!TF.el){const e=TF.el=document.createElement('input');e.type='text';e.autocomplete='off';e.spellcheck=false;e.setAttribute('aria-label','TEXT');
  e.style.cssText='position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;border:0;padding:0;pointer-events:none';
  e.addEventListener('input',()=>{if(!TF.on)return;const f=TF.o.fix;if(f){const at=f(e.value.slice(0,e.selectionStart)).length,v=f(e.value);if(v!==e.value){e.value=v;e.setSelectionRange(at,at)}}if(TF.o.input)TF.o.input(e.value)});
  e.addEventListener('keydown',ev=>{if(!TF.on)return;ev.stopPropagation();if(ev.isComposing)return;
   if(ev.code==='Enter'||ev.code==='NumpadEnter'){ev.preventDefault();tfEnter()}else if(ev.code==='Escape'){ev.preventDefault();const c=TF.o.cancel;tfClose();sfx('ui2');if(c)c()}});
  document.body.appendChild(e)}
 kbClearKeys();TF.on=1;TF.id=o.id;TF.o=o;TF.off=0;TF.el.value=o.val||'';TF.el.focus({preventScroll:true});TF.el.select()}
function tfEnter(){const o=TF.o;if(TF.on&&o.done(TF.el.value)!==false&&TF.o===o)tfClose()}
function tfClose(){if(!TF.on)return;TF.on=0;TF.id='';TF.o=null;TF.el.value='';TF.el.blur()}
function tfTick(){if(!TF.on)return;if(!TF.o.live())tfClose();else if(document.activeElement!==TF.el&&document.hasFocus())TF.el.focus({preventScroll:true})}
// the field id at x,y: what is typed, or val while it is closed (ph if that is empty). fmt(text): how it is shown
function tfDraw(x,y,w,h,id,val,ph,fmt){const on=TF.on&&TF.id===id,f=s=>[...(fmt?fmt(s):s)].map(c=>FIX[c.toUpperCase().charCodeAt(0)]>=0?c:'?').join(''),e=TF.el,v=on?e.value:val||'',ty=y+((h-5)>>1);
 panel(x,y,w,h-1,'#0b0614',on?UIC.ac:UIC.bd2);if(!on){txt(v?f(v).slice(0,(w-8)/4|0):ph||'',x+4,ty,v?UIC.tx:UIC.dk);return}
 const n=Math.max(4,(w-8)/4|0),s=f(v),a=f(v.slice(0,e.selectionStart)).length,b=f(v.slice(0,e.selectionEnd)).length;TF.off=clamp(TF.off,Math.max(0,b-n+1),b);const o=TF.off;
 if(b>a){const p=Math.max(a,o);ctx.fillStyle='#4a2a6e';ctx.fillRect(x+3+(p-o)*4,ty-1,(Math.min(b,o+n)-p)*4+1,7)}
 txt(s.substr(o,n),x+4,ty,UIC.tx);if(((NOW*2)|0)%2===0){ctx.fillStyle=UIC.ac;ctx.fillRect(x+3+(b-o)*4,ty-1,1,7)}}

// ---------------- messages ----------------
function mpuTime(ms){const d=new Date(ms),h=d.getHours();return(h%12||12)+':'+(''+d.getMinutes()).padStart(2,'0')+(h<12?' AM':' PM')}
function mpuClosed(s){return s.why==='day'?'ONLINE CODES CLOSED FOR TODAY - BACK AT '+mpuTime(s.reset):s.why==='busy'?'ONLINE CODES ARE FULL RIGHT NOW - TRY AGAIN IN A FEW MINUTES':'ONLINE CODES ARE UNAVAILABLE RIGHT NOW - USE HOST ON NETWORK'}
// why a match or a try to start one ended. e: {why, reset, name of the other player, via 'code'|'lan'}
function mpuWhy(e){const lan=e.via==='lan',nm=e.name||'THE OTHER PLAYER';switch(e.why){
 case'none':return lan?'COULD NOT REACH THAT ADDRESS':'ROOM NOT FOUND - CHECK THE CODE';
 case'addr':return'COULD NOT REACH THAT ADDRESS';
 case'full':return'THAT GAME IS FULL';
 case'version':return'BOTH PLAYERS NEED THE SAME VERSION - UPDATE AND TRY AGAIN';
 case'port':return'COULD NOT OPEN A GAME ON THIS PC - CLOSE OTHER GAMES AND TRY AGAIN';
 case'time':return e.name?'ROOM CLOSED - A GAME WITH A CODE LASTS UP TO 2 HOURS':'ROOM CLOSED - NOBODY JOINED FOR 30 MINUTES';
 case'left':return nm+' LEFT';
 case'sync':return'GAMES WENT OUT OF SYNC';
 case'lost':return e.name?e.name+' LOST CONNECTION':'CONNECTION LOST';
 case'day':case'busy':return mpuClosed(e);
 case'off':return lan?'NO CONNECTION - TRY AGAIN':mpuClosed(e);
 case'cancel':return'';
 default:return'NO CONNECTION - TRY AGAIN'}}
function mpuErr(e){MUI.err=mpuWhy(e);if(MUI.err)sfx('err')}
const mpuName=()=>MP.peer?MP.peer.name:'THE OTHER PLAYER';
// the first of the texts that fits
const mpuFit=(w,...l)=>l.find(s=>tw(s)<=w)||l[l.length-1];

// ---------------- going from screen to screen ----------------
// every frame: the list of games on the network and the state of the room codes, only while the MULTIPLAYER screen is open
function mpuTick(dt){const on=MODE==='title'&&SCR==='mp'&&!MP.st?1:0;tfTick();if(MUI.copyT>0)MUI.copyT-=dt;
 if(on!==MUI.on){MUI.on=on;MUI.gen++;MUI.games=[];if(on){MUI.stat=null;MUI.poll=0;XNET.on(mpuLan)}XNET.findLan(!!on)}
 if(on&&(MUI.poll-=dt)<=0){MUI.poll=60;const my=MUI.gen;Promise.resolve(XNET.status()).then(s=>{if(my===MUI.gen)MUI.stat=s},()=>{})}}
function mpuLan(type,l){if(type==='lan'&&MUI.on&&Array.isArray(l))MUI.games=l.slice(0,50).filter(g=>g&&typeof g.addr==='string').map(g=>({name:mpPeerName(g.name),side:g.side?1:0,size:MPSIZES[g.size]||'medium',addr:g.addr}))}
function mpuGo(s){tfClose();MUI.err='';MUI.bad=0;SCR=s;if(s==='mpname')mpuNameField();else if(s==='mpaddr')mpuAddrField()}
// after a match or a failed try (mpExit). A failed address goes back to the address, to correct it
function mpuHome(err){const a=MUI.from==='mpaddr'&&err&&!err.name;MUI.from='';UI.conf=null;mpuGo(a?'mpaddr':'mp');if(err)mpuErr(err)}
function mpuJoin(from,call){tfClose();MUI.err='';MUI.from=from;SCR='mplobby';call()}
// ESC, BACK and the controller's B. True: handled here
function mpuBack(){if(MP.st==='scan'||SCR==='mplost')return true;if(MODE!=='title'||!MPSCR[SCR])return false;
 if(SCR==='mplobby')mpLeave();else mpuGo(SCR==='mp'||(SCR==='mpname'&&!cleanName(OPT.name))?'main':'mp');sfx('ui2');return true}
// keys on these screens, before the game's own. ENTER opens the chat line unless it places a building
function mpuKey(c){if(SCR==='mplost')return true;if((c==='Enter'||c==='NumpadEnter')&&!UI.place&&chatOk()){chatOpen();return true}
 if(MODE==='title'&&MPSCR[SCR]&&c==='Escape')return mpuBack();return false}
const mpuCodeFix=s=>String(s).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6),mpuCodeShow=s=>s.length>3?s.slice(0,3)+'-'+s.slice(3):s;
function mpuCodeField(){tfOpen({id:'code',val:MUI.code,fix:mpuCodeFix,input:v=>{MUI.code=v},live:()=>MODE==='title'&&SCR==='mp',done:()=>{ACTS.mpjoin()}})}
function mpuNameField(){tfOpen({id:'name',val:cleanName(OPT.name)||'DRONE-'+(1000+(Math.random()*9000|0)),fix:s=>s.slice(0,24),live:()=>MODE==='title'&&SCR==='mpname',cancel:mpuBack,
 done:v=>{const n=cleanName(v);if(!n){MUI.bad=1;sfx('err');return false}OPT.name=n;saveOpts();sfx('ui');mpuGo('mp')}})}
function mpuAddrField(){tfOpen({id:'addr',val:MUI.addr,fix:s=>s.replace(/[^A-Za-z0-9.:_-]/g,'').slice(0,80),input:v=>{MUI.addr=v},live:()=>MODE==='title'&&SCR==='mpaddr',cancel:mpuBack,done:()=>{ACTS.mpaddrok()}})}
function mpuCopy(i){const t=MP.via==='lan'?MP.addrs[i|0]:mpuCodeShow(mpuCodeFix(MP.code));if(!t)return;const say=ok=>{MUI.copied=i|0;MUI.copyS=ok?'COPIED':'NOT COPIED';MUI.copyT=2};
 const old=()=>{const e=document.createElement('textarea');e.value=t;document.body.appendChild(e);e.select();let ok=false;try{ok=document.execCommand('copy')}catch(err){}e.remove();say(ok)};
 try{navigator.clipboard.writeText(t).then(()=>say(true),old)}catch(e){old()}}

Object.assign(ACTS,{
 mp(){mpuGo(cleanName(OPT.name)?'mp':'mpname');sfx('ui')},
 mpname(){mpuGo('mpname');sfx('ui')},
 mpnameok(){tfEnter()},
 mpside(a){MUI.side=a?1:0;sfx('ui')},
 mpsize(a){MUI.size=a;sfx('ui')},
 mphost(a){if(a==='code'&&mpuShut()){sfx('err');return}sfx('ui');mpuJoin('',()=>mpHost(a,MUI.side,MUI.size))},
 mpcode(){mpuCodeField()},
 mpjoin(){if(mpuShut()){sfx('err');return}if(MUI.code.length<6){mpuCodeField();return}sfx('ui');mpuJoin('',()=>mpJoinCode(MUI.code))},
 mplan(i){const g=MUI.games[i];if(!g)return;sfx('ui');mpuJoin('',()=>mpJoinAddr(g.addr))},
 mpaddr(){mpuGo('mpaddr');sfx('ui')},
 mpaddrf(){mpuAddrField()},
 mpnamef(){mpuNameField()},
 mpaddrok(){if(!MUI.addr){mpuAddrField();return}sfx('ui');mpuJoin('mpaddr',()=>mpJoinAddr(MUI.addr))},
 mpcopy(i){mpuCopy(i);sfx('ui')},
 mpstart(){sfx('ui');mpStart()},
 mpback(){mpuBack()},
 mpchat(){if(TF.on&&TF.id==='chat')tfEnter();else chatOpen()},
 mpmute(){MP.muteChat=MP.muteChat?0:1;sfx('ui')},
 mpsur(){confirmBox('SURRENDER?',mpuName()+' WINS THIS BATTLE.',mpSurrender,'SURRENDER',true)},
 mpkeep(){mpKeepAI();sfx('level')},
 mpquit(){mpLeave();sfx('ui2')},
 endcont(){if(!G||!G.mp)return false;if(G.mp===1)mpLeave();else goTitle();sfx('ui')}});
{const back=ACTS.back;ACTS.back=(a,l,t2)=>{if(!mpuBack())return back?back(a,l,t2):false}}
const mpuShut=()=>!!(MUI.stat&&!MUI.stat.open);

// ---------------- the title's screens ----------------
MPSCR.mp=function(){const g=3,fw=W-SAFE.l-SAFE.r-16,two=fw>=284,w=two?Math.min(214,(fw-14)>>1):Math.min(fw,214),x=SAFE.l+8+((fw-(two?w*2+14:w))>>1),bh=bH(),sh=L.btnH,shut=mpuShut()?1:0;
 let y=hTitle('MULTIPLAYER',L.top+6)+2;
 {const n=cleanName(OPT.name)||'',cw=38,tw0=tw('YOUR NAME ')+4+tw(n)+6+cw;let nx=(W-tw0)>>1;txt('YOUR NAME',nx,y+5,UIC.dim);nx+=tw('YOUR NAME ')+4;txt(n,nx,y+5,UIC.ac);button(nx+tw(n)+6,y,cw,15,'CHANGE','mpname',0,0);y+=19}
 const y0=y,lw=34,hx=x,bw=w-lw;// left, or first: host
 txt('HOST A BATTLE',hx,y,UIC.wa);y+=9;
 {const b=(bw-g)>>1;txt('PLAY AS',hx,y+((sh-6)>>1),UIC.dim);for(const s of[1,0])button(hx+lw+(s?0:b+g),y,b,sh,MPSIDE[s],'mpside',s,MUI.side===s?4:0);y+=sh+g}
 {const b=(bw-g*2)/3|0;txt('MAP',hx,y+((sh-6)>>1),UIC.dim);MPSIZES.forEach((s,i)=>button(hx+lw+i*(b+g),y,b,sh,s.toUpperCase(),'mpsize',s,MUI.size===s?4:0));y+=sh+g}
 button(hx,y,w,bh,'HOST WITH CODE','mphost','code',shut,mpuFit(w-6,'PRIVATE - YOUR IP STAYS HIDDEN','YOUR IP STAYS HIDDEN'),shut?UIC.dk:UIC.ac);y+=bh+g;
 button(hx,y,w,bh,'HOST ON NETWORK','mphost','lan',0,mpuFit(w-6,'SAME WI-FI, OR A FRIEND TYPES YOUR ADDRESS','SAME WI-FI, OR BY ADDRESS','SAME WI-FI'),UIC.dim);y+=bh+g;
 const yEnd=y,jx=two?x+w+14:x;y=two?y0:y+6;// right, or below: join
 txt('JOIN A BATTLE',jx,y,UIC.wa);y+=9;
 {const jw=36,cx=jx+tw('ROOM CODE')+5,cw=w-tw('ROOM CODE')-5-jw-g;txt('ROOM CODE',jx,y+((sh-6)>>1),UIC.dim);tfDraw(cx,y,cw,sh,'code',MUI.code,'___-___',mpuCodeShow);button(cx,y,cw,sh,'','mpcode',0,256);
  button(jx+w-jw,y,jw,sh,'JOIN','mpjoin',0,shut||(MUI.code.length===6?32:0));y+=sh+g+1}
 const l=MUI.games;txt('GAMES ON YOUR NETWORK'+(l.length?' ('+l.length+')':''),jx,y,UIC.dim);y+=8;
 {const end=two?yEnd-bh-g:y+3*18,n=Math.max(1,(end-y)/14|0),rh=Math.min(20,((end-y)/n|0)-1);
  if(!l.length)txt('LOOKING'+'...'.slice(0,((NOW*2)|0)%4),jx,y+3,UIC.dk);
  for(let i=0;i<Math.min(n,l.length);i++){const q=l[i],s=MPSIDE[q.side]+', '+q.size.toUpperCase();button(jx,y,w,rh,'','mplan',i,0);const ty=y+((rh-6)>>1);txt(q.name,jx+5,ty,MPCOL[q.side]);if(tw(q.name)+tw(s)+14<=w)txt(s,jx+w-5,ty,UIC.tx,1,2);y+=rh+1}
  y=end}
 button(jx,y,w,bh,'JOIN BY ADDRESS','mpaddr',0,0,'SHOWS IP ADDRESSES',UIC.dim);y+=bh+g;
 y=Math.max(y,yEnd)+1;const sh1=shut?mpuClosed(MUI.stat):'';
 for(const[s,c]of[[sh1,UIC.wa],[MUI.err===sh1?'':MUI.err,UIC.dn]])if(s)for(const q of wrap(s,fw)){txt(q,W>>1,y,c,1,1);y+=7}
 button(mX(),Math.max(y+2,H-SAFE.b-bh-7),mW(),bh,'BACK','mpback',0,0)};
MPSCR.mpname=function(){const x=mX(),w=mW(),bh=bH();let y=hTitle('YOUR NAME',L.top+Math.round(H*.14))+4;txt('THE OTHER PLAYER SEES THIS NAME',W>>1,y,UIC.dim,1,1);y+=12;
 tfDraw(x,y,w,bh,'name',OPT.name,'');button(x,y,w,bh,'','mpnamef',0,256);y+=bh+5;
 for(const s of wrap('3 TO 16 LETTERS, DIGITS, SPACES, - OR _',w)){txt(s,W>>1,y,MUI.bad?UIC.dn:UIC.dim,1,1);y+=7}y+=6;
 y=mbtn(y,'OK','mpnameok',0,32);mbtn(y,'BACK','mpback',0,0)};
MPSCR.mpaddr=function(){const x=mX(),w=mW(),bh=bH();let y=hTitle('JOIN BY ADDRESS',L.top+Math.round(H*.1))+2;
 for(const s of wrap('THIS WAY SHOWS IP ADDRESSES: THE OTHER PLAYER\'S TO YOU AND YOURS TO THEM. USE IT WITH PEOPLE YOU TRUST.',w)){txt(s,W>>1,y,UIC.wa,1,1);y+=7}y+=5;
 tfDraw(x,y,w,bh,'addr',MUI.addr,'192.168.1.20:47777');button(x,y,w,bh,'','mpaddrf',0,256);y+=bh+4;
 for(const s of wrap(MUI.err||'THE HOST SEES THE ADDRESS ON THEIR SCREEN',w)){txt(s,W>>1,y,MUI.err?UIC.dn:UIC.dim,1,1);y+=7}y+=5;
 y=mbtn(y,'JOIN','mpaddrok',0,32);mbtn(y,'BACK','mpback',0,0)};
MPSCR.mplobby=function(){const bh=bH(),cx=W>>1,by=H-SAFE.b-bh-6,dots='...'.slice(0,((NOW*2)|0)%4),map=MPSIDE[MP.side]+' - '+MP.size.toUpperCase()+' MAP';
 let y=hTitle('MULTIPLAYER',L.top+8)+4;
 if(MP.st==='lobby'){mpuLobby(y,by);return}
 if(MP.st!=='open'||(!MP.code&&!MP.addrs.length)){txt(MP.st==='open'?'OPENING'+dots:'CONNECTING'+dots,cx,(H>>1)-10,'#4fe3ff',1,1,UIC.sh)}
 else{txt('YOU PLAY '+map,cx,y,MPCOL[MP.side],1,1);y+=14;const cp=i=>MUI.copyT>0&&MUI.copied===i?MUI.copyS:'COPY';
  if(MP.via==='code'){txt('ROOM CODE',cx,y,UIC.dim,1,1);y+=10;txt(mpuCodeShow(mpuCodeFix(MP.code)),cx,y,'#fff1cc',3,1,UIC.sh);y+=22;button(cx-30,y,60,L.btnH,cp(0),'mpcopy',0,0);y+=L.btnH+8;
   y=mpuText('GIVE THIS CODE TO YOUR FRIEND. THEY TYPE IT ON THEIR MULTIPLAYER SCREEN.',y,UIC.dim)+6}
  else{txt(MP.addrs.length>1?'YOUR ADDRESSES':'YOUR ADDRESS',cx,y,UIC.dim,1,1);y+=9;MP.addrs.slice(0,4).forEach((a,i)=>{const w=Math.max(tw(a),80)+54,x=(W-w)>>1;txt(a,x+4,y+5,'#fff1cc');button(x+w-46,y,46,15,cp(i),'mpcopy',i,0);y+=17});y+=4;
   y=mpuText('PCS ON YOUR NETWORK SEE THIS GAME IN THEIR LIST. A FRIEND ELSEWHERE TYPES THE ADDRESS. IF WINDOWS ASKS, ALLOW ACCESS.',y,UIC.dim)+6}
  txt('WAITING FOR A PLAYER'+dots,cx-(tw('WAITING FOR A PLAYER...')>>1),y,'#4fe3ff')}
 button(mX(),by,mW(),bh,'CANCEL','mpback',0,0)};
function mpuText(s,y,c){for(const q of wrap(s,Math.min(W-20,230))){txt(q,W>>1,y,c,1,1);y+=7}return y}
function mpuLobby(y,by){const me=cleanName(OPT.name)||'PLAYER',H0=MP.host?me:mpuName(),J0=MP.host?mpuName():me,hs=MP.host?MP.side:1-MP.side,w=Math.min(W-SAFE.l-SAFE.r-16,300),x=(W-w)>>1,bh=bH(),g=4;
 const P=[[H0,MPCOL[hs]],[' ('+MPSIDE[hs]+')',UIC.dim],['  VS  ',UIC.wa],[J0,MPCOL[1-hs]],[' ('+MPSIDE[1-hs]+')',UIC.dim]];
 if(tw(P.map(p=>p[0]).join(''))<=w)txtParts(P,W>>1,y);else{txtParts(P.slice(0,2),W>>1,y);txtParts(P.slice(2),W>>1,y+=8)}y+=9;
 txt(MP.size.toUpperCase()+' MAP',W>>1,y,UIC.dim,1,1);y+=9;txt(MP.host?J0+' JOINED - PRESS START':'WAITING FOR '+H0+' TO START'+'...'.slice(0,((NOW*2)|0)%4),W>>1,y,UIC.ac,1,1);y+=10;
 const ph=by-y-5;panel(x,y,w,ph,'#0f0819',UIC.bd);const on=TF.on&&TF.id==='chat',fh=on?16:0,R=chatRows((w-10)/4|0,(ph-6-fh)/7|0,0);let ry=y+ph-fh-4-R.length*7;
 if(!R.length)txt('SAY HELLO: PRESS ENTER OR CHAT',W>>1,y+((ph-fh)>>1)-3,UIC.dk,1,1);for(const r of R){chatRow(r,x+5,ry);ry+=7}if(on)tfDraw(x+3,y+ph-fh-2,w-6,fh,'chat');
 const n=MP.host?3:2,bw=((w-g*(n-1))/n)|0;button(x,by,bw,bh,'LEAVE','mpback',0,0);button(x+bw+g,by,bw,bh,on?'SEND':'CHAT','mpchat',0,0);if(MP.host)button(x+w-bw,by,bw,bh,'START','mpstart',0,32)}

// ---------------- in battle ----------------
// the menu button, and CHAT where single player has pause and speed
function mpuHudRight(y,bh){const rx=W-SAFE.r-2;button(rx-bh,y,bh,bh,'','menu',0,512);button(rx-bh*3-6,y,bh*2+3,bh,TF.on&&TF.id==='chat'?'SEND':'CHAT','mpchat',0,0);return rx-bh*3-9}
// over everything in a match: the other player's name, the waiting line, chat. Called after the battle and its menus
function mpuDraw(){const nm=mpuName(),cx=(L.viewR+SAFE.l)>>1;
 if(MODE==='game'&&MP.st==='play'&&!G.over){const vs='VS '+nm;if(!SCR)txt(vs,G.pt?Math.max(cx,SAFE.l+123+(tw(vs)>>1)):cx,L.hudB+4,MPCOL[1-MP.side],1,1,UIC.sh);// right of VERTX's status strip
  const s=MP.quiet>6?'CONNECTION LOST - WAITING '+Math.max(0,Math.ceil(MPLOST-MP.quiet)):MP.wait>1?'WAITING FOR '+nm:'';
  if(s){const w=tw(s)+10,c=MP.quiet>6?UIC.dn:UIC.wa,mx=SCR?W>>1:cx,y=SCR?H-SAFE.b-16:L.hudB+19;panel(mx-(w>>1),y,w,12,'rgba(24,12,4,.9)',c);txt(s,mx,y+3,c,1,1)}}// under a menu it sits at the bottom
 const end=MODE==='over'||MODE==='victory';if((MODE==='game'&&!SCR&&!G.over)||end)chatDraw(end)}
// the MENU of a match, and of one continued against the computer (nothing is saved there either)
function mpuPause(){dimBg(.84);const on=G.mp===1,hw=(mW()-4)>>1,x2=mX()+mW()-hw;let y=hTitle(on?'MENU':'PAUSED',L.top+12);
 txt((on?'VS '+mpuName()+' - ':'VS THE COMPUTER - ')+fmtT(G.stats.time),W>>1,y,UIC.dim,1,1);y+=8;txt(on?'THE BATTLE GOES ON':'THIS BATTLE IS NOT SAVED',W>>1,y,UIC.wa,1,1);y+=14;
 y=mbtn(y,'RESUME','resume',0,32);button(mX(),y,hw,bH(),'OPTIONS','opts',0,0);button(x2,y,hw,bH(),'HOW TO PLAY','help',0,0);y+=bH()+5;
 if(on){button(mX(),y,hw,bH(),'KEYBINDS','kbopen',0,0);button(x2,y,hw,bH(),MP.muteChat?'UNMUTE CHAT':'MUTE CHAT','mpmute',0,MP.muteChat?4:0);y+=bH()+5;mbtn(y,'SURRENDER','mpsur',0,16,nm2(mpuName()+' WINS'),UIC.dim)}
 else{y=mbtn(y,'KEYBINDS','kbopen',0,0);mbtn(y,'QUIT TO TITLE','quit',0,16,'THIS BATTLE IS NOT SAVED',UIC.dim)}}
const nm2=s=>mpuFit(mW()-6,s,'');
SCRS.mplost=function(){dimBg(.7);const e=MP.err||{},w=mW(),x=mX(),a=wrap(mpuWhy(e),w-12),b=wrap('THE COMPUTER CAN TAKE OVER '+MPSIDE[1-MP.side]+'. THE BATTLE IS NOT SAVED.',w-12),h=12+(a.length+b.length)*7+8+(bH()+4)*2;let y=(H-h)>>1;
 panel(x,y,w,h,UIC.pn,UIC.dn);y+=6;if(e.why==='lost'){txt('CONNECTION LOST',W>>1,y,UIC.dn,1,1);y+=8}else for(const s of a){txt(s,W>>1,y,UIC.dn,1,1);y+=7}y+=3;for(const s of b){txt(s,W>>1,y,UIC.tx,1,1);y+=7}y+=4;
 button(x+4,y,w-8,bH(),'KEEP PLAYING VS AI','mpkeep',0,32);y+=bH()+4;button(x+4,y,w-8,bH(),'QUIT','mpquit',0,0)};
// the end screen's lines about the other player
function mpuEndLines(y,won){const nm=mpuName(),h=MP.how==='sur'?(won?nm+' SURRENDERED':'YOU SURRENDERED'):MP.how==='left'?nm+' LEFT':'';
 txt((won?'VICTORY OVER ':'DEFEATED BY ')+nm,W>>1,y,MPCOL[1-MP.side],1,1,UIC.sh);y+=8;if(h){txt(h,W>>1,y,UIC.wa,1,1,UIC.sh);y+=8}return y+2}

// ---------------- chat ----------------
function chatOk(){if(!MP.peer||!MP.paired)return false;return MODE==='title'?SCR==='mplobby'&&MP.st==='lobby':MODE==='game'?!SCR&&MP.st==='play'&&!G.over:MP.st==='end'&&(MODE==='over'||MODE==='victory')}
function chatOpen(){if(!chatOk())return;const st=MP.st,m=MODE;tfOpen({id:'chat',val:'',fix:s=>mpFont(s).slice(0,MPCHAT),done:mpType,live:()=>chatOk()&&MP.st===st&&MODE===m});sfx('ui')}
// the last lines as rows of n letters, oldest first, at most max rows. age: only lines newer than that (0: the last 20)
function chatRows(n,max,age){const r=[];let k=0;for(let i=MP.log.length-1;i>=0&&r.length<max&&k<20;i--){const l=MP.log[i],me=l.side===MP.side;if(MP.muteChat&&!me)continue;if(age&&NOW-l.t>age)break;k++;
  const nm=(me?cleanName(OPT.name)||'PLAYER':mpuName())+': ',q=chatBreak(nm+l.s,n);for(let j=q.length-1;j>=0&&r.length<max;j--)r.unshift({s:q[j],n:j?0:nm.length,c:MPCOL[l.side],a:age?clamp(age-(NOW-l.t),0,1):1})}return r}
function chatBreak(s,n){const r=[];while(s.length>n){let k=s.lastIndexOf(' ',n);if(k<n*.5)k=n;r.push(s.slice(0,k));s=s.slice(k).replace(/^ /,'')}r.push(s);return r}
function chatRow(r,x,y){const a=ctx.globalAlpha;ctx.globalAlpha=a*r.a;if(r.n)txt(r.s.slice(0,r.n),x,y,r.c);txt(r.s.slice(r.n),x+r.n*4,y,UIC.tx);ctx.globalAlpha=a}
// bottom left of the battle and of the end screen: new lines for 10 s, at most 6 rows; with the line open the last 20
function chatDraw(end){const x=SAFE.l+4,on=TF.on&&TF.id==='chat',w=end?Math.max(84,mX()-x-8):Math.min(210,L.viewR-x-8),n=(w-6)/4|0;let y=end?H-SAFE.b-4:L.land?H-SAFE.b-14:L.viewB-4;// in landscape the advice line is below it
 if(end){if(MP.paired){y-=L.btnH;button(x,y,Math.min(w,60),L.btnH,on?'SEND':'CHAT','mpchat',0,0)}else{y-=7;txt(mpuName()+' LEFT',x+2,y,UIC.wa,1,0,UIC.sh)}y-=3}
 const fh=on?16:0,R=chatRows(n,on||end?Math.max(3,(H*.45/7)|0):6,on||end?0:10);y-=fh;if(on)tfDraw(x,y,w,fh,'chat');if(!R.length)return;y-=R.length*7+3;
 ctx.fillStyle=on?'rgba(8,2,14,.82)':'rgba(8,2,14,.5)';if(on||end)ctx.fillRect(x,y-1,w,R.length*7+3);
 for(const r of R){if(!on&&!end){ctx.globalAlpha=r.a;ctx.fillRect(x,y-1,r.s.length*4+5,7);ctx.globalAlpha=1}chatRow(r,x+3,y+1);y+=7}}
