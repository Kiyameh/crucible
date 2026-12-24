import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assignedTagsFor,
  buildMapView,
  canAcknowledge,
  canStartSheetScore,
  dependencyEdgeGeometry,
  dependencyEdges,
  edgePathMidpoint,
  dependencyNamesFor,
  relatedPaths,
  iconForCategory,
  memoryRecordFor,
  SUGGESTED_CATEGORIES,
  visibleSuggestedCategories,
  nextSheetScoreState,
  SCORE_ERROR_MS,
  scoreFor,
  scoreListsByLocator,
  skillsWithJoinedCategories,
  withSearchParam,
} from "../../tree/skills-map-model.mjs";

function skill(partial: Record<string, unknown>) {
  return {
    name: "unnamed",
    description: "",
    category: "ops",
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
  }),
  skill({
    name: "tokens",
    category: "web",
    path: "kit/skills/web/tokens",
    description: "Design tokens",
  }),
  skill({ name: "odd", category: "experimental", path: "kit/skills/experimental/odd" }),
  skill({
    name: "orphan",
    category: "uncategorized",
    path: "kit/skills/orphan",
  }),
];

test("buildMapView columns follow canonical families with uncategorized last", () => {
  const view = buildMapView({
    skills: sample,
    query: "",
    categoryFilter: null,
    votes: {},
  });

  assert.deepEqual(
    view.columns.map((column) => column.id),
    ["quality", "planning", "web", "experimental", "uncategorized"],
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

test("search matches name and description and drops empty columns", () => {
  const view = buildMapView({
    skills: sample,
    query: "tokens",
    categoryFilter: null,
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
    votes: {},
  });
  assert.equal(byCategory.columns.length, 0);
});

test("tag search matches assigned tag labels", () => {
  const skills = [
    skill({ name: "prd", path: "kit/skills/planning/prd", tagLabels: ["Ops", "Web"] }),
    skill({ name: "a11y", path: "kit/skills/quality/a11y", tagLabels: ["Quality"] }),
  ];
  const view = buildMapView({
    skills,
    query: "tag:ops",
    categoryFilter: null,
    votes: {},
  });
  assert.deepEqual(
    view.columns.flatMap((column) => column.skills.map((item) => item.name)),
    ["prd"],
  );
  const empty = buildMapView({
    skills,
    query: "tag:",
    categoryFilter: null,
    votes: {},
  });
  assert.equal(empty.columns.length, 0);
});

test("rating search matches mean in the requested star band", () => {
  const skills = [
    skill({ name: "prd", path: "kit/skills/planning/prd" }),
    skill({ name: "a11y", path: "kit/skills/quality/a11y" }),
    skill({ name: "idle", path: "kit/skills/planning/idle" }),
  ];
  const votes = {
    "kit/skills/planning/prd": [5, 5],
    "kit/skills/quality/a11y": [4, 4],
  };
  const four = buildMapView({ skills, query: "rating:4", categoryFilter: null, votes });
  assert.deepEqual(
    four.columns.flatMap((column) => column.skills.map((item) => item.name)),
    ["a11y"],
  );
  const five = buildMapView({ skills, query: "rating:5", categoryFilter: null, votes });
  assert.deepEqual(
    five.columns.flatMap((column) => column.skills.map((item) => item.name)),
    ["prd"],
  );
});

test("used search matches skills with at least that many scores", () => {
  const skills = [
    skill({ name: "prd", path: "kit/skills/planning/prd" }),
    skill({ name: "a11y", path: "kit/skills/quality/a11y" }),
  ];
  const votes = {
    "kit/skills/planning/prd": [5, 4, 3, 2, 1],
    "kit/skills/quality/a11y": [5, 5],
  };
  const view = buildMapView({
    skills,
    query: "used:5",
    categoryFilter: null,
    votes,
  });
  assert.deepEqual(
    view.columns.flatMap((column) => column.skills.map((item) => item.name)),
    ["prd"],
  );
});

test("category filter hides other columns", () => {
  const view = buildMapView({
    skills: sample,
    query: "",
    categoryFilter: "web",
    votes: {},
  });
  assert.deepEqual(
    view.columns.map((column) => column.id),
    ["web"],
  );
  assert.equal(view.sidebar.find((item) => item.id === "web")?.pressed, true);
  assert.equal(view.sidebar.find((item) => item.id === "planning")?.pressed, false);
});

test("dependencyEdges joins live non-orphan skill ids and skips dangling endpoints", () => {
  const memoryRecords = [
    { id: "skill-prd", locator: "kit/skills/planning/prd", orphan: false },
    { id: "skill-a11y", locator: "kit/skills/quality/a11y", orphan: false },
    { id: "skill-tokens", locator: "kit/skills/web/tokens", orphan: true },
  ];
  const edges = dependencyEdges(sample, memoryRecords, [
    {
      id: "edge-live",
      fromId: "skill-a11y",
      toId: "skill-prd",
    },
    {
      id: "edge-orphan",
      fromId: "skill-prd",
      toId: "skill-tokens",
    },
    {
      id: "edge-missing",
      fromId: "skill-a11y",
      toId: "skill-ghost",
    },
  ]);
  assert.deepEqual(edges, [
    { id: "edge-live", from: "kit/skills/quality/a11y", to: "kit/skills/planning/prd" },
  ]);
});

test("relatedPaths and sheet names follow joined edges", () => {
  const memoryRecords = [
    { id: "skill-prd", locator: "kit/skills/planning/prd", orphan: false },
    { id: "skill-a11y", locator: "kit/skills/quality/a11y", orphan: false },
  ];
  const dependencyRecords = [{ id: "edge-live", fromId: "skill-a11y", toId: "skill-prd" }];
  const related = relatedPaths(
    "kit/skills/quality/a11y",
    sample,
    memoryRecords,
    dependencyRecords,
  );
  assert.equal(related.has("kit/skills/quality/a11y"), true);
  assert.equal(related.has("kit/skills/planning/prd"), true);
  assert.equal(related.has("kit/skills/web/tokens"), false);
  assert.deepEqual(
    dependencyNamesFor("kit/skills/quality/a11y", sample, memoryRecords, dependencyRecords),
    { dependsOn: ["prd"], usedBy: [] },
  );
  assert.deepEqual(
    dependencyNamesFor("kit/skills/planning/prd", sample, memoryRecords, dependencyRecords),
    { dependsOn: [], usedBy: ["a11y"] },
  );
});

test("stats average is null without votes and mean of per-skill means", () => {
  const empty = buildMapView({
    skills: sample,
    query: "",
    categoryFilter: null,
    votes: {},
  });
  assert.equal(empty.stats.avgRating, null);
  assert.equal(empty.stats.skillCount, sample.length);
  assert.equal("depCount" in empty.stats, false);
  const rated = buildMapView({
    skills: sample,
    query: "",
    categoryFilter: null,
    votes: {
      "kit/skills/planning/prd": [5, 1],
      "kit/skills/quality/a11y": 2,
    },
  });
  assert.equal(rated.stats.avgRating, 2.5);
});

test("column skills stay in path order when scores differ", () => {
  const view = buildMapView({
    skills: [
      skill({ name: "prd", category: "planning", path: "kit/skills/planning/prd" }),
      skill({ name: "grill", category: "planning", path: "kit/skills/planning/grill" }),
      skill({ name: "idle", category: "planning", path: "kit/skills/planning/idle" }),
    ],
    query: "",
    categoryFilter: null,
    votes: {
      "kit/skills/planning/prd": [4, 4],
      "kit/skills/planning/grill": [4],
      "kit/skills/planning/idle": [],
    },
  });
  assert.deepEqual(
    view.columns[0]?.skills.map((item) => item.name),
    ["grill", "idle", "prd"],
  );
});

test("invalid ratings are ignored and empty lists are unrated", () => {
  const view = buildMapView({
    skills: sample.slice(0, 1),
    query: "",
    categoryFilter: null,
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
    votes: {},
  });
  assert.deepEqual(
    view.sidebar.map((item) => item.id),
    ["quality", "planning"],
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
    votes: {},
  });
  assert.equal(byLabel.columns.length, 0);
});

test("buildMapView includes empty catalog labels as available columns", () => {
  const view = buildMapView({
    skills: sample.slice(0, 1),
    query: "",
    categoryFilter: null,
    votes: {},
    catalog: [
      { id: "design-id", label: "Design" },
      { id: "planning-id", label: "Planning" },
    ],
  });
  assert.deepEqual(
    view.columns.map((column) => column.id),
    ["design", "planning"],
  );
  assert.equal(view.columns.find((column) => column.id === "design")?.skills.length, 0);
  assert.equal(view.columns.find((column) => column.id === "design")?.catalogId, "design-id");
  assert.equal(view.columns.find((column) => column.id === "planning")?.catalogId, "planning-id");
  assert.equal(view.sidebar.find((item) => item.id === "design")?.count, 0);
});

test("uncategorized columns have no catalogId", () => {
  const view = buildMapView({
    skills: [skill({ name: "odd", category: "uncategorized", path: "kit/skills/odd" })],
    query: "",
    categoryFilter: null,
    votes: {},
    catalog: [{ id: "design-id", label: "Design" }],
  });
  assert.equal(view.columns.find((column) => column.id === "uncategorized")?.catalogId, null);
});

test("SUGGESTED_CATEGORIES follow the canonical map order", () => {
  assert.deepEqual(
    SUGGESTED_CATEGORIES.map((item) => item.label),
    [
      "Concept",
      "Design",
      "Development",
      "Validation",
      "Distribution",
      "Documentation",
      "Config",
      "Planning",
      "Tools",
      "Stack",
      "Native",
      "Rules",
      "Domain",
      "Performance",
      "Desktop",
    ],
  );
});

test("visibleSuggestedCategories hides aliases of existing labels", () => {
  const labels = visibleSuggestedCategories(["dev", "docs"]).map((item) => item.label);
  assert.equal(labels.includes("Development"), false);
  assert.equal(labels.includes("Documentation"), false);
  assert.equal(labels.includes("Concept"), true);
});

test("visibleSuggestedCategories hides a family when an alias is present", () => {
  const labels = visibleSuggestedCategories(["React"]).map((item) => item.label);
  assert.equal(labels.includes("Stack"), false);
});

test("visibleSuggestedCategories keeps the catalog when existing labels are unknown", () => {
  assert.equal(
    visibleSuggestedCategories(["mystery"]).length,
    SUGGESTED_CATEGORIES.length,
  );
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

test("edgePathMidpoint sits on the cubic at t=0.5", () => {
  assert.deepEqual(
    edgePathMidpoint({
      startX: 0,
      startY: 0,
      c1x: 50,
      c1y: 0,
      c2x: 50,
      c2y: 0,
      endX: 100,
      endY: 0,
    }),
    { x: 50, y: 0 },
  );
  const loop = edgePathMidpoint({
    startX: 100,
    startY: 56,
    c1x: 68,
    c1y: 56,
    c2x: 68,
    c2y: 104,
    endX: 100,
    endY: 104,
  });
  assert.equal(loop.x, 76);
  assert.equal(loop.y, 80);
});

test("dependencyEdgeGeometry loops same-column cards on the left edge", () => {
  const origin = { left: 0, top: 0 };
  const upper = { left: 100, top: 40, right: 260, bottom: 72, width: 160, height: 32 };
  const lower = { left: 100, top: 88, right: 260, bottom: 120, width: 160, height: 32 };
  const geo = dependencyEdgeGeometry(upper, lower, origin);
  assert.equal(geo.startX, 100);
  assert.equal(geo.endX, 100);
  assert.equal(geo.startY, 56);
  assert.equal(geo.endY, 104);
  assert.ok(geo.c1x < geo.startX);
  assert.ok(geo.c2x < geo.endX);
  assert.equal(geo.c1y, geo.startY);
  assert.equal(geo.c2y, geo.endY);
});

test("dependencyEdgeGeometry keeps side anchors for cards in different columns", () => {
  const origin = { left: 0, top: 0 };
  const left = { left: 40, top: 40, right: 200, bottom: 72, width: 160, height: 32 };
  const right = { left: 280, top: 40, right: 440, bottom: 72, width: 160, height: 32 };
  const geo = dependencyEdgeGeometry(left, right, origin);
  assert.equal(geo.startX, 200);
  assert.equal(geo.endX, 280);
  assert.equal(geo.startY, 56);
  assert.equal(geo.endY, 56);
});

test("withSearchParam sets search on the current path and keeps other params", () => {
  assert.equal(withSearchParam("/?foo=1&bar=2", "Ops"), "/?foo=1&bar=2&search=Ops");
  assert.equal(withSearchParam("/?search=old", "Web"), "/?search=Web");
  assert.equal(withSearchParam("/?foo=1&search=old", ""), "/?foo=1");
  assert.equal(withSearchParam("/?search=old", ""), "/");
});
