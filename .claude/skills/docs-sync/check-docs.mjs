#!/usr/bin/env node
// Detects docs that may be stale relative to the code they describe.
//
// Each doc declares its sources in a YAML front matter:
//   ---
//   fuentes:
//     - src/path/to/file.ts               (a file or folder of this repo)
//     - backend:app/Services/Foo.php      (`<alias>:` = external repo from config.json)
//   backend_ref: abc1234                  (`<alias>_ref` = external commit verified against)
//   verificado: 2026-11-24
//   ---
//
// A doc is stale when one of its local sources changed in a commit after the last
// commit that touched the doc, when a source is modified in the working tree but the
// doc isn't, or when an external source changed between `<alias>_ref` and the repo's
// configured ref. Comparing against the doc's own last commit (instead of a stored
// hash) lets the code change and its doc update ship in the same commit.
//
// Usage (from the repo root):
//   node .claude/skills/docs-sync/check-docs.mjs                 full report
//   node .claude/skills/docs-sync/check-docs.mjs --working-tree  only uncommitted changes
//   node .claude/skills/docs-sync/check-docs.mjs --fetch         fetch external repos first
//   node .claude/skills/docs-sync/check-docs.mjs --strict        exit 1 when issues are found

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const args = new Set(process.argv.slice(2));
const workingTreeOnly = args.has("--working-tree");
const root = process.cwd();
const configPath = join(dirname(fileURLToPath(import.meta.url)), "config.json");
const config = existsSync(configPath)
  ? JSON.parse(readFileSync(configPath, "utf8"))
  : {};
const docsDir = join(root, config.docsDir ?? "docs");
const repos = Object.fromEntries(
  Object.entries(config.repos ?? {}).map(([alias, repo]) => [
    alias,
    { dir: resolve(root, repo.path), ref: repo.ref ?? "origin/HEAD" },
  ]),
);

function git(cwd, gitArgs) {
  try {
    return execFileSync("git", gitArgs, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

function walk(dir, predicate, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, predicate, out);
    else if (predicate(path)) out.push(path);
  }
  return out;
}

const toPosix = (path) => path.split(sep).join("/");
// Folders like `[id]` would otherwise be read by git as glob patterns.
const literal = (paths) => paths.map((path) => `:(literal)${path}`);

// Minimal YAML subset: `key: value` and `- item` lists under a key.
function parseFrontMatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  const meta = {};
  let listKey = null;
  for (const line of match[1].split(/\r?\n/)) {
    const item = line.match(/^\s+-\s+(.+)$/);
    if (item && listKey) {
      meta[listKey].push(item[1].trim());
      continue;
    }
    const pair = line.match(/^([\w-]+):\s*(.*)$/);
    if (!pair) continue;
    const [, key, value] = pair;
    if (value === "") {
      listKey = key;
      meta[key] = [];
    } else {
      listKey = null;
      meta[key] = value.trim();
    }
  }
  return meta;
}

if (args.has("--fetch")) {
  for (const repo of Object.values(repos)) git(repo.dir, ["fetch", "-q", "origin"]);
}

const issues = [];
const report = (doc, message) => issues.push({ doc, message });

