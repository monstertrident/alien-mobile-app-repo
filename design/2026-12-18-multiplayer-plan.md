# Online Multiplayer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two people on two PCs play one full XENOBROOD battle, VERTX vs the Brood, from the Windows app, with room codes, network hosting, usernames and chat.

**Architecture:** Both games run the same battle and exchange only orders (lockstep). Player actions pass through one gate that, in multiplayer, turns them into orders run on both PCs at the same step. The PC app's main process owns all networking and gives the page a small pipe (`window.__XB_NET`); a Cloudflare Worker relays room-code games.

**Tech Stack:** plain JS (no framework, no bundler beyond `build.py`), Electron 45, `ws` 8, Cloudflare Workers + Durable Objects (SQLite-backed), `wrangler` 4, `playwright-core` with Edge, Node 24 `node:test`.

**Spec:** [2026-12-17-multiplayer-design.md](2026-12-17-multiplayer-design.md). Read it first; section numbers below point into it.

**Inventory:** [2026-12-18-multiplayer-inventory.md](2026-12-18-multiplayer-inventory.md): every player action, every rule that depends on the local player, every piece of state a load does not reset. Tasks 4 to 6 work through its tables.

## Global Constraints

- Single player, the browser build and the iPhone build behave exactly as before. Without `window.__XB_NET` no multiplayer button, code path or network call runs.
- A multiplayer battle never writes `xbA`, `xbC`, `xb1` to `xb3`. The only save key it may write is `xbO` (options, holds the username).
- The game HTML stays one ASCII-only file. Source is `src/*.js`, all in one function scope; add a new file to `ORDER` in `build.py`.
- After `py -3 build.py` run `git checkout -- docs/icon-180.png docs/icon-192.png docs/icon-512.png`. Commit the rebuilt `xenobrood.html`, `XENOBROOD.js` and `docs/` with the source change.
- Match the file you edit: `src/` is dense one-line style with short comments; `desktop/`, `relay/` and `test/` are normally formatted.
- Every line shown to players is capitals from the 3x5 font's characters (`FG` in `src/00_core.js`).
- Test servers bind to `127.0.0.1` only (a wider bind raises a Windows Firewall prompt). PC app tests use throwaway `XB_USER_DATA` and `LOCALAPPDATA`. Never run an installer. Never deploy the relay: that is MonsterTrident's step.
- Browser tests open Edge through `test/lib/browser.js` (Task 4). The older suites need a `playwright` module: run them with `NODE_PATH` set to a folder holding a shim that launches Edge (kept outside the repo).
- Numbers from the design: 60 steps a second, turn = 6 steps, checksum every 60 steps, 3 resyncs at most, 20 s of silence = connection lost, room 2 h, unjoined room 30 min, TCP and UDP port 47777, name 3 to 12 characters, chat 80 characters, one line a second, last 20 lines.
- Work on branch `claude/multiplayer`. No pull request until MonsterTrident asks.

## Review Focus

Most likely to bite a player, most likely first; each has its test in the named task.

1. A player minimizes or covers the game window in a battle: it keeps running for both (Task 9).
2. A player hosts again after a battle, or goes back to single player: no leftovers from the last battle, saving works again (Task 6, `again`).
3. One PC is much slower or the line is laggy: the other waits, nobody goes out of sync (Task 6, `lag`).
4. A code or name is typed untidily (lower case, spaces, dash, pasted with a line break): it works or says why (Tasks 1 and 7).
5. A player has a single-player battle in progress before playing online: CONTINUE still opens it (Task 6, `saves`).

## Refinements to the design

Found while reading the code; the design's intent is unchanged.

- If the other player's app is gone for certain, the choice KEEP PLAYING VS AI / QUIT appears at once. The 20-second wait is for a line that only went silent.
- Codes say "closed for today" as soon as no further match can fit in the day's allowance, even slightly below 90%, because "try again in a few minutes" would be untrue.
- The version check covers the game file and the JavaScript engine version, since the engine's maths must match too.
- Rule randomness gets its own functions; `rr`, `ri` and `pick` stay cosmetic (69 edits instead of 397).
- The start message carries both sides' explored maps, so the Brood player knows what their hive explored in its 6 minutes, and nobody receives the other side's map on screen.

## File structure

| File | Responsibility |
|---|---|
| `relay/src/core.js` | Room codes, room pairing and forwarding, daily meter. No Cloudflare or Node calls. |
| `relay/src/worker.js` | Cloudflare wrapper: `Room` and `Meter` Durable Objects, routes |
| `relay/local.js` | The same core on Node with `ws`, for tests |
| `relay/wrangler.toml`, `relay/package.json`, `relay/test/*.test.js`, `relay/README.md` | Config with the daily limits, tests, deploy steps |
| `desktop/net.js` | All networking of the PC app: relay client, network host, LAN search, join by address |
| `desktop/preload.js`, `desktop/main.js` | Expose the pipe; wire `net.js` to the window |
| `desktop/test-net.js`, `desktop/test-mp.js` | Pipe tests without a window; two real PC apps playing |
| `src/00b_mp.js` | Seeded randomness, order gate, state hash, `human(side)` |
| `src/08b_mpnet.js` | Session and lockstep: hello, setup, start, turns, checksums, resync, chat transport, end |
| `src/11b_mpui.js` | Screens, text field, username, chat box, HUD lines |
| `test/lib/browser.js`, `test/mp_twin.js`, `test/mp.js`, `test/mp_ui.js` | Edge launcher and game pairing; determinism; full battles; screens, names and chat |

