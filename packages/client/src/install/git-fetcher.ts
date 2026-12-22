import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import type { ThirdPartyFetcher } from "./types.ts";

const GIT_TIMEOUT_MS = 120_000;

export type SpawnSyncFn = typeof spawnSync;

export function createGitFetcher(options?: { spawnSync?: SpawnSyncFn }): ThirdPartyFetcher {
  const spawn = options?.spawnSync ?? spawnSync;
  const clones = new Map<string, string>();
  return {
    async fetchSkill(request) {
      const workspace = workspaceFor(clones, request.remote, request.pin, spawn);
      const skillRoot = resolveInsideRoot(workspace, request.remotePath);
      return { files: readTree(skillRoot) };
    },
  };
}

function workspaceFor(
  clones: Map<string, string>,
  remote: string,
  pin: string,
  spawn: SpawnSyncFn,
): string {
  const cacheKey = `${remote}\0${pin}`;
  const cached = clones.get(cacheKey);
  if (cached) {
    return cached;
  }
  const workspace = mkdtempSync(path.join(tmpdir(), "crucible-fetch-"));
  try {
    cloneAtPin(remote, pin, workspace, spawn);
  } catch (error) {
    rmSync(workspace, { recursive: true, force: true });
    throw error;
  }
  clones.set(cacheKey, workspace);
  return workspace;
}

function cloneAtPin(remote: string, pin: string, destination: string, spawn: SpawnSyncFn): void {
  const clone = runGit(spawn, ["clone", "--depth", "1", "--branch", pin, remote, destination]);
  if (clone.status === 0) {
    return;
  }
  emptyDirectory(destination);
  const fallback = runGit(spawn, ["clone", remote, destination]);
  if (fallback.status !== 0) {
    throw new Error(gitErrorMessage(fallback) || gitErrorMessage(clone) || "git clone failed");
  }
  const checkout = runGit(spawn, ["-C", destination, "checkout", pin]);
  if (checkout.status !== 0) {
    throw new Error(gitErrorMessage(checkout) || `git checkout ${pin} failed`);
  }
}

function runGit(spawn: SpawnSyncFn, args: readonly string[]) {
  const result = spawn("git", args, {
    encoding: "utf8",
    timeout: GIT_TIMEOUT_MS,
  });
  const errorCode = errorCodeOf(result.error);
  if (errorCode === "ENOENT") {
    throw new Error("git is not installed or not on PATH");
  }
  if (errorCode === "ETIMEDOUT") {
    throw new Error("git command timed out");
  }
  return result;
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

function gitErrorMessage(result: { stderr?: string | Buffer | null; error?: Error }): string {
  if (result.error?.message) {
    return result.error.message;
  }
  if (typeof result.stderr === "string") {
    return result.stderr;
  }
  if (result.stderr) {
    return result.stderr.toString();
  }
  return "";
}

function emptyDirectory(dir: string): void {
  if (!existsSync(dir)) {
    return;
  }
  for (const entry of readdirSync(dir)) {
    rmSync(path.join(dir, entry), { recursive: true, force: true });
  }
}

function readTree(root: string): Record<string, Buffer> {
  if (!statSync(root).isDirectory()) {
    throw new Error(`Skill path is not a directory: ${root}`);
  }
  const files: Record<string, Buffer> = {};
  function walk(dir: string): void {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (entry.isFile()) {
        files[path.relative(root, fullPath).split(path.sep).join("/")] = readFileSync(fullPath);
      }
    }
  }
  walk(root);
  return files;
}

function resolveInsideRoot(root: string, relativePath: string): string {
  if (path.isAbsolute(relativePath)) {
    throw new Error(`Path escapes destination: ${relativePath}`);
  }
  const rootDir = path.resolve(root);
  const resolved = path.resolve(rootDir, relativePath);
  const relative = path.relative(rootDir, resolved);
  if (relative === "") {
    return resolved;
  }
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Path escapes destination: ${relativePath}`);
  }
  return resolved;
}
