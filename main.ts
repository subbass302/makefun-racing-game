// TURBO SUNSET GP — contest packaging entry point.
//
// Run with:  node main.ts
// (or MAKEFUN_OUTPUT_DIR=<dir> node main.ts for a local dry run)
//
// It copies game/ and screenshots/ into the output directory and writes
// dossier.json with the vendor buildDossier() using the contest caps.
// If the vendor reports rejections, they are printed and the exit code is 1.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(fileURLToPath(new URL('.', import.meta.url)));
const outDir = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : '/output';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000
};

for (const required of ['game/index.html', 'screenshots']) {
  if (!existsSync(join(repoRoot, required))) {
    console.error('missing required path: ' + required);
    process.exit(1);
  }
}

mkdirSync(outDir, { recursive: true });
for (const name of ['game', 'screenshots']) {
  const dest = join(outDir, name);
  rmSync(dest, { recursive: true, force: true });
  cpSync(join(repoRoot, name), dest, { recursive: true });
}

const dossierBytes = buildDossier(outDir, caps);
writeFileSync(join(outDir, 'dossier.json'), dossierBytes);
const dossier = JSON.parse(Buffer.from(dossierBytes).toString('utf8'));

const shotCount = dossier.images ? dossier.images.length : 0;
console.log('packaged TURBO SUNSET GP -> ' + outDir);
console.log('screenshots: ' + shotCount + ', dossier bytes: ' + dossierBytes.length);

if (dossier.rejections && dossier.rejections.length > 0) {
  console.error('vendor rejections:');
  for (const r of dossier.rejections) console.error('  - ' + JSON.stringify(r));
  process.exit(1);
}
console.log('no rejections');
