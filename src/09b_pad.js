// ===================== GAMEPAD (console controllers through the browser Gamepad API) =====================
// Left stick pans, right stick (up/down) or LB/RB zooms, A acts at the crosshair or presses the focused button,
// B cancels, D-pad moves a focus ring over any on-screen button (menus included), START = tactical pause.
// LT + A at the crosshair adds a unit to the group or takes it out; LT alone clears the group when let go.
const PAD={b:[],fk:'',rep:0,zt:0,st:0};
function padBtn(k){for(let i=0;i<nB;i++){const b=BTN[i];if(!(b.fl&256)&&b.act+'|'+b.arg===k)return b}return null}
function padCur(){return[L.viewR/2,(L.viewT+L.viewB)/2]}
function padTick(dt){let gp=null;try{const a=navigator.getGamepads?navigator.getGamepads():null;if(a)for(const g of a)if(g&&g.connected&&g.buttons&&g.buttons.length>9){gp=g;break}}catch(e){}
 if(!gp){UI.pad=0;return}UI.pad=1;
 const now=[];for(let i=0;i<17;i++)now[i]=!!(gp.buttons[i]&&(gp.buttons[i].pressed||gp.buttons[i].value>.5));const prev=PAD.b,hit=i=>now[i]&&!prev[i];PAD.b=now;if(TF.on||MP.st==='scan')return;// 11b_mpui
 const ax=gp.axes||[],dz=v=>Math.abs(v)<.2?0:v,lx=dz(ax[0]||0),ly=dz(ax[1]||0),ry=dz(ax[3]||0);
 const game=MODE==='game'&&!SCR&&!UI.conf;
 if(typeof wvPad==='function'&&wvPad(dt,now,prev,lx,ly,ry))return;// the world view (07w_view)
 if(game&&(lx||ly)){PAD.fk='';const sp=240*dt/ZM.z;CAM.x+=lx*Math.abs(lx)*sp;CAM.y+=ly*Math.abs(ly)*sp;clampCam()}
 if(game&&ry)uxZoomBy(Math.exp(-ry*Math.abs(ry)*dt*1.6));
 let dir=null;const dp=now[12]?[0,-1]:now[13]?[0,1]:now[14]?[-1,0]:now[15]?[1,0]:(!game&&(lx||ly))?(Math.abs(lx)>Math.abs(ly)?[Math.sign(lx),0]:[0,Math.sign(ly)]):null;
 if(dp){PAD.rep-=dt;if(PAD.rep<=0){dir=dp;PAD.rep=PAD.st?.13:.38;PAD.st=1}}else{PAD.rep=0;PAD.st=0}
 // the update log keeps its buttons pinned, so up / down scroll its page; the KEYBINDS list moves its own focus (09f_keys);
 // the right stick scrolls any long menu
 if(dir){if(SCR==='ulog'&&!dir[0]&&UI.smax>0)UI.sy=clamp((UI.sy||0)+dir[1]*28,0,UI.smax);else if(!kbPadDir(dir))padMove(dir)}
 if(!game&&ry&&UI.smax>0&&SCR!=='sky')UI.sy=clamp((UI.sy||0)+ry*Math.abs(ry)*dt*320,0,UI.smax);
 const fb=PAD.fk?padBtn(PAD.fk):null;if(PAD.fk&&!fb)PAD.fk='';
 if(hit(0)){if(fb)doAct(fb.act,fb.arg,false);else if(game){const c=padCur();if(now[6]){PAD.ltU=1;selToggle(c[0],c[1])}else tapWorld(c[0],c[1])}else padMove([0,1])}
 if(hit(1)){if(UI.conf)doAct('cno');else if(game){if(PAD.fk)PAD.fk='';else if(UI.place||UI.menu||UI.rally||UI.strike)doAct('bx');else if(SEL.length)doAct('clear')}
  else if(MODE==='game'&&SCR)doAct(SCR==='pause'?'resume':'back');else if(MODE==='title'&&SCR!=='main')doAct('back')}
 if(MODE==='game'&&SCR==='sky'){if(ry)skySetZ(skyZoom()*Math.exp(-ry*Math.abs(ry)*dt*1.6));if(hit(4))doAct('skyz',-1);if(hit(5))doAct('skyz',1)}
 if(!game)return;
 if(hit(2)){if(now[6]&&typeof bldPadSell==='function'&&bldPadSell())PAD.ltU=1;else doAct(G.mode==='human'?'hsel':'egg')}if(hit(3)){if(now[6]&&typeof watchPadY==='function'&&watchPadY())PAD.ltU=1;else doAct('army')}
 if(hit(4)){if(now[6]&&typeof ugPad==='function'&&ugPad(4))PAD.ltU=1;else zoomStep(-1)}// LT+LB: royal guard mode (07k_under)
 if(hit(5)){if(now[6]&&typeof ugPad==='function'&&ugPad(5))PAD.ltU=1;else zoomStep(1)}// LT+RB: surface / underhive view
 if(hit(7)){const c=padCur();rightClick(c[0],c[1])}if(hit(6))PAD.ltU=0;if(prev[6]&&!now[6]&&!PAD.ltU)doAct('clear');
 if(hit(9))doAct('tpause');if(hit(8))doAct('menu');if(hit(10))zoomReset();if(hit(11))doAct(G.mode==='human'?'ship':'dominion')}
// fl 4096: a corner button the first D-pad press skips (it starts at the top), so focus lands on the screen's own actions
function padMove(d){if(!nB)return;const cur=PAD.fk?padBtn(PAD.fk):null,c=padCur();
 const cx=cur?cur.x+cur.w/2:(MODE==='game'&&!SCR?c[0]:W/2),cy=cur?cur.y+cur.h/2:(MODE==='game'&&!SCR?H:-20);
 let best=null,bs=1e9;for(let i=0;i<nB;i++){const b=BTN[i];if(b.fl&256||b===cur||!cur&&b.fl&4096)continue;const dx=b.x+b.w/2-cx,dy=b.y+b.h/2-cy,al=dx*d[0]+dy*d[1];if(al<=2)continue;
  const sc=al+Math.abs(dx*d[1]-dy*d[0])*2.4;if(sc<bs){bs=sc;best=b}}
 if(best){PAD.fk=best.act+'|'+best.arg;sfx('ui');if(UI.smax>0){if(best.y<L.top+10)UI.sy=clamp(UI.sy-(L.top+10-best.y),0,UI.smax);else if(best.y+best.h>H-10)UI.sy=clamp(UI.sy+(best.y+best.h-H+10),0,UI.smax)}}}
function drawPadFocus(){const b=PAD.fk?padBtn(PAD.fk):null;if(!b)return;uiFocus(b)}// animated corner brackets (09d_uiart.js)
function drawPadCursor(){const c=padCur(),x=c[0]|0,y=c[1]|0;ctx.fillStyle=UIC.sh;ctx.fillRect(x-6,y-1,13,3);ctx.fillRect(x-1,y-6,3,13);ctx.fillStyle=PAD.fk?UIC.dim:'#fff1cc';ctx.fillRect(x-5,y,4,1);ctx.fillRect(x+2,y,4,1);ctx.fillRect(x,y-5,1,4);ctx.fillRect(x,y+2,1,4)}
