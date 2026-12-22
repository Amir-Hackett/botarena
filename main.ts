// BotArena's hand-in program (Node 22, standard library only). It copies the app (game/) and its
// screenshots (screenshots/) from beside this file into the output directory and writes
// dossier.json there with make.fun's buildDossier, unchanged in vendor/. Two runs write the same
// bytes: the copies are byte for byte and buildDossier is deterministic.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts      (in the grader: /output)

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The gate's caps (the dossier house's gate.json): only text_max_bytes shapes the bytes. */
const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(here, name);
  const to = join(out, name);
  if (!existsSync(from)) throw new Error(`${name}/ is missing beside main.ts`);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

mkdirSync(out, { recursive: true });
copyTree('game');
copyTree('screenshots');
for (const name of readdirSync(join(out, 'screenshots'))) {
  if (!/\.(png|jpe?g)$/i.test(name)) rmSync(join(out, 'screenshots', name), { force: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, GATE_CAPS));
  console.log(`main.ts: wrote game/, screenshots/ and dossier.json to ${out}`);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`main.ts: buildDossier refused the entry: ${error.message}`);
  process.exitCode = 1;
}
