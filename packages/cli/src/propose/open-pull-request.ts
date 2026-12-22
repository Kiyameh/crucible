import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { DEFAULT_HARNESS_PATH, type SpawnSyncFn } from "../cli/fetch-harness.ts";
import { resolveInsideRoot } from "../install/paths.ts";

const COMMAND_TIMEOUT_MS = 120_000;
const GIT_USER_NAME = "crucible-cli";
const GIT_USER_EMAIL = "crucible-cli@users.noreply.github.com";

export interface ProposeCopy {
  sourceAbs: string;
  harnessPath: string;
}

export interface OpenProposePullRequestInput {
  remote: string;
  title: string;
  body: string;
  files: readonly ProposeCopy[];
  spawnSync?: SpawnSyncFn;
}

export interface OpenProposePullRequestResult {
  url: string;
}

export async function openProposePullRequest(
  input: OpenProposePullRequestInput,
): Promise<OpenProposePullRequestResult> {
  const spawn = input.spawnSync ?? spawnSync;
  requireGh(spawn);
  const workspace = mkdtempSync(path.join(tmpdir(), "crucible-propose-"));
  try {
    runGit(spawn, ["clone", "--depth", "1", input.remote, workspace]);
    const branch = branchName(input.title);
    runGit(spawn, ["-C", workspace, "checkout", "-b", branch]);
    runGit(spawn, ["-C", workspace, "config", "user.name", GIT_USER_NAME]);
    runGit(spawn, ["-C", workspace, "config", "user.email", GIT_USER_EMAIL]);
    for (const file of input.files) {
      copyMappedFile(workspace, file);
    }
    runGit(spawn, ["-C", workspace, "add", "-A"]);
    runGit(spawn, ["-C", workspace, "commit", "-m", input.title]);
    pushBranch(spawn, workspace, branch);
    const created = runGh(
      spawn,
      ["pr", "create", "--base", "main", "--title", input.title, "--body", input.body],
      workspace,
    );
    return { url: pullRequestUrl(created.stdout) };
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
}

function requireGh(spawn: SpawnSyncFn): void {
  const version = spawn("gh", ["--version"], { encoding: "utf8", timeout: COMMAND_TIMEOUT_MS });
  if (errorCodeOf(version.error) === "ENOENT") {
    throw new Error("gh is not installed or not on PATH");
  }
  const auth = spawn("gh", ["auth", "status"], { encoding: "utf8", timeout: COMMAND_TIMEOUT_MS });
  if (errorCodeOf(auth.error) === "ENOENT") {
    throw new Error("gh is not installed or not on PATH");
  }
  if (auth.status !== 0) {
    throw new Error("gh is not authenticated. Run gh auth login.");
  }
}

function copyMappedFile(workspace: string, file: ProposeCopy): void {
  if (!existsSync(file.sourceAbs)) {
    throw new Error(`Cannot copy missing path: ${file.sourceAbs}`);
  }
  const destAbs = resolveInsideRoot(workspace, file.harnessPath);
  const agentsRoot = path.join(workspace, DEFAULT_HARNESS_PATH, "agents");
  const relative = path.relative(agentsRoot, destAbs);
  if (relative === "" || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Path escapes destination: ${file.harnessPath}`);
  }
  mkdirSync(path.dirname(destAbs), { recursive: true });
  cpSync(file.sourceAbs, destAbs, { recursive: true });
}

function pushBranch(spawn: SpawnSyncFn, workspace: string, branch: string): void {
  const push = spawn("git", ["-C", workspace, "push", "-u", "origin", branch], {
    encoding: "utf8",
    timeout: COMMAND_TIMEOUT_MS,
  });
  if (errorCodeOf(push.error) === "ENOENT") {
    throw new Error("git is required");
  }
  if (push.status === 0) {
    return;
  }
  runGh(spawn, ["repo", "fork", "--remote-name", "fork", "--remote"], workspace);
  runGit(spawn, ["-C", workspace, "push", "-u", "fork", branch]);
}

function runGit(spawn: SpawnSyncFn, args: readonly string[]) {
  const result = spawn("git", args, { encoding: "utf8", timeout: COMMAND_TIMEOUT_MS });
  if (errorCodeOf(result.error) === "ENOENT") {
    throw new Error("git is required");
  }
  if (result.status !== 0) {
    throw new Error(stderrOf(result) || "git command failed");
  }
  return result;
}

function runGh(spawn: SpawnSyncFn, args: readonly string[], cwd: string) {
  const result = spawn("gh", args, { encoding: "utf8", timeout: COMMAND_TIMEOUT_MS, cwd });
  if (errorCodeOf(result.error) === "ENOENT") {
    throw new Error("gh is not installed or not on PATH");
  }
  if (result.status !== 0) {
    throw new Error(stderrOf(result) || "gh pr create failed");
  }
  return result;
}

function pullRequestUrl(stdout: string | Buffer | null | undefined): string {
  const text = typeof stdout === "string" ? stdout : stdout ? stdout.toString() : "";
  const match = text.match(/https:\/\/github\.com\/\S+/);
  if (!match?.[0]) {
    throw new Error("gh pr create did not print a pull request URL");
  }
  return match[0];
}

function branchName(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `propose/${slug || "harness"}`;
}

function stderrOf(result: { stderr?: string | Buffer | null; error?: Error }): string {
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

function errorCodeOf(error: Error | undefined): string | undefined {
  if (!error) {
    return undefined;
  }
  if ("code" in error && typeof error.code === "string") {
    return error.code;
  }
  return undefined;
}

