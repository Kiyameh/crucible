import assert from "node:assert/strict";
import { test } from "node:test";
import type { CrucibleCatalog } from "../catalog/types.ts";
import { buildWizardModel } from "./wizard-model.ts";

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
      dependencies: [],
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

test("buildWizardModel groups phases in harness order and stack by technology", () => {
  const model = buildWizardModel(catalog);
  assert.deepEqual(
    model.phases.map((phase) => phase.id),
    ["concept", "design", "development", "stack", "content", "validation", "distribution"],
  );
  const concept = model.phases.find((phase) => phase.id === "concept");
  assert.deepEqual(concept?.skills, [
    { name: "conceptualize", description: "Turn an idea into a spec" },
  ]);
  const stack = model.phases.find((phase) => phase.id === "stack");
  assert.deepEqual(
    stack?.technologies.map((technology) => technology.id),
    ["css", "firebase"],
  );
  assert.deepEqual(
    stack?.technologies.find((technology) => technology.id === "css")?.skillNames,
    ["css-conventions", "css-modules"],
  );
  assert.equal(
    model.phases.some((phase) => phase.skills.some((skill) => skill.name === "setup-harness")),
    false,
  );
});
