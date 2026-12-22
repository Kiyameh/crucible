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

test("parseArgs selects update, remove, and propose from the first positional command", () => {
  assert.equal(parseArgs(["update"]).command, "update");
  assert.equal(parseArgs(["update"]).interactive, true);
  assert.equal(parseArgs(["update"]).all, false);
  assert.equal(parseArgs(["remove", "--target", "/tmp/project"]).command, "remove");
  assert.equal(parseArgs(["remove"]).interactive, true);
  assert.equal(parseArgs(["propose"]).command, "propose");
  assert.equal(parseArgs(["propose"]).interactive, true);
});

test("parseArgs treats update/remove selection flags as non-interactive", () => {
  const named = parseArgs(["update", "--skills", "conceptualize", "--rules", "clean-code"]);
  assert.equal(named.command, "update");
  assert.equal(named.interactive, false);
  assert.deepEqual(named.skills, ["conceptualize"]);
  assert.deepEqual(named.rules, ["clean-code"]);

  const all = parseArgs(["remove", "--all", "--yes"]);
  assert.equal(all.command, "remove");
  assert.equal(all.interactive, false);
  assert.equal(all.all, true);
  assert.equal(all.yes, true);

  const propose = parseArgs(["propose", "--skills", "conceptualize", "--yes"]);
  assert.equal(propose.command, "propose");
  assert.equal(propose.interactive, false);
  assert.equal(propose.yes, true);
  assert.deepEqual(propose.skills, ["conceptualize"]);
});

test("parseArgs does not treat --all without a command as install", () => {
  const parsed = parseArgs(["--all"]);
  assert.equal(parsed.command, undefined);
  assert.equal(parsed.all, true);
});

test("parseArgs rejects unknown commands", () => {
  assert.throws(
    () => parseArgs(["bogus"]),
    (error: unknown) => {
      assert.equal(error instanceof UnknownCommandError, true);
      assert.match(error instanceof Error ? error.message : "", /bogus/);
      return true;
    },
  );
});

test("parseArgs does not treat help as an unknown command", () => {
  assert.equal(parseArgs(["update", "--help"]).help, true);
  assert.equal(parseArgs(["--help", "remove"]).help, true);
  assert.equal(parseArgs(["propose", "--help"]).help, true);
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

test("parseArgs reads --agent", () => {
  assert.equal(parseArgs(["install", "--agent", "claude"]).agent, "claude");
  assert.throws(() => parseArgs(["install", "--agent", "windsurf"]), /--agent/);
});
