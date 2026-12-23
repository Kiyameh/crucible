import {
  basenameOf,
  buildDocsView,
  docSections,
  firstHeadingOrBasename,
  titledSections,
} from "./docs-viewer-model.mjs";

let docs = [];
let docsRoot = "docs";
let query = "";
let dirFilter = null;
let selectedPath = null;
let activeSectionId = null;
const collapsedIds = new Set();
let view = buildDocsView({ docs, docsRoot, query, dirFilter });
const fileCache = new Map();

const sidebarDirList = document.getElementById("sidebar-dir-list");
const resetDirBtn = document.getElementById("reset-dir-btn");
const docsTree = document.getElementById("docs-tree");
const docsCaption = document.getElementById("docs-caption");
const docSearch = document.getElementById("doc-search");
const statTotalDocs = document.getElementById("stat-total-docs");
const inspectorEl = document.getElementById("doc-inspector");
const prevPath = document.getElementById("prev-path");
const previewTitle = document.getElementById("preview-title");
const prevUpdatedRow = document.getElementById("prev-updated-row");
const prevUpdated = document.getElementById("prev-updated");
const prevToc = document.getElementById("prev-toc");
const prevBody = document.getElementById("prev-body");
const expandDocBtn = document.getElementById("expand-doc-btn");
const docModal = document.getElementById("doc-modal");
const modalPath = document.getElementById("modal-path");
const modalTitle = document.getElementById("modal-title");
const modalBody = document.getElementById("modal-body");
const modalCloseBtn = document.getElementById("modal-close-btn");

function refreshView() {
  view = buildDocsView({
    docs,
    docsRoot,
    query,
    dirFilter,
    headingByPath: Object.fromEntries(fileCache),
  });
  if (view.selectPath) {
    selectedPath = view.selectPath;
  } else if (selectedPath && !visiblePaths().includes(selectedPath)) {
    selectedPath = null;
  }
}

function visiblePaths() {
  return collectFiles(view.tree).map((node) => node.path);
}

function collectFiles(nodes) {
  const files = [];
  for (const node of nodes ?? []) {
    if (node.kind === "file") {
      files.push(node);
    } else {
      files.push(...collectFiles(node.children));
    }
  }
  return files;
}

function selectedMeta() {
  return collectFiles(view.tree).find((item) => item.path === selectedPath) ?? null;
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
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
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

function previewTitleFor(path) {
  const cached = fileCache.get(path);
  if (typeof cached === "string") {
    return firstHeadingOrBasename(cached, path);
  }
  return basenameOf(path);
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
    label.textContent = item.label;
    const count = document.createElement("span");
    count.className = "font-mono text-mono-sm tabular-nums";
    count.textContent = String(item.count);
    btn.append(label, count);
    btn.addEventListener("click", () => {
      dirFilter = item.id;
      selectedPath = item.kind === "file" ? item.path : null;
      renderAll();
    });
    sidebarDirList.append(btn);
  }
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

function selectFile(path, sectionId = null) {
  selectedPath = path;
  activeSectionId = sectionId;
  renderAll();
}

function scrollToSection(sectionId) {
  const node = document.getElementById(sectionId);
  node?.scrollIntoView({ block: "nearest" });
}

function fileCard(node) {
  const isSelected = node.path === selectedPath;
  const card = document.createElement("article");
  card.setAttribute("role", "button");
  card.tabIndex = 0;
  card.className = isSelected
    ? "rounded-md bg-surface-container-lowest border-2 border-primary p-gutter-lg cursor-pointer flex flex-col gap-gutter-md"
    : "rounded-md bg-surface-container-lowest border border-outline-variant hover:border-primary p-gutter-lg cursor-pointer flex flex-col gap-gutter-md";
  const filename = document.createElement("span");
  filename.className = "font-headline text-title-md";
  filename.textContent = node.name;
  card.append(filename);
  if (!node.nested && node.sections.length > 0) {
    const chips = document.createElement("div");
    chips.className = "flex flex-wrap gap-gutter-xs";
    for (const section of node.sections) {
      const pill = document.createElement("button");
      pill.type = "button";
      const isSecActive = isSelected && activeSectionId === section.id;
      pill.className = isSecActive
        ? "px-gutter-md py-gutter-xs rounded-full bg-primary text-on-primary font-label text-label-sm"
        : "px-gutter-md py-gutter-xs rounded-full bg-surface-container text-on-surface font-label text-label-sm";
      pill.textContent = section.title;
      pill.addEventListener("click", (event) => {
        event.stopPropagation();
        selectFile(node.path, section.id);
      });
      chips.append(pill);
    }
    card.append(chips);
  }
  card.addEventListener("click", () => {
    selectFile(node.path);
  });
  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectFile(node.path);
    }
  });
  return card;
}

function renderNode(node) {
  if (node.kind === "directory") {
    const details = document.createElement("details");
    details.className = "flex flex-col gap-gutter-md";
    details.open = !collapsedIds.has(node.id);
    details.addEventListener("toggle", () => {
      if (details.open) {
        collapsedIds.delete(node.id);
      } else {
        collapsedIds.add(node.id);
      }
    });
    const summary = document.createElement("summary");
    summary.className =
      "font-label text-label-sm text-on-surface-variant uppercase tracking-wider cursor-pointer select-none";
    summary.textContent = node.title;
    const body = document.createElement("div");
    body.className = "flex flex-col gap-gutter-md pl-gutter-md";
    for (const child of node.children ?? []) {
      body.append(renderNode(child));
    }
    details.append(summary, body);
    return details;
  }
  return fileCard(node);
}

