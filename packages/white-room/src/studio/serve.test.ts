import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { parseServeArgs, startStudioServer } from "../../tree/serve.mjs";

const LOOPBACK = "127.0.0.1";
const DEFAULT_PORT = 4320;
const FAKE_HOME = "/tmp/crucible-wr-fake-home";

test("parseServeArgs defaults to port 4320", () => {
  assert.equal(parseServeArgs([], {}).port, DEFAULT_PORT);
});

test("parseServeArgs uses --port over CRUCIBLE_STUDIO_PORT", () => {
  assert.equal(parseServeArgs(["--port", "4500"], { CRUCIBLE_STUDIO_PORT: "4400" }).port, 4500);
});

test("parseServeArgs uses CRUCIBLE_STUDIO_PORT when --port is absent", () => {
  assert.equal(parseServeArgs([], { CRUCIBLE_STUDIO_PORT: "4400" }).port, 4400);
});

test("parseServeArgs reads --target", () => {
  assert.equal(parseServeArgs(["--target", "/tmp/fixture"], {}).target, "/tmp/fixture");
});

test("parseServeArgs throws on an invalid --port", () => {
  assert.throws(() => parseServeArgs(["--port", "nope"], {}), /port/i);
});

test("parseServeArgs throws on an invalid CRUCIBLE_STUDIO_PORT", () => {
  assert.throws(() => parseServeArgs([], { CRUCIBLE_STUDIO_PORT: "0" }), /port/i);
});

test("startStudioServer fails when the port is taken", async () => {
  const blocker = createServer();
  await new Promise((resolve, reject) => {
    blocker.once("error", reject);
    blocker.listen({ host: LOOPBACK, port: 0 }, resolve);
  });
  const occupiedPort = (blocker.address() as { port: number }).port;
  try {
    await assert.rejects(
      () =>
        startStudioServer({
          port: occupiedPort,
          projectRoot: "/tmp",
          studioRoot: "/tmp",
        }),
      (error: unknown) => {
        assert.match(String(error), new RegExp(String(occupiedPort)));
        return true;
      },
    );
  } finally {
    await new Promise<void>((resolve, reject) => {
      blocker.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("startStudioServer listens on IPv4 loopback", async () => {
  const started = await startStudioServer({
    port: 0,
    projectRoot: "/tmp",
    studioRoot: "/tmp",
  });
  try {
    assert.equal(started.host, LOOPBACK);
    assert.notEqual(started.port, 0);
  } finally {
    await started.close();
  }
});

function writeFile(root: string, relativePath: string, contents: string): void {
  const fullPath = path.join(root, relativePath);
  mkdirSync(path.dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, contents);
}

async function studioRequest(
  projectRoot: string,
  studioRoot: string,
  urlPath: string,
  init?: RequestInit,
): Promise<{ status: number; contentType: string | null; body: string }> {
  const started = await startStudioServer({ port: 0, projectRoot, studioRoot, homedir: FAKE_HOME });
  try {
    const response = await fetch(`http://${started.host}:${started.port}${urlPath}`, init);
    return {
      status: response.status,
      contentType: response.headers.get("content-type"),
      body: await response.text(),
    };
  } finally {
    await started.close();
  }
}

test("GET /api/inventory returns the disk inventory JSON", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    writeFile(
      project,
      ".cursor/skills/config/setup-harness/SKILL.md",
      "---\nname: setup-harness\ndescription: always-on\n---\n# Skill\n",
    );
    writeFile(project, "docs/GLOSSARY.md", "# Glossary\n");
    const response = await studioRequest(project, project, "/api/inventory");
    assert.equal(response.status, 200);
    assert.match(response.contentType ?? "", /json/);
    assert.deepEqual(JSON.parse(response.body), {
      skills: [
        {
          name: "setup-harness",
          description: "always-on",
          path: ".cursor/skills/config/setup-harness",
        },
      ],
      rules: [],
      docs: [{ path: "docs/GLOSSARY.md" }],
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/file returns an allowed skill file", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    writeFile(project, ".cursor/skills/config/setup-harness/SKILL.md", "skill-body\n");
    const response = await studioRequest(
      project,
      project,
      `/api/file?path=${encodeURIComponent(".cursor/skills/config/setup-harness/SKILL.md")}`,
    );
    assert.equal(response.status, 200);
    assert.equal(response.body, "skill-body\n");
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/file forbids a file outside skills, rules, and docs", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    writeFile(project, "secret.txt", "nope\n");
    const response = await studioRequest(
      project,
      project,
      `/api/file?path=${encodeURIComponent("secret.txt")}`,
    );
    assert.equal(response.status, 403);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/file forbids a path that escapes the project", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    const response = await studioRequest(
      project,
      project,
      `/api/file?path=${encodeURIComponent("../secret.txt")}`,
    );
    assert.equal(response.status, 403);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/file forbids an absolute path", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    const response = await studioRequest(
      project,
      project,
      `/api/file?path=${encodeURIComponent("/etc/passwd")}`,
    );
    assert.equal(response.status, 403);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/file returns 404 for a missing allowed path", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    writeFile(project, "docs/GLOSSARY.md", "glossary-body\n");
    const response = await studioRequest(
      project,
      project,
      `/api/file?path=${encodeURIComponent("docs/missing.md")}`,
    );
    assert.equal(response.status, 404);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/file forbids a missing path query", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    const response = await studioRequest(project, project, "/api/file");
    assert.equal(response.status, 403);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/file forbids a symlink that leaves the allowed trees", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    writeFile(project, "secret.txt", "nope\n");
    mkdirSync(path.join(project, "docs"), { recursive: true });
    symlinkSync(path.join(project, "secret.txt"), path.join(project, "docs/leak.md"));
    const response = await studioRequest(
      project,
      project,
      `/api/file?path=${encodeURIComponent("docs/leak.md")}`,
    );
    assert.equal(response.status, 403);
    assert.equal(response.body.includes("nope"), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("non-GET requests are rejected", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    const response = await studioRequest(project, project, "/api/inventory", { method: "POST" });
    assert.equal(response.status, 405);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET / returns the studio HTML page", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  const parent = mkdtempSync(path.join(tmpdir(), "crucible-studio-static-"));
  const studio = path.join(parent, ".crucible");
  try {
    writeFile(
      studio,
      "index.html",
      "<!doctype html><title>Crucible</title><pre id=\"inventory\"></pre>\n",
    );
    const response = await studioRequest(project, studio, "/");
    assert.equal(response.status, 200);
    assert.match(response.contentType ?? "", /html/);
    assert.match(response.body, /Crucible/);
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(parent, { recursive: true, force: true });
  }
});

test("GET serves a file inside the studio directory", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  const parent = mkdtempSync(path.join(tmpdir(), "crucible-studio-static-"));
  const studio = path.join(parent, ".crucible");
  try {
    writeFile(studio, "marker.txt", "studio-static\n");
    const response = await studioRequest(project, studio, "/marker.txt");
    assert.equal(response.status, 200);
    assert.equal(response.body, "studio-static\n");
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(parent, { recursive: true, force: true });
  }
});

test("GET forbids a static path that leaves the studio directory", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  const parent = mkdtempSync(path.join(tmpdir(), "crucible-studio-static-"));
  const studio = path.join(parent, ".crucible");
  try {
    writeFile(studio, "index.html", "<!doctype html><title>Crucible</title>\n");
    writeFile(parent, "outside.txt", "outside\n");
    const response = await studioRequest(project, studio, `/${encodeURIComponent("../outside.txt")}`);
    assert.equal(response.status, 403);
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(parent, { recursive: true, force: true });
  }
});

test("shipped README documents start flags and API routes", () => {
  const readme = readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), "../../tree/README.md"),
    "utf8",
  );
  assert.match(readme, /node \.crucible\/serve\.mjs/);
  assert.match(readme, /--port/);
  assert.match(readme, /CRUCIBLE_STUDIO_PORT/);
  assert.match(readme, /--target/);
  assert.match(readme, /\/api\/inventory/);
  assert.match(readme, /\/api\/file/);
  assert.match(readme, /\/api\/config/);
  assert.match(readme, /\/api\/project/);
  assert.match(readme, /\/api\/projects/);
  assert.match(readme, /\/rules\.html/);
  assert.match(readme, /\/settings\.html/);
  assert.match(readme, /White Room/);
  assert.equal(readme.includes("--studio"), false);
});

const shippedStudio = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../tree",
);

