import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { generateCatalog } from "../catalog/generate-catalog.ts";
import type { ThirdPartyFetcher } from "../install/types.ts";
import { runSetup } from "./run-setup.ts";

function writeSkill(root: string, relativeDir: string, name: string, body: string): void {
  const dir = path.join(root, "agents", "skills", relativeDir);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "SKILL.md"), `---\nname: ${name}\ndescription: ${body}\n---\n\n${body}\n`);
}

test("runSetup throws when interactive setup has no TTY", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "always-on config");
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  let prompted = 0;
  try {
    await assert.rejects(
      () =>
        runSetup({
          cwd: dest,
          skills: [],
          technologies: [],
          interactive: true,
          isTty: false,
          loadCatalog: async () => catalog,
          sourceRoot,
          fetcher: {
            async fetchSkill() {
              throw new Error("no third-party");
            },
          },
          prompt: async () => {
            prompted += 1;
            return "";
          },
        }),
      (error: unknown) => {
        assert.equal(error instanceof Error, true);
        const message = error instanceof Error ? error.message : "";
        assert.match(message, /--skills/);
        assert.match(message, /--technologies/);
        return true;
      },
    );
    assert.equal(prompted, 0);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup with --skills and --technologies installs without prompting", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "always-on config");
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize");
  writeSkill(sourceRoot, "stack/css/css-conventions", "css-conventions", "own css");
  mkdirSync(path.join(sourceRoot, "agents", "rules"), { recursive: true });
  writeFileSync(path.join(sourceRoot, "agents", "rules", "clean-code.mdc"), "rule");
  mkdirSync(path.join(sourceRoot, "docs"), { recursive: true });
  writeFileSync(path.join(sourceRoot, "docs", "GLOSSARY.md"), "docs");
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  let prompted = 0;
  const fetcher: ThirdPartyFetcher = {
    async fetchSkill() {
      throw new Error("no third-party");
    },
  };
  try {
    await runSetup({
      cwd: dest,
      skills: ["conceptualize"],
      technologies: ["css"],
      interactive: false,
      isTty: false,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher,
      installerVersion: "0.1.0",
      sourceRevision: "abc123",
      prompt: async () => {
        prompted += 1;
        return "";
      },
    });
    assert.equal(prompted, 0);
    const lockfile = JSON.parse(readFileSync(path.join(dest, "crucible-lock.json"), "utf8")) as {
      installerVersion?: string;
      sourceRevision?: string;
    };
    assert.equal(lockfile.installerVersion, "0.1.0");
    assert.equal(lockfile.sourceRevision, "abc123");
    assert.equal(
      readFileSync(path.join(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), "utf8").includes(
        "own conceptualize",
      ),
      true,
    );
    assert.equal(
      readFileSync(path.join(dest, ".cursor/skills/stack/css/css-conventions/SKILL.md"), "utf8").includes("own css"),
      true,
    );
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup wizard uses phase prompts then installs the answers", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "always-on config");
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize");
  writeSkill(sourceRoot, "stack/css/css-conventions", "css-conventions", "own css");
  mkdirSync(path.join(sourceRoot, "agents", "rules"), { recursive: true });
  mkdirSync(path.join(sourceRoot, "docs"), { recursive: true });
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  const prompts: string[] = [];
  try {
    await runSetup({
      cwd: dest,
      skills: [],
      technologies: [],
      interactive: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: {
        async fetchSkill() {
          throw new Error("no third-party");
        },
      },
      prompt: async (message) => {
        prompts.push(message);
        if (message.startsWith("Concept")) {
          return "conceptualize";
        }
        if (message.startsWith("Stack")) {
          return "css";
        }
        return "";
      },
    });
    assert.equal(prompts.some((message) => message.startsWith("Concept")), true);
    assert.equal(prompts.some((message) => message.startsWith("Stack")), true);
    assert.equal(
      prompts.some((message) => message.includes("Press enter") || message.includes("no skills")),
      false,
    );
    assert.equal(
      readFileSync(path.join(dest, ".cursor/skills/concept/conceptualize/SKILL.md"), "utf8").includes(
        "own conceptualize",
      ),
      true,
    );
    assert.equal(
      readFileSync(path.join(dest, ".cursor/skills/stack/css/css-conventions/SKILL.md"), "utf8").includes("own css"),
      true,
    );
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});
