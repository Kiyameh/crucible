import assert from "node:assert/strict";
import { test } from "node:test";
import { parseArgs } from "./parse-args.ts";

test("parseArgs defaults target to cwd", () => {
  assert.equal(parseArgs([]).target, process.cwd());
  assert.equal(parseArgs([]).help, false);
});

test("parseArgs reads --target", () => {
  assert.equal(parseArgs(["--target", "/tmp/project"]).target, "/tmp/project");
});

test("parseArgs sets help for --help and -h", () => {
  assert.equal(parseArgs(["--help"]).help, true);
  assert.equal(parseArgs(["-h"]).help, true);
});

test("parseArgs reads --agent", () => {
  assert.equal(parseArgs(["--agent", "claude"]).agent, "claude");
  assert.throws(() => parseArgs(["--agent", "windsurf"]), /--agent/);
});
