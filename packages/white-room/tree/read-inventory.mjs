import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { activeProjectOf, loadWhiteRoomConfig } from "./config.mjs";

const SKILL_FILENAME = "SKILL.md";
const UNCATEGORIZED = "uncategorized";
const MAX_SKILL_DEPTH = 3;
const INDEX_FILENAMES = ["CLAUDE.md", "AGENTS.md"];

export async function readInventory(projectRoot, overlay) {
  const resolvedOverlay = overlay ?? activeProjectOf(loadWhiteRoomConfig(projectRoot));
  if (!existsSync(projectRoot) || !statSync(projectRoot).isDirectory()) {
    return emptyInventory();
  }
  return {
    skills: readSkills(projectRoot, resolvedOverlay),
    rules: readRules(projectRoot, resolvedOverlay),
    docs: readDocs(projectRoot, resolvedOverlay),
  };
}

function emptyInventory() {
  return {
    skills: [],
    rules: [],
    docs: [],
  };
}

function readSkills(projectRoot, overlay) {
  const skillsRoot = path.join(projectRoot, overlay.skillsRoot);
  if (!existsSync(skillsRoot) || !statSync(skillsRoot).isDirectory()) {
    return [];
  }
  const skills = [];
  for (const file of listFilesNamed(skillsRoot, SKILL_FILENAME)) {
    const relativeDir = posixPath(path.relative(skillsRoot, path.dirname(file)));
    if (!relativeDir || relativeDir === ".") {
      continue;
    }
    const parts = relativeDir.split("/");
    const depth = parts.length;
    if (depth > MAX_SKILL_DEPTH) {
      continue;
    }
    const frontmatter = parseFrontmatter(readFileSync(file, "utf8"));
    const metadataCategory = frontmatter.category?.trim();
    let category;
    if (metadataCategory) {
      category = metadataCategory;
    } else if (depth === 1) {
      category = UNCATEGORIZED;
    } else {
      category = parts[parts.length - 2];
    }
    const skill = {
      name: frontmatter.name ?? path.basename(path.dirname(file)),
      description: frontmatter.description ?? "",
      category,
      dependencies: frontmatter.dependencies,
      path: posixPath(path.join(overlay.skillsRoot, relativeDir)),
    };
    if (frontmatter.version) {
      skill.version = frontmatter.version;
    }
    skills.push(
      withUpdated(
        projectRoot,
        skill,
        frontmatter.updated,
        posixPath(path.relative(projectRoot, file)),
      ),
    );
  }
  skills.sort((left, right) => comparePosix(left.path, right.path));
  return skills;
}

function readRules(projectRoot, overlay) {
  const rules = [];
  const seen = new Set();
  const addRuleFile = (absolutePath) => {
    const relativePath = posixPath(path.relative(projectRoot, absolutePath));
    if (seen.has(relativePath)) {
      return;
    }
    seen.add(relativePath);
    const body = readFileSync(absolutePath, "utf8");
    const fields = parseFields(frontmatterBlock(body));
    const alwaysApply = parseBoolean(fields.alwaysApply) === true;
    const globs = parseCsv(fields.globs);
    let scope = "unscoped";
    if (alwaysApply) {
      scope = "always";
    } else if (globs.length > 0) {
      scope = "glob";
    }
    rules.push({
      path: relativePath,
      filename: path.basename(absolutePath),
      alwaysApply,
      globs,
      headings: extractHeadings(markdownAfterFrontmatter(body)),
      body,
      scope,
    });
  };

  const rulesRoot = path.join(projectRoot, overlay.rulesRoot);
  if (existsSync(rulesRoot) && statSync(rulesRoot).isDirectory()) {
    for (const file of listMarkdownFiles(rulesRoot, { md: true, mdc: true })) {
      addRuleFile(file);
    }
  }

  for (const indexPath of indexFilePaths(overlay)) {
    const absolute = path.join(projectRoot, indexPath);
    if (!existsSync(absolute) || !statSync(absolute).isFile()) {
      continue;
    }
    if (isHiddenName(path.basename(indexPath))) {
      continue;
    }
    addRuleFile(absolute);
  }

  rules.sort((left, right) => comparePosix(left.path, right.path));
  return rules;
}

export function indexFilePaths(overlay) {
  const names = [];
  if (overlay?.indexFile) {
    names.push(overlay.indexFile);
  }
  for (const name of INDEX_FILENAMES) {
    names.push(name);
  }
  const unique = [];
  const seen = new Set();
  for (const name of names) {
    const posix = posixPath(name);
    if (!posix || seen.has(posix)) {
      continue;
    }
    seen.add(posix);
    unique.push(posix);
  }
  return unique;
}

