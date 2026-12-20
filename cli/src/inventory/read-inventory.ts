import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type {
  HarnessInventory,
  InventoryAdrRef,
  InventoryDocRef,
  InventoryDocs,
  InventoryFailedFetch,
  InventoryRule,
  InventorySkill,
  InventorySpecRef,
} from "./types.ts";

const SKILLS_ROOT = path.join(".cursor", "skills");
const SKILL_FILENAME = "SKILL.md";
const STACK_PHASE = "stack";
const UNKNOWN_PHASE = "unknown";
const LOCKFILE_NAME = "crucible-lock.json";
const RULES_ROOT = path.join(".cursor", "rules");
const DOCS_ROOT = "docs";
const GLOSSARY_FILE = path.join(DOCS_ROOT, "GLOSSARY.md");
const SPECS_ROOT = path.join(DOCS_ROOT, "specs");
const CONTEXT_ROOT = path.join(DOCS_ROOT, "context");
const ADR_ROOT = path.join(DOCS_ROOT, "adr");

export async function readInventory(projectRoot: string): Promise<HarnessInventory> {
  const lockfile = readLockfile(projectRoot);
  return {
    skills: joinLockfile(readSkills(projectRoot), lockfile),
    rules: readRules(projectRoot),
    docs: readDocs(projectRoot),
    failed: lockfile?.failed ?? [],
  };
}

function readRules(projectRoot: string): InventoryRule[] {
  const rulesRoot = path.join(projectRoot, RULES_ROOT);
  if (!existsSync(rulesRoot) || !statSync(rulesRoot).isDirectory()) {
    return [];
  }
  const rules: InventoryRule[] = [];
  for (const entry of readdirSync(rulesRoot, { withFileTypes: true })) {
    if (!entry.isFile()) {
      continue;
    }
    if (!entry.name.endsWith(".mdc") && !entry.name.endsWith(".md")) {
      continue;
    }
    const body = readFileSync(path.join(rulesRoot, entry.name), "utf8");
    const fields = parseFields(frontmatterBlock(body));
    const alwaysApply = parseBoolean(fields.alwaysApply) === true;
    const globs = parseCsv(fields.globs);
    let scope: InventoryRule["scope"] = "unscoped";
    if (alwaysApply) {
      scope = "always";
    } else if (globs.length > 0) {
      scope = "glob";
    }
    rules.push({
      filename: entry.name,
      alwaysApply,
      globs,
      headings: extractHeadings(markdownAfterFrontmatter(body)),
      body,
      scope,
    });
  }
  rules.sort((left, right) => left.filename.localeCompare(right.filename));
  return rules;
}

