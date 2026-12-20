import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { CrucibleCatalog } from "../catalog/types.ts";
import { buildHarnessGraph } from "./build-graph.ts";
import type { CrucibleLockfile } from "./types.ts";

const catalog: CrucibleCatalog = {
  version: "1",
  alwaysOnCategories: ["config", "tools", "documentation", "core"],
  skills: [
    skill("setup-harness", "config", null),
    skill("conceptualize", "concept", null, ["grill-me"]),
    skill("grill-me", "tools", null),
    skill("implement", "development", null),
    skill("react-conventions", "stack", "react"),
  ],
};

function skill(
  name: string,
  phase: string,
  technology: string | null,
  dependencies: string[] = [],
): CrucibleCatalog["skills"][number] {
  return {
    name,
    description: `${name} description text`,
    phase,
    technology,
    dependencies,
    origin: { kind: "own", path: technology ? `${phase}/${technology}/${name}` : `${phase}/${name}` },
  };
}

function writeSkill(projectRoot: string, dest: string, name: string, dependencies = ""): void {
  const dir = path.join(projectRoot, dest);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    path.join(dir, "SKILL.md"),
    `---\nname: ${name}\ndescription: ${name} from disk for tests.\nmetadata:\n  dependencies: "${dependencies}"\n---\n\n# ${name}\n`,
  );
}

function writeLockfile(projectRoot: string, lockfile: CrucibleLockfile): void {
  writeFileSync(path.join(projectRoot, "crucible-lock.json"), `${JSON.stringify(lockfile, null, 2)}\n`);
}

test("empty lockfile yields no nodes and still returns offer", () => {
  const projectRoot = mkdtempSync(path.join(tmpdir(), "crucible-graph-"));
  try {
    writeLockfile(projectRoot, { catalogVersion: "1", installed: [], failed: [] });
    const graph = buildHarnessGraph({ projectRoot, catalog });
    assert.equal(graph.nodes.length, 0);
    assert.equal(graph.edges.length, 0);
    assert.equal(graph.offer.length, catalog.skills.length);
  } finally {
    rmSync(projectRoot, { recursive: true, force: true });
  }
});

test("always-on installed skills become nodes", () => {
  const projectRoot = mkdtempSync(path.join(tmpdir(), "crucible-graph-"));
  try {
    writeSkill(projectRoot, ".cursor/skills/config/setup-harness", "setup-harness");
    writeLockfile(projectRoot, {
      catalogVersion: "1",
      installed: [{ name: "setup-harness", origin: "own", pin: null, dest: ".cursor/skills/config/setup-harness" }],
      failed: [],
    });
    const graph = buildHarnessGraph({ projectRoot, catalog });
    assert.equal(graph.nodes[0]?.name, "setup-harness");
    assert.equal(graph.nodes[0]?.alwaysOn, true);
    assert.equal(graph.nodes[0]?.status, "in_project");
  } finally {
    rmSync(projectRoot, { recursive: true, force: true });
  }
});

test("missing dependency is a gap edge", () => {
  const projectRoot = mkdtempSync(path.join(tmpdir(), "crucible-graph-"));
  try {
    writeSkill(projectRoot, ".cursor/skills/concept/conceptualize", "conceptualize", "grill-me");
    writeLockfile(projectRoot, {
      catalogVersion: "1",
      installed: [
        { name: "conceptualize", origin: "own", pin: null, dest: ".cursor/skills/concept/conceptualize" },
      ],
      failed: [],
    });
    const graph = buildHarnessGraph({ projectRoot, catalog });
    assert.deepEqual(graph.nodes[0]?.gaps, ["grill-me"]);
    assert.equal(graph.edges[0]?.gap, true);
    assert.equal(graph.edges[0]?.to, "grill-me");
  } finally {
    rmSync(projectRoot, { recursive: true, force: true });
  }
});

test("lockfile skill without SKILL.md is broken", () => {
  const projectRoot = mkdtempSync(path.join(tmpdir(), "crucible-graph-"));
  try {
    writeLockfile(projectRoot, {
      catalogVersion: "1",
      installed: [{ name: "implement", origin: "own", pin: null, dest: ".cursor/skills/development/implement" }],
      failed: [],
    });
    const graph = buildHarnessGraph({ projectRoot, catalog });
    assert.equal(graph.nodes[0]?.status, "broken");
  } finally {
    rmSync(projectRoot, { recursive: true, force: true });
  }
});

test("failed records are returned and are not nodes", () => {
  const projectRoot = mkdtempSync(path.join(tmpdir(), "crucible-graph-"));
  try {
    writeLockfile(projectRoot, {
      catalogVersion: "1",
      installed: [],
      failed: [
        {
          name: "web-design-guidelines",
          remote: "https://example.test/skills.git",
          pin: "abc",
          dest: ".cursor/skills/core/web-design-guidelines",
          error: "fetch failed",
        },
      ],
    });
    const graph = buildHarnessGraph({ projectRoot, catalog });
    assert.equal(graph.nodes.length, 0);
    assert.equal(graph.failed[0]?.name, "web-design-guidelines");
  } finally {
    rmSync(projectRoot, { recursive: true, force: true });
  }
});

test("stack skill keeps technology from catalog", () => {
  const projectRoot = mkdtempSync(path.join(tmpdir(), "crucible-graph-"));
  try {
    writeSkill(projectRoot, ".cursor/skills/stack/react/react-conventions", "react-conventions");
    writeLockfile(projectRoot, {
      catalogVersion: "1",
      installed: [
        {
          name: "react-conventions",
          origin: "own",
          pin: null,
          dest: ".cursor/skills/stack/react/react-conventions",
        },
      ],
      failed: [],
    });
    const graph = buildHarnessGraph({ projectRoot, catalog });
    assert.equal(graph.nodes[0]?.phase, "stack");
    assert.equal(graph.nodes[0]?.technology, "react");
  } finally {
    rmSync(projectRoot, { recursive: true, force: true });
  }
});

test("orphan skill folder is ignored", () => {
  const projectRoot = mkdtempSync(path.join(tmpdir(), "crucible-graph-"));
  try {
    writeSkill(projectRoot, ".cursor/skills/concept/conceptualize", "conceptualize");
    writeLockfile(projectRoot, { catalogVersion: "1", installed: [], failed: [] });
    const graph = buildHarnessGraph({ projectRoot, catalog });
    assert.equal(graph.nodes.length, 0);
  } finally {
    rmSync(projectRoot, { recursive: true, force: true });
  }
});

test("lockfile skill missing from catalog still becomes a node", () => {
  const projectRoot = mkdtempSync(path.join(tmpdir(), "crucible-graph-"));
  try {
    writeSkill(projectRoot, ".cursor/skills/content/legacy-skill", "legacy-skill");
    writeLockfile(projectRoot, {
      catalogVersion: "1",
      installed: [{ name: "legacy-skill", origin: "own", pin: null, dest: ".cursor/skills/content/legacy-skill" }],
      failed: [],
    });
    const graph = buildHarnessGraph({ projectRoot, catalog });
    assert.equal(graph.nodes[0]?.name, "legacy-skill");
    assert.equal(graph.nodes[0]?.phase, "content");
    assert.equal(graph.nodes[0]?.status, "in_project");
  } finally {
    rmSync(projectRoot, { recursive: true, force: true });
  }
});
