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
import type { CatalogSkill, CrucibleCatalog } from "../catalog/types.ts";
import { TEMPLATE_RULES, TEMPLATE_SKILLS } from "../template-layout.ts";
import {
  ruleDestForTarget,
  rewriteUtf8Contents,
  rulePayload,
  skillDestForTarget,
  type AgentTarget,
} from "./agent-target.ts";
import {
  contentHashForFileMap,
  contentHashForPath,
  listRelativeFiles,
  posixPath,
} from "./content-hash.ts";
import { resolveInsideRoot } from "./paths.ts";
import type {
  FailedThirdPartyRecord,
  InstalledItem,
  PreviewPlanItem,
  ThirdPartyFetcher,
} from "./types.ts";
import { unifiedDiff, unifiedDiffForTrees } from "./unified-diff.ts";

export interface PendingSkill {
  kind: "skill";
  name: string;
  origin: InstalledItem["origin"];
  destRel: string;
  pin: string | null;
  source: { type: "dir"; abs: string } | { type: "tree"; files: Record<string, string | Buffer> };
}

export interface PendingRule {
  kind: "rule";
  name: string;
  origin: InstalledItem["origin"];
  destRel: string;
  pin: string | null;
  sourceAbs: string;
}

export interface PlannedSkill {
  kind: "skill";
  status: "new" | "changed" | "unchanged";
  origin: InstalledItem["origin"];
  pin: string | null;
  op: PendingSkill;
  plan: PreviewPlanItem;
}

export interface PlannedRule {
  kind: "rule";
  status: "new" | "changed" | "unchanged";
  origin: InstalledItem["origin"];
  pin: string | null;
  op: PendingRule;
  plan: PreviewPlanItem;
}

export type PlannedItem = PlannedSkill | PlannedRule;

export interface AgentWriteContext {
  agentTarget: AgentTarget;
  catalog: CrucibleCatalog;
}

export async function collectSkillOps(input: {
  cwd: string;
  sourceRoot: string;
  skills: readonly CatalogSkill[];
  fetcher: ThirdPartyFetcher;
  unmanagedDests: ReadonlySet<string>;
  pin: string | null;
  context: AgentWriteContext;
  warn?: (message: string) => void;
}): Promise<{ ops: PendingSkill[]; failed: FailedThirdPartyRecord[] }> {
  const ops: PendingSkill[] = [];
  const failed: FailedThirdPartyRecord[] = [];
  for (const skill of input.skills) {
    if (skill.origin.kind === "third_party") {
      const destRel = skillDestForTarget(input.context.agentTarget, skill);
      if (input.unmanagedDests.has(destRel)) {
        continue;
      }
      resolveInsideRoot(input.cwd, destRel);
      try {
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
        ops.push({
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
          dest: destRel,
          error: message,
        });
      }
      continue;
    }
    const destRel = skillDestForTarget(input.context.agentTarget, skill);
    if (input.unmanagedDests.has(destRel)) {
      continue;
    }
    const sourceDir = path.join(input.sourceRoot, TEMPLATE_SKILLS, skill.origin.path);
    if (!existsSync(sourceDir) || !statSync(sourceDir).isDirectory()) {
      throw new Error(`Skill source is not a directory: ${sourceDir}`);
    }
    ops.push({
      kind: "skill",
      name: skill.name,
      origin: skill.origin.kind,
      destRel,
      pin: input.pin,
      source: { type: "dir", abs: sourceDir },
    });
  }
  return { ops, failed };
}

export function collectRuleOps(input: {
  sourceRoot: string;
  names: readonly string[];
  unmanagedDests: ReadonlySet<string>;
  pin: string | null;
  context: AgentWriteContext;
}): PendingRule[] {
  return input.names.flatMap((name) => {
    const destRel = ruleDestForTarget(input.context.agentTarget, name);
    if (input.unmanagedDests.has(destRel)) {
      return [];
    }
    const sourceAbs = path.join(input.sourceRoot, TEMPLATE_RULES, `${name}.mdc`);
    if (!existsSync(sourceAbs)) {
      throw new Error(`Rule source is missing: ${sourceAbs}`);
    }
    return [
      {
        kind: "rule" as const,
        name,
        origin: "own" as const,
        destRel,
        pin: input.pin,
        sourceAbs,
      },
    ];
  });
}

