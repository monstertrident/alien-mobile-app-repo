# XENOBROOD

A retro pixel-art real-time strategy game about a war for a whole star system. Play **VERTX**, the megacorp commander sent with a fleet of motherships to burn the hive out before the board fires him, or **the Brood**, an alien queen whose seedstones fall on the worlds of the system. There are no waves: the other side is run by an AI that plays like a real opponent, with the same buttons, costs and limits you have.

It is built to run fully offline on iPhone inside the free [Scriptable](https://scriptable.app) app, and it also plays in any desktop or mobile browser.

## Files

| Path | What it is |
| --- | --- |
| `xenobrood.html` | The whole game as one self-contained file. No network requests. Open it in a browser to play. |
| `XENOBROOD.js` | Scriptable script for iPhone. It embeds the game and saves to the phone's storage. |
| `index.html` | Install page with a playable preview and a Copy button for the script. |
| `xenobrood-icon.png` | Home Screen icon (1024 x 1024), painted by `tools/icon.py`. |
| `icons/` | The icon in every size: square PNGs for phones and the web app, rounded PNGs for desktops, `xenobrood.ico` (Windows) and `xenobrood.icns` (macOS). |
| `src/` | Game source. `build.py` joins these files in name order. |
| `build.py` | Builds `xenobrood.html` and `XENOBROOD.js` from `src/`. |
| `test/` | Headless Playwright checks: smoke, touch flow, input, saves, balance bots, stress, and a Scriptable mock. |

## Install on iPhone (offline)

1. Install **Scriptable** from the App Store.
2. Copy all of `XENOBROOD.js` (the Copy button on `index.html` does this).
3. In Scriptable tap **+**, paste, and name the script `XENOBROOD`.
4. Tap ▶ to play. Saves are written to Scriptable's local storage in `xenobrood_saves/`.
5. Optional, for a Home Screen icon: save `xenobrood-icon.png` to Photos. In Shortcuts, make a shortcut with **Open URL** `scriptable:///run/XENOBROOD`, tap its name, then **Add to Home Screen**, tap the icon and **Choose Photo**.

## Web app (no Scriptable buttons)

`docs/` is the same game as a Home Screen web app: full screen with no Close or Share buttons, its own icon, and offline after the first visit. `build.py` builds it.

1. Put it online once (GitHub Pages is free for public repos): Settings > Pages > Deploy from a branch > `main` / `docs`. It is then at `https://<user>.github.io/<repo>/`.
2. On the iPhone, open that address in Safari, tap Share > Add to Home Screen, and open it once while online.
3. From then on it runs offline. Its saves are separate from Scriptable's: move a brood with Load Brood > Export, then Import in the other one.

### Black screen or stuck?

- Check the paste: the script's last line must be `Script.complete();`. If not, the copy was cut short.
- Close the game and run it again. It shows "WAKING THE HIVE..." while it starts.
- If it still won't start, the game shows the error on screen. Scriptable's log also has `XENOBROOD` status lines with the screen size, frame count and any errors.

## How to play

### The universe (v4)

- **New Game** creates a universe in one of 3 slots: a random star system of worlds of different sizes. Pick VERTX (first, on the left) or the Brood, a difficulty, and whether the **tutorial** guides your first battle (both sides have a step-by-step guide; the enemy waits while it runs). The first battle is always for O-187.
- **The start:** the Brood holds 3 worlds (O-187 and 2 seeds). VERTX hold no world but bring a **fleet of 3 motherships**. Whoever wins O-187 takes the first turn.
- **Turns:** the sides take turns. On your turn, **ATTACK** an enemy world (VERTX from orbit with dropships; the Brood by a **meteor shower** that drops broods, the queen and a new hive seed), **CLAIM** a free world with a settle time of 1-30 minutes (you build it at once with that much time of resources, but every enemy world grows by the same minutes), or **HOLD** (all your worlds grow 5 minutes). When the enemy attacks one of your worlds you defend it, and first you may **FORTIFY** it with the resources it has banked.
- **World tiers:** every held world is GREEN, ORANGE, RED or BLACK. A side's first conquests become BLACK (up to 3 black worlds, 5 for the Extreme AI); after that each conquest rolls GREEN 60%, ORANGE 30%, RED 10%. A higher tier means its owner starts the battle further ahead (orange 2-3 minutes, red 7-10, black 20-30) with bonuses: orange +10% health and damage; red +15% and +25 capacity; black +25% and +50 capacity, plus VERTX armor (an extra bar that never heals and reflects damage) or Brood +50% regeneration and +20% speed.
- **The Dreadcrown:** a side's first black world becomes its home (a purple skull on the map). It holds the side's special unit: the VERTX **Commander** in his huge **Command Citadel**, or the Brood **Empress**. If the special unit dies there, the Dreadcrown is lost for good, unless you have the SUCCESSION upgrade.
- **Winning:** VERTX lose a mothership whenever theirs is destroyed in a battle; with none left the board gives up. The Brood loses the system when it holds no world. Take every world to win.
- **Upgrade tree:** each battle won gives a point for a tree of 3 tiers (tier 2 opens after 2 points, tier 3 after 5). Once you hold 2 conquered worlds, **free reinforcements** arrive at random times (Y or the CALL button).
- **Difficulty:** Easy, Normal, Hard and **Extreme**. Difficulty only changes how quickly and sharply the enemy AI plays, never its stats or income. Extreme is the sharpest AI, and it starts with 3 conquered worlds of random tiers (one is its Dreadcrown), 3 upgrades and reinforcements.
- **The enemy AI** plays like a second player: same buttons, costs, limits, turns and fog of war. It scouts, remembers what it has seen, builds up, attacks when it is stronger and falls back when it is losing.

### Playing VERTX

- You start with bonus credits and a 5 minute **board funding** boost. Land troops in up to **3 dropships at once** (more with a permanent upgrade). **LAUNCH** lands at your rally point or command post; **PICK SPOT** lets you tap anywhere on the map (not within 150 of a hive heart, shown as a red ring). The AI follows the same rule.
- **Troops** (hold any troop on the SHIP screen for its full card): **Marine** rifle, the core of every squad. **Raider** fast scout that sees far and shoots flyers, weak in a straight fight. **Medic** heals, no gun. **Engineer** builds and repairs. **Flamer** (Tech II) short-range fire for swarms, can't hit flyers. **Arc Trooper** (Tech II) chain lightning through 3 targets. **Sniper** (Tech II) very long range, huge hits, bonus vs big beasts. **Walker** (Tech III) armored tank with splash shells, carries 3. **Gunship** (Tech IV) flies over rocks and fences, carries 3. **Warhawk** (Fleet tab, ship level V) heavy combat ship for orbit or the planet.
- **CLEAR** (U) a zone with armed troops, then build a **Command Post** there. Posts can't go near the hive heart. They give a build radius, more income and a small health and damage aura. With no post you only get a small income from the mothership.
- Build **fences and gates** (O rotates), turrets, outposts and pylons. The new **Arc Trooper** chains lightning through swarms.
- At a high mothership level, build up to 5 **Warhawk** combat ships (more with the hangar upgrade). Set them to defend the mothership or strike the planet. Each one drops 3 marines when destroyed.
- **Command post range** is 80. **CP MK II** (select a post, UPGRD; ship level IV, 250 credits, 25 s refit): a 25% wider ring, +50% health, a stronger gun. **TURRET MK II and MK III** are unlocked in the upgrade tree and bought in battle.
- **SELL** any of your buildings for 50% of its cost (less when damaged, 75% of what was paid if unfinished): SELL then SURE?, a long press, or Delete twice.
- **DEMOLISH** rocks, trees and hive mounds that block the way (credits by size). Trees regrow when no VERTX are near.
- **Win** by killing the hive heart and the queen. The queen can regrow the heart if she has enough biomass.
- **Keys:** Z army, E engineers, Q command post, T mothership, B build, U clear, O rotate wall, G rally, H hold, X stop, F stim, R strike, C turret pod, V medevac, K sky view, Y reinforcements, Delete sell.

### Playing the Brood

- The hive gets a head start of about 6 minutes before VERTX arrives. Two **Royal Brood** guards circle the queen. They have 3 times normal health and deflect the first 15 shots they take. The queen deflects her first 20 shots while a royal is near her.
- **Eggs** cost biomass but no supply. Hatch time is random. You can keep 10 eggs (+2 per queen level), and laying past 10 slows hatching. **Larvae take no supply** but have their own cap: 10, +1 per brood sac (+2 per BROOD NURSERY upgrade). A ready egg waits for a free larva slot, then hatches right away. Morphing frees the slot and takes the caste's supply. An egg hatches early as a weaker larva if VERTX hurts it or comes close. **AUTO-LAY** (A) cycles OFF, AUTO (lays while new larvae will have a free slot) and FILL (lays up to the egg limit).
- Larvae and drones flee from VERTX and try to stay on creep. The **Borer** digs under fences and gates.
- **Ascension:** upgrade the Gene Pool (needs a high queen level), then evolve the Hive Heart (more health, much more range). That unlocks 3 flying super broods: **Skyreavers** (swooping melee swarms that also fly up to hit the mothership), **Void Lancers** (slow, heavy ranged fire, shielded by reavers) and one **Ultra Brood** (very expensive, very long cocoon, upgradable).
- **Sky view** (K): watch the fight in orbit. Pinch, +/- buttons, the mouse wheel or LB/RB zoom in; drag to look around (it drifts back to the fight).
- **OVERGROW:** drones cover a rock or tree with hive (biomass by size). The hive mound is walkable for the Brood only. **SELL** a structure for 50% of its cost. **SPORE TOWER II and III** are unlocked in the upgrade tree.
- **The Empress** (on the Brood Dreadcrown) uses **DOMINION** (G): nearby VERTX troops fight for the Brood for 20 seconds.
- **Win** by shooting down the VERTX mothership. It can repair at most 25% of its health, has turrets, and is guarded by 2 **Aegis** shield ships that drop troops when destroyed.
- **Keys:** Space pause, M menu, 1/2/3 speed, E egg, A auto-lay, L larva, D drone, Z army, Q queen, B build, V evolve, R scream, F frenzy, H hold, X stop, K sky view, G dominion, Y reinforcements, Delete sell, +/-/0 zoom, Esc back.

### Both sides

- **Fog of war:** you only see what your units and buildings see. Black means never seen; dim means seen before but not right now. Enemy buildings you've seen stay on your map as you last saw them until you look again.
  - **VERTX:** raiders are scouts. Ground a raider saw stays in sight for 20 seconds after it leaves (or dies). Orbital strikes light up where they land.
  - **Brood:** the hive sees all over its creep and a little past the edge, so spreading the creep spreads its eyes.
  - Everything either side builds sees around it. An enemy that shoots you shows for a moment.
  - Both AIs play with the same fog: they only know what their own units, buildings and creep have seen.
- **Selecting:** tap a unit to select only it. Double-tap selects every unit of that kind on screen, and hold then drag selects a box. **Hold a unit for a moment, then let go, to add it to the group, or take it out if it is already in.** The info bar at the bottom shows the health of what you selected. Keyboard: Shift+click adds or removes one, Shift+drag adds a box. Controller: hold LT and press A.
- **Tactical pause** (Space) freezes the battle but still takes orders. **Pinch** to zoom smoothly; zoomed in, the art switches to high detail. 1X (or 0) resets.
- Turn the phone sideways for the landscape layout. Music and sound have separate volume sliders.
- **Controller:** left stick pans, right stick or LB/RB zooms, A acts, B cancels, D-pad moves between buttons, START pauses, SELECT opens the menu.
- **HOW TO PLAY** has a section for each side (VERTX, XENOBROOD) and one for both (controls, fog of war, the universe).
- The **UPDATE LOG** button on the title screen shows what changed in each version.

## Build

```sh
python3 build.py
```

Requires Python 3 and Node.js (used for `node --check` on both outputs).

## Test

The tests need Node.js and Playwright with Chromium.

```sh
node test/smoke.js              # iPhone viewport boot, no console errors
node test/flow.js               # touch flow, saves, export and import
node test/input.js              # gestures, keys, layouts
node test/scriptable_harness.js # XENOBROOD.js against a mock Scriptable API
node test/balance.js            # brood bot against the VERTX AI on each difficulty
node test/hbalance.js           # VERTX bot against the hive AI
node test/tutv.js               # the guided VERTX battle by touch, keys and controller; help and new game
```

Screenshots go to `test/shots/`, which git ignores.
