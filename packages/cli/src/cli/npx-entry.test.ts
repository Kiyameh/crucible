import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

test("repo root package.json is a private workspace without a product bin", () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
  const manifest = JSON.parse(readFileSync(path.join(repoRoot, "package.json"), "utf8")) as {
    private?: boolean;
    bin?: Record<string, string>;
    workspaces?: string[];
    files?: string[];
  };
  assert.equal(manifest.private, true);
  assert.equal(manifest.bin, undefined);
  assert.deepEqual(manifest.workspaces, [
    "packages/cli",
    "packages/harness",
    "packages/white-room",
    "packages/web",
  ]);
  assert.equal(manifest.workspaces.includes("packages/client"), false);
  assert.equal(manifest.files, undefined);
});

test("CLI package.json publishes as @kiyameh/crucible-cli with bin crucible-cli", () => {
  const cliRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const manifest = JSON.parse(readFileSync(path.join(cliRoot, "package.json"), "utf8")) as {
    name?: string;
    private?: boolean;
    files?: string[];
    bin?: Record<string, string>;
    publishConfig?: { access?: string };
    harnessRef?: { remote: string; ref: string; path: string };
  };
  assert.equal(manifest.name, "@kiyameh/crucible-cli");
  assert.notEqual(manifest.name, "@kiyameh/crucible");
  assert.equal(manifest.private, undefined);
  assert.equal(manifest.bin?.["crucible-cli"], "./dist/cli.js");
  assert.equal(manifest.bin?.crucible, undefined);
  assert.equal(manifest.publishConfig?.access, "public");
  assert.deepEqual(manifest.files, ["dist", "catalog"]);
  assert.equal(manifest.harnessRef?.path, "packages/harness");
  assert.equal(manifest.harnessRef?.remote.includes("Kiyameh/crucible"), true);
  assert.match(manifest.harnessRef?.ref ?? "", /^[0-9a-f]{40}$/);
});
