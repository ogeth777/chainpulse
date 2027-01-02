#!/usr/bin/env node
/**
 * Regenerate the embedded static-asset map `const A = {...}` in worker.js
 * from the files on disk. The Worker serves A, not root files, so A must
 * never be edited by hand.
 *
 * Usage:
 *   node scripts/build-worker.mjs          # rewrite worker.js if drifted
 *   node scripts/build-worker.mjs --check  # exit 1 if worker.js is drifted
 *
 * Asset set (matches the 69 embedded keys at db14048):
 *   - root *.html/*.js/*.css/*.txt/*.xml (excluding dotfiles and worker.js)
 *   - root JSON/Markdown only from an explicit allowlist (avoids leaking
 *     package-lock.json or ad-hoc notes via the static file handler)
 *   - coin/*.html, defi/*.html
 *   - .well-known/mcp/server-card.json, skills/chainpulse/SKILL.md
 *   - api/_upstreams.js while legacy api/ exists
 */
import { readdirSync, readFileSync, writeFileSync, lstatSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const WORKER = join(ROOT, "worker.js");

const ROOT_EXTS = [".html", ".js", ".css", ".txt", ".xml"];
const ROOT_EXCLUDE = new Set(["worker.js", "package.json", "package-lock.json", "README.md"]);
const ROOT_JSON_ALLOW = new Set(["agent.json", "glama.json", "openapi.json", "server.json"]);
const ROOT_MD_ALLOW = new Set(["AGENTS.md"]);
const EXTRA_ASSETS = [
  ".well-known/mcp/server-card.json",
  "skills/chainpulse/SKILL.md",
  "api/_upstreams.js", // removed automatically with legacy api/
];

function collectAssets() {
  const assets = new Map();
  const add = (rel) => {
    const abs = join(ROOT, rel);
    if (!existsSync(abs) || !lstatSync(abs).isFile()) return;
    assets.set(rel, readFileSync(abs, "utf8"));
  };

  for (const name of readdirSync(ROOT).sort()) {
    if (name.startsWith(".") || ROOT_EXCLUDE.has(name)) continue;
    const isJson = name.endsWith(".json") && ROOT_JSON_ALLOW.has(name);
    const isMd = name.endsWith(".md") && ROOT_MD_ALLOW.has(name);
    const isAssetExt = ROOT_EXTS.some((ext) => name.endsWith(ext));
    if (!isJson && !isMd && !isAssetExt) continue;
    add(name);
  }
  for (const dir of ["coin", "defi"]) {
    const abs = join(ROOT, dir);
    if (!existsSync(abs)) continue;
    for (const name of readdirSync(abs).sort()) {
      if (name.endsWith(".html")) add(`${dir}/${name}`);
    }
  }
  for (const rel of EXTRA_ASSETS) add(rel);

  return new Map([...assets.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

export function buildALine(assets) {
  return `const A=${JSON.stringify(Object.fromEntries(assets))};`;
}

export function buildWorkerSource(workerSource, assets) {
  const lines = workerSource.split("\n");
  const idx = lines.findIndex((l) => l.startsWith("const A="));
  if (idx === -1) throw new Error("build-worker: `const A=` line not found in worker.js");
  lines[idx] = buildALine(assets);
  return lines.join("\n");
}

function main() {
  const check = process.argv.includes("--check");
  const assets = collectAssets();
  const current = readFileSync(WORKER, "utf8");
  const next = buildWorkerSource(current, assets);
  if (check) {
    if (next !== current) {
      console.error(
        "build-worker: DRIFT — embedded A in worker.js does not match files on disk.\n" +
          "Run `npm run build:worker` and commit the result.",
      );
      process.exit(1);
    }
    console.log(`build-worker: ok (${assets.size} assets in sync)`);
    return;
  }
  if (next === current) {
    console.log(`build-worker: ok (${assets.size} assets, no drift)`);
  } else {
    writeFileSync(WORKER, next);
    console.log(`build-worker: regenerated A (${assets.size} assets) in worker.js`);
  }
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) main();
