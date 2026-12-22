import { readFileSync } from "node:fs";
import type { CatalogSkill, CrucibleCatalog, SkillOrigin } from "./types.ts";

export const DEFAULT_CATALOG_URL =
  "https://raw.githubusercontent.com/Kiyameh/crucible/main/packages/client/catalog/crucible-catalog.json";

export async function loadCatalog(
  source: string,
  fetchImpl: typeof fetch = fetch,
): Promise<CrucibleCatalog> {
  if (source.startsWith("http://") || source.startsWith("https://")) {
    const response = await fetchImpl(source);
    if (!response.ok) {
      throw new Error(`Failed to fetch catalog: ${response.status} ${response.statusText}`);
    }
    const body: unknown = await response.json();
    return parseCatalog(body);
  }
  const parsed: unknown = JSON.parse(readFileSync(source, "utf8"));
  return parseCatalog(parsed);
}

export function parseCatalog(value: unknown): CrucibleCatalog {
  if (!isRecord(value)) {
    throw new Error("Invalid catalog: expected an object");
  }
  if (typeof value.version !== "string") {
    throw new Error("Invalid catalog: missing version");
  }
  if (!Array.isArray(value.skills)) {
    throw new Error("Invalid catalog: missing skills");
  }

  const catalog = {
    version: value.version,
    alwaysOnCategories: parseAlwaysOnCategories(value.alwaysOnCategories),
    skills: value.skills.map((skill, index) => parseCatalogSkill(skill, index)),
  } satisfies CrucibleCatalog;
  return catalog;
}

function parseAlwaysOnCategories(value: unknown): readonly string[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error("Invalid catalog: alwaysOnCategories must be an array of strings");
  }
  return value;
}

function parseCatalogSkill(value: unknown, index: number): CatalogSkill {
  if (!isRecord(value)) {
    throw new Error(`Invalid catalog: skill[${index}] is not an object`);
  }
  if (typeof value.name !== "string") {
    throw new Error(`Invalid catalog: skill[${index}] missing name`);
  }
  if (typeof value.description !== "string") {
    throw new Error(`Invalid catalog: skill[${index}] missing description`);
  }
  if (typeof value.phase !== "string") {
    throw new Error(`Invalid catalog: skill[${index}] missing phase`);
  }
  if (value.technology !== null && typeof value.technology !== "string") {
    throw new Error(`Invalid catalog: skill[${index}] missing technology`);
  }

  const skill = {
    name: value.name,
    description: value.description,
    phase: value.phase,
    technology: value.technology,
    dependencies: parseDependencies(value.dependencies, index),
    origin: parseOrigin(value.origin, index),
  } satisfies CatalogSkill;
  return skill;
}

function parseDependencies(value: unknown, skillIndex: number): readonly string[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`Invalid catalog: skill[${skillIndex}] dependencies must be an array of strings`);
  }
  return value;
}

function parseOrigin(value: unknown, skillIndex: number): SkillOrigin {
  if (!isRecord(value) || typeof value.kind !== "string") {
    throw new Error(`Invalid catalog: skill[${skillIndex}] missing origin.kind`);
  }
  if (value.kind === "own" || value.kind === "inspired_by") {
    if (typeof value.path !== "string") {
      throw new Error(`Invalid catalog: skill[${skillIndex}] missing origin.path`);
    }
    return { kind: value.kind, path: value.path };
  }
  if (value.kind === "third_party") {
    if (typeof value.remote !== "string") {
      throw new Error(`Invalid catalog: skill[${skillIndex}] missing origin.remote`);
    }
    if (typeof value.pin !== "string") {
      throw new Error(`Invalid catalog: skill[${skillIndex}] missing origin.pin`);
    }
    if (typeof value.dest !== "string") {
      throw new Error(`Invalid catalog: skill[${skillIndex}] missing origin.dest`);
    }
    if (typeof value.remotePath !== "string") {
      throw new Error(`Invalid catalog: skill[${skillIndex}] missing origin.remotePath`);
    }
    return {
      kind: "third_party",
      remote: value.remote,
      pin: value.pin,
      dest: value.dest,
      remotePath: value.remotePath,
    };
  }
  throw new Error(`Invalid catalog: unknown origin kind "${value.kind}"`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
