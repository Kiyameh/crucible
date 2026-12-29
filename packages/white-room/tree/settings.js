import { isHelpEnabled, setHelpEnabled } from "./help.mjs";

const PROJECT_DEFAULTS = {
  cursor: {
    skillsRoot: ".cursor/skills",
    rulesRoot: ".cursor/rules",
    docsRoot: "docs",
    indexFile: "",
  },
  claude: {
    skillsRoot: ".claude/skills",
    rulesRoot: ".claude/rules",
    docsRoot: "docs",
    indexFile: "CLAUDE.md",
  },
  other: {
    skillsRoot: ".agents/skills",
    rulesRoot: ".agents/rules",
    docsRoot: "docs",
    indexFile: "AGENTS.md",
  },
};

const USER_DEFAULTS = {
  cursor: {
    skillsRoot: "skills",
    rulesRoot: "rules",
    docsRoot: "docs",
    indexFile: "",
  },
  claude: {
    skillsRoot: "skills",
    rulesRoot: "rules",
    docsRoot: "docs",
    indexFile: "CLAUDE.md",
  },
  other: {
    skillsRoot: "skills",
    rulesRoot: "rules",
    docsRoot: "docs",
    indexFile: "AGENTS.md",
  },
};

const form = document.getElementById("settings-form");
const addWorkspaceForm = document.getElementById("add-workspace-form");
const status = document.getElementById("settings-status");
const tabs = document.getElementById("workspace-tabs");
const profile = document.getElementById("profile");
const skillsRoot = document.getElementById("skillsRoot");
const rulesRoot = document.getElementById("rulesRoot");
const docsRoot = document.getElementById("docsRoot");
const indexFile = document.getElementById("indexFile");
const userRoot = document.getElementById("userRoot");
const userRootFields = document.getElementById("user-root-fields");
const removeLinked = document.getElementById("remove-linked");
const newWorkspaceName = document.getElementById("new-ws-name");
const cancelAdd = document.getElementById("cancel-add-ws");
const addWorkspaceButton = document.getElementById("add-workspace-btn");
const hostNameNote = document.getElementById("new-ws-host-name");
const resetScoresSkill = document.getElementById("reset-scores-skill");
const metadataWarning = document.getElementById("metadata-warning");
const statAvgScore = document.getElementById("stat-avg-score");
const statUses = document.getElementById("stat-uses");
const statCategory = document.getElementById("stat-category");
const statRelations = document.getElementById("stat-relations");
const statTags = document.getElementById("stat-tags");

const RESET_BTN_CLASS =
  "inline-flex items-center justify-center self-start px-gutter-md py-gutter-xs rounded-full border border-outline-variant font-label text-label-md";

const METADATA_ACTIONS = {
  scores: {
    button: document.getElementById("reset-scores-btn"),
    label: "Delete usage & scores",
    warning:
      "This removes every usage score for the selection. Ratings and use counts on the map will reset.",
  },
  categories: {
    button: document.getElementById("reset-categories-btn"),
    label: "Delete categories",
    warning: "This unassigns categories from the selection. Those skills return to uncategorized.",
  },
  relations: {
    button: document.getElementById("reset-relations-btn"),
    label: "Delete relations",
    warning: "This deletes dependency relations for the selection. Arrows on the map will disappear.",
  },
  tags: {
    button: document.getElementById("reset-tags-btn"),
    label: "Delete tags",
    warning: "This removes tags from the selection. Tag filters will no longer match those skills.",
  },
};

let currentConfig = null;
let selectedId = null;
let pendingMetaAction = null;
let resetScoresBusy = false;
let metadataSkills = [];
let metadataCategories = new Map();
let metadataDependencies = [];

function selectedProject() {
  return currentConfig?.projects.find((project) => project.id === selectedId) ?? currentConfig?.projects[0];
}

function orderedWorkspaces(projects) {
  const users = [];
  const rest = [];
  for (const project of projects) {
    if (project.kind === "user") {
      users.push(project);
    } else {
      rest.push(project);
    }
  }
  rest.sort((left, right) => left.label.localeCompare(right.label));
  users.sort((left, right) => left.label.localeCompare(right.label));
  return [...rest, ...users];
}

function fillTabs(config) {
  tabs.replaceChildren();
  for (const project of orderedWorkspaces(config.projects)) {
    const isActive = project.id === selectedId;
    const button = document.createElement("button");
    button.type = "button";
    button.role = "tab";
    button.setAttribute("aria-selected", isActive ? "true" : "false");
    button.setAttribute("aria-controls", "settings-form");
    button.className = isActive
      ? "inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-primary text-on-primary font-label text-label-md"
      : "inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant hover:bg-surface-container hover:text-on-surface font-label text-label-md";
    button.textContent = project.label;
    button.addEventListener("click", () => {
      selectedId = project.id;
      status.textContent = "";
      applyConfig(currentConfig);
    });
    tabs.append(button);
  }
}

