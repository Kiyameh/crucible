import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRulesView, canAcknowledge, memoryRecordFor } from "../../tree/rules-viewer-model.mjs";

function rule(partial: Record<string, unknown>) {
  const filename = (partial.filename as string | undefined) ?? "extra.mdc";
  return {
    path: `kit/rules/${filename}`,
    filename,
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
    filename: "style.mdc",
    path: "kit/rules/style.mdc",
    scope: "glob",
    globs: ["notes/**/*.md"],
    headings: ["Style"],
    body: "---\nglobs: notes/**/*.md\n---\n\n# Style\n\nWrite clearly.\n",
  }),
  rule({
    filename: "hmac.mdc",
    path: "kit/rules/auth/hmac.mdc",
    scope: "glob",
    globs: ["src/auth/**"],
    headings: ["HMAC"],
    body: "---\nglobs: src/auth/**\n---\n\n# HMAC\n\nVerify signatures.\n",
  }),
  rule({
    filename: "typing.mdc",
    path: "kit/rules/typing.mdc",
    alwaysApply: true,
    scope: "always",
    headings: ["Typing", "Guards"],
    body: "---\nalwaysApply: true\n---\n\n# Typing\n\nNo any.\n\n# Guards\n\nReturn early.\n",
  }),
  rule({
    filename: "commits.mdc",
    path: "kit/rules/commits.mdc",
    alwaysApply: true,
    scope: "always",
    headings: ["Commits"],
    body: "---\nalwaysApply: true\n---\n\n# Commits\n\nAtomic.\n",
  }),
  rule({
    filename: "notes.mdc",
    path: "kit/rules/local/notes.mdc",
    scope: "unscoped",
    headings: ["Notes"],
    body: "---\nalwaysApply: false\n---\n\n# Notes\n\nManual only.\n",
  }),
];

test("buildRulesView orders by path and has no kind or baseCount", () => {
  const view = buildRulesView({ rules: sample, query: "", onlyAuto: false });
  assert.deepEqual(
    view.all.map((item) => item.path),
    [
      "kit/rules/auth/hmac.mdc",
      "kit/rules/commits.mdc",
      "kit/rules/local/notes.mdc",
      "kit/rules/style.mdc",
      "kit/rules/typing.mdc",
    ],
  );
  assert.equal("kind" in (view.all[0] ?? {}), false);
  assert.equal("baseCount" in view, false);
});

test("two files with the same filename stay distinct by path", () => {
  const view = buildRulesView({
    rules: [
      rule({ filename: "notes.md", path: "kit/rules/alpha/notes.md" }),
      rule({ filename: "notes.md", path: "kit/rules/beta/notes.md" }),
    ],
    query: "",
    onlyAuto: false,
  });
  assert.deepEqual(
    view.all.map((item) => item.path),
    ["kit/rules/alpha/notes.md", "kit/rules/beta/notes.md"],
  );
  assert.deepEqual(
    view.all.map((item) => item.filename),
    ["notes.md", "notes.md"],
  );
});

test("search matches filename glob headings and body; auto-only keeps always", () => {
  const byGlob = buildRulesView({ rules: sample, query: "src/auth", onlyAuto: false });
  assert.deepEqual(
    byGlob.cards.map((item) => item.filename),
    ["hmac.mdc"],
  );
  const byBody = buildRulesView({ rules: sample, query: "return early", onlyAuto: false });
  assert.deepEqual(
    byBody.cards.map((item) => item.filename),
    ["typing.mdc"],
  );
  const autoOnly = buildRulesView({ rules: sample, query: "", onlyAuto: true });
  assert.deepEqual(
    autoOnly.cards.map((item) => item.filename),
    ["commits.mdc", "typing.mdc"],
  );
  assert.equal(autoOnly.all.length, 5);
  const byName = buildRulesView({ rules: sample, query: "notes", onlyAuto: false });
  assert.deepEqual(
    byName.cards.map((item) => item.filename),
    ["notes.mdc", "style.mdc"],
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
  const typing = view.all.find((item) => item.filename === "typing.mdc");
  const style = view.all.find((item) => item.filename === "style.mdc");
  const notes = view.all.find((item) => item.filename === "notes.mdc");
  assert.equal(typing?.glob, "—");
  assert.equal(typing?.invokeLabel, "Auto-invoked");
  assert.equal(typing?.autoLabel, "alwaysApply: true");
  assert.equal(style?.glob, "notes/**/*.md");
  assert.equal(style?.invokeLabel, "Glob pattern");
  assert.equal(notes?.invokeLabel, "Manual");
  assert.equal(notes?.glob, "—");
});

test("sections split real markdown after frontmatter", () => {
  const view = buildRulesView({ rules: sample, query: "", onlyAuto: false });
  const typing = view.all.find((item) => item.filename === "typing.mdc");
  assert.deepEqual(
    typing?.sections.map((section) => section.title),
    ["Typing", "Guards"],
  );
  assert.equal(typing?.sections[0].body, "No any.");
  assert.equal(typing?.sections[1].body, "Return early.");
  assert.equal(typing?.summary, "No any.");
});

test("memoryRecordFor matches rule.path to record.locator and ignores other locators", () => {
  const records = [
    {
      id: "rule-style",
      locator: "kit/rules/style.mdc",
      projectId: "host",
      stale: true,
      orphan: false,
    },
    {
      id: "rule-other",
      locator: "kit/rules/typing.mdc",
      projectId: "host",
      stale: false,
      orphan: true,
    },
  ];
  const matched = memoryRecordFor("kit/rules/style.mdc", records);
  assert.equal(matched?.id, "rule-style");
  assert.equal(matched?.stale, true);
  assert.equal(memoryRecordFor("kit/rules/missing.mdc", records), null);
  assert.equal(memoryRecordFor("kit/rules/typing.mdc", records)?.id, "rule-other");
});

test("canAcknowledge is true only for stale non-orphan records", () => {
  assert.equal(canAcknowledge({ stale: true, orphan: false }), true);
  assert.equal(canAcknowledge({ stale: false, orphan: false }), false);
  assert.equal(canAcknowledge({ stale: true, orphan: true }), false);
  assert.equal(canAcknowledge(null), false);
});

test("empty rules yield empty lists and zero stats", () => {
  const view = buildRulesView({ rules: [], query: "", onlyAuto: false });
  assert.deepEqual(view.all, []);
  assert.deepEqual(view.cards, []);
  assert.equal(view.stats.fileCount, 0);
  assert.equal(view.stats.sectionCount, 0);
  assert.equal(view.stats.autoCount, 0);
});
