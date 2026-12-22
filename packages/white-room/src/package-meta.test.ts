import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

test("White Room package.json is publishable with the dashboard tree", () => {
  const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const manifest = JSON.parse(readFileSync(path.join(packageRoot, "package.json"), "utf8")) as {
    name?: string;
    private?: boolean;
    files?: string[];
    bin?: Record<string, string>;
    publishConfig?: { access?: string };
  };
  assert.equal(manifest.name, "@kiyameh/crucible-white-room");
  assert.equal(manifest.private, undefined);
  assert.equal(manifest.bin?.["crucible-white-room"], "./dist/cli.js");
  assert.equal(manifest.publishConfig?.access, "public");
  assert.deepEqual(manifest.files, ["dist", "tree"]);
});

test("Harness package.json stays private without a bin", () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
  const manifest = JSON.parse(readFileSync(path.join(repoRoot, "packages/harness/package.json"), "utf8")) as {
    private?: boolean;
    bin?: Record<string, string>;
  };
  assert.equal(manifest.private, true);
  assert.equal(manifest.bin, undefined);
});
