// The built-in bots. Each is a plain bid(view) function of what the view holds, so each is
// deterministic; Dice draws from view.randomInt, its own seeded stream. Tactic ships in two
// real versions, v1 and v2, for the version comparison screen.

/** Sprint, the volume bidder: a thin quarter of the margin on everything it can carry. */
const sprint = {
  id: 'sprint', name: 'Sprint', version: '1', style: 'volume: thin margin, every order',
  bid(view) {
    const room = view.ceiling - view.cost;
    if (view.size > view.capacity || room < 1) return null;
    return view.cost + Math.max(1, Math.floor(room / 4));
  },
};

/** Vault, the margin bidder: asks the full ceiling, and only on orders worth 2 a unit or more. */
const vault = {
  id: 'vault', name: 'Vault', version: '1', style: 'margin: asks the ceiling',
  bid(view) {
    if (view.size > view.capacity) return null;
    if (view.ceiling - view.cost < 2 * view.size) return null;
    return view.ceiling;
  },
};

/** Tactic v1: cheap while capacity is plentiful for the orders left, dear once it is scarce. */
const tacticV1 = {
  id: 'tactic', name: 'Tactic', version: '1', style: 'adaptive: capacity vs orders left',
  bid(view) {
    const room = view.ceiling - view.cost;
    if (room < 1 || view.size > view.capacity) return null;
    const demand = view.ordersLeft * 3;
    const margin = view.capacity * 2 >= demand ? Math.floor(room / 3) : Math.floor((room * 2) / 3);
    return view.cost + Math.max(1, margin);
  },
};

/**
 * Tactic v2: the margin scales with how scarce capacity is, thin orders are skipped while
 * capacity is scarce, and spare capacity is sold off cheaply in the last orders.
 */
const tacticV2 = {
  id: 'tactic', name: 'Tactic', version: '2', style: 'adaptive: scarcity-scaled margin',
  bid(view) {
    const room = view.ceiling - view.cost;
    if (room < 1 || view.size > view.capacity) return null;
    const demand = view.ordersLeft * 3;
    const scarce = view.capacity * 2 < demand;
    if (scarce && room < 2 * view.size) return null;
    if (view.ordersLeft <= 4 && view.capacity >= view.size * 2) return view.cost + Math.max(1, Math.floor(room / 4));
    const margin = Math.floor((room * demand) / (demand + view.capacity * 3));
    return view.cost + Math.max(1, margin);
  },
};

/** Dice, the seeded pseudo-random bidder: any whole number from cost + 1 to the ceiling. */
const dice = {
  id: 'dice', name: 'Dice', version: '1', style: 'random: seeded draw',
  bid(view) {
    if (view.size > view.capacity || view.ceiling <= view.cost) return null;
    if (view.randomInt(1, 6) === 1) return null;
    return view.randomInt(view.cost + 1, view.ceiling);
  },
};

/** Sniper: waits for orders paying 3 or more a unit over cost, then undercuts the ceiling by a third. */
const sniper = {
  id: 'sniper', name: 'Sniper', version: '1', style: 'selective: rich orders only',
  bid(view) {
    const room = view.ceiling - view.cost;
    if (view.size > view.capacity || room < 3 * view.size) return null;
    return view.ceiling - Math.floor(room / 3);
  },
};

/** The current version of every built-in, in leaderboard order. */
export const BUILT_IN_BOTS = [sprint, vault, tacticV2, dice, sniper];

/** Every version, including the older Tactic v1. */
export const ALL_BOT_VERSIONS = [sprint, vault, tacticV1, tacticV2, dice, sniper];

export const TACTIC_VERSIONS = { v1: tacticV1, v2: tacticV2 };

export function findBot(id, version) {
  return ALL_BOT_VERSIONS.find((b) => b.id === id && (version === undefined || b.version === String(version))) ?? null;
}

/** A built-in as the engine takes it: the same pure bid function for both legs. */
export function engineBot(bot) {
  return { id: bot.id, name: bot.name, version: bot.version, bidForLeg: () => bot.bid };
}
