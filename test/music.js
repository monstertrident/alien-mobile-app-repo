// Music check: compiles every song (AU.err must be empty), checks the mood API (auMood / XBT.music) before any AudioContext
// exists, renders songs offline (OfflineAudioContext) through the real engine and mixer chain (music bus at the default
// volume -> master -> compressor) and prints level statistics, then drives a live AudioContext after a tap (moods switch the
// playing song, music volume 0 stops it, a new match drops view moods, no engine errors). Exit 1 on any failure.
// usage: node test/music.js [seconds=40] [songs=all|name,name] [wav] [seq|seq2] [solo [few]]
//  wav: write test/shots/music/<song>.wav   seq/seq2: render a scripted run of song changes (crossfade check) instead
//  solo: render each voice of the songs alone (level check; few = only drips, chitter, breath, heartbeat)
const ROOT = require('path').resolve(__dirname, '..');
const fs = require('fs');
const { chromium } = require('playwright');
const SECS = +(process.argv[2] || 40);
const ONLY = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3].split(',') : null;
const WAV = process.argv.includes('wav');

// runs inside the game closure (XBT.run): render one song offline and measure it
const RENDER = String(async (song, secs, wantWav, seq, mute) => {
  // mute: names of voice functions to silence for this render (solo checks of single instruments)
  const muted = {}; for (const k of mute || []) { muted[k] = eval(k); eval(k + '=function(){}') }
  const sr = 44100, ctx = new OfflineAudioContext(2, Math.round(sr * secs), sr);
  const keep = {}; for (const k of ['ctx', 'master', 'comp', 'sfx', 'mus', 'noise', 'B', 'pw', 'ok', 'cur', 'trk', 'done', 'pend', 'mv', 'w', 'fill', 'nextT', 'spb', 'duck']) keep[k] = AU[k];
  // voice accounting: in real time AU.mv counts voices that have not ended yet; offline, onended fires only while rendering,
  // so record each counted voice's stop time and recount before every step
  const P = AudioScheduledSourceNode.prototype, stop0 = P.stop, d0 = Object.getOwnPropertyDescriptor(P, 'onended'), ends = [];
  P.stop = function (t) { this.__st = t; return stop0.apply(this, arguments) };
  Object.defineProperty(P, 'onended', { configurable: true, get() { return d0.get.call(this) }, set(f) { if (f === mvEnd) ends.push(this.__st || 0); d0.set.call(this, f) } });
  let maxMv = 0, busy = 0, steps = 0;
  try {
    AU.ctx = ctx; AU.master = ctx.createGain(); AU.master.gain.value = .4;
    const k = ctx.createDynamicsCompressor(); k.threshold.value = -12; k.knee.value = 10; k.ratio.value = 6; k.attack.value = .003; k.release.value = .25;
    AU.master.connect(k); k.connect(ctx.destination); AU.comp = k;
    AU.mus = ctx.createGain(); AU.mus.gain.value = auGain('mus'); AU.mus.connect(AU.master);
    const n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++)d[i] = Math.random() * 2 - 1; AU.noise = b;
    AU.ok = false; muBuild();
    AU.cur = ''; AU.trk = null; AU.done = ''; AU.pend = ''; AU.mv = 0; AU.fill = null; AU.w = song; AU.lng = []; const ten0 = AU.ten; AU.ten = 0;
    let t = .05, si = 0; const log = [];
    while (t < secs - .3) {
      // seq: [[time, song, tense], ...] switches the wanted song during the render (crossfade check)
      while (seq && si < seq.length && seq[si][0] <= t) { AU.w = seq[si][1]; AU.ten = seq[si][2] ? 1 : 0; si++ }
      const c0 = AU.cur;
      let live = 0; for (const e of ends) if (e > t - .2) live++;
      AU.mv = live; if (live > maxMv) maxMv = live; if (live > 44) busy++; steps++;
      muStep(t); if (AU.cur !== c0) log.push([Math.round(t * 100) / 100, AU.cur]); t += AU.spb;
      if (!AU.trk && AU.done) break;
    }
    AU.ten = ten0; window.__muLog = log;
  } finally {
    for (const k in muted) { window.__mu = muted[k]; eval(k + '=window.__mu') }
    P.stop = stop0; Object.defineProperty(P, 'onended', d0);
  }
  const buf = await ctx.startRendering();
  for (const k in keep) AU[k] = keep[k];
  const L = buf.getChannelData(0), R = buf.getChannelData(1), N = L.length;
  let pk = 0, ss = 0, clip = 0; const win = Math.round(sr * .4), wr = [];
  let ws = 0, wn = 0;
  for (let i = 0; i < N; i++) {
    const a = Math.abs(L[i]), c = Math.abs(R[i]); const m = a > c ? a : c; if (m > pk) pk = m; if (m > .99) clip++;
    const e = (L[i] * L[i] + R[i] * R[i]) * .5; ss += e; ws += e; if (++wn === win) { wr.push(ws / wn); ws = 0; wn = 0 }
  }
  const db = x => x > 0 ? Math.round(10 * Math.log10(x) * 10) / 10 : -99;
  const act = wr.filter(x => x > 1e-7).sort((a, b) => a - b);
  const q = f => act.length ? db(act[Math.min(act.length - 1, Math.floor(act.length * f))]) : -99;
  const out = { switches: window.__muLog, song, secs, peak: Math.round(pk * 1000) / 1000, peakDb: db(pk * pk), rms: db(ss / N), win400: { p10: q(.1), p50: q(.5), p90: q(.9), max: q(1) }, clip, maxVoices: maxMv, busySteps: busy, steps };
  if (wantWav) {
    const s = new Int16Array(N); for (let i = 0; i < N; i++) { const v = (L[i] + R[i]) * .5; s[i] = Math.max(-32767, Math.min(32767, Math.round(v * 32767))) }
    let bin = ''; const u8 = new Uint8Array(s.buffer); for (let i = 0; i < u8.length; i += 32768) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 32768));
    out.wav = btoa(bin); out.sr = sr;
  }
  return out;
});

