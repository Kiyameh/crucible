import { existsSync } from "node:fs";
import path from "node:path";
import { resolveSkillNames } from "../catalog/resolve-skills.ts";
import { STACK_CATEGORY } from "../catalog/generate-catalog.ts";
import type { CrucibleCatalog } from "../catalog/types.ts";
import { contentHashForPath } from "../install/content-hash.ts";
import {
  assertAgentMatchesLockfile,
  isIndexRuleName,
  resolveAgentTarget,
  skillDestForTarget,
  type AgentTarget,
} from "../install/agent-target.ts";
import { isOptionalRuleName, isRouterRuleName } from "../install/harness-items.ts";
import { readInventory } from "../install/inventory.ts";
import { installHarness } from "../install/install-harness.ts";
import type {
  CrucibleLockfile,
  InstallHarnessResult,
  InstalledItem,
  OrphanItem,
  ThirdPartyFetcher,
} from "../install/types.ts";
import { buildWizardModel, listContextDocs } from "./wizard-model.ts";
import { SetupCancelled, type WizardChoice, type WizardRecap, type WizardUi } from "./wizard-ui.ts";

const NON_TTY_AGENT_HINT =
  "Pass --agent cursor, --agent claude, or --agent other when there is no TTY.";

export interface RunSetupInput {
  cwd: string;
  skills: readonly string[];
  technologies: readonly string[];
  rules?: readonly string[];
  docs?: readonly string[];
  agentTarget?: AgentTarget;
  interactive: boolean;
  isTty?: boolean;
  skipConfirm?: boolean;
  yes?: boolean;
  loadCatalog: () => Promise<CrucibleCatalog>;
  sourceRoot: string;
  fetcher: ThirdPartyFetcher;
  wizard: WizardUi;
  warn?: (message: string) => void;
  installerVersion?: string;
  sourceRevision?: string;
}

const NON_TTY_HINT =
  "Interactive setup needs a TTY. Pass --skills, --technologies, --rules, and/or --docs, or run in a TTY.";

export async function runSetup(input: RunSetupInput): Promise<InstallHarnessResult> {
  const isTty = input.isTty ?? true;
  if (input.yes === true && isTty) {
    throw new Error("--yes is only valid without a TTY.");
  }
  if (input.interactive && !isTty) {
    throw new Error(NON_TTY_HINT);
  }
  if (
    !input.interactive &&
    input.skills.length === 0 &&
    input.technologies.length === 0 &&
    (input.rules?.length ?? 0) === 0 &&
    (input.docs?.length ?? 0) === 0
  ) {
    throw new Error("Pass --skills, --technologies, --rules, and/or --docs when there is no TTY.");
  }

  const catalog = await input.loadCatalog();
  const inventory = readInventory(input.cwd);
  const lockedTarget = inventory.lockfile ? resolveAgentTarget(inventory.lockfile.agentTarget) : undefined;
  if (!input.interactive && input.agentTarget === undefined && lockedTarget === undefined) {
    throw new Error(NON_TTY_AGENT_HINT);
  }
  const matched = assertAgentMatchesLockfile(input.agentTarget, lockedTarget);
  let previousLockfile = inventory.lockfile;
  let unmanagedDests = new Set<string>();

  if (inventory.orphans.length > 0) {
    const decision = await decideOrphans(input, inventory.orphans, isTty);
    if (decision === "adopt") {
      const adopted = adoptMatchingOrphans(
        input,
        catalog,
        inventory.orphans,
        previousLockfile,
        matched ?? lockedTarget ?? "cursor",
      );
      previousLockfile = adopted.lockfile;
      unmanagedDests = adopted.unmanaged;
    } else {
      unmanagedDests = new Set(inventory.orphans.map((item) => item.dest));
    }
  }

  let skills = [...input.skills];
  let technologies = [...input.technologies];
  let rules = [...(input.rules ?? [])];
  let docs = [...(input.docs ?? [])];
  let agentTarget = matched;

  if (input.interactive) {
    input.wizard.start?.();
    if (agentTarget === undefined) {
      agentTarget = await promptAgent(input.wizard);
    }
    const selection = await promptWizard(catalog, input.sourceRoot, input.wizard, previousLockfile);
    skills = selection.skills;
    technologies = selection.technologies;
    rules = selection.rules;
    docs = selection.docs;
    if (!input.skipConfirm) {
      const recap = buildRecap(catalog, selection);
      const confirmed = unwrap(await input.wizard.confirm(recap), "cancel");
      if (!confirmed) {
        throw new SetupCancelled("declined");
      }
    }
  }

  const preview = input.wizard.reviewPlan
    ? { reviewPlan: input.wizard.reviewPlan.bind(input.wizard) }
    : undefined;

  return installHarness({
    cwd: input.cwd,
    catalog,
    sourceRoot: input.sourceRoot,
    agentTarget: agentTarget ?? "cursor",
    skills,
    technologies,
    rules,
    docs,
    fetcher: input.fetcher,
    ...(input.warn ? { warn: input.warn } : {}),
    ...(input.installerVersion !== undefined ? { installerVersion: input.installerVersion } : {}),
    ...(input.sourceRevision !== undefined ? { sourceRevision: input.sourceRevision } : {}),
    ...(input.yes !== undefined ? { yes: input.yes } : {}),
    isTty,
    ...(preview ? { preview } : {}),
    previousLockfile,
    unmanagedDests,
  });
}

