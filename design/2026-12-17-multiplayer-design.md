# XENOBROOD online multiplayer, version 1: design

Date: 2026-12-17. Branch: `claude/multiplayer` (made from `claude/windows-desktop-app`, the PC app branch of
PR #7, which is not merged yet).

Words marked **(owner)** are MonsterTrident's decisions. Words marked **(call)** are calls made while designing,
open to correction. Everything else describes the game as it is today.

## 1. What and why

MonsterTrident wants two people to play XENOBROOD against each other over the internet: one plays VERTX, the
other the Brood **(owner)**. Today the game is single player only: the other side is an AI that plays by the same
rules, costs and actions as the player (difficulty changes only how well the AI plays, `src/03_data.js`). Players
should find each other as easily as in Minecraft or Project Zomboid **(owner)**, it should cost nothing **(owner)**,
and players' IP addresses should stay hidden from each other **(owner)**. Each player picks a username, and the two
can chat **(owner)**.

MonsterTrident approved this design on 2026-12-18 and asked to add usernames and chat (section 5.6).

## 2. Goals, non-goals, anti-goals

Goals:
- One real-time 1v1 battle, VERTX vs Brood, played to the end by two people on two PCs.
- In the **Windows PC app only** **(owner)**. The browser, Home Screen web app and iPhone (Scriptable) builds show
  no multiplayer and behave exactly as before.
- Two ways to host, each its own button **(owner)**:
  1. **HOST WITH CODE** (main way) **(owner)**: the host gets a short code, the friend types it. All traffic goes
     through MonsterTrident's own free relay on Cloudflare, so neither player sees the other's IP **(owner)**. No
     firewall prompt, nothing opened on the router.
  2. **HOST ON NETWORK** **(owner)**: the game shows up in the list of a friend on the same Wi-Fi/network, and a
     friend elsewhere can type the host's address, Minecraft style (works over a VPN such as ZeroTier or Radmin, or
     with a port the host forwarded by hand). Typing an address reveals IPs by nature, as in Minecraft; the screen
     says so. One Windows Firewall prompt the first time.
- The game never opens router ports by itself (no UPnP) **(owner)**: room codes already reach everyone.
- Room codes close themselves before Cloudflare's free daily limit runs out, say so on screen, and open again when
  the limit resets **(owner)** (section 6.3).
- Fair start: the Brood still gets its 6-minute head start, played by the Brood AI, as if the Brood player had
  played it **(owner)**.
- **Usernames** **(owner)**: each player makes a username that the other player sees (section 5.6).
- **Chat** **(owner)**: the two players can type to each other before, during and after the battle (section 5.6).

Non-goals for version 1:
- The turn-based campaign in multiplayer. Campaign perks, carried units and world kinds do not apply: a multiplayer
  battle is a plain standalone battle, like the ones the test hooks start (`newMatch` with no campaign options).
- More than 2 players, spectators, matchmaking with strangers, rematch button, saving or resuming a multiplayer
  battle **(owner: not possible)**, reconnecting a dropped player into the same battle.
- Accounts: no passwords, logins, reserved names, friends lists or player profiles on a server **(call)**.
- Steam or Epic integration.

Anti-goals (a failure even if multiplayer works):
- Single player changes in any way a player could notice, or its saves get touched. A multiplayer battle must
  never overwrite the autosave (`xbA`) or any slot.
- The iPhone or browser build makes any network request.
- Players' IP addresses are exposed to each other in room-code games, or a code host gets a firewall prompt or an
  opened router port.
- Anything costs money at a friends-and-family scale.
- A match in progress gets cut off because the relay ran out of its free daily allowance.

## 3. Constraints

- The game is one self-contained, ASCII-only HTML file built from `src/*.js` by `build.py`; the same file is the
  iPhone script and the web app. Multiplayer code inside it must stay dormant unless the PC app provides the
  network pipe (section 6.1).
- The battle runs at a fixed 60 steps per second (`update(STEP)`, `src/12_main.js`), with up to 10 steps per frame.
- The PC app is Electron 45 (`desktop/`). Its window runs the game sandboxed with context isolation; `preload.js`
  hands things to the page through `contextBridge`; `main.js` has full Node.
