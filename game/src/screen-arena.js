// Arena: pick bot A, bot B and a seed, then play the duel order by order (play, pause, step
// forward and back). The two robots face each other across the order; their sealed bids turn
// over between them; capacity gauges drain; the sum of each order is written out in words.
import { robotSvg, lookOf } from './robot-portraits.js';
import { orderSum, verdictLabel, botNames, signed } from './replay-why-won.js';
import { escapeHtml as esc } from './escape-html.js';
import { shortHash as hashText } from './duel-log-hash.js';
import { START_CAPACITY, ORDERS_PER_DUEL } from './duel-engine.js';

const STEP_MS = 900;
const DEFAULTS = { a: 'tactic-v2', b: 'vault-v1', seed: '4127' };

export async function renderArena(app) {
  const p = app.params;
  const refA = p.get('a') ?? DEFAULTS.a;
  const refB = p.get('b') ?? DEFAULTS.b;
  const seed = clampSeed(p.get('seed') ?? DEFAULTS.seed);
  const log = await app.getLog(refA, refB, seed);
  const flat = flatten(log);
  let at = clampAt(Number(p.get('at') ?? 1), flat.length);
  let playing = false;

  const options = (sel) => app.botChoices().map((c) => `<option value="${c.ref}"${c.ref === sel ? ' selected' : ''}>${esc(c.label)}</option>`).join('');
  app.root.innerHTML = `
    <div class="controls">
      <label>Bot A <select id="pickA">${options(refA)}</select></label>
      <label>Bot B <select id="pickB">${options(refB)}</select></label>
      <label>Seed <input id="seed" type="number" min="0" max="4294967295" value="${seed}"></label>
      <button class="btn" id="newSeed" title="Next seed">+1</button>
      <span class="spacer"></span>
      <button class="btn" id="first" title="First order">⏮</button>
      <button class="btn" id="back" title="Step back">◀ Step</button>
      <button class="btn primary" id="play">▶ Play</button>
      <button class="btn" id="fwd" title="Step forward">Step ▶</button>
      <button class="btn" id="last" title="Last order">⏭</button>
      <button class="btn" id="toReplay">Replay ↗</button>
    </div>
    <div id="stage"></div>`;

  const stage = app.root.querySelector('#stage');
  const draw = (animate) => {
    stage.innerHTML = stageHtml(log, flat, at, animate);
    stage.querySelectorAll('.strip .c[data-at]').forEach((c) => c.addEventListener('click', () => { stop(); at = Number(c.dataset.at); sync(true); }));
  };
  const sync = (animate) => {
    draw(animate);
    history.replaceState(null, '', `#/arena?a=${refA}&b=${refB}&seed=${seed}&at=${at}`);
    app.root.querySelector('#play').textContent = playing ? '❚❚ Pause' : '▶ Play';
  };
  const stop = () => {
    playing = false;
    for (const t of app.timers) clearInterval(t);
    app.timers = [];
  };
  const reopen = (params) => app.go('arena', { a: refA, b: refB, seed, at: 1, ...params });

  app.root.querySelector('#pickA').addEventListener('change', (e) => reopen({ a: e.target.value }));
  app.root.querySelector('#pickB').addEventListener('change', (e) => reopen({ b: e.target.value }));
  app.root.querySelector('#seed').addEventListener('change', (e) => reopen({ seed: clampSeed(e.target.value) }));
  app.root.querySelector('#newSeed').addEventListener('click', () => reopen({ seed: (seed + 1) >>> 0 }));
  app.root.querySelector('#first').addEventListener('click', () => { stop(); at = 1; sync(true); });
  app.root.querySelector('#last').addEventListener('click', () => { stop(); at = flat.length; sync(true); });
  app.root.querySelector('#back').addEventListener('click', () => { stop(); at = clampAt(at - 1, flat.length); sync(true); });
  app.root.querySelector('#fwd').addEventListener('click', () => { stop(); at = clampAt(at + 1, flat.length); sync(true); });
  app.root.querySelector('#play').addEventListener('click', () => {
    if (playing) { stop(); sync(false); return; }
    playing = true;
    if (at >= flat.length) at = 0;
    const tick = () => {
      if (at >= flat.length) { stop(); sync(false); return; }
      at += 1;
      sync(true);
    };
    tick();
    app.timers.push(setInterval(tick, STEP_MS));
  });
  app.root.querySelector('#toReplay').addEventListener('click', () => {
    const cur = flat[at - 1];
    app.go('replay', { a: refA, b: refB, seed, leg: cur.leg, order: cur.round.n });
  });
  sync(true);
}

