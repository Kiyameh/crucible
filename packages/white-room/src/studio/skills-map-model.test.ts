import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assignedTagsFor,
  buildMapView,
  canAcknowledge,
  canCreateCategoryLabel,
  canStartSheetScore,
  categorizeBrief,
  dependencyEdges,
  dropAssignOp,
  exceedsPointerDragThreshold,
  iconForCategory,
  memoryRecordFor,
  nextSheetScoreState,
  POINTER_DRAG_THRESHOLD_PX,
  SCORE_ERROR_MS,
  scoreFor,
  scoreListsByLocator,
  skillsWithJoinedCategories,
  SUGGESTED_CATEGORY_LABELS,
  suggestedCategoryLabels,
  withSearchParam,
} from "../../tree/skills-map-model.mjs";

function skill(partial: Record<string, unknown>) {
  return {
    name: "unnamed",
    description: "",
    category: "ops",
    dependencies: [] as string[],
    path: "kit/skills/ops/unnamed",
    ...partial,
  };
}

const sample = [
  skill({ name: "prd", category: "planning", path: "kit/skills/planning/prd" }),
  skill({
    name: "a11y",
    category: "quality",
    path: "kit/skills/quality/a11y",
    dependencies: ["prd"],
  }),
  skill({
    name: "tokens",
    category: "web",
    path: "kit/skills/web/tokens",
    description: "Design tokens",
    dependencies: ["missing-dep"],
  }),
  skill({ name: "odd", category: "experimental", path: "kit/skills/experimental/odd" }),
  skill({
    name: "orphan",
    category: "uncategorized",
    path: "kit/skills/orphan",
  }),
];

test("buildMapView columns equal observed category ids with uncategorized last", () => {
  const view = buildMapView({
    skills: sample,
    query: "",
    categoryFilter: null,
    sortByRating: false,
    votes: {},
  });

  assert.deepEqual(
    view.columns.map((column) => column.id),
    ["experimental", "planning", "quality", "web", "uncategorized"],
  );
  assert.equal(view.columns.at(-1)?.id, "uncategorized");
  assert.equal(view.columns.find((column) => column.id === "planning")?.skills[0].name, "prd");
  assert.equal(view.stats.skillCount, 5);
  assert.equal("bands" in view, false);
});

test("Config and config share a column using the first original label", () => {
  const view = buildMapView({
    skills: [
      skill({ name: "alpha", category: "Config", path: "kit/skills/alpha/skill" }),
      skill({ name: "beta", category: "config", path: "kit/skills/beta/skill" }),
    ],
    query: "",
    categoryFilter: null,
    sortByRating: false,
    votes: {},
  });
  assert.equal(view.columns.length, 1);
  assert.equal(view.columns[0]?.id, "config");
  assert.equal(view.columns[0]?.label, "Config");
  assert.deepEqual(
    view.columns[0]?.skills.map((item) => item.name),
    ["alpha", "beta"],
  );
});

test("search matches name description and category and drops empty columns", () => {
  const view = buildMapView({
    skills: sample,
    query: "tokens",
    categoryFilter: null,
    sortByRating: false,
    votes: {},
  });
  assert.deepEqual(
    view.columns.map((column) => column.id),
    ["web"],
  );
  assert.equal(view.columns[0]?.skills.length, 1);
  const byCategory = buildMapView({
    skills: sample,
    query: "planning",
    categoryFilter: null,
    sortByRating: false,
    votes: {},
  });
  assert.equal(byCategory.columns[0]?.skills[0].name, "prd");
});

test("category filter hides other columns", () => {
  const view = buildMapView({
    skills: sample,
    query: "",
    categoryFilter: "web",
    sortByRating: false,
    votes: {},
  });
  assert.deepEqual(
    view.columns.map((column) => column.id),
    ["web"],
  );
  assert.equal(view.sidebar.find((item) => item.id === "web")?.pressed, true);
  assert.equal(view.sidebar.find((item) => item.id === "planning")?.pressed, false);
});

test("dependencyEdges skips missing names and links installed names", () => {
  const edges = dependencyEdges(sample);
  assert.deepEqual(edges, [
    { from: "kit/skills/quality/a11y", to: "kit/skills/planning/prd" },
  ]);
});

