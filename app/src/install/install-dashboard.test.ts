import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { runCli } from "../cli/run-cli.ts";
import { DASHBOARD_DEST, installDashboard } from "./install-dashboard.ts";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function writeLockfile(target: string): void {
  writeFileSync(
    path.join(target, "crucible-lock.json"),
    `${JSON.stringify({ catalogVersion: "1", installed: [], failed: [] }, null, 2)}\n`,
  );
}

test("install without lockfile fails and copies nothing", () => {
  const target = mkdtempSync(path.join(tmpdir(), "crucible-dash-install-"));
  try {
    assert.throws(() => installDashboard({ target, packageRoot }), /crucible-lock.json/);
    assert.equal(existsSync(path.join(target, DASHBOARD_DEST)), false);
  } finally {
    rmSync(target, { recursive: true, force: true });
  }
});

test("install copies runtime, catalog, and UI", () => {
  const target = mkdtempSync(path.join(tmpdir(), "crucible-dash-install-"));
  try {
    writeLockfile(target);
    mkdirSync(path.join(target, ".cursor", "skills"), { recursive: true });
    writeFileSync(path.join(target, ".cursor", "skills", "keep.txt"), "keep");
    const dest = installDashboard({ target, packageRoot });
    assert.equal(existsSync(path.join(dest, "cli.js")), true);
    assert.equal(existsSync(path.join(dest, "ui", "index.html")), true);
    assert.equal(existsSync(path.join(dest, "catalog", "crucible-catalog.json")), true);
    assert.equal(readFileSync(path.join(target, ".cursor", "skills", "keep.txt"), "utf8"), "keep");
    assert.equal(existsSync(path.join(target, "crucible-lock.json")), true);
  } finally {
    rmSync(target, { recursive: true, force: true });
  }
});

test("reinstall overwrites the previous copy", () => {
  const target = mkdtempSync(path.join(tmpdir(), "crucible-dash-install-"));
  try {
    writeLockfile(target);
    const dest = installDashboard({ target, packageRoot });
    writeFileSync(path.join(dest, "stale.txt"), "old");
    installDashboard({ target, packageRoot });
    assert.equal(existsSync(path.join(dest, "stale.txt")), false);
    assert.equal(existsSync(path.join(dest, "cli.js")), true);
  } finally {
    rmSync(target, { recursive: true, force: true });
  }
});

test("runCli --help exits 0", async () => {
  let stdout = "";
  const code = await runCli({
    argv: ["--help"],
    packageRoot,
    stdout: {
      write(chunk: string) {
        stdout += chunk;
      },
    },
    stderr: { write() {} },
  });
  assert.equal(code, 0);
  assert.match(stdout, /Usage: crucible-dashboard/);
});

test("runCli install --target writes the dashboard folder", async () => {
  const target = mkdtempSync(path.join(tmpdir(), "crucible-dash-install-"));
  try {
    writeLockfile(target);
    let stdout = "";
    const code = await runCli({
      argv: ["--target", target],
      packageRoot,
      stdout: {
        write(chunk: string) {
          stdout += chunk;
        },
      },
      stderr: { write() {} },
    });
    assert.equal(code, 0);
    assert.match(stdout, /\.crucible\/dashboard/);
  } finally {
    rmSync(target, { recursive: true, force: true });
  }
});
