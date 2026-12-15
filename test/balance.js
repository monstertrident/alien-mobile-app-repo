const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium } = require('playwright');
const diffs = (process.argv[2] || '0,1,2').split(',').map(Number);
const seeds = (process.argv[3] || '11').split(',').map(Number);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + ROOT + '/xenobrood.html');
  await p.waitForTimeout(300);
  for (const d of diffs) for (const seed of seeds) {
    const t0 = Date.now();
    await p.evaluate(([d, s]) => XBT.start(d, s, 1), [d, seed]);
    let last = -1, st, log = [];
    for (let i = 0; i < 400; i++) {
      st = await p.evaluate(() => XBT.sim(15, 1 / 30));
      if (st.wave !== last && st.ph === 'prep') { last = st.wave; log.push(`w${st.wave} t${st.t} lv${st.lv} bio${st.bio} dna${st.dna} sup${st.sup}/${st.cap} q${st.qhp} h${st.hhp} k${st.kills} l${st.lost} ` + JSON.stringify(st.brood).replace(/"/g, '')); }
      if (st.over || st.mode === 'victory' || st.wave >= 21) break;
    }
    console.log(`=== diff ${d} seed ${seed}: ${st.over ? 'LOST' : st.mode === 'victory' ? 'WON' : 'RUNNING'} at wave ${st.wave} (${st.ph}) t=${st.t}s real=${((Date.now() - t0) / 1000).toFixed(1)}s mut=${JSON.stringify(st.mut)} up=${JSON.stringify(st.up)}`);
    console.log(log.join('\n'));
    if (st.over) console.log('final', JSON.stringify(st));
  }
  console.log('errors:', errs.slice(0, 5).join('\n') || 'none');
  await b.close();
})();
