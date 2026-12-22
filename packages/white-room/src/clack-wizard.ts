import * as p from "@clack/prompts";
import type { AgentTarget } from "./parse-args.ts";
import type { WhiteRoomWizard, WizardChoice } from "./wizard-ui.ts";

export function createClackWizard(): WhiteRoomWizard {
  return {
    async selectAgent(input) {
      const value = await p.select({
        message: "Which agent should this harness target?",
        ...(input?.initial ? { initialValue: input.initial } : {}),
        options: [
          { value: "cursor", label: "Cursor", hint: ".cursor/skills and .mdc rules" },
          { value: "claude", label: "Claude Code", hint: "flat .claude/skills and CLAUDE.md" },
          { value: "other", label: "Other", hint: ".agents/skills and AGENTS.md" },
        ],
      });
      if (p.isCancel(value) || typeof value === "symbol") {
        p.cancel("Setup cancelled");
        return { cancelled: true };
      }
      if (value !== "cursor" && value !== "claude" && value !== "other") {
        return { cancelled: true };
      }
      return { cancelled: false, value };
    },
  };
}

export type { AgentTarget, WizardChoice };
