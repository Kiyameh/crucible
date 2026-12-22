import assert from "node:assert/strict";
import { test } from "node:test";
import { parseArgs, UnknownCommandError } from "./parse-args.ts";

test("parseArgs treats --skills and --technologies as a non-interactive install", () => {
  const parsed = parseArgs([
    "--skills",
    "conceptualize,implement",
    "--technologies",
    "react,css",
    "--target",
    "/tmp/project",
  ]);
  assert.deepEqual(parsed.skills, ["conceptualize", "implement"]);
  assert.deepEqual(parsed.technologies, ["react", "css"]);
  assert.equal(parsed.interactive, false);
  assert.equal(parsed.target, "/tmp/project");
  assert.equal(parsed.command, "install");
});

test("parseArgs treats --skills without a subcommand as install", () => {
  const parsed = parseArgs(["--skills", "conceptualize"]);
  assert.equal(parsed.command, "install");
  assert.equal(parsed.interactive, false);
});

test("parseArgs treats --technologies without a subcommand as install", () => {
  const parsed = parseArgs(["--technologies", "react"]);
  assert.equal(parsed.command, "install");
  assert.equal(parsed.interactive, false);
});

test("parseArgs selects install from the first positional command", () => {
  const parsed = parseArgs(["install", "--target", "/tmp/project"]);
  assert.equal(parsed.command, "install");
  assert.equal(parsed.interactive, true);
  assert.equal(parsed.target, "/tmp/project");
});

test("parseArgs keeps install flags after the install command", () => {
  const parsed = parseArgs(["install", "--skills", "conceptualize", "--yes"]);
  assert.equal(parsed.command, "install");
  assert.equal(parsed.interactive, false);
  assert.equal(parsed.yes, true);
  assert.deepEqual(parsed.skills, ["conceptualize"]);
});

test("parseArgs defaults to an interactive setup with no skill flags", () => {
  const parsed = parseArgs([]);
  assert.equal(parsed.command, undefined);
  assert.equal(parsed.interactive, true);
  assert.deepEqual(parsed.skills, []);
  assert.deepEqual(parsed.technologies, []);
  assert.deepEqual(parsed.rules, []);
  assert.deepEqual(parsed.docs, []);
  assert.equal(parsed.help, false);
  assert.equal(parsed.yes, false);
});

test("parseArgs treats --rules and --docs as a non-interactive install", () => {
  const parsed = parseArgs([
    "--rules",
    "clean-code,clean-workflow",
    "--docs",
    "ecosystem/repository,styling/theme",
  ]);
  assert.equal(parsed.command, "install");
  assert.equal(parsed.interactive, false);
  assert.deepEqual(parsed.rules, ["clean-code", "clean-workflow"]);
  assert.deepEqual(parsed.docs, ["ecosystem/repository", "styling/theme"]);
});

test("parseArgs rejects unknown commands including update, remove, and propose", () => {
  for (const command of ["update", "remove", "propose", "bogus"]) {
    assert.throws(
      () => parseArgs([command]),
      (error: unknown) => {
        assert.equal(error instanceof UnknownCommandError, true);
        assert.match(error instanceof Error ? error.message : "", new RegExp(command));
        return true;
      },
    );
  }
});

test("parseArgs does not treat help as an unknown command", () => {
  assert.equal(parseArgs(["update", "--help"]).help, true);
  assert.equal(parseArgs(["--help", "remove"]).help, true);
});

test("parseArgs sets yes for --yes", () => {
  const parsed = parseArgs(["--yes", "--skills", "conceptualize"]);
  assert.equal(parsed.yes, true);
  assert.equal(parsed.interactive, false);
});

test("parseArgs does not expose a studio flag", () => {
  const parsed = parseArgs(["--studio", "--skills", "conceptualize"]);
  assert.equal("studio" in parsed, false);
  assert.equal(parsed.interactive, false);
});

test("parseArgs sets help for --help and -h", () => {
  assert.equal(parseArgs(["--help"]).help, true);
  assert.equal(parseArgs(["-h"]).help, true);
});
