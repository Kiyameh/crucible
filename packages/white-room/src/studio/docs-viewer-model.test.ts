import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildDocsView,
  firstHeadingOrBasename,
} from "../../tree/docs-viewer-model.mjs";

const docs = [
  { path: "notes/README.md", updated: "2026-12-20" },
  { path: "notes/_inbox/idea.md" },
  { path: "notes/guides/install.md" },
  { path: "notes/guides/nested/deep.md" },
];

test("buildDocsView sidebar lists first-level files and folders with markdown", () => {
  const view = buildDocsView({ docs, docsRoot: "notes", query: "", dirFilter: null });
  assert.deepEqual(
    view.sidebar.map((item) => [item.id, item.kind, item.count]),
    [
      ["README.md", "file", 1],
      ["_inbox", "directory", 1],
      ["guides", "directory", 2],
    ],
  );
  assert.equal(view.stats.docCount, 4);
  assert.equal("termCount" in view.stats, false);
  assert.equal("glossary" in view, false);
});

test("empty first-level folder is absent and first-level markdown is its own entry", () => {
  const view = buildDocsView({
    docs: [{ path: "notes/README.md" }],
    docsRoot: "notes",
    query: "",
    dirFilter: null,
  });
  assert.deepEqual(
    view.sidebar.map((item) => item.id),
    ["README.md"],
  );
  assert.equal(view.sidebar.some((item) => item.id === "brand"), false);
});

test("folder filter restricts the tree to that subtree", () => {
  const view = buildDocsView({ docs, docsRoot: "notes", query: "", dirFilter: "guides" });
  assert.deepEqual(
    view.tree.map((node) => node.name),
    ["guides"],
  );
  const guides = view.tree[0];
  assert.equal(guides?.kind, "directory");
  assert.deepEqual(
    (guides?.children ?? []).map((node) => node.name),
    ["nested", "install.md"],
  );
});

test("first-level file filter selects that path", () => {
  const view = buildDocsView({ docs, docsRoot: "notes", query: "", dirFilter: "README.md" });
  assert.equal(view.selectPath, "notes/README.md");
  assert.deepEqual(
    view.tree.map((node) => node.path),
    ["notes/README.md"],
  );
});

test("search matches path and basename", () => {
  const byPath = buildDocsView({ docs, docsRoot: "notes", query: "_inbox", dirFilter: null });
  assert.deepEqual(
    collectFiles(byPath.tree).map((node) => node.path),
    ["notes/_inbox/idea.md"],
  );
  const byName = buildDocsView({ docs, docsRoot: "notes", query: "install.md", dirFilter: null });
  assert.deepEqual(
    collectFiles(byName.tree).map((node) => node.path),
    ["notes/guides/install.md"],
  );
});

test("search matches a cached first heading", () => {
  const view = buildDocsView({
    docs,
    docsRoot: "notes",
    query: "kit notes",
    dirFilter: null,
    headingByPath: { "notes/README.md": "# Kit notes\n\nHello.\n" },
  });
  assert.deepEqual(
    collectFiles(view.tree).map((node) => node.path),
    ["notes/README.md"],
  );
});

test("listing titles use basename; preview title uses heading or basename", () => {
  const view = buildDocsView({ docs, docsRoot: "notes", query: "", dirFilter: "README.md" });
  assert.equal(view.tree[0]?.title, "README.md");
  assert.equal(firstHeadingOrBasename("# Kit notes\n\nHello.\n", "notes/README.md"), "Kit notes");
  assert.equal(firstHeadingOrBasename("no heading here\n", "notes/README.md"), "README.md");
});

test("missing docs yield empty tree and zero stats", () => {
  const view = buildDocsView({ docs: [], docsRoot: "notes", query: "", dirFilter: null });
  assert.equal(view.sidebar.length, 0);
  assert.deepEqual(view.tree, []);
  assert.equal(view.stats.docCount, 0);
});

function collectFiles(nodes) {
  const files = [];
  for (const node of nodes) {
    if (node.kind === "file") {
      files.push(node);
    } else {
      files.push(...collectFiles(node.children ?? []));
    }
  }
  return files;
}
