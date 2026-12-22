import os from "node:os";
import path from "node:path";
import { createClackWizard } from "./clack-wizard.ts";
import {
  assertProfileMatchesLockfile,
  defaultConfig,
  ensureHostAndUser,
  hostProject,
  readResolvableLockfileAgent,
  readWhiteRoomConfigFile,
  writeWhiteRoomConfig,
  type WhiteRoomConfig,
} from "./config.ts";
import { installWhiteRoom } from "./install-white-room.ts";
import type { AgentTarget } from "./parse-args.ts";
import { parseArgs } from "./parse-args.ts";
import { WizardCancelled, type WhiteRoomWizard } from "./wizard-ui.ts";

export const USAGE = `Usage: crucible-white-room [options]

Copy the Crucible dashboard into a project's .crucible/ folder.
Reinstall replaces that folder entirely, then writes .crucible/config.json.
An existing valid config is preserved unless --agent resets profile defaults.
This command does not start the server.
Start with: node .crucible/serve.mjs

Options:
  --target <dir>               Destination project directory (default: cwd)
  --agent cursor|claude|other  Skip the agent selector and set the layout profile
  -h, --help                   Show this help

Node 20 is required.
`;

const NON_TTY_AGENT =
  "Pass --agent cursor, --agent claude, or --agent other when there is no TTY.";

export interface RunWhiteRoomCliInput {
  argv: readonly string[];
  packageRoot: string;
  stdout: { write(chunk: string): void };
  isTTY?: boolean;
  wizard?: WhiteRoomWizard;
  homedir?: string;
}

export async function runCli(input: RunWhiteRoomCliInput): Promise<void> {
  const args = parseArgs(input.argv);
  if (args.help) {
    input.stdout.write(USAGE.endsWith("\n") ? USAGE : `${USAGE}\n`);
    return;
  }
  const isTTY = input.isTTY ?? process.stdin.isTTY === true;
  const wizard = input.wizard ?? createClackWizard();
  const homedir = input.homedir ?? os.homedir();
  const hostLabel = path.basename(path.resolve(args.target));
  const existing = readWhiteRoomConfigFile(args.target);
  const profile = await resolveHostProfile({
    existing,
    agent: args.agent,
    isTTY,
    wizard,
    target: args.target,
  });
  assertProfileMatchesLockfile(args.target, profile);
  installWhiteRoom({ packageRoot: input.packageRoot, target: args.target });
  writeWhiteRoomConfig(args.target, nextInstallConfig(existing, profile, args.agent, { homedir, hostLabel }));
}

function nextInstallConfig(
  existing: WhiteRoomConfig | undefined,
  profile: AgentTarget,
  agent: AgentTarget | undefined,
  options: { homedir: string; hostLabel: string },
): WhiteRoomConfig {
  if (!existing) {
    return defaultConfig(profile, options);
  }
  const preserved = ensureHostAndUser(existing, options);
  if (agent === undefined) {
    return preserved;
  }
  const currentHost = preserved.projects.find((project) => project.kind === "host");
  if (!currentHost) {
    throw new Error("Invalid White Room config: host project is missing");
  }
  const host = hostProject(agent, currentHost.label);
  return {
    version: 1,
    activeProjectId: preserved.activeProjectId,
    projects: [host, ...preserved.projects.slice(1)],
  };
}

async function resolveHostProfile(input: {
  existing: WhiteRoomConfig | undefined;
  agent: AgentTarget | undefined;
  isTTY: boolean;
  wizard: WhiteRoomWizard;
  target: string;
}): Promise<AgentTarget> {
  if (input.agent !== undefined) {
    return input.agent;
  }
  if (input.existing) {
    const host =
      input.existing.projects.find((project) => project.kind === "host") ?? input.existing.projects[0];
    if (!host) {
      throw new Error("Invalid White Room config: host project is missing");
    }
    return host.profile;
  }
  if (!input.isTTY) {
    throw new Error(NON_TTY_AGENT);
  }
  const locked = readResolvableLockfileAgent(input.target);
  const choice = await input.wizard.selectAgent(
    locked.present && locked.agentTarget !== undefined ? { initial: locked.agentTarget } : {},
  );
  if (choice.cancelled) {
    throw new WizardCancelled();
  }
  return choice.value;
}
