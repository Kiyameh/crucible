import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { contentHashForFileMap, contentHashForPath } from "./content-hash.ts";

const HELLO_SHA256 = "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824";
const AB_SHA256 = "fb8e20fc2e4c3f248c60c39bd652f3c1347298bb977b8b4d5903b85055620603";

test("contentHashForPath hashes a single file's bytes", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-hash-"));
  try {
    const filePath = path.join(dir, "note.md");
    writeFileSync(filePath, "hello");
    assert.equal(contentHashForPath(filePath), HELLO_SHA256);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("contentHashForPath concatenates directory file bytes in sorted posix path order", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-hash-"));
  try {
    mkdirSync(path.join(dir, "nested"));
    writeFileSync(path.join(dir, "z.txt"), "b");
    writeFileSync(path.join(dir, "nested", "a.txt"), "a");
    assert.equal(contentHashForPath(dir), AB_SHA256);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("contentHashForFileMap matches on-disk hashing for the same bytes", () => {
  assert.equal(contentHashForFileMap({ "SKILL.md": "hello" }), HELLO_SHA256);
  assert.equal(contentHashForFileMap({ "z.txt": "b", "nested/a.txt": "a" }), AB_SHA256);
});
