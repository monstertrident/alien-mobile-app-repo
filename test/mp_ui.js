// The multiplayer screens, usernames and chat, used with real clicks and key presses on two paired pages.
//   node test/mp_ui.js name|lobby|battle|chat         what each screen does
//   node test/mp_ui.js look 1920x1080|1280x800|960x540|480x360   every screen at one window size; screenshots in test/shots/
// Run several at once in separate processes.
'use strict';
const fs = require('fs');
const path = require('path');
const { ROOT, launch, openGame, pairGames, check, finish, crash } = require('./lib/browser.js');
const { btns, find, click, screen, shows, hides, until, type, key } = require('./lib/player.js');
const [what = 'name', a1 = '1280x800'] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const at = p => p.game(() => MODE + '/' + SCR);
const noErrors = (...pages) => { const e = pages.flatMap(p => p.errs); check('no errors', !e.length, e.slice(0, 5)); };

// ---------- shortcuts to a place ----------
async function lobby(g, side = 1) {
  await click(g.A, 'mp'); await click(g.A, 'mpside', side); await click(g.A, 'mpsize', 'small'); await click(g.A, 'mphost', 'code');
  await until(g.A, 'a code', () => !!MP.code);
  await click(g.B, 'mp'); await click(g.B, 'mpcode'); await type(g.B, 'k7qm2p'); await click(g.B, 'mpjoin');
  await until(g.A, 'the lobby', () => MP.st === 'lobby'); await until(g.B, 'the lobby', () => MP.st === 'lobby');
}
async function battle(g, side = 1) {
  await lobby(g, side); await click(g.A, 'mpstart');
  for (const p of [g.A, g.B]) await until(p, 'the battle', () => MP.st === 'play', 180000);
}

