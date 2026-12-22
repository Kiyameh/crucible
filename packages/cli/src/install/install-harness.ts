import { randomBytes } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { resolveSkillNames } from "../catalog/resolve-skills.ts";
import type { CatalogSkill } from "../catalog/types.ts";
import { SetupCancelled } from "../cli/wizard-ui.ts";
import {
  CURSOR_RULES,
  CURSOR_SKILLS,
  PROJECT_DOCS,
  TEMPLATE_RULES,
  TEMPLATE_SKILLS,
} from "../template-layout.ts";
import {
  contentHashForFileMap,
  contentHashForPath,
  listRelativeFiles,
  posixPath,
} from "./content-hash.ts";
import { isOptionalRuleName, OPTIONAL_RULE_NAMES, ROUTER_RULE_NAMES } from "./harness-items.ts";
import { readLockfile, writeLockfile } from "./lockfile.ts";
import type {
  CrucibleLockfile,
  FailedThirdPartyRecord,
  InstallHarnessInput,
  InstallHarnessResult,
  InstalledItem,
  PreviewPlanItem,
} from "./types.ts";
import { unifiedDiff, unifiedDiffForTrees } from "./unified-diff.ts";

export async function installHarness(input: InstallHarnessInput): Promise<InstallHarnessResult> {
  warnUnknownSelections(input);
  const selectedSkills = resolveSelectedSkills(input);
  const selectedRules = resolveSelectedRules(input);
  const selectedDocs = resolveSelectedDocs(input);
  const unmanaged = input.unmanagedDests ?? new Set<string>();
  const pin = input.sourceRevision ?? null;
  const previousLockfile = input.previousLockfile === undefined ? readLockfile(input.cwd) : input.previousLockfile;
  const previous = mergeByDest(previousLockfile?.installed ?? []);

  const skillOps: PendingSkill[] = [];
  const failed: FailedThirdPartyRecord[] = [];

  for (const skill of selectedSkills) {
    const destRel = skillDest(skill);
    if (unmanaged.has(destRel)) {
      continue;
    }
    if (skill.origin.kind === "third_party") {
      try {
        resolveInsideRoot(input.cwd, destRel);
        const tree = await input.fetcher.fetchSkill({
          name: skill.name,
          remote: skill.origin.remote,
          pin: skill.origin.pin,
          remotePath: skill.origin.remotePath,
        });
        const destAbs = path.resolve(input.cwd, destRel);
        for (const relativePath of Object.keys(tree.files)) {
          resolveInsideRoot(destAbs, relativePath);
        }
        skillOps.push({
          kind: "skill",
          name: skill.name,
          origin: "third_party",
          destRel,
          pin: skill.origin.pin,
          source: { type: "tree", files: tree.files },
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
    const sourceDir = path.join(input.sourceRoot, TEMPLATE_SKILLS, skill.origin.path);
    if (!existsSync(sourceDir) || !statSync(sourceDir).isDirectory()) {
      throw new Error(`Skill source is not a directory: ${sourceDir}`);
    }
    skillOps.push({
      kind: "skill",
      name: skill.name,
      origin: skill.origin.kind,
      destRel,
      pin,
      source: { type: "dir", abs: sourceDir },
    });
  }

  const ruleOps: PendingRule[] = selectedRules.flatMap((name) => {
    const destRel = posixPath(path.join(CURSOR_RULES, `${name}.mdc`));
    if (unmanaged.has(destRel)) {
      return [];
    }
    const sourceAbs = path.join(input.sourceRoot, TEMPLATE_RULES, `${name}.mdc`);
    if (!existsSync(sourceAbs)) {
      throw new Error(`Rule source is missing: ${sourceAbs}`);
    }
    return [
      {
        kind: "rule",
        name,
        origin: "own" as const,
        destRel,
        pin,
        sourceAbs,
      },
    ];
  });

  const plannedSkills = skillOps.map((op) => classifySkill(input.cwd, op));
  const plannedRules = ruleOps.map((op) => classifyRule(input.cwd, op));
  const existingPlans: PreviewPlanItem[] = [...plannedSkills, ...plannedRules]
    .filter((item) => item.status !== "new")
    .map((item) => item.plan);

  const approvedDests = await approveExisting(input, existingPlans);
  const writes = [...plannedSkills, ...plannedRules].filter((item) => {
    if (item.status === "new") {
      return true;
    }
    if (item.status === "unchanged") {
      return false;
    }
    return approvedDests.has(item.plan.dest);
  });

  for (const item of writes) {
    if (item.kind === "skill") {
      writeSkill(input.cwd, item.op);
    } else {
      writeRule(input.cwd, item.op);
    }
  }

  const thisRun: InstalledItem[] = [];
  for (const item of [...plannedSkills, ...plannedRules]) {
    if (item.status === "changed" && !writes.includes(item)) {
      const previousItem = previous.get(item.plan.dest);
      if (previousItem) {
        thisRun.push(previousItem);
      }
      continue;
    }
    const destAbs = path.join(input.cwd, item.plan.dest);
    if (!existsSync(destAbs)) {
      continue;
    }
    thisRun.push({
      kind: item.kind,
      name: item.plan.name,
      origin: item.origin,
      dest: item.plan.dest,
      pin: item.pin,
      contentHash: contentHashForPath(destAbs),
    });
  }

  for (const docId of selectedDocs) {
    const destRel = posixPath(path.join(PROJECT_DOCS, "context", `${docId}.md`));
    if (unmanaged.has(destRel)) {
      continue;
    }
    const sourceAbs = path.join(input.sourceRoot, PROJECT_DOCS, "context", `${docId}.md`);
    const destAbs = resolveInsideRoot(input.cwd, destRel);
    if (!existsSync(sourceAbs)) {
      input.warn?.(`Unknown doc: ${docId}`);
      continue;
    }
    if (existsSync(destAbs) && !isEmptyFile(destAbs)) {
      thisRun.push({
        kind: "doc",
        name: docId,
        origin: "own",
        dest: destRel,
        pin,
        contentHash: contentHashForPath(destAbs),
      });
      continue;
    }
    mkdirSync(path.dirname(destAbs), { recursive: true });
    cpSync(sourceAbs, destAbs);
    thisRun.push({
      kind: "doc",
      name: docId,
      origin: "own",
      dest: destRel,
      pin,
      contentHash: contentHashForPath(destAbs),
    });
  }

  const installed = mergeInstalled(previous, thisRun);
  const lockfile: CrucibleLockfile = {
    catalogVersion: input.catalog.version,
    installed,
    failed,
    ...(input.installerVersion !== undefined ? { installerVersion: input.installerVersion } : {}),
    ...(input.sourceRevision !== undefined ? { sourceRevision: input.sourceRevision } : {}),
  };
  writeLockfile(input.cwd, lockfile);
  return { lockfile };
}

async function approveExisting(
  input: InstallHarnessInput,
  existingPlans: PreviewPlanItem[],
): Promise<Set<string>> {
  const changed = existingPlans.filter((item) => item.status === "changed");
  if (changed.length === 0) {
    return new Set();
  }
  if (input.yes === true) {
    return new Set(changed.map((item) => item.dest));
  }
  if (input.isTty !== true) {
    throw new Error("Existing skills or rules need --yes to overwrite when there is no TTY.");
  }
  if (!input.preview) {
    throw new Error("Existing skills or rules need a preview port on a TTY.");
  }
  const choice = await input.preview.reviewPlan(existingPlans);
  if (choice.cancelled) {
    throw new SetupCancelled("cancel");
  }
  if (!choice.value.accepted) {
    throw new SetupCancelled("declined");
  }
  return new Set(choice.value.selected);
}

function classifySkill(cwd: string, op: PendingSkill): PlannedSkill {
  const destAbs = path.join(cwd, op.destRel);
  const sourceHash = op.source.type === "tree" ? contentHashForFileMap(op.source.files) : contentHashForPath(op.source.abs);
  if (!existsSync(destAbs)) {
    return {
      kind: "skill",
      status: "new",
      origin: op.origin,
      pin: op.pin,
      op,
      plan: { kind: "skill", name: op.name, dest: op.destRel, status: "new" },
    };
  }
  const destHash = contentHashForPath(destAbs);
  if (destHash === sourceHash) {
    return {
      kind: "skill",
      status: "unchanged",
      origin: op.origin,
      pin: op.pin,
      op,
      plan: { kind: "skill", name: op.name, dest: op.destRel, status: "unchanged" },
    };
  }
  return {
    kind: "skill",
    status: "changed",
    origin: op.origin,
    pin: op.pin,
    op,
    plan: {
      kind: "skill",
      name: op.name,
      dest: op.destRel,
      status: "changed",
      diff: skillDiff(destAbs, op),
    },
  };
}

function classifyRule(cwd: string, op: PendingRule): PlannedRule {
  const destAbs = path.join(cwd, op.destRel);
  const sourceHash = contentHashForPath(op.sourceAbs);
  if (!existsSync(destAbs)) {
    return {
      kind: "rule",
      status: "new",
      origin: op.origin,
      pin: op.pin,
      op,
      plan: { kind: "rule", name: op.name, dest: op.destRel, status: "new" },
    };
  }
  const destHash = contentHashForPath(destAbs);
  if (destHash === sourceHash) {
    return {
      kind: "rule",
      status: "unchanged",
      origin: op.origin,
      pin: op.pin,
      op,
      plan: { kind: "rule", name: op.name, dest: op.destRel, status: "unchanged" },
    };
  }
  return {
    kind: "rule",
    status: "changed",
    origin: op.origin,
    pin: op.pin,
    op,
    plan: {
      kind: "rule",
      name: op.name,
      dest: op.destRel,
      status: "changed",
      diff: unifiedDiff(op.destRel, op.destRel, readFileSync(destAbs, "utf8"), readFileSync(op.sourceAbs, "utf8")),
    },
  };
}

function skillDiff(destAbs: string, op: PendingSkill): string {
  const destFiles = Object.fromEntries(
    listRelativeFiles(destAbs).map((relativePath) => [
      posixPath(relativePath),
      readFileSync(path.join(destAbs, relativePath), "utf8"),
    ]),
  );
  const source = op.source;
  const sourceFiles =
    source.type === "tree"
      ? Object.fromEntries(
          Object.entries(source.files).map(([relativePath, contents]) => [
            posixPath(relativePath),
            typeof contents === "string" ? contents : contents.toString("utf8"),
          ]),
        )
      : Object.fromEntries(
          listRelativeFiles(source.abs).map((relativePath) => [
            posixPath(relativePath),
            readFileSync(path.join(source.abs, relativePath), "utf8"),
          ]),
        );
  return unifiedDiffForTrees(op.destRel, op.destRel, destFiles, sourceFiles);
}

function writeSkill(cwd: string, op: PendingSkill): void {
  const destAbs = resolveInsideRoot(cwd, op.destRel);
  if (op.source.type === "tree") {
    writeFetchedTree(destAbs, op.source.files);
    return;
  }
  copySkillDirectory(op.source.abs, destAbs);
}

function writeRule(cwd: string, op: PendingRule): void {
  const destAbs = resolveInsideRoot(cwd, op.destRel);
  mkdirSync(path.dirname(destAbs), { recursive: true });
  cpSync(op.sourceAbs, destAbs);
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
  const knownRules = new Set<string>([...ROUTER_RULE_NAMES, ...OPTIONAL_RULE_NAMES]);
  for (const name of input.rules ?? []) {
    if (!knownRules.has(name)) {
      input.warn?.(`Unknown rule: ${name}`);
    }
  }
}

function resolveSelectedSkills(input: InstallHarnessInput): CatalogSkill[] {
  const selectedNames = new Set(input.skills);
  const selectedTechs = new Set(input.technologies);
  const byName = new Map(input.catalog.skills.map((skill) => [skill.name, skill]));
  const requested = input.catalog.skills
    .filter((skill) => {
      if (selectedNames.has(skill.name)) {
        return true;
      }
      if (skill.technology && selectedTechs.has(skill.technology)) {
        return true;
      }
      return false;
    })
    .map((skill) => skill.name);
  if (requested.length === 0) {
    return [];
  }
  return resolveSkillNames(input.catalog.skills, requested).map((name) => {
    const skill = byName.get(name);
    if (skill === undefined) {
      throw new Error(`Unknown skill: ${name}`);
    }
    return skill;
  });
}

function resolveSelectedRules(input: InstallHarnessInput): string[] {
  const optional = [...new Set(input.rules ?? [])].filter((name) => isOptionalRuleName(name));
  return [...ROUTER_RULE_NAMES, ...optional];
}

function resolveSelectedDocs(input: InstallHarnessInput): string[] {
  return [...new Set(input.docs ?? [])];
}

function skillDest(skill: CatalogSkill): string {
  if (skill.origin.kind === "third_party") {
    return posixPath(skill.origin.dest);
  }
  return posixPath(path.join(CURSOR_SKILLS, skill.origin.path));
}

function mergeByDest(items: readonly InstalledItem[]): Map<string, InstalledItem> {
  const map = new Map<string, InstalledItem>();
  for (const item of items) {
    map.set(item.dest, item);
  }
  return map;
}

function mergeInstalled(previous: Map<string, InstalledItem>, thisRun: InstalledItem[]): InstalledItem[] {
  const merged = new Map(previous);
  for (const item of thisRun) {
    merged.set(item.dest, item);
  }
  return [...merged.values()].sort((left, right) => left.dest.localeCompare(right.dest));
}

function isEmptyFile(absPath: string): boolean {
  if (!existsSync(absPath) || !statSync(absPath).isFile()) {
    return true;
  }
  return readFileSync(absPath, "utf8").trim() === "";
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

interface PendingSkill {
  kind: "skill";
  name: string;
  origin: InstalledItem["origin"];
  destRel: string;
  pin: string | null;
  source: { type: "dir"; abs: string } | { type: "tree"; files: Record<string, string | Buffer> };
}

interface PendingRule {
  kind: "rule";
  name: string;
  origin: InstalledItem["origin"];
  destRel: string;
  pin: string | null;
  sourceAbs: string;
}

interface PlannedSkill {
  kind: "skill";
  status: "new" | "changed" | "unchanged";
  origin: InstalledItem["origin"];
  pin: string | null;
  op: PendingSkill;
  plan: PreviewPlanItem;
}

interface PlannedRule {
  kind: "rule";
  status: "new" | "changed" | "unchanged";
  origin: InstalledItem["origin"];
  pin: string | null;
  op: PendingRule;
  plan: PreviewPlanItem;
}
