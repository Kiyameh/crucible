import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { generateCatalog } from "../catalog/generate-catalog.ts";
import { installHarness } from "../install/install-harness.ts";
import type { CrucibleCatalog } from "../catalog/types.ts";
import type { CrucibleLockfile, ThirdPartyFetcher } from "../install/types.ts";
import { runRemove } from "./run-remove.ts";
import { SetupCancelled, type RemovableItem, type WizardUi } from "./wizard-ui.ts";

function writeSkill(root: string, relativeDir: string, name: string, body: string, dependencies = ""): void {
  const dir = path.join(root, "agents", "skills", relativeDir);
  mkdirSync(dir, { recursive: true });
  const category = relativeDir.split("/")[0] ?? "unknown";
  writeFileSync(
    path.join(dir, "SKILL.md"),
    `---\nname: ${name}\ndescription: ${body}\nmetadata:\n  dependencies: "${dependencies}"\n  category: ${category}\n---\n\n${body}\n`,
  );
}

function writeFile(root: string, relativePath: string, contents: string): void {
  const fullPath = path.join(root, relativePath);
  mkdirSync(path.dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, contents);
}

function fixtureSource(): { sourceRoot: string; catalog: CrucibleCatalog } {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize", "domain-modeling");
  writeSkill(sourceRoot, "design/domain-modeling", "domain-modeling", "own domain");
  writeFile(sourceRoot, "agents/rules/project-context.mdc", "router-project");
  writeFile(sourceRoot, "agents/rules/style-context.mdc", "router-style");
  writeFile(sourceRoot, "agents/rules/clean-code.mdc", "rule-from-source");
  writeFile(sourceRoot, "docs/context/ecosystem/repository.md", "repo-doc");
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  return { sourceRoot, catalog };
}

