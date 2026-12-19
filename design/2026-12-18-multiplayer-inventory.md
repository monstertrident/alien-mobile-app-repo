# Multiplayer inventory

Two read-only surveys of the game code (branch `claude/multiplayer` at 98b12c3), used by [the plan](2026-12-18-multiplayer-plan.md). Tables are cited as A1 to A6 (player actions) and D1 to D7 (what must compute alike). Both come from reading the code, not from running it: the twin test (plan Task 4) has the last word. Line numbers are from 98b12c3 and drift as the code changes; go by function name.

# Part A: player actions

Read-only survey, branch `claude/multiplayer` at 98b12c3. All paths are `src/<file>`; `05`=05_ents.js, `07b`=07b_human.js, `07c`=07c_vxai.js, `07d`=07d_brood.js, `07dir`=07_director.js, `07e`=07e_hiveai.js, `07g`=07g_terra.js, `07h`=07h_build.js, `07i`=07i_elite.js, `07j`=07j_watch.js, `07k`=07k_under.js, `07s`=07s_space.js, `07v`=07v_front.js, `07y`=07y_planetfall.js, `07z`=07z_zero.js, `09`=09_ui.js, `11`=11_screens.js, `12`=12_main.js, `13`=13_test.js.
Everything comes from reading the code; nothing was run. Callers were listed with a text search over all files; "implicit inputs" were also checked with a small call-graph scan (depth 6, message/FX functions skipped).

Facts that apply to every row
- All player input runs outside `update()`: DOM handlers, and `inputTick(dt)` (long press, pad) before the `update(STEP)` loop, 12:138-144.
- **Both bots run inside `update()`**: `aiTurn` 12:93-94. A gate that records only calls from outside `update()` never sees a bot order.
- "inside update = LIVE" means the function is also called inside `update()` in a match with no AI. Those calls must run directly, not be recorded.
- Legend for args: `e`,`b`,`t`,`j` = entity (send id); `[..]` = list of entities.
- Every gated function re-checks cost and rules at execution, except where the row says otherwise.

## A1. GATE LIST

### Both sides

| function(signature) | file:line | side | implicit local inputs | return value used by input callers | also inside update / AI |
|---|---|---|---|---|---|
| `cmdMove(x,y,mode)` | 05:319 | both | SEL only (movableSel 05:318) | none. Callers 09:93 tap, 09:95 right click, 09:130 and 07b:359 retreat | botTick only (13:5). The AIs use `aiMove`/`navOrder` |
| `cmdAttack(t)` | 05:320 | both | SEL | **yes**. 09:90 false -> shows UI.info; 09:95 false -> falls through to cmdGather/cmdMove (see hazard H1) | no |
| `cmdStop(hold)` | 05:322 | both | SEL | none | no |
| `cmdHelpBuild(b)` | 05:324 | both | SEL, **G.pt** (side bug, table 3) | none (09:86 ignores it) | no |
| `terOrder([units],tg,kind)` | 07g:425 | Brood `ovg`, VERTX `dem` | none in the function; `terPick` (uses fogView) picks `tg` before the call. **`tg` is not an entity**: a `MAP.obj` item (send index `tg.i`) or a `G.fungus` node (send its index) | **yes**. terTap 07g:570-572: null -> error toast from `TER.why`; job -> `TER.newJob`, `j.c` in the toast, leaves aim mode | AI: 07c:603, 07e:584 |
| `bldSell(e)` | 07h:147 | both | none (arming `UI.bsA`/NOW is in bldSellAct 07h:225, local) | **yes**. 07h:228-229 refund sum and count -> toast or error sound | AI: 07c:671, 07e:603,608 |
| `bldUp(e)` | 07h:118 | both | none (G.pt only picks messages) | none. 07h:234 shows its toast even when it returns false | AI only through 07h:124,126 |

### Brood

| function(signature) | file:line | implicit local inputs | return value used by input callers | also inside update / AI |
|---|---|---|---|---|
| `cmdGather(n)` | 05:323 | SEL. `n` = `G.fungus` node (send index) | **yes** 09:95 false -> falls through to cmdMove; 09:92 ignores it | no |
| `startBuild(type,x,y)` (underhive types go to `ugStartBuild` 07k:212) | 05:325 | SEL (nearest selected drone, else nearest drone) | **yes** 09:123 true -> clears UI.place and UI.menu | botTick (13:4). Hive AI uses `brBuildAt`/`ugPlace` |
| `layEgg()` | 05:338 | none | none (09:116) | **LIVE**: brUpdate 07d:83 (auto-lay); brLayEgg 07d:147 |
| `scream()` | 05:346 | none | none (09:117) | AI 07e:434, bot |
| `frenzy()` | 05:350 | none | none (09:118) | AI 07e:435, bot |
| `morphLarva(e,caste,quiet)` | 05:249 | none. `e` is picked by the caller from SEL else ENTS (09:126). **Does not check `e.type==='larva'` or `e.dead`** (H2) | none | only through brMorph 07d:394 |
| `brMorph(e,c,quiet)` | 07d:392 | none (checks type, dead, sp) | 07d:632 true -> "COCOON STARTED" toast; 07d:470 ignores it | **LIVE**: updLarva 05:245 (G.autoM); AI 07e:345, 07z:62, bot |
| `buyMut(caste,i)` | 05:356 | none. Caller 11:453 reads UI.evo | none | AI 07e:217,227, bot; 07v:113 (campaign) |
| `buyUpg(k)` | 05:358 | none. Caller 11:453 | none | AI 07e:227, bot; 07v:112 (campaign) |
| `brBuyUp(k,quiet)` | 07d:442 | none | none (07d:631) | AI 07e:227, bot |
| `brUpgradePool(quiet)` | 07d:405 | none | none (07d:461,631) | AI 07e:211, 07y:190, bot |
| `brAscendHeart(quiet)` | 07d:410 | none | none (07d:462,631) | AI 07e:212, 07y:191, bot |
| `brRegrowHeart(x,y,quiet)` | 07d:432 | none (called without x,y) | none (07d:460) | AI 07e:204, bot |
| `brSetAutoLay(m)` (button: `brCycleAutoLay()` 07d:153) | 07d:151 | none | **yes** 07d:458 uses the returned mode for toast and sound. Send the absolute mode, not "cycle" | AI 07e:306,308,560,563, bot |
| `brOrderAscend([list])` | 07d:418 | none (SEL copy is the argument) | **yes** 07d:464 count -> toast | AI 07e:451,454, 07z:57, bot |
| `brOrderReturn([list],x,y)` | 07d:419 | none; the caller computes x,y from the screen centre (CAM, L) 07d:465 | **yes** 07d:465-466 count -> toast and marker | AI 07e:450, bot |
| `brSwell(e,quiet)` | 07d:322 | none | **yes** 07d:472-473 count over SEL brutes -> toast | AI 07e:815 |
| `spAscendList([list])` | 07s:94 | none; caller passes every ready super brood | **yes** 07s:68 count -> toast | AI 07s:123 |
| `spReturnAll(team)` | 07s:100 | none if `team` is an argument; caller passes G.pt (07s:69). Only the Brood screen shows the button (07s:445) | **yes** count -> toast | AI 07s:121 |
| `ugFound(quiet)` | 07k:133 | none | none | AI 07k:518; 07k:567 (campaign) |
| `ugUpgrade(k,quiet)` | 07k:147 | none | none | AI 07k:533,534 |
| `ugGateAct(quiet)` | 07k:152 | none. Builds the gate, or **toggles** open/sealed | none | AI 07k:516,525 |
| `ugSetGuard(m,quiet)` | 07k:158 | none. Callers 07k:401 (pad) and 07k:430 send `G.ugRm>0?0:1` | none | AI 07k:515 |
| `ugMark(i,quiet)` | 07k:186 | none (`i` = cell) | none, but the drag re-reads `G.ug.mk` (H3) | AI 07k:546 |
| `ugUnmark(i)` | 07k:187 | none | none | no |
| `ugSetRoom(cx0,cy0,cx1,cy1,quiet)` | 07k:319 | none | none (07k:394,400) | AI 07k:531 |
| `ugCocoon(e,quiet)` | 07k:233 | none; the caller picks the drone from SEL (07k:438) | **yes** true -> toast | AI 07k:522 |

