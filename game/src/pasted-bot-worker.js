// The worker side of a pasted-bot duel. It imports the pasted module from a Blob URL (twice for
// each pasted seat, one fresh instance per leg), plays the duel with the real engine and posts
// the log. Math.random is switched off here so a pasted bot cannot be non-deterministic by it.
import { playDuel } from './duel-engine.js';
import { engineBot, findBot } from './built-in-bots.js';
import { normalizeBot } from './bot-interface.js';

Math.random = () => {
  throw new Error('Math.random is off in BotArena: use view.randomInt(lo, hi)');
};

async function loadPasted(source) {
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  try {
    const module = await import(url);
    return normalizeBot(module.default, 'pasted');
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function sideBot(side, source) {
  if (side.pasted) {
    const leg1 = await loadPasted(source);
    const leg2 = await loadPasted(source);
    return { id: 'pasted', name: leg1.name, version: leg1.version, bidForLeg: (leg) => (leg === 1 ? leg1.bid : leg2.bid) };
  }
  const bot = findBot(side.id, side.version);
  if (!bot) throw new Error(`no built-in bot ${side.id} v${side.version}`);
  return engineBot(bot);
}

self.onmessage = async (event) => {
  const { source, seed, sides } = event.data;
  try {
    const bots = { A: await sideBot(sides.A, source), B: await sideBot(sides.B, source) };
    self.postMessage({ ok: true, log: playDuel(seed, bots) });
  } catch (error) {
    self.postMessage({ ok: false, error: error && typeof error.message === 'string' ? error.message : String(error) });
  }
};
