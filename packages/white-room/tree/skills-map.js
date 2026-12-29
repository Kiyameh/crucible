import {
  assignedTagsFor,
  buildMapView,
  canAcknowledge,
  canStartSheetScore,
  dependencyEdgeGeometry,
  dependencyEdges,
  edgePathMidpoint,
  dependencyNamesFor,
  relatedPaths,
  memoryRecordFor,
  nextSheetScoreState,
  SCORE_ERROR_MS,
  scoreFor,
  scoreListsByLocator,
  skillsWithJoinedCategories,
  visibleSuggestedCategories,
  withSearchParam,
} from "./skills-map-model.mjs";
import Sortable from "/vendor/sortable.esm.js";
import { hideStudioHelp, showStudioHelp } from "./help.mjs";

const DASH = "—";
const COPY_PROMPT_RESET_MS = 2000;
const COPY_PROMPT_LABEL = "Copy";
const COPIED_PROMPT_LABEL = "Copied";
const AGENT_PROMPT_HIDDEN_KEY = "harness_studio_agent_prompt_hidden";
const RELATION_AGENT_PROMPT_HIDDEN_KEY = "harness_studio_relation_agent_prompt_hidden";

let skills = [];
let query = "";
let categoryFilter = null;
let showAllLines = true;
let selectedPath = null;
let hoveredPath = null;
let sheetScoreState = "rest";
let sheetScoreError = "";
let sheetScorePath = null;
let scoreErrorTimer = null;
let memoryRecords = [];
let dependencyRecords = [];
let categoryRecords = [];
let categoryCreatePending = false;
let categoryCreateError = "";
let pendingDeleteCategoryId = null;
let categoryDeletePending = false;
let categoryPanelAnimating = false;
let categoryPanelMotionTimer = 0;
let relationPanelAnimating = false;
let relationPanelMotionTimer = 0;
let linkingFromPath = null;
let linkingCursor = null;
let relationCreatePending = false;
let relationDeletePending = false;
let linkPreviewRaf = 0;
let relationToastTimer = 0;
const ADD_CATEGORY_PANEL_MS = 220;
const RELATION_TOAST_MS = 2400;
let columnSortables = [];
let skillDragMoved = false;
let categoryAssignPending = false;
let tagRecords = [];
let memoryLoading = false;
let memoryError = "";
let tagsCatalogError = "";
let acknowledgePending = false;
let acknowledgeError = "";
let acknowledgeErrorPath = null;
let scorePatchPending = false;
let splitTagId = null;
let addingTag = false;
let tagAddNeedsFocus = false;
let tagPatchPending = false;
let tagError = "";
let tagErrorPath = null;
let view = emptyView();

const sidebarList = document.getElementById("sidebar-category-list");
const resetCategoryBtn = document.getElementById("reset-category-btn");
const categoriesGrid = document.getElementById("categories-grid");
const svgEdgesLayer = document.getElementById("svg-edges-layer");
const dependencySvg = document.getElementById("dependency-svg");
const relationDeleteLayer = document.getElementById("relation-delete-layer");
const graphCanvas = document.getElementById("graph-canvas");
const relationToast = document.getElementById("relation-toast");
const relationToastText = document.getElementById("relation-toast-text");
const relationToastCheck = document.getElementById("relation-toast-check");
const relationToastTrash = document.getElementById("relation-toast-trash");
const skillSearch = document.getElementById("skill-search");
const skillSearchMenu = document.getElementById("skill-search-menu");
const skillSearchStars = document.getElementById("skill-search-stars");
const skillSearchUses = document.getElementById("skill-search-uses");
const skillSearchTags = document.getElementById("skill-search-tags");
const manageCategoriesBtn = document.getElementById("manage-categories-btn");
const manageRelationsBtn = document.getElementById("manage-relations-btn");
const addCategoryPanel = document.getElementById("add-category-panel");
const addRelationPanel = document.getElementById("add-relation-panel");
const addCategoryCancelBtn = document.getElementById("add-category-cancel-btn");
const addRelationCancelBtn = document.getElementById("add-relation-cancel-btn");
const suggestedCategoriesList = document.getElementById("suggested-categories-list");
const toggleLinesBtn = document.getElementById("toggle-lines-btn");
const TOGGLE_LINES_ON_CLASS =
  "inline-flex items-center justify-center w-9 h-9 rounded-full bg-primary text-on-primary";
const TOGGLE_LINES_OFF_CLASS =
  "inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low";
const statTotalSkills = document.getElementById("stat-total-skills");
const statAvgRating = document.getElementById("stat-avg-rating");
const tooltipEl = document.getElementById("skill-tooltip");
const ttCategory = document.getElementById("tt-category");
const ttVersion = document.getElementById("tt-version");
const ttName = document.getElementById("tt-name");
const ttDescription = document.getElementById("tt-description");
const ttUpdated = document.getElementById("tt-updated");
const ttRelations = document.getElementById("tt-relations");
const ttTagRow = document.getElementById("tt-tag-row");
const ttTagError = document.getElementById("tt-tag-error");
const ttScoreStats = document.getElementById("tt-score-stats");
const ttAvgScore = document.getElementById("tt-avg-score");
const ttVoteCount = document.getElementById("tt-vote-count");
const ttUsedItBtn = document.getElementById("tt-used-it-btn");
const ttScoreRate = document.getElementById("tt-score-rate");
const ttStarButtons = document.getElementById("tt-star-buttons");
const ttScoreSaved = document.getElementById("tt-score-saved");
const ttScoreError = document.getElementById("tt-score-error");
const ttUndoBtn = document.getElementById("tt-undo-btn");
const ttAcknowledgeBtn = document.getElementById("tt-acknowledge-btn");
const ttMemoryError = document.getElementById("tt-memory-error");
const ttCloseBtn = document.getElementById("tt-close-btn");
const memoryStatus = document.getElementById("memory-status");

function emptyView() {
  return buildMapView({ skills: [], query: "", categoryFilter: null, votes: {} });
}

function votesFromMemory() {
  return scoreListsByLocator(memoryRecords);
}

function formatMean(value) {
  return value === null ? DASH : value.toFixed(1);
}

function studioIcon(src, size, className = "studio-icon") {
  const el = document.createElement("span");
  el.className = className;
  el.setAttribute("aria-hidden", "true");
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.webkitMaskImage = `url(${src})`;
  el.style.maskImage = `url(${src})`;
  return el;
}

function iconImg(size, icon) {
  return studioIcon(`/icons/${icon}.svg`, size);
}

function mappedSkills() {
  return skillsWithJoinedCategories(skills, memoryRecords, categoryRecords).map((skill) => {
    const record = memoryRecordFor(skill.path, memoryRecords);
    return {
      ...skill,
      tagLabels: assignedTagsFor(record?.tagIds, tagRecords).map((tag) => tag.label),
    };
  });
}

function rebuildView() {
  view = buildMapView({
    skills: mappedSkills(),
    query,
    categoryFilter,
    votes: votesFromMemory(),
    catalog: categoryRecords.map((record) => ({ id: record.id, label: record.label })),
  });
}

function renderSidebar() {
  sidebarList.replaceChildren();
  for (const item of view.sidebar) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("aria-pressed", item.pressed ? "true" : "false");
    btn.className = item.pressed
      ? "w-full flex items-center justify-between px-gutter-md py-gutter-xs rounded-full bg-primary text-on-primary"
      : "w-full flex items-center justify-between px-gutter-md py-gutter-xs rounded-full text-on-surface-variant hover:bg-surface-container";
    const left = document.createElement("span");
    left.className = "flex items-center gap-gutter-sm min-w-0";
    left.append(iconImg(16, item.icon));
    const label = document.createElement("span");
    label.className = "font-label text-label-md";
    label.textContent = item.label ?? item.id;
    left.append(label);
    const count = document.createElement("span");
    count.className = "font-mono text-mono-sm tabular-nums";
    count.textContent = String(item.count);
    btn.append(left, count);
    btn.addEventListener("click", () => {
      categoryFilter = item.pressed ? null : item.id;
      closeTooltip();
      renderAll();
    });
    sidebarList.append(btn);
  }
}

