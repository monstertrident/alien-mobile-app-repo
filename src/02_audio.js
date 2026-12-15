// ===================== AUDIO =====================
const AU={ctx:null,master:null,sfx:null,mus:null,noise:null,last:{},voices:0,step:0,nextT:0,timer:0,battle:0,ok:false};
function auInit(){if(AU.ctx)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
 AU.ctx=new AC();AU.master=AU.ctx.createGain();AU.master.gain.value=.55;AU.master.connect(AU.ctx.destination);
 AU.sfx=AU.ctx.createGain();AU.sfx.gain.value=OPT.sfx?.7:0;AU.sfx.connect(AU.master);
 AU.mus=AU.ctx.createGain();AU.mus.gain.value=OPT.mus?.32:0;AU.mus.connect(AU.master);
 const n=AU.ctx.sampleRate,b=AU.ctx.createBuffer(1,n,n),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;AU.noise=b;AU.ok=true;
 AU.timer=setInterval(musTick,60)}catch(e){AU.ok=false}}
function auUnlock(){try{auInit();if(!AU.ctx)return;if(AU.ctx.state!=='running')AU.ctx.resume();
 const s=AU.ctx.createBufferSource();s.buffer=AU.ctx.createBuffer(1,1,22050);s.connect(AU.ctx.destination);s.start(0)}catch(e){}}
function auApplyOpts(){if(!AU.ctx)return;AU.sfx.gain.value=OPT.sfx?.7:0;AU.mus.gain.value=OPT.mus?.32:0}
function osc(type,f0,f1,t,dur,vol,dest,att){const c=AU.ctx,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);
 if(f1&&f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
 g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vol,t+(att||.004));g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.connect(g);g.connect(dest||AU.sfx);o.start(t);o.stop(t+dur+.02);AU.voices++;o.onended=()=>{AU.voices--}}
function nz(t,dur,vol,ft,f0,f1,dest,q){const c=AU.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=AU.noise;
 f.type=ft||'lowpass';f.frequency.setValueAtTime(f0||2000,t);if(f1)f.frequency.exponentialRampToValueAtTime(f1,t+dur);f.Q.value=q||1;
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f);f.connect(g);g.connect(dest||AU.sfx);
 s.start(t,Math.random()*.5);s.stop(t+dur+.02);AU.voices++;s.onended=()=>{AU.voices--}}
const SFXGAP={gun:.06,flame:.12,acid:.07,bite:.06,hit:.05,spore:.1,splat:.08,dart:.07,rail:.15,shell:.12,boom:.08,step:.2};
// sfx(name, [worldX, worldY]) - positional sounds are attenuated when off screen
function sfx(name,wx,wy){if(!AU.ok||!OPT.sfx||!AU.ctx||AU.ctx.state!=='running')return;
 const c=AU.ctx,t=c.currentTime,gap=SFXGAP[name]||.03;if(AU.last[name]&&t-AU.last[name]<gap)return;if(AU.voices>26)return;AU.last[name]=t;
 let v=1;if(wx!==undefined&&typeof CAM!=='undefined'){const dx=wx-(CAM.x+W/2),dy=wy-(CAM.y+H/2),d=Math.sqrt(dx*dx+dy*dy);v=d<130?1:d>320?0:1-(d-130)/190;if(v<=0)return}
 switch(name){
 case'ui':osc('square',660,880,t,.05,.08*v);break;
 case'ui2':osc('square',440,330,t,.06,.07*v);break;
 case'err':osc('square',140,110,t,.14,.1*v);break;
 case'sel':osc('square',520,780,t,.05,.06*v);osc('square',780,1040,t+.03,.04,.04*v);break;
 case'cmd':osc('triangle',300,620,t,.08,.12*v);break;
 case'atk':osc('square',260,180,t,.08,.07*v);osc('triangle',520,260,t+.02,.07,.08*v);break;
 case'egg':nz(t,.12,.18*v,'lowpass',900,300);osc('sine',220,120,t,.14,.12*v);break;
 case'hatch':osc('square',300,900,t,.08,.07*v);nz(t,.06,.1*v,'highpass',2000);break;
 case'morph':osc('sawtooth',120,480,t,.25,.07*v);nz(t,.2,.08*v,'bandpass',800,2400,null,4);break;
 case'bite':nz(t,.05,.22*v,'bandpass',1800,600,null,2);break;
 case'acid':osc('sine',700,1400,t,.08,.07*v);nz(t,.08,.07*v,'highpass',3000);break;
 case'dart':osc('square',1100,600,t,.05,.04*v);break;
 case'spore':osc('sine',260,520,t,.12,.09*v);break;
 case'splat':nz(t,.14,.25*v,'lowpass',1200,200);osc('sine',160,60,t,.12,.12*v);break;
 case'gun':nz(t,.045,.2*v,'highpass',1500,800);osc('square',180,90,t,.04,.05*v);break;
 case'flame':nz(t,.2,.16*v,'bandpass',600,1400,null,1.5);break;
 case'rail':osc('sawtooth',1600,200,t,.22,.08*v);nz(t,.1,.1*v,'highpass',4000);break;
 case'shell':nz(t,.12,.22*v,'lowpass',800,100);osc('square',120,50,t,.12,.08*v);break;
 case'boom':nz(t,.5,.42*v,'lowpass',1400,60);osc('sine',110,30,t,.45,.3*v);break;
 case'hit':nz(t,.03,.1*v,'highpass',2500);break;
 case'scream':osc('sawtooth',900,240,t,.7,.13,null,.02);osc('sawtooth',920,250,t,.7,.1,null,.02);osc('square',450,120,t+.05,.6,.06);nz(t,.6,.12,'bandpass',1200,400,null,3);break;
 case'frenzy':for(let i=0;i<4;i++)osc('square',200+i*60,400+i*90,t+i*.06,.12,.07);nz(t,.4,.1,'bandpass',300,900,null,2);break;
 case'alarm':for(let i=0;i<3;i++){osc('square',740,520,t+i*.36,.3,.09);osc('square',745,525,t+i*.36,.3,.05)}break;
 case'warn':osc('square',880,880,t,.08,.06);osc('square',660,660,t+.1,.08,.06);break;
 case'level':[523,659,784,1046,1318].forEach((f,i)=>osc('square',f,f,t+i*.08,.16,.08));osc('triangle',262,262,t,.6,.12);break;
 case'build':osc('triangle',330,330,t,.1,.1);osc('triangle',494,494,t+.1,.1,.1);osc('triangle',659,659,t+.2,.18,.1);break;
 case'evolve':[392,523,659,784].forEach((f,i)=>osc('sawtooth',f,f*1.01,t+i*.07,.2,.05));nz(t,.4,.06,'bandpass',900,3000,null,5);break;
 case'drop':osc('sawtooth',90,60,t,.6,.08*v);nz(t,.6,.12*v,'lowpass',500,200);break;
 case'dna':osc('square',1200,1800,t,.04,.035*v);break;
 case'bio':osc('triangle',900,1200,t,.04,.03*v);break;
 case'strike':osc('sawtooth',1800,1800,t,.08,.05);osc('sawtooth',1800,1800,t+.15,.08,.05);break;
 case'beam':nz(t,.8,.4,'lowpass',3000,100);osc('sawtooth',60,40,t,.8,.2);break;
 case'win':[392,523,659,784,659,784,1046].forEach((f,i)=>osc('square',f,f,t+i*.13,.22,.09));break;
 case'lose':[392,349,311,262,196].forEach((f,i)=>osc('triangle',f,f*.98,t+i*.22,.35,.14));break;
 case'save':osc('triangle',880,1320,t,.07,.06);break;
 case'tunnel':nz(t,.25,.15*v,'lowpass',600,150);break;
 }}
