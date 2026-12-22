// Why an order was won or lost, in words, from the log alone: bid against bid, a tie settled
// by seat, a pass, a bid at or below cost, over the ceiling, or out of capacity.

/** Labels for the two bots of a log; a mirror match gets (A) and (B). */
export function botNames(log) {
  const a = log.bots.A.name, b = log.bots.B.name;
  if (a === b) return { A: a + ' (A)', B: b + ' (B)' };
  return { A: a, B: b };
}

/** One bot's bid on a round, in words: "bid 14", "passed", "bid 9 — at or below cost". */
export function bidInWords(entry) {
  if (entry.status === 'valid') return 'bid ' + entry.bid;
  if (entry.status === 'pass') return 'passed';
  if (entry.bid === null) return 'invalid: ' + entry.reason;
  return 'bid ' + entry.bid + ', ' + entry.reason;
}

/** The order's sum as a sentence the eye can check: "size 3, cost 9, Tactic 14 vs Dice 16, LOW BID WINS, Tactic +5". */
export function orderSum(log, round) {
  const names = botNames(log);
  const shown = (e) => (e.status === 'valid' ? String(e.bid) : e.status === 'pass' ? 'pass' : e.bid === null ? 'invalid' : e.bid + ' (invalid)');
  const parts = ['size ' + round.size, 'cost ' + round.cost, `${names.A} ${shown(round.bids.A)} vs ${names.B} ${shown(round.bids.B)}`];
  parts.push(VERDICT[round.why]);
  parts.push(round.winner === null ? 'no sale' : `${names[round.winner]} ${signed(round.profit)}`);
  return parts.join(', ');
}

const VERDICT = {
  'low bid wins': 'LOW BID WINS',
  'tie, seat 1 wins': 'TIE → SEAT 1',
  'only valid bid': 'ONLY VALID BID',
  'no valid bid': 'NO VALID BID',
};

export function verdictLabel(round) {
  return VERDICT[round.why];
}

/** The full explanation of one round: a headline, one line per bot, and the money. */
export function explainRound(log, legIndex, roundIndex) {
  const leg = log.legs[legIndex];
  const round = leg.rounds[roundIndex];
  const names = botNames(log);
  const seatOf = { [leg.seats[0]]: 1, [leg.seats[1]]: 2 };
  const lines = ['A', 'B'].map((k) => `${names[k]} (seat ${seatOf[k]}): ${bidInWords(round.bids[k])}`);
  let headline;
  if (round.winner === null) {
    headline = 'Nobody wins: no valid bid';
  } else {
    const w = round.winner, l = w === 'A' ? 'B' : 'A';
    const wb = round.bids[w].bid, lb = round.bids[l];
    if (round.why === 'low bid wins') headline = `${names[w]} wins: ${wb} is lower than ${lb.bid}`;
    else if (round.why === 'tie, seat 1 wins') headline = `${names[w]} wins the tie at ${wb}: seat 1 has priority`;
    else headline = `${names[w]} wins with the only valid bid, ${wb}: ${names[l]} ${bidInWords(lb)}`;
  }
  const money = round.winner === null
    ? 'No capacity spent, no points.'
    : `${names[round.winner]} earns ${round.price} − ${round.cost} cost = ${signed(round.profit)} and spends ${round.size} capacity.`;
  return { headline, lines, money, sum: orderSum(log, round), verdict: verdictLabel(round) };
}

/** From one bot's side: won, lost to a lower bid, lost a tie, passed, or had its bid refused. */
export function outcomeFor(round, key) {
  const own = round.bids[key];
  if (round.winner === key) return 'won';
  if (own.status === 'pass') return 'passed';
  if (own.status === 'invalid') return own.reason;
  if (round.why === 'tie, seat 1 wins') return 'lost the tie';
  return 'lost to a lower bid';
}

export function signed(n) {
  return n > 0 ? '+' + n : n < 0 ? '−' + -n : '0';
}