function renderStats() {
  statTotalSkills.textContent = String(view.stats.skillCount);
  statAvgRating.textContent =
    view.stats.avgRating === null ? DASH : view.stats.avgRating.toFixed(1);
}

function createColumn(col) {
  const article = document.createElement("article");
  article.dataset.categoryCol = col.id;
  article.className =
    "rounded-md bg-surface-container-low border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm";
  const header = document.createElement("header");
  header.className = "flex items-center justify-between gap-gutter-xs pb-gutter-sm border-b border-outline-variant";
  const titleWrap = document.createElement("div");
  titleWrap.className = "flex items-center gap-gutter-xs min-w-0";
  titleWrap.append(iconImg(16, col.icon));
  const heading = document.createElement("h4");
  heading.className = "font-title text-title-sm text-on-surface";
  heading.textContent = col.label;
  titleWrap.append(heading);
  header.append(titleWrap, createColumnMeta(col));
  const list = document.createElement("div");
  list.className = "category-skill-list flex flex-col gap-gutter-xs flex-1";
  list.dataset.catalogId = col.catalogId ?? "";
  list.setAttribute("aria-label", `${col.label} skills`);
  for (const item of col.skills) {
    list.append(createCard(item));
  }
  article.append(header, list);
  return article;
}

function createColumnMeta(col) {
  if (isAddCategoryPanelOpen() && col.catalogId) {
    return createCategoryDeleteControl(col.catalogId);
  }
  const count = document.createElement("span");
  count.className = "font-mono text-mono-sm text-on-surface-variant tabular-nums";
  count.textContent = String(col.skills.length);
  return count;
}

function createCategoryDeleteControl(catalogId) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.disabled = categoryDeletePending;
  if (pendingDeleteCategoryId === catalogId) {
    btn.setAttribute("aria-label", "Confirm delete category");
    btn.className =
      "inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-surface-container-lowest border border-primary text-primary font-label text-label-sm shrink-0";
    btn.textContent = "Sure?";
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      submitDeleteCategory(catalogId);
    });
    return btn;
  }
  btn.setAttribute("aria-label", "Delete category");
  btn.className =
    "inline-flex items-center justify-center w-7 h-7 rounded-full text-primary hover:bg-surface-container shrink-0";
  btn.append(studioIcon("/icons/trash.svg", 14, "studio-icon text-primary"));
  btn.addEventListener("click", (event) => {
    event.stopPropagation();
    pendingDeleteCategoryId = catalogId;
    renderGrids();
  });
  return btn;
}

function submitDeleteCategory(catalogId) {
  if (!catalogId || categoryDeletePending) {
    return;
  }
  categoryDeletePending = true;
  renderGrids();
  fetch("/api/memory/categories", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op: "deleteCategory", id: catalogId }),
  })
    .then(async (response) => {
      if (!response.ok) {
        await throwHttpError(response);
      }
    })
    .then(() => {
      const deleted = categoryRecords.find((record) => record.id === catalogId);
      const deletedSlug = String(deleted?.label ?? "")
        .trim()
        .toLowerCase();
      categoryRecords = categoryRecords.filter((record) => record.id !== catalogId);
      memoryRecords = memoryRecords.map((record) =>
        record.categoryId === catalogId ? { ...record, categoryId: null } : record,
      );
      pendingDeleteCategoryId = null;
      categoryDeletePending = false;
      if (categoryFilter && categoryFilter === deletedSlug) {
        categoryFilter = null;
      }
      renderAll();
    })
    .catch((error) => {
      categoryDeletePending = false;
      pendingDeleteCategoryId = null;
      categoryCreateError = memoryErrorMessage(error);
      renderGrids();
      renderMemoryStatus();
    });
}

function createCard(item) {
  const card = document.createElement("div");
  card.setAttribute("role", "button");
  card.tabIndex = 0;
  card.dataset.skillPath = item.path;
  card.className =
    "skill-card rounded-DEFAULT bg-surface-container-lowest px-gutter-sm py-1.5 border border-outline-variant hover:border-primary cursor-pointer flex items-center justify-between gap-gutter-xs";
  if (isAddCategoryPanelOpen()) {
    card.classList.add("is-draggable");
  }
  const name = document.createElement("span");
  name.className = "font-title text-label-md text-on-surface";
  name.textContent = item.name;
  const score = document.createElement("span");
  score.className = "inline-flex items-center gap-0.5 shrink-0 font-mono text-mono-sm";
  const heart = studioIcon("/icons/heart.svg", 13, "studio-icon text-rating");
  const rating = scoreFor(votesFromMemory(), item.path);
  score.append(
    heart,
    document.createTextNode(
      rating.mean === null ? DASH : `${formatMean(rating.mean)} · ${rating.count}`,
    ),
  );
  card.append(name, score);
  card.addEventListener("mouseenter", () => {
    hoveredPath = item.path;
    updateHighlightAndEdges();
  });
  card.addEventListener("mouseleave", () => {
    hoveredPath = null;
    updateHighlightAndEdges();
  });
  card.addEventListener("click", (event) => {
    event.stopPropagation();
    if (skillDragMoved) {
      skillDragMoved = false;
      return;
    }
    if (isAddRelationPanelOpen()) {
      handleRelationCardPick(item, card);
      return;
    }
    selectedPath = item.path;
    updateHighlightAndEdges();
    openSheet(item, card);
  });
  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (isAddRelationPanelOpen()) {
        handleRelationCardPick(item, card);
        return;
      }
      selectedPath = item.path;
      updateHighlightAndEdges();
      openSheet(item, card);
    }
  });
  return card;
}

function createSuggestedCard(item) {
  const card = document.createElement("article");
  card.className =
    "rounded-md border border-dashed border-outline-variant bg-surface-container-low/40 p-gutter-md flex flex-col justify-between gap-gutter-md min-h-[10rem]";
  const header = document.createElement("div");
  header.className =
    "flex items-center justify-between pb-gutter-xs border-b border-dashed border-outline-variant";
  const titleWrap = document.createElement("div");
  titleWrap.className = "flex items-center gap-1.5 min-w-0";
  const icon = iconImg(16, item.icon);
  icon.classList.add("text-on-surface-variant", "shrink-0");
  const title = document.createElement("span");
  title.className = "font-title text-title-sm text-on-surface truncate";
  title.textContent = item.label;
  titleWrap.append(icon, title);
  const count = document.createElement("span");
  count.className = "font-mono text-mono-sm text-on-surface-variant shrink-0";
  count.textContent = "0";
  header.append(titleWrap, count);
  const body = document.createElement("div");
  body.className = "flex-1 flex items-center justify-center text-center py-gutter-xs";
  const hint = document.createElement("span");
  hint.className = "font-body text-body-sm text-on-surface-variant";
  hint.textContent = "Suggested";
  body.append(hint);
  const add = document.createElement("button");
  add.type = "button";
  add.className =
    "w-full inline-flex items-center justify-center gap-1 px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-outline-variant text-primary";
  add.disabled = categoryCreatePending;
  add.addEventListener("click", () => {
    submitCreateCategory(item.label);
  });
  add.append(studioIcon("/icons/plus.svg", 14), document.createTextNode("Add"));
  card.append(header, body, add);
  return card;
}

function submitCreateCategory(raw) {
  const trimmed = (raw ?? "").trim();
  if (!trimmed || categoryCreatePending) {
    return;
  }
  categoryCreatePending = true;
  categoryCreateError = "";
  renderMemoryStatus();
  renderSuggestedCategories();
  fetch("/api/memory/categories", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op: "createCategory", label: trimmed }),
  })
    .then(async (response) => {
      if (!response.ok) {
        await throwHttpError(response);
      }
      return response.json();
    })
    .then((record) => {
      categoryRecords = [...categoryRecords, record];
      categoryCreatePending = false;
      const nameInput = document.getElementById("new-cat-name");
      if (nameInput) {
        nameInput.value = "";
      }
      renderAll();
      renderMemoryStatus();
    })
    .catch((error) => {
      categoryCreatePending = false;
      categoryCreateError = memoryErrorMessage(error);
      renderSuggestedCategories();
      renderMemoryStatus();
    });
}