## Part A: the relay

### Task 1: Relay core

**Files:** Create `relay/package.json` (`"type":"module"`, `"test":"node --test test/"`), `relay/src/core.js`, `relay/test/core.test.js`.

**Interfaces, produces:**
- `CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'`; `makeCode(rand: () => number): string` (6 characters); `cleanCode(s: string): string | null` (drops spaces and `-`, upper-cases, null unless 6 valid characters).
- `LIMITS = { requests: 100000, gbs: 13000, share: 0.9, roomMs: 7200000, waitMs: 1800000 }`.
- `class Meter { constructor(limits, saved?) ; status(now): { open: boolean, why: '' | 'day' | 'busy', reset: number } ; reserve(id, now): same shape ; settle(id, used: { requests, gbs }, now): void ; count(n, now): void ; toJSON() }`. One reservation is `{ requests: 7200, gbs: 900 }` (2 h x 20 messages a second / 20, and 2 h x 0.125 GB).
- `class Room { constructor({ limits, now }) ; host(sock) ; async guest(sock, reserve: () => Promise<status>) ; message(sock, data) ; closed(sock) ; expire() ; usage(): { requests, gbs } | null }` where `sock` has `send(string)` and `close()`.
- Wire rule: a frame starting with `!` is the relay talking, as `'!' + JSON`: `{k:'code',code}`, `{k:'peer'}`, `{k:'bye',why}` with `why` one of `left`, `full`, `none` (no such room), `time`, `day`, `busy`, plus `reset` for `day`. Any other text frame is forwarded unchanged. The relay drops client frames that start with `!`, binary frames, and frames over 256 KB.

- [ ] **Step 1: Write the failing tests** in `relay/test/core.test.js`

```js
test('codes', () => {
  assert.equal(cleanCode(' k7q-m2p '), 'K7QM2P');
  for (const bad of ['', 'K7QM2', 'K7QM2PX', 'K7QM20', 'OILKKK', null]) assert.equal(cleanCode(bad), null);
  assert.match(makeCode(Math.random), /^[A-HJKMNP-Z2-9]{6}$/);
});
test('a started match always fits: reservations close the door at 90%', () => {
  const m = new Meter(LIMITS), t = Date.UTC(2026, 11, 18, 20);
  let n = 0; while (m.reserve('r' + n, t).open) n++;
  assert.equal(n, 12);
  assert.deepEqual(m.status(t), { open: false, why: 'busy', reset: Date.UTC(2026, 11, 19) });
  m.settle('r0', { requests: 1800, gbs: 230 }, t);
  assert.equal(m.status(t).open, true);
});
test('real use past 90% closes for the day and the new UTC day opens it', () => {
  const m = new Meter(LIMITS), t = Date.UTC(2026, 11, 18, 23, 59);
  m.count(83000, t); // under 90%, but no room for one more full match
  assert.equal(m.status(t).why, 'day');
  assert.equal(m.status(Date.UTC(2026, 11, 19, 0, 0, 1)).open, true);
});
test('a room that vanishes keeps its reservation until the reset', () => { /* reserve, no settle: status counts it all day, gone next day */ });
test('settling a match from before midnight does not go below zero or throw', () => { /* reserve on day 1, settle on day 2 */ });
test('a saved meter loads the same', () => { /* new Meter(LIMITS, JSON.parse(JSON.stringify(m))) gives an equal status */ });
test('room: pairs two, refuses a third, forwards both ways', async () => {
  // host gets !code before this layer; guest joins: both get !{"k":"peer"}; 'x' from one arrives at the other only
  // third guest: !{"k":"bye","why":"full"} and closed; the first two stay connected
});
test('room: no host -> why none; reserve says busy or day -> guest and host get that bye and both close', async () => {});
test('room: one side closes -> the other gets bye left; expire -> both get bye time', async () => {});
test('room: forged control frame, binary and 300 KB frames are dropped', async () => {});
```

Write the bodies the comments describe; each ends in an assertion on the frames recorded by fake sockets.

- [ ] **Step 2:** `cd relay; npm test`: fails, `core.js` missing.
- [ ] **Step 3: Implement `core.js`.** `status` is `day` when use plus one new reservation passes the share of either limit even with no match running (so waiting a few minutes cannot help), and `busy` when only the running matches' reservations are in the way.
- [ ] **Step 4:** `npm test` passes.
- [ ] **Step 5: Commit** `Relay: room codes, pairing and the daily meter`.