test("GET /api/project uses package.json name", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    writeFile(project, "package.json", JSON.stringify({ name: "@acme/app" }));
    const response = await studioRequest(project, project, "/api/project");
    assert.equal(response.status, 200);
    assert.deepEqual(JSON.parse(response.body), { name: "@acme/app" });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/project uses the directory basename without package.json", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    const response = await studioRequest(project, project, "/api/project");
    assert.equal(response.status, 200);
    assert.deepEqual(JSON.parse(response.body), { name: path.basename(project) });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/project falls back to basename when package.json is invalid", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    writeFile(project, "package.json", "{");
    const response = await studioRequest(project, project, "/api/project");
    assert.equal(response.status, 200);
    assert.deepEqual(JSON.parse(response.body), { name: path.basename(project) });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

function currentNav(href: string): RegExp {
  if (href === "/") {
    return /href="\/"(?:\s|>)[^>]*aria-current="page"/;
  }
  return new RegExp(`href="${href}"[^>]*aria-current="page"`);
}

function assertChrome(body: string, currentHref: string): void {
  assert.match(body, /Crucible/);
  assert.match(body, /href="\/"/);
  assert.match(body, /href="\/rules\.html"/);
  assert.match(body, /href="\/docs\.html"/);
  assert.match(body, /href="\/settings\.html"/);
  assert.match(body, currentNav(currentHref));
  assert.match(body, /studio-logotipo/);
  assert.equal(body.includes('id="studio-host"'), false);
  assert.match(body, /id="studio-project"/);
  assert.match(body, /id="appearance-cycle"/);
  assert.equal(body.includes('id="appearance-light"'), false);
  assert.match(body, /harness_studio_appearance/);
  assert.match(body, /prefers-color-scheme/);
  assert.match(body, /Appearance: System/);
  assert.match(body, /border-primary/);
  assert.match(body, /<select id="studio-project"/);
  assert.match(body, /aria-label="Repositories"/);
  const headEnd = body.indexOf("</head>");
  const tailwind = body.indexOf('src="/vendor/tailwind.js"');
  assert.ok(tailwind !== -1 && tailwind < headEnd);
}

test("GET / is the Skills map chrome", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    const response = await studioRequest(project, shippedStudio, "/");
    assert.equal(response.status, 200);
    assertChrome(response.body, "/");
    assert.match(response.body, /id="skill-search"/);
    assert.match(response.body, /id="categories-grid"/);
    assert.equal(response.body.includes("id=\"phases-grid\""), false);
    assert.equal(response.body.includes("id=\"stack-grid\""), false);
    assert.match(response.body, /id="dependency-svg"/);
    assert.match(response.body, /Search skills/);
    assert.match(response.body, /id="stat-total-skills"/);
    assert.match(response.body, /id="stat-avg-rating"/);
    assert.equal(response.body.includes("id=\"stat-total-links\""), false);
    assert.equal(response.body.includes(">dependencies<"), false);
    assert.match(response.body, /id="skill-search-menu"/);
    assert.match(response.body, />By stars</);
    assert.match(response.body, />By uses</);
    assert.match(response.body, />By tag</);
    assert.match(response.body, /id="skill-search-uses"/);
    assert.match(response.body, /id="skill-search-uses"[^>]*type="number"/);
    assert.match(response.body, />at least</);
    assert.match(response.body, />times</);
    assert.match(response.body, /id="skill-search-menu"[^>]*left-1\/2/);
    assert.match(response.body, /id="skill-search-menu"[^>]*-translate-x-1\/2/);
    assert.match(response.body, /id="skill-search-stars"/);
    assert.match(response.body, /id="skill-search-tags"/);
    assert.equal(response.body.includes("Top rated"), false);
    assert.equal(response.body.includes("sort-rating-btn"), false);
    assert.match(response.body, /id="manage-categories-btn"/);
    assert.match(response.body, /Manage categories/);
    assert.match(response.body, /id="manage-relations-btn"/);
    assert.match(response.body, /Manage relations/);
    assert.ok(
      response.body.indexOf('id="manage-categories-btn"') <
        response.body.indexOf('id="manage-relations-btn"') &&
        response.body.indexOf('id="manage-relations-btn"') <
          response.body.indexOf('id="toggle-lines-btn"'),
    );
    assert.match(response.body, /id="toggle-lines-btn"/);
    assert.match(response.body, /id="toggle-lines-btn"[^>]*aria-label="Routes visible"/);
    assert.match(response.body, /id="toggle-lines-btn"[^>]*w-9 h-9/);
    assert.equal(response.body.includes("toggle-lines-label"), false);
    assert.equal(response.body.includes("Selection only"), false);
    assert.match(response.body, /id="add-category-panel"/);
    assert.match(response.body, /add-category-panel-inner/);
    assert.match(response.body, /id="heading-add-category"/);
    assert.match(response.body, />Add category</);
    assert.match(response.body, /id="add-category-cancel-btn"/);
    assert.match(response.body, />Cancel</);
    assert.match(response.body, /Ask your agent to categorize your skills/);
    assert.match(response.body, /id="agent-prompt-panel"/);
    assert.match(response.body, /id="hide-agent-prompt-btn"/);
    assert.match(response.body, />hide</);
    assert.match(response.body, /id="hide-agent-prompt-btn"[^>]*ml-gutter-md/);
    assert.match(response.body, /id="show-agent-prompt-btn"/);
    assert.match(response.body, /aria-label="Show agent prompt"/);
    assert.match(response.body, /id="show-agent-prompt-btn"[^>]*border-outline-variant/);
    assert.ok(
      response.body.indexOf('id="heading-add-category"') <
        response.body.indexOf('id="show-agent-prompt-btn"') &&
        response.body.indexOf('id="show-agent-prompt-btn"') <
          response.body.indexOf('id="add-category-cancel-btn"'),
    );
    assert.match(response.body, /id="copy-agent-prompt-btn"/);
    assert.match(response.body, /id="agent-prompt-text"/);
    assert.match(response.body, /id="suggested-categories-list"/);
    assert.match(response.body, /suggested-categories-list/);
    assert.match(response.body, /aria-label="Suggested categories"/);
    assert.match(response.body, /id="relation-delete-layer"/);
    assert.match(response.body, /id="relation-delete-layer"[^>]*z-50/);
    assert.match(response.body, /id="relation-toast"/);
    assert.match(response.body, /id="relation-toast"[^>]*role="status"/);
    assert.match(response.body, /id="relation-toast"[^>]*aria-live="polite"/);
    assert.match(response.body, /id="relation-toast-text"/);
    assert.match(response.body, /id="relation-toast-check"/);
    assert.match(response.body, /id="relation-toast-check"[^>]*check\.svg/);
    assert.match(response.body, /id="relation-toast-trash"/);
    assert.match(response.body, /id="relation-toast-trash"[^>]*trash\.svg/);
    assert.match(response.body, /id="add-relation-panel"/);
    assert.match(response.body, /add-relation-panel-inner/);
    assert.match(response.body, /id="heading-add-relation"/);
    assert.match(response.body, />Add relationships</);
    assert.match(response.body, /id="add-relation-cancel-btn"/);
    assert.match(response.body, /Ask your agent to relation your skills/);
    assert.match(response.body, /id="relation-agent-prompt-panel"/);
    assert.match(response.body, /id="hide-relation-agent-prompt-btn"/);
    assert.match(response.body, /id="show-relation-agent-prompt-btn"/);
    assert.match(response.body, /id="copy-relation-agent-prompt-btn"/);
    assert.match(response.body, /id="relation-agent-prompt-text"/);
    assert.ok(
      response.body.indexOf('id="heading-add-relation"') <
        response.body.indexOf('id="show-relation-agent-prompt-btn"') &&
        response.body.indexOf('id="show-relation-agent-prompt-btn"') <
          response.body.indexOf('id="add-relation-cancel-btn"'),
    );
    assert.ok(response.body.indexOf('id="add-category-panel"') < response.body.indexOf('id="add-relation-panel"'));
    assert.match(response.body, /id="add-category-form"/);
    assert.match(response.body, /id="new-cat-name"/);
    assert.match(response.body, /placeholder="My custom category"/);
    assert.match(response.body, /Create custom/);
    assert.match(response.body, /layers-linked\.svg/);
    assert.match(response.body, /id="add-category-form"[^>]*border-outline-variant/);
    assert.match(response.body, /Depends on/);
    assert.match(response.body, /id="tt-used-it-btn"/);
    assert.match(response.body, /id="tt-tag-row"/);
    assert.match(response.body, /aria-label="Skill tags"/);
    assert.match(response.body, /id="tt-add-tag-btn"/);
    assert.match(response.body, /\+ Add tag/);
    assert.match(response.body, /id="tt-score-control"/);
    assert.match(response.body, /id="tt-score-rate"/);
    assert.match(response.body, /id="tt-score-saved"/);
    assert.match(response.body, /id="tt-undo-btn"/);
    assert.match(response.body, /id="tt-acknowledge-btn"/);
    assert.match(response.body, /id="tt-memory-error"/);
    assert.match(response.body, /id="memory-status"/);
    assert.match(response.body, /I've used it!/);
    assert.match(response.body, /Rate it:/);
    assert.match(response.body, /Saved/);
    assert.match(response.body, />Undo</);
    assert.ok(response.body.indexOf('id="tt-tag-row"') < response.body.indexOf('id="tt-score-control"'));
    assert.equal(response.body.includes("tt-confirm-btn"), false);
    assert.equal(response.body.includes("tt-cancel-btn"), false);
    assert.equal(response.body.includes("tt-remove-last-btn"), false);
    assert.match(response.body, />Acknowledge</);
    assert.match(response.body, /fill="var\(--edge-depends\)"/);
    assert.equal(response.body.includes("#AC3400"), false);
    assert.equal(response.body.includes("Skills map will appear here."), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /rules.html is the Rules chrome", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    const response = await studioRequest(project, shippedStudio, "/rules.html");
    assert.equal(response.status, 200);
    assertChrome(response.body, "/rules.html");
    assert.match(response.body, /id="rule-search"/);
    assert.match(response.body, /id="filter-auto-btn"/);
    assert.match(response.body, /id="rules-cards-container"/);
    assert.equal([...response.body.matchAll(/col-span-6/g)].length, 2);
    assert.match(response.body, /id="inspector-title"/);
    assert.match(response.body, /id="sidebar-rule-files"/);
    assert.match(response.body, /id="insp-acknowledge-btn"/);
    assert.match(response.body, /id="insp-memory-error"/);
    assert.match(response.body, /id="memory-status"/);
    assert.match(response.body, /Search rules or globs/);
    assert.match(response.body, /Auto-invoked only/);
    assert.match(response.body, />Acknowledge</);
    assert.equal(response.body.includes('id="tt-tag-row"'), false);
    assert.equal(response.body.includes("Rules viewer will appear here."), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("docs page does not call memory APIs", () => {
  const html = readFileSync(path.join(shippedStudio, "docs.html"), "utf8");
  const script = readFileSync(path.join(shippedStudio, "docs-viewer.js"), "utf8");
  assert.equal(html.includes("/api/memory"), false);
  assert.equal(script.includes("/api/memory"), false);
});

test("skills and rules pages fetch memory and omit node:fs", () => {
  const skillsMap = readFileSync(path.join(shippedStudio, "skills-map.js"), "utf8");
  const rulesViewer = readFileSync(path.join(shippedStudio, "rules-viewer.js"), "utf8");
  assert.match(skillsMap, /\/api\/memory\/skills/);
  assert.match(skillsMap, /\/api\/memory\/categories/);
  assert.match(skillsMap, /\/api\/memory\/tags/);
  assert.match(skillsMap, /\/api\/memory\/dependencies/);
  assert.match(skillsMap, /crucible-source-change/);
  assert.match(skillsMap, /createCategory/);
  assert.match(skillsMap, /createDependency/);
  assert.match(skillsMap, /deleteDependency/);
  assert.match(
    skillsMap,
    /if \(!response\.ok\) \{\s*await throwHttpError\(response\);\s*\}\s*dependencyRecords = dependencyRecords.filter/,
  );
  assert.match(skillsMap, /if \(showDeleteHits && edge\.id\)/);
  assert.equal(skillsMap.includes("if (!previewOnly && showDeleteHits"), false);
  assert.match(skillsMap, /Remove relation/);
  assert.match(skillsMap, /w-4 h-4 p-0/);
  assert.equal(skillsMap.includes("w-5 h-5"), false);
  assert.match(skillsMap, /no longer depends on/);
  assert.match(skillsMap, /edgePathMidpoint\(/);
  assert.match(skillsMap, /relation-delete-layer/);
  assert.match(skillsMap, /linkingFromPath/);
  assert.match(skillsMap, /link-preview-path/);
  assert.match(
    skillsMap,
    /const focusPath = linkingFromPath \? null : \(hoveredPath \|\| selectedPath\)/,
  );
  assert.match(skillsMap, /RELATION_TOAST_MS/);
  assert.match(skillsMap, /depends on/);
  assert.match(skillsMap, /no longer depends on/);
  assert.match(skillsMap, /relation-toast-text/);
  assert.match(skillsMap, /relation-toast-check/);
  assert.match(skillsMap, /relation-toast-trash/);
  assert.match(skillsMap, /relationToastTrash\.hidden = !removed/);
  assert.equal(skillsMap.includes("[${fromName}]"), false);
  assert.equal(skillsMap.includes("updateCategory"), false);
  assert.match(skillsMap, /deleteCategory/);
  assert.match(skillsMap, /Sure\?/);
  assert.match(skillsMap, /from "\/vendor\/sortable\.esm\.js"/);
  assert.match(skillsMap, /Sortable\.create/);
  assert.match(skillsMap, /setCategory/);
  assert.match(skillsMap, /clearCategory/);
  assert.match(skillsMap, /createTag/);
  assert.match(skillsMap, /addEventListener\("focusout"/);
  assert.match(skillsMap, /addTag/);
  assert.match(skillsMap, /removeTag/);
  assert.equal(skillsMap.includes("deleteTag"), false);
  assert.match(skillsMap, /appendScore/);
  assert.match(skillsMap, /removeLastScore/);
  assert.match(skillsMap, /SCORE_ERROR_MS/);
  assert.match(skillsMap, /history.replaceState/);
  assert.equal(skillsMap.includes("stat-total-links"), false);
  assert.match(skillsMap, /skill-search-menu/);
  assert.match(skillsMap, /commitSearch\(`rating:\$\{/);
  assert.match(skillsMap, /\/icons\/heart-filled\.svg/);
  assert.match(skillsMap, /commitSearch\(`used:\$\{/);
  assert.match(skillsMap, /commitSearch\(`tag:\$\{/);
  assert.match(skillsMap, /tag:\$\{tag\.label\}/);
  assert.match(skillsMap, /tagLabels/);
  assert.match(skillsMap, /popstate/);
  assert.match(skillsMap, /searchParams.get\("search"\)/);
  assert.equal(skillsMap.includes("sortByRating"), false);
  assert.equal(skillsMap.includes("sort-rating-btn"), false);
  assert.match(skillsMap, /harness_studio_agent_prompt_hidden/);
  assert.match(skillsMap, /harness_studio_relation_agent_prompt_hidden/);
  assert.match(skillsMap, /showStudioHelp/);
  assert.match(skillsMap, /Drag a skill onto a category column/);
  assert.match(skillsMap, /id: "manage-relations"/);
  assert.match(skillsMap, /Click a skill, then the skill it depends on/);
  assert.match(
    skillsMap,
    /function drawDependencyEdges\(previewOnly = false\) \{\s*if \(\s*isAddCategoryPanelOpen\(\) \|\|\s*categoryPanelAnimating\s*\)/,
  );
  assert.match(skillsMap, /drawDependencyEdges\(true\)/);
  assert.match(skillsMap, /dependencyEdgeGeometry\(/);
  assert.match(skillsMap, /isAddRelationPanelOpen\(\)/);
  assert.match(skillsMap, /showAllLines \|\| isAddRelationPanelOpen\(\)/);
  assert.match(skillsMap, /addCategoryPanel.addEventListener\("transitionend"/);
  assert.match(skillsMap, /grid-template-rows/);
  const chrome = readFileSync(path.join(shippedStudio, "chrome.js"), "utf8");
  const help = readFileSync(path.join(shippedStudio, "help.mjs"), "utf8");
  assert.match(chrome, /mountStudioHelpCard/);
  assert.match(help, /studio-help-card/);
  assert.match(help, /Hide help/);
  assert.equal(help.includes("Don't show again"), false);
  assert.match(help, /harness_studio_help_enabled/);
  assert.match(help, /harness_studio_help_dismissed/);
  assert.equal(help.includes("harness_studio_help_session"), false);
  assert.match(help, /studio-help-close-btn[\s\S]*hideStudioHelp\(\)/);
  assert.match(help, /studio-help-mute-btn[\s\S]*muteCurrent\(\)/);
  assert.equal(skillsMap.includes("harness_studio_votes_v1"), false);
  assert.equal(skillsMap.includes("harness_studio_votes_v2"), false);
  assert.equal(skillsMap.includes("node:fs"), false);
  assert.match(rulesViewer, /\/api\/memory\/rules/);
  assert.match(rulesViewer, /crucible-source-change/);
  assert.equal(rulesViewer.includes("node:fs"), false);
  assert.equal(skillsMap.includes("/api/memory/rules"), false);
  assert.equal(rulesViewer.includes("/api/memory/skills"), false);
});

test("GET /docs.html is the Docs chrome", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    const response = await studioRequest(project, shippedStudio, "/docs.html");
    assert.equal(response.status, 200);
    assertChrome(response.body, "/docs.html");
    assert.match(response.body, /id="doc-search"/);
    assert.match(response.body, /id="sidebar-dir-list"/);
    assert.match(response.body, /id="docs-tree"/);
    assert.equal([...response.body.matchAll(/col-span-6/g)].length, 2);
    assert.match(response.body, /id="heading-doc-files"/);
    assert.equal(response.body.includes("id=\"glossary-section\""), false);
    assert.equal(response.body.includes("glossary, specs, context"), false);
    assert.match(response.body, /id="preview-title"/);
    assert.match(response.body, /id="prev-toc"/);
    assert.match(response.body, /id="doc-inspector"/);
    assert.match(response.body, /id="expand-doc-btn"/);
    assert.match(response.body, /id="doc-modal"/);
    assert.match(response.body, /Search docs/);
    assert.match(response.body, /Expand/);
    assert.match(response.body, /View all/);
    assert.equal(response.body.includes('id="tt-tag-row"'), false);
    assert.equal(response.body.includes("Docs viewer will appear here."), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});
test("GET serves vendored svg and font MIME types", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    const svg = await studioRequest(project, shippedStudio, "/icons/heart.svg");
    assert.equal(svg.status, 200);
    assert.match(svg.contentType ?? "", /svg/);
    for (const name of ["sun.svg", "moon.svg", "device-desktop.svg", "logotipo.svg", "imagotipo.svg", "folder-plus.svg"]) {
      const icon = await studioRequest(project, shippedStudio, `/icons/${name}`);
      assert.equal(icon.status, 200);
      assert.match(icon.contentType ?? "", /svg/);
    }
    const css = await studioRequest(project, shippedStudio, "/chrome.css");
    assert.equal(css.status, 200);
    assert.match(css.body, /mask-size/);
    assert.match(css.body, /html\.dark/);
    assert.match(css.body, /@view-transition/);
    assert.match(css.body, /\.suggested-categories-list/);
    assert.match(css.body, /grid-auto-rows: 0/);
    assert.match(css.body, /#new-cat-name::placeholder/);
    assert.match(css.body, /#relation-delete-layer button:hover/);
    assert.match(css.body, /#relation-delete-layer button:hover[\s\S]*color-error/);
    const font = await studioRequest(project, shippedStudio, "/fonts/geist-400.woff2");
    assert.equal(font.status, 200);
    assert.match(font.contentType ?? "", /woff2/);
    const moduleFile = await studioRequest(project, shippedStudio, "/skills-map-model.mjs");
    assert.equal(moduleFile.status, 200);
    assert.match(moduleFile.contentType ?? "", /javascript/);
    const sortable = await studioRequest(project, shippedStudio, "/vendor/sortable.esm.js");
    assert.equal(sortable.status, 200);
    assert.match(sortable.contentType ?? "", /javascript/);
    assert.match(sortable.body, /Sortable 1\.15\.7/);
    assert.match(css.body, /\.category-skill-list/);
    assert.match(css.body, /#studio-help-card/);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

const claudeConfig = {
  version: 1,
  activeProjectId: "local",
  projects: [
    {
      id: "local",
      profile: "claude",
      skillsRoot: ".claude/skills",
      rulesRoot: ".claude/rules",
      docsRoot: "docs",
      skillsLayout: "flat",
      indexFile: "CLAUDE.md",
    },
  ],
};

test("GET /api/file allows configured index files and still forbids paths outside roots", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    writeFile(project, ".crucible/config.json", `${JSON.stringify(claudeConfig)}\n`);
    writeFile(project, "CLAUDE.md", "claude-index\n");
    writeFile(project, "AGENTS.md", "agents-index\n");
    writeFile(project, "secret.txt", "nope\n");
    const claude = await studioRequest(
      project,
      project,
      `/api/file?path=${encodeURIComponent("CLAUDE.md")}`,
    );
    assert.equal(claude.status, 200);
    assert.equal(claude.body, "claude-index\n");
    const agents = await studioRequest(
      project,
      project,
      `/api/file?path=${encodeURIComponent("AGENTS.md")}`,
    );
    assert.equal(agents.status, 200);
    assert.equal(agents.body, "agents-index\n");
    const outside = await studioRequest(
      project,
      project,
      `/api/file?path=${encodeURIComponent("secret.txt")}`,
    );
    assert.equal(outside.status, 403);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/file allows configured Claude skills and forbids unused Cursor roots", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    writeFile(project, ".crucible/config.json", `${JSON.stringify(claudeConfig)}\n`);
    writeFile(project, ".claude/skills/setup-harness/SKILL.md", "claude-body\n");
    writeFile(project, ".cursor/skills/config/setup-harness/SKILL.md", "cursor-body\n");
    const allowed = await studioRequest(
      project,
      project,
      `/api/file?path=${encodeURIComponent(".claude/skills/setup-harness/SKILL.md")}`,
    );
    assert.equal(allowed.status, 200);
    assert.equal(allowed.body, "claude-body\n");
    const forbidden = await studioRequest(
      project,
      project,
      `/api/file?path=${encodeURIComponent(".cursor/skills/config/setup-harness/SKILL.md")}`,
    );
    assert.equal(forbidden.status, 403);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/inventory is 500 when config JSON is invalid", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    writeFile(project, ".crucible/config.json", "{not json");
    const response = await studioRequest(project, project, "/api/inventory");
    assert.equal(response.status, 500);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/config returns cursor defaults when the file is missing", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    const response = await studioRequest(project, project, "/api/config");
    assert.equal(response.status, 200);
    const config = JSON.parse(response.body);
    assert.equal(config.projects[0].id, "host");
    assert.equal(config.projects[0].kind, "host");
    assert.equal(config.projects[0].profile, "cursor");
    assert.equal(config.projects[0].skillsRoot, ".cursor/skills");
    assert.equal(config.projects[1].id, "user");
    assert.equal(config.projects[1].kind, "user");
    assert.equal(config.projects[1].skillsRoot, "skills");
    assert.equal(existsSync(path.join(project, ".crucible", "config.json")), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/config is 500 when config JSON is invalid", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    writeFile(project, ".crucible/config.json", "{not json");
    const response = await studioRequest(project, project, "/api/config");
    assert.equal(response.status, 500);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PUT /api/config changing profile reapplies that profile defaults", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        version: 1,
        activeProjectId: "local",
        projects: [
          {
            id: "local",
            profile: "cursor",
            skillsRoot: "skills-custom",
            rulesRoot: ".cursor/rules",
            docsRoot: "docs",
            skillsLayout: "nested",
          },
        ],
      })}\n`,
    );
    const response = await studioRequest(project, project, "/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        version: 1,
        activeProjectId: "local",
        projects: [
          {
            id: "local",
            profile: "claude",
            skillsRoot: "ignored",
            rulesRoot: "ignored",
            docsRoot: "docs",
            skillsLayout: "nested",
          },
        ],
      }),
    });
    assert.equal(response.status, 200);
    const saved = JSON.parse(readFileSync(path.join(project, ".crucible", "config.json"), "utf8"));
    assert.equal(saved.projects[0].profile, "claude");
    assert.equal(saved.projects[0].skillsRoot, ".claude/skills");
    assert.equal("skillsLayout" in saved.projects[0], false);
    assert.equal(saved.projects[0].indexFile, "CLAUDE.md");
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PUT /api/config accepts a profile that disagrees with lockfile.agentTarget", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    writeFile(
      project,
      "crucible-lock.json",
      `${JSON.stringify({ catalogVersion: "1", agentTarget: "cursor", installed: [], failed: [] })}\n`,
    );
    const response = await studioRequest(project, project, "/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(claudeConfig),
    });
    assert.equal(response.status, 200);
    const saved = JSON.parse(readFileSync(path.join(project, ".crucible", "config.json"), "utf8"));
    assert.equal(saved.projects[0].profile, "claude");
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PUT /api/config succeeds when the lockfile is invalid", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    writeFile(project, "crucible-lock.json", "{not-json");
    const response = await studioRequest(project, project, "/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(claudeConfig),
    });
    assert.equal(response.status, 200);
    const saved = JSON.parse(readFileSync(path.join(project, ".crucible", "config.json"), "utf8"));
    assert.equal(saved.projects[0].profile, "claude");
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PUT /api/config allows custom roots with the same profile", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    const response = await studioRequest(project, project, "/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        version: 1,
        activeProjectId: "local",
        projects: [
          {
            id: "local",
            profile: "cursor",
            skillsRoot: "skills-custom",
            rulesRoot: ".cursor/rules",
            docsRoot: "docs",
            skillsLayout: "nested",
          },
        ],
      }),
    });
    assert.equal(response.status, 200);
    const saved = JSON.parse(readFileSync(path.join(project, ".crucible", "config.json"), "utf8"));
    assert.equal(saved.projects[0].skillsRoot, "skills-custom");
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /settings.html is the Settings chrome", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    const response = await studioRequest(project, shippedStudio, "/settings.html");
    assert.equal(response.status, 200);
    assert.match(response.body, /Crucible/);
    assert.match(response.body, /href="\/settings\.html"/);
    assert.match(response.body, currentNav("/settings.html"));
    assert.match(response.body, /id="settings-form"/);
    assert.match(response.body, /id="workspace-tabs"/);
    assert.match(response.body, /id="profile"/);
    assert.equal(response.body.includes("id=\"skillsLayout\""), false);
    assert.match(response.body, /id="userRoot"/);
    assert.match(response.body, /id="add-workspace-form"/);
    assert.match(response.body, /id="appearance-cycle"/);
    assert.match(response.body, /id="help-enabled-checkbox"/);
    assert.match(response.body, /Show help cards/);
    assert.match(response.body, /Repository config/);
    assert.match(response.body, /Crucible config/);
    assert.match(response.body, />Sources</);
    assert.match(response.body, />Metadata</);
    assert.match(response.body, /Stored metadata from/);
    assert.match(response.body, /Delete usage &amp; scores/);
    assert.match(response.body, /Delete categories/);
    assert.match(response.body, /Delete relations/);
    assert.match(response.body, /Delete tags/);
    assert.match(response.body, /id="reset-scores-skill"/);
    assert.match(response.body, /id="reset-scores-btn"/);
    assert.match(response.body, /id="metadata-stats"/);
    assert.match(response.body, /id="metadata-warning"/);
    assert.match(response.body, /\/icons\/heart\.svg/);
    assert.match(response.body, /\/icons\/numbers\.svg/);
    assert.match(response.body, /\/icons\/category\.svg/);
    assert.match(response.body, /\/icons\/affiliate\.svg/);
    assert.match(response.body, /\/icons\/tag\.svg/);
    assert.equal(response.body.includes("id=\"ws-form-title\""), false);
    assert.ok(
      response.body.indexOf("Repository config") < response.body.indexOf("Crucible config") &&
        response.body.indexOf("Sources") < response.body.indexOf("Metadata") &&
        response.body.indexOf("Metadata") < response.body.indexOf('id="remove-linked"') &&
        response.body.indexOf('id="remove-linked"') < response.body.indexOf(">Save<"),
    );
    assert.match(response.body, /lg:grid-cols-2/);
    assert.match(response.body, /<option value="all">All<\/option>/);
    assert.equal(response.body.includes("id=\"source-list\""), false);
    assert.equal(/[áéíóúñÁÉÍÓÚÑ]/.test(response.body), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("settings page can reset skill scores with double confirmation", () => {
  const script = readFileSync(path.join(shippedStudio, "settings.js"), "utf8");
  assert.match(script, /\/api\/memory\/skills/);
  assert.match(script, /"clearScores"/);
  assert.match(script, /=== "all"/);
  assert.match(script, /Delete usage & scores/);
  assert.match(script, /Confirm/);
  assert.equal(script.includes("Sure?"), false);
  assert.match(script, /clearTags/);
  assert.match(script, /clearDependencies/);
  assert.match(script, /metadata-warning/);
  assert.match(script, /reset-scores-btn/);
  assert.match(script, /reset-scores-skill/);
  assert.match(script, /kind === "user"/);
  assert.match(script, /localeCompare/);
});

async function withStudio(
  projectRoot: string,
  run: (request: (urlPath: string, init?: RequestInit) => Promise<{
    status: number;
    contentType: string | null;
    body: string;
  }>) => Promise<void>,
): Promise<void> {
  const started = await startStudioServer({
    port: 0,
    projectRoot,
    studioRoot: projectRoot,
    homedir: FAKE_HOME,
  });
  try {
    await run(async (urlPath, init) => {
      const response = await fetch(`http://${started.host}:${started.port}${urlPath}`, init);
      return {
        status: response.status,
        contentType: response.headers.get("content-type"),
        body: await response.text(),
      };
    });
  } finally {
    await started.close();
  }
}

function hostUserLinkedConfig(hostRoot: string, userRoot: string, linkedRoot: string) {
  return {
    version: 1,
    activeProjectId: "host",
    projects: [
      {
        id: "host",
        kind: "host",
        label: "Host",
        profile: "cursor",
        skillsRoot: ".cursor/skills",
        rulesRoot: ".cursor/rules",
        docsRoot: "docs",
        skillsLayout: "nested",
      },
      {
        id: "user",
        kind: "user",
        label: "User",
        profile: "cursor",
        skillsRoot: "skills",
        rulesRoot: "rules",
        docsRoot: "docs",
        skillsLayout: "nested",
        root: userRoot,
      },
      {
        id: "linked-clone",
        kind: "linked",
        label: "Clone",
        profile: "cursor",
        skillsRoot: ".cursor/skills",
        rulesRoot: ".cursor/rules",
        docsRoot: "docs",
        skillsLayout: "nested",
        root: linkedRoot,
      },
    ],
  };
}

test("GET /api/projects lists host, user, then linked by label", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "crucible-user-"));
  const linkedRoot = mkdtempSync(path.join(tmpdir(), "crucible-linked-"));
  try {
    writeFile(project, "package.json", JSON.stringify({ name: "@acme/app" }));
    writeFile(project, ".crucible/config.json", `${JSON.stringify(hostUserLinkedConfig(project, userRoot, linkedRoot))}\n`);
    const response = await studioRequest(project, project, "/api/projects");
    assert.equal(response.status, 200);
    assert.deepEqual(JSON.parse(response.body), {
      activeProjectId: "host",
      projects: [
        { id: "host", kind: "host", label: "@acme/app" },
        { id: "user", kind: "user", label: "User" },
        { id: "linked-clone", kind: "linked", label: "Clone" },
      ],
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
    rmSync(linkedRoot, { recursive: true, force: true });
  }
});

test("PATCH activeProjectId switches inventory to that source only", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "crucible-user-"));
  const linkedRoot = mkdtempSync(path.join(tmpdir(), "crucible-linked-"));
  try {
    writeFile(project, ".crucible/config.json", `${JSON.stringify(hostUserLinkedConfig(project, userRoot, linkedRoot))}\n`);
    writeFile(
      project,
      ".cursor/skills/config/host-skill/SKILL.md",
      "---\nname: host-skill\ndescription: host\n---\n",
    );
    writeFile(userRoot, "skills/user-skill/SKILL.md", "---\nname: user-skill\ndescription: user\n---\n");
    writeFile(
      linkedRoot,
      ".cursor/skills/config/linked-skill/SKILL.md",
      "---\nname: linked-skill\ndescription: linked\n---\n",
    );
    await withStudio(project, async (request) => {
      const linked = await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "linked-clone" }),
      });
      assert.equal(linked.status, 200);
      assert.equal(JSON.parse(linked.body).activeProjectId, "linked-clone");
      const linkedInventory = JSON.parse((await request("/api/inventory")).body);
      assert.deepEqual(
        linkedInventory.skills.map((skill: { name: string }) => skill.name),
        ["linked-skill"],
      );
      const user = await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "user" }),
      });
      assert.equal(user.status, 200);
      const userInventory = JSON.parse((await request("/api/inventory")).body);
      assert.deepEqual(
        userInventory.skills.map((skill: { name: string }) => skill.name),
        ["user-skill"],
      );
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
    rmSync(linkedRoot, { recursive: true, force: true });
  }
});

