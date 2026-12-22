import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { DEFAULT_CATALOG_URL, loadCatalog } from "./load-catalog.ts";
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

test("loadCatalog throws when catalog JSON is missing version", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-catalog-invalid-"));
  const catalogPath = path.join(dir, "catalog.json");
  writeFileSync(catalogPath, JSON.stringify({ skills: [] }));
  try {
    await assert.rejects(() => loadCatalog(catalogPath), /missing version/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("loadCatalog throws when catalog JSON is missing skills", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-catalog-invalid-"));
  const catalogPath = path.join(dir, "catalog.json");
  writeFileSync(catalogPath, JSON.stringify({ version: "1" }));
  try {
    await assert.rejects(() => loadCatalog(catalogPath), /missing skills/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("loadCatalog throws when a skill is missing origin.kind", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-catalog-invalid-"));
  const catalogPath = path.join(dir, "catalog.json");
  writeFileSync(
    catalogPath,
    JSON.stringify({
      version: "1",
      skills: [{ name: "conceptualize", description: "", phase: "concept", technology: null, origin: { path: "concept/conceptualize" } }],
    }),
  );
  try {
    await assert.rejects(() => loadCatalog(catalogPath), /origin\.kind/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("loadCatalog loads a catalog over HTTP with the injected fetch", async () => {
  const catalog: CrucibleCatalog = {
    version: "3",
    alwaysOnCategories: ["core"],
    skills: [
      {
        name: "conceptualize",
        description: "Turn an idea into a spec.",
        phase: "concept",
        technology: null,
        dependencies: ["grill-me"],
        origin: { kind: "own", path: "concept/conceptualize" },
      },
    ],
  };
  const fetchImpl: typeof fetch = async (input) => {
    assert.equal(String(input), "https://example.test/catalog.json");
    return new Response(JSON.stringify(catalog), { status: 200 });
  };
  const loaded = await loadCatalog("https://example.test/catalog.json", fetchImpl);
  assert.equal(loaded.version, "3");
  assert.equal(loaded.skills[0]?.name, "conceptualize");
  assert.equal(loaded.skills[0]?.origin.kind, "own");
  assert.deepEqual(loaded.skills[0]?.dependencies, ["grill-me"]);
});

test("loadCatalog throws when HTTP fetch is not ok", async () => {
  const fetchImpl: typeof fetch = async () => new Response("nope", { status: 404, statusText: "Not Found" });
  await assert.rejects(
    () => loadCatalog("https://example.test/catalog.json", fetchImpl),
    /Failed to fetch catalog: 404 Not Found/,
  );
});

test("loadCatalog throws when a skill has an unknown origin kind", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-catalog-invalid-"));
  const catalogPath = path.join(dir, "catalog.json");
  writeFileSync(
    catalogPath,
    JSON.stringify({
      version: "1",
      skills: [{ name: "conceptualize", description: "", phase: "concept", technology: null, origin: { kind: "vendor", path: "concept/conceptualize" } }],
    }),
  );
  try {
    await assert.rejects(() => loadCatalog(catalogPath), /unknown origin kind/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("DEFAULT_CATALOG_URL points at the Client catalog on main", () => {
  assert.match(DEFAULT_CATALOG_URL, /\/packages\/client\/catalog\/crucible-catalog\.json$/);
});
