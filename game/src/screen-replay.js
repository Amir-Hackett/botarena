// Replay: reopen any finished duel from its seed (or from an imported JSON log), step through
// every order of both legs, and read why each order was won or lost. The seed and the short
// log hash stand in large type; the log can be exported and imported, an import verified by
// replaying it.
import { robotSvg, lookOf } from './robot-portraits.js';
import { botNames, bidInWords, outcomeFor } from './replay-why-won.js';
import { escapeHtml as esc } from './escape-html.js';
import { flatten } from './screen-arena.js';

export async function renderReplay(app) {
  const p = app.params;
  let log;
  let refA = p.get('a') ?? 'tactic-v2';
  let refB = p.get('b') ?? 'vault-v1';
  let seed = Number(p.get('seed') ?? 4127) >>> 0;
  if (p.get('from') === 'import' && app.importedLog) {
    log = app.importedLog;
    refA = refOfLabel(log.bots.A);
    refB = refOfLabel(log.bots.B);
    seed = log.seed;
  } else {
    log = await app.getLog(refA, refB, seed);
  }
  if (p.get('verify') === '1' && !app.importResult) {
    // The real round trip: export this log to JSON text, import the text, replay and compare.
    await app.importLogText(app.exportDuelLog(log));
  }
  const flat = flatten(log);
  let at = indexOf(flat, Number(p.get('leg') ?? 1), Number(p.get('order') ?? 1));
  const names = botNames(log);
  const hash = app.shortHash(log);
  const result = log.result === 'draw' ? 'draw' : `${esc(names[log.result])} wins`;
  const options = (sel) => app.botChoices().map((c) => `<option value="${c.ref}"${c.ref === sel ? ' selected' : ''}>${esc(c.label)}</option>`).join('');

  app.root.innerHTML = `
    <div class="replay-top">
      <div>
        <div class="title"><span style="color:${lookOf(log.bots.A.id).color}">${esc(names.A)}</span><span class="vs">vs</span><span style="color:${lookOf(log.bots.B.id).color}">${esc(names.B)}</span>
          <span class="muted"> · final ${log.total.A} : ${log.total.B} · ${result}</span></div>
        <div class="controls" style="margin:8px 0 0">
          <select id="ra">${options(refA)}</select><select id="rb">${options(refB)}</select>
          <input id="rseed" type="number" min="0" max="4294967295" value="${seed}">
          <button class="btn" id="open">Open from seed</button>
        </div>
      </div>
      <div class="idline big"><span><span class="k">SEED</span><span class="v">${log.seed}</span></span><span><span class="k">HASH</span><span class="v">${hash}</span></span></div>
    </div>
    <div class="replay-grid">
      <div>
        <section class="panel why" id="why"></section>
        <div class="controls" style="margin-top:10px">
          <button class="btn" id="prev">◀ Previous order</button>
          <button class="btn primary" id="next">Next order ▶</button>
          <button class="btn" id="nextLoss">Next order ${esc(names.A)} lost ▶▶</button>
          <span class="spacer"></span>
          <button class="btn" id="toArena">Watch in Arena</button>
        </div>
        <section class="panel" style="margin-top:6px"><table class="rounds" id="rounds"></table></section>
      </div>
      <aside class="side">
        <section class="panel">
          <h3>Duel log · JSON</h3>
          <div class="controls" style="margin:0">
            <button class="btn" id="export">Export JSON</button>
            <label class="btn" for="importFile" style="margin:0">Import JSON<input id="importFile" type="file" accept=".json,application/json" hidden></label>
          </div>
          <div id="importStatus"></div>
        </section>
        <section class="panel" id="legScores"></section>
        <section class="panel" id="whyCounts"></section>
      </aside>
    </div>`;

  const showStatus = () => {
    const r = app.importResult;
    const box = app.root.querySelector('#importStatus');
    box.innerHTML = r ? `<div class="status ${r.ok ? 'ok' : 'no'}">${r.ok ? '✓ Import verified. ' : '✗ Import refused. '}${esc(r.message)}</div>`
      : '<p class="muted" style="margin:8px 0 0">An import is replayed from its seed; its hash must match.</p>';
  };
  const draw = () => {
    const cur = flat[at];
    const ex = app.explainRound(log, cur.legIndex, cur.round.n - 1);
    const r = cur.round;
    const seat1 = cur.seats[0];
    const winnerId = r.winner ? log.bots[r.winner].id : null;
    app.root.querySelector('#why').innerHTML = `
      <div style="display:flex;gap:18px;align-items:flex-start">
        <div style="flex:1">
          <div class="where">LEG ${cur.leg} · ORDER ${r.n} / 30 · SEAT 1: ${esc(names[seat1]).toUpperCase()}</div>
          <div class="headline" style="color:${winnerId ? lookOf(winnerId).color : 'var(--text)'}">${esc(ex.headline)}</div>
          <div class="sum">${esc(ex.sum)}</div>
          <ul>${ex.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
          <div class="money">${esc(ex.money)}</div>
        </div>
        <div>${winnerId ? robotSvg(winnerId, { size: 120, mood: 'win' }) : ''}</div>
      </div>`;
    const lo = Math.max(0, Math.min(at - 2, flat.length - 6));
    const rows = flat.slice(lo, lo + 6).map((f, i) => {
      const x = f.round;
      const cell = (k) => {
        const b = x.bids[k];
        return `<td class="${b.status === 'invalid' ? 'bad' : ''}">${esc(bidInWords(b))}</td>`;
      };
      return `<tr class="${lo + i === at ? 'cur' : ''}" data-i="${lo + i}"><td>L${f.leg} #${x.n}</td><td>${x.size}</td><td>${x.cost}</td><td>${x.ceiling}</td>${cell('A')}${cell('B')}<td>${x.winner ? esc(names[x.winner]) + ' +' + x.profit : 'nobody'}</td><td>${esc(outcomeFor(x, 'A'))}</td></tr>`;
    }).join('');
    app.root.querySelector('#rounds').innerHTML = `<tr><th>ORDER</th><th>SIZE</th><th>COST</th><th>CEIL</th><th>${esc(names.A).toUpperCase()}</th><th>${esc(names.B).toUpperCase()}</th><th>WINNER</th><th>FOR ${esc(names.A).toUpperCase()}</th></tr>${rows}`;
    app.root.querySelectorAll('#rounds tr[data-i]').forEach((tr) => tr.addEventListener('click', () => { at = Number(tr.dataset.i); sync(); }));
    app.root.querySelector('#legScores').innerHTML = `<h3>Score</h3>${log.legs.map((leg) => `<p style="margin:4px 0;font-size:18px;font-weight:700">Leg ${leg.leg} (seat 1 ${esc(names[leg.seats[0]])}): ${leg.score.A} : ${leg.score.B}</p>`).join('')}
      <p style="margin:6px 0 0;font-size:22px;font-weight:900">Total ${log.total.A} : ${log.total.B}</p>`;
  };
  const sync = () => {
    draw();
    const cur = flat[at];
    const q = p.get('from') === 'import' ? `from=import&leg=${cur.leg}&order=${cur.round.n}` : `a=${refA}&b=${refB}&seed=${seed}&leg=${cur.leg}&order=${cur.round.n}`;
    history.replaceState(null, '', `#/replay?${q}`);
  };

  app.root.querySelector('#prev').addEventListener('click', () => { at = Math.max(0, at - 1); sync(); });
  app.root.querySelector('#next').addEventListener('click', () => { at = Math.min(flat.length - 1, at + 1); sync(); });
  app.root.querySelector('#nextLoss').addEventListener('click', () => {
    for (let i = at + 1; i < flat.length; i += 1) {
      if (flat[i].round.winner === 'B') { at = i; break; }
    }
    sync();
  });
  app.root.querySelector('#toArena').addEventListener('click', () => app.go('arena', { a: refA, b: refB, seed, at: at + 1 }));
  app.root.querySelector('#open').addEventListener('click', () => {
    app.importResult = null;
    app.go('replay', { a: app.root.querySelector('#ra').value, b: app.root.querySelector('#rb').value, seed: Number(app.root.querySelector('#rseed').value) >>> 0, leg: 1, order: 1 });
  });
  app.root.querySelector('#export').addEventListener('click', () => downloadText(`botarena-${log.bots.A.id}-vs-${log.bots.B.id}-seed-${log.seed}.json`, app.exportDuelLog(log)));
  app.root.querySelector('#importFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const result = await app.importLogText(await file.text());
    if (result.ok) app.go('replay', { from: 'import', leg: 1, order: 1 });
    else showStatus();
  });
  app.root.querySelector('#whyCounts').innerHTML = whyCountsHtml(log, names);
  showStatus();
  sync();
}

