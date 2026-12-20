import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { generateCatalog } from "./generate-catalog.ts";

test("generateCatalog writes phase, origin, and third-party stubs", () => {
  const skillsRoot = mkdtempSync(path.join(tmpdir(), "crucible-dash-catalog-"));
  try {
    const dir = path.join(skillsRoot, "concept", "conceptualize");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      path.join(dir, "SKILL.md"),
      `---\nname: conceptualize\ndescription: Turn an idea into shared clarity.\nmetadata:\n  dependencies: ""\n---\n\n# conceptualize\n`,
    );

    const catalog = generateCatalog({
      skillsRoot,
      inspiredPaths: [],
      thirdPartyStubs: [
        {
          name: "web-design-guidelines",
          description: "Review UI code for Web Interface Guidelines compliance.",
          technology: null,
          phase: "core",
          remote: "https://example.test/skills.git",
          pin: "abc",
          dest: ".cursor/skills/core/web-design-guidelines",
          remotePath: "skills/web-design-guidelines",
        },
      ],
    });

    assert.deepEqual(catalog.alwaysOnCategories, ["config", "tools", "documentation", "core"]);
    const conceptualize = catalog.skills.find((skill) => skill.name === "conceptualize");
    assert.equal(conceptualize?.phase, "concept");
    assert.equal(conceptualize?.origin.kind, "own");
    const thirdParty = catalog.skills.find((skill) => skill.name === "web-design-guidelines");
    assert.equal(thirdParty?.origin.kind, "third_party");
  } finally {
    rmSync(skillsRoot, { recursive: true, force: true });
  }
});