function clipSuggestedToFirstRow() {
  const cards = [...suggestedCategoriesList.children];
  if (cards.length === 0) {
    return;
  }
  const firstTop = cards[0].offsetTop;
  for (const card of cards) {
    const overflow = card.offsetTop > firstTop;
    card.toggleAttribute("inert", overflow);
    if (overflow) {
      card.setAttribute("aria-hidden", "true");
    } else {
      card.removeAttribute("aria-hidden");
    }
  }
}

function renderSuggestedCategories() {
  const labels = categoryRecords.map((record) => record.label);
  const customCard = document.getElementById("add-category-form");
  suggestedCategoriesList.replaceChildren(
    customCard,
    ...visibleSuggestedCategories(labels).map(createSuggestedCard),
  );
  const submit = customCard.querySelector('button[type="submit"]');
  if (submit) {
    submit.disabled = categoryCreatePending;
  }
  requestAnimationFrame(clipSuggestedToFirstRow);
}

function destroyColumnSortables() {
  for (const sortable of columnSortables) {
    sortable.destroy();
  }
  columnSortables = [];
}

function bindColumnSortables() {
  destroyColumnSortables();
  if (!isAddCategoryPanelOpen()) {
    return;
  }
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const list of categoriesGrid.querySelectorAll(".category-skill-list")) {
    columnSortables.push(
      Sortable.create(list, {
        group: "skill-categories",
        animation: reducedMotion ? 0 : 150,
        sort: false,
        forceFallback: true,
        fallbackOnBody: true,
        delay: 0,
        delayOnTouchOnly: true,
        emptyInsertThreshold: 40,
        ghostClass: "skill-card-ghost",
        chosenClass: "skill-card-chosen",
        onStart() {
          skillDragMoved = false;
        },
        onMove() {
          skillDragMoved = true;
          return !categoryAssignPending;
        },
        onEnd(event) {
          submitSkillCategoryDrop(event);
        },
      }),
    );
  }
}

function submitSkillCategoryDrop(event) {
  if (event.from === event.to) {
    return;
  }
  const path = event.item?.dataset?.skillPath;
  const record = path ? memoryRecordFor(path, memoryRecords) : null;
  const destCatalogId = event.to?.dataset?.catalogId || null;
  if (!record || categoryAssignPending) {
    renderAll();
    return;
  }
  if ((record.categoryId ?? null) === destCatalogId) {
    return;
  }
  categoryAssignPending = true;
  const body = destCatalogId
    ? { id: record.id, op: "setCategory", categoryId: destCatalogId }
    : { id: record.id, op: "clearCategory" };
  fetch("/api/memory/skills", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
    .then(async (response) => {
      if (!response.ok) {
        await throwHttpError(response);
      }
      return response.json();
    })
    .then((updated) => {
      memoryRecords = memoryRecords.map((item) => (item.id === updated.id ? updated : item));
      categoryAssignPending = false;
      renderAll();
    })
    .catch((error) => {
      categoryAssignPending = false;
      categoryCreateError = memoryErrorMessage(error);
      renderAll();
      renderMemoryStatus();
    });
}

function renderGrids() {
  destroyColumnSortables();
  categoriesGrid.replaceChildren(...(view.columns ?? []).map(createColumn));
  bindColumnSortables();
  renderSuggestedCategories();
  requestAnimationFrame(drawDependencyEdges);
}

function skillByPath(path) {
  return mappedSkills().find((item) => item.path === path);
}

function drawDependencyEdges(previewOnly = false) {
  if (isAddCategoryPanelOpen() || categoryPanelAnimating) {
    svgEdgesLayer.replaceChildren();
    relationDeleteLayer.replaceChildren();
    relationDeleteLayer.hidden = true;
    dependencySvg.hidden = true;
    return;
  }
  dependencySvg.hidden = false;
  const canvasRect = graphCanvas.getBoundingClientRect();
  dependencySvg.setAttribute("width", String(canvasRect.width));
  dependencySvg.setAttribute("height", String(canvasRect.height));
  dependencySvg.setAttribute("viewBox", `0 0 ${canvasRect.width} ${canvasRect.height}`);
  svgEdgesLayer.replaceChildren();
  const showDeleteHits = isAddRelationPanelOpen();
  relationDeleteLayer.hidden = !showDeleteHits;
  relationDeleteLayer.replaceChildren();
  const focusPath = linkingFromPath ? null : (hoveredPath || selectedPath);
  const cardMap = {};
  document.querySelectorAll("[data-skill-path]").forEach((el) => {
    cardMap[el.getAttribute("data-skill-path")] = el;
  });
  const edges = dependencyEdges(mappedSkills(), memoryRecords, dependencyRecords);
  for (const edge of edges) {
    const sourceEl = cardMap[edge.from];
    const targetEl = cardMap[edge.to];
    if (!sourceEl || !targetEl) {
      continue;
    }
    const isOutgoing = focusPath && edge.from === focusPath;
    const isIncoming = focusPath && edge.to === focusPath;
    const highlighted = isOutgoing || isIncoming;
    const showEveryEdge = showAllLines || isAddRelationPanelOpen();
    if (!showEveryEdge && !highlighted) {
      continue;
    }
    const geo = dependencyEdgeGeometry(sourceEl.getBoundingClientRect(), targetEl.getBoundingClientRect(), canvasRect);
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute(
      "d",
      `M ${geo.startX} ${geo.startY} C ${geo.c1x} ${geo.c1y}, ${geo.c2x} ${geo.c2y}, ${geo.endX} ${geo.endY}`,
    );
    path.setAttribute("fill", "none");
    path.setAttribute("class", "dep-path");
    const styles = getComputedStyle(document.documentElement);
    const depends = styles.getPropertyValue("--edge-depends").trim();
    const used = styles.getPropertyValue("--edge-used").trim();
    const idle = styles.getPropertyValue("--edge-idle").trim();
    if (isOutgoing) {
      path.setAttribute("stroke", depends);
      path.setAttribute("stroke-width", "2.25");
      path.setAttribute("marker-end", "url(#arrow-dep)");
    } else if (isIncoming) {
      path.setAttribute("stroke", used);
      path.setAttribute("stroke-width", "2.25");
      path.setAttribute("marker-end", "url(#arrow-used)");
    } else if (focusPath) {
      path.setAttribute("stroke", idle);
      path.setAttribute("stroke-width", "1");
      path.setAttribute("stroke-opacity", "0.18");
    } else {
      path.setAttribute("stroke", idle);
      path.setAttribute("stroke-width", "1.4");
      path.setAttribute("marker-end", "url(#arrow-idle)");
    }
    svgEdgesLayer.append(path);
    if (showDeleteHits && edge.id) {
      relationDeleteLayer.append(
        createRelationDeleteButton(edge.id, edge.from, edge.to, edgePathMidpoint(geo)),
      );
    }
  }
  appendLinkPreview(cardMap, canvasRect);
}

function createRelationDeleteButton(edgeId, fromPath, toPath, point) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.setAttribute("aria-label", "Remove relation");
  btn.dataset.relationId = edgeId;
  btn.className =
    "absolute flex items-center justify-center w-4 h-4 p-0 rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface-variant shadow-sm";
  btn.style.left = `${point.x}px`;
  btn.style.top = `${point.y}px`;
  btn.style.transform = "translate(-50%, -50%)";
  btn.append(studioIcon("/icons/x.svg", 8, "studio-icon pointer-events-none"));
  btn.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    submitDeleteDependency(edgeId, fromPath, toPath);
  });
  return btn;
}