/** How this duel's 60 orders were settled, and every refused bid by reason: counted from the log. */
function whyCountsHtml(log, names) {
  const rounds = log.legs.flatMap((l) => l.rounds);
  const count = (why) => rounds.filter((r) => r.why === why).length;
  const refused = {};
  for (const r of rounds) for (const k of ['A', 'B']) {
    const b = r.bids[k];
    if (b.status === 'invalid') refused[b.reason] = (refused[b.reason] ?? 0) + 1;
  }
  const passes = (k) => rounds.filter((r) => r.bids[k].status === 'pass').length;
  const refusedText = Object.keys(refused).length ? Object.entries(refused).map(([why, n]) => `${n} ${esc(why)}`).join(', ') : 'none';
  return `<h3>Why, over all 60 orders</h3>
    <p style="margin:0;font-size:17px;line-height:1.55;font-weight:600">${count('low bid wins')} low bid wins · ${count('tie, seat 1 wins')} ties to seat 1<br>
    ${count('only valid bid')} only valid bid · ${count('no valid bid')} no valid bid<br>
    passes: ${esc(names.A)} ${passes('A')}, ${esc(names.B)} ${passes('B')}<br>refused bids: ${refusedText}</p>`;
}

function refOfLabel(label) {
  return label.id === 'pasted' ? 'pasted-v1' : `${label.id}-v${label.version}`;
}

function indexOf(flat, leg, order) {
  const i = flat.findIndex((f) => f.leg === leg && f.round.n === order);
  return i < 0 ? 0 : i;
}

export function downloadText(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