test("stats average is null without votes and mean of per-skill means", () => {
  const empty = buildMapView({
    skills: sample,
    query: "",
    categoryFilter: null,
    sortByRating: false,
    votes: {},
  });
  assert.equal(empty.stats.avgRating, null);
  assert.equal(empty.stats.depCount, 2);
  const rated = buildMapView({
    skills: sample,
    query: "",
    categoryFilter: null,
    sortByRating: false,
    votes: {
      "kit/skills/planning/prd": [5, 1],
      "kit/skills/quality/a11y": 2,
    },
  });
  assert.equal(rated.stats.avgRating, 2.5);
});

test("top rated sorts by mean then count with unrated last", () => {
  const view = buildMapView({
    skills: [
      skill({ name: "prd", category: "planning", path: "kit/skills/planning/prd" }),
      skill({ name: "grill", category: "planning", path: "kit/skills/planning/grill" }),
      skill({ name: "idle", category: "planning", path: "kit/skills/planning/idle" }),
    ],
    query: "",
    categoryFilter: null,
    sortByRating: true,
    votes: {
      "kit/skills/planning/prd": [4, 4],
      "kit/skills/planning/grill": [4],
      "kit/skills/planning/idle": [],
    },
  });
  assert.deepEqual(
    view.columns[0]?.skills.map((item) => item.name),
    ["prd", "grill", "idle"],
  );
});

test("invalid ratings are ignored and empty lists are unrated", () => {
  const view = buildMapView({
    skills: sample.slice(0, 1),
    query: "",
    categoryFilter: null,
    sortByRating: false,
    votes: {
      "kit/skills/planning/prd": [0, 6, 3.5, "4", 5],
    },
  });
  assert.equal(view.stats.avgRating, 5);
});

test("sidebar lists observed categories and omits empty canonical phases", () => {
  const view = buildMapView({
    skills: sample.slice(0, 2),
    query: "",
    categoryFilter: null,
    sortByRating: false,
    votes: {},
  });
  assert.deepEqual(
    view.sidebar.map((item) => item.id),
    ["planning", "quality"],
  );
  assert.equal(
    view.sidebar.some((item) => item.id === "concept" || item.id === "stack"),
    false,
  );
});

test("memoryRecordFor matches skill.path to record.locator and passes stale through", () => {
  const records = [
    {
      id: "skill-a",
      locator: "kit/skills/planning/prd",
      projectId: "host",
      stale: true,
      orphan: false,
    },
    {
      id: "skill-b",
      locator: "kit/skills/web/tokens",
      projectId: "host",
      stale: false,
      orphan: false,
    },
  ];
  const matched = memoryRecordFor("kit/skills/planning/prd", records);
  assert.equal(matched?.id, "skill-a");
  assert.equal(matched?.stale, true);
  assert.equal(matched?.orphan, false);
  assert.equal(memoryRecordFor("kit/skills/missing", records), null);
  assert.equal(memoryRecordFor("kit/skills/web/tokens", records)?.id, "skill-b");
});

test("scoreListsByLocator drives scoreFor from memory scores", () => {
  const votes = scoreListsByLocator([
    { locator: "kit/skills/planning/prd", scores: [5, 1] },
    { locator: "kit/skills/quality/a11y", scores: [] },
    { locator: "kit/skills/web/tokens" },
  ]);
  assert.equal(scoreFor(votes, "kit/skills/planning/prd").mean, 3);
  assert.equal(scoreFor(votes, "kit/skills/quality/a11y").mean, null);
  assert.equal(scoreFor(votes, "kit/skills/web/tokens").count, 0);
  assert.equal(scoreFor(votes, "kit/skills/missing").mean, null);
});

test("canAcknowledge is true only for stale non-orphan records", () => {
  assert.equal(canAcknowledge({ stale: true, orphan: false }), true);
  assert.equal(canAcknowledge({ stale: false, orphan: false }), false);
  assert.equal(canAcknowledge({ stale: true, orphan: true }), false);
  assert.equal(canAcknowledge(null), false);
});

