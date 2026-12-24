import {
  assignedTagsFor,
  canAcknowledge,
  memoryRecordFor,
  scoreListsByLocator,
} from "./memory-join.mjs";

export { assignedTagsFor, canAcknowledge, memoryRecordFor, scoreListsByLocator };

export function withSearchParam(href, label) {
  const url = new URL(href, "http://studio.local/");
  if (label) {
    url.searchParams.set("search", label);
  } else {
    url.searchParams.delete("search");
  }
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
    ? skills.filter((item) => matchesQuery(item, query, { votes }))
    : skills.slice();
  visible.sort((left, right) => comparePosix(left.path, right.path));

  const catalog = query ? [] : catalogEntries(input);
  let columns = columnsFor(visible, catalog);
  if (categoryFilter) {
    columns = columns.filter((column) => column.id === categoryFilter);
  }

  const skillMeans = skills
    .map((item) => scoreFor(votes, item.path).mean)
    .filter((value) => value !== null);
  return {
    columns,
    stats: {
      skillCount: skills.length,
      avgRating: skillMeans.length === 0 ? null : mean(skillMeans),
    },
    sidebar: buildSidebar(skills, categoryFilter, catalogEntries(input)),
  };
}

function liveSkillByMemoryId(skills, memoryRecords) {
  const live = new Map();
  for (const skill of skills ?? []) {
    const record = memoryRecordFor(skill.path, memoryRecords ?? []);
    if (!record || record.orphan) {
      continue;
    }
    live.set(record.id, skill);
  }
  return live;
}

const SAME_COLUMN_OVERLAP = 0.5;
const LEFT_LOOP_GUTTER = 32;

function rectsShareColumn(source, target) {
  const overlap = Math.min(source.right, target.right) - Math.max(source.left, target.left);
  const minWidth = Math.min(source.width, target.width);
  return minWidth > 0 && overlap / minWidth >= SAME_COLUMN_OVERLAP;
}

export function dependencyEdgeGeometry(source, target, origin) {
  const sx = source.left - origin.left + source.width / 2;
  const sy = source.top - origin.top + source.height / 2;
  const tx = target.left - origin.left + target.width / 2;
  const ty = target.top - origin.top + target.height / 2;
  const dx = tx - sx;
  const dy = ty - sy;
  if (rectsShareColumn(source, target)) {
    const startX = source.left - origin.left;
    const startY = sy;
    const endX = target.left - origin.left;
    const endY = ty;
    const loopX = Math.min(startX, endX) - LEFT_LOOP_GUTTER;
    return { startX, startY, endX, endY, c1x: loopX, c1y: startY, c2x: loopX, c2y: endY };
  }
  let startX = sx;
  let startY = sy;
  let endX = tx;
  let endY = ty;
  const horizontal = Math.abs(dx) > Math.abs(dy);
  if (horizontal) {
    startX = dx > 0 ? source.right - origin.left : source.left - origin.left;
    endX = dx > 0 ? target.left - origin.left : target.right - origin.left;
  } else {
    startY = dy > 0 ? source.bottom - origin.top : source.top - origin.top;
    endY = dy > 0 ? target.top - origin.top : target.bottom - origin.top;
  }
  const midX = (startX + endX) / 2;
  const midY = (startY + endY) / 2;
  const curveOffset = Math.min(48, Math.max(18, Math.hypot(endX - startX, endY - startY) * 0.18));
  return {
    startX,
    startY,
    endX,
    endY,
    c1x: horizontal ? midX : startX,
    c1y: (horizontal ? startY : midY) - curveOffset * 0.15,
    c2x: horizontal ? midX : endX,
    c2y: (horizontal ? endY : midY) + curveOffset * 0.15,
  };
}

