import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildMapView,
  dependencyEdges,
} from "../../../template/.crucible/skills-map-model.mjs";

function skill(partial: Record<string, unknown>) {
  return {
    name: "unnamed",
    description: "",
    phase: "concept",
    technology: null,
    dependencies: [] as string[],
    path: ".cursor/skills/concept/unnamed",
    ...partial,
  };
}

const sample = [
  skill({ name: "prd", phase: "concept", path: ".cursor/skills/concept/prd" }),
  skill({
    name: "a11y",
    phase: "core",
    path: ".cursor/skills/core/a11y",
    dependencies: ["prd"],
  }),
  skill({
    name: "tailwind",
    phase: "stack",
    technology: "tailwind",
    path: ".cursor/skills/stack/tailwind/ds",
    description: "Design tokens",
    dependencies: ["missing-dep"],
  }),
  skill({ name: "odd", phase: "experimental", path: ".cursor/skills/experimental/odd" }),
  skill({
    name: "mystery",
    phase: "stack",
    technology: null,
    path: ".cursor/skills/stack/mystery",
  }),
];

test("buildMapView groups phases, transversals, and stack by technology", () => {
  const view = buildMapView({
    skills: sample.slice(0, 3),
    query: "",
    categoryFilter: null,
    sortByRating: false,
    votes: {},
  });

  assert.deepEqual(
    view.bands.phases.map((column) => column.id),
    ["concept", "design", "development", "validation", "content", "distribution"],
  );
  assert.deepEqual(
    view.bands.transversal.map((column) => column.id),
    ["config", "documentation", "tools", "core"],
  );
  assert.deepEqual(
    view.bands.stack.map((column) => column.id),
    ["tailwind"],
  );
  assert.equal(view.bands.phases[0].skills[0].name, "prd");
  assert.equal(view.bands.transversal[3].skills[0].name, "a11y");
  assert.equal(view.bands.stack[0].skills[0].name, "tailwind");
  assert.equal(view.stats.skillCount, 3);
});

test("buildMapView appends unknown phase and stack technology columns", () => {
  const view = buildMapView({
    skills: sample,
    query: "",
    categoryFilter: null,
    sortByRating: false,
    votes: {},
  });
  assert.equal(view.bands.phases.at(-1)?.id, "experimental");
  assert.equal(view.bands.stack.at(-1)?.id, "unknown");
  assert.equal(view.bands.phases.at(-1)?.skills[0].name, "odd");
});

test("search matches name description phase and technology and keeps empty columns", () => {
  const view = buildMapView({
    skills: sample,
    query: "tailwind",
    categoryFilter: null,
    sortByRating: false,
    votes: {},
  });
  assert.equal(view.bands.stack[0].skills.length, 1);
  assert.deepEqual(
    view.bands.stack.map((column) => column.id),
    ["tailwind", "unknown"],
  );
  assert.equal(view.bands.stack[1].skills.length, 0);
  assert.equal(view.bands.phases[0].skills.length, 0);
  assert.equal(view.bands.phases.length >= 6, true);
  const byPhase = buildMapView({
    skills: sample,
    query: "concept",
    categoryFilter: null,
    sortByRating: false,
    votes: {},
  });
  assert.equal(byPhase.bands.phases[0].skills[0].name, "prd");
});

test("category filter dims other columns including stack vs technology", () => {
  const byTech = buildMapView({
    skills: sample,
    query: "",
    categoryFilter: "tailwind",
    sortByRating: false,
    votes: {},
  });
  assert.equal(byTech.bands.stack[0].dimmed, false);
  assert.equal(byTech.bands.phases[0].dimmed, true);
  const byStack = buildMapView({
    skills: sample,
    query: "",
    categoryFilter: "stack",
    sortByRating: false,
    votes: {},
  });
  assert.equal(byStack.bands.stack.every((column) => column.dimmed === false), true);
  assert.equal(byStack.bands.transversal[0].dimmed, true);
});

test("dependencyEdges skips missing names and links installed names", () => {
  const edges = dependencyEdges(sample);
  assert.deepEqual(edges, [
    { from: ".cursor/skills/core/a11y", to: ".cursor/skills/concept/prd" },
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
      ".cursor/skills/concept/prd": [5, 1],
      ".cursor/skills/core/a11y": 2,
    },
  });
  assert.equal(rated.stats.avgRating, 2.5);
});

test("top rated sorts by mean then count with unrated last", () => {
  const view = buildMapView({
    skills: [
      skill({ name: "prd", phase: "concept", path: ".cursor/skills/concept/prd" }),
      skill({ name: "grill", phase: "concept", path: ".cursor/skills/concept/grill" }),
      skill({ name: "idle", phase: "concept", path: ".cursor/skills/concept/idle" }),
    ],
    query: "",
    categoryFilter: null,
    sortByRating: true,
    votes: {
      ".cursor/skills/concept/prd": [4, 4],
      ".cursor/skills/concept/grill": [4],
      ".cursor/skills/concept/idle": [],
    },
  });
  assert.deepEqual(
    view.bands.phases[0].skills.map((item) => item.name),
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
      ".cursor/skills/concept/prd": [0, 6, 3.5, "4", 5],
    },
  });
  assert.equal(view.stats.avgRating, 5);
});
