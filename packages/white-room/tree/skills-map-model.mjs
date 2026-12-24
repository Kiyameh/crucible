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
export const POINTER_DRAG_THRESHOLD_PX = 6;
export const SUGGESTED_CATEGORY_LABELS = Object.freeze([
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

  const includeEmptyCatalog = Boolean(input.includeEmptyCatalog ?? input.manageMode);
  let columns = columnsFor(visible, input.catalog ?? [], includeEmptyCatalog);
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
    sidebar: buildSidebar(skills, categoryFilter, input.catalog ?? [], includeEmptyCatalog),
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

function columnsFor(skills, catalog = [], includeEmptyCatalog = false) {
  const byId = new Map();
  const order = [];
  const pathSorted = skills.slice().sort((left, right) => comparePosix(left.path, right.path));
  for (const item of pathSorted) {
    const id = categoryId(item.category);
    if (!id) {
      continue;
    }
    if (!byId.has(id)) {
      byId.set(id, {
        id,
        label: String(item.category).trim(),
        icon: iconForCategory(id),
        skills: [],
        catalogId: null,
      });
      order.push(id);
    }
  }
  for (const record of catalog) {
    const label = String(record.label ?? "").trim();
    const id = categoryId(label);
    if (!id || id === UNCATEGORIZED) {
      continue;
    }
    const existing = byId.get(id);
    if (existing) {
      existing.catalogId = record.id;
      continue;
    }
    if (!includeEmptyCatalog) {
      continue;
    }
    byId.set(id, {
      id,
      label,
      icon: iconForCategory(id),
      skills: [],
      catalogId: record.id,
    });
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
  const tail = order.filter((id) => id === UNCATEGORIZED);
  return [...rest, ...tail].map((id) => byId.get(id));
}

function labelKey(label) {
  return String(label ?? "").trim().toLowerCase();
}

export function suggestedCategoryLabels(existingLabels) {
  const existing = new Set((existingLabels ?? []).map((label) => labelKey(label)).filter(Boolean));
  return SUGGESTED_CATEGORY_LABELS.filter((label) => !existing.has(labelKey(label)));
}

export function canCreateCategoryLabel(label, existingLabels) {
  const trimmed = String(label ?? "").trim();
  if (!trimmed) {
    return false;
  }
  const key = labelKey(trimmed);
  return !(existingLabels ?? []).some((entry) => labelKey(entry) === key);
}

export function categorizeBrief({ skills, categories }) {
  const paths = (skills ?? [])
    .map((skill) => skill.path)
    .filter((path) => typeof path === "string" && path)
    .slice()
    .sort(comparePosix);
  const labels = (categories ?? [])
    .map((category) => String(category.label ?? "").trim())
    .filter(Boolean);
  const skillLines = paths.length === 0 ? "- (none)" : paths.map((path) => `- ${path}`).join("\n");
  const labelLines = labels.length === 0 ? "- (none)" : labels.map((label) => `- ${label}`).join("\n");
  return [
    "Categorize the project's skills using White Room memory. Call createCategory for any missing column, then setCategory or clearCategory on each skill. Do not call an LLM from the dashboard.",
    "",
    "Current category labels:",
    labelLines,
    "",
    "Skill paths:",
    skillLines,
  ].join("\n");
}

export function exceedsPointerDragThreshold(startX, startY, x, y) {
  const dx = x - startX;
  const dy = y - startY;
  return dx * dx + dy * dy >= POINTER_DRAG_THRESHOLD_PX * POINTER_DRAG_THRESHOLD_PX;
}

export function dropAssignOp(target, sourceCategoryId) {
  if (!target || target.kind === "add-panel") {
    return null;
  }
  if (target.kind === "uncategorized") {
    return sourceCategoryId == null ? null : { op: "clearCategory" };
  }
  if (target.kind === "catalog" && target.categoryId && target.categoryId !== sourceCategoryId) {
    return { op: "setCategory", categoryId: target.categoryId };
  }
  return null;
}

function buildSidebar(skills, categoryFilter, catalog = [], includeEmptyCatalog = false) {
  return columnsFor(
    skills.slice().sort((left, right) => comparePosix(left.path, right.path)),
    catalog,
    includeEmptyCatalog,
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
