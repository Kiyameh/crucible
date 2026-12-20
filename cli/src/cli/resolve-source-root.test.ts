import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { resolveSourceRoot } from "./resolve-source-root.ts";

test("resolveSourceRoot prefers --source over a local skills tree", () => {
  const workspace = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  try {
    const packageRoot = path.join(workspace, "cli");
    mkdirSync(path.join(packageRoot, ".cursor", "skills"), { recursive: true });
    const explicit = path.join(workspace, "explicit");
    mkdirSync(explicit);
    const resolved = resolveSourceRoot(explicit, packageRoot, {});
    assert.equal(resolved, explicit);
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
});

test("resolveSourceRoot uses the repo root when skills live next to the cli package", () => {
  const workspace = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  try {
    const packageRoot = path.join(workspace, "cli");
    mkdirSync(packageRoot, { recursive: true });
    mkdirSync(path.join(workspace, ".cursor", "skills"), { recursive: true });
    const resolved = resolveSourceRoot(undefined, packageRoot, {});
    assert.equal(resolved, workspace);
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
});
