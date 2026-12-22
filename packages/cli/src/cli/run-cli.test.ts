import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  formatInteractiveSummary,
  formatProposeSummary,
  formatRemoveSummary,
  formatUpdateSummary,
  runCli,
} from "./run-cli.ts";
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
};

const unusedFetcher: ThirdPartyFetcher = {
  async fetchSkill() {
    throw new Error("fetcher should not run");
  },
};

function unusedWizard(): WizardUi {
  return {
    async selectCommand() {
      throw new Error("wizard should not run");
    },
    async selectSkills() {
      throw new Error("wizard should not run");
    },
    async selectTechnologies() {
      throw new Error("wizard should not run");
    },
    async selectRules() {
      throw new Error("wizard should not run");
    },
    async selectDocs() {
      throw new Error("wizard should not run");
    },
    async confirm() {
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
  assert.match(stdout, /crucible-cli/);
  assert.match(stdout, /install/);
  assert.match(stdout, /update/);
  assert.match(stdout, /remove/);
  assert.match(stdout, /propose/);
  assert.match(stdout, /command menu/i);
  assert.match(stdout, /--agent/);
  assert.match(stdout, /--skills/);
  assert.match(stdout, /--technologies/);
  assert.match(stdout, /--rules/);
  assert.match(stdout, /--docs/);
  assert.match(stdout, /--all/);
  assert.match(stdout, /--yes/);
  assert.equal(stdout.includes("--studio"), false);
  assert.match(stdout, /TTY/);
  assert.match(stdout, /--target/);
  assert.match(stdout, /--source/);
  assert.match(stdout, /--catalog/);
  assert.match(stdout, /git/i);
  assert.match(stdout, /Node 20/i);
});

test("runCli --yes on a TTY errors and does not open preview", async () => {
  let ranSetup = false;
  await assert.rejects(
    () =>
      runCli({
        argv: ["install", "--yes"],
        packageRoot: "/tmp/crucible-cli",
        isTty: true,
        stdout: { write() {} },
        defaultCatalogUrl: "https://example.test/catalog.json",
        loadCatalog: async () => emptyCatalog,
        runSetup: async () => {
          ranSetup = true;
          return emptyResult;
        },
        createFetcher: () => unusedFetcher,
        wizard: unusedWizard(),
        warn: () => undefined,
        ensureGit: () => undefined,
        cloneSource: () => "/tmp/template",
      }),
    /--yes is only valid without a TTY/,
  );
  assert.equal(ranSetup, false);
});

test("runCli --yes on non-TTY passes yes to setup", async () => {
  let received: RunSetupInput | undefined;
  await runCli({
    argv: ["--skills", "conceptualize", "--yes"],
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
  assert.equal(received?.yes, true);
  assert.equal(received?.interactive, false);
  assert.equal("installStudio" in (received ?? {}), false);
});

test("runCli passes --rules and --docs to setup", async () => {
  let received: RunSetupInput | undefined;
  await runCli({
    argv: ["--skills", "conceptualize", "--rules", "clean-code", "--docs", "styling/theme"],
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
  assert.deepEqual(received?.rules, ["clean-code"]);
  assert.deepEqual(received?.docs, ["styling/theme"]);
});

test("runCli uses the sibling harness and passes package version to setup", async () => {
  const workspace = mkdtempSync(path.join(tmpdir(), "crucible-cli-"));
  const packageRoot = path.join(workspace, "cli");
  const harnessRoot = path.join(workspace, "harness");
  mkdirSync(path.join(harnessRoot, "agents", "skills"), { recursive: true });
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
        throw new Error("clone should not run when a local harness exists");
      },
    });
    assert.equal(received?.installerVersion, "0.1.0");
    assert.equal(received?.sourceRoot, harnessRoot);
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
    argv: ["install"],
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
            kind: "skill",
            name: "setup-harness",
            origin: "own",
            pin: null,
            dest: ".cursor/skills/config/setup-harness",
            contentHash: "aa",
          },
        ],
        failed: [],
      },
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
  assert.match(finished ?? "", /Installed 1 item/);
  assert.match(finished ?? "", /crucible-lock.json/);
  assert.equal((finished ?? "").includes("Studio"), false);
});

