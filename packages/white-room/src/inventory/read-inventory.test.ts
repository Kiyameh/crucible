import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { readInventory } from "../../tree/read-inventory.mjs";

function writeFile(root: string, relativePath: string, contents: string): void {
  const fullPath = path.join(root, relativePath);
  mkdirSync(path.dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, contents);
}

function writeOverlay(
  project: string,
  overlay: Record<string, unknown> = {},
): void {
  writeFile(
    project,
    ".crucible/config.json",
    `${JSON.stringify({
      version: 1,
      activeProjectId: "host",
      projects: [
        {
          id: "host",
          profile: "other",
          skillsRoot: "kit/skills",
          rulesRoot: "kit/rules",
          docsRoot: "notes",
          ...overlay,
        },
      ],
    })}\n`,
  );
}

test("readInventory lists skills at depth 2 and 3 without a category field", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeOverlay(project);
    writeFile(
      project,
      "kit/skills/ops/bootstrap/SKILL.md",
      `---
name: bootstrap
description: Wire the kit.
metadata:
  version: "1.5.0"
  updated: "2026-12-20"
  dependencies: ""
---

# Setup
`,
    );
    writeFile(
      project,
      "kit/skills/web/react/conventions/SKILL.md",
      `---
name: conventions
description: React conventions.
metadata:
  dependencies: "bootstrap"
---

React
`,
    );
    const inventory = await readInventory(project);
    const byName = new Map(inventory.skills.map((skill) => [skill.name, skill]));
    const bootstrap = byName.get("bootstrap");
    assert.equal(bootstrap?.description, "Wire the kit.");
    assert.equal("category" in (bootstrap ?? {}), false);
    assert.equal("phase" in (bootstrap ?? {}), false);
    assert.equal("technology" in (bootstrap ?? {}), false);
    assert.equal(bootstrap?.version, "1.5.0");
    assert.equal(bootstrap?.updated, "2026-12-20");
    assert.equal("dependencies" in (bootstrap ?? {}), false);
    const conventions = byName.get("conventions");
    assert.equal("category" in (conventions ?? {}), false);
    assert.equal("dependencies" in (conventions ?? {}), false);
    assert.equal("version" in (conventions ?? {}), false);
    assert.equal("failed" in inventory, false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory lists depth-1 skills without a category field", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeOverlay(project);
    writeFile(
      project,
      "kit/skills/lint-kit/SKILL.md",
      `---
name: lint-kit
description: Lint the kit.
---
`,
    );
    const inventory = await readInventory(project);
    assert.equal(inventory.skills.length, 1);
    assert.equal(inventory.skills[0]?.name, "lint-kit");
    assert.equal("category" in (inventory.skills[0] ?? {}), false);
    assert.equal(inventory.skills[0]?.path, "kit/skills/lint-kit");
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory ignores frontmatter category and parent folders", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeOverlay(project);
    writeFile(
      project,
      "kit/skills/ops/bootstrap/SKILL.md",
      `---
name: bootstrap
description: Wire the kit.
metadata:
  category: platform
---
`,
    );
    const inventory = await readInventory(project);
    assert.equal(inventory.skills[0]?.name, "bootstrap");
    assert.equal("category" in (inventory.skills[0] ?? {}), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory omits depth-4 skills and SKILL.md sitting in the skills root", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/skills/SKILL.md", "---\nname: root-skill\n---\n");
    writeFile(
      project,
      "kit/skills/a/b/c/d/SKILL.md",
      "---\nname: buried\n---\n",
    );
    writeFile(
      project,
      "kit/skills/kept/SKILL.md",
      "---\nname: kept\n---\n",
    );
    const inventory = await readInventory(project);
    assert.deepEqual(
      inventory.skills.map((skill) => skill.name),
      ["kept"],
    );
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory skips hidden names and ignores skillsLayout", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeOverlay(project, { skillsLayout: "flat" });
    writeFile(
      project,
      "kit/skills/.hidden/ghost/SKILL.md",
      "---\nname: ghost\n---\n",
    );
    writeFile(
      project,
      "kit/skills/ops/bootstrap/SKILL.md",
      "---\nname: bootstrap\n---\n",
    );
    const inventory = await readInventory(project);
    assert.deepEqual(
      inventory.skills.map((skill) => skill.name),
      ["bootstrap"],
    );
    assert.equal("category" in (inventory.skills[0] ?? {}), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory succeeds without a lockfile and does not join origin pin or dest", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeOverlay(project);
    writeFile(
      project,
      "kit/skills/ops/bootstrap/SKILL.md",
      "---\nname: bootstrap\ndescription: always-on\n---\n",
    );
    writeFile(
      project,
      "crucible-lock.json",
      `${JSON.stringify({
        catalogVersion: "1",
        agentTarget: "cursor",
        installed: [
          {
            kind: "skill",
            name: "bootstrap",
            origin: "third_party",
            pin: "deadbeef",
            dest: "kit/skills/ops/bootstrap",
            contentHash: "aa",
          },
        ],
        failed: [{ name: "missing-skill", error: "clone failed" }],
      })}\n`,
    );
    const inventory = await readInventory(project);
    const skill = inventory.skills[0];
    assert.equal(skill?.name, "bootstrap");
    assert.equal("origin" in (skill ?? {}), false);
    assert.equal("pin" in (skill ?? {}), false);
    assert.equal("dest" in (skill ?? {}), false);
    assert.equal("failed" in inventory, false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory succeeds when the lockfile is missing, invalid, or disagrees on agentTarget", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeOverlay(project, { profile: "claude" });
    writeFile(
      project,
      "kit/skills/lint-kit/SKILL.md",
      "---\nname: lint-kit\n---\n",
    );
    const missing = await readInventory(project);
    assert.equal(missing.skills[0]?.name, "lint-kit");

    writeFile(project, "crucible-lock.json", "{not json");
    const invalidJson = await readInventory(project);
    assert.equal(invalidJson.skills[0]?.name, "lint-kit");

    writeFile(project, "crucible-lock.json", JSON.stringify({ catalogVersion: "1" }));
    const invalidShape = await readInventory(project);
    assert.equal(invalidShape.skills[0]?.name, "lint-kit");

    writeFile(
      project,
      "crucible-lock.json",
      JSON.stringify({
        catalogVersion: "1",
        agentTarget: "cursor",
        installed: [],
        failed: [],
      }),
    );
    const mismatch = await readInventory(project);
    assert.equal(mismatch.skills[0]?.name, "lint-kit");
    assert.equal("failed" in mismatch, false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory classifies nested rules by alwaysApply, globs, and neither", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeOverlay(project);
    writeFile(
      project,
      "kit/rules/always.mdc",
      `---
alwaysApply: true
---

# Always

## Head
`,
    );
    writeFile(
      project,
      "kit/rules/team/glob.mdc",
      `---
globs: "**/*.ts,**/*.tsx"
alwaysApply: false
---

# Glob
`,
    );
    writeFile(
      project,
      "kit/rules/manual.mdc",
      `---
alwaysApply: false
---

# Manual
`,
    );
    const inventory = await readInventory(project);
    const byPath = new Map(inventory.rules.map((rule) => [rule.path, rule]));
    const always = byPath.get("kit/rules/always.mdc");
    assert.equal(always?.filename, "always.mdc");
    assert.equal(always?.alwaysApply, true);
    assert.equal(always?.scope, "always");
    assert.deepEqual(always?.headings, ["Always", "Head"]);
    assert.equal(always?.body.includes("alwaysApply: true"), true);
    const glob = byPath.get("kit/rules/team/glob.mdc");
    assert.equal(glob?.scope, "glob");
    assert.deepEqual(glob?.globs, ["**/*.ts", "**/*.tsx"]);
    const manual = byPath.get("kit/rules/manual.mdc");
    assert.equal(manual?.scope, "unscoped");
    assert.equal(manual?.alwaysApply, false);
    assert.deepEqual(manual?.globs, []);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory treats YAML-less nested markdown rules as unscoped", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/rules/team/clean.md", "# Clean code\n\nKeep it simple.\n");
    const inventory = await readInventory(project);
    assert.equal(inventory.rules.length, 1);
    assert.equal(inventory.rules[0]?.path, "kit/rules/team/clean.md");
    assert.equal(inventory.rules[0]?.filename, "clean.md");
    assert.equal(inventory.rules[0]?.scope, "unscoped");
    assert.equal(inventory.rules[0]?.alwaysApply, false);
    assert.deepEqual(inventory.rules[0]?.globs, []);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory includes root index files once and distinguishes nested same filenames", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeOverlay(project, { indexFile: "CLAUDE.md" });
    writeFile(project, "CLAUDE.md", "# Index\n");
    writeFile(project, "AGENTS.md", "# Agents\n");
    writeFile(project, "kit/rules/alpha/notes.md", "# Alpha notes\n");
    writeFile(project, "kit/rules/beta/notes.md", "# Beta notes\n");
    writeFile(project, "kit/skills/ops/bootstrap/AGENTS.md", "# not an index\n");
    const inventory = await readInventory(project);
    const paths = inventory.rules.map((rule) => rule.path);
    assert.deepEqual(paths, [
      "AGENTS.md",
      "CLAUDE.md",
      "kit/rules/alpha/notes.md",
      "kit/rules/beta/notes.md",
    ]);
    assert.equal(
      inventory.rules.filter((rule) => rule.filename === "CLAUDE.md").length,
      1,
    );
    const notes = inventory.rules.filter((rule) => rule.filename === "notes.md");
    assert.equal(notes.length, 2);
    assert.deepEqual(
      notes.map((rule) => rule.path),
      ["kit/rules/alpha/notes.md", "kit/rules/beta/notes.md"],
    );
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory skips hidden rule files and missing roots yield empty collections", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/rules/.secret.md", "# Hidden\n");
    const inventory = await readInventory(project);
    assert.deepEqual(inventory.skills, []);
    assert.deepEqual(inventory.rules, []);
    assert.deepEqual(inventory.docs, []);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory lists markdown docs at any depth and omits non-markdown", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeOverlay(project);
    writeFile(project, "notes/README.md", "# Kit notes\n");
    writeFile(project, "notes/_inbox/idea.md", "an idea\n");
    writeFile(project, "notes/guides/install.md", "# Install\n");
    writeFile(project, "notes/brand/logo.svg", "<svg></svg>\n");
    writeFile(project, "notes/empty-folder/.keep", "");
    mkdirSync(path.join(project, "notes/empty-folder"), { recursive: true });
    writeFile(project, "notes/.hidden/secret.md", "# Secret\n");
    writeFile(project, "elsewhere/ignored.md", "nope\n");
    const inventory = await readInventory(project);
    assert.deepEqual(
      inventory.docs.map((entry) => entry.path),
      ["notes/README.md", "notes/_inbox/idea.md", "notes/guides/install.md"],
    );
    assert.equal(Array.isArray(inventory.docs), true);
    assert.equal("glossary" in inventory.docs, false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory throws when config JSON is invalid", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeFile(project, ".crucible/config.json", "{not json");
    await assert.rejects(() => readInventory(project), /config/i);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});
