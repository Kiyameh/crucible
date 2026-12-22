import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { CrucibleCatalog } from "../catalog/types.ts";
import type { CrucibleLockfile, InstallHarnessResult, ThirdPartyFetcher } from "../install/types.ts";
import type { InstallProgress } from "./install-progress.ts";
import { CRUCIBLE_REMOTE, readHarnessRef } from "./fetch-harness.ts";
import { parseArgs, UnknownCommandError, type CliCommand } from "./parse-args.ts";
import { resolveSourceRoot } from "./resolve-source-root.ts";
import { runPropose as defaultRunPropose, type RunProposeInput, type ProposeResult } from "./run-propose.ts";
import { runRemove as defaultRunRemove, type RunRemoveInput, type RemoveHarnessResult } from "./run-remove.ts";
import type { RunSetupInput } from "./run-setup.ts";
import { runUpdate as defaultRunUpdate, type RunUpdateInput } from "./run-update.ts";
import type { UpdateHarnessResult } from "../install/update-harness.ts";
import { isSetupCancelled, type WizardUi } from "./wizard-ui.ts";

export const USAGE = `Usage: crucible-cli [command] [options]

Crucible CLI installs the Crucible agent harness into a project.

Commands:
  install                 Install the harness into a project
  update                  Refresh installed skills and rules
  remove                  Remove installed skills and optional rules
  propose                 Open a GitHub PR with local own/inspired edits

With a TTY and no command, a command menu lists install, update, remove, and propose.

install: with a TTY and no selection flags, an interactive menu (arrows, space,
enter) asks for the agent target first (cursor, claude, or other), then skills
by phase (including config, tools, documentation, and core), optional rules
(clean-code, clean-workflow), and each docs/context file. --agent skips that
selector. Non-TTY install requires --agent unless the lockfile already has
agentTarget (missing field means cursor).
Selected skills install with their dependencies. Routers (project-context,
style-context) always install. Always-on skill categories do not. Unselected
context files are absent. Existing skills and rules preview before overwrite.

update: refreshes managed skills and rules from this CLI's Harness SHA and
catalog pins. Docs are not updated. Routers can be updated. TTY preselects
hash mismatches and reuses the install preview. Non-TTY requires --skills
and/or --rules and/or --all plus --yes. --all is every skill/rule with a
remote hash mismatch, not unchanged items.

remove: deletes selected managed skills and optional rules. Context routers
cannot be removed. Docs are not removed. TTY preselects nothing. Non-TTY
requires --skills and/or --rules and/or --all plus --yes. --all is every
removable item except routers.

propose: copies selected own or inspired skills and rules onto the canonical
Harness tree and opens one pull request against main. Docs and third-party
skills are excluded. TTY lists installed own/inspired items and flags
modified. Non-TTY requires --skills and/or --rules plus --yes. Requires gh
on PATH and an authenticated gh session.

Without a TTY, pass a command and its flags. --yes applies without preview
and is valid only without a TTY.

Options:
  --agent cursor|claude|other
                          Install dest layout. Required without a TTY when the
                          lockfile has no agentTarget. Aborts if it disagrees
                          with the lockfile.
  --skills <csv>          Comma-separated skill names
  --technologies <csv>    Comma-separated technology ids (install)
  --rules <csv>           Optional rules: clean-code, clean-workflow
  --docs <csv>            Context docs as domain/filename (no .md) (install)
  --all                   update: all hash mismatches; remove: all removable except routers
  --yes                   Non-TTY only: apply without preview
  --target <dir>          Destination project directory
  --source <dir>          Local Harness package root
  --catalog <path-or-url> Catalog JSON path or URL
  -h, --help              Show this help

git and Node 20 are required. propose also requires gh.
`;

export interface RunCliInput {
  argv: readonly string[];
  packageRoot: string;
  env?: NodeJS.ProcessEnv;
  isTty: boolean;
  stdout: { write(chunk: string): void };
  defaultCatalogUrl: string;
  loadCatalog: (source: string) => Promise<CrucibleCatalog>;
  runSetup: (input: RunSetupInput) => Promise<InstallHarnessResult>;
  runUpdate?: (input: RunUpdateInput) => Promise<UpdateHarnessResult>;
  runRemove?: (input: RunRemoveInput) => Promise<RemoveHarnessResult>;
  runPropose?: (input: RunProposeInput) => Promise<ProposeResult>;
  createFetcher: () => ThirdPartyFetcher;
  wizard: WizardUi;
  warn: (message: string) => void;
  ensureGit: () => void;
  cloneSource: () => string;
  progress?: InstallProgress;
}

