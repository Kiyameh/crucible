const PROFILE_DEFAULTS = {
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

const form = document.getElementById("settings-form");
const status = document.getElementById("settings-status");
const profile = document.getElementById("profile");
const skillsRoot = document.getElementById("skillsRoot");
const rulesRoot = document.getElementById("rulesRoot");
const docsRoot = document.getElementById("docsRoot");
const skillsLayout = document.getElementById("skillsLayout");
const indexFile = document.getElementById("indexFile");

function activeProject(config) {
  return config.projects.find((project) => project.id === config.activeProjectId) ?? config.projects[0];
}

function fillForm(project) {
  profile.value = project.profile;
  skillsRoot.value = project.skillsRoot;
  rulesRoot.value = project.rulesRoot;
  docsRoot.value = project.docsRoot;
  skillsLayout.value = project.skillsLayout;
  indexFile.textContent = project.indexFile || "none";
}

function applyProfileDefaults(name) {
  const defaults = PROFILE_DEFAULTS[name];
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
  applyProfileDefaults(profile.value);
});

async function loadConfig() {
  const response = await fetch("/api/config");
  if (!response.ok) {
    throw new Error(await response.text());
  }
  return response.json();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  status.textContent = "";
  try {
    const current = await loadConfig();
    const active = activeProject(current);
    const payload = {
      version: 1,
      activeProjectId: current.activeProjectId,
      projects: current.projects.map((project) =>
        project.id === active.id
          ? {
              id: active.id,
              profile: profile.value,
              skillsRoot: skillsRoot.value,
              rulesRoot: rulesRoot.value,
              docsRoot: docsRoot.value,
              skillsLayout: skillsLayout.value,
              ...(indexFile.textContent !== "none" ? { indexFile: indexFile.textContent } : {}),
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
    fillForm(activeProject(await response.json()));
    status.textContent = "Saved.";
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "Save failed";
  }
});

loadConfig()
  .then((config) => {
    fillForm(activeProject(config));
  })
  .catch((error) => {
    status.textContent = error instanceof Error ? error.message : "Load failed";
  });
