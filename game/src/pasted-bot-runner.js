// Runs a duel with a pasted bot, without eval or new Function: a module worker imports the
// pasted source from a Blob URL (fresh for each leg, so nothing carries from leg 1 into leg 2),
// plays the duel with the same engine, and posts the log back. The worker has no DOM, and a
// bot that hangs is stopped when the time limit runs out.

export const PASTED_BOT_TIME_LIMIT_MS = 4000;

/** sides: { A, B }, each { pasted: true } or { id, version } of a built-in. Resolves to the log. */
export function runPastedDuel(source, seed, sides, timeLimitMs = PASTED_BOT_TIME_LIMIT_MS) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./pasted-bot-worker.js', import.meta.url), { type: 'module' });
    const timer = setTimeout(() => {
      worker.terminate();
      reject(new Error(`the pasted bot ran past ${timeLimitMs / 1000} s and was stopped (an endless loop?)`));
    }, timeLimitMs);
    worker.onmessage = (event) => {
      clearTimeout(timer);
      worker.terminate();
      if (event.data && event.data.ok) resolve(event.data.log);
      else reject(new Error(event.data?.error ?? 'the worker failed'));
    };
    worker.onerror = (event) => {
      clearTimeout(timer);
      worker.terminate();
      event.preventDefault?.();
      reject(new Error('the pasted bot could not load: ' + (event.message || 'syntax error?')));
    };
    worker.postMessage({ source: String(source), seed: seed >>> 0, sides });
  });
}
