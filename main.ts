// ROOTWRIGHT hand-in (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate's own caps (gate.json): text_max_bytes shapes the dossier bytes;
// the rest refuse an entry the scorer would refuse.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`ROOTWRIGHT dossier written: ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(listRefusals(out).map((l) => `  ${l}`).join('\n') || '  (no further detail)');
  process.exitCode = 1;
}

// Small local mirror of the gate checks, so a local run names every refusal
// instead of only the first one buildDossier stops at.
function listRefusals(dir) {
  const found = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (d, rel) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = rel ? `${rel}/${e.name}` : e.name;
      entries++;
      if (Buffer.byteLength(p) > 1000) found.push(`dossier cap: game/${p} path over 1000 bytes`);
      const st = lstatSync(join(d, e.name));
      if (st.isDirectory()) walk(join(d, e.name), p);
      else if (st.isFile()) bytes += st.size;
      else found.push(`dossier: game/${p} is not a plain file`);
    }
  };
  try { walk(gameDir, ''); } catch { found.push('dossier: game/ cannot be read'); }
  if (entries > 993) found.push(`dossier cap: game/ has ${entries} entries (max 993)`);
  if (bytes > 50331648) found.push(`dossier cap: game/ is ${bytes} bytes (max 50331648)`);
  let indexBytes = -1;
  try { indexBytes = readFileSync(join(gameDir, 'index.html')).length; } catch { found.push('dossier: game/index.html is missing'); }
  if (indexBytes > 1048576) found.push(`dossier cap: game/index.html is ${indexBytes} bytes (max 1048576)`);
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: bad name`);
      const b = lstatSync(join(shotsDir, name)).size;
      if (b > 262144) found.push(`dossier cap: screenshots/${name} is ${b} bytes (max 262144)`);
      const head = readFileSync(join(shotsDir, name)).subarray(0, 3);
      const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e;
      const isJpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpg) found.push(`dossier: screenshots/${name} is neither PNG nor JPEG`);
    }
  } catch { found.push('dossier: screenshots/ is missing'); }
  return found;
}
