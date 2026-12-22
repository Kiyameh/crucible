import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { generateCatalog } from "./generate-catalog.ts";
import type { ThirdPartyStub } from "./types.ts";

function writeSkill(
  root: string,
  relativeDir: string,
  name: string,
  description: string,
  dependencies = "",
): void {
  const dir = path.join(root, relativeDir);
  mkdirSync(dir, { recursive: true });
  const category = relativeDir.split("/")[0] ?? "unknown";
  writeFileSync(
    path.join(dir, "SKILL.md"),
    `---\nname: ${name}\ndescription: ${description}\nmetadata:\n  dependencies: "${dependencies}"\n  category: ${category}\n---\n\n# ${name}\n`,
  );
}

test("generateCatalog classifies in-repo skills as own or inspired_by", () => {
  const skillsRoot = mkdtempSync(path.join(tmpdir(), "crucible-catalog-"));
  try {
    writeSkill(skillsRoot, "concept/conceptualize", "conceptualize", "Turn an idea into a spec.");
    writeSkill(skillsRoot, "tools/wait-what", "wait-what", "Clarify ambiguous requests.");
    writeSkill(skillsRoot, "stack/react/react-best-practices", "react-best-practices", "React performance rules.");

    const catalog = generateCatalog({
      skillsRoot,
      inspiredPaths: ["tools/wait-what", "react/react-best-practices"],
      thirdPartyStubs: [],
    });

    const byName = Object.fromEntries(catalog.skills.map((skill) => [skill.name, skill]));
    assert.equal(byName.conceptualize?.origin.kind, "own");
    assert.equal(byName.conceptualize?.origin.kind === "own" ? byName.conceptualize.origin.path : "", "concept/conceptualize");
    assert.equal(byName.conceptualize?.phase, "concept");
    assert.equal(byName["wait-what"]?.origin.kind, "inspired_by");
    assert.equal(byName["react-best-practices"]?.origin.kind, "inspired_by");
    assert.equal(byName["react-best-practices"]?.technology, "react");
    assert.equal(byName["react-best-practices"]?.phase, "stack");
  } finally {
    rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("generateCatalog derives phase and technology from the skill directory", () => {
  const skillsRoot = mkdtempSync(path.join(tmpdir(), "crucible-catalog-"));
  try {
    writeSkill(skillsRoot, "core/naming-conventions", "naming-conventions", "Naming rules.");
    writeSkill(skillsRoot, "stack/astro/astro-page", "astro-page", "Astro pages.");

    const catalog = generateCatalog({
      skillsRoot,
      inspiredPaths: [],
      thirdPartyStubs: [],
    });

    const byName = Object.fromEntries(catalog.skills.map((skill) => [skill.name, skill]));
    assert.equal(byName["naming-conventions"]?.phase, "core");
    assert.equal(byName["naming-conventions"]?.technology, null);
    assert.equal(byName["astro-page"]?.phase, "stack");
    assert.equal(byName["astro-page"]?.technology, "astro");
  } finally {
    rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("generateCatalog parses dependencies and rejects unknown or circular graphs", () => {
  const skillsRoot = mkdtempSync(path.join(tmpdir(), "crucible-catalog-"));
  try {
    writeSkill(skillsRoot, "concept/conceptualize", "conceptualize", "Turn an idea into a spec.", "grill-me");
    writeSkill(skillsRoot, "tools/grill-me", "grill-me", "Ask clarifying questions.");
    const catalog = generateCatalog({
      skillsRoot,
      inspiredPaths: [],
      thirdPartyStubs: [],
    });
    const conceptualize = catalog.skills.find((skill) => skill.name === "conceptualize");
    assert.deepEqual(conceptualize?.dependencies, ["grill-me"]);

    writeSkill(skillsRoot, "development/broken", "broken", "Broken skill.", "does-not-exist");
    assert.throws(
      () => generateCatalog({ skillsRoot, inspiredPaths: [], thirdPartyStubs: [] }),
      /Unknown skill: does-not-exist/,
    );
  } finally {
    rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("generateCatalog rejects circular skill dependencies", () => {
  const skillsRoot = mkdtempSync(path.join(tmpdir(), "crucible-catalog-"));
  try {
    writeSkill(skillsRoot, "development/alpha", "alpha", "Alpha skill.", "beta");
    writeSkill(skillsRoot, "development/beta", "beta", "Beta skill.", "alpha");
    assert.throws(
      () => generateCatalog({ skillsRoot, inspiredPaths: [], thirdPartyStubs: [] }),
      /Circular skill dependency/,
    );
  } finally {
    rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("generateCatalog includes third-party stubs without a SKILL.md in the tree", () => {
  const skillsRoot = mkdtempSync(path.join(tmpdir(), "crucible-catalog-"));
  try {
    writeSkill(skillsRoot, "core/naming-conventions", "naming-conventions", "Naming rules.");
    writeSkill(
      skillsRoot,
      "stack/firebase/firebase-basics",
      "firebase-basics",
      "Local fork that must not be catalogued as own.",
    );

    const stub: ThirdPartyStub = {
      name: "firebase-basics",
      description: "Official Firebase CLI setup.",
      technology: "firebase",
      phase: "stack",
      remote: "https://github.com/firebase/agent-skills.git",
      pin: "abc123",
      dest: ".cursor/skills/stack/firebase/firebase-basics",
      remotePath: "skills/firebase-basics",
    };

    const catalog = generateCatalog({
      skillsRoot,
      inspiredPaths: [],
      thirdPartyStubs: [stub],
    });

    const firebase = catalog.skills.find((skill) => skill.name === "firebase-basics");
    assert.ok(firebase);
    assert.equal(firebase.origin.kind, "third_party");
    if (firebase.origin.kind !== "third_party") {
      throw new Error("expected third_party origin");
    }
    assert.equal(firebase.origin.remote, stub.remote);
    assert.equal(firebase.origin.pin, "abc123");
    assert.equal(firebase.origin.dest, "stack/firebase/firebase-basics");
    assert.equal(firebase.description, "Official Firebase CLI setup.");
    assert.equal(catalog.skills.filter((skill) => skill.name === "firebase-basics").length, 1);
  } finally {
    rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("generateCatalog throws when category is missing or does not match the first path segment", () => {
  const skillsRoot = mkdtempSync(path.join(tmpdir(), "crucible-catalog-"));
  try {
    const dir = path.join(skillsRoot, "concept", "conceptualize");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      path.join(dir, "SKILL.md"),
      "---\nname: conceptualize\ndescription: Turn an idea into a spec.\n---\n",
    );
    assert.throws(
      () => generateCatalog({ skillsRoot, inspiredPaths: [], thirdPartyStubs: [] }),
      /category/i,
    );

    writeFileSync(
      path.join(dir, "SKILL.md"),
      "---\nname: conceptualize\ndescription: Turn an idea into a spec.\nmetadata:\n  category: core\n---\n",
    );
    assert.throws(
      () => generateCatalog({ skillsRoot, inspiredPaths: [], thirdPartyStubs: [] }),
      /category/i,
    );
  } finally {
    rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("generateCatalog is deterministic for the same fixture tree", () => {
  const skillsRoot = mkdtempSync(path.join(tmpdir(), "crucible-catalog-"));
  try {
    writeSkill(skillsRoot, "zulu/last", "last", "Z");
    writeSkill(skillsRoot, "alpha/first", "first", "A");
    const first = generateCatalog({ skillsRoot, inspiredPaths: [], thirdPartyStubs: [] });
    const second = generateCatalog({ skillsRoot, inspiredPaths: [], thirdPartyStubs: [] });
    assert.deepEqual(first, second);
    assert.deepEqual(
      first.skills.map((skill) => skill.name),
      ["first", "last"],
    );
  } finally {
    rmSync(skillsRoot, { recursive: true, force: true });
  }
});
