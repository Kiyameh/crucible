import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkillNames } from "./resolve-skills.ts";

test("resolveSkillNames installs transitive dependencies before the selected skill", () => {
  const resolved = resolveSkillNames(
    [
      { name: "implement", dependencies: ["specs-store"] },
      { name: "specs-store", dependencies: ["triage"] },
      { name: "triage", dependencies: [] },
    ],
    ["implement"],
  );
  assert.deepEqual(resolved, ["triage", "specs-store", "implement"]);
});

test("resolveSkillNames throws when a declared dependency does not exist", () => {
  assert.throws(
    () =>
      resolveSkillNames(
        [
          { name: "conceptualize", dependencies: [] },
          { name: "broken", dependencies: ["does-not-exist"] },
        ],
        ["conceptualize"],
      ),
    /Unknown skill: does-not-exist/,
  );
});

test("resolveSkillNames throws on circular dependencies", () => {
  assert.throws(
    () =>
      resolveSkillNames(
        [
          { name: "alpha", dependencies: ["beta"] },
          { name: "beta", dependencies: ["alpha"] },
        ],
        ["alpha"],
      ),
    /Circular skill dependency: alpha -> beta -> alpha/,
  );
});
