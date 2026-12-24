import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { installWhiteRoom } from "./install-white-room.ts";
import { runCli } from "./run-cli.ts";
import { WizardCancelled } from "./wizard-ui.ts";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FAKE_HOME = "/tmp/crucible-wr-fake-home";

test("installWhiteRoom copies the dashboard tree including serve.mjs", () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    installWhiteRoom({ packageRoot, target: dest });
    assert.equal(existsSync(path.join(dest, ".crucible", "serve.mjs")), true);
    assert.equal(existsSync(path.join(dest, "crucible-lock.json")), false);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("first install writes empty memory envelopes", () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    installWhiteRoom({ packageRoot, target: dest });
    const skills = JSON.parse(
      readFileSync(path.join(dest, ".crucible", "memory", "skills.json"), "utf8"),
    );
    const rules = JSON.parse(
      readFileSync(path.join(dest, ".crucible", "memory", "rules.json"), "utf8"),
    );
    const tags = JSON.parse(
      readFileSync(path.join(dest, ".crucible", "memory", "tags.json"), "utf8"),
    );
    const categories = JSON.parse(
      readFileSync(path.join(dest, ".crucible", "memory", "categories.json"), "utf8"),
    );
    const dependencies = JSON.parse(
      readFileSync(path.join(dest, ".crucible", "memory", "dependencies.json"), "utf8"),
    );
    assert.deepEqual(skills, { version: 1, records: {} });
    assert.deepEqual(rules, { version: 1, records: {} });
    assert.deepEqual(tags, { version: 1, records: {} });
    assert.deepEqual(categories, { version: 1, records: {} });
    assert.deepEqual(dependencies, { version: 1, records: {} });
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installWhiteRoom replaces an existing .crucible folder", () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    mkdirSync(path.join(dest, ".crucible"), { recursive: true });
    writeFileSync(path.join(dest, ".crucible", "stale.txt"), "leftover");
    installWhiteRoom({ packageRoot, target: dest });
    assert.equal(existsSync(path.join(dest, ".crucible", "stale.txt")), false);
    assert.equal(existsSync(path.join(dest, ".crucible", "serve.mjs")), true);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installWhiteRoom succeeds when the target has no harness files", () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    installWhiteRoom({ packageRoot, target: dest });
    assert.equal(existsSync(path.join(dest, ".cursor")), false);
    assert.equal(existsSync(path.join(dest, ".crucible", "serve.mjs")), true);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli --help mentions --target, --agent, copy, preserve, and does not start the server", async () => {
  let stdout = "";
  await runCli({
    argv: ["--help"],
    packageRoot,
    homedir: FAKE_HOME,
    stdout: {
      write(chunk: string) {
        stdout += chunk;
      },
    },
  });
  assert.match(stdout, /--target/);
  assert.match(stdout, /--agent/);
  assert.match(stdout, /\.crucible/);
  assert.match(stdout, /preserve/i);
  assert.match(stdout, /does not start the server/);
});

