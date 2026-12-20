import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import type { ThirdPartyFetcher } from "./types.ts";

export function createGitFetcher(): ThirdPartyFetcher {
  return {
    async fetchSkill(request) {
      const workspace = mkdtempSync(path.join(tmpdir(), "crucible-fetch-"));
      try {
        cloneAtPin(request.remote, request.pin, workspace);
        const skillRoot = path.join(workspace, request.remotePath);
        return { files: readTree(skillRoot) };
      } finally {
        rmSync(workspace, { recursive: true, force: true });
      }
    },
  };
}

function cloneAtPin(remote: string, pin: string, destination: string): void {
  const clone = spawnSync("git", ["clone", "--depth", "1", "--branch", pin, remote, destination], {
    encoding: "utf8",
  });
  if (clone.status === 0) {
    return;
  }
  const fallback = spawnSync("git", ["clone", remote, destination], { encoding: "utf8" });
  if (fallback.status !== 0) {
    throw new Error(fallback.stderr || clone.stderr || "git clone failed");
  }
  const checkout = spawnSync("git", ["-C", destination, "checkout", pin], { encoding: "utf8" });
  if (checkout.status !== 0) {
    throw new Error(checkout.stderr || `git checkout ${pin} failed`);
  }
}

function readTree(root: string): Record<string, string> {
  if (!statSync(root).isDirectory()) {
    throw new Error(`Skill path is not a directory: ${root}`);
  }
  const files: Record<string, string> = {};
  function walk(dir: string): void {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (entry.isFile()) {
        files[path.relative(root, fullPath).split(path.sep).join("/")] = readFileSync(fullPath, "utf8");
      }
    }
  }
  walk(root);
  return files;
}
