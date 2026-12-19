# XENOBROOD

Made by MonsterTrident.

**Human or monster?** XENOBROOD is a retro pixel-art real-time strategy game about a war for a whole star system, and you pick the side.

- Play **VERTX**, the megacorp commander sent with a fleet of motherships to burn the hive out before the board fires him.
- Or play **the Brood**, an alien queen whose seedstones fall on the worlds of the system.

There are no waves. The other side is a computer opponent that plays by your rules: the same buttons, costs, limits, turns and fog of war.

It runs fully offline on iPhone inside the free [Scriptable](https://scriptable.app) app, as a Home Screen web app, as a Windows PC app, and in any desktop or mobile browser. It plays with touch, mouse and keyboard, or a game controller, in portrait or landscape.

## What is new in v4.3: ONLINE BATTLES

- **Multiplayer in the PC app.** One player is VERTX, the other the Brood. Host with a room code, or on your own network. See [Multiplayer](#multiplayer).
- **Usernames and chat** (Enter) in multiplayer battles.
- **Each side has its own rally point** now.

## What is new in v4.2: FIELD ORDERS

- **The powers stay on the panel.** STRIKE, POD and MEDVAC (VERTX) and EGG, SCREAM and FRENZY (Brood) keep their place with or without a selection. The ground-clearing button is now called PURGE, and the button that drops your selection is called X.
- **More ways into and out of the underhive.** With units selected, tap or right-click the mound (VERTX: its mouth) or the exit below, tap DOWN or UP, or press 4.
- **Select several structures.** Drag a box over them, shift-click, or double-tap one for all of its kind on screen. Upgrade, repair and sell work on the whole group.
- **PIXEL SIZE** (OPTIONS, on the PC app and desktop browsers) makes everything smaller or bigger, for monitors where the game did not fit.
- **More ways to earn credits.** Engineers burn fungus for up to 40 credits, hive blisters pay 25, cleared plants pay 5, and exploring pays 5 credits for each 1% of the map seen for the first time.
- **Orbital limits.** The strike needs ship level III and recharges in 60 seconds, the turret pod needs ship level II, and both must be aimed in sight of your own troops or buildings. Meteor rings and the seed nest can still be struck at any ship level.
- **Armory levels** II and III need ship levels II and III.
- **Ascending the gene pool and the heart** costs 280 and 420 biomass and no DNA.
- **Drones grow back.** A hive with no drones left grows 3 new ones, 15 seconds after the queen and the heart were left alone for 30 seconds.
- **The underhive gate is always sealed.** The Brood passes through it, VERTX must break it.

## What is new in v4.1: ZERO HOUR

- **ZERO HOUR ends stalemates.** 24 minutes into a battle, the hive heart, the queen and the mothership start to crack. They take 2x damage, then 3x and 4x five minutes apart, with no shields, healing or rebirth, and the fog hides them no more. A bar at the bottom counts down the last 5 minutes.
- **The BILE TITAN (Brood).** Select brutes and press TITAN (key J): each one swells into a siege beast that shells buildings from long range. VERTX see a green ring where the bile will land.
- **PLANETFALL (Brood).** Before a meteor invasion, aim from orbit (SEED and WAR buttons, or key N). The seed must land where VERTX cannot see it. It nests underground for 2-5 minutes, where the heart cannot be hurt, then erupts. Black world meteors flatten buildings and bloom fungus.
- **Meteor defence (VERTX).** The impact rings show 10 seconds before the fall. An orbital strike on a war ring breaks that meteor, and a strike on the seed or the nest cracks it open sooner.
- **Smarter enemies.** The VERTX AI hunts down a beaten hive and answers titans. The hive AI sieges fortified bases, dodges orbital strikes and spends its bank. The campaign AI raids weak worlds, counter-attacks and blocks your win. Every difficulty was rebalanced over hundreds of AI-vs-AI battles.
- **Your keys.** W A S D always move the camera. The keys that used them moved (VERTX demolish O, Brood auto-lay I, drones C). **OPTIONS > KEYBINDS** changes any battle key, and HOW TO PLAY shows your own keys.
- **The update log** now also opens from OPTIONS, the pause menu and the universe map (LOG, or key L).

## What is new in v4: THE DOMINION UPDATE

- **Pick your side** from the title screen. Both sides have their own guided first battle and their own pages in HOW TO PLAY.
- **A turn-based war for the system.** You attack, claim or hold. VERTX attack from orbit with dropships, and the Brood attacks by meteor shower.
- **World tiers.** Worlds are GREEN, ORANGE, RED or BLACK, and a higher tier gives its owner a head start and bonuses.
- **Dreadcrowns.** Each side has a home world with a special unit: the VERTX Commander in his Command Citadel, or the Brood Empress and her DOMINION wave.
- **An upgrade tree for each side**, with lasting upgrades such as Turret MK II/III, Spore Tower II/III, Watch Network and Hiveling Brood.
- **The underhive.** A second layer under the map where the queen hides, with hivelings, chambers and an egg room.
- **New VERTX units and buildings:** watch towers, the jeep, forward outposts, CP MK II, demolish and sell.
- **New Brood tools:** overgrow, hive blisters, the larva cap and AUTO-LAY.
- **World view.** Walk around any of your worlds from the universe map, and read intel on enemy worlds.
- **Look and sound:** HI-BIT art, a painted title screen and icon, and a new interface and music.
- **A key and a controller button for every action**, plus scrolling update log pages.

The full list is in the game: **UPDATE LOG** on the title screen, in OPTIONS, in the pause menu and on the universe map. It also opens by itself the first time a new version starts.

## Files

| Path | What it is |
| --- | --- |
| `xenobrood.html` | The whole game as one self-contained file. No network requests. Open it in a browser to play. |
| `XENOBROOD.js` | Scriptable script for iPhone. It embeds the game and saves to the phone's storage. |
| `index.html` | Install page with a playable preview and a Copy button for the script. |
| `docs/` | The Home Screen web app (game, manifest, offline service worker, icons). `build.py` builds it. |
| `xenobrood-icon.png` | Home Screen icon (1024 x 1024): the Empress in profile. |
| `icons/` | The icon in every size: square PNGs for phones and the web app, rounded PNGs for desktops, `xenobrood.ico` (Windows) and `xenobrood.icns` (macOS). |
| `tools/icon.py` | Paints the icon (`tools/icon_paint.py`) and exports every size. Run `python3 tools/icon.py`. |
| `src/` | Game source. `build.py` joins these files in name order. |
| `build.py` | Builds `xenobrood.html`, `XENOBROOD.js` and `docs/` from `src/`. |
| `test/` | Headless Playwright checks (see **Test** below). |
| `desktop/` | The Windows PC app: an Electron window around `xenobrood.html`, and its installer build (see **Windows PC app** below). |
| `relay/` | The small server behind multiplayer room codes, on Cloudflare's free plan (see [relay/README.md](relay/README.md)). |
| `design/` | The multiplayer design and plan. |

## Install

### iPhone, offline, in Scriptable

1. Install **Scriptable** from the App Store.
2. Copy all of `XENOBROOD.js`. The Copy button on `index.html` does this.
3. In Scriptable tap **+**, paste, and name the script `XENOBROOD`.
4. Tap the play button. Saves are written to Scriptable's local storage in `xenobrood_saves/`.
5. Optional, for a Home Screen icon:
   1. Save `xenobrood-icon.png` to Photos.
   2. In Shortcuts, make a shortcut with **Open URL** `scriptable:///run/XENOBROOD`.
   3. Tap its name, then **Add to Home Screen**.
   4. Tap the icon and **Choose Photo**.

### Home Screen web app (no Scriptable buttons)

`docs/` is the same game as a web app. It runs full screen with no Close or Share buttons, has its own icon, and works offline after the first visit.

1. Put it online once. GitHub Pages is free for public repos: Settings > Pages > Deploy from a branch > `main` / `docs`. It is then at `https://<user>.github.io/<repo>/`.
2. On the phone, open that address in Safari, tap Share > Add to Home Screen, and open it once while online.
3. From then on it runs offline.

Its saves are separate from Scriptable's. To move a universe, use LOAD GAME > EXP for a backup code in one, then IMPORT in the other.

### Windows PC app

`desktop/` wraps the game in its own window with the Empress icon. It opens maximized with no menu bar, and **F11** or **Alt+Enter** switches fullscreen on and off (the choice is remembered). Sound starts without a click. Web links open in your normal browser.

Saves are files in `%APPDATA%\XENOBROOD\saves`, one per slot (`xb1.json`, `xb2.json`, `xb3.json`, the autosave `xbA.json` and the options `xbO.json`). Closing the window during a battle autosaves it. Uninstalling keeps the saves.

To install: run `XENOBROOD-Setup-4.3.0.exe` from the repo's [Releases](https://github.com/monstertrident/alien-mobile-app-repo/releases) page. It installs for your user only (no admin prompt), adds Start menu and desktop shortcuts, and starts the game. The installer is not code-signed, so Windows SmartScreen may say "Windows protected your PC": click **More info**, then **Run anyway**.

To build it (needs Node.js; run `python3 build.py` first so `xenobrood.html` is current):

```sh
cd desktop
npm install
npm start            # play from source
npm test             # 27 checks: boot, credit, sound, fullscreen keys, links, saves, the network pipe, autosave on close, restart
npm run test:net     # multiplayer's network code
npm run test:mp      # two apps play each other, with a code and by address (about 15 minutes)
npm run dist         # dist/XENOBROOD-Setup-4.3.0.exe (builds only, never publishes)
npm run test:dist    # the same checks against dist/win-unpacked/XENOBROOD.exe
```

Keep the folder path short: NSIS cannot read files past Windows' 260-character path limit.

#### Multiplayer

**MULTIPLAYER** on the title screen: one player is VERTX, the other the Brood. Only the PC app has it. It asks for a username the first time.

- **HOST WITH CODE** gives a six-character room code. The other player types it under **JOIN A BATTLE**. Both connect to the relay, so neither sees the other's IP address.
- **HOST ON NETWORK** needs no relay. PCs on the same network see the game in their list. Anyone else types the address shown (**JOIN BY ADDRESS**); the two PCs then connect directly and see each other's IP address. It uses port 47777. The first time, Windows may ask whether the game may use the network. The game never changes your router.

The Brood's six-minute head start is played by the computer, so the Brood player begins with a grown hive as VERTX arrives. Press **Enter** to chat. A match never pauses, not even behind a menu or while a window is minimized, and it cannot be saved. If the connection is lost, the player who is left can go on against the computer. Both players need the same version of the game.

Room codes run on a free plan with a daily limit. Close to the limit the game closes them, says when they are back, and opens them again by itself. A match through a code can last two hours.

How it works: both PCs compute the same battle and send each other only the orders (`src/08a_orders.js`, `src/08b_mpnet.js`). Anything in the battle's rules that is random must use `gr()` or `grr()`, never `Math.random()`, and every new action of a player must be listed in `src/08a_orders.js`; `test/mp_twin.js` and `test/mp_orders.js` check both.

#### Updates

From 4.1.1 on, the app updates itself. A few seconds after it starts (and every 6 hours), it checks this repo's GitHub Releases. A newer version downloads in the background, Windows shows "XENOBROOD update ready", and it installs when you close the game. Saves are kept. Versions before 4.1.1 have no updater: install 4.1.1 once by hand.

To release an update:

1. Rebuild the game (`python3 build.py`) if `src/` changed.
2. Raise `version` in `desktop/package.json` (for example 4.1.1 to 4.1.2), then commit and push it to `main`.
3. Tag that commit with the same version and push the tag: `git tag v4.1.2` then `git push origin v4.1.2`.

The **Windows app** GitHub Actions workflow (`.github/workflows/windows-app.yml`) then builds the installer on Windows and publishes the release with `latest.yml`, the file the installed apps read. Running the workflow by hand from the Actions tab only builds, and leaves the installer on the run's page.

`node test-update.js <folder>` checks the updater of a built app against a local folder that holds a newer `latest.yml` and installer, with no GitHub involved.

### Desktop or any browser

Open `xenobrood.html`. On a Mac, download it and double-click it: it opens in Safari or Chrome and plays offline. Saves go to that browser's local storage. A connected controller works as soon as you press a button on it.

### Black screen or stuck?

- **Check the paste.** The script's last line must be `Script.complete();`. If it is not, the copy was cut short.
- **Close the game and run it again.** It shows "WAKING THE HIVE..." while it starts.
- **Read the error.** If it still won't start, the game shows the error on screen. Scriptable's log also has `XENOBROOD` status lines with the screen size, frame count and any errors.

## How to play

**HOW TO PLAY** in the game has four sections: VERTX, XENOBROOD (the Brood), BOTH SIDES (controls, fog of war, the universe) and a GLOSSARY of everything on the planet. During a battle it opens on the side you command, and it has the costs and numbers this README leaves out.

### The universe

- **New Game** creates a universe in one of 3 save slots: a random star system.
  - Pick VERTX or the Brood, a difficulty, and whether the tutorial guides your first battle. While the tutorial runs, the enemy waits.
- **The start.**
  - The Brood holds 3 worlds: O-187 and 2 seeds.
  - VERTX hold no world but bring a fleet of 3 motherships.
  - The first battle is always for O-187, and whoever wins it takes the first turn.
- **Turns.** The sides take turns. On your turn, do one of these:
  - **ATTACK** an enemy world.
  - **CLAIM** a free world. Pick a settle time of 1-30 minutes. You build the world at once with that much time of resources, but every enemy world grows by the same minutes.
  - **HOLD.** All your worlds grow 5 minutes.

  When the enemy attacks one of your worlds, you defend it. First you may **FORTIFY** it with the resources it has banked.
- **World tiers.** Every held world is GREEN, ORANGE, RED or BLACK.
  - A side's first conquests become BLACK. After that, each conquest rolls GREEN 60%, ORANGE 30% or RED 10%.
  - A higher tier starts its owner further ahead, with more health, damage and capacity.
  - On BLACK worlds VERTX also get armor, and the Brood gets regeneration and speed.
- **The Dreadcrown.** A side's first black world becomes its home, shown as a purple skull. It holds the side's special unit. If that unit dies there, the Dreadcrown is lost unless you have the SUCCESSION upgrade.
- **Upgrade tree.** Each battle won gives a point. Tier 2 opens after 2 points spent, and tier 3 after 5.
- **Reinforcements.** With 2 or more worlds, a free CALL REINFORCEMENTS button sometimes shows in battle.
- **World view.** On the universe map, pick one of your worlds and tap VIEW to walk around it. On an enemy world you get INTEL: what you saw there in your last battle.
- **War chest.** Attack a world the enemy has held for a while and you bring supplies worth 40% of its head start: credits for VERTX, extra fighters in the meteors for the Brood.
- **Winning.** VERTX lose the system with their last mothership. The Brood loses it when it holds no world, or when VERTX hold 5 worlds (half of a smaller system) and the Brood holds no more. The map shows VERTX 3/5.
- **ZERO HOUR.** No battle lasts forever. At 24:00 the heart, the queen and the mothership start taking 2x damage (3x at 29:00, 4x at 34:00), lose their shields, healing and rebirth, and show through the fog.
- **Difficulty.** Easy, Normal, Hard and Extreme change only how quickly and sharply the enemy plays, never its stats or income.
  - Easy is lazier. Hard is sharp but beatable.
  - Extreme starts the enemy with 3 worlds (one its Dreadcrown) and 3 upgrades.

### Playing VERTX

- **Land troops.** Buy troops on the SHIP and launch up to 3 dropships at once.
  - They land at your rally point, a command post or a spot you pick.
  - No landing near the hive heart. The enemy follows the same rule.
- **Clear and build.** PURGE a zone of rootmat with armed troops, then have engineers build a **Command Post** there.
  - A post gives income, a landing point and a ring to build turrets, outposts, pylons, fences and gates in.
  - **CP MK II** makes the ring wider and the post tougher.
  - **Watch towers** stand outside the rings. Their snipers and searchlight spot the brood.
  - The **jeep** carries 6 infantry fast, and its MK II gets a robot turret.
- **Earn credits.** Command posts and outposts pay all the time, kills pay bounties, and exploring pays 5 credits for each 1% of the map seen for the first time. Engineers earn by burning fungus (up to 40), clearing plants (5) and blowing up hive blisters (25).
- **Demolish and sell.** Engineers **DEMOLISH** rocks and trees that block the way (20 to 50 credits). **SELL** gives back half the price of a building.
- **Orbit.** Strike (ship level III), turret pod (ship level II) and medevac are called from the mothership. Aim the strike and the pod in sight of your own troops or buildings.
- **Specialists.** Flamers and arc troopers melt swarms, snipers hit big beasts, and walkers, gunships and warhawks come with ship levels.
- **Bile titans.** A green ring marks where a titan's bile will land: move out of it. Titans only shell buildings, so send troops or an orbital strike at them.
- **Meteor defence.** When the brood invades your world, you get a 30 second warning. The impact rings show 10 seconds before the fall: a STRIKE on a war ring breaks that meteor (half its brood burn), and a strike on the seed ring or the seed nest cracks it 20 seconds sooner. Gather troops to meet the heart when the nest erupts, but not inside the blast.
- **Win** by killing the hive heart and the queen at the same time. If the hive has an underhive, the queen hides below the great mound: go down after her.

### Playing the Brood

- **Eggs and larvae.**
  - Lay eggs, then morph the larvae into drones and fighters.
  - Eggs cost biomass but no supply. Larvae have their own cap, which brood sacs and nurseries raise.
  - **AUTO-LAY** cycles through three modes: OFF, AUTO (lays while the new larvae will have room) and FILL (lays up to the egg limit).
- **Grow the hive.** Drones gather fungus, build on creep and **OVERGROW** rocks and trees into hive blisters. Only the Brood walks over blisters, and free skitters burst out when they break.
- **The queen.**
  - She levels up as the hive thrives, unlocking castes and powers such as SCREAM and FRENZY.
  - From level 2 she can found the **underhive**, a safe layer below the map.
  - Two royal guards stay with her.
- **Ascension.** Ascend the gene pool (280 biomass) and the heart (420 biomass) for flying super broods: skyreavers, void lancers and one ultra brood. They fly up to hunt the mothership in orbit (SKY view).
- **Bile titans.** Select brutes and press TITAN (key J). Each one swells for a few seconds into a titan that shells buildings from far away. Up to 6 at a time.
- **Planetfall.** When you invade a world by meteor, aim from orbit during the 30 second countdown: SEED (or key N), then tap a spot VERTX cannot see, and WAR, then tap where the fighters should land. The aim locks 10 seconds before the fall. The seed nests for 2-5 minutes (by the tier of the world you came from), and the heart cannot be hurt until the nest erupts.
- **The Empress** rules the Brood Dreadcrown. Her **DOMINION** wave turns nearby VERTX troops to your side for a while.
- **Win** by shooting down the VERTX mothership in orbit.

## Controls

Every action has a button on screen, a key and a controller binding. The full lists are in HOW TO PLAY > BOTH SIDES. Every battle key can be changed in **OPTIONS > KEYBINDS** (also in the pause menu); the keys below are the defaults.

### Touch

| What | How |
| --- | --- |
| Select | Tap a unit. Double-tap selects every unit of that kind on screen. Hold, then drag, selects a box. Structures work the same way. |
| Add or remove one unit | Hold a unit for a moment, then let go. |
| Move or attack | Tap the ground or an enemy. |
| Camera | Drag to pan, pinch to zoom, tap the minimap to jump. |
| Pause | The pause button is a tactical pause: give orders, and they run when you resume. 1X 2X 3X sets the speed. |
| Long screens | Drag to scroll. |

### Keyboard and mouse

| What | Keys |
| --- | --- |
| Both sides | W A S D or the arrows pan (also in the sky view and the world view), Space or P pause, 1 2 3 speed, + - 0 zoom, right-click move or attack, Esc cancel, M menu, Z army, H hold, X stop, K sky view, 4 sends units down to or up from the underhive |
| Build | B opens the build menu, 1-9 pick a building (left to right), Enter places it. Y upgrades the selected structure, Backspace (DELETE on a Mac) sells it (press twice). |
| VERTX | T ship, E engineers, Q command post, U purge, O demolish, I underhive view, R strike, C turret pod, V medevac, F stim, G rally, L load and J unload a jeep. While placing a wall: O rotates it, I makes it a gate. |
| Brood | E egg, I auto-lay, L larvae, C drones, Q queen, V evolve, O overgrow, R scream, F frenzy, G dominion, U underhive view, T royal guard mode, J bile titan (select brutes) |
| Universe map | Arrows or W A S D pick a world (and move in the upgrade tree), Enter attacks or claims, H holds, C claims, U upgrade tree, V views a world, L opens the update log. While settling: N auto, Enter complete. |
| Campaign | Y calls reinforcements when they are offered and nothing is selected. |
| Menus | Left and right turn pages, up and down (Page Up, Page Down, Home, End, mouse wheel) scroll, Esc goes back. |
| Mac | Cmd and Ctrl shortcuts are left to the browser, and the hover tag on a button shows its key. |

### Controller

| What | Buttons |
| --- | --- |
| Camera | Left stick pans. Right stick or LB / RB zooms. L3 resets the zoom. |
| Act | A acts at the crosshair: select, move, attack. RT moves or attacks there. B cancels or goes back. |
| Buttons | The D-pad moves a focus ring over any button on screen, and A presses it. This covers build, upgrade, sell, overgrow, demolish, auto-lay, the upgrade tree, menus and the universe map. |
| Shortcuts | Y army. X engineers (VERTX) or egg (Brood). R3 ship (VERTX) or DOMINION (Brood). START pauses, SELECT opens the menu. |
| Hold LT | Then A adds or removes one unit, X twice sells, Y loads or unloads a jeep, RB gives the underhive view, and LB the royal guard mode (Brood). |
| Menus | The right stick (or the D-pad on the update log) scrolls long pages. On the universe map, X views the picked world. |

## Options

- **Volume:** separate volumes for music and sound.
- **HD art when zoomed:** smooth high-detail sprites and ground when you zoom in.
- **Screen quality:** HIGH for the sharpest picture, or BATTERY for fewer pixels and less memory on phones.
- **Display:** CRT scanlines, screen shake and the hint line.
- **HUD top margin:** raise it if a close button covers the top bar.
- **Keybinds:** change any battle key. Picking a key that is already in use swaps the two, and RESET DEFAULTS puts them all back.
- **Update log:** read what is new from the title screen, OPTIONS, the pause menu or the LOG button on the universe map.

## Build

```sh
python3 build.py
```

This needs Python 3 with Pillow (it sizes the web app icons) and Node.js (used for `node --check` on both outputs).

## Test

The tests need Node.js and Playwright with Chromium. Build first, then run them one at a time:

```sh
node test/smoke.js              # phone viewport boot, no console errors
node test/flow.js               # touch flow through the menus, saves, export and import
node test/input.js              # gestures, keys, layouts
node test/controls.js           # every v4 action has a key and a controller button; help pages; update log scrolling
node test/scriptable_harness.js # XENOBROOD.js against a mock Scriptable API
node test/keybinds.js           # KEYBINDS: rebinding, swaps, saves, help pages that show your keys
node test/maplog.js             # the universe map: the LOG button, W A S D and key L
node test/batch42.js            # v4.2: credits, orbital limits, structure groups, the fixed powers, pixel size, the gate
node test/planetfall.js         # PLANETFALL: aiming from orbit, the rings, the seed nest, strikes
node test/tutv.js               # the guided VERTX battle by touch, keys and controller; help and new game
node test/campaign4.js          # the turn-based universe: attack, claim, hold, tiers, Dreadcrowns
node test/front.js              # world tiers, the build planner, settle and fortify, meteors
node test/wview.js              # world view and intel from the universe map
node test/build.js              # selling and upgrades through buttons, keys and the controller
node test/watch.js              # watch towers, forward outposts, the jeep, blister skitters
node test/terra.js              # rocks and trees: overgrow, demolish, regrowth
node test/elite.js              # the Commander, the Citadel, the Empress and DOMINION
node test/under.js quick        # the underhive
node test/larva.js              # the larva cap and auto-lay
node test/hvai4.js              # the hive opponent uses the v4 features by the same rules
node test/vxai4.js              # the VERTX opponent uses the v4 features by the same rules
node test/winrate.js            # who wins, and how fast, in full battles of the two computer sides
node test/path.js all 0 11,23 12  # pathfinding for both sides
node test/mp_twin.js           # multiplayer: two copies of a battle stay equal at every step (also 12 small 25, 16 big 10)
node test/mp_orders.js         # multiplayer: every action of a player does the same on both PCs
node test/mp.js battle 15 vertx   # multiplayer: a whole battle (also battle 13 brood, again, away, smooth, lag, resync, leave, saves, junk)
node test/mp_ui.js lobby       # multiplayer: the screens (also name, battle, chat, look 1920x1080)
node test/music.js              # every song compiles; the mood switches
node test/mem.js                # canvas memory on a phone screen, default and BATTERY
node test/qa_visual.js          # screenshots of every screen at 5 screen sizes with layout checks
node test/art_ui.js             # interface screenshots; every button where the base build puts it
node test/art_brood.js          # contact sheets of the art (also art_vx, art_bld, art_world)
```

Each test exits with code 1 if a check fails. Screenshots go to `test/shots/`, which git ignores.
