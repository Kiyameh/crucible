import { buildRulesView, canAcknowledge, memoryRecordFor } from "./rules-viewer-model.mjs";

let rules = [];
let query = "";
let onlyAuto = false;
let selectedPath = null;
let activeSectionId = null;
let memoryRecords = [];
let memoryLoading = false;
let memoryError = "";
let acknowledgePending = false;
let acknowledgeError = "";
let acknowledgeErrorPath = null;
let view = buildRulesView({ rules: [], query: "", onlyAuto: false });

const sidebarRuleFiles = document.getElementById("sidebar-rule-files");
const sidebarFileCount = document.getElementById("sidebar-file-count");
const rulesCardsContainer = document.getElementById("rules-cards-container");
const rulesCaption = document.getElementById("rules-caption");
const ruleSearch = document.getElementById("rule-search");
const filterAutoBtn = document.getElementById("filter-auto-btn");
const statFilesCount = document.getElementById("stat-files-count");
const statSectionsCount = document.getElementById("stat-sections-count");
const statAutoCount = document.getElementById("stat-auto-count");
const inspectorEl = document.getElementById("rule-inspector");
const inspBadge = document.getElementById("insp-badge");
const inspPath = document.getElementById("insp-path");
const inspTitle = document.getElementById("inspector-title");
const inspGlob = document.getElementById("insp-glob");
const inspAuto = document.getElementById("insp-auto");
const inspToc = document.getElementById("insp-toc");
const inspBody = document.getElementById("insp-body");
const inspAcknowledgeBtn = document.getElementById("insp-acknowledge-btn");
const inspMemoryError = document.getElementById("insp-memory-error");
const memoryStatus = document.getElementById("memory-status");

function refreshView() {
  view = buildRulesView({ rules, query, onlyAuto });
  if (!view.all.some((item) => item.path === selectedPath)) {
    selectedPath = view.all[0]?.path ?? null;
    activeSectionId = null;
  }
}

function selectedRule() {
  return view.all.find((item) => item.path === selectedPath) ?? null;
}

function invokeDotClass(item) {
  if (item.scope === "always") {
    return "bg-primary";
  }
  if (item.scope === "glob") {
    return "bg-secondary";
  }
  return "bg-outline";
}

function invokeBadgeClass(item) {
  if (item.scope === "always") {
    return "bg-surface-variant text-primary";
  }
  if (item.scope === "glob") {
    return "bg-surface-container text-secondary";
  }
  return "bg-surface-container text-on-surface-variant";
}

function setText(el, value) {
  if (el) {
    el.textContent = value;
  }
}

function renderStats() {
  setText(sidebarFileCount, String(view.stats.fileCount));
  setText(statFilesCount, String(view.stats.fileCount));
  setText(statSectionsCount, String(view.stats.sectionCount));
  setText(statAutoCount, String(view.stats.autoCount));
  setText(rulesCaption, `${view.stats.fileCount} rule files`);
}

function renderSidebar() {
  sidebarRuleFiles.replaceChildren();
  for (const item of view.all) {
    const isActive = item.path === selectedPath;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    btn.className = isActive
      ? "w-full flex items-center justify-between px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-primary"
      : "w-full flex items-center justify-between px-gutter-md py-gutter-xs rounded-full text-on-surface-variant hover:bg-surface-container";
    const left = document.createElement("span");
    left.className = "flex items-center gap-gutter-sm min-w-0";
    const dot = document.createElement("span");
    dot.className = `w-2 h-2 rounded-full shrink-0 ${invokeDotClass(item)}`;
    const name = document.createElement("span");
    name.className = "font-mono text-mono-sm truncate";
    name.textContent = item.filename.replace(/\.mdc?$/, "");
    left.append(dot, name);
    const count = document.createElement("span");
    count.className = "font-mono text-mono-sm text-on-surface-variant tabular-nums";
    count.textContent = String(item.headings.length);
    btn.append(left, count);
    btn.addEventListener("click", () => {
      selectedPath = item.path;
      activeSectionId = null;
      renderAll();
    });
    sidebarRuleFiles.append(btn);
  }
}