test("runCli copies into --target without writing a lockfile", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    await runCli({
      argv: ["--target", dest, "--agent", "cursor"],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
    });
    assert.equal(readFileSync(path.join(dest, ".crucible", "serve.mjs"), "utf8").length > 0, true);
    assert.equal(existsSync(path.join(dest, "crucible-lock.json")), false);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli with fake selectAgent claude writes claude defaults", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    await runCli({
      argv: ["--target", dest],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
      isTTY: true,
      wizard: {
        async selectAgent() {
          return { cancelled: false, value: "claude" };
        },
      },
    });
    const config = JSON.parse(readFileSync(path.join(dest, ".crucible", "config.json"), "utf8"));
    assert.equal(config.version, 1);
    assert.equal(config.activeProjectId, "host");
    assert.equal(config.projects.length, 2);
    assert.equal(config.projects[0].id, "host");
    assert.equal(config.projects[0].kind, "host");
    assert.equal(config.projects[0].profile, "claude");
    assert.equal(config.projects[0].skillsRoot, ".claude/skills");
    assert.equal(config.projects[0].indexFile, "CLAUDE.md");
    assert.equal("skillsLayout" in config.projects[0], false);
    assert.equal(config.projects[1].id, "user");
    assert.equal(config.projects[1].kind, "user");
    assert.equal(config.projects[1].root, path.join(FAKE_HOME, ".claude"));
    assert.equal(config.projects[1].skillsRoot, "skills");
    assert.equal(existsSync(path.join(dest, ".crucible", "serve.mjs")), true);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli with fake selectAgent cursor writes cursor defaults without indexFile", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    await runCli({
      argv: ["--target", dest],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
      isTTY: true,
      wizard: {
        async selectAgent() {
          return { cancelled: false, value: "cursor" };
        },
      },
    });
    const config = JSON.parse(readFileSync(path.join(dest, ".crucible", "config.json"), "utf8"));
    assert.equal(config.projects[0].id, "host");
    assert.equal(config.projects[0].profile, "cursor");
    assert.equal(config.projects[0].skillsRoot, ".cursor/skills");
    assert.equal("indexFile" in config.projects[0], false);
    assert.equal(config.projects[1].id, "user");
    assert.equal(config.projects[1].root, path.join(FAKE_HOME, ".cursor"));
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli reinstall without --agent preserves overlay and skips selectAgent", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    await runCli({
      argv: ["--target", dest, "--agent", "claude"],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
      wizard: {
        async selectAgent() {
          throw new Error("selectAgent should not run");
        },
      },
    });
    const configPath = path.join(dest, ".crucible", "config.json");
    const overlay = JSON.parse(readFileSync(configPath, "utf8"));
    overlay.projects[0].skillsRoot = "skills-custom";
    writeFileSync(configPath, `${JSON.stringify(overlay, null, 2)}\n`);
    writeFileSync(path.join(dest, ".crucible", "stale.txt"), "leftover");
    await runCli({
      argv: ["--target", dest],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
      isTTY: true,
      wizard: {
        async selectAgent() {
          throw new Error("selectAgent should not run");
        },
      },
    });
    assert.equal(existsSync(path.join(dest, ".crucible", "stale.txt")), false);
    const restored = JSON.parse(readFileSync(configPath, "utf8"));
    assert.equal(restored.projects[0].skillsRoot, "skills-custom");
    assert.equal(restored.projects[0].profile, "claude");
    assert.equal(
      existsSync(path.join(dest, ".crucible", "memory", "skills.json")),
      true,
    );
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli reinstall preserves linked sources and synthesizes user", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    await runCli({
      argv: ["--target", dest, "--agent", "cursor"],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
    });
    const configPath = path.join(dest, ".crucible", "config.json");
    const overlay = JSON.parse(readFileSync(configPath, "utf8"));
    overlay.projects.push({
      id: "linked-clone",
      kind: "linked",
      label: "Clone",
      profile: "claude",
      skillsRoot: ".claude/skills",
      rulesRoot: ".claude/rules",
      docsRoot: "docs",
      skillsLayout: "flat",
      indexFile: "CLAUDE.md",
      root: "/tmp/other-clone",
    });
    writeFileSync(configPath, `${JSON.stringify(overlay, null, 2)}\n`);
    await runCli({
      argv: ["--target", dest],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
      isTTY: true,
      wizard: {
        async selectAgent() {
          throw new Error("selectAgent should not run");
        },
      },
    });
    const restored = JSON.parse(readFileSync(configPath, "utf8"));
    assert.equal(restored.projects.some((item: { id: string }) => item.id === "linked-clone"), true);
    assert.equal(restored.projects.some((item: { id: string }) => item.id === "user"), true);
    assert.equal(restored.projects.some((item: { id: string }) => item.id === "host"), true);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli --agent other on a cursor config resets other defaults", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    await runCli({
      argv: ["--target", dest, "--agent", "cursor"],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
    });
    const configPath = path.join(dest, ".crucible", "config.json");
    const overlay = JSON.parse(readFileSync(configPath, "utf8"));
    overlay.projects[0].skillsRoot = "skills-custom";
    writeFileSync(configPath, `${JSON.stringify(overlay, null, 2)}\n`);
    await runCli({
      argv: ["--target", dest, "--agent", "other"],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
    });
    const next = JSON.parse(readFileSync(configPath, "utf8"));
    assert.equal(next.projects[0].id, "host");
    assert.equal(next.projects[0].profile, "other");
    assert.equal(next.projects[0].skillsRoot, ".agents/skills");
    assert.equal(next.projects[0].indexFile, "AGENTS.md");
    assert.equal(next.projects[1].id, "user");
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli reinstall without --agent keeps minted memory records", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    await runCli({
      argv: ["--target", dest, "--agent", "cursor"],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
    });
    const minted = {
      version: 1,
      records: {
        "11111111-1111-4111-8111-111111111111": {
          id: "11111111-1111-4111-8111-111111111111",
          projectId: "host",
          locator: "kit/skills/ops/lantern",
          contentHash: "ab6442c309b8f8e1356bec5a42c122aac15b7a1c39785c71e999f72ec6dec4dc",
          authorId: "local",
          createdAt: "2026-12-24T00:00:00.000Z",
          updatedAt: "2026-12-24T00:00:00.000Z",
          fields: {},
          scores: [],
          tagIds: ["22222222-2222-4222-8222-222222222222"],
          categoryId: "33333333-3333-4333-8333-333333333333",
        },
      },
    };
    const catalog = {
      version: 1,
      records: {
        "22222222-2222-4222-8222-222222222222": {
          id: "22222222-2222-4222-8222-222222222222",
          projectId: "host",
          label: "ops",
          authorId: "local",
          createdAt: "2026-12-24T00:00:00.000Z",
          updatedAt: "2026-12-24T00:00:00.000Z",
        },
      },
    };
    const categories = {
      version: 1,
      records: {
        "33333333-3333-4333-8333-333333333333": {
          id: "33333333-3333-4333-8333-333333333333",
          projectId: "host",
          label: "craft",
          authorId: "local",
          createdAt: "2026-12-24T00:00:00.000Z",
          updatedAt: "2026-12-24T00:00:00.000Z",
        },
      },
    };
    const dependencies = {
      version: 1,
      records: {
        "44444444-4444-4444-8444-444444444444": {
          id: "44444444-4444-4444-8444-444444444444",
          projectId: "host",
          fromId: "11111111-1111-4111-8111-111111111111",
          toId: "55555555-5555-4555-8555-555555555555",
          authorId: "local",
          createdAt: "2026-12-24T00:00:00.000Z",
          updatedAt: "2026-12-24T00:00:00.000Z",
        },
      },
    };
    writeFileSync(
      path.join(dest, ".crucible", "memory", "skills.json"),
      `${JSON.stringify(minted, null, 2)}\n`,
    );
    writeFileSync(
      path.join(dest, ".crucible", "memory", "tags.json"),
      `${JSON.stringify(catalog, null, 2)}\n`,
    );
    writeFileSync(
      path.join(dest, ".crucible", "memory", "categories.json"),
      `${JSON.stringify(categories, null, 2)}\n`,
    );
    writeFileSync(
      path.join(dest, ".crucible", "memory", "dependencies.json"),
      `${JSON.stringify(dependencies, null, 2)}\n`,
    );
    writeFileSync(path.join(dest, ".crucible", "stale.txt"), "leftover");
    await runCli({
      argv: ["--target", dest],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
      isTTY: true,
      wizard: {
        async selectAgent() {
          throw new Error("selectAgent should not run");
        },
      },
    });
    assert.equal(existsSync(path.join(dest, ".crucible", "stale.txt")), false);
    const preserved = JSON.parse(
      readFileSync(path.join(dest, ".crucible", "memory", "skills.json"), "utf8"),
    );
    assert.deepEqual(preserved, minted);
    const preservedTags = JSON.parse(
      readFileSync(path.join(dest, ".crucible", "memory", "tags.json"), "utf8"),
    );
    assert.deepEqual(preservedTags, catalog);
    const preservedCategories = JSON.parse(
      readFileSync(path.join(dest, ".crucible", "memory", "categories.json"), "utf8"),
    );
    assert.deepEqual(preservedCategories, categories);
    const preservedDependencies = JSON.parse(
      readFileSync(path.join(dest, ".crucible", "memory", "dependencies.json"), "utf8"),
    );
    assert.deepEqual(preservedDependencies, dependencies);
    assert.equal(existsSync(path.join(dest, ".crucible", "serve.mjs")), true);
    assert.equal(existsSync(path.join(dest, ".crucible", "config.json")), true);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli cancel leaves dest without .crucible when it was absent", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    await assert.rejects(
      () =>
        runCli({
          argv: ["--target", dest],
          packageRoot,
          homedir: FAKE_HOME,
          stdout: { write() {} },
          isTTY: true,
          wizard: {
            async selectAgent() {
              return { cancelled: true };
            },
          },
        }),
      (error: unknown) => error instanceof WizardCancelled,
    );
    assert.equal(existsSync(path.join(dest, ".crucible")), false);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli cancel leaves an existing .crucible unchanged", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    mkdirSync(path.join(dest, ".crucible"), { recursive: true });
    writeFileSync(path.join(dest, ".crucible", "keep.txt"), "keep");
    await assert.rejects(
      () =>
        runCli({
          argv: ["--target", dest],
          packageRoot,
          homedir: FAKE_HOME,
          stdout: { write() {} },
          isTTY: true,
          wizard: {
            async selectAgent() {
              return { cancelled: true };
            },
          },
        }),
      (error: unknown) => error instanceof WizardCancelled,
    );
    assert.equal(readFileSync(path.join(dest, ".crucible", "keep.txt"), "utf8"), "keep");
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli non-TTY without --agent and without config throws and leaves dest unchanged", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    await assert.rejects(
      () =>
        runCli({
          argv: ["--target", dest],
          packageRoot,
          homedir: FAKE_HOME,
          stdout: { write() {} },
          isTTY: false,
          wizard: {
            async selectAgent() {
              throw new Error("selectAgent should not run");
            },
          },
        }),
      /--agent/,
    );
    assert.equal(existsSync(path.join(dest, ".crucible")), false);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli --agent claude with lockfile cursor still copies and writes config", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    writeFileSync(
      path.join(dest, "crucible-lock.json"),
      `${JSON.stringify({ catalogVersion: "1", agentTarget: "cursor", installed: [], failed: [] })}\n`,
    );
    await runCli({
      argv: ["--target", dest, "--agent", "claude"],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
    });
    const config = JSON.parse(readFileSync(path.join(dest, ".crucible", "config.json"), "utf8"));
    assert.equal(config.projects[0].profile, "claude");
    assert.equal(existsSync(path.join(dest, ".crucible", "serve.mjs")), true);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli --agent claude succeeds when there is no lockfile", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    await runCli({
      argv: ["--target", dest, "--agent", "claude"],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
    });
    const config = JSON.parse(readFileSync(path.join(dest, ".crucible", "config.json"), "utf8"));
    assert.equal(config.projects[0].profile, "claude");
    assert.equal(existsSync(path.join(dest, "crucible-lock.json")), false);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli lockfile without agentTarget plus --agent claude still copies", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    writeFileSync(
      path.join(dest, "crucible-lock.json"),
      `${JSON.stringify({ catalogVersion: "1", installed: [], failed: [] })}\n`,
    );
    await runCli({
      argv: ["--target", dest, "--agent", "claude"],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
    });
    const config = JSON.parse(readFileSync(path.join(dest, ".crucible", "config.json"), "utf8"));
    assert.equal(config.projects[0].profile, "claude");
    assert.equal("skillsLayout" in config.projects[0], false);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli invalid config JSON throws on preserve before copy", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    mkdirSync(path.join(dest, ".crucible"), { recursive: true });
    writeFileSync(path.join(dest, ".crucible", "config.json"), "{not json");
    writeFileSync(path.join(dest, ".crucible", "keep.txt"), "keep");
    await assert.rejects(
      () =>
        runCli({
          argv: ["--target", dest],
          packageRoot,
          homedir: FAKE_HOME,
          stdout: { write() {} },
          isTTY: true,
          wizard: {
            async selectAgent() {
              throw new Error("selectAgent should not run");
            },
          },
        }),
      /config/i,
    );
    assert.equal(readFileSync(path.join(dest, ".crucible", "keep.txt"), "utf8"), "keep");
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("shipped tree does not include config.json", () => {
  assert.equal(existsSync(path.join(packageRoot, "tree", "config.json")), false);
});

test("runCli TTY does not preselect from lockfile agentTarget", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    writeFileSync(
      path.join(dest, "crucible-lock.json"),
      `${JSON.stringify({ catalogVersion: "1", agentTarget: "claude", installed: [], failed: [] })}\n`,
    );
    let initial: string | undefined;
    await runCli({
      argv: ["--target", dest],
      packageRoot,
      homedir: FAKE_HOME,
      stdout: { write() {} },
      isTTY: true,
      wizard: {
        async selectAgent(input) {
          initial = input?.initial;
          return { cancelled: false, value: "claude" };
        },
      },
    });
    assert.equal(initial, undefined);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});
