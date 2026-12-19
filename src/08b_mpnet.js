// ===================== 08b_mpnet: A MATCH BETWEEN TWO PCS =====================
// The network itself is in the PC app (desktop/net.js), which gives the page window.__XB_NET: a pipe that carries text
// to the other player's game, in order. Without it (browser, iPhone) nothing here runs.
// The match is a lockstep: a turn is 6 steps, and each PC sends its player's orders MP.d turns before they run. A PC runs
// turn n only when it has the other PC's message for turn n; then both run the same orders at the same step.
// Once a second both send a checksum (mpHash). If they differ, the host sends its battle again and both reload it.
// Public: mpHost, mpJoinCode, mpJoinAddr, mpStart, mpSay, mpType, mpSurrender, mpKeepAI, mpLeave; cleanName; mpTick and mpFrame for
// the main loop (12_main). test/mp.js plays matches between two pages.
//
// MP.st, the state of the match:
//   ''       none                         'open'   hosting, waiting for the other player
//   'join'   on the way in                'lobby'  both are here; the host may START
//   'scan'   the hive's head start runs   'play'   the battle
//   'lost'   the other game is gone: keep playing against the computer, or quit
//   'end'    the battle is decided; chat still works
// MP.err: why the last match or try ended, {why, reset, name}: 'version', 'sync', 'left', 'lost', 'time', or what the pipe said
// Messages are JSON with a kind k:
//   hi {v,n} version and name    no {why}           set {side,size} what the host chose      pg / po {t} ping and answer
//   go head start   pr {f} its progress   st {e,i,n,t,s} the battle in pieces   rd {e} loaded   run {e,d} begin, order delay
//   t {e,n,o,c} a turn's orders   c {s} chat         sur surrender     ov {w} over, winner       bye
const XNET=(function(){try{return window.__XB_NET||null}catch(e){return null}})();
const MPTL=6,MPMAX=100,MPSUMT=10,MPSYNCS=3,MPLOST=20,MPCUT=60000,MPBIG=256*1024,MPCHAT=80,MPENTS=5000,MPSIZES=['small','medium','big'];

function mpClear(){Object.assign(MP,{on:0,sim:0,mute:0,out:[],gen:(MP.gen|0)+1,st:'',host:0,via:'',side:0,size:'medium',code:'',addrs:[],peer:null,paired:0,
 quiet:0,wait:0,pgT:0,rtt:[],d:2,pr:0,prT:0,ep:0,n:0,s:0,sent:-1,mine:new Map(),theirs:new Map(),sums:new Map(),part:null,hold:0,need:0,bad:0,syncs:0,ov:null,how:'',log:[],inq:[],inT:0,outq:[],outT:0,muteChat:0})}
mpClear();

// ---------------- names and text from the other PC ----------------
// a username: 3 to 16 letters, digits, spaces, - and _, in capitals; null if it is not one
function cleanName(s){s=String(s==null?'':s).toUpperCase().trim();return/^[A-Z0-9 _-]{3,16}$/.test(s)?s:null}
function mpPeerName(s){return cleanName((typeof s==='string'?s.slice(0,600):'').toUpperCase().replace(/[^A-Z0-9 _-]/g,'').trim().slice(0,16))||'PLAYER'}
const mpFont=s=>[...s.toUpperCase()].filter(c=>FIX[c.charCodeAt(0)]>=0).join('');// only what the game's font can show
function mpText(s){return typeof s==='string'?mpFont(s.slice(0,600)).trim().slice(0,MPCHAT):''}
const mpInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;

// ---------------- connect ----------------
function mpSend(m){if(XNET)try{XNET.send(JSON.stringify(m))}catch(e){}}
function mpOpen(st,o,call){if(!XNET||MP.st)return Promise.resolve(false);mpClear();Object.assign(MP,{st:st,err:null},o);const my=MP.gen;XNET.on(mpEvent);
 return Promise.resolve().then(()=>my===MP.gen?call():null).catch(()=>null).then(r=>{if(my!==MP.gen)return false;if(!r||!r.ok){mpExit({why:r&&r.why||'off',reset:r&&r.reset||0});return false}
  if(r.code)MP.code=String(r.code);if(Array.isArray(r.addrs))MP.addrs=r.addrs.map(String);return true})}
