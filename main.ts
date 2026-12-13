// GLOAMTIDE packager.
// Copies the playable game and its screenshots into the output directory
// the make.fun harness hands us, then asks the vendored kit helper to
// build the submission dossier under the official size caps.

import { cp, mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The kit's hard limits, spelled out once so the dossier and the copy
// step can never drift apart.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

async function copyTree(name: string): Promise<void> {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  await cp(from, to, { recursive: true, force: true });
  console.log(`copied ${name}/ -> ${to}`);
}

async function main(): Promise<void> {
  await mkdir(outputDir, { recursive: true });

  await copyTree("game");
  await copyTree("screenshots");

  const dossier = buildDossier(outputDir, caps);
  const dossierPath = join(outputDir, "dossier.json");
  await writeFile(dossierPath, dossier);
  console.log(`wrote ${dossierPath} (${dossier.byteLength} bytes)`);
  console.log("GLOAMTIDE packaged: fish the hour the harbor forgets.");
}

await main();