### Task 2: Cloudflare Worker and the local copy

**Files:** Create `relay/src/worker.js`, `relay/wrangler.toml`, `relay/local.js`, `relay/test/routes.test.js`, `relay/README.md`. Modify `relay/package.json` (dev dependencies `ws` ^8.23.4, `wrangler` ^4.176.0).

**Interfaces:**
- Consumes: Task 1.
- Produces: `GET /status` returns the meter status as JSON. `GET /host` (WebSocket) sends `!{"k":"code","code":"K7QM2P"}` first. `GET /join/K7QM2P` (WebSocket). A refused join is still accepted as a socket, gets its `!bye`, then closes, so the reason always arrives. Everything else: 404.
- Produces: `startLocalRelay({ port = 0, limits = LIMITS, now = Date.now }): Promise<{ url: 'http://127.0.0.1:PORT', meter, rooms, close() }>`.

- [ ] **Step 1: Write `routes.test.js`** as one suite run against a base URL: `startLocalRelay()` by default, or `RELAY_URL` when set. Assertions: host gets a code; join pairs; 1,000 numbered messages each way arrive in order; third join gets `full`; an unknown code gets `none`; closing one side gives the other `left`; `/status` has `open`, `why`, `reset`; `/nope` is 404. Local only, with tiny `limits` and a fake `now`: `busy` and `day` refusals, the running room keeps forwarding while closed, the next UTC day opens it.
- [ ] **Step 2:** `npm test`: fails, `local.js` missing.
- [ ] **Step 3: Implement `local.js`,** bound to `127.0.0.1`.
- [ ] **Step 4:** `npm test` passes.
- [ ] **Step 5: Implement `worker.js` and `wrangler.toml`.** `Room` uses hibernating WebSockets (`ctx.acceptWebSocket(ws, ['host' | 'guest'])`), rebuilds its `Room` core from `ctx.getWebSockets()` after waking, keeps the reservation id in storage, and uses one alarm for `waitMs`, then `roomMs`. `Meter` keeps `toJSON()` in storage and is reached by the name `meter`. `/host` tries up to 5 codes until a room accepts it. `wrangler.toml`: `name = "xenobrood-relay"`, `new_sqlite_classes = ["Room", "Meter"]`, and the five `LIMITS` as `[vars]`, each with a comment.
- [ ] **Step 6: Run the real Worker locally:** `npx wrangler dev --ip 127.0.0.1 --port 8799`, then `RELAY_URL=http://127.0.0.1:8799 npm test`. Expected: the shared suite passes. Stop the `wrangler` process that you started.
- [ ] **Step 7: Write `README.md`:** what the relay is, the two deploy commands (design section 8), where the address goes (`desktop/net.js`, `RELAY_URL`), how to raise the limits on the paid plan.
- [ ] **Step 8: Commit** `Relay: Cloudflare Worker, local copy for tests`.

## Part B: the PC app's network pipe

### Task 3: `desktop/net.js` and `window.__XB_NET`

**Files:** Create `desktop/net.js`, `desktop/test-net.js`. Modify `desktop/preload.js`, `desktop/main.js`, `desktop/package.json` (dependency `ws`, `net.js` in `build.files`, script `test:net`).

**Interfaces:**
- Consumes: Task 2 routes and control frames.
- Produces, in the page:

```js
window.__XB_NET = {
  version,                 // first 16 hex digits of SHA-256(game file + process.versions.v8)
  status(),                // Promise {open, why: '' | 'day' | 'busy' | 'off', reset}; 'off' = relay unreachable or no address built in
  hostCode(),              // Promise {ok, code} | {ok: false, why, reset}
  hostLan(info),           // info {name, side, size}; Promise {ok, addrs: ['192.168.1.20:47777', ...]} | {ok: false, why: 'port'}
  joinCode(code),          // Promise {ok} | {ok: false, why, reset}   (ok = paired)
  joinAddr(addr),          // 'host' or 'host:port'; Promise {ok} | {ok: false, why: 'addr' | 'none' | 'full'}
  findLan(on),             // start or stop asking; answers arrive as 'lan' events
  send(str), close(),
  on(fn),                  // fn(type, data): 'peer', 'msg' (string), 'lan' ([{name, side, size, addr}]), 'closed' ({why})
};
```

- Produces, in Node: `createNet({ relayUrl, version, port, udpPort, bind, emit }): { status, hostCode, hostLan, joinCode, joinAddr, findLan, send, close, active }`, the same calls without Electron. Env overrides in `main.js`: `XB_RELAY_URL`, `XB_NET_PORT`, `XB_NET_UDP`, `XB_NET_BIND`.

