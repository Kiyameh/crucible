const PHASES = [
  "concept",
  "design",
  "development",
  "stack",
  "content",
  "validation",
  "distribution",
];

const ALWAYS_ON = ["config", "tools", "documentation", "core"];

const statusEl = document.getElementById("estado");
const railEl = document.getElementById("always-on-rail");
const columnsEl = document.getElementById("phase-columns");
const sheetRoot = document.getElementById("sheet-root");

/** @type {{ nodes: any[], edges: any[] } | null} */
let graph = null;
/** @type {string | null} */
let selected = null;
/** @type {HTMLElement | null} */
let lastTrigger = null;

async function load() {
  try {
    const response = await fetch("/api/graph");
    if (!response.ok) {
      throw new Error(`No se pudo leer el grafo (${response.status})`);
    }
    graph = await response.json();
    render();
    const count = graph?.nodes.length ?? 0;
    statusEl.textContent = count === 0 ? "No hay skills en el lockfile." : `${count} skills en el proyecto.`;
  } catch (error) {
    statusEl.textContent = error instanceof Error ? error.message : String(error);
  }
}

function render() {
  if (!graph) {
    return;
  }
  railEl.replaceChildren();
  columnsEl.replaceChildren();

  for (const phase of ALWAYS_ON) {
    const nodes = graph.nodes.filter((node) => node.phase === phase);
    if (nodes.length === 0) {
      continue;
    }
    railEl.append(groupEl(phase, nodes));
  }

  for (const phase of PHASES) {
    const nodes = graph.nodes.filter((node) => node.phase === phase && !node.alwaysOn);
    if (nodes.length === 0) {
      continue;
    }
    if (phase === "stack") {
      columnsEl.append(stackColumn(nodes));
      continue;
    }
    columnsEl.append(groupEl(phase, nodes, "column"));
  }

  if (selected) {
    openSheet(selected, false);
  }
}

function stackColumn(nodes) {
  const column = document.createElement("article");
  column.className = "column";
  const heading = document.createElement("h3");
  heading.textContent = "stack";
  column.append(heading);
  const techs = [...new Set(nodes.map((node) => node.technology ?? "sin-tecnologia"))].sort();
  for (const tech of techs) {
    const group = groupEl(tech, nodes.filter((node) => (node.technology ?? "sin-tecnologia") === tech));
    column.append(group);
  }
  return column;
}

function groupEl(title, nodes, className = "group") {
  const group = document.createElement("article");
  group.className = className;
  const heading = document.createElement("h3");
  heading.textContent = title;
  group.append(heading);
  for (const node of nodes) {
    group.append(nodeButton(node));
    if (selected === node.name) {
      group.append(edgeList(node));
    }
  }
  return group;
}

function nodeButton(node) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "node";
  button.dataset.name = node.name;
  button.dataset.status = node.status;
  button.textContent = node.name;
  if (node.status === "broken") {
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = " rota";
    button.append(badge);
  }
  if (node.gaps.length > 0) {
    const badge = document.createElement("span");
    badge.className = "badge gap";
    badge.textContent = " hueco";
    button.append(badge);
  }
  button.addEventListener("click", () => {
    lastTrigger = button;
    selected = node.name;
    render();
    openSheet(node.name, true);
  });
  return button;
}

function edgeList(node) {
  const list = document.createElement("ul");
  list.className = "edges";
  const outgoing = graph.edges.filter((edge) => edge.from === node.name);
  if (outgoing.length === 0) {
    const item = document.createElement("li");
    item.textContent = "Sin dependencias declaradas.";
    list.append(item);
    return list;
  }
  for (const edge of outgoing) {
    const item = document.createElement("li");
    const target = graph.nodes.find((entry) => entry.name === edge.to);
    if (edge.gap) {
      item.textContent = `${edge.to} (hueco)`;
    } else if (target?.alwaysOn) {
      item.textContent = `${edge.to} (siempre activa)`;
    } else {
      item.textContent = edge.to;
    }
    list.append(item);
  }
  return list;
}

function openSheet(name, moveFocus) {
  const node = graph?.nodes.find((entry) => entry.name === name);
  if (!node) {
    return;
  }
  sheetRoot.replaceChildren();
  const sheet = document.createElement("aside");
  sheet.className = "sheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-labelledby", "sheet-title");
  sheet.tabIndex = -1;

  const title = document.createElement("h2");
  title.id = "sheet-title";
  title.textContent = node.name;

  const close = document.createElement("button");
  close.type = "button";
  close.className = "close";
  close.textContent = "Cerrar";
  close.addEventListener("click", closeSheet);

  sheet.append(title, close);
  sheet.append(field("Estado", node.status === "broken" ? "rota" : "en el proyecto"));
  sheet.append(field("Descripción", node.description || "Sin descripción."));
  sheet.append(field("Origen", node.origin));
  sheet.append(field("Destino", node.dest));
  sheet.append(field("Pin", node.pin ?? "ninguno"));
  sheet.append(field("Dependencias", node.dependencies.join(", ") || "ninguna"));
  sheet.append(field("Huecos", node.gaps.join(", ") || "ninguno"));
  sheetRoot.append(sheet);
  if (moveFocus) {
    sheet.focus();
  }
}

function field(label, value) {
  const p = document.createElement("p");
  p.textContent = `${label}: ${value}`;
  return p;
}

function closeSheet() {
  selected = null;
  sheetRoot.replaceChildren();
  render();
  lastTrigger?.focus();
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && selected) {
    event.preventDefault();
    closeSheet();
  }
});

void load();
