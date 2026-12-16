// VERTX-side autoplay: the VERTX AI plays the player side after the hive AI's head start.
// usage: node test/hbalance.js [diffs] [seeds] [nobot] [minutes]
const ROOT = require('path').resolve(__dirname, '..');
const { chromium } = require('playwright');
const diffs=(process.argv[2]||'1').split(',').map(Number),seeds=(process.argv[3]||'11').split(',').map(Number),bot=process.argv[4]==='nobot'?0:1,mins=+(process.argv[5]||40);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];
 p.on('pageerror',e=>errs.push('pageerror: '+e.message+' '+(e.stack||'').split('\n').slice(0,3).join(' | ')));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto('file://'+ROOT+'/xenobrood.html');await p.waitForTimeout(300);
 for(const d of diffs)for(const s of seeds){const t0=Date.now();let st=await p.evaluate(([d,s,bot])=>XBT.startH(d,s,bot),[d,s,bot]);console.log('start',JSON.stringify(st));
  for(let i=0;i<mins*4;i++){st=await p.evaluate(()=>XBT.sim(15,1/30));if(i%4===3||st.over)console.log(`t${st.t} clock${st.clock} cr${st.cr} T${st.tech} fund${st.fund} pop${st.pop}/${st.cap} cp${st.hq} ms${st.ms} heart${st.hhp} q${st.qhp} qT${st.qT} qlv${st.qlv} bio${st.bio} k${st.kills} l${st.lost} `+JSON.stringify(st.brood).replace(/"/g,'')+' H'+JSON.stringify(st.hum).replace(/"/g,''))
   if(st.over||errs.length)break}
  console.log(`=== diff ${d} seed ${s}: ${st.over?(st.won?'WON':'LOST'):'RUNNING'} t=${st.t} clock=${st.clock} real=${((Date.now()-t0)/1000).toFixed(1)}s`)}
 console.log('errors:',errs.slice(0,5).join('\n')||'none');await b.close()})();