- Cloudflare free plan (checked 2026-12-17): Workers with Durable Objects (SQLite-backed) are free; 100,000
  Durable Object requests a day (incoming WebSocket messages count 20 to 1) and 13,000 GB-s a day of run time
  (about 28 hours of one object). A 30-minute match costs about 1,800 requests and 230 GB-s, so the free plan
  covers roughly 50 matches a day. Past a limit, every operation of that kind fails with an error, matches already
  running included, until the limits reset at 00:00 UTC (checked 2026-12-18); the free plan never charges. The paid
  plan is $5 a month.
- This PC: build with `py -3 build.py`, then `git checkout -- docs/icon-180.png docs/icon-192.png docs/icon-512.png`.
  Browser tests use `playwright-core` with `channel: 'msedge'` (Chromium for the `test/` suites is not installed).
  Any test of the PC app uses throwaway `XB_USER_DATA` and `LOCALAPPDATA` folders. Tests must not trigger a
  Windows Firewall prompt (bind test servers to `127.0.0.1`). Never run an installer.

## 4. Approaches considered

### 4.1 Keeping two games in step

- **A. Both games run the same battle and send each other only the orders players give (lockstep).** Chosen
  **(call)**. Each PC simulates the whole battle; an order is carried out on both PCs at the same future step.
  Tiny traffic (a few KB a second), every unit, sound, explosion and message works as in single player on both
  screens, and each player sees their own side's fog, HUD and alerts for free. Needs the battle to compute exactly
  alike on both PCs. That is realistic because both run the same PC app (same JavaScript engine), and the one known
  source of difference, unseeded `Math.random` (`rr`, `ri`, `pick` and about 170 direct calls), is fixable: the
  code already has a seeded generator (`mulberry32`, `src/00_core.js`).
- **B. The host's game runs the battle and streams it to the guest.** Rejected. The guest would need a copy of
  every unit field, projectile, terrain change, fog cell, particle, sound and message, each seen from the guest's
  side. The code calls effects and messages directly from the rules everywhere and was not built for this.

Both need the same big piece of work: every player action becomes an order (section 5.4).

### 4.2 Finding each other

- **Room codes through a relay on Cloudflare** **(owner)**: hides IPs, works on any network (it is ordinary
  encrypted web traffic on port 443), no dependence on volunteer servers. Needs MonsterTrident's free Cloudflare
  account (made) and a one-time deploy.
