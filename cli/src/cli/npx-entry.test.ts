import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

test("repo root package.json is the npx git entry for the CLI", () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
  const manifest = JSON.parse(readFileSync(path.join(repoRoot, "package.json"), "utf8")) as {
    name?: string;
    bin?: Record<string, string>;
    files?: string[];
    scripts?: Record<string, string>;
  };
  assert.equal(manifest.name, "@kiyameh/crucible");
  assert.equal(manifest.bin?.crucible, "./cli/dist/cli.js");
  assert.equal(manifest.scripts?.prepare, "npm --prefix cli install");
  assert.deepEqual(manifest.files, ["cli/dist", "cli/catalog", "template"]);
});
