import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { generateCatalog } from "../catalog/generate-catalog.ts";
import type { ThirdPartyFetcher } from "../install/types.ts";
import { runSetup } from "./run-setup.ts";
import { SetupCancelled, type WizardUi } from "./wizard-ui.ts";

function writeSkill(root: string, relativeDir: string, name: string, body: string, dependencies = ""): void {
  const dir = path.join(root, "agents", "skills", relativeDir);
  mkdirSync(dir, { recursive: true });
  const category = relativeDir.split("/")[0] ?? "unknown";
  writeFileSync(
    path.join(dir, "SKILL.md"),
    `---\nname: ${name}\ndescription: ${body}\nmetadata:\n  dependencies: "${dependencies}"\n  category: ${category}\n---\n\n${body}\n`,
  );
}

function writeFile(root: string, relativePath: string, contents: string): void {
  const fullPath = path.join(root, relativePath);
  mkdirSync(path.dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, contents);
}

function writeHarnessExtras(sourceRoot: string): void {
  mkdirSync(path.join(sourceRoot, "agents", "rules"), { recursive: true });
  writeFile(sourceRoot, "agents/rules/project-context.mdc", "router-project");
  writeFile(sourceRoot, "agents/rules/style-context.mdc", "router-style");
  writeFile(sourceRoot, "agents/rules/clean-code.mdc", "rule-from-source");
  writeFile(sourceRoot, "agents/rules/clean-workflow.mdc", "rule-workflow");
  writeFile(sourceRoot, "docs/context/ecosystem/repository.md", "repo-doc");
  writeFile(sourceRoot, "docs/context/styling/theme.md", "theme-doc");
}

