// BotArena: the app shell. Five screens (arena, replay, leaderboard, versions, developer), all
// driven by the one duel engine; the screen and its state live in the URL hash, so any view,
// such as a replay stepped to one order, can be reopened exactly.
import { playDuel } from './duel-engine.js';
import { shortHash } from './duel-log-hash.js';
import { explainRound } from './replay-why-won.js';
import { exportDuelLog, importDuelLog } from './export-import-duel-log.js';
import { runLeague } from './round-robin-leaderboard.js';
import { compareVersions } from './version-comparison.js';
import { ALL_BOT_VERSIONS, BUILT_IN_BOTS, engineBot, findBot } from './built-in-bots.js';
import { runPastedDuel } from './pasted-bot-runner.js';
import { escapeHtml } from './escape-html.js';
import { renderArena } from './screen-arena.js';
import { renderReplay } from './screen-replay.js';
import { renderLeaderboard } from './screen-leaderboard.js';
import { renderVersions } from './screen-versions.js';
import { renderDeveloper, EXAMPLE_BOT_SOURCE } from './screen-developer.js';

export const SCREENS = ['arena', 'replay', 'leaderboard', 'versions', 'developer'];

/** Shared app state: the pasted bot's source, the last log opened, a cache of computed logs. */
const app = {
  pastedSource: readStored('botarena.pasted', EXAMPLE_BOT_SOURCE),
  pastedLabel: null,
  importedLog: null,
  importResult: null,
  logCache: new Map(),
  timers: [],
  root: document.getElementById('screen'),
  params: new URLSearchParams(),
  go,
  getLog,
  botChoices,
  refOf,
  labelOfRef,
  setPastedSource,
  exportDuelLog,
  importLogText,
  explainRound,
  shortHash,
  runLeague: () => runLeague(BUILT_IN_BOTS),
  compareVersions,
};

/** 'tactic-v2' for Tactic version 2; 'pasted-v1' for the pasted bot. */
function refOf(bot) {
  return `${bot.id}-v${bot.version}`;
}

function parseRef(ref) {
  const m = /^([a-z]+)-v([0-9A-Za-z.]+)$/.exec(ref ?? '');
  return m ? { id: m[1], version: m[2] } : null;
}

function labelOfRef(ref) {
  const p = parseRef(ref);
  if (!p) return ref;
  if (p.id === 'pasted') return app.pastedLabel ?? 'Your bot';
  const bot = findBot(p.id, p.version);
  return bot ? `${bot.name} v${bot.version}` : ref;
}

/** Every bot a select can offer: the built-ins (Tactic in both versions), then the pasted bot. */
function botChoices() {
  const list = ALL_BOT_VERSIONS.map((b) => ({ ref: refOf(b), id: b.id, label: `${b.name} v${b.version}`, style: b.style }));
  list.push({ ref: 'pasted-v1', id: 'pasted', label: (app.pastedLabel ?? 'Your bot') + ' (pasted)', style: 'from the Developer page' });
  return list;
}

/** The duel log of two bots on a seed: built-ins in this thread, a pasted bot in a worker. */
async function getLog(refA, refB, seed) {
  const key = `${refA}|${refB}|${seed}|${refA === 'pasted-v1' || refB === 'pasted-v1' ? app.pastedSource.length + ':' + app.pastedSource : ''}`;
  if (app.logCache.has(key)) return app.logCache.get(key);
  const a = parseRef(refA), b = parseRef(refB);
  if (!a || !b) throw new Error('unknown bot');
  let log;
  if (a.id === 'pasted' || b.id === 'pasted') {
    const side = (p) => (p.id === 'pasted' ? { pasted: true } : { id: p.id, version: p.version });
    log = await runPastedDuel(app.pastedSource, seed, { A: side(a), B: side(b) });
    app.pastedLabel = (a.id === 'pasted' ? log.bots.A : log.bots.B).name;
  } else {
    const botA = findBot(a.id, a.version), botB = findBot(b.id, b.version);
    if (!botA || !botB) throw new Error(`no built-in bot ${!botA ? refA : refB}`);
    log = playDuel(seed, { A: engineBot(botA), B: engineBot(botB) });
  }
  app.logCache.set(key, log);
  return log;
}

function setPastedSource(source) {
  app.pastedSource = source;
  app.pastedLabel = null;
  try { localStorage.setItem('botarena.pasted', source); } catch { /* storage off: this visit only */ }
}

/** Import a JSON log: replay the seed and bots it names and compare hashes. */
async function importLogText(text) {
  const result = await importDuelLog(text, (seed, bots) => {
    const ref = (label) => (label.id === 'pasted' ? 'pasted-v1' : `${label.id}-v${label.version}`);
    for (const label of [bots.A, bots.B]) {
      if (label.id !== 'pasted' && !findBot(label.id, label.version)) throw new Error(`the bot ${label.name} v${label.version} is not built in`);
    }
    return getLog(ref(bots.A), ref(bots.B), seed);
  });
  app.importResult = result;
  if (result.ok) app.importedLog = result.replayed;
  return result;
}

/** Go to a screen with parameters, writing the hash (which re-renders). */
function go(screen, params = {}) {
  const query = new URLSearchParams(params).toString();
  const hash = `#/${screen}${query ? '?' + query : ''}`;
  if (location.hash === hash) render();
  else location.hash = hash;
}

const RENDERERS = { arena: renderArena, replay: renderReplay, leaderboard: renderLeaderboard, versions: renderVersions, developer: renderDeveloper };

async function render() {
  for (const t of app.timers) clearInterval(t);
  app.timers = [];
  const m = /^#\/([a-z]+)(?:\?(.*))?$/.exec(location.hash);
  const screen = m && SCREENS.includes(m[1]) ? m[1] : 'arena';
  app.params = new URLSearchParams(m?.[2] ?? '');
  for (const a of document.querySelectorAll('.tabs a')) a.classList.toggle('active', a.dataset.screen === screen);
  document.body.dataset.screen = screen;
  try {
    await RENDERERS[screen](app);
  } catch (error) {
    app.root.innerHTML = `<section class="panel error"><h2>Something went wrong</h2><p>${escapeHtml(error.message ?? String(error))}</p></section>`;
  }
  document.body.dataset.ready = screen;
}


function readStored(key, fallback) {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}

// The pasted bot's display name, read once without running it (a plain text match, never eval).
app.pastedLabel = (/name\s*:\s*['"]([^'"]{1,24})['"]/.exec(app.pastedSource) ?? [])[1] ?? null;
window.addEventListener('hashchange', render);
render();