const SCENES = {
  // the button, the username, and nothing on the network before it is asked for
  async name(browser) {
    const plain = await openGame(browser);
    for (let i = 0; i < 200 && !await find(plain, 'new'); i++) { await plain.game(() => { OPT.seenV = UL_VERSION; if (SCR === 'ulog') ulClose(); }); await sleep(50); }
    check('without the PC app there is no MULTIPLAYER button', !await find(plain, 'mp') && !!await find(plain, 'new'), (await btns(plain)).map(b => b.act));
    const before = await btns(plain); await plain.context().close();

    const g = await pairGames(browser, { names: [null, 'BOB'] }); const { A } = g;
    await sleep(500);
    check('the PC app shows MULTIPLAYER and keeps the other buttons', !!await find(A, 'mp') && before.every(b => ['cont', 'new', 'load', 'opts', 'help', 'ulog'].includes(b.act)));
    check('nothing touches the network on the title screen', !(await A.evaluate(() => window.__calls)).length, await A.evaluate(() => window.__calls));
    await click(A, 'mp');
    check('the first visit asks for a name', await at(A) === 'title/mpname');
    const first = await A.game(() => TF.el.value);
    check('a name is suggested', /^DRONE-\d{4}$/.test(first), first);
    const tryName = async s => { await A.keyboard.press('Control+A'); await A.keyboard.press('Delete'); if (s) await A.keyboard.insertText(s); await key(A, 'Enter'); return [await at(A), await A.game(() => OPT.name)]; };
    for (const bad of ['', 'AB', 'ABCDEFGHIJKLMNOPQ', '   ', '<b>', 'a;b;c', 'JOSÉ 1'])
      check('refused: "' + bad + '"', JSON.stringify(await tryName(bad)) === '["title/mpname",""]', await A.game(() => [OPT.name, SCR]));
    await shows(A, 'the rule for names is shown', /3 TO 16/);
    check('accepted: "Alien Fan_1"', JSON.stringify(await tryName('Alien Fan_1')) === '["title/mp","ALIEN FAN_1"]');
    await shows(A, 'the MULTIPLAYER screen shows the name', /ALIEN FAN_1/);
    await A.reload(); await A.waitForFunction(() => window.__xbFrames && window.XBT); await A.game(() => { if (SCR === 'ulog') ulClose(); });
    await click(A, 'mp');
    check('the name is remembered', JSON.stringify([await at(A), await A.game(() => OPT.name)]) === '["title/mp","ALIEN FAN_1"]');
    await click(A, 'mpname'); check('CHANGE opens it with the old name', await A.game(() => TF.on && TF.el.value) === 'ALIEN FAN_1');
    await key(A, 'Escape'); check('Escape keeps the old name', await at(A) === 'title/mp' && await A.game(() => OPT.name) === 'ALIEN FAN_1');
    await key(A, 'Escape'); check('Escape goes back to the title', await at(A) === 'title/main');
    await sleep(200); check('the search for games on the network has stopped', (await A.evaluate(() => window.__calls)).filter(c => c === 'findLan').length === 4, await A.evaluate(() => window.__calls));
    noErrors(A);
  },

  // hosting and joining, everything that can go wrong there
  async lobby(browser) {
    const g = await pairGames(browser), { A, B } = g;
    await click(A, 'mp');
    for (const [st, re] of [[{ open: false, why: 'day', reset: new Date(2026, 11, 18, 19, 0).getTime() }, /ONLINE CODES CLOSED FOR TODAY - BACK AT 7:00 PM/], [{ open: false, why: 'busy', reset: 0 }, /ONLINE CODES ARE FULL RIGHT NOW - TRY AGAIN IN A FEW MINUTES/], [{ open: false, why: 'off', reset: 0 }, /ONLINE CODES ARE UNAVAILABLE RIGHT NOW - USE HOST ON NETWORK/]]) {
      g.status = st; await click(A, 'mpback'); await click(A, 'mp');
      await shows(A, 'codes ' + st.why + ': says so', re);
      const grey = await btns(A), fl = (a, b) => grey.find(x => x.act === a && (b === undefined || x.arg === b)).fl & 1;
      check('codes ' + st.why + ': only the code buttons are grey', fl('mphost', 'code') === 1 && fl('mpjoin') === 1 && !fl('mphost', 'lan') && !fl('mpaddr'), grey.map(b => b.act + ':' + b.arg + ':' + b.fl));
      await click(A, 'mphost', 'code'); check('codes ' + st.why + ': a grey button does nothing', await at(A) === 'title/mp' && await A.game(() => MP.st) === '');
    }
    g.status = { open: true, why: '', reset: 0 }; await click(A, 'mpback'); await click(A, 'mp');
    await hides(A, 'codes open again: no line', /ONLINE CODES/);

    await click(B, 'mp'); await click(B, 'mpcode'); await type(B, 'AAABBB'); await key(B, 'Enter');
    await shows(B, 'a wrong code', /ROOM NOT FOUND - CHECK THE CODE/);
    await click(B, 'mpaddr'); await shows(B, 'joining by address warns first', /IP ADDRESS/); await type(B, 'hello?'); await key(B, 'Enter');
    await shows(B, 'a wrong address', /COULD NOT REACH THAT ADDRESS/); await key(B, 'Escape');

    // by code, typed as a friend would send it
    await click(A, 'mpside', 0); await click(A, 'mpsize', 'big'); await click(A, 'mphost', 'code');
    await shows(A, 'the host sees the code', /K7Q-M2P/); await shows(A, 'and waits', /WAITING FOR A PLAYER/);
    check('START only with a guest', !await find(A, 'mpstart'));
    await A.evaluate(() => { navigator.clipboard.writeText = async t => { window.__copied = t; }; }); // never the real clipboard
    await click(A, 'mpcopy'); await shows(A, 'COPY answers', /COPIED/); check('the code was copied', await A.evaluate(() => window.__copied) === 'K7Q-M2P');
    await click(B, 'mpcode'); await B.keyboard.press('Control+A'); await B.keyboard.insertText(' k7q-m2p '); await sleep(100);
    await shows(B, 'a pasted code is cleaned up', /K7Q-M2P/); await key(B, 'Enter');
    await until(A, 'the lobby', () => MP.st === 'lobby'); await until(B, 'the lobby', () => MP.st === 'lobby');
    for (const p of [A, B]) { await shows(p, 'both see who plays what', /ALICE.*VS.*BOB/); await shows(p, 'and the map', /BIG/); }
    check('the host took the Brood, the guest gets VERTX', JSON.stringify([await A.game(() => MP.side), await B.game(() => MP.side)]) === '[0,1]');
    check('only the host can START', !!await find(A, 'mpstart') && !await find(B, 'mpstart'));
    await shows(B, 'the guest waits for the host', /WAITING FOR ALICE/);
    await click(B, 'mpback'); check('leaving returns to the MULTIPLAYER screen', await at(B) === 'title/mp');
    await shows(A, 'the other player returns there too and reads why', /BOB LEFT/); check('its screen', await at(A) === 'title/mp');

    // on the network
    await click(A, 'mphost', 'lan'); await shows(A, 'a network game shows the addresses', /192\.168\.1\.20:47777/);
    g.emit(1, 'lan', [{ name: 'ALICE', side: 0, size: 2, addr: '192.168.1.20:47777' }, { name: '<i>\u0007;x;y', side: 1, size: 0, addr: '10.0.0.9:47777' }]);
    await shows(B, 'games on the network are listed', /ALICE/); await shows(B, 'with side and size', /THE BROOD, BIG/); await hides(B, 'names are cleaned', /[<;]/);
    await click(B, 'mplan', 0); await until(A, 'the lobby', () => MP.st === 'lobby'); await until(B, 'joined from the list', () => MP.st === 'lobby');
    await click(A, 'mpback'); await shows(B, 'the host left', /ALICE LEFT/);
    await click(A, 'mphost', 'lan'); await until(A, 'hosting', () => MP.addrs.length > 0); await click(B, 'mpaddr'); await type(B, '192.168.1.20'); await click(B, 'mpaddrok');
    await until(A, 'the lobby', () => MP.st === 'lobby'); await until(B, 'the lobby', () => MP.st === 'lobby'); await click(B, 'mpback');
    await until(A, 'the screen', () => SCR === 'mp');
    // BACK while the connection is still being made
    await click(A, 'mphost', 'lan'); await until(A, 'hosting', () => MP.addrs.length > 0);
    await B.game(() => { MUI.addr = '192.168.1.20'; ACTS.mpaddrok(); setTimeout(mpuBack, 0); }); await sleep(600);
    check('BACK while connecting leaves nothing behind', JSON.stringify([await at(B), await B.game(() => MP.st), await A.game(() => MP.st === 'lobby')]) === '["title/mp","",false]', [await at(A), await at(B), await A.game(() => MP.st), await B.game(() => MP.st)]);
    if (await at(A) !== 'title/mp') await click(A, 'mpback');

    for (const [why, re] of [['full', /THAT GAME IS FULL/], ['version', /BOTH PLAYERS NEED THE SAME VERSION - UPDATE AND TRY AGAIN/], ['time', /ROOM CLOSED/], ['port', /COULD NOT/], ['nonsense', /CONNECTION/]]) {
      await until(A, 'the screen', () => SCR === 'mp'); await A.game(why => { mpuErr({ why }); }, why); await shows(A, 'error ' + why, re);
    }
    noErrors(A, B);

    // a strange program at the other end: its name is shown cleaned
    const h = await pairGames(browser);
    await click(h.A, 'mp'); await click(h.A, 'mphost', 'code'); await until(h.A, 'a code', () => !!MP.code);
    h.emit(0, 'peer'); h.emit(0, 'msg', JSON.stringify({ k: 'hi', v: 'v1', n: '<script>x'.repeat(50) }));
    await until(h.A, 'the lobby', () => MP.st === 'lobby');
    check('a strange name is cleaned', await h.A.game(() => MP.peer.name) === 'SCRIPTXSCRIPTXSC');
    noErrors(h.A);
  },

  async battle(browser) {
    const g = await pairGames(browser, { viewport: { width: 1280, height: 800 } }), { A, B } = g;
    await lobby(g, 1); await click(A, 'mpstart');
    const pct = async p => +(/(\d+)%/.exec(await screen(p)) || [0, -1])[1];
    for (const p of [A, B]) await shows(p, 'both see the SCANNING screen', /SCANNING/);
    let p1 = -1; for (let i = 0; i < 600 && await B.game(() => MP.st) === 'scan'; i++) { const v = await pct(B); if (v > p1) p1 = v; await sleep(30); }
    check('the guest sees the progress', p1 > 30, p1);
    for (const p of [A, B]) await until(p, 'the battle', () => MP.st === 'play', 180000);
    await shows(A, 'the opponent\'s name is on the battle screen', /VS BOB/); await shows(B, 'on both', /VS ALICE/);
    await shows(B, 'the Brood sees VERTX arrive', /VERTX FOUND THE HIVE|VS ALICE/);
    check('no pause and no speed button', !await find(A, 'tpause') && !await find(A, 'speed') && !await find(B, 'tpause') && !await find(B, 'speed') && !!await find(A, 'menu'));
    for (const k of ['Space', 'KeyP', 'Digit2', 'Digit3', 'Digit1']) await key(A, k);
    const t0 = await A.game(() => [G.tp, G.spd, MP.n]); await sleep(700);
    check('their keys do nothing either', !t0[0] && t0[1] === 1 && await A.game(() => MP.n) > t0[2], t0);
    await A.game(() => { selectOnly([]); UI.place = UI.menu = ''; }); await key(A, 'Escape');
    check('Escape opens the menu', await at(A) === 'game/pause');
    const acts = (await btns(A)).map(b => b.act);
    check('the menu: resume, options, help, keybinds, mute, surrender; no saves, no quit', ['resume', 'opts', 'help', 'kbopen', 'mpmute', 'mpsur'].every(a => acts.includes(a)) && !['save', 'saveas', 'quit'].some(a => acts.includes(a)), acts);
    const n0 = await A.game(() => MP.n); await sleep(800); check('the battle runs on behind it', await A.game(() => MP.n) > n0 + 3);
    await key(A, 'Escape'); check('Escape closes it', await at(A) === 'game/');

    // nothing pauses a match or changes its speed: no screen, no key, no button of the controller, no other window in front
    const held = await A.game(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms)), out = [];
      const runs = async (name, fn) => { fn(); await wait(150); const n = MP.n; await wait(700); const d = MP.n - n; if (d < 4 || G.tp || G.spd !== 1 || G.paused || MP.st !== 'play') out.push(name + ' ' + [d, G.tp, G.spd, G.paused]); };
      for (const s of ['pause', 'opts', 'help', 'keys', 'ulog', 'sky', 'saves', '']) if (!s || SCRS[s]) await runs('screen ' + s, () => { SCR = s; });
      for (const a of ['tpause', 'speed', 'pause']) await runs('action ' + a, () => { SCR = ''; doAct(a); });
      SCR = ''; await runs('confirm box', () => { ACTS.mpsur(); }); UI.conf = null;
      await runs('chat line', () => { chatOpen(); }); tfClose();
      await runs('another window in front', () => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('blur')); bgPause(); });
      SCR = ''; return out;
    });
    check('no screen, key or button pauses the match or changes its speed', !held.length, held);
    const said = await A.game(() => { const t = []; for (let i = 0; i < 40; i++) { UI.hintT = 0; UI.info = null; const f = txt0, s = []; txt0 = function (a, ...r) { s.push(String(a)); return f.call(this, a, ...r); }; drawPanel(); txt0 = f; t.push(...s); } return [...new Set(t)].filter(s => /PAUSE/.test(s)); });
    check('no advice line about pausing', !said.length, said);
    check('the music does not drop behind the menu', await A.game(() => { SCR = 'pause'; const r = muPaused(); SCR = ''; return !r; }));

    // a break in the line
    g.cut(); await shows(A, 'a short wait names the other player', /WAITING FOR BOB/, 6000);
    await shows(A, 'a longer one counts down', /CONNECTION LOST - WAITING 1\d/, 12000); g.heal();
    g.emit(0, 'closed', { why: 'lost' }); g.emit(1, 'closed', { why: 'lost' });
    for (const p of [A, B]) await until(p, 'the choice', () => MP.st === 'lost');
    await shows(A, 'then the choice', /CONNECTION LOST/); check('its two buttons', !!await find(A, 'mpkeep') && !!await find(A, 'mpquit'), await btns(A));
    await key(A, 'Escape'); check('Escape does not skip the choice', await A.game(() => MP.st) === 'lost' && !!await find(A, 'mpkeep'));
    await click(B, 'mpquit'); check('QUIT goes to the MULTIPLAYER screen', await at(B) === 'title/mp', await at(B));
    await click(A, 'mpkeep'); check('KEEP PLAYING goes on against the computer', JSON.stringify(await A.game(() => [MODE, SCR, G.mp, MP.st])) === '["game","",2,""]');
    check('pause and speed are back', !!await find(A, 'tpause') && !!await find(A, 'speed')); await hides(A, 'the opponent\'s name is gone', /VS BOB/);
    await click(A, 'menu'); const solo = (await btns(A)).map(b => b.act);
    check('its menu quits but does not save', solo.includes('quit') && !solo.includes('save') && !solo.includes('mpsur'), solo); await shows(A, 'and says so', /NOT SAVED/);
    await click(A, 'quit'); check('back at the title', await at(A) === 'title/main');

    // surrender
    await click(B, 'mpback'); await battle(g, 0);
    await click(A, 'menu'); await click(A, 'mpsur'); await shows(A, 'SURRENDER asks first', /SURRENDER\?/); await click(A, 'cno');
    check('NO goes on', await A.game(() => MP.st) === 'play'); await click(A, 'mpsur'); await click(A, 'cyes');
    for (const p of [A, B]) await until(p, 'the end screen', () => MODE === 'over' || MODE === 'victory');
    await shows(B, 'the winner reads whom he beat', /VICTORY OVER ALICE/); await shows(B, 'and how', /ALICE SURRENDERED/); await shows(A, 'the loser too', /DEFEATED BY BOB/);
    check('no RETRY', !await find(A, 'retry') && !await find(B, 'retry'));
    await click(A, 'endcont'); check('CONTINUE returns to the MULTIPLAYER screen', await at(A) === 'title/mp', await at(A));
    await click(B, 'endcont'); check('for both', await at(B) === 'title/mp');

    // the other player closes the game
    for (const p of [A, B]) await click(p, 'mpback');
    await battle(g, 1); await B.close(); // pages of a closed window say goodbye
    g.emit(0, 'closed', { why: 'left' });
    await until(A, 'the end screen', () => MODE === 'victory'); await shows(A, 'the one who stays wins', /VICTORY OVER BOB/); await shows(A, 'and reads why', /BOB LEFT/);
    await click(A, 'endcont');

    // out of sync for good
    const e = await A.game(() => { mpuErr({ why: 'sync' }); return 1; }); await shows(A, 'the out-of-sync line', /GAMES WENT OUT OF SYNC/); check('shown', e === 1);
    noErrors(A);
  },

  async chat(browser) {
    const g = await pairGames(browser, { viewport: { width: 1280, height: 800 } }), { A, B } = g;
    const log = p => p.game(() => MP.log.map(l => l.s));
    await lobby(g, 1);
    await click(A, 'mpchat'); await type(A, 'hi bob'); await key(A, 'Enter');
    await shows(B, 'a line in the lobby', /ALICE.*HI BOB/); await shows(A, 'the sender sees it too', /ALICE.*HI BOB/);
    await sleep(1100); await key(B, 'Enter'); await type(B, 'hello!'); await key(B, 'Enter'); await shows(A, 'and the answer', /BOB.*HELLO!/);
    await click(A, 'mpstart'); for (const p of [A, B]) await until(p, 'the battle', () => MP.st === 'play', 180000);

    check('a CHAT button in battle', !!await find(A, 'mpchat'));
    const cam = () => A.game(() => [CAM.x, CAM.y, G.tp, G.spd, SCR, UI.place, SEL.length, MP.out.length].join());
    await A.game(() => { selectOnly([]); CAM.x = 100; CAM.y = 200; clampCam(); });
    await sleep(200); const c0 = await cam();
    await key(A, 'Enter'); check('Enter opens the chat line', await A.game(() => TF.on && TF.id) === 'chat');
    await type(A, 'wasd123 p'); await sleep(400);
    check('typing moves nothing', await cam() === c0, [c0, await cam()]);
    await shows(A, 'the text shows while typing', /WASD123 P/);
    await key(A, 'Escape'); check('Escape drops it and opens no menu', await at(A) === 'game/' && !await A.game(() => TF.on) && !(await log(A)).includes('WASD123 P'));
    await key(A, 'Enter'); await key(A, 'Enter'); check('an empty line sends nothing', (await log(A)).length === 2 && !await A.game(() => TF.on), await log(A));

    const say = async (p, s) => { await key(p, 'Enter'); if (s) await p.keyboard.insertText(s); await sleep(40); await key(p, 'Enter'); };
    await say(A, 'x'.repeat(81)); await sleep(300); check('81 characters stop at 80', (await log(B)).at(-1) === 'X'.repeat(80), (await log(B)).at(-1).length);
    await sleep(1100); await say(A, 'caf\u00e9 \u2603 ok?'); await sleep(300); check('characters the font lacks are dropped', (await log(B)).at(-1) === 'CAF  OK?', (await log(B)).at(-1));
    await sleep(1100); await say(A, 'one'); await say(A, 'two'); await sleep(250);
    const l1 = await log(B); check('a second line within a second waits', l1.at(-1) === 'ONE', l1); await sleep(1300); check('and is not lost', (await log(B)).at(-1) === 'TWO', await log(B));

    const snd = await B.game(() => { const s = []; const f = sfx; sfx = (...a) => { if (a[0] === 'chat') s.push(a[0]); return f(...a); }; window.__snd = s; return 1; });
    await sleep(800); await say(A, 'psst'); await sleep(300); check('a new line plays a soft sound', snd && (await B.evaluate(() => window.__snd)).length === 1, await B.evaluate(() => window.__snd));
    await shows(B, 'new lines show in battle', /PSST/); await until(B, '9 s', () => NOW - MP.log.at(-1).t > 9); await shows(B, 'for 10 s', /PSST/, 100); await until(B, '10 s', () => NOW - MP.log.at(-1).t > 10.1); await hides(B, 'and fade after that', /PSST/);
    await key(B, 'Enter'); await shows(B, 'opening the line shows the last ones again', /ONE.*TWO.*PSST/); await key(B, 'Escape');

    // Enter still places a building
    const placed = await A.game(() => { UI.place = 'turret'; return UI.place; }); await key(A, 'Enter');
    check('with a building in hand Enter does not open the chat', placed === 'turret' && !await A.game(() => TF.on)); await A.game(() => { UI.place = ''; });

    await click(B, 'menu'); await click(B, 'mpmute'); await key(B, 'Escape'); await say(A, 'muted?'); await sleep(400);
    await hides(B, 'MUTE CHAT hides the other player\'s lines', /MUTED\?/); await sleep(1100); await say(B, 'my own'); await shows(B, 'not your own', /MY OWN/); await shows(A, 'and the other side still gets them', /MY OWN/);
    await click(B, 'menu'); await click(B, 'mpmute'); await key(B, 'Escape');

    // a flood from a strange program
    const was = (await log(B)).length; for (let i = 0; i < 1000; i++) g.emit(1, 'msg', JSON.stringify({ k: 'c', s: 'spam ' + i })); await sleep(3000);
    const n = (await log(B)).length - was; check('a flood shows about one line a second', n >= 1 && n <= 5, n);

    check('chat never touches the battle', JSON.stringify([await A.game(() => MP.syncs), await B.game(() => MP.syncs), await A.game(() => MP.st)]) === '[0,0,"play"]');
    await key(B, 'Enter'); await type(B, 'half a li');
    await click(A, 'menu'); await click(A, 'mpsur'); await click(A, 'cyes');
    await until(B, 'the end', () => MP.st === 'end'); await sleep(200); check('the line closes when the battle ends', !await B.game(() => TF.on));
    for (const p of [A, B]) await until(p, 'the end screen', () => MODE === 'over' || MODE === 'victory');
    await sleep(1000); await key(A, 'Enter'); await type(A, 'gg'); await key(A, 'Enter'); await shows(B, 'chat works on the end screen', /ALICE.*GG/);
    await key(B, 'Enter'); await type(B, 'wp'); await click(A, 'endcont'); await sleep(400); check('the line closes when the other one is gone', !await B.game(() => TF.on)); await shows(B, 'and says so', /ALICE LEFT/);
    noErrors(A, B);
  },

  // every screen at one window size
  async look(browser) {
    const [width, height] = a1.split('x').map(Number), dir = path.join(ROOT, 'test', 'shots'); fs.mkdirSync(dir, { recursive: true });
    const g = await pairGames(browser, { viewport: { width, height }, names: ['MONSTERTRIDENT_1', 'ALIENFAN_1234567'] }), { A, B } = g;
    const shot = async (p, name) => {
      await sleep(250); await p.screenshot({ path: path.join(dir, `mp_${a1}_${name}.png`) });
      const off = await p.game(() => { const s = UI.smax || 0, r = []; for (let i = 0; i < nB; i++) { const b = BTN[i]; if (b.fl & 256) continue; if (b.x < 0 || b.y < -s || b.x + b.w > W || b.y + b.h > H + s) r.push(b.act + ':' + b.arg + ' ' + [b.x, b.y, b.w, b.h]); } return r.concat(s > 0 && /^mp/.test(SCR) ? ['scrolls by ' + s] : []); });
      check(name + ': every button is on the screen', !off.length, off.length ? off : undefined);
      const over = await p.game(() => { const r = []; for (let i = 0; i < nB; i++) for (let j = 0; j < i; j++) { const a = BTN[i], b = BTN[j]; if ((a.fl | b.fl) & 256) continue; if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) r.push(a.act + ' over ' + b.act); } return r; });
      check(name + ': no buttons overlap', !over.length, over.length ? over : undefined);
    };
    await A.game(() => { newMatch({ side: 0, diff: 1, size: 'small', slot: 1 }); goTitle(); }); await shot(A, 'title'); // with CONTINUE
    await click(A, 'mp'); g.emit(0, 'lan', [0, 1, 2, 3, 4].map(i => ({ name: 'PLAYER NAME' + i, side: i & 1, size: i % 3, addr: '10.0.0.' + i + ':47777' }))); await shot(A, 'menu');
    g.status = { open: false, why: 'off', reset: 0 }; await click(A, 'mpback'); await click(A, 'mp'); await A.game(() => { mpuErr({ why: 'version' }); }); await shot(A, 'menu_closed'); g.status = { open: true, why: '', reset: 0 };
    await click(A, 'mpname'); await shot(A, 'name'); await key(A, 'Escape'); await click(A, 'mpaddr'); await shot(A, 'address'); await key(A, 'Escape'); await click(A, 'mpback');
    await click(A, 'mp'); await click(A, 'mphost', 'lan'); await until(A, 'hosting', () => MP.addrs.length > 0); await A.game(() => { MP.addrs = ['192.168.1.20:47777', '10.147.17.4:47777', '172.16.100.200:47777']; }); await shot(A, 'host_lan'); await click(A, 'mpback'); await click(A, 'mpback');
    await lobby(g, 1); await A.game(() => { for (let i = 0; i < 12; i++) mpLog(i & 1, i % 3 ? 'SHORT LINE ' + i : 'A LONG LINE OF CHAT THAT GOES ON AND ON UNTIL IT IS EIGHTY CHARACTERS LONG, DONE'); }); await shot(A, 'lobby_host'); await shot(B, 'lobby_guest');
    await click(A, 'mpstart'); await until(B, 'scanning', () => MP.st === 'scan'); await shot(B, 'scanning');
    for (const p of [A, B]) await until(p, 'the battle', () => MP.st === 'play', 180000);
    for (const p of [A, B]) await p.game(() => { mpLog(0, 'HELLO THERE'); mpLog(1, 'A LONG LINE OF CHAT THAT GOES ON AND ON UNTIL IT IS EIGHTY CHARACTERS LONG, DONE'); });
    await shot(A, 'battle_vertx'); await shot(B, 'battle_brood');
    const at0 = await A.game(() => new Promise(done => { const t = txt0, r = []; txt0 = function (s, x, y, ...a) { if (/^(VS |QUEEN$|100$)/.test(s)) r.push([s, x, y]); return t.call(this, s, x, y, ...a); }; requestAnimationFrame(() => requestAnimationFrame(() => { txt0 = t; done(r); })); }));
    console.log('  ' + JSON.stringify(at0.slice(0, 6)));
    await key(A, 'Enter'); await type(A, 'typing a line here'); await shot(A, 'chat_open'); await key(A, 'Escape');
    g.cut(); await A.game(() => { MP.quiet = 5; }); await sleep(1500); await shot(A, 'waiting'); g.heal();
    await A.game(() => { UI.place = UI.menu = ''; selectOnly([]); }); await click(A, 'menu'); await shot(A, 'pause'); await key(A, 'Escape');
    g.emit(0, 'closed', { why: 'lost' }); await until(A, 'the choice', () => MP.st === 'lost'); await shot(A, 'lost');
    g.emit(1, 'msg', '{"k":"sur"}'); await until(B, 'the end', () => MODE === 'victory'); await B.game(() => { mpLog(1, 'GOOD GAME'); }); await shot(B, 'victory');
    noErrors(A, B);
  },
};

(async () => {
  const f = SCENES[what];
  if (!f) throw new Error('unknown scenario ' + what + '; one of ' + Object.keys(SCENES).join(', '));
  const browser = await launch();
  await f(browser);
  await browser.close();
  finish();
})().catch(crash);
