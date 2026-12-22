import type { AgentTarget } from "./parse-args.ts";

export type WizardChoice<T> = { cancelled: true } | { cancelled: false; value: T };

export interface WhiteRoomWizard {
  selectAgent(input?: { initial?: AgentTarget }): Promise<WizardChoice<AgentTarget>>;
}

export class WizardCancelled extends Error {
  constructor() {
    super("Setup cancelled");
    this.name = "WizardCancelled";
  }
}

export function isWizardCancelled(error: unknown): error is WizardCancelled {
  return error instanceof WizardCancelled;
}
