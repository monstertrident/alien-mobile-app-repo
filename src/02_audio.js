// ===================== AUDIO =====================
// Signal flow: sfx voices -> AU.sfx -> AU.master -> AU.comp (compressor, keeps loud mixes from clipping) -> speakers.
// Music voices -> instrument buses (lead/arp/bass/pad/drums) -> fade -> duck (quieter while paused) -> AU.mus (music volume) -> AU.master.
// Lead and arp also feed a tempo-synced echo; lead/arp/pad/drums feed a small generated reverb. Sound effects stay dry.
const AU={ctx:null,master:null,comp:null,sfx:null,mus:null,noise:null,last:{},voices:0,ok:false,battle:0,want:undefined,
 timer:0,nextT:0,mv:0,B:null,pw:null,S:null,err:[],w:'calm',cur:'',trk:null,fi:0,bar:0,st:0,lp:0,spb:.125,pend:'',pendK:0,pendN:1,pendF:false,fill:null,done:'',duck:1,lastErr:null,
 md:{},mg:undefined,force:'',ten:0,lng:[],dAt:-1e9,dAuto:false};// md: view moods (see auMood), force: test override (XBT.music), lng: killable long voices
const AUMAX={mus:.5,sfx:1.1};// bus gain at volume 10; volume v (0..10) gives (v/10)^2*max
function auLv(k){const v=OPT[k+'Vol'];if(typeof v==='number')return v<0?0:v>10?10:v;return OPT[k]?(k==='mus'?7:8):0}
function auGain(k){const v=auLv(k)/10;return v*v*AUMAX[k]}
function auInit(){if(AU.ctx)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
 const c=AU.ctx=new AC();AU.master=c.createGain();AU.master.gain.value=.4;
 try{const k=c.createDynamicsCompressor();k.threshold.value=-12;k.knee.value=10;k.ratio.value=6;k.attack.value=.003;k.release.value=.25;
  AU.master.connect(k);k.connect(c.destination);AU.comp=k}catch(e){AU.comp=null;AU.master.connect(c.destination)}
 AU.sfx=c.createGain();AU.sfx.gain.value=auGain('sfx');AU.sfx.connect(AU.master);
 AU.mus=c.createGain();AU.mus.gain.value=auGain('mus');AU.mus.connect(AU.master);
 const n=c.sampleRate,b=c.createBuffer(1,n,n),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;AU.noise=b;AU.ok=true;
 try{muBuild()}catch(e){AU.B=null}
 AU.timer=setInterval(musTick,60)}catch(e){AU.ok=false}}
function auUnlock(){try{auInit();if(!AU.ctx)return;if(AU.ctx.state!=='running')AU.ctx.resume();
 const s=AU.ctx.createBufferSource();s.buffer=AU.ctx.createBuffer(1,1,22050);s.connect(AU.ctx.destination);s.start(0)}catch(e){}}
function auApplyOpts(){if(!AU.ctx)return;try{const t=AU.ctx.currentTime;AU.sfx.gain.setTargetAtTime(auGain('sfx'),t,.04);AU.mus.gain.setTargetAtTime(auGain('mus'),t,.04)}catch(e){}}
function osc(type,f0,f1,t,dur,vol,dest,att){const c=AU.ctx,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);
 if(f1&&f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
 g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vol,t+(att||.004));g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.connect(g);g.connect(dest||AU.sfx);o.start(t);o.stop(t+dur+.02);AU.voices++;o.onended=()=>{AU.voices--}}
function nz(t,dur,vol,ft,f0,f1,dest,q){const c=AU.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=AU.noise;
 f.type=ft||'lowpass';f.frequency.setValueAtTime(f0||2000,t);if(f1)f.frequency.exponentialRampToValueAtTime(f1,t+dur);f.Q.value=q||1;
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f);f.connect(g);g.connect(dest||AU.sfx);
 s.start(t,Math.random()*.5);s.stop(t+dur+.02);AU.voices++;s.onended=()=>{AU.voices--}}
const SFXGAP={gun:.06,flame:.12,acid:.07,bite:.06,hit:.05,spore:.1,splat:.08,dart:.07,rail:.15,shell:.12,boom:.08,step:.2};
// sfx(name, [worldX, worldY]) - positional sounds are attenuated when off screen; orbit sounds (SPX) play only while a space view is shown
function sfx(name,wx,wy){if(G&&G.pre)return;if(MP.mute&&wx===undefined&&(MP.mute===1||name==='cmd'||name==='atk'))return;if(SPX&&wx!==undefined){if(NOW-SPVT>.4)return;wx=undefined}if(!AU.ok||auLv('sfx')<=0||!AU.ctx||AU.ctx.state!=='running')return;
 const c=AU.ctx,t=c.currentTime,gap=SFXGAP[name]||.03;if(AU.last[name]&&t-AU.last[name]<gap)return;if(AU.voices>26)return;AU.last[name]=t;
 let v=1;if(wx!==undefined&&typeof CAM!=='undefined'){const dx=wx-(CAM.x+W/2),dy=wy-(CAM.y+H/2),d=Math.sqrt(dx*dx+dy*dy);v=d<130?1:d>320?0:1-(d-130)/190;if(v<=0)return}
 switch(name){
 case'ui':osc('square',660,880,t,.05,.08*v);break;
 case'ui2':osc('square',440,330,t,.06,.07*v);break;
 case'chat':osc('sine',780,1040,t,.1,.06*v);break;// a chat line from the other player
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
 case'zap':nz(t,.12,.16*v,'bandpass',5200,1800,null,2);osc('square',1400,700,t,.07,.04*v);osc('sawtooth',2200,900,t+.02,.05,.025*v);break;
 case'bio':osc('triangle',900,1200,t,.04,.03*v);break;
 case'strike':osc('sawtooth',1800,1800,t,.08,.05);osc('sawtooth',1800,1800,t+.15,.08,.05);break;
 case'beam':nz(t,.8,.4,'lowpass',3000,100);osc('sawtooth',60,40,t,.8,.2);break;
 case'win':[392,523,659,784,659,784,1046].forEach((f,i)=>osc('square',f,f,t+i*.13,.22,.09));break;
 case'lose':[392,349,311,262,196].forEach((f,i)=>osc('triangle',f,f*.98,t+i*.22,.35,.14));break;
 case'save':osc('triangle',880,1320,t,.07,.06);break;
 case'tunnel':nz(t,.25,.15*v,'lowpass',600,150);break;
 }}
function mf(n){return 440*Math.pow(2,(n-69)/12)}

