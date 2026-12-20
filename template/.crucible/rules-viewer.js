import { buildRulesView } from "./rules-viewer-model.mjs";

let rules = [];
let query = "";
let onlyAuto = false;
let selectedFilename = null;
let activeSectionId = null;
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
const inspKind = document.getElementById("insp-kind");
const inspTitle = document.getElementById("inspector-title");
const inspGlob = document.getElementById("insp-glob");
const inspAuto = document.getElementById("insp-auto");
const inspToc = document.getElementById("insp-toc");
const inspBody = document.getElementById("insp-body");

function refreshView() {
  view = buildRulesView({ rules, query, onlyAuto });
  if (!view.all.some((item) => item.filename === selectedFilename)) {
    selectedFilename = view.all[0]?.filename ?? null;
    activeSectionId = null;
  }
}

function selectedRule() {
  return view.all.find((item) => item.filename === selectedFilename) ?? null;
}

function invokeDotClass(item) {
  if (item.scope === "always") {
    return "bg-light-primary";
  }
  if (item.scope === "glob") {
    return "bg-light-secondary";
  }
  return "bg-light-outline";
}

function invokeBadgeClass(item) {
  if (item.scope === "always") {
    return "bg-light-surface-variant text-light-primary";
  }
  if (item.scope === "glob") {
    return "bg-light-surface-container text-light-secondary";
  }
  return "bg-light-surface-container text-light-on-surface-variant";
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
  setText(rulesCaption, `${view.baseCount} base + additional project rules`);
}

function renderSidebar() {
  sidebarRuleFiles.replaceChildren();
  for (const item of view.all) {
    const isActive = item.filename === selectedFilename;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    btn.className = isActive
      ? "w-full flex items-center justify-between px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-primary"
      : "w-full flex items-center justify-between px-gutter-md py-gutter-xs rounded-full text-light-on-surface-variant hover:bg-light-surface-container";
    const left = document.createElement("span");
    left.className = "flex items-center gap-gutter-sm min-w-0";
    const dot = document.createElement("span");
    dot.className = `w-2 h-2 rounded-full shrink-0 ${invokeDotClass(item)}`;
    const name = document.createElement("span");
    name.className = "font-mono text-mono-sm truncate";
    name.textContent = item.filename.replace(/\.mdc?$/, "");
    left.append(dot, name);
    const count = document.createElement("span");
    count.className = "font-mono text-mono-sm text-light-on-surface-variant tabular-nums";
    count.textContent = String(item.headings.length);
    btn.append(left, count);
    btn.addEventListener("click", () => {
      selectedFilename = item.filename;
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
        "rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-xl text-center";
      const p = document.createElement("p");
      p.className = "font-body text-body-md text-light-on-surface-variant";
      p.textContent = "No rule files match the current filters.";
      empty.append(p);
      rulesCardsContainer.append(empty);
    }
    return;
  }
  for (const item of view.cards) {
    const isSelected = item.filename === selectedFilename;
    const card = document.createElement("article");
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.className = isSelected
      ? "rule-card rounded-md bg-light-surface-container-lowest border-2 border-light-primary p-gutter-lg cursor-pointer flex flex-col gap-gutter-md"
      : "rule-card rounded-md bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary p-gutter-lg cursor-pointer flex flex-col gap-gutter-md";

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
    if (item.kind === "additional") {
      const kindChip = document.createElement("span");
      kindChip.className =
        "px-gutter-sm py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant font-mono text-mono-sm";
      kindChip.textContent = "additional";
      nameRow.append(kindChip);
    }
    const summary = document.createElement("p");
    summary.className = "font-body text-body-sm text-light-on-surface-variant";
    summary.textContent = item.summary;
    titles.append(nameRow, summary);
    header.append(titles);
    card.append(header);

    const meta = document.createElement("div");
    meta.className =
      "flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-surface-container-low";
    const globWrap = document.createElement("div");
    globWrap.className = "flex items-center gap-gutter-xs min-w-0";
    const globLabel = document.createElement("span");
    globLabel.className = "font-label text-label-sm text-light-on-surface-variant shrink-0";
    globLabel.textContent = "glob:";
    const globValue = document.createElement("span");
    globValue.className = "font-mono text-mono-sm truncate";
    globValue.textContent = item.glob;
    globWrap.append(globLabel, globValue);
    const sectionCount = document.createElement("span");
    sectionCount.className = "font-mono text-mono-sm text-light-primary tabular-nums shrink-0";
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
        ? "px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-sm"
        : "px-gutter-md py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface font-label text-label-sm";
      pill.textContent = section.title;
      pill.addEventListener("click", (event) => {
        event.stopPropagation();
        selectedFilename = item.filename;
        activeSectionId = section.id;
        renderAll();
        scrollToSection(section.id);
      });
      chips.append(pill);
    }
    card.append(chips);

    card.addEventListener("click", () => {
      selectedFilename = item.filename;
      activeSectionId = null;
      renderAll();
    });
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectedFilename = item.filename;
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
    return;
  }
  inspectorEl.hidden = false;
  inspBadge.textContent = item.invokeLabel;
  inspBadge.className = `px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${invokeBadgeClass(item)}`;
  setText(inspKind, item.kind);
  setText(inspTitle, item.filename);
  setText(inspGlob, item.glob);
  setText(inspAuto, item.autoLabel);

  inspToc.replaceChildren();
  for (const section of item.sections.filter((entry) => entry.title)) {
    const btn = document.createElement("button");
    btn.type = "button";
    const isSecActive = activeSectionId === section.id;
    btn.className = isSecActive
      ? "px-gutter-sm py-0.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm"
      : "px-gutter-sm py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm";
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
      ? "rounded-DEFAULT bg-light-surface-variant p-gutter-md flex flex-col gap-gutter-xs border border-light-primary"
      : "rounded-DEFAULT bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-xs";
    if (section.title) {
      const heading = document.createElement("h4");
      heading.className = "font-title text-title-sm";
      heading.textContent = section.title;
      block.append(heading);
    }
    const body = document.createElement("p");
    body.className = "font-body text-body-sm text-light-on-surface-variant whitespace-pre-wrap";
    body.textContent = section.body;
    block.append(body);
    inspBody.append(block);
  }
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
    ? "inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary"
    : "inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant";
  renderAll();
});

fetch("/api/inventory")
  .then((response) => {
    if (!response.ok) {
      throw new Error(String(response.status));
    }
    return response.json();
  })
  .then((payload) => {
    rules = payload.rules ?? [];
    selectedFilename = null;
    renderAll();
  })
  .catch(() => {
    rules = [];
    renderAll();
  });