### VERTX

The outermost functions here read UI fields and change UI fields, so **gate the core in the second column** and leave the outer one as a local pre-check.

| outer function | core to gate (signature, file:line) | implicit local inputs of the outer one | return value used by input callers | core also inside update / AI |
|---|---|---|---|---|
| `hStartBuild(type,x,y,eng)` 07b:259 | `vxBuildAt(type,x,y,[eng],o)` 07dir:46 | **UI.wo** (07b:264), SEL through hEngFor 07b:255 | outer: **yes** 07b:358 true -> clears UI.place/menu. Core: ignored at 07b:264, used for the gate at 07b:270 | AI 07c:296,298,747; 07j:94; bot |
| `hLayWall()` 07b:266 | `vxLayFence(x1,y1,x2,y2,[eng],o)` 07b:178, and `vxBuildAt('gate',..)` | UI.place, px, py, wo, wb, wcells, wn, pwhy; SEL | **yes** 07b:271-275: 0 -> error; n<UI.wn -> credits toast; then moves the cursor on | bot only (07b:601) |
| `hLaunch(px,py)` 07b:290 | `vxLaunch(lx,ly)` 07dir:70 | **G.rally** (shared, table 3); writes UI.strike | **yes** 07b:295 false -> stops silently; toast reads vxDsActive() right after | AI 07c:337, bot |
| `hFire()` 07b:305 | `vxOrb(k,x,y)` 07dir:80 | UI.strike, ax, ay, sok | none for strike/pod | AI 07c:478-485,697, 07y:214,216, bot |
| `hOrb('medevac')` 07b:300 | `vxOrb('medevac')` | none; writes SCR, UI | **yes** 07b:303 `vxOrb()-1` -> toast count (undefined -> "NaN TROOPS") | same as above |
| `hPurge()` 07b:314 | `vxClearStart([units],x,y)` 07b:114 | UI.ax, ay; SEL | **yes** 07b:318-319 zone object -> marker(z.x,z.y), UI.strike=0; null -> error sound | AI 07c:240,246, bot |
| hAct `hbuy` 07b:331-337 | `vxBuy(u)` 07dir:56 | none | none | AI 07c:319, bot |
| hAct `harm` 07b:342 | `vxArmory(k)` 07dir:77 | none | none, but the toast reads `hs.arm[k]` right after (would name the old level) | AI 07c:368, bot |
| hAct `htech` 07b:346 | `vxTech()` 07dir:76 | none | none | AI 07c:367, bot |
| hAct `stim` 07b:348 | `vxStim([list])` 07dir:72 | SEL is the argument | **yes** 07b:349-350 count -> toast | AI 07c:461, bot |
| `jeepLoadAct()` 07j:213, `watchTapOwn(e)` 07j:222, pad 07j:225 | `jeepLoad(j,[units])` 07j:125 (`j` may be null) | SEL | **yes**: count -> toast, "THE JEEP IS FULL" when 0/undefined; the loop at 07j:214 re-reads `e.jb` (H4) | AI 07c:763 |
| `jeepLoadAct()` | `jeepCall(j)` 07j:129 | SEL | **yes** count | no |
| `jeepUnloadAct()` 07j:219 | `jeepUnload(j)` 07j:130 | SEL | **yes** count -> toast | AI 07c:756,758 |
| `watchUpAct()` 07j:210 | `watchUp(e)` 07j:102 | SEL | none | AI 07c:748 |
| `watchUpAct()` | `jeepUp(e)` 07j:110 | SEL | none | AI 07c:749 |
| ACTS.spbuy 07s:70 | `spBuyWarhawk()` 07s:81 | none | **yes** 07s:75 entity -> toast uses `w.stance` | AI 07c:369, 07s:125 |
| ACTS.spst 07s:76 | `spSetStance(e or 'all',st)` 07s:84 | none. The single-ship button computes the opposite of `e.stance` at press time, so the argument is absolute (good) | count picks the sound only | AI 07c:493, 07s:126 |

Note on `vxBuildAt`/`vxLayFence`: they do not check that the engineers in the list are still alive; with a 0.2 s delay a site can be paid for and placed with nobody assigned. Filter dead / wrong side / wrong type when the order is decoded.

## A2. INLINE MUTATIONS

