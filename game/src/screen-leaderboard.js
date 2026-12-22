// Leaderboard: the round-robin league of every built-in bot, played live by the engine when the
// screen opens, with wins, draws, losses, league points and average score, and a head-to-head grid.
import { robotSvg, lookOf } from './robot-portraits.js';
import { oneDecimal, POINTS_WIN, POINTS_DRAW } from './round-robin-leaderboard.js';
import { escapeHtml as esc } from './escape-html.js';

export async function renderLeaderboard(app) {
  const league = app.runLeague();
  const bots = league.rows.map((r) => r.bot);
  const seeds = league.seeds;
  const seedText = isRun(seeds) ? `${seeds[0]}–${seeds[seeds.length - 1]}` : seeds.join(', ');
  const rows = league.rows.map((r, i) => `
    <tr class="${i === 0 ? 'top' : ''}" style="--bot:${lookOf(r.bot.id).color}">
      <td class="rank">${i + 1}</td>
      <td class="bot"><div class="wrap">${robotSvg(r.bot.id, { size: 46, mood: i === 0 ? 'win' : 'idle' })}<div><span class="nm">${esc(r.bot.name)}</span> <span class="muted" style="font-size:18px">v${esc(r.bot.version)}</span><span class="st">${esc(r.bot.style)}</span></div></div></td>
      <td>${r.played}</td><td>${r.wins}</td><td>${r.draws}</td><td>${r.losses}</td>
      <td class="pts">${r.points}</td><td>${oneDecimal(r.average)}</td>
    </tr>`).join('');
  const head = bots.map((b) => `<th style="color:${lookOf(b.id).color}">${esc(b.name.slice(0, 6))}</th>`).join('');
  const grid = bots.map((a) => `<tr><th style="color:${lookOf(a.id).color};text-align:left">${esc(a.name)}</th>${bots.map((b) => {
    if (a === b) return '<td class="muted">·</td>';
    const c = league.matrix.get(a.id).get(b.id);
    const tone = c.wins > c.losses ? 'color:var(--ok)' : c.wins < c.losses ? 'color:var(--bad)' : '';
    return `<td style="${tone}">${c.wins}-${c.draws}-${c.losses}</td>`;
  }).join('')}</tr>`).join('');

  app.root.innerHTML = `
    <div class="lb-head">
      <h1>Round-robin league</h1>
      <div style="font-size:20px;font-weight:700" class="muted">${bots.length} bots · ${league.duels} duels · seeds ${seedText} · every pair in both seat orders</div>
    </div>
    <div class="lb-grid">
      <section class="panel" style="padding:6px 10px">
        <table class="league">
          <tr><th>#</th><th>BOT</th><th>DUELS</th><th>W</th><th>D</th><th>L</th><th>PTS</th><th>AVG SCORE</th></tr>
          ${rows}
        </table>
      </section>
      <aside class="side">
        <section class="panel">
          <h3>Head to head · W-D-L (row vs column)</h3>
          <table class="matrix"><tr><th></th>${head}</tr>${grid}</table>
        </section>
        <section class="panel">
          <h3>How it is scored</h3>
          <p style="margin:0;font-size:16px;line-height:1.5">Each duel is 30 orders played twice, seats swapped. Higher total wins: <b>${POINTS_WIN} points</b>, a draw <b>${POINTS_DRAW}</b>. Avg score is the bot's mean duel total (both legs). Every duel here reopens in Replay from its seed.</p>
          <div class="controls" style="margin:10px 0 0">
            <button class="btn" id="openTop">Replay #1 vs #2, seed ${seeds[0]}</button>
          </div>
        </section>
      </aside>
    </div>`;
  app.root.querySelector('#openTop').addEventListener('click', () => {
    const [a, b] = league.rows;
    app.go('replay', { a: app.refOf(a.bot), b: app.refOf(b.bot), seed: seeds[0], leg: 1, order: 1 });
  });
}

function isRun(seeds) {
  return seeds.every((s, i) => i === 0 || s === seeds[i - 1] + 1);
}
