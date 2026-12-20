import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { generateCatalog } from "../catalog/generate-catalog.ts";
import type { ThirdPartyFetcher } from "../install/types.ts";
import { runSetup } from "./run-setup.ts";
import { SetupCancelled, type WizardUi } from "./wizard-ui.ts";

function writeSkill(root: string, relativeDir: string, name: string, body: string): void {
  const dir = path.join(root, "agents", "skills", relativeDir);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "SKILL.md"), `---\nname: ${name}\ndescription: ${body}\n---\n\n${body}\n`);
}

function unusedWizard(): WizardUi {
  return {
    async selectSkills() {
      throw new Error("wizard should not run");
    },
    async selectTechnologies() {
      throw new Error("wizard should not run");
    },
    async confirm() {
      throw new Error("wizard should not run");
    },
    async confirmStudio() {
      throw new Error("wizard should not run");
    },
  };
}

const unusedFetcher: ThirdPartyFetcher = {
  async fetchSkill() {
    throw new Error("no third-party");
  },
};

test("runSetup throws when interactive setup has no TTY", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "always-on config");
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  let called = 0;
  const wizard: WizardUi = {
    async selectSkills() {
      called += 1;
      return { cancelled: false, value: [] };
    },
    async selectTechnologies() {
      called += 1;
      return { cancelled: false, value: [] };
    },
    async confirm() {
      called += 1;
      return { cancelled: false, value: true };
    },
    async confirmStudio() {
      called += 1;
      return { cancelled: false, value: false };
    },
  };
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
          fetcher: unusedFetcher,
          wizard,
        }),
      (error: unknown) => {
        assert.equal(error instanceof Error, true);
        const message = error instanceof Error ? error.message : "";
        assert.match(message, /--skills/);
        assert.match(message, /--technologies/);
        return true;
      },
    );
    assert.equal(called, 0);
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
  try {
    await runSetup({
      cwd: dest,
      skills: ["conceptualize"],
      technologies: ["css"],
      interactive: false,
      isTty: false,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: unusedFetcher,
      installerVersion: "0.1.0",
      sourceRevision: "abc123",
      wizard: unusedWizard(),
    });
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

test("runSetup wizard uses phase menus then installs the answers", async () => {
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
  const skillPhases: string[] = [];
  let stackAsked = false;
  try {
    await runSetup({
      cwd: dest,
      skills: [],
      technologies: [],
      interactive: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: unusedFetcher,
      wizard: {
        async selectSkills(phaseId, options) {
          skillPhases.push(phaseId);
          assert.equal(
            options.some((skill) => skill.name === "setup-harness"),
            false,
          );
          if (phaseId === "concept") {
            return { cancelled: false, value: ["conceptualize"] };
          }
          return { cancelled: false, value: [] };
        },
        async selectTechnologies(options) {
          stackAsked = true;
          assert.equal(options.some((technology) => technology.id === "css"), true);
          return { cancelled: false, value: ["css"] };
        },
        async confirm() {
          return { cancelled: false, value: true };
        },
        async confirmStudio() {
          return { cancelled: false, value: false };
        },
      },
    });
    assert.equal(skillPhases.includes("concept"), true);
    assert.equal(skillPhases.includes("config"), false);
    assert.equal(stackAsked, true);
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
    assert.equal(
      existsSync(path.join(dest, ".cursor/skills/config/setup-harness/SKILL.md")),
      true,
    );
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup declined confirm writes nothing", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "always-on config");
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize");
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  try {
    await assert.rejects(
      () =>
        runSetup({
          cwd: dest,
          skills: [],
          technologies: [],
          interactive: true,
          loadCatalog: async () => catalog,
          sourceRoot,
          fetcher: unusedFetcher,
          wizard: {
            async selectSkills() {
              return { cancelled: false, value: ["conceptualize"] };
            },
            async selectTechnologies() {
              return { cancelled: false, value: [] };
            },
            async confirm() {
              return { cancelled: false, value: false };
            },
            async confirmStudio() {
              throw new Error("studio should not run after declined recap");
            },
          },
        }),
      (error: unknown) => error instanceof SetupCancelled && error.reason === "declined",
    );
    assert.equal(existsSync(path.join(dest, "crucible-lock.json")), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup cancelled menu writes nothing", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize");
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  try {
    await assert.rejects(
      () =>
        runSetup({
          cwd: dest,
          skills: [],
          technologies: [],
          interactive: true,
          loadCatalog: async () => catalog,
          sourceRoot,
          fetcher: unusedFetcher,
          wizard: {
            async selectSkills() {
              return { cancelled: true };
            },
            async selectTechnologies() {
              throw new Error("stack should not run after cancel");
            },
            async confirm() {
              throw new Error("confirm should not run after cancel");
            },
            async confirmStudio() {
              throw new Error("studio should not run after cancel");
            },
          },
        }),
      (error: unknown) => error instanceof SetupCancelled && error.reason === "cancel",
    );
    assert.equal(existsSync(path.join(dest, "crucible-lock.json")), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup skipConfirm does not ask to confirm", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "always-on config");
  mkdirSync(path.join(sourceRoot, "agents", "rules"), { recursive: true });
  mkdirSync(path.join(sourceRoot, "docs"), { recursive: true });
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  let confirmed = 0;
  let studioAsked = 0;
  try {
    await runSetup({
      cwd: dest,
      skills: [],
      technologies: [],
      interactive: true,
      skipConfirm: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: unusedFetcher,
      wizard: {
        async selectSkills() {
          return { cancelled: false, value: [] };
        },
        async selectTechnologies() {
          return { cancelled: false, value: [] };
        },
        async confirm() {
          confirmed += 1;
          return { cancelled: false, value: true };
        },
        async confirmStudio() {
          studioAsked += 1;
          return { cancelled: false, value: false };
        },
      },
    });
    assert.equal(confirmed, 0);
    assert.equal(studioAsked, 1);
    assert.equal(existsSync(path.join(dest, "crucible-lock.json")), true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

function writeStudio(root: string): void {
  const dir = path.join(root, ".crucible");
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "README.md"), "Harness Studio");
}

test("runSetup copies Studio when the wizard accepts it", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "always-on config");
  writeStudio(sourceRoot);
  mkdirSync(path.join(sourceRoot, "agents", "rules"), { recursive: true });
  mkdirSync(path.join(sourceRoot, "docs"), { recursive: true });
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  try {
    const result = await runSetup({
      cwd: dest,
      skills: [],
      technologies: [],
      interactive: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: unusedFetcher,
      wizard: {
        async selectSkills() {
          return { cancelled: false, value: [] };
        },
        async selectTechnologies() {
          return { cancelled: false, value: [] };
        },
        async confirm() {
          return { cancelled: false, value: true };
        },
        async confirmStudio() {
          return { cancelled: false, value: true };
        },
      },
    });
    assert.equal(readFileSync(path.join(dest, ".crucible/README.md"), "utf8"), "Harness Studio");
    assert.equal(result.studioInstalled, true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup cancelled Studio prompt writes nothing", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "always-on config");
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  try {
    await assert.rejects(
      () =>
        runSetup({
          cwd: dest,
          skills: [],
          technologies: [],
          interactive: true,
          loadCatalog: async () => catalog,
          sourceRoot,
          fetcher: unusedFetcher,
          wizard: {
            async selectSkills() {
              return { cancelled: false, value: [] };
            },
            async selectTechnologies() {
              return { cancelled: false, value: [] };
            },
            async confirm() {
              return { cancelled: false, value: true };
            },
            async confirmStudio() {
              return { cancelled: true };
            },
          },
        }),
      (error: unknown) => error instanceof SetupCancelled && error.reason === "cancel",
    );
    assert.equal(existsSync(path.join(dest, "crucible-lock.json")), false);
    assert.equal(existsSync(path.join(dest, ".crucible")), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup installStudio skips the Studio prompt and copies", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "always-on config");
  writeStudio(sourceRoot);
  mkdirSync(path.join(sourceRoot, "agents", "rules"), { recursive: true });
  mkdirSync(path.join(sourceRoot, "docs"), { recursive: true });
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  let studioAsked = 0;
  try {
    await runSetup({
      cwd: dest,
      skills: [],
      technologies: [],
      interactive: true,
      skipConfirm: true,
      installStudio: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: unusedFetcher,
      wizard: {
        async selectSkills() {
          return { cancelled: false, value: [] };
        },
        async selectTechnologies() {
          return { cancelled: false, value: [] };
        },
        async confirm() {
          throw new Error("confirm should not run");
        },
        async confirmStudio() {
          studioAsked += 1;
          return { cancelled: false, value: false };
        },
      },
    });
    assert.equal(studioAsked, 0);
    assert.equal(existsSync(path.join(dest, ".crucible/README.md")), true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup non-interactive copies Studio only when installStudio is true", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "always-on config");
  writeStudio(sourceRoot);
  mkdirSync(path.join(sourceRoot, "agents", "rules"), { recursive: true });
  mkdirSync(path.join(sourceRoot, "docs"), { recursive: true });
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  try {
    await runSetup({
      cwd: dest,
      skills: [],
      technologies: [],
      interactive: false,
      isTty: false,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: unusedFetcher,
      wizard: unusedWizard(),
    });
    assert.equal(existsSync(path.join(dest, ".crucible")), false);
    const withStudio = mkdtempSync(path.join(tmpdir(), "crucible-dest-studio-"));
    try {
      await runSetup({
        cwd: withStudio,
        skills: [],
        technologies: [],
        interactive: false,
        isTty: false,
        installStudio: true,
        loadCatalog: async () => catalog,
        sourceRoot,
        fetcher: unusedFetcher,
        wizard: unusedWizard(),
      });
      assert.equal(existsSync(path.join(withStudio, ".crucible/README.md")), true);
    } finally {
      rmSync(withStudio, { recursive: true, force: true });
    }
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});
