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
const addLinkedForm = document.getElementById("add-linked-form");
const status = document.getElementById("settings-status");
const sourceList = document.getElementById("source-list");
const profile = document.getElementById("profile");
const skillsRoot = document.getElementById("skillsRoot");
const rulesRoot = document.getElementById("rulesRoot");
const docsRoot = document.getElementById("docsRoot");
const skillsLayout = document.getElementById("skillsLayout");
const indexFile = document.getElementById("indexFile");
const userRoot = document.getElementById("userRoot");
const userRootFields = document.getElementById("user-root-fields");
const removeLinked = document.getElementById("remove-linked");
const linkedLabel = document.getElementById("linked-label");
const linkedRoot = document.getElementById("linked-root");

let currentConfig = null;
let selectedId = null;

function selectedProject() {
  return currentConfig?.projects.find((project) => project.id === selectedId) ?? currentConfig?.projects[0];
}

function fillSources(config) {
  sourceList.replaceChildren();
  for (const project of config.projects) {
    const option = document.createElement("option");
    option.value = project.id;
    option.textContent = `${project.label} (${project.kind})`;
    if (project.id === selectedId) {
      option.selected = true;
    }
    sourceList.append(option);
  }
}

function fillForm(project) {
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
});

sourceList.addEventListener("change", () => {
  selectedId = sourceList.value;
  const project = selectedProject();
  if (project) {
    fillForm(project);
  }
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
  fillSources(config);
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
    status.textContent = "Saved.";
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

addLinkedForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  status.textContent = "";
  try {
    const response = await fetch("/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        addLinked: { label: linkedLabel.value, root: linkedRoot.value },
      }),
    });
    if (!response.ok) {
      throw new Error(await response.text());
    }
    applyConfig(await response.json());
    linkedLabel.value = "";
    linkedRoot.value = "";
    status.textContent = "Linked source added.";
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "Add failed";
  }
});

loadConfig()
  .then((config) => {
    applyConfig(config);
  })
  .catch((error) => {
    status.textContent = error instanceof Error ? error.message : "Load failed";
  });
