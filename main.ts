// Submission hand-in program for MIRRORWORD (Node 22, standard library only).
// Copies game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output) and emits dossier.json.

import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const PROJECT_DIR = fileURLToPath(new URL('.', import.meta.url));
const DEST_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function safeSetMode(target: string, mode: number): void {
  try {
    chmodSync(target, mode);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === 'EPERM' || code === 'EACCES' || code === 'EROFS') return;
    throw error;
  }
}

function makeDirReady(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    safeSetMode(dir, 0o755);
  }
}

function mirrorCopyDirectory(sourceDir: string, targetDir: string): void {
  makeDirReady(targetDir);
  const items = readdirSync(sourceDir, { withFileTypes: true })
    .filter((item) => !item.name.startsWith('.'))
    .sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));

  for (const item of items) {
    const fromPath = join(sourceDir, item.name);
    const toPath = join(targetDir, item.name);
    const info = lstatSync(fromPath);
    if (info.isDirectory()) {
      mirrorCopyDirectory(fromPath, toPath);
    } else if (info.isFile()) {
      copyFileSync(fromPath, toPath);
      safeSetMode(toPath, 0o644);
    }
  }
}

function exportMirrorwordEntry(): void {
  // Never chmod DEST_DIR itself: inside the grader container /output is root-owned 0777.
  if (!existsSync(DEST_DIR)) {
    mkdirSync(DEST_DIR, { recursive: true });
  }

  const gameSource = join(PROJECT_DIR, 'game');
  const shotsSource = join(PROJECT_DIR, 'screenshots');

  mirrorCopyDirectory(gameSource, join(DEST_DIR, 'game'));
  if (existsSync(shotsSource)) {
    mirrorCopyDirectory(shotsSource, join(DEST_DIR, 'screenshots'));
  } else {
    makeDirReady(join(DEST_DIR, 'screenshots'));
  }

  try {
    const payload = buildDossier(DEST_DIR, GATE_CAPS);
    const dossierFile = join(DEST_DIR, 'dossier.json');
    writeFileSync(dossierFile, payload, { mode: 0o644 });
    safeSetMode(dossierFile, 0o644);
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(`main.ts: buildDossier failed validation: ${error.message}`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}

exportMirrorwordEntry();