function renderCards() {
  rulesCardsContainer.replaceChildren();
  if (view.cards.length === 0) {
    if (view.all.length > 0) {
      const empty = document.createElement("div");
      empty.className =
        "rounded-md bg-surface-container-low border border-outline-variant p-gutter-xl text-center";
      const p = document.createElement("p");
      p.className = "font-body text-body-md text-on-surface-variant";
      p.textContent = "No rule files match the current filters.";
      empty.append(p);
      rulesCardsContainer.append(empty);
    }
    return;
  }
  for (const item of view.cards) {
    const isSelected = item.path === selectedPath;
    const card = document.createElement("article");
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.className = isSelected
      ? "rule-card rounded-md bg-surface-container-lowest border-2 border-primary p-gutter-lg cursor-pointer flex flex-col gap-gutter-md"
      : "rule-card rounded-md bg-surface-container-lowest border border-outline-variant hover:border-primary p-gutter-lg cursor-pointer flex flex-col gap-gutter-md";

    const header = document.createElement("div");
    header.className = "flex items-start justify-between gap-gutter-md";
    const titles = document.createElement("div");
    titles.className = "flex flex-col gap-gutter-xs min-w-0";
    const nameRow = document.createElement("div");
    nameRow.className = "flex items-center gap-gutter-sm flex-wrap";
    const filename = document.createElement("span");
    filename.className = "font-headline text-title-md";
    filename.textContent = item.filename;
    const badge = document.createElement("span");
    badge.className = `px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${invokeBadgeClass(item)}`;
    badge.textContent = item.invokeLabel;
    nameRow.append(filename, badge);
    const summary = document.createElement("p");
    summary.className = "font-body text-body-sm text-on-surface-variant";
    summary.textContent = item.summary;
    titles.append(nameRow, summary);
    header.append(titles);
    card.append(header);

    const meta = document.createElement("div");
    meta.className =
      "flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-xs rounded-DEFAULT bg-surface-container-low";
    const globWrap = document.createElement("div");
    globWrap.className = "flex items-center gap-gutter-xs min-w-0";
    const globLabel = document.createElement("span");
    globLabel.className = "font-label text-label-sm text-on-surface-variant shrink-0";
    globLabel.textContent = "glob:";
    const globValue = document.createElement("span");
    globValue.className = "font-mono text-mono-sm truncate";
    globValue.textContent = item.glob;
    globWrap.append(globLabel, globValue);
    const sectionCount = document.createElement("span");
    sectionCount.className = "font-mono text-mono-sm text-primary tabular-nums shrink-0";
    sectionCount.textContent = `${item.headings.length} sections`;
    meta.append(globWrap, sectionCount);
    card.append(meta);

    const chips = document.createElement("div");
    chips.className = "flex flex-wrap gap-gutter-xs";
    for (const section of item.sections.filter((entry) => entry.title)) {
      const pill = document.createElement("button");
      pill.type = "button";
      const isSecActive = isSelected && activeSectionId === section.id;
      pill.className = isSecActive
        ? "px-gutter-md py-gutter-xs rounded-full bg-primary text-on-primary font-label text-label-sm"
        : "px-gutter-md py-gutter-xs rounded-full bg-surface-container text-on-surface font-label text-label-sm";
      pill.textContent = section.title;
      pill.addEventListener("click", (event) => {
        event.stopPropagation();
        selectedPath = item.path;
        activeSectionId = section.id;
        renderAll();
        scrollToSection(section.id);
      });
      chips.append(pill);
    }
    card.append(chips);

    card.addEventListener("click", () => {
      selectedPath = item.path;
      activeSectionId = null;
      renderAll();
    });
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectedPath = item.path;
        activeSectionId = null;
        renderAll();
      }
    });
    rulesCardsContainer.append(card);
  }
}

function renderInspector() {
  const item = selectedRule();
  if (!item) {
    inspectorEl.hidden = true;
    renderAcknowledge();
    return;
  }
  inspectorEl.hidden = false;
  inspBadge.textContent = item.invokeLabel;
  inspBadge.className = `px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${invokeBadgeClass(item)}`;
  setText(inspTitle, item.filename);
  setText(inspPath, item.path);
  setText(inspGlob, item.glob);
  setText(inspAuto, item.autoLabel);

  inspToc.replaceChildren();
  for (const section of item.sections.filter((entry) => entry.title)) {
    const btn = document.createElement("button");
    btn.type = "button";
    const isSecActive = activeSectionId === section.id;
    btn.className = isSecActive
      ? "px-gutter-sm py-0.5 rounded-full bg-primary text-on-primary font-label text-label-sm"
      : "px-gutter-sm py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label text-label-sm";
    btn.textContent = section.title;
    btn.addEventListener("click", () => {
      activeSectionId = section.id;
      renderAll();
      scrollToSection(section.id);
    });
    inspToc.append(btn);
  }

  inspBody.replaceChildren();
  for (const section of item.sections) {
    const isHighlighted = activeSectionId === section.id;
    const block = document.createElement("div");
    block.id = section.id;
    block.className = isHighlighted
      ? "rounded-DEFAULT bg-surface-variant p-gutter-md flex flex-col gap-gutter-xs border border-primary"
      : "rounded-DEFAULT bg-surface-container-low p-gutter-md flex flex-col gap-gutter-xs";
    if (section.title) {
      const heading = document.createElement("h4");
      heading.className = "font-title text-title-sm";
      heading.textContent = section.title;
      block.append(heading);
    }
    const body = document.createElement("p");
    body.className = "font-body text-body-sm text-on-surface-variant whitespace-pre-wrap";
    body.textContent = section.body;
    block.append(body);
    inspBody.append(block);
  }
  renderAcknowledge();
}

