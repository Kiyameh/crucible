import { basenameOf, buildDocsView, firstHeadingOrBasename } from "./docs-viewer-model.mjs";

let docs = [];
let docsRoot = "docs";
let query = "";
let dirFilter = null;
let selectedPath = null;
let view = buildDocsView({ docs, docsRoot, query, dirFilter });
const fileCache = new Map();

const sidebarDirList = document.getElementById("sidebar-dir-list");
const resetDirBtn = document.getElementById("reset-dir-btn");
const docsTree = document.getElementById("docs-tree");
const docSearch = document.getElementById("doc-search");
const statTotalDocs = document.getElementById("stat-total-docs");
const prevPath = document.getElementById("prev-path");
const previewTitle = document.getElementById("preview-title");
const prevUpdated = document.getElementById("prev-updated");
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

function treeButton(node) {
  const isSelected = node.kind === "file" && node.path === selectedPath;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = isSelected
    ? "w-full text-left px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-primary"
    : "w-full text-left px-gutter-md py-gutter-xs rounded-full text-on-surface hover:bg-surface-container";
  const title = document.createElement("span");
  title.className = node.kind === "directory" ? "font-label text-label-md" : "font-mono text-mono-sm";
  title.textContent = node.title;
  btn.append(title);
  if (node.kind === "file") {
    btn.addEventListener("click", () => {
      selectedPath = node.path;
      renderAll();
    });
  }
  return btn;
}

function renderNode(node, depth) {
  const wrap = document.createElement("div");
  wrap.className = "flex flex-col gap-gutter-xs";
  wrap.style.paddingLeft = depth > 0 ? `${depth * 12}px` : "0";
  wrap.append(treeButton(node));
  if (node.kind === "directory") {
    for (const child of node.children ?? []) {
      wrap.append(renderNode(child, depth + 1));
    }
  }
  return wrap;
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
    docsTree.append(renderNode(node, 0));
  }
}

function renderStats() {
  setText(statTotalDocs, String(view.stats.docCount));
}

function paintMarkdown(target, source) {
  target.innerHTML = renderMarkdown(source);
}

function renderPreview() {
  const meta = selectedMeta();
  if (!meta) {
    setText(prevPath, "");
    setText(previewTitle, "");
    prevUpdated.hidden = true;
    prevBody.replaceChildren();
    return;
  }
  setText(prevPath, meta.path);
  setText(previewTitle, previewTitleFor(meta.path));
  if (meta.updated) {
    prevUpdated.hidden = false;
    prevUpdated.textContent = meta.updated;
  } else {
    prevUpdated.hidden = true;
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
        setText(previewTitle, firstHeadingOrBasename(body, meta.path));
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
      renderAll();
    })
    .catch(() => {
      docs = [];
      renderAll();
    });
}

loadInventory();
document.addEventListener("crucible-source-change", loadInventory);
