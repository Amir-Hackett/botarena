// The duel engine: 30 sealed-bid delivery orders, played twice with the seats swapped.
// Lowest valid bid wins; equal bids go to seat 1; no valid bid, nobody wins. Integers only,
// no clock, no Math.random: the same seed and bots always give the same log.
import { askBot, makeBotView } from './bot-interface.js';

export const ORDERS_PER_DUEL = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;
export const TIE_PRIORITY_SEAT = 1;
export const LOG_FORMAT = 'botarena-duel-log/1';

/** Play one duel. bots: { A, B }, each { id, name, version, bidForLeg(leg) -> bid(view) }. */
export function playDuel(seed, bots) {
  const orders = makeOrders(seed);
  const legs = [
    playLeg(seed, orders, 1, ['A', 'B'], bots),
    playLeg(seed, orders, 2, ['B', 'A'], bots),
  ];
  const total = { A: legs[0].score.A + legs[1].score.A, B: legs[0].score.B + legs[1].score.B };
  return {
    format: LOG_FORMAT,
    seed: seed >>> 0,
    rules: { orders: ORDERS_PER_DUEL, capacity: START_CAPACITY, costPerUnit: COST_PER_UNIT, tieSeat: TIE_PRIORITY_SEAT },
    bots: { A: botLabel(bots.A), B: botLabel(bots.B) },
    orders: orders.map((o) => ({ n: o.n, size: o.size, ceiling: o.ceiling })),
    legs,
    total,
    result: total.A > total.B ? 'A' : total.B > total.A ? 'B' : 'draw',
  };
}

/** The 30 orders of a seed: size 1 to 5, ceiling 8 to 28, from a seeded integer stream. */
export function makeOrders(seed) {
  const ints = seededInts(seed);
  const orders = [];
  for (let n = 1; n <= ORDERS_PER_DUEL; n += 1) {
    const size = 1 + ints.below(5);
    const ceiling = 8 + ints.below(21);
    orders.push({ n, size, ceiling, cost: size * COST_PER_UNIT });
  }
  return orders;
}

/** Check a bot's answer against the rules: above cost, not above the ceiling, capacity enough. */
export function judgeBid(answer, order, capacity) {
  if (answer.status !== 'number') return answer;
  const bid = answer.bid;
  if (bid <= order.cost) return { bid, status: 'invalid', reason: 'at or below cost' };
  if (bid > order.ceiling) return { bid, status: 'invalid', reason: 'over the ceiling' };
  if (order.size > capacity) return { bid, status: 'invalid', reason: 'out of capacity' };
  return { bid, status: 'valid', reason: '' };
}

/** Who wins an order. seat1/seat2 are judged bids; returns { winnerSeat: 1|2|0, why }. */
export function settleOrder(seat1, seat2) {
  const v1 = seat1.status === 'valid';
  const v2 = seat2.status === 'valid';
  if (!v1 && !v2) return { winnerSeat: 0, why: 'no valid bid' };
  if (v1 && !v2) return { winnerSeat: 1, why: 'only valid bid' };
  if (!v1 && v2) return { winnerSeat: 2, why: 'only valid bid' };
  if (seat1.bid < seat2.bid) return { winnerSeat: 1, why: 'low bid wins' };
  if (seat2.bid < seat1.bid) return { winnerSeat: 2, why: 'low bid wins' };
  return { winnerSeat: TIE_PRIORITY_SEAT, why: 'tie, seat 1 wins' };
}

function playLeg(seed, orders, leg, seats, bots) {
  const state = {};
  for (let s = 0; s < 2; s += 1) {
    const key = seats[s];
    const ints = seededInts(mixSeed(seed, leg, s + 1));
    state[key] = {
      capacity: START_CAPACITY,
      score: 0,
      bid: bots[key].bidForLeg(leg),
      randomInt: Object.freeze(makeRandomInt(ints)),
    };
  }
  const rounds = [];
  for (const order of orders) {
    const judged = {};
    for (let s = 0; s < 2; s += 1) {
      const key = seats[s];
      const own = state[key];
      const view = makeBotView(order, ORDERS_PER_DUEL, own, leg, s + 1, own.randomInt);
      judged[key] = judgeBid(askBot(own.bid, view), order, own.capacity);
    }
    const settled = settleOrder(judged[seats[0]], judged[seats[1]]);
    const winner = settled.winnerSeat === 0 ? null : seats[settled.winnerSeat - 1];
    let price = 0;
    let profit = 0;
    if (winner !== null) {
      price = judged[winner].bid;
      profit = price - order.cost;
      state[winner].capacity -= order.size;
      state[winner].score += profit;
    }
    rounds.push({
      n: order.n,
      size: order.size,
      ceiling: order.ceiling,
      cost: order.cost,
      bids: { A: judged.A, B: judged.B },
      winner,
      why: settled.why,
      price,
      profit,
      capacity: { A: state.A.capacity, B: state.B.capacity },
      score: { A: state.A.score, B: state.B.score },
    });
  }
  return { leg, seats: seats.slice(), rounds, score: { A: state.A.score, B: state.B.score } };
}

function botLabel(bot) {
  return { id: bot.id, name: bot.name, version: String(bot.version) };
}

/** mulberry32 as an integer stream: next() a uint32, below(n) an integer in [0, n). */
export function seededInts(seed) {
  let a = seed | 0;
  function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  }
  return { next, below: (n) => Math.floor((next() * n) / 4294967296) };
}

/** A bot's own stream for one leg and seat, mixed from the seed so it does not give away the orders. */
export function mixSeed(seed, leg, seat) {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13) ^ (leg * 0x27d4eb2f), 0xc2b2ae35) >>> 0;
  h = Math.imul(h ^ (h >>> 16) ^ (seat * 0x165667b1), 0x85ebca6b) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

function makeRandomInt(ints) {
  return function randomInt(lo, hi) {
    const low = Math.ceil(Number(lo));
    const high = Math.floor(Number(hi));
    if (!Number.isFinite(low) || !Number.isFinite(high) || high < low) return low;
    return low + ints.below(high - low + 1);
  };
}