export function edgePathMidpoint(geo) {
  const t = 0.5;
  const rest = 1 - t;
  const a = rest * rest * rest;
  const b = 3 * rest * rest * t;
  const c = 3 * rest * t * t;
  const d = t * t * t;
  return {
    x: a * geo.startX + b * geo.c1x + c * geo.c2x + d * geo.endX,
    y: a * geo.startY + b * geo.c1y + c * geo.c2y + d * geo.endY,
  };
}

export function dependencyEdges(skills, memoryRecords, dependencyRecords) {
  const live = liveSkillByMemoryId(skills, memoryRecords);
  const edges = [];
  for (const edge of dependencyRecords ?? []) {
    const from = live.get(edge.fromId);
    const to = live.get(edge.toId);
    if (!from || !to) {
      continue;
    }
    edges.push({ id: edge.id, from: from.path, to: to.path });
  }
  return edges;
}

export function relatedPaths(focusPath, skills, memoryRecords, dependencyRecords) {
  const related = new Set();
  if (!focusPath) {
    return related;
  }
  related.add(focusPath);
  for (const edge of dependencyEdges(skills, memoryRecords, dependencyRecords)) {
    if (edge.from === focusPath) {
      related.add(edge.to);
    }
    if (edge.to === focusPath) {
      related.add(edge.from);
    }
  }
  return related;
}

export function dependencyNamesFor(focusPath, skills, memoryRecords, dependencyRecords) {
  const byPath = new Map((skills ?? []).map((item) => [item.path, item]));
  const dependsOn = [];
  const usedBy = [];
  for (const edge of dependencyEdges(skills, memoryRecords, dependencyRecords)) {
    if (edge.from === focusPath) {
      const skill = byPath.get(edge.to);
      if (skill) {
        dependsOn.push(skill.name);
      }
    }
    if (edge.to === focusPath) {
      const skill = byPath.get(edge.from);
      if (skill) {
        usedBy.push(skill.name);
      }
    }
  }
  return { dependsOn, usedBy };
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

export function matchesQuery(skill, query, extra = {}) {
  const parsed = parseSkillSearch(query);
  if (parsed.kind === "tag") {
    return matchesTagSearch(skill, parsed.value);
  }
  if (parsed.kind === "rating") {
    return matchesRatingSearch(skill, parsed.value, extra.votes);
  }
  if (parsed.kind === "used") {
    return matchesUsedSearch(skill, parsed.value, extra.votes);
  }
  if (!parsed.value) {
    return true;
  }
  const haystacks = [skill.name, skill.description]
    .filter((value) => typeof value === "string" && value)
    .map((value) => value.toLowerCase());
  return haystacks.some((value) => value.includes(parsed.value));
}

export function parseSkillSearch(raw) {
  const query = (raw ?? "").trim();
  const prefixed = /^(tag|rating|used):(.*)$/i.exec(query);
  if (!prefixed) {
    return { kind: "text", value: query.toLowerCase() };
  }
  return { kind: prefixed[1].toLowerCase(), value: prefixed[2].trim() };
}

function matchesTagSearch(skill, value) {
  if (!value) {
    return false;
  }
  const needle = value.toLowerCase();
  return (skill.tagLabels ?? []).some(
    (label) => typeof label === "string" && label.toLowerCase().includes(needle),
  );
}

function matchesRatingSearch(skill, value, votes) {
  const min = Number.parseInt(value, 10);
  if (!Number.isInteger(min) || min < MIN_RATING || min > MAX_RATING || String(min) !== value) {
    return false;
  }
  const meanValue = scoreFor(votes ?? {}, skill.path).mean;
  if (meanValue === null) {
    return false;
  }
  const max = min === MAX_RATING ? MAX_RATING : min + 1;
  return min === MAX_RATING ? meanValue === MAX_RATING : meanValue >= min && meanValue < max;
}

function matchesUsedSearch(skill, value, votes) {
  const min = Number.parseInt(value, 10);
  if (!Number.isInteger(min) || min < 0 || String(min) !== value) {
    return false;
  }
  return scoreFor(votes ?? {}, skill.path).count >= min;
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
