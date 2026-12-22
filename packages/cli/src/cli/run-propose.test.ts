import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { contentHashForPath } from "../install/content-hash.ts";
import { writeLockfile } from "../install/lockfile.ts";
import type { OpenProposePullRequestInput } from "../propose/open-pull-request.ts";
import type { InstalledItem } from "../install/types.ts";
import { runPropose } from "./run-propose.ts";
import { type ProposeWizardItem, type WizardUi } from "./wizard-ui.ts";

const REMOTE = "https://github.com/Kiyameh/crucible.git";
const PR_URL = "https://github.com/Kiyameh/crucible/pull/7";

function writeFile(root: string, relativePath: string, contents: string): void {
  const fullPath = path.join(root, relativePath);
  mkdirSync(path.dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, contents);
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

function proposeWizard(
  pick: (items: readonly ProposeWizardItem[]) => string[],
  accepted = true,
): WizardUi {
  return {
    ...unusedWizard(),
    async selectPropose(items, initial = []) {
      assert.equal(Array.isArray(initial), true);
      return { cancelled: false, value: pick(items) };
    },
    async confirmPropose() {
      return { cancelled: false, value: accepted };
    },
  };
}

async function seedOwn(cwd: string): Promise<void> {
  writeFile(cwd, ".cursor/skills/concept/conceptualize/SKILL.md", "edited-skill");
  writeFile(cwd, ".cursor/rules/clean-code.mdc", "rule-body");
  writeFile(cwd, ".cursor/skills/stack/firebase/firebase-basics/SKILL.md", "third-party");
  writeFile(cwd, "docs/context/ecosystem/repository.md", "doc-body");
  const ruleHash = contentHashForPath(path.join(cwd, ".cursor/rules/clean-code.mdc"));
  const installed: InstalledItem[] = [
    {
      kind: "skill",
      name: "conceptualize",
      origin: "own",
      dest: ".cursor/skills/concept/conceptualize",
      pin: "abc",
      contentHash: "stale-hash",
    },
    {
      kind: "rule",
      name: "clean-code",
      origin: "own",
      dest: ".cursor/rules/clean-code.mdc",
      pin: "abc",
      contentHash: ruleHash,
    },
    {
      kind: "skill",
      name: "firebase-basics",
      origin: "third_party",
      dest: ".cursor/skills/stack/firebase/firebase-basics",
      pin: "deadbeef",
      contentHash: "aa",
    },
    {
      kind: "doc",
      name: "ecosystem/repository",
      origin: "own",
      dest: "docs/context/ecosystem/repository.md",
      pin: "abc",
      contentHash: "aa",
    },
  ];
  writeLockfile(cwd, { catalogVersion: "1", installed, failed: [] });
}

test("runPropose TTY with one modified skill confirmed calls the runner once", async () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "crucible-propose-tty-"));
  const opens: OpenProposePullRequestInput[] = [];
  try {
    await seedOwn(cwd);
    let listed: readonly ProposeWizardItem[] | undefined;
    const result = await runPropose({
      cwd,
      skills: [],
      interactive: true,
      isTty: true,
      wizard: proposeWizard((items) => {
        listed = items;
        const skill = items.find((item) => item.name === "conceptualize");
        assert.ok(skill);
        assert.equal(skill.modified, true);
        return [skill.dest];
      }),
      remote: REMOTE,
      openPullRequest: async (input) => {
        opens.push(input);
        return { url: PR_URL };
      },
    });
    assert.equal(listed?.some((item) => item.name === "firebase-basics"), false);
    assert.equal(listed?.some((item) => item.name === "ecosystem/repository"), false);
    assert.equal(listed?.some((item) => item.name === "clean-code" && item.modified === false), true);
    assert.equal(opens.length, 1);
    assert.equal(opens[0]?.files.length, 1);
    assert.equal(opens[0]?.files[0]?.harnessPath, "packages/harness/agents/skills/concept/conceptualize");
    assert.match(opens[0]?.title ?? "", /conceptualize/);
    assert.equal(result.url, PR_URL);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("runPropose TTY cancel does not open a pull request", async () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "crucible-propose-cancel-"));
  let opened = false;
  try {
    await seedOwn(cwd);
    await assert.rejects(
      () =>
        runPropose({
          cwd,
          skills: [],
          interactive: true,
          isTty: true,
          wizard: {
            ...unusedWizard(),
            async selectPropose() {
              return { cancelled: true };
            },
          },
          remote: REMOTE,
          openPullRequest: async () => {
            opened = true;
            return { url: PR_URL };
          },
        }),
      (error: unknown) => {
        assert.equal(error instanceof Error && error.name === "SetupCancelled", true);
        return true;
      },
    );
    assert.equal(opened, false);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("runPropose non-TTY --skills conceptualize --yes calls the runner", async () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "crucible-propose-yes-"));
  const opens: OpenProposePullRequestInput[] = [];
  try {
    await seedOwn(cwd);
    await runPropose({
      cwd,
      skills: ["conceptualize"],
      interactive: false,
      isTty: false,
      yes: true,
      wizard: unusedWizard(),
      remote: REMOTE,
      openPullRequest: async (input) => {
        opens.push(input);
        return { url: PR_URL };
      },
    });
    assert.equal(opens.length, 1);
    assert.equal(opens[0]?.files[0]?.harnessPath, "packages/harness/agents/skills/concept/conceptualize");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("runPropose non-TTY without --yes does not call the runner", async () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "crucible-propose-noyes-"));
  let opened = false;
  try {
    await seedOwn(cwd);
    await assert.rejects(
      () =>
        runPropose({
          cwd,
          skills: ["conceptualize"],
          interactive: false,
          isTty: false,
          wizard: unusedWizard(),
          remote: REMOTE,
          openPullRequest: async () => {
            opened = true;
            return { url: PR_URL };
          },
        }),
      /--yes/,
    );
    assert.equal(opened, false);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("runPropose --yes on a TTY errors before gh", async () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "crucible-propose-tty-yes-"));
  let opened = false;
  try {
    await seedOwn(cwd);
    await assert.rejects(
      () =>
        runPropose({
          cwd,
          skills: [],
          interactive: true,
          isTty: true,
          yes: true,
          wizard: unusedWizard(),
          remote: REMOTE,
          openPullRequest: async () => {
            opened = true;
            return { url: PR_URL };
          },
        }),
      /--yes is only valid without a TTY/,
    );
    assert.equal(opened, false);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("runPropose with no own or inspired items errors before gh", async () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "crucible-propose-empty-"));
  let opened = false;
  try {
    writeFile(cwd, "docs/context/ecosystem/repository.md", "doc-body");
    writeLockfile(cwd, {
      catalogVersion: "1",
      installed: [
        {
          kind: "doc",
          name: "ecosystem/repository",
          origin: "own",
          dest: "docs/context/ecosystem/repository.md",
          pin: null,
          contentHash: "aa",
        },
        {
          kind: "skill",
          name: "firebase-basics",
          origin: "third_party",
          dest: ".cursor/skills/stack/firebase/firebase-basics",
          pin: "deadbeef",
          contentHash: "aa",
        },
      ],
      failed: [],
    });
    await assert.rejects(
      () =>
        runPropose({
          cwd,
          skills: ["conceptualize"],
          interactive: false,
          isTty: false,
          yes: true,
          wizard: unusedWizard(),
          remote: REMOTE,
          openPullRequest: async () => {
            opened = true;
            return { url: PR_URL };
          },
        }),
      /own or inspired/,
    );
    assert.equal(opened, false);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("runPropose warns and skips unknown names", async () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "crucible-propose-unknown-"));
  const warnings: string[] = [];
  const opens: OpenProposePullRequestInput[] = [];
  try {
    await seedOwn(cwd);
    await runPropose({
      cwd,
      skills: ["conceptualize", "nope"],
      rules: ["missing-rule"],
      interactive: false,
      isTty: false,
      yes: true,
      wizard: unusedWizard(),
      warn: (message) => warnings.push(message),
      remote: REMOTE,
      openPullRequest: async (input) => {
        opens.push(input);
        return { url: PR_URL };
      },
    });
    assert.equal(warnings.some((message) => message.includes("Unknown skill: nope")), true);
    assert.equal(warnings.some((message) => message.includes("Unknown rule: missing-rule")), true);
    assert.equal(opens.length, 1);
    assert.equal(opens[0]?.files.length, 1);
    assert.match(opens[0]?.title ?? "", /conceptualize/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