// ===================== MUSIC =====================
// Song format (parsed once by muCompile):
//  ch   chords, one per bar ("Dm7"; "Bb,C" = two chords in one bar). Qualities: (major) m 7 m7 M7 sus4 sus2 dim aug
//  ld   lead melody: "note:len" tokens, len in 16th steps (default 1), "." = rest, "|" = bar line (ignored). e.g. "c#5:4 .:2 bb4:2"
//  bass tokens: R root, O octave, F fifth, T third, S seventh (octave if none), L fifth below, H/D half step up/down
//  arp tokens: chord tone index (0 root, 1 third, 2 fifth, 3 next tone/octave ...), "." = rest
//  drums: lanes k kick, s snare, h hat ("o" = open hat), t tom, c crash; per step "." rest, g ghost, x hit, X accent
//  bp/ap/dp: pattern key, or one key per bar in a cycle ("a a a b"; "-" = none that bar). pd = pad level, dbl = lead doubling interval
//  from: copy another part and override fields. form: part order; after the last part play resumes at index "loop" (once: stinger, then silence)
//  Track: bpm, sw swing, en energy (for transitions), lw/aw/pw = lead/arp/pad duty (0 12.5%, 1 25%, 2 50%), lv lead level,
//  ec echo send, rv reverb level, bo/ao/po = lowest MIDI note of the bass/arp/pad register, fl fills (0 none, 1 soft, 2 full), crash at part starts
// v4 additions (all optional; old songs are unchanged by them):
//  drum lanes b heartbeat (muffled low thump), d drip (water drop tuned to a chord tone, into the echo), z chitter (distant insect
//   clicks), w breath (slow swell of filtered noise: the hive breathing). On the d/z/w lanes "g" means a 45% chance hit, so they
//   never repeat exactly. These lanes always come from the bar's pattern (fills only replace k/s/h/t/c).
//  part: dr drone level (a slow, filtered, breathing drone on the chord root; lasts until the root changes), dn pedal note for
//   the drone ("c": the drone stays on C whatever the chords do), dpt drum patterns used instead of dp while tense (AU.ten)
//  track: fin seconds this song fades in over when it takes over from another, fout fade-in it gives the next song, fb echo
//   feedback, dt lead detune spread (x the normal -5/+7 cents), vr/vd/vw lead vibrato rate Hz / depth cents / delay s, la/lr
//   lead attack/release s, bv/av bass/arp level, dno/dpo lowest MIDI note of the drone/drip register. lw/aw/pw may also be an
//   oscillator type ('triangle', 'sine', ...) instead of a duty index.
const SONGS={
// TITLE - A minor with a Phrygian Bb (alien), 84 BPM. Pad and echoing arp alone, then a lonely lead; bass and drums build in B and A2.
title:{bpm:84,en:1,lw:1,lv:.085,ec:.5,rv:.45,bo:40,ao:57,po:52,fl:1,vol:.9,
 bass:{a:'R:10 F:2 O:4',b:'R:3 R:3 O:2 R:3 R:3 F:2'},
 arp:{a:'0:2 1:2 2:2 3:2 4:2 3:2 2:2 1:2',b:'0 1 2 3 4 3 2 1 0 1 2 3 4 3 2 1'},
 drum:{a:{k:'x.........x.....',h:'....g.......g...'},b:{k:'x.....x...x.....',s:'........x.......',h:'..x...x...x...o.'}},
 parts:{I:{ch:'Am Am Bb Am',pd:2.5,ap:'a',bp:'a'},
  A:{ch:'Am F Bb Am Am F Bb E',pd:1,ap:'a',bp:'a',dp:'a',
   ld:'e5:6 a5:2 g5:4 e5:4 | f5:8 e5:4 c5:4 | d5:6 bb4:2 d5:4 f5:4 | e5:12 .:4 | a5:6 c6:2 a5:4 g5:4 | f5:6 e5:2 f5:4 a5:4 | bb5:8 a5:4 f5:4 | g#5:12 .:4'},
  B:{ch:'Dm Am Bb F Dm Am Bb E',pd:1,ap:'b',bp:'b',dp:'b',
   ld:'.:4 d5:4 f5:4 a5:4 | c6:8 a5:4 e5:4 | f5:6 d5:2 bb4:4 d5:4 | c5:8 a4:4 c5:4 | d5:4 f5:4 a5:4 d6:4 | e6:8 c6:4 a5:4 | d6:4 bb5:4 f5:4 d5:4 | e5:4 g#5:4 b5:4 e6:4'},
  A2:{from:'A',ap:'b',bp:'b',dp:'b',dbl:-12}},
 form:'I A B A2',loop:1},
// CALM (alien, between waves) - D minor/dorian, 94 BPM, swung. Laid-back half-time groove, the lead only enters on the repeat; B drops the drums.
calm:{bpm:94,sw:.14,en:1,lw:2,lv:.08,ec:.4,rv:.35,bo:38,ao:57,po:55,fl:1,vol:1,
 bass:{a:'R:3 R .:2 O:2 .:2 R:2 S:2 F:2',b:'R:8 F:6 R:2'},
 arp:{a:'.:2 2 . 3:2 .:2 1:2 .:2 2:2 .:2',b:'0:4 2:4 3:4 4:4',c:'0 2 3 . 2:2 .:2 1 3 4 . 3:2 .:2'},
 drum:{a:{k:'x.........x..x..',s:'........x.......',h:'..x..gx...x..gx.'}},
 parts:{A:{ch:'Dm7 Dm7 BbM7 C Dm7 Dm7 Gm7 A7',pd:.6,ap:'a',bp:'a',dp:'a'},
  A2:{from:'A',ld:'.:4 a4:2 c5:2 d5:4 .:2 c5:2 | f5:6 e5:2 d5:4 .:4 | .:2 d5:2 f5:2 a5:4 g5:2 f5:4 | e5:8 .:4 c5:2 d5:2 | .:4 a5:2 g5:2 f5:2 e5:2 d5:4 | c5:4 d5:2 f5:2 .:8 | .:2 bb4:2 d5:2 f5:2 g5:4 f5:2 d5:2 | e5:4 c#5:4 a4:6 .:2'},
  B:{ch:'Gm7 Gm7 Dm7 Dm7 BbM7 C Asus4 A7',pd:1,ap:'b',bp:'b',
   ld:'d6:8 c6:4 bb5:4 | a5:12 .:4 | f5:8 e5:4 d5:4 | c5:12 .:4 | d5:4 f5:4 a5:4 bb5:4 | g5:8 e5:4 c5:4 | d5:8 e5:8 | c#5:8 e5:4 g5:4'},
  A3:{from:'A',ap:'c',ld:'d5:2 f5:2 a5:2 c6:4 a5:2 g5:2 f5:2 | e5:4 d5:4 .:8 | .:4 f5:2 g5:2 a5:4 c6:4 | g5:6 e5:2 c5:8 | .:4 d6:2 c6:2 a5:4 f5:4 | g5:2 f5:2 e5:2 d5:2 .:8 | bb5:4 a5:2 g5:2 f5:4 d5:4 | e5:6 g5:2 c#6:4 a5:4'}},
 form:'A A2 B A3',loop:0},
// BATTLE (alien, wave in progress) - E minor, 136 BPM. Driving octave bass, rock beat, catchy lead; arps, doubling and busier drums on the repeat.
battle:{bpm:136,en:3,lw:1,lv:.1,ec:.22,rv:.2,bo:38,ao:59,po:55,fl:2,crash:1,vol:1,
 bass:{a:'R:2 R R O:2 R:2 R:2 R R F:2 O:2',b:'R:2 O:2 R:2 O:2 R:2 O:2 F:2 O:2'},
 arp:{a:'0 1 2 3 0 1 2 3 0 1 2 3 4 3 2 1'},
 drum:{i:{k:'x...x...x...x...',h:'x.x.x.x.x.x.x.x.'},a:{k:'x.....x.x.....x.',s:'....X.......X...',h:'x.x.x.x.x.x.x.x.'},
  b:{k:'x.....x.x.x...x.',s:'....X.......X..g',h:'x.x.x.o.x.x.x.o.'},c:{k:'x.x...x.x.x...x.',s:'....X.......X...',h:'xgxgxgxgxgxgxgxg'}},
 parts:{I:{ch:'Em Em',bp:'a',dp:'i'},
  A:{ch:'Em Em C D Em Em C B',bp:'a',dp:'a',
   ld:'e5:2 .:1 e5:1 g5:2 b5:2 a5:2 g5:2 f#5:2 g5:2 | e5:4 b4:4 e5:2 f#5:2 g5:4 | e5:2 .:1 e5:1 g5:2 c6:2 b5:2 g5:2 e5:2 g5:2 | f#5:4 d5:4 a5:4 f#5:4 | e5:2 .:1 e5:1 g5:2 b5:2 e6:4 d6:2 b5:2 | c6:2 b5:2 a5:2 g5:2 f#5:2 g5:2 a5:4 | g5:4 e5:2 g5:2 c6:4 b5:2 a5:2 | b5:6 a5:2 f#5:4 d#5:4'},
  B:{ch:'Am C D Em Am C B B',bp:'b',dp:'b',ap:'a',pd:.5,
   ld:'a5:6 c6:2 e6:4 c6:4 | g5:6 e5:2 c5:4 e5:4 | f#5:6 a5:2 d6:4 a5:4 | b5:12 .:2 b4:1 d5:1 | e5:4 a5:4 c6:4 b5:2 a5:2 | g5:4 c6:4 e6:4 d6:2 c6:2 | d#6:8 b5:4 f#5:4 | b5:2 a5:2 f#5:2 d#5:2 b4:4 .:4'},
  A2:{from:'A',ap:'a',dp:'b',dbl:-12},
  B2:{from:'B',bp:'a',dp:'c',dbl:-12}},
 form:'I A B A2 B2',loop:1},
// BOSS (mothership siege) - C minor with Phrygian Db and chromatic falling major chords, 152 BPM. Pounding 16th bass with half-step stabs.
boss:{bpm:152,en:4,lw:2,aw:1,lv:.085,ec:.18,rv:.25,bo:36,ao:60,po:55,fl:2,crash:1,vol:1,
 bass:{a:'R R O R R H R R O R R H R O F O',b:'R:2 R R O:2 R R R:2 H:2 R:2 O:2'},
 arp:{a:'0 2 1 3 2 4 3 5 4 3 2 1 0 2 1 0'},
 drum:{i:{k:'x.x.x.x.x.x.x.x.',h:'X.x.X.x.X.x.X.x.'},a:{k:'x.xx..x.x.xx..x.',s:'....X.......X...',h:'x.x.x.x.x.x.x.x.'},
  b:{k:'x.xx..x.x.xx..x.',s:'....X..g....X.gg',h:'XgxgXgxgXgxgXgxg'}},
 parts:{I:{ch:'Cm Cm',bp:'a',dp:'i'},
  A:{ch:'Cm Cm Db Db Cm Cm Ab G',bp:'a',dp:'a',dbl:-12,
   ld:'c5:2 .:2 c5:2 eb5:2 g5:4 f#5:2 g5:2 | ab5:2 g5:2 f#5:2 g5:2 c5:8 | db5:2 .:2 db5:2 f5:2 ab5:4 g5:2 ab5:2 | bb5:2 ab5:2 g5:2 ab5:2 db5:8 | c6:4 b5:2 c6:2 g5:4 eb5:4 | d5:2 eb5:2 f5:2 f#5:2 g5:8 | ab5:4 c6:4 eb6:4 c6:4 | b5:6 d6:2 g5:4 b4:4'},
  B:{ch:'Ab Ab G G Gb Gb F G',bp:'b',dp:'b',ap:'a',pd:.6,
   ld:'eb6:8 c6:4 ab5:4 | g5:2 ab5:2 c6:4 eb6:8 | d6:8 b5:4 g5:4 | f#5:2 g5:2 b5:4 d6:8 | db6:8 bb5:4 gb5:4 | f5:2 gb5:2 bb5:4 db6:8 | c6:6 a5:2 f5:4 c5:4 | b4:2 c5:2 d5:2 f5:2 g5:2 ab5:2 b5:4'},
  A2:{from:'A',ap:'a',dp:'b'},
  B2:{from:'B',dbl:-12}},
 form:'I A B A2 B2',loop:1},
// HUMAN CALM - G minor military march, 100 BPM. Snare cadence, oom-pah bass, horn-like square lead over heroic but tense chords.
hcalm:{bpm:100,en:2,lw:2,lv:.08,ec:.25,rv:.35,bo:38,ao:55,po:55,fl:2,vol:1,
 bass:{a:'R:2 .:2 L:2 .:2 R:2 .:2 L:2 .:2',b:'R:4 L:4 R:4 F:2 L:2'},
 arp:{a:'0:2 1:2 2:2 1:2 0:2 1:2 2:2 3:2',b:'0 . 2 . 3:2 2:2 1 . 2 . 0:4'},
 drum:{a:{k:'x.......x.......',s:'X.ggX.ggX.X.Xggg'},b:{k:'x.......x.......',s:'X...g.g.X...gggg'},c:{k:'x.......x.......',s:'g.g.g.g.g.g.gggg'}},
 parts:{A:{ch:'Gm Gm Eb F Gm Gm Cm D',bp:'a',dp:'a',pd:.5,
   ld:'d5:3 d5:1 g5:4 bb5:6 a5:2 | g5:8 d5:8 | eb5:3 eb5:1 g5:4 bb5:6 g5:2 | a5:8 f5:4 c5:4 | d5:3 d5:1 g5:4 bb5:4 d6:4 | c6:4 bb5:2 a5:2 g5:8 | eb5:4 g5:4 c6:4 bb5:2 a5:2 | f#5:12 .:4'},
  B:{ch:'Eb Eb Bb Bb Cm Cm D D',bp:'b',dp:'b',ap:'a',pd:.7,
   ld:'bb5:6 g5:2 eb5:8 | f5:2 g5:2 bb5:4 eb6:8 | d6:6 c6:2 bb5:8 | f5:4 bb5:4 d6:8 | eb6:8 d6:4 c6:4 | g5:6 ab5:2 g5:4 eb5:4 | f#5:8 a5:4 d6:4 | c6:8 a5:4 f#5:4'},
  A2:{from:'A',ap:'a',dbl:-12},
  B2:{from:'B',ld:'',ap:'b',dp:'c'}},
 form:'A B A2 B2',loop:0},
// HUMAN BATTLE - D minor heroic action, 148 BPM. Four-on-the-floor kick, galloping bass, soaring lead.
hbattle:{bpm:148,en:3,lw:1,lv:.1,ec:.2,rv:.2,bo:38,ao:57,po:55,fl:2,crash:1,vol:1,
 bass:{a:'R:2 R:2 O:2 R:2 R:2 R:2 F:2 O:2',b:'R R R R O R R R R R O R F R O R'},
 arp:{a:'0 2 4 2 0 2 4 2 1 3 5 3 1 3 5 3'},
 drum:{i:{k:'x...x...x...x...',h:'..x...x...x...x.'},a:{k:'x...x...x...x...',s:'....X.......X..g',h:'..x...x...x...x.'},
  b:{k:'x...x...x...x.x.',s:'....X..g....X.gg',h:'g.x.g.x.g.x.g.o.'},c:{k:'x.x.x...x.x.x...',s:'....X.......X...',h:'xgxgxgxgxgxgxgxg'}},
 parts:{I:{ch:'Dm Dm',bp:'a',dp:'i'},
  A:{ch:'Dm Dm Bb C Dm Dm Bb A',bp:'a',dp:'a',
   ld:'a4:2 d5:2 f5:2 a5:6 g5:2 f5:2 | e5:2 f5:2 d5:12 | d5:2 f5:2 bb5:6 a5:2 g5:2 f5:2 | g5:4 e5:4 c5:4 e5:4 | a4:2 d5:2 f5:2 a5:4 d6:6 | c6:2 a5:2 f5:2 a5:2 d6:8 | d6:4 c6:2 bb5:2 f5:4 d5:4 | c#5:4 e5:4 a5:4 c#6:4'},
  B:{ch:'Gm Gm F F Bb C A A',bp:'b',dp:'b',ap:'a',pd:.5,
   ld:'g5:6 bb5:2 d6:8 | c6:4 bb5:4 a5:4 g5:4 | a5:6 c6:2 a5:4 f5:4 | g5:4 a5:4 c6:8 | d6:6 bb5:2 f5:4 bb5:4 | c6:6 e6:2 g5:4 c6:4 | c#6:8 a5:4 e5:4 | e5:2 a5:2 c#6:2 e6:2 .:8'},
  A2:{from:'A',ap:'a',dp:'b',dbl:-12},
  B2:{from:'B',dp:'c',dbl:-12}},
 form:'I A B A2 B2',loop:1},
// UNDER (the underhive) - C minor over a C pedal, 66 BPM. A breathing drone, water drips tuned to the chords and echoing, a slow
// heartbeat, far-off chitter and a sparse, sour melody (detuned, wobbling triangle); a music box joins on the repeat; C sinks
// into the deep with only the heartbeat, the drone and a far-away call. While there is a fight the heartbeat races and ticks.
under:{bpm:66,en:0,lw:'triangle',lv:.13,la:.09,lr:.9,dt:3.2,vr:3.2,vd:24,vw:.3,ec:.55,fb:.5,rv:.75,bo:36,ao:72,po:53,pw:2,aw:'sine',av:1.5,bv:.6,
 dno:36,dpo:84,fl:0,vol:1.15,fin:2.5,fout:1.5,
 bass:{a:'R:16'},
 arp:{m:'0:3 2:3 4:3 3:3 1:4',n:'.:4 2:3 4:3 3:2 .:4'},
 drum:{i1:{d:'x.......g.......',w:'x...............'},i2:{d:'....g.......x...',z:'..........g.....'},
  i3:{b:'xg......xg......',d:'..g.....x.....g.',z:'.....g..........'},i4:{b:'xg......xg......',d:'g.....x.........',w:'x...............'},
  a1:{b:'Xx......Xx......',d:'....x......g..g.',w:'x...............'},a2:{b:'Xx......Xx......',d:'..g...x.......g.',z:'..........g.g...'},
  a3:{b:'Xx......Xx......',d:'g.....g...x.....',w:'........g.......'},a4:{b:'Xx......Xx......',d:'.....x.....g....',z:'...g...........g'},
  c1:{b:'Xx..............',d:'......x.........',w:'x...............'},c2:{b:'Xx..............',d:'..g.........g...',z:'........g.......'},
  c3:{b:'Xx..............',d:'x.......g.......',w:'x...............',z:'.............g..'},c4:{b:'Xx..............',d:'....g.....x.....'},
  t1:{b:'Xx..Xx..Xx..Xx..',h:'..g...g...g...g.',d:'....x.......g...',z:'g.....g...g.....'},
  t2:{b:'Xx..Xx..Xx..Xx..',h:'..g...g...g.g.g.',k:'g.......g.......',d:'..g.......x.....',z:'....g.g.....g...'}},
 parts:{I:{ch:'Cm Cm Cm Cm',dn:'c',dr:1,dp:'i1 i2 i3 i4',dpt:'t1 t2'},
  A:{ch:'Cm Cm Db Db Cm Cm Ab G',dn:'c',dr:.9,pd:.5,dp:'a1 a2 a3 a4',dpt:'t1 t2',
   ld:'.:8 g4:4 ab4:4 | g4:12 .:4 | .:4 ab4:4 c5:4 db5:4 | c5:12 .:4 | .:8 eb5:4 d5:4 | c5:8 f#4:4 g4:4 | ab4:8 .:4 c5:4 | b4:12 .:4'},
  B:{ch:'Fm Fm DbM7 DbM7 Bbm Bbm Gsus4 G',dr:.9,pd:.8,bp:'a',dp:'a1 a2 a3 a4',dpt:'t1 t2',
   ld:'.:4 c5:4 f5:4 g5:4 | ab5:12 .:4 | .:4 f5:4 c6:8 | bb5:4 ab5:4 f5:8 | .:8 db5:4 f5:4 | e5:12 .:4 | .:4 c5:4 d5:8 | d5:4 b4:4 g4:8'},
  A2:{from:'A',ap:'m m m n',
   ld:'.:16 | .:8 g5:4 ab5:4 | g5:12 .:4 | .:4 f5:4 ab5:4 c6:4 | .:8 eb5:4 d5:4 | c5:8 b4:4 c5:4 | .:16 | .:8 d5:4 b4:4'},
  C:{ch:'Cm Cm Abm Abm Cm Cm Db G',dr:1.1,pd:.3,bp:'a',dp:'c1 c2 c3 c4',dpt:'t1 t2',
   ld:'.:16 | .:12 g5:4 | b5:8 .:8 | .:8 bb5:4 ab5:4 | g5:16 | .:16 | .:8 ab5:4 f5:4 | g5:8 .:8'}},
 form:'I A B A2 C',loop:1},
// DREAD (v4: Dreadcrown worlds, meteor invasions, the late game) - F# minor with a harmonic-minor C#, 158 BPM. A heartbeat and a
// drone open it, then a galloping 3-3-2 kick under a fanfare hook; B soars over a Neapolitan G; C is a half-time CROWN breakdown
// in parallel fourths with the heartbeat back; A2 and B2 return with octave doubling and 16th arps.
dread:{bpm:158,en:4,lw:1,aw:1,lv:.095,ec:.2,rv:.25,bo:37,ao:61,po:52,fl:2,crash:1,vol:1,dno:42,
 bass:{a:'R:2 R R O:2 R:2 R R O R F:2 O:2',b:'R R O R R O R R O R R O F R O R',c:'R:8 R:4 O:4',d:'R:2 R:2 R:2 R:2 R:2 R:2 R:2 O:2'},
 arp:{r:'0 1 2 3 4 5 4 3 0 1 2 3 4 5 4 3',a:'0 1 2 3 2 1 0 1 2 3 4 3 2 3 4 5',b:'4 2 0 2 4 2 0 2 5 3 1 3 5 3 1 3'},
 drum:{h:{b:'Xx......Xx......',w:'x...............'},j:{b:'Xx......Xx......',k:'x...x...x...x...',h:'..x...x...x...x.'},
  a:{k:'x..x..x.x..x..x.',s:'....X.......X...',h:'x.x.x.x.x.x.x.x.'},b:{k:'x.x...x.x.x...x.',s:'....X..g....X.gg',h:'xgxgxgxgxgxgxgxg'},
  d:{k:'x..x..x.x..x..xx',s:'....X.......X..g',h:'xgx.xgx.xgx.xgx.'},c:{k:'x.........x.....',s:'........X.......',h:'x...x...x...x...',b:'Xx..............'}},
 parts:{I:{ch:'F#m F#m D C#',dr:1,ap:'r',bp:'- - d d',dp:'h h j j'},
  A:{ch:'F#m F#m D E F#m F#m D C#',bp:'a',dp:'a',
   ld:'f#5:3 f#5:1 c#6:4 b5:2 a5:2 g#5:2 a5:2 | f#5:6 c#5:2 f#5:2 g#5:2 a5:4 | a5:3 a5:1 f#6:4 e6:2 d6:2 c#6:2 d6:2 | b5:6 g#5:2 e5:2 f#5:2 g#5:4 | f#5:3 f#5:1 c#6:4 b5:2 a5:2 g#5:2 a5:2 | f#5:4 a5:4 c#6:4 e6:4 | d6:3 c#6:1 b5:4 a5:2 b5:2 d6:4 | c#6:6 e#5:2 g#5:4 c#5:4'},
  B:{ch:'Bm Bm G G D E C# C#7',bp:'b',dp:'b',ap:'a',pd:.6,
   ld:'f#5:12 e5:2 d5:2 | b5:8 a5:4 f#5:4 | g5:12 a5:2 b5:2 | d6:8 b5:4 g5:4 | a5:12 b5:2 a5:2 | g#5:8 b5:4 e6:4 | e#5:4 g#5:4 c#6:4 e#6:4 | c#6:8 b5:4 g#5:4'},
  A2:{from:'A',ap:'b',dp:'d',dbl:-12},
  C:{ch:'F#m F#m D D Bm Bm C# C#',bp:'c',dp:'c',ap:'a',pd:1.2,dbl:-5,
   ld:'f#5:8 c#6:8 | b5:4 a5:4 g#5:4 a5:4 | f#5:8 a5:8 | d6:12 .:4 | b5:8 d6:8 | c#6:4 b5:4 a5:4 f#5:4 | e#5:8 g#5:8 | c#6:16'},
  B2:{from:'B',ap:'b',dbl:-12}},
 form:'I A B A2 C B2',loop:1},
// WIN stinger - C major fanfare with an Ab-Bb-C cadence, 120 BPM, 4 bars then silence.
win:{bpm:120,en:0,lw:1,lv:.1,ec:.3,rv:.4,bo:36,ao:60,po:55,fl:0,crash:1,once:1,vol:1,
 bass:{a:'R:4 R:4 R:4 F:4',b:'R:8 R:8',c:'R:16'},
 drum:{a:{k:'x.......x.......',s:'X.xxX.xxX.x.X.xx'},r:{k:'x.......x.......',s:'ggggxxxxxxxxXXXX'},z:{k:'x...............',c:'x...............'}},
 parts:{W:{ch:'C Ab,Bb C C',pd:1,bp:'a b c c',dp:'a r z -',ld:'g4:2 c5:2 e5:2 g5:2 c6:6 .:2 | c5:2 ab4:2 c5:2 eb5:2 d5:2 bb4:2 d5:2 f5:2 | e5:4 g5:4 c6:24'}},
 form:'W',loop:0},
// LOSE stinger - A minor lament, 76 BPM, 4 bars then silence.
lose:{bpm:76,en:0,lw:2,lv:.09,ec:.4,rv:.5,bo:40,ao:57,po:52,fl:0,once:1,vol:1,
 bass:{a:'R:8 R:8'},drum:{a:{k:'x.......x.......'},z:{k:'x...............'}},
 parts:{L:{ch:'Am F,E Am Am',pd:1,bp:'a',dp:'a a z -',ld:'e5:6 d5:2 c5:8 | a4:4 c5:4 b4:4 g#4:4 | a4:32'}},
 form:'L',loop:0}};
