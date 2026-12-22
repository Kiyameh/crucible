import * as p from "@clack/prompts";
import type { WizardSkill, WizardTechnology } from "./wizard-model.ts";
import type { WizardChoice, WizardRecap, WizardUi } from "./wizard-ui.ts";

export function createClackWizard(): WizardUi {
  return {
    start() {
      p.intro("Crucible harness");
      p.log.message("Always-on categories (config, tools, documentation, core) install without asking.");
    },
    finish(message: string) {
      p.outro(message);
    },
    async selectCommand(options) {
      const value = await p.select({
        message: "Choose a command",
        options: options.map((option) => ({
          value: option.value,
          label: option.label,
          ...(option.hint ? { hint: option.hint } : {}),
        })),
      });
      if (p.isCancel(value) || typeof value === "symbol") {
        p.cancel("Setup cancelled");
        return { cancelled: true };
      }
      return { cancelled: false, value };
    },
    async selectSkills(phaseId, options) {
      return unwrapList(
        await p.multiselect({
          message: `${titleCase(phaseId)} — choose skills`,
          options: options.map((skill) => skillOption(skill)),
          required: false,
        }),
      );
    },
    async selectTechnologies(options) {
      return unwrapList(
        await p.autocompleteMultiselect({
          message: "Stack — choose technologies",
          options: options.map((technology) => technologyOption(technology)),
          required: false,
          placeholder: "Type to search…",
        }),
      );
    },
    async confirm(recap) {
      const lines = recapLines(recap);
      const value = await p.confirm({
        message: `Install this selection?\n${lines}`,
        initialValue: true,
      });
      if (p.isCancel(value)) {
        p.cancel("Setup cancelled");
        return { cancelled: true };
      }
      return { cancelled: false, value };
    },
  };
}

function skillOption(skill: WizardSkill): { value: string; label: string; hint: string } {
  return { value: skill.name, label: skill.name, hint: skill.description };
}

function technologyOption(technology: WizardTechnology): { value: string; label: string; hint: string } {
  return {
    value: technology.id,
    label: technology.id,
    hint: technology.skillNames.join(", "),
  };
}

function unwrapList(value: string[] | symbol): WizardChoice<string[]> {
  if (p.isCancel(value) || typeof value === "symbol") {
    p.cancel("Setup cancelled");
    return { cancelled: true };
  }
  return { cancelled: false, value };
}

function recapLines(recap: WizardRecap): string {
  const skills = recap.skills.length > 0 ? recap.skills.join(", ") : "(none beyond always-on)";
  const technologies = recap.technologies.length > 0 ? recap.technologies.join(", ") : "(none)";
  return `Skills: ${skills}\nTechnologies: ${technologies}`;
}

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
