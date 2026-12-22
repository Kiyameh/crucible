import { createClackWizard } from "./clack-wizard.ts";
import {
  assertProfileMatchesLockfile,
  profileOverlay,
  readResolvableLockfileAgent,
  readWhiteRoomConfigFile,
  writeWhiteRoomConfig,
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
}

export async function runCli(input: RunWhiteRoomCliInput): Promise<void> {
  const args = parseArgs(input.argv);
  if (args.help) {
    input.stdout.write(USAGE.endsWith("\n") ? USAGE : `${USAGE}\n`);
    return;
  }
  const isTTY = input.isTTY ?? process.stdin.isTTY === true;
  const wizard = input.wizard ?? createClackWizard();
  const overlay = await resolveOverlay({
    target: args.target,
    agent: args.agent,
    isTTY,
    wizard,
  });
  assertProfileMatchesLockfile(args.target, overlay.profile);
  installWhiteRoom({ packageRoot: input.packageRoot, target: args.target });
  writeWhiteRoomConfig(args.target, {
    version: 1,
    activeProjectId: "local",
    projects: [overlay],
  });
}

async function resolveOverlay(input: {
  target: string;
  agent: AgentTarget | undefined;
  isTTY: boolean;
  wizard: WhiteRoomWizard;
}) {
  if (input.agent !== undefined) {
    return profileOverlay(input.agent);
  }
  const existing = readWhiteRoomConfigFile(input.target);
  if (existing) {
    const active = existing.projects.find((project) => project.id === existing.activeProjectId);
    if (!active) {
      throw new Error(`Invalid White Room config: active project ${existing.activeProjectId} is missing`);
    }
    return active;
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
  return profileOverlay(choice.value);
}
