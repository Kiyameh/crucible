const UNCATEGORIZED = "uncategorized";
const MIN_RATING = 1;
const MAX_RATING = 5;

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

  let columns = columnsFor(visible);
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
    sidebar: buildSidebar(skills, categoryFilter),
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

export function matchesQuery(skill, query) {
  const haystacks = [skill.name, skill.description, skill.category]
    .filter((value) => typeof value === "string" && value)
    .map((value) => value.toLowerCase());
  return haystacks.some((value) => value.includes(query));
}

function categoryId(display) {
  return (display ?? "").trim().toLowerCase();
}

function columnsFor(skills) {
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
        skills: [],
      });
      order.push(id);
    }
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

function buildSidebar(skills, categoryFilter) {
  return columnsFor(skills.slice().sort((left, right) => comparePosix(left.path, right.path))).map(
    (column) => ({
      id: column.id,
      label: column.label,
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