// fills: replace the drums from step f to the end of the bar (chosen at random every 4th bar and at the end of each part)
const MUFILL={soft:[{f:12,s:'............g.gx'},{f:13,s:'.............ggx'},{f:12,h:'............xxxo'}],
 small:[{f:12,s:'............xxXX',k:'............x...'},{f:12,t:'............xxxx'},{f:12,s:'............x.xX',k:'............x.x.'},{f:12,s:'............gxgX',t:'.............x.x'}],
 big:[{f:8,s:'........x.x.xxXX',k:'........x...x...'},{f:8,t:'........x.x.xxxx',k:'........x.......'},{f:8,s:'........ggxxxxXX',k:'........x.......'},{f:8,s:'........x..x..X.',t:'..........x..x.x',k:'........x..x..x.'}]};
const MUQN=['','m','7','m7','M7','sus4','sus2','dim','aug'],MUQ=[[0,4,7],[0,3,7],[0,4,7,10],[0,3,7,10],[0,4,7,11],[0,5,7],[0,2,7],[0,3,6],[0,4,8]];
const MUDV={'.':0,g:1,x:2,X:3,o:4},MUVEL=[0,.35,.7,1,.7],MUDUTY=[1.5,1.15,.65];
// ---- song compiler: strings -> typed arrays, run once at init (never in the audio hot path) ----
function muPc(s){const p={c:0,d:2,e:4,f:5,g:7,a:9,b:11}[s[0].toLowerCase()];if(p===undefined)return null;
 return s[1]==='#'?[p+1,2]:s[1]==='b'?[p-1,2]:[p,1]}