function appendLinkPreview(cardMap, canvasRect) {
  if (!linkingFromPath || !linkingCursor) {
    return;
  }
  const sourceEl = cardMap[linkingFromPath];
  if (!sourceEl) {
    return;
  }
  const sRect = sourceEl.getBoundingClientRect();
  const cursorBox = {
    left: canvasRect.left + linkingCursor.x,
    right: canvasRect.left + linkingCursor.x + 1,
    top: canvasRect.top + linkingCursor.y,
    bottom: canvasRect.top + linkingCursor.y + 1,
    width: 1,
    height: 1,
  };
  const geo = dependencyEdgeGeometry(sRect, cursorBox, canvasRect);
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("id", "link-preview-path");
  path.setAttribute(
    "d",
    `M ${geo.startX} ${geo.startY} C ${geo.c1x} ${geo.c1y}, ${geo.c2x} ${geo.c2y}, ${geo.endX} ${geo.endY}`,
  );
  path.setAttribute("fill", "none");
  path.setAttribute("class", "dep-path");
  const depends = getComputedStyle(document.documentElement).getPropertyValue("--edge-depends").trim();
  path.setAttribute("stroke", depends);
  path.setAttribute("stroke-width", "2.25");
  path.setAttribute("marker-end", "url(#arrow-dep)");
  svgEdgesLayer.append(path);
}

function cursorOnCanvas(event) {
  const canvasRect = graphCanvas.getBoundingClientRect();
  return { x: event.clientX - canvasRect.left, y: event.clientY - canvasRect.top };
}

function cursorFromCard(card) {
  const canvasRect = graphCanvas.getBoundingClientRect();
  const rect = card.getBoundingClientRect();
  return {
    x: rect.left - canvasRect.left + rect.width / 2,
    y: rect.top - canvasRect.top + rect.height / 2,
  };
}

function formatRelationToast(fromName, toName, removed = false) {
  const fromSlot = fromName || "";
  const toSlot = toName || "";
  if (removed) {
    return `${fromSlot} no longer depends on ${toSlot}`;
  }
  return toSlot ? `${fromSlot} depends on ${toSlot}` : `${fromSlot} depends on`;
}

function hideRelationToast() {
  clearTimeout(relationToastTimer);
  relationToastTimer = 0;
  relationToast.hidden = true;
  relationToastCheck.hidden = true;
  relationToastTrash.hidden = true;
  relationToast.setAttribute("inert", "");
}

function showRelationToast(fromName, toName, complete = false, removed = false) {
  clearTimeout(relationToastTimer);
  relationToastTimer = 0;
  relationToastText.textContent = formatRelationToast(fromName, toName, removed);
  relationToastCheck.hidden = !complete || removed;
  relationToastTrash.hidden = !removed;
  relationToast.hidden = false;
  relationToast.removeAttribute("inert");
}

function dismissRelationToastSoon() {
  clearTimeout(relationToastTimer);
  relationToastTimer = setTimeout(() => {
    hideRelationToast();
  }, RELATION_TOAST_MS);
}

function clearLinking() {
  const fromName = linkingFromPath ? skillByPath(linkingFromPath)?.name : "";
  linkingFromPath = null;
  linkingCursor = null;
  updateHighlightAndEdges();
  if (fromName) {
    showRelationToast(fromName, "");
    dismissRelationToastSoon();
  }
}

function handleRelationCardPick(item, card) {
  if (relationCreatePending) {
    return;
  }
  if (!linkingFromPath) {
    linkingFromPath = item.path;
    linkingCursor = cursorFromCard(card);
    showRelationToast(item.name, "");
    closeTooltip();
    return;
  }
  if (linkingFromPath === item.path) {
    clearLinking();
    return;
  }
  submitCreateDependency(linkingFromPath, item.path);
}

function submitCreateDependency(fromPath, toPath) {
  const fromSkill = skillByPath(fromPath);
  const toSkill = skillByPath(toPath);
  const from = memoryRecordFor(fromPath, memoryRecords);
  const to = memoryRecordFor(toPath, memoryRecords);
  if (!from?.id || !to?.id || from.orphan || to.orphan) {
    clearLinking();
    return;
  }
  relationCreatePending = true;
  linkingFromPath = null;
  linkingCursor = null;
  showRelationToast(fromSkill?.name ?? "", toSkill?.name ?? "", true);
  dismissRelationToastSoon();
  updateHighlightAndEdges();
  fetch("/api/memory/dependencies", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op: "createDependency", fromId: from.id, toId: to.id }),
  })
    .then(async (response) => {
      if (!response.ok) {
        await throwHttpError(response);
      }
      return response.json();
    })
    .then((record) => {
      if (record?.id && !dependencyRecords.some((edge) => edge.id === record.id)) {
        dependencyRecords = [...dependencyRecords, record];
      }
      relationCreatePending = false;
      renderAll();
    })
    .catch(() => {
      relationCreatePending = false;
      renderAll();
    });
}

function submitDeleteDependency(id, fromPath, toPath) {
  if (relationDeletePending || !id) {
    return;
  }
  relationDeletePending = true;
  const fromName = skillByPath(fromPath)?.name ?? "";
  const toName = skillByPath(toPath)?.name ?? "";
  fetch("/api/memory/dependencies", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op: "deleteDependency", id }),
  })
    .then(async (response) => {
      if (!response.ok) {
        await throwHttpError(response);
      }
      dependencyRecords = dependencyRecords.filter((edge) => edge.id !== id);
      relationDeletePending = false;
      showRelationToast(fromName, toName, true, true);
      dismissRelationToastSoon();
      renderAll();
      drawDependencyEdges();
    })
    .catch(() => {
      relationDeletePending = false;
      fetchMemory();
    });
}

function updateHighlightAndEdges() {
  if (linkingFromPath) {
    document.querySelectorAll("[data-skill-path]").forEach((card) => {
      const path = card.getAttribute("data-skill-path");
      card.classList.remove("opacity-30", "border-primary", "ring-2");
      if (path === linkingFromPath) {
        card.classList.add("border-primary", "ring-2");
      }
    });
    drawDependencyEdges();
    return;
  }
  const focusPath = hoveredPath || selectedPath;
  const related = relatedPaths(focusPath, mappedSkills(), memoryRecords, dependencyRecords);
  document.querySelectorAll("[data-skill-path]").forEach((card) => {
    const path = card.getAttribute("data-skill-path");
    card.classList.remove("opacity-30", "border-primary", "ring-2");
    if (!focusPath) {
      return;
    }
    if (path === focusPath) {
      card.classList.add("border-primary", "ring-2");
    } else if (related.has(path)) {
      card.classList.add("border-primary");
    } else {
      card.classList.add("opacity-30");
    }
  });
  drawDependencyEdges();
}

function resetTagSheetUi() {
  splitTagId = null;
  addingTag = false;
  tagAddNeedsFocus = false;
  tagError = "";
  tagErrorPath = null;
}

function openSheet(skill, anchorEl) {
  if (isAddRelationPanelOpen()) {
    return;
  }
  if (sheetScorePath !== skill.path) {
    applySheetScoreEvent("close");
    sheetScorePath = skill.path;
    resetTagSheetUi();
  }
  ttCategory.textContent = skill.category ?? "";
  ttName.textContent = skill.name;
  ttDescription.textContent = skill.description ?? "";
  if (skill.version) {
    ttVersion.hidden = false;
    ttVersion.textContent = skill.version;
  } else {
    ttVersion.hidden = true;
    ttVersion.textContent = "";
  }
  if (skill.updated) {
    ttUpdated.hidden = false;
    ttUpdated.textContent = skill.updated;
  } else {
    ttUpdated.hidden = true;
    ttUpdated.textContent = "";
  }
  renderSheetRelations(skill);
  renderSheetVote(skill);
  renderSheetTags(skill);
  renderAcknowledge();
  tooltipEl.hidden = false;
  const rect = anchorEl.getBoundingClientRect();
  const ttRect = tooltipEl.getBoundingClientRect();
  const pad = 12;
  let left = rect.right + pad;
  if (left + ttRect.width > window.innerWidth - pad) {
    left = rect.left - ttRect.width - pad;
  }
  if (left < pad) {
    left = pad;
  }
  let top = rect.top;
  if (top + ttRect.height > window.innerHeight - pad) {
    top = window.innerHeight - ttRect.height - pad;
  }
  if (top < pad) {
    top = pad;
  }
  tooltipEl.style.left = `${left}px`;
  tooltipEl.style.top = `${top}px`;
}

