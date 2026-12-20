import path from "node:path";
import { loadCatalogFile } from "../catalog/load-catalog.ts";
import { installDashboard } from "../install/install-dashboard.ts";
import { serveDashboard } from "../serve/serve-dashboard.ts";
import { parseArgs } from "./parse-args.ts";
import { USAGE } from "./usage.ts";

export interface RunCliInput {
  argv: readonly string[];
  packageRoot: string;
  cwd?: string;
  stdout: { write(chunk: string): void };
  stderr: { write(chunk: string): void };
}

export async function runCli(input: RunCliInput): Promise<number> {
  try {
    const args = parseArgs(input.argv, input.cwd ?? process.cwd());
    if (args.help) {
      input.stdout.write(USAGE);
      return 0;
    }

    const target = path.resolve(args.target);
    if (args.mode === "install") {
      const dest = installDashboard({ target, packageRoot: input.packageRoot });
      input.stdout.write(`${dest}\n`);
      return 0;
    }

    const serveInput = {
      target,
      packageRoot: input.packageRoot,
      port: args.port,
      force: args.force,
      ...(args.catalog !== undefined ? { catalogPath: path.resolve(args.catalog) } : {}),
    };
    if (args.catalog !== undefined) {
      loadCatalogFile(path.resolve(args.catalog));
    }
    const server = await serveDashboard(serveInput);
    input.stdout.write(`${server.url}\n`);
    await waitForShutdown(server.close);
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    input.stderr.write(`${message}\n`);
    return 1;
  }
}

function waitForShutdown(close: () => Promise<void>): Promise<void> {
  return new Promise((resolve) => {
    const stop = (): void => {
      void close().finally(() => {
        resolve();
      });
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  });
}
