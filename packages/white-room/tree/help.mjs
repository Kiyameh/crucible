export const HELP_ENABLED_KEY = "harness_studio_help_enabled";
export const HELP_DISMISSED_KEY = "harness_studio_help_dismissed";

let currentTopicId = null;

function readIdList(storage, key) {
  try {
    const parsed = JSON.parse(storage.getItem(key) || "[]");
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function writeIdList(storage, key, ids) {
  try {
    storage.setItem(key, JSON.stringify(ids));
  } catch {
    /* ignore quota */
  }
}

export function isHelpEnabled() {
  try {
    return localStorage.getItem(HELP_ENABLED_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setHelpEnabled(enabled) {
  try {
    localStorage.setItem(HELP_ENABLED_KEY, enabled ? "1" : "0");
    if (enabled) {
      localStorage.removeItem(HELP_DISMISSED_KEY);
    }
  } catch {
    /* ignore quota */
  }
  if (!enabled) {
    hideStudioHelp();
  }
}

function isTopicBlocked(id) {
  if (!isHelpEnabled()) {
    return true;
  }
  return readIdList(localStorage, HELP_DISMISSED_KEY).includes(id);
}

function muteCurrent() {
  if (currentTopicId) {
    writeIdList(localStorage, HELP_DISMISSED_KEY, [
      ...new Set([...readIdList(localStorage, HELP_DISMISSED_KEY), currentTopicId]),
    ]);
  }
  hideStudioHelp();
}

export function hideStudioHelp() {
  currentTopicId = null;
  const card = document.getElementById("studio-help-card");
  if (!card) {
    return;
  }
  card.hidden = true;
  card.setAttribute("inert", "");
}

export function showStudioHelp({ id, text }) {
  mountStudioHelpCard();
  currentTopicId = id;
  const textNode = document.getElementById("studio-help-text");
  if (textNode) {
    textNode.textContent = text;
  }
  const blocked = isTopicBlocked(id);
  const card = document.getElementById("studio-help-card");
  card.hidden = blocked;
  card.toggleAttribute("inert", blocked);
}

export function mountStudioHelpCard() {
  if (document.getElementById("studio-help-card")) {
    return;
  }
  const card = document.createElement("aside");
  card.id = "studio-help-card";
  card.hidden = true;
  card.setAttribute("inert", "");
  card.setAttribute("role", "note");
  card.setAttribute("aria-label", "Help");
  card.className =
    "fixed z-50 w-80 max-w-[calc(100vw-2rem)] rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-md shadow-lg flex flex-col gap-gutter-sm";

  const header = document.createElement("div");
  header.className = "flex items-start justify-between gap-gutter-sm";
  const icon = document.createElement("span");
  icon.className = "studio-icon text-help shrink-0";
  icon.style.width = "20px";
  icon.style.height = "20px";
  icon.style.webkitMaskImage = "url(/icons/bulb.svg)";
  icon.style.maskImage = "url(/icons/bulb.svg)";
  icon.setAttribute("aria-hidden", "true");
  const close = document.createElement("button");
  close.id = "studio-help-close-btn";
  close.type = "button";
  close.setAttribute("aria-label", "Close help");
  close.className =
    "inline-flex items-center justify-center w-7 h-7 rounded-full hover:bg-surface-container shrink-0";
  const closeIcon = document.createElement("span");
  closeIcon.className = "studio-icon";
  closeIcon.style.width = "16px";
  closeIcon.style.height = "16px";
  closeIcon.style.webkitMaskImage = "url(/icons/x.svg)";
  closeIcon.style.maskImage = "url(/icons/x.svg)";
  closeIcon.setAttribute("aria-hidden", "true");
  close.append(closeIcon);
  close.addEventListener("click", () => {
    hideStudioHelp();
  });
  header.append(icon, close);

  const text = document.createElement("p");
  text.id = "studio-help-text";
  text.className = "font-body text-body-sm text-on-surface m-0";

  const mute = document.createElement("button");
  mute.id = "studio-help-mute-btn";
  mute.type = "button";
  mute.className = "self-start font-label text-label-sm text-primary hover:underline bg-transparent border-0 p-0";
  mute.textContent = "Don't show again";
  mute.addEventListener("click", () => {
    muteCurrent();
  });

  card.append(header, text, mute);
  document.body.append(card);
}