test("GET /api/file allows the active source and forbids other trees", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "crucible-user-"));
  const linkedRoot = mkdtempSync(path.join(tmpdir(), "crucible-linked-"));
  try {
    writeFile(project, ".crucible/config.json", `${JSON.stringify(hostUserLinkedConfig(project, userRoot, linkedRoot))}\n`);
    writeFile(project, ".cursor/skills/config/host-skill/SKILL.md", "host-body\n");
    writeFile(userRoot, "skills/user-skill/SKILL.md", "user-body\n");
    await withStudio(project, async (request) => {
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "user" }),
      });
      const allowed = await request(`/api/file?path=${encodeURIComponent("skills/user-skill/SKILL.md")}`);
      assert.equal(allowed.status, 200);
      assert.equal(allowed.body, "user-body\n");
      const hostPath = await request(
        `/api/file?path=${encodeURIComponent(".cursor/skills/config/host-skill/SKILL.md")}`,
      );
      assert.equal(hostPath.status, 403);
      const escaped = await request(`/api/file?path=${encodeURIComponent("../secret.txt")}`);
      assert.equal(escaped.status, 403);
      const home = await request(`/api/file?path=${encodeURIComponent(path.join(FAKE_HOME, "secret.txt"))}`);
      assert.equal(home.status, 403);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
    rmSync(linkedRoot, { recursive: true, force: true });
  }
});

