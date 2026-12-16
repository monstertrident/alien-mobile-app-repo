# XENOBROOD

A retro pixel-art real-time strategy game where you play the monster. You are the alien queen of a hive world. Lay eggs, morph larvae into castes, evolve mutations, grow the hive, and survive 20 waves of human invaders (then Endless). An AI commander plans each human wave and counters the army you build.

Or flip sides: in **Invasion** mode you command the humans from your mothership and burn out a hive that an AI queen runs.

It is built to run fully offline on iPhone inside the free [Scriptable](https://scriptable.app) app, and it also plays in any desktop or mobile browser.

## Files

| Path | What it is |
| --- | --- |
| `xenobrood.html` | The whole game as one self-contained file. No network requests. Open it in a browser to play. |
| `XENOBROOD.js` | Scriptable script for iPhone. It embeds the game and saves to the phone's storage. |
| `index.html` | Install page with a playable preview and a Copy button for the script. |
| `xenobrood-icon.png` | Home Screen icon for the shortcut, drawn from the game's sprites by `test/icon.js`. |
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

- **Eggs:** tap EGG to lay one (10 biomass). Larvae morph into Drones, Skitters, Spitters, Brutes, Winglings and more castes as the hive grows.
- **Biomass** comes from glowing fungus that drones harvest. **DNA** from kills buys mutations and upgrades on the Evolve screen (needs a Gene Pool).
- **Build** with drones: Brood Sac (supply), Gut Pit (place anywhere, even off creep, to reach far fungus), Spore Tower, Gene Pool, Burrow.
- **Command:** tap ARMY or a unit to select, then tap the ground to move or tap a human to attack. Drag to pan. Hold, then drag, to box-select.
- Each wave's landing zones show as red warnings first. Pause any time, and play at 1x, 2x or 3x speed.
- **Saves:** 3 slots, an autosave, a retry checkpoint at the start of each wave, and Export/Import save codes.
- **Tactical pause:** the pause button next to the menu (or Space) freezes the battle. You can still select units, give orders and place buildings. Nothing moves, builds or hatches until you resume.
- **Zoom:** pinch, the +/- buttons, the mouse wheel or +/- keys. The 1X button (or 0) resets. Zoomed in, the map and units switch to high-detail art (Options: HD ART WHEN ZOOMED).
- **Big map:** the map is 1.5x larger in each direction than v1. Units path around rocks and buildings, and step aside when they get stuck.
- **Sideways:** turn the phone and the game switches to a landscape layout, with the command panel on the right.
- **Sound:** separate MUSIC and SOUND FX volume sliders (0 to 10) in Options. Each side has its own soundtrack, and the music gets more intense in battle.
- **Keys:** Space pause, M menu, 1/2/3 speed, E egg, L larva, D drone, Z army, Q queen, B build, V evolve, R scream, F frenzy, H hold, X stop, C call, +/-/0 zoom, Enter confirm placement, Esc back.
- **Controller:** left stick pans, right stick or LB/RB zooms, A acts, B cancels, D-pad moves between buttons, X lays an egg (or selects engineers), Y selects the army, START pauses, SELECT opens the menu, R3 opens the mothership.

### Invasion mode (play as the humans)

- Pick **THE HUMANS** on the New Game screen. You start with a Command Post and a squad. The goal: destroy the hive heart.
- Tap **SHIP** to visit the mothership: buy troops into a 6-seat dropship and launch it. Armory upgrades weapons, plating and nanomeds. Orbit holds Orbital Strike, Turret Pod and Medevac. Tech unlocks flamers, snipers, walkers and gunships.
- Engineers build turrets, outposts (more income and troop limit, and they heal nearby troops) and pylons. Credits trickle in every second, and repelling a swarm pays a bonus.
- The hive grows by itself and sends a swarm on a timer. The queen respawns 75 seconds after she dies, and the heart spits out defenders as it takes damage.
- **Keys:** Z army, E engineers, Q command post, T mothership, B build, G rally, H hold, X stop, F stim, R strike, C turret pod, V medevac.

Difficulty: Easy, Normal (fun but a little hard), Hard.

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
node test/balance.js            # bot plays full brood runs on each difficulty
```

Screenshots go to `test/shots/`, which git ignores.
