import { buildDocsView } from "./docs-viewer-model.mjs";

const DIR_LABELS = {
  glossary: "Glossary",
  specs: "specs/",
  context: "context/",
  adr: "adr/",
};

let docs = { glossary: null, specs: [], context: [], adr: [] };
let glossaryMarkdown = "";
let query = "";
let dirFilter = null;
let selectedPath = null;
let view = buildDocsView({ docs, glossaryMarkdown, query, dirFilter });
const fileCache = new Map();

const sidebarDirList = document.getElementById("sidebar-dir-list");
const resetDirBtn = document.getElementById("reset-dir-btn");
const glossarySection = document.getElementById("glossary-section");
const directoriesContainer = document.getElementById("directories-container");
const docSearch = document.getElementById("doc-search");
const statTotalDocs = document.getElementById("stat-total-docs");
const statTotalTerms = document.getElementById("stat-total-terms");
const prevPath = document.getElementById("prev-path");
const previewTitle = document.getElementById("preview-title");
const prevStatus = document.getElementById("prev-status");
const prevUpdated = document.getElementById("prev-updated");
const prevBody = document.getElementById("prev-body");
const expandDocBtn = document.getElementById("expand-doc-btn");
const docModal = document.getElementById("doc-modal");
const modalPath = document.getElementById("modal-path");
const modalTitle = document.getElementById("modal-title");
const modalBody = document.getElementById("modal-body");
const modalCloseBtn = document.getElementById("modal-close-btn");

function refreshView() {
  view = buildDocsView({ docs, glossaryMarkdown, query, dirFilter });
  if (!visiblePaths().includes(selectedPath)) {
    selectedPath = visiblePaths()[0] ?? null;
  }
}

function visiblePaths() {
  const paths = [];
  if (view.showGlossary && view.glossary) {
    paths.push(view.glossary.path);
  }
  for (const item of view.groups.specs) {
    paths.push(item.path);
    for (const issue of item.issues) {
      paths.push(issue.path);
    }
  }
  for (const item of view.groups.context) {
    paths.push(item.path);
  }
  for (const item of view.groups.adr) {
    paths.push(item.path);
  }
  return paths;
}

function selectedMeta() {
  if (view.glossary && selectedPath === view.glossary.path) {
    return {
      path: view.glossary.path,
      title: view.glossary.title,
      status: undefined,
      updated: view.glossary.updated,
      terms: view.glossary.terms,
    };
  }
  for (const item of view.groups.specs) {
    if (item.path === selectedPath) {
      return item;
    }
    const issue = item.issues.find((entry) => entry.path === selectedPath);
    if (issue) {
      return {
        path: issue.path,
        title: issue.filename,
      };
    }
  }
  return (
    view.groups.context.find((item) => item.path === selectedPath) ??
    view.groups.adr.find((item) => item.path === selectedPath) ??
    null
  );
}

