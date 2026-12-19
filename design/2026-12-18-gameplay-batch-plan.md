# XENOBROOD gameplay batch: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the ten changes of the gameplay batch, for phone, browser and PC app, with balance kept near today's.

**Architecture:** Small additions inside the existing modules of `src/` (one closure, joined by `build.py`). Rules go in the shared calls that both the buttons and the AIs use (`vxOrb`, `vxArmory`, `terOrder`, `brUpdate`), so player and computer follow them alike. UI changes go through the existing panel hooks.

**Tech Stack:** plain JavaScript (canvas), Python build script, Playwright tests on Edge, Electron (`desktop/`).

**Spec:** [2026-12-18-gameplay-batch-design.md](2026-12-18-gameplay-batch-design.md)

## Global constraints

- Both sides, player and computer, follow every rule. Player-only text is gated (`!G.pt`, `G.pt`, `brNote`, `!G.bot`).
- Phones (portrait, landscape), touch, mouse, keys and controller all keep working. Only PIXEL SIZE is desktop-only.
- Old saves load: every new `G` field is read with a default.
- The pixel font is uppercase only, 4 px a letter. Button labels are at most 6 letters.
- Build: `py -3 build.py`, then `git checkout -- docs/icon-180.png docs/icon-192.png docs/icon-512.png`.
- Tests run with `NODE_PATH` pointing at a shim that maps `playwright` to the installed Edge. New checks go in `test/batch42.js`, one `T('name', fn)` block per check, exit code 1 on failure.
- Versions: `UL_VERSION` '4.2', desktop 4.2.0.

## Review focus

1. Saving while the drone timer runs, or with an explored map, then loading: the timer goes on and exploration is not paid twice (tasks 1, 7).
2. A strike aimed at a spot that was in sight, with the last unit there dying before FIRE: it must be refused at the moment of firing, without paying (task 9).
3. A structure that dies while it is part of a group selection, before SELL: the rest still sells, and the total is right (task 5).
4. Units ordered down while the gate is still growing, or with units of both kinds selected: movers go, the others stay (task 4).
5. Resizing or going fullscreen after choosing a pixel size that is now too big for the window: it falls back to the largest size that fits (task 2).

## Tasks

### Task 1: new drones for a Brood with none (`05_ents.js`, `07d_brood.js`)

- Numbers: `BRC.gift={n:3,quiet:30,grow:15}`.
- State: `G.brHitT` (time of the last VERTX hit on the queen or heart; default -99) and `G.brGift` (seconds left while growing, 0 = off).
- `hurt()`: after `t.hp-=a`, if `t.t===0`, `t.type` is `queen` or `heart` and `src` is from team 1 (or there is no `src`, for example a strike), set `G.brHitT=G.t`.
- `brGiftTick(el)` is called from `brUpdate` after its scan. The scan counts drones, including cocoons with `into==='drone'`.
  - With drones, or with neither heart nor queen alive, it resets `brGift` to 0.
  - Otherwise, once `G.t-G.brHitT>=quiet`, it starts the timer at `grow`. A new hit resets it to 0.
  - At the end it spawns `n` drones around the heart (or the queen), gathering like the starting drones, with `fxHatch` and `sfx('hatch')`.
- While growing: a green pulse of particles at the heart, and one toast to the Brood player, 'NEW DRONES GROWING AT THE HIVE (15S)'.
- [ ] Tests: no drones, no hits, 45 s later 3 gathering drones; a hit at 40 s restarts the wait; a full supply cap does not block them; a drone cocoon counts as a drone; the computer's Brood gets them too; a save with the timer running goes on after a load.

### Task 2: PIXEL SIZE (`08_save.js`, `12_main.js`, `11_screens.js`)

