export interface ParsedCliArgs {
  skills: string[];
  technologies: string[];
  interactive: boolean;
  target: string;
  source?: string;
  catalog?: string;
}

export function parseArgs(argv: readonly string[]): ParsedCliArgs {
  const flags = readFlags(argv);
  const skills = splitCsv(flags.skills);
  const technologies = splitCsv(flags.technologies);
  const hasSelectionFlags = flags.skills !== undefined || flags.technologies !== undefined;
  const parsed: ParsedCliArgs = {
    skills,
    technologies,
    interactive: !hasSelectionFlags,
    target: flags.target ?? process.cwd(),
  };
  if (flags.source) {
    parsed.source = flags.source;
  }
  if (flags.catalog) {
    parsed.catalog = flags.catalog;
  }
  return parsed;
}

function readFlags(argv: readonly string[]): Record<string, string | undefined> {
  const flags: Record<string, string | undefined> = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token?.startsWith("--")) {
      continue;
    }
    const key = token.slice(2);
    const next = argv[index + 1];
    if (next && !next.startsWith("--")) {
      flags[key] = next;
      index += 1;
      continue;
    }
    flags[key] = "";
  }
  return flags;
}

function splitCsv(rawValue: string | undefined): string[] {
  if (!rawValue) {
    return [];
  }
  return rawValue
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}
