import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { contentHashForPath } from "../install/content-hash.ts";
import { writeLockfile } from "../install/lockfile.ts";
import type { InstalledItem } from "../install/types.ts";
import { listProposeItems, mapDestToHarnessPath, mapInstalledItem } from "./map-harness-paths.ts";

function writeFile(root: string, relativePath: string, contents: string): void {
  const fullPath = path.join(root, relativePath);
  mkdirSync(path.dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, contents);
}

function ownSkill(overrides: Partial<InstalledItem> = {}): InstalledItem {
  return {
    kind: "skill",
    name: "conceptualize",
    origin: "own",
    dest: ".cursor/skills/concept/conceptualize",
    pin: "abc",
    contentHash: "lock-hash",
    ...overrides,
  };
}

test("mapDestToHarnessPath maps a skill dest onto packages/harness/agents/skills", () => {
  assert.equal(
    mapDestToHarnessPath(".cursor/skills/concept/conceptualize"),
    "packages/harness/agents/skills/concept/conceptualize",
  );
});

test("mapDestToHarnessPath maps a rule dest onto packages/harness/agents/rules", () => {
  assert.equal(
    mapDestToHarnessPath(".cursor/rules/clean-code.mdc"),
    "packages/harness/agents/rules/clean-code.mdc",
  );
  assert.equal(
    mapDestToHarnessPath(".claude/rules/clean-code.md"),
    "packages/harness/agents/rules/clean-code.mdc",
  );
  assert.equal(
    mapDestToHarnessPath(".agents/rules/clean-code.md"),
    "packages/harness/agents/rules/clean-code.mdc",
  );
});

test("mapInstalledItem rejects third-party dests", () => {
  assert.throws(
    () =>
      mapInstalledItem({
        kind: "skill",
        name: "firebase-basics",
        origin: "third_party",
        dest: ".cursor/skills/stack/firebase/firebase-basics",
        pin: "deadbeef",
        contentHash: "aa",
      }),
    /third-party/i,
  );
});

test("mapDestToHarnessPath and mapInstalledItem reject doc dests", () => {
  assert.throws(() => mapDestToHarnessPath("docs/context/ecosystem/repository.md"), /doc/i);
  assert.throws(
    () =>
      mapInstalledItem({
        kind: "doc",
        name: "ecosystem/repository",
        origin: "own",
        dest: "docs/context/ecosystem/repository.md",
        pin: "abc",
        contentHash: "aa",
      }),
    /doc/i,
  );
});

test("mapDestToHarnessPath maps a flat Claude skill dest via catalog name to origin.path", () => {
  const catalog = {
    version: "1",
    alwaysOnCategories: [],
    skills: [
      {
        name: "conceptualize",
        description: "",
        phase: "concept",
        technology: null,
        dependencies: [],
        origin: { kind: "own" as const, path: "concept/conceptualize" },
      },
    ],
  };
  assert.equal(
    mapDestToHarnessPath(".claude/skills/conceptualize", catalog, "conceptualize"),
    "packages/harness/agents/skills/concept/conceptualize",
  );
});

