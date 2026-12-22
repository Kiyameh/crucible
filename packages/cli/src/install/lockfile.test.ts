import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { contentHashForPath } from "./content-hash.ts";
import { migrateLockfile, readLockfile, writeLockfile } from "./lockfile.ts";
import { readInventory } from "./inventory.ts";

const HELLO_SHA256 = "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824";

function writeFile(root: string, relativePath: string, contents: string): void {
  const fullPath = path.join(root, relativePath);
  mkdirSync(path.dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, contents);
}

test("writeLockfile then readLockfile round-trips kind, pin, and contentHash", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-lock-"));
  try {
    writeLockfile(dir, {
      catalogVersion: "1",
      installerVersion: "0.1.0",
      sourceRevision: "abc123",
      installed: [
        {
          kind: "skill",
          name: "conceptualize",
          origin: "own",
          dest: ".cursor/skills/concept/conceptualize",
          pin: "abc123",
          contentHash: HELLO_SHA256,
        },
        {
          kind: "rule",
          name: "project-context",
          origin: "own",
          dest: ".cursor/rules/project-context.mdc",
          pin: "abc123",
          contentHash: "aa",
        },
        {
          kind: "doc",
          name: "ecosystem/repository",
          origin: "own",
          dest: "docs/context/ecosystem/repository.md",
          pin: "abc123",
          contentHash: "bb",
        },
      ],
      failed: [],
    });
    const read = readLockfile(dir);
    assert.equal(read?.installed[0]?.kind, "skill");
    assert.equal(read?.installed[1]?.kind, "rule");
    assert.equal(read?.installed[2]?.kind, "doc");
    assert.equal(read?.installed[0]?.pin, "abc123");
    assert.equal(read?.installed[0]?.contentHash, HELLO_SHA256);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("reading a Client-era lockfile yields skill records plus orphans for extra rules and docs", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-lock-"));
  try {
    writeFile(dir, ".cursor/skills/concept/conceptualize/SKILL.md", "hello");
    writeFile(dir, ".cursor/rules/clean-code.mdc", "rule");
    writeFile(dir, "docs/context/ecosystem/repository.md", "doc");
    writeFile(
      dir,
      "crucible-lock.json",
      `${JSON.stringify({
        catalogVersion: "1",
        installed: [
          {
            name: "conceptualize",
            origin: "own",
            pin: null,
            dest: ".cursor/skills/concept/conceptualize",
          },
        ],
        failed: [],
      })}\n`,
    );
    const lockfile = readLockfile(dir);
    assert.equal(lockfile?.installed[0]?.kind, "skill");
    assert.equal(lockfile?.installed[0]?.contentHash, HELLO_SHA256);
    const inventory = readInventory(dir);
    assert.equal(inventory.orphans.some((item) => item.kind === "rule" && item.name === "clean-code"), true);
    assert.equal(
      inventory.orphans.some((item) => item.kind === "doc" && item.name === "ecosystem/repository"),
      true,
    );
    assert.equal(inventory.orphans.some((item) => item.kind === "skill"), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("missing lockfile with .cursor/skills present yields orphans, not a crash", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-lock-"));
  try {
    writeFile(dir, ".cursor/skills/config/setup-harness/SKILL.md", "---\nname: setup-harness\n---\n");
    writeFile(dir, ".cursor/rules/project-context.mdc", "router");
    const inventory = readInventory(dir);
    assert.equal(inventory.lockfile, null);
    assert.equal(inventory.managed.length, 0);
    assert.equal(
      inventory.orphans.some((item) => item.kind === "skill" && item.name === "setup-harness"),
      true,
    );
    assert.equal(
      inventory.orphans.some((item) => item.kind === "rule" && item.name === "project-context"),
      true,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("readLockfile treats a missing agentTarget as cursor via resolve at write time", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-lock-"));
  try {
    writeFile(
      dir,
      "crucible-lock.json",
      `${JSON.stringify({
        catalogVersion: "1",
        installed: [],
        failed: [],
      })}\n`,
    );
    const lockfile = readLockfile(dir);
    assert.equal(lockfile?.agentTarget, undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("migrateLockfile hashes disk bytes for legacy skill dests", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crucible-lock-"));
  try {
    const dest = ".cursor/skills/concept/conceptualize";
    writeFile(dir, `${dest}/SKILL.md`, "hello");
    const migrated = migrateLockfile(
      {
        catalogVersion: "1",
        installed: [{ name: "conceptualize", origin: "own", pin: null, dest }],
        failed: [],
      },
      dir,
    );
    assert.equal(migrated.installed[0]?.kind, "skill");
    assert.equal(migrated.installed[0]?.contentHash, contentHashForPath(path.join(dir, dest)));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
