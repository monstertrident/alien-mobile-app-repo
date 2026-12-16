// brood-side autoplay: the brood bot plays the player side, the VERTX AI arrives after the head start.
// usage: node test/balance.js [diffs] [seeds] [minutes]   e.g. node test/balance.js 1 11 40
const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium } = require('playwright');
const diffs = (process.argv[2] || '0,1,2').split(',').map(Number);
const seeds = (process.argv[3] || '11').split(',').map(Number);
const mins = +(process.argv[4] || 40);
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
    let st, log = [];
    for (let i = 0; i < mins * 4; i++) {
      st = await p.evaluate(() => XBT.sim(15, 1 / 30));
      if (i % 8 === 7 || st.over) log.push(`t${st.t} vx${st.vxOn ? 'ON' : st.vxT} ms${st.ms} cr${st.cr} lv${st.lv} bio${st.bio} dna${st.dna} sup${st.sup}/${st.cap} q${st.qhp} h${st.hhp} k${st.kills} l${st.lost} ` + JSON.stringify(st.brood).replace(/"/g, '') + ' H' + JSON.stringify(st.hum).replace(/"/g, '') + ` BR egg${st.br.eggs}/${st.br.eggMax} lar${st.br.larvae}/${st.br.larvaMax} auto${st.br.auto} pool${st.br.poolAsc} heart${st.br.heartAsc} rd${st.br.royalDfl} qd${st.br.queenDfl} ult${st.br.ultraT} sp${st.br.inSpace} bur${st.br.burrowed} fl${st.br.fleeing} up${Object.values(st.br.up).join('')}`);
      if (st.over || errs.length) break;
    }
    console.log(`=== diff ${d} seed ${seed}: ${st.over ? (st.won ? 'WON' : 'LOST') : 'RUNNING'} t=${st.t}s real=${((Date.now() - t0) / 1000).toFixed(1)}s mut=${JSON.stringify(st.mut)} up=${JSON.stringify(st.up)}`);
    console.log(log.join('\n'));
    if (st.over) console.log('final', JSON.stringify(st));
  }
  console.log('errors:', errs.slice(0, 5).join('\n') || 'none');
  await b.close();
})();