function renderSheetRelations(skill) {
  ttRelations.replaceChildren();
  const installedByName = new Map(skills.map((item) => [item.name, item]));
  const relations = dependencyNamesFor(skill.path, mappedSkills(), memoryRecords, dependencyRecords);
  if (relations.dependsOn.length > 0) {
    ttRelations.append(relationRow("Depends on", relations.dependsOn, installedByName));
  }
  if (relations.usedBy.length > 0) {
    ttRelations.append(relationRow("Used by", relations.usedBy, installedByName));
  }
}

function relationRow(label, names, installedByName) {
  const row = document.createElement("div");
  row.className = "flex flex-wrap items-center gap-gutter-xs";
  const caption = document.createElement("span");
  caption.className = "font-label text-label-sm text-on-surface-variant";
  caption.textContent = `${label}:`;
  row.append(caption);
  for (const name of names) {
    const target = installedByName.get(name);
    const chip = document.createElement(target ? "button" : "span");
    chip.className =
      "px-gutter-sm py-0.5 rounded-full bg-surface-container font-mono text-mono-sm";
    chip.textContent = name;
    if (target) {
      chip.type = "button";
      chip.addEventListener("click", (event) => {
        event.stopPropagation();
        selectedPath = target.path;
        const targetCard = document.querySelector(`[data-skill-path="${CSS.escape(target.path)}"]`);
        updateHighlightAndEdges();
        if (targetCard) {
          openSheet(target, targetCard);
        }
      });
    }
    row.append(chip);
  }
  return row;
}

function scoreActionsBlocked() {
  return memoryLoading || Boolean(memoryError) || scorePatchPending;
}

function sheetScoreFlags(record) {
  return {
    hasRecord: Boolean(record),
    orphan: record?.orphan === true,
    memoryLoading,
    memoryError,
    scorePatchPending,
  };
}

function clearScoreErrorTimer() {
  if (scoreErrorTimer !== null) {
    clearTimeout(scoreErrorTimer);
    scoreErrorTimer = null;
  }
}

function applySheetScoreEvent(event) {
  sheetScoreState = nextSheetScoreState(sheetScoreState, event);
  if (event === "close") {
    sheetScoreError = "";
    clearScoreErrorTimer();
  }
}

function scheduleScoreErrorRest() {
  clearScoreErrorTimer();
  scoreErrorTimer = setTimeout(() => {
    scoreErrorTimer = null;
    applySheetScoreEvent("elapsed");
    sheetScoreError = "";
    const skill = selectedPath ? skillByPath(selectedPath) : null;
    if (skill && !tooltipEl.hidden) {
      renderSheetVote(skill);
    }
  }, SCORE_ERROR_MS);
}

function renderSheetVote(skill) {
  const rating = scoreFor(votesFromMemory(), skill.path);
  const record = memoryRecordFor(skill.path, memoryRecords);
  const isRate = sheetScoreState === "rate";
  const isSaved = sheetScoreState === "saved";
  const isError = sheetScoreState === "error";
  ttAvgScore.textContent = formatMean(rating.mean);
  ttVoteCount.textContent = `(${rating.count})`;
  ttScoreStats.hidden = isRate;
  ttUsedItBtn.hidden = isRate || isSaved || isError;
  ttUsedItBtn.disabled = !canStartSheetScore(sheetScoreFlags(record));
  ttScoreRate.hidden = !isRate;
  ttScoreSaved.hidden = !isSaved;
  ttScoreError.hidden = !isError;
  ttScoreError.textContent = isError ? sheetScoreError || "Memory failed" : "";
  ttUndoBtn.hidden = !isSaved;
  ttUndoBtn.disabled = scorePatchPending;
  ttStarButtons.replaceChildren();
  if (!isRate) {
    return;
  }
  for (let value = 1; value <= 5; value += 1) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.disabled = scoreActionsBlocked();
    btn.setAttribute("aria-label", `Rate ${value} of 5`);
    btn.append(studioIcon("/icons/heart.svg", 20, "studio-icon text-rating"));
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      if (scorePatchPending) {
        return;
      }
      patchSkillScore("appendScore", value);
    });
    ttStarButtons.append(btn);
  }
}

function patchSkillScore(op, value) {
  const path = selectedPath;
  const record = path ? memoryRecordFor(path, memoryRecords) : null;
  if (!record || record.orphan || scorePatchPending) {
    return;
  }
  scorePatchPending = true;
  const scoring = skillByPath(path);
  if (scoring) {
    renderSheetVote(scoring);
  }
  const body =
    op === "appendScore"
      ? { id: record.id, op: "appendScore", value }
      : { id: record.id, op: "removeLastScore" };
  fetch("/api/memory/skills", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
    .then(async (response) => {
      if (!response.ok) {
        await throwHttpError(response);
      }
      return response.json();
    })
    .then((updated) => {
      memoryRecords = memoryRecords.map((item) => (item.id === updated.id ? updated : item));
      scorePatchPending = false;
      const stillOpen = selectedPath === path && !tooltipEl.hidden;
      if (stillOpen) {
        applySheetScoreEvent(op === "appendScore" ? "success" : "undoSuccess");
      } else {
        applySheetScoreEvent("close");
      }
      renderAll();
      const skill = skillByPath(path);
      if (skill && stillOpen) {
        selectedPath = path;
        reopenSheet(skill);
        updateHighlightAndEdges();
      }
    })
    .catch((error) => {
      scorePatchPending = false;
      const stillOpen = selectedPath === path && !tooltipEl.hidden;
      if (!stillOpen) {
        applySheetScoreEvent("close");
        return;
      }
      sheetScoreError = memoryErrorMessage(error);
      applySheetScoreEvent("fail");
      scheduleScoreErrorRest();
      const skill = skillByPath(path);
      if (skill) {
        renderSheetVote(skill);
      }
    });
}

function reopenSheet(skill) {
  const card = document.querySelector(`[data-skill-path="${CSS.escape(skill.path)}"]`);
  if (card) {
    openSheet(skill, card);
  }
}

function tagActionsBlocked() {
  return memoryLoading || Boolean(memoryError) || Boolean(tagsCatalogError) || tagPatchPending;
}

function tagMatchingLabel(label) {
  const key = label.trim().toLowerCase();
  return tagRecords.find((tag) => String(tag.label).trim().toLowerCase() === key) ?? null;
}

function renderSheetTags(skill) {
  const record = memoryRecordFor(skill.path, memoryRecords);
  const assigned = assignedTagsFor(record?.tagIds, tagRecords);
  const blocked = tagActionsBlocked() || !record || record.orphan === true;
  ttTagRow.replaceChildren();
  for (const tag of assigned) {
    ttTagRow.append(splitTagId === tag.id ? createSplitTagChip(tag, blocked) : createTagChip(tag, blocked));
  }
  ttTagRow.append(addingTag ? createAddTagField(blocked) : createAddTagChip(blocked));
  const sheetTagError = tagsCatalogError || (tagErrorPath === selectedPath ? tagError : "");
  ttTagError.hidden = !sheetTagError;
  ttTagError.textContent = sheetTagError;
}

function createTagChip(tag, blocked) {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.dataset.tagChip = tag.id;
  chip.disabled = blocked;
  chip.className =
    "inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-surface-container font-label text-label-sm";
  chip.textContent = tag.label;
  chip.addEventListener("click", (event) => {
    event.stopPropagation();
    splitTagId = tag.id;
    addingTag = false;
    tagAddNeedsFocus = false;
    const skill = selectedPath ? skillByPath(selectedPath) : null;
    if (skill) {
      renderSheetTags(skill);
    }
  });
  return chip;
}

function createSplitTagChip(tag, blocked) {
  const wrap = document.createElement("div");
  wrap.dataset.splitTag = tag.id;
  wrap.className = "inline-flex overflow-hidden rounded-full border border-outline-variant";
  const search = document.createElement("button");
  search.type = "button";
  search.setAttribute("aria-label", "Search");
  search.className =
    "inline-flex items-center justify-center px-gutter-sm py-0.5 bg-surface-container";
  search.append(studioIcon("/icons/search.svg", 14));
  search.addEventListener("click", (event) => {
    event.stopPropagation();
    commitSearch(`tag:${tag.label}`);
  });
  const remove = document.createElement("button");
  remove.type = "button";
  remove.setAttribute("aria-label", "Remove tag");
  remove.disabled = blocked;
  remove.className =
    "inline-flex items-center justify-center px-gutter-sm py-0.5 bg-error text-on-error";
  remove.append(studioIcon("/icons/trash.svg", 14, "studio-icon text-on-error"));
  remove.addEventListener("click", (event) => {
    event.stopPropagation();
    patchSkillTag("removeTag", tag.id);
  });
  wrap.append(search, remove);
  return wrap;
}

function createAddTagChip(blocked) {
  const btn = document.createElement("button");
  btn.id = "tt-add-tag-btn";
  btn.type = "button";
  btn.disabled = blocked;
  btn.className =
    "inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-surface-container-lowest border border-outline-variant font-label text-label-sm";
  btn.textContent = "+ Add tag";
  btn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (blocked) {
      return;
    }
    addingTag = true;
    tagAddNeedsFocus = true;
    splitTagId = null;
    const skill = selectedPath ? skillByPath(selectedPath) : null;
    if (skill) {
      renderSheetTags(skill);
    }
  });
  return btn;
}

