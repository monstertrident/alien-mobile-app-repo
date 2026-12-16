// ===================== 07u_campaign: UNIVERSE CAMPAIGN (owned by the campaign agent) =====================
// cmpOnBattleEnd(won): called once when a planet battle is decided (won=1 if the PLAYER won), right as the end banner shows.
function cmpOnBattleEnd(won){}
// cmpEndContinue(won): the CONTINUE button on the battle end screen. Default: back to the title screen.
function cmpEndContinue(won){MODE='title';SCR='main';AU.battle=0}
// cmpReinforceTick(dt): called every battle tick (both sides), e.g. to offer CALL REINFORCEMENTS.
function cmpReinforceTick(dt){}
// cmpSaveData(): extra campaign data stored inside each battle save (any JSON value, or null).
function cmpSaveData(){return null}
// cmpLoadData(d): called by deserialize with what cmpSaveData returned when the save was written (null if none).
function cmpLoadData(d){}
