import { existsSync } from "node:fs";
import path from "node:path";
import type { CrucibleCatalog } from "../catalog/types.ts";
import { DEFAULT_HARNESS_PATH } from "../cli/fetch-harness.ts";
import { isIndexRuleName } from "../install/agent-target.ts";
import { contentHashForPath, posixPath } from "../install/content-hash.ts";
import { readInventory } from "../install/inventory.ts";
import { resolveInsideRoot } from "../install/paths.ts";
import type { InstalledItem } from "../install/types.ts";
import {
  AGENTS_RULES_POSIX,
  AGENTS_SKILLS_POSIX,
  CLAUDE_RULES_POSIX,
  CLAUDE_SKILLS_POSIX,
  CURSOR_RULES,
  CURSOR_SKILLS,
} from "../template-layout.ts";

const SKILLS_PREFIX = `${posixPath(CURSOR_SKILLS)}/`;
const RULES_PREFIX = `${posixPath(CURSOR_RULES)}/`;
const AGENTS_PREFIX = `${posixPath(DEFAULT_HARNESS_PATH)}/agents`;
const AGENTS_SENTINEL = path.resolve("/crucible-agents");

export interface ProposeItem {
  kind: "skill" | "rule";
  name: string;
  origin: "own" | "inspired_by";
  dest: string;
  harnessPath: string;
  modified: boolean;
  addition: boolean;
}

export interface ListProposeItemsOptions {
  upstreamRoot?: string;
  catalog?: CrucibleCatalog;
}

export function mapDestToHarnessPath(dest: string, catalog?: CrucibleCatalog, name?: string): string {
  const posix = posixPath(dest);
  if (posix.startsWith("docs/") || posix === "CLAUDE.md" || posix === "AGENTS.md" || isIndexRuleName(posix)) {
    throw new Error(`Docs cannot be proposed: ${dest}`);
  }
  let relativeUnderAgents: string;
  if (posix.startsWith(SKILLS_PREFIX)) {
    relativeUnderAgents = posixPath(path.join("skills", posix.slice(SKILLS_PREFIX.length)));
  } else if (posix.startsWith(`${AGENTS_SKILLS_POSIX}/`)) {
    relativeUnderAgents = posixPath(path.join("skills", posix.slice(`${AGENTS_SKILLS_POSIX}/`.length)));
  } else if (posix.startsWith(`${CLAUDE_SKILLS_POSIX}/`)) {
    const skillName = name ?? path.posix.basename(posix);
    const skill = catalog?.skills.find((entry) => entry.name === skillName);
    if (!skill || skill.origin.kind === "third_party") {
      throw new Error(`Cannot map dest: ${dest}`);
    }
    relativeUnderAgents = posixPath(path.join("skills", skill.origin.path));
  } else if (
    posix.startsWith(RULES_PREFIX) ||
    posix.startsWith(`${CLAUDE_RULES_POSIX}/`) ||
    posix.startsWith(`${AGENTS_RULES_POSIX}/`)
  ) {
    const basename = path.posix.basename(posix).replace(/\.(mdc|md)$/, "");
    relativeUnderAgents = posixPath(path.join("rules", `${basename}.mdc`));
  } else {
    throw new Error(`Cannot map dest: ${dest}`);
  }
  resolveInsideRoot(AGENTS_SENTINEL, relativeUnderAgents);
  return posixPath(path.join(AGENTS_PREFIX, relativeUnderAgents));
}

export function mapInstalledItem(
  item: InstalledItem,
  cwd?: string,
  options?: ListProposeItemsOptions,
): ProposeItem {
  if (item.origin === "third_party") {
    throw new Error(`Third-party dests cannot be proposed: ${item.dest}`);
  }
  if (item.kind === "doc" || isIndexRuleName(item.name) || item.dest === "CLAUDE.md" || item.dest === "AGENTS.md") {
    throw new Error(`Docs cannot be proposed: ${item.dest}`);
  }
  if (item.origin !== "own" && item.origin !== "inspired_by") {
    throw new Error(`Cannot propose origin ${item.origin}: ${item.dest}`);
  }
  const harnessPath = mapDestToHarnessPath(item.dest, options?.catalog, item.name);
  const destAbs = cwd === undefined ? undefined : path.join(cwd, item.dest);
  const modified =
    cwd !== undefined && destAbs !== undefined && existsSync(destAbs)
      ? contentHashForPath(destAbs) !== item.contentHash
      : false;
  const addition = options?.upstreamRoot ? !upstreamHas(options.upstreamRoot, harnessPath) : false;
  return {
    kind: item.kind,
    name: item.name,
    origin: item.origin,
    dest: item.dest,
    harnessPath,
    modified,
    addition,
  };
}

export function listProposeItems(cwd: string, options?: ListProposeItemsOptions): ProposeItem[] {
  const inventory = readInventory(cwd);
  const items: ProposeItem[] = [];
  for (const item of inventory.managed) {
    if (item.kind !== "skill" && item.kind !== "rule") {
      continue;
    }
    if (item.origin !== "own" && item.origin !== "inspired_by") {
      continue;
    }
    if (isIndexRuleName(item.name) || item.dest === "CLAUDE.md" || item.dest === "AGENTS.md") {
      continue;
    }
    if (!existsSync(path.join(cwd, item.dest))) {
      continue;
    }
    items.push(mapInstalledItem(item, cwd, options));
  }
  return items;
}

function upstreamHas(upstreamRoot: string, harnessPath: string): boolean {
  if (existsSync(path.join(upstreamRoot, harnessPath))) {
    return true;
  }
  const harnessRelative = harnessPath.startsWith(`${posixPath(DEFAULT_HARNESS_PATH)}/`)
    ? harnessPath.slice(posixPath(DEFAULT_HARNESS_PATH).length + 1)
    : harnessPath;
  return existsSync(path.join(upstreamRoot, harnessRelative));
}
