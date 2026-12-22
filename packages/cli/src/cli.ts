#!/usr/bin/env node
import * as p from "@clack/prompts";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { stdin as input } from "node:process";
import { runCli } from "./cli/run-cli.ts";
import { fetchHarness, readHarnessRef } from "./cli/fetch-harness.ts";
import { runSetup } from "./cli/run-setup.ts";
import { DEFAULT_CATALOG_URL, loadCatalog } from "./catalog/load-catalog.ts";
import { createGitFetcher } from "./install/git-fetcher.ts";
import { createClackWizard } from "./cli/clack-wizard.ts";
import type { InstallProgress } from "./cli/install-progress.ts";

async function main(): Promise<void> {
  const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const isTty = input.isTTY === true;
  let cleanupRoot: string | undefined;
  try {
    await runCli({
      argv: process.argv.slice(2),
      packageRoot,
      env: process.env,
      isTty,
      stdout: process.stdout,
      defaultCatalogUrl: DEFAULT_CATALOG_URL,
      loadCatalog,
      runSetup,
      createFetcher: createGitFetcher,
      wizard: createClackWizard(),
      warn: (message) => {
        process.stderr.write(`${message}\n`);
      },
      ensureGit,
      cloneSource: () => {
        const pin = readHarnessRef(packageRoot);
        const fetched = fetchHarness(pin);
        cleanupRoot = fetched.cleanupRoot;
        return fetched.sourceRoot;
      },
      progress: createClackProgress(),
    });
  } finally {
    if (cleanupRoot) {
      rmSync(cleanupRoot, { recursive: true, force: true });
    }
  }
}

function createClackProgress(): InstallProgress {
  const spin = p.spinner();
  return {
    start(message) {
      spin.start(message);
    },
    succeed(message) {
      spin.stop(message);
    },
    fail(message) {
      spin.stop(message);
    },
  };
}

function ensureGit(): void {
  const result = spawnSync("git", ["--version"], { encoding: "utf8" });
  if (result.error || result.status !== 0) {
    throw new Error("git is required");
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
