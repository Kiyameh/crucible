export const AGENT_TARGETS = ["cursor", "claude", "other"] as const;
export type AgentTarget = (typeof AGENT_TARGETS)[number];

export interface ParsedWhiteRoomArgs {
  help: boolean;
  target: string;
  agent?: AgentTarget;
}

export function isAgentTarget(value: unknown): value is AgentTarget {
  return typeof value === "string" && (AGENT_TARGETS as readonly string[]).includes(value);
}

export function parseArgs(argv: readonly string[]): ParsedWhiteRoomArgs {
  const flags = readFlags(argv);
  const parsed: ParsedWhiteRoomArgs = {
    help: flags.help !== undefined || flags.h !== undefined,
    target: flags.target ?? process.cwd(),
  };
  if (flags.agent !== undefined) {
    if (!isAgentTarget(flags.agent)) {
      throw new Error(`Unknown --agent: ${flags.agent}. Use cursor, claude, or other.`);
    }
    parsed.agent = flags.agent;
  }
  return parsed;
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