function createAddTagField(blocked) {
  const form = document.createElement("form");
  form.id = "tt-add-tag-field";
  form.className = "inline-flex";
  const input = document.createElement("input");
  input.type = "text";
  input.setAttribute("aria-label", "New tag");
  input.disabled = blocked;
  input.className =
    "w-32 px-gutter-sm py-0.5 rounded-full bg-surface-container-lowest border border-outline-variant font-label text-label-sm";
  form.append(input);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    event.stopPropagation();
    submitAddTag(input.value);
  });
  form.addEventListener("focusout", (event) => {
    if (tagPatchPending || form.contains(event.relatedTarget)) {
      return;
    }
    cancelAddTag();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancelAddTag();
    }
  });
  input.addEventListener("click", (event) => event.stopPropagation());
  if (tagAddNeedsFocus) {
    tagAddNeedsFocus = false;
    queueMicrotask(() => input.focus());
  }
  return form;
}

function cancelAddTag() {
  addingTag = false;
  tagAddNeedsFocus = false;
  const skill = selectedPath ? skillByPath(selectedPath) : null;
  if (skill) {
    renderSheetTags(skill);
  }
}

function submitAddTag(raw) {
  const trimmed = raw.trim();
  if (!trimmed) {
    cancelAddTag();
    return;
  }
  const path = selectedPath;
  const record = path ? memoryRecordFor(path, memoryRecords) : null;
  if (!record || record.orphan || tagPatchPending) {
    return;
  }
  tagPatchPending = true;
  tagError = "";
  tagErrorPath = path;
  const tagging = skillByPath(path);
  if (tagging) {
    renderSheetTags(tagging);
  }
  const existing = tagMatchingLabel(trimmed);
  const created = existing
    ? Promise.resolve(existing)
    : fetch("/api/memory/tags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "createTag", label: trimmed }),
      }).then(async (response) => {
        if (!response.ok) {
          await throwHttpError(response);
        }
        return response.json();
      });
  created
    .then((tag) => {
      if (!existing) {
        tagRecords = [...tagRecords, tag];
      }
      return patchSkillTagRequest(record.id, "addTag", tag.id);
    })
    .then((updated) => {
      memoryRecords = memoryRecords.map((item) => (item.id === updated.id ? updated : item));
      tagPatchPending = false;
      addingTag = false;
      splitTagId = null;
      const stillOpen = selectedPath === path && !tooltipEl.hidden;
      renderAll();
      const skill = skillByPath(path);
      if (skill && stillOpen) {
        selectedPath = path;
        reopenSheet(skill);
        updateHighlightAndEdges();
      }
    })
    .catch((error) => {
      tagPatchPending = false;
      const stillOpen = selectedPath === path && !tooltipEl.hidden;
      if (!stillOpen) {
        return;
      }
      tagError = memoryErrorMessage(error);
      tagErrorPath = path;
      const skill = skillByPath(path);
      if (skill) {
        renderSheetTags(skill);
      }
    });
}

function patchSkillTagRequest(skillId, op, tagId) {
  return fetch("/api/memory/skills", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: skillId, op, tagId }),
  }).then(async (response) => {
    if (!response.ok) {
      await throwHttpError(response);
    }
    return response.json();
  });
}

function patchSkillTag(op, tagId) {
  const path = selectedPath;
  const record = path ? memoryRecordFor(path, memoryRecords) : null;
  if (!record || record.orphan || tagPatchPending) {
    return;
  }
  tagPatchPending = true;
  tagError = "";
  tagErrorPath = path;
  const tagging = skillByPath(path);
  if (tagging) {
    renderSheetTags(tagging);
  }
  patchSkillTagRequest(record.id, op, tagId)
    .then((updated) => {
      memoryRecords = memoryRecords.map((item) => (item.id === updated.id ? updated : item));
      tagPatchPending = false;
      splitTagId = null;
      const stillOpen = selectedPath === path && !tooltipEl.hidden;
      renderAll();
      const skill = skillByPath(path);
      if (skill && stillOpen) {
        selectedPath = path;
        reopenSheet(skill);
        updateHighlightAndEdges();
      }
    })
    .catch((error) => {
      tagPatchPending = false;
      const stillOpen = selectedPath === path && !tooltipEl.hidden;
      if (!stillOpen) {
        return;
      }
      tagError = memoryErrorMessage(error);
      tagErrorPath = path;
      const skill = skillByPath(path);
      if (skill) {
        renderSheetTags(skill);
      }
    });
}

function closeTooltip() {
  tooltipEl.hidden = true;
  selectedPath = null;
  sheetScorePath = null;
  applySheetScoreEvent("close");
  resetTagSheetUi();
  updateHighlightAndEdges();
}

function renderAll() {
  rebuildView();
  renderSidebar();
  renderStats();
  renderGrids();
  renderSearchModeTags();
}

resetCategoryBtn.addEventListener("click", () => {
  categoryFilter = null;
  closeTooltip();
  renderAll();
});
function searchQueryFromLocation() {
  return new URL(location.href).searchParams.get("search") ?? "";
}

function syncSearchFromLocation() {
  query = searchQueryFromLocation();
  skillSearch.value = query;
  if (document.activeElement !== skillSearchUses) {
    const match = /^used:(\d+)$/.exec(query.trim());
    skillSearchUses.value = match ? match[1] : "";
  }
}

function commitSearch(value) {
  history.replaceState(
    null,
    "",
    withSearchParam(`${location.pathname}${location.search}${location.hash}`, value),
  );
  syncSearchFromLocation();
  closeTooltip();
  renderAll();
}

function openSearchMenu() {
  skillSearchMenu.hidden = false;
  skillSearch.setAttribute("aria-expanded", "true");
  renderSearchModeTags();
}

function closeSearchMenu() {
  if (skillSearchMenu.hidden) {
    return;
  }
  skillSearchMenu.hidden = true;
  skillSearch.setAttribute("aria-expanded", "false");
}

