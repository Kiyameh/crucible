import assert from "node:assert/strict";
import { test } from "node:test";
import { parseArgs } from "./parse-args.ts";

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
});

test("parseArgs defaults to an interactive setup with no skill flags", () => {
  const parsed = parseArgs([]);
  assert.equal(parsed.interactive, true);
  assert.deepEqual(parsed.skills, []);
  assert.deepEqual(parsed.technologies, []);
  assert.equal(parsed.help, false);
  assert.equal(parsed.yes, false);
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