function readDocs(projectRoot, overlay) {
  const docsRoot = path.join(projectRoot, overlay.docsRoot);
  if (!existsSync(docsRoot) || !statSync(docsRoot).isDirectory()) {
    return [];
  }
  const docs = [];
  for (const file of listMarkdownFiles(docsRoot, { md: true, mdc: false })) {
    const relativePath = posixPath(path.relative(projectRoot, file));
    docs.push(
      withUpdated(
        projectRoot,
        { path: relativePath },
        frontmatterUpdated(readFileSync(file, "utf8")),
      ),
    );
  }
  docs.sort((left, right) => comparePosix(left.path, right.path));
  return docs;
}

function parseBoolean(value) {
  if (value === undefined) {
    return undefined;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized === "true") {
    return true;
  }
  if (normalized === "false") {
    return false;
  }
  return undefined;
}

function extractHeadings(text) {
  const headings = [];
  for (const line of text.split("\n")) {
    const match = /^(#{1,6})\s+(.+)$/.exec(line.trimEnd());
    if (match?.[2]) {
      headings.push(match[2].trim());
    }
  }
  return headings;
}

function withUpdated(projectRoot, ref, fallback, gitRelativePath = ref.path) {
  const updated = gitUpdated(projectRoot, gitRelativePath) ?? fallback;
  if (!updated) {
    return ref;
  }
  return { ...ref, updated };
}

function frontmatterUpdated(text) {
  return parseFields(frontmatterBlock(text)).updated;
}

function markdownAfterFrontmatter(text) {
  if (!text.startsWith("---")) {
    return text;
  }
  const endIndex = text.indexOf("\n---", 3);
  if (endIndex === -1) {
    return text;
  }
  return text.slice(endIndex + "\n---".length).replace(/^\n/, "");
}

function gitUpdated(projectRoot, relativePath) {
  const git = spawnSync("git", ["-C", projectRoot, "log", "-1", "--format=%cI", "--", relativePath], {
    encoding: "utf8",
  });
  if (git.status !== 0) {
    return undefined;
  }
  const value = git.stdout.trim();
  return value || undefined;
}

function isHiddenName(name) {
  return name.startsWith(".");
}

function listFilesNamed(root, filename) {
  return walkFiles(root, (name) => name === filename);
}

function listMarkdownFiles(root, extensions) {
  return walkFiles(root, (name) => {
    if (extensions.mdc && name.endsWith(".mdc")) {
      return true;
    }
    return Boolean(extensions.md && name.endsWith(".md"));
  });
}

function walkFiles(root, predicate) {
  const files = [];
  function walk(dir) {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (isHiddenName(entry.name)) {
        continue;
      }
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (entry.isFile() && predicate(entry.name)) {
        files.push(fullPath);
      }
    }
  }
  walk(root);
  return files.sort(comparePosix);
}

function parseFrontmatter(text) {
  const block = frontmatterBlock(text);
  const fields = parseFields(block);
  const parsed = {
    dependencies: parseCsv(fields.dependencies),
  };
  if (fields.name) {
    parsed.name = fields.name;
  }
  if (fields.description) {
    parsed.description = fields.description;
  }
  if (fields.version) {
    parsed.version = fields.version;
  }
  if (fields.updated) {
    parsed.updated = fields.updated;
  }
  if (fields.category) {
    parsed.category = fields.category;
  }
  return parsed;
}

function frontmatterBlock(text) {
  if (!text.startsWith("---")) {
    return "";
  }
  const endIndex = text.indexOf("\n---", 3);
  if (endIndex === -1) {
    return "";
  }
  return text.slice(3, endIndex);
}

function parseFields(block) {
  const fields = {};
  let pendingKey = null;
  const pendingLines = [];

  const flush = () => {
    if (pendingKey === null) {
      return;
    }
    fields[pendingKey] = pendingLines.map((line) => line.trim()).filter(Boolean).join(" ");
    pendingKey = null;
    pendingLines.length = 0;
  };

  for (const rawLine of block.split("\n")) {
    if (pendingKey !== null && (rawLine.startsWith(" ") || rawLine.startsWith("\t"))) {
      pendingLines.push(rawLine);
      continue;
    }
    flush();
    const stripped = rawLine.trim();
    if (!stripped || stripped.startsWith("#") || !stripped.includes(":")) {
      continue;
    }
    const colon = stripped.indexOf(":");
    const key = stripped.slice(0, colon).trim();
    const value = stripped.slice(colon + 1).trim();
    if (value === ">" || value === ">-" || value === "|" || value === "|-") {
      pendingKey = key;
      continue;
    }
    fields[key] = unquote(value);
  }
  flush();
  return fields;
}

function parseCsv(rawValue) {
  if (!rawValue?.trim()) {
    return [];
  }
  return rawValue
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function unquote(value) {
  if (value.length >= 2 && value[0] === value.at(-1) && (value[0] === '"' || value[0] === "'")) {
    return value.slice(1, -1);
  }
  return value;
}

function posixPath(value) {
  return value.split(path.sep).join("/");
}

function comparePosix(left, right) {
  if (left === right) {
    return 0;
  }
  return left < right ? -1 : 1;
}