test("skillsWithJoinedCategories uses catalog labels and uncategorized for null or unknown", () => {
  const skills = [
    skill({ name: "prd", category: "planning", path: "kit/skills/planning/prd" }),
    skill({ name: "odd", category: "experimental", path: "kit/skills/experimental/odd" }),
    skill({ name: "orphan", category: "ops", path: "kit/skills/orphan" }),
  ];
  const joined = skillsWithJoinedCategories(
    skills,
    [
      { locator: "kit/skills/planning/prd", categoryId: "11111111-1111-4111-8111-111111111111" },
      { locator: "kit/skills/experimental/odd", categoryId: "99999999-9999-4999-8999-999999999999" },
      { locator: "kit/skills/orphan", categoryId: null },
    ],
    [
      {
        id: "11111111-1111-4111-8111-111111111111",
        label: "Planning",
      },
    ],
  );
  assert.equal(joined[0]?.category, "Planning");
  assert.equal(joined[1]?.category, "uncategorized");
  assert.equal(joined[2]?.category, "uncategorized");
  const view = buildMapView({
    skills: joined,
    query: "",
    categoryFilter: null,
    sortByRating: false,
    votes: {},
  });
  assert.deepEqual(
    view.columns.map((column) => column.id),
    ["planning", "uncategorized"],
  );
  assert.equal(view.columns.at(-1)?.id, "uncategorized");
  const byLabel = buildMapView({
    skills: joined,
    query: "planning",
    categoryFilter: null,
    sortByRating: false,
    votes: {},
  });
  assert.equal(byLabel.columns[0]?.skills[0].name, "prd");
});

test("iconForCategory maps aliases case-insensitively and falls back", () => {
  assert.equal(iconForCategory("Development"), "tool");
  assert.equal(iconForCategory("dev"), "tool");
  assert.equal(iconForCategory("  QA "), "rosette-discount-check");
  assert.equal(iconForCategory("uncategorized"), "layers-linked");
  assert.equal(iconForCategory("not-a-known-bucket"), "layers-linked");
});

test("map columns and sidebar carry the icon for the category id", () => {
  const view = buildMapView({
    skills: [
      skill({ name: "ship", category: "Distribution", path: "kit/skills/distribution/ship" }),
      skill({ name: "odd", category: "mystery", path: "kit/skills/mystery/odd" }),
    ],
    query: "",
    categoryFilter: null,
    sortByRating: false,
    votes: {},
  });
  assert.equal(view.columns.find((column) => column.id === "distribution")?.icon, "rocket");
  assert.equal(view.columns.find((column) => column.id === "mystery")?.icon, "layers-linked");
  assert.equal(view.sidebar.find((item) => item.id === "distribution")?.icon, "rocket");
});

test("sheet score rest plus start becomes rate", () => {
  assert.equal(nextSheetScoreState("rest", "start"), "rate");
});

test("sheet score rate plus success becomes saved", () => {
  assert.equal(nextSheetScoreState("rate", "success"), "saved");
});

test("sheet score saved plus close becomes rest", () => {
  assert.equal(nextSheetScoreState("saved", "close"), "rest");
});

test("sheet score rate plus fail becomes error then elapsed rest", () => {
  assert.equal(nextSheetScoreState("rate", "fail"), "error");
  assert.equal(nextSheetScoreState("error", "elapsed"), "rest");
});

test("sheet score saved undo success is rest and undo fail is error", () => {
  assert.equal(nextSheetScoreState("saved", "undoSuccess"), "rest");
  assert.equal(nextSheetScoreState("saved", "fail"), "error");
});

test("SCORE_ERROR_MS is two seconds", () => {
  assert.equal(SCORE_ERROR_MS, 2000);
});

test("canStartSheetScore requires a non-orphan record and idle memory", () => {
  const ok = {
    hasRecord: true,
    orphan: false,
    memoryLoading: false,
    memoryError: "",
    scorePatchPending: false,
  };
  assert.equal(canStartSheetScore(ok), true);
  assert.equal(canStartSheetScore({ ...ok, hasRecord: false }), false);
  assert.equal(canStartSheetScore({ ...ok, orphan: true }), false);
  assert.equal(canStartSheetScore({ ...ok, memoryLoading: true }), false);
  assert.equal(canStartSheetScore({ ...ok, memoryError: "Memory failed" }), false);
  assert.equal(canStartSheetScore({ ...ok, scorePatchPending: true }), false);
});

test("assignedTagsFor joins tagIds to catalog labels in array order and skips unknown ids", () => {
  const catalog = [
    { id: "tag-ops", label: "Ops" },
    { id: "tag-web", label: "Web" },
  ];
  assert.deepEqual(assignedTagsFor(["tag-web", "missing", "tag-ops"], catalog), [
    { id: "tag-web", label: "Web" },
    { id: "tag-ops", label: "Ops" },
  ]);
  assert.deepEqual(assignedTagsFor([], catalog), []);
  assert.deepEqual(assignedTagsFor(["tag-ops"], []), []);
});

