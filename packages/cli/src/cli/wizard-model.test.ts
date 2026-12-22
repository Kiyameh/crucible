import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { CrucibleCatalog } from "../catalog/types.ts";
import { buildWizardModel, listContextDocs } from "./wizard-model.ts";

const catalog: CrucibleCatalog = {
  version: "1",
  alwaysOnCategories: ["config", "tools", "documentation", "core"],
  skills: [
    {
      name: "setup-harness",
      description: "Always on",
      phase: "config",
      technology: null,
      dependencies: [],
      origin: { kind: "own", path: "config/setup-harness" },
    },
    {
      name: "conceptualize",
      description: "Turn an idea into a spec",
      phase: "concept",
      technology: null,
      dependencies: ["grill-me"],
      origin: { kind: "own", path: "concept/conceptualize" },
    },
    {
      name: "implement",
      description: "Implement a spec",
      phase: "development",
      technology: null,
      dependencies: [],
      origin: { kind: "own", path: "development/implement" },
    },
    {
      name: "css-conventions",
      description: "CSS rules",
      phase: "stack",
      technology: "css",
      dependencies: [],
      origin: { kind: "own", path: "stack/css/css-conventions" },
    },
    {
      name: "css-modules",
      description: "CSS modules",
      phase: "stack",
      technology: "css",
      dependencies: [],
      origin: { kind: "own", path: "stack/css/css-modules" },
    },
    {
      name: "firebase-basics",
      description: "Firebase CLI",
      phase: "stack",
      technology: "firebase",
      dependencies: [],
      origin: {
        kind: "third_party",
        remote: "https://github.com/firebase/agent-skills.git",
        pin: "main",
        dest: ".cursor/skills/stack/firebase/firebase-basics",
        remotePath: "skills/firebase-basics",
      },
    },
  ],
};

test("buildWizardModel includes former always-on phases and stack by technology", () => {
  const model = buildWizardModel(catalog);
  assert.deepEqual(
    model.phases.map((phase) => phase.id),
    [
      "config",
      "tools",
      "documentation",
      "core",
      "concept",
      "design",
      "development",
      "stack",
      "content",
      "validation",
      "distribution",
    ],
  );
  const config = model.phases.find((phase) => phase.id === "config");
  assert.deepEqual(
    config?.skills.map((skill) => skill.name),
    ["setup-harness"],
  );
  const concept = model.phases.find((phase) => phase.id === "concept");
  assert.deepEqual(concept?.skills[0]?.dependencies, ["grill-me"]);
  const stack = model.phases.find((phase) => phase.id === "stack");
  assert.deepEqual(
    stack?.technologies.map((technology) => technology.id),
    ["css", "firebase"],
  );
  assert.deepEqual(model.optionalRules.map((rule) => rule.name), ["clean-code", "clean-workflow"]);
  assert.equal(model.optionalRules.some((rule) => rule.name === "project-context"), false);
});

test("listContextDocs is one domain-hinted list without GLOSSARY", () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-docs-"));
  try {
    const write = (relativePath: string, body: string) => {
      const fullPath = path.join(sourceRoot, relativePath);
      mkdirSync(path.dirname(fullPath), { recursive: true });
      writeFileSync(fullPath, body);
    };
    write("docs/GLOSSARY.md", "glossary");
    write("docs/adr/0001.md", "adr");
    write("docs/specs/x/spec.md", "spec");
    write("docs/context/ecosystem/repository.md", "repo");
    write("docs/context/styling/theme.md", "theme");
    const docs = listContextDocs(sourceRoot);
    assert.deepEqual(
      docs.map((doc) => doc.id),
      ["ecosystem/repository", "styling/theme"],
    );
    assert.equal(docs.find((doc) => doc.id === "styling/theme")?.hint, "styling");
    assert.equal(
      docs.some((doc) => doc.id.toLowerCase().includes("glossary")),
      false,
    );
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
  }
});
