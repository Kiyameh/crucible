import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { runCli } from "./run-cli.ts";
import type { CrucibleCatalog } from "../catalog/types.ts";
import type { InstallHarnessResult, ThirdPartyFetcher } from "../install/types.ts";
import type { RunSetupInput } from "./run-setup.ts";

const emptyCatalog: CrucibleCatalog = {
  version: "1",
  alwaysOnCategories: [],
  skills: [],
};

const emptyResult: InstallHarnessResult = {
  lockfile: { catalogVersion: "1", installed: [], failed: [] },
};

const unusedFetcher: ThirdPartyFetcher = {
  async fetchSkill() {
    throw new Error("fetcher should not run");
  },
};

test("runCli --help prints usage and does not install", async () => {
  let stdout = "";
  let installed = false;
  await runCli({
    argv: ["--help"],
    packageRoot: "/tmp/crucible-cli",
    isTty: false,
    stdout: {
      write(chunk: string) {
        stdout += chunk;
      },
    },
    defaultCatalogUrl: "https://example.test/catalog.json",
    loadCatalog: async () => emptyCatalog,
    runSetup: async () => {
      installed = true;
      return emptyResult;
    },
    createFetcher: () => unusedFetcher,
    prompt: async () => {
      throw new Error("prompt should not run");
    },
    warn: () => {
      throw new Error("warn should not run");
    },
    ensureGit: () => {
      throw new Error("git should not be required for --help");
    },
    cloneSource: () => {
      throw new Error("clone should not run for --help");
    },
  });
  assert.equal(installed, false);
  assert.match(stdout, /--skills/);
  assert.match(stdout, /--technologies/);
  assert.match(stdout, /--target/);
  assert.match(stdout, /--source/);
  assert.match(stdout, /--catalog/);
  assert.match(stdout, /git/i);
  assert.match(stdout, /Node 20/i);
});

test("runCli uses the sibling template and passes package version to setup", async () => {
  const workspace = mkdtempSync(path.join(tmpdir(), "crucible-cli-"));
  const packageRoot = path.join(workspace, "cli");
  const templateRoot = path.join(workspace, "template");
  mkdirSync(path.join(templateRoot, "agents", "skills"), { recursive: true });
  mkdirSync(packageRoot, { recursive: true });
  writeFileSync(path.join(packageRoot, "package.json"), JSON.stringify({ version: "0.1.0" }));
  let received: RunSetupInput | undefined;
  try {
    await runCli({
      argv: ["--skills", "conceptualize"],
      packageRoot,
      isTty: false,
      stdout: { write() {} },
      defaultCatalogUrl: "https://example.test/catalog.json",
      loadCatalog: async () => emptyCatalog,
      runSetup: async (input) => {
        received = input;
        return emptyResult;
      },
      createFetcher: () => unusedFetcher,
      prompt: async () => {
        throw new Error("prompt should not run");
      },
      warn: () => undefined,
      ensureGit: () => undefined,
      cloneSource: () => {
        throw new Error("clone should not run when a local template exists");
      },
    });
    assert.equal(received?.installerVersion, "0.1.0");
    assert.equal(received?.sourceRoot, templateRoot);
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
});