function muToks(str){return String(str||'').split(/\s+/).filter(x=>x&&x!=='|').map(x=>{const i=x.indexOf(':');return[i<0?x:x.slice(0,i),i<0?1:parseInt(x.slice(i+1),10)]})}
function muMel(str,len,err,id){const n=new Int16Array(len),l=new Uint8Array(len);let pos=0;
 for(const[nm,d]of muToks(str)){if(!(d>0)){err.push(id+': bad length '+nm);continue}
  if(nm!=='.'){const r=muPc(nm),o=r?parseInt(nm.slice(r[1]),10):NaN;if(!r||isNaN(o))err.push(id+': bad note '+nm);else if(pos<len){n[pos]=12*(o+1)+r[0];l[pos]=Math.min(255,d)}}
  pos+=d}
 if(pos!==len)err.push(id+': melody is '+pos+' steps, expected '+len);return{n,l}}
function muPat(str,err,id){const c=new Int8Array(16).fill(-1),d=new Uint8Array(16);let pos=0;
 for(const[nm,du]of muToks(str)){if(nm!=='.'&&pos<16){const k=/^\d$/.test(nm)?+nm:'ROFTSLHD'.indexOf(nm);if(k<0)err.push(id+': bad token '+nm);else{c[pos]=k;d[pos]=du}}pos+=du}
 if(pos!==16)err.push(id+': pattern is '+pos+' steps');return{c,d}}
