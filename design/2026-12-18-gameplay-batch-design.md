# XENOBROOD gameplay batch: design

Date: 2026-12-18. Branch: `claude/gameplay-batch` (started from `claude/windows-desktop-app`, PR #7).

## Why

The owner plays XENOBROOD on phone and on the new Windows PC app, and listed what bugs them:

- A Brood that loses every drone is stuck for good.
- On some PC monitors the game does not fit the way they want, and there is no setting for it.
- The battle buttons move around: to call an orbital strike you first have to clear the selection.
- Getting units into and out of the underhive is clumsy.
- Structures such as fences can only be selected one at a time.
- The underhive gate has an OPEN/SEAL toggle that makes no sense.
- VERTX players sit idle waiting for credits: "there isn't enough things to earn credits because usually the player is just idling waiting for credits to come".
- Gene pool and heart upgrades cost DNA, which forces the Brood to have killed humans.
- Armory upgrades and orbital powers are available too early, and strikes and turret pods can be dropped anywhere.

Success: the owner can play a battle on either side without waiting around, without fighting the buttons, and without the odd rules above. Phones keep working as well as today.

## Goals, non-goals, anti-goals

Goals: the ten changes below, on both sides, for the player and for the computer opponent alike (the game's rule: both sides play by the same rules, the AI through the same calls as the buttons).

Non-goals:
- Online multiplayer. A separate session builds it on its own branch (`claude/multiplayer`), from the same starting commit.
- Medevac. The owner did not mention it, so it stays as it is.
- Meteor defence. In a campaign meteor invasion VERTX break meteors with the same STRIKE (`vxOrb`, 07y_planetfall.js:88, 211-216; 07c_vxai.js:697). Item 10's new limits do not apply to a strike aimed at a meteor ring or the seed nest (see item 10).
- New art beyond small effects the game already has (float text, hatch effect, aim marker colours).

Anti-goals (would make this a failure even if it works):
- A phone held upright that loses usable map or gets buttons too small to tap.
- A VERTX side that wins far more often (or far less) against the computer than today, because of the new income and the new limits.
- Old saves that no longer load, or load wrong.
- Anything that only works for the human player and not for the computer opponent, or the other way round.

## Constraints

- One codebase: `src/*.js` joined by `build.py` into `xenobrood.html` (PC app and web), `XENOBROOD.js` (iPhone Scriptable) and `docs/` (web app). After `py -3 build.py`, run `git checkout -- docs/icon-180.png docs/icon-192.png docs/icon-512.png` (a newer Pillow repaints them).
- Only the pixel-size setting is desktop-only. Everything else must work on phones (portrait and landscape), with touch, mouse, keyboard and controller.
- Game state that must survive a save goes in `G`. Old saves must load: new fields get defaults, removed state is ignored or migrated.
- The multiplayer branch edits the same `src/` files in parallel. Keep changes contained (new functions over rewrites where it costs little), so the later merge stays manageable.
- Versions: add an update-log entry (`UL_VERSION` is '4.1' today; this becomes 4.2) and bump the PC app to 4.2.0.

## Approaches

Most items have one sensible way, given how the game already works (the AI uses the same calls as the buttons, selection and panels are list-based). The one real choice was the battle buttons:

- **A. Powers that never move (picked by the owner).** The side's global powers join the fixed part of the panel (ARMY, RALLY and so on). The selection-dependent buttons come under them. The panel grows a column or a row where the screen is too small.
- B. A separate strip of power buttons beside the minimap. Rejected: that corner is already crowded, and the buttons would be small on phones.
- C. Use the empty slots of the PC panel only. Rejected: phones keep the problem.

The owner chose A because the powers stay in the same place on every screen and nothing has to be selected or cleared first.

## The changes

Each item says what the owner decided, then what is my call (proposed to the owner without objection, or settled by me). Numbers marked "tune" are starting values for the balance runs.

### 1. New drones for a Brood with none

Owner: when the Brood has no drones, and neither the queen nor the hive has been hit for 30 seconds, 3 new drones grow; that takes 15 more seconds.

My calls:
- "No drones" counts drones on the surface and below, plus larvae already morphing into a drone (so the gift does not come while one is on its way). Eggs and plain larvae do not count.
- "Hit" means damage from VERTX that lands on the queen or the hive heart (great mound). Record the time in a new `G.brHitT` inside `hurt()` after damage is applied. A hit during the 15 seconds restarts the 30-second wait.
- The drones grow at the heart. With no heart, at the queen. With neither, nothing happens (the Brood has lost anyway or the queen is reborn first).
- While they grow, the heart shows it (a pulse or the existing hatch effect) and the Brood player gets one toast: "NEW DRONES GROWING (15S)". When they hatch they start gathering at once, like the three starting drones.
- They are normal drones and count toward supply like any drone, but they hatch even when the Brood is at its supply cap. The usual stuck case is no drones and a full army, so making them wait for room would leave it stuck. It repeats every time the Brood is down to zero drones again.
- The rule runs in the Brood's per-tick update, so it covers the player's Brood and the computer's. Saved state: the hit time and the growth timer.

### 2. Pixel size setting

Owner: a setting to change the pixel size, so the game fits large monitors and screens that cannot fit it.

How it works today: `resize()` in `12_main.js` picks how many screen pixels make one game pixel (S): 5 on a 1080p screen, 10 on 4K. The bigger S, the bigger every button and letter and the less fits.

My calls:
- OPTIONS gets "PIXEL SIZE: AUTO (5)", which cycles AUTO, then each smaller whole number down to half of AUTO (rounded up), then back to AUTO. Smaller numbers fit more on the screen. Bigger than AUTO is not offered: AUTO is already the biggest that fits.
- It applies at once and is saved with the other options (`OPT.px`, 0 = AUTO).
- Shown in the PC app and in desktop browsers (a mouse-type pointer), hidden on phones and tablets. In the PC app it takes the place of HUD TOP MARGIN, which only helps phones with a notch.
- I could not find a common screen size where the game is cut off today. The builder checks 1366x768, 1920x1080, 2560x1440, 3440x1440 and 3840x2160, at 100%, 125% and 150% Windows scaling, in the PC app, and fixes any cut-off found.

### 3. Battle buttons (approach A)

Owner: powers must be there while units are selected. "There is much to fix and arrange with the buttons."

My calls:
- The fixed part of the panel: today's first row plus the side's powers.
  - VERTX: ARMY, ENGNR, HQ, SHIP, RALLY, then STRIKE, POD, MEDVAC.
  - Brood: ARMY, DRONE, QUEEN, LARVA, RALLY, then EGG, SCREAM, FRENZY.
- The selection part comes under it and no longer repeats those powers.
  - Nothing selected: VERTX BUILD, TECH. Brood AUTO, BUILD, EVOLV, plus DOMIN, RETRN or HEART when they apply, as today.
  - Aiming, placing, rally and the build menu still take over the selection part (FIRE, CANCEL and so on). The fixed part stays, and tapping another power while aiming switches to it.
- A power that is locked or recharging shows greyed out with its reason underneath, like other locked buttons ("MS III", "12S").
- Layout:
  - Landscape: enough columns for the fixed part plus 7 selection buttons. That stays 2 columns on a 1080p PC and becomes 3 on a phone held sideways.
  - Portrait: three rows instead of two. The fixed part (8 buttons) takes the first two rows (split as fits), the selection part the third. This costs about one button height of map (about 8% on a 390x844 phone). The owner accepted that when picking A, which was described to them as "a third row, which takes a little of the map".
- Labels: the VERTX ground-clear button becomes PURGE (it is labelled CLEAR today, with PURGE underneath), and deselect is X on both sides (the Brood calls it CLEAR today).
- Tutorial and hint lines that say "TAP X TO DROP THE SELECTION, THEN STRIKE" are rewritten.
- Keys do not change. Controller navigation must still reach every button.

### 4. Into and out of the underhive

Owner: more ways to bring selected units down or up, for example by selecting the door.

How it works today: the only way is to switch the view (DOWN/UP button, keys U or I) and then order a move to a spot on the other level.

My calls:
- **On the surface:** with your units selected, tapping or right-clicking your own great mound (or its mouth) sends them down. Today that tap would select the mound instead.
- **Below:** tapping or right-clicking the way up sends them up.
- **Button:** a DOWN or UP button in the selection part, when the selection has units that can cross.
- **Key:** one new key does the same as the button. The builder picks an unused key; it shows in KEYBINDS.
- Each unit uses its nearest way, through the mouth or a burrow for small Brood, by today's rules. Fliers, space units, buildings and hivelings going up are left out, as today.
- **VERTX:** the great mound is the hive heart itself, a win target, so tapping or right-clicking its body with troops selected still attacks it, as today.
  - Once the gate is broken (or none was grown) and VERTX have seen the mound, troops go down by tapping the mouth (just below the mound), by the DOWN button, or by the key.
  - Today the DOWN view button and the I key stay locked for a human VERTX player until a unit has been through (`G.ug.vk`, 07k_under.js:385, 403). Sending troops down by these new ways sets it as passing through does now.
- **Brood:** tapping your own mound's body or its mouth both send units down. The Brood never attacks its own mound, so there is no conflict.

### 5. Selecting several structures

Owner: select several structures, such as fences, by dragging or shift-clicking.

My calls:
- **Box:** a box drag (hold, then drag, or shift-drag, the same as for units today) with none of your units inside selects all your own structures inside it. With units inside it selects only the units, as today.
- **Shift-click:** with structures selected, shift-clicking a structure adds or removes it. With units selected, it starts a new structure selection. Units and structures are never selected together.
- **Double-click or double-tap** on a structure selects every structure of that type on screen, for example every fence in view.
- **Panel for several:**
  - SELL sells them all and shows the total.
  - FIX sends the selected engineers or drones, or the nearest ones, to repair them all, nearest first.
  - UPGRD shows when at least one can be upgraded, and upgrades each one that can while credits or biomass last.
- **The great mound:** its own row (UNDER before the underhive is founded; ASCND, HP, AR, SP, GATE, GUARD after) shows only when it is the only structure selected.
- **Both sides.** It must not interfere with dragging a fence line while placing.

### 6. The underhive gate is always sealed

Owner: why can the gate be opened or closed? It should always be closed: humans cannot get in, aliens go in and out.

Today: a sealed gate already lets the Brood through (0.9 s instead of 0.45 s) and stops only VERTX. Opening it only lets VERTX in.

My calls:
- Remove OPEN and SEAL. A finished gate is always sealed to VERTX.
- The Brood passes at full speed, the same as with no gate.
- The GATE button stays for growing it and for regrowing it after VERTX break it.
- VERTX still get in by breaking it, as today.
- Remove the hive AI's re-seal logic.
- An old save with an open gate loads sealed.
- Help pages, hints and the README are updated.

### 7. More ways for VERTX to earn credits

Owner: VERTX players idle waiting for credits. Destroying alien plants and exploring the map should pay.

My calls:
- **Burning fungus pays instead of costing.** Engineers burning a fungus patch cost 30 CR today. Instead it costs nothing and pays by the amount burnt, about 20 to 40 CR for a full patch (tune). The burnt patch grows back over 150 to 420 s as today, so it cannot be farmed quickly.
- **Hive blisters pay more:** 25 CR (tune). Today they pay 5 CR only when shot (05_ents.js:164-165). Engineers demolishing one pay 20-50 CR and get nothing (07g_terra.js:405, 514-515). Both ways now pay the 25, and demolishing a blister no longer costs anything.
- **"Alien plants"** means fungus patches, hive blisters and the map's own plants (puffballs, ferns, spore stalks and the like: obstacles of kind `plant`). Brood buildings already pay their bounties.
- **Clearing a map plant pays a little (owner: "only a little").** Engineers clearing a plant pay nothing (today 20-50 CR) and get 5 CR (tune, at most 8). Rocks and trees are unchanged. Plants grow back slowly and never near VERTX units or buildings (07g_terra.js:10-11), so farming them is slow; a regrown plant pays again.
- **Exploring pays +5 CR for each 1% of the surface map** VERTX see for the first time, counted after the starting view. That is about 500 CR for the whole map (tune).
  - The paid amount is saved, so loading a game never pays twice.
  - The VERTX player sees a small "+5" float text.
- **The computer VERTX** gets the same income. It should burn fungus and scout when it has engineers or troops idle (the builder checks what it does today).

### 8. Gene pool and heart without DNA

Owner: the gene pool upgrade and the heart upgrade should not cost DNA, since DNA means having killed humans.

My calls:
- Gene pool ascension: 280 biomass (was 220 and 60 DNA). The queen still has to be level 5; queen levels also come from hatching, gathering and building.
- Heart ascension: 420 biomass (was 320 and 100 DNA).
- Messages, help pages, README and the hive AI's checks are updated.

### 9. Armory needs ship levels

Owner: armory upgrades need ship levels.

My calls:
- Armory level II of RIFLING, PLATING and NANOMEDS needs ship level II. Level III needs ship level III.
- A locked level shows "NEEDS SHIP LEVEL II" on the ARMORY tab.
- The computer VERTX follows the same rule.
- Campaign perks that grant armory levels still work.
- The campaign planner and saved bases set armory levels directly (07v_front.js:177-179, 214-215). The planner caps them by the planned ship level from now on. Bases saved earlier load as they are.

### 10. Orbital strike and turret pod limits

Owner:
- The orbital strike needs a tech level, "maybe a 3". The turret pod needs "maybe a 2".
- The strike's cooldown should be longer.
- Both can only be aimed where a unit or structure is nearby, so they cannot be dropped anywhere.

My calls:
- STRIKE needs ship level III and POD needs ship level II. MEDVAC is unchanged.
- STRIKE's cooldown goes from 35 to 60 seconds (tune). Its cost stays 80 CR. POD stays 70 CR and 30 seconds.
- "Nearby" means inside the sight radius of one of your live units or structures on the planet. A raider's lingering vision does not count.
  - Outside that, the aim marker turns red, FIRE stays greyed out, and the hint says "TOO FAR FROM YOUR FORCES".
  - The pod also keeps today's rule that it lands off creep.
- The checks go in the shared call that the computer VERTX also uses, so it follows the same limits.
- Meteor defence is exempt from both new rules. A strike aimed at a meteor ring or the seed nest needs no ship level and no nearby forces, as today. Otherwise:
  - a young VERTX world could no longer stop meteors (the planner reaches ship III only with a budget of 1600 or more, 07v_front.js:148, 177);
  - the nest can only be aimed where VERTX sees nothing (07y_planetfall.js:47-48).
  - The cooldown change does apply to it.
- The guided VERTX tutorial lets its STRIKE lesson skip the ship level and says so ("IN A BATTLE THIS NEEDS SHIP LEVEL III"). The range rule stays in force there.
- Help pages, the ORBIT tab and the README are updated.

## Balance

Items 7 and 10 pull VERTX in opposite directions: more income, but strikes and pods later and harder to aim. Before changing anything, run the existing computer-vs-computer checks (`test/balance.js`, `test/hbalance.js` with the VERTX AI, `test/vxai4.js`, `test/hvai4.js`) on a fixed set of seeds and difficulties, and record the win rates and match lengths. After the changes, run the same set and tune the "tune" numbers until the results are close to the recorded ones. Report both sets of results to the owner.

The AIs use unseeded randomness (a map seed fixes only the map), so results do not repeat. Use at least 12 matches per side and difficulty. "Close" means each win rate within 10 percentage points of the recorded one, and the average match length within 15%.

## Testing

- Use the repo's Playwright suites, run with Edge on this PC. Run the ones these changes touch: build, under, input, controls, keybinds, tutv, terra, watch, larva, vxai4, hvai4, planetfall, front, qa_visual, art_ui, smoke and flow. Add checks for each item, for example:
  - zero drones, then 3 drones after 45 s
  - a hit restarts the wait
  - the pixel-size cycle
  - powers visible with troops selected
  - an underhive round trip by tap and by button
  - a box of fences sold together
  - an old save with an open gate loading sealed
  - exploration paying once
  - armory and strike locks
  - a strike refused far from troops
- Screenshots at phone portrait, phone landscape and PC sizes, checked by eye for the new panel.
- PC app: `desktop/test.js` from source and on the packaged app, then a new installer (4.2.0) in Downloads.

## Left to the builder

- Exact tuning numbers, within the balance target above.
- How the three portrait rows split the eight fixed buttons.
- The effect shown while new drones grow.
- The new key for "go down or up".
- Where the "+5" exploration float appears.
- Code structure, within the constraints above.
