// The bot interface. A bot is an object (or an ES module's default export):
//
//   export default {
//     name: 'Sprint', version: '1',
//     bid(view) { return view.cost + 1; }   // a whole number to bid, or null to pass
//   };
//
// The engine calls bid(view) once per order. `view` is a fresh frozen object holding only what
// the rules let a bot see: this order's size, ceiling and cost, the bot's own capacity left and
// score, the order number and orders left, its leg and seat, and randomInt(lo, hi), a seeded
// stream of its own. Never the rival's capacity, the rival's bid or the orders still to come.

/** What a bot sees on one order. Frozen: a bot that writes to it throws, which counts as a pass. */
export function makeBotView(order, ordersInDuel, own, leg, seat, randomInt) {
  return Object.freeze({
    order: order.n,
    ordersLeft: ordersInDuel - order.n + 1,
    size: order.size,
    ceiling: order.ceiling,
    cost: order.cost,
    capacity: own.capacity,
    score: own.score,
    leg,
    seat,
    randomInt,
  });
}

/**
 * Ask a bot for its bid, never letting it stop the duel. Returns { bid, status, reason }:
 * status 'number' for a whole number (still to be checked against the rules), 'pass' for
 * null or undefined, 'invalid' for anything else or a throw, with the reason in words.
 */
export function askBot(bidFn, view) {
  let raw;
  try {
    raw = bidFn(view);
  } catch (error) {
    return { bid: null, status: 'invalid', reason: 'threw: ' + errorText(error) };
  }
  if (raw === null || raw === undefined) return { bid: null, status: 'pass', reason: 'passed' };
  if (typeof raw !== 'number') return { bid: null, status: 'invalid', reason: 'not a number (' + typeof raw + ')' };
  if (!Number.isInteger(raw)) return { bid: null, status: 'invalid', reason: 'not a whole number' };
  return { bid: raw === 0 ? 0 : raw, status: 'number', reason: '' };
}

/** A short, safe text for whatever a bot threw: a getter that throws, or a non-Error, is handled. */
function errorText(error) {
  try {
    const message = error !== null && typeof error === 'object' ? error.message : error;
    const text = typeof message === 'string' ? message : typeof message;
    return text.length > 60 ? text.slice(0, 57) + '...' : text;
  } catch {
    return 'unreadable error';
  }
}

/** A bot is usable when it has a bid function; name and version default. */
export function normalizeBot(candidate, fallbackId) {
  if (candidate === null || typeof candidate !== 'object' || typeof candidate.bid !== 'function') {
    throw new Error('a bot must export default { name, version, bid(view) }');
  }
  const name = typeof candidate.name === 'string' && candidate.name.trim() ? candidate.name.trim().slice(0, 24) : 'Pasted bot';
  const version = typeof candidate.version === 'string' || typeof candidate.version === 'number' ? String(candidate.version).slice(0, 12) : '1';
  return { id: fallbackId, name, version, bid: candidate.bid.bind(candidate) };
}
