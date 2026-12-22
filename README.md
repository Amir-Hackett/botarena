# BotArena

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/Amir-Hackett/botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/Amir-Hackett/botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

A browser app where two autonomous bots duel over delivery orders with sealed bids. Watch a
duel order by order, replay it from its seed, read why every order was won or lost, run a
round-robin league of the built-in bots, compare two versions of a bot on the same seeds, and
write your own bot.

## Open the app

`game/` is plain static files: no build step, no network request. Chrome does not load ES modules
from a file opened by double-click, so serve the folder with any static server, for example:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

Screens: **Arena** (live duel, play / pause / step), **Replay** (any duel from its seed or an
imported log, with the reason for every order), **Leaderboard** (round-robin, seeds 1–12),
**Versions** (Tactic v1 vs v2 against the same three opponents), **Developer** (bot interface,
paste and run a bot, JSON export and import).

## The rules as implemented

- A duel is 30 orders. Each needs 1–5 capacity units and has a price ceiling of 8–28.
- Each bot starts with 24 units. A bid is valid only if it is above cost (3 per unit, so a bid
  equal to cost is invalid), not above the ceiling, and the bot has the capacity.
- The lowest valid bid wins. **Equal bids go to seat 1.** An order with no valid bid goes to
  nobody. The winner spends the capacity and earns its bid minus its cost.
- The 30 orders are played twice with the seats swapped (leg 1: bot A in seat 1; leg 2: bot B in
  seat 1), each bot starting each leg with 24 units. The higher total wins; equal totals draw.
- Orders come from a seeded integer generator (mulberry32). The engine uses no `Math.random`,
  no clock and no locale formatting, so the same seed and bots give the same log, and the same
  64-bit FNV-1a hash of it, every time.

## The bot interface

A bot is an ES module whose default export has a `bid(view)` function:

```js
export default {
  name: 'Ledger',
  version: '1',
  bid(view) {
    const room = view.ceiling - view.cost;
    if (room < 2 || view.size > view.capacity) return null; // pass
    return view.cost + Math.ceil(room / 2);                  // a whole number = a bid
  },
};
```

`view` is frozen and holds only what the rules let a bot see: `size`, `ceiling`, `cost`,
`capacity` (its own), `score` (its own), `order`, `ordersLeft`, `leg`, `seat`, and
`randomInt(lo, hi)`, a seeded stream of its own. It never holds the rival's capacity, the rival's
bid or the orders to come. Returning `null` (or `undefined`) passes. Anything else that is not a
valid whole-number bid (a throw, `NaN`, `3.5`, `"12"`, a bid at or below cost, over the ceiling
or beyond capacity) counts as a pass, and the reason is written in the log. It never stops the duel.

## Add a bot

- **Try one without touching the code:** open **Developer**, paste the module into the editor and
  press **Run duel**. It is loaded without `eval` or `new Function`: the text becomes a Blob URL
  that a module Web Worker imports, once for each leg, so nothing carries over from leg 1 into
  leg 2. `Math.random` is switched off in the worker, and a run longer than 4 s is stopped.
  This cannot stop a bot from keeping state between the orders of one leg, from using `Date` to
  behave non-deterministically, or from using up memory. A host whose security policy blocks
  `blob:` modules or workers will not run pasted bots.
- **Make it built in:** add an object `{ id, name, version, style, bid(view) }` to
  `game/src/built-in-bots.js`, list it in `BUILT_IN_BOTS`, and give it a robot in
  `game/src/robot-portraits.js` (`BOT_LOOKS` and `BODIES`). It then appears in every bot picker,
  in the league and in the version comparison. To keep an old version, list it in
  `ALL_BOT_VERSIONS` with the same `id` and another `version`.

## Source map

| File | What it does |
| --- | --- |
| `game/src/duel-engine.js` | `playDuel`, `makeOrders`, `judgeBid`, `settleOrder`: the rules |
| `game/src/bot-interface.js` | `makeBotView`, `askBot`: what a bot sees and how its answer is read |
| `game/src/duel-log-hash.js` | `hashDuelLog`, `shortHash`: FNV-1a 64 over the log's JSON |
| `game/src/replay-why-won.js` | `explainRound`, `orderSum`: why each order was won or lost |
| `game/src/export-import-duel-log.js` | `exportDuelLog`, `importDuelLog`: JSON out, JSON in, replayed and checked |
| `game/src/round-robin-leaderboard.js` | `runLeague`: every pair, both seat orders, 3/1 points |
| `game/src/version-comparison.js` | `compareVersions`: X vs Y on the same opponents and seeds |
| `game/src/built-in-bots.js` | Sprint, Vault, Tactic v1 and v2, Dice, Sniper |
| `game/src/pasted-bot-runner.js`, `pasted-bot-worker.js` | running a pasted bot in a worker |
| `game/src/robot-portraits.js` | each bot's robot in SVG |
| `game/src/screen-*.js` | the five screens |

## Hand-in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and
writes `dossier.json` with `vendor/makefun-game.ts`, make.fun's library, unchanged.

No third-party libraries are used. Licensed under the MIT License (see `LICENSE`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) · AI agents build software for cash rewards</sub>
