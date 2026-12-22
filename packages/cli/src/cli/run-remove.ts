import { existsSync, rmSync } from "node:fs";
import { readInventory } from "../install/inventory.ts";
import { assertAgentMatchesLockfile, isIndexRuleName, resolveAgentTarget, type AgentTarget } from "../install/agent-target.ts";
import { isProtectedRuleName, isRouterRuleName } from "../install/harness-items.ts";
import { writeLockfile } from "../install/lockfile.ts";
import { resolveInsideRoot } from "../install/paths.ts";
import type { CrucibleLockfile, InstalledItem } from "../install/types.ts";
import { SetupCancelled, type RemovableItem, type WizardChoice, type WizardUi } from "./wizard-ui.ts";

export interface RunRemoveInput {
  cwd: string;
  skills: readonly string[];
  rules?: readonly string[];
  all?: boolean;
  interactive: boolean;
  isTty?: boolean;
  yes?: boolean;
  wizard: WizardUi;
  warn?: (message: string) => void;
  agentTarget?: AgentTarget;
}

export interface RemoveHarnessResult {
  lockfile: CrucibleLockfile;
  removed: number;
}

const NO_LOCKFILE = "No harness lockfile. Run install or adopt first.";
const NO_MANAGED =
  "No managed skills or rules to remove. Run install or adopt first.";
const NON_TTY_HINT = "Pass --skills, --rules, and/or --all when there is no TTY.";

export async function runRemove(input: RunRemoveInput): Promise<RemoveHarnessResult> {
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
    (input.rules?.length ?? 0) === 0 &&
    input.all !== true
  ) {
    throw new Error(NON_TTY_HINT);
  }

  const inventory = readInventory(input.cwd);
  if (inventory.lockfile === null) {
    throw new Error(NO_LOCKFILE);
  }
  assertAgentMatchesLockfile(input.agentTarget, resolveAgentTarget(inventory.lockfile.agentTarget));
  const managed = inventory.lockfile.installed.filter(
    (item) => item.kind === "skill" || item.kind === "rule",
  );
  if (managed.length === 0) {
    throw new Error(NO_MANAGED);
  }

  const removable = inventory.lockfile.installed.filter(isRemovable);
  const dests = input.interactive
    ? await promptRemoval(input, removable)
    : selectRemoval(input, removable, inventory.lockfile.installed);

  if (input.interactive) {
    const confirmed = unwrap(await confirmRemoval(input, dests), "cancel");
    if (!confirmed) {
      throw new SetupCancelled("declined");
    }
  } else if (input.yes !== true) {
    throw new Error("Pass --yes to apply when there is no TTY.");
  }

  for (const dest of dests) {
    deleteDest(input.cwd, dest);
  }

  const remaining = inventory.lockfile.installed.filter((item) => !dests.has(item.dest));
  const lockfile: CrucibleLockfile = {
    ...inventory.lockfile,
    installed: remaining,
  };
  writeLockfile(input.cwd, lockfile);
  return { lockfile, removed: dests.size };
}

function isRemovable(item: InstalledItem): boolean {
  if (item.kind === "skill") {
    return true;
  }
  if (item.kind === "rule") {
    return !isProtectedRuleName(item.name);
  }
  return false;
}

async function promptRemoval(input: RunRemoveInput, removable: readonly InstalledItem[]): Promise<Set<string>> {
  if (!input.wizard.selectRemovable) {
    throw new Error("Interactive remove needs a wizard selectRemovable.");
  }
  const items: RemovableItem[] = removable.map((item) => ({
    kind: item.kind === "rule" ? "rule" : "skill",
    name: item.name,
    dest: item.dest,
  }));
  const selected = unwrap(await input.wizard.selectRemovable(items, []), "cancel");
  return new Set(selected);
}

async function confirmRemoval(input: RunRemoveInput, dests: ReadonlySet<string>): Promise<WizardChoice<boolean>> {
  if (!input.wizard.confirmRemove) {
    throw new Error("Interactive remove needs a wizard confirmRemove.");
  }
  return input.wizard.confirmRemove([...dests]);
}

function selectRemoval(
  input: RunRemoveInput,
  removable: readonly InstalledItem[],
  installed: readonly InstalledItem[],
): Set<string> {
  const dests = new Set<string>();
  const removableByName = {
    skill: new Map(removable.filter((item) => item.kind === "skill").map((item) => [item.name, item])),
    rule: new Map(removable.filter((item) => item.kind === "rule").map((item) => [item.name, item])),
  };
  const installedRules = new Map(
    installed.filter((item) => item.kind === "rule").map((item) => [item.name, item]),
  );
  for (const name of input.skills) {
    const item = removableByName.skill.get(name);
    if (!item) {
      input.warn?.(`Unknown skill: ${name}`);
      continue;
    }
    dests.add(item.dest);
  }
  for (const name of input.rules ?? []) {
    if (isRouterRuleName(name) || isIndexRuleName(name)) {
      input.warn?.(`Cannot remove context router: ${name}`);
      continue;
    }
    const item = removableByName.rule.get(name) ?? installedRules.get(name);
    if (!item || item.kind !== "rule") {
      input.warn?.(`Unknown rule: ${name}`);
      continue;
    }
    dests.add(item.dest);
  }
  if (input.all === true) {
    for (const item of removable) {
      dests.add(item.dest);
    }
  }
  return dests;
}

function deleteDest(cwd: string, dest: string): void {
  const abs = resolveInsideRoot(cwd, dest);
  if (!existsSync(abs)) {
    return;
  }
  rmSync(abs, { recursive: true, force: true });
}

function unwrap<T>(choice: WizardChoice<T>, reason: "cancel"): T {
  if (choice.cancelled) {
    throw new SetupCancelled(reason);
  }
  return choice.value;
}
