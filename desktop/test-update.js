// Checks the auto-updater of a built app against a local copy of a newer release, with no GitHub involved.
//   node test-update.js <folder with latest.yml and the newer Setup .exe>
// The app (XB_EXE, default dist/win-unpacked/XENOBROOD.exe) must have an older version than that release.
// It passes when the app finds the newer version and finishes downloading it. The app is then killed, not closed,
// so the downloaded installer never runs. The updater's download folder (%LOCALAPPDATA%\xenobrood-updater) is moved into
// a throwaway folder too, so a real install's update cache is never touched.
'use strict';
const { spawn, execFileSync } = require('child_process');
const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');

const FEED = path.resolve(process.argv[2] || '');
const EXE = process.env.XB_EXE || path.join(__dirname, 'dist', 'win-unpacked', 'XENOBROOD.exe');
if (!fs.existsSync(path.join(FEED, 'latest.yml'))) { console.error('no latest.yml in ' + FEED); process.exit(2); }
const want = /version:\s*(\S+)/.exec(fs.readFileSync(path.join(FEED, 'latest.yml'), 'utf8'))[1];
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'xenobrood-update-'));
const CACHE = path.join(DATA, 'localappdata');
fs.mkdirSync(CACHE);

const server = http.createServer((req, res) => {
  const f = path.join(FEED, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, ''));
  if (!f.startsWith(FEED) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Length': fs.statSync(f).size });
  fs.createReadStream(f).pipe(res);
});

server.listen(0, '127.0.0.1', () => {
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  console.log('app: ' + EXE + '\nfeed: ' + url + ' (' + want + ')');
  const child = spawn(EXE, [], { env: Object.assign({}, process.env, { XB_USER_DATA: DATA, XB_UPDATE_URL: url, XB_LOG: '1', LOCALAPPDATA: CACHE }) });
  const seen = [];
  let done = false;
  const finish = (ok, why) => {
    if (done) return;
    done = true;
    try { execFileSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' }); } catch (e) { /* already gone */ }
    server.close();
    setTimeout(() => {
      const got = fs.existsSync(path.join(CACHE, 'xenobrood-updater', 'pending'));
      if (ok && !got) { ok = false; why = 'the download was not in the throwaway cache folder'; }
      fs.rmSync(DATA, { recursive: true, force: true });
      console.log(seen.join('\n'));
      console.log((ok ? 'PASS ' : 'FAIL ') + why);
      process.exit(ok ? 0 : 1);
    }, 1000);
  };
  const onLine = s => {
    for (const line of String(s).split(/\r?\n/)) {
      if (!line.includes('[xenobrood]')) continue;
      seen.push('  ' + line.trim());
      if (line.includes('update ready ' + want)) finish(true, 'the app found ' + want + ' and downloaded it');
      if (line.includes('update check failed')) finish(false, 'the update check failed');
    }
  };
  child.stdout.on('data', onLine);
  child.stderr.on('data', onLine);
  child.on('exit', c => finish(false, 'the app exited (' + c + ') before the update was ready'));
  setTimeout(() => finish(false, 'no update within 120 s'), 120000);
});
