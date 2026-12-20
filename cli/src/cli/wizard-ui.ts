import type { WizardSkill, WizardTechnology } from "./wizard-model.ts";

export interface WizardRecap {
  skills: readonly string[];
  technologies: readonly string[];
}

export type WizardChoice<T> = { cancelled: true } | { cancelled: false; value: T };

export interface WizardUi {
  selectSkills(
    phaseId: string,
    options: readonly WizardSkill[],
  ): Promise<WizardChoice<string[]>>;
  selectTechnologies(options: readonly WizardTechnology[]): Promise<WizardChoice<string[]>>;
  confirm(recap: WizardRecap): Promise<WizardChoice<boolean>>;
  confirmStudio(): Promise<WizardChoice<boolean>>;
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