// via: 'code' a room code through the relay, 'lan' a server on this PC. side: what the host plays
function mpHost(via,side,size){const o={host:1,via:via,side:side?1:0,size:MPSIZES.includes(size)?size:'medium'};
 return mpOpen('open',o,()=>via==='lan'?XNET.hostLan({name:OPT.name,side:o.side,size:MPSIZES.indexOf(o.size)}):XNET.hostCode())}
function mpJoinCode(code){return mpOpen('join',{via:'code'},()=>XNET.joinCode(code))}
function mpJoinAddr(addr){return mpOpen('join',{via:'lan'},()=>XNET.joinAddr(addr))}
// leave whatever is going on. err: shown on the MULTIPLAYER screen
function mpExit(err){if(!MP.st)return;const fight=MP.st==='scan'||(G&&G.mp===1);if(err){err.via=MP.via;if(MP.peer)err.name=MP.peer.name}
 if(XNET){XNET.on(null);XNET.close()}
 if(fight){goTitle();G=null}
 mpClear();MP.err=err||null;mpuHome(err)}// 11b_mpui: back to the MULTIPLAYER screen
function mpLeave(){if(MP.st)mpSend({k:'bye'});mpExit(null)}

// ---------------- what the pipe says ----------------
function mpEvent(type,data){if(!MP.st)return;
 if(type==='peer'){MP.paired=1;MP.quiet=0;mpSend({k:'hi',v:XNET.version,n:OPT.name})}
 else if(type==='msg')mpMsg(data);
 else if(type==='closed')mpGone(data&&data.why||'lost',data&&data.reset)}
// the other game is gone: 'left' it closed the line, anything else it just stopped
function mpGone(why,reset){MP.paired=0;
 if(MP.st==='play'){if(MP.ov!==null)return;// it has seen the end of the battle; this PC has the turns to get there too
  if(why==='left')mpEnd(1,'left');else mpLost(why==='sync'||why==='time'?why:'lost')}
 else if(MP.st!=='end'&&MP.st!=='lost'&&MP.st)mpExit({why:why,reset:reset||0})}
function mpMsg(s){if(typeof s!=='string'||s.length>MPBIG)return;let m;try{m=JSON.parse(s)}catch(e){return}
 if(!m||typeof m!=='object'||typeof m.k!=='string'||!MPK.has(m.k))return;MP.quiet=0;MPK.get(m.k)(m)}
const MPK=new Map(Object.entries({
 hi(m){if(MP.peer)return;if(m.v!==XNET.version){mpSend({k:'no',why:'version'});mpExit({why:'version'});return}
  MP.peer={name:mpPeerName(m.n),side:1-MP.side};if(MP.host){mpSend({k:'set',side:MP.side,size:MP.size});MP.st='lobby'}},
 no(m){if(MP.st==='open'||MP.st==='join')mpExit({why:m.why==='version'?'version':'lost'})},
 set(m){if(MP.host||!MP.peer||(MP.st!=='join'&&MP.st!=='lobby')||!mpInt(m.side,0,1)||!MPSIZES.includes(m.size))return;MP.side=1-m.side;MP.peer.side=m.side;MP.size=m.size;MP.st='lobby'},
 pg(m){if(mpInt(m.t,0,1e12))mpSend({k:'po',t:m.t})},
 po(m){const r=performance.now()-m.t;if(r>=0&&r<6e4){MP.rtt.push(r);if(MP.rtt.length>5)MP.rtt.shift()}},
 go(){if(!MP.host&&MP.st==='lobby'){MP.st='scan';MP.pr=0}},
 pr(m){if(!MP.host&&MP.st==='scan'&&m.f>=0&&m.f<=1)MP.pr=m.f},
 st:mpPiece,
 rd(m){if(MP.host&&MP.hold&&m.e===MP.ep){MP.d=mpDelay();mpSend({k:'run',e:MP.ep,d:MP.d});mpRunOn()}},
 run(m){if(!MP.host&&MP.hold&&!MP.part&&m.e===MP.ep&&mpInt(m.d,2,6)){MP.d=m.d;mpRunOn()}},
 t:mpTheirTurn,
 c(m){const s=mpText(m.s);if(s&&MP.peer&&MP.inq.length<3)MP.inq.push(s)},
 sur(){if(MP.st==='play')mpEnd(1,'sur')},
 ov(m){if(MP.st==='play'&&mpInt(m.w,0,1)){MP.ov=m.w;if(MP.hold)mpEnd(MP.ov===MP.side)}},
 bye(m){mpGone(m.why==='sync'?'sync':'left')}}));

