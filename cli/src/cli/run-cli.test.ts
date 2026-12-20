import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { formatInteractiveSummary, runCli } from "./run-cli.ts";
import type { CrucibleCatalog } from "../catalog/types.ts";
import type { InstallHarnessResult, ThirdPartyFetcher } from "../install/types.ts";
import type { RunSetupInput } from "./run-setup.ts";
import { SetupCancelled, type WizardUi } from "./wizard-ui.ts";

const emptyCatalog: CrucibleCatalog = {
  version: "1",
  alwaysOnCategories: [],
  skills: [],
};

const emptyResult: InstallHarnessResult = {
  lockfile: { catalogVersion: "1", installed: [], failed: [] },
  studioInstalled: false,
};

const unusedFetcher: ThirdPartyFetcher = {
  async fetchSkill() {
    throw new Error("fetcher should not run");
  },
};

function unusedWizard(): WizardUi {
  return {
    async selectSkills() {
      throw new Error("wizard should not run");
    },
    async selectTechnologies() {
      throw new Error("wizard should not run");
    },
    async confirm() {
      throw new Error("wizard should not run");
    },
    async confirmStudio() {
      throw new Error("wizard should not run");
    },
  };
}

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
    wizard: unusedWizard(),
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
  assert.match(stdout, /--yes/);
  assert.match(stdout, /--studio/);
  assert.match(stdout, /does not install Studio/);
  assert.match(stdout, /TTY/);
  assert.match(stdout, /--target/);
  assert.match(stdout, /--source/);
  assert.match(stdout, /--catalog/);
  assert.match(stdout, /git/i);
  assert.match(stdout, /Node 20/i);
});

test("runCli --yes passes skipConfirm to setup", async () => {
  let received: RunSetupInput | undefined;
  await runCli({
    argv: ["--yes"],
    packageRoot: "/tmp/crucible-cli",
    isTty: true,
    stdout: { write() {} },
    defaultCatalogUrl: "https://example.test/catalog.json",
    loadCatalog: async () => emptyCatalog,
    runSetup: async (input) => {
      received = input;
      return emptyResult;
    },
    createFetcher: () => unusedFetcher,
    wizard: unusedWizard(),
    warn: () => undefined,
    ensureGit: () => undefined,
    cloneSource: () => "/tmp/template",
  });
  assert.equal(received?.skipConfirm, true);
  assert.equal(received?.interactive, true);
  assert.equal(received?.installStudio, undefined);
});

test("runCli --studio passes installStudio to setup", async () => {
  let received: RunSetupInput | undefined;
  await runCli({
    argv: ["--studio", "--skills", "conceptualize"],
    packageRoot: "/tmp/crucible-cli",
    isTty: false,
    stdout: { write() {} },
    defaultCatalogUrl: "https://example.test/catalog.json",
    loadCatalog: async () => emptyCatalog,
    runSetup: async (input) => {
      received = input;
      return emptyResult;
    },
    createFetcher: () => unusedFetcher,
    wizard: unusedWizard(),
    warn: () => undefined,
    ensureGit: () => undefined,
    cloneSource: () => "/tmp/template",
  });
  assert.equal(received?.installStudio, true);
  assert.equal(received?.interactive, false);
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
      wizard: unusedWizard(),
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

test("runCli prints lockfile JSON only when non-interactive", async () => {
  let stdout = "";
  let finished: string | undefined;
  await runCli({
    argv: ["--skills", "conceptualize"],
    packageRoot: "/tmp/crucible-cli",
    isTty: false,
    stdout: {
      write(chunk: string) {
        stdout += chunk;
      },
    },
    defaultCatalogUrl: "https://example.test/catalog.json",
    loadCatalog: async () => emptyCatalog,
    runSetup: async () => emptyResult,
    createFetcher: () => unusedFetcher,
    wizard: {
      ...unusedWizard(),
      finish(message) {
        finished = message;
      },
    },
    warn: () => undefined,
    ensureGit: () => undefined,
    cloneSource: () => "/tmp/template",
  });
  assert.match(stdout, /catalogVersion/);
  const printed = JSON.parse(stdout) as Record<string, unknown>;
  assert.equal("studio" in printed, false);
  assert.equal("studioInstalled" in printed, false);
  assert.equal(finished, undefined);
});

test("runCli interactive success uses the wizard summary instead of stdout JSON", async () => {
  let stdout = "";
  let finished: string | undefined;
  await runCli({
    argv: [],
    packageRoot: "/tmp/crucible-cli",
    isTty: true,
    stdout: {
      write(chunk: string) {
        stdout += chunk;
      },
    },
    defaultCatalogUrl: "https://example.test/catalog.json",
    loadCatalog: async () => emptyCatalog,
    runSetup: async () => ({
      lockfile: {
        catalogVersion: "1",
        installed: [
          {
            name: "setup-harness",
            origin: "own",
            pin: null,
            dest: ".cursor/skills/config/setup-harness",
          },
        ],
        failed: [],
      },
      studioInstalled: false,
    }),
    createFetcher: () => unusedFetcher,
    wizard: {
      ...unusedWizard(),
      finish(message) {
        finished = message;
      },
    },
    warn: () => undefined,
    ensureGit: () => undefined,
    cloneSource: () => "/tmp/template",
  });
  assert.equal(stdout, "");
  assert.match(finished ?? "", /Installed 1 skill/);
  assert.match(finished ?? "", /crucible-lock.json/);
  assert.match(finished ?? "", /Studio omitted/);
});

test("runCli swallows a cancelled setup", async () => {
  await runCli({
    argv: [],
    packageRoot: "/tmp/crucible-cli",
    isTty: true,
    stdout: {
      write() {
        throw new Error("stdout should not run");
      },
    },
    defaultCatalogUrl: "https://example.test/catalog.json",
    loadCatalog: async () => emptyCatalog,
    runSetup: async () => {
      throw new SetupCancelled("cancel");
    },
    createFetcher: () => unusedFetcher,
    wizard: unusedWizard(),
    warn: () => undefined,
    ensureGit: () => undefined,
    cloneSource: () => "/tmp/template",
  });
});

test("formatInteractiveSummary mentions failed fetches", () => {
  const summary = formatInteractiveSummary(
    {
      catalogVersion: "1",
      installed: [],
      failed: [
        {
          name: "web-design-guidelines",
          remote: "https://example.test",
          pin: "abc",
          dest: ".cursor/skills/core/web-design-guidelines",
          error: "clone failed",
        },
      ],
    },
    "/tmp/project",
    false,
  );
  assert.match(summary, /Installed 0 skills/);
  assert.match(summary, /1 failed fetch/);
  assert.match(summary, /\/tmp\/project\/crucible-lock.json/);
  assert.match(summary, /Studio omitted/);
});

test("formatInteractiveSummary mentions installed Studio", () => {
  const summary = formatInteractiveSummary(
    { catalogVersion: "1", installed: [], failed: [] },
    "/tmp/project",
    true,
  );
  assert.match(summary, /Studio installed/);
});
