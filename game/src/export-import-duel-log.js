// JSON export and import of a full duel log. An import is never trusted: the seed and bots it
// names are replayed through the engine, and the replay's hash must equal the file's hash and
// the file's own content. Anything else is refused, saying plainly where it differs.
import { hashDuelLog, duelLogText } from './duel-log-hash.js';
import { LOG_FORMAT } from './duel-engine.js';

/** The log as a JSON file: the log itself plus its hash, two-space indented. */
export function exportDuelLog(log) {
  return JSON.stringify({ ...log, hash: hashDuelLog(log) }, null, 2) + '\n';
}

/**
 * Check an imported log by replaying it. `replay(seed, bots)` plays the named bots (it may be
 * async, for a pasted bot run in a worker) and returns the log, or throws when a bot is unknown.
 * Resolves to { ok, message, log, replayed, claimed, replayedHash, contentHash }.
 */
export async function importDuelLog(text, replay) {
  let file;
  try {
    file = JSON.parse(text);
  } catch (error) {
    return refuse('This is not JSON: ' + shortMessage(error));
  }
  if (file === null || typeof file !== 'object' || file.format !== LOG_FORMAT) return refuse(`Not a BotArena duel log (format must be "${LOG_FORMAT}").`);
  if (!Number.isInteger(file.seed) || file.seed < 0 || file.seed > 4294967295) return refuse('The seed is missing or not a whole number.');
  if (!file.bots || !file.bots.A || !file.bots.B) return refuse('The log does not name its two bots.');
  const claimed = typeof file.hash === 'string' ? file.hash : null;
  if (claimed === null) return refuse('The log carries no hash to check.');
  let replayed;
  try {
    replayed = await replay(file.seed, file.bots);
  } catch (error) {
    return refuse('Cannot replay it: ' + shortMessage(error));
  }
  const replayedHash = hashDuelLog(replayed);
  const contentHash = hashDuelLog(file);
  const sameText = duelLogText(file) === duelLogText(replayed);
  const base = { log: file, replayed, claimed, replayedHash, contentHash };
  if (replayedHash === claimed && sameText) {
    return { ok: true, message: `Match: seed ${file.seed} replayed gives ${replayedHash.slice(0, 8)}, the file's hash.`, ...base };
  }
  const where = firstDifference(file, replayed);
  let message;
  if (contentHash !== claimed) message = `Does not match: the file's content hashes to ${contentHash.slice(0, 8)}, but it claims ${claimed.slice(0, 8)}; it was edited.`;
  else message = `Does not match: the file says ${claimed.slice(0, 8)}, replaying seed ${file.seed} gives ${replayedHash.slice(0, 8)}.`;
  if (where) message += ' First difference: ' + where + '.';
  return { ok: false, message, ...base };
}

/** Where two logs first differ, in words ("leg 1, order 7: winner"), or '' when no round differs. */
export function firstDifference(a, b) {
  for (let l = 0; l < 2; l += 1) {
    const ra = a.legs?.[l]?.rounds ?? [], rb = b.legs?.[l]?.rounds ?? [];
    for (let i = 0; i < Math.max(ra.length, rb.length); i += 1) {
      if (JSON.stringify(ra[i]) === JSON.stringify(rb[i])) continue;
      const fields = ['bids', 'winner', 'price', 'profit', 'capacity', 'score', 'size', 'ceiling'];
      const field = fields.find((f) => JSON.stringify(ra[i]?.[f]) !== JSON.stringify(rb[i]?.[f])) ?? 'round';
      return `leg ${l + 1}, order ${i + 1}: ${field}`;
    }
  }
  for (const key of ['seed', 'bots', 'orders', 'total', 'result', 'rules']) {
    if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) return key;
  }
  return '';
}

function refuse(message) {
  return { ok: false, message, log: null, replayed: null, claimed: null, replayedHash: null, contentHash: null };
}

function shortMessage(error) {
  const text = error && typeof error.message === 'string' ? error.message : String(error);
  return text.length > 90 ? text.slice(0, 87) + '...' : text;
}
