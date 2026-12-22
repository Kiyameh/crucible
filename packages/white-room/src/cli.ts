#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClackWizard } from "./clack-wizard.ts";
import { runCli } from "./run-cli.ts";
import { isWizardCancelled } from "./wizard-ui.ts";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

try {
  await runCli({
    argv: process.argv.slice(2),
    packageRoot,
    stdout: process.stdout,
    isTTY: process.stdin.isTTY === true,
    wizard: createClackWizard(),
  });
} catch (error: unknown) {
  if (isWizardCancelled(error)) {
    process.exitCode = 1;
  } else {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
  }
}
