import assert from "node:assert/strict";
import { test } from "node:test";
import {
  nextPreference,
  normalizePreference,
  resolveTheme,
} from "../../../template/.crucible/appearance.mjs";

test("normalizePreference maps missing and garbage to system", () => {
  assert.equal(normalizePreference(null), "system");
  assert.equal(normalizePreference(""), "system");
  assert.equal(normalizePreference("auto"), "system");
  assert.equal(normalizePreference("system"), "system");
  assert.equal(normalizePreference("light"), "light");
  assert.equal(normalizePreference("dark"), "dark");
});

test("resolveTheme follows the OS only when preference is system", () => {
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
  assert.equal(resolveTheme("light", true), "light");
  assert.equal(resolveTheme("dark", false), "dark");
});

test("resolveTheme treats garbage preference as system", () => {
  assert.equal(resolveTheme("nope", true), "dark");
  assert.equal(resolveTheme(undefined, false), "light");
});

test("nextPreference cycles system to dark to light to system", () => {
  assert.equal(nextPreference("system"), "dark");
  assert.equal(nextPreference("dark"), "light");
  assert.equal(nextPreference("light"), "system");
  assert.equal(nextPreference("nope"), "dark");
});
