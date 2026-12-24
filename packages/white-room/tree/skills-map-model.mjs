import {
  assignedTagsFor,
  canAcknowledge,
  memoryRecordFor,
  scoreListsByLocator,
} from "./memory-join.mjs";

export { assignedTagsFor, canAcknowledge, memoryRecordFor, scoreListsByLocator };

export function withSearchParam(href, label) {
  const url = new URL(href, "http://studio.local/");
  url.searchParams.set("search", label);
  return `${url.pathname}${url.search}${url.hash}`;
}

const UNCATEGORIZED = "uncategorized";
export const SCORE_ERROR_MS = 2000;

const SHEET_SCORE_TRANSITIONS = {
  rest: { start: "rate", close: "rest" },
  rate: { success: "saved", fail: "error", close: "rest" },
  saved: { close: "rest", undoSuccess: "rest", fail: "error" },
  error: { elapsed: "rest", close: "rest" },
};

export function nextSheetScoreState(state, event) {
  return SHEET_SCORE_TRANSITIONS[state]?.[event] ?? state;
}

export function canStartSheetScore(flags) {
  return (
    flags.hasRecord === true &&
    flags.orphan !== true &&
    flags.memoryLoading !== true &&
    !flags.memoryError &&
    flags.scorePatchPending !== true
  );
}
const MIN_RATING = 1;
const MAX_RATING = 5;
const DEFAULT_CATEGORY_ICON = "layers-linked";
const CATEGORY_ICONS = {
  concept: "bulb",
  concepts: "bulb",
  ideate: "bulb",
  ideas: "bulb",
  research: "bulb",
  discovery: "bulb",
  development: "tool",
  develop: "tool",
  dev: "tool",
  engineering: "tool",
  implement: "tool",
  impl: "tool",
  stack: "code",
  code: "code",
  coding: "code",
  frontend: "code",
  backend: "code",
  web: "code",
  react: "code",
  astro: "code",
  typescript: "code",
  javascript: "code",
  css: "code",
  python: "code",
  native: "cpu",
  mobile: "cpu",
  ios: "cpu",
  android: "cpu",
  infra: "cpu",
  ops: "cpu",
  platform: "cpu",
  design: "palette",
  ui: "palette",
  ux: "palette",
  styling: "palette",
  theme: "palette",
  tailwind: "palette",
  documentation: "book-2",
  docs: "book-2",
  writing: "book-2",
  content: "book-2",
  specs: "file-text",
  spec: "file-text",
  prd: "file-text",
  planning: "file-text",
  rules: "gavel",
  policy: "gavel",
  governance: "gavel",
  distribution: "rocket",
  deploy: "rocket",
  release: "rocket",
  ship: "rocket",
  publish: "rocket",
  config: "adjustments-horizontal",
  configuration: "adjustments-horizontal",
  settings: "adjustments-horizontal",
  setup: "adjustments-horizontal",
  harness: "adjustments-horizontal",
  validation: "rosette-discount-check",
  quality: "rosette-discount-check",
  testing: "rosette-discount-check",
  test: "rosette-discount-check",
  qa: "rosette-discount-check",
  a11y: "rosette-discount-check",
  tools: "affiliate",
  tooling: "affiliate",
  utilities: "affiliate",
  helpers: "affiliate",
  domain: "binary-tree",
  data: "binary-tree",
  architecture: "binary-tree",
  modeling: "binary-tree",
  performance: "bolt",
  perf: "bolt",
  optimize: "bolt",
  desktop: "device-desktop",
  ide: "device-desktop",
  vscode: "device-desktop",
  uncategorized: DEFAULT_CATEGORY_ICON,
  other: DEFAULT_CATEGORY_ICON,
  misc: DEFAULT_CATEGORY_ICON,
  general: DEFAULT_CATEGORY_ICON,
};

const CANONICAL_CATEGORY_LABELS = [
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
];

const CANONICAL_ICON_RANK = new Map(
  CANONICAL_CATEGORY_LABELS.map((label, index) => [CATEGORY_ICONS[categoryId(label)], index]),
);
const UNKNOWN_CATEGORY_RANK = CANONICAL_CATEGORY_LABELS.length;