function wavFile(b64, sr) {
  const pcm = Buffer.from(b64, 'base64'), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 844, height: 390 } })).newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto('file://' + ROOT + '/xenobrood.html');
  await p.waitForTimeout(600);
  const run = (f, ...a) => p.evaluate(([s, a]) => XBT.run(s, a), [typeof f === 'string' ? f : String(f), a]);
  let fail = 0;
  // 1. compile every song; AU.err must stay empty
  const comp = await run(() => { muCompile(); return { err: AU.err.slice(), songs: Object.keys(AU.S) } });
  console.log('songs:', comp.songs.join(' '));
  if (comp.err.length) { fail++; console.log('COMPILE ERRORS:\n  ' + comp.err.join('\n  ')) } else console.log('muCompile: no errors');
  // 2. the mood API before audio exists (no user tap yet: no AudioContext) must not throw and must pick the right song
  if (await run(() => typeof auMood === 'function')) {
    // a battle (no tap: still no AudioContext); musicWant() is overwritten each frame, so test auWant() synchronously
    await p.evaluate(() => XBT.start(1, 77, 0));
    const m = await run(() => {
      const r = {}; const keepW = AU.want; AU.want = 'calm';
      r.ctx = !!AU.ctx; r.base = auWant();
      auMood('under', 1); r.under = auWant(); r.underTen = AU.ten;
      AU.want = 'win'; r.stinger = auWant(); AU.want = 'boss'; r.underBoss = auWant(); r.bossTen = AU.ten; AU.want = 'calm';
      auMood('dread', 1); r.underDread = auWant(); r.saved = JSON.stringify(G.mood);
      auMood('under', 0); r.calmDread = auWant(); AU.want = 'battle'; r.battleDread = auWant(); AU.want = 'hbattle'; r.hbattleDread = auWant();
      AU.want = 'boss'; r.bossDread = auWant();
      auMood('dread', 0); AU.want = 'battle'; r.battle = auWant();
      G.cmp = { home: 1 }; AU.dAt = -1e9; r.autoHome = auWant(); auMood('dread', -1); r.autoOff = auWant(); auMood('dread', 0);
      G.cmp = { inv: 'meteor' }; AU.dAt = -1e9; r.autoMeteor = auWant(); G.cmp = null;
      const lv = G.lv; G.lv = 8; AU.dAt = -1e9; r.autoLate = auWant(); G.lv = lv; AU.dAt = -1e9; r.autoNone = auWant();
      auMood('under', 1); const g0 = G; G = Object.assign({}, g0); r.newG = auWant(); G = g0;
      auMood(''); AU.want = 'calm'; r.cleared = auWant();
      auMood('fight', 1); r.fight = auWant(); AU.want = 'hcalm'; r.hfight = auWant(); G.lv = 8; AU.dAt = -1e9; r.fightLate = auWant(); G.lv = lv; AU.dAt = -1e9; auMood('fight', 0); AU.want = 'calm';
      r.forced = XBT.music('under').want; r.forcedDread = XBT.music('dread').want; r.forcedOff = XBT.music('').want;
      AU.want = keepW; return r
    });
    console.log('mood API:', JSON.stringify(m));
    const exp = { ctx: false, base: 'calm', under: 'under', underTen: 0, stinger: 'win', underBoss: 'under', bossTen: 1, underDread: 'under', saved: '{"dread":1}',
      calmDread: 'calm', battleDread: 'dread', hbattleDread: 'dread', bossDread: 'boss', battle: 'battle', autoHome: 'dread', autoOff: 'battle',
      autoMeteor: 'dread', autoLate: 'dread', autoNone: 'battle', newG: 'battle', cleared: 'calm', fight: 'battle', hfight: 'hbattle', fightLate: 'dread', forced: 'under', forcedDread: 'dread', forcedOff: 'calm' };
    for (const k in exp) if (m[k] !== exp[k]) { fail++; console.log('  MOOD FAIL', k, 'got', m[k], 'want', exp[k]) }
  }
  // 3. offline renders
  if (process.argv.includes('seq')) {
    // crossfade check: calm -> under -> under tense -> battle -> dread (late game) -> under -> calm
    const seq = process.argv.includes('seq2') ? [[0, 'calm'], [6.3, 'battle'], [16.1, 'calm'], [24.5, 'hbattle'], [33.2, 'win']]
      : [[0, 'calm'], [9, 'under'], [27, 'under', 1], [38, 'battle'], [50, 'dread'], [62, 'under'], [80, 'calm']];
    const r = await run(RENDER, 'calm', seq[seq.length - 1][0] + 12, true, seq);
    console.log('switches', JSON.stringify(r.switches), 'peak', r.peak, 'rms', r.rms, 'clip', r.clip);
    if (r.clip) fail++;
    fs.mkdirSync(ROOT + '/test/shots/music', { recursive: true }); fs.writeFileSync(ROOT + '/test/shots/music/seq.wav', wavFile(r.wav, r.sr));
  }
  if (process.argv.includes('solo')) {
    // level of each instrument alone in the given songs (writes test/shots/music/solo_<song>_<voice>.wav)
    const ALL = ['muLead', 'muPad', 'muDrone', 'muDrip', 'muChit', 'muBeat', 'muBreath', 'muBass', 'muDrum', 'muNz'];
    const V = process.argv.includes('few') ? ['muDrip', 'muChit', 'muBreath', 'muBeat'] : ALL;
    fs.mkdirSync(ROOT + '/test/shots/music', { recursive: true });
    for (const s of ONLY || ['under']) for (const v of V) {
      const r = await run(RENDER, s, SECS, true, null, ALL.filter(x => x !== v && !(v === 'muBeat' && x === 'muNz')).concat(v === 'muLead' ? [] : ['muV', 'muLead']));
      console.log('solo', s, v.padEnd(9), 'peak', r.peak, 'rms', r.rms, 'p50', r.win400.p50, 'p90', r.win400.p90);
      fs.writeFileSync(ROOT + '/test/shots/music/solo_' + s + '_' + v + '.wav', wavFile(r.wav, r.sr));
    }
  }
  const names = process.argv.includes('seq') || process.argv.includes('solo') ? [] : ONLY || comp.songs;
  if (WAV) fs.mkdirSync(ROOT + '/test/shots/music', { recursive: true });
  console.log('song      peak  peakDb  rms   win400 p10/p50/p90/max   clip voices busy');
  for (const s of names) {
    const r = await run(RENDER, s, SECS, WAV);
    console.log(s.padEnd(8), String(r.peak).padStart(6), String(r.peakDb).padStart(6), String(r.rms).padStart(6), ('  ' + [r.win400.p10, r.win400.p50, r.win400.p90, r.win400.max].join(' / ')).padEnd(28), String(r.clip).padStart(5), String(r.maxVoices).padStart(5), String(r.busySteps).padStart(4) + '/' + r.steps);
    if (r.clip > 0 || r.peak > .99) { fail++; console.log('  CLIPPING in', s) }
    if (WAV) fs.writeFileSync(ROOT + '/test/shots/music/' + s + '.wav', wavFile(r.wav, r.sr));
  }
  // 4. live: a real AudioContext after a tap; moods switch the playing song, music volume 0 stops it, errors stay empty
  if (process.argv.includes('live') || !process.argv.includes('seq')) {
    const lp = await (await b.newContext({ viewport: { width: 844, height: 390 } })).newPage();
    lp.on('pageerror', e => errs.push('live pageerror: ' + e.message));
    await lp.goto('file://' + ROOT + '/xenobrood.html'); await lp.waitForTimeout(500);
    const lrun = (f, ...a) => lp.evaluate(([s, a]) => XBT.run(s, a), [String(f), a]);
    const pre = await lrun(() => ({ ctx: !!AU.ctx, t: XBT.music('under'), u: XBT.music('') }));
    if (pre.ctx || pre.t.want !== 'under') { fail++; console.log('LIVE: before the first tap', JSON.stringify(pre)) }
    await lp.mouse.click(5, 5); await lp.waitForTimeout(300);
    await lp.evaluate(() => XBT.start(1, 9, 0)); await lp.waitForTimeout(400);
    const cur = () => lrun(() => ({ cur: AU.cur, st: AU.ctx ? AU.ctx.state : 'none', trk: !!AU.trk, last: AU.lastErr ? String(AU.lastErr) : '', vol: auLv('mus') }));
    const wait = async (want, ms) => { const t0 = Date.now(); let c; do { await lp.waitForTimeout(200); c = await cur() } while (c.cur !== want && Date.now() - t0 < ms); return c };
    const c0 = await cur(); console.log('live: context', c0.st, 'playing', c0.cur);
    if (c0.st !== 'running') console.log('live: audio context is not running here; skipping the live checks');
    else {
      await lrun(() => auMood('under', 1)); let c = await wait('under', 6000); console.log('live: under ->', c.cur); if (c.cur !== 'under') fail++;
      await lrun(() => auMood('under', 0)); c = await wait('calm', 6000); console.log('live: under off ->', c.cur); if (c.cur === 'under') fail++;
      await lrun(() => XBT.music('dread')); c = await wait('dread', 6000); console.log('live: forced dread ->', c.cur); if (c.cur !== 'dread') fail++;
      await lp.evaluate(() => XBT.act('vol', 'mus:-10')); await lp.waitForTimeout(600); c = await cur(); console.log('live: music volume 0 ->', JSON.stringify(c)); if (c.trk || c.vol !== 0) fail++;
      await lp.evaluate(() => XBT.act('vol', 'mus:8')); c = await wait('dread', 4000); console.log('live: volume back ->', c.cur); if (c.cur !== 'dread') fail++;
      await lrun(() => XBT.music('')); await lrun(() => auMood('under', 1)); c = await wait('under', 6000); await lrun(() => { G.cmp = null; G = Object.assign({}, G) }); c = await wait('calm', 6000);
      console.log('live: new G drops view moods ->', c.cur); if (c.cur === 'under') fail++;
      if (c.last) { fail++; console.log('LIVE ENGINE ERROR', c.last) }
    }
    await lp.close();
  }
  const after = await run(() => ({ err: AU.err.slice(), last: AU.lastErr ? String(AU.lastErr) : '' }));
  if (after.err.length || after.last) { fail++; console.log('engine errors after render', JSON.stringify(after)) }
  if (errs.length) { fail++; console.log(errs.join('\n')) }
  console.log(fail ? 'MUSIC TEST FAILED (' + fail + ')' : 'MUSIC TEST OK');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
