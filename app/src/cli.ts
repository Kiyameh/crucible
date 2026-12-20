#!/usr/bin/env node
import { resolvePackageRoot } from "./package-root.ts";
import { runCli } from "./cli/run-cli.ts";

const packageRoot = resolvePackageRoot(import.meta.url);
const code = await runCli({
  argv: process.argv.slice(2),
  packageRoot,
  stdout: process.stdout,
  stderr: process.stderr,
});
process.exitCode = code;
