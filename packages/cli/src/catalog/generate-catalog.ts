import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { skillsTreeRelative } from "../install/agent-target.ts";
import { resolveSkillNames } from "./resolve-skills.ts";
import type {
  CatalogSkill,
  CrucibleCatalog,
  GenerateCatalogInput,
  OriginKind,
  ThirdPartyStub,
} from "./types.ts";

export const ALWAYS_ON_CATEGORIES = ["config", "tools", "documentation", "core"] as const;
export const STACK_CATEGORY = "stack";
const DEFAULT_CATALOG_VERSION = "1";
const SKILL_FILENAME = "SKILL.md";

export function generateCatalog(input: GenerateCatalogInput): CrucibleCatalog {
  const inspiredMatchers = input.inspiredPaths.map(normalizePath);
  const thirdPartyDests = new Set(input.thirdPartyStubs.map((stub) => normalizePath(stub.dest)));
  const scanned = scanInRepoSkills(input.skillsRoot);
  const skills: CatalogSkill[] = [];

  for (const scannedSkill of scanned) {
    if (isCoveredByThirdPartyStub(scannedSkill.relativeDir, thirdPartyDests)) {
      continue;
    }
    const origin: OriginKind = isInspired(scannedSkill.relativeDir, inspiredMatchers)
      ? "inspired_by"
      : "own";
    skills.push({
      name: scannedSkill.name,
      description: scannedSkill.description,
      phase: scannedSkill.phase,
      technology: scannedSkill.technology,
      dependencies: scannedSkill.dependencies,
      origin: {
        kind: origin,
        path: scannedSkill.relativeDir,
      },
    });
  }

  for (const stub of input.thirdPartyStubs) {
    skills.push(skillFromStub(stub));
  }

  resolveSkillNames(
    skills,
    skills.map((skill) => skill.name),
  );
  skills.sort(compareSkills);

  return {
    version: input.version ?? DEFAULT_CATALOG_VERSION,
    alwaysOnCategories: ALWAYS_ON_CATEGORIES,
    skills,
  };
}

function skillFromStub(stub: ThirdPartyStub): CatalogSkill {
  return {
    name: stub.name,
    description: stub.description,
    phase: stub.phase,
    technology: stub.technology,
    dependencies: [],
    origin: {
      kind: "third_party",
      remote: stub.remote,
      pin: stub.pin,
      dest: skillsTreeRelative(stub.dest),
      remotePath: stub.remotePath,
    },
  };
}

function isInspired(relativeDir: string, inspiredMatchers: readonly string[]): boolean {
  const normalized = normalizePath(relativeDir);
  return inspiredMatchers.some((matcher) => {
    return normalized === matcher || normalized.endsWith(`/${matcher}`);
  });
}

function isCoveredByThirdPartyStub(relativeDir: string, dests: Set<string>): boolean {
  const relatives = new Set([...dests].map((dest) => skillsTreeRelative(dest)));
  return relatives.has(normalizePath(relativeDir));
}

interface ScannedSkill {
  name: string;
  description: string;
  phase: string;
  technology: string | null;
  dependencies: readonly string[];
  relativeDir: string;
}

function scanInRepoSkills(skillsRoot: string): ScannedSkill[] {
  const files = listSkillFiles(skillsRoot);
  const skills: ScannedSkill[] = [];
  const names = new Set<string>();

  for (const file of files) {
    const relativeDir = normalizePath(path.relative(skillsRoot, path.dirname(file)));
    if (!relativeDir || relativeDir === ".") {
      continue;
    }
    const parts = relativeDir.split("/");
    const phase = parts[0] ?? "unknown";
    const technology = phase === STACK_CATEGORY && parts[1] ? parts[1] : null;
    const frontmatter = parseFrontmatter(readFileSync(file, "utf8"));
    const name = frontmatter.name ?? path.basename(path.dirname(file));
    if (!frontmatter.category) {
      throw new Error(`Skill ${relativeDir} is missing category`);
    }
    if (frontmatter.category !== phase) {
      throw new Error(
        `Skill ${relativeDir} category '${frontmatter.category}' does not match path segment '${phase}'`,
      );
    }
    if (names.has(name)) {
      throw new Error(`Duplicate skill name: ${name}`);
    }
    names.add(name);
    skills.push({
      name,
      description: frontmatter.description ?? "",
      phase,
      technology,
      dependencies: frontmatter.dependencies,
      relativeDir,
    });
  }

  return skills;
}

