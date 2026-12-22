import assert from "node:assert/strict";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { createGitFetcher } from "./git-fetcher.ts";

type SpawnSyncFn = typeof spawnSync;

function cloneDestination(args: readonly string[]): string {
  return args[args.length - 1] ?? "";
}

function successfulCloneSpawn(onClone?: (args: readonly string[]) => void): SpawnSyncFn {
  return ((command, args) => {
    assert.equal(command, "git");
    const argv = args ?? [];
    if (argv[0] === "clone") {
      onClone?.(argv);
      const dest = cloneDestination(argv);
      mkdirSync(path.join(dest, "skills/alpha"), { recursive: true });
      writeFileSync(path.join(dest, "skills/alpha/SKILL.md"), "alpha-skill");
      mkdirSync(path.join(dest, "skills/beta"), { recursive: true });
      writeFileSync(path.join(dest, "skills/beta/SKILL.md"), "beta-skill");
      writeFileSync(path.join(dest, "skills/alpha/icon.bin"), Buffer.from([0, 255, 128]));
      return { status: 0, stdout: "", stderr: "", error: undefined, pid: 0, signal: null, output: [] };
    }
    return { status: 0, stdout: "", stderr: "", error: undefined, pid: 0, signal: null, output: [] };
  }) as SpawnSyncFn;
}

test("createGitFetcher clones a remote pin once and reuses it for later skills", async () => {
  const cloneArgs: string[][] = [];
  const fetcher = createGitFetcher({
    spawnSync: successfulCloneSpawn((args) => {
      cloneArgs.push([...args]);
    }),
  });
  const first = await fetcher.fetchSkill({
    name: "alpha",
    remote: "https://example.com/skills.git",
    pin: "abc123",
    remotePath: "skills/alpha",
  });
  const second = await fetcher.fetchSkill({
    name: "beta",
    remote: "https://example.com/skills.git",
    pin: "abc123",
    remotePath: "skills/beta",
  });
  assert.equal(cloneArgs.length, 1);
  assert.equal(first.files["SKILL.md"]?.toString(), "alpha-skill");
  assert.equal(second.files["SKILL.md"]?.toString(), "beta-skill");
});

test("createGitFetcher empties dest before fallback clone after shallow clone fails", async () => {
  let fallbackContents: string[] | undefined;
  const fetcher = createGitFetcher({
    spawnSync: ((command, args) => {
      assert.equal(command, "git");
      const argv = args ?? [];
      if (argv[0] === "clone" && argv.includes("--depth")) {
        const dest = cloneDestination(argv);
        writeFileSync(path.join(dest, "leftover"), "dirty");
        return { status: 1, stdout: "", stderr: "shallow failed", error: undefined, pid: 0, signal: null, output: [] };
      }
      if (argv[0] === "clone") {
        const dest = cloneDestination(argv);
        fallbackContents = readdirSync(dest);
        mkdirSync(path.join(dest, "skills/alpha"), { recursive: true });
        writeFileSync(path.join(dest, "skills/alpha/SKILL.md"), "recovered");
        return { status: 0, stdout: "", stderr: "", error: undefined, pid: 0, signal: null, output: [] };
      }
      return { status: 0, stdout: "", stderr: "", error: undefined, pid: 0, signal: null, output: [] };
    }) as SpawnSyncFn,
  });
  const tree = await fetcher.fetchSkill({
    name: "alpha",
    remote: "https://example.com/skills.git",
    pin: "abc123",
    remotePath: "skills/alpha",
  });
  assert.deepEqual(fallbackContents, []);
  assert.equal(tree.files["SKILL.md"]?.toString(), "recovered");
});

test("createGitFetcher passes a finite timeout to git", async () => {
  let seenTimeout: number | undefined;
  const fetcher = createGitFetcher({
    spawnSync: ((command, args, options) => {
      assert.equal(command, "git");
      seenTimeout = options && "timeout" in options ? options.timeout : undefined;
      return successfulCloneSpawn()(command, args, options);
    }) as SpawnSyncFn,
  });
  await fetcher.fetchSkill({
    name: "alpha",
    remote: "https://example.com/skills.git",
    pin: "abc123",
    remotePath: "skills/alpha",
  });
  assert.equal(seenTimeout, 120_000);
});

test("createGitFetcher throws a clear error when git is missing", async () => {
  const fetcher = createGitFetcher({
    spawnSync: (() => ({
      status: null,
      stdout: "",
      stderr: "",
      error: Object.assign(new Error("spawn git ENOENT"), { code: "ENOENT" }),
      pid: 0,
      signal: null,
      output: [],
    })) as SpawnSyncFn,
  });
  await assert.rejects(
    () =>
      fetcher.fetchSkill({
        name: "alpha",
        remote: "https://example.com/skills.git",
        pin: "abc123",
        remotePath: "skills/alpha",
      }),
    /git is not installed or not on PATH/,
  );
});

test("createGitFetcher returns binary file contents without corruption", async () => {
  const fetcher = createGitFetcher({ spawnSync: successfulCloneSpawn() });
  const tree = await fetcher.fetchSkill({
    name: "alpha",
    remote: "https://example.com/skills.git",
    pin: "abc123",
    remotePath: "skills/alpha",
  });
  const icon = tree.files["icon.bin"];
  assert.ok(Buffer.isBuffer(icon));
  assert.deepEqual(icon, Buffer.from([0, 255, 128]));
});

test("createGitFetcher rejects a remotePath that escapes the clone", async () => {
  const fetcher = createGitFetcher({ spawnSync: successfulCloneSpawn() });
  await assert.rejects(
    () =>
      fetcher.fetchSkill({
        name: "alpha",
        remote: "https://example.com/skills.git",
        pin: "abc123",
        remotePath: "../outside",
      }),
    /escape/i,
  );
});