function renderSearchModeStars() {
  skillSearchStars.replaceChildren();
  for (let value = 1; value <= 5; value += 1) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.searchRating = String(value);
    btn.setAttribute("aria-label", `Rating ${value}`);
    btn.append(studioIcon("/icons/heart-filled.svg", 20, "studio-icon text-rating"));
    btn.addEventListener("click", () => {
      commitSearch(`rating:${value}`);
    });
    skillSearchStars.append(btn);
  }
}

function renderSearchModeTags() {
  skillSearchTags.replaceChildren();
  const tags = tagRecords.toSorted((a, b) => String(a.label).localeCompare(String(b.label)));
  if (tags.length === 0) {
    const empty = document.createElement("p");
    empty.className = "font-body text-body-sm text-on-surface-variant";
    empty.textContent = "No tags";
    skillSearchTags.append(empty);
    return;
  }
  for (const tag of tags) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className =
      "inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-surface-container font-label text-label-sm";
    chip.textContent = tag.label;
    chip.addEventListener("click", () => {
      commitSearch(`tag:${tag.label}`);
    });
    skillSearchTags.append(chip);
  }
}

syncSearchFromLocation();
renderSearchModeStars();
skillSearch.addEventListener("input", (event) => {
  commitSearch(event.target.value);
});
skillSearch.addEventListener("focus", openSearchMenu);
skillSearch.addEventListener("click", openSearchMenu);
skillSearch.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeSearchMenu();
  }
});
skillSearchUses.addEventListener("input", () => {
  const raw = skillSearchUses.value;
  if (raw === "") {
    commitSearch("");
    return;
  }
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) {
    return;
  }
  commitSearch(`used:${n}`);
});
document.addEventListener("mousedown", (event) => {
  const target = event.target;
  if (!(target instanceof Node)) {
    return;
  }
  if (skillSearch.contains(target) || skillSearchMenu.contains(target)) {
    return;
  }
  closeSearchMenu();
});
window.addEventListener("popstate", () => {
  syncSearchFromLocation();
  closeTooltip();
  renderAll();
});
const MANAGE_CATEGORIES_BTN_CLOSED =
  "inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low";
const MANAGE_CATEGORIES_BTN_OPEN =
  "inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-surface-container border border-primary text-primary";

function isAddCategoryPanelOpen() {
  return addCategoryPanel.classList.contains("is-open");
}

function isAddRelationPanelOpen() {
  return addRelationPanel.classList.contains("is-open");
}

function settleCategoryPanelMotion() {
  if (!categoryPanelAnimating) {
    return;
  }
  categoryPanelAnimating = false;
  clearTimeout(categoryPanelMotionTimer);
  drawDependencyEdges();
}

function settleRelationPanelMotion() {
  if (!relationPanelAnimating) {
    return;
  }
  relationPanelAnimating = false;
  clearTimeout(relationPanelMotionTimer);
  drawDependencyEdges();
}

function setAddCategoryPanelOpen(open) {
  addCategoryPanel.classList.toggle("is-open", open);
  addCategoryPanel.setAttribute("aria-hidden", open ? "false" : "true");
  addCategoryPanel.toggleAttribute("inert", !open);
  manageCategoriesBtn.setAttribute("aria-expanded", open ? "true" : "false");
  manageCategoriesBtn.className = open ? MANAGE_CATEGORIES_BTN_OPEN : MANAGE_CATEGORIES_BTN_CLOSED;
  categoryPanelAnimating = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  clearTimeout(categoryPanelMotionTimer);
  if (categoryPanelAnimating) {
    categoryPanelMotionTimer = setTimeout(settleCategoryPanelMotion, ADD_CATEGORY_PANEL_MS);
  }
  if (!open) {
    pendingDeleteCategoryId = null;
    hideStudioHelp();
  }
  renderGrids();
  if (open) {
    showStudioHelp({
      id: "manage-categories",
      text: "Drag a skill onto a category column to assign it. Drop it on uncategorized to remove it.",
    });
    requestAnimationFrame(clipSuggestedToFirstRow);
  }
}

function setAddRelationPanelOpen(open) {
  addRelationPanel.classList.toggle("is-open", open);
  addRelationPanel.setAttribute("aria-hidden", open ? "false" : "true");
  addRelationPanel.toggleAttribute("inert", !open);
  manageRelationsBtn.setAttribute("aria-expanded", open ? "true" : "false");
  manageRelationsBtn.className = open ? MANAGE_CATEGORIES_BTN_OPEN : MANAGE_CATEGORIES_BTN_CLOSED;
  relationPanelAnimating = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  clearTimeout(relationPanelMotionTimer);
  if (relationPanelAnimating) {
    relationPanelMotionTimer = setTimeout(settleRelationPanelMotion, ADD_CATEGORY_PANEL_MS);
  }
  if (open) {
    closeTooltip();
    showStudioHelp({
      id: "manage-relations",
      text: "Click a skill, then the skill it depends on, to add a relation. Click the × on an arrow to remove it. Click away or Escape to cancel.",
    });
  } else {
    hideStudioHelp();
    if (linkingFromPath) {
      clearLinking();
    }
  }
  renderGrids();
}

addCategoryPanel.addEventListener("transitionend", (event) => {
  if (event.target !== addCategoryPanel || event.propertyName !== "grid-template-rows") {
    return;
  }
  settleCategoryPanelMotion();
});
addRelationPanel.addEventListener("transitionend", (event) => {
  if (event.target !== addRelationPanel || event.propertyName !== "grid-template-rows") {
    return;
  }
  settleRelationPanelMotion();
});
manageCategoriesBtn.addEventListener("click", () => {
  if (isAddCategoryPanelOpen()) {
    setAddCategoryPanelOpen(false);
    return;
  }
  if (isAddRelationPanelOpen()) {
    setAddRelationPanelOpen(false);
  }
  setAddCategoryPanelOpen(true);
});
manageRelationsBtn.addEventListener("click", () => {
  if (isAddRelationPanelOpen()) {
    setAddRelationPanelOpen(false);
    return;
  }
  if (isAddCategoryPanelOpen()) {
    setAddCategoryPanelOpen(false);
  }
  setAddRelationPanelOpen(true);
});
addCategoryCancelBtn.addEventListener("click", () => {
  setAddCategoryPanelOpen(false);
  manageCategoriesBtn.focus();
});
addRelationCancelBtn.addEventListener("click", () => {
  setAddRelationPanelOpen(false);
  manageRelationsBtn.focus();
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") {
    return;
  }
  if (linkingFromPath) {
    clearLinking();
    return;
  }
  if (isAddRelationPanelOpen()) {
    setAddRelationPanelOpen(false);
    manageRelationsBtn.focus();
    return;
  }
  if (!isAddCategoryPanelOpen()) {
    return;
  }
  setAddCategoryPanelOpen(false);
  manageCategoriesBtn.focus();
});
document.getElementById("add-category-form").addEventListener("submit", (event) => {
  event.preventDefault();
  submitCreateCategory(document.getElementById("new-cat-name").value);
});
function bindAgentPrompt({ storageKey, panel, hideBtn, showBtn, copyBtn, copyLabel, textEl }) {
  let copyTimer = null;
  function readHidden() {
    try {
      return localStorage.getItem(storageKey) === "1";
    } catch {
      return false;
    }
  }
  function writeHidden(hidden) {
    try {
      localStorage.setItem(storageKey, hidden ? "1" : "0");
    } catch {
      /* ignore quota */
    }
  }
  function applyHidden(hidden) {
    panel.hidden = hidden;
    panel.toggleAttribute("inert", hidden);
    showBtn.hidden = !hidden;
    showBtn.setAttribute("aria-expanded", hidden ? "false" : "true");
  }
  hideBtn.addEventListener("click", () => {
    writeHidden(true);
    applyHidden(true);
    showBtn.focus();
  });
  showBtn.addEventListener("click", () => {
    writeHidden(false);
    applyHidden(false);
    hideBtn.focus();
  });
  copyBtn.addEventListener("click", () => {
    navigator.clipboard
      .writeText(textEl.value)
      .then(() => {
        copyLabel.textContent = COPIED_PROMPT_LABEL;
        clearTimeout(copyTimer);
        copyTimer = setTimeout(() => {
          copyLabel.textContent = COPY_PROMPT_LABEL;
        }, COPY_PROMPT_RESET_MS);
      })
      .catch(() => {});
  });
  applyHidden(readHidden());
}

