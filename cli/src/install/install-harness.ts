import { randomBytes } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { resolveSkillNames } from "../catalog/resolve-skills.ts";
import type { CatalogSkill } from "../catalog/types.ts";
import {
  CURSOR_RULES,
  CURSOR_SKILLS,
  PROJECT_DOCS,
  PROJECT_CRUCIBLE,
  TEMPLATE_CRUCIBLE,
  TEMPLATE_DOCS,
  TEMPLATE_RULES,
  TEMPLATE_SKILLS,
} from "../template-layout.ts";
import type {
  CrucibleLockfile,
  FailedThirdPartyRecord,
  InstallHarnessInput,
  InstallHarnessResult,
  InstalledSkillRecord,
} from "./types.ts";

const LOCKFILE_NAME = "crucible-lock.json";

export async function installHarness(input: InstallHarnessInput): Promise<InstallHarnessResult> {
  warnUnknownSelections(input);
  const selected = resolveSelectedSkills(input);
  const installed: InstalledSkillRecord[] = [];
  const failed: FailedThirdPartyRecord[] = [];

  for (const skill of selected) {
    if (skill.origin.kind === "third_party") {
      try {
        const tree = await input.fetcher.fetchSkill({
          name: skill.name,
          remote: skill.origin.remote,
          pin: skill.origin.pin,
          remotePath: skill.origin.remotePath,
        });
        const destDir = resolveInsideRoot(input.cwd, skill.origin.dest);
        writeFetchedTree(destDir, tree.files);
        installed.push({
          name: skill.name,
          origin: "third_party",
          pin: skill.origin.pin,
          dest: skill.origin.dest,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        input.warn?.(`Skipping third-party skill ${skill.name}: ${message}`);
        failed.push({
          name: skill.name,
          remote: skill.origin.remote,
          pin: skill.origin.pin,
          dest: skill.origin.dest,
          error: message,
        });
      }
      continue;
    }
    const destDir = path.join(CURSOR_SKILLS, skill.origin.path);
    copySkillDirectory(
      path.join(input.sourceRoot, TEMPLATE_SKILLS, skill.origin.path),
      resolveInsideRoot(input.cwd, destDir),
    );
    installed.push({
      name: skill.name,
      origin: skill.origin.kind,
      pin: null,
      dest: posixPath(destDir),
    });
  }

  copyMissingTree(path.join(input.sourceRoot, TEMPLATE_RULES), path.join(input.cwd, CURSOR_RULES));
  copyMissingTree(path.join(input.sourceRoot, TEMPLATE_DOCS), path.join(input.cwd, PROJECT_DOCS));

  let studioInstalled = false;
  if (input.installStudio === true) {
    const studioSource = path.join(input.sourceRoot, TEMPLATE_CRUCIBLE);
    if (!existsSync(studioSource) || !statSync(studioSource).isDirectory()) {
      throw new Error(`Studio source is not a directory: ${studioSource}`);
    }
    copySkillDirectory(studioSource, resolveInsideRoot(input.cwd, PROJECT_CRUCIBLE));
    studioInstalled = true;
  }

  const lockfile: CrucibleLockfile = {
    catalogVersion: input.catalog.version,
    installed,
    failed,
    ...(input.installerVersion !== undefined ? { installerVersion: input.installerVersion } : {}),
    ...(input.sourceRevision !== undefined ? { sourceRevision: input.sourceRevision } : {}),
  };
  writeFileSync(path.join(input.cwd, LOCKFILE_NAME), `${JSON.stringify(lockfile, null, 2)}\n`);
  return { lockfile, studioInstalled };
}

function warnUnknownSelections(input: InstallHarnessInput): void {
  const catalogNames = new Set(input.catalog.skills.map((skill) => skill.name));
  const catalogTechnologies = new Set(
    input.catalog.skills.flatMap((skill) => (skill.technology ? [skill.technology] : [])),
  );
  for (const name of input.skills) {
    if (!catalogNames.has(name)) {
      input.warn?.(`Unknown skill: ${name}`);
    }
  }
  for (const technology of input.technologies) {
    if (!catalogTechnologies.has(technology)) {
      input.warn?.(`Unknown technology: ${technology}`);
    }
  }
}

function resolveSelectedSkills(input: InstallHarnessInput): CatalogSkill[] {
  const alwaysOn = new Set(input.catalog.alwaysOnCategories);
  const selectedNames = new Set(input.skills);
  const selectedTechs = new Set(input.technologies);
  const byName = new Map(input.catalog.skills.map((skill) => [skill.name, skill]));
  const requested = input.catalog.skills
    .filter((skill) => {
      if (alwaysOn.has(skill.phase)) {
        return true;
      }
      if (selectedNames.has(skill.name)) {
        return true;
      }
      if (skill.technology && selectedTechs.has(skill.technology)) {
        return true;
      }
      return false;
    })
    .map((skill) => skill.name);
  return resolveSkillNames(input.catalog.skills, requested).map((name) => {
    const skill = byName.get(name);
    if (skill === undefined) {
      throw new Error(`Unknown skill: ${name}`);
    }
    return skill;
  });
}

function copySkillDirectory(fromDir: string, toDir: string): void {
  if (!existsSync(fromDir) || !statSync(fromDir).isDirectory()) {
    throw new Error(`Skill source is not a directory: ${fromDir}`);
  }
  mkdirSync(path.dirname(toDir), { recursive: true });
  const stagingDir = uniqueSibling(toDir, "staging");
  cpSync(fromDir, stagingDir, { recursive: true });
  try {
    replaceDirectory(stagingDir, toDir);
  } catch (error) {
    rmSync(stagingDir, { recursive: true, force: true });
    throw error;
  }
}

function replaceDirectory(stagingDir: string, toDir: string): void {
  const backupDir = existsSync(toDir) ? uniqueSibling(toDir, "bak") : undefined;
  if (backupDir !== undefined) {
    renameSync(toDir, backupDir);
  }
  try {
    renameSync(stagingDir, toDir);
  } catch (error) {
    if (backupDir !== undefined && existsSync(backupDir) && !existsSync(toDir)) {
      renameSync(backupDir, toDir);
    }
    throw error;
  }
  if (backupDir !== undefined) {
    rmSync(backupDir, { recursive: true, force: true });
  }
}

function uniqueSibling(targetDir: string, label: string): string {
  return `${targetDir}.${label}-${randomBytes(8).toString("hex")}`;
}

function copyMissingTree(fromDir: string, toDir: string): void {
  if (!existsSync(fromDir)) {
    return;
  }
  for (const relativePath of listFiles(fromDir)) {
    const targetPath = path.join(toDir, relativePath);
    if (existsSync(targetPath)) {
      continue;
    }
    mkdirSync(path.dirname(targetPath), { recursive: true });
    cpSync(path.join(fromDir, relativePath), targetPath);
  }
}

function listFiles(root: string): string[] {
  const files: string[] = [];
  function walk(dir: string): void {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (entry.isFile()) {
        files.push(path.relative(root, fullPath));
      }
    }
  }
  if (statSync(root).isDirectory()) {
    walk(root);
  }
  return files;
}

function posixPath(value: string): string {
  return value.split(path.sep).join("/");
}

function writeFetchedTree(destDir: string, files: Record<string, string | Buffer>): void {
  const targets: Array<{ targetPath: string; contents: string | Buffer }> = [];
  for (const [relativePath, contents] of Object.entries(files)) {
    targets.push({ targetPath: resolveInsideRoot(destDir, relativePath), contents });
  }
  if (existsSync(destDir)) {
    rmSync(destDir, { recursive: true, force: true });
  }
  for (const { targetPath, contents } of targets) {
    mkdirSync(path.dirname(targetPath), { recursive: true });
    writeFileSync(targetPath, contents);
  }
}

function resolveInsideRoot(root: string, relativePath: string): string {
  if (path.isAbsolute(relativePath)) {
    throw new Error(`Path escapes destination: ${relativePath}`);
  }
  const rootDir = path.resolve(root);
  const resolved = path.resolve(rootDir, relativePath);
  const relative = path.relative(rootDir, resolved);
  if (relative === "") {
    return resolved;
  }
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Path escapes destination: ${relativePath}`);
  }
  return resolved;
}
