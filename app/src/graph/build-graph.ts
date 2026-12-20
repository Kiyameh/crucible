import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { parseFrontmatter } from "../catalog/generate-catalog.ts";
import type { CatalogSkill, CrucibleCatalog } from "../catalog/types.ts";
import { hasLockfile, readLockfile } from "./read-lockfile.ts";
import type { CrucibleLockfile, GraphEdge, GraphNode, HarnessGraph } from "./types.ts";

const SKILL_FILENAME = "SKILL.md";
const SKILLS_PREFIX = ".cursor/skills/";

export interface BuildGraphInput {
  projectRoot: string;
  catalog: CrucibleCatalog;
}

export function buildHarnessGraph(input: BuildGraphInput): HarnessGraph {
  const lockfile = hasLockfile(input.projectRoot)
    ? readLockfile(input.projectRoot)
    : emptyLockfile();
  const catalogByName = new Map(input.catalog.skills.map((skill) => [skill.name, skill]));
  const alwaysOn = new Set(input.catalog.alwaysOnCategories);
  const nodes: GraphNode[] = [];

  for (const record of lockfile.installed) {
    const destAbs = path.join(input.projectRoot, record.dest);
    const skillFile = path.join(destAbs, SKILL_FILENAME);
    const exists = destinationExists(destAbs, skillFile);
    const catalogSkill = catalogByName.get(record.name);
    const parsed = exists ? parseFrontmatter(readFileSync(skillFile, "utf8")) : { dependencies: [] };
    const inferred = inferFromDest(record.dest);
    const phase = catalogSkill?.phase ?? inferred.phase;
    const technology = catalogSkill?.technology ?? inferred.technology;
    nodes.push({
      name: record.name,
      description: parsed.description ?? catalogSkill?.description ?? "",
      phase,
      technology,
      origin: record.origin,
      pin: record.pin,
      dest: record.dest,
      status: exists ? "in_project" : "broken",
      alwaysOn: alwaysOn.has(phase),
      dependencies: [...parsed.dependencies],
      gaps: [],
    });
  }

  const inProject = new Set(nodes.filter((node) => node.status === "in_project").map((node) => node.name));
  const edges: GraphEdge[] = [];

  for (const node of nodes) {
    const gaps: string[] = [];
    for (const dependency of node.dependencies) {
      const gap = !inProject.has(dependency);
      if (gap) {
        gaps.push(dependency);
      }
      edges.push({ from: node.name, to: dependency, gap });
    }
    node.gaps = gaps;
  }

  return {
    nodes,
    edges,
    offer: input.catalog.skills,
    failed: lockfile.failed,
  };
}

function destinationExists(destAbs: string, skillFile: string): boolean {
  try {
    return statSync(destAbs).isDirectory() && existsSync(skillFile);
  } catch {
    return false;
  }
}

function inferFromDest(dest: string): { phase: string; technology: string | null } {
  const posix = dest.replaceAll("\\", "/");
  const relative = posix.startsWith(SKILLS_PREFIX) ? posix.slice(SKILLS_PREFIX.length) : posix;
  const parts = relative.split("/").filter(Boolean);
  const phase = parts[0] ?? "unknown";
  const technology = phase === "stack" && parts[1] ? parts[1] : null;
  return { phase, technology };
}

function emptyLockfile(): CrucibleLockfile {
  return { catalogVersion: "1", installed: [], failed: [] };
}

export type { CatalogSkill };