test("runCli swallows a cancelled setup", async () => {
  await runCli({
    argv: ["install"],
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

test("runCli TTY with no command opens a menu with install, update, remove, and propose", async () => {
  let menuOptions: readonly { value: string }[] | undefined;
  let ranSetup = false;
  await runCli({
    argv: [],
    packageRoot: "/tmp/crucible-cli",
    isTty: true,
    stdout: { write() {} },
    defaultCatalogUrl: "https://example.test/catalog.json",
    loadCatalog: async () => emptyCatalog,
    runSetup: async () => {
      ranSetup = true;
      return emptyResult;
    },
    createFetcher: () => unusedFetcher,
    wizard: {
      ...unusedWizard(),
      async selectCommand(options) {
        menuOptions = options;
        return { cancelled: false, value: "install" };
      },
      finish() {},
    },
    warn: () => undefined,
    ensureGit: () => undefined,
    cloneSource: () => "/tmp/template",
  });
  assert.deepEqual(
    menuOptions?.map((option) => option.value),
    ["install", "update", "remove", "propose"],
  );
  assert.equal(ranSetup, true);
});

test("runCli TTY command-menu cancel does not install", async () => {
  let ranSetup = false;
  let cloned = false;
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
      ranSetup = true;
      return emptyResult;
    },
    createFetcher: () => unusedFetcher,
    wizard: {
      ...unusedWizard(),
      async selectCommand() {
        return { cancelled: true };
      },
    },
    warn: () => undefined,
    ensureGit: () => {
      throw new Error("git should not run after cancel");
    },
    cloneSource: () => {
      cloned = true;
      throw new Error("clone should not run after cancel");
    },
  });
  assert.equal(ranSetup, false);
  assert.equal(cloned, false);
});

test("runCli non-TTY with no command and no selection flags errors", async () => {
  let ranSetup = false;
  await assert.rejects(
    () =>
      runCli({
        argv: [],
        packageRoot: "/tmp/crucible-cli",
        isTty: false,
        stdout: { write() {} },
        defaultCatalogUrl: "https://example.test/catalog.json",
        loadCatalog: async () => emptyCatalog,
        runSetup: async () => {
          ranSetup = true;
          return emptyResult;
        },
        createFetcher: () => unusedFetcher,
        wizard: unusedWizard(),
        warn: () => undefined,
        ensureGit: () => {
          throw new Error("git should not run when command is missing");
        },
        cloneSource: () => {
          throw new Error("clone should not run when command is missing");
        },
      }),
    (error: unknown) => {
      const message = error instanceof Error ? error.message : "";
      assert.match(message, /install/);
      assert.match(message, /update/);
      assert.match(message, /remove/);
      assert.match(message, /propose/);
      assert.match(message, /--skills/);
      assert.match(message, /--technologies/);
      return true;
    },
  );
  assert.equal(ranSetup, false);
});

test("runCli unknown command errors with usage", async () => {
  await assert.rejects(
    () =>
      runCli({
        argv: ["bogus"],
        packageRoot: "/tmp/crucible-cli",
        isTty: false,
        stdout: { write() {} },
        defaultCatalogUrl: "https://example.test/catalog.json",
        loadCatalog: async () => emptyCatalog,
        runSetup: async () => emptyResult,
        createFetcher: () => unusedFetcher,
        wizard: unusedWizard(),
        warn: () => undefined,
        ensureGit: () => {
          throw new Error("git should not run for an unknown command");
        },
        cloneSource: () => {
          throw new Error("clone should not run for an unknown command");
        },
      }),
    (error: unknown) => {
      const message = error instanceof Error ? error.message : "";
      assert.match(message, /Unknown command: bogus/);
      assert.match(message, /crucible-cli/);
      assert.match(message, /install/);
      assert.match(message, /update/);
      assert.match(message, /remove/);
      return true;
    },
  );
});

test("runCli --skills without a subcommand still runs install", async () => {
  let received: RunSetupInput | undefined;
  await runCli({
    argv: ["--skills", "conceptualize"],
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
  assert.equal(received?.interactive, false);
  assert.deepEqual(received?.skills, ["conceptualize"]);
});

test("runCli dispatches update and prints lockfile JSON when non-interactive", async () => {
  let stdout = "";
  let ranUpdate = false;
  await runCli({
    argv: ["update", "--all", "--yes"],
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
      throw new Error("install should not run");
    },
    runUpdate: async () => {
      ranUpdate = true;
      return { lockfile: emptyResult.lockfile, applied: 2 };
    },
    createFetcher: () => unusedFetcher,
    wizard: unusedWizard(),
    warn: () => undefined,
    ensureGit: () => undefined,
    cloneSource: () => "/tmp/template",
  });
  assert.equal(ranUpdate, true);
  assert.match(stdout, /catalogVersion/);
});

test("runCli dispatches remove without cloning source", async () => {
  let stdout = "";
  let ranRemove = false;
  let cloned = false;
  await runCli({
    argv: ["remove", "--skills", "conceptualize", "--yes"],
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
      throw new Error("install should not run");
    },
    runRemove: async (input) => {
      ranRemove = true;
      assert.deepEqual(input.skills, ["conceptualize"]);
      assert.equal(input.yes, true);
      return { lockfile: emptyResult.lockfile, removed: 1 };
    },
    createFetcher: () => unusedFetcher,
    wizard: unusedWizard(),
    warn: () => undefined,
    ensureGit: () => {
      throw new Error("git should not run for remove");
    },
    cloneSource: () => {
      cloned = true;
      throw new Error("clone should not run for remove");
    },
  });
  assert.equal(ranRemove, true);
  assert.equal(cloned, false);
  assert.match(stdout, /catalogVersion/);
});

test("runCli interactive update prints a short summary instead of JSON", async () => {
  let stdout = "";
  let finished: string | undefined;
  await runCli({
    argv: ["update"],
    packageRoot: "/tmp/crucible-cli",
    isTty: true,
    stdout: {
      write(chunk: string) {
        stdout += chunk;
      },
    },
    defaultCatalogUrl: "https://example.test/catalog.json",
    loadCatalog: async () => emptyCatalog,
    runSetup: async () => {
      throw new Error("install should not run");
    },
    runUpdate: async () => ({ lockfile: emptyResult.lockfile, applied: 1 }),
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
  assert.match(finished ?? "", /Updated 1 item/);
  assert.match(finished ?? "", /crucible-lock.json/);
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
  );
  assert.match(summary, /Installed 0 items/);
  assert.match(summary, /1 failed fetch/);
  assert.match(summary, /\/tmp\/project\/crucible-lock.json/);
  assert.equal(summary.includes("Studio"), false);
});

test("runCli dispatches propose and prints the PR URL on stdout when non-interactive", async () => {
  let stdout = "";
  let ranPropose = false;
  await runCli({
    argv: ["propose", "--skills", "conceptualize", "--yes"],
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
      throw new Error("install should not run");
    },
    runPropose: async (input) => {
      ranPropose = true;
      assert.deepEqual(input.skills, ["conceptualize"]);
      assert.equal(input.yes, true);
      assert.equal(input.interactive, false);
      return { url: "https://github.com/Kiyameh/crucible/pull/9", items: [] };
    },
    createFetcher: () => unusedFetcher,
    wizard: unusedWizard(),
    warn: () => undefined,
    ensureGit: () => {
      throw new Error("git should not run for injected propose");
    },
    cloneSource: () => {
      throw new Error("clone should not run for propose");
    },
  });
  assert.equal(ranPropose, true);
  assert.equal(stdout, "https://github.com/Kiyameh/crucible/pull/9\n");
});

test("runCli interactive propose prints the PR URL in the wizard summary", async () => {
  let stdout = "";
  let finished: string | undefined;
  await runCli({
    argv: ["propose"],
    packageRoot: "/tmp/crucible-cli",
    isTty: true,
    stdout: {
      write(chunk: string) {
        stdout += chunk;
      },
    },
    defaultCatalogUrl: "https://example.test/catalog.json",
    loadCatalog: async () => emptyCatalog,
    runSetup: async () => {
      throw new Error("install should not run");
    },
    runPropose: async () => ({ url: "https://github.com/Kiyameh/crucible/pull/9", items: [] }),
    createFetcher: () => unusedFetcher,
    wizard: {
      ...unusedWizard(),
      finish(message) {
        finished = message;
      },
    },
    warn: () => undefined,
    ensureGit: () => undefined,
    cloneSource: () => {
      throw new Error("clone should not run for propose");
    },
  });
  assert.equal(stdout, "");
  assert.equal(finished, "Opened pull request: https://github.com/Kiyameh/crucible/pull/9");
});

test("formatUpdateSummary and formatRemoveSummary count applied items", () => {
  const lockfile = { catalogVersion: "1", installed: [], failed: [] };
  assert.match(formatUpdateSummary(lockfile, "/tmp/project", 2), /Updated 2 items/);
  assert.match(formatRemoveSummary(lockfile, "/tmp/project", 1), /Removed 1 item/);
  assert.match(formatRemoveSummary(lockfile, "/tmp/project", 1), /crucible-lock.json/);
  assert.equal(
    formatProposeSummary("https://github.com/Kiyameh/crucible/pull/9"),
    "Opened pull request: https://github.com/Kiyameh/crucible/pull/9",
  );
});