test("missing linked root yields empty inventory 200", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "crucible-user-"));
  const missingLinked = path.join(tmpdir(), `crucible-missing-${Date.now()}`);
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify(hostUserLinkedConfig(project, userRoot, missingLinked))}\n`,
    );
    await withStudio(project, async (request) => {
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "linked-clone" }),
      });
      const inventory = await request("/api/inventory");
      assert.equal(inventory.status, 200);
      assert.deepEqual(JSON.parse(inventory.body), {
        skills: [],
        rules: [],
        docs: [],
      });
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
  }
});

test("Settings API cannot delete host or user and can delete linked", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "crucible-user-"));
  const linkedRoot = mkdtempSync(path.join(tmpdir(), "crucible-linked-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        ...hostUserLinkedConfig(project, userRoot, linkedRoot),
        activeProjectId: "linked-clone",
      })}\n`,
    );
    await withStudio(project, async (request) => {
      const hostDelete = await request("/api/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deleteProjectId: "host" }),
      });
      assert.equal(hostDelete.status, 400);
      const userDelete = await request("/api/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deleteProjectId: "user" }),
      });
      assert.equal(userDelete.status, 400);
      const linkedDelete = await request("/api/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deleteProjectId: "linked-clone" }),
      });
      assert.equal(linkedDelete.status, 200);
      const saved = JSON.parse(linkedDelete.body);
      assert.equal(saved.projects.some((item: { id: string }) => item.id === "linked-clone"), false);
      assert.equal(saved.activeProjectId, "host");
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
    rmSync(linkedRoot, { recursive: true, force: true });
  }
});

test("add linked rejects a duplicate of the host disk root", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  try {
    const response = await studioRequest(project, project, "/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addLinked: { label: "Same", root: project } }),
    });
    assert.equal(response.status, 400);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("add linked rejects a duplicate of the user root", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "crucible-user-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        version: 1,
        activeProjectId: "host",
        projects: [
          {
            id: "host",
            kind: "host",
            label: "Host",
            profile: "cursor",
            skillsRoot: ".cursor/skills",
            rulesRoot: ".cursor/rules",
            docsRoot: "docs",
            skillsLayout: "nested",
          },
          {
            id: "user",
            kind: "user",
            label: "User",
            profile: "cursor",
            skillsRoot: "skills",
            rulesRoot: "rules",
            docsRoot: "docs",
            skillsLayout: "nested",
            root: userRoot,
          },
        ],
      })}\n`,
    );
    const response = await studioRequest(project, project, "/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addLinked: { label: "User clone", root: userRoot } }),
    });
    assert.equal(response.status, 400);
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
  }
});

test("linked lockfile mismatch does not block profile change; user without lockfile can change profile", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "crucible-user-"));
  const linkedRoot = mkdtempSync(path.join(tmpdir(), "crucible-linked-"));
  try {
    writeFile(
      linkedRoot,
      "crucible-lock.json",
      `${JSON.stringify({ catalogVersion: "1", agentTarget: "cursor", installed: [], failed: [] })}\n`,
    );
    writeFile(project, ".crucible/config.json", `${JSON.stringify(hostUserLinkedConfig(project, userRoot, linkedRoot))}\n`);
    const mismatch = await studioRequest(project, project, "/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...hostUserLinkedConfig(project, userRoot, linkedRoot),
        projects: hostUserLinkedConfig(project, userRoot, linkedRoot).projects.map((item) =>
          item.id === "linked-clone" ? { ...item, profile: "claude" } : item,
        ),
      }),
    });
    assert.equal(mismatch.status, 200);
    const userChange = await studioRequest(project, project, "/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...hostUserLinkedConfig(project, userRoot, linkedRoot),
        projects: hostUserLinkedConfig(project, userRoot, linkedRoot).projects.map((item) =>
          item.id === "user" ? { ...item, profile: "claude" } : item,
        ),
      }),
    });
    assert.equal(userChange.status, 200);
    const saved = JSON.parse(userChange.body);
    const user = saved.projects.find((item: { id: string }) => item.id === "user");
    assert.equal(user.profile, "claude");
    assert.equal(user.skillsRoot, "skills");
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
    rmSync(linkedRoot, { recursive: true, force: true });
  }
});

test("stale linked lockfile mismatch does not block saving the user source", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "crucible-studio-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "crucible-user-"));
  const linkedRoot = mkdtempSync(path.join(tmpdir(), "crucible-linked-"));
  try {
    writeFile(
      linkedRoot,
      "crucible-lock.json",
      `${JSON.stringify({ catalogVersion: "1", agentTarget: "cursor", installed: [], failed: [] })}\n`,
    );
    const config = hostUserLinkedConfig(project, userRoot, linkedRoot);
    config.projects = config.projects.map((item) =>
      item.id === "linked-clone" ? { ...item, profile: "claude" } : item,
    );
    writeFile(project, ".crucible/config.json", `${JSON.stringify(config)}\n`);
    const userChange = await studioRequest(project, project, "/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...config,
        projects: config.projects.map((item) =>
          item.id === "user" ? { ...item, profile: "other" } : item,
        ),
      }),
    });
    assert.equal(userChange.status, 200);
    const saved = JSON.parse(userChange.body);
    const user = saved.projects.find((item: { id: string }) => item.id === "user");
    assert.equal(user.profile, "other");
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
    rmSync(linkedRoot, { recursive: true, force: true });
  }
});

const LANTERN_SKILL = `---
name: lantern
---

# Lantern
`;
const LANTERN_EDITED = `---
name: lantern
version: 2
---

# Lantern
`;
const SAFETY_RULE = `# Safety