export function skillDest(skill: CatalogSkill, target: AgentTarget = "cursor"): string {
  return skillDestForTarget(target, skill);
}

export function sourceHashForSkill(op: PendingSkill, context?: AgentWriteContext): string {
  if (!context || context.agentTarget === "cursor") {
    return op.source.type === "tree" ? contentHashForFileMap(op.source.files) : contentHashForPath(op.source.abs);
  }
  return contentHashForFileMap(rewrittenSkillFiles(op, context));
}

export function sourceHashForRule(op: PendingRule, context?: AgentWriteContext): string {
  if (!context || context.agentTarget === "cursor") {
    return contentHashForPath(op.sourceAbs);
  }
  return contentHashForFileMap({
    [path.posix.basename(op.destRel)]: rulePayload(readFileSync(op.sourceAbs, "utf8"), context.agentTarget, context.catalog),
  });
}

export function classifySkill(cwd: string, op: PendingSkill, context?: AgentWriteContext): PlannedSkill {
  return classifySkillStatus(cwd, op, contentHashForPathIfPresent(path.join(cwd, op.destRel)), context);
}

export function classifyRule(cwd: string, op: PendingRule, context?: AgentWriteContext): PlannedRule {
  return classifyRuleStatus(cwd, op, contentHashForPathIfPresent(path.join(cwd, op.destRel)), context);
}

export function classifySkillAgainstHash(
  cwd: string,
  op: PendingSkill,
  recordedHash: string,
  context?: AgentWriteContext,
): PlannedSkill {
  const destAbs = path.join(cwd, op.destRel);
  const sourceHash = sourceHashForSkill(op, context);
  if (!existsSync(destAbs)) {
    return {
      kind: "skill",
      status: "changed",
      origin: op.origin,
      pin: op.pin,
      op,
      plan: { kind: "skill", name: op.name, dest: op.destRel, status: "changed" },
    };
  }
  if (recordedHash === sourceHash) {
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
      diff: skillDiff(destAbs, op, context),
    },
  };
}

export function classifyRuleAgainstHash(
  cwd: string,
  op: PendingRule,
  recordedHash: string,
  context?: AgentWriteContext,
): PlannedRule {
  const destAbs = path.join(cwd, op.destRel);
  const sourceHash = sourceHashForRule(op, context);
  if (!existsSync(destAbs)) {
    return {
      kind: "rule",
      status: "changed",
      origin: op.origin,
      pin: op.pin,
      op,
      plan: { kind: "rule", name: op.name, dest: op.destRel, status: "changed" },
    };
  }
  if (recordedHash === sourceHash) {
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
      diff: unifiedDiff(
        op.destRel,
        op.destRel,
        readFileSync(destAbs, "utf8"),
        ruleWriteText(op, context),
      ),
    },
  };
}

export function writeSkill(cwd: string, op: PendingSkill, context?: AgentWriteContext): void {
  const destAbs = resolveInsideRoot(cwd, op.destRel);
  if (op.source.type === "tree") {
    writeFetchedTree(destAbs, rewrittenSkillFiles(op, context));
    return;
  }
  copySkillDirectory(op.source.abs, destAbs);
  if (context && context.agentTarget !== "cursor") {
    rewriteCopiedSkillTree(destAbs, context);
  }
}

export function writeRule(cwd: string, op: PendingRule, context?: AgentWriteContext): void {
  const destAbs = resolveInsideRoot(cwd, op.destRel);
  mkdirSync(path.dirname(destAbs), { recursive: true });
  writeFileSync(destAbs, ruleWriteText(op, context));
}

