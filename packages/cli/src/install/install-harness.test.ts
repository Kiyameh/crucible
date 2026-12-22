import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { generateCatalog } from "../catalog/generate-catalog.ts";
import { SetupCancelled } from "../cli/wizard-ui.ts";
import { contentHashForPath } from "./content-hash.ts";
import { installHarness } from "./install-harness.ts";
import type { CrucibleCatalog, ThirdPartyStub } from "../catalog/types.ts";
import type { CrucibleLockfile, PreviewPort, ThirdPartyFetcher } from "./types.ts";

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
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "always-on config");
  writeSkill(sourceRoot, "tools/wait-what", "wait-what", "inspired wait-what");
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize", "domain-modeling");
  writeSkill(sourceRoot, "design/domain-modeling", "domain-modeling", "own domain");
  writeSkill(sourceRoot, "stack/css/css-conventions", "css-conventions", "own css");
  writeFile(sourceRoot, "agents/rules/project-context.mdc", "router-project");
  writeFile(sourceRoot, "agents/rules/style-context.mdc", "router-style");
  writeFile(sourceRoot, "agents/rules/clean-code.mdc", "rule-from-source");
  writeFile(sourceRoot, "agents/rules/clean-workflow.mdc", "rule-workflow");
  writeFile(sourceRoot, "docs/GLOSSARY.md", "docs-from-source");
  writeFile(sourceRoot, "docs/context/ecosystem/repository.md", "repo-doc");
  writeFile(sourceRoot, "docs/context/styling/theme.md", "theme-doc");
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
    inspiredPaths: ["tools/wait-what"],
    thirdPartyStubs: [stub],
  });
  return { sourceRoot, catalog, stub };
}

const neverFetch: ThirdPartyFetcher = {
  async fetchSkill() {
    throw new Error("third-party fetch should not run");
  },
};

function acceptPreview(): PreviewPort {
  return {
    async reviewPlan(items) {
      return {
        cancelled: false,
        value: {
          accepted: true,
          selected: items.filter((item) => item.status === "changed").map((item) => item.dest),
        },
      };
    },
  };
}

function declinePreview(): PreviewPort {
  return {
    async reviewPlan() {
      return { cancelled: false, value: { accepted: false, selected: [] } };
    },
  };
}

function readLock(dest: string): CrucibleLockfile {
  return JSON.parse(readFileSync(path.join(dest, "crucible-lock.json"), "utf8")) as CrucibleLockfile;
}