- [ ] **Step 1: Write `desktop/test-net.js`,** in the style of `desktop/test.js` (`check(name, ok, detail)`), with two `createNet` instances, the local relay, and `bind: '127.0.0.1'`. Checks: code host and join pair and pass 500 messages each way in order; **`hostCode` opens no listening port** (connect to `port` is refused); `hostLan` and `joinAddr('127.0.0.1:PORT')` pair; a second joiner gets `full`; the next free port is used when the first is taken; `findLan(true)` lists the host with name, side and size, and drops it within 5 s after the host closes; `joinAddr` with `''`, `'a b'`, `'1.2.3.4:99999'` gives `addr` at once and an address where nothing listens gives `none` within 6 s; a WebSocket client that sends an `Origin` header is refused (a web page must not reach the game); closing one side gives the other `closed`; no relay address gives `status()` `why: 'off'` within 5 s, not a hang; `close()` while still connecting leaves nothing open.
- [ ] **Step 2:** `node desktop/test-net.js`: fails, `net.js` missing.
- [ ] **Step 3: Implement `net.js`** with `ws` for the relay client, the network server and the network client. One connection at a time: a new host or join closes the old one. `RELAY_URL` is a constant at the top, empty until the relay is deployed. Network answers carry the username, side and size, never the PC's name. A `ping` every 5 s finds dead sockets.
- [ ] **Step 4: Wire the window.** `preload.js` exposes `__XB_NET` over `ipcRenderer.invoke('xb:net', op, arg)` and one `xb:net-event` channel; `main.js` creates the net, closes it with the window, and calls `win.webContents.setBackgroundThrottling(false)` only while a connection is open, so single player still pauses when minimized.
- [ ] **Step 5:** `node desktop/test-net.js` and `npm test` in `desktop/` pass.
- [ ] **Step 6: Commit** `PC app: network pipe for room codes, LAN and join by address`.

## Part C: the game

New code that only multiplayer uses lives in the three new files. Changes to existing files are small edits at the lines the inventory names. `src/00b_mp.js` goes into `ORDER` right after `00_core.js`, `08b_mpnet.js` after `08_save.js`, `11b_mpui.js` after `11_screens.js`.

### Task 4: Two games that compute alike

**Files:** Create `src/00b_mp.js`, `test/lib/browser.js`, `test/mp_twin.js`. Modify `build.py` (`ORDER`), the 11 files with rule randomness (inventory D1), the sites in D2 rows 1 to 6 and D3 row 1, `src/08_save.js`, the rally sites (A3 rows 2 and 3).

**Interfaces, produces:**
- Randomness for rules: `gr()` (0 to 1), `grr(a,b)`, `gri(a,b)`, `gpick(list)`; state in `G.rs` (int32), set from `Math.random` in `newG`. `rr`, `ri`, `pick` stay on `Math.random` and are cosmetic from now on.
- `human(side): boolean` = `G.mp===1||G.pt===side`. `G.mp`: 0 single player, 1 multiplayer battle, 2 multiplayer battle continued against the AI.
- Rally per side: `G.rally` is the Brood's, `G.h.rally` is VERTX's; `rallyOf(side)`.
- `mpLoad(state, side, opt)`: `opt = {fog, rs, keepView}`; loads a battle (`deserialize`), makes it the local player's (`G.pt`, `G.mode`, `G.mp=1`, `G.spd=1`, `G.tut=-1`, `G.bot=G.aiq=0`), swaps `G.stats.kills`/`lost` when the state came from the other side, resets module state (`mpReset`, code in inventory D4), then sets `G.rs=opt.rs`.
- `mpState(): {state, rs, fog:[packed brood, packed vertx]}`: what a host sends.
- `mpHash(): string`: FNV-1a over the raw bits of every live entity's id, type, side, `x`, `y`, `hp`, `ord`, `st`, then `G.bio`, `dna`, `xp`, `lv`, `h.cr`, `h.tech`, `G.t`, `EID`, `G.rs`. `mpDump(): object`: every G and entity field, unrounded, minus the list "Fields to leave out of the checksum", for tests.
- `mpBot(side, dt, rnd)`: runs `botTick` or `hBot` with `G.pt` set to that side and `Math.random` swapped for `rnd`, then restores both.
- In `test/lib/browser.js`: `launch(): Promise<Browser>` (Edge, through `playwright` or `desktop/node_modules/playwright-core`), `openGame(browser, {viewport, init}): Promise<Page>` (fails the test on any page error), `diff(a, b): string[]` (first 10 differing paths).

- [ ] **Step 1: Baseline.** `npm ci` in `desktop/`. Run the suites listed in `README.md` under "Test" plus `desktop` `npm test`, several at a time, and record pass or fail of each in the scratchpad. Later tasks compare with this list, so a suite that already failed is not blamed on this work.
- [ ] **Step 2: Write `test/mp_twin.js`.** Page A runs `newMatch({side:1,diff:1,size,sync:1,seed})` and hands over `mpState()`; A loads it as VERTX, B (a fresh page that never ran the pre-sim) as the Brood. The pages differ on purpose: window size, zoom, camera, `OPT.hd`, `OPT.crt`, `OPT.shake`, an open pause screen on B, and A autosaves (`serialize()`) at a different time. Every half second of game time both pages run `mpBot(0)` and `mpBot(1)` from the same seeded stream, then step. Every 60 steps compare `mpHash()`; on the first mismatch print `diff(mpDump)` of that step and fail. Arguments: `seed size minutes`; default `11 medium 12`, then in parallel `12 small 25` and `13 big 12`. Also assert that at least 40 units died on each side, so a quiet battle cannot pass.

