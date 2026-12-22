import path from "node:path";
import type { CrucibleCatalog } from "../catalog/types.ts";
import { assertAgentMatchesLockfile, resolveAgentTarget, type AgentTarget } from "../install/agent-target.ts";
import { readLockfile } from "../install/lockfile.ts";
import { listProposeItems, type ProposeItem } from "../propose/map-harness-paths.ts";
import {
  openProposePullRequest,
  type OpenProposePullRequestInput,
  type OpenProposePullRequestResult,
} from "../propose/open-pull-request.ts";
import { SetupCancelled, type ProposeWizardItem, type WizardChoice, type WizardUi } from "./wizard-ui.ts";

export interface RunProposeInput {
  cwd: string;
  skills: readonly string[];
  rules?: readonly string[];
  interactive: boolean;
  isTty?: boolean;
  yes?: boolean;
  wizard: WizardUi;
  warn?: (message: string) => void;
  remote: string;
  openPullRequest?: (input: OpenProposePullRequestInput) => Promise<OpenProposePullRequestResult>;
  spawnSync?: OpenProposePullRequestInput["spawnSync"];
  catalog?: CrucibleCatalog;
  agentTarget?: AgentTarget;
}

export interface ProposeResult {
  url: string;
  items: ProposeItem[];
}

const NO_OWN =
  "No managed own or inspired skills or rules to propose. Run install first.";
const NON_TTY_HINT = "Pass --skills and/or --rules when there is no TTY.";
const NOTHING = "Nothing to propose.";

export async function runPropose(input: RunProposeInput): Promise<ProposeResult> {
  const isTty = input.isTty ?? true;
  if (input.yes === true && isTty) {
    throw new Error("--yes is only valid without a TTY.");
  }
  if (input.interactive && !isTty) {
    throw new Error(NON_TTY_HINT);
  }
  if (!input.interactive && input.skills.length === 0 && (input.rules?.length ?? 0) === 0) {
    throw new Error(NON_TTY_HINT);
  }

  const lockfile = readLockfile(input.cwd);
  if (lockfile) {
    assertAgentMatchesLockfile(input.agentTarget, resolveAgentTarget(lockfile.agentTarget));
  }
  const items = listProposeItems(input.cwd, input.catalog ? { catalog: input.catalog } : undefined);
  if (items.length === 0) {
    throw new Error(NO_OWN);
  }

  const selected = input.interactive ? await promptPropose(input, items) : selectPropose(input, items);
  if (selected.length === 0) {
    throw new Error(NOTHING);
  }

  if (!input.interactive && input.yes !== true) {
    throw new Error("Pass --yes to apply when there is no TTY.");
  }

  const names = selected.map((item) => item.name);
  const title = `Propose ${names.join(", ")}`;
  const body = selected.map((item) => `${item.dest} → ${item.harnessPath}`).join("\n");
  const open = input.openPullRequest ?? openProposePullRequest;
  const result = await open({
    remote: input.remote,
    title,
    body,
    files: selected.map((item) => ({
      sourceAbs: path.join(input.cwd, item.dest),
      harnessPath: item.harnessPath,
    })),
    ...(input.spawnSync ? { spawnSync: input.spawnSync } : {}),
  });
  return { url: result.url, items: selected };
}

async function promptPropose(input: RunProposeInput, items: readonly ProposeItem[]): Promise<ProposeItem[]> {
  if (!input.wizard.selectPropose) {
    throw new Error("Interactive propose needs a wizard selectPropose.");
  }
  const options: ProposeWizardItem[] = items.map((item) => ({
    kind: item.kind,
    name: item.name,
    dest: item.dest,
    harnessPath: item.harnessPath,
    modified: item.modified,
  }));
  const initial = items.filter((item) => item.modified).map((item) => item.dest);
  const dests = new Set(unwrap(await input.wizard.selectPropose(options, initial), "cancel"));
  const selected = items.filter((item) => dests.has(item.dest));
  if (selected.length === 0) {
    throw new Error(NOTHING);
  }
  if (!input.wizard.confirmPropose) {
    throw new Error("Interactive propose needs a wizard confirmPropose.");
  }
  const confirmed = unwrap(
    await input.wizard.confirmPropose(selected.map((item) => item.harnessPath)),
    "cancel",
  );
  if (!confirmed) {
    throw new SetupCancelled("declined");
  }
  return selected;
}

function selectPropose(input: RunProposeInput, items: readonly ProposeItem[]): ProposeItem[] {
  const byName = {
    skill: new Map(items.filter((item) => item.kind === "skill").map((item) => [item.name, item])),
    rule: new Map(items.filter((item) => item.kind === "rule").map((item) => [item.name, item])),
  };
  const selected: ProposeItem[] = [];
  const seen = new Set<string>();
  for (const name of input.skills) {
    const item = byName.skill.get(name);
    if (!item) {
      input.warn?.(`Unknown skill: ${name}`);
      continue;
    }
    if (seen.has(item.dest)) {
      continue;
    }
    seen.add(item.dest);
    selected.push(item);
  }
  for (const name of input.rules ?? []) {
    const item = byName.rule.get(name);
    if (!item) {
      input.warn?.(`Unknown rule: ${name}`);
      continue;
    }
    if (seen.has(item.dest)) {
      continue;
    }
    seen.add(item.dest);
    selected.push(item);
  }
  return selected;
}

function unwrap<T>(choice: WizardChoice<T>, reason: "cancel"): T {
  if (choice.cancelled) {
    throw new SetupCancelled(reason);
  }
  return choice.value;
}