const neverFetch: ThirdPartyFetcher = {
  async fetchSkill() {
    throw new Error("third-party fetch should not run");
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

function removeWizard(
  pick: (items: readonly RemovableItem[]) => string[],
  accepted = true,
): WizardUi {
  return {
    ...unusedWizard(),
    async selectRemovable(items, initial = []) {
      assert.deepEqual(initial, []);
      return { cancelled: false, value: pick(items) };
    },
    async confirmRemove() {
      return { cancelled: false, value: accepted };
    },
  };
}

function readLock(dest: string): CrucibleLockfile {
  return JSON.parse(readFileSync(path.join(dest, "crucible-lock.json"), "utf8")) as CrucibleLockfile;
}

async function seedInstall(sourceRoot: string, catalog: CrucibleCatalog, dest: string): Promise<void> {
  await installHarness({
    cwd: dest,
    catalog,
    sourceRoot,
    skills: ["conceptualize"],
    technologies: [],
    rules: ["clean-code"],
    docs: ["ecosystem/repository"],
    fetcher: neverFetch,
  });
}

test("runRemove TTY of one optional skill deletes its directory and lockfile row after confirm", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await seedInstall(sourceRoot, catalog, dest);
    const result = await runRemove({
      cwd: dest,
      skills: [],
      interactive: true,
      isTty: true,
      wizard: removeWizard((items) => {
        const skill = items.find((item) => item.name === "conceptualize");
        assert.ok(skill);
        return [skill.dest];
      }),
    });
    assert.equal(existsSync(path.join(dest, ".cursor/skills/concept/conceptualize")), false);
    assert.equal(result.lockfile.installed.some((item) => item.name === "conceptualize"), false);
    assert.equal(existsSync(path.join(dest, ".cursor/skills/design/domain-modeling")), true);
    assert.equal(result.removed, 1);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runRemove cancel leaves disk and lockfile unchanged", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await seedInstall(sourceRoot, catalog, dest);
    const beforeLock = readFileSync(path.join(dest, "crucible-lock.json"), "utf8");
    await assert.rejects(
      () =>
        runRemove({
          cwd: dest,
          skills: [],
          interactive: true,
          isTty: true,
          wizard: removeWizard(
            (items) => [items.find((item) => item.name === "conceptualize")?.dest ?? ""],
            false,
          ),
        }),
      (error: unknown) => error instanceof SetupCancelled && error.reason === "declined",
    );
    assert.equal(existsSync(path.join(dest, ".cursor/skills/concept/conceptualize/SKILL.md")), true);
    assert.equal(readFileSync(path.join(dest, "crucible-lock.json"), "utf8"), beforeLock);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runRemove --all does not delete project-context or style-context", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await seedInstall(sourceRoot, catalog, dest);
    await runRemove({
      cwd: dest,
      skills: [],
      all: true,
      interactive: false,
      isTty: false,
      yes: true,
      wizard: unusedWizard(),
    });
    assert.equal(existsSync(path.join(dest, ".cursor/rules/project-context.mdc")), true);
    assert.equal(existsSync(path.join(dest, ".cursor/rules/style-context.mdc")), true);
    const lockfile = readLock(dest);
    assert.equal(lockfile.installed.some((item) => item.name === "project-context"), true);
    assert.equal(lockfile.installed.some((item) => item.name === "style-context"), true);
    assert.equal(lockfile.installed.some((item) => item.name === "conceptualize"), false);
    assert.equal(lockfile.installed.some((item) => item.name === "clean-code"), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runRemove --rules project-context warns and leaves the router in place", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  const warnings: string[] = [];
  try {
    await seedInstall(sourceRoot, catalog, dest);
    await runRemove({
      cwd: dest,
      skills: [],
      rules: ["project-context"],
      interactive: false,
      isTty: false,
      yes: true,
      wizard: unusedWizard(),
      warn: (message) => warnings.push(message),
    });
    assert.equal(warnings.some((message) => message.includes("project-context")), true);
    assert.equal(existsSync(path.join(dest, ".cursor/rules/project-context.mdc")), true);
    assert.equal(readLock(dest).installed.some((item) => item.name === "project-context"), true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runRemove leaves docs files in place", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await seedInstall(sourceRoot, catalog, dest);
    await runRemove({
      cwd: dest,
      skills: [],
      all: true,
      interactive: false,
      isTty: false,
      yes: true,
      wizard: unusedWizard(),
    });
    assert.equal(existsSync(path.join(dest, "docs/context/ecosystem/repository.md")), true);
    assert.equal(readLock(dest).installed.some((item) => item.kind === "doc"), true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runRemove non-TTY without --yes deletes nothing", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await seedInstall(sourceRoot, catalog, dest);
    await assert.rejects(
      () =>
        runRemove({
          cwd: dest,
          skills: ["conceptualize"],
          interactive: false,
          isTty: false,
          wizard: unusedWizard(),
        }),
      /--yes/,
    );
    assert.equal(existsSync(path.join(dest, ".cursor/skills/concept/conceptualize/SKILL.md")), true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runRemove --yes on a TTY errors", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await seedInstall(sourceRoot, catalog, dest);
    await assert.rejects(
      () =>
        runRemove({
          cwd: dest,
          skills: [],
          interactive: true,
          isTty: true,
          yes: true,
          wizard: unusedWizard(),
        }),
      /--yes is only valid without a TTY/,
    );
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runRemove missing lockfile errors", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await assert.rejects(
      () =>
        runRemove({
          cwd: dest,
          skills: ["conceptualize"],
          interactive: false,
          isTty: false,
          yes: true,
          wizard: unusedWizard(),
        }),
      /lockfile/,
    );
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runRemove with a lockfile of only docs errors and deletes nothing", async () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    writeFile(dest, "docs/context/ecosystem/repository.md", "repo-doc");
    const lockfile = {
      catalogVersion: "1",
      installed: [
        {
          kind: "doc",
          name: "ecosystem/repository",
          origin: "own",
          dest: "docs/context/ecosystem/repository.md",
          pin: null,
          contentHash: "aa",
        },
      ],
      failed: [],
    };
    writeFile(dest, "crucible-lock.json", JSON.stringify(lockfile));
    const beforeLock = readFileSync(path.join(dest, "crucible-lock.json"), "utf8");
    await assert.rejects(
      () =>
        runRemove({
          cwd: dest,
          skills: [],
          all: true,
          interactive: false,
          isTty: false,
          yes: true,
          wizard: unusedWizard(),
        }),
      /install or adopt/,
    );
    assert.equal(existsSync(path.join(dest, "docs/context/ecosystem/repository.md")), true);
    assert.equal(readFileSync(path.join(dest, "docs/context/ecosystem/repository.md"), "utf8"), "repo-doc");
    assert.equal(readFileSync(path.join(dest, "crucible-lock.json"), "utf8"), beforeLock);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runRemove unknown skill names warn and skip", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  const warnings: string[] = [];
  try {
    await seedInstall(sourceRoot, catalog, dest);
    await runRemove({
      cwd: dest,
      skills: ["conceptualize", "does-not-exist"],
      interactive: false,
      isTty: false,
      yes: true,
      wizard: unusedWizard(),
      warn: (message) => warnings.push(message),
    });
    assert.equal(warnings.some((message) => message.includes("does-not-exist")), true);
    assert.equal(existsSync(path.join(dest, ".cursor/skills/concept/conceptualize")), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runRemove TTY does not preselect items", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await seedInstall(sourceRoot, catalog, dest);
    await runRemove({
      cwd: dest,
      skills: [],
      interactive: true,
      isTty: true,
      wizard: {
        ...unusedWizard(),
        async selectRemovable(items, initial = []) {
          assert.deepEqual(initial, []);
          assert.equal(items.some((item) => item.name === "project-context"), false);
          assert.equal(items.some((item) => item.name === "style-context"), false);
          assert.equal(items.some((item) => item.kind === "skill" && item.name === "conceptualize"), true);
          return { cancelled: false, value: [] };
        },
        async confirmRemove(dests) {
          assert.deepEqual(dests, []);
          return { cancelled: false, value: true };
        },
      },
    });
    assert.equal(existsSync(path.join(dest, ".cursor/skills/concept/conceptualize/SKILL.md")), true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runRemove cannot delete CLAUDE.md or context routers on a Claude install", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  const warnings: string[] = [];
  try {
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: ["conceptualize"],
      technologies: [],
      agentTarget: "claude",
      fetcher: neverFetch,
    });
    await runRemove({
      cwd: dest,
      skills: [],
      rules: ["CLAUDE.md", "project-context"],
      interactive: false,
      isTty: false,
      yes: true,
      wizard: unusedWizard(),
      warn: (message) => warnings.push(message),
    });
    assert.equal(existsSync(path.join(dest, "CLAUDE.md")), true);
    assert.equal(existsSync(path.join(dest, ".claude/rules/project-context.md")), true);
    assert.equal(warnings.some((message) => message.includes("CLAUDE.md")), true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});
