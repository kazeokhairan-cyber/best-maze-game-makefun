// Lantern Labyrinth — entry program for make.fun's "Make the best maze
// game" bounty (Node 22, standard library only).
//
// The game is the game/ folder beside this file: plain static files a
// desktop browser loads offline (game/index.html plus its ES modules in
// game/src/, no library, no network request). Six procedural labyrinths
// explored by lantern light — the map fills in as you walk, keys open the
// locked doors barring the glowing EXIT portal, stars reward detours,
// sentry wisps and spike runes make wrong turns cost hearts and seconds,
// and flares plus wall-breaks let you change the route. Every run is
// timed and step-counted.
//
// This program hands the entry in: it copies game/ and screenshots/ to
// /output and writes /output/dossier.json with the vendored make.fun
// library, refusing with a readable report if a cap is exceeded.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: dossier text budget, at most 4 screenshots of at most
// 256 KiB each, and game/ within its file-count, size and path limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Lantern Labyrinth handed in: game/, screenshots/ and dossier.json written.');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