- Room codes with direct connections (WebRTC through PeerJS's free server): rejected because it reveals IPs and
  some network pairs cannot connect without a relay anyway.
- LAN list and join by address (Minecraft style) **(owner)**: kept as the backup that depends on no outside service,
  behind its own HOST ON NETWORK button so code hosts never open a server **(owner)**.
- Opening the router automatically (UPnP) to show an internet address: dropped **(owner)**. It would expose the
  host's IP and an unencrypted port, room codes already cross the internet, and it could not be tested here.
- Steam invites: needs the game on Steam ($100 and a store page). Later, if ever.

## 5. How a multiplayer battle works

### 5.1 What the players see

From the title screen (PC app only), a new **MULTIPLAYER** button opens:

```
            MULTIPLAYER
  YOUR NAME  MONSTERTRIDENT  [CHANGE]

  HOST:  PLAY AS  [VERTX] [THE BROOD]      MAP  [SMALL] [MEDIUM] [BIG]
         [ HOST WITH CODE ]    PRIVATE - YOUR IP STAYS HIDDEN
         [ HOST ON NETWORK ]   SAME WI-FI, OR A FRIEND TYPES YOUR ADDRESS

  JOIN:  ROOM CODE  [ ___-___ ]  [ JOIN ]
         GAMES ON YOUR NETWORK
           MONSTERTRIDENT   VERTX, MEDIUM   [JOIN]
         [ JOIN BY ADDRESS ]   (SHOWS IP ADDRESSES)

  after HOST WITH CODE:   ROOM CODE  K7Q-M2P  [COPY]
                          WAITING FOR A PLAYER...
  once a player joins:    MONSTERTRIDENT (VERTX)  VS  ALIENFAN (THE BROOD)
                          ALIENFAN: READY WHEN YOU ARE
                          [ CHAT... ]                    [ START ]
  after HOST ON NETWORK:  YOUR ADDRESS  192.168.1.20:47777
                          WAITING FOR A PLAYER...
  when codes are closed:  ONLINE CODES CLOSED FOR TODAY - BACK AT 7:00 PM
                          (both code buttons greyed out; the network buttons still work)
```

- The host picks their side; the guest gets the other one. Map size default MEDIUM **(call)**.
- HOST ON NETWORK shows the PC's local addresses (a VPN adapter's too, such as ZeroTier's), never the internet
  address **(call)**.
- When the guest connects, both screens say who plays what, and the host presses **START** **(call)**.
- Both see the SCANNING screen while the host's game plays the Brood's head start (section 5.2), then the battle
  begins on both screens with the usual arrival banners.
- During the battle: no tactical pause and no speed button (both hidden); the battle keeps running while a menu is
  open or the window is minimized or in the background (nothing pauses a match). The menu offers **SURRENDER** instead of save/quit
  **(call)**. If the other game falls behind, a **WAITING FOR OPPONENT** line appears after about a second.
- Orders feel instant: the move marker and sound play at once; the units start about 0.2 s later (the order delay).
- End: each player gets the normal VICTORY or DEFEAT screen, then returns to the title. Nothing is saved.
- If the connection drops: **CONNECTION LOST - WAITING** for 20 seconds, then a choice: **KEEP PLAYING VS AI**
  (the AI takes over the other side, NORMAL difficulty, now single player) or **QUIT** **(call)**. A player who
  surrenders or quits counts as a loss; the other player sees VICTORY.
- Errors are plain lines: room not found, room full, different game versions ("BOTH PLAYERS NEED THE SAME
  VERSION - UPDATE AND TRY AGAIN"), room codes closed or full for now (section 6.3), relay unreachable ("ONLINE
  CODES ARE UNAVAILABLE RIGHT NOW - USE HOST ON NETWORK").

### 5.2 Starting a battle

1. The host's game starts a standalone battle on a random seed with the chosen size: `newMatch` as a VERTX-side
   battle, so the existing pre-sim (`preRun`) plays the Brood's 6 minutes with the hive AI behind the SCANNING
   screen. The hive AI plays at NORMAL **(call)**.
2. When VERTX arrives (the moment single player hands control to the VERTX player), the host serializes the battle
   with the existing save format (`serObj`, `src/08_save.js`) plus the seeded random generator's state, and sends
   it to the guest in chunks.
3. Both games load that same battle (the host reloads its own copy too, so both start from identical state), set
   their own side, turn the AI off for both sides, and start step 0 together.

### 5.3 Lockstep

- Steps stay at 60 a second. A **turn** is 6 steps (0.1 s) **(call)**. Each game sends one message per turn
  holding its orders for that turn (often none), stamped with the step they run on: 2 turns after they are given
  (about 0.2 s) **(call)**; the builder may make the delay adapt to the measured round trip.
- A game may run turn N only when it has the other game's message for turn N. If not, it waits (the battle
  freezes on that screen) and shows WAITING FOR OPPONENT after about 1 s.
- Orders of the same step run in a fixed order (host's first, then guest's, each in the order given).
- Every second (60 steps) each game sends a **checksum** of the battle: every live unit's id, type, position, hp
  and order, both sides' resources and tech, the queen level, and the random generator's state. On a mismatch the
  host sends its battle again (section 5.2 step 2-3, mid-battle) and both reload it. After 3 resyncs in one battle,
  the battle ends with "GAMES WENT OUT OF SYNC" **(call)**.

### 5.4 Orders: one gate for every player action

Today about 60 buttons, the world tap and drag handlers (`tapWorld`, `rightClick`, `boxSelect`, `doAct1` in
`src/09_ui.js`, `hTap`/`hAct` in `src/07b_human.js`, the `ACTS` table in many files) change the battle the moment
they run, partly through named functions (`cmdMove`, `cmdAttack`, `startBuild`, `layEgg`, `scream`, `frenzy`,
`morphLarva`, `buyMut`, `brMorph`, `hLaunch` ...) and partly inline (for example the `gather` case sets `e.st`
directly, `rally` sets `G.rally`, the long press on `morph` sets `G.autoM`).

- Every change to the battle that comes from a player goes through **one gate**. Inline changes are first moved
  into named functions. In single player the gate calls the function at once, exactly as today.
- In multiplayer the gate does not call it: it records an **order** (the action's name, its arguments with units
  as ids, and the issuing player's selection as ids, plus any UI state the action reads such as the placement
  spot) and sends it. When its step comes, both games run the action **for the side that gave it**, with the
  order's selection and those UI fields swapped in for the call and restored after. Where an action reads `G.pt`
  to mean "the acting side" (for example `cmdHelpBuild` picks engineers or drones by it), it is changed to take
  the acting side instead; `G.pt` itself always stays the local player's side.
- Messages follow single player **(call)**: the player who gave the order gets the feedback a player gets today
  (toasts, sounds, markers, camera moves); the opponent's game gets the warnings it would show if the AI had done
  the same thing (for example "ORBITAL STRIKE INCOMING - SCATTER!", "VERTX DROPSHIP INBOUND", "INTEL: ..."), the
  way the code already treats AI actions today (`G.aiq` mutes the acting side's toasts while `warnP` still reaches
  the target).
- Purely local things are not orders: selecting, camera, zoom, opening menus and panels, choosing a building to
  place, tooltips.
- Incoming orders are checked before they run (known action, right side, ids that exist); bad ones are dropped.

### 5.5 What has to change for both games to compute alike

- **Random numbers.** All gameplay randomness inside the battle step uses one seeded generator whose state is part
  of the battle. Effects, particles, sounds and screen shake keep using `Math.random`, so things only one screen
  shows cannot shift the gameplay numbers. The split is checked by tests (section 7).
- **"The player" versus "the human sides".** About 100 places in the battle rules read `G.pt` ("the side the
  player commands"). Many only decide which message to show; those stay. Those that change the battle (for example
  the rally point only for a Brood player, `dryCheck`, `vxLost`/`broodLost` rewards, which AI owns orbit through
  `hvOwnsSpace`/`vxaOwnsSpace`, `cmdHelpBuild`) must instead ask "is this side played by a human?", which is true
  for both sides in multiplayer and gives today's answer in single player.
- **Local-only state must not reach the rules**: the selection, the camera, options, the frame clock `NOW`, real
  time, the tutorial, the speed setting, the pause state. Anything inside the battle step that reads them is
  changed or kept out of multiplayer.
- **No AI** plays either side during a multiplayer battle (the AI only played the head start).
- Single player keeps its behaviour. Using the seeded generator in single player too is allowed, since it only
  changes which random numbers come out.

### 5.6 Usernames and chat **(owner)**

Usernames:
- A username is a name the player picks, saved on their PC with the game's options. There are no accounts or
  passwords, and names are not reserved: two players may pick the same one **(call)**. Accounts would need a login
  server that stores people's passwords and data, which a friends-with-a-code game does not need.
- The first time the MULTIPLAYER screen opens it asks for one, filled in with a random name such as `DRONE-4821`
  that the player can keep or replace **(call)**. CHANGE on the MULTIPLAYER screen edits it later.
- 3 to 16 characters: letters, digits, spaces, `-` and `_` **(call)**, shown in capitals (the game's 3x5 font has
  only capitals). Each game also checks the other player's name against these rules before showing it.
- Shown in the lobby (who joined, who plays what), in the LAN list instead of an address, at the top of the battle
  screen (`VS ALIENFAN`), on every chat line, and in the multiplayer messages: "ALIENFAN JOINED", "ALIENFAN LEFT",
  "ALIENFAN LOST CONNECTION", "ALIENFAN SURRENDERED", and on the VICTORY or DEFEAT screen ("VICTORY OVER ALIENFAN").
- No word filter **(call)**: players only meet people they gave a code or address to.

Chat:
- Works whenever both players are connected: in the lobby, during the battle, and on the VICTORY/DEFEAT screen until
  one of them leaves **(call)**.
- In battle, **Enter** opens the chat line, as in most real-time strategy games; while a building is being placed,
  Enter still places it, as today. A small CHAT button on the battle screen does the same for the mouse. Enter sends,
  Esc cancels. While the line is open, game keys do nothing; the battle keeps running **(call)**. The key is not
  added to the key settings screen, which single player shares.
- A line holds up to 80 characters the game's font can show (letters show in capitals); other characters are
  dropped. At most one line a second **(call)**.
- New lines appear at the left above the HUD for about 10 seconds, the sender's name in their side's colour, with a
  soft sound; opening the chat line shows the last 20 lines **(call)**.
- **MUTE CHAT** in the pause menu hides the other player's lines for the rest of the match **(call)**.
- Chat is not an order: it never touches the battle or the checksums, and it travels as its own message. Nothing
  keeps chat: not the game, not the relay.

## 6. Connections

### 6.1 The network pipe

The game sees one small object, provided only by the PC app's `preload.js`: `window.__XB_NET` with ways to host,
join by code, join by address, list LAN games, send a message, get messages, and learn when the connection ends.
If it is missing (browser, web app, iPhone, single player tests), the MULTIPLAYER button never appears and none of
the multiplayer code runs. All network code lives in `desktop/` and the relay; the shared HTML contains no network
calls.

Messages between the two games are the same for every route: a hello with the game version and username, match
setup, the battle in chunks, turns with orders, checksums, chat lines, surrender, goodbye.

### 6.2 Room codes: the Cloudflare relay

- A small Cloudflare Worker with one Durable Object per room (new folder `relay/`). The host connects by WebSocket
  (`wss://...workers.dev/...`) and asks for a room; the relay makes a 6-character code from letters and digits that
  cannot be confused (no 0/O, 1/I/L), shown as `K7Q-M2P` **(call)**. The guest connects with the code; the relay
  pairs exactly two connections and forwards every message from one to the other. A third connection gets ROOM
  FULL. A room ends when either side leaves or after 2 hours **(call)**.
- The relay never sees game logic; it only forwards. It keeps no logs of IPs beyond what Cloudflare itself keeps.
- The relay's address is built into the PC app; an environment variable overrides it for tests.
- The forwarding logic is one module used by both the Worker and a small Node copy that tests run locally.
- A room waiting for its guest sleeps (Cloudflare's hibernating WebSockets) and costs almost nothing; an unjoined
  room closes after 30 minutes **(call)**.

### 6.3 Room codes close before the free daily limit runs out **(owner)**

Past a free daily limit, Cloudflare stops the relay outright, matches in progress included, until 00:00 UTC
(section 3). So the relay keeps its own count and closes room codes first.

- One more Durable Object, the **meter**, holds today's count (by UTC date) of the relay's Durable Object requests
  and run time, across all rooms. The count is the relay's own estimate, from Cloudflare's billing rules: incoming
  WebSocket messages / 20, plus connections, plus the meter's own calls; run time is the seconds a match runs x
  128 MB (an idle object costs nothing). Cloudflare's dashboard stays the true number.
- **A started match always gets to finish.** When the guest joins, before the match starts, the room asks the meter
  to **reserve** what a room costs at its 2-hour maximum (about 8,000 requests and 900 GB-s). The meter agrees only
  if used + reserved + this reservation stays under **90%** of both daily limits **(call)**. When the room ends it
  reports what it really used, and the rest of its reservation is released. A room that vanishes without reporting
  counts as a full 2-hour match (the safe side). The guard never stops a running match.
- A room passes on at most 22 messages a second, plus 1,500 for handing over the battle; a match sends about 21. A
  room that gets more closes, so no one player can use up the day.
- The relay asks the meter for the screen's answer at most once a minute, so open MULTIPLAYER screens cost little.
- On the free plan this allows about 10 matches at the same time and, at about 30 minutes each, about 45 a day.
- The MULTIPLAYER screen asks the relay for its state when it opens and before each code host or join. Two closed
  states, both with the code buttons greyed out and the network buttons still working:
  - **Closed for today** (today's real use, not counting reservations, is past 90%):
    "ONLINE CODES CLOSED FOR TODAY - BACK AT 7:00 PM", the time being 00:00 UTC in the PC's own time zone.
  - **Full right now** (only the reservations of running matches fill it): "ONLINE CODES ARE FULL RIGHT NOW - TRY
    AGAIN IN A FEW MINUTES".
  If it closes between the check and the guest joining, both players get that message and the room closes.
- The codes open again by themselves when the count resets at 00:00 UTC; no one has to do anything.
- If Cloudflare stops the relay anyway (the estimate was off, or Cloudflare changed its limits), a running match
  goes through the normal CONNECTION LOST flow (keep playing vs AI or quit), and the screen shows "ONLINE CODES ARE
  UNAVAILABLE RIGHT NOW".
- The two limits and the 90% are settings in the relay's config file (`relay/wrangler.toml`), so moving to the $5
  plan later means raising the numbers and deploying again.
- Plain Worker requests (about 5 a match: connecting, status checks) have their own 100,000 a day and are not
  counted.

### 6.4 Same network and join by address

- Only **HOST ON NETWORK** starts a WebSocket server, in the PC app's `main.js`, on TCP port 47777 (next free port if
  taken) **(call)**. HOST WITH CODE opens no port and makes no server **(owner)**.
- LAN list: a joining game sends a broadcast question on the local network (UDP port 47777); network hosts answer
  with their username, local address, side and map size (never the PC's name, which can contain a real name)
  **(call)**; the list shows the username, not the address. Asking
  rather than listening means the joining PC gets no firewall prompt. The host's PC gets one Windows Firewall
  prompt the first time it hosts on the network.
- Join by address: the friend types `address:port`; the screen warns that this way shows IP addresses.
- No automatic router opening (UPnP) and no internet address on screen **(owner)**. A friend outside the network
  connects through a VPN (ZeroTier, Radmin) or a port the host forwarded by hand.
- LAN and address traffic is plain (not encrypted) game orders **(call)**.

### 6.5 Same version

The PC app computes a fingerprint of its game file; the two games compare fingerprints in their first message and
refuse to play if they differ.

### 6.6 What goes online

Before this change the game page made no network requests (only the PC app's updater talks to GitHub). With it,
the PC app talks to the Cloudflare relay only when the MULTIPLAYER screen is open (its state check) and when a
player hosts or joins by code, and to the local network or the typed address only for HOST ON NETWORK and the
network joins. Nothing else, and never from the browser or iPhone builds. The username and chat lines go only to
the other player (and, for code games, through the relay, which forwards them without keeping them).

## 7. Testing ("done")

- **Battle over the network in browser pages:** two Edge pages (playwright-core, `channel: 'msedge'`) load
  `xenobrood.html`; the test provides `__XB_NET` and passes messages between them, with added delay and jitter.
  Each side is played by the game's own autoplay test bots (`botTick` for the Brood and `hBot` for VERTX in
  `src/13_test.js` and `src/07b_human.js`), which use the player's actions; each bot runs only on its own player's
  game, so its actions travel as orders. The battle must reach the end with matching checksums every second and
  both games agreeing who won. Several seeds, the host on each side. Tests may run faster than real time.
- **Determinism soak:** the same battle with both sides played by the AI inside both games, compared step by step,
  to find gameplay randomness or local state that leaks into the rules.
- **Order coverage:** a list of every gated action; tests fail if one was never run as an order.
- **Usernames and chat:** each page shows the other's name where section 5.6 says; bad names from the other side are
  cleaned; chat lines arrive both ways in the lobby, the battle and the end screen; typing a line fires no game key
  and no order; chat leaves the checksums unchanged; the one-line-a-second limit, the 80 characters and MUTE CHAT
  work; Enter still places a building while placing.
- **Single player unchanged:** the existing `test/` suites (run with Edge on this PC) and `desktop/test.js`
  (`npm test` in `desktop/`) pass; a check that no multiplayer button shows without `__XB_NET`.
- **PC app:** two Electron instances of the PC app (throwaway `XB_USER_DATA`, `LOCALAPPDATA`), connected (a) by
  HOST ON NETWORK / join by address on `127.0.0.1` and (b) by room code through the local copy of the relay, play a
  full battle with the bots. Their save folders stay untouched. HOST WITH CODE opens no listening port.
- **Daily limit:** the local relay copy with tiny limits and a fake clock: a match is refused once reservations
  would pass 90%, with the "full right now" message; real use past 90% gives "closed for today" with the right
  local time; a running match is never cut off; codes open again after the UTC day turns; settled use replaces the
  reservation; network hosting still works while codes are closed.
- **Live relay:** after MonsterTrident deploys the relay, one bot battle between two PC app instances through the
  real Cloudflare relay.
- A pull request is opened only when MonsterTrident says so.

## 8. Deploying the relay (MonsterTrident's part)

After the relay passes its local tests: in a terminal in `relay/`, `npx wrangler login` (a browser page asks to
allow access to the Cloudflare account) and `npx wrangler deploy`, which prints the relay's address. If Cloudflare
asks for a `workers.dev` subdomain the first time, pick any name. That address goes into the PC app, and a new PC
app release ships it. The relay stays on the free plan; the daily-limit guard (section 6.3) needs no setup.

## 9. Left to the builder

- The exact order message format, chunk size for the battle transfer, checksum function.
- How the gate is written (wrapping functions, a table of order kinds) and how each action's UI-state inputs are
  captured.
- Whether the order delay adapts to the round trip.
- Lobby screen and chat box layout details, within the game's existing UI style (buttons, panels, the 3x5 font),
  and how text is typed into the game (room code, address, username, chat).
- How the meter's count is stored and how a match that crosses 00:00 UTC is settled (either day is fine; the 10%
  margin covers it).
- How the WebSocket server in `main.js` is made (the `ws` package is acceptable as a PC app dependency).
