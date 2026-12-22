import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { generateCatalog } from "../catalog/generate-catalog.ts";
import { contentHashForPath } from "../install/content-hash.ts";
import { installHarness } from "../install/install-harness.ts";
import type { CrucibleCatalog, ThirdPartyStub } from "../catalog/types.ts";
import type { CrucibleLockfile, PreviewPlanItem, ThirdPartyFetcher } from "../install/types.ts";
import { runUpdate } from "./run-update.ts";
import { SetupCancelled, type WizardUi } from "./wizard-ui.ts";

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

function fixtureSource(): { sourceRoot: string; catalog: CrucibleCatalog; stub: ThirdPartyStub } {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize", "domain-modeling");
  writeSkill(sourceRoot, "design/domain-modeling", "domain-modeling", "own domain");
  writeFile(sourceRoot, "agents/rules/project-context.mdc", "router-project");
  writeFile(sourceRoot, "agents/rules/style-context.mdc", "router-style");
  writeFile(sourceRoot, "agents/rules/clean-code.mdc", "rule-from-source");
  writeFile(sourceRoot, "docs/context/ecosystem/repository.md", "repo-doc");
  const stub: ThirdPartyStub = {
    name: "firebase-basics",
    description: "Official Firebase.",
    technology: "firebase",
    phase: "stack",
    remote: "https://github.com/firebase/agent-skills.git",
    pin: "deadbeef",
    dest: ".cursor/skills/stack/firebase/firebase-basics",
    remotePath: "skills/firebase-basics",
  };
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [stub],
  });
  return { sourceRoot, catalog, stub };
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

function previewSelecting(
  select: (items: readonly PreviewPlanItem[]) => { accepted: boolean; selected: string[] },
): WizardUi {
  return {
    ...unusedWizard(),
    async reviewPlan(items) {
      return { cancelled: false, value: select(items) };
    },
  };
}

function acceptChanged(): WizardUi {
  return previewSelecting((items) => ({
    accepted: true,
    selected: items.filter((item) => item.status === "changed").map((item) => item.dest),
  }));
}

function readLock(dest: string): CrucibleLockfile {
  return JSON.parse(readFileSync(path.join(dest, "crucible-lock.json"), "utf8")) as CrucibleLockfile;
}

function fileContents(root: string, relativePath: string): string {
  return readFileSync(path.join(root, relativePath), "utf8");
}

async function seedInstall(
  sourceRoot: string,
  catalog: CrucibleCatalog,
  dest: string,
  extra?: { skills?: string[]; rules?: string[]; docs?: string[]; fetcher?: ThirdPartyFetcher },
): Promise<void> {
  await installHarness({
    cwd: dest,
    catalog,
    sourceRoot,
    skills: extra?.skills ?? ["conceptualize"],
    technologies: [],
    rules: extra?.rules ?? ["clean-code"],
    docs: extra?.docs ?? ["ecosystem/repository"],
    fetcher: extra?.fetcher ?? neverFetch,
    sourceRevision: "oldsha",
  });
}