// ---------------- the head start and the battle's hand-over ----------------
// the order delay in turns: one way of the connection plus a margin for uneven delivery; 2 turns on a normal connection.
// The host picks it each time a battle is handed over, from the last five pings
function mpDelay(){const r=MP.rtt.length?Math.max(...MP.rtt):100;return clamp(Math.ceil((r/2+50)/100)+1,2,6)}
// the host starts: the hive AI plays the Brood's 6 minutes behind the SCANNING screen, as before any VERTX battle
function mpStart(){if(!MP.host||MP.st!=='lobby')return;mpSend({k:'go'});MP.st='scan';MP.pr=0;
 CMP.u=CMP.next=null;// no campaign in this battle; CONTINUE loads its universe from the slot
 newMatch({side:1,diff:1,size:MP.size,seed:(Math.random()*4294967296)>>>0});G.tut=-1}
function mpScan(dt){if(!MP.host||MP.hold)return;const P=G.pre;
 if(P){MP.pr=clamp(1-G.vxT/P.t0,0,1);MP.prT-=dt;if(MP.prT<=0){MP.prT=.25;mpSend({k:'pr',f:MP.pr})}preRun(22);if(G.pre)return}
 mpHand()}
// the host hands over its battle. Both load the same text, the host too
function mpHand(){const s=JSON.stringify(mpState()),n=Math.ceil(s.length/MPCUT),t=MP.n;MP.ep++;
 for(let i=0;i<n;i++)mpSend({k:'st',e:MP.ep,i:i,n:n,t:t,s:s.substr(i*MPCUT,MPCUT)});mpTake(JSON.parse(s),t)}
// can this PC load that battle? The other PC may send anything, and a giant map alone would freeze this one
function mpStateOK(o){const num=v=>typeof v==='number'&&isFinite(v),s=o&&o.state,g=s&&s.g,z=MAPSZ[MP.size];
 return!!g&&typeof g==='object'&&s.v===SAVEV&&g.ww===z[0]&&g.wh===z[1]&&num(o.rs)&&Array.isArray(o.fog)&&o.fog.length===2&&o.fog.every(x=>typeof x==='string')&&
  Array.isArray(s.e)&&s.e.length<=MPENTS&&s.e.every(e=>!!e&&num(e.x)&&num(e.y)&&num(e.h)&&num(e.m))}
function mpPiece(m){if(MP.host||(MP.st!=='scan'&&MP.st!=='play')||typeof m.s!=='string'||m.s.length>MPCUT||!mpInt(m.n,1,200)||!mpInt(m.t,0,1e9))return;
 if(m.i===0&&m.e===MP.ep+1){MP.ep=m.e;MP.part=[];MP.hold=1}
 if(!MP.part||m.e!==MP.ep||m.i!==MP.part.length)return;MP.part.push(m.s);if(MP.part.length<m.n)return;
 const s=MP.part.join('');MP.part=null;
 try{const o=JSON.parse(s);if(!mpStateOK(o))throw new Error('not a battle for this match');mpTake(o,m.t)}catch(e){console.warn('battle not readable: '+e.message);mpSend({k:'bye',why:'sync'});mpGone('sync');return}
 if(m.e>1)MP.syncs++;mpSend({k:'rd',e:MP.ep})}