function muDrums(o,err,id){const r={f:o.f||0};for(const ln of['k','s','h','t','c','b','d','z','w']){const a=new Uint8Array(16),s=o[ln]||'';if(s&&s.length!==16)err.push(id+'.'+ln+': lane is not 16 steps');
 for(let i=0;i<16&&i<s.length;i++)a[i]=MUDV[s[i]]||0;r[ln]=a}return r}
function muCompile(){const err=AU.err=[],out={};
 for(const k in MUFILL)MUFILL[k]=MUFILL[k].map((f,i)=>f.k&&f.k.BYTES_PER_ELEMENT?f:muDrums(f,err,'fill.'+k+i));
 for(const name in SONGS){const S=SONGS[name],pats={b:{},a:{},d:{}};
  for(const k in S.bass||{})pats.b[k]=muPat(S.bass[k],err,name+'.bass.'+k);
  for(const k in S.arp||{})pats.a[k]=muPat(S.arp[k],err,name+'.arp.'+k);
  for(const k in S.drum||{})pats.d[k]=muDrums(S.drum[k],err,name+'.drum.'+k);
  const lst=(v,tb,id)=>v?String(v).split(/\s+/).map(x=>{if(x==='-')return null;if(!tb[x])err.push(id+': no pattern '+x);return tb[x]||null}):null;
  const parts={};
  for(const pn in S.parts){const src=Object.assign({},S.parts[S.parts[pn].from]||{},S.parts[pn]),id=name+'.'+pn,ch=String(src.ch||'').trim().split(/\s+/),n=ch.length;
   const P={n,cr:new Int8Array(n*2+1),cq:new Int8Array(n*2+1),ln:null,ll:null,pd:src.pd||0,dbl:src.dbl||0,dr:src.dr||0,dn:-1,
    bp:lst(src.bp,pats.b,id),ap:lst(src.ap,pats.a,id),ap2:lst(src.ap2,pats.a,id),dp:lst(src.dp,pats.d,id),dpt:lst(src.dpt,pats.d,id)};
   if(src.dn){const r=muPc(src.dn);if(!r)err.push(id+': bad pedal '+src.dn);else P.dn=(r[0]+12)%12}
   ch.forEach((tok,b)=>{const h=tok.split(',');for(let j=0;j<2;j++){const cs=h[j]||h[0],r=muPc(cs),q=r?MUQN.indexOf(cs.slice(r[1])):-1;
    if(!r||q<0)err.push(id+': bad chord '+cs);P.cr[b*2+j]=r?(r[0]+12)%12:0;P.cq[b*2+j]=q<0?0:q}});
   P.cr[n*2]=-1;
   if(src.ld){const m=muMel(src.ld,n*16,err,id);P.ln=m.n;P.ll=m.l}
   parts[pn]=P}
  const F=String(S.form).split(/\s+/).map(x=>{if(!parts[x])err.push(name+': no part '+x);return parts[x]}).filter(Boolean);
  out[name]={name,bpm:S.bpm,spb:15/S.bpm,sw:S.sw||0,en:S.en||0,lw:S.lw==null?1:S.lw,aw:S.aw==null?0:S.aw,pw:S.pw==null?2:S.pw,lv:S.lv||.09,
   ec:S.ec||0,rv:S.rv==null?.3:S.rv,bo:S.bo||36,ao:S.ao||57,po:S.po||55,fl:S.fl||0,crash:S.crash||0,once:!!S.once,loop:S.loop||0,vol:S.vol||1,F,
   fin:S.fin||0,fout:S.fout||0,fb:S.fb||.33,dt:S.dt||1,vr:S.vr||5.5,vd:S.vd||16,vw:S.vw==null?.14:S.vw,la:S.la||.012,lr:S.lr||.12,bv:S.bv==null?1:S.bv,av:S.av==null?1:S.av,
   dno:S.dno||36,dpo:S.dpo||84}}
 AU.S=out}
// ---- instruments ----
// pulse wave with the given duty cycle (Fourier series of a 0/1 pulse), built once per duty
function muPulse(c,duty){const N=40,re=new Float32Array(N),im=new Float32Array(N);
 for(let n=1;n<N;n++){const a=2*Math.PI*n*duty;re[n]=Math.sin(a)/(n*Math.PI);im[n]=(1-Math.cos(a))/(n*Math.PI)}return c.createPeriodicWave(re,im)}