- `OPT.px` (0 = AUTO), saved like the other options.
- `pxAuto(dw,dh,land)` returns today's value of S; `pxMin(a)` returns `Math.max(1,Math.ceil(a/2))`; `resize()` uses `OPT.px` when it lies between `pxMin` and AUTO, else AUTO.
- `pxCan()`: true in the PC app, and in browsers with `matchMedia('(hover:hover) and (pointer:fine)')`.
- OPTIONS: `'PIXEL SIZE: '+(OPT.px||'AUTO ('+auto+')')`, action `pxsize`, cycles AUTO, auto-1 … min, AUTO. Subtitle 'SMALLER FITS MORE ON THE SCREEN'. In the PC app it replaces HUD TOP MARGIN, and where `pxCan()` is false it does not show.
- [ ] Tests: the cycle at 1920x1080 is AUTO (5), 4, 3, AUTO; the canvas fits inside the window at every step; 1280x720 with a saved 5 falls back; a phone has no row; all sizes of the design's list fit in the PC app.

### Task 3: powers that never move (`09_ui.js`, `07b_human.js`, `07d_brood.js`, `07h_build.js`, `07k_under.js`)

- `panelPow(hm)` returns the fixed powers. VERTX: STRIKE, POD, MEDVAC (`orbT`). Brood: EGG (`brEggBtn`), SCREAM, FRENZY.
- `drawPanel` removes those actions from row 2 and adds them after row 1. Row 2 lists keep their own order and their cap of 7.
- Landscape: `layout()` sizes columns for `Math.ceil(8/cols)*cols+7` slots; the fixed part always starts at slot 0 and row 2 on a fresh line.
- Portrait: three rows; the eight fixed buttons split 4 and 4. `L.panelH` grows by one row.
- VERTX ground clear is labelled PURGE with sub 'GROUND', and the Brood deselect is 'X'.
- The tutorial and hint lines about dropping the selection to strike change.
- [ ] Tests: with troops selected, STRIKE is on the panel and opens aiming without touching the selection; FRENZY and EGG show with a Brood army; no action shows twice; every button is inside the panel at phone portrait, phone landscape and 1080p; the controller reaches them (`test/controls.js`).

### Task 4: in and out of the underhive (`07k_under.js`, `09_ui.js`, `09f_keys.js`)

- `ugCanGo(list)` returns the units that can cross now: ground units, not space units or buildings; hivelings only down; VERTX down only when the gate is not shut and the mound was seen.
- `ugGo(list)` orders them through: down to the hall, up to a spot in front of the mouth, with `cmdMove`-like orders (`ord='move'`).
- `ugGoTap(wx,wy)`: called from `tapWorld` and `rightClick` before selecting. With units selected that can cross, a tap on the own mound or its mouth (surface), the exit (below), or the mouth as VERTX, sends them and returns true.
- Button `['DOWN'|'UP','uggo',0,...]` in row 2 when `ugCanGo(SEL).length`. Key id `uggo`, default `KeyY` if free for that side, else the next free letter.
- [ ] Tests: drones and an army go down by tap and come up by button; a tap on the mound with nothing selected still selects it; VERTX with the gate up attack the mound, with it broken go down through the mouth and the view unlocks; a mixed group sends only the units that can go.

### Task 5: several structures (`09_ui.js`, `07h_build.js`, `07k_under.js`, `07j_watch.js`)

- `selBlds(list)` selects structures. `boxSelect` with no own units in the box selects the own structures in it; with shift it adds to a structure selection. `selToggle` toggles structures while only structures are selected, and starts a new structure selection when units are.
- A second tap on the same structure within 0.4 s selects every own structure of that type in view.
- `bldPanel` shows FIX for all hurt ones, UPGRD when at least one can go up (sub: total cost), SELL with the total. `bldUpAct` upgrades each one it can pay for. `bldFixAct` sends engineers to the nearest hurt one and they go on to the next by themselves.
- The mound's own row only when it is the only structure selected.
- [ ] Tests: a box over 5 fences selects 5 and SELL pays their sum; shift-click adds and removes; a box with a marine in it selects the marine; double tap selects all fences in view; two turrets upgrade together when credits allow; fence dragging while placing still works.

### Task 6: the gate is always sealed (`07k_under.js`, help, README)