```js
check('same battle on both PCs', first === null, first && { step: first.step, fields: first.diff });
check('explored map is the own side only', (await B.evaluate(() => XBT.run('function(){return fogView()}'))) === 0);
check('both-human rules', /* on both pages: */ 'human(0)&&human(1)&&!vxaOwnsSpace()&&!hvOwnsSpace()&&!ugVxAI()');
check('single player keeps its sides', /* after XBT.start(1,5,0): */ 'human(0)&&!human(1)');
```

- [ ] **Step 3:** Run it. Expected: fails at load, `mpState` missing.
- [ ] **Step 4: Implement** `00b_mp.js` and the edits. Work through D1 (69 call sites; edit by call, 11 functions mix both kinds), D2 rows 1 to 6 (rows 3, 4 and 5 in one edit), D3 row 1, D4, D5. `mkEnt` must not move the battle's generator when `serEnt` builds its template. A single-player VERTX save from before this change has its rally in `G.rally`: `deserialize` moves it to `G.h.rally`.
- [ ] **Step 5: Run the twin test until it passes.** Each failure names the first differing field; find its writer with the inventory, fix the cause, run again. Do not hide a field from `mpDump` unless no rule reads it.
- [ ] **Step 6:** Rebuild; run the suites from Step 1. Expected: same results as the baseline.
- [ ] **Step 7: Commit** `Battle rules: seeded randomness and no hidden dependence on the local player`.

### Task 5: The order gate

**Files:** Modify `src/00b_mp.js`, the files in inventory A1 and A2, `src/13_test.js` and `src/07b_human.js` (bots), `src/06_fx.js` and `src/02_audio.js` (muting). Create `test/mp_orders.js`.

**Interfaces:**
- Consumes: Task 4.
- Produces:
  - `MP` = `{on:0, sim:0, mute:0, out:[], ...}`. `sim` is 1 while `update()` or an order runs.
  - `gate(name, fn, o)` with `o = {side: 0|1|2, guess?(...args), now?(...args), foe?:1}`, used as `cmdMove=gate('cmdMove',cmdMove,{...})`, and the registry `ORD[name]`. When `MP.on && !MP.sim` the call becomes an order in `MP.out` and returns `guess(...args)`, or `true` without one; otherwise it calls `fn` directly.
  - Order on the wire: `[name, args, sel]`, with entities as `{$e:id}`, fungus nodes as `{$n:index}`, map objects as `{$o:index}`, `sel` as ids.
  - `mpRun(order, side)`: checks and runs one order for `side`.
  - New named actions from A2: `setRally(x,y)` and `setRally(null)`, `setAutoMorph(caste)`, `ordMorph(caste)`, `cmdGatherNear()`, `cmdRepair(b)`, `bldFix(b,units)`, `bldSellList(list)`, `vxRefund(i,unit)`, `ugClearMarks()`, `ugClearRoom()`, `ugSetJob(job)`, `ugMarkCells(cells,un)`, `ugSetSeal(closed)`, `brSwellSel()`, `jeepLoadSel()`.

**Rules:**
- Gate exactly the A1 functions (for VERTX the "core" column) and the new ones above; never an `ACTS` handler, tap handler or `*Act` function.
- Arguments are absolute values (A7 H6). `guess` gives what the A1 column "return value used by" needs, computed without changing anything: list length for counts, the refund sum for `bldSell`, the stance, and false for `cmdAttack`/`cmdGather` when no selected unit could do it (H1).
- `now` shows the marker and plays the click at once for move, attack, gather and build; the same marker and click stay silent when the order runs.
- `mpRun` drops an order whose name is unknown, whose `side` does not match, or whose arguments are not plain numbers, strings up to 24 characters, booleans or known ids; it removes dead and enemy entities from lists and `sel`, drops the order if a single entity argument is dead or (without `foe`) an enemy. It runs with `SEL` replaced by `sel` and `BRCN.t=-1`, and puts `SEL`, `e.sel`, `UI.place/px/py/pok/menu/info/rally/strike` and the camera back afterwards.
- On the other player's PC it runs with `G.aiq=1` and `MP.mute=1`; `marker`, `ping`, `shake` and `sfx` without a position return at once while muted. `warnP` still shows.

