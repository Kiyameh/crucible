import type { CatalogSkill, CrucibleCatalog } from "../catalog/types.ts";
import { SetupCancelled } from "../cli/wizard-ui.ts";
import { assertAgentMatchesLockfile, isIndexRuleName, resolveAgentTarget, type AgentTarget } from "./agent-target.ts";
import {
  classifyRuleAgainstHash,
  classifySkillAgainstHash,
  collectRuleOps,
  collectSkillOps,
  writePlannedItem,
  type PlannedItem,
} from "./harness-ops.ts";
import { planIndexItem, writeIndexItem } from "./index-file.ts";
import { writeLockfile } from "./lockfile.ts";
import { mergeByDest, mergeInstalled } from "./merge-installed.ts";
import type {
  CrucibleLockfile,
  InstallHarnessResult,
  InstalledItem,
  PreviewPlanItem,
  PreviewPort,
  ThirdPartyFetcher,
} from "./types.ts";

export interface UpdateHarnessInput {
  cwd: string;
  catalog: CrucibleCatalog;
  sourceRoot: string;
  fetcher: ThirdPartyFetcher;
  previousLockfile: CrucibleLockfile;
  skills: readonly string[];
  rules: readonly string[];
  all?: boolean;
  interactive: boolean;
  yes?: boolean;
  isTty?: boolean;
  preview?: PreviewPort;
  unmanagedDests?: ReadonlySet<string>;
  warn?: (message: string) => void;
  installerVersion?: string;
  sourceRevision?: string;
  agentTarget?: AgentTarget;
}

export interface UpdateHarnessResult extends InstallHarnessResult {
  applied: number;
}

export async function updateHarness(input: UpdateHarnessInput): Promise<UpdateHarnessResult> {
  if (input.yes === true && input.isTty === true) {
    throw new Error("--yes is only valid without a TTY.");
  }
  const unmanaged = input.unmanagedDests ?? new Set<string>();
  const pin = input.sourceRevision ?? null;
  const agentTarget = resolveAgentTarget(
    assertAgentMatchesLockfile(input.agentTarget, resolveAgentTarget(input.previousLockfile.agentTarget)),
  );
  const context = { agentTarget, catalog: input.catalog };
  const previous = mergeByDest(input.previousLockfile.installed);
  const managed = input.previousLockfile.installed.filter(
    (item) => (item.kind === "skill" || item.kind === "rule") && !unmanaged.has(item.dest),
  );
  const collectFrom =
    input.interactive || input.all === true
      ? managed
      : managed.filter(
          (item) =>
            (item.kind === "skill" && input.skills.includes(item.name)) ||
            (item.kind === "rule" && input.rules.includes(item.name)),
        );

  const { ops: skillOps, failed } = await collectSkillOps({
    cwd: input.cwd,
    sourceRoot: input.sourceRoot,
    skills: catalogSkillsFor(input.catalog, collectFrom, input.warn),
    fetcher: input.fetcher,
    unmanagedDests: unmanaged,
    pin,
    context,
    ...(input.warn ? { warn: input.warn } : {}),
  });
  const ruleOps = collectRuleOps({
    sourceRoot: input.sourceRoot,
    names: collectFrom
      .filter((item) => item.kind === "rule" && !isIndexRuleName(item.name))
      .map((item) => item.name),
    unmanagedDests: unmanaged,
    pin,
    context,
  });

  const plannedSkills = skillOps.map((op) =>
    classifySkillAgainstHash(input.cwd, op, previous.get(op.destRel)?.contentHash ?? "", context),
  );
  const plannedRules = ruleOps.map((op) =>
    classifyRuleAgainstHash(input.cwd, op, previous.get(op.destRel)?.contentHash ?? "", context),
  );
  const planned: PlannedItem[] = [...plannedSkills, ...plannedRules];
  const indexPlan = planIndexItem({
    cwd: input.cwd,
    agentTarget,
    unmanagedDests: unmanaged,
    pin,
  });
  const plans = planned.map((item) => item.plan);
  if (indexPlan) {
    plans.push(indexPlan.plan);
  }

  const approvedDests = await approveUpdate(input, plans, planned, managed);
  if (indexPlan && !input.interactive && indexPlan.status !== "unchanged") {
    approvedDests.add(indexPlan.dest);
  }
  const writes = planned.filter((item) => approvedDests.has(item.plan.dest));
  const thisRun = writes.map((item) => writePlannedItem(input.cwd, item, context));
  if (indexPlan && (indexPlan.status === "new" || (indexPlan.status === "changed" && approvedDests.has(indexPlan.dest)))) {
    thisRun.push(writeIndexItem(input.cwd, indexPlan));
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
  return { lockfile, applied: thisRun.length };
}

async function approveUpdate(
  input: UpdateHarnessInput,
  plans: PreviewPlanItem[],
  planned: readonly PlannedItem[],
  managed: readonly InstalledItem[],
): Promise<Set<string>> {
  if (input.interactive) {
    if (input.isTty !== true) {
      throw new Error("Pass --skills, --rules, and/or --all when there is no TTY.");
    }
    if (!input.preview) {
      throw new Error("Existing skills or rules need a preview port on a TTY.");
    }
    const choice = await input.preview.reviewPlan(plans);
    if (choice.cancelled) {
      throw new SetupCancelled("cancel");
    }
    if (!choice.value.accepted) {
      throw new SetupCancelled("declined");
    }
    return new Set(choice.value.selected);
  }
  if (input.yes !== true) {
    throw new Error("Pass --yes to apply when there is no TTY.");
  }
  return namedAndAllDests(input, planned, managed);
}

function namedAndAllDests(
  input: UpdateHarnessInput,
  planned: readonly PlannedItem[],
  managed: readonly InstalledItem[],
): Set<string> {
  const dests = new Set<string>();
  const byName = new Map(planned.map((item) => [`${item.kind}:${item.plan.name}`, item]));
  const managedNames = {
    skill: new Set(managed.filter((item) => item.kind === "skill").map((item) => item.name)),
    rule: new Set(managed.filter((item) => item.kind === "rule").map((item) => item.name)),
  };
  for (const name of input.skills) {
    if (!managedNames.skill.has(name)) {
      input.warn?.(`Unknown skill: ${name}`);
      continue;
    }
    const item = byName.get(`skill:${name}`);
    if (item) {
      dests.add(item.plan.dest);
    }
  }
  for (const name of input.rules) {
    if (!managedNames.rule.has(name)) {
      input.warn?.(`Unknown rule: ${name}`);
      continue;
    }
    const item = byName.get(`rule:${name}`);
    if (item) {
      dests.add(item.plan.dest);
    }
  }
  if (input.all === true) {
    for (const item of planned) {
      if (item.status === "changed") {
        dests.add(item.plan.dest);
      }
    }
  }
  return dests;
}

function catalogSkillsFor(
  catalog: CrucibleCatalog,
  managed: readonly InstalledItem[],
  warn?: (message: string) => void,
): CatalogSkill[] {
  const byName = new Map(catalog.skills.map((skill) => [skill.name, skill]));
  const skills: CatalogSkill[] = [];
  for (const item of managed) {
    if (item.kind !== "skill") {
      continue;
    }
    const skill = byName.get(item.name);
    if (!skill) {
      warn?.(`Unknown skill: ${item.name}`);
      continue;
    }
    skills.push(skill);
  }
  return skills;
}

