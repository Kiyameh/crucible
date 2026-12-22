import { existsSync, mkdirSync, readFileSync, statSync, cpSync } from "node:fs";
import path from "node:path";
import { resolveSkillNames } from "../catalog/resolve-skills.ts";
import type { CatalogSkill } from "../catalog/types.ts";
import { SetupCancelled } from "../cli/wizard-ui.ts";
import { PROJECT_DOCS } from "../template-layout.ts";
import { contentHashForPath, posixPath } from "./content-hash.ts";
import { resolveAgentTarget } from "./agent-target.ts";
import { isOptionalRuleName, OPTIONAL_RULE_NAMES, ROUTER_RULE_NAMES } from "./harness-items.ts";
import { planIndexItem, writeIndexItem } from "./index-file.ts";
import {
  classifyRule,
  classifySkill,
  collectRuleOps,
  collectSkillOps,
  writePlannedItem,
} from "./harness-ops.ts";
import { readLockfile, writeLockfile } from "./lockfile.ts";
import { mergeByDest, mergeInstalled } from "./merge-installed.ts";
import { resolveInsideRoot } from "./paths.ts";
import type {
  CrucibleLockfile,
  InstallHarnessInput,
  InstallHarnessResult,
  InstalledItem,
  PreviewPlanItem,
} from "./types.ts";

export async function installHarness(input: InstallHarnessInput): Promise<InstallHarnessResult> {
  warnUnknownSelections(input);
  const selectedSkills = resolveSelectedSkills(input);
  const selectedRules = resolveSelectedRules(input);
  const selectedDocs = resolveSelectedDocs(input);
  const unmanaged = input.unmanagedDests ?? new Set<string>();
  const pin = input.sourceRevision ?? null;
  const previousLockfile = input.previousLockfile === undefined ? readLockfile(input.cwd) : input.previousLockfile;
  const previous = mergeByDest(previousLockfile?.installed ?? []);
  const agentTarget = resolveAgentTarget(input.agentTarget ?? previousLockfile?.agentTarget);
  const context = { agentTarget, catalog: input.catalog };

  const { ops: skillOps, failed } = await collectSkillOps({
    cwd: input.cwd,
    sourceRoot: input.sourceRoot,
    skills: selectedSkills,
    fetcher: input.fetcher,
    unmanagedDests: unmanaged,
    pin,
    context,
    ...(input.warn ? { warn: input.warn } : {}),
  });
  const ruleOps = collectRuleOps({
    sourceRoot: input.sourceRoot,
    names: selectedRules,
    unmanagedDests: unmanaged,
    pin,
    context,
  });

  const plannedSkills = skillOps.map((op) => classifySkill(input.cwd, op, context));
  const plannedRules = ruleOps.map((op) => classifyRule(input.cwd, op, context));
  const indexPlan = planIndexItem({
    cwd: input.cwd,
    agentTarget,
    unmanagedDests: unmanaged,
    pin,
  });
  const existingPlans: PreviewPlanItem[] = [...plannedSkills, ...plannedRules]
    .filter((item) => item.status !== "new")
    .map((item) => item.plan);
  if (indexPlan && indexPlan.status !== "new") {
    existingPlans.push(indexPlan.plan);
  }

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

  const thisRun: InstalledItem[] = [];
  for (const item of [...plannedSkills, ...plannedRules]) {
    if (writes.includes(item)) {
      thisRun.push(writePlannedItem(input.cwd, item, context));
      continue;
    }
    if (item.status === "changed") {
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

  if (indexPlan) {
    if (indexPlan.status === "new" || (indexPlan.status === "changed" && approvedDests.has(indexPlan.dest))) {
      thisRun.push(writeIndexItem(input.cwd, indexPlan));
    } else if (indexPlan.status === "unchanged" || indexPlan.status === "changed") {
      const previousItem = previous.get(indexPlan.dest);
      thisRun.push(
        previousItem ?? {
          kind: "rule",
          name: indexPlan.name,
          origin: "own",
          dest: indexPlan.dest,
          pin: indexPlan.pin,
          contentHash: indexPlan.contentHash,
        },
      );
    }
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
    agentTarget,
    installed,
    failed,
    ...(input.installerVersion !== undefined ? { installerVersion: input.installerVersion } : {}),
    ...(input.sourceRevision !== undefined ? { sourceRevision: input.sourceRevision } : {}),
  };
  writeLockfile(input.cwd, lockfile);
  return { lockfile };
}

export async function approveExisting(
  input: Pick<InstallHarnessInput, "yes" | "isTty" | "preview">,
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

function isEmptyFile(absPath: string): boolean {
  if (!existsSync(absPath) || !statSync(absPath).isFile()) {
    return true;
  }
  return readFileSync(absPath, "utf8").trim() === "";
}