function parseBoolean(value: string | undefined): boolean | undefined {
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

function extractHeadings(text: string): string[] {
  const headings: string[] = [];
  for (const line of text.split("\n")) {
    const match = /^(#{1,6})\s+(.+)$/.exec(line.trimEnd());
    if (match?.[2]) {
      headings.push(match[2].trim());
    }
  }
  return headings;
}

function readDocs(projectRoot: string): InventoryDocs {
  return {
    glossary: readGlossary(projectRoot),
    specs: readSpecs(projectRoot),
    context: readContext(projectRoot),
    adr: readAdr(projectRoot),
  };
}

function readGlossary(projectRoot: string): InventoryDocRef | null {
  const relativePath = posixPath(GLOSSARY_FILE);
  if (!existsSync(path.join(projectRoot, GLOSSARY_FILE))) {
    return null;
  }
  return withUpdated(
    projectRoot,
    { path: relativePath },
    frontmatterUpdated(readFileSync(path.join(projectRoot, GLOSSARY_FILE), "utf8")),
  );
}

function readSpecs(projectRoot: string): InventorySpecRef[] {
  const specsRoot = path.join(projectRoot, SPECS_ROOT);
  if (!existsSync(specsRoot) || !statSync(specsRoot).isDirectory()) {
    return [];
  }
  const specs: InventorySpecRef[] = [];
  for (const entry of readdirSync(specsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }
    const specRelative = posixPath(path.join(SPECS_ROOT, entry.name, "spec.md"));
    const specPath = path.join(projectRoot, specRelative);
    if (!existsSync(specPath) || !statSync(specPath).isFile()) {
      continue;
    }
    const spec: InventorySpecRef = { slug: entry.name, path: specRelative };
    const status = readStatusLine(readFileSync(specPath, "utf8"));
    if (status) {
      spec.status = status;
    }
    specs.push(
      withUpdated(projectRoot, spec, frontmatterUpdated(readFileSync(specPath, "utf8"))),
    );
  }
  specs.sort((left, right) => left.slug.localeCompare(right.slug));
  return specs;
}

function readContext(projectRoot: string): InventoryDocRef[] {
  const contextRoot = path.join(projectRoot, CONTEXT_ROOT);
  if (!existsSync(contextRoot) || !statSync(contextRoot).isDirectory()) {
    return [];
  }
  return listFiles(contextRoot)
    .map((file) => {
      const relativePath = posixPath(path.relative(projectRoot, file));
      return withUpdated(
        projectRoot,
        { path: relativePath },
        frontmatterUpdated(readFileSync(file, "utf8")),
      );
    })
    .sort((left, right) => left.path.localeCompare(right.path));
}

function readAdr(projectRoot: string): InventoryAdrRef[] {
  const adrRoot = path.join(projectRoot, ADR_ROOT);
  if (!existsSync(adrRoot) || !statSync(adrRoot).isDirectory()) {
    return [];
  }
  const adr: InventoryAdrRef[] = [];
  for (const entry of readdirSync(adrRoot, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".md")) {
      continue;
    }
    const relativePath = posixPath(path.join(ADR_ROOT, entry.name));
    const body = readFileSync(path.join(projectRoot, relativePath), "utf8");
    const ref: InventoryAdrRef = { path: relativePath };
    const title = extractHeadings(markdownAfterFrontmatter(body))[0];
    if (title) {
      ref.title = title;
    }
    adr.push(withUpdated(projectRoot, ref, frontmatterUpdated(body)));
  }
  adr.sort((left, right) => left.path.localeCompare(right.path));
  return adr;
}

function readStatusLine(text: string): string | undefined {
  for (const line of text.split("\n")) {
    const match = /^Status:\s*(.+)\s*$/.exec(line);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return undefined;
}

function withUpdated<T extends { path: string; updated?: string }>(
  projectRoot: string,
  ref: T,
  fallback?: string,
  gitRelativePath = ref.path,
): T {
  const updated = gitUpdated(projectRoot, gitRelativePath) ?? fallback;
  if (!updated) {
    return ref;
  }
  return { ...ref, updated };
}

function frontmatterUpdated(text: string): string | undefined {
  return parseFields(frontmatterBlock(text)).updated;
}

function markdownAfterFrontmatter(text: string): string {
  if (!text.startsWith("---")) {
    return text;
  }
  const endIndex = text.indexOf("\n---", 3);
  if (endIndex === -1) {
    return text;
  }
  return text.slice(endIndex + "\n---".length).replace(/^\n/, "");
}

function gitUpdated(projectRoot: string, relativePath: string): string | undefined {
  const git = spawnSync("git", ["-C", projectRoot, "log", "-1", "--format=%cI", "--", relativePath], {
    encoding: "utf8",
  });
  if (git.status !== 0) {
    return undefined;
  }
  const value = git.stdout.trim();
  return value || undefined;
}

function listFiles(root: string): string[] {
  const files: string[] = [];
  function walk(dir: string): void {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (entry.isFile()) {
        files.push(fullPath);
      }
    }
  }
  walk(root);
  return files;
}

function readLockfile(projectRoot: string): ParsedLockfile | undefined {
  const lockfilePath = path.join(projectRoot, LOCKFILE_NAME);
  if (!existsSync(lockfilePath) || !statSync(lockfilePath).isFile()) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(lockfilePath, "utf8"));
  } catch {
    throw new Error(`Invalid harness lockfile: ${lockfilePath}`);
  }
  if (!isLockfileShape(parsed)) {
    throw new Error(`Invalid harness lockfile: ${lockfilePath}`);
  }
  return parsed;
}