function fillForm(project) {
  profile.value = project.profile;
  skillsRoot.value = project.skillsRoot;
  rulesRoot.value = project.rulesRoot;
  docsRoot.value = project.docsRoot;
  indexFile.textContent = project.indexFile || "none";
  userRoot.value = project.kind === "user" ? project.root ?? "" : "";
  userRootFields.hidden = project.kind !== "user";
  removeLinked.hidden = project.kind !== "linked";
}

function applyProfileDefaults(name, kind) {
  const defaults = kind === "user" ? USER_DEFAULTS[name] : PROJECT_DEFAULTS[name];
  if (!defaults) {
    return;
  }
  skillsRoot.value = defaults.skillsRoot;
  rulesRoot.value = defaults.rulesRoot;
  docsRoot.value = defaults.docsRoot;
  indexFile.textContent = defaults.indexFile || "none";
}

profile.addEventListener("change", () => {
  applyProfileDefaults(profile.value, selectedProject()?.kind);
});

async function loadConfig() {
  const response = await fetch("/api/config");
  if (!response.ok) {
    throw new Error(await response.text());
  }
  return response.json();
}

function applyConfig(config) {
  currentConfig = config;
  if (!config.projects.some((project) => project.id === selectedId)) {
    selectedId = config.activeProjectId;
  }
  fillTabs(config);
  const host = config.projects.find((project) => project.kind === "host");
  hostNameNote.textContent = host?.label ?? "host";
  const project = selectedProject();
  if (project) {
    fillForm(project);
    void loadResetSkillOptions();
  }
}

function renderMetaButtons() {
  for (const [action, entry] of Object.entries(METADATA_ACTIONS)) {
    entry.button.className = RESET_BTN_CLASS;
    entry.button.textContent = pendingMetaAction === action ? "Confirm" : entry.label;
  }
  if (pendingMetaAction) {
    metadataWarning.hidden = false;
    metadataWarning.textContent = METADATA_ACTIONS[pendingMetaAction].warning;
  } else {
    metadataWarning.hidden = true;
    metadataWarning.textContent = "";
  }
}

function selectedMetadataRecords() {
  if (resetScoresSkill.value === "all") {
    return metadataSkills;
  }
  return metadataSkills.filter((record) => record.id === resetScoresSkill.value);
}

function renderMetadataStats() {
  const records = selectedMetadataRecords();
  const scores = records.flatMap((record) => record.scores ?? []);
  const uses = scores.length;
  const avg = uses === 0 ? null : scores.reduce((sum, value) => sum + value, 0) / uses;
  const assigned = records.filter((record) => record.categoryId);
  const ids = new Set(records.map((record) => record.id));
  const relations = metadataDependencies.filter(
    (edge) => ids.has(edge.fromId) || ids.has(edge.toId),
  ).length;
  const tags = records.reduce((sum, record) => sum + (record.tagIds?.length ?? 0), 0);
  statAvgScore.textContent = avg === null ? "—" : avg.toFixed(1);
  statUses.textContent = String(uses);
  statCategory.textContent =
    records.length === 1
      ? (metadataCategories.get(records[0].categoryId) ?? "—")
      : String(assigned.length);
  statRelations.textContent = String(relations);
  statTags.textContent = String(tags);
}

async function ensureActiveProject() {
  if (!selectedId || currentConfig?.activeProjectId === selectedId) {
    return;
  }
  const response = await fetch("/api/projects", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ activeProjectId: selectedId }),
  });
  if (!response.ok) {
    throw new Error(await response.text());
  }
  const payload = await response.json();
  currentConfig = {
    ...currentConfig,
    activeProjectId: payload.activeProjectId,
  };
  const studioProject = document.getElementById("studio-project");
  if (studioProject) {
    studioProject.value = selectedId;
  }
  document.dispatchEvent(new Event("crucible-source-change"));
}

async function loadResetSkillOptions() {
  pendingMetaAction = null;
  renderMetaButtons();
  try {
    await ensureActiveProject();
    const [inventoryResponse, memoryResponse, categoriesResponse, dependenciesResponse] =
      await Promise.all([
        fetch("/api/inventory"),
        fetch("/api/memory/skills"),
        fetch("/api/memory/categories"),
        fetch("/api/memory/dependencies"),
      ]);
    if (!inventoryResponse.ok) {
      throw new Error(await inventoryResponse.text());
    }
    if (!memoryResponse.ok) {
      throw new Error(await memoryResponse.text());
    }
    if (!categoriesResponse.ok) {
      throw new Error(await categoriesResponse.text());
    }
    if (!dependenciesResponse.ok) {
      throw new Error(await dependenciesResponse.text());
    }
    const inventory = await inventoryResponse.json();
    const memory = await memoryResponse.json();
    const categories = await categoriesResponse.json();
    const dependencies = await dependenciesResponse.json();
    metadataSkills = memory.records ?? [];
    metadataCategories = new Map(
      (categories.records ?? []).map((record) => [record.id, record.label]),
    );
    metadataDependencies = dependencies.records ?? [];
    const byLocator = new Map(metadataSkills.map((record) => [record.locator, record]));
    const previous = resetScoresSkill.value || "all";
    resetScoresSkill.replaceChildren();
    const allOption = document.createElement("option");
    allOption.value = "all";
    allOption.textContent = "All";
    resetScoresSkill.append(allOption);
    const skills = [...(inventory.skills ?? [])].toSorted((left, right) =>
      left.name.localeCompare(right.name),
    );
    for (const skill of skills) {
      const record = byLocator.get(skill.path);
      if (!record) {
        continue;
      }
      const option = document.createElement("option");
      option.value = record.id;
      option.textContent = skill.name;
      resetScoresSkill.append(option);
    }
    resetScoresSkill.value = [...resetScoresSkill.options].some((option) => option.value === previous)
      ? previous
      : "all";
    renderMetadataStats();
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "Load skills failed";
  }
}

