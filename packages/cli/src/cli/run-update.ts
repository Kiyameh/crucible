import type { CrucibleCatalog } from "../catalog/types.ts";
import { assertAgentMatchesLockfile, resolveAgentTarget, type AgentTarget } from "../install/agent-target.ts";
import { readInventory } from "../install/inventory.ts";
import type { ThirdPartyFetcher } from "../install/types.ts";
import { updateHarness, type UpdateHarnessResult } from "../install/update-harness.ts";
import type { WizardUi } from "./wizard-ui.ts";

export interface RunUpdateInput {
  cwd: string;
  skills: readonly string[];
  rules?: readonly string[];
  all?: boolean;
  interactive: boolean;
  isTty?: boolean;
  yes?: boolean;
  loadCatalog: () => Promise<CrucibleCatalog>;
  sourceRoot: string;
  fetcher: ThirdPartyFetcher;
  wizard: WizardUi;
  warn?: (message: string) => void;
  installerVersion?: string;
  sourceRevision?: string;
  agentTarget?: AgentTarget;
}

const NO_MANAGED =
  "No managed skills or rules to update. Run install or adopt first.";
const NON_TTY_HINT = "Pass --skills, --rules, and/or --all when there is no TTY.";

export async function runUpdate(input: RunUpdateInput): Promise<UpdateHarnessResult> {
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
    throw new Error(NO_MANAGED);
  }
  assertAgentMatchesLockfile(input.agentTarget, resolveAgentTarget(inventory.lockfile.agentTarget));
  const managed = inventory.lockfile.installed.filter(
    (item) => item.kind === "skill" || item.kind === "rule",
  );
  if (managed.length === 0) {
    throw new Error(NO_MANAGED);
  }

  const catalog = await input.loadCatalog();
  const preview = input.wizard.reviewPlan
    ? { reviewPlan: input.wizard.reviewPlan.bind(input.wizard) }
    : undefined;

  return updateHarness({
    cwd: input.cwd,
    catalog,
    sourceRoot: input.sourceRoot,
    fetcher: input.fetcher,
    previousLockfile: inventory.lockfile,
    skills: input.skills,
    rules: input.rules ?? [],
    ...(input.all !== undefined ? { all: input.all } : {}),
    interactive: input.interactive,
    ...(input.yes !== undefined ? { yes: input.yes } : {}),
    isTty,
    ...(preview ? { preview } : {}),
    unmanagedDests: new Set(inventory.orphans.map((item) => item.dest)),
    ...(input.warn ? { warn: input.warn } : {}),
    ...(input.installerVersion !== undefined ? { installerVersion: input.installerVersion } : {}),
    ...(input.sourceRevision !== undefined ? { sourceRevision: input.sourceRevision } : {}),
    ...(input.agentTarget !== undefined ? { agentTarget: input.agentTarget } : {}),
  });
}
