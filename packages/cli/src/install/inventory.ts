import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { posixPath } from "./content-hash.ts";
import { readLockfile } from "./lockfile.ts";
import {
  CURSOR_RULES,
  CURSOR_SKILLS,
  PROJECT_DOCS,
} from "../template-layout.ts";
import type { CrucibleLockfile, InstalledItem, ItemKind, OrphanItem } from "./types.ts";

const CONTEXT_ROOT = path.join(PROJECT_DOCS, "context");
const SKILL_FILENAME = "SKILL.md";

export interface Inventory {
  lockfile: CrucibleLockfile | null;
  managed: InstalledItem[];
  orphans: OrphanItem[];
  legacy: boolean;
}

export function readInventory(cwd: string): Inventory {
  const lockfile = readLockfile(cwd);
  const onDisk = listHarnessItems(cwd);
  if (lockfile === null) {
    return {
      lockfile: null,
      managed: [],
      orphans: onDisk,
      legacy: false,
    };
  }
  const managedDests = new Set(lockfile.installed.map((item) => item.dest));
  const orphans = onDisk.filter((item) => !managedDests.has(item.dest));
  const legacy = lockfile.installed.some((item) => item.kind === "skill") && !rawHasKind(cwd);
  return {
    lockfile,
    managed: lockfile.installed,
    orphans,
    legacy,
  };
}

function rawHasKind(cwd: string): boolean {
  try {
    const parsed = JSON.parse(readFileSync(path.join(cwd, "crucible-lock.json"), "utf8")) as {
      installed?: Array<{ kind?: unknown }>;
    };
    return parsed.installed?.some((entry) => typeof entry.kind === "string") === true;
  } catch {
    return false;
  }
}

function listHarnessItems(cwd: string): OrphanItem[] {
  return [...listSkillItems(cwd), ...listRuleItems(cwd), ...listDocItems(cwd)];
}

function listSkillItems(cwd: string): OrphanItem[] {
  const skillsRoot = path.join(cwd, CURSOR_SKILLS);
  if (!existsSync(skillsRoot) || !statSync(skillsRoot).isDirectory()) {
    return [];
  }
  const items: OrphanItem[] = [];
  for (const file of listFilesNamed(skillsRoot, SKILL_FILENAME)) {
    const relativeDir = posixPath(path.relative(skillsRoot, path.dirname(file)));
    if (!relativeDir || relativeDir === ".") {
      continue;
    }
    const dest = posixPath(path.join(CURSOR_SKILLS, relativeDir));
    items.push({
      kind: "skill",
      name: skillNameFromFile(file, relativeDir),
      dest,
    });
  }
  return items;
}

function listRuleItems(cwd: string): OrphanItem[] {
  const rulesRoot = path.join(cwd, CURSOR_RULES);
  if (!existsSync(rulesRoot) || !statSync(rulesRoot).isDirectory()) {
    return [];
  }
  const items: OrphanItem[] = [];
  for (const entry of readdirSync(rulesRoot, { withFileTypes: true })) {
    if (!entry.isFile()) {
      continue;
    }
    if (!entry.name.endsWith(".mdc") && !entry.name.endsWith(".md")) {
      continue;
    }
    const dest = posixPath(path.join(CURSOR_RULES, entry.name));
    items.push({
      kind: "rule",
      name: entry.name.replace(/\.(mdc|md)$/, ""),
      dest,
    });
  }
  return items;
}

function listDocItems(cwd: string): OrphanItem[] {
  const contextRoot = path.join(cwd, CONTEXT_ROOT);
  if (!existsSync(contextRoot) || !statSync(contextRoot).isDirectory()) {
    return [];
  }
  const items: OrphanItem[] = [];
  walkFiles(contextRoot, (file) => {
    const relative = posixPath(path.relative(contextRoot, file));
    if (!relative.endsWith(".md")) {
      return;
    }
    const id = relative.replace(/\.md$/, "");
    items.push({
      kind: "doc",
      name: id,
      dest: posixPath(path.join(CONTEXT_ROOT, relative)),
    });
  });
  return items;
}

function skillNameFromFile(file: string, relativeDir: string): string {
  const text = readFileSync(file, "utf8");
  const match = /^name:\s*(.+)$/m.exec(text);
  if (match?.[1]) {
    return unquote(match[1].trim());
  }
  return path.basename(relativeDir);
}

function unquote(value: string): string {
  if (value.length >= 2 && value[0] === value.at(-1) && (value[0] === '"' || value[0] === "'")) {
    return value.slice(1, -1);
  }
  return value;
}

function listFilesNamed(root: string, filename: string): string[] {
  const files: string[] = [];
  walkFiles(root, (file) => {
    if (path.basename(file) === filename) {
      files.push(file);
    }
  });
  return files;
}

function walkFiles(root: string, visit: (file: string) => void): void {
  let entries;
  try {
    entries = readdirSync(root, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const fullPath = path.join(root, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, visit);
      continue;
    }
    if (entry.isFile()) {
      visit(fullPath);
    }
  }
}

export function kindOfDest(dest: string): ItemKind | undefined {
  const posix = posixPath(dest);
  if (posix.startsWith(".cursor/skills/")) {
    return "skill";
  }
  if (posix.startsWith(".cursor/rules/")) {
    return "rule";
  }
  if (posix.startsWith("docs/context/")) {
    return "doc";
  }
  return undefined;
}
