// ===================== 07u_campaign: universe campaign (stubs until the campaign module lands) =====================
// cmpOnBattleEnd(won): called once when a planet battle is decided (won=1 if the PLAYER won), right as the end banner shows.
function cmpOnBattleEnd(won){}
// cmpEndContinue(won): the CONTINUE button on the battle end screen. Default: back to the title screen.
function cmpEndContinue(won){MODE='title';SCR='main';AU.battle=0}
// cmpReinforceTick(dt): called every battle tick (both sides), e.g. to offer CALL REINFORCEMENTS.
function cmpReinforceTick(dt){}
