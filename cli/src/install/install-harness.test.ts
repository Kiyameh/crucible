import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { generateCatalog } from "../catalog/generate-catalog.ts";
import type { CrucibleCatalog, ThirdPartyStub } from "../catalog/types.ts";
import { installHarness } from "./install-harness.ts";
import type { ThirdPartyFetcher } from "./types.ts";

function writeSkill(root: string, relativeDir: string, name: string, body: string): void {
  const dir = path.join(root, ".cursor", "skills", relativeDir);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "SKILL.md"), `---\nname: ${name}\ndescription: ${body}\n---\n\n${body}\n`);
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
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize");
  writeSkill(sourceRoot, "stack/css/css-conventions", "css-conventions", "own css");
  writeFile(sourceRoot, ".cursor/rules/clean-code.mdc", "rule-from-source");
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
    skillsRoot: path.join(sourceRoot, ".cursor", "skills"),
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

function fileExists(root: string, relativePath: string): boolean {
  try {
    readFileSync(path.join(root, relativePath));
    return true;
  } catch {
    return false;
  }
}