export async function runCli(input: RunCliInput): Promise<void> {
  let args;
  try {
    args = parseArgs(input.argv);
  } catch (error) {
    if (error instanceof UnknownCommandError) {
      throw new Error(`${error.message}\n${USAGE}`);
    }
    throw error;
  }
  if (args.help) {
    input.stdout.write(USAGE.endsWith("\n") ? USAGE : `${USAGE}\n`);
    return;
  }

  if (args.yes && input.isTty) {
    throw new Error("--yes is only valid without a TTY.");
  }

  const command = args.command ?? (await promptCommand(input));
  if (command === undefined) {
    return;
  }

  let result: InstallHarnessResult;
  let summary: string;
  try {
    if (command === "remove") {
      const removed = await (input.runRemove ?? defaultRunRemove)({
        cwd: args.target,
        skills: args.skills,
        rules: args.rules,
        all: args.all,
        interactive: args.interactive,
        isTty: input.isTty,
        ...(args.yes ? { yes: true } : {}),
        wizard: input.wizard,
        warn: input.warn,
        ...(args.agent !== undefined ? { agentTarget: args.agent } : {}),
      });
      result = { lockfile: removed.lockfile };
      summary = formatRemoveSummary(removed.lockfile, args.target, removed.removed);
    } else if (command === "propose") {
      const bundledCatalog = path.join(input.packageRoot, "catalog", "crucible-catalog.json");
      const catalogSource =
        args.catalog ?? (existsSync(bundledCatalog) ? bundledCatalog : input.defaultCatalogUrl);
      const proposed = await (input.runPropose ?? defaultRunPropose)({
        cwd: args.target,
        skills: args.skills,
        rules: args.rules,
        interactive: args.interactive,
        isTty: input.isTty,
        ...(args.yes ? { yes: true } : {}),
        wizard: input.wizard,
        warn: input.warn,
        remote: canonicalRemote(input.packageRoot),
        catalog: await input.loadCatalog(catalogSource),
        ...(args.agent !== undefined ? { agentTarget: args.agent } : {}),
      });
      if (args.interactive) {
        input.wizard.finish?.(formatProposeSummary(proposed.url));
        return;
      }
      input.stdout.write(`${proposed.url}\n`);
      return;
    } else {
      input.ensureGit();
      const bundledCatalog = path.join(input.packageRoot, "catalog", "crucible-catalog.json");
      const catalogSource =
        args.catalog ?? (existsSync(bundledCatalog) ? bundledCatalog : input.defaultCatalogUrl);
      const resolvedSource = resolveSourceRoot(args.source, input.packageRoot, input.env);
      const progress = args.interactive && input.isTty ? input.progress : undefined;
      const sourceRoot = resolvedSource ?? cloneWithProgress(input.cloneSource, progress);
      const installerVersion = readPackageVersion(input.packageRoot);
      const sourceRevision = readSourceRevision(sourceRoot);
      const shared = {
        cwd: args.target,
        skills: args.skills,
        rules: args.rules,
        interactive: args.interactive,
        isTty: input.isTty,
        ...(args.yes ? { yes: true } : {}),
        loadCatalog: () => input.loadCatalog(catalogSource),
        sourceRoot,
        fetcher: wrapFetcher(input.createFetcher(), progress),
        wizard: input.wizard,
        warn: input.warn,
        ...(installerVersion !== undefined ? { installerVersion } : {}),
        ...(sourceRevision !== undefined ? { sourceRevision } : {}),
      };
      if (command === "update") {
        const updated = await (input.runUpdate ?? defaultRunUpdate)({
          ...shared,
          ...(args.all ? { all: true } : {}),
          ...(args.agent !== undefined ? { agentTarget: args.agent } : {}),
        });
        result = { lockfile: updated.lockfile };
        summary = formatUpdateSummary(updated.lockfile, args.target, updated.applied);
      } else {
        result = await input.runSetup({
          ...shared,
          technologies: args.technologies,
          docs: args.docs,
          ...(args.agent !== undefined ? { agentTarget: args.agent } : {}),
        });
        summary = formatInteractiveSummary(result.lockfile, args.target);
      }
    }
  } catch (error) {
    if (isSetupCancelled(error)) {
      return;
    }
    throw error;
  }
  if (args.interactive) {
    input.wizard.finish?.(summary);
    return;
  }
  input.stdout.write(`${JSON.stringify(result.lockfile, null, 2)}\n`);
}

