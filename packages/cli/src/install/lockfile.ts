import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { contentHashForPath, posixPath } from "./content-hash.ts";
import { LOCKFILE_NAME } from "./harness-items.ts";
import { isAgentTarget } from "./agent-target.ts";
import type { CrucibleLockfile, InstalledItem, ItemKind } from "./types.ts";

const ITEM_KINDS: readonly ItemKind[] = ["skill", "rule", "doc"];

export function lockfilePath(cwd: string): string {
  return path.join(cwd, LOCKFILE_NAME);
}

export function readLockfile(cwd: string): CrucibleLockfile | null {
  const filePath = lockfilePath(cwd);
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    return null;
  }
  const parsed = JSON.parse(readFileSync(filePath, "utf8")) as unknown;
  if (!isLockfileShape(parsed)) {
    throw new Error(`Invalid harness lockfile: ${filePath}`);
  }
  return migrateLockfile(parsed, cwd);
}

export function writeLockfile(cwd: string, lockfile: CrucibleLockfile): void {
  writeFileSync(lockfilePath(cwd), `${JSON.stringify(lockfile, null, 2)}\n`);
}

export function migrateLockfile(raw: RawLockfile, cwd: string): CrucibleLockfile {
  const installed = raw.installed.map((entry) => migrateInstalledEntry(entry, cwd));
  const lockfile: CrucibleLockfile = {
    catalogVersion: typeof raw.catalogVersion === "string" ? raw.catalogVersion : "",
    installed,
    failed: raw.failed ?? [],
  };
  if (typeof raw.installerVersion === "string") {
    lockfile.installerVersion = raw.installerVersion;
  }
  if (typeof raw.sourceRevision === "string") {
    lockfile.sourceRevision = raw.sourceRevision;
  }
  if (isAgentTarget(raw.agentTarget)) {
    lockfile.agentTarget = raw.agentTarget;
  }
  return lockfile;
}

function migrateInstalledEntry(entry: RawInstalled, cwd: string): InstalledItem {
  const dest = posixPath(typeof entry.dest === "string" ? entry.dest : "");
  const kind = isItemKind(entry.kind) ? entry.kind : "skill";
  const contentHash =
    typeof entry.contentHash === "string" && entry.contentHash.length > 0
      ? entry.contentHash
      : hashDestIfPresent(cwd, dest);
  return {
    kind,
    name: typeof entry.name === "string" ? entry.name : "",
    origin: isOriginKind(entry.origin) ? entry.origin : "own",
    dest,
    pin: entry.pin === null || typeof entry.pin === "string" ? entry.pin : null,
    contentHash,
  };
}

function hashDestIfPresent(cwd: string, dest: string): string {
  if (!dest) {
    return "";
  }
  const abs = path.join(cwd, dest);
  if (!existsSync(abs)) {
    return "";
  }
  return contentHashForPath(abs);
}

function isLockfileShape(value: unknown): value is RawLockfile {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const record = value as Record<string, unknown>;
  return Array.isArray(record.installed) && Array.isArray(record.failed);
}

function isItemKind(value: unknown): value is ItemKind {
  return typeof value === "string" && (ITEM_KINDS as readonly string[]).includes(value);
}

function isOriginKind(value: unknown): value is InstalledItem["origin"] {
  return value === "own" || value === "inspired_by" || value === "third_party";
}

interface RawInstalled {
  kind?: unknown;
  name?: unknown;
  origin?: unknown;
  dest?: unknown;
  pin?: unknown;
  contentHash?: unknown;
}

interface RawLockfile {
  catalogVersion?: unknown;
  installerVersion?: unknown;
  sourceRevision?: unknown;
  agentTarget?: unknown;
  installed: RawInstalled[];
  failed?: CrucibleLockfile["failed"];
}