async function decideOrphans(
  input: RunSetupInput,
  orphans: readonly OrphanItem[],
  isTty: boolean,
): Promise<"adopt" | "leave"> {
  if (input.interactive) {
    if (!input.wizard.adoptOrphans) {
      throw new Error("Interactive setup needs an adoptOrphans wizard prompt.");
    }
    return unwrap(await input.wizard.adoptOrphans(orphans), "cancel");
  }
  if (input.yes !== true) {
    throw new Error("Unmanaged harness files exist. Pass --yes to adopt matching items, or run in a TTY.");
  }
  if (isTty) {
    throw new Error("--yes is only valid without a TTY.");
  }
  return "adopt";
}

function adoptMatchingOrphans(
  input: RunSetupInput,
  catalog: CrucibleCatalog,
  orphans: readonly OrphanItem[],
  previous: CrucibleLockfile | null,
  agentTarget: AgentTarget,
): { lockfile: CrucibleLockfile; unmanaged: Set<string> } {
  const installed = [...(previous?.installed ?? [])];
  const unmanaged = new Set<string>();
  const pin = input.sourceRevision ?? null;
  for (const orphan of orphans) {
    const matched = matchOrphan(catalog, orphan, pin, agentTarget);
    const abs = path.join(input.cwd, orphan.dest);
    if (!matched || !existsSync(abs)) {
      unmanaged.add(orphan.dest);
      continue;
    }
    installed.push({
      ...matched,
      contentHash: contentHashForPath(abs),
    });
  }
  return {
    lockfile: {
      catalogVersion: previous?.catalogVersion ?? catalog.version,
      installed,
      failed: previous?.failed ?? [],
      ...(previous?.installerVersion !== undefined ? { installerVersion: previous.installerVersion } : {}),
      ...(previous?.sourceRevision !== undefined ? { sourceRevision: previous.sourceRevision } : {}),
    },
    unmanaged,
  };
}

async function promptAgent(wizard: WizardUi): Promise<AgentTarget> {
  if (!wizard.selectAgent) {
    throw new Error("Interactive setup needs a selectAgent wizard prompt.");
  }
  return unwrap(await wizard.selectAgent(), "cancel");
}