export const SUGGESTED_CATEGORIES = CANONICAL_CATEGORY_LABELS.map((label) => {
  const icon = CATEGORY_ICONS[categoryId(label)];
  return {
    label,
    icon,
    aliases: Object.keys(CATEGORY_ICONS).filter((key) => CATEGORY_ICONS[key] === icon),
  };
});

export function visibleSuggestedCategories(existingLabels) {
  const taken = new Set();
  for (const raw of existingLabels ?? []) {
    const id = categoryId(raw);
    if (!id) {
      continue;
    }
    taken.add(id);
    const icon = CATEGORY_ICONS[id];
    if (icon && icon !== DEFAULT_CATEGORY_ICON) {
      taken.add(icon);
    }
  }
  return SUGGESTED_CATEGORIES.filter((item) => {
    if (taken.has(item.icon) || taken.has(categoryId(item.label))) {
      return false;
    }
    return !item.aliases.some((alias) => taken.has(alias));
  });
}

export function iconForCategory(category) {
  const id = categoryId(category);
  return CATEGORY_ICONS[id] ?? DEFAULT_CATEGORY_ICON;
}

export function ratingsFor(votes, path) {
  return normalizeList(votes?.[path]);
}

export function scoreFor(votes, path) {
  const ratings = ratingsFor(votes, path);
  if (ratings.length === 0) {
    return { mean: null, count: 0, fill: 0 };
  }
  const meanValue = mean(ratings);
  return { mean: meanValue, count: ratings.length, fill: Math.round(meanValue) };
}

export function buildMapView(input) {
  const skills = input.skills ?? [];
  const query = (input.query ?? "").trim().toLowerCase();
  const categoryFilter = input.categoryFilter ?? null;
  const votes = input.votes ?? {};
  const visible = query
    ? skills.filter((item) => matchesQuery(item, query))
    : skills.slice();
  if (input.sortByRating) {
    visible.sort((left, right) => compareByRating(left, right, votes));
  } else {
    visible.sort((left, right) => comparePosix(left.path, right.path));
  }

  const catalog = query ? [] : catalogEntries(input);
  let columns = columnsFor(visible, catalog);
  if (categoryFilter) {
    columns = columns.filter((column) => column.id === categoryFilter);
  }

  const depCount = skills.reduce((sum, item) => sum + (item.dependencies ?? []).length, 0);
  const skillMeans = skills
    .map((item) => scoreFor(votes, item.path).mean)
    .filter((value) => value !== null);
  return {
    columns,
    stats: {
      skillCount: skills.length,
      depCount,
      avgRating: skillMeans.length === 0 ? null : mean(skillMeans),
    },
    sidebar: buildSidebar(skills, categoryFilter, catalogEntries(input)),
  };
}

export function dependencyEdges(skills) {
  const installed = new Map();
  for (const item of skills) {
    const list = installed.get(item.name) ?? [];
    list.push(item);
    installed.set(item.name, list);
  }
  const edges = [];
  for (const item of skills) {
    for (const depName of item.dependencies ?? []) {
      const targets = installed.get(depName);
      if (!targets) {
        continue;
      }
      for (const target of targets) {
        edges.push({ from: item.path, to: target.path });
      }
    }
  }
  return edges;
}

export function relatedPaths(focusPath, skills) {
  const focus = skills.find((item) => item.path === focusPath);
  if (!focus) {
    return new Set();
  }
  const related = new Set([focus.path]);
  const installedByName = new Map(skills.map((item) => [item.name, item]));
  for (const depName of focus.dependencies ?? []) {
    const target = installedByName.get(depName);
    if (target) {
      related.add(target.path);
    }
  }
  for (const item of skills) {
    if ((item.dependencies ?? []).includes(focus.name)) {
      related.add(item.path);
    }
  }
  return related;
}

export function skillsWithJoinedCategories(skills, memoryRecords, categoryRecords) {
  const catalogById = new Map((categoryRecords ?? []).map((record) => [record.id, record]));
  return (skills ?? []).map((skill) => {
    const record = memoryRecordFor(skill.path, memoryRecords ?? []);
    const categoryId = record && typeof record.categoryId === "string" ? record.categoryId : null;
    const catalog = categoryId ? catalogById.get(categoryId) : undefined;
    return {
      ...skill,
      category: catalog ? catalog.label : UNCATEGORIZED,
    };
  });
}

