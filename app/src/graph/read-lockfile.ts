import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { CrucibleLockfile, FailedThirdPartyRecord, InstalledSkillRecord } from "./types.ts";

export const LOCKFILE_NAME = "crucible-lock.json";

export function lockfilePath(projectRoot: string): string {
  return path.join(projectRoot, LOCKFILE_NAME);
}

export function hasLockfile(projectRoot: string): boolean {
  return existsSync(lockfilePath(projectRoot));
}

export function readLockfile(projectRoot: string): CrucibleLockfile {
  const parsed: unknown = JSON.parse(readFileSync(lockfilePath(projectRoot), "utf8"));
  return parseLockfile(parsed);
}

export function parseLockfile(value: unknown): CrucibleLockfile {
  if (!isRecord(value)) {
    throw new Error("Invalid lockfile: expected an object");
  }
  if (typeof value.catalogVersion !== "string") {
    throw new Error("Invalid lockfile: missing catalogVersion");
  }
  if (!Array.isArray(value.installed)) {
    throw new Error("Invalid lockfile: missing installed");
  }
  if (!Array.isArray(value.failed)) {
    throw new Error("Invalid lockfile: missing failed");
  }

  const lockfile: CrucibleLockfile = {
    catalogVersion: value.catalogVersion,
    installed: value.installed.map((item, index) => parseInstalled(item, index)),
    failed: value.failed.map((item, index) => parseFailed(item, index)),
  };
  if (typeof value.installerVersion === "string") {
    lockfile.installerVersion = value.installerVersion;
  }
  if (typeof value.sourceRevision === "string") {
    lockfile.sourceRevision = value.sourceRevision;
  }
  return lockfile;
}

function parseInstalled(value: unknown, index: number): InstalledSkillRecord {
  if (!isRecord(value)) {
    throw new Error(`Invalid lockfile: installed[${index}] is not an object`);
  }
  if (typeof value.name !== "string") {
    throw new Error(`Invalid lockfile: installed[${index}] missing name`);
  }
  if (value.origin !== "own" && value.origin !== "inspired_by" && value.origin !== "third_party") {
    throw new Error(`Invalid lockfile: installed[${index}] missing origin`);
  }
  if (value.pin !== null && typeof value.pin !== "string") {
    throw new Error(`Invalid lockfile: installed[${index}] missing pin`);
  }
  if (typeof value.dest !== "string") {
    throw new Error(`Invalid lockfile: installed[${index}] missing dest`);
  }
  return {
    name: value.name,
    origin: value.origin,
    pin: value.pin,
    dest: value.dest,
  };
}

function parseFailed(value: unknown, index: number): FailedThirdPartyRecord {
  if (!isRecord(value)) {
    throw new Error(`Invalid lockfile: failed[${index}] is not an object`);
  }
  if (
    typeof value.name !== "string" ||
    typeof value.remote !== "string" ||
    typeof value.pin !== "string" ||
    typeof value.dest !== "string" ||
    typeof value.error !== "string"
  ) {
    throw new Error(`Invalid lockfile: failed[${index}] is incomplete`);
  }
  return {
    name: value.name,
    remote: value.remote,
    pin: value.pin,
    dest: value.dest,
    error: value.error,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