// load the battle and start counting turns from 0. Orders given but not yet run when it was packed (turn t) are sent again
function mpTake(o,t){const first=MP.ep<2,again=[];for(const[n,l]of[...MP.mine].sort((a,b)=>a[0]-b[0]))if(n>=t)again.push(...l);
 mpLoad(o.state,MP.side,{fog:o.fog,rs:o.rs,keepView:!first});CMP.u=CMP.next=null;UI.info=null;UI.lastTapE=null;
 if(first){UI.place='';UI.menu='';UI.rally=UI.strike=0;UI.conf=UI.evo=null;SCR='';selectOnly([])}
 Object.assign(MP,{on:1,hold:1,need:0,bad:0,n:0,s:0,sent:-1,wait:0});MP.out=again.concat(MP.out);MP.mine.clear();MP.theirs.clear();MP.sums.clear()}
function mpRunOn(){MP.hold=0;acc=0;if(MP.st==='scan'){MP.st='play';mpIntro()}}
// the arrival, as each side sees it in single player
function mpIntro(){fxReset();UI.toasts.length=0;const lz=G.h.lz,q=G.queen||G.heart;
 if(G.pt){if(lz)centerOn(lz.x,lz.y+10);banner('THE VANGUARD IS IN ORBIT','KILL THE HIVE HEART AND THE QUEEN',UIC.cy);toast('TAP SHIP TO ORDER MORE TROOPS',UIC.cy);sfx('level')}
 else{if(q)centerOn(q.x,q.y-8);banner('VERTX FOUND THE HIVE','THE MOTHERSHIP IS IN ORBIT - TROOPS INBOUND',UIC.dn);if(lz)ping(lz.x,lz.y);sfx('alarm')}}

// ---------------- turns ----------------
// every frame while there is a match: pings (few in the battle: the relay lets 22 messages a second through, and the turns are 20), the silence count, and the host's head start
function mpTick(dt){
 if(MP.paired){MP.pgT-=dt;if(MP.pgT<=0){MP.pgT=MP.st==='play'?3:1;mpSend({k:'pg',t:Math.round(performance.now())})}
  MP.quiet+=dt;if(MP.quiet>MPLOST)mpGone('lost')}
 mpChatTick(dt);
 if(MP.st==='scan')mpScan(dt)}
// run up to 10 steps of the battle; returns how many. Stops where the other PC's turn is missing (MP.wait: for how long).
// The time spent waiting is not made up for: the PC that is ahead falls into step. Else it would rush and wait again in every turn
function mpFrame(dt){let n=0;if(MP.st!=='play')return 0;acc=Math.min(acc+dt,10*STEP);
 while(acc>STEP-1e-9&&n<10&&MP.st==='play'&&!MP.hold){
  if(!MP.s&&!mpTurn()){acc=STEP;break}
  try{mpStep()}catch(e){console.warn('step: '+e.message);MP.bad=1}
  acc-=STEP;n++;if(++MP.s===MPTL){MP.s=0;MP.n++}
  if(G.over)mpOver()}
 MP.wait=n?0:MP.wait+dt;return n}
// the start of turn n: send the orders for turn n+d, then run both sides' orders of turn n. False: not yet
function mpTurn(){const n=MP.n;
 if(MP.need){MP.need=0;mpResync();return false}
 if(MP.sent<n){MP.sent=n;const l=mpPack(),m={k:'t',e:MP.ep,n:n+MP.d,o:l};
  if(n&&n%MPSUMT===0){m.c=[n,MP.bad?'?'+MP.host:mpHash()];mpSum(n,m.c[1],0)}
  MP.mine.set(n+MP.d,l);mpSend(m)}
 if(MP.need)return false;
 if(n>=MP.d&&!MP.theirs.has(n)){if(MP.ov!==null)mpEnd(MP.ov===MP.side);return false}
 const a=MP.mine.get(n)||[],b=MP.theirs.get(n)||[],me=MP.side,l=MP.host?[[a,me],[b,1-me]]:[[b,1-me],[a,me]];MP.mine.delete(n);MP.theirs.delete(n);
 for(const[o,side]of l)for(const x of o)mpRun(x,side);
 return true}
