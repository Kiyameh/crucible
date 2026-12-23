export { canAcknowledge, memoryRecordFor } from "./memory-join.mjs";

const DASH = "—";
const INVOKE_LABEL = {
  always: "Auto-invoked",
  glob: "Glob pattern",
  unscoped: "Manual",
};

export function buildRulesView(input) {
  const rules = input.rules ?? [];
  const query = (input.query ?? "").trim().toLowerCase();
  const onlyAuto = input.onlyAuto === true;
  const all = sortRules(rules).map(toViewRule);
  let cards = all;
  if (onlyAuto) {
    cards = cards.filter((item) => item.scope === "always");
  }
  if (query) {
    cards = cards.filter((item) => matchesQuery(item, query));
  }
  return {
    all,
    cards,
    stats: {
      fileCount: all.length,
      sectionCount: all.reduce((sum, item) => sum + item.headings.length, 0),
      autoCount: all.filter((item) => item.scope === "always").length,
    },
  };
}

function sortRules(rules) {
  return rules.toSorted((left, right) => {
    const leftPath = rulePath(left);
    const rightPath = rulePath(right);
    if (leftPath === rightPath) {
      return 0;
    }
    return leftPath < rightPath ? -1 : 1;
  });
}

function rulePath(rule) {
  return rule.path ?? rule.filename ?? "";
}

function toViewRule(rule) {
  const sections = splitSections(rule.body ?? "");
  const globs = rule.globs ?? [];
  const headings = rule.headings ?? [];
  const scope = rule.scope ?? "unscoped";
  const path = rulePath(rule);
  return {
    path,
    filename: rule.filename ?? path.split("/").at(-1) ?? path,
    scope,
    globs,
    glob: globs.length > 0 ? globs.join(", ") : DASH,
    headings,
    summary: summarize(sections, headings),
    sections,
    invokeLabel: INVOKE_LABEL[scope] ?? INVOKE_LABEL.unscoped,
    autoLabel: autoLabelFor(scope),
  };
}

function autoLabelFor(scope) {
  if (scope === "always") {
    return "alwaysApply: true";
  }
  if (scope === "glob") {
    return "glob";
  }
  return "manual";
}

function matchesQuery(item, query) {
  const haystacks = [
    item.filename,
    item.path,
    item.globs.join(", "),
    item.summary,
    ...item.headings,
    ...item.sections.map((section) => `${section.title}\n${section.body}`),
  ];
  return haystacks.some((value) => value.toLowerCase().includes(query));
}

function summarize(sections, headings) {
  for (const section of sections) {
    const paragraph = firstParagraph(section.body);
    if (paragraph) {
      return paragraph;
    }
  }
  return headings[0] ?? "";
}

function firstParagraph(text) {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .find((block) => block.length > 0) ?? "";
}

function splitSections(body) {
  const markdown = stripFrontmatter(body);
  const lines = markdown.split("\n");
  const sections = [];
  let current = { id: "preface", title: "", lines: [] };
  let index = 0;
  const flush = () => {
    const bodyText = current.lines.join("\n").trim();
    if (!current.title && !bodyText) {
      return;
    }
    sections.push({
      id: current.title ? slug(current.title, index) : "preface",
      title: current.title,
      body: bodyText,
    });
    if (current.title) {
      index += 1;
    }
  };
  for (const line of lines) {
    const match = /^(#{1,6})\s+(.+)$/.exec(line.trimEnd());
    if (match) {
      flush();
      current = { id: "", title: match[2].trim(), lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  flush();
  return sections;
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

function slug(title, index) {
  const stem = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${stem || "section"}-${index}`;
}
