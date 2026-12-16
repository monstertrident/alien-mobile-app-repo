const ROOT = require('path').resolve(__dirname, '..');
const { chromium } = require('playwright');
const diffs=(process.argv[2]||'1').split(',').map(Number),seeds=(process.argv[3]||'11').split(',').map(Number),bot=process.argv[4]==='nobot'?0:1;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];
 p.on('pageerror',e=>errs.push('pageerror: '+e.message+' '+(e.stack||'').split('\n').slice(0,3).join(' | ')));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto('file://'+ROOT+'/xenobrood.html');await p.waitForTimeout(300);
 for(const d of diffs)for(const s of seeds){const t0=Date.now();let st=await p.evaluate(([d,s,bot])=>XBT.startH(d,s,bot),[d,s,bot]);console.log('start',JSON.stringify(st));let lastSw=-1;
  for(let i=0;i<160;i++){st=await p.evaluate(()=>XBT.sim(15,1/30));if(st.sw!==lastSw||i%8===0){lastSw=st.sw;console.log(`t${st.t} sw${st.sw}${st.ph[0]} swt${st.swt} cr${st.cr} T${st.tech} pop${st.pop}/${st.cap} hq${st.hq} heart${st.heart} qlv${st.qlv} bio${st.bio} k${st.kills} l${st.lost} `+JSON.stringify(st.brood).replace(/"/g,'')+' H'+JSON.stringify(st.hum).replace(/"/g,''))}
   if(st.over||st.mode==='victory'||errs.length)break}
  console.log(`=== diff ${d} seed ${s}: ${st.over?'LOST':st.mode==='victory'?'WON':'RUNNING'} t=${st.t} real=${((Date.now()-t0)/1000).toFixed(1)}s`)}
 console.log('errors:',errs.slice(0,5).join('\n')||'none');await b.close()})();
