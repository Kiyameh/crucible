import type { OrphanItem, PreviewDecision, PreviewPlanItem } from "../install/types.ts";
import type { AgentTarget } from "../install/agent-target.ts";
import type { WizardDoc, WizardRule, WizardSkill, WizardTechnology } from "./wizard-model.ts";

export interface WizardRecap {
  pickedSkills: readonly string[];
  pulledSkills: readonly string[];
  technologies: readonly string[];
  rules: readonly string[];
  docs: readonly string[];
}

export type WizardChoice<T> = { cancelled: true } | { cancelled: false; value: T };

export interface WizardCommandOption {
  value: string;
  label: string;
  hint?: string;
}

export interface RemovableItem {
  kind: "skill" | "rule";
  name: string;
  dest: string;
}

export interface ProposeWizardItem {
  kind: "skill" | "rule";
  name: string;
  dest: string;
  harnessPath: string;
  modified: boolean;
}

export interface WizardUi {
  selectCommand?(options: readonly WizardCommandOption[]): Promise<WizardChoice<string>>;
  selectAgent?(): Promise<WizardChoice<AgentTarget>>;
  selectSkills(
    phaseId: string,
    options: readonly WizardSkill[],
    initial?: readonly string[],
  ): Promise<WizardChoice<string[]>>;
  selectTechnologies(
    options: readonly WizardTechnology[],
    initial?: readonly string[],
  ): Promise<WizardChoice<string[]>>;
  selectRules(
    options: readonly WizardRule[],
    initial?: readonly string[],
  ): Promise<WizardChoice<string[]>>;
  selectDocs(options: readonly WizardDoc[], initial?: readonly string[]): Promise<WizardChoice<string[]>>;
  confirm(recap: WizardRecap): Promise<WizardChoice<boolean>>;
  reviewPlan?(items: readonly PreviewPlanItem[]): Promise<WizardChoice<PreviewDecision>>;
  adoptOrphans?(orphans: readonly OrphanItem[]): Promise<WizardChoice<"adopt" | "leave">>;
  selectRemovable?(
    items: readonly RemovableItem[],
    initial?: readonly string[],
  ): Promise<WizardChoice<string[]>>;
  confirmRemove?(dests: readonly string[]): Promise<WizardChoice<boolean>>;
  selectPropose?(
    items: readonly ProposeWizardItem[],
    initial?: readonly string[],
  ): Promise<WizardChoice<string[]>>;
  confirmPropose?(harnessPaths: readonly string[]): Promise<WizardChoice<boolean>>;
  start?: () => void;
  finish?: (message: string) => void;
}

export class SetupCancelled extends Error {
  readonly reason: "cancel" | "declined";

  constructor(reason: "cancel" | "declined") {
    super(reason === "declined" ? "Setup declined" : "Setup cancelled");
    this.name = "SetupCancelled";
    this.reason = reason;
  }
}

export function isSetupCancelled(error: unknown): error is SetupCancelled {
  return error instanceof SetupCancelled;
}