function listSkillFiles(skillsRoot: string): string[] {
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
      if (entry.isFile() && entry.name === SKILL_FILENAME) {
        files.push(fullPath);
      }
    }
  }

  walk(skillsRoot);
  return files.sort((left, right) => left.localeCompare(right));
}

function parseFrontmatter(text: string): {
  name?: string;
  description?: string;
  category?: string;
  dependencies: string[];
} {
  if (!text.startsWith("---")) {
    return { dependencies: [] };
  }
  const endIndex = text.indexOf("\n---", 3);
  if (endIndex === -1) {
    return { dependencies: [] };
  }

  const topLevel: Record<string, string> = {};
  const metadata: Record<string, string> = {};
  let pendingKey: string | null = null;
  let pendingTarget: Record<string, string> = topLevel;
  const pendingLines: string[] = [];
  let inMetadata = false;

  const flush = (): void => {
    if (pendingKey === null) {
      return;
    }
    pendingTarget[pendingKey] = pendingLines.map((line) => line.trim()).filter(Boolean).join(" ");
    pendingKey = null;
    pendingLines.length = 0;
  };

  for (const rawLine of text.slice(3, endIndex).split("\n")) {
    if (pendingKey !== null && (rawLine.startsWith(" ") || rawLine.startsWith("\t"))) {
      pendingLines.push(rawLine);
      continue;
    }
    flush();
    const stripped = rawLine.trim();
    if (!stripped || stripped.startsWith("#") || !stripped.includes(":")) {
      continue;
    }
    const indented = rawLine.startsWith(" ") || rawLine.startsWith("\t");
    const colon = stripped.indexOf(":");
    const key = stripped.slice(0, colon).trim();
    const value = stripped.slice(colon + 1).trim();
    if (!indented) {
      inMetadata = key === "metadata";
      pendingTarget = inMetadata ? metadata : topLevel;
      if (key === "metadata") {
        continue;
      }
    } else if (!inMetadata) {
      continue;
    } else {
      pendingTarget = metadata;
    }
    if (value === ">" || value === ">-" || value === "|" || value === "|-") {
      pendingKey = key;
      continue;
    }
    pendingTarget[key] = unquote(value);
  }
  flush();

  const parsed: { name?: string; description?: string; category?: string; dependencies: string[] } = {
    dependencies: parseDependencies(metadata.dependencies),
  };
  if (topLevel.name) {
    parsed.name = topLevel.name;
  }
  if (topLevel.description) {
    parsed.description = topLevel.description;
  }
  if (metadata.category) {
    parsed.category = metadata.category;
  }
  return parsed;
}

function parseDependencies(rawValue: string | undefined): string[] {
  if (!rawValue?.trim()) {
    return [];
  }
  return rawValue.split(",").map((part) => part.trim()).filter(Boolean);
}

function unquote(value: string): string {
  if (value.length >= 2 && value[0] === value.at(-1) && (value[0] === '"' || value[0] === "'")) {
    return value.slice(1, -1);
  }
  return value;
}

function normalizePath(value: string): string {
  return value.replaceAll("\\", "/").replace(/^\.\/+/, "").replace(/\/+$/, "");
}

function compareSkills(left: CatalogSkill, right: CatalogSkill): number {
  const phase = left.phase.localeCompare(right.phase);
  if (phase !== 0) {
    return phase;
  }
  const tech = (left.technology ?? "").localeCompare(right.technology ?? "");
  if (tech !== 0) {
    return tech;
  }
  return left.name.localeCompare(right.name);
}