| file:line | action / case | what it changes | suggested function |
|---|---|---|---|
| 09:82 | tapWorld while UI.rally | `G.rally={x,y}` | `setRally(x,y)` (store per side, table 3) |
| 09:115 | `rallyclr` | `G.rally=null` | `setRally(null)` |
| 09:125 | `morph` long press | toggles `G.autoM` | `setAutoMorph(caste or '')`, absolute value |
| 07d:469 | ACTS.morph long press (super broods) | toggles `G.autoM` | same `setAutoMorph` |
| 09:126 and 07d:470, 07d:632 | `morph` tap / evolve screen MORPH | not a mutation itself, but the larva is chosen at press time | `ordMorph(caste)`: choose the larva (order's SEL, else first) at execution, then brMorph |
| 09:128 | `gather` button | selected drones: `st`, `node=nearestNode`, `ptx` | `cmdGatherNear()` |
| 07b:338 | `hrem` (remove from manifest) | `hs.man.splice(i,1)`, `hs.cr+=HCOST[u]` | `vxRefund(i,u)`; send the type too, indexes shift on quick taps |
| 07b:351-353 | `hrepair` | selected engineers: `site=b`, `ptx` | `cmdRepair(b)` |
| 07h:235-237 | bldFixAct (`bfix`) | engineers from hEngFor: `site`, `ord`, `tgt`, `ptx` | `bldFix(b,[eng])` |
| 07k:435 | `ugclr` | loop of ugUnmark over all marks | `ugClearMarks()` (one order) |
| 07k:436 | `ugerx` | `G.ug.er=null`, `UG.slK=''`, every egg `es=-1` | `ugClearRoom()` |
| 07k:439 | `ugjob` | selected hivelings: `jp`, `hj`, `st`, `site`, `ord`, `hT`, and ugHivDrop | `ugSetJob(j)` |
| 07k:397-398 | ugDragCell / ugDragMove | one ugMark/ugUnmark per cell during the drag (H3) | `ugMarkCells([i..],un)` once at drag end |
| 07d:472 | ACTS.titan | loop of brSwell per selected brute | `brSwellSel()` (optional, saves orders) |
| 07h:228 | bldSellAct | loop of bldSell per selected structure | `bldSellList([..])` (optional) |
| 07j:214 | jeepLoadAct | loop over jeeps that re-reads `e.jb` (H4) | `jeepLoadSel()` (required if more than one jeep) |
| 09:133, 09:135, 09f_keys.js:104 | `tpause`, `speed`, keys 1/2/3 (kbRun writes `G.spd` **without going through doAct**) | `G.tp`, `G.spd` | block, table 6 |
| 12:143 | frame loop | `G.tp`, `G.paused` from SCR | table 6 |

Not battle state, can stay inline: `G.tutMoved` (09:90,93,95), `G.tutTog` (09:57), tutorial fields, `e.sel` (selectOnly, selToggle), `G.slot`.
Screens checked: ship/HQ, evolve, sky, underhive view. They only send the acts above. `evoStats` 11:383 and `brEvoStats` 07d:627 change `G.mut`/`G.up`/`brU()` and EFF **during drawing** and put them back in the same call; safe for lockstep as long as nothing in between throws past the catch.

## A3. SIDE BUGS

| file:line | function | what goes wrong | suggested fix |
|---|---|---|---|
| 05:324 | `cmdHelpBuild` | `G.pt` picks engineer or drone, and whether `st='build'` is set. On the other PC nothing happens, so the two sims differ at once | use `b.t` instead of `G.pt` |
| 09:82,115 + 05:256 | rally set/clear, read by `hatchCaste` | one shared `G.rally`. `hatchCaste` uses it only when `!G.pt`, so on the VERTX PC new Brood fighters stay home. It also draws random numbers only in that branch. VERTX setting a rally moves Brood's | rally per side (for example `G.rally` Brood, `G.h.rally` VERTX); test the Brood one without `G.pt` |
| 07b:294,298; 07s:102; 10_render.js:26 | hLaunch, hPickDrop, `spDropPt(0)`, rally flag drawing | read the same shared `G.rally`: ships would launch to the Brood's rally; each player sees the other's flag | same split; draw only the local side's |
| 07h:204 | `bldSelList` (used by bldSellAct 225, bldUpAct 232, bldFixAct 235) | filters `e.t===G.pt` and `MODE==='game'`: empty list on the other PC | gate `bldSell(e)`, `bldUp(e)`, `bldFix(b,[eng])`, never the `*Act` functions |
| 07d:457, 07h:246, 07i:207, 07j:200,222,225, 07k:393,401,430, 07g:546-547,568, 09:108 | `inG()` and other guards in ACTS, taps and pad handlers | return at once when `G.pt` is the other side | never gate a handler; gate only table 1 functions |
| 07s:69 | ACTS.spret -> `spReturnAll(G.pt)` | right only while the team travels as an argument | gate `spReturnAll(team)`; check team = order's side |
| 05:304,318 and all table 1 functions | `canCmd`/`movableSel`, `bldSell`, `bldUp`, `spSetStance` ... | no side check anywhere: an order naming an enemy entity would be obeyed (VERTX units are always "commandable") | when decoding: drop dead or enemy entities, except the target of cmdAttack |

Same kind of fault, outside table 1 (found on the way, in rule code that runs in `update()`):

| file:line | function | what goes wrong | suggested fix |
|---|---|---|---|
| 07k:493, used at 07k:112 | `ugVxAI()` | true when `G.pt===0`: on the Brood PC VERTX troops can be stopped at the shaft (ugVxHold), on the VERTX PC not. **Certain desync once the underhive is used** | false in multiplayer |
| 12:93 | `aiTurn` | hive AI runs on the VERTX PC, VERTX AI on the Brood PC | skip in multiplayer |
| 07s:143, 07i:192 | `spAiTurn`, `elAI` | run for the side that is not local | skip in multiplayer |
| 07dir:42 | `vxHQ()` | writes the cache `G.hq` when called from screens and buttons (07b:279,283,293,298,327,359,503), outside update. Rare: after the cached post is lost while another is still being built, the two PCs can settle on different posts (hBuildDone 07b:234 also calls it). `spDropPt(1)` and the Commander's home read it | let screens use a pure lookup, or clear/recompute `G.hq` only in update |
| 12:102-105 | `endMatch(won)`, `G.won` | relative to the local side | do not put in the checksum |

Local feedback that also needs the order's side (not muted by `G.aiq`): `marker()`, `sfx()` without a position, `ping()`, `shake()`. Without a fix a player hears the opponent's clicks and **sees the opponent's move and attack markers** (cmdMove, cmdAttack, cmdGather, startBuild, hLayWall ...). `cmdMove` from 'retreat' is followed by `selectOnly(keep)` in the handler, which clears UI.menu/info and can move the camera: keep it in the handler.

Fields inside G (or S) written on one PC only; leave them out of the checksum: `G.h.hitT`, `G.qAlertT`, `G.bAlertT` (05:141-144, 07b:228-231), `G.dropWT` (07dir:54), `G.dryW` (12:86-91), `G.brWtT` (07d:99), `G.brTiW` (07d:93), sky `S.alertT` (07s:277+), `G.fogX`/`G.fogG`, `G.won`, tutorial fields, `e.sel`. I found no rule that reads them, but searched only `hitT`, `qAlertT`, `bAlertT`.

## A4. BOTS

Where they run: inside `update()` with `G.aiq=1`, every 0.5 s of game time. To test the gate, call them after the update loop (as input), with their own random generator: both use `Math.random`, `rr`, `pick`.
A bot tick is 0.5 s apart and an order takes 0.2 s, so a repeat in the *next* tick is rare; the trouble is several orders in the *same* tick.

### botTick, Brood (13:6-52)

| line | gated function | inline mutation | return value / immediate re-read with a delayed gate |
|---|---|---|---|
| 13:4 | `startBuild` (botBuild; selection emptied before, restored after) | SEL only | returned, then ignored. 13:13-19 can send sac + pool + pit + tower from the same `G.bio`: the extra ones are refused at execution. Harmless |
| 13:5 | `cmdMove` (botCmd: select, order, deselect) | SEL only | none. Works only if the gate copies SEL at call time |
| 13:9 | `brRegrowHeart` | - | re-reads G.heart: still dead this tick, next tick fine |
| 13:21-22 | `brUpgradePool(1)`, `brAscendHeart(1)` | - | none |
| 13:24-25 | `buyMut`, `buyUpg` | `B.ev++` | both can be sent with the same DNA; the second is refused but `B.ev` moved on, so that gene is skipped until its next turn. Slightly wrong order |
| 13:27 | `brBuyUp(k,1)` | `B.ru++` | same, harmless |
| 13:30 | `brSetAutoLay(bool)` | - | sent **every** tick: 2 orders/s. Send only on change |
| 13:31 | `brStartUltra(lv0,1)` (07d:395), **not** brMorph: needs the gate too, or use `brMorph(lv0,'ultra',true)` | - | none, but 13:37 can pick the same larva in this tick; brMorph refuses it at execution |
| **13:37** | `brMorph(e,c,true)` | - | **`cnt[c]++` only on true, and G.bio is re-read per larva.** With a delayed gate the count never moves: all larvae get the same caste, and more orders than biomass allows. Wrong orders. Fix: keep local `bio` and `cnt` estimates |
| 13:40 | `scream`, `frenzy` | - | none |
| 13:43-44 | `brOrderAscend`, `brOrderReturn` | - | none |
| **13:51-52** | none | **queen: `q.ord`, `tx`, `ty`, `ptx`** (retreat, go home) | must become an order: select queen + `cmdMove` |
| 13:6 | - | `G.botS` memory inside G | keep outside G, else the checksum and saves differ |

### hBot, VERTX (07b:539-597)

| line | gated function | inline mutation | return value / immediate re-read with a delayed gate |
|---|---|---|---|
| 07b:549-550 | `vxTech`, `vxArmory` | - | same credits seen twice; refused at execution. Harmless |
| 07b:558-559 | `vxBuy`, up to 5 per tick | - | re-reads `hs.cr` and `hLoad()` each time, sees old values: buys past 6 seats or credits are refused. In a surge the "stop at 3 seats" test does not work. Harmless |
| 07b:564 | `vxLaunch(...vxDropFix())` | `B.launches++` on true | test counter stays 0; also launches one tick later |
| **07b:572-573** | `vxClearStart([..],x,y)` | `B.zid=z.id` | **zid is never set, so `act` stays null**: the same zone is ordered again every 0.5 s (no extra zones, vxZoneAt finds the first one), it is never reinforced (line 573) and not defended, and section 5 (07b:590-593) sends the army to other targets. Clearing can stall, so no command post. Fix: find the bot's zone by position |
| 07b:575, 582 | `vxBuildAt` | `c.py=1` (07b:580) | none. `idle` is computed once per tick, so one engineer can get two sites (already so today) |
| 07b:600-602 (hBotWall) | `vxLayFence` x2, `vxBuildAt('gate')` | `c.bw=1` (07b:578) | none. If refused at execution, `bw` stays set and that wall is never built |
| 07b:578, 580 | - | **`c.bw`, `c.py` on entities**, `G.hbot` | bot memory inside battle state: move to a private map |
| **07b:584** | none | **`idle[0].site=b`** (repair) | must use the new `cmdRepair(b)` / `bldFix(b,[eng])` |
| 07b:590-593 | **`aiMove([list],x,y)`** 05:306 (not cmdMove) | - | none. aiMove needs to be gated with a list argument, or replaced by select + `cmdMove`; aiMove skips units already on their way (36 px), cmdMove restarts them |
| 07b:595-596 | `vxOrb('medevac')`, `vxOrb('strike',x,y)` | - | none |
| 07b:597 | `vxStim([list])` | - | none |
| 07b:598 (hBotNear) | none | none | pure |

The bots never call the player functions hStartBuild, hLayWall, hLaunch, hFire, hOrb, hPurge, so a bot match does not test those wrappers.

## A5. COVERAGE: never triggered by either bot

| group | functions |
|---|---|
| both sides | `cmdAttack`, `cmdStop`, `cmdHelpBuild`, `terOrder` (both kinds), `bldSell`, `bldUp` |
| Brood | `cmdGather`, `layEgg` as an order (only auto-lay), `morphLarva` directly, `brSwell`, `spAscendList`, `spReturnAll` as an order, `ugStartBuild` (all chambers; startBuild itself is used for sac, pool, pit, tower only) |
| underhive | all: `ugFound`, `ugUpgrade`, `ugGateAct`, `ugSetGuard`, `ugMark`, `ugUnmark`, `ugSetRoom`, `ugCocoon` |
| VERTX | `jeepLoad`, `jeepCall`, `jeepUnload`, `watchUp`, `jeepUp`, `vxOrb('pod')`, `spBuyWarhawk`, `spSetStance`; the bot buys no jeep and builds no watch tower |
| new functions from table 2 | `setRally`, `setAutoMorph`, `cmdGatherNear`, `vxRefund`, `cmdRepair`/`bldFix` (unless the bot's repair uses it), `ugClearMarks`, `ugClearRoom`, `ugSetJob`, `ugMarkCells` |
| only in some matches | `brRegrowHeart` (heart dead), `brUpgradePool`, `brAscendHeart`, `brBuyUp`, `brStartUltra`, `brOrderAscend`, `brOrderReturn` (late game), `scream`, `frenzy`, `vxStim`, `vxOrb('medevac')` |

With `G.bot` set, `spAiTurn` (07s:143) does ascend/return/warhawk calls inside update, so those look covered but do not pass the gate. An extra scripted test is needed for everything above.

## A6. HIDE OR BLOCK IN MULTIPLAYER

| what | file:line | note |
|---|---|---|
| tactical pause | 09:133 action; wrapper 07v:429; button 09:335; keys 09f_keys.js:17 (Space) and :41 (P); pad START 09b_pad.js:32; read in 12:143-144 and 10_render.js:29,43 | must not set `G.tp` |
| game speed | 09:135 action; button 09:336; **keys 1/2/3 at 09f_keys.js:104 write `G.spd` directly**; used 12:144 | force 1 |
| **any open screen stops the battle** | 12:143 `live=!SCR \|\| SCR==='sky'` | ship, evolve, pause, options, help, keys, update log all freeze update(). In multiplayer the sim must run under every screen. The catch-up limit (10 steps, then `acc=0`) at 12:144 must not drop time |
| pause menu | 09:132 (sets SCR and autosaves); Esc 09:221; pad SELECT 09b_pad.js:32; screen 11:337-348 | keep RESUME, OPTIONS, HELP, KEYBINDS; replace QUIT (11:447 -> goTitle 11:410, autosaves) with surrender/leave |
| pause in background | `bgPause` 12:107, called at 12:115, 171 (visibilitychange), 172 (pagehide) | opens the pause screen and saves; a hidden browser tab also slows the frame timer |
| saves | autosave 08_save.js:81, checkpoint :82, saveTo :78; calls 12:52, 62, 173, 09:132, 11:410, 11:416 | would overwrite the player's own slots; note the code skips saves when G.bot or G.over |
| save/load buttons | 11:443 save, 444-445 save as, 437 load, 454 retry (end screen 11:407) | hide; end screen CONTINUE 11:455 -> back to the lobby |
| tutorial | tutWant 12:48 and 09:297; tutTick 12:88 (in update) and 09:301; tutHoldAI 09:299; tutEnd 09:300 (writes `G.vxHold`); buttons 09:136-137; tutShip 11:336 | force `G.tut=-1`; `vxHold` would differ per side |
| head-start scan | newMatch 12:50 (`G.pre` for side 1), preRun 12:59-62 | only the VERTX player gets it, and the hive AI plays it: both PCs must start the same way |
| AI turns | 12:93-94, 07s:143, 07i:191-196, 07k:493 | off |
| `#dread` test flag | elHash 07i:186-188 reads `location.hash` | differs per PC: ignore in multiplayer |
| DOMINION | `eliteDominion()` 07i:108; ACTS 07i:207; key G, pad R3 | only with an Empress (campaign or #dread); cannot occur in a plain battle |
| reinforcements | `rfcall` 07u_campaign.js:936, button :445, key :343, through `bup` 07h:245 (only `G.cmp`) | campaign only |
| front phases | `frauto`, `frok`, `frinfo` 07v:425-427; keys 09f_keys.js:22; frontFrame 12:143, 07v:413-416 (sets `G.tp`) | campaign only |
| meteor aim | `pfTap` 07y:130 (tap hook 09:79), `pfsel` 07y:127, `pfAim` 07y:52 | campaign only (needs `G.fr.met`) |
| world view | `wv*` acts 07w_view.js:309-318 | campaign map only; `back` is wrapped there (07w_view.js:318) |
| zero hour info | `zhinfo` 07z:72 | toast only, safe to keep |
| campaign end hooks | cmpOnBattleEnd 12:106, cmpEndContinue 11:455 | no campaign state in multiplayer |

## A7. Hazards that come only from the 0.2 s delay

| id | where | problem | fix |
|---|---|---|---|
| H1 | 09:95 rightClick (also 09:90) | a gated `cmdAttack` / `cmdGather` returns undefined -> falls through and sends `cmdMove(amove)` to the same spot: **every right-click attack or gather is overwritten by a move** | the gate returns a truthy value, or decide locally first (`movableSel().some(canHit)`) |
| H2 | 09:126 + 05:249 | two quick taps on a caste pick the same larva; morphLarva does not check the type, so the second order **pays again and restarts the cocoon** (or changes its caste) | `ordMorph(caste)` through brMorph |
| H3 | 07k:397-398, ugNextTo 07k:179 | a dig mark needs a neighbour that is dug or **already marked**. During a drag earlier marks are not applied yet: only the first ring is accepted, and the same cell is sent again and again | collect cells, one order at drag end, apply in order |
| H4 | 07j:214 | with several jeeps selected, `rest` is filtered by `e.jb`, which is not set yet: every jeep gets every soldier, and later jeeps take them from the first (jeepLoad skips only `e.jb===j`) | one order, loop inside it |
| H5 | 09:123, 07b:358, 07b:270-276, 07g:571, 07j:216,222, 07d:464-466,473, 07s:68-75, 07b:303,318,350 | success toast, marker or leaving placement mode depends on the return value | do feedback from the local pre-check (`canBuildAt`, `hPlaceCheck`, `terWhy` ...), never from the return |
| H6 | toggles: `brCycleAutoLay`, `ugGateAct`, `ugSetGuard`, auto-morph, dig tap 07k:393 | two quick presses both read the old state: the argument is computed twice the same (no toggle back) or the toggle flips twice | send absolute values; add an absolute `ugSetSeal(s)` |

# Part D: what must compute alike

Read-only survey, branch `claude/multiplayer` at 98b12c3. File names are short: `05:256` = `src/05_ents.js` line 256.
Method: parsed all of `src/` into one scope, built a call graph from `update`, listed every random / `G.pt` / local-state
hit in it, then read the code of each hit. Nothing was run in a browser, so nothing here is proven by two running games.

File keys: 05 ents, 06 fx, 07 director, 07b human, 07c vxai, 07d brood, 07e hiveai, 07f fog, 07g terra, 07h build,
07i elite, 07j watch, 07k under, 07s space, 07u campaign, 07v front, 07w view, 07y planetfall, 07z zero, 08 save,
04b nav, 12 main.

Update order (12:72): timers, gridBuild, updEnt for every entity, physics, projUpd, particles, fogTick, then (if not over)
elUpdate, queenTick, brUpdate, ugUpdate, vxCore, vxUpdate, spUpdate, cmpReinforceTick, aiTurn, frontTick, wvSeeTick,
matchCheck, then zhTick, terUpdate, creep, block rebuild, dead-entity sweep, dryCheck, tutTick.

## D1. Randomness

Counts are call sites of `Math.random`, `rr`, `ri`, `pick` in code a plain battle can reach.

| File | Sites | RULE | COSMETIC | AI | RULE sites (function:line) |
|---|---|---|---|---|---|
| 05 | 34 | 18 | 16 | 0 | mkEnt:12-13 (`an`,`cd`,`scan`), steerFeel:46, goPlan:56, goTo:91,104, routeTo:118, updCombat:225, updLarva:248 x3, hatchCaste:256, layEgg:343 x3, physics:374 x2 |
| 06 | 66 | 1 | 65 | 0 | fireProj:13 (splash aim, `rr(-2,2)`) |
| 07 | 25 | 3 | 22 | 0 | updDropship:104 (troop x), humanIdle:110 x2 |
| 07b | 18 | 0 | 18 | 0 | none |
| 07d | 47 | 7 | 40 | 0 | brHatchTime:139, brFlee:200, brRoyal:221, brBorer:274, brTitan:344, brLob:353 x2 |
| 07g | 62 | 1 | 61 | 0 | terBurst:502 (skitter spawn angle) |
| 07h | 38 | 0 | 38 | 0 | none |
| 07i | 17 | 0 | 15 | 2 | none (elAI:194, elCmdAI:200 are AI) |
| 07j | 21 | 1 | 20 | 0 | watchGar:182 (garrison cooldown) |
| 07k | 40 | 14 | 26 | 0 | ugPass:115-117 x7, ugHivSpawn:235, ugHiv:241,245, ugHivRest:281 x4 |
| 07s | 100 | 24 | 76 | 0 | spBuyWarhawk:82, spDescend:98 x2, spDropPt:102-103, spArrive:161 x2, spHawkDown:182 x2, spAim:201 x2, spIdle:210 x4, spReaver:213,219 x2, spLancer:222, spUltra:234, spHawk:246,252, spAegis:257, spMother:273 |
| **Total** | **468** | **69** | **397** | **2** | 38 functions hold all 69 |

Not counted: 97 more sites in 07u, 07v, 07y, 08, 02 (campaign, front, planetfall, saves, audio), which a plain battle does
not run; and the AI / draw functions outside `update`. No random use at all in 04_world, 04b, 07f, 07z.

**Default for `rr/ri/pick`: leave them COSMETIC (`Math.random`).** Changing the rule sites is 69 edits; changing the cosmetic
sites is 397. Cosmetic calls are also skipped by `RUN`, `G.pre`, and fog/screen checks, so they must never draw from the
seeded generator. Suggest `gr()`, `grr(a,b)`, `gri`, `gpick`, with the state in `G`.

Functions with RULE and COSMETIC random calls in the same body (edit by call, not by function), 11:
layEgg 05:343/344, updDropship 07:104/101-102, brLob 07d:353/356, terBurst 07g:502/506, ugHiv 07k:241,245/254-259,
spBuyWarhawk 07s:82/83, spReaver 213,219/218, spLancer 222/226-228, spUltra 234/239, spHawk 246,252/243,247,254,
spMother 273 (`cd*rr(.9,1.1)` RULE; `Math.random()<.3` sound on the same line COSMETIC)/261-267.

Traps:

| Trap | Where | Why it matters |
|---|---|---|
| `e.an` looks like animation but is a RULE | set 05:12; read in updEnt as `((e.an*4)\|0)%2===0&&inPool(...)` (05:198) | decides which ticks acid pools hurt and slow; must be seeded |
| `serEnt` calls `mkEnt` for a template, once per type per page | 08:49 (`ETPL`) | if `mkEnt` draws from the seeded generator, the first autosave, checkpoint or resync save on ONE PC advances it there only. Save and restore the generator state around it, or build the template without random numbers |
| `hatchCaste` draws a rule number only on the local brood's PC | 05:256 | see table 2 row 1 |
| `fireProj` runs its random call only when a pool slot is free | 06:12-13 | equal if the pools are equal (table 4) |
| Order code uses rule randomness too (layEgg, brHatchTime, spBuyWarhawk, spDescend, spDropPt, goPlan, mkEnt via spawn) | as above | orders must run at the same step and in the same sequence on both PCs |

## D2. `G.pt` in rules

117 reads are reachable. Almost all only choose a message, sound or marker and can stay. These do more.

| # | File:line | Function | What it decides | Must become |
|---|---|---|---|---|
| 1 | 05:256 | hatchCaste | `G.rally&&!G.pt`: a hatched unit walks to the rally point (and one random draw) | `G.rally` && brood side is human |
| 2 | 12:93-94 | aiTurn | which side's AI runs | no call for a human side (neither in multiplayer) |
| 3 | 07s:143 | spUpdate | `t!==G.pt\|\|G.bot`: which side gets `spAiTurn` | only sides that are not human |
| 4 | 07c:76 | vxaOwnsSpace | `G.pt===0`: the VERTX AI owns orbit | false when VERTX is human |
| 5 | 07e:86 | hvOwnsSpace | `G.pt===1`: the hive AI owns orbit | false when the brood is human |
| 6 | 07k:493, used 112 | ugVxAI in ugPass | on the brood's PC, VERTX troops wait at the mound mouth as a group (`ugVxHold`) | false when VERTX is human |
| 7 | 07i:192 | elAI | Dominion and Commander AI | only non-human sides. Unreachable in a plain battle (`G.el` unset, 07i:163) |
| 8 | 05:153-165 | vxLost, broodLost | `G.stats.kills` / `lost` swap by viewpoint. DNA, XP, credits are the same on both | keep local and leave out of the checksum, or count per side |
| 9 | 12:100-107 | matchCheck, endMatch | `G.won` (from the local side's view). `G.over` is equal | fine as is; leave `won` out of the checksum |
| 10 | 12:89 | dryCheck | sets `G.dryW` only for the brood player | leave out of the checksum |
| 11 | 07b:93 | vxBrief | `G.h.brief`, `briefT` advance only for the VERTX player | leave out of the checksum |
| 12 | 07f:18 | fogView | local view, ghosts, `G.fogX`, `G.fogG` | fine as is; leave out of the checksum (tables 5, 6) |
| 13 | 05:137 to hurtAlert, 07b:228; 07:54; 07d:93,99; 07s:279 | alert throttles | `G.qAlertT/dAlertT/bAlertT`, `G.dropWT`, `G.brTiW`, `G.brWtT`, `G.space.alertT` differ per PC. No rule reads them | leave out of the checksum |
| 14 | 05 cmdHelpBuild; 07h:204 bldSelList; 09_ui:63 isArmy | order side | which units an order takes (`engineer` or `drone`, own buildings, own army) | the acting side of the order |

Rows 3-5 belong together. **Today they cancel out:** on the brood's PC `spAiTurn(1)` returns because `vxaOwnsSpace()` is true,
and on the VERTX PC `spAiTurn(0)` returns because `hvOwnsSpace()` is true. If only the two `OwnsSpace` helpers are changed
(design 5.5 names only those), the orbit AI starts on each PC for the opposite side. Change 07s:143 in the same edit.

No effect in a plain battle: 07u (`G.cmp`, `G.rf` null), 07v (`G.fr` null), 07y (`G.fr.met`), wvSeeTick 07w:296 (needs `G.cmp`),
tutHoldAI 09_ui:299 (`G.tut` is -1), zhTick `vx` 07z:37 (text only).

## D3. Local state in rules

| # | File:line | Function | Local state | What it decides | Must become |
|---|---|---|---|---|---|
| 1 | 07d:136, rule reader 157 | brCounts, brAutoWait | `NOW` in the cache key (with `G.t`) | egg and larva counts for AUTO-LAY. Fresh inside a step because `G.t` moved. An order run between steps can get a cached count on one PC and a fresh one on the other, depending on when that PC drew a frame | set `BRCN.t=-1` before every step and every order (07d also does this in brOnHatch) |
| 2 | 12:138-144 | tick | real time, `G.spd`, `SCR`, `G.tp`, `G.paused`; at most 10 steps a frame, then `acc=0` throws time away | how many steps run | replace by the lockstep driver; menus must not stop steps |
| 3 | 12 runFrame, bgPause | frame loop | a gap over 1.2 s opens the pause screen and autosaves | stops the simulation | off in multiplayer |
| 4 | 07z:25, 36; 12:72 | zhOK, zhTick, update | `G.pre`, `G.tut` | ZERO HOUR clock; `G.stats.time` only advances when `!G.pre` | `G.pre=null`, `G.tut=-1` on both. `G.stats.time` is a RULE value: share it and put it in the checksum |
| 5 | 07s:283 | spHurt | `MODE`, `SCR`, `G.bot` | opens the SKY screen on that PC | fine only if steps ignore `SCR` (row 2) |
| 6 | 07i:187-188 | elHash | `location.hash` contains `dread` | adds an Empress and a citadel on that PC | skip in multiplayer |
| 7 | 07b:232 | hHurt | `inView` (camera) | only whether `G.dAlertT` is set | leave `dAlertT` out of the checksum |
| 8 | 11_screens:385-386; 07d:629 | evoStats, brEvoStats (drawing) | open EVOLVE panel | raises `G.mut`/`G.up`/`G.brUp` for a moment, calls `recalcEff`, puts them back. Same final numbers. If the middle throws, the raised value stays | acceptable; safer with `finally` |
| 9 | order code: movableSel, cmdMove, cmdAttack, cmdStop, cmdGather, cmdHelpBuild, startBuild | orders | `SEL`, `e.sel`, `UI.*` | who gets the order | design 5.4 already swaps the selection in |

Checked and cosmetic only: `RUN` (07d:293,326,359; 07i:121,176; 07k:344), `NOW` in vxArc, spMother:263, spSfx; `CAM`/`L`/`ZM` in
spMother:264; `AU`/`CAM` in terSfx; `OPT.shake`. Writes to `SEL`/`UI` in update:85-87, spUnsel, bldRemove, jeepBoard, endMatch
do not feed back. `e.sel` is copied by morphLarva, brTitanHatch, brStartUltra, so leave it out of the checksum. `G.aiq` and
`G.bot` must be 0.

## D4. Module state not reset by `deserialize()` / `newG()`

RULE rows first.

| # | File:line | Name | Why host and guest differ | Reset |
|---|---|---|---|---|
| 1 | 04b:42-43, 304 | `NV.bud`, `NV.ft` | path budget carries over, can be negative after the pre-sim; decides which step a unit gets its path | `NV.bud=NAVB; NV.ft=-1` |
| 2 | 04b:43, 214-217 | `NV.flds` (6 flow fields) | cleared only when the map size changes. Old fields never match (`ver` differs) but keep a high `t`, so the new battle's own fields are evicted first; more rebuilds, other budget use | `NV.flds.length=0` |
| 3 | 04b:43 | `NV.gid`, `NV.grp` | `grp` is cleared by navEnsure on a new map; `gid` is not (only compared, harmless, but `e.grp` would differ in a checksum) | `NV.gid=1; NV.grp.clear()` |
| 4 | 06:10-12 | `qHead` | fxReset clears the shots, not the head. Slot order decides the order of hits in one step | `qHead=0` |
| 5 | 07s:305-307 | `spQH` | same, for orbit shots | `spQH=0` |
| 6 | 07s:44, 48-49, 272-273 | `SPTU[i].a` (mothership turret angle) | spInit resets `t` and `cd`, not `a`. Shots need `abs(da)<.5` and start from `a`, so fire times differ | `a=Math.PI; cd=0; t=null; f=0` |
| 7 | 07d:58, 84-99, 224 | `BRT`, `BRA`, `BRRN` | 0.2 s brood sweep phase, its collected time, royal count for escort spacing. Never reset by any load | all `0` |
| 8 | 07k:50, 338 | `UG.aT` | acid and sump damage phase; ugSync resets its neighbours but not this | `UG.aT=0` |
| 9 | 07f:19-26, 42 | `FOG` (phase `t`, `crT`) | rebuilt on first use by G identity. If a draw call comes first on one PC and step 1 on the other, the creep-sight refresh (1 s) is shifted | call `fogInit()` at the end of the load on both, after `G.pt` is set and `fogX/fogG` handled |
| 10 | 07i:46-58, 73-74 | `HBLD` costs through elDiscApply | a COMMANDER DISCOUNT from an earlier front battle in the same session stays in `HBLD`. elSync undoes it only when called; a load does not call `elInit` (07b:85 runs in newMatch only), and elUpdate returns early without `G.el` | call `elSync()` on both after the load |
| 11 | 07d:125, 135 | `BRRM`, `BRCN` | keyed by `G` and `G.t`, so a new `G` is safe | set `t=-1` anyway |
| 12 | 12:109 | `acc`, `lastTs` | leftover frame time | `0`, or unused by the lockstep driver |
| 13 | 08:38, 49 | `ETPL` | template `cd` is random and made once per page, so it decides which entities omit `cd` from the save (table 5 row 1) | fixed template (no random numbers) |
| 14 | 07k:50, 123, 358 | `UG.raidT`, `UG.xT` | raid message throttle; how often `G.ug.vx` is packed | `0`; leave `G.ug.vx` out of the checksum |

Checked, reset correctly or harmless: `TER` (terReset 07g:107 sets `acc`, `fires`, `bl`, `splits`, `cp`; runs in every newG), `TERP`,
`VXU` (07b:83), `BLDU` (07h:160), `WU` (07j:141), `EL` lists and timers (07i:50), other `UG` fields (07k:58-61), `EFF` (recalcEff
deletes and rebuilds every key), `FRM` (rebuilt by frontEff inside recalcEff), `SPE` (rebuilt each step), `SPX` (restored in `finally`),
`GHEAD`/`GNEXT` (each step), `CREEP`, `BLK` (full rebuild on load), `NOISE` (from the seed), `NV.ver` (compared for equality only),
`HVA` and other AI memory (not run). Cosmetic pool heads: pHead, dHead, ftH, bmH, rgH, mkH, pgH, vxbH, spPH, spBH, spRH, spFH, spOH.
In flight at load time: `QL` and `SQL` pools are cleared by fxReset / spFxReset, so shots vanish on both PCs.

Suggested single call, at the very end of the multiplayer load, same on host and guest and on every resync:

```js
function mpReset(){ // after deserialize(), with G.pt, G.mode, G.bot=0, G.aiq=0, G.tut=-1, G.pre=null, G.spd=1 already set
 NV.flds.length=0;NV.bud=NAVB;NV.ft=-1;NV.grp.clear();NV.gid=1;qHead=0;spQH=0;acc=0;
 for(const t of SPTU){t.a=Math.PI;t.cd=0;t.t=null;t.f=0}
 BRT=BRA=BRRN=0;BRCN.t=BRRM.t=-1;UG.aT=UG.xT=UG.raidT=0;elSync();
 fogInit(); /* then set the generator state from the message, last */ }
```

## D5. What the load changes

### Unequal (a problem)

| # | Where | What | Fix |
|---|---|---|---|
| 1 | 05:12-13, 08:37, 49, 68-69 | `an` and `scan` are never saved, `cd` is left out when it equals the template; `deserialize` fills them from `mkEnt`'s random numbers, so each PC gets its own | seed the generator to the same value before `deserialize` on both, use it in `mkEnt`, and set the battle's generator state after the load |
| 2 | 08:53-57, 63-64 | `G.pt`, `G.mode`, `G.slot`, `G.spd`, `G.tut`, `G.tutX`, camera come from the host | set them locally after the load |
| 3 | 07f:21-24, 57 | `G.fogX`, `G.fogG` are the HOST's explored map and remembered enemy buildings. The guest would start with the enemy's map | guest deletes both before `fogInit()`; on a resync each PC keeps its own |
| 4 | 05:153-165 | `G.stats.kills/lost` are the host's view | swap for the guest, or count per side |
| 5 | table 4 | module state | `mpReset()` |

### Equal if both PCs reload (fine; the design has the host reload too)

| What is lost or changed | Where |
|---|---|
| Shots in flight, planet and orbit | fxReset 12:21, spFxReset |
| Velocities, paths and all path fields (`ESKIP`, plus navSaveSkip's pend, brk, otg, eng, eT, fld, grp, stF and others) | 08:37, 04b navSaveSkip |
| Position and hp rounded to 0.1, max hp to whole numbers, every other number to 0.01 (timers, `G.t`, progress) | 08:41, 49 |
| References to dead units become null; nesting over 8 levels becomes null; `gone` entities dropped | 08:41-43, 57 |
| `over`, `overT`, `paused`, `tp`, `pre`, `bot`, `aiq` (GSKIP); fungus amounts rounded to whole numbers | 08:35, 57 |
| Raider trails (`FOG.lin`), short reveals (`FOG.tmp`), tower targets, hiveling light (`UG.L`, back within 0.2 s) | 07f, 07j, 07k |
| Upgraded buildings fight with level 1 stats until the first bldTick | 07h:161 |

Kept: entity ids and order, next id, strikes and pods (`G.dir`), titan bombs (`G.brBomb`), zones, terrain jobs, underhive.
A resync loses shots and velocities on both screens, so units visibly stutter; it stays in step.

## D6. Fog

| Question | Answer |
|---|---|
| Per side or local only? | Both. Every 0.2 s `fogUpd` (07f:43-57) rebuilds `FOG.v[0]` and `FOG.v[1]` and both explored maps on every PC, whoever plays |
| What is local only? | ghosts `FOG.gh`, `G.fogX`, `G.fogG`, `FOG.hs`, `FOG.vt`, `e.fh` (set while drawing), clearing `UI.info` |
| Rules that read fog (both-side grids, safe once table 4 row 9 is fixed) | brTitanCan 07d:333 and brTitan 07d:348 `fogVisE(0)`; wtFoe 07j:65 and watchGar 07j:179 `fogVisE(1)`; canHit 05:25 to `ugLit` (underhive light, computed on both PCs); fogUpd:53 sets `G.h.seen`; terMemo/terChanged 07g:483, 486 for both sides |
| Surface targeting | `findTarget` does not read fog |
| Orders and building placement | no order or placement check reads the local fog. Placement uses creep, zones, distances, blocked cells. Exception outside plain battles: pfRule 07y:48 |
| Rule code that reads local-only fog | only pfKnown 07y:58 (`FOG.gh.has`), planetfall only |
| Local picking | pickAt 09_ui:73, terPick 07g:574, terInfo read the local view. Correct: they choose what the player taps, before the order is sent |
| Attackers revealed | `e.rvT` (05:136) is set for both sides; it is a rule input, keep it shared |

## D7. Order and time-budget hazards

| # | Where | Hazard | Verdict |
|---|---|---|---|
| 1 | 12:144 | up to 10 steps a frame, the rest dropped | replace (table 3 row 2) |
| 2 | 12:60 preRun | real-time slices, steps of 1/30 s | fine: host only, before the save |
| 3 | 04b:304 | path budget of 3200 expansions per step | counts work, not time. Same on both once `NV` is reset. No drawing code spends it (callers outside 04/05 are the VERTX AI only, 07c:707) |
| 4 | 12 runFrame | an exception inside `update` is caught and the frame goes on: one PC keeps a half-finished step | treat an exception in a step as out of sync, ask for a resync |
| 5 | orders between steps | two orders in one step in another sequence give another result (ids, money, random numbers) | host first, then guest, as design 5.3 says |
| 6 | navSlots, ugSpot, watchGar, jeepLoad, terReset sorts | ties on equal keys | stable sort on equal input: fine |
| 7 | `TER.bl` (Map), `NV.grp`, `WU.pas/gt`, `G.ug.mk`, `hs.cd` loops | insertion order | equal after both reload; `mk` has whole-number keys, so always ascending |
| 8 | grid lists `GHEAD/GNEXT`, every nearest-target search | first found wins ties, follows `ENTS` order | `ENTS` order is kept by the save: fine |
| 9 | about 180 `Math.sin/cos/atan2/hypot/pow` calls in 05, 04b, 07d, 07g, 07k, 07s (some only draw) | results belong to the JavaScript engine version | same on the same engine. `desktop/package.json` pins Electron 45.8.1, but the planned fingerprint (design 6.5) covers the game file only: add `process.versions.v8` to it. A browser playing against the app would be unsafe |
| 10 | autosave, checkpoint | `serObj` runs on one PC at its own time | reads only, except the `mkEnt` template (table 1 traps) |

## Fields to leave out of the checksum

`G.pt, mode, slot, spd, tut*, paused, tp, aiq, bot, won, stats.kills, stats.lost, qAlertT, dAlertT, bAlertT, dropWT, brTiW, brWtT, dryW,
dryT, fogX, fogG, autoT`; `G.h.brief, briefT`; `G.space.alertT`; `G.ug.vx`; entity `sel, fh, fl`.

## Not settled by reading

- No two-game run was made. A test that loads one save into two pages, runs `mpReset()`, steps both with different `G.pt` and compares full state would confirm or extend these lists.
- Entity `an` is written only at 05:12 (random start) and 05:367 (in physics, by speed), checked across all of `src/`; no drawing code changes it.
- Whether every player order function is free of local state beyond `SEL`, `UI` and `G.pt`: only those met from `update` were read. See the separate action survey, `inv-actions.md`, in this folder.
