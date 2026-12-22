// Each built-in bot's robot, drawn in SVG: its own silhouette, colour and stance for how it
// bids. Sprint leans in on one wheel, Vault squats behind a safe door, Tactic stands tall with
// a lens and antenna, Dice tilts on spring legs with pips, Sniper peers down a long scope.

export const BOT_LOOKS = {
  sprint: { color: '#ff8c42', dark: '#7a3a10' },
  vault: { color: '#f2c14e', dark: '#6e5110' },
  tactic: { color: '#2ec4b6', dark: '#0d5c55' },
  dice: { color: '#e46bd0', dark: '#6b1f5f' },
  sniper: { color: '#9bd34d', dark: '#3f5e15' },
  pasted: { color: '#7aa7ff', dark: '#22396b' },
};

export function lookOf(id) {
  return BOT_LOOKS[id] ?? BOT_LOOKS.pasted;
}

/** The robot of bot `id` as an SVG string. facing 'right' or 'left'; mood 'idle', 'win' or 'lose'. */
export function robotSvg(id, { size = 180, facing = 'right', mood = 'idle' } = {}) {
  const look = lookOf(id);
  const eye = mood === 'win' ? '#ffffff' : mood === 'lose' ? '#5b6272' : '#e9fbff';
  const body = (BODIES[id] ?? BODIES.pasted)(look.color, look.dark, eye);
  const flip = facing === 'left' ? 'transform="translate(200 0) scale(-1 1)"' : '';
  const glow = mood === 'win' ? `<ellipse cx="100" cy="226" rx="70" ry="9" fill="${look.color}" opacity=".35"/>` : '';
  return `<svg class="robot robot-${id} mood-${mood}" viewBox="0 0 200 240" width="${size}" height="${Math.round(size * 1.2)}" role="img" aria-label="${id} robot">`
    + `<ellipse cx="100" cy="228" rx="62" ry="7" fill="#000" opacity=".35"/>${glow}<g ${flip}>${body}</g></svg>`;
}

