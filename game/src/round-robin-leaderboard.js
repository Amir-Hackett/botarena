// The round-robin leaderboard: every built-in against every other, each pair in both seat
// orders, on a stated list of seeds. 3 league points a win, 1 a draw; average duel score.
import { playDuel } from './duel-engine.js';
import { engineBot } from './built-in-bots.js';

export const LEAGUE_SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const POINTS_WIN = 3;
export const POINTS_DRAW = 1;

/** Play the league; returns { rows (ranked), duels, seeds, matrix }. */
export function runLeague(bots, seeds = LEAGUE_SEEDS) {
  const table = new Map(bots.map((b) => [b.id, { bot: b, played: 0, wins: 0, draws: 0, losses: 0, points: 0, scoreSum: 0, margin: 0 }]));
  const matrix = new Map(bots.map((b) => [b.id, new Map(bots.map((o) => [o.id, { wins: 0, draws: 0, losses: 0 }]))]));
  let duels = 0;
  for (const a of bots) {
    for (const b of bots) {
      if (a === b) continue;
      for (const seed of seeds) {
        const log = playDuel(seed, { A: engineBot(a), B: engineBot(b) });
        duels += 1;
        record(table.get(a.id), matrix.get(a.id).get(b.id), log.total.A, log.total.B);
        record(table.get(b.id), matrix.get(b.id).get(a.id), log.total.B, log.total.A);
      }
    }
  }
  const rows = [...table.values()].map((r) => ({ ...r, average: r.scoreSum / r.played }));
  rows.sort((x, y) => y.points - x.points || y.scoreSum - x.scoreSum || (x.bot.name < y.bot.name ? -1 : 1));
  return { rows, duels, seeds, matrix };
}

function record(row, cell, own, rival) {
  row.played += 1;
  row.scoreSum += own;
  row.margin += own - rival;
  if (own > rival) { row.wins += 1; row.points += POINTS_WIN; cell.wins += 1; }
  else if (own === rival) { row.draws += 1; row.points += POINTS_DRAW; cell.draws += 1; }
  else { row.losses += 1; cell.losses += 1; }
}

/** An average to one decimal, the same text on every machine. */
export function oneDecimal(value) {
  const tenths = Math.round(value * 10);
  const sign = tenths < 0 ? '−' : '';
  const abs = Math.abs(tenths);
  return sign + Math.floor(abs / 10) + '.' + (abs % 10);
}
