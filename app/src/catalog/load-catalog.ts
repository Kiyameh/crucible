import { readFileSync } from "node:fs";
import type { CatalogSkill, CrucibleCatalog, SkillOrigin } from "./types.ts";

export function loadCatalogFile(source: string): CrucibleCatalog {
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

  return {
    version: value.version,
    alwaysOnCategories: parseAlwaysOnCategories(value.alwaysOnCategories),
    skills: value.skills.map((skill, index) => parseCatalogSkill(skill, index)),
  } satisfies CrucibleCatalog;
}

function parseAlwaysOnCategories(value: unknown): readonly string[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error("Invalid catalog: alwaysOnCategories must be strings");
  }
  return value;
}

function parseCatalogSkill(value: unknown, index: number): CatalogSkill {
  if (!isRecord(value)) {
    throw new Error(`Invalid catalog: skills[${index}] is not an object`);
  }
  if (typeof value.name !== "string") {
    throw new Error(`Invalid catalog: skills[${index}] missing name`);
  }
  if (typeof value.description !== "string") {
    throw new Error(`Invalid catalog: skills[${index}] missing description`);
  }
  if (typeof value.phase !== "string") {
    throw new Error(`Invalid catalog: skills[${index}] missing phase`);
  }
  if (value.technology !== null && typeof value.technology !== "string") {
    throw new Error(`Invalid catalog: skills[${index}] missing technology`);
  }
  if (!Array.isArray(value.dependencies) || value.dependencies.some((item) => typeof item !== "string")) {
    throw new Error(`Invalid catalog: skills[${index}] missing dependencies`);
  }

  return {
    name: value.name,
    description: value.description,
    phase: value.phase,
    technology: value.technology,
    dependencies: value.dependencies,
    origin: parseOrigin(value.origin, index),
  };
}

function parseOrigin(value: unknown, index: number): SkillOrigin {
  if (!isRecord(value) || typeof value.kind !== "string") {
    throw new Error(`Invalid catalog: skills[${index}] missing origin`);
  }
  if (value.kind === "own" || value.kind === "inspired_by") {
    if (typeof value.path !== "string") {
      throw new Error(`Invalid catalog: skills[${index}] origin missing path`);
    }
    return { kind: value.kind, path: value.path };
  }
  if (value.kind === "third_party") {
    if (
      typeof value.remote !== "string" ||
      typeof value.pin !== "string" ||
      typeof value.dest !== "string" ||
      typeof value.remotePath !== "string"
    ) {
      throw new Error(`Invalid catalog: skills[${index}] third_party origin is incomplete`);
    }
    return {
      kind: "third_party",
      remote: value.remote,
      pin: value.pin,
      dest: value.dest,
      remotePath: value.remotePath,
    };
  }
  throw new Error(`Invalid catalog: skills[${index}] unknown origin`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