bindAgentPrompt({
  storageKey: AGENT_PROMPT_HIDDEN_KEY,
  panel: document.getElementById("agent-prompt-panel"),
  hideBtn: document.getElementById("hide-agent-prompt-btn"),
  showBtn: document.getElementById("show-agent-prompt-btn"),
  copyBtn: document.getElementById("copy-agent-prompt-btn"),
  copyLabel: document.getElementById("copy-agent-prompt-label"),
  textEl: document.getElementById("agent-prompt-text"),
});
bindAgentPrompt({
  storageKey: RELATION_AGENT_PROMPT_HIDDEN_KEY,
  panel: document.getElementById("relation-agent-prompt-panel"),
  hideBtn: document.getElementById("hide-relation-agent-prompt-btn"),
  showBtn: document.getElementById("show-relation-agent-prompt-btn"),
  copyBtn: document.getElementById("copy-relation-agent-prompt-btn"),
  copyLabel: document.getElementById("copy-relation-agent-prompt-label"),
  textEl: document.getElementById("relation-agent-prompt-text"),
});
function applyToggleLinesChrome() {
  toggleLinesBtn.setAttribute("aria-pressed", showAllLines ? "true" : "false");
  toggleLinesBtn.setAttribute("aria-label", showAllLines ? "Routes visible" : "Selection only");
  toggleLinesBtn.className = showAllLines ? TOGGLE_LINES_ON_CLASS : TOGGLE_LINES_OFF_CLASS;
}

toggleLinesBtn.addEventListener("click", () => {
  showAllLines = !showAllLines;
  applyToggleLinesChrome();
  drawDependencyEdges();
});
ttUsedItBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  const skill = selectedPath ? skillByPath(selectedPath) : null;
  const record = selectedPath ? memoryRecordFor(selectedPath, memoryRecords) : null;
  if (!skill || !canStartSheetScore(sheetScoreFlags(record))) {
    return;
  }
  applySheetScoreEvent("start");
  renderSheetVote(skill);
});
ttUndoBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  if (sheetScoreState !== "saved" || scorePatchPending) {
    return;
  }
  patchSkillScore("removeLastScore");
});
ttCloseBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  closeTooltip();
});
tooltipEl.addEventListener("click", (event) => {
  if (!splitTagId || event.target.closest("[data-split-tag]")) {
    return;
  }
  splitTagId = null;
  const skill = selectedPath ? skillByPath(selectedPath) : null;
  if (skill) {
    renderSheetTags(skill);
  }
});
document.addEventListener("click", (event) => {
  const target = event.target;
  if (
    linkingFromPath &&
    target instanceof Element &&
    !target.closest("[data-skill-path]") &&
    !target.closest("#relation-delete-layer")
  ) {
    clearLinking();
  }
  if (!tooltipEl.hidden && !tooltipEl.contains(event.target) && !event.target.closest("[data-skill-path]")) {
    closeTooltip();
  }
});
relationToast.addEventListener("click", (event) => {
  event.stopPropagation();
});
graphCanvas.addEventListener("pointermove", (event) => {
  if (!linkingFromPath) {
    return;
  }
  linkingCursor = cursorOnCanvas(event);
  if (linkPreviewRaf) {
    return;
  }
  linkPreviewRaf = requestAnimationFrame(() => {
    linkPreviewRaf = 0;
    if (!linkingFromPath) {
      return;
    }
    drawDependencyEdges(true);
  });
});
window.addEventListener("resize", () => {
  requestAnimationFrame(drawDependencyEdges);
});
document.addEventListener("harness-appearance-change", () => {
  requestAnimationFrame(drawDependencyEdges);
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
  if (categoryCreateError) {
    memoryStatus.hidden = false;
    memoryStatus.textContent = categoryCreateError;
    return;
  }
  memoryStatus.hidden = true;
  memoryStatus.textContent = "";
}

function renderAcknowledge() {
  const record = selectedPath ? memoryRecordFor(selectedPath, memoryRecords) : null;
  const visible = canAcknowledge(record) && !memoryLoading;
  const sheetError = acknowledgeErrorPath === selectedPath ? acknowledgeError : "";
  ttAcknowledgeBtn.hidden = !visible;
  ttAcknowledgeBtn.disabled = acknowledgePending || memoryLoading;
  ttMemoryError.hidden = !sheetError;
  ttMemoryError.textContent = sheetError;
}

function fetchInventory() {
  fetch("/api/inventory")
    .then((response) => {
      if (!response.ok) {
        throw new Error(String(response.status));
      }
      return response.json();
    })
    .then((inventory) => {
      skills = inventory.skills ?? [];
      renderAll();
    })
    .catch(() => {
      skills = [];
      renderAll();
    });
}

function fetchMemoryPayload(url) {
  return fetch(url).then(async (response) => {
    if (!response.ok) {
      await throwHttpError(response);
    }
    return response.json();
  });
}

function fetchMemory() {
  memoryLoading = true;
  memoryError = "";
  dependencyRecords = [];
  acknowledgePending = false;
  acknowledgeError = "";
  acknowledgeErrorPath = null;
  scorePatchPending = false;
  tagPatchPending = false;
  renderMemoryStatus();
  renderAcknowledge();
  const loadingSkill = selectedPath ? skillByPath(selectedPath) : null;
  if (loadingSkill) {
    renderSheetVote(loadingSkill);
    renderSheetTags(loadingSkill);
    renderSheetRelations(loadingSkill);
  }
  updateHighlightAndEdges();
  Promise.allSettled([
    fetchMemoryPayload("/api/memory/skills"),
    fetchMemoryPayload("/api/memory/categories"),
    fetchMemoryPayload("/api/memory/tags"),
    fetchMemoryPayload("/api/memory/dependencies"),
  ]).then(([skillsResult, categoriesResult, tagsResult, dependenciesResult]) => {
    const errors = [];
    if (skillsResult.status === "fulfilled") {
      memoryRecords = Array.isArray(skillsResult.value.records) ? skillsResult.value.records : [];
    } else {
      memoryRecords = [];
      errors.push(memoryErrorMessage(skillsResult.reason));
    }
    if (categoriesResult.status === "fulfilled") {
      categoryRecords = Array.isArray(categoriesResult.value.records)
        ? categoriesResult.value.records
        : [];
    } else {
      categoryRecords = [];
      errors.push(memoryErrorMessage(categoriesResult.reason));
    }
    if (tagsResult.status === "fulfilled") {
      tagRecords = Array.isArray(tagsResult.value.records) ? tagsResult.value.records : [];
      tagsCatalogError = "";
    } else {
      tagRecords = [];
      tagsCatalogError = memoryErrorMessage(tagsResult.reason);
    }
    if (dependenciesResult.status === "fulfilled") {
      dependencyRecords = Array.isArray(dependenciesResult.value.records)
        ? dependenciesResult.value.records
        : [];
    } else {
      dependencyRecords = [];
      errors.push(memoryErrorMessage(dependenciesResult.reason));
    }
    memoryLoading = false;
    memoryError = errors.join(" ");
    renderAll();
    renderMemoryStatus();
    renderAcknowledge();
    const skill = selectedPath ? skillByPath(selectedPath) : null;
    if (skill) {
      renderSheetVote(skill);
      renderSheetTags(skill);
      renderSheetRelations(skill);
    }
  });
}

function loadStudioData() {
  fetchInventory();
  fetchMemory();
}

ttAcknowledgeBtn.addEventListener("click", (event) => {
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
  fetch("/api/memory/skills", {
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

new ResizeObserver(() => {
  clipSuggestedToFirstRow();
}).observe(suggestedCategoriesList);

loadStudioData();
document.addEventListener("crucible-source-change", loadStudioData);
