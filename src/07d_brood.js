// ===================== 07d_brood: BROOD SIDE FEATURES (owned by the brood agent) =====================
// Hooks the shared code calls for the brood (team 0). The foundation versions below are the neutral defaults:
// replace the bodies, keep the names and contracts. They run in both modes (player brood or hive AI).

// brInit(): called once by newMatch after the starting hive (heart, queen, drones, royals) is spawned. Not called on load.
function brInit(){}
// brUpdate(dt): called every battle tick (both modes) before the AI turns; brood systems that need a clock go here.
function brUpdate(dt){}
// brHurt(t,amt,src): t is a team-0 entity about to take amt damage (after armor) from src (may be null).
// Return the damage that should actually be applied (0 = fully deflected).
function brHurt(t,amt,src){return amt}
// brOnKill(e,src): called for EVERY entity death (both teams) after the shared death handling. src may be null.
function brOnKill(e,src){}
// brCommandable(e): may the player (or the hive AI's army orders) command this brood unit? Royal brood cannot.
// Non-commandable units are left out of ARMY, box/double-tap selection, move/attack/stop orders and isBrood().
function brCommandable(e){return e.type!=='royal'}
// brEggMax(): the most eggs that may be on the field at once (layEgg refuses beyond it).
function brEggMax(){return 99}
// brHatchTime(egg): seconds until a freshly laid egg hatches (egg is the new entity, already positioned).
function brHatchTime(egg){return 4.2*PACE}
// brOnHatch(egg,larva): an egg just hatched. The entity is converted in place, so both arguments are the same object (now a larva).
function brOnHatch(egg,larva){}
// brHeartRegrowing(): true while the queen is growing a new hive heart (VERTX has not won yet even if the heart is dead).
function brHeartRegrowing(){return false}
// brPanelExtra(lists,sk): edit the brood command panel before it is drawn. lists=[row1,row2]; each button is an array
// [label,act,arg,flags,sub,subColor,cooldownFrac]; sk is selKind(). Push/replace entries; new acts go in ACTS (09_ui).
function brPanelExtra(lists,sk){}
// brEvoExtra(y,pad,w): draw extra rows on the EVOLVE screen (royal / ultra lines) starting at y, x=pad, width w.
// Return the new y below what was drawn.
function brEvoExtra(y,pad,w){return y}