Do not skip checks.
`;
const LANTERN_HASH = "ab6442c309b8f8e1356bec5a42c122aac15b7a1c39785c71e999f72ec6dec4dc";
const LANTERN_EDITED_HASH = "679fc34c7419cf1e72ac21978496ca0b5600427d5e43c91af4b9692af17c9d6e";
const SAFETY_HASH = "892b01526e5e78a0d83c7483282ef16c76545ff6171d7d306d02648a8c4a3bdc";
const MEMORY_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function writeKitOverlay(project: string, extra: Record<string, unknown> = {}): void {
  writeFile(
    project,
    ".crucible/config.json",
    `${JSON.stringify({
      version: 1,
      activeProjectId: "host",
      projects: [
        {
          id: "host",
          kind: "host",
          label: "Host",
          profile: "other",
          skillsRoot: "kit/skills",
          rulesRoot: "kit/rules",
          docsRoot: "notes",
        },
      ],
      ...extra,
    })}\n`,
  );
}

function memoryEnvelope(
  project: string,
  kind: "skills" | "rules" | "tags" | "categories" | "dependencies",
): {
  version: number;
  records: Record<string, Record<string, unknown>>;
} {
  return JSON.parse(readFileSync(path.join(project, `.crucible/memory/${kind}.json`), "utf8"));
}

test("GET /api/memory/skills mints records for the active project", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(project, "kit/skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    const response = await studioRequest(project, project, "/api/memory/skills");
    assert.equal(response.status, 200);
    assert.match(response.contentType ?? "", /json/);
    const body = JSON.parse(response.body);
    assert.equal(Array.isArray(body.records), true);
    assert.equal(body.records.length, 2);
    assert.deepEqual(
      body.records.map((record: { locator: string }) => record.locator),
      ["kit/skills/ops/beacon", "kit/skills/ops/lantern"],
    );
    for (const record of body.records) {
      assert.match(record.id, MEMORY_UUID_RE);
      assert.equal(record.projectId, "host");
      assert.equal(record.contentHash, LANTERN_HASH);
      assert.equal(record.authorId, "local");
      assert.equal(record.stale, false);
      assert.equal(record.orphan, false);
      assert.deepEqual(record.fields, {});
      assert.deepEqual(record.scores, []);
      assert.deepEqual(record.tagIds, []);
      assert.equal(record.categoryId, null);
      assert.deepEqual(memoryEnvelope(project, "skills").records[record.id].scores, []);
      assert.deepEqual(memoryEnvelope(project, "skills").records[record.id].tagIds, []);
      assert.equal(memoryEnvelope(project, "skills").records[record.id].categoryId, null);
      assert.equal("stale" in memoryEnvelope(project, "skills").records[record.id], false);
      assert.equal("orphan" in memoryEnvelope(project, "skills").records[record.id], false);
    }
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/memory/rules mints records for the active project", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/rules/team/safety.md", SAFETY_RULE);
    const response = await studioRequest(project, project, "/api/memory/rules");
    assert.equal(response.status, 200);
    const body = JSON.parse(response.body);
    assert.equal(body.records.length, 1);
    assert.equal(body.records[0].locator, "kit/rules/team/safety.md");
    assert.equal(body.records[0].contentHash, SAFETY_HASH);
    assert.equal(body.records[0].stale, false);
    assert.equal(body.records[0].orphan, false);
    assert.equal("scores" in body.records[0], false);
    assert.equal("scores" in memoryEnvelope(project, "rules").records[body.records[0].id], false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("second GET /api/memory/skills keeps the same id and contentHash", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const first = JSON.parse((await request("/api/memory/skills")).body).records[0];
      const second = JSON.parse((await request("/api/memory/skills")).body).records[0];
      assert.equal(second.id, first.id);
      assert.equal(second.contentHash, first.contentHash);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("edited skill is stale on GET and disk contentHash stays frozen", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const minted = JSON.parse((await request("/api/memory/skills")).body).records[0];
      writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_EDITED);
      const stale = JSON.parse((await request("/api/memory/skills")).body).records[0];
      assert.equal(stale.id, minted.id);
      assert.equal(stale.stale, true);
      assert.equal(stale.orphan, false);
      assert.equal(stale.contentHash, LANTERN_HASH);
      assert.equal(memoryEnvelope(project, "skills").records[minted.id].contentHash, LANTERN_HASH);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH acknowledge updates contentHash and returns stale false", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const minted = JSON.parse((await request("/api/memory/skills")).body).records[0];
      writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_EDITED);
      const patched = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: minted.id }),
      });
      assert.equal(patched.status, 200);
      const record = JSON.parse(patched.body);
      assert.equal(record.id, minted.id);
      assert.equal(record.contentHash, LANTERN_EDITED_HASH);
      assert.equal(record.stale, false);
      assert.equal(record.orphan, false);
      assert.equal(record.authorId, "local");
      assert.equal(memoryEnvelope(project, "skills").records[minted.id].contentHash, LANTERN_EDITED_HASH);
      assert.equal("stale" in memoryEnvelope(project, "skills").records[minted.id], false);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH appendScore appends 1-5 and updates authorId and updatedAt", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const minted = JSON.parse((await request("/api/memory/skills")).body).records[0];
      const patched = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: minted.id, op: "appendScore", value: 4 }),
      });
      assert.equal(patched.status, 200);
      const record = JSON.parse(patched.body);
      assert.deepEqual(record.scores, [4]);
      assert.equal(record.authorId, "local");
      assert.equal(record.updatedAt !== minted.updatedAt, true);
      assert.equal("mean" in record, false);
      const disk = memoryEnvelope(project, "skills").records[minted.id];
      assert.deepEqual(disk.scores, [4]);
      assert.equal("mean" in disk, false);
      const second = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: minted.id, op: "appendScore", value: 5 }),
      });
      assert.deepEqual(JSON.parse(second.body).scores, [4, 5]);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH appendScore rejects invalid values and extra fields without writing", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const minted = JSON.parse((await request("/api/memory/skills")).body).records[0];
      const bodies = [
        { id: minted.id, op: "appendScore" },
        { id: minted.id, op: "appendScore", value: 0 },
        { id: minted.id, op: "appendScore", value: 6 },
        { id: minted.id, op: "appendScore", value: 1.5 },
        { id: minted.id, op: "appendScore", value: 3, extra: true },
        { id: minted.id, op: "unknown" },
      ];
      for (const body of bodies) {
        const patched = await request("/api/memory/skills", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        assert.equal(patched.status, 400);
        assert.deepEqual(memoryEnvelope(project, "skills").records[minted.id].scores, []);
      }
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH removeLastScore pops the last score and empty list is 409", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const minted = JSON.parse((await request("/api/memory/skills")).body).records[0];
      await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: minted.id, op: "appendScore", value: 2 }),
      });
      await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: minted.id, op: "appendScore", value: 5 }),
      });
      const popped = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: minted.id, op: "removeLastScore" }),
      });
      assert.equal(popped.status, 200);
      assert.deepEqual(JSON.parse(popped.body).scores, [2]);
      assert.deepEqual(memoryEnvelope(project, "skills").records[minted.id].scores, [2]);
      const emptied = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: minted.id, op: "removeLastScore" }),
      });
      assert.equal(emptied.status, 200);
      assert.deepEqual(JSON.parse(emptied.body).scores, []);
      const empty = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: minted.id, op: "removeLastScore" }),
      });
      assert.equal(empty.status, 409);
      assert.deepEqual(memoryEnvelope(project, "skills").records[minted.id].scores, []);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH clearScores empties one skill even when already empty", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(project, "kit/skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const records = JSON.parse((await request("/api/memory/skills")).body).records;
      const lantern = records.find((record: { locator: string }) => record.locator.includes("lantern"));
      const beacon = records.find((record: { locator: string }) => record.locator.includes("beacon"));
      await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lantern.id, op: "appendScore", value: 4 }),
      });
      await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: beacon.id, op: "appendScore", value: 2 }),
      });
      const cleared = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lantern.id, op: "clearScores" }),
      });
      assert.equal(cleared.status, 200);
      assert.deepEqual(JSON.parse(cleared.body).scores, []);
      const envelope = memoryEnvelope(project, "skills");
      assert.deepEqual(envelope.records[lantern.id].scores, []);
      assert.deepEqual(envelope.records[beacon.id].scores, [2]);
      const again = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lantern.id, op: "clearScores" }),
      });
      assert.equal(again.status, 200);
      assert.deepEqual(JSON.parse(again.body).scores, []);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH clearScores without id empties every live skill", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(project, "kit/skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const records = JSON.parse((await request("/api/memory/skills")).body).records;
      for (const record of records) {
        await request("/api/memory/skills", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: record.id, op: "appendScore", value: 5 }),
        });
      }
      const cleared = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "clearScores" }),
      });
      assert.equal(cleared.status, 200);
      const envelope = memoryEnvelope(project, "skills");
      for (const record of records) {
        assert.deepEqual(envelope.records[record.id].scores, []);
      }
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH clearCategory, clearTags, and clearDependencies wipe selection or all live skills", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(project, "kit/skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const records = JSON.parse((await request("/api/memory/skills")).body).records;
      const lantern = records.find((record: { locator: string }) => record.locator.includes("lantern"));
      const beacon = records.find((record: { locator: string }) => record.locator.includes("beacon"));
      const category = JSON.parse(
        (
          await request("/api/memory/categories", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createCategory", label: "ops" }),
          })
        ).body,
      );
      const tag = JSON.parse(
        (
          await request("/api/memory/tags", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createTag", label: "core" }),
          })
        ).body,
      );
      for (const skill of [lantern, beacon]) {
        await request("/api/memory/skills", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: skill.id, op: "setCategory", categoryId: category.id }),
        });
        await request("/api/memory/skills", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: skill.id, op: "addTag", tagId: tag.id }),
        });
      }
      await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createDependency", fromId: lantern.id, toId: beacon.id }),
      });
      const oneTag = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lantern.id, op: "clearTags" }),
      });
      assert.equal(oneTag.status, 200);
      assert.deepEqual(JSON.parse(oneTag.body).tagIds, []);
      assert.deepEqual(memoryEnvelope(project, "skills").records[beacon.id].tagIds, [tag.id]);
      const allCats = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "clearCategory" }),
      });
      assert.equal(allCats.status, 200);
      assert.equal(memoryEnvelope(project, "skills").records[lantern.id].categoryId, null);
      assert.equal(memoryEnvelope(project, "skills").records[beacon.id].categoryId, null);
      const allTags = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "clearTags" }),
      });
      assert.equal(allTags.status, 200);
      assert.deepEqual(memoryEnvelope(project, "skills").records[beacon.id].tagIds, []);
      const clearedEdges = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "clearDependencies", skillId: lantern.id }),
      });
      assert.equal(clearedEdges.status, 200);
      assert.equal(Object.keys(memoryEnvelope(project, "dependencies").records).length, 0);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH score ops on an orphan are 409 and unknown id is 404", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const minted = JSON.parse((await request("/api/memory/skills")).body).records[0];
      rmSync(path.join(project, "kit/skills/ops/lantern"), { recursive: true, force: true });
      const append = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: minted.id, op: "appendScore", value: 3 }),
      });
      assert.equal(append.status, 409);
      const missing = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: "11111111-1111-4111-8111-111111111111",
          op: "appendScore",
          value: 3,
        }),
      });
      assert.equal(missing.status, 404);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH acknowledge op still acknowledges a non-orphan", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const minted = JSON.parse((await request("/api/memory/skills")).body).records[0];
      writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_EDITED);
      const patched = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: minted.id, op: "acknowledge" }),
      });
      assert.equal(patched.status, 200);
      assert.equal(JSON.parse(patched.body).stale, false);
      assert.deepEqual(JSON.parse(patched.body).scores, []);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH appendScore is allowed on a stale skill", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const minted = JSON.parse((await request("/api/memory/skills")).body).records[0];
      writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_EDITED);
      const patched = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: minted.id, op: "appendScore", value: 1 }),
      });
      assert.equal(patched.status, 200);
      const record = JSON.parse(patched.body);
      assert.deepEqual(record.scores, [1]);
      assert.equal(record.stale, true);
      assert.equal(record.contentHash, LANTERN_HASH);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH rules score ops are 400", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/rules/team/safety.md", SAFETY_RULE);
    await withStudio(project, async (request) => {
      const minted = JSON.parse((await request("/api/memory/rules")).body).records[0];
      const append = await request("/api/memory/rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: minted.id, op: "appendScore", value: 3 }),
      });
      assert.equal(append.status, 400);
      const remove = await request("/api/memory/rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: minted.id, op: "removeLastScore" }),
      });
      assert.equal(remove.status, 400);
      assert.equal("scores" in memoryEnvelope(project, "rules").records[minted.id], false);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH unknown id is 404", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      await request("/api/memory/skills");
      const missing = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: "11111111-1111-4111-8111-111111111111" }),
      });
      assert.equal(missing.status, 404);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET includes orphans and PATCH of an orphan is 409", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const minted = JSON.parse((await request("/api/memory/skills")).body).records[0];
      rmSync(path.join(project, "kit/skills/ops/lantern"), { recursive: true, force: true });
      const listed = JSON.parse((await request("/api/memory/skills")).body).records;
      assert.equal(listed.length, 1);
      assert.equal(listed[0].id, minted.id);
      assert.equal(listed[0].orphan, true);
      assert.equal(listed[0].stale, false);
      const patched = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: minted.id }),
      });
      assert.equal(patched.status, 409);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH invalid JSON is 400 and missing id is 400", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const invalid = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: "{",
      });
      assert.equal(invalid.status, 400);
      const missingId = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      assert.equal(missingId.status, 400);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("corrupt skills.json is 500 and the file bytes are unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    const corrupt = '{"version":1,"records":{';
    writeFile(project, ".crucible/memory/skills.json", corrupt);
    const response = await studioRequest(project, project, "/api/memory/skills");
    assert.equal(response.status, 500);
    assert.equal(readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"), corrupt);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /memory/skills.json and /memory/rules.json are forbidden as static files", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeFile(project, "memory/skills.json", '{"leaked":true}\n');
    writeFile(project, "memory/rules.json", '{"leaked":true}\n');
    writeFile(project, "memory/tags.json", '{"leaked":true}\n');
    writeFile(project, "memory/categories.json", '{"leaked":true}\n');
    writeFile(project, "memory/dependencies.json", '{"leaked":true}\n');
    const skills = await studioRequest(project, project, "/memory/skills.json");
    assert.equal(skills.status, 403);
    assert.equal(skills.body.includes("leaked"), false);
    const rules = await studioRequest(project, project, "/memory/rules.json");
    assert.equal(rules.status, 403);
    assert.equal(rules.body.includes("leaked"), false);
    const tags = await studioRequest(project, project, "/memory/tags.json");
    assert.equal(tags.status, 403);
    assert.equal(tags.body.includes("leaked"), false);
    const categories = await studioRequest(project, project, "/memory/categories.json");
    assert.equal(categories.status, 403);
    assert.equal(categories.body.includes("leaked"), false);
    const dependencies = await studioRequest(project, project, "/memory/dependencies.json");
    assert.equal(dependencies.status, 403);
    assert.equal(dependencies.body.includes("leaked"), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/inventory does not create memory files", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    const response = await studioRequest(project, project, "/api/inventory");
    assert.equal(response.status, 200);
    assert.equal(existsSync(path.join(project, ".crucible/memory")), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET memory with activeProjectId user does not rewrite host records", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "wr-memory-user-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        version: 1,
        activeProjectId: "host",
        projects: [
          {
            id: "host",
            kind: "host",
            label: "Host",
            profile: "other",
            skillsRoot: "kit/skills",
            rulesRoot: "kit/rules",
            docsRoot: "notes",
          },
          {
            id: "user",
            kind: "user",
            label: "User",
            profile: "other",
            skillsRoot: "skills",
            rulesRoot: "rules",
            docsRoot: "notes",
            root: userRoot,
          },
        ],
      })}\n`,
    );
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(userRoot, "skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const hostListed = JSON.parse((await request("/api/memory/skills")).body).records;
      assert.equal(hostListed.length, 1);
      assert.equal(hostListed[0].projectId, "host");
      const hostId = hostListed[0].id;
      const hostLocator = hostListed[0].locator;
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "user" }),
      });
      const userListed = JSON.parse((await request("/api/memory/skills")).body).records;
      assert.equal(userListed.every((record: { projectId: string }) => record.projectId === "user"), true);
      assert.equal(
        userListed.some((record: { locator: string }) => record.locator === hostLocator),
        false,
      );
      const disk = memoryEnvelope(project, "skills").records[hostId];
      assert.equal(disk.locator, hostLocator);
      assert.equal(disk.projectId, "host");
      assert.equal(disk.contentHash, LANTERN_HASH);
      const wrongProject = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: hostId }),
      });
      assert.equal(wrongProject.status, 404);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
  }
});