test("listProposeItems omits CLAUDE.md index dests", () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "crucible-propose-index-"));
  try {
    writeFile(cwd, "CLAUDE.md", "block");
    writeFile(cwd, ".claude/skills/conceptualize/SKILL.md", "skill");
    writeLockfile(cwd, {
      catalogVersion: "1",
      agentTarget: "claude",
      installed: [
        ownSkill({ dest: ".claude/skills/conceptualize", contentHash: contentHashForPath(path.join(cwd, ".claude/skills/conceptualize")) }),
        {
          kind: "rule",
          name: "CLAUDE.md",
          origin: "own",
          dest: "CLAUDE.md",
          pin: "abc",
          contentHash: "aa",
        },
      ],
      failed: [],
    });
    const items = listProposeItems(cwd, {
      catalog: {
        version: "1",
        alwaysOnCategories: [],
        skills: [
          {
            name: "conceptualize",
            description: "",
            phase: "concept",
            technology: null,
            dependencies: [],
            origin: { kind: "own", path: "concept/conceptualize" },
          },
        ],
      },
    });
    assert.equal(items.some((item) => item.name === "CLAUDE.md"), false);
    assert.equal(items.find((item) => item.name === "conceptualize")?.harnessPath, "packages/harness/agents/skills/concept/conceptualize");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("mapDestToHarnessPath throws when a relative dest would leave agents/", () => {
  assert.throws(() => mapDestToHarnessPath(".cursor/skills/../../outside"), /escape/i);
});

test("listProposeItems flags dests whose local hash differs from the lockfile", () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "crucible-propose-map-"));
  try {
    const dest = ".cursor/skills/concept/conceptualize";
    writeFile(cwd, path.join(dest, "SKILL.md"), "local-edit");
    writeLockfile(cwd, {
      catalogVersion: "1",
      installed: [
        ownSkill({ contentHash: "not-the-local-hash" }),
        ownSkill({
          name: "clean-code",
          kind: "rule",
          dest: ".cursor/rules/clean-code.mdc",
          contentHash: "also-stale",
        }),
      ],
      failed: [],
    });
    writeFile(cwd, ".cursor/rules/clean-code.mdc", "rule-edit");
    const items = listProposeItems(cwd);
    const skill = items.find((item) => item.name === "conceptualize");
    const rule = items.find((item) => item.name === "clean-code");
    assert.equal(skill?.modified, true);
    assert.equal(skill?.harnessPath, "packages/harness/agents/skills/concept/conceptualize");
    assert.notEqual(contentHashForPath(path.join(cwd, dest)), "not-the-local-hash");
    assert.equal(rule?.modified, true);
    assert.equal(rule?.harnessPath, "packages/harness/agents/rules/clean-code.mdc");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("listProposeItems maps an own dest missing upstream as an addition", () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "crucible-propose-add-"));
  const upstream = mkdtempSync(path.join(tmpdir(), "crucible-propose-up-"));
  try {
    writeFile(cwd, ".cursor/skills/concept/conceptualize/SKILL.md", "new-skill");
    writeFile(cwd, ".cursor/skills/tools/research/SKILL.md", "inspired");
    writeFile(upstream, "packages/harness/agents/skills/tools/research/SKILL.md", "upstream-inspired");
    const conceptualizeHash = contentHashForPath(path.join(cwd, ".cursor/skills/concept/conceptualize"));
    const researchHash = contentHashForPath(path.join(cwd, ".cursor/skills/tools/research"));
    writeLockfile(cwd, {
      catalogVersion: "1",
      installed: [
        ownSkill({ contentHash: conceptualizeHash }),
        {
          kind: "skill",
          name: "research",
          origin: "inspired_by",
          dest: ".cursor/skills/tools/research",
          pin: "abc",
          contentHash: researchHash,
        },
        {
          kind: "skill",
          name: "firebase-basics",
          origin: "third_party",
          dest: ".cursor/skills/stack/firebase/firebase-basics",
          pin: "deadbeef",
          contentHash: "aa",
        },
        {
          kind: "doc",
          name: "ecosystem/repository",
          origin: "own",
          dest: "docs/context/ecosystem/repository.md",
          pin: "abc",
          contentHash: "aa",
        },
      ],
      failed: [],
    });
    const items = listProposeItems(cwd, { upstreamRoot: upstream });
    assert.equal(
      items.some((item) => item.origin === "third_party" || item.kind === "doc"),
      false,
    );
    const addition = items.find((item) => item.name === "conceptualize");
    const inspired = items.find((item) => item.name === "research");
    assert.equal(addition?.addition, true);
    assert.equal(addition?.modified, false);
    assert.equal(addition?.harnessPath, "packages/harness/agents/skills/concept/conceptualize");
    assert.equal(inspired?.addition, false);
    assert.equal(inspired?.origin, "inspired_by");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
    rmSync(upstream, { recursive: true, force: true });
  }
});