function scrollToSection(sectionId) {
  const node = document.getElementById(sectionId);
  node?.scrollIntoView({ block: "nearest" });
}

function renderAll() {
  refreshView();
  renderStats();
  renderSidebar();
  renderCards();
  renderInspector();
}

ruleSearch.addEventListener("input", (event) => {
  query = event.target.value;
  renderAll();
});

filterAutoBtn.addEventListener("click", () => {
  onlyAuto = !onlyAuto;
  filterAutoBtn.setAttribute("aria-pressed", onlyAuto ? "true" : "false");
  filterAutoBtn.className = onlyAuto
    ? "inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-primary text-on-primary"
    : "inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-outline-variant";
  renderAll();
});

function memoryErrorMessage(error) {
  return error instanceof Error && error.message ? error.message : "Memory failed";
}

async function throwHttpError(response) {
  throw new Error((await response.text()).trim() || "Memory failed");
}

function renderMemoryStatus() {
  if (memoryLoading) {
    memoryStatus.hidden = false;
    memoryStatus.textContent = "Loading memory…";
    return;
  }
  if (memoryError) {
    memoryStatus.hidden = false;
    memoryStatus.textContent = memoryError;
    return;
  }
  memoryStatus.hidden = true;
  memoryStatus.textContent = "";
}

function renderAcknowledge() {
  const record = selectedPath ? memoryRecordFor(selectedPath, memoryRecords) : null;
  const visible = Boolean(selectedRule()) && canAcknowledge(record) && !memoryLoading;
  const sheetError = acknowledgeErrorPath === selectedPath ? acknowledgeError : "";
  inspAcknowledgeBtn.hidden = !visible;
  inspAcknowledgeBtn.disabled = acknowledgePending || memoryLoading;
  inspMemoryError.hidden = !sheetError;
  inspMemoryError.textContent = sheetError;
}

function fetchInventory() {
  fetch("/api/inventory")
    .then((response) => {
      if (!response.ok) {
        throw new Error(String(response.status));
      }
      return response.json();
    })
    .then((payload) => {
      rules = payload.rules ?? [];
      selectedPath = null;
      renderAll();
    })
    .catch(() => {
      rules = [];
      renderAll();
    });
}

function fetchMemory() {
  memoryLoading = true;
  memoryError = "";
  acknowledgePending = false;
  acknowledgeError = "";
  acknowledgeErrorPath = null;
  renderMemoryStatus();
  renderAcknowledge();
  fetch("/api/memory/rules")
    .then(async (response) => {
      if (!response.ok) {
        await throwHttpError(response);
      }
      return response.json();
    })
    .then((payload) => {
      memoryRecords = Array.isArray(payload.records) ? payload.records : [];
      memoryLoading = false;
      memoryError = "";
      renderMemoryStatus();
      renderAcknowledge();
    })
    .catch((error) => {
      memoryRecords = [];
      memoryLoading = false;
      memoryError = memoryErrorMessage(error);
      renderMemoryStatus();
      renderAcknowledge();
    });
}

function loadStudioData() {
  fetchInventory();
  fetchMemory();
}

inspAcknowledgeBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  if (acknowledgePending || memoryLoading) {
    return;
  }
  const record = selectedPath ? memoryRecordFor(selectedPath, memoryRecords) : null;
  if (!canAcknowledge(record)) {
    return;
  }
  acknowledgePending = true;
  acknowledgeError = "";
  acknowledgeErrorPath = selectedPath;
  renderAcknowledge();
  fetch("/api/memory/rules", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: record.id }),
  })
    .then(async (response) => {
      if (!response.ok) {
        await throwHttpError(response);
      }
      return response.json();
    })
    .then((updated) => {
      memoryRecords = memoryRecords.map((item) => (item.id === updated.id ? updated : item));
      acknowledgePending = false;
      acknowledgeError = "";
      acknowledgeErrorPath = null;
      renderAcknowledge();
    })
    .catch((error) => {
      acknowledgePending = false;
      acknowledgeError = memoryErrorMessage(error);
      renderAcknowledge();
    });
});

loadStudioData();
document.addEventListener("crucible-source-change", loadStudioData);