test("installHarness without selection copies routers only, not always-on skills or unselected docs", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    const result = await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: [],
      technologies: [],
      fetcher: neverFetch,
      sourceRevision: "abc123",
    });
    assert.equal(fileExists(dest, ".cursor/skills/config/setup-harness/SKILL.md"), false);
    assert.equal(fileExists(dest, ".cursor/skills/tools/wait-what/SKILL.md"), false);
    assert.equal(readFileSync(path.join(dest, ".cursor/rules/project-context.mdc"), "utf8"), "router-project");
    assert.equal(readFileSync(path.join(dest, ".cursor/rules/style-context.mdc"), "utf8"), "router-style");
    assert.equal(fileExists(dest, ".cursor/rules/clean-code.mdc"), false);
    assert.equal(fileExists(dest, "docs/GLOSSARY.md"), false);
    assert.equal(fileExists(dest, "docs/context/ecosystem/repository.md"), false);
    assert.equal(fileExists(dest, "docs/context/styling"), false);
    const kinds = result.lockfile.installed.map((item) => item.kind);
    assert.deepEqual(new Set(kinds), new Set(["rule"]));
    const project = result.lockfile.installed.find((item) => item.name === "project-context");
    assert.equal(project?.kind, "rule");
    assert.equal(project?.pin, "abc123");
    assert.equal(project?.contentHash, contentHashForPath(path.join(dest, ".cursor/rules/project-context.mdc")));
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness writes selected skills, optional rules, and docs plus routers", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: ["conceptualize"],
      technologies: [],
      rules: ["clean-code"],
      docs: ["ecosystem/repository"],
      fetcher: neverFetch,
      sourceRevision: "abc123",
    });
    assert.equal(fileExists(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), true);
    assert.equal(fileExists(dest, ".cursor/skills/design/domain-modeling/SKILL.md"), true);
    assert.equal(fileExists(dest, ".cursor/skills/config/setup-harness/SKILL.md"), false);
    assert.equal(readFileSync(path.join(dest, ".cursor/rules/clean-code.mdc"), "utf8"), "rule-from-source");
    assert.equal(fileExists(dest, ".cursor/rules/clean-workflow.mdc"), false);
    assert.equal(readFileSync(path.join(dest, "docs/context/ecosystem/repository.md"), "utf8"), "repo-doc");
    assert.equal(fileExists(dest, "docs/context/styling/theme.md"), false);
    assert.equal(existsSync(path.join(dest, "docs/context/styling")), false);
    const lockfile = readLock(dest);
    assert.equal(lockfile.installed.some((item) => item.kind === "skill" && item.name === "conceptualize"), true);
    assert.equal(lockfile.installed.some((item) => item.kind === "rule" && item.name === "clean-code"), true);
    assert.equal(lockfile.installed.some((item) => item.kind === "doc" && item.name === "ecosystem/repository"), true);
    assert.equal(lockfile.installed.some((item) => item.name === "setup-harness"), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness fetches third-party skills at the pinned remote and never copies the local fork", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  writeSkill(sourceRoot, "stack/firebase/firebase-basics", "firebase-basics", "stale local fork");
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  const fetcher: ThirdPartyFetcher = {
    async fetchSkill(request) {
      assert.equal(request.remote, "https://github.com/firebase/agent-skills.git");
      assert.equal(request.pin, "deadbeef");
      assert.equal(request.remotePath, "skills/firebase-basics");
      return { files: { "SKILL.md": "---\nname: firebase-basics\n---\nupstream pin\n" } };
    },
  };
  try {
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: [],
      technologies: ["firebase"],
      fetcher,
    });
    const installed = readFileSync(
      path.join(dest, ".cursor/skills/stack/firebase/firebase-basics/SKILL.md"),
      "utf8",
    );
    assert.equal(installed.includes("upstream pin"), true);
    assert.equal(installed.includes("stale local fork"), false);
    const entry = readLock(dest).installed.find((item) => item.name === "firebase-basics");
    assert.equal(entry?.origin, "third_party");
    assert.equal(entry?.pin, "deadbeef");
    assert.equal(entry?.kind, "skill");
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness warns, continues, and records failed third-party fetches", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  const warnings: string[] = [];
  const fetcher: ThirdPartyFetcher = {
    async fetchSkill() {
      throw new Error("remote unavailable");
    },
  };
  try {
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: ["conceptualize"],
      technologies: ["firebase"],
      fetcher,
      warn: (message) => warnings.push(message),
    });
    assert.equal(fileExists(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), true);
    assert.equal(fileExists(dest, ".cursor/skills/stack/firebase/firebase-basics/SKILL.md"), false);
    assert.equal(warnings.some((message) => message.includes("firebase-basics")), true);
    const lockfile = readLock(dest);
    assert.equal(lockfile.failed[0]?.name, "firebase-basics");
    assert.equal(lockfile.failed[0]?.dest, ".cursor/skills/stack/firebase/firebase-basics");
    assert.equal(lockfile.failed[0]?.error.includes("remote unavailable"), true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness decline of preview writes nothing to an existing skill", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    writeFile(dest, ".cursor/skills/concept/conceptualize/SKILL.md", "old-skill");
    await assert.rejects(
      () =>
        installHarness({
          cwd: dest,
          catalog,
          sourceRoot,
          skills: ["conceptualize"],
          technologies: [],
          fetcher: neverFetch,
          isTty: true,
          preview: declinePreview(),
        }),
      (error: unknown) => error instanceof SetupCancelled && error.reason === "declined",
    );
    assert.equal(readFileSync(path.join(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), "utf8"), "old-skill");
    assert.equal(fileExists(dest, "crucible-lock.json"), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness accept of preview replaces an existing skill and updates contentHash", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    writeFile(dest, ".cursor/skills/concept/conceptualize/SKILL.md", "old-skill");
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: ["conceptualize"],
      technologies: [],
      fetcher: neverFetch,
      isTty: true,
      preview: acceptPreview(),
    });
    const destFile = path.join(dest, ".cursor/skills/concept/conceptualize/SKILL.md");
    assert.equal(readFileSync(destFile, "utf8").includes("own conceptualize"), true);
    const entry = readLock(dest).installed.find((item) => item.name === "conceptualize");
    assert.equal(entry?.contentHash, contentHashForPath(path.dirname(destFile)));
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness keeps non-empty selected docs and fills empty ones", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    writeFile(dest, "docs/context/ecosystem/repository.md", "project-docs");
    writeFile(dest, "docs/context/styling/theme.md", "");
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: [],
      technologies: [],
      docs: ["ecosystem/repository", "styling/theme"],
      fetcher: neverFetch,
    });
    assert.equal(readFileSync(path.join(dest, "docs/context/ecosystem/repository.md"), "utf8"), "project-docs");
    assert.equal(readFileSync(path.join(dest, "docs/context/styling/theme.md"), "utf8"), "theme-doc");
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness leaves an unchecked previously installed skill on disk and in the lockfile", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    const first = await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: ["conceptualize"],
      technologies: [],
      fetcher: neverFetch,
    });
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: [],
      technologies: ["css"],
      fetcher: neverFetch,
      previousLockfile: first.lockfile,
    });
    assert.equal(fileExists(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), true);
    assert.equal(fileExists(dest, ".cursor/skills/stack/css/css-conventions/SKILL.md"), true);
    const lockfile = readLock(dest);
    assert.equal(lockfile.installed.some((item) => item.name === "conceptualize"), true);
    assert.equal(lockfile.installed.some((item) => item.name === "css-conventions"), true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness non-TTY overwrite without --yes writes nothing", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    writeFile(dest, ".cursor/skills/concept/conceptualize/SKILL.md", "old-skill");
    await assert.rejects(
      () =>
        installHarness({
          cwd: dest,
          catalog,
          sourceRoot,
          skills: ["conceptualize"],
          technologies: [],
          fetcher: neverFetch,
          isTty: false,
        }),
      /--yes/,
    );
    assert.equal(readFileSync(path.join(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), "utf8"), "old-skill");
    assert.equal(fileExists(dest, "crucible-lock.json"), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness installs transitive dependencies of selected skills", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: ["conceptualize"],
      technologies: [],
      fetcher: neverFetch,
    });
    assert.equal(fileExists(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), true);
    assert.equal(fileExists(dest, ".cursor/skills/design/domain-modeling/SKILL.md"), true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness throws on circular skill dependencies", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  const cyclicCatalog: CrucibleCatalog = {
    ...catalog,
    skills: catalog.skills.map((skill) => {
      if (skill.name === "conceptualize") {
        return { ...skill, dependencies: ["wait-what"] };
      }
      if (skill.name === "wait-what") {
        return { ...skill, dependencies: ["conceptualize"] };
      }
      return skill;
    }),
  };
  try {
    await assert.rejects(
      () =>
        installHarness({
          cwd: dest,
          catalog: cyclicCatalog,
          sourceRoot,
          skills: ["conceptualize"],
          technologies: [],
          fetcher: neverFetch,
        }),
      /Circular skill dependency/,
    );
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness writes lockfile fields for copied skills", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: ["conceptualize"],
      technologies: [],
      fetcher: neverFetch,
    });
    const lockfile = readLock(dest);
    assert.equal(lockfile.catalogVersion, catalog.version);
    const conceptualize = lockfile.installed.find((entry) => entry.name === "conceptualize");
    assert.ok(conceptualize);
    assert.equal(conceptualize.kind, "skill");
    assert.equal(conceptualize.origin, "own");
    assert.equal(conceptualize.pin, null);
    assert.equal(conceptualize.dest, ".cursor/skills/concept/conceptualize");
    assert.equal(typeof conceptualize.contentHash, "string");
    assert.equal(conceptualize.contentHash.length, 64);
    assert.deepEqual(lockfile.failed, []);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness writes binary third-party files without corruption", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  const bytes = Buffer.from([0, 1, 2, 255, 128, 0]);
  const fetcher: ThirdPartyFetcher = {
    async fetchSkill() {
      return { files: { "icon.bin": bytes } };
    },
  };
  try {
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: [],
      technologies: ["firebase"],
      fetcher,
    });
    const written = readFileSync(path.join(dest, ".cursor/skills/stack/firebase/firebase-basics/icon.bin"));
    assert.deepEqual(written, bytes);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness records optional installerVersion and sourceRevision", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: [],
      technologies: [],
      fetcher: neverFetch,
      installerVersion: "1.2.3",
      sourceRevision: "abc123",
    });
    const lockfile = readLock(dest);
    assert.equal(lockfile.installerVersion, "1.2.3");
    assert.equal(lockfile.sourceRevision, "abc123");
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness warns for unknown skill, technology, rule, and doc names", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  const warnings: string[] = [];
  try {
    const result = await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: ["does-not-exist"],
      technologies: ["no-such-tech"],
      rules: ["no-such-rule"],
      docs: ["missing/doc"],
      fetcher: neverFetch,
      warn: (message) => warnings.push(message),
    });
    assert.equal(warnings.some((message) => message.includes("does-not-exist")), true);
    assert.equal(warnings.some((message) => message.includes("no-such-tech")), true);
    assert.equal(warnings.some((message) => message.includes("no-such-rule")), true);
    assert.equal(warnings.some((message) => message.includes("missing/doc")), true);
    assert.equal(fileExists(dest, ".cursor/skills/config/setup-harness/SKILL.md"), false);
    assert.deepEqual(result.lockfile.failed, []);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness does not delete dest when skill source is missing", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  const existingSkill = path.join(dest, ".cursor/skills/concept/conceptualize/SKILL.md");
  try {
    writeFile(dest, ".cursor/skills/concept/conceptualize/SKILL.md", "existing-project-skill");
    rmSync(path.join(sourceRoot, "agents/skills/concept/conceptualize"), { recursive: true, force: true });
    await assert.rejects(() =>
      installHarness({
        cwd: dest,
        catalog,
        sourceRoot,
        skills: ["conceptualize"],
        technologies: [],
        fetcher: neverFetch,
      }),
    );
    assert.equal(existsSync(existingSkill), true);
    assert.equal(readFileSync(existingSkill, "utf8"), "existing-project-skill");
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness rejects third-party dest that escapes cwd", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  const maliciousCatalog: CrucibleCatalog = {
    ...catalog,
    skills: catalog.skills.map((skill) =>
      skill.origin.kind === "third_party"
        ? { ...skill, origin: { ...skill.origin, dest: "../escaped-skill" } }
        : skill,
    ),
  };
  const fetcher: ThirdPartyFetcher = {
    async fetchSkill() {
      return { files: { "SKILL.md": "should-not-land" } };
    },
  };
  try {
    await assert.rejects(
      () =>
        installHarness({
          cwd: dest,
          catalog: maliciousCatalog,
          sourceRoot,
          skills: [],
          technologies: ["firebase"],
          fetcher,
        }),
      /Path escapes destination/,
    );
    assert.equal(fileExists(path.dirname(dest), "escaped-skill/SKILL.md"), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness rejects fetched relative paths that escape dest", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  const warnings: string[] = [];
  const fetcher: ThirdPartyFetcher = {
    async fetchSkill() {
      return { files: { "../escaped.txt": "pwned" } };
    },
  };
  try {
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: [],
      technologies: ["firebase"],
      fetcher,
      warn: (message) => warnings.push(message),
    });
    assert.equal(fileExists(dest, ".cursor/skills/stack/firebase/escaped.txt"), false);
    assert.equal(fileExists(dest, "escaped.txt"), false);
    assert.equal(
      warnings.some((message) => message.toLowerCase().includes("escape") || message.includes("..")),
      true,
    );
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness does not create or delete .crucible/", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  writeFile(sourceRoot, ".crucible/README.md", "Crucible");
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeFile(dest, ".crucible/keep.md", "existing");
  try {
    const withoutFolder = mkdtempSync(path.join(tmpdir(), "crucible-dest-empty-"));
    try {
      await installHarness({
        cwd: withoutFolder,
        catalog,
        sourceRoot,
        skills: [],
        technologies: [],
        fetcher: neverFetch,
      });
      assert.equal(fileExists(withoutFolder, ".crucible/README.md"), false);
    } finally {
      rmSync(withoutFolder, { recursive: true, force: true });
    }
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: [],
      technologies: [],
      fetcher: neverFetch,
    });
    assert.equal(readFileSync(path.join(dest, ".crucible/keep.md"), "utf8"), "existing");
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness Claude dests are flat skills, stripped rules, and a marked CLAUDE.md", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  writeFile(
    sourceRoot,
    "agents/rules/project-context.mdc",
    "---\nalwaysApply: true\n---\nSkill:`.cursor/skills/concept/conceptualize/SKILL.md`\n",
  );
  writeFile(sourceRoot, "agents/skills/concept/conceptualize/pointer.md", "See `.cursor/skills/design/domain-modeling`\n");
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    const result = await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: ["conceptualize"],
      technologies: ["firebase"],
      agentTarget: "claude",
      fetcher: {
        async fetchSkill() {
          return { files: { "SKILL.md": "---\nname: firebase-basics\n---\nupstream pin\n" } };
        },
      },
    });
    assert.equal(fileExists(dest, ".claude/skills/conceptualize/SKILL.md"), true);
    assert.equal(fileExists(dest, ".claude/skills/concept/conceptualize/SKILL.md"), false);
    assert.equal(fileExists(dest, ".claude/skills/firebase-basics/SKILL.md"), true);
    assert.equal(fileExists(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), false);
    const rule = readFileSync(path.join(dest, ".claude/rules/project-context.md"), "utf8");
    assert.equal(rule.includes("alwaysApply"), false);
    assert.match(rule, /\.claude\/skills\/conceptualize/);
    assert.equal(fileExists(dest, ".claude/rules/clean-code.md"), false);
    const index = readFileSync(path.join(dest, "CLAUDE.md"), "utf8");
    assert.match(index, /<!-- crucible-rules -->/);
    assert.match(index, /<!-- \/crucible-rules -->/);
    assert.match(index, /\.claude\/rules\/clean-code\.md/);
    assert.equal(result.lockfile.agentTarget, "claude");
    assert.match(
      readFileSync(path.join(dest, ".claude/skills/conceptualize/pointer.md"), "utf8"),
      /\.claude\/skills\/domain-modeling/,
    );
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness Other dests nest origin.path and write AGENTS.md", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: ["conceptualize"],
      technologies: [],
      agentTarget: "other",
      fetcher: neverFetch,
    });
    assert.equal(fileExists(dest, ".agents/skills/concept/conceptualize/SKILL.md"), true);
    assert.equal(fileExists(dest, ".agents/rules/project-context.md"), true);
    const index = readFileSync(path.join(dest, "AGENTS.md"), "utf8");
    assert.match(index, /\.agents\/rules\/project-context\.md/);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness records failed third-party dest as the Claude consumer path", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    const result = await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: [],
      technologies: ["firebase"],
      agentTarget: "claude",
      fetcher: {
        async fetchSkill() {
          throw new Error("remote unavailable");
        },
      },
    });
    assert.equal(result.lockfile.failed[0]?.dest, ".claude/skills/firebase-basics");
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness appends the index block after adopting a CLAUDE.md without markers", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeFile(dest, "CLAUDE.md", "# Mine\n");
  try {
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: [],
      technologies: [],
      agentTarget: "claude",
      fetcher: neverFetch,
      previousLockfile: {
        catalogVersion: catalog.version,
        agentTarget: "claude",
        installed: [
          {
            kind: "rule",
            name: "CLAUDE.md",
            origin: "own",
            dest: "CLAUDE.md",
            pin: null,
            contentHash: "adopted",
          },
        ],
        failed: [],
      },
      yes: true,
      isTty: false,
    });
    const text = readFileSync(path.join(dest, "CLAUDE.md"), "utf8");
    assert.match(text, /^# Mine\n/);
    assert.match(text, /<!-- crucible-rules -->/);
    assert.match(text, /<!-- \/crucible-rules -->/);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness leaves an unmanaged CLAUDE.md without markers", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeFile(dest, "CLAUDE.md", "# Mine\n");
  try {
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: [],
      technologies: [],
      agentTarget: "claude",
      fetcher: neverFetch,
      unmanagedDests: new Set(["CLAUDE.md"]),
    });
    assert.equal(readFileSync(path.join(dest, "CLAUDE.md"), "utf8"), "# Mine\n");
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

function fileExists(root: string, relativePath: string): boolean {
  try {
    readFileSync(path.join(root, relativePath));
    return true;
  } catch {
    return false;
  }
}