function setText(el, value) {
  if (el) {
    el.textContent = value;
  }
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function inlineMarkdown(text) {
  return text
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" rel="noreferrer">$1</a>');
}

function renderMarkdown(source) {
  const lines = escapeHtml(source.replaceAll("\r\n", "\n")).split("\n");
  const html = [];
  let listTag = null;
  let inCode = false;
  const codeLines = [];

  const closeList = () => {
    if (listTag) {
      html.push(`</${listTag}>`);
      listTag = null;
    }
  };

  const openList = (tag) => {
    if (listTag !== tag) {
      closeList();
      html.push(`<${tag}>`);
      listTag = tag;
    }
  };

  for (const line of lines) {
    if (line.startsWith("```")) {
      if (inCode) {
        html.push(`<pre><code>${codeLines.join("\n")}</code></pre>`);
        codeLines.length = 0;
        inCode = false;
      } else {
        closeList();
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }
    const heading = /^(#{1,4})\s+(.+)$/.exec(line);
    if (heading) {
      closeList();
      const level = heading[1].length;
      html.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`);
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      openList("ul");
      html.push(`<li>${inlineMarkdown(line.replace(/^[-*]\s+/, ""))}</li>`);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      openList("ol");
      html.push(`<li>${inlineMarkdown(line.replace(/^\d+\.\s+/, ""))}</li>`);
      continue;
    }
    if (line.trim() === "") {
      closeList();
      continue;
    }
    closeList();
    html.push(`<p>${inlineMarkdown(line)}</p>`);
  }
  if (inCode) {
    html.push(`<pre><code>${codeLines.join("\n")}</code></pre>`);
  }
  closeList();
  return html.join("");
}

async function loadFile(filePath) {
  if (fileCache.has(filePath)) {
    return fileCache.get(filePath);
  }
  const response = await fetch(`/api/file?path=${encodeURIComponent(filePath)}`);
  if (!response.ok) {
    throw new Error(String(response.status));
  }
  const body = await response.text();
  fileCache.set(filePath, body);
  return body;
}

function cardClass(isSelected) {
  return isSelected
    ? "doc-item rounded-md bg-surface-container-lowest border-2 border-primary p-gutter-lg cursor-pointer flex flex-col gap-gutter-sm"
    : "doc-item rounded-md bg-surface-container-lowest border border-outline-variant hover:border-primary p-gutter-lg cursor-pointer flex flex-col gap-gutter-sm";
}

function bindSelect(node, filePath) {
  node.setAttribute("role", "button");
  node.tabIndex = 0;
  node.addEventListener("click", () => {
    selectedPath = filePath;
    renderAll();
  });
  node.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectedPath = filePath;
      renderAll();
    }
  });
}

function metaRow(item) {
  const row = document.createElement("div");
  row.className = "flex flex-wrap items-center gap-gutter-sm";
  if (item.status) {
    const status = document.createElement("span");
    status.className =
      "px-gutter-sm py-0.5 rounded-full bg-surface-variant text-primary font-label text-label-sm";
    status.textContent = item.status;
    row.append(status);
  }
  if (item.updated) {
    const updated = document.createElement("span");
    updated.className = "font-mono text-mono-sm text-on-surface-variant";
    updated.textContent = item.updated;
    row.append(updated);
  }
  return row.childNodes.length > 0 ? row : null;
}

function renderSidebar() {
  sidebarDirList.replaceChildren();
  for (const item of view.sidebar) {
    const isActive = dirFilter === item.id;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    btn.className = isActive
      ? "w-full flex items-center justify-between px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-primary"
      : "w-full flex items-center justify-between px-gutter-md py-gutter-xs rounded-full text-on-surface-variant hover:bg-surface-container";
    const label = document.createElement("span");
    label.className = "font-label text-label-md";
    label.textContent = DIR_LABELS[item.id] ?? item.label;
    const count = document.createElement("span");
    count.className = "font-mono text-mono-sm tabular-nums";
    count.textContent = String(item.count);
    btn.append(label, count);
    btn.addEventListener("click", () => {
      dirFilter = dirFilter === item.id ? null : item.id;
      renderAll();
    });
    sidebarDirList.append(btn);
  }
}

function renderGlossary() {
  glossarySection.replaceChildren();
  if (!view.showGlossary || !view.glossary) {
    return;
  }
  const card = document.createElement("article");
  card.className = `${cardClass(selectedPath === view.glossary.path)} gap-gutter-md`;
  bindSelect(card, view.glossary.path);
  const heading = document.createElement("div");
  heading.className = "flex items-center justify-between gap-gutter-md";
  const title = document.createElement("h3");
  title.className = "font-headline text-headline-sm";
  title.textContent = "Glossary";
  const count = document.createElement("span");
  count.className = "font-mono text-mono-sm text-on-surface-variant";
  count.textContent = `${view.glossary.terms.length} terms`;
  heading.append(title, count);
  card.append(heading);
  if (view.glossary.terms.length > 0) {
    const grid = document.createElement("div");
    grid.className = "grid grid-cols-2 gap-gutter-md";
    for (const term of view.glossary.terms) {
      const block = document.createElement("div");
      block.className = "flex flex-col gap-gutter-xs";
      const name = document.createElement("p");
      name.className = "font-headline text-title-sm";
      name.textContent = term.term;
      const def = document.createElement("p");
      def.className = "font-body text-body-sm text-on-surface-variant";
      def.textContent = term.def;
      block.append(name, def);
      grid.append(block);
    }
    card.append(grid);
  }
  glossarySection.append(card);
}

function emptyState() {
  const empty = document.createElement("div");
  empty.className =
    "rounded-md bg-surface-container-low border border-outline-variant p-gutter-xl text-center";
  const p = document.createElement("p");
  p.className = "font-body text-body-md text-on-surface-variant";
  p.textContent = "No documents match the current filters.";
  empty.append(p);
  return empty;
}

function specCard(item) {
  const card = document.createElement("article");
  card.className = cardClass(selectedPath === item.path || item.issues.some((issue) => issue.path === selectedPath));
  bindSelect(card, item.path);
  const title = document.createElement("h4");
  title.className = "font-headline text-title-md";
  title.textContent = item.title;
  const pathEl = document.createElement("p");
  pathEl.className = "font-mono text-mono-sm text-on-surface-variant break-all";
  pathEl.textContent = item.path;
  card.append(title, pathEl);
  const meta = metaRow(item);
  if (meta) {
    card.append(meta);
  }
  if (item.issues.length > 0) {
    const chips = document.createElement("div");
    chips.className = "flex flex-wrap gap-gutter-xs";
    for (const issue of item.issues) {
      const pill = document.createElement("button");
      pill.type = "button";
      const isActive = selectedPath === issue.path;
      pill.className = isActive
        ? "px-gutter-md py-gutter-xs rounded-full bg-primary text-on-primary font-label text-label-sm"
        : "px-gutter-md py-gutter-xs rounded-full bg-surface-container text-on-surface font-label text-label-sm";
      pill.textContent = issue.filename.replace(/\.md$/, "");
      pill.addEventListener("click", (event) => {
        event.stopPropagation();
        selectedPath = issue.path;
        renderAll();
      });
      chips.append(pill);
    }
    card.append(chips);
  }
  return card;
}

function fileCard(item) {
  const card = document.createElement("article");
  card.className = cardClass(selectedPath === item.path);
  bindSelect(card, item.path);
  const title = document.createElement("h4");
  title.className = "font-headline text-title-md";
  title.textContent = item.title;
  const pathEl = document.createElement("p");
  pathEl.className = "font-mono text-mono-sm text-on-surface-variant break-all";
  pathEl.textContent = item.path;
  card.append(title, pathEl);
  const meta = metaRow(item);
  if (meta) {
    card.append(meta);
  }
  return card;
}

function groupSection(id, items, renderItem) {
  if (items.length === 0) {
    return null;
  }
  const section = document.createElement("section");
  section.className = "flex flex-col gap-gutter-md";
  const heading = document.createElement("h3");
  heading.className = "font-label text-label-sm text-on-surface-variant uppercase tracking-wider";
  heading.textContent = DIR_LABELS[id];
  const list = document.createElement("div");
  list.className = "flex flex-col gap-gutter-md";
  for (const item of items) {
    list.append(renderItem(item));
  }
  section.append(heading, list);
  return section;
}

function renderDirectories() {
  directoriesContainer.replaceChildren();
  const hasVisible =
    view.showGlossary ||
    view.groups.specs.length > 0 ||
    view.groups.context.length > 0 ||
    view.groups.adr.length > 0;
  if (!hasVisible) {
    if (view.stats.docCount > 0) {
      directoriesContainer.append(emptyState());
    }
    return;
  }
  const specs = groupSection("specs", view.groups.specs, specCard);
  const context = groupSection("context", view.groups.context, fileCard);
  const adr = groupSection("adr", view.groups.adr, fileCard);
  for (const section of [specs, context, adr]) {
    if (section) {
      directoriesContainer.append(section);
    }
  }
}

function renderStats() {
  setText(statTotalDocs, String(view.stats.docCount));
  setText(statTotalTerms, String(view.stats.termCount));
}

function paintMarkdown(target, source) {
  target.innerHTML = renderMarkdown(source);
}

function paintTerms(target, terms) {
  target.replaceChildren();
  for (const entry of terms) {
    const block = document.createElement("div");
    block.className = "flex flex-col gap-gutter-xs";
    const name = document.createElement("p");
    name.className = "font-headline text-title-sm";
    name.textContent = entry.term;
    const definition = document.createElement("p");
    definition.className = "font-body text-body-sm text-on-surface-variant";
    definition.textContent = entry.def;
    block.append(name, definition);
    target.append(block);
  }
}

function renderPreview() {
  const meta = selectedMeta();
  if (!meta) {
    setText(prevPath, "");
    setText(previewTitle, "");
    prevStatus.hidden = true;
    prevUpdated.hidden = true;
    prevBody.replaceChildren();
    return;
  }
  setText(prevPath, meta.path);
  setText(previewTitle, meta.title);
  if (meta.status) {
    prevStatus.hidden = false;
    prevStatus.textContent = meta.status;
  } else {
    prevStatus.hidden = true;
  }
  if (meta.updated) {
    prevUpdated.hidden = false;
    prevUpdated.textContent = meta.updated;
  } else {
    prevUpdated.hidden = true;
  }

  if (meta.terms && meta.terms.length > 0) {
    paintTerms(prevBody, meta.terms);
    return;
  }

  const cached = fileCache.get(meta.path);
  if (typeof cached === "string") {
    paintMarkdown(prevBody, cached);
    return;
  }
  prevBody.replaceChildren();
  loadFile(meta.path)
    .then((body) => {
      if (selectedPath === meta.path) {
        paintMarkdown(prevBody, body);
      }
    })
    .catch(() => {
      if (selectedPath === meta.path) {
        setText(prevBody, "Unable to load this file.");
      }
    });
}

function renderAll() {
  refreshView();
  renderStats();
  renderSidebar();
  renderGlossary();
  renderDirectories();
  renderPreview();
}

docSearch.addEventListener("input", (event) => {
  query = event.target.value;
  renderAll();
});

resetDirBtn.addEventListener("click", () => {
  dirFilter = null;
  renderAll();
});

expandDocBtn.addEventListener("click", () => {
  const meta = selectedMeta();
  if (!meta || !docModal) {
    return;
  }
  setText(modalPath, meta.path);
  setText(modalTitle, meta.title);
  if (meta.terms && meta.terms.length > 0) {
    paintTerms(modalBody, meta.terms);
    docModal.showModal();
    return;
  }
  const cached = fileCache.get(meta.path);
  const open = (body) => {
    paintMarkdown(modalBody, body);
    docModal.showModal();
  };
  if (typeof cached === "string") {
    open(cached);
    return;
  }
  loadFile(meta.path)
    .then(open)
    .catch(() => {
      setText(modalBody, "Unable to load this file.");
      docModal.showModal();
    });
});

modalCloseBtn.addEventListener("click", () => {
  docModal.close();
});

docModal.addEventListener("click", (event) => {
  if (event.target === docModal) {
    docModal.close();
  }
});

function loadInventory() {
  fetch("/api/inventory")
    .then((response) => {
      if (!response.ok) {
        throw new Error(String(response.status));
      }
      return response.json();
    })
    .then(async (payload) => {
      docs = payload.docs ?? { glossary: null, specs: [], context: [], adr: [] };
      if (docs.glossary?.path) {
        try {
          glossaryMarkdown = await loadFile(docs.glossary.path);
        } catch {
          glossaryMarkdown = "";
        }
      }
      selectedPath = null;
      renderAll();
    })
    .catch(() => {
      docs = { glossary: null, specs: [], context: [], adr: [] };
      glossaryMarkdown = "";
      renderAll();
    });
}

loadInventory();
document.addEventListener("crucible-source-change", loadInventory);
