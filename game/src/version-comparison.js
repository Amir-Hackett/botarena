// Version comparison: bot version X and version Y each play the same three opponents on the
// same seeds. Shows the score difference per opponent and lists every order whose winner changed.
import { playDuel } from './duel-engine.js';
import { engineBot } from './built-in-bots.js';

export const COMPARE_SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

/** Compare X and Y (both in seat A of leg 1) against `opponents` on `seeds`. */
export function compareVersions(botX, botY, opponents, seeds = COMPARE_SEEDS) {
  const perOpponent = [];
  const changes = [];
  for (const opp of opponents) {
    const sumX = tally(), sumY = tally();
    for (const seed of seeds) {
      const logX = playDuel(seed, { A: engineBot(botX), B: engineBot(opp) });
      const logY = playDuel(seed, { A: engineBot(botY), B: engineBot(opp) });
      addDuel(sumX, logX);
      addDuel(sumY, logY);
      for (let l = 0; l < 2; l += 1) {
        logX.legs[l].rounds.forEach((rx, i) => {
          const ry = logY.legs[l].rounds[i];
          if (rx.winner === ry.winner) return;
          changes.push({
            opponent: opp, seed, leg: l + 1, n: rx.n, size: rx.size, ceiling: rx.ceiling,
            x: { winner: rx.winner, bid: rx.bids.A, oppBid: rx.bids.B, profit: rx.winner === 'A' ? rx.profit : 0 },
            y: { winner: ry.winner, bid: ry.bids.A, oppBid: ry.bids.B, profit: ry.winner === 'A' ? ry.profit : 0 },
          });
        });
      }
    }
    perOpponent.push({ opponent: opp, x: sumX, y: sumY, delta: sumY.score - sumX.score });
  }
  const total = { x: tally(), y: tally() };
  for (const row of perOpponent) { merge(total.x, row.x); merge(total.y, row.y); }
  return { perOpponent, changes, total, seeds, duelsEach: seeds.length * opponents.length };
}

function tally() {
  return { wins: 0, draws: 0, losses: 0, score: 0, duels: 0 };
}

function addDuel(t, log) {
  t.duels += 1;
  t.score += log.total.A;
  if (log.result === 'A') t.wins += 1;
  else if (log.result === 'draw') t.draws += 1;
  else t.losses += 1;
}

function merge(into, from) {
  for (const k of Object.keys(into)) into[k] += from[k];
}
