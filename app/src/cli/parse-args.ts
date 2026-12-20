export type DashboardMode = "install" | "serve";

export interface ParsedDashboardArgs {
  mode: DashboardMode;
  help: boolean;
  target: string;
  port: number;
  force: boolean;
  catalog?: string;
}

export const DEFAULT_PORT = 3847;

export function parseArgs(argv: readonly string[], cwd = process.cwd()): ParsedDashboardArgs {
  const tokens = [...argv];
  let mode: DashboardMode = "install";
  if (tokens[0] === "serve") {
    mode = "serve";
    tokens.shift();
  }

  const flags = readFlags(tokens);
  const parsed: ParsedDashboardArgs = {
    mode,
    help: flags.help !== undefined || flags.h !== undefined,
    target: flags.target ?? cwd,
    port: parsePort(flags.port),
    force: flags.force !== undefined,
  };
  if (flags.catalog) {
    parsed.catalog = flags.catalog;
  }
  return parsed;
}

function parsePort(value: string | undefined): number {
  if (value === undefined) {
    return DEFAULT_PORT;
  }
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid port: ${value}`);
  }
  return port;
}

function readFlags(argv: readonly string[]): Record<string, string | undefined> {
  const flags: Record<string, string | undefined> = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "-h") {
      flags.h = "";
      continue;
    }
    if (!token?.startsWith("--")) {
      continue;
    }
    const key = token.slice(2);
    if (key === "force" || key === "help") {
      flags[key] = "";
      continue;
    }
    const next = argv[index + 1];
    if (next && !next.startsWith("--") && next !== "-h") {
      flags[key] = next;
      index += 1;
      continue;
    }
    flags[key] = "";
  }
  return flags;
}