// the next orders to send, as the other PC will read them. The relay drops messages over 256 KB, so a flood is spread out
function mpPack(){let n=0,size=0;while(n<MP.out.length&&n<MPMAX&&size<MPCUT)size+=JSON.stringify(MP.out[n++]||0).length;return JSON.parse(JSON.stringify(MP.out.splice(0,n)))}
function mpTheirTurn(m){if(MP.st!=='play'||m.e!==MP.ep||!Array.isArray(m.o)||!mpInt(m.n,Math.max(MP.n,MP.d),MP.n+2*MP.d+1)||MP.theirs.has(m.n))return;
 MP.theirs.set(m.n,m.o.slice(0,MPMAX));if(Array.isArray(m.c)&&mpInt(m.c[0],0,m.n))mpSum(m.c[0],String(m.c[1]).slice(0,12),1)}
// the host compares the two checksums of a turn when it has both
function mpSum(n,h,w){if(!MP.host)return;const s=MP.sums.get(n)||[];s[w]=h;MP.sums.set(n,s);if(s[0]===undefined||s[1]===undefined)return;
 MP.sums.delete(n);if(s[0]!==s[1]&&!MP.hold)MP.need=1}
function mpResync(){if(MP.syncs>=MPSYNCS){mpSend({k:'bye',why:'sync'});mpGone('sync');return}MP.syncs++;mpHand()}

// ---------------- the end ----------------
// the battle has a winner on this PC. The other one gets there by itself, or hears who won if its turns run out
function mpOver(){MP.on=0;MP.st='end';UI.conf=null;mpSend({k:'ov',w:G.won?G.pt:1-G.pt})}
// decided without a battle: how 'sur' surrender, 'left', or '' the other PC saw the end
function mpEnd(won,how){if(MP.st!=='play')return;MP.on=0;MP.st='end';UI.conf=null;MP.how=how||'';endMatch(won)}
function mpSurrender(){if(MP.st!=='play')return;mpSend({k:'sur'});mpEnd(0,'sur')}
function mpLost(why){MP.st='lost';MP.err={why:why,name:MP.peer&&MP.peer.name};UI.place='';UI.menu='';UI.conf=null;SCR='mplost'}
// go on alone: the computer takes the other side. Still no saves: the battle began as a multiplayer battle
function mpKeepAI(){if(MP.st!=='lost')return;if(XNET){XNET.on(null);XNET.close()}mpClear();MP.err=null;G.mp=2;acc=0;if(SCR==='mplost')SCR=''}

// ---------------- chat ----------------
// one line a second each way. A line typed sooner waits; of a flood from the other side only a few lines are kept
function mpType(s){s=mpText(s);if(s&&MP.outq.length<5)MP.outq.push(s)}
function mpChatTick(dt){MP.outT-=dt;MP.inT-=dt;if(MP.outq.length&&MP.outT<=0){MP.outT=1;mpSay(MP.outq.shift())}
 if(MP.inq.length&&MP.inT<=0){MP.inT=.9;mpLog(1-MP.side,MP.inq.shift());if(!MP.muteChat)sfx('chat')}}
function mpLog(side,s){MP.log.push({side:side,s:s,t:NOW});if(MP.log.length>100)MP.log.shift()}
function mpSay(s){s=mpText(s);if(!s||!MP.peer||!MP.paired)return false;mpSend({k:'c',s:s});mpLog(MP.side,s);return true}