function unusedWizard(): WizardUi {
  return {
    async selectSkills() {
      throw new Error("wizard should not run");
    },
    async selectTechnologies() {
      throw new Error("wizard should not run");
    },
    async selectRules() {
      throw new Error("wizard should not run");
    },
    async selectDocs() {
      throw new Error("wizard should not run");
    },
    async confirm() {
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
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "config skill");
  writeHarnessExtras(sourceRoot);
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
    async selectRules() {
      called += 1;
      return { cancelled: false, value: [] };
    },
    async selectDocs() {
      called += 1;
      return { cancelled: false, value: [] };
    },
    async confirm() {
      called += 1;
      return { cancelled: false, value: true };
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
        assert.match(message, /--rules/);
        assert.match(message, /--docs/);
        return true;
      },
    );
    assert.equal(called, 0);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup --yes on a TTY errors before menus", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize");
  writeHarnessExtras(sourceRoot);
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  let called = 0;
  try {
    await assert.rejects(
      () =>
        runSetup({
          cwd: dest,
          skills: [],
          technologies: [],
          interactive: true,
          isTty: true,
          yes: true,
          loadCatalog: async () => catalog,
          sourceRoot,
          fetcher: unusedFetcher,
          wizard: {
            ...unusedWizard(),
            async selectSkills() {
              called += 1;
              return { cancelled: false, value: [] };
            },
          },
        }),
      /--yes is only valid without a TTY/,
    );
    assert.equal(called, 0);
    assert.equal(existsSync(path.join(dest, "crucible-lock.json")), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup with selection flags installs without prompting", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "config skill");
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize");
  writeSkill(sourceRoot, "stack/css/css-conventions", "css-conventions", "own css");
  writeHarnessExtras(sourceRoot);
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
      rules: ["clean-code"],
      docs: ["ecosystem/repository"],
      agentTarget: "cursor",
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
    assert.equal(existsSync(path.join(dest, ".cursor/skills/config/setup-harness/SKILL.md")), false);
    assert.equal(
      readFileSync(path.join(dest, ".cursor/skills/stack/css/css-conventions/SKILL.md"), "utf8").includes("own css"),
      true,
    );
    assert.equal(readFileSync(path.join(dest, ".cursor/rules/project-context.mdc"), "utf8"), "router-project");
    assert.equal(readFileSync(path.join(dest, ".cursor/rules/clean-code.mdc"), "utf8"), "rule-from-source");
    assert.equal(readFileSync(path.join(dest, "docs/context/ecosystem/repository.md"), "utf8"), "repo-doc");
    assert.equal(existsSync(path.join(dest, "docs/context/styling/theme.md")), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup wizard uses all phases, recap splits picked vs deps, and skips unselected config skills", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "config skill");
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize", "domain-modeling");
  writeSkill(sourceRoot, "design/domain-modeling", "domain-modeling", "own domain");
  writeSkill(sourceRoot, "stack/css/css-conventions", "css-conventions", "own css");
  writeHarnessExtras(sourceRoot);
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  const skillPhases: string[] = [];
  let stackAsked = false;
  let recapPulled: readonly string[] = [];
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
        async selectAgent() {
          return { cancelled: false, value: "cursor" };
        },
        async selectSkills(phaseId, options) {
          skillPhases.push(phaseId);
          if (phaseId === "config") {
            assert.equal(options.some((skill) => skill.name === "setup-harness"), true);
          }
          if (phaseId === "concept") {
            assert.deepEqual(options.find((skill) => skill.name === "conceptualize")?.dependencies, [
              "domain-modeling",
            ]);
            return { cancelled: false, value: ["conceptualize"] };
          }
          return { cancelled: false, value: [] };
        },
        async selectTechnologies(options) {
          stackAsked = true;
          assert.equal(options.some((technology) => technology.id === "css"), true);
          return { cancelled: false, value: ["css"] };
        },
        async selectRules(options) {
          assert.deepEqual(
            options.map((rule) => rule.name),
            ["clean-code", "clean-workflow"],
          );
          return { cancelled: false, value: ["clean-code"] };
        },
        async selectDocs(options) {
          assert.equal(options.some((doc) => doc.id === "ecosystem/repository"), true);
          assert.equal(options.some((doc) => doc.id.toLowerCase().includes("glossary")), false);
          return { cancelled: false, value: ["ecosystem/repository"] };
        },
        async confirm(recap) {
          recapPulled = recap.pulledSkills;
          assert.equal(recap.pickedSkills.includes("conceptualize"), true);
          assert.equal(recap.pulledSkills.includes("domain-modeling"), true);
          return { cancelled: false, value: true };
        },
      },
    });
    assert.equal(skillPhases.includes("concept"), true);
    assert.equal(skillPhases.includes("config"), true);
    assert.equal(stackAsked, true);
    assert.equal(recapPulled.includes("domain-modeling"), true);
    assert.equal(existsSync(path.join(dest, ".cursor/skills/config/setup-harness/SKILL.md")), false);
    assert.equal(existsSync(path.join(dest, ".cursor/skills/design/domain-modeling/SKILL.md")), true);
    assert.equal(existsSync(path.join(dest, ".cursor/rules/project-context.mdc")), true);
    assert.equal(existsSync(path.join(dest, ".cursor/rules/style-context.mdc")), true);
    assert.equal(existsSync(path.join(dest, ".cursor/rules/clean-code.mdc")), true);
    assert.equal(existsSync(path.join(dest, "docs/context/styling/theme.md")), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup with a lockfile preselects installed skills, rules, and docs", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize");
  writeSkill(sourceRoot, "stack/css/css-conventions", "css-conventions", "own css");
  writeHarnessExtras(sourceRoot);
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  writeFile(
    dest,
    "crucible-lock.json",
    `${JSON.stringify({
      catalogVersion: "1",
      installed: [
        {
          kind: "skill",
          name: "conceptualize",
          origin: "own",
          dest: ".cursor/skills/concept/conceptualize",
          pin: null,
          contentHash: "aa",
        },
        {
          kind: "rule",
          name: "clean-code",
          origin: "own",
          dest: ".cursor/rules/clean-code.mdc",
          pin: null,
          contentHash: "bb",
        },
        {
          kind: "doc",
          name: "ecosystem/repository",
          origin: "own",
          dest: "docs/context/ecosystem/repository.md",
          pin: null,
          contentHash: "cc",
        },
      ],
      failed: [],
    })}\n`,
  );
  const received: { skills?: readonly string[]; rules?: readonly string[]; docs?: readonly string[] } = {};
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
        async selectSkills(_phaseId, _options, initial = []) {
          if (initial.includes("conceptualize")) {
            received.skills = initial;
          }
          return { cancelled: false, value: [...initial] };
        },
        async selectTechnologies(_options, initial = []) {
          return { cancelled: false, value: [...initial] };
        },
        async selectRules(_options, initial = []) {
          received.rules = initial;
          return { cancelled: false, value: [...initial] };
        },
        async selectDocs(_options, initial = []) {
          received.docs = initial;
          return { cancelled: false, value: [...initial] };
        },
        async confirm() {
          return { cancelled: false, value: true };
        },
      },
    });
    assert.equal(received.skills?.includes("conceptualize"), true);
    assert.deepEqual(received.rules, ["clean-code"]);
    assert.deepEqual(received.docs, ["ecosystem/repository"]);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup declined confirm writes nothing", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize");
  writeHarnessExtras(sourceRoot);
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
            async selectAgent() {
              return { cancelled: false, value: "cursor" };
            },
            async selectSkills() {
              return { cancelled: false, value: ["conceptualize"] };
            },
            async selectTechnologies() {
              return { cancelled: false, value: [] };
            },
            async selectRules() {
              return { cancelled: false, value: [] };
            },
            async selectDocs() {
              return { cancelled: false, value: [] };
            },
            async confirm() {
              return { cancelled: false, value: false };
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
  writeHarnessExtras(sourceRoot);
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
            async selectAgent() {
              return { cancelled: true };
            },
            async selectSkills() {
              throw new Error("skills should not run after cancel");
            },
            async selectTechnologies() {
              throw new Error("stack should not run after cancel");
            },
            async selectRules() {
              throw new Error("rules should not run after cancel");
            },
            async selectDocs() {
              throw new Error("docs should not run after cancel");
            },
            async confirm() {
              throw new Error("confirm should not run after cancel");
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
  writeSkill(sourceRoot, "config/setup-harness", "setup-harness", "config skill");
  writeHarnessExtras(sourceRoot);
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  let confirmed = 0;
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
        async selectAgent() {
          return { cancelled: false, value: "cursor" };
        },
        async selectSkills() {
          return { cancelled: false, value: [] };
        },
        async selectTechnologies() {
          return { cancelled: false, value: [] };
        },
        async selectRules() {
          return { cancelled: false, value: [] };
        },
        async selectDocs() {
          return { cancelled: false, value: [] };
        },
        async confirm() {
          confirmed += 1;
          return { cancelled: false, value: true };
        },
      },
    });
    assert.equal(confirmed, 0);
    assert.equal(existsSync(path.join(dest, "crucible-lock.json")), true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup non-TTY without --agent throws", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize");
  writeHarnessExtras(sourceRoot);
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
          skills: ["conceptualize"],
          technologies: [],
          interactive: false,
          isTty: false,
          loadCatalog: async () => catalog,
          sourceRoot,
          fetcher: unusedFetcher,
          wizard: unusedWizard(),
        }),
      /--agent/,
    );
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup TTY --agent skips the agent selector", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize");
  writeHarnessExtras(sourceRoot);
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  let askedAgent = 0;
  try {
    await runSetup({
      cwd: dest,
      skills: [],
      technologies: [],
      agentTarget: "claude",
      interactive: true,
      skipConfirm: true,
      loadCatalog: async () => catalog,
      sourceRoot,
      fetcher: unusedFetcher,
      wizard: {
        async selectAgent() {
          askedAgent += 1;
          return { cancelled: false, value: "cursor" };
        },
        async selectSkills() {
          return { cancelled: false, value: [] };
        },
        async selectTechnologies() {
          return { cancelled: false, value: [] };
        },
        async selectRules() {
          return { cancelled: false, value: [] };
        },
        async selectDocs() {
          return { cancelled: false, value: [] };
        },
        async confirm() {
          return { cancelled: false, value: true };
        },
      },
    });
    assert.equal(askedAgent, 0);
    assert.equal(existsSync(path.join(dest, "CLAUDE.md")), true);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runSetup aborts when --agent disagrees with the lockfile", async () => {
  const sourceRoot = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-dest-"));
  writeSkill(sourceRoot, "concept/conceptualize", "conceptualize", "own conceptualize");
  writeHarnessExtras(sourceRoot);
  const catalog = generateCatalog({
    skillsRoot: path.join(sourceRoot, "agents", "skills"),
    inspiredPaths: [],
    thirdPartyStubs: [],
  });
  writeFile(
    dest,
    "crucible-lock.json",
    `${JSON.stringify({ catalogVersion: "1", agentTarget: "cursor", installed: [], failed: [] })}\n`,
  );
  try {
    await assert.rejects(
      () =>
        runSetup({
          cwd: dest,
          skills: ["conceptualize"],
          technologies: [],
          agentTarget: "claude",
          interactive: false,
          isTty: false,
          loadCatalog: async () => catalog,
          sourceRoot,
          fetcher: unusedFetcher,
          wizard: unusedWizard(),
        }),
      /does not match lockfile/,
    );
    assert.equal(existsSync(path.join(dest, ".claude")), false);
  } finally {
    rmSync(sourceRoot, { recursive: true, force: true });
    rmSync(dest, { recursive: true, force: true });
  }
});
