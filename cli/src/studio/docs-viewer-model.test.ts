import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildDocsView,
  parseGlossaryTerms,
} from "../../../template/.crucible/docs-viewer-model.mjs";

const glossaryMarkdown = `# Crucible

Harness language.

## Language

**Skill**:
A named workflow package.
_Avoid_: Plugin

**Rule**:
An always-on instruction file.
`;

const docs = {
  glossary: { path: "docs/GLOSSARY.md", updated: "2026-12-20" },
  specs: [
    {
      slug: "harness-inventory",
      path: "docs/specs/harness-inventory/spec.md",
      status: "draft",
      issues: [
        {
          filename: "01-read-installed-skills.md",
          path: "docs/specs/harness-inventory/issues/01-read-installed-skills.md",
        },
      ],
    },
  ],
  context: [
    { path: "docs/context/ecosystem/logo.svg" },
    { path: "docs/context/ecosystem/tech-stack.md" },
  ],
  adr: [{ path: "docs/adr/0001-folder-delivery.md", title: "Folder delivery" }],
};

test("buildDocsView groups glossary specs context markdown and adr", () => {
  const view = buildDocsView({ docs, glossaryMarkdown, query: "", dirFilter: null });
  assert.deepEqual(
    view.sidebar.map((item) => [item.id, item.count]),
    [
      ["glossary", 1],
      ["specs", 1],
      ["context", 1],
      ["adr", 1],
    ],
  );
  assert.equal(view.stats.docCount, 4);
  assert.equal(view.stats.termCount, 2);
  assert.equal(view.glossary?.path, "docs/GLOSSARY.md");
  assert.equal(view.groups.context[0].path, "docs/context/ecosystem/tech-stack.md");
});

test("parseGlossaryTerms reads knowledge-store terms and ignores unparseable files", () => {
  assert.deepEqual(
    parseGlossaryTerms(glossaryMarkdown).map((term) => term.term),
    ["Skill", "Rule"],
  );
  assert.deepEqual(parseGlossaryTerms("# Hello\n\nNo terms here.\n"), []);
});

test("search matches glossary terms spec slug and issue filenames", () => {
  const byTerm = buildDocsView({
    docs,
    glossaryMarkdown,
    query: "workflow package",
    dirFilter: null,
  });
  assert.equal(byTerm.showGlossary, true);
  assert.equal(byTerm.groups.specs.length, 0);
  const byIssue = buildDocsView({
    docs,
    glossaryMarkdown,
    query: "01-read-installed",
    dirFilter: null,
  });
  assert.equal(byIssue.showGlossary, false);
  assert.equal(byIssue.groups.specs[0].slug, "harness-inventory");
});

test("directory filter keeps one group and stats stay full", () => {
  const view = buildDocsView({
    docs,
    glossaryMarkdown,
    query: "",
    dirFilter: "adr",
  });
  assert.equal(view.showGlossary, false);
  assert.equal(view.groups.specs.length, 0);
  assert.equal(view.groups.adr.length, 1);
  assert.equal(view.stats.docCount, 4);
});

test("missing docs yield empty groups and zero stats", () => {
  const view = buildDocsView({
    docs: { glossary: null, specs: [], context: [], adr: [] },
    glossaryMarkdown,
    query: "",
    dirFilter: null,
  });
  assert.equal(view.sidebar.length, 0);
  assert.equal(view.showGlossary, false);
  assert.equal(view.stats.docCount, 0);
  assert.equal(view.stats.termCount, 0);
});
