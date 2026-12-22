import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { listRelativeFiles } from "../install/content-hash.ts";
import { writeLockfile } from "../install/lockfile.ts";
import { openProposePullRequest } from "./open-pull-request.ts";

type SpawnSyncFn = typeof spawnSync;

const PR_URL = "https://github.com/Kiyameh/crucible/pull/42";
const REMOTE = "https://github.com/Kiyameh/crucible.git";

function ok(stdout = ""): ReturnType<SpawnSyncFn> {
  return { status: 0, stdout, stderr: "", error: undefined, pid: 0, signal: null, output: [] };
}

function failed(stderr: string, status = 1): ReturnType<SpawnSyncFn> {
  return { status, stdout: "", stderr, error: undefined, pid: 0, signal: null, output: [] };
}

function enoent(command: string): ReturnType<SpawnSyncFn> {
  return {
    status: null,
    stdout: "",
    stderr: "",
    error: Object.assign(new Error(`spawn ${command} ENOENT`), { code: "ENOENT" }),
    pid: 0,
    signal: null,
    output: [],
  };
}

function writeFile(root: string, relativePath: string, contents: string): string {
  const fullPath = path.join(root, relativePath);
  mkdirSync(path.dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, contents);
  return fullPath;
}

function cloneDest(args: readonly string[]): string {
  return args[args.length - 1] ?? "";
}

function dashC(args: readonly string[]): string | undefined {
  const index = args.indexOf("-C");
  return index >= 0 ? args[index + 1] : undefined;
}

test("openProposePullRequest copies mapped files and invokes gh pr create once against main", async () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "crucible-propose-pr-"));
  const calls: Array<{ command: string; args: string[] }> = [];
  let cloned: string | undefined;
  let copied: string[] | undefined;
  try {
    writeFile(cwd, ".cursor/skills/concept/conceptualize/SKILL.md", "skill-body");
    const skillAbs = path.join(cwd, ".cursor/skills/concept/conceptualize");
    const ruleAbs = writeFile(cwd, ".cursor/rules/clean-code.mdc", "rule-body");
    const lockfileBefore = {
      catalogVersion: "1",
      installed: [],
      failed: [],
    };
    writeLockfile(cwd, lockfileBefore);
    const result = await openProposePullRequest({
      remote: REMOTE,
      title: "Propose conceptualize, clean-code",
      body: "Harness snapshot",
      files: [
        { sourceAbs: skillAbs.replace(/SKILL\.md$/, "").replace(/\/$/, ""), harnessPath: "packages/harness/agents/skills/concept/conceptualize" },
        { sourceAbs: ruleAbs, harnessPath: "packages/harness/agents/rules/clean-code.mdc" },
      ],
      spawnSync: ((command, args) => {
        const argv = [...(args ?? [])];
        calls.push({ command: String(command), args: argv });
        if (command === "git" && argv[0] === "clone") {
          cloned = cloneDest(argv);
        }
        if (command === "git" && argv.includes("commit")) {
          const dir = dashC(argv);
          copied = dir ? listRelativeFiles(dir).map((relative) => relative.split(path.sep).join("/")) : [];
        }
        if (command === "gh" && argv.includes("pr") && argv.includes("create")) {
          return ok(`${PR_URL}\n`);
        }
        return ok();
      }) as SpawnSyncFn,
    });
    const prCreates = calls.filter(
      (call) => call.command === "gh" && call.args.includes("pr") && call.args.includes("create"),
    );
    assert.equal(prCreates.length, 1);
    assert.equal(prCreates[0]?.args.includes("--base"), true);
    assert.equal(prCreates[0]?.args.includes("main"), true);
    assert.equal(prCreates[0]?.args.includes("--token"), false);
    assert.equal(copied?.includes("packages/harness/agents/skills/concept/conceptualize/SKILL.md"), true);
    assert.equal(copied?.includes("packages/harness/agents/rules/clean-code.mdc"), true);
    assert.ok(cloned);
    assert.equal(result.url, PR_URL);
    assert.equal(existsSync(cloned), false);
    assert.equal(readFileSync(path.join(cwd, "crucible-lock.json"), "utf8"), `${JSON.stringify(lockfileBefore, null, 2)}\n`);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("openProposePullRequest errors when gh is missing before a PR exists", async () => {
  const calls: Array<{ command: string; args: string[] }> = [];
  await assert.rejects(
    () =>
      openProposePullRequest({
        remote: REMOTE,
        title: "Propose conceptualize",
        body: "Harness snapshot",
        files: [],
        spawnSync: ((command, args) => {
          const argv = [...(args ?? [])];
          calls.push({ command: String(command), args: argv });
          if (command === "gh") {
            return enoent("gh");
          }
          return ok();
        }) as SpawnSyncFn,
      }),
    /gh is not installed or not on PATH/,
  );
  assert.equal(
    calls.some((call) => call.command === "gh" && call.args.includes("pr") && call.args.includes("create")),
    false,
  );
  assert.equal(
    calls.some((call) => call.command === "git" && call.args[0] === "clone"),
    false,
  );
});

test("openProposePullRequest errors on unauthenticated gh without writing the consumer tree", async () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "crucible-propose-auth-"));
  try {
    writeFile(cwd, "crucible-lock.json", `${JSON.stringify({ catalogVersion: "1", installed: [], failed: [] }, null, 2)}\n`);
    const before = readFileSync(path.join(cwd, "crucible-lock.json"), "utf8");
    await assert.rejects(
      () =>
        openProposePullRequest({
          remote: REMOTE,
          title: "Propose conceptualize",
          body: "Harness snapshot",
          files: [{ sourceAbs: cwd, harnessPath: "packages/harness/agents/skills/concept/conceptualize" }],
          spawnSync: ((command, args) => {
            const argv = [...(args ?? [])];
            if (command === "gh" && argv.includes("auth")) {
              return failed("You are not logged into any GitHub hosts.");
            }
            if (command === "gh") {
              return ok("gh version 2.0.0");
            }
            return ok();
          }) as SpawnSyncFn,
        }),
      /auth/i,
    );
    assert.equal(readFileSync(path.join(cwd, "crucible-lock.json"), "utf8"), before);
    assert.equal(existsSync(path.join(cwd, "packages")), false);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("openProposePullRequest removes the temp clone after a failed pr create", async () => {
  let cloned: string | undefined;
  await assert.rejects(
    () =>
      openProposePullRequest({
        remote: REMOTE,
        title: "Propose conceptualize",
        body: "Harness snapshot",
        files: [],
        spawnSync: ((command, args) => {
          const argv = [...(args ?? [])];
          if (command === "git" && argv[0] === "clone") {
            cloned = cloneDest(argv);
            return ok();
          }
          if (command === "gh" && argv.includes("pr") && argv.includes("create")) {
            return failed("GraphQL error");
          }
          return ok();
        }) as SpawnSyncFn,
      }),
    /GraphQL error|pr create/i,
  );
  assert.ok(cloned);
  assert.equal(cloned !== undefined && existsSync(cloned), false);
});