test("runUpdate with a lockfile of one changed skill, TTY preview accepted, replaces that skill and updates contentHash", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await seedInstall(sourceRoot, catalog, dest);
    writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "updated conceptualize", "domain-modeling");
    const result = await runUpdate({
      cwd: dest,
      skills: [],
      interactive: true,
      isTty: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: neverFetch,
      wizard: acceptChanged(),
      sourceRevision: "newsha",
    });
    const destFile = path.join(dest, ".cursor/skills/concept/conceptualize/SKILL.md");
    assert.match(readFileSync(destFile, "utf8"), /updated conceptualize/);
    const entry = result.lockfile.installed.find((item) => item.name === "conceptualize");
    assert.equal(entry?.contentHash, contentHashForPath(path.dirname(destFile)));
    assert.equal(entry?.pin, "newsha");
    assert.equal(result.applied, 1);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runUpdate does not preselect unchanged skills and does not write them if left unchecked", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  let seen: readonly PreviewPlanItem[] | undefined;
  try {
    await seedInstall(sourceRoot, catalog, dest);
    const before = fileContents(dest, ".cursor/skills/design/domain-modeling/SKILL.md");
    writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "updated conceptualize", "domain-modeling");
    await runUpdate({
      cwd: dest,
      skills: [],
      interactive: true,
      isTty: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: neverFetch,
      wizard: previewSelecting((items) => {
        seen = items;
        return {
          accepted: true,
          selected: items.filter((item) => item.status === "changed").map((item) => item.dest),
        };
      }),
    });
    const domain = seen?.find((item) => item.name === "domain-modeling");
    assert.equal(domain?.status, "unchanged");
    assert.equal(
      seen?.filter((item) => item.status === "changed").some((item) => item.name === "domain-modeling"),
      false,
    );
    assert.equal(fileContents(dest, ".cursor/skills/design/domain-modeling/SKILL.md"), before);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runUpdate never modifies docs on disk", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await seedInstall(sourceRoot, catalog, dest);
    writeFile(sourceRoot, "docs/context/ecosystem/repository.md", "updated-doc");
    writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "updated conceptualize", "domain-modeling");
    await runUpdate({
      cwd: dest,
      skills: [],
      interactive: true,
      isTty: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: neverFetch,
      wizard: acceptChanged(),
    });
    assert.equal(fileContents(dest, "docs/context/ecosystem/repository.md"), "repo-doc");
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runUpdate preselects routers with diffs", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  let seen: readonly PreviewPlanItem[] | undefined;
  try {
    await seedInstall(sourceRoot, catalog, dest);
    writeFile(sourceRoot, "agents/rules/project-context.mdc", "router-project-updated");
    await runUpdate({
      cwd: dest,
      skills: [],
      interactive: true,
      isTty: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: neverFetch,
      wizard: previewSelecting((items) => {
        seen = items;
        return {
          accepted: true,
          selected: items.filter((item) => item.status === "changed").map((item) => item.dest),
        };
      }),
    });
    const router = seen?.find((item) => item.name === "project-context");
    assert.equal(router?.status, "changed");
    assert.match(fileContents(dest, ".cursor/rules/project-context.mdc"), /router-project-updated/);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runUpdate decline writes nothing", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await seedInstall(sourceRoot, catalog, dest);
    const beforeSkill = fileContents(dest, ".cursor/skills/concept/conceptualize/SKILL.md");
    const beforeLock = readFileSync(path.join(dest, "crucible-lock.json"), "utf8");
    writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "updated conceptualize", "domain-modeling");
    await assert.rejects(
      () =>
        runUpdate({
          cwd: dest,
          skills: [],
          interactive: true,
          isTty: true,
          loadCatalog: async () => catalog,
          sourceRoot,
          fetcher: neverFetch,
          wizard: previewSelecting(() => ({ accepted: false, selected: [] })),
        }),
      (error: unknown) => error instanceof SetupCancelled && error.reason === "declined",
    );
    assert.equal(fileContents(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), beforeSkill);
    assert.equal(readFileSync(path.join(dest, "crucible-lock.json"), "utf8"), beforeLock);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runUpdate non-TTY without --yes writes nothing", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await seedInstall(sourceRoot, catalog, dest);
    const before = fileContents(dest, ".cursor/skills/concept/conceptualize/SKILL.md");
    writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "updated conceptualize", "domain-modeling");
    await assert.rejects(
      () =>
        runUpdate({
          cwd: dest,
          skills: ["conceptualize"],
          interactive: false,
          isTty: false,
          loadCatalog: async () => catalog,
          sourceRoot,
          fetcher: neverFetch,
          wizard: unusedWizard(),
        }),
      /--yes/,
    );
    assert.equal(fileContents(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), before);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runUpdate --yes on a TTY errors", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await seedInstall(sourceRoot, catalog, dest);
    await assert.rejects(
      () =>
        runUpdate({
          cwd: dest,
          skills: [],
          interactive: true,
          isTty: true,
          yes: true,
          loadCatalog: async () => catalog,
          sourceRoot,
          fetcher: neverFetch,
          wizard: unusedWizard(),
        }),
      /--yes is only valid without a TTY/,
    );
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runUpdate --all non-TTY applies every mismatch, not unchanged items", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await seedInstall(sourceRoot, catalog, dest);
    const domainBefore = fileContents(dest, ".cursor/skills/design/domain-modeling/SKILL.md");
    writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "updated conceptualize", "domain-modeling");
    writeFile(sourceRoot, "agents/rules/clean-code.mdc", "rule-updated");
    await runUpdate({
      cwd: dest,
      skills: [],
      all: true,
      interactive: false,
      isTty: false,
      yes: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: neverFetch,
      wizard: unusedWizard(),
      sourceRevision: "newsha",
    });
    assert.match(fileContents(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), /updated conceptualize/);
    assert.equal(fileContents(dest, ".cursor/rules/clean-code.mdc"), "rule-updated");
    assert.equal(fileContents(dest, ".cursor/skills/design/domain-modeling/SKILL.md"), domainBefore);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runUpdate missing lockfile errors and does not apply the whole harness", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await assert.rejects(
      () =>
        runUpdate({
          cwd: dest,
          skills: ["conceptualize"],
          interactive: false,
          isTty: false,
          yes: true,
          loadCatalog: async () => catalog,
          sourceRoot,
          fetcher: neverFetch,
          wizard: unusedWizard(),
        }),
      /install or adopt/,
    );
    assert.equal(existsSync(path.join(dest, ".cursor/skills/concept/conceptualize")), false);
    assert.equal(existsSync(path.join(dest, "crucible-lock.json")), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runUpdate with a lockfile of only docs errors", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    writeFile(
      dest,
      "crucible-lock.json",
      JSON.stringify({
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
      }),
    );
    await assert.rejects(
      () =>
        runUpdate({
          cwd: dest,
          skills: [],
          all: true,
          interactive: false,
          isTty: false,
          yes: true,
          loadCatalog: async () => catalog,
          sourceRoot,
          fetcher: neverFetch,
          wizard: unusedWizard(),
        }),
      /install or adopt/,
    );
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runUpdate does not overwrite unmanaged orphans", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await seedInstall(sourceRoot, catalog, dest, { skills: ["conceptualize"] });
    writeFile(dest, ".cursor/skills/stack/css/css-conventions/SKILL.md", "orphan-skill");
    writeSkill(sourceRoot, "stack/css/css-conventions", "css-conventions", "from-source");
    const catalogWithCss = generateCatalog({
      skillsRoot: path.join(sourceRoot, "agents", "skills"),
      inspiredPaths: [],
      thirdPartyStubs: [],
    });
    await runUpdate({
      cwd: dest,
      skills: [],
      all: true,
      interactive: false,
      isTty: false,
      yes: true,
      loadCatalog: async () => catalogWithCss,
      sourceRoot,
      fetcher: neverFetch,
      wizard: unusedWizard(),
    });
    assert.equal(fileContents(dest, ".cursor/skills/stack/css/css-conventions/SKILL.md"), "orphan-skill");
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runUpdate unknown names warn and skip", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  const warnings: string[] = [];
  try {
    await seedInstall(sourceRoot, catalog, dest);
    writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "updated conceptualize", "domain-modeling");
    await runUpdate({
      cwd: dest,
      skills: ["conceptualize", "does-not-exist"],
      rules: ["no-such-rule"],
      interactive: false,
      isTty: false,
      yes: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: neverFetch,
      wizard: unusedWizard(),
      warn: (message) => warnings.push(message),
    });
    assert.equal(warnings.some((message) => message.includes("does-not-exist")), true);
    assert.equal(warnings.some((message) => message.includes("no-such-rule")), true);
    assert.match(fileContents(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), /updated conceptualize/);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runUpdate records a failed third-party fetch and continues", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  const fetcher: ThirdPartyFetcher = {
    async fetchSkill() {
      return { files: { "SKILL.md": "---\nname: firebase-basics\n---\nupstream\n" } };
    },
  };
  const failFetcher: ThirdPartyFetcher = {
    async fetchSkill() {
      throw new Error("remote unavailable");
    },
  };
  try {
    await seedInstall(sourceRoot, catalog, dest, {
      skills: ["conceptualize"],
      fetcher,
    });
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: [],
      technologies: ["firebase"],
      fetcher,
      previousLockfile: readLock(dest),
    });
    writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "updated conceptualize", "domain-modeling");
    const warnings: string[] = [];
    const result = await runUpdate({
      cwd: dest,
      skills: [],
      all: true,
      interactive: false,
      isTty: false,
      yes: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: failFetcher,
      wizard: unusedWizard(),
      warn: (message) => warnings.push(message),
    });
    assert.match(fileContents(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), /updated conceptualize/);
    assert.equal(result.lockfile.failed[0]?.name, "firebase-basics");
    assert.equal(warnings.some((message) => message.includes("firebase-basics")), true);
    assert.equal(fileContents(dest, ".cursor/skills/stack/firebase/firebase-basics/SKILL.md").includes("upstream"), true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runUpdate does not overwrite destiled items whose lockfile hash still matches remote", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  let seen: readonly PreviewPlanItem[] | undefined;
  try {
    await seedInstall(sourceRoot, catalog, dest);
    writeFile(dest, ".cursor/skills/concept/conceptualize/SKILL.md", "destiled locally");
    await runUpdate({
      cwd: dest,
      skills: [],
      interactive: true,
      isTty: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: neverFetch,
      wizard: previewSelecting((items) => {
        seen = items;
        return {
          accepted: true,
          selected: items.filter((item) => item.status === "changed").map((item) => item.dest),
        };
      }),
    });
    assert.equal(seen?.find((item) => item.name === "conceptualize")?.status, "unchanged");
    assert.equal(fileContents(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), "destiled locally");
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runUpdate refreshes the Claude index block for the locked target", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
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
    writeFile(dest, "CLAUDE.md", "<!-- crucible-rules -->\nstale\n<!-- /crucible-rules -->\n");
    await runUpdate({
      cwd: dest,
      skills: ["conceptualize"],
      all: false,
      interactive: false,
      isTty: false,
      yes: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: neverFetch,
      wizard: unusedWizard(),
    });
    assert.match(fileContents(dest, "CLAUDE.md"), /\.claude\/rules\/project-context\.md/);
    assert.equal(fileContents(dest, "CLAUDE.md").includes("stale"), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});
