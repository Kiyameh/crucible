export function basenameOf(filePath) {
  return filePath.split("/").filter(Boolean).at(-1) ?? filePath;
}

export function firstHeadingOrBasename(body, filePath) {
  const heading = firstAtxHeading(stripFrontmatter(body ?? ""));
  return heading ?? basenameOf(filePath);
}

export function buildDocsView(input) {
  const docs = Array.isArray(input.docs) ? input.docs : [];
  const docsRoot = input.docsRoot ?? "";
  const query = (input.query ?? "").trim().toLowerCase();
  const dirFilter = input.dirFilter ?? null;
  const headingByPath = input.headingByPath ?? {};

  const items = docs.map((doc) => {
    const relative = relativeToRoot(doc.path, docsRoot);
    return {
      path: doc.path,
      relative,
      updated: doc.updated,
      title: basenameOf(doc.path),
      segment: firstSegment(relative),
      nested: relative.includes("/"),
    };
  });

  const sidebar = buildSidebar(items);
  const active = dirFilter ? sidebar.find((entry) => entry.id === dirFilter) : null;

  let visible = items;
  if (active?.kind === "file") {
    visible = items.filter((item) => item.path === active.path);
  } else if (active?.kind === "directory") {
    visible = items.filter((item) => item.segment === active.id);
  }
  if (query) {
    visible = visible.filter((item) => matchesQuery(item, query, headingByPath));
  }

  return {
    sidebar,
    tree: buildTree(visible),
    stats: {
      docCount: docs.length,
    },
    selectPath: active?.kind === "file" ? active.path : null,
  };
}

function buildSidebar(items) {
  const order = [];
  const byId = new Map();
  for (const item of items) {
    const id = item.segment;
    if (!id) {
      continue;
    }
    if (!byId.has(id)) {
      const kind = item.nested ? "directory" : "file";
      byId.set(id, {
        id,
        kind,
        label: id,
        count: 0,
        path: kind === "file" ? item.path : undefined,
      });
      order.push(id);
    }
    const entry = byId.get(id);
    entry.count += 1;
    if (entry.kind === "file" && !item.nested) {
      entry.path = item.path;
    }
  }
  return order
    .map((id) => byId.get(id))
    .filter((entry) => entry.count > 0)
    .sort((left, right) => comparePosix(left.id, right.id));
}

function buildTree(items) {
  const root = { dirs: new Map(), files: [] };
  for (const item of items) {
    const parts = item.relative.split("/").filter(Boolean);
    if (parts.length === 0) {
      continue;
    }
    let node = root;
    for (let index = 0; index < parts.length - 1; index += 1) {
      const name = parts[index];
      if (!node.dirs.has(name)) {
        node.dirs.set(name, { dirs: new Map(), files: [] });
      }
      node = node.dirs.get(name);
    }
    node.files.push(item);
  }
  return serializeTree(root);
}

function serializeTree(node) {
  const directories = [...node.dirs.keys()].toSorted(comparePosix).map((name) => ({
    name,
    kind: "directory",
    title: name,
    children: serializeTree(node.dirs.get(name)),
  }));
  const files = node.files
    .slice()
    .sort((left, right) => comparePosix(left.path, right.path))
    .map((item) => ({
      name: basenameOf(item.path),
      kind: "file",
      path: item.path,
      title: item.title,
      updated: item.updated,
    }));
  return [...directories, ...files];
}

function matchesQuery(item, query, headingByPath) {
  const haystacks = [item.path, item.title];
  const body = headingByPath[item.path];
  if (typeof body === "string") {
    haystacks.push(firstHeadingOrBasename(body, item.path));
  }
  return haystacks.some((value) => value.toLowerCase().includes(query));
}

function relativeToRoot(filePath, docsRoot) {
  if (!docsRoot) {
    return filePath;
  }
  if (filePath === docsRoot) {
    return "";
  }
  const prefix = `${docsRoot}/`;
  return filePath.startsWith(prefix) ? filePath.slice(prefix.length) : filePath;
}

function firstSegment(relative) {
  return relative.split("/").filter(Boolean)[0] ?? "";
}

function firstAtxHeading(text) {
  for (const line of text.split("\n")) {
    const match = /^(#{1,6})\s+(.+)$/.exec(line.trimEnd());
    if (match?.[2]) {
      return match[2].trim();
    }
  }
  return undefined;
}

function comparePosix(left, right) {
  if (left === right) {
    return 0;
  }
  return left < right ? -1 : 1;
}

function stripFrontmatter(body) {
  if (!body.startsWith("---")) {
    return body;
  }
  const end = body.indexOf("\n---", 3);
  if (end === -1) {
    return body;
  }
  let rest = body.slice(end + 4);
  if (rest.startsWith("\n")) {
    rest = rest.slice(1);
  }
  return rest;
}
