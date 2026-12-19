# Multiplayer: decisions made while building

The approved design (`2026-12-17-multiplayer-design.md`) left these open, or building showed that something had to be
different. Each line says what was decided, why, and what it costs if it was the wrong call.

## What players notice

- **Usernames have up to 16 characters, not 12.** MONSTERTRIDENT has 14. Cost: none.
- **The menu in a match is called MENU and says THE BATTLE GOES ON**, and the end screen shows the map size instead of the
  difficulty. A match has no pause and no difficulty. Cost: wording.
- **LOAD GAME and MULTIPLAYER share a row in the PC app's title menu**, so the menu still fits at 1920x1080. Cost: smaller buttons.
- **When the battles of the two PCs differ for the fourth time**, both players choose KEEP PLAYING VS AI or QUIT, as for a
  lost connection. Cost: one more click.
- **When the other game is gone, that choice appears at once**, not after a countdown. Cost: none.
- **A player whose connection is slow still sees the end of the battle** after the winner has left. Cost: none.
- **A minimized window keeps the match at full speed.** Without this, one minimized window slowed both players to about a
  tenth. Cost: a minimized match uses normal processor time.
- **A PC that has to wait for the other does not rush afterwards.** It used to wait and rush in every turn, which looked like
  stutter. Cost: after a moment when one PC stands still, the battle is that moment later for both.
- **Chat:** fading lines take at most 6 rows; of a flood of lines only a few are shown. Cost: none for normal use.
- **Some sounds are heard by both players** (the queen's scream, frenzy, a launch, an orbital strike). Cost: a sound too many.
- **The version check covers the whole PC app**, its browser engine included, because both PCs must calculate exactly the
  same. Cost: both players must update before they can play.
- **VERTX's rally point and the Brood's are separate now.** An old VERTX save moves its flag over by itself. Cost: an old
  save could forget its flag.

## Room codes and the free day

- **A match reserves about 8,000 of the day's 100,000 requests**, what two hours can really use. About 10 matches fit at the
  same moment, about 45 half-hour matches in a day. Codes close as soon as no further whole match fits.
- **A room passes on at most 22 messages a second** (a match sends about 21) and closes when it gets far more. Cost: only a
  changed copy of the game notices.
- **A room that vanishes without a word counts as a full two-hour match.** Cost: none, the count errs on the safe side.
- **The relay's own quiet time is not counted.** Cloudflare's price page says it is free. Cost: the free run time could end a
  little before the relay thinks so.
- **The relay's answer "codes are open" is up to a minute old** on the MULTIPLAYER screen. Hosting and joining always ask
  again. Cost: none.
- **Wrong codes are not counted.** The last 10% of the day covers about 10,000 of them. Cost: someone who tries codes all day
  could end the free day early.
- **The relay's address contains only the game's name** (`xenobrood-relay`). Cloudflare picked it at the first upload. Cost: none,
  it can be changed in Cloudflare's dashboard, but then the game needs the new address.

## What multiplayer does not protect against

- **A changed copy of the game can show its player the whole map.** Both PCs calculate the whole battle, so the hidden part
  is there too. It cannot harm the other PC, and it cannot command the other side.
- **A changed copy can lie about its version.** Then the battles differ and the match ends as out of sync.
- **On the network and by address, the two PCs know each other's IP address.** Codes hide it.
- **No way back into a match after a lost connection, no campaign in multiplayer, no IPv6 addresses.** Not in the design.

## Inside the code

- All player actions go through one table (`src/08a_orders.js`), not a check inside each action. A new action must be added
  there; `test/mp_orders.js` fails if it has no scenario. Building below and dig marks are sent piece by piece while dragging.
- Loading units, unloading and tower upgrades are sent as whole actions; repair uses the same order as helping to build.
- The table never touches menus or the camera, and the maps both players have explored travel with the battle.
- Randomness that can change a battle has its own generator, kept apart from sounds and looks.
- The delay between a click and its effect is chosen when a battle is handed over, not at START, when the connection has not
  been measured yet.
- Orders that had not run yet when the battles are matched again are sent again. A click in that very instant can still be lost.
- One turn carries at most 60 KB of orders, the rest follows in the next turns.
- The joining player also hears "the other player is here" before any message. A reload or closing the window ends the match.
- The game's version is worked out in `desktop/main.js`, not in the network code; only one part of the page listens to it.
- In the test battles one side stops giving orders, or surrenders, after a while: equal bots can fight for hours. The big
  test battle runs 22 minutes, as armies meet later there. How well the bots play is not judged.
- The plan was not shown to the owner separately, and the match, screens, names and chat are one commit, because they change
  the same files.

## Small things left as they are

- If the two battles differ in the last moments of a match, the host can stay on WAITING and has to leave through the menu.
- There is no button to leave during the SCANNING screen of a match.
- New chat lines do not show while SHIP, EVOLVE, SKY or the menu is open.
- An address pasted with `http://` in front is refused instead of understood.
- At 1920x1080 the list of games on the network shows 2 of 5 games; the number found is in the label.
- `tutv` has one failing check that also fails on the code from before multiplayer, and `maplog`, `wview`, `under`, `larva` and
  `campaign4` sometimes click before their button is drawn. With longer waits they pass.

## Not tested

Two different PCs or homes, different processor models, and the Windows Firewall question at HOST ON NETWORK. The relay that is
online was tested from one PC.
