export const APPEARANCE_KEY = "harness_studio_appearance";

export function normalizePreference(value) {
  if (value === "light" || value === "dark" || value === "system") {
    return value;
  }
  return "system";
}

export function resolveTheme(preference, prefersDark) {
  const normalized = normalizePreference(preference);
  if (normalized === "system") {
    return prefersDark ? "dark" : "light";
  }
  return normalized;
}

const PREFERENCE_CYCLE = ["system", "dark", "light"];

export function nextPreference(value) {
  const current = normalizePreference(value);
  const index = PREFERENCE_CYCLE.indexOf(current);
  return PREFERENCE_CYCLE[(index + 1) % PREFERENCE_CYCLE.length];
}
