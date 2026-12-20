import assert from "node:assert/strict";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { fetchTemplate, TEMPLATE_DIR } from "./fetch-template.ts";

type SpawnSyncFn = typeof spawnSync;

function cloneDestination(args: readonly string[]): string {
  return args[args.length - 1] ?? "";
}

test("fetchTemplate sparse-checkouts template/ and returns that directory", () => {
  const commands: string[][] = [];
  const fetched = fetchTemplate({
    remote: "https://example.com/crucible.git",
    spawnSync: ((command, args) => {
      assert.equal(command, "git");
      const argv = [...(args ?? [])];
      commands.push(argv);
      if (argv[0] === "clone") {
        const dest = cloneDestination(argv);
        mkdirSync(path.join(dest, TEMPLATE_DIR, "agents", "skills"), { recursive: true });
      }
      return { status: 0, stdout: "", stderr: "", error: undefined, pid: 0, signal: null, output: [] };
    }) as SpawnSyncFn,
  });
  assert.equal(path.basename(fetched.sourceRoot), TEMPLATE_DIR);
  assert.equal(fetched.cleanupRoot, path.dirname(fetched.sourceRoot));
  assert.equal(commands[0]?.includes("--sparse"), true);
  assert.equal(commands[0]?.includes("--filter=blob:none"), true);
  assert.deepEqual(commands[1]?.slice(0, 4), ["-C", fetched.cleanupRoot, "sparse-checkout", "set"]);
  assert.equal(commands[1]?.at(-1), TEMPLATE_DIR);
  rmSync(fetched.cleanupRoot, { recursive: true, force: true });
});

test("fetchTemplate throws when template/agents/skills is missing", () => {
  assert.throws(
    () =>
      fetchTemplate({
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
    /template\/agents\/skills/,
  );
});
