// VERTX AI matches. usage: node test/vxai.js mode(h|b) vxd bd seeds minutes [logEvery]
//  h: the VERTX AI (difficulty vxd, via G.vxd) against the hive AI (difficulty bd) - XBT.startH(bd,seed,2)
//  b: the VERTX AI (difficulty vxd) against the brood autoplay bot - XBT.start(bd,seed,1)
//  logEvery: a status line every logEvery x 15 game seconds (default 8 = 2 min). Prints one RESULT line: [seed, V|B|-, clock].
const ROOT=require('path').resolve(__dirname,'..');const {chromium}=require('playwright');
const mode=process.argv[2]||'h',vxd=+(process.argv[3]||1),bd=+(process.argv[4]||1),seeds=(process.argv[5]||'11').split(',').map(Number),mins=+(process.argv[6]||40),le=+(process.argv[7]||8);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];
 p.on('pageerror',e=>errs.push('pageerror: '+e.message+' '+(e.stack||'').split('\n').slice(0,4).join(' | ')));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto('file://'+ROOT+'/xenobrood.html');await p.waitForTimeout(300);const res=[];
 for(const s of seeds){const t0=Date.now();
  await p.evaluate(([mode,vxd,bd,s])=>{if(mode==='h')XBT.startH(bd,s,2);else XBT.start(bd,s,1);XBT.run('(d)=>{G.vxd=d}',[vxd])},[mode,vxd,bd,s]);
  let st,i=0;
  for(i=0;i<mins*4;i++){st=await p.evaluate(()=>{const s=XBT.sim(15,1/30);s.ai=XBT.run('()=>vxaIntel()');s.x=XBT.run('()=>({cr:Math.floor(G.h.cr),T:G.h.tech,arm:G.h.arm.wpn+""+G.h.arm.arm+G.h.arm.med,pop:hPop(),cap:hCap(),cp:countType("hq",1),z:G.h.zones.map(z=>Math.round(z.p*100)).join("/"),fe:countType("fence",1),ga:countType("gate",1),tu:countType("turret",1),ou:countType("outpost",1),py:countType("pylon",1),wh:spWhCount(),bsup:supUsed(),clock:Math.round(G.t-360)})');return s});
   if(i%le===le-1||st.over){const a=st.ai||{},x=st.x;console.log(`c${x.clock} cr${x.cr} T${x.T} a${x.arm} pop${x.pop}/${x.cap} cp${x.cp} z${x.z} t${x.tu} o${x.ou} p${x.py} f${x.fe} g${x.ga} wh${x.wh} | ${a.st} P${a.myP}/${a.est} pu${a.pushes} hrt${a.heart?a.heart[2]:'-'} sc${a.scout} thr${a.thr} | ms${st.ms} H${st.hhp} Q${st.qhp} qT${st.qT} lv${st.lv} bsup${x.bsup} k${st.kills} l${st.lost} `+JSON.stringify(st.brood).replace(/"/g,'')+' V'+JSON.stringify(st.hum).replace(/"/g,''))}
   if(st.over||errs.length)break}
  const vxWon=st.over?(mode==='h'?st.won:!st.won):null;
  console.log(`=== ${mode} vxd${vxd} bd${bd} seed ${s}: ${st.over?(vxWon?'VERTX WON':'BROOD WON'):'RUNNING'} clock=${st.x.clock} real=${((Date.now()-t0)/1000).toFixed(1)}s`);res.push([s,st.over?(vxWon?'V':'B'):'-',st.x.clock]);if(errs.length)break}
 console.log('RESULT',JSON.stringify(res));console.log('errors:',errs.slice(0,5).join('\n')||'none');await b.close()})();