export function writePlannedItem(cwd: string, item: PlannedItem, context?: AgentWriteContext): InstalledItem {
  if (item.kind === "skill") {
    writeSkill(cwd, item.op, context);
  } else {
    writeRule(cwd, item.op, context);
  }
  const destAbs = path.join(cwd, item.plan.dest);
  return {
    kind: item.kind,
    name: item.plan.name,
    origin: item.origin,
    dest: item.plan.dest,
    pin: item.pin,
    contentHash: contentHashForPath(destAbs),
  };
}

function classifySkillStatus(
  cwd: string,
  op: PendingSkill,
  compareHash: string | undefined,
  context?: AgentWriteContext,
): PlannedSkill {
  const destAbs = path.join(cwd, op.destRel);
  const sourceHash = sourceHashForSkill(op, context);
  if (!existsSync(destAbs) || compareHash === undefined) {
    return {
      kind: "skill",
      status: "new",
      origin: op.origin,
      pin: op.pin,
      op,
      plan: { kind: "skill", name: op.name, dest: op.destRel, status: "new" },
    };
  }
  if (compareHash === sourceHash) {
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
      diff: skillDiff(destAbs, op, context),
    },
  };
}

function classifyRuleStatus(
  cwd: string,
  op: PendingRule,
  compareHash: string | undefined,
  context?: AgentWriteContext,
): PlannedRule {
  const destAbs = path.join(cwd, op.destRel);
  const sourceHash = sourceHashForRule(op, context);
  if (!existsSync(destAbs) || compareHash === undefined) {
    return {
      kind: "rule",
      status: "new",
      origin: op.origin,
      pin: op.pin,
      op,
      plan: { kind: "rule", name: op.name, dest: op.destRel, status: "new" },
    };
  }
  if (compareHash === sourceHash) {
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
      diff: unifiedDiff(op.destRel, op.destRel, readFileSync(destAbs, "utf8"), ruleWriteText(op, context)),
    },
  };
}

function ruleWriteText(op: PendingRule, context?: AgentWriteContext): string {
  const sourceText = readFileSync(op.sourceAbs, "utf8");
  if (!context) {
    return sourceText;
  }
  return rulePayload(sourceText, context.agentTarget, context.catalog);
}

function rewrittenSkillFiles(
  op: PendingSkill,
  context?: AgentWriteContext,
): Record<string, string | Buffer> {
  const source = op.source;
  const files =
    source.type === "tree"
      ? source.files
      : Object.fromEntries(
          listRelativeFiles(source.abs).map((relativePath) => [
            posixPath(relativePath),
            readFileSync(path.join(source.abs, relativePath)),
          ]),
        );
  if (!context || context.agentTarget === "cursor") {
    return files;
  }
  return Object.fromEntries(
    Object.entries(files).map(([relativePath, contents]) => [
      relativePath,
      rewriteUtf8Contents(contents, context.agentTarget, context.catalog),
    ]),
  );
}

function rewriteCopiedSkillTree(destAbs: string, context: AgentWriteContext): void {
  for (const relativePath of listRelativeFiles(destAbs)) {
    const abs = path.join(destAbs, relativePath);
    const bytes = readFileSync(abs);
    const rewritten = rewriteUtf8Contents(bytes, context.agentTarget, context.catalog);
    if (rewritten === bytes) {
      continue;
    }
    writeFileSync(abs, rewritten);
  }
}

function skillDiff(destAbs: string, op: PendingSkill, context?: AgentWriteContext): string {
  const destFiles = Object.fromEntries(
    listRelativeFiles(destAbs).map((relativePath) => [
      posixPath(relativePath),
      readFileSync(path.join(destAbs, relativePath), "utf8"),
    ]),
  );
  const sourceFiles = Object.fromEntries(
    Object.entries(rewrittenSkillFiles(op, context)).map(([relativePath, contents]) => [
      posixPath(relativePath),
      typeof contents === "string" ? contents : contents.toString("utf8"),
    ]),
  );
  return unifiedDiffForTrees(op.destRel, op.destRel, destFiles, sourceFiles);
}

function contentHashForPathIfPresent(absPath: string): string | undefined {
  if (!existsSync(absPath)) {
    return undefined;
  }
  return contentHashForPath(absPath);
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
