const PHASE_IDS = [
  "concept",
  "design",
  "development",
  "validation",
  "content",
  "distribution",
];
const TRANSVERSAL_IDS = ["config", "documentation", "tools", "core"];
const STACK_PHASE = "stack";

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
    visible.sort((left, right) => left.path.localeCompare(right.path));
  }

  const phases = columnsFor(PHASE_IDS, visible, (item) => isPhaseSkill(item));
  appendUnknownColumns(
    phases,
    visible,
    (item) => isPhaseSkill(item) && !PHASE_IDS.includes(item.phase),
    (item) => item.phase || "unknown",
  );

  const transversal = columnsFor(TRANSVERSAL_IDS, visible, (item) =>
    TRANSVERSAL_IDS.includes(item.phase),
  );

  const allStackSkills = skills.filter((item) => item.phase === STACK_PHASE);
  const visibleStackSkills = visible.filter((item) => item.phase === STACK_PHASE);
  const techIds = unique(
    allStackSkills
      .map((item) => item.technology)
      .filter((value) => typeof value === "string" && value),
  );
  const stack = columnsFor(techIds, visibleStackSkills, () => true, (item) => item.technology);
  const hasUnknownTech = allStackSkills.some((item) => !item.technology);
  if (hasUnknownTech) {
    stack.push(
      column(
        "unknown",
        "unknown",
        "stack",
        visibleStackSkills.filter((item) => !item.technology),
      ),
    );
  }

  applyDim(phases, categoryFilter, "phase");
  applyDim(transversal, categoryFilter, "transversal");
  applyDim(stack, categoryFilter, "stack");

  const depCount = skills.reduce((sum, item) => sum + (item.dependencies ?? []).length, 0);
  const voteValues = Object.values(votes).filter((value) => typeof value === "number");
  return {
    bands: { phases, transversal, stack },
    stats: {
      skillCount: skills.length,
      depCount,
      avgRating: voteValues.length === 0 ? null : mean(voteValues),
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
  const haystacks = [skill.name, skill.description, skill.phase, skill.technology]
    .filter((value) => typeof value === "string" && value)
    .map((value) => value.toLowerCase());
  return haystacks.some((value) => value.includes(query));
}

function isPhaseSkill(item) {
  return item.phase !== STACK_PHASE && !TRANSVERSAL_IDS.includes(item.phase);
}

function columnsFor(ids, skills, predicate, idOf = (item) => item.phase) {
  return ids.map((id) =>
    column(
      id,
      id,
      predicate === isPhaseSkill || PHASE_IDS.includes(id) ? "phase" : undefined,
      skills.filter((item) => predicate(item) && idOf(item) === id),
    ),
  );
}

function column(id, label, group, skills) {
  const resolvedGroup =
    group ??
    (TRANSVERSAL_IDS.includes(id) ? "transversal" : id === "unknown" ? "stack" : "phase");
  return { id, label, group: resolvedGroup, skills, dimmed: false };
}

function appendUnknownColumns(columns, skills, predicate, idOf) {
  const extras = unique(
    skills.filter(predicate).map(idOf).filter((id) => !columns.some((column) => column.id === id)),
  );
  for (const id of extras) {
    columns.push(
      column(
        id,
        id,
        "phase",
        skills.filter((item) => predicate(item) && idOf(item) === id),
      ),
    );
  }
}

function applyDim(columns, categoryFilter, band) {
  if (!categoryFilter) {
    for (const column of columns) {
      column.dimmed = false;
    }
    return;
  }
  for (const column of columns) {
    if (categoryFilter === "stack" && band === "stack") {
      column.dimmed = false;
      continue;
    }
    column.dimmed = column.id !== categoryFilter;
  }
}

function buildSidebar(skills, categoryFilter) {
  const items = [];
  for (const id of PHASE_IDS) {
    items.push(sidebarItem(id, "phase", skills.filter((item) => item.phase === id).length, categoryFilter));
  }
  for (const id of TRANSVERSAL_IDS) {
    items.push(
      sidebarItem(id, "transversal", skills.filter((item) => item.phase === id).length, categoryFilter),
    );
  }
  const stackSkills = skills.filter((item) => item.phase === STACK_PHASE);
  items.push(sidebarItem("stack", "stack", stackSkills.length, categoryFilter));
  const techs = unique(
    stackSkills.map((item) => item.technology).filter((value) => typeof value === "string" && value),
  );
  for (const id of techs) {
    items.push(
      sidebarItem(
        id,
        "technology",
        stackSkills.filter((item) => item.technology === id).length,
        categoryFilter,
      ),
    );
  }
  return items;
}

function sidebarItem(id, group, count, categoryFilter) {
  return { id, group, count, pressed: categoryFilter === id };
}

function compareByRating(left, right, votes) {
  const leftVote = votes[left.path];
  const rightVote = votes[right.path];
  const leftRank = typeof leftVote === "number" ? leftVote : -1;
  const rightRank = typeof rightVote === "number" ? rightVote : -1;
  if (rightRank !== leftRank) {
    return rightRank - leftRank;
  }
  return left.path.localeCompare(right.path);
}

function unique(values) {
  return [...new Set(values)];
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