test("non-GET non-PATCH memory methods are 405 with Allow GET, PATCH", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    const started = await startStudioServer({
      port: 0,
      projectRoot: project,
      studioRoot: project,
      homedir: FAKE_HOME,
    });
    try {
      const response = await fetch(`http://${started.host}:${started.port}/api/memory/skills`, {
        method: "POST",
      });
      assert.equal(response.status, 405);
      assert.equal(response.headers.get("allow"), "GET, PATCH");
    } finally {
      await started.close();
    }
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/memory/tags lists active project tags sorted by label without minting skills", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(
      project,
      ".crucible/memory/tags.json",
      `${JSON.stringify({
        version: 1,
        records: {
          "11111111-1111-4111-8111-111111111111": {
            id: "11111111-1111-4111-8111-111111111111",
            projectId: "host",
            label: "zeta",
            authorId: "local",
            createdAt: "2026-12-24T00:00:00.000Z",
            updatedAt: "2026-12-24T00:00:00.000Z",
          },
          "22222222-2222-4222-8222-222222222222": {
            id: "22222222-2222-4222-8222-222222222222",
            projectId: "host",
            label: "alpha",
            authorId: "local",
            createdAt: "2026-12-24T00:00:00.000Z",
            updatedAt: "2026-12-24T00:00:00.000Z",
          },
          "33333333-3333-4333-8333-333333333333": {
            id: "33333333-3333-4333-8333-333333333333",
            projectId: "user",
            label: "beta",
            authorId: "local",
            createdAt: "2026-12-24T00:00:00.000Z",
            updatedAt: "2026-12-24T00:00:00.000Z",
          },
        },
      })}\n`,
    );
    const response = await studioRequest(project, project, "/api/memory/tags");
    assert.equal(response.status, 200);
    const body = JSON.parse(response.body);
    assert.deepEqual(
      body.records.map((record: { label: string; projectId: string }) => [record.label, record.projectId]),
      [
        ["alpha", "host"],
        ["zeta", "host"],
      ],
    );
    assert.equal("stale" in body.records[0], false);
    assert.equal("orphan" in body.records[0], false);
    assert.equal(existsSync(path.join(project, ".crucible/memory/skills.json")), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH createTag trims, mints UUID, rejects empty and duplicate labels", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    await withStudio(project, async (request) => {
      const created = await request("/api/memory/tags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createTag", label: "  Ops  " }),
      });
      assert.equal(created.status, 200);
      const tag = JSON.parse(created.body);
      assert.match(tag.id, MEMORY_UUID_RE);
      assert.equal(tag.label, "Ops");
      assert.equal(tag.projectId, "host");
      assert.equal(tag.authorId, "local");
      assert.equal(String(tag.createdAt).endsWith("Z"), true);
      assert.equal(tag.updatedAt, tag.createdAt);
      const empty = await request("/api/memory/tags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createTag", label: "   " }),
      });
      assert.equal(empty.status, 400);
      const duplicate = await request("/api/memory/tags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createTag", label: "ops" }),
      });
      assert.equal(duplicate.status, 409);
      assert.equal(Object.keys(memoryEnvelope(project, "tags").records).length, 1);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH updateTag renames and rejects empty, duplicate, and unknown ids", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    await withStudio(project, async (request) => {
      const first = JSON.parse(
        (
          await request("/api/memory/tags", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createTag", label: "alpha" }),
          })
        ).body,
      );
      const second = JSON.parse(
        (
          await request("/api/memory/tags", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createTag", label: "beta" }),
          })
        ).body,
      );
      const renamed = await request("/api/memory/tags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "updateTag", id: first.id, label: "  Gamma  " }),
      });
      assert.equal(renamed.status, 200);
      assert.equal(JSON.parse(renamed.body).label, "Gamma");
      assert.equal(JSON.parse(renamed.body).id, first.id);
      const empty = await request("/api/memory/tags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "updateTag", id: first.id, label: " " }),
      });
      assert.equal(empty.status, 400);
      const duplicate = await request("/api/memory/tags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "updateTag", id: first.id, label: "BETA" }),
      });
      assert.equal(duplicate.status, 409);
      const missing = await request("/api/memory/tags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "updateTag",
          id: "11111111-1111-4111-8111-111111111111",
          label: "delta",
        }),
      });
      assert.equal(missing.status, 404);
      const same = await request("/api/memory/tags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "updateTag", id: second.id, label: "beta" }),
      });
      assert.equal(same.status, 200);
      assert.equal(JSON.parse(same.body).updatedAt, second.updatedAt);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH deleteTag cascades tagIds only for the same projectId", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "wr-memory-user-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        version: 1,
        activeProjectId: "host",
        projects: [
          {
            id: "host",
            kind: "host",
            label: "Host",
            profile: "other",
            skillsRoot: "kit/skills",
            rulesRoot: "kit/rules",
            docsRoot: "notes",
          },
          {
            id: "user",
            kind: "user",
            label: "User",
            profile: "other",
            skillsRoot: "skills",
            rulesRoot: "rules",
            docsRoot: "notes",
            root: userRoot,
          },
        ],
      })}\n`,
    );
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(userRoot, "skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const hostTag = JSON.parse(
        (
          await request("/api/memory/tags", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createTag", label: "shared-name" }),
          })
        ).body,
      );
      const hostSkill = JSON.parse((await request("/api/memory/skills")).body).records[0];
      await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: hostSkill.id, op: "addTag", tagId: hostTag.id }),
      });
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "user" }),
      });
      const userTag = JSON.parse(
        (
          await request("/api/memory/tags", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createTag", label: "shared-name" }),
          })
        ).body,
      );
      const userSkill = JSON.parse((await request("/api/memory/skills")).body).records[0];
      await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: userSkill.id, op: "addTag", tagId: userTag.id }),
      });
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "host" }),
      });
      const deleted = await request("/api/memory/tags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "deleteTag", id: hostTag.id }),
      });
      assert.equal(deleted.status, 200);
      assert.equal(JSON.parse(deleted.body).id, hostTag.id);
      assert.equal(hostTag.id in memoryEnvelope(project, "tags").records, false);
      assert.equal(userTag.id in memoryEnvelope(project, "tags").records, true);
      assert.deepEqual(memoryEnvelope(project, "skills").records[hostSkill.id].tagIds, []);
      assert.deepEqual(memoryEnvelope(project, "skills").records[userSkill.id].tagIds, [userTag.id]);
      const missing = await request("/api/memory/tags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "deleteTag", id: userTag.id }),
      });
      assert.equal(missing.status, 404);
      assert.equal(userTag.id in memoryEnvelope(project, "tags").records, true);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
  }
});

test("GET tags after switching source leaves the other project catalog on disk", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "wr-memory-user-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        version: 1,
        activeProjectId: "host",
        projects: [
          {
            id: "host",
            kind: "host",
            label: "Host",
            profile: "other",
            skillsRoot: "kit/skills",
            rulesRoot: "kit/rules",
            docsRoot: "notes",
          },
          {
            id: "user",
            kind: "user",
            label: "User",
            profile: "other",
            skillsRoot: "skills",
            rulesRoot: "rules",
            docsRoot: "notes",
            root: userRoot,
          },
        ],
      })}\n`,
    );
    await withStudio(project, async (request) => {
      const hostTag = JSON.parse(
        (
          await request("/api/memory/tags", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createTag", label: "host-only" }),
          })
        ).body,
      );
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "user" }),
      });
      const listed = JSON.parse((await request("/api/memory/tags")).body).records;
      assert.equal(listed.length, 0);
      const disk = memoryEnvelope(project, "tags").records[hostTag.id];
      assert.equal(disk.label, "host-only");
      assert.equal(disk.projectId, "host");
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
  }
});

