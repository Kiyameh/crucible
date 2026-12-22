import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { fetchHarness, readHarnessRef } from "./fetch-harness.ts";

type SpawnSyncFn = typeof spawnSync;

function cloneDestination(args: readonly string[]): string {
  return args[args.length - 1] ?? "";
}

test("fetchHarness sparse-checkouts packages/harness at the declared ref", () => {
  const commands: string[][] = [];
  const harnessPath = "packages/harness";
  const fetched = fetchHarness({
    remote: "https://example.com/crucible.git",
    ref: "main",
    path: harnessPath,
    spawnSync: ((command, args) => {
      assert.equal(command, "git");
      const argv = [...(args ?? [])];
      commands.push(argv);
      if (argv[0] === "clone") {
        const dest = cloneDestination(argv);
        mkdirSync(path.join(dest, harnessPath, "agents", "skills"), { recursive: true });
      }
      return { status: 0, stdout: "", stderr: "", error: undefined, pid: 0, signal: null, output: [] };
    }) as SpawnSyncFn,
  });
  assert.equal(fetched.sourceRoot.endsWith(harnessPath), true);
  assert.equal(fetched.cleanupRoot, path.dirname(path.dirname(fetched.sourceRoot)));
  assert.equal(commands[0]?.includes("--sparse"), true);
  assert.equal(commands[0]?.includes("--filter=blob:none"), true);
  assert.equal(commands[0]?.includes("--branch"), true);
  assert.equal(commands[0]?.includes("main"), true);
  assert.deepEqual(commands[1]?.slice(0, 4), ["-C", fetched.cleanupRoot, "sparse-checkout", "set"]);
  assert.equal(commands[1]?.at(-1), harnessPath);
  rmSync(fetched.cleanupRoot, { recursive: true, force: true });
});

test("fetchHarness throws when packages/harness/agents/skills is missing", () => {
  assert.throws(
    () =>
      fetchHarness({
        path: "packages/harness",
        spawnSync: ((command, args) => {
          assert.equal(command, "git");
          const argv = args ?? [];
          if (argv[0] === "clone") {
            const dest = cloneDestination(argv);
            mkdirSync(dest, { recursive: true });
          }
          return { status: 0, stdout: "", stderr: "", error: undefined, pid: 0, signal: null, output: [] };
        }) as SpawnSyncFn,
      }),
    /packages\/harness\/agents\/skills/,
  );
});

test("readHarnessRef reads remote, ref, and path from the Client package.json", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-ref-"));
  try {
    writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({
        harnessRef: {
          remote: "https://example.com/crucible.git",
          ref: "v1",
          path: "packages/harness",
        },
      }),
    );
    assert.deepEqual(readHarnessRef(dir), {
      remote: "https://example.com/crucible.git",
      ref: "v1",
      path: "packages/harness",
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