function muBuild(){const c=AU.ctx,B={};
 try{AU.pw=[muPulse(c,.125),muPulse(c,.25),muPulse(c,.5)]}catch(e){AU.pw=null}
 const gn=v=>{const n=c.createGain();n.gain.value=v;return n};
 const flt=(type,f,q)=>{const n=c.createBiquadFilter();n.type=type;n.frequency.value=f;if(q)n.Q.value=q;return n};
 const pan=(p,dst)=>{try{const n=c.createStereoPanner();n.pan.value=p;n.connect(dst);return n}catch(e){return dst}};
 B.fade=gn(1);B.duck=gn(1);B.fade.connect(B.duck);B.duck.connect(AU.mus);const mix=B.fade;
 // echo: delay with low/high-passed feedback so the repeats get darker and thinner
 B.ein=gn(1);B.dly=c.createDelay(1.5);B.dly.delayTime.value=.3;const elp=flt('lowpass',2400),ehp=flt('highpass',350);B.fb=gn(.33);B.ewet=gn(.6);
 B.ein.connect(B.dly);B.dly.connect(elp);elp.connect(ehp);ehp.connect(B.fb);B.fb.connect(B.dly);ehp.connect(B.ewet);B.ewet.connect(mix);
 // reverb: convolver with a decaying-noise impulse generated once
 B.rin=gn(1);B.rwet=null;try{const cv=c.createConvolver(),sr=c.sampleRate,len=Math.floor(sr*1.4),ir=c.createBuffer(2,len,sr);
  for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<len;i++){const k=1-i/len;d[i]=(Math.random()*2-1)*k*k*k}}
  cv.buffer=ir;const rlp=flt('lowpass',3500);B.rin.connect(rlp);rlp.connect(cv);B.rwet=gn(.3);cv.connect(B.rwet);B.rwet.connect(mix)}catch(e){B.rwet=null}
 // lead: Haas-style stereo (dry left, 11 ms later right) for width; echo + reverb sends
 B.ld=gn(1);const ll=pan(-.4,mix);B.ld.connect(ll);if(ll!==mix){try{const hd=c.createDelay(.05);hd.delayTime.value=.011;B.ld.connect(hd);hd.connect(pan(.4,mix))}catch(e){}}
 B.lde=gn(.3);B.ld.connect(B.lde);B.lde.connect(B.ein);const lr=gn(.25);B.ld.connect(lr);lr.connect(B.rin);
 B.ar=gn(1);B.ar.connect(pan(.3,mix));B.are=gn(.25);B.ar.connect(B.are);B.are.connect(B.ein);const ar=gn(.2);B.ar.connect(ar);ar.connect(B.rin);
 B.bs=flt('lowpass',1100,.7);B.bs.connect(mix);
 B.pd=flt('lowpass',1300,.5);B.pd.connect(mix);const pr=gn(.6);B.pd.connect(pr);pr.connect(B.rin);
 B.dr=gn(1);B.dr.connect(mix);const dr=gn(.12);B.dr.connect(dr);dr.connect(B.rin);
 B.hat=flt('highpass',7000);B.hat.connect(pan(-.2,B.dr));B.sn=flt('bandpass',1900,.8);B.sn.connect(B.dr);B.cr=flt('highpass',4200);B.cr.connect(pan(.25,B.dr));
 // v4 voices: drips feed the echo and the reverb hard (a cave), chitter is mostly reverb (far away), the heartbeat is muffled
 B.dp=gn(.8);B.dp.connect(mix);const dpe=gn(.9);B.dp.connect(dpe);dpe.connect(B.ein);const dpr=gn(.7);B.dp.connect(dpr);dpr.connect(B.rin);
 B.ch=flt('lowpass',5200);const chd=gn(.4);B.ch.connect(chd);chd.connect(mix);const chr=gn(1.2);B.ch.connect(chr);chr.connect(B.rin);
 B.hb=flt('lowpass',1000,.7);B.hb.connect(B.dr);
 B.dn=gn(1);B.dn.connect(mix);const dnr=gn(.35);B.dn.connect(dnr);dnr.connect(B.rin);
 muCompile();AU.B=B}
function mvEnd(){AU.mv--}
function muWave(o,w){if(typeof w==='string'){o.type=w;return 1}if(AU.pw){o.setPeriodicWave(AU.pw[w]);return MUDUTY[w]}o.type='square';return .65}
// one enveloped oscillator: w = duty index 0..2 or an oscillator type; returns the oscillator
function muV(w,f,t,dur,vol,dst,att,rel,det){const c=AU.ctx,o=c.createOscillator(),g=c.createGain();vol*=muWave(o,w);o.frequency.value=f;
 if(det&&o.detune)o.detune.value=det;if(dur<att+.02)dur=att+.02;if(dur>1.2)dst=muLong(t,dur,dst);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+att);g.gain.setTargetAtTime(vol*.7,t+att,.12);g.gain.setTargetAtTime(0,t+dur,rel*.3);
 o.connect(g);g.connect(dst);o.start(t);o.stop(t+dur+rel*1.6);AU.mv++;o.onended=mvEnd;return o}
// lead: two slightly detuned pulses, delayed vibrato on long notes
function muLead(n,t,dur,vol,w){const B=AU.B,T=AU.trk,f=mf(n),a=muV(w,f,t,dur,vol,B.ld,T.la,T.lr,-5*T.dt),b=muV(w,f,t,dur,vol*.5,B.ld,T.la,T.lr,7*T.dt);
 if(dur>.3&&a.detune)try{const c=AU.ctx,l=c.createOscillator(),lg=c.createGain();l.frequency.value=T.vr;lg.gain.setValueAtTime(0,t+T.vw);lg.gain.linearRampToValueAtTime(T.vd,t+T.vw+.28);
  l.connect(lg);lg.connect(a.detune);lg.connect(b.detune);l.start(t);l.stop(t+dur+.2+T.lr*1.6)}catch(e){}}
// bass: triangle plus a quiet low-passed 25% pulse so it is still heard on phone speakers
function muBass(n,t,dur,vol){const f=mf(n);muV('triangle',f,t,dur,vol,AU.B.bs,.006,.05);muV(1,f,t,dur,vol*.4,AU.B.bs,.006,.05)}
function muPad(root,q,t,dur,vol){const c=AU.ctx,T=AU.trk,g=c.createGain(),base=muWin(root,T.po);let m=1;
 for(let i=0;i<q.length&&i<4;i++){const o=c.createOscillator();m=muWave(o,T.pw);o.frequency.value=mf(base+q[i]);if(o.detune)o.detune.value=(i&1)?4:-4;o.connect(g);o.start(t);o.stop(t+dur+.8);if(!i){AU.mv++;o.onended=mvEnd}}
 vol*=m;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+Math.min(.35,dur*.4));g.gain.setTargetAtTime(0,t+dur,.18);g.connect(dur>1.2?muLong(t,dur,AU.B.pd):AU.B.pd)}
function muNz(t,dur,vol,dst){const c=AU.ctx,s=c.createBufferSource(),g=c.createGain();s.buffer=AU.noise;s.loop=true;
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(g);g.connect(dst);s.start(t,Math.random()*.8);s.stop(t+dur+.02);AU.mv++;s.onended=mvEnd}
// pitched drum (kick, tom, snare body): triangle with a fast pitch drop
function muDrum(f0,f1,t,dur,vol){const c=AU.ctx,o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur*.45);
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(AU.B.dr);o.start(t);o.stop(t+dur+.02);AU.mv++;o.onended=mvEnd}
// long voices (pads, drones, breaths, long lead notes) end through their own gain so a song change can fade them out (muKill)
function muLong(t,dur,dst){const g=AU.ctx.createGain();g.connect(dst);if(AU.lng.length>20)AU.lng=AU.lng.filter(x=>x[1]>t);AU.lng.push([g,t+dur+3]);return g}
function muKill(t,tc){for(const[g,e]of AU.lng)if(e>t)try{g.gain.setTargetAtTime(0,t,tc||.25)}catch(x){}AU.lng=[]}
function muPanTo(p,dst){try{const n=AU.ctx.createStereoPanner();n.pan.value=p;n.connect(dst);return n}catch(e){return dst}}
// water drop: a sine that bends upward fast (the bubble closing), tuned to note n, panned at random, into the cave echo
function muDrip(n,t,vol){const c=AU.ctx,o=c.createOscillator(),g=c.createGain(),f=mf(n);o.type='sine';
 o.frequency.setValueAtTime(f*.72,t);o.frequency.exponentialRampToValueAtTime(f*1.3,t+.06);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.005);g.gain.exponentialRampToValueAtTime(.0005,t+.17);
 o.connect(g);g.connect(muPanTo(Math.random()*1.4-.7,AU.B.dp));o.start(t);o.stop(t+.19);AU.mv++;o.onended=mvEnd}
// distant chitter: a quick run of insect clicks (band-passed noise ticks on one noise source), mostly into the reverb
function muChit(t,vol){const c=AU.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),k=3+(Math.random()*5|0),gap=.02+Math.random()*.022,f0=2000+Math.random()*2600;
 s.buffer=AU.noise;s.loop=true;f.type='bandpass';f.Q.value=4;f.frequency.setValueAtTime(f0,t);g.gain.setValueAtTime(0,t);let ti=t;
 for(let i=0;i<k;i++){const a=vol*(1-.45*i/k)*(.6+.4*Math.random());f.frequency.setValueAtTime(f0*(.88+.24*Math.random()),ti);
  g.gain.setValueAtTime(0,ti);g.gain.linearRampToValueAtTime(a,ti+.0015);g.gain.setTargetAtTime(0,ti+.0025,.005);ti+=gap*(.8+.4*Math.random())}
 s.connect(f);f.connect(g);g.connect(muPanTo(Math.random()*1.6-.8,AU.B.ch));s.start(t,Math.random()*.8);s.stop(ti+.06);AU.mv++;s.onended=mvEnd}