- [ ] **Step 1: Write `test/mp_orders.js`.** Two pages as in Task 4, `MP.on=1`. One scenario per `ORD` name: `{side, setup(){...}, act(){...}, changed(){...}}`. `setup` runs on both pages (give resources, spawn what is needed, unlock tech) outside the gate; `act` runs on the issuer only, through the button, key or tap where one exists (`XBT.act`, `tapWorld`), else by calling the function; the test moves `MP.out` to both pages, runs `mpRun`, steps 60, and checks: `changed()` true on both, `mpDump` equal, the issuer got the toast single player gives, the other side got none (except the `warnP` ones: strike, dropship, intel).

```js
check('every gated action has a scenario', missing.length === 0, missing); // names in ORD without one
check('right-click attack sends one order', JSON.stringify(sent) === '["cmdAttack"]', sent);
check('two fast morph taps use two larvae', morphed === 2 && paid === 2 * cost);
check('a dragged tunnel marks every cell', marks === 8);
check('loading two jeeps splits the squad', counts.join() === '4,4');
check('an order for enemy units does nothing', dumpBefore === dumpAfter);
check('broken orders are dropped', ['x', null, ['nope', [], []], ['cmdMove', [NaN, 1, 'move'], []], ['eval', ['1'], []]].every(dropped));
check('single player calls run at once', spDirect && outEmpty);
```

- [ ] **Step 2:** Run it. Expected: fails, `gate` missing.
- [ ] **Step 3: Implement the gate,** then convert A1 and A2 file by file, running the test after each file.
- [ ] **Step 4: Make the bots play through actions** (A4): own memory kept outside `G` and entities, local estimates of biomass and counts inside a tick, the queen's retreat through `cmdMove`, repairs through `cmdRepair`, the clearing zone found by position, `brSetAutoLay` only on change. Single-player bot matches may play slightly differently; `test/balance.js` and `test/hbalance.js` must still end in battles won by both sides.
- [ ] **Step 5:** `mp_orders`, `mp_twin` and the older suites pass as before.
- [ ] **Step 6: Commit** `One gate for every player action`.

### Task 6: Session and lockstep

**Files:** Create `src/08b_mpnet.js`, `test/mp.js`. Modify `src/12_main.js` (`tick`, `runFrame`, `bgPause`, `aiTurn`, `endMatch`), `src/08_save.js` (`saveTo`), `src/07s_space.js` and `src/07i_elite.js` (AI turns, `#dread`), `src/09f_keys.js` (speed keys), `test/lib/browser.js` (`pairGames`).

**Interfaces:**
- Consumes: the pipe from Task 3, `mpState`, `mpLoad`, `mpHash`, `mpRun`, `MP.out`.
- Produces:
  - `MP.st`: `''`, `'open'` (hosting, waiting), `'join'`, `'lobby'`, `'scan'`, `'play'`, `'lost'`, `'end'`; `MP.host`, `MP.side`, `MP.peer = {name, side}`, `MP.err = {why, reset}`, `MP.wait` (seconds without the other game), `MP.log = [{side, s, t}]`.
  - `mpHost(via: 'code'|'lan', side, size)`, `mpJoinCode(code)`, `mpJoinAddr(addr)`, `mpStart()`, `mpFrame(dt)`, `mpSay(text)`, `mpSurrender()`, `mpKeepAI()`, `mpLeave()`.
  - In `test/lib/browser.js`: `pairGames(browser, {delay, jitter, a, b}): {A, B, cut(), heal()}`: two pages with a test `__XB_NET` that passes messages through Node in order.
- Messages (JSON, key `k`): `hi {v,n}`, `no {why}`, `set {side,size}`, `pg`/`po {t}`, `go {d}`, `pr {f}` (head-start progress), `st {e,i,n,s}` (battle in 60,000-character pieces), `rd {e}`, `run {e}`, `t {e,n,o,c}` (turn: epoch, number, orders, `[turn,hash]`), `c {s}`, `sur`, `bye`.

**Rules:**
- Host START: `go` with the order delay `d = clamp(ceil((rtt/2+50)/100)+1, 2, 6)` turns from the lobby's pings (2 on a normal connection); `newMatch({side:1,diff:1,size,seed})` with `G.mp=1`; at VERTX's arrival `mpState()` goes out; both `mpLoad` it; `rd`, `run`, turn 0.
- `mpFrame` runs the steps in place of the old loop, under every screen, at most 10 a frame. Turn `n` needs the other side's `t` for `n`; turns below `d` are empty. The host's orders run first. A step that throws counts as out of sync.
- The host compares checksums. On a mismatch: new epoch, `st` to the guest, both reload, turn 0 again; messages of an older epoch are ignored. The fourth mismatch ends the battle with `GAMES WENT OUT OF SYNC`.
- `G.over` stops turns; the last seconds run locally. `sur`, or `bye` during a battle, is a win for the side that stays.
- Nothing heard for 20 s: `MP.st='lost'`. If the other app is gone for certain (relay or socket says so, no `bye`), go there at once: no reconnection exists, so waiting would be pointless.
- `mpKeepAI`: `G.mp=2`, `MP.on=0`; pause and speed work again, saving stays off.
- `saveTo` returns false whenever `G.mp`. `bgPause`, the 1.2 s gap rule, `G.tp`, `G.spd` and the tutorial do nothing while `G.mp===1`.
- Starting or leaving a session clears `MP`, its queues and the page's listeners, so a second battle starts clean.

