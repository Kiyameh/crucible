import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { installWhiteRoom } from "./install-white-room.ts";
import { runCli } from "./run-cli.ts";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("installWhiteRoom copies the dashboard tree including serve.mjs", () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    installWhiteRoom({ packageRoot, target: dest });
    assert.equal(existsSync(path.join(dest, ".crucible", "serve.mjs")), true);
    assert.equal(existsSync(path.join(dest, "crucible-lock.json")), false);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installWhiteRoom replaces an existing .crucible folder", () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    mkdirSync(path.join(dest, ".crucible"), { recursive: true });
    writeFileSync(path.join(dest, ".crucible", "stale.txt"), "leftover");
    installWhiteRoom({ packageRoot, target: dest });
    assert.equal(existsSync(path.join(dest, ".crucible", "stale.txt")), false);
    assert.equal(existsSync(path.join(dest, ".crucible", "serve.mjs")), true);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("installWhiteRoom succeeds when the target has no harness files", () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    installWhiteRoom({ packageRoot, target: dest });
    assert.equal(existsSync(path.join(dest, ".cursor")), false);
    assert.equal(existsSync(path.join(dest, ".crucible", "serve.mjs")), true);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test("runCli --help mentions --target and copy into .crucible/", () => {
  let stdout = "";
  runCli({
    argv: ["--help"],
    packageRoot,
    stdout: {
      write(chunk: string) {
        stdout += chunk;
      },
    },
  });
  assert.match(stdout, /--target/);
  assert.match(stdout, /\.crucible/);
  assert.match(stdout, /does not start the server/);
});

test("runCli copies into --target without writing a lockfile", () => {
  const dest = mkdtempSync(path.join(tmpdir(), "crucible-wr-"));
  try {
    runCli({
      argv: ["--target", dest],
      packageRoot,
      stdout: { write() {} },
    });
    assert.equal(readFileSync(path.join(dest, ".crucible", "serve.mjs"), "utf8").length > 0, true);
    assert.equal(existsSync(path.join(dest, "crucible-lock.json")), false);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});
