// Version comparison: version X and version Y of a bot against the same three opponents on the
// same seeds; the score difference, and every order whose winner changed, each opening in Replay.
import { robotSvg, lookOf } from './robot-portraits.js';
import { bidInWords, signed } from './replay-why-won.js';
import { escapeHtml as esc } from './escape-html.js';
import { COMPARE_SEEDS } from './version-comparison.js';
import { findBot } from './built-in-bots.js';

const DEFAULTS = { x: 'tactic-v1', y: 'tactic-v2', o1: 'sprint-v1', o2: 'vault-v1', o3: 'dice-v1' };

export async function renderVersions(app) {
  const p = app.params;
  const pick = (k) => p.get(k) ?? DEFAULTS[k];
  const bot = (ref) => {
    const m = /^([a-z]+)-v(.+)$/.exec(ref);
    return (m && findBot(m[1], m[2])) ?? null;
  };
  const X = bot(pick('x')), Y = bot(pick('y'));
  const opps = ['o1', 'o2', 'o3'].map((k) => bot(pick(k))).filter(Boolean);
  if (!X || !Y || opps.length !== 3) throw new Error('pick built-in bots for X, Y and three opponents');
  const cmp = app.compareVersions(X, Y, opps, COMPARE_SEEDS);
  const d = cmp.total.y.score - cmp.total.x.score;
  const lx = `${X.name} v${X.version}`, ly = `${Y.name} v${Y.version}`;
  const builtIns = app.botChoices().filter((c) => c.id !== 'pasted');
  const options = (sel) => builtIns.map((c) => `<option value="${c.ref}"${c.ref === sel ? ' selected' : ''}>${esc(c.label)}</option>`).join('');
  const wl = (t) => `${t.wins}-${t.draws}-${t.losses}`;
  const rows = cmp.perOpponent.map((r) => `
    <tr><td><span style="display:inline-flex;align-items:center;gap:8px;color:${lookOf(r.opponent.id).color}">${robotSvg(r.opponent.id, { size: 34 })}${esc(r.opponent.name)}</span></td>
      <td>${r.x.score}<span class="wl">W-D-L ${wl(r.x)}</span></td>
      <td>${r.y.score}<span class="wl">W-D-L ${wl(r.y)}</span></td>
      <td style="color:${r.delta > 0 ? 'var(--ok)' : r.delta < 0 ? 'var(--bad)' : 'inherit'}">${signed(r.delta)}</td></tr>`).join('');
  const changeItems = cmp.changes.map((c) => {
    const verb = (side) => (side.winner === 'A' ? `won at ${side.bid.bid}` : side.winner === 'B' ? `lost (${bidInWords(side.bid)} vs ${side.oppBid.bid})` : `nobody won (${bidInWords(side.bid)})`);
    const gain = c.y.winner === 'A' ? 'gain' : c.x.winner === 'A' ? 'loss' : '';
    return `<li><a href="#/replay?a=${app.refOf(Y)}&b=${app.refOf(c.opponent)}&seed=${c.seed}&leg=${c.leg}&order=${c.n}">
      <span class="w">vs ${esc(c.opponent.name)} · s${c.seed} · L${c.leg} #${c.n}</span>
      <span class="${gain}">v${esc(X.version)} ${esc(verb(c.x))} → v${esc(Y.version)} ${esc(verb(c.y))}</span></a></li>`;
  }).join('');

  app.root.innerHTML = `
    <div class="controls">
      <label>Version X <select id="vx">${options(app.refOf(X))}</select></label>
      <label>Version Y <select id="vy">${options(app.refOf(Y))}</select></label>
      <label>Opponents ${['o1', 'o2', 'o3'].map((k, i) => `<select id="${k}">${options(app.refOf(opps[i]))}</select>`).join('')}</label>
      <span class="muted" style="font-weight:700">seeds ${cmp.seeds[0]}–${cmp.seeds[cmp.seeds.length - 1]}, same for both</span>
    </div>
    <div class="vs-hero">
      <div style="display:flex;align-items:center;gap:6px">${robotSvg(Y.id, { size: 90, mood: d >= 0 ? 'win' : 'lose' })}<div class="delta ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${signed(d)}</div></div>
      <div class="what">${esc(ly)} vs ${esc(lx)}: ${cmp.total.y.score} vs ${cmp.total.x.score} points over ${cmp.duelsEach} duels each
        <small>W-D-L ${wl(cmp.total.y)} vs ${wl(cmp.total.x)} · ${cmp.changes.length} orders changed winner · each opens in Replay</small></div>
    </div>
    <div class="vs-grid">
      <div>
        <section class="panel" style="padding:8px 12px">
          <table class="opp"><tr><th>OPPONENT</th><th>${esc(lx).toUpperCase()}</th><th>${esc(ly).toUpperCase()}</th><th>DIFF</th></tr>${rows}</table>
        </section>
        <section class="panel" style="margin-top:12px">
          <h2>Bot interface · what ${esc(Y.name)} v${esc(Y.version)} implements</h2>
<pre class="code"><span class="kw">export default</span> {
  name: '${esc(Y.name)}', version: '${esc(Y.version)}',
  bid(view) {  <span class="c">// size, ceiling, cost, capacity, score,</span>
               <span class="c">// order, ordersLeft, leg, seat, randomInt(lo, hi)</span>
    <span class="kw">return</span> view.cost + 1;  <span class="c">// whole number = bid, null = pass</span>
  },
};</pre>
        </section>
      </div>
      <section class="panel">
        <h2>Orders where the result changed (${cmp.changes.length})</h2>
        <ul class="changes">${changeItems}</ul>
      </section>
    </div>`;
  const reopen = () => app.go('versions', Object.fromEntries(['vx', 'vy', 'o1', 'o2', 'o3'].map((id) => [id === 'vx' ? 'x' : id === 'vy' ? 'y' : id, app.root.querySelector('#' + id).value])));
  for (const id of ['vx', 'vy', 'o1', 'o2', 'o3']) app.root.querySelector('#' + id).addEventListener('change', reopen);
}
