import { installWhiteRoom } from "./install-white-room.ts";
import { parseArgs } from "./parse-args.ts";

export const USAGE = `Usage: crucible-white-room [options]

Copy the Crucible dashboard into a project's .crucible/ folder.
Reinstall replaces that folder entirely. This command does not start the server.
Start with: node .crucible/serve.mjs

Options:
  --target <dir>  Destination project directory (default: cwd)
  -h, --help      Show this help

Node 20 is required.
`;

export interface RunWhiteRoomCliInput {
  argv: readonly string[];
  packageRoot: string;
  stdout: { write(chunk: string): void };
}

export function runCli(input: RunWhiteRoomCliInput): void {
  const args = parseArgs(input.argv);
  if (args.help) {
    input.stdout.write(USAGE.endsWith("\n") ? USAGE : `${USAGE}\n`);
    return;
  }
  installWhiteRoom({ packageRoot: input.packageRoot, target: args.target });
}
