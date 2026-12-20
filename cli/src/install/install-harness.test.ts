import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { generateCatalog } from "../catalog/generate-catalog.ts";
import type { CrucibleCatalog, ThirdPartyStub } from "../catalog/types.ts";
import { installHarness } from "./install-harness.ts";
import type { ThirdPartyFetcher } from "./types.ts";

function writeSkill(root: string, relativeDir: string, name: string, body: string, dependencies = ""): void {
  const dir = path.join(root, "agents", "skills", relativeDir);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    path.join(dir, "SKILL.md"),
    `---\nname: ${name}\ndescription: ${body}\nmetadata:\n  dependencies: "${dependencies}"\n---\n\n${body}\n`,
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
  writeFile(sourceRoot, "agents/rules/clean-code.mdc", "rule-from-source");
  writeFile(sourceRoot, "docs/GLOSSARY.md", "docs-from-source");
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

test("installHarness copies always-on skills, rules, and docs without cloning the repo", async () => {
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
    });
    assert.equal(
      readFileSync(path.join(dest, ".cursor/skills/config/setup-harness/SKILL.md"), "utf8").includes("always-on config"),
      true,
    );
    assert.equal(
      readFileSync(path.join(dest, ".cursor/skills/tools/wait-what/SKILL.md"), "utf8").includes("inspired wait-what"),
      true,
    );
    assert.equal(fileExists(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), false);
    assert.equal(fileExists(dest, ".cursor/skills/design/domain-modeling/SKILL.md"), false);
    assert.equal(readFileSync(path.join(dest, ".cursor/rules/clean-code.mdc"), "utf8"), "rule-from-source");
    assert.equal(readFileSync(path.join(dest, "docs/GLOSSARY.md"), "utf8"), "docs-from-source");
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
    const lockfile = JSON.parse(readFileSync(path.join(dest, "crucible-lock.json"), "utf8")) as {
      installed: Array<{ name: string; origin: string; pin: string | null }>;
    };
    const entry = lockfile.installed.find((item) => item.name === "firebase-basics");
    assert.equal(entry?.origin, "third_party");
    assert.equal(entry?.pin, "deadbeef");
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
    const lockfile = JSON.parse(readFileSync(path.join(dest, "crucible-lock.json"), "utf8")) as {
      failed: Array<{ name: string; error: string }>;
    };
    assert.equal(lockfile.failed[0]?.name, "firebase-basics");
    assert.equal(lockfile.failed[0]?.error.includes("remote unavailable"), true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

const neverFetch: ThirdPartyFetcher = {
  async fetchSkill() {
    throw new Error("third-party fetch should not run");
  },
};

test("installHarness replaces existing skill dirs and skips existing rules and docs", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    writeFile(dest, ".cursor/skills/config/setup-harness/SKILL.md", "old-skill");
    writeFile(dest, ".cursor/rules/clean-code.mdc", "project-rule");
    writeFile(dest, "docs/GLOSSARY.md", "project-docs");
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: ["conceptualize"],
      technologies: ["css"],
      fetcher: neverFetch,
    });
    assert.equal(
      readFileSync(path.join(dest, ".cursor/skills/config/setup-harness/SKILL.md"), "utf8").includes("always-on config"),
      true,
    );
    assert.equal(
      readFileSync(path.join(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), "utf8").includes("own conceptualize"),
      true,
    );
    assert.equal(
      readFileSync(path.join(dest, ".cursor/skills/stack/css/css-conventions/SKILL.md"), "utf8").includes("own css"),
      true,
    );
    assert.equal(readFileSync(path.join(dest, ".cursor/rules/clean-code.mdc"), "utf8"), "project-rule");
    assert.equal(readFileSync(path.join(dest, "docs/GLOSSARY.md"), "utf8"), "project-docs");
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
    const lockfile = JSON.parse(readFileSync(path.join(dest, "crucible-lock.json"), "utf8")) as {
      catalogVersion: string;
      installed: Array<{ name: string; origin: string; pin: string | null; dest: string }>;
      failed: unknown[];
    };
    assert.equal(lockfile.catalogVersion, catalog.version);
    const conceptualize = lockfile.installed.find((entry) => entry.name === "conceptualize");
    assert.ok(conceptualize);
    assert.equal(conceptualize.origin, "own");
    assert.equal(conceptualize.pin, null);
    assert.equal(conceptualize.dest, ".cursor/skills/concept/conceptualize");
    const waitWhat = lockfile.installed.find((entry) => entry.name === "wait-what");
    assert.equal(waitWhat?.origin, "inspired_by");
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
    const lockfile = JSON.parse(readFileSync(path.join(dest, "crucible-lock.json"), "utf8")) as {
      installerVersion?: string;
      sourceRevision?: string;
    };
    assert.equal(lockfile.installerVersion, "1.2.3");
    assert.equal(lockfile.sourceRevision, "abc123");
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness warns for unknown skill and technology names", async () => {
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
      fetcher: neverFetch,
      warn: (message) => warnings.push(message),
    });
    assert.equal(
      warnings.some((message) => message.includes("does-not-exist")),
      true,
    );
    assert.equal(
      warnings.some((message) => message.includes("no-such-tech")),
      true,
    );
    assert.equal(fileExists(dest, ".cursor/skills/config/setup-harness/SKILL.md"), true);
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
    await assert.rejects(
      () =>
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
  const warnings: string[] = [];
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
    await installHarness({
      cwd: dest,
      catalog: maliciousCatalog,
      sourceRoot,
      skills: [],
      technologies: ["firebase"],
      fetcher,
      warn: (message) => warnings.push(message),
    });
    assert.equal(fileExists(path.dirname(dest), "escaped-skill/SKILL.md"), false);
    assert.equal(
      warnings.some((message) => message.toLowerCase().includes("escape")),
      true,
    );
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

test("installHarness copies Studio when installStudio is true", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  writeFile(sourceRoot, ".crucible/README.md", "Harness Studio");
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    const result = await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: [],
      technologies: [],
      fetcher: neverFetch,
      installStudio: true,
    });
    assert.equal(readFileSync(path.join(dest, ".crucible/README.md"), "utf8"), "Harness Studio");
    assert.equal(result.studioInstalled, true);
    const lockfile = JSON.parse(readFileSync(path.join(dest, "crucible-lock.json"), "utf8")) as Record<
      string,
      unknown
    >;
    assert.equal("studio" in lockfile, false);
    assert.equal("studioInstalled" in lockfile, false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness replaces an existing Studio tree when installStudio is true", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  writeFile(sourceRoot, ".crucible/README.md", "new-studio");
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeFile(dest, ".crucible/README.md", "old-studio");
  writeFile(dest, ".crucible/stale.txt", "leftover");
  try {
    await installHarness({
      cwd: dest,
      catalog,
      sourceRoot,
      skills: [],
      technologies: [],
      fetcher: neverFetch,
      installStudio: true,
    });
    assert.equal(readFileSync(path.join(dest, ".crucible/README.md"), "utf8"), "new-studio");
    assert.equal(fileExists(dest, ".crucible/stale.txt"), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installHarness does not create or delete Studio when installStudio is omitted", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  writeFile(sourceRoot, ".crucible/README.md", "Harness Studio");
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeFile(dest, ".crucible/keep.md", "existing");
  try {
    const withoutFolder = mkdtempSync(path.join(tmpdir(), "crucible-dest-empty-"));
    try {
      const result = await installHarness({
        cwd: withoutFolder,
        catalog,
        sourceRoot,
        skills: [],
        technologies: [],
        fetcher: neverFetch,
      });
      assert.equal(fileExists(withoutFolder, ".crucible/README.md"), false);
      assert.equal(result.studioInstalled, false);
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

test("installHarness throws and skips the lockfile when Studio source is missing", async () => {
  const { sourceRoot, catalog } = fixtureSource();
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  try {
    await assert.rejects(
      () =>
        installHarness({
          cwd: dest,
          catalog,
          sourceRoot,
          skills: [],
          technologies: [],
          fetcher: neverFetch,
          installStudio: true,
        }),
      (error: unknown) => {
        assert.equal(error instanceof Error, true);
        const message = error instanceof Error ? error.message : "";
        assert.match(message, /\.crucible/);
        return true;
      },
    );
    assert.equal(fileExists(dest, "crucible-lock.json"), false);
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