- [ ] **Step 1: Write `test/mp.js`,** one scenario per argument, so they run side by side. Each PC's bot runs after the frame's steps as a player would (`MP.bot`), its calls become orders, and battles run as fast as the pages allow.

| Scenario | Checks |
|---|---|
| `battle 11 vertx`, `battle 12 brood` (who hosts) | reaches the end; no resync; every checksum equal; opposite results on the two PCs and the same winner; both sides gave over 100 orders |
| `again` | after a battle, the same two pages play a second one with sides swapped, then one page starts a single-player battle, which saves as usual |
| `lag` | 300 ms delay, 100 ms jitter, one page's CPU slowed 4x (CDP): 3 minutes without resync |
| `resync` | one unit's hp changed on the guest: one resync, then equal checksums; three more: battle ends with the message |
| `leave` | surrender, leaving and a cut line: the right winner, `lost` after 20 s of silence, keep playing lets the AI act for the other side within 60 s of game time, quit returns to the title |
| `saves` | with an autosave and slots present, host a battle to the end: every save except `xbO` is byte for byte the same, CONTINUE still opens the old battle |
| `junk` | broken JSON, unknown kinds, old epochs, 10,000 orders in one turn, a `t` for the wrong side, a different version: no error on the page, the battle goes on or the join is refused with `version` |

- [ ] **Step 2:** Run `node test/mp.js battle 11 vertx`. Expected: fails, `mpHost` missing.
- [ ] **Step 3: Implement** `08b_mpnet.js` and the edits (A6 lists every place to block).
- [ ] **Step 4:** All scenarios pass, in parallel. `mp_twin`, `mp_orders` and the older suites pass as before.
- [ ] **Step 5: Commit** `Multiplayer: session, lockstep and resync`.

### Task 7: Screens and usernames

**Files:** Create `src/11b_mpui.js`, `test/mp_ui.js`. Modify `src/11_screens.js` (title button, `drawTitleScreens`, `scrPause`, `endScreen`, `menuAct`), `src/09_ui.js` (`onKey`, HUD buttons), `src/09b_pad.js`, `src/08_save.js` (`OPT.name:''`), `src/12_main.js` (`drawLoad` split so the guest can draw SCANNING from `pr`).

**Interfaces:**
- Consumes: Task 6.
- Produces: `TF` text field: `tfOpen({id, max, ok: /re/, up:1, done(text), cancel()})`, `tfClose()`, `TF.on`; a hidden DOM `<input>` made on first use, its text and cursor drawn with the game font, paste included; while `TF.on`, `onKey` and pad buttons do nothing. `cleanName(s): string | null`.

**Screens** (design 5.1 and 5.6): `SCR='mp'` MULTIPLAYER, `'mpname'`, `'mpaddr'`, `'mplobby'`, plus the lines on the battle screen. Copy to use exactly:

```
MULTIPLAYER | YOUR NAME | CHANGE | HOST WITH CODE / PRIVATE - YOUR IP STAYS HIDDEN
HOST ON NETWORK / SAME WI-FI, OR A FRIEND TYPES YOUR ADDRESS | JOIN BY ADDRESS / SHOWS IP ADDRESSES
ROOM CODE | COPY | WAITING FOR A PLAYER... | START | SURRENDER | WAITING FOR <NAME>
ONLINE CODES CLOSED FOR TODAY - BACK AT 7:00 PM        (local time of `reset`)
ONLINE CODES ARE FULL RIGHT NOW - TRY AGAIN IN A FEW MINUTES
ONLINE CODES ARE UNAVAILABLE RIGHT NOW - USE HOST ON NETWORK
ROOM NOT FOUND - CHECK THE CODE | THAT GAME IS FULL | COULD NOT REACH THAT ADDRESS
BOTH PLAYERS NEED THE SAME VERSION - UPDATE AND TRY AGAIN
CONNECTION LOST - WAITING 12 | KEEP PLAYING VS AI | QUIT | GAMES WENT OUT OF SYNC
<NAME> JOINED | <NAME> LEFT | <NAME> LOST CONNECTION | <NAME> SURRENDERED | VICTORY OVER <NAME> | VS <NAME>
```