// heartbeat: a muffled thump: a sine sub and a square body (its odd harmonics reach phone speakers) with a fast pitch drop,
// plus a short noise thud, all through a low-pass
function muBeat(t,vol){const c=AU.ctx,g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.001,t+.3);g.connect(AU.B.hb);
 for(const[w,m]of[['sine',.6],['square',.7]]){const o=c.createOscillator(),og=c.createGain();o.type=w;o.frequency.setValueAtTime(130,t);o.frequency.exponentialRampToValueAtTime(52,t+.14);
  og.gain.value=m;o.connect(og);og.connect(g);o.start(t);o.stop(t+.32);if(w==='sine'){AU.mv++;o.onended=mvEnd}}
 muNz(t,.07,vol*.6,AU.B.hb)}
// breath: a slow swell of band-passed noise whose band rises and falls (tunnel wind, the hive breathing)
function muBreath(t,dur,vol){const c=AU.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=AU.noise;s.loop=true;
 f.type='bandpass';f.Q.value=1.6;f.frequency.setValueAtTime(240,t);f.frequency.exponentialRampToValueAtTime(760,t+dur*.45);f.frequency.exponentialRampToValueAtTime(220,t+dur);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+dur*.45);g.gain.linearRampToValueAtTime(0,t+dur);
 s.connect(f);f.connect(g);g.connect(muLong(t,dur,AU.B.pd));s.start(t,Math.random()*.8);s.stop(t+dur+.05);AU.mv++;s.onended=mvEnd}
// drone: two detuned saws, an octave, a fifth and a sub through a resonant low-pass whose cutoff drifts slowly (breathing)
function muDrone(n,t,dur,vol){const c=AU.ctx,f=c.createBiquadFilter(),g=c.createGain(),f0=mf(n),end=t+dur+3.2;
 f.type='lowpass';f.Q.value=3;f.frequency.value=560;
 try{const l=c.createOscillator(),lg=c.createGain();l.frequency.value=.06+Math.random()*.07;lg.gain.value=320;l.connect(lg);lg.connect(f.frequency);l.start(t);l.stop(end)}catch(e){}
 for(const[w,m,dt,v]of[['sawtooth',1,-9,.5],['sawtooth',1,8,.5],['sawtooth',2,-4,.32],['sawtooth',1.5,4,.24],['triangle',.5,0,.45]]){const o=c.createOscillator(),og=c.createGain();o.type=w;o.frequency.value=f0*m;
  if(o.detune)o.detune.value=dt;og.gain.value=v;o.connect(og);og.connect(f);o.start(t);o.stop(end);if(w==='triangle'){AU.mv++;o.onended=mvEnd}}
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+Math.min(.8,dur*.4));g.gain.setTargetAtTime(0,t+dur+.6,.5);f.connect(g);g.connect(muLong(t,dur,AU.B.dn))}
function muWin(pc,lo){return lo+(((pc-lo)%12)+12)%12}
function muBassN(T,root,q,k){const r=muWin(root,T.bo);switch(k){case 1:return r+12;case 2:return r+(q[2]||7);case 3:return r+q[1];case 4:return r+(q[3]||12);case 5:return r+(q[2]||7)-12;case 6:return r+1;case 7:return r-1}return r}
// ---- moods: named overrides of the normal song choice ----
// AU.want is the normal choice (musicWant() in 12_main.js, every frame). A mood replaces it while it is set:
//  'under'  the camera is in the underhive: the eerie UNDER track replaces every in-game song (not the title, win or lose).
//           A view mood: kept in AU only (not saved), so call auMood('under',inUnderhive) every frame or on every view change.
//  'tense'  the UNDER track plays its tense drums (racing heartbeat, ticking) even without a fight. Also a view mood.
//           The tense drums also come on by themselves while the normal choice is a battle song.
//  'fight'  play the battle song now although nothing is fighting yet (calm->battle, hcalm->hbattle), e.g. during the METEORS
//           INBOUND warning. A view mood (not saved); clear it when the real fighting starts (AU.battle takes over).
//  'dread'  the DREAD battle theme replaces the normal battle songs (battle/hbattle; calm stays calm, the mothership siege keeps
//           BOSS). A battle mood: stored in G.mood, so saves keep it and a new match starts without it. It also comes on by
//           itself (auDread) on Dreadcrown worlds (G.cmp.home), in meteor invasions (G.cmp.inv==='meteor') and in the late game
//           (the queen at her top level QMAX, or ship level V); auMood('dread',-1) keeps it off even then.
// Moods of an older match are dropped when G changes. Song changes wait for a bar line (a beat in slow songs), the old song
// fades out, long notes are faded (muKill) and songs with fin/fout fade in over a few seconds.
const AUMOODS={under:'v',tense:'v',fight:'v',dread:'g'};
function auMoodSync(){let g=null;try{g=typeof G!=='undefined'?G:null}catch(e){}if(AU.mg!==g){AU.mg=g;AU.md={}}return g}
// auMood(name,on): on = 1/true (set), 0/false (clear), -1 (dread only: never, not even automatically). auMood('') clears all.
function auMood(name,on){const g=auMoodSync();if(on===undefined)on=1;on=on===true?1:on===false?0:(+on||0);
 if(!name){AU.md={};if(g)g.mood=null;return}
 if(AUMOODS[name]==='g'){if(!g)return;const m=g.mood||(g.mood={});if(on)m[name]=on;else delete m[name]}
 else if(on)AU.md[name]=on;else delete AU.md[name]}
function auMoodOn(name){const g=auMoodSync();return(AUMOODS[name]==='g'?(g&&g.mood?g.mood[name]:0):AU.md[name])|0}
// the big v4 moments get the DREAD theme: set by auMood, or automatic (checked at most once a second)
function auDread(){const v=auMoodOn('dread');if(v)return v>0;const n=Date.now();if(n-AU.dAt<1000)return AU.dAuto;AU.dAt=n;let a=false;
 try{const c=G&&G.cmp;a=!!(c&&(c.home||c.inv==='meteor'))||(!!G&&(G.lv>=QMAX||!!(G.h&&G.h.tech>=5)))}catch(e){a=false}return AU.dAuto=a}
// ---- sequencer ----
function auWant(){const S=AU.S||SONGS;if(AU.force&&S[AU.force])return AU.force;let w=AU.want;
 if(!(typeof w==='string'&&S[w]))try{w=(typeof MODE!=='undefined'&&MODE==='title')?'title':AU.battle?'battle':'calm'}catch(e){w=AU.battle?'battle':'calm'}
 auMoodSync();if(AU.md.fight)w=w==='calm'?'battle':w==='hcalm'?'hbattle':w;const fight=w==='battle'||w==='hbattle';AU.ten=fight||w==='boss'||AU.md.tense?1:0;
 if(w==='title'||w==='win'||w==='lose')return w;
 if(AU.md.under&&S.under)return'under';
 if(fight&&S.dread&&auDread())return'dread';
 return w}
function muPaused(){try{if(typeof SCR!=='undefined'&&SCR==='pause'&&!(G&&G.mp===1))return true;return typeof G!=='undefined'&&!!G&&!!G.paused&&!(typeof MODE!=='undefined'&&MODE==='title')}catch(e){return false}}
function muStart(w,t){const T=AU.S[w],B=AU.B,prev=AU.trk;AU.cur=w;AU.trk=T;AU.fi=0;AU.bar=0;AU.st=0;AU.lp=0;AU.pend='';AU.fill=null;AU.done='';AU.spb=T.spb;
 try{B.dly.delayTime.setTargetAtTime(Math.min(1.4,T.spb*3),t,.03);B.fb.gain.setTargetAtTime(T.fb,t,.1);B.lde.gain.setTargetAtTime(T.ec,t,.1);B.are.gain.setTargetAtTime(T.ec*.8,t,.1);if(B.rwet)B.rwet.gain.setTargetAtTime(T.rv,t,.2);
  // crossfade: fade out what the old song still holds, then fade the new one in (fin/fout) or just make sure the mix is at full
  const fi=Math.max(T.fin,prev?prev.fout:0),g=B.fade.gain;if(prev)muKill(t,Math.max(.25,fi/5));g.cancelScheduledValues(t);
  if(fi>0){g.setTargetAtTime(.3,t,.04);g.setTargetAtTime(1,t+.1,fi/4)}else g.setTargetAtTime(1,t,.05)}catch(e){}}
