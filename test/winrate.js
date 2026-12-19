// Win rates of computer-vs-computer matches, many at once, for before/after balance checks.
// usage: node test/winrate.js [html file] [diffs] [matches per difficulty] [minutes] [workers]
//   node test/winrate.js xenobrood.html 0,1,2 12 45 6
// Two setups per difficulty:
//   vxai   the VERTX AI against the hive AI (XBT.startH, bot 'ai'), the strongest computer match
//   bot    the brood bot plays the player's hive against the VERTX AI (XBT.start, bot)
// env KIND=vxai|bot runs one setup only; env TWEAK='BRC.pool.dna=60' runs code in the game before every match (try a number
// without building); env DETAIL=1 prints every match: winner, seconds, the second of both ascensions and of the first super brood.
// The AIs use Math.random, so two runs never match exactly: compare rates, not single games.
const path = require('path'), ROOT = path.resolve(__dirname, '..');
const { chromium } = require('playwright');
const html = path.resolve(process.argv[2] || ROOT + '/xenobrood.html');
const kinds = process.env.KIND ? [process.env.KIND] : ['vxai', 'bot'], tweak = process.env.TWEAK || '';
const diffs = (process.argv[3] || '0,1,2').split(',').map(Number), n = +(process.argv[4] || 12), mins = +(process.argv[5] || 45), workers = +(process.argv[6] || 6);
(async () => {
  const jobs = [];
  for (const d of diffs) for (let s = 0; s < n; s++) for (const k of kinds) jobs.push({ k, d, seed: 101 + s * 7 });
  const out = [], errs = [], t0 = Date.now();
  const b = await chromium.launch();
  const work = async () => {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.on('pageerror', e => errs.push(e.message));
    await p.goto('file:///' + html.replace(/\\/g, '/')); await p.waitForTimeout(300);
    while (jobs.length) {
      const j = jobs.shift();
      const r = await p.evaluate(async ([j, mins, tweak]) => {
        if (tweak) XBT.run('()=>{' + tweak + '}', []);
        if (j.k === 'vxai') XBT.startH(j.d, j.seed, 2, {}); else XBT.start(j.d, j.seed, 1);
        let st, ev = {}; for (let i = 0; i < mins * 4; i++) { st = XBT.sim(15, 1 / 30); const s = XBT.run("()=>[brPoolAsc()?1:0,G.brHA?1:0,ENTS.some(e=>!e.dead&&(e.type==='reaver'||e.type==='lancer'||e.type==='ultra')),G.h?G.h.tech:0,Math.round(G.dna),Math.round(G.bio)]", []); ['pool', 'heart', 'sb'].forEach((k, n) => { if (s[n] && !ev[k]) ev[k] = (i + 1) * 15 }); ev.end = s.slice(3); if (st.over) break; if (i % 20 === 19) await new Promise(r => setTimeout(r, 0)); }
        return { over: st.over, won: st.won, t: st.t, tech: st.tech, ev };
      }, [j, mins, tweak]);
      // vxai: the player is VERTX; bot: the player is the brood
      const vx = r.over ? (j.k === 'vxai' ? !!r.won : !r.won) : null;
      out.push({ k: j.k, d: j.d, seed: j.seed, vx, t: Math.round(r.t) });
      process.stderr.write('.'); if (process.env.DETAIL) console.log(j.k, 'diff', j.d, 'seed', j.seed, vx === null ? 'UNFINISHED' : vx ? 'VERTX' : 'BROOD', Math.round(r.t) + ' s', 'pool', r.ev.pool || '-', 'heart', r.ev.heart || '-', 'first super brood', r.ev.sb || '-', 'end (tech, dna, bio)', JSON.stringify(r.ev.end));
    }
    await p.close();
  };
  await Promise.all(Array.from({ length: workers }, work)); await b.close();
  process.stderr.write('\n');
  for (const k of kinds) for (const d of diffs) {
    const l = out.filter(o => o.k === k && o.d === d), done = l.filter(o => o.vx !== null), w = done.filter(o => o.vx).length;
    const len = done.length ? Math.round(done.reduce((a, o) => a + o.t, 0) / done.length) : 0;
    console.log(`${k} diff ${d}: VERTX won ${w}/${done.length} (${done.length ? Math.round(100 * w / done.length) : 0}%)  unfinished ${l.length - done.length}  average length ${Math.floor(len / 60)}:${String(len % 60).padStart(2, '0')}`);
  }
  console.log('real ' + Math.round((Date.now() - t0) / 1000) + ' s, page errors: ' + (errs.length ? errs.slice(0, 5).join(' | ') : 'none'));
  process.exit(errs.length ? 1 : 0);
})();
