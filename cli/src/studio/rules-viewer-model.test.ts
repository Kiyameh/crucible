import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRulesView } from "../../../template/.crucible/rules-viewer-model.mjs";

function rule(partial: Record<string, unknown>) {
  return {
    filename: "extra.mdc",
    alwaysApply: false,
    globs: [] as string[],
    headings: [] as string[],
    body: "---\n---\n\n# Title\n\nBody\n",
    scope: "unscoped",
    ...partial,
  };
}

const sample = [
  rule({
    filename: "style-context.mdc",
    scope: "glob",
    globs: ["docs/**/*.md"],
    headings: ["Style"],
    body: "---\nglobs: docs/**/*.md\n---\n\n# Style\n\nWrite clearly.\n",
  }),
  rule({
    filename: "api-security.mdc",
    scope: "glob",
    globs: ["src/auth/**"],
    headings: ["HMAC"],
    body: "---\nglobs: src/auth/**\n---\n\n# HMAC\n\nVerify signatures.\n",
  }),
  rule({
    filename: "clean-code.mdc",
    alwaysApply: true,
    scope: "always",
    headings: ["Typing", "Guards"],
    body: "---\nalwaysApply: true\n---\n\n# Typing\n\nNo any.\n\n# Guards\n\nReturn early.\n",
  }),
  rule({
    filename: "clean-workflow.mdc",
    alwaysApply: true,
    scope: "always",
    headings: ["Commits"],
    body: "---\nalwaysApply: true\n---\n\n# Commits\n\nAtomic.\n",
  }),
  rule({
    filename: "local-notes.mdc",
    scope: "unscoped",
    headings: ["Notes"],
    body: "---\nalwaysApply: false\n---\n\n# Notes\n\nManual only.\n",
  }),
];

test("buildRulesView orders canonical base files then additional by filename", () => {
  const view = buildRulesView({ rules: sample, query: "", onlyAuto: false });
  assert.deepEqual(
    view.all.map((item) => item.filename),
    [
      "clean-code.mdc",
      "clean-workflow.mdc",
      "style-context.mdc",
      "api-security.mdc",
      "local-notes.mdc",
    ],
  );
  assert.deepEqual(
    view.all.map((item) => item.kind),
    ["base", "base", "base", "additional", "additional"],
  );
  assert.equal(view.baseCount, 3);
});

test("search matches filename glob headings and body; auto-only keeps always", () => {
  const byGlob = buildRulesView({ rules: sample, query: "src/auth", onlyAuto: false });
  assert.deepEqual(
    byGlob.cards.map((item) => item.filename),
    ["api-security.mdc"],
  );
  const byBody = buildRulesView({ rules: sample, query: "return early", onlyAuto: false });
  assert.deepEqual(
    byBody.cards.map((item) => item.filename),
    ["clean-code.mdc"],
  );
  const autoOnly = buildRulesView({ rules: sample, query: "", onlyAuto: true });
  assert.deepEqual(
    autoOnly.cards.map((item) => item.filename),
    ["clean-code.mdc", "clean-workflow.mdc"],
  );
  assert.equal(autoOnly.all.length, 5);
  const byName = buildRulesView({ rules: sample, query: "local-notes", onlyAuto: false });
  assert.deepEqual(
    byName.cards.map((item) => item.filename),
    ["local-notes.mdc"],
  );
});

test("stats ignore filters and count headings and auto-invoked files", () => {
  const view = buildRulesView({ rules: sample, query: "hmac", onlyAuto: true });
  assert.equal(view.stats.fileCount, 5);
  assert.equal(view.stats.sectionCount, 6);
  assert.equal(view.stats.autoCount, 2);
  assert.equal(view.cards.length, 0);
});

test("empty glob is an em dash and labels follow scope", () => {
  const view = buildRulesView({ rules: sample, query: "", onlyAuto: false });
  const clean = view.all.find((item) => item.filename === "clean-code.mdc");
  const style = view.all.find((item) => item.filename === "style-context.mdc");
  const notes = view.all.find((item) => item.filename === "local-notes.mdc");
  assert.equal(clean?.glob, "—");
  assert.equal(clean?.invokeLabel, "Auto-invoked");
  assert.equal(clean?.autoLabel, "alwaysApply: true");
  assert.equal(style?.glob, "docs/**/*.md");
  assert.equal(style?.invokeLabel, "Glob pattern");
  assert.equal(notes?.invokeLabel, "Manual");
  assert.equal(notes?.glob, "—");
});

test("sections split real markdown after frontmatter", () => {
  const view = buildRulesView({ rules: sample, query: "", onlyAuto: false });
  const clean = view.all.find((item) => item.filename === "clean-code.mdc");
  assert.deepEqual(
    clean?.sections.map((section) => section.title),
    ["Typing", "Guards"],
  );
  assert.equal(clean?.sections[0].body, "No any.");
  assert.equal(clean?.sections[1].body, "Return early.");
  assert.equal(clean?.summary, "No any.");
});

test("empty rules yield empty lists and zero stats", () => {
  const view = buildRulesView({ rules: [], query: "", onlyAuto: false });
  assert.deepEqual(view.all, []);
  assert.deepEqual(view.cards, []);
  assert.equal(view.stats.fileCount, 0);
  assert.equal(view.stats.sectionCount, 0);
  assert.equal(view.stats.autoCount, 0);
});
