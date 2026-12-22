// The duel-log hash: FNV-1a 64 over the log's JSON text (the log is built with a fixed key
// order and holds only integers and plain strings, so the text is the same on every machine).
// The short hash, its first 8 hex digits, is what the screens show in large type.

const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const MASK_64 = 0xffffffffffffffffn;

/** The full 16-hex-digit hash of a duel log (any `hash` field on it is left out). */
export function hashDuelLog(log) {
  return fnv1a64(duelLogText(log));
}

/** The 8-hex-digit short hash shown on screen. */
export function shortHash(log) {
  return hashDuelLog(log).slice(0, 8);
}

/** The exact text that is hashed: the log as JSON, without its hash field. */
export function duelLogText(log) {
  const { hash, ...rest } = log;
  return JSON.stringify(rest);
}

export function fnv1a64(text) {
  let h = FNV_OFFSET;
  for (let i = 0; i < text.length; i += 1) {
    h ^= BigInt(text.charCodeAt(i));
    h = (h * FNV_PRIME) & MASK_64;
  }
  return h.toString(16).padStart(16, '0');
}
