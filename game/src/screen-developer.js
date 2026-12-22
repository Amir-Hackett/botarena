// Developer page: the bot interface with an example, an editor to paste a bot and run it against
// a built-in, and JSON export and import of a full duel log, an import checked by replaying it.
import { escapeHtml as esc } from './escape-html.js';
import { downloadText } from './screen-replay.js';
import { PASTED_BOT_TIME_LIMIT_MS } from './pasted-bot-runner.js';

export const EXAMPLE_BOT_SOURCE = `// A BotArena bot: an ES module whose default export has bid(view).
// Return a whole number to bid, or null to pass. A throw, NaN, 3.5 or
// "12" counts as a pass, with the reason written in the log.
export default {
  name: 'Ledger',
  version: '1',
  bid(view) {
    const room = view.ceiling - view.cost;      // most you can earn
    if (room < 2 || view.size > view.capacity) return null;
    const perOrder = view.capacity / view.ordersLeft;
    const margin = perOrder < 1.5 ? room - 1 : Math.ceil(room / 2);
    return view.cost + margin;
  },
};
`;

export async function renderDeveloper(app) {
  const choices = app.botChoices().filter((c) => c.id !== 'pasted');
  app.root.innerHTML = `
    <div class="dev-grid">
      <section class="panel">
        <h2>Bot interface</h2>
        <p>A bot is an ES module. Its default export is <code>{ name, version, bid(view) }</code>. The engine calls <code>bid(view)</code> once per order.</p>
        <p><b>view</b> (frozen): <code>size</code>, <code>ceiling</code>, <code>cost</code> (3 × size), <code>capacity</code> (yours), <code>score</code> (yours), <code>order</code>, <code>ordersLeft</code>, <code>leg</code>, <code>seat</code>, <code>randomInt(lo, hi)</code> (your seeded stream). Never the rival's capacity, the rival's bid or the orders to come.</p>
        <p><b>Return</b> a whole number to bid, <code>null</code> to pass. Valid only if above cost, not above the ceiling and within your capacity. Anything else is a pass, with the reason logged.</p>
        <textarea id="source" rows="16" spellcheck="false" wrap="off">${esc(app.pastedSource)}</textarea>
        <div class="controls" style="margin-top:8px">
          <label>vs <select id="opp">${choices.map((c) => `<option value="${c.ref}"${c.ref === 'tactic-v2' ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}</select></label>
          <label>Seed <input id="dseed" type="number" min="0" max="4294967295" value="4127"></label>
          <button class="btn primary" id="run">Run duel</button>
          <button class="btn" id="reset">Example</button>
        </div>
        <div id="runStatus"></div>
        <p class="muted" style="font-size:14px">Loaded without eval or new Function: the text becomes a Blob URL, imported as a module inside a Web Worker, fresh for each leg; Math.random is switched off there; a run longer than ${PASTED_BOT_TIME_LIMIT_MS / 1000} s is stopped. It cannot stop a bot from keeping state between orders in one leg, from using Date or other timers to be non-deterministic, or from using up memory; and a hosting page whose security policy blocks blob: modules or workers will not run it.</p>
      </section>
      <section class="panel">
        <h2>Duel log JSON</h2>
        <p>Export writes the whole log (seed, bots, 30 orders, both legs, every bid with its status and reason) with its hash. Import replays the seed and bots it names and compares the hashes.</p>
        <div class="controls">
          <button class="btn" id="exportLast">Export the last duel run here</button>
          <label class="btn" for="devFile" style="margin:0">Import file<input id="devFile" type="file" accept=".json,application/json" hidden></label>
          <button class="btn" id="checkPaste">Check pasted JSON</button>
        </div>
        <textarea id="json" rows="20" spellcheck="false" wrap="off" placeholder="Paste a duel log here, or export one"></textarea>
        <div id="importStatus"></div>
      </section>
    </div>`;

  const runStatus = app.root.querySelector('#runStatus');
  const jsonBox = app.root.querySelector('#json');
  let lastLog = null;
  const showImport = (r) => {
    app.root.querySelector('#importStatus').innerHTML = `<div class="status ${r.ok ? 'ok' : 'no'}">${r.ok ? '✓ Verified. ' : '✗ Refused. '}${esc(r.message)}</div>${r.ok ? '<div class="controls" style="margin-top:8px"><button class="btn" id="openImported">Open in Replay</button></div>' : ''}`;
    if (r.ok) app.root.querySelector('#openImported').addEventListener('click', () => app.go('replay', { from: 'import', leg: 1, order: 1 }));
  };

  app.root.querySelector('#run').addEventListener('click', async () => {
    app.setPastedSource(app.root.querySelector('#source').value);
    const opp = app.root.querySelector('#opp').value;
    const seed = Number(app.root.querySelector('#dseed').value) >>> 0;
    runStatus.innerHTML = '<div class="status">Running…</div>';
    try {
      const log = await app.getLog('pasted-v1', opp, seed);
      lastLog = log;
      const invalid = log.legs.flatMap((l) => l.rounds).filter((r) => r.bids.A.status === 'invalid');
      runStatus.innerHTML = `<div class="status ok">${esc(log.bots.A.name)} v${esc(log.bots.A.version)} ${log.total.A} : ${log.total.B} ${esc(log.bots.B.name)} · ${log.result === 'A' ? 'win' : log.result === 'B' ? 'loss' : 'draw'} · hash ${app.shortHash(log)}${invalid.length ? ` · ${invalid.length} invalid bids (first: ${esc(invalid[0].bids.A.reason)})` : ''}</div>
        <div class="controls" style="margin-top:8px"><button class="btn" id="watch">Watch in Arena</button><button class="btn" id="replay">Open in Replay</button></div>`;
      runStatus.querySelector('#watch').addEventListener('click', () => app.go('arena', { a: 'pasted-v1', b: opp, seed, at: 1 }));
      runStatus.querySelector('#replay').addEventListener('click', () => app.go('replay', { a: 'pasted-v1', b: opp, seed, leg: 1, order: 1 }));
    } catch (error) {
      runStatus.innerHTML = `<div class="status no">✗ ${esc(error.message ?? String(error))}</div>`;
    }
  });
  app.root.querySelector('#reset').addEventListener('click', () => { app.root.querySelector('#source').value = EXAMPLE_BOT_SOURCE; });
  app.root.querySelector('#exportLast').addEventListener('click', async () => {
    const log = lastLog ?? (await app.getLog('tactic-v2', 'vault-v1', 4127));
    const text = app.exportDuelLog(log);
    jsonBox.value = text;
    downloadText(`botarena-${log.bots.A.id}-vs-${log.bots.B.id}-seed-${log.seed}.json`, text);
  });
  app.root.querySelector('#checkPaste').addEventListener('click', async () => showImport(await app.importLogText(jsonBox.value)));
  app.root.querySelector('#devFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    jsonBox.value = await file.text();
    showImport(await app.importLogText(jsonBox.value));
  });
}
