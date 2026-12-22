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

test("readInventory lists installed skills from disk including stack technology", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeFile(
      project,
      ".cursor/skills/config/setup-harness/SKILL.md",
      `---
name: setup-harness
description: Bootstrap a project harness.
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
      ".cursor/skills/concept/conceptualize/SKILL.md",
      `---
name: conceptualize
description: Turn a request into a spec.
metadata:
  dependencies: "domain-modeling"
---

Body
`,
    );
    writeFile(
      project,
      ".cursor/skills/stack/react/react-conventions/SKILL.md",
      `---
name: react-conventions
description: React conventions.
---

React
`,
    );
    const inventory = await readInventory(project);
    const byName = new Map(inventory.skills.map((skill) => [skill.name, skill]));
    const setup = byName.get("setup-harness");
    assert.equal(setup?.description, "Bootstrap a project harness.");
    assert.equal(setup?.phase, "config");
    assert.equal(setup?.technology, null);
    assert.equal(setup?.version, "1.5.0");
    assert.equal(setup?.updated, "2026-12-20");
    assert.deepEqual(setup?.dependencies, []);
    const concept = byName.get("conceptualize");
    assert.equal(concept?.phase, "concept");
    assert.deepEqual(concept?.dependencies, ["domain-modeling"]);
    assert.equal("version" in (concept ?? {}), false);
    const react = byName.get("react-conventions");
    assert.equal(react?.phase, "stack");
    assert.equal(react?.technology, "react");
    assert.equal(inventory.failed.length, 0);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory joins lockfile origin onto disk skills and exposes failed", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeFile(
      project,
      ".cursor/skills/config/setup-harness/SKILL.md",
      "---\nname: setup-harness\ndescription: always-on\n---\n",
    );
    writeFile(
      project,
      ".cursor/skills/stack/firebase/firebase-basics/SKILL.md",
      "---\nname: firebase-basics\ndescription: firebase\n---\n",
    );
    writeFile(
      project,
      "crucible-lock.json",
      `${JSON.stringify({
        catalogVersion: "1",
        installed: [
          {
            kind: "skill",
            name: "firebase-basics",
            origin: "third_party",
            pin: "deadbeef",
            dest: ".cursor/skills/stack/firebase/firebase-basics",
            contentHash: "aa",
          },
        ],
        failed: [
          {
            name: "web-design-guidelines",
            remote: "https://example.test",
            pin: "abc",
            dest: ".cursor/skills/core/web-design-guidelines",
            error: "clone failed",
          },
        ],
      })}\n`,
    );
    const inventory = await readInventory(project);
    const byName = new Map(inventory.skills.map((skill) => [skill.name, skill]));
    const setup = byName.get("setup-harness");
    assert.equal("origin" in (setup ?? {}), false);
    const firebase = byName.get("firebase-basics");
    assert.equal(firebase?.origin, "third_party");
    assert.equal(firebase?.pin, "deadbeef");
    assert.equal(firebase?.dest, ".cursor/skills/stack/firebase/firebase-basics");
    assert.equal(inventory.failed[0]?.name, "web-design-guidelines");
    assert.equal(inventory.failed[0]?.error, "clone failed");
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory throws when the lockfile is invalid", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeFile(project, "crucible-lock.json", "{not json");
    await assert.rejects(() => readInventory(project), /lockfile/i);
    writeFile(project, "crucible-lock.json", JSON.stringify({ catalogVersion: "1" }));
    await assert.rejects(() => readInventory(project), /lockfile/i);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory classifies rules by alwaysApply, globs, and neither", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeFile(
      project,
      ".cursor/rules/always.mdc",
      `---
alwaysApply: true
---

# Always

## Head
`,
    );
    writeFile(
      project,
      ".cursor/rules/glob.mdc",
      `---
globs: "**/*.ts,**/*.tsx"
alwaysApply: false
---

# Glob
`,
    );
    writeFile(
      project,
      ".cursor/rules/manual.mdc",
      `---
alwaysApply: false
---

# Manual
`,
    );
    const inventory = await readInventory(project);
    const byName = new Map(inventory.rules.map((rule) => [rule.filename, rule]));
    const always = byName.get("always.mdc");
    assert.equal(always?.alwaysApply, true);
    assert.equal(always?.scope, "always");
    assert.deepEqual(always?.headings, ["Always", "Head"]);
    assert.equal(always?.body.includes("alwaysApply: true"), true);
    const glob = byName.get("glob.mdc");
    assert.equal(glob?.scope, "glob");
    assert.deepEqual(glob?.globs, ["**/*.ts", "**/*.tsx"]);
    const manual = byName.get("manual.mdc");
    assert.equal(manual?.scope, "unscoped");
    assert.equal(manual?.alwaysApply, false);
    assert.deepEqual(manual?.globs, []);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory yields no skills when .cursor/skills is missing", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    const inventory = await readInventory(project);
    assert.deepEqual(inventory.skills, []);
    assert.deepEqual(inventory.rules, []);
    assert.equal(inventory.docs.glossary, null);
    assert.deepEqual(inventory.docs.specs, []);
    assert.deepEqual(inventory.docs.context, []);
    assert.deepEqual(inventory.docs.adr, []);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory lists glossary, feature specs, context, and adr paths", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeFile(project, "docs/GLOSSARY.md", "# Glossary\n\nTerm.\n");
    writeFile(
      project,
      "docs/specs/harness-inventory/spec.md",
      "Status: draft\n\n# Inventory\n",
    );
    writeFile(
      project,
      "docs/specs/harness-inventory/issues/01-read-installed-skills.md",
      "# Read skills\n",
    );
    writeFile(project, "docs/specs/empty-feature/spec.md", "Status: draft\n\n# Empty\n");
    writeFile(project, "docs/specs/_inbox/note.md", "not a feature\n");
    writeFile(project, "docs/context/ecosystem/tech-stack.md", "Node 20\n");
    writeFile(project, "docs/context/ecosystem/logo.svg", "<svg></svg>\n");
    writeFile(project, "docs/adr/0001-folder-delivery.md", "# Folder delivery\n\nWhy.\n");
    writeFile(project, "docs/adrs/ignored.md", "wrong folder\n");
    const inventory = await readInventory(project);
    assert.equal(inventory.docs.glossary?.path, "docs/GLOSSARY.md");
    assert.equal(inventory.docs.specs.length, 2);
    assert.equal(inventory.docs.specs[0]?.slug, "empty-feature");
    assert.deepEqual(inventory.docs.specs[0]?.issues, []);
    assert.equal(inventory.docs.specs[1]?.slug, "harness-inventory");
    assert.equal(inventory.docs.specs[1]?.path, "docs/specs/harness-inventory/spec.md");
    assert.equal(inventory.docs.specs[1]?.status, "draft");
    assert.deepEqual(inventory.docs.specs[1]?.issues, [
      {
        filename: "01-read-installed-skills.md",
        path: "docs/specs/harness-inventory/issues/01-read-installed-skills.md",
      },
    ]);
    assert.equal("owner" in (inventory.docs.specs[0] ?? {}), false);
    assert.deepEqual(
      inventory.docs.context.map((entry) => entry.path),
      ["docs/context/ecosystem/logo.svg", "docs/context/ecosystem/tech-stack.md"],
    );
    assert.equal(inventory.docs.adr[0]?.path, "docs/adr/0001-folder-delivery.md");
    assert.equal(inventory.docs.adr[0]?.title, "Folder delivery");
    assert.equal(
      inventory.docs.adr.some((entry) => entry.path.includes("adrs")),
      false,
    );
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory uses metadata.category as phase on a flat Claude layout", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        version: 1,
        activeProjectId: "local",
        projects: [
          {
            id: "local",
            profile: "claude",
            skillsRoot: ".claude/skills",
            rulesRoot: ".claude/rules",
            docsRoot: "docs",
            skillsLayout: "flat",
            indexFile: "CLAUDE.md",
          },
        ],
      })}\n`,
    );
    writeFile(
      project,
      ".claude/skills/setup-harness/SKILL.md",
      `---
name: setup-harness
description: Bootstrap a project harness.
metadata:
  category: config
---
`,
    );
    const inventory = await readInventory(project);
    assert.equal(inventory.skills.length, 1);
    assert.equal(inventory.skills[0]?.phase, "config");
    assert.equal(inventory.skills[0]?.technology, null);
    assert.equal(inventory.skills[0]?.path, ".claude/skills/setup-harness");
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory treats YAML-less rules as unscoped", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-inventory-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        version: 1,
        activeProjectId: "local",
        projects: [
          {
            id: "local",
            profile: "claude",
            skillsRoot: ".claude/skills",
            rulesRoot: ".claude/rules",
            docsRoot: "docs",
            skillsLayout: "flat",
            indexFile: "CLAUDE.md",
          },
        ],
      })}\n`,
    );
    writeFile(project, ".claude/rules/clean-code.md", "# Clean code\n\nKeep it simple.\n");
    const inventory = await readInventory(project);
    assert.equal(inventory.rules.length, 1);
    assert.equal(inventory.rules[0]?.filename, "clean-code.md");
    assert.equal(inventory.rules[0]?.scope, "unscoped");
    assert.equal(inventory.rules[0]?.alwaysApply, false);
    assert.deepEqual(inventory.rules[0]?.globs, []);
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