function renderTree() {
  docsTree.replaceChildren();
  if (view.tree.length === 0) {
    if (view.stats.docCount > 0) {
      docsTree.append(emptyState());
    }
    return;
  }
  for (const node of view.tree) {
    docsTree.append(renderNode(node));
  }
}

function renderStats() {
  setText(statTotalDocs, String(view.stats.docCount));
  setText(docsCaption, `${view.stats.docCount} documents`);
}

function sectionBlockClass(isHighlighted) {
  return isHighlighted
    ? "rounded-DEFAULT bg-surface-variant p-gutter-md flex flex-col gap-gutter-xs border border-primary"
    : "rounded-DEFAULT bg-surface-container-low p-gutter-md flex flex-col gap-gutter-xs";
}

function paintMarkdown(target, source) {
  target.replaceChildren();
  for (const section of docSections(source)) {
    const block = document.createElement("div");
    block.id = section.id;
    block.className = sectionBlockClass(activeSectionId === section.id);
    if (section.title) {
      const heading = document.createElement("h4");
      heading.className = "font-title text-title-sm";
      heading.textContent = section.title;
      block.append(heading);
    }
    if (section.body) {
      const body = document.createElement("div");
      body.className = "studio-md flex flex-col gap-gutter-sm font-body text-body-sm text-on-surface-variant";
      body.innerHTML = renderMarkdown(section.body);
      block.append(body);
    }
    target.append(block);
  }
  if (target === prevBody && activeSectionId) {
    scrollToSection(activeSectionId);
  }
}

function renderDocToc(sections, filePath) {
  prevToc.replaceChildren();
  for (const section of sections) {
    const pill = document.createElement("button");
    pill.type = "button";
    const isSecActive = activeSectionId === section.id;
    pill.className = isSecActive
      ? "px-gutter-sm py-0.5 rounded-full bg-primary text-on-primary font-label text-label-sm"
      : "px-gutter-sm py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label text-label-sm";
    pill.textContent = section.title;
    pill.addEventListener("click", () => {
      selectFile(filePath, section.id);
    });
    prevToc.append(pill);
  }
}

function fillPreview(meta, body) {
  setText(previewTitle, firstHeadingOrBasename(body, meta.path));
  setText(prevPath, meta.path);
  renderDocToc(titledSections(body), meta.path);
  paintMarkdown(prevBody, body);
}

function renderPreview() {
  const meta = selectedMeta();
  if (!meta) {
    inspectorEl.hidden = true;
    return;
  }
  inspectorEl.hidden = false;
  setText(prevPath, meta.path);
  setText(previewTitle, previewTitleFor(meta.path));
  if (meta.updated) {
    prevUpdatedRow.hidden = false;
    prevUpdated.textContent = meta.updated;
  } else {
    prevUpdatedRow.hidden = true;
  }

  const cached = fileCache.get(meta.path);
  if (typeof cached === "string") {
    fillPreview(meta, cached);
    return;
  }
  prevToc.replaceChildren();
  prevBody.replaceChildren();
  loadFile(meta.path)
    .then((body) => {
      if (selectedPath === meta.path) {
        fillPreview(meta, body);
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
  renderTree();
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
  const open = (body) => {
    setText(modalTitle, firstHeadingOrBasename(body, meta.path));
    paintMarkdown(modalBody, body);
    docModal.showModal();
  };
  const cached = fileCache.get(meta.path);
  if (typeof cached === "string") {
    open(cached);
    return;
  }
  loadFile(meta.path)
    .then(open)
    .catch(() => {
      setText(modalTitle, meta.title);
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

async function activeDocsRoot() {
  const response = await fetch("/api/config");
  if (!response.ok) {
    return "docs";
  }
  const config = await response.json();
  const active =
    config.projects?.find((project) => project.id === config.activeProjectId) ??
    config.projects?.find((project) => project.kind === "host");
  return active?.docsRoot ?? "docs";
}

function loadInventory() {
  Promise.all([fetch("/api/inventory"), activeDocsRoot()])
    .then(async ([response, root]) => {
      if (!response.ok) {
        throw new Error(String(response.status));
      }
      const payload = await response.json();
      docs = Array.isArray(payload.docs) ? payload.docs : [];
      docsRoot = root;
      selectedPath = null;
      activeSectionId = null;
      renderAll();
      prefetchTopLevel();
    })
    .catch(() => {
      docs = [];
      renderAll();
    });
}

function prefetchTopLevel() {
  const snapshot = buildDocsView({ docs, docsRoot, query: "", dirFilter: null });
  const paths = collectFiles(snapshot.tree)
    .filter((node) => node.nested === false)
    .map((node) => node.path);
  if (paths.length === 0) {
    return;
  }
  Promise.all(paths.map((path) => loadFile(path).catch(() => null))).then(() => {
    renderAll();
  });
}

loadInventory();
document.addEventListener("crucible-source-change", loadInventory);