- [ ] **Step 1: Write `test/mp_ui.js`** (two paired pages, real clicks and keys through `XBT.btns()` positions). Checks: without `__XB_NET` the title has no MULTIPLAYER button and its other buttons sit where they did; with it, nothing on the pipe is called before the MULTIPLAYER screen opens; first visit asks for a name, pre-filled `DRONE-` and 4 digits; names `AB`, 13 letters, `   `, and `<b>` are refused and `Alien Fan_1` becomes `ALIEN FAN_1`, still there after a reload; a peer name with other characters or 500 letters is shown cleaned; code ` k7q-m2p ` typed or pasted joins; each `status` and join error shows its line and greys only the code buttons; `reset` shows as local time; host picks the Brood, guest gets VERTX; START only for the host and only with a guest; both see SCANNING with progress; in battle no pause or speed button, keys Space, P, 1, 2, 3 do not pause or speed up, ESC opens a menu with RESUME, OPTIONS, HOW TO PLAY, KEYBINDS, SURRENDER and no save buttons, and the battle runs on behind it; WAITING line after 1 s of silence; the end screen names the opponent and has no RETRY; leaving a lobby returns the other player to the MULTIPLAYER screen with `<NAME> LEFT`. Run at 1280x800, 960x540 and 480x360 (the PC window's smallest size): no button off screen. Save a screenshot of each screen and look at every one.
- [ ] **Step 2:** Run it. Expected: fails, no MULTIPLAYER button.
- [ ] **Step 3: Implement,** in the style of `11_screens.js` (`mbtn`, `panel`, `txt`).
- [ ] **Step 4:** `mp_ui`, `mp`, and the older suites `flow`, `input`, `controls`, `keybinds` pass.
- [ ] **Step 5: Commit** `Multiplayer: screens, room codes and usernames`.

### Task 8: Chat

**Files:** Modify `src/11b_mpui.js`, `src/08b_mpnet.js`, `src/09_ui.js`; test in `test/mp_ui.js` (`chat` argument).

**Interfaces:** Consumes `TF`, `mpSay`, `MP.log`. Produces `chatDraw()`, `chatOpen()`, `MP.muteChat`.

- [ ] **Step 1: Write the checks:** lines pass both ways in the lobby, in battle and on the end screen, with the sender's name in their side's colour; Enter opens the line, sends and closes; Esc drops the text without opening the menu; an empty line sends nothing; typing `wasd123 p` moves no camera, pauses nothing and sends no order; with a building being placed Enter places it; 81 characters stop at 80; a character outside the font is dropped; a second line within a second waits and is not lost; a new line plays a soft sound; lines fade after 10 s; opening shows the last 20; MUTE CHAT hides the other player's lines only, until the match ends; checksums stay equal while chatting; the chat line closes when the battle ends or the line drops; a peer that sends 1,000 lines at once shows one a second at most.
- [ ] **Step 2:** Run. Expected: fails.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** `mp_ui` passes, both arguments.
- [ ] **Step 5: Commit** `Multiplayer: chat`.

## Part D: the real app

### Task 9: Two PC apps play a full battle

**Files:** Create `desktop/test-mp.js`. Modify `desktop/package.json` (`test:mp`), `README.md` (layout table, Test section, a short Multiplayer section), `src/09c_ux.js` only if a release is asked for.

- [ ] **Step 1: Write `desktop/test-mp.js`:** two Electron instances from source, each with its own throwaway `XB_USER_DATA` and `LOCALAPPDATA`, `XB_NET_BIND=127.0.0.1`. Run `code` (through `startLocalRelay`) and `lan` (join by `127.0.0.1` address) side by side: host and join by clicking the screens, both bots play to the end, opposite results, equal checksums, a chat line each way, the save folders hold only `xbO`. Then with a third battle: minimize one window for 30 s (the battle keeps running for both), close one window (the other says `<NAME> LEFT` and wins), and after leaving multiplayer a single-player battle still pauses when minimized.
- [ ] **Step 2:** Run it, fix what it finds, run it again until it passes.
- [ ] **Step 3: Whole regression:** relay `npm test`; `test-net`; `test-mp`; `desktop` `npm test`; `mp_twin`, `mp_orders`, all `mp` and `mp_ui` scenarios; every suite of the Task 4 baseline; `test/scriptable_harness.js` for the iPhone build. In parallel where they share nothing.
- [ ] **Step 4:** Check the built installer contents: copy `desktop/`, `xenobrood.html` and `icons/xenobrood.ico` to a short scratchpad path, `npm run dist`, and confirm the unpacked app has `net.js` and `ws`, then `npm run test:dist`. Do not run the installer.
- [ ] **Step 5: Update `README.md`; commit** `Two PC apps play a full battle over the network`.

### Task 10: Going live (with MonsterTrident)

- [ ] **Step 1:** MonsterTrident runs `npx wrangler login` and `npx wrangler deploy` in `relay/` (`relay/README.md`).
- [ ] **Step 2:** Put the printed address in `RELAY_URL` in `desktop/net.js`; run the `code` battle of `desktop/test-mp.js` against it; commit.
- [ ] **Step 3:** Report: what was played, how long, requests used on the meter. Then ask whether to open the pull request. Not checked by any test here, so say so: two different homes, two different PCs, and the Windows Firewall prompt on HOST ON NETWORK.
