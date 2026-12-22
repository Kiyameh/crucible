import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { TEMPLATE_SKILLS } from "../template-layout.ts";

export const CRUCIBLE_REMOTE = "https://github.com/Kiyameh/crucible.git";
export const DEFAULT_HARNESS_PATH = "packages/harness";

const GIT_TIMEOUT_MS = 120_000;

export type SpawnSyncFn = typeof spawnSync;

export interface HarnessRef {
  remote: string;
  ref: string;
  path: string;
}

export interface FetchedHarness {
  sourceRoot: string;
  cleanupRoot: string;
}

export function readHarnessRef(packageRoot: string): HarnessRef {
  const manifestPath = path.join(packageRoot, "package.json");
  const parsed = JSON.parse(readFileSync(manifestPath, "utf8")) as { harnessRef?: unknown };
  const raw = parsed.harnessRef;
  if (!isRecord(raw) || typeof raw.remote !== "string" || typeof raw.ref !== "string" || typeof raw.path !== "string") {
    throw new Error("CLI package.json is missing a valid harnessRef");
  }
  if (raw.ref.trim() === "") {
    throw new Error("CLI package.json harnessRef.ref must be a non-empty git SHA");
  }
  return { remote: raw.remote, ref: raw.ref, path: raw.path };
}

export function fetchHarness(options: {
  remote?: string;
  ref: string;
  path?: string;
  spawnSync?: SpawnSyncFn;
}): FetchedHarness {
  const spawn = options.spawnSync ?? spawnSync;
  const remote = options.remote ?? CRUCIBLE_REMOTE;
  const ref = options.ref;
  const harnessPath = options.path ?? DEFAULT_HARNESS_PATH;
  const workspace = mkdtempSync(path.join(tmpdir(), "crucible-harness-"));
  try {
    // Clone without --branch: git clone --branch does not accept arbitrary SHAs.
    runGit(spawn, ["clone", "--filter=blob:none", "--sparse", remote, workspace]);
    runGit(spawn, ["-C", workspace, "fetch", "--depth", "1", "origin", ref]);
    runGit(spawn, ["-C", workspace, "checkout", "--detach", ref]);
    runGit(spawn, ["-C", workspace, "sparse-checkout", "set", harnessPath]);
  } catch (error) {
    rmSync(workspace, { recursive: true, force: true });
    throw error;
  }
  const sourceRoot = path.join(workspace, harnessPath);
  if (!existsSync(path.join(sourceRoot, TEMPLATE_SKILLS))) {
    rmSync(workspace, { recursive: true, force: true });
    throw new Error(`Failed to fetch Crucible harness: ${harnessPath}/agents/skills is missing`);
  }
  return { sourceRoot, cleanupRoot: workspace };
}

function runGit(spawn: SpawnSyncFn, args: readonly string[]): void {
  const result = spawn("git", args, { encoding: "utf8", timeout: GIT_TIMEOUT_MS });
  const errorCode = errorCodeOf(result.error);
  if (errorCode === "ENOENT") {
    throw new Error("git is required");
  }
  if (result.status !== 0) {
    throw new Error(result.stderr || result.error?.message || "git clone failed");
  }
}

function errorCodeOf(error: Error | undefined): string | undefined {
  if (!error) {
    return undefined;
  }
  if ("code" in error && typeof error.code === "string") {
    return error.code;
  }
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