test("PATCH addTag and removeTag are idempotent and reject unknown or orphan skills", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const tag = JSON.parse(
        (
          await request("/api/memory/tags", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createTag", label: "ops" }),
          })
        ).body,
      );
      const skill = JSON.parse((await request("/api/memory/skills")).body).records[0];
      const added = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: skill.id, op: "addTag", tagId: tag.id }),
      });
      assert.equal(added.status, 200);
      assert.deepEqual(JSON.parse(added.body).tagIds, [tag.id]);
      const again = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: skill.id, op: "addTag", tagId: tag.id }),
      });
      assert.equal(again.status, 200);
      assert.equal(JSON.parse(again.body).updatedAt, JSON.parse(added.body).updatedAt);
      const unknownTag = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: skill.id,
          op: "addTag",
          tagId: "11111111-1111-4111-8111-111111111111",
        }),
      });
      assert.equal(unknownTag.status, 404);
      const removed = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: skill.id, op: "removeTag", tagId: tag.id }),
      });
      assert.equal(removed.status, 200);
      assert.deepEqual(JSON.parse(removed.body).tagIds, []);
      const removeAgain = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: skill.id, op: "removeTag", tagId: tag.id }),
      });
      assert.equal(removeAgain.status, 200);
      const missingSkill = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: "11111111-1111-4111-8111-111111111111",
          op: "addTag",
          tagId: tag.id,
        }),
      });
      assert.equal(missingSkill.status, 404);
      rmSync(path.join(project, "kit/skills/ops/lantern"), { recursive: true, force: true });
      const orphan = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: skill.id, op: "addTag", tagId: tag.id }),
      });
      assert.equal(orphan.status, 409);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH addTag of another project tag is 404 and rules tag ops are 400", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "wr-memory-user-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        version: 1,
        activeProjectId: "host",
        projects: [
          {
            id: "host",
            kind: "host",
            label: "Host",
            profile: "other",
            skillsRoot: "kit/skills",
            rulesRoot: "kit/rules",
            docsRoot: "notes",
          },
          {
            id: "user",
            kind: "user",
            label: "User",
            profile: "other",
            skillsRoot: "skills",
            rulesRoot: "rules",
            docsRoot: "notes",
            root: userRoot,
          },
        ],
      })}\n`,
    );
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(project, "kit/rules/team/safety.md", SAFETY_RULE);
    writeFile(userRoot, "skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const hostTag = JSON.parse(
        (
          await request("/api/memory/tags", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createTag", label: "ops" }),
          })
        ).body,
      );
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "user" }),
      });
      const userSkill = JSON.parse((await request("/api/memory/skills")).body).records[0];
      const cross = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: userSkill.id, op: "addTag", tagId: hostTag.id }),
      });
      assert.equal(cross.status, 404);
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "host" }),
      });
      const rule = JSON.parse((await request("/api/memory/rules")).body).records[0];
      const add = await request("/api/memory/rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: rule.id, op: "addTag", tagId: hostTag.id }),
      });
      assert.equal(add.status, 400);
      const remove = await request("/api/memory/rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: rule.id, op: "removeTag", tagId: hostTag.id }),
      });
      assert.equal(remove.status, 400);
      assert.equal("tagIds" in memoryEnvelope(project, "rules").records[rule.id], false);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
  }
});

test("corrupt tags.json is 500 and the file bytes are unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    const corrupt = '{"version":1,"records":{';
    writeFile(project, ".crucible/memory/tags.json", corrupt);
    const response = await studioRequest(project, project, "/api/memory/tags");
    assert.equal(response.status, 500);
    assert.equal(readFileSync(path.join(project, ".crucible/memory/tags.json"), "utf8"), corrupt);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("non-GET non-PATCH tags methods are 405 with Allow GET, PATCH", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    const started = await startStudioServer({
      port: 0,
      projectRoot: project,
      studioRoot: project,
      homedir: FAKE_HOME,
    });
    try {
      const response = await fetch(`http://${started.host}:${started.port}/api/memory/tags`, {
        method: "POST",
      });
      assert.equal(response.status, 405);
      assert.equal(response.headers.get("allow"), "GET, PATCH");
    } finally {
      await started.close();
    }
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/memory/categories lists active project categories sorted by label without minting skills", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(
      project,
      ".crucible/memory/categories.json",
      `${JSON.stringify({
        version: 1,
        records: {
          "11111111-1111-4111-8111-111111111111": {
            id: "11111111-1111-4111-8111-111111111111",
            projectId: "host",
            label: "zeta",
            authorId: "local",
            createdAt: "2026-12-24T00:00:00.000Z",
            updatedAt: "2026-12-24T00:00:00.000Z",
          },
          "22222222-2222-4222-8222-222222222222": {
            id: "22222222-2222-4222-8222-222222222222",
            projectId: "host",
            label: "alpha",
            authorId: "local",
            createdAt: "2026-12-24T00:00:00.000Z",
            updatedAt: "2026-12-24T00:00:00.000Z",
          },
          "33333333-3333-4333-8333-333333333333": {
            id: "33333333-3333-4333-8333-333333333333",
            projectId: "user",
            label: "beta",
            authorId: "local",
            createdAt: "2026-12-24T00:00:00.000Z",
            updatedAt: "2026-12-24T00:00:00.000Z",
          },
        },
      })}\n`,
    );
    const response = await studioRequest(project, project, "/api/memory/categories");
    assert.equal(response.status, 200);
    const body = JSON.parse(response.body);
    assert.deepEqual(
      body.records.map((record: { label: string; projectId: string }) => [record.label, record.projectId]),
      [
        ["alpha", "host"],
        ["zeta", "host"],
      ],
    );
    assert.equal("stale" in body.records[0], false);
    assert.equal("orphan" in body.records[0], false);
    assert.equal(existsSync(path.join(project, ".crucible/memory/skills.json")), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH createCategory trims, mints UUID, rejects empty and duplicate labels", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    await withStudio(project, async (request) => {
      const created = await request("/api/memory/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createCategory", label: "  Ops  " }),
      });
      assert.equal(created.status, 200);
      const category = JSON.parse(created.body);
      assert.match(category.id, MEMORY_UUID_RE);
      assert.equal(category.label, "Ops");
      assert.equal(category.projectId, "host");
      assert.equal(category.authorId, "local");
      assert.equal(String(category.createdAt).endsWith("Z"), true);
      assert.equal(category.updatedAt, category.createdAt);
      const empty = await request("/api/memory/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createCategory", label: "   " }),
      });
      assert.equal(empty.status, 400);
      const duplicate = await request("/api/memory/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createCategory", label: "ops" }),
      });
      assert.equal(duplicate.status, 409);
      assert.equal(Object.keys(memoryEnvelope(project, "categories").records).length, 1);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH updateCategory renames and rejects empty, duplicate, and unknown ids", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    await withStudio(project, async (request) => {
      const first = JSON.parse(
        (
          await request("/api/memory/categories", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createCategory", label: "alpha" }),
          })
        ).body,
      );
      const second = JSON.parse(
        (
          await request("/api/memory/categories", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createCategory", label: "beta" }),
          })
        ).body,
      );
      const renamed = await request("/api/memory/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "updateCategory", id: first.id, label: "  Gamma  " }),
      });
      assert.equal(renamed.status, 200);
      assert.equal(JSON.parse(renamed.body).label, "Gamma");
      assert.equal(JSON.parse(renamed.body).id, first.id);
      const empty = await request("/api/memory/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "updateCategory", id: first.id, label: " " }),
      });
      assert.equal(empty.status, 400);
      const duplicate = await request("/api/memory/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "updateCategory", id: first.id, label: "BETA" }),
      });
      assert.equal(duplicate.status, 409);
      const missing = await request("/api/memory/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "updateCategory",
          id: "11111111-1111-4111-8111-111111111111",
          label: "delta",
        }),
      });
      assert.equal(missing.status, 404);
      const same = await request("/api/memory/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "updateCategory", id: second.id, label: "beta" }),
      });
      assert.equal(same.status, 200);
      assert.equal(JSON.parse(same.body).updatedAt, second.updatedAt);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH deleteCategory nulls skill categoryId only for the same projectId", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "wr-memory-user-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        version: 1,
        activeProjectId: "host",
        projects: [
          {
            id: "host",
            kind: "host",
            label: "Host",
            profile: "other",
            skillsRoot: "kit/skills",
            rulesRoot: "kit/rules",
            docsRoot: "notes",
          },
          {
            id: "user",
            kind: "user",
            label: "User",
            profile: "other",
            skillsRoot: "skills",
            rulesRoot: "rules",
            docsRoot: "notes",
            root: userRoot,
          },
        ],
      })}\n`,
    );
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(userRoot, "skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const hostCategory = JSON.parse(
        (
          await request("/api/memory/categories", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createCategory", label: "shared-name" }),
          })
        ).body,
      );
      const hostSkill = JSON.parse((await request("/api/memory/skills")).body).records[0];
      await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: hostSkill.id, op: "setCategory", categoryId: hostCategory.id }),
      });
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "user" }),
      });
      const userCategory = JSON.parse(
        (
          await request("/api/memory/categories", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createCategory", label: "shared-name" }),
          })
        ).body,
      );
      const userSkill = JSON.parse((await request("/api/memory/skills")).body).records[0];
      await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: userSkill.id, op: "setCategory", categoryId: userCategory.id }),
      });
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "host" }),
      });
      const deleted = await request("/api/memory/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "deleteCategory", id: hostCategory.id }),
      });
      assert.equal(deleted.status, 200);
      assert.equal(JSON.parse(deleted.body).id, hostCategory.id);
      assert.equal(hostCategory.id in memoryEnvelope(project, "categories").records, false);
      assert.equal(userCategory.id in memoryEnvelope(project, "categories").records, true);
      assert.equal(memoryEnvelope(project, "skills").records[hostSkill.id].categoryId, null);
      assert.equal(memoryEnvelope(project, "skills").records[userSkill.id].categoryId, userCategory.id);
      const missing = await request("/api/memory/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "deleteCategory", id: userCategory.id }),
      });
      assert.equal(missing.status, 404);
      assert.equal(userCategory.id in memoryEnvelope(project, "categories").records, true);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
  }
});

test("GET categories after switching source leaves the other project catalog on disk", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "wr-memory-user-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        version: 1,
        activeProjectId: "host",
        projects: [
          {
            id: "host",
            kind: "host",
            label: "Host",
            profile: "other",
            skillsRoot: "kit/skills",
            rulesRoot: "kit/rules",
            docsRoot: "notes",
          },
          {
            id: "user",
            kind: "user",
            label: "User",
            profile: "other",
            skillsRoot: "skills",
            rulesRoot: "rules",
            docsRoot: "notes",
            root: userRoot,
          },
        ],
      })}\n`,
    );
    await withStudio(project, async (request) => {
      const hostCategory = JSON.parse(
        (
          await request("/api/memory/categories", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createCategory", label: "host-only" }),
          })
        ).body,
      );
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "user" }),
      });
      const listed = JSON.parse((await request("/api/memory/categories")).body).records;
      assert.equal(listed.length, 0);
      const disk = memoryEnvelope(project, "categories").records[hostCategory.id];
      assert.equal(disk.label, "host-only");
      assert.equal(disk.projectId, "host");
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
  }
});