/** Both legs as one list of 60 steps: { leg, legIndex, round }. */
export function flatten(log) {
  const out = [];
  log.legs.forEach((leg, li) => leg.rounds.forEach((round) => out.push({ leg: leg.leg, legIndex: li, seats: leg.seats, round })));
  return out;
}

function stageHtml(log, flat, at, animate) {
  const cur = flat[at - 1];
  const r = cur.round;
  const names = botNames(log);
  const seat1 = cur.seats[0];
  const leg1Final = log.legs[0].score;
  const total = (k) => (cur.leg === 1 ? r.score[k] : leg1Final[k] + r.score[k]);
  const fighter = (k) => {
    const id = log.bots[k].id;
    const mood = r.winner === k ? 'win' : r.winner === null ? 'idle' : 'lose';
    const cap = r.capacity[k];
    const spentNow = r.winner === k ? r.size : 0;
    const cells = Array.from({ length: START_CAPACITY }, (_, i) => `<span class="cell ${i < cap ? 'on' : i < cap + spentNow ? 'spent' : ''}"></span>`).join('');
    return `<section class="fighter ${r.winner === k ? 'winner' : ''}" style="--bot:${lookOf(id).color}">
      <div class="name">${esc(names[k])}</div>
      <div class="seat">v${esc(log.bots[k].version)} · seat ${k === seat1 ? '1<span class="prio">wins ties</span>' : '2'}</div>
      ${robotSvg(id, { size: 176, facing: k === 'A' ? 'right' : 'left', mood })}
      <div class="gauge"><div class="cells">${cells}</div>
        <div class="label"><span>capacity</span><span><b>${cap}</b> / ${START_CAPACITY}</span></div></div>
      <div class="scorebox"><div><div class="n">${r.score[k]}</div><div class="k">LEG ${cur.leg}</div></div>
        <div><div class="n">${total(k)}</div><div class="k">DUEL TOTAL</div></div></div>
    </section>`;
  };
  const bidCard = (k) => {
    const b = r.bids[k];
    const id = log.bots[k].id;
    const cls = b.status === 'valid' ? (r.winner === k ? 'win' : '') : b.status === 'pass' ? 'pass' : 'invalid';
    const amount = b.status === 'pass' ? 'PASS' : b.bid === null ? '—' : String(b.bid);
    const note = r.winner === k ? `WINS ${signed(r.profit)}` : b.status === 'valid' ? (r.why === 'tie, seat 1 wins' ? 'tie, seat 2' : 'higher bid') : b.status === 'pass' ? 'passed' : esc(b.reason);
    return `<div class="bidcard ${cls}" style="--bot:${lookOf(id).color}${animate ? '' : ';animation:none'}">
      <div class="who">${esc(names[k])} bids</div><div class="amount">${amount}</div><div class="note">${note}</div></div>`;
  };
  const crates = '<i></i>'.repeat(r.size);
  const winnerName = r.winner ? names[r.winner] : 'nobody';
  const verdict = r.winner ? `${verdictLabel(r)} → ${esc(winnerName)} ${signed(r.profit)}` : 'NO VALID BID → nobody wins';
  const strips = log.legs.map((leg, li) => {
    const cells = leg.rounds.map((round, i) => {
      const idx = li * ORDERS_PER_DUEL + i + 1;
      if (idx > at) return `<span class="c future" data-at="${idx}"></span>`;
      const color = round.winner ? lookOf(log.bots[round.winner].id).color : '';
      return `<span class="c ${round.winner ? '' : 'none'} ${idx === at ? 'cur' : ''}" data-at="${idx}" style="${color ? 'background:' + color : ''}" title="order ${round.n}">${round.winner ? round.price : '·'}</span>`;
    }).join('');
    const shown = at >= (li + 1) * ORDERS_PER_DUEL ? leg.rounds[ORDERS_PER_DUEL - 1] : at > li * ORDERS_PER_DUEL ? leg.rounds[at - li * ORDERS_PER_DUEL - 1] : null;
    const tot = shown ? `<span style="--bot:${lookOf(log.bots.A.id).color}">${shown.score.A}</span> : <span style="--bot:${lookOf(log.bots.B.id).color}">${shown.score.B}</span>` : '—';
    return `<div class="lab">LEG ${leg.leg}</div><div class="cells">${cells}</div><div class="tot">seat 1: ${esc(names[leg.seats[0]])} · ${tot}</div>`;
  }).join('');
  return `
    <div class="stage-head">
      <div class="legline">Leg ${cur.leg} · Order ${r.n} / ${ORDERS_PER_DUEL}<small>step ${at} of ${flat.length}</small></div>
      <div class="idline mid"><span><span class="k">SEED</span><span class="v">${log.seed}</span></span><span><span class="k">HASH</span><span class="v">${shortHashOf(log)}</span></span></div>
    </div>
    <div class="stage">
      ${fighter('A')}
      <div class="center">
        <div class="order-card">
          <div class="num">ORDER<b>#${r.n}</b></div>
          <div class="fact"><div class="n">${r.size}</div><div class="k">SIZE</div><div class="crates">${crates}</div></div>
          <div class="fact"><div class="n">${r.cost}</div><div class="k">COST (3 × ${r.size})</div></div>
          <div class="fact"><div class="n">${r.ceiling}</div><div class="k">CEILING</div></div>
        </div>
        <div class="bids">${bidCard('A')}${bidCard('B')}</div>
        <div class="verdict"><div class="big">${verdict}</div><div class="sum">${esc(orderSum(log, r))}</div>
          <div class="math">${esc(moneyLine(names, r))}</div></div>
      </div>
      ${fighter('B')}
    </div>
    <div class="strip">${strips}</div>
    <div class="ticker">${flat.slice(Math.max(0, at - 4), at - 1).reverse().map((f) => `<div><b>L${f.leg} #${f.round.n}</b> ${esc(orderSum(log, f.round))}</div>`).join('') || '<div class="muted">The first order: no earlier orders yet.</div>'}</div>
    <div class="legend"><span>Cell = winning price, colour = winner</span><span><i style="background:#2a3140"></i>no valid bid</span>
      <span>Capacity: <i style="background:#3b2830"></i>spent this order</span><span>Ties go to seat 1 · seats swap in leg 2</span></div>`;
}

/** The winner's money and capacity, as arithmetic: "Tactic earns 16 − 12 = +4 · capacity 15 − 4 = 11". */
function moneyLine(names, r) {
  if (r.winner === null) return 'Nobody earns or spends anything on this order.';
  const before = r.capacity[r.winner] + r.size;
  return `${names[r.winner]} earns ${r.price} − ${r.cost} = ${signed(r.profit)} · capacity ${before} − ${r.size} = ${r.capacity[r.winner]}`;
}

let hashMemo = { log: null, hash: '' };
function shortHashOf(log) {
  if (hashMemo.log !== log) hashMemo = { log, hash: hashText(log) };
  return hashMemo.hash;
}
function clampSeed(value) {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= 0 ? n % 4294967296 : 1;
}

function clampAt(n, max) {
  return Number.isFinite(n) ? Math.min(max, Math.max(1, Math.floor(n))) : 1;
}