function muPick(a){return a[(Math.random()*a.length)|0]}
// steps until a pending song change: the first bar line at least 0.8 s away (0.3 s when a drum fill leads into a livelier song);
// if that is more than 1.8 s away (slow songs) the first beat at least 1.2 s away instead. The old song fades out meanwhile.
function muSwSteps(s,fill){const spb=AU.spb,lo=Math.ceil((fill?.3:.8)/spb);let k=16-s;while(k<lo)k+=16;
 if(!fill&&k*spb>1.8){let j=Math.max(lo,Math.ceil(1.2/spb));j+=(4-((s+j)&3))&3;if(j<k)k=j}return k}
function muHit(v){return v&&(v!==1||Math.random()<.45)}// d/z/w lanes: "g" is a chance hit
// schedule one 16th step at time t
function muStep(t){const w=AU.w;
 if(!AU.trk){if(w===AU.done)return;muStart(w,t)}
 else if(w!==AU.cur){const s=AU.st,N=AU.S[w];
  if(N.once&&(s&3)===0)muStart(w,t);// stingers start on the next beat
  else if(AU.pend===w){if(--AU.pendK<=0)muStart(w,t)}
  else{AU.pend=w;AU.pendF=N.en>AU.trk.en&&AU.trk.fl>0;AU.pendK=AU.pendN=muSwSteps(s,AU.pendF)}}
 else AU.pend='';
 const T=AU.trk,s=AU.st,P=T.F[AU.fi],bar=AU.bar,spb=AU.spb,i16=bar*16+s,hb=bar*2+(s>>3),B=AU.B,dl=AU.ten&&P.dpt?P.dpt:P.dp,dp=dl?dl[bar%dl.length]:null;
 if(s===0){AU.fill=null;if(T.fl&&dp){const last=bar===P.n-1;if(T.fl>1&&last&&P.n>=4)AU.fill=muPick(MUFILL.big);else if((bar&3)===3||last)AU.fill=muPick(T.fl>1?MUFILL.small:MUFILL.soft)}}
 let fm=T.vol;
 if(AU.pend){if(AU.pendF){if(AU.pendK<=16-s&&s>=12&&!AU.fill)AU.fill=muPick(MUFILL.small)}else fm*=1-.75*(AU.pendN-AU.pendK+1)/AU.pendN}
 const tt=t+((s&1)?T.sw*spb:0),busy=AU.mv>44,root=P.cr[hb],q=MUQ[P.cq[hb]];
 // pad: on each chord change
 if(P.pd&&!busy&&(s===0||(s===8&&(root!==P.cr[hb-1]||P.cq[hb]!==P.cq[hb-1])))){const one=s===0&&P.cr[hb+1]===root&&P.cq[hb+1]===P.cq[hb];muPad(root,q,t,(one?16:8)*spb,.032*P.pd*fm)}
 // drone: at the start of a part and whenever its note changes; it lasts until the note changes or the part ends
 if(P.dr&&(s&7)===0){const dn=P.dn>=0?P.dn:root;if(hb===0||(P.dn<0&&root!==P.cr[hb-1])){let k=hb+1;while(k<P.n*2&&(P.dn>=0||P.cr[k]===root))k++;muDrone(muWin(dn,T.dno),t,(k-hb)*8*spb,.05*P.dr*fm)}}
 // lead (+ optional doubling voice)
 const ln=P.ln?P.ln[i16]:0;if(ln>0){const d=P.ll[i16]*spb*.92;muLead(ln,tt,d,T.lv*fm,T.lw);if(P.dbl&&!busy)muV(T.lw===2?1:2,mf(ln+P.dbl),tt,d,T.lv*.45*fm,B.ld,.01,.1)}
 // bass
 if(P.bp){const pt=P.bp[bar%P.bp.length];if(pt&&pt.c[s]>=0)muBass(muBassN(T,root,q,pt.c[s]),tt,pt.d[s]*spb*.9,.18*T.bv*fm)}
 // arpeggio
 const al=(AU.lp&1)&&P.ap2?P.ap2:P.ap;if(al&&!busy){const pt=al[bar%al.length];if(pt&&pt.c[s]>=0){const k=pt.c[s],L=q.length;
  muV(T.aw,mf(muWin(root,T.ao)+q[k%L]+12*((k/L)|0)),tt,pt.d[s]*spb*.85,.06*T.av*fm,B.ar,.003,.08)}}
 // drums (a fill replaces the pattern from its start step)
 const D=(AU.fill&&s>=AU.fill.f)?AU.fill:dp;
 if(D){let v=D.k[s];if(v)muDrum(230,48,tt,.3,.6*MUVEL[v]*fm);
  v=D.s[s];if(v){muNz(tt,.06+.08*MUVEL[v],.4*MUVEL[v]*fm,B.sn);muDrum(220,150,tt,.09,.13*MUVEL[v]*fm)}
  v=D.h[s];if(v&&!busy)muNz(tt,v===4?.22:.035,(v===4?.1:.13*MUVEL[v])*fm*(.8+.4*Math.random()),B.hat);
  v=D.t[s];if(v)muDrum(300*Math.pow(.87,s-(D.f||0)),90,tt,.22,.34*MUVEL[v]*fm);
  v=D.c[s];if(v)muNz(tt,1.3,.13*fm,B.cr)}
 // v4 lanes (always from the bar's pattern): heartbeat, drips tuned to the chord, chitter, breath
 if(dp){let v=dp.b[s];if(v)muBeat(tt,.42*MUVEL[v]*fm);
  v=dp.d[s];if(muHit(v))muDrip(muWin(root,T.dpo)+q[(Math.random()*q.length)|0]+(Math.random()<.3?12:0),tt,.25*MUVEL[v===1?2:v]*fm);
  v=dp.z[s];if(muHit(v)&&!busy)muChit(tt,2*MUVEL[v===1?2:v]*fm);
  v=dp.w[s];if(muHit(v)&&!busy)muBreath(tt,12*spb,.45*MUVEL[v===1?2:v]*fm)}
 if(dp&&T.crash&&s===0&&bar===0)muNz(t,1.3,.12*fm,B.cr);
 // advance
 if(++AU.st>=16){AU.st=0;AU.fill=null;if(++AU.bar>=P.n){AU.bar=0;if(++AU.fi>=T.F.length){if(T.once){AU.done=AU.cur;AU.cur='';AU.trk=null}else{AU.fi=T.loop;AU.lp++}}}}}
// timer: schedule everything due in the next 0.25 s
function musTick(){try{if(!AU.ok||!AU.B||!AU.ctx||AU.ctx.state!=='running')return;const c=AU.ctx,now=c.currentTime;
 if(auLv('mus')<=0){if(AU.trk)muKill(now);AU.nextT=now+.1;AU.cur='';AU.trk=null;return}
 const dk=muPaused()?.4:1;if(dk!==AU.duck){AU.duck=dk;AU.B.duck.gain.setTargetAtTime(dk,now,.12)}
 AU.w=auWant();if(AU.nextT<now-.2||AU.nextT>now+1)AU.nextT=now+.05;
 for(let i=0;i<48&&AU.nextT<now+.25;i++){muStep(AU.nextT);AU.nextT+=AU.spb}}catch(e){AU.lastErr=e;AU.trk=null;AU.cur=''}}
// TEST HOOK (XBT.music): force a song or a mood for auditioning; '' goes back to the normal choice. tense=1 forces the tense drums.
function auMusicTest(name,tense){auMoodSync();AU.force=name||'';if(tense!==undefined){if(tense)AU.md.tense=1;else delete AU.md.tense}
 const w=auWant();return{want:w,cur:AU.cur,ctx:AU.ctx?AU.ctx.state:'none',vol:auLv('mus'),ten:AU.ten,moods:Object.assign({},AU.md,(typeof G!=='undefined'&&G&&G.mood)||{}),err:(AU.err||[]).slice()}}