function metadataPatchFor(action) {
  const all = resetScoresSkill.value === "all";
  if (action === "relations") {
    return {
      url: "/api/memory/dependencies",
      body: all
        ? { op: "clearDependencies" }
        : { op: "clearDependencies", skillId: resetScoresSkill.value },
    };
  }
  const op =
    action === "scores" ? "clearScores" : action === "categories" ? "clearCategory" : "clearTags";
  return {
    url: "/api/memory/skills",
    body: all ? { op } : { id: resetScoresSkill.value, op },
  };
}

resetScoresSkill.addEventListener("change", () => {
  pendingMetaAction = null;
  renderMetaButtons();
  renderMetadataStats();
});

for (const action of Object.keys(METADATA_ACTIONS)) {
  METADATA_ACTIONS[action].button.addEventListener("click", async () => {
    if (resetScoresBusy) {
      return;
    }
    if (pendingMetaAction !== action) {
      pendingMetaAction = action;
      renderMetaButtons();
      return;
    }
    resetScoresBusy = true;
    status.textContent = "";
    try {
      await ensureActiveProject();
      const patch = metadataPatchFor(action);
      const response = await fetch(patch.url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch.body),
      });
      if (!response.ok) {
        throw new Error(await response.text());
      }
      pendingMetaAction = null;
      await loadResetSkillOptions();
      const target =
        resetScoresSkill.value === "all"
          ? "all skills"
          : `"${resetScoresSkill.selectedOptions[0]?.textContent ?? "skill"}"`;
      status.textContent = `Deleted ${action} for ${target}`;
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : "Reset failed";
    } finally {
      resetScoresBusy = false;
    }
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  status.textContent = "";
  try {
    const current = await loadConfig();
    const payload = {
      version: 1,
      activeProjectId: current.activeProjectId,
      projects: current.projects.map((project) =>
        project.id === selectedId
          ? {
              id: project.id,
              kind: project.kind,
              label: project.label,
              profile: profile.value,
              skillsRoot: skillsRoot.value,
              rulesRoot: rulesRoot.value,
              docsRoot: docsRoot.value,
              ...(indexFile.textContent !== "none" ? { indexFile: indexFile.textContent } : {}),
              ...(project.kind === "user" ? { root: userRoot.value } : {}),
              ...(project.kind === "linked" ? { root: project.root } : {}),
            }
          : project,
      ),
    };
    const response = await fetch("/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw new Error(await response.text());
    }
    applyConfig(await response.json());
    status.textContent = `Saved settings for "${selectedProject()?.label ?? "workspace"}"`;
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "Save failed";
  }
});

removeLinked.addEventListener("click", async () => {
  status.textContent = "";
  try {
    const response = await fetch("/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deleteProjectId: selectedId }),
    });
    if (!response.ok) {
      throw new Error(await response.text());
    }
    selectedId = "host";
    applyConfig(await response.json());
    status.textContent = "Removed.";
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "Remove failed";
  }
});

addWorkspaceForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  status.textContent = "";
  const name = newWorkspaceName.value.trim();
  if (!name) {
    return;
  }
  try {
    const response = await fetch("/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addLinked: { label: name, root: name } }),
    });
    if (!response.ok) {
      throw new Error(await response.text());
    }
    const next = await response.json();
    selectedId = next.projects.at(-1)?.id ?? selectedId;
    newWorkspaceName.value = "";
    addWorkspaceForm.hidden = true;
    applyConfig(next);
    status.textContent = `Added workspace "${name}"`;
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "Add failed";
  }
});

addWorkspaceButton.addEventListener("click", () => {
  addWorkspaceForm.hidden = !addWorkspaceForm.hidden;
  if (!addWorkspaceForm.hidden) {
    newWorkspaceName.focus();
  }
});

cancelAdd.addEventListener("click", () => {
  newWorkspaceName.value = "";
  addWorkspaceForm.hidden = true;
});

const helpEnabledCheckbox = document.getElementById("help-enabled-checkbox");
helpEnabledCheckbox.checked = isHelpEnabled();
helpEnabledCheckbox.addEventListener("change", () => {
  setHelpEnabled(helpEnabledCheckbox.checked);
});

loadConfig()
  .then((config) => {
    applyConfig(config);
  })
  .catch((error) => {
    status.textContent = error instanceof Error ? error.message : "Load failed";
  });
