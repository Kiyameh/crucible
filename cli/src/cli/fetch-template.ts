import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { TEMPLATE_SKILLS } from "../template-layout.ts";

export const CRUCIBLE_REMOTE = "https://github.com/Kiyameh/crucible.git";
export const TEMPLATE_DIR = "template";

const GIT_TIMEOUT_MS = 120_000;

export type SpawnSyncFn = typeof spawnSync;

export interface FetchedTemplate {
  sourceRoot: string;
  cleanupRoot: string;
}

export function fetchTemplate(options?: {
  remote?: string;
  spawnSync?: SpawnSyncFn;
}): FetchedTemplate {
  const spawn = options?.spawnSync ?? spawnSync;
  const remote = options?.remote ?? CRUCIBLE_REMOTE;
  const workspace = mkdtempSync(path.join(tmpdir(), "crucible-template-"));
  try {
    runGit(spawn, ["clone", "--depth", "1", "--filter=blob:none", "--sparse", remote, workspace]);
    runGit(spawn, ["-C", workspace, "sparse-checkout", "set", TEMPLATE_DIR]);
  } catch (error) {
    rmSync(workspace, { recursive: true, force: true });
    throw error;
  }
  const sourceRoot = path.join(workspace, TEMPLATE_DIR);
  if (!existsSync(path.join(sourceRoot, TEMPLATE_SKILLS))) {
    rmSync(workspace, { recursive: true, force: true });
    throw new Error("Failed to fetch Crucible template: template/agents/skills is missing");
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
