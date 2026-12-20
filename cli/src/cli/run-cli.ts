import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { CrucibleCatalog } from "../catalog/types.ts";
import type { CrucibleLockfile, InstallHarnessResult, ThirdPartyFetcher } from "../install/types.ts";
import type { InstallProgress } from "./install-progress.ts";
import { parseArgs } from "./parse-args.ts";
import { resolveSourceRoot } from "./resolve-source-root.ts";
import type { RunSetupInput } from "./run-setup.ts";
import { isSetupCancelled, type WizardUi } from "./wizard-ui.ts";

export const USAGE = `Usage: crucible [options]

Install the Crucible agent harness into a project.

With a TTY and no selection flags, an interactive menu (arrows, space, enter)
asks for optional skills by phase. Always-on categories install without asking.

Without a TTY, pass --skills and/or --technologies. Pass --studio to copy
Harness Studio; --yes does not install Studio.

Options:
  --skills <csv>          Comma-separated skill names
  --technologies <csv>    Comma-separated technology ids
  --yes                   Skip the skill recap confirmation
  --studio                Install Harness Studio into .crucible/
  --target <dir>          Destination project directory
  --source <dir>          Local template root (template/)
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
  const args = parseArgs(input.argv);
  if (args.help) {
    input.stdout.write(USAGE.endsWith("\n") ? USAGE : `${USAGE}\n`);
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
      interactive: args.interactive,
      isTty: input.isTty,
      ...(args.yes ? { skipConfirm: true } : {}),
      ...(args.studio ? { installStudio: true } : {}),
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
      formatInteractiveSummary(result.lockfile, args.target, result.studioInstalled),
    );
    return;
  }
  input.stdout.write(`${JSON.stringify(result.lockfile, null, 2)}\n`);
}

export function formatInteractiveSummary(
  lockfile: CrucibleLockfile,
  target: string,
  studioInstalled: boolean,
): string {
  const lockfilePath = path.join(target, "crucible-lock.json");
  const installed = lockfile.installed.length;
  const failed = lockfile.failed.length;
  const installedPart = `${installed} skill${installed === 1 ? "" : "s"}`;
  const failedPart = failed === 0 ? "no failed fetches" : `${failed} failed fetch${failed === 1 ? "" : "es"}`;
  const studioPart = studioInstalled ? "Studio installed" : "Studio omitted";
  return `Installed ${installedPart}, ${failedPart}. ${studioPart}. Lockfile: ${lockfilePath}`;
}

function cloneWithProgress(cloneSource: () => string, progress: InstallProgress | undefined): string {
  if (!progress) {
    return cloneSource();
  }
  progress.start("Fetching Crucible template");
  try {
    const sourceRoot = cloneSource();
    progress.succeed("Fetched template");
    return sourceRoot;
  } catch (error) {
    progress.fail("Failed to fetch template");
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
