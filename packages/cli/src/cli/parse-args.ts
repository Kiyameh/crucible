import { isAgentTarget, type AgentTarget } from "../install/agent-target.ts";
import { splitCsv } from "./split-csv.ts";

export type CliCommand = "install" | "update" | "remove" | "propose";

const CLI_COMMANDS = new Set<CliCommand>(["install", "update", "remove", "propose"]);

export class UnknownCommandError extends Error {
  readonly command: string;

  constructor(command: string) {
    super(`Unknown command: ${command}`);
    this.name = "UnknownCommandError";
    this.command = command;
  }
}

export interface ParsedCliArgs {
  command?: CliCommand;
  skills: string[];
  technologies: string[];
  rules: string[];
  docs: string[];
  interactive: boolean;
  yes: boolean;
  all: boolean;
  help: boolean;
  target: string;
  source?: string;
  catalog?: string;
  agent?: AgentTarget;
}

export function parseArgs(argv: readonly string[]): ParsedCliArgs {
  const { flags, positionals } = tokenize(argv);
  const help = flags.help !== undefined || flags.h !== undefined;
  const command = resolveCommand(positionals, flags, help);
  const skills = splitCsv(flags.skills);
  const technologies = splitCsv(flags.technologies);
  const rules = splitCsv(flags.rules);
  const docs = splitCsv(flags.docs);
  const hasInstallSelectionFlags =
    flags.skills !== undefined ||
    flags.technologies !== undefined ||
    flags.rules !== undefined ||
    flags.docs !== undefined;
  const hasMutationSelectionFlags =
    flags.skills !== undefined || flags.rules !== undefined || flags.all !== undefined;
  const parsed: ParsedCliArgs = {
    skills,
    technologies,
    rules,
    docs,
    interactive:
      command === "update" || command === "remove" || command === "propose"
        ? !hasMutationSelectionFlags
        : !hasInstallSelectionFlags,
    yes: flags.yes !== undefined,
    all: flags.all !== undefined,
    help,
    target: flags.target ?? process.cwd(),
  };
  if (command) {
    parsed.command = command;
  }
  if (flags.source) {
    parsed.source = flags.source;
  }
  if (flags.catalog) {
    parsed.catalog = flags.catalog;
  }
  if (flags.agent !== undefined) {
    if (!isAgentTarget(flags.agent)) {
      throw new Error(`Unknown --agent: ${flags.agent}. Use cursor, claude, or other.`);
    }
    parsed.agent = flags.agent;
  }
  return parsed;
}

function resolveCommand(
  positionals: readonly string[],
  flags: Record<string, string | undefined>,
  help: boolean,
): CliCommand | undefined {
  const unknown = positionals.find((token) => !CLI_COMMANDS.has(token as CliCommand));
  if (unknown && !help) {
    throw new UnknownCommandError(unknown);
  }
  const command = positionals.find((token) => CLI_COMMANDS.has(token as CliCommand));
  if (command) {
    return command as CliCommand;
  }
  if (
    flags.skills !== undefined ||
    flags.technologies !== undefined ||
    flags.rules !== undefined ||
    flags.docs !== undefined
  ) {
    return "install";
  }
  return undefined;
}

function tokenize(argv: readonly string[]): {
  flags: Record<string, string | undefined>;
  positionals: string[];
} {
  const flags: Record<string, string | undefined> = {};
  const positionals: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "-h") {
      flags.h = "";
      continue;
    }
    if (!token?.startsWith("--")) {
      if (token) {
        positionals.push(token);
      }
      continue;
    }
    const key = token.slice(2);
    const next = argv[index + 1];
    if (next && !next.startsWith("--") && next !== "-h") {
      flags[key] = next;
      index += 1;
      continue;
    }
    flags[key] = "";
  }
  return { flags, positionals };
}