const BODIES = {
  // Sprint: lean wedge on a single wheel, swept visor, arms thrown back.
  sprint: (c, d, e) => `
    <g transform="rotate(12 100 150)">
      <circle cx="100" cy="206" r="20" fill="${d}"/><circle cx="100" cy="206" r="9" fill="${c}"/>
      <path d="M78 186 L122 186 L132 112 L70 120 Z" fill="${c}"/>
      <path d="M84 176 L118 176" stroke="${d}" stroke-width="5"/>
      <path d="M70 128 L40 150 L46 158 L76 140 Z" fill="${d}"/>
      <path d="M128 120 L152 104 L158 112 L132 132 Z" fill="${d}"/>
      <path d="M72 112 Q76 60 118 62 Q146 66 140 104 Z" fill="${c}"/>
      <path d="M96 80 L142 84 L138 98 L92 94 Z" fill="${d}"/><path d="M104 85 L136 88" stroke="${e}" stroke-width="5" stroke-linecap="round"/>
      <path d="M78 70 L58 58" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
    </g>`,
  // Vault: a wide strongbox, head sunk into its shoulders, a safe dial on the chest, arms folded.
  vault: (c, d, e) => `
    <rect x="66" y="188" width="26" height="32" rx="4" fill="${d}"/><rect x="108" y="188" width="26" height="32" rx="4" fill="${d}"/>
    <rect x="36" y="92" width="128" height="102" rx="12" fill="${c}"/>
    <circle cx="100" cy="140" r="27" fill="${d}"/><circle cx="100" cy="140" r="19" fill="${c}"/>
    <path d="M100 124 L100 140 L112 148" stroke="${d}" stroke-width="5" stroke-linecap="round" fill="none"/>
    <rect x="30" y="160" width="140" height="18" rx="9" fill="${d}"/>
    <rect x="68" y="56" width="64" height="42" rx="8" fill="${c}"/>
    <rect x="76" y="68" width="48" height="16" rx="4" fill="${d}"/>
    <rect x="82" y="72" width="12" height="8" rx="2" fill="${e}"/><rect x="106" y="72" width="12" height="8" rx="2" fill="${e}"/>`,
  // Tactic: tall and upright, one big lens, an antenna, a gauge held up in one hand.
  tactic: (c, d, e) => `
    <rect x="80" y="170" width="14" height="50" rx="4" fill="${d}"/><rect x="106" y="170" width="14" height="50" rx="4" fill="${d}"/>
    <rect x="68" y="96" width="64" height="82" rx="10" fill="${c}"/>
    <rect x="78" y="110" width="44" height="8" rx="4" fill="${d}"/><rect x="78" y="124" width="30" height="8" rx="4" fill="${d}"/>
    <path d="M132 108 L156 84" stroke="${d}" stroke-width="10" stroke-linecap="round"/>
    <rect x="146" y="58" width="30" height="26" rx="4" fill="${d}"/><path d="M152 78 L160 66 L170 72" stroke="${c}" stroke-width="3" fill="none"/>
    <path d="M68 110 L52 150" stroke="${d}" stroke-width="10" stroke-linecap="round"/>
    <rect x="70" y="40" width="60" height="50" rx="14" fill="${c}"/>
    <circle cx="104" cy="64" r="15" fill="${d}"/><circle cx="104" cy="64" r="8" fill="${e}"/>
    <path d="M86 40 L80 16" stroke="${d}" stroke-width="4"/><circle cx="80" cy="14" r="6" fill="${c}"/>`,
  // Dice: a tilted cube on spring legs, pips on its chest, a smaller cube for a head.
  dice: (c, d, e) => `
    <path d="M78 186 l-8 6 l16 6 l-16 6 l16 6 l-8 6" stroke="${d}" stroke-width="6" fill="none" stroke-linejoin="round"/>
    <path d="M122 186 l-8 6 l16 6 l-16 6 l16 6 l-8 6" stroke="${d}" stroke-width="6" fill="none" stroke-linejoin="round"/>
    <g transform="rotate(-9 100 140)">
      <rect x="54" y="96" width="92" height="92" rx="16" fill="${c}"/>
      <circle cx="76" cy="118" r="8" fill="${d}"/><circle cx="124" cy="118" r="8" fill="${d}"/><circle cx="100" cy="142" r="8" fill="${d}"/>
      <circle cx="76" cy="166" r="8" fill="${d}"/><circle cx="124" cy="166" r="8" fill="${d}"/>
      <path d="M54 130 L30 112" stroke="${d}" stroke-width="9" stroke-linecap="round"/><path d="M146 130 L170 150" stroke="${d}" stroke-width="9" stroke-linecap="round"/>
    </g>
    <g transform="rotate(14 104 66)">
      <rect x="76" y="40" width="56" height="52" rx="12" fill="${c}"/>
      <circle cx="94" cy="64" r="7" fill="${e}"/><circle cx="116" cy="64" r="7" fill="${e}"/>
      <path d="M94 80 Q105 86 116 80" stroke="${d}" stroke-width="4" fill="none"/>
    </g>`,
  // Sniper: a thin frame on long tripod legs, its head a long scope pointed forward.
  sniper: (c, d, e) => `
    <path d="M100 150 L70 222 M100 150 L130 222 M100 150 L104 222" stroke="${d}" stroke-width="7" stroke-linecap="round"/>
    <path d="M84 156 L100 96 L116 156 Z" fill="${c}"/>
    <path d="M110 116 L170 128" stroke="${d}" stroke-width="7" stroke-linecap="round"/>
    <rect x="70" y="58" width="52" height="40" rx="10" fill="${c}"/>
    <rect x="116" y="66" width="62" height="20" rx="6" fill="${d}"/><circle cx="178" cy="76" r="12" fill="${c}"/><circle cx="178" cy="76" r="6" fill="${e}"/>
    <rect x="84" y="70" width="18" height="8" rx="3" fill="${d}"/>
    <path d="M82 58 L76 40 L90 46" stroke="${d}" stroke-width="4" fill="none"/>`,
  // A pasted bot: a plain capsule with a code bracket face.
  pasted: (c, d, e) => `
    <rect x="80" y="176" width="14" height="44" rx="4" fill="${d}"/><rect x="106" y="176" width="14" height="44" rx="4" fill="${d}"/>
    <rect x="60" y="56" width="80" height="128" rx="40" fill="${c}"/>
    <path d="M86 96 L76 108 L86 120 M114 96 L124 108 L114 120" stroke="${e}" stroke-width="6" fill="none" stroke-linecap="round"/>
    <rect x="80" y="140" width="40" height="8" rx="4" fill="${d}"/>`,
};
