import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { fetchHarness, readHarnessRef } from "./fetch-harness.ts";

type SpawnSyncFn = typeof spawnSync;

const PIN_SHA = "65a81c6eccace0ce495295ada9f150eaf150d147";

function cloneDestination(args: readonly string[]): string {
  return args[args.length - 1] ?? "";
}

function successfulSpawn(harnessPath: string, onCommand?: (argv: string[]) => void): SpawnSyncFn {
  return ((command, args) => {
    assert.equal(command, "git");
    const argv = [...(args ?? [])];
    onCommand?.(argv);
    if (argv[0] === "clone") {
      const dest = cloneDestination(argv);
      mkdirSync(path.join(dest, harnessPath, "agents", "skills"), { recursive: true });
    }
    return { status: 0, stdout: "", stderr: "", error: undefined, pid: 0, signal: null, output: [] };
  }) as SpawnSyncFn;
}

test("fetchHarness checkouts the SHA pin instead of cloning --branch", () => {
  const commands: string[][] = [];
  const harnessPath = "packages/harness";
  const fetched = fetchHarness({
    remote: "https://example.com/crucible.git",
    ref: PIN_SHA,
    path: harnessPath,
    spawnSync: successfulSpawn(harnessPath, (argv) => commands.push(argv)),
  });
  assert.equal(fetched.sourceRoot.endsWith(harnessPath), true);
  assert.equal(fetched.cleanupRoot, path.dirname(path.dirname(fetched.sourceRoot)));
  const clone = commands.find((argv) => argv[0] === "clone");
  assert.ok(clone);
  assert.equal(clone.includes("--sparse"), true);
  assert.equal(clone.includes("--filter=blob:none"), true);
  assert.equal(clone.includes("--branch"), false);
  assert.equal(clone.includes(PIN_SHA), false);
  const fetch = commands.find((argv) => argv.includes("fetch"));
  assert.ok(fetch);
  assert.equal(fetch.includes(PIN_SHA), true);
  const checkout = commands.find((argv) => argv.includes("checkout"));
  assert.ok(checkout);
  assert.equal(checkout.includes(PIN_SHA), true);
  const sparse = commands.find((argv) => argv.includes("sparse-checkout"));
  assert.deepEqual(sparse?.slice(0, 4), ["-C", fetched.cleanupRoot, "sparse-checkout", "set"]);
  assert.equal(sparse?.at(-1), harnessPath);
  rmSync(fetched.cleanupRoot, { recursive: true, force: true });
});

test("fetchHarness throws when packages/harness/agents/skills is missing", () => {
  assert.throws(
    () =>
      fetchHarness({
        ref: PIN_SHA,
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

test("readHarnessRef reads remote, SHA ref, and path from the CLI package.json", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-ref-"));
  try {
    writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({
        harnessRef: {
          remote: "https://example.com/crucible.git",
          ref: PIN_SHA,
          path: "packages/harness",
        },
      }),
    );
    assert.deepEqual(readHarnessRef(dir), {
      remote: "https://example.com/crucible.git",
      ref: PIN_SHA,
      path: "packages/harness",
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("readHarnessRef rejects an empty ref", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-ref-"));
  try {
    writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({
        harnessRef: {
          remote: "https://example.com/crucible.git",
          ref: "   ",
          path: "packages/harness",
        },
      }),
    );
    assert.throws(() => readHarnessRef(dir), /non-empty git SHA/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
