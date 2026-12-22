import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { CrucibleCatalog } from "../catalog/types.ts";
import type { CrucibleLockfile, InstallHarnessResult, ThirdPartyFetcher } from "../install/types.ts";
import type { InstallProgress } from "./install-progress.ts";
import { parseArgs, UnknownCommandError, type CliCommand } from "./parse-args.ts";
import { resolveSourceRoot } from "./resolve-source-root.ts";
import type { RunSetupInput } from "./run-setup.ts";
import { isSetupCancelled, type WizardUi } from "./wizard-ui.ts";

export const USAGE = `Usage: crucible-cli [command] [options]

Crucible CLI installs the Crucible agent harness into a project.

Commands:
  install                 Install the harness into a project

With a TTY and no command, a command menu lists install. Choosing install
runs the same flow as crucible-cli install.

With a TTY and no selection flags, an interactive menu (arrows, space, enter)
asks for skills by phase (including config, tools, documentation, and core),
optional rules (clean-code, clean-workflow), and each docs/context file.
Selected skills install with their dependencies. Routers (project-context,
style-context) always install. Always-on skill categories do not. Unselected
context files are absent. Existing skills and rules preview before overwrite.

Without a TTY, pass at least one of --skills, --technologies, --rules, or
--docs. --yes overwrites existing skills/rules and is valid only without a TTY.

Options:
  --skills <csv>          Comma-separated skill names
  --technologies <csv>    Comma-separated technology ids
  --rules <csv>           Optional rules: clean-code, clean-workflow
  --docs <csv>            Context docs as domain/filename (no .md)
  --yes                   Non-TTY only: overwrite existing skills/rules
  --target <dir>          Destination project directory
  --source <dir>          Local Harness package root
  --catalog <path-or-url> Catalog JSON path or URL
  -h, --help              Show this help

git and Node 20 are required.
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

  input.ensureGit();

  const bundledCatalog = path.join(input.packageRoot, "catalog", "crucible-catalog.json");
  const catalogSource =
    args.catalog ?? (existsSync(bundledCatalog) ? bundledCatalog : input.defaultCatalogUrl);
  const resolvedSource = resolveSourceRoot(args.source, input.packageRoot, input.env);
  const progress = args.interactive && input.isTty ? input.progress : undefined;
  const sourceRoot = resolvedSource ?? cloneWithProgress(input.cloneSource, progress);
  const installerVersion = readPackageVersion(input.packageRoot);
  const sourceRevision = readSourceRevision(sourceRoot);
  let result: InstallHarnessResult;
  try {
    result = await input.runSetup({
      cwd: args.target,
      skills: args.skills,
      technologies: args.technologies,
      rules: args.rules,
      docs: args.docs,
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
    });
  } catch (error) {
    if (isSetupCancelled(error)) {
      return;
    }
    throw error;
  }
  if (args.interactive) {
    input.wizard.finish?.(
      formatInteractiveSummary(result.lockfile, args.target),
    );
    return;
  }
  input.stdout.write(`${JSON.stringify(result.lockfile, null, 2)}\n`);
}

async function promptCommand(input: RunCliInput): Promise<CliCommand | undefined> {
  if (!input.isTty) {
    throw new Error(
      "Pass install and/or --skills, --technologies, --rules, and/or --docs, or run in a TTY.",
    );
  }
  const selectCommand = input.wizard.selectCommand;
  if (!selectCommand) {
    throw new Error("Interactive command menu needs a wizard selectCommand.");
  }
  const choice = await selectCommand([
    { value: "install", label: "install", hint: "Install the Crucible harness" },
  ]);
  if (choice.cancelled) {
    return undefined;
  }
  if (choice.value !== "install") {
    throw new Error(`Unknown command: ${choice.value}\n${USAGE}`);
  }
  return "install";
}

export function formatInteractiveSummary(lockfile: CrucibleLockfile, target: string): string {
  const lockfilePath = path.join(target, "crucible-lock.json");
  const installed = lockfile.installed.length;
  const failed = lockfile.failed.length;
  const installedPart = `${installed} item${installed === 1 ? "" : "s"}`;
  const failedPart = failed === 0 ? "no failed fetches" : `${failed} failed fetch${failed === 1 ? "" : "es"}`;
  return `Installed ${installedPart}, ${failedPart}. Lockfile: ${lockfilePath}`;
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