async function promptCommand(input: RunCliInput): Promise<CliCommand | undefined> {
  if (!input.isTty) {
    throw new Error(
      "Pass install, update, remove, or propose, and/or --skills, --technologies, --rules, and/or --docs, or run in a TTY.",
    );
  }
  const selectCommand = input.wizard.selectCommand;
  if (!selectCommand) {
    throw new Error("Interactive command menu needs a wizard selectCommand.");
  }
  const choice = await selectCommand([
    { value: "install", label: "install", hint: "Install the Crucible harness" },
    { value: "update", label: "update", hint: "Refresh installed skills and rules" },
    { value: "remove", label: "remove", hint: "Remove installed skills and optional rules" },
    { value: "propose", label: "propose", hint: "Open a GitHub PR with local harness edits" },
  ]);
  if (choice.cancelled) {
    return undefined;
  }
  if (
    choice.value !== "install" &&
    choice.value !== "update" &&
    choice.value !== "remove" &&
    choice.value !== "propose"
  ) {
    throw new Error(`Unknown command: ${choice.value}\n${USAGE}`);
  }
  return choice.value;
}

export function formatInteractiveSummary(lockfile: CrucibleLockfile, target: string): string {
  return formatCountSummary("Installed", lockfile.installed.length, lockfile, target);
}

export function formatUpdateSummary(lockfile: CrucibleLockfile, target: string, applied: number): string {
  return formatCountSummary("Updated", applied, lockfile, target);
}

export function formatProposeSummary(url: string): string {
  return `Opened pull request: ${url}`;
}

export function formatRemoveSummary(lockfile: CrucibleLockfile, target: string, removed: number): string {
  const lockfilePath = path.join(target, "crucible-lock.json");
  const removedPart = `${removed} item${removed === 1 ? "" : "s"}`;
  return `Removed ${removedPart}. Lockfile: ${lockfilePath}`;
}

function formatCountSummary(
  verb: "Installed" | "Updated",
  count: number,
  lockfile: CrucibleLockfile,
  target: string,
): string {
  const lockfilePath = path.join(target, "crucible-lock.json");
  const countPart = `${count} item${count === 1 ? "" : "s"}`;
  const failed = lockfile.failed.length;
  const failedPart = failed === 0 ? "no failed fetches" : `${failed} failed fetch${failed === 1 ? "" : "es"}`;
  return `${verb} ${countPart}, ${failedPart}. Lockfile: ${lockfilePath}`;
}

function cloneWithProgress(cloneSource: () => string, progress: InstallProgress | undefined): string {
  if (!progress) {
    return cloneSource();
  }
  progress.start("Fetching Crucible harness");
  try {
    const sourceRoot = cloneSource();
    progress.succeed("Fetched harness");
    return sourceRoot;
  } catch (error) {
    progress.fail("Failed to fetch harness");
    throw error;
  }
}

function wrapFetcher(fetcher: ThirdPartyFetcher, progress: InstallProgress | undefined): ThirdPartyFetcher {
  if (!progress) {
    return fetcher;
  }
  return {
    async fetchSkill(request) {
      progress.start(`Fetching ${request.name}`);
      try {
        const tree = await fetcher.fetchSkill(request);
        progress.succeed(`Fetched ${request.name}`);
        return tree;
      } catch (error) {
        progress.fail(`Failed ${request.name}`);
        throw error;
      }
    },
  };
}

function canonicalRemote(packageRoot: string): string {
  try {
    return readHarnessRef(packageRoot).remote;
  } catch {
    return CRUCIBLE_REMOTE;
  }
}

function readPackageVersion(packageRoot: string): string | undefined {
  const packageJsonPath = path.join(packageRoot, "package.json");
  if (!existsSync(packageJsonPath)) {
    return undefined;
  }
  const parsed = JSON.parse(readFileSync(packageJsonPath, "utf8")) as { version?: unknown };
  return typeof parsed.version === "string" ? parsed.version : undefined;
}

function readSourceRevision(sourceRoot: string): string | undefined {
  for (const dir of [sourceRoot, path.dirname(sourceRoot)]) {
    const git = spawnSync("git", ["-C", dir, "rev-parse", "HEAD"], { encoding: "utf8" });
    if (git.status === 0) {
      const revision = git.stdout.trim();
      if (revision) {
        return revision;
      }
    }
  }
  return undefined;
}