export function matchesQuery(skill, query) {
  const haystacks = [skill.name, skill.description, skill.category]
    .filter((value) => typeof value === "string" && value)
    .map((value) => value.toLowerCase());
  return haystacks.some((value) => value.includes(query));
}

function categoryId(display) {
  return (display ?? "").trim().toLowerCase();
}

function catalogEntries(input) {
  if (Array.isArray(input?.catalog)) {
    return input.catalog;
  }
  return (input?.catalogLabels ?? []).map((label) => ({ id: null, label }));
}

function columnRecord(id, label, catalogId) {
  return {
    id,
    label,
    icon: iconForCategory(id),
    skills: [],
    catalogId: catalogId ?? null,
  };
}

function columnsFor(skills, catalog = []) {
  const catalogBySlug = new Map();
  for (const entry of catalog) {
    const slug = categoryId(entry?.label);
    if (slug && !catalogBySlug.has(slug)) {
      catalogBySlug.set(slug, entry);
    }
  }
  const byId = new Map();
  const order = [];
  const pathSorted = skills.slice().sort((left, right) => comparePosix(left.path, right.path));
  for (const item of pathSorted) {
    const id = categoryId(item.category);
    if (!id) {
      continue;
    }
    if (!byId.has(id)) {
      const catalogId = id === UNCATEGORIZED ? null : (catalogBySlug.get(id)?.id ?? null);
      byId.set(id, columnRecord(id, String(item.category).trim(), catalogId));
      order.push(id);
    }
  }
  for (const entry of catalog) {
    const label = String(entry?.label ?? "").trim();
    const id = categoryId(label);
    if (!id || id === UNCATEGORIZED || byId.has(id)) {
      continue;
    }
    byId.set(id, columnRecord(id, label, entry.id ?? null));
    order.push(id);
  }
  for (const item of skills) {
    const id = categoryId(item.category);
    const column = byId.get(id);
    if (column) {
      column.skills.push(item);
    }
  }
  const rest = order.filter((id) => id !== UNCATEGORIZED);
  rest.sort(compareCategoryIds);
  const tail = order.filter((id) => id === UNCATEGORIZED);
  return [...rest, ...tail].map((id) => byId.get(id));
}

function compareCategoryIds(left, right) {
  const rankDelta = categorySortRank(left) - categorySortRank(right);
  if (rankDelta !== 0) {
    return rankDelta;
  }
  return comparePosix(left, right);
}

function categorySortRank(id) {
  if (id === UNCATEGORIZED) {
    return Number.POSITIVE_INFINITY;
  }
  const icon = CATEGORY_ICONS[id];
  if (icon && icon !== DEFAULT_CATEGORY_ICON && CANONICAL_ICON_RANK.has(icon)) {
    return CANONICAL_ICON_RANK.get(icon);
  }
  return UNKNOWN_CATEGORY_RANK;
}

function buildSidebar(skills, categoryFilter, catalogLabels = []) {
  return columnsFor(
    skills.slice().sort((left, right) => comparePosix(left.path, right.path)),
    catalogLabels,
  ).map(
    (column) => ({
      id: column.id,
      label: column.label,
      icon: column.icon,
      count: column.skills.length,
      pressed: categoryFilter === column.id,
    }),
  );
}

function compareByRating(left, right, votes) {
  const leftScore = scoreFor(votes, left.path);
  const rightScore = scoreFor(votes, right.path);
  const leftRank = leftScore.mean ?? -1;
  const rightRank = rightScore.mean ?? -1;
  if (rightRank !== leftRank) {
    return rightRank - leftRank;
  }
  if (rightScore.count !== leftScore.count) {
    return rightScore.count - leftScore.count;
  }
  return comparePosix(left.path, right.path);
}

function normalizeList(value) {
  if (typeof value === "number") {
    return isRating(value) ? [value] : [];
  }
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((entry) => isRating(entry));
}

function isRating(value) {
  return Number.isInteger(value) && value >= MIN_RATING && value <= MAX_RATING;
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function comparePosix(left, right) {
  if (left === right) {
    return 0;
  }
  return left < right ? -1 : 1;
}
