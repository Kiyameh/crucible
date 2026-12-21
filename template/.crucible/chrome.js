import {
  APPEARANCE_KEY,
  nextPreference,
  normalizePreference,
  resolveTheme,
} from "./appearance.mjs";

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

const host = document.getElementById("studio-host");
if (host) {
  host.textContent = window.location.host;
}

const project = document.getElementById("studio-project");
if (project) {
  fetch("/api/project")
    .then((response) => {
      if (!response.ok) {
        throw new Error(String(response.status));
      }
      return response.json();
    })
    .then((payload) => {
      if (payload && typeof payload.name === "string") {
        project.textContent = payload.name;
      }
    })
    .catch(() => {
      project.textContent = "";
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
