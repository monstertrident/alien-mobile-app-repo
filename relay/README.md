# XENOBROOD relay

Room codes for online multiplayer. One player hosts and gets a six-character code, the other types it, and the relay
passes their messages to each other. Both players connect to the relay, so neither sees the other's IP address.
It runs on Cloudflare Workers, on the free plan. It keeps no logs and stores nothing the players send.

- `src/core.js`: the rules (codes, one room, the daily meter). No Cloudflare in it.
- `src/worker.js`: runs the rules on Cloudflare.
- `local.js`: runs the same rules on this PC, for tests.

## Put it online

The game's relay is online since 2026-12-18 at `https://xenobrood-relay.xenobrood-relay.workers.dev`, in the owner's Cloudflare account.
This is how it was done, in this folder:

```
npm install
npx wrangler login
npx wrangler deploy
```

`login` opens the browser and asks you to allow Wrangler (Cloudflare's own tool) to use your account. The first
`deploy` may ask you to pick a name for your `workers.dev` address. At the end it prints the relay's address, like
`https://xenobrood-relay.NAME.workers.dev`. That address goes in `desktop/net.js`, in `RELAY_URL`.

To change the relay later, edit it and run `npx wrangler deploy` again. A match that is running at that moment can
be cut off.

## The daily limit

Cloudflare's free plan allows so much use a day, and then refuses everything until midnight UTC. It never charges.
The relay stops starting matches a little before that, so a running match is never cut off, and the game tells players
when codes are back. About 10 matches can run at the same moment, and about 45 half-hour matches fit in a day.

A room passes on at most 22 messages a second (a match sends about 21) plus 1,500 for handing over the battle. A
changed copy of the game that sends more only closes its own room. `LIMITS` in `src/core.js` holds these numbers.

To allow more: move the account to Cloudflare's paid plan, raise `REQUESTS_PER_DAY` and `GB_SECONDS_PER_DAY` in
`wrangler.toml`, and deploy again.

## Tests

`npm test` runs everything against `local.js`. To run the connection tests against the real Worker on this PC:

```
npx wrangler dev --ip 127.0.0.1 --port 8799
```

and in a second window:

```
RELAY_URL=http://127.0.0.1:8799 npm test
```

The same works with the address of the relay that is online. `node desktop/test-mp.js live` plays a short match through it
with two real apps. Both use up a little of the free day.

If `wrangler dev` stops with `SQLITE_CANTOPEN`, the folder's path is too long for Windows: add
`--persist-to C:/some/short/folder`.
