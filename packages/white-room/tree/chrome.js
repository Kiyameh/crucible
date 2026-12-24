import {
  APPEARANCE_KEY,
  nextPreference,
  normalizePreference,
  resolveTheme,
} from "./appearance.mjs";
import { mountStudioHelpCard } from "./help.mjs";

const APPEARANCE_ICONS = {
  system: "/icons/device-desktop.svg",
  dark: "/icons/moon.svg",
  light: "/icons/sun.svg",
};

const APPEARANCE_LABELS = {
  system: "Appearance: System",
  dark: "Appearance: Dark",
  light: "Appearance: Light",
};

const project = document.getElementById("studio-project");
if (project) {
  function fillSources(payload) {
    const selected = payload.activeProjectId;
    project.replaceChildren();
    for (const source of payload.projects ?? []) {
      const option = document.createElement("option");
      option.value = source.id;
      option.textContent = source.label;
      if (source.id === selected) {
        option.selected = true;
      }
      project.append(option);
    }
  }

  fetch("/api/projects")
    .then((response) => {
      if (!response.ok) {
        throw new Error(String(response.status));
      }
      return response.json();
    })
    .then(fillSources)
    .catch(() => {
      project.replaceChildren();
    });

  project.addEventListener("change", () => {
    fetch("/api/projects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activeProjectId: project.value }),
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error(String(response.status));
        }
        return response.json();
      })
      .then((payload) => {
        fillSources(payload);
        document.dispatchEvent(new Event("crucible-source-change"));
      })
      .catch(() => {});
  });
}

function readPreference() {
  try {
    return normalizePreference(localStorage.getItem(APPEARANCE_KEY));
  } catch {
    return "system";
  }
}

function writePreference(preference) {
  try {
    localStorage.setItem(APPEARANCE_KEY, preference);
  } catch {
    /* ignore quota */
  }
}

function applyAppearance(preference) {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = resolveTheme(preference, prefersDark);
  document.documentElement.classList.toggle("dark", theme === "dark");
  const button = document.getElementById("appearance-cycle");
  const icon = document.getElementById("appearance-cycle-icon");
  if (button) {
    button.setAttribute("aria-label", APPEARANCE_LABELS[preference]);
  }
  if (icon) {
    const iconUrl = `url(${APPEARANCE_ICONS[preference]})`;
    icon.style.webkitMaskImage = iconUrl;
    icon.style.maskImage = iconUrl;
  }
  document.dispatchEvent(new Event("harness-appearance-change"));
}

const schemeQuery = window.matchMedia("(prefers-color-scheme: dark)");
schemeQuery.addEventListener("change", () => {
  if (readPreference() === "system") {
    applyAppearance("system");
  }
});

const appearanceCycle = document.getElementById("appearance-cycle");
if (appearanceCycle) {
  appearanceCycle.addEventListener("click", () => {
    const preference = nextPreference(readPreference());
    writePreference(preference);
    applyAppearance(preference);
  });
}

applyAppearance(readPreference());
mountStudioHelpCard();