function isLockfileShape(value: unknown): value is ParsedLockfile {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const record = value as { installed?: unknown; failed?: unknown };
  return Array.isArray(record.installed) && Array.isArray(record.failed);
}

function joinLockfile(skills: InventorySkill[], lockfile: ParsedLockfile | undefined): InventorySkill[] {
  if (!lockfile) {
    return skills;
  }
  const installedByName = new Map<string, unknown>();
  for (const entry of lockfile.installed) {
    if (entry && typeof entry === "object" && "name" in entry && typeof entry.name === "string") {
      installedByName.set(entry.name, entry);
    }
  }
  return skills.map((skill) => {
    const raw = installedByName.get(skill.name);
    if (!raw || typeof raw !== "object") {
      return skill;
    }
    const entry = raw as { origin?: unknown; pin?: unknown; dest?: unknown };
    const next: InventorySkill = { ...skill };
    if (isOriginKind(entry.origin)) {
      next.origin = entry.origin;
    }
    if (entry.pin === null || typeof entry.pin === "string") {
      next.pin = entry.pin;
    }
    if (typeof entry.dest === "string") {
      next.dest = entry.dest;
    }
    return next;
  });
}

function isOriginKind(value: unknown): value is "own" | "inspired_by" | "third_party" {
  return value === "own" || value === "inspired_by" || value === "third_party";
}

interface ParsedLockfile {
  installed: unknown[];
  failed: InventoryFailedFetch[];
}

function readSkills(projectRoot: string): InventorySkill[] {
  const skillsRoot = path.join(projectRoot, SKILLS_ROOT);
  if (!existsSync(skillsRoot) || !statSync(skillsRoot).isDirectory()) {
    return [];
  }
  const skills: InventorySkill[] = [];
  for (const file of listFilesNamed(skillsRoot, SKILL_FILENAME)) {
    const relativeDir = posixPath(path.relative(skillsRoot, path.dirname(file)));
    if (!relativeDir || relativeDir === ".") {
      continue;
    }
    const parts = relativeDir.split("/");
    const phase = parts[0] ?? UNKNOWN_PHASE;
    const technology = phase === STACK_PHASE && parts[1] ? parts[1] : null;
    const frontmatter = parseFrontmatter(readFileSync(file, "utf8"));
    const skill: InventorySkill = {
      name: frontmatter.name ?? path.basename(path.dirname(file)),
      description: frontmatter.description ?? "",
      phase,
      technology,
      dependencies: frontmatter.dependencies,
      path: posixPath(path.join(SKILLS_ROOT, relativeDir)),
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
  skills.sort((left, right) => left.path.localeCompare(right.path));
  return skills;
}

function listFilesNamed(root: string, filename: string): string[] {
  const files: string[] = [];
  function walk(dir: string): void {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (entry.isFile() && entry.name === filename) {
        files.push(fullPath);
      }
    }
  }
  walk(root);
  return files.sort((left, right) => left.localeCompare(right));
}

function parseFrontmatter(text: string): {
  name?: string;
  description?: string;
  version?: string;
  updated?: string;
  dependencies: string[];
} {
  const block = frontmatterBlock(text);
  const fields = parseFields(block);
  const parsed: {
    name?: string;
    description?: string;
    version?: string;
    updated?: string;
    dependencies: string[];
  } = {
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
  return parsed;
}

function frontmatterBlock(text: string): string {
  if (!text.startsWith("---")) {
    return "";
  }
  const endIndex = text.indexOf("\n---", 3);
  if (endIndex === -1) {
    return "";
  }
  return text.slice(3, endIndex);
}

function parseFields(block: string): Record<string, string> {
  const fields: Record<string, string> = {};
  let pendingKey: string | null = null;
  const pendingLines: string[] = [];

  const flush = (): void => {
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

function parseCsv(rawValue: string | undefined): string[] {
  if (!rawValue?.trim()) {
    return [];
  }
  return rawValue
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function unquote(value: string): string {
  if (value.length >= 2 && value[0] === value.at(-1) && (value[0] === '"' || value[0] === "'")) {
    return value.slice(1, -1);
  }
  return value;
}

function posixPath(value: string): string {
  return value.split(path.sep).join("/");
}
