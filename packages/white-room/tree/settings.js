const PROJECT_DEFAULTS = {
  cursor: {
    skillsRoot: ".cursor/skills",
    rulesRoot: ".cursor/rules",
    docsRoot: "docs",
    skillsLayout: "nested",
    indexFile: "",
  },
  claude: {
    skillsRoot: ".claude/skills",
    rulesRoot: ".claude/rules",
    docsRoot: "docs",
    skillsLayout: "flat",
    indexFile: "CLAUDE.md",
  },
  other: {
    skillsRoot: ".agents/skills",
    rulesRoot: ".agents/rules",
    docsRoot: "docs",
    skillsLayout: "nested",
    indexFile: "AGENTS.md",
  },
};

const USER_DEFAULTS = {
  cursor: {
    skillsRoot: "skills",
    rulesRoot: "rules",
    docsRoot: "docs",
    skillsLayout: "nested",
    indexFile: "",
  },
  claude: {
    skillsRoot: "skills",
    rulesRoot: "rules",
    docsRoot: "docs",
    skillsLayout: "flat",
    indexFile: "CLAUDE.md",
  },
  other: {
    skillsRoot: "skills",
    rulesRoot: "rules",
    docsRoot: "docs",
    skillsLayout: "nested",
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
const skillsLayout = document.getElementById("skillsLayout");
const indexFile = document.getElementById("indexFile");
const userRoot = document.getElementById("userRoot");
const userRootFields = document.getElementById("user-root-fields");
const removeLinked = document.getElementById("remove-linked");
const newWorkspaceName = document.getElementById("new-ws-name");
const cancelAdd = document.getElementById("cancel-add-ws");
const addWorkspaceButton = document.getElementById("add-workspace-btn");
const formTitle = document.getElementById("ws-form-title");
const hostChip = document.getElementById("ws-host-chip");
const profilePill = document.getElementById("ws-profile-pill");
const hostNameNote = document.getElementById("new-ws-host-name");

let currentConfig = null;
let selectedId = null;

function selectedProject() {
  return currentConfig?.projects.find((project) => project.id === selectedId) ?? currentConfig?.projects[0];
}

function fillTabs(config) {
  tabs.replaceChildren();
  for (const project of config.projects) {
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
  formTitle.textContent = project.label;
  hostChip.hidden = project.kind !== "host";
  profilePill.textContent = `profile: ${project.profile}`;
  profile.value = project.profile;
  skillsRoot.value = project.skillsRoot;
  rulesRoot.value = project.rulesRoot;
  docsRoot.value = project.docsRoot;
  skillsLayout.value = project.skillsLayout;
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
  skillsLayout.value = defaults.skillsLayout;
  indexFile.textContent = defaults.indexFile || "none";
}

profile.addEventListener("change", () => {
  applyProfileDefaults(profile.value, selectedProject()?.kind);
  profilePill.textContent = `profile: ${profile.value}`;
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
  }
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
              skillsLayout: skillsLayout.value,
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
    status.textContent = `Saved settings for "${formTitle.textContent}"`;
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

loadConfig()
  .then((config) => {
    applyConfig(config);
  })
  .catch((error) => {
    status.textContent = error instanceof Error ? error.message : "Load failed";
  });