- `ugGateAct` only builds or rebuilds; on a finished gate it says 'THE GATE IS SEALED: VERTX MUST BREAK IT'. `u.gs` is ignored: `ugGateShut()` is true whenever the gate stands and is grown. Brood passes in `UGC.mndT`.
- Panel: after it is built, `['GATE','uggate',0,1,'HP%']`. The hive AI's re-seal is gone.
- [ ] Tests: a save with `gs:0` blocks VERTX; the Brood passes in 0.45 s; the panel has no OPEN or SEAL.

### Task 7: VERTX credits (`07g_terra.js`, `07f_fog.js`, `07b_human.js`, `07c_vxai.js`)

- Burning fungus: cost 0, pays `Math.round(clamp(m/TERC.burnPay,0,40))` with `burnPay:20` when the fire goes off, where `m` is the burnt amount.
- Clearing a `plant`: cost 0, pays `TERC.plantPay:5`. Rocks, spires and trees unchanged.
- A hive blister demolished costs 0 and pays `HBOUNTY.blister` (25), the same as one shot down. One payout per blister.
- Exploring: `fogPay()` after `fogUpd` counts the cells of team 1's explored surface map. `G.h.exB` is the count at the first tick, `G.h.exP` the whole percent already paid. Each new percent pays `HEXP=5`, with `floatT('+5')` where the newest cells are, for the VERTX player.
- The computer VERTX burns fungus when it has an idle engineer and clears plants near its base, at most one such job at a time.
- [ ] Tests: burning pays and costs nothing; a plant pays 5 and regrown ones pay again; a blister pays 25 once whether shot or blown up; walking a raider pays 5 per percent and a save and load does not pay again; the AI gets the same.

### Task 8: no DNA for the pool and heart, armory ship levels (`07d_brood.js`, `07b_human.js`, `07_director.js`, `07v_front.js`, `07e_hiveai.js`)

- `BRC.pool.bio=280`, `BRC.heart.bio=420`, `dna` gone from both, and from every message, sub-label, help line and AI check.
- `vxArmWhy(k)` returns '' or 'NEEDS SHIP LEVEL II' (level l+1 needs ship level l+1). `vxArmory` refuses, the ARMORY tab shows it, and the campaign planner caps by ship level.
- [ ] Tests: the pool ascends with 280 biomass and 0 DNA; RIFLING II refused at tech 1, bought at tech 2; the AI never buys above its ship level.

### Task 9: strike and pod limits (`07b_human.js`, `07_director.js`, `07y_planetfall.js`, `07c_vxai.js`)

- `HORB.strike.lv=3`, `HORB.pod.lv=2`, `HORB.strike.cd=60`.
- `vxOrbNear(x,y)`: a live VERTX unit or building on the planet, inside its own sight radius of the spot. `vxOrbMet(x,y)`: the spot is inside a locked meteor ring or on the seed nest.
- `vxOrbWhy(k,x,y)`: '' or 'NEEDS SHIP LEVEL III', 'TOO FAR FROM YOUR FORCES'. `vxOrb`, `hOrb`, `hTap` and `hFire` all use it. The AI checks it before choosing.
- The VERTX tutorial's strike step sets `G.tutLv=1`, which skips only the level rule.
- [ ] Tests: refused at tech 1, allowed at tech 3 next to a marine, refused far away even if the spot was seen before; a meteor ring strike works at tech 1 anywhere; FIRE after the last unit near dies does not pay; the AI's strikes all pass the rule.

### Task 10: help, README, update log, versions, balance, PC app

- Update log entry 4.2, help pages, hint lines, README for every change. Desktop 4.2.0.
- [ ] The touched suites pass (list in the design), plus `test/batch42.js`.
- [ ] `test/winrate.js` with the new build, 12 matches per setup: within 10 points and 15% of the baseline, else tune the "tune" numbers and run again.
- [ ] Screenshots at phone portrait, phone landscape and PC sizes looked at by eye.
- [ ] `desktop/test.js` from source and packaged, installer 4.2.0 in Downloads.
