export function parseGlossaryTerms(markdown) {
  const text = stripFrontmatter(markdown ?? "");
  const terms = [];
  let current = null;
  const flush = () => {
    if (!current) {
      return;
    }
    const definition = current.lines.join("\n").trim();
    if (definition) {
      terms.push({ term: current.term, def: definition });
    }
    current = null;
  };
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trimEnd();
    const heading = /^(#{1,6})\s+/.test(line.trim());
    const avoid = /^\s*_Avoid_/i.test(line);
    const inline = /^\*\*([^*]+)\*\*:\s+(.+)\s*$/.exec(line.trim());
    const marker = /^\*\*([^*]+)\*\*:\s*$/.exec(line.trim());
    if (heading) {
      flush();
      continue;
    }
    if (inline) {
      flush();
      terms.push({ term: inline[1].trim(), def: inline[2].trim() });
      continue;
    }
    if (marker) {
      flush();
      current = { term: marker[1].trim(), lines: [] };
      continue;
    }
    if (avoid) {
      continue;
    }
    if (current) {
      current.lines.push(line);
    }
  }
  flush();
  return terms;
}

export function buildDocsView(input) {
  const docs = input.docs ?? { glossary: null, specs: [], context: [], adr: [] };
  const query = (input.query ?? "").trim().toLowerCase();
  const dirFilter = input.dirFilter ?? null;
  const terms = parseGlossaryTerms(input.glossaryMarkdown ?? "");
  const glossary = docs.glossary
    ? {
        id: "glossary",
        dir: "glossary",
        path: docs.glossary.path,
        title: "GLOSSARY.md",
        updated: docs.glossary.updated,
        terms,
      }
    : null;
  const specs = (docs.specs ?? []).map((spec) => ({
    id: spec.path,
    dir: "specs",
    slug: spec.slug,
    path: spec.path,
    title: spec.slug,
    status: spec.status,
    updated: spec.updated,
    issues: spec.issues ?? [],
  }));
  const context = (docs.context ?? [])
    .filter((entry) => entry.path.endsWith(".md"))
    .map((entry) => ({
      id: entry.path,
      dir: "context",
      path: entry.path,
      title: entry.path.replace(/^docs\/context\//, ""),
      updated: entry.updated,
    }));
  const adr = (docs.adr ?? []).map((entry) => ({
    id: entry.path,
    dir: "adr",
    path: entry.path,
    title: entry.title ?? entry.path.replace(/^docs\/adr\//, ""),
    updated: entry.updated,
  }));

  const showGlossary =
    Boolean(glossary) &&
    matchesDir(dirFilter, "glossary") &&
    matchesQuery(query, glossaryQueryHaystack(glossary));
  const groups = {
    specs: specs.filter(
      (item) => matchesDir(dirFilter, "specs") && matchesQuery(query, specHaystack(item)),
    ),
    context: context.filter(
      (item) => matchesDir(dirFilter, "context") && matchesQuery(query, itemHaystack(item)),
    ),
    adr: adr.filter(
      (item) => matchesDir(dirFilter, "adr") && matchesQuery(query, itemHaystack(item)),
    ),
  };

  const sidebar = [];
  if (glossary) {
    sidebar.push({ id: "glossary", label: "GLOSSARY.md", count: 1 });
  }
  if (specs.length > 0) {
    sidebar.push({ id: "specs", label: "specs/", count: specs.length });
  }
  if (context.length > 0) {
    sidebar.push({ id: "context", label: "context/", count: context.length });
  }
  if (adr.length > 0) {
    sidebar.push({ id: "adr", label: "adr/", count: adr.length });
  }

  return {
    glossary,
    showGlossary,
    groups,
    sidebar,
    stats: {
      docCount: (glossary ? 1 : 0) + specs.length + context.length + adr.length,
      termCount: glossary ? terms.length : 0,
    },
  };
}

function matchesDir(dirFilter, id) {
  return !dirFilter || dirFilter === id;
}

function matchesQuery(query, haystack) {
  if (!query) {
    return true;
  }
  return haystack.some((value) => value.toLowerCase().includes(query));
}

function glossaryQueryHaystack(glossary) {
  return [
    glossary.title,
    glossary.path,
    ...glossary.terms.flatMap((term) => [term.term, term.def]),
  ];
}

function specHaystack(item) {
  return [
    item.slug,
    item.path,
    item.status ?? "",
    ...item.issues.flatMap((issue) => [issue.filename, issue.path]),
  ];
}

function itemHaystack(item) {
  return [item.title, item.path];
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
