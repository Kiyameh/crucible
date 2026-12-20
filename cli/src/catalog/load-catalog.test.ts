import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { loadCatalog } from "./load-catalog.ts";
import type { CrucibleCatalog } from "./types.ts";

test("loadCatalog reads a local catalog JSON file", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-catalog-file-"));
  const catalogPath = path.join(dir, "catalog.json");
  const catalog: CrucibleCatalog = {
    version: "9",
    alwaysOnCategories: ["config", "tools", "documentation", "core"],
    skills: [],
  };
  writeFileSync(catalogPath, JSON.stringify(catalog));
  try {
    const loaded = await loadCatalog(catalogPath);
    assert.equal(loaded.version, "9");
    assert.deepEqual(loaded.skills, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