// ---- music: original 8-bar loop in D minor, battle layer during waves ----
const MUS={bass:[38,34,36,33,38,34,31,33],
 chords:[[62,65,69],[58,62,65],[60,64,67],[57,60,64],[62,65,69],[58,62,65],[55,58,62],[57,61,64]],
 lead:[74,0,72,74,77,0,76,74, 70,0,69,70,72,0,70,69, 72,0,71,72,76,0,74,72, 69,0,0,67,69,0,72,0,
       74,0,72,74,77,0,79,77, 74,0,72,70,72,0,70,0, 67,0,69,70,74,0,72,70, 69,0,0,73,76,0,0,0]};
function mf(n){return 440*Math.pow(2,(n-69)/12)}
function musTick(){if(!AU.ok||!AU.ctx||AU.ctx.state!=='running')return;const c=AU.ctx;if(!OPT.mus){AU.nextT=c.currentTime+.1;return}
 const spb=60/112/2;if(AU.nextT<c.currentTime-.2)AU.nextT=c.currentTime+.05;
 while(AU.nextT<c.currentTime+.25){const s=AU.step%64,bar=s>>3,st=s&7,t=AU.nextT,M=AU.mus;
  const quiet=(typeof MODE!=='undefined'&&MODE==='game'&&G&&G.paused)?.4:1;
  const b=MUS.bass[bar];if(st===0||st===3||st===4||st===6)osc('triangle',mf(st===6?b+12:b),0,t,spb*1.6,.22*quiet,M,.01);
  const ch=MUS.chords[bar];osc('square',mf(ch[(st+(bar&1))%3]+12),0,t,spb*.7,.028*quiet,M,.003);
  if(AU.battle){if(st%2===0)nz(t,.03,.05*quiet,'highpass',7000,null,M);if(st===0||st===4)osc('sine',140,40,t,.15,.3*quiet,M,.002);if(st===2||st===6)nz(t,.09,.12*quiet,'bandpass',1800,900,M,1);
   const ln=MUS.lead[s];if(ln){osc('square',mf(ln),0,t,spb*.9,.045*quiet,M,.005);osc('square',mf(ln)*1.006,0,t,spb*.9,.025*quiet,M,.005)}}
  else if(st===0&&bar%2===0)nz(t,.4,.03*quiet,'bandpass',600,1800,M,6);
  AU.step++;AU.nextT+=spb}}