function matchOrphan(
  catalog: CrucibleCatalog,
  orphan: OrphanItem,
  pin: string | null,
  agentTarget: AgentTarget,
): Omit<InstalledItem, "contentHash"> | undefined {
  if (orphan.kind === "skill") {
    const skill = catalog.skills.find((item) => item.name === orphan.name);
    if (!skill) {
      return undefined;
    }
    const dest = skillDestForTarget(agentTarget, skill);
    return {
      kind: "skill",
      name: skill.name,
      origin: skill.origin.kind,
      dest,
      pin: skill.origin.kind === "third_party" ? skill.origin.pin : pin,
    };
  }
  if (
    orphan.kind === "rule" &&
    (isRouterRuleName(orphan.name) || isOptionalRuleName(orphan.name) || isIndexRuleName(orphan.name))
  ) {
    return {
      kind: "rule",
      name: orphan.name,
      origin: "own",
      dest: orphan.dest,
      pin,
    };
  }
  if (orphan.kind === "doc") {
    return {
      kind: "doc",
      name: orphan.name,
      origin: "own",
      dest: orphan.dest,
      pin,
    };
  }
  return undefined;
}

async function promptWizard(
  catalog: CrucibleCatalog,
  sourceRoot: string,
  wizard: WizardUi,
  previous: CrucibleLockfile | null,
): Promise<{ skills: string[]; technologies: string[]; rules: string[]; docs: string[] }> {
  const model = buildWizardModel(catalog, listContextDocs(sourceRoot));
  const preselected = preselectFromLockfile(catalog, previous);
  const skills: string[] = [];
  const technologies: string[] = [];
  for (const phase of model.phases) {
    if (phase.id === STACK_CATEGORY) {
      if (phase.technologies.length === 0) {
        continue;
      }
      technologies.push(
        ...unwrap(await wizard.selectTechnologies(phase.technologies, preselected.technologies), "cancel"),
      );
      continue;
    }
    if (phase.skills.length === 0) {
      continue;
    }
    const initial = preselected.skills.filter((name) => phase.skills.some((skill) => skill.name === name));
    skills.push(...unwrap(await wizard.selectSkills(phase.id, phase.skills, initial), "cancel"));
  }
  const rules = unwrap(
    await wizard.selectRules(
      model.optionalRules,
      preselected.rules.filter((name) => isOptionalRuleName(name)),
    ),
    "cancel",
  );
  const docs =
    model.contextDocs.length === 0
      ? []
      : unwrap(await wizard.selectDocs(model.contextDocs, preselected.docs), "cancel");
  return { skills, technologies, rules, docs };
}

function preselectFromLockfile(
  catalog: CrucibleCatalog,
  previous: CrucibleLockfile | null,
): { skills: string[]; technologies: string[]; rules: string[]; docs: string[] } {
  if (!previous) {
    return { skills: [], technologies: [], rules: [], docs: [] };
  }
  const skills = previous.installed.filter((item) => item.kind === "skill").map((item) => item.name);
  const skillSet = new Set(skills);
  const technologies = [
    ...new Set(
      catalog.skills
        .filter((skill) => skillSet.has(skill.name) && skill.technology)
        .map((skill) => skill.technology as string),
    ),
  ];
  const rules = previous.installed.filter((item) => item.kind === "rule").map((item) => item.name);
  const docs = previous.installed.filter((item) => item.kind === "doc").map((item) => item.name);
  return { skills, technologies, rules, docs };
}

function buildRecap(
  catalog: CrucibleCatalog,
  selection: { skills: string[]; technologies: string[]; rules: string[]; docs: string[] },
): WizardRecap {
  const selectedTechs = new Set(selection.technologies);
  const fromTech = catalog.skills
    .filter((skill) => skill.technology && selectedTechs.has(skill.technology))
    .map((skill) => skill.name);
  const picked = [...new Set([...selection.skills, ...fromTech])];
  const known = new Set(catalog.skills.map((skill) => skill.name));
  const requested = picked.filter((name) => known.has(name));
  const closed = requested.length === 0 ? [] : resolveSkillNames(catalog.skills, requested);
  const pickedSet = new Set(picked);
  const pulled = closed.filter((name) => !pickedSet.has(name));
  return {
    pickedSkills: picked,
    pulledSkills: pulled,
    technologies: selection.technologies,
    rules: selection.rules,
    docs: selection.docs,
  };
}

function unwrap<T>(choice: WizardChoice<T>, reason: "cancel"): T {
  if (choice.cancelled) {
    throw new SetupCancelled(reason);
  }
  return choice.value;
}
