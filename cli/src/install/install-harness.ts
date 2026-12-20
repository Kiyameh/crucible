import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { CatalogSkill } from "../catalog/types.ts";
import type {
  CrucibleLockfile,
  FailedThirdPartyRecord,
  InstallHarnessInput,
  InstallHarnessResult,
  InstalledSkillRecord,
} from "./types.ts";

const RULES_DIR = path.join(".cursor", "rules");
const DOCS_DIR = "docs";
const LOCKFILE_NAME = "crucible-lock.json";

export async function installHarness(input: InstallHarnessInput): Promise<InstallHarnessResult> {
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
        writeFetchedTree(path.join(input.cwd, skill.origin.dest), tree.files);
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
    const relativeDir = path.join(".cursor", "skills", skill.origin.path);
    copySkillDirectory(
      path.join(input.sourceRoot, relativeDir),
      path.join(input.cwd, relativeDir),
    );
    installed.push({
      name: skill.name,
      origin: skill.origin.kind,
      pin: null,
      dest: posixPath(relativeDir),
    });
  }

  copyMissingTree(path.join(input.sourceRoot, RULES_DIR), path.join(input.cwd, RULES_DIR));
  copyMissingTree(path.join(input.sourceRoot, DOCS_DIR), path.join(input.cwd, DOCS_DIR));

  const lockfile: CrucibleLockfile = {
    catalogVersion: input.catalog.version,
    installed,
    failed,
  };
  writeFileSync(path.join(input.cwd, LOCKFILE_NAME), `${JSON.stringify(lockfile, null, 2)}\n`);
  return { lockfile };
}

function resolveSelectedSkills(input: InstallHarnessInput): CatalogSkill[] {
  const alwaysOn = new Set(input.catalog.alwaysOnCategories);
  const selectedNames = new Set(input.skills);
  const selectedTechs = new Set(input.technologies);
  return input.catalog.skills.filter((skill) => {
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
  });
}

function copySkillDirectory(fromDir: string, toDir: string): void {
  if (existsSync(toDir)) {
    rmSync(toDir, { recursive: true, force: true });
  }
  mkdirSync(path.dirname(toDir), { recursive: true });
  cpSync(fromDir, toDir, { recursive: true });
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

function writeFetchedTree(destDir: string, files: Record<string, string>): void {
  if (existsSync(destDir)) {
    rmSync(destDir, { recursive: true, force: true });
  }
  for (const [relativePath, contents] of Object.entries(files)) {
    const targetPath = path.join(destDir, relativePath);
    mkdirSync(path.dirname(targetPath), { recursive: true });
    writeFileSync(targetPath, contents);
  }
}
