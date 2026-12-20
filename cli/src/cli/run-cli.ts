import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { CrucibleCatalog } from "../catalog/types.ts";
import type { InstallHarnessResult, ThirdPartyFetcher } from "../install/types.ts";
import { parseArgs } from "./parse-args.ts";
import { resolveSourceRoot } from "./resolve-source-root.ts";
import type { RunSetupInput } from "./run-setup.ts";

export const USAGE = `Usage: crucible [options]

Install the Crucible agent harness into a project.

Options:
  --skills <csv>          Comma-separated skill names
  --technologies <csv>    Comma-separated technology ids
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
  prompt: (message: string) => Promise<string>;
  warn: (message: string) => void;
  ensureGit: () => void;
  cloneSource: () => string;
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
  const sourceRoot = resolvedSource ?? input.cloneSource();
  const installerVersion = readPackageVersion(input.packageRoot);
  const sourceRevision = readSourceRevision(sourceRoot);
  const result = await input.runSetup({
    cwd: args.target,
    skills: args.skills,
    technologies: args.technologies,
    interactive: args.interactive,
    isTty: input.isTty,
    loadCatalog: () => input.loadCatalog(catalogSource),
    sourceRoot,
    fetcher: input.createFetcher(),
    prompt: input.prompt,
    warn: input.warn,
    ...(installerVersion !== undefined ? { installerVersion } : {}),
    ...(sourceRevision !== undefined ? { sourceRevision } : {}),
  });
  input.stdout.write(`${JSON.stringify(result.lockfile, null, 2)}\n`);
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