test("PATCH setCategory and clearCategory are idempotent and reject unknown or orphan skills", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const category = JSON.parse(
        (
          await request("/api/memory/categories", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createCategory", label: "ops" }),
          })
        ).body,
      );
      const skill = JSON.parse((await request("/api/memory/skills")).body).records[0];
      const assigned = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: skill.id, op: "setCategory", categoryId: category.id }),
      });
      assert.equal(assigned.status, 200);
      assert.equal(JSON.parse(assigned.body).categoryId, category.id);
      const again = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: skill.id, op: "setCategory", categoryId: category.id }),
      });
      assert.equal(again.status, 200);
      assert.equal(JSON.parse(again.body).updatedAt, JSON.parse(assigned.body).updatedAt);
      const unknownCategory = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: skill.id,
          op: "setCategory",
          categoryId: "11111111-1111-4111-8111-111111111111",
        }),
      });
      assert.equal(unknownCategory.status, 404);
      const cleared = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: skill.id, op: "clearCategory" }),
      });
      assert.equal(cleared.status, 200);
      assert.equal(JSON.parse(cleared.body).categoryId, null);
      const clearAgain = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: skill.id, op: "clearCategory" }),
      });
      assert.equal(clearAgain.status, 200);
      assert.equal(JSON.parse(clearAgain.body).updatedAt, JSON.parse(cleared.body).updatedAt);
      const missingSkill = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: "11111111-1111-4111-8111-111111111111",
          op: "setCategory",
          categoryId: category.id,
        }),
      });
      assert.equal(missingSkill.status, 404);
      rmSync(path.join(project, "kit/skills/ops/lantern"), { recursive: true, force: true });
      const orphan = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: skill.id, op: "setCategory", categoryId: category.id }),
      });
      assert.equal(orphan.status, 409);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH setCategory of another project category is 404 and rules category ops are 400", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "wr-memory-user-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        version: 1,
        activeProjectId: "host",
        projects: [
          {
            id: "host",
            kind: "host",
            label: "Host",
            profile: "other",
            skillsRoot: "kit/skills",
            rulesRoot: "kit/rules",
            docsRoot: "notes",
          },
          {
            id: "user",
            kind: "user",
            label: "User",
            profile: "other",
            skillsRoot: "skills",
            rulesRoot: "rules",
            docsRoot: "notes",
            root: userRoot,
          },
        ],
      })}\n`,
    );
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(project, "kit/rules/team/safety.md", SAFETY_RULE);
    writeFile(userRoot, "skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const hostCategory = JSON.parse(
        (
          await request("/api/memory/categories", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "createCategory", label: "ops" }),
          })
        ).body,
      );
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "user" }),
      });
      const userSkill = JSON.parse((await request("/api/memory/skills")).body).records[0];
      const cross = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: userSkill.id, op: "setCategory", categoryId: hostCategory.id }),
      });
      assert.equal(cross.status, 404);
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "host" }),
      });
      const rule = JSON.parse((await request("/api/memory/rules")).body).records[0];
      const set = await request("/api/memory/rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: rule.id, op: "setCategory", categoryId: hostCategory.id }),
      });
      assert.equal(set.status, 400);
      const clear = await request("/api/memory/rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: rule.id, op: "clearCategory" }),
      });
      assert.equal(clear.status, 400);
      assert.equal("categoryId" in memoryEnvelope(project, "rules").records[rule.id], false);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
  }
});

test("corrupt categories.json is 500 and the file bytes are unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    const corrupt = '{"version":1,"records":{';
    writeFile(project, ".crucible/memory/categories.json", corrupt);
    const response = await studioRequest(project, project, "/api/memory/categories");
    assert.equal(response.status, 500);
    assert.equal(readFileSync(path.join(project, ".crucible/memory/categories.json"), "utf8"), corrupt);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("GET /api/memory/dependencies lists active project edges sorted by fromId then toId without minting skills", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(
      project,
      ".crucible/memory/dependencies.json",
      `${JSON.stringify({
        version: 1,
        records: {
          "11111111-1111-4111-8111-111111111111": {
            id: "11111111-1111-4111-8111-111111111111",
            projectId: "host",
            fromId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
            toId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            authorId: "local",
            createdAt: "2026-12-24T00:00:00.000Z",
            updatedAt: "2026-12-24T00:00:00.000Z",
          },
          "22222222-2222-4222-8222-222222222222": {
            id: "22222222-2222-4222-8222-222222222222",
            projectId: "host",
            fromId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            toId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
            authorId: "local",
            createdAt: "2026-12-24T00:00:00.000Z",
            updatedAt: "2026-12-24T00:00:00.000Z",
          },
          "33333333-3333-4333-8333-333333333333": {
            id: "33333333-3333-4333-8333-333333333333",
            projectId: "user",
            fromId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            toId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
            authorId: "local",
            createdAt: "2026-12-24T00:00:00.000Z",
            updatedAt: "2026-12-24T00:00:00.000Z",
          },
          "44444444-4444-4444-8444-444444444444": {
            id: "44444444-4444-4444-8444-444444444444",
            projectId: "host",
            fromId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            toId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
            authorId: "local",
            createdAt: "2026-12-24T00:00:00.000Z",
            updatedAt: "2026-12-24T00:00:00.000Z",
          },
        },
      })}\n`,
    );
    const response = await studioRequest(project, project, "/api/memory/dependencies");
    assert.equal(response.status, 200);
    const body = JSON.parse(response.body);
    assert.deepEqual(
      body.records.map((record: { id: string; projectId: string; fromId: string; toId: string }) => [
        record.fromId,
        record.toId,
        record.projectId,
        record.id,
      ]),
      [
        [
          "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          "host",
          "44444444-4444-4444-8444-444444444444",
        ],
        [
          "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
          "host",
          "22222222-2222-4222-8222-222222222222",
        ],
        [
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          "host",
          "11111111-1111-4111-8111-111111111111",
        ],
      ],
    );
    assert.equal("stale" in body.records[0], false);
    assert.equal("orphan" in body.records[0], false);
    assert.equal("locator" in body.records[0], false);
    assert.equal(existsSync(path.join(project, ".crucible/memory/skills.json")), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH createDependency mints UUID and rejects invalid, self-loop, unknown, and orphan skills", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(project, "kit/skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const skills = JSON.parse((await request("/api/memory/skills")).body).records as Array<{
        id: string;
        locator: string;
      }>;
      const lantern = skills.find((skill) => skill.locator.endsWith("/lantern"));
      const beacon = skills.find((skill) => skill.locator.endsWith("/beacon"));
      assert.equal(Boolean(lantern && beacon), true);
      const created = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createDependency", fromId: lantern?.id, toId: beacon?.id }),
      });
      assert.equal(created.status, 200);
      const edge = JSON.parse(created.body);
      assert.match(edge.id, MEMORY_UUID_RE);
      assert.equal(edge.projectId, "host");
      assert.equal(edge.fromId, lantern?.id);
      assert.equal(edge.toId, beacon?.id);
      assert.equal(edge.authorId, "local");
      assert.equal(String(edge.createdAt).endsWith("Z"), true);
      assert.equal(edge.updatedAt, edge.createdAt);
      const missingFields = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createDependency", fromId: lantern?.id }),
      });
      assert.equal(missingFields.status, 400);
      const invalidIds = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createDependency", fromId: "lantern", toId: "beacon" }),
      });
      assert.equal(invalidIds.status, 400);
      const selfLoop = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createDependency", fromId: lantern?.id, toId: lantern?.id }),
      });
      assert.equal(selfLoop.status, 400);
      const unknown = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "createDependency",
          fromId: lantern?.id,
          toId: "11111111-1111-4111-8111-111111111111",
        }),
      });
      assert.equal(unknown.status, 404);
      rmSync(path.join(project, "kit/skills/ops/beacon"), { recursive: true, force: true });
      const orphan = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createDependency", fromId: lantern?.id, toId: beacon?.id }),
      });
      assert.equal(orphan.status, 409);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH createDependency is idempotent per pair and allows cycles", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(project, "kit/skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const skills = JSON.parse((await request("/api/memory/skills")).body).records as Array<{
        id: string;
        locator: string;
      }>;
      const lantern = skills.find((skill) => skill.locator.endsWith("/lantern"));
      const beacon = skills.find((skill) => skill.locator.endsWith("/beacon"));
      const first = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createDependency", fromId: lantern?.id, toId: beacon?.id }),
      });
      assert.equal(first.status, 200);
      const firstEdge = JSON.parse(first.body);
      const duplicate = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createDependency", fromId: lantern?.id, toId: beacon?.id }),
      });
      assert.equal(duplicate.status, 200);
      const duplicateEdge = JSON.parse(duplicate.body);
      assert.equal(duplicateEdge.id, firstEdge.id);
      assert.equal(duplicateEdge.updatedAt, firstEdge.updatedAt);
      assert.equal(Object.keys(memoryEnvelope(project, "dependencies").records).length, 1);
      const reverse = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createDependency", fromId: beacon?.id, toId: lantern?.id }),
      });
      assert.equal(reverse.status, 200);
      const reverseEdge = JSON.parse(reverse.body);
      assert.equal(reverseEdge.id === firstEdge.id, false);
      assert.equal(Object.keys(memoryEnvelope(project, "dependencies").records).length, 2);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH createDependency mints missing live skills then validates", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(project, "kit/skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      assert.equal(existsSync(path.join(project, ".crucible/memory/skills.json")), false);
      const listed = JSON.parse((await request("/api/memory/skills")).body).records as Array<{
        id: string;
      }>;
      const fromId = listed[0]?.id;
      const toId = listed[1]?.id;
      writeFile(project, ".crucible/memory/skills.json", `${JSON.stringify({ version: 1, records: {} })}\n`);
      const created = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createDependency", fromId, toId }),
      });
      assert.equal(created.status, 404);
      const afterSync = JSON.parse((await request("/api/memory/skills")).body).records as Array<{
        id: string;
      }>;
      const liveCreate = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "createDependency",
          fromId: afterSync[0]?.id,
          toId: afterSync[1]?.id,
        }),
      });
      assert.equal(liveCreate.status, 200);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("PATCH deleteDependency removes the row and 404s unknown or other-project ids", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "wr-memory-user-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        version: 1,
        activeProjectId: "host",
        projects: [
          {
            id: "host",
            kind: "host",
            label: "Host",
            profile: "other",
            skillsRoot: "kit/skills",
            rulesRoot: "kit/rules",
            docsRoot: "notes",
          },
          {
            id: "user",
            kind: "user",
            label: "User",
            profile: "other",
            skillsRoot: "skills",
            rulesRoot: "rules",
            docsRoot: "notes",
            root: userRoot,
          },
        ],
      })}\n`,
    );
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(project, "kit/skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    writeFile(userRoot, "skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(userRoot, "skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const hostSkills = JSON.parse((await request("/api/memory/skills")).body).records as Array<{
        id: string;
      }>;
      const hostEdge = JSON.parse(
        (
          await request("/api/memory/dependencies", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              op: "createDependency",
              fromId: hostSkills[0]?.id,
              toId: hostSkills[1]?.id,
            }),
          })
        ).body,
      );
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "user" }),
      });
      const userSkills = JSON.parse((await request("/api/memory/skills")).body).records as Array<{
        id: string;
      }>;
      const userEdge = JSON.parse(
        (
          await request("/api/memory/dependencies", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              op: "createDependency",
              fromId: userSkills[0]?.id,
              toId: userSkills[1]?.id,
            }),
          })
        ).body,
      );
      const crossDelete = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "deleteDependency", id: hostEdge.id }),
      });
      assert.equal(crossDelete.status, 404);
      assert.equal(hostEdge.id in memoryEnvelope(project, "dependencies").records, true);
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "host" }),
      });
      const deleted = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "deleteDependency", id: hostEdge.id }),
      });
      assert.equal(deleted.status, 200);
      assert.equal(JSON.parse(deleted.body).id, hostEdge.id);
      assert.equal(hostEdge.id in memoryEnvelope(project, "dependencies").records, false);
      assert.equal(userEdge.id in memoryEnvelope(project, "dependencies").records, true);
      const missing = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "deleteDependency",
          id: "11111111-1111-4111-8111-111111111111",
        }),
      });
      assert.equal(missing.status, 404);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
  }
});

test("GET dependencies after switching source leaves the other project catalog on disk", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "wr-memory-user-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        version: 1,
        activeProjectId: "host",
        projects: [
          {
            id: "host",
            kind: "host",
            label: "Host",
            profile: "other",
            skillsRoot: "kit/skills",
            rulesRoot: "kit/rules",
            docsRoot: "notes",
          },
          {
            id: "user",
            kind: "user",
            label: "User",
            profile: "other",
            skillsRoot: "skills",
            rulesRoot: "rules",
            docsRoot: "notes",
            root: userRoot,
          },
        ],
      })}\n`,
    );
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(project, "kit/skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const hostSkills = JSON.parse((await request("/api/memory/skills")).body).records as Array<{
        id: string;
      }>;
      const hostEdge = JSON.parse(
        (
          await request("/api/memory/dependencies", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              op: "createDependency",
              fromId: hostSkills[0]?.id,
              toId: hostSkills[1]?.id,
            }),
          })
        ).body,
      );
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "user" }),
      });
      const listed = JSON.parse((await request("/api/memory/dependencies")).body).records;
      assert.equal(listed.length, 0);
      const disk = memoryEnvelope(project, "dependencies").records[hostEdge.id];
      assert.equal(disk.fromId, hostSkills[0]?.id);
      assert.equal(disk.projectId, "host");
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
  }
});

test("PATCH createDependency of another project skill is 404 and skill or rule dependency ops are 400", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  const userRoot = mkdtempSync(path.join(tmpdir(), "wr-memory-user-"));
  try {
    writeFile(
      project,
      ".crucible/config.json",
      `${JSON.stringify({
        version: 1,
        activeProjectId: "host",
        projects: [
          {
            id: "host",
            kind: "host",
            label: "Host",
            profile: "other",
            skillsRoot: "kit/skills",
            rulesRoot: "kit/rules",
            docsRoot: "notes",
          },
          {
            id: "user",
            kind: "user",
            label: "User",
            profile: "other",
            skillsRoot: "skills",
            rulesRoot: "rules",
            docsRoot: "notes",
            root: userRoot,
          },
        ],
      })}\n`,
    );
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    writeFile(project, "kit/skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    writeFile(project, "kit/rules/team/safety.md", SAFETY_RULE);
    writeFile(userRoot, "skills/ops/beacon/SKILL.md", LANTERN_SKILL);
    await withStudio(project, async (request) => {
      const hostSkills = JSON.parse((await request("/api/memory/skills")).body).records as Array<{
        id: string;
      }>;
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "user" }),
      });
      const userSkills = JSON.parse((await request("/api/memory/skills")).body).records as Array<{
        id: string;
      }>;
      const cross = await request("/api/memory/dependencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "createDependency",
          fromId: userSkills[0]?.id,
          toId: hostSkills[0]?.id,
        }),
      });
      assert.equal(cross.status, 404);
      await request("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId: "host" }),
      });
      const skill = JSON.parse((await request("/api/memory/skills")).body).records[0];
      const skillOp = await request("/api/memory/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: skill.id,
          op: "createDependency",
          fromId: hostSkills[0]?.id,
          toId: hostSkills[1]?.id,
        }),
      });
      assert.equal(skillOp.status, 400);
      const rule = JSON.parse((await request("/api/memory/rules")).body).records[0];
      const ruleOp = await request("/api/memory/rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: rule.id,
          op: "createDependency",
          fromId: hostSkills[0]?.id,
          toId: hostSkills[1]?.id,
        }),
      });
      assert.equal(ruleOp.status, 400);
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(userRoot, { recursive: true, force: true });
  }
});

test("corrupt dependencies.json is 500 and the file bytes are unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    const corrupt = '{"version":1,"records":{';
    writeFile(project, ".crucible/memory/dependencies.json", corrupt);
    const response = await studioRequest(project, project, "/api/memory/dependencies");
    assert.equal(response.status, 500);
    assert.equal(
      readFileSync(path.join(project, ".crucible/memory/dependencies.json"), "utf8"),
      corrupt,
    );
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("non-GET non-PATCH dependencies methods are 405 with Allow GET, PATCH", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    const started = await startStudioServer({
      port: 0,
      projectRoot: project,
      studioRoot: project,
      homedir: FAKE_HOME,
    });
    try {
      const response = await fetch(`http://${started.host}:${started.port}/api/memory/dependencies`, {
        method: "POST",
      });
      assert.equal(response.status, 405);
      assert.equal(response.headers.get("allow"), "GET, PATCH");
    } finally {
      await started.close();
    }
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("non-GET non-PATCH categories methods are 405 with Allow GET, PATCH", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-http-"));
  try {
    writeKitOverlay(project);
    const started = await startStudioServer({
      port: 0,
      projectRoot: project,
      studioRoot: project,
      homedir: FAKE_HOME,
    });
    try {
      const response = await fetch(`http://${started.host}:${started.port}/api/memory/categories`, {
        method: "POST",
      });
      assert.equal(response.status, 405);
      assert.equal(response.headers.get("allow"), "GET, PATCH");
    } finally {
      await started.close();
    }
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});