for (const docPath of walk(docsDir, (path) => path.endsWith(".md"))) {
  const doc = toPosix(relative(root, docPath));
  const meta = parseFrontMatter(readFileSync(docPath, "utf8"));
  if (!meta) {
    if (!doc.endsWith("README.md")) report(doc, "sin front matter (fuentes/verificado)");
    continue;
  }

  const sources = Array.isArray(meta.fuentes) ? meta.fuentes : [];
  const localSources = [];
  const externalSources = {};
  for (const source of sources) {
    const alias = source.match(/^([\w-]+):(.+)$/);
    if (alias && repos[alias[1]]) {
      (externalSources[alias[1]] ??= []).push(alias[2]);
    } else if (alias && !existsSync(join(root, source))) {
      report(doc, `alias de repo desconocido en "${source}" (agregalo a config.json)`);
    } else {
      localSources.push(source);
    }
  }

  const docDirty = !!git(root, ["status", "--porcelain", "--", ...literal([doc])]);

  if (localSources.length) {
    for (const source of localSources) {
      if (!existsSync(join(root, source))) report(doc, `fuente inexistente: ${source}`);
    }

    const dirtySources = git(root, ["status", "--porcelain", "--", ...literal(localSources)]);
    if (dirtySources && !docDirty) {
      report(doc, `fuentes modificadas sin commitear y el doc no se tocó:\n${dirtySources}`);
    }

    if (!workingTreeOnly) {
      const lastDocCommit = git(root, ["log", "-1", "--format=%H", "--", ...literal([doc])]);
      if (lastDocCommit) {
        const commits = git(root, [
          "log",
          "--format=%h %ad %s",
          "--date=short",
          `${lastDocCommit}..HEAD`,
          "--",
          ...literal(localSources),
        ]);
        if (commits) report(doc, `fuentes cambiadas después del último commit del doc:\n${commits}`);
      }
    }
  }

  if (workingTreeOnly) continue;

  for (const [alias, paths] of Object.entries(externalSources)) {
    const repo = repos[alias];
    const verifiedRef = meta[`${alias}_ref`];
    if (!existsSync(join(repo.dir, ".git"))) {
      report(doc, `no se encontró el repo "${alias}" en ${repo.dir}`);
      continue;
    }
    if (!verifiedRef) {
      report(doc, `tiene fuentes de "${alias}" pero no declara ${alias}_ref`);
      continue;
    }
    for (const path of paths) {
      if (git(repo.dir, ["cat-file", "-e", `${repo.ref}:${path}`]) === null) {
        report(doc, `fuente de "${alias}" inexistente en ${repo.ref}: ${path}`);
      }
    }
    const commits = git(repo.dir, [
      "log",
      "--format=%h %ad %s",
      "--date=short",
      `${verifiedRef}..${repo.ref}`,
      "--",
      ...literal(paths),
    ]);
    if (commits === null) report(doc, `${alias}_ref inválido: ${verifiedRef}`);
    else if (commits) report(doc, `fuentes de "${alias}" cambiadas desde ${alias}_ref:\n${commits}`);
  }
}

// Coverage: every screen/route should appear in the view map, so new ones get
// documented. Routes must be written between backticks in the map file.
// ADAPT `listRoutes` to the project's framework; return [] to disable coverage.
function listRoutes() {
  const coverage = config.coverage;
  if (!coverage) return [];
  if (coverage.type === "next-app") {
    const appDir = join(root, coverage.appDir ?? "src/app");
    return walk(appDir, (path) => /[\\/]page\.(tsx|ts|jsx|js|mdx)$/.test(path))
      .map((path) => {
        const segments = toPosix(relative(appDir, path)).split("/").slice(0, -1);
        // Route groups like (general) and parallel slots like @modal aren't in the URL.
        return "/" + segments.filter((s) => !/^\(.*\)$/.test(s) && !s.startsWith("@")).join("/");
      })
      .filter((route) => route !== "/");
  }
  return [];
}

if (!workingTreeOnly && config.coverage) {
  const mapPath = join(root, config.coverage.mapFile ?? "docs/mapa-de-vistas.md");
  const map = existsSync(mapPath) ? readFileSync(mapPath, "utf8") : "";
  const missing = listRoutes().filter((route) => !map.includes(`\`${route}\``));
  if (missing.length) {
    report(toPosix(relative(root, mapPath)), `rutas sin documentar:\n${missing.join("\n")}`);
  }
}

if (!issues.length) {
  console.log("docs al día: no se detectaron docs desactualizados.");
} else {
  console.log(`Se encontraron ${issues.length} posibles desactualizaciones:\n`);
  for (const { doc, message } of issues) console.log(`- ${doc}: ${message}\n`);
}

if (issues.length && args.has("--strict")) process.exit(1);
