#!/usr/bin/env node
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { parseArgs } from "./cli/parse-args.ts";
import { resolveSourceRoot } from "./cli/resolve-source-root.ts";
import { runSetup } from "./cli/run-setup.ts";
import { DEFAULT_CATALOG_URL, loadCatalog } from "./catalog/load-catalog.ts";
import { createGitFetcher } from "./install/git-fetcher.ts";

const CRUCIBLE_REMOTE = "https://github.com/Kiyameh/crucible.git";

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const bundledCatalog = path.join(packageRoot, "catalog", "crucible-catalog.json");
  const catalogSource = args.catalog ?? (existsSync(bundledCatalog) ? bundledCatalog : DEFAULT_CATALOG_URL);
  const resolvedSource = resolveSourceRoot(args.source, packageRoot, process.env);
  const promptIo = createInterface({ input, output });
  let cloned: string | undefined;
  try {
    const sourceRoot = resolvedSource ?? cloneCrucibleSource();
    if (!resolvedSource) {
      cloned = sourceRoot;
    }
    const result = await runSetup({
      cwd: args.target,
      skills: args.skills,
      technologies: args.technologies,
      interactive: args.interactive,
      loadCatalog: () => loadCatalog(catalogSource),
      sourceRoot,
      fetcher: createGitFetcher(),
      prompt: (message) => promptIo.question(`${message}\n> `),
      warn: (message) => {
        process.stderr.write(`${message}\n`);
      },
    });
    process.stdout.write(`${JSON.stringify(result.lockfile, null, 2)}\n`);
  } finally {
    promptIo.close();
    if (cloned) {
      rmSync(cloned, { recursive: true, force: true });
    }
  }
}

function cloneCrucibleSource(): string {
  const destination = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const result = spawnSync("git", ["clone", "--depth", "1", CRUCIBLE_REMOTE, destination], {
    encoding: "utf8",
  });
  if (result.status !== 0) {
    rmSync(destination, { recursive: true, force: true });
    throw new Error(result.stderr || "Failed to fetch Crucible source files");
  }
  return destination;
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
