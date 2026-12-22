import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { resolveSourceRoot } from "./resolve-source-root.ts";

test("resolveSourceRoot prefers --source over a sibling harness", () => {
  const workspace = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  try {
    const packageRoot = path.join(workspace, "client");
    mkdirSync(path.join(workspace, "harness", "agents", "skills"), { recursive: true });
    const explicit = path.join(workspace, "explicit");
    mkdirSync(explicit);
    const resolved = resolveSourceRoot(explicit, packageRoot, {});
    assert.equal(resolved, explicit);
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
});

test("resolveSourceRoot uses the sibling harness next to the client package", () => {
  const workspace = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  try {
    const packageRoot = path.join(workspace, "client");
    mkdirSync(packageRoot, { recursive: true });
    mkdirSync(path.join(workspace, "harness", "agents", "skills"), { recursive: true });
    const resolved = resolveSourceRoot(undefined, packageRoot, {});
    assert.equal(resolved, path.join(workspace, "harness"));
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
});

test("resolveSourceRoot returns undefined when no local harness exists", () => {
  const workspace = mkdtempSync(path.join(tmpdir(), "crucible-source-"));
  try {
    const packageRoot = path.join(workspace, "client");
    mkdirSync(packageRoot, { recursive: true });
    const resolved = resolveSourceRoot(undefined, packageRoot, {});
    assert.equal(resolved, undefined);
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
});