test("withSearchParam sets search on the current path and keeps other params", () => {
  assert.equal(withSearchParam("/?foo=1&bar=2", "Ops"), "/?foo=1&bar=2&search=Ops");
  assert.equal(withSearchParam("/?search=old", "Web"), "/?search=Web");
});

test("suggested labels are the frozen English set minus existing catalog labels", () => {
  assert.deepEqual(SUGGESTED_CATEGORY_LABELS, [
    "Concept",
    "Development",
    "Stack",
    "Native",
    "Design",
    "Documentation",
    "Planning",
    "Rules",
    "Distribution",
    "Config",
    "Validation",
    "Tools",
    "Domain",
    "Performance",
  ]);
  assert.deepEqual(suggestedCategoryLabels(["development", "  Stack ", "Mystery"]), [
    "Concept",
    "Native",
    "Design",
    "Documentation",
    "Planning",
    "Rules",
    "Distribution",
    "Config",
    "Validation",
    "Tools",
    "Domain",
    "Performance",
  ]);
});

test("canCreateCategoryLabel rejects empty and duplicate labels", () => {
  assert.equal(canCreateCategoryLabel("Ops", ["Planning"]), true);
  assert.equal(canCreateCategoryLabel("  Planning ", ["planning"]), false);
  assert.equal(canCreateCategoryLabel("   ", ["Ops"]), false);
  assert.equal(canCreateCategoryLabel("", []), false);
});

test("categorizeBrief lists every skill path and category label", () => {
  const brief = categorizeBrief({
    skills: [
      { path: "kit/skills/planning/prd" },
      { path: "kit/skills/web/tokens" },
    ],
    categories: [{ label: "Planning" }, { label: "Web" }],
  });
  assert.match(brief, /kit\/skills\/planning\/prd/);
  assert.match(brief, /kit\/skills\/web\/tokens/);
  assert.match(brief, /Planning/);
  assert.match(brief, /Web/);
  assert.match(brief, /createCategory/);
  assert.match(brief, /setCategory/);
  assert.match(brief, /clearCategory/);
});

test("buildMapView omits empty catalog columns unless includeEmptyCatalog", () => {
  const catalog = [
    { id: "11111111-1111-4111-8111-111111111111", label: "Planning" },
    { id: "22222222-2222-4222-8222-222222222222", label: "Ops" },
  ];
  const base = {
    skills: [skill({ name: "prd", category: "Planning", path: "kit/skills/planning/prd" })],
    query: "",
    categoryFilter: null,
    sortByRating: false,
    votes: {},
    catalog,
  };
  const view = buildMapView(base);
  assert.deepEqual(
    view.columns.map((column) => column.id),
    ["planning"],
  );
  assert.equal(view.columns[0]?.catalogId, "11111111-1111-4111-8111-111111111111");
  assert.equal(view.sidebar.some((item) => item.id === "ops"), false);
  const manage = buildMapView({ ...base, includeEmptyCatalog: true });
  assert.deepEqual(
    manage.columns.map((column) => column.id),
    ["planning", "ops"],
  );
  assert.equal(manage.columns.find((column) => column.id === "ops")?.catalogId, "22222222-2222-4222-8222-222222222222");
  assert.equal(manage.columns.find((column) => column.id === "ops")?.skills.length, 0);
  assert.equal(manage.sidebar.find((item) => item.id === "ops")?.count, 0);
});

test("pointer drag threshold is six pixels", () => {
  assert.equal(POINTER_DRAG_THRESHOLD_PX, 6);
  assert.equal(exceedsPointerDragThreshold(0, 0, 5, 0), false);
  assert.equal(exceedsPointerDragThreshold(0, 0, 6, 0), true);
  assert.equal(exceedsPointerDragThreshold(10, 10, 14, 13), false);
});

test("dropAssignOp sets catalog, clears uncategorized, and ignores add panel miss and same column", () => {
  assert.deepEqual(dropAssignOp({ kind: "catalog", categoryId: "cat-1" }, null), {
    op: "setCategory",
    categoryId: "cat-1",
  });
  assert.deepEqual(dropAssignOp({ kind: "uncategorized" }, "cat-1"), { op: "clearCategory" });
  assert.equal(dropAssignOp({ kind: "add-panel" }, "cat-1"), null);
  assert.equal(dropAssignOp(null, "cat-1"), null);
  assert.equal(dropAssignOp({ kind: "catalog", categoryId: "cat-1" }, "cat-1"), null);
  assert.equal(dropAssignOp({ kind: "uncategorized" }, null), null);
});
