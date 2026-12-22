import * as p from "@clack/prompts";
import type { OrphanItem, PreviewPlanItem } from "../install/types.ts";
import type { WizardSkill, WizardTechnology } from "./wizard-model.ts";
import type { ProposeWizardItem, RemovableItem, WizardChoice, WizardRecap, WizardUi } from "./wizard-ui.ts";

export function createClackWizard(): WizardUi {
  return {
    start() {
      p.intro("Crucible harness");
      p.log.message("Selected skills install with their dependencies. Routers always apply.");
    },
    finish(message: string) {
      p.outro(message);
    },
    async selectAgent() {
      const value = await p.select({
        message: "Which agent should this harness target?",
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
    async selectSkills(phaseId, options, initial = []) {
      return unwrapList(
        await p.multiselect({
          message: `${titleCase(phaseId)} — choose skills`,
          options: options.map((skill) => skillOption(skill)),
          required: false,
          initialValues: [...initial],
        }),
      );
    },
    async selectTechnologies(options, initial = []) {
      return unwrapList(
        await p.autocompleteMultiselect({
          message: "Stack — choose technologies",
          options: options.map((technology) => technologyOption(technology)),
          required: false,
          placeholder: "Type to search…",
          initialValues: [...initial],
        }),
      );
    },
    async selectRules(options, initial = []) {
      return unwrapList(
        await p.multiselect({
          message: "Optional rules — clean-code, clean-workflow",
          options: options.map((rule) => ({ value: rule.name, label: rule.name })),
          required: false,
          initialValues: [...initial],
        }),
      );
    },
    async selectDocs(options, initial = []) {
      return unwrapList(
        await p.autocompleteMultiselect({
          message: "Context docs — choose files",
          options: options.map((doc) => ({ value: doc.id, label: doc.id, hint: doc.hint })),
          required: false,
          placeholder: "Type to filter…",
          initialValues: [...initial],
        }),
      );
    },
    async confirm(recap) {
      const value = await p.confirm({
        message: `Install this selection?\n${recapLines(recap)}`,
        initialValue: true,
      });
      if (p.isCancel(value)) {
        p.cancel("Setup cancelled");
        return { cancelled: true };
      }
      return { cancelled: false, value };
    },
    async reviewPlan(items) {
      p.log.message(planLines(items));
      for (const item of items) {
        if (item.status === "changed" && item.diff) {
          p.log.message(item.diff);
        }
      }
      const selectable = items.filter((item) => item.status === "changed" || item.status === "unchanged");
      let selected: string[] = [];
      if (selectable.length > 0) {
        const marked = await p.multiselect({
          message: "Overwrite existing skills and rules",
          options: selectable.map((item) => ({
            value: item.dest,
            label: item.name,
            hint: `${item.status} ${item.dest}`,
          })),
          required: false,
          initialValues: selectable.filter((item) => item.status === "changed").map((item) => item.dest),
        });
        if (p.isCancel(marked) || typeof marked === "symbol") {
          p.cancel("Setup cancelled");
          return { cancelled: true };
        }
        selected = marked;
      }
      const accepted = await p.confirm({
        message: "Apply overwrites?",
        initialValue: true,
      });
      if (p.isCancel(accepted)) {
        p.cancel("Setup cancelled");
        return { cancelled: true };
      }
      return { cancelled: false, value: { accepted, selected } };
    },
    async selectRemovable(items: readonly RemovableItem[], initial = []) {
      const mode = await p.select({
        message: "Remove harness items",
        options: [
          { value: "choose", label: "Choose items" },
          { value: "all", label: "All removable (keeps context routers)" },
        ],
      });
      if (p.isCancel(mode) || typeof mode === "symbol") {
        p.cancel("Setup cancelled");
        return { cancelled: true };
      }
      if (mode === "all") {
        return { cancelled: false, value: items.map((item) => item.dest) };
      }
      return unwrapList(
        await p.multiselect({
          message: "Items to remove",
          options: items.map((item) => ({ value: item.dest, label: item.name, hint: item.dest })),
          required: false,
          initialValues: [...initial],
        }),
      );
    },
    async confirmRemove(dests) {
      const value = await p.confirm({
        message: `Delete these paths?\n${dests.length > 0 ? dests.join("\n") : "(none)"}`,
        initialValue: false,
      });
      if (p.isCancel(value)) {
        p.cancel("Setup cancelled");
        return { cancelled: true };
      }
      return { cancelled: false, value };
    },
    async selectPropose(items: readonly ProposeWizardItem[], initial = []) {
      return unwrapList(
        await p.multiselect({
          message: "Propose own and inspired skills and rules",
          options: items.map((item) => ({
            value: item.dest,
            label: item.name,
            hint: item.modified ? `modified ${item.dest}` : item.dest,
          })),
          required: false,
          initialValues: [...initial],
        }),
      );
    },
    async confirmPropose(harnessPaths) {
      const value = await p.confirm({
        message: `Open a pull request with these paths?\n${harnessPaths.length > 0 ? harnessPaths.join("\n") : "(none)"}`,
        initialValue: true,
      });
      if (p.isCancel(value)) {
        p.cancel("Setup cancelled");
        return { cancelled: true };
      }
      return { cancelled: false, value };
    },
    async adoptOrphans(orphans: readonly OrphanItem[]) {
      const value = await p.select({
        message: `Found ${orphans.length} unmanaged harness path(s). Adopt matching files into the lockfile?`,
        options: [
          { value: "adopt", label: "Adopt matching files" },
          { value: "leave", label: "Leave unmanaged (will not overwrite)" },
        ],
      });
      if (p.isCancel(value) || typeof value === "symbol") {
        p.cancel("Setup cancelled");
        return { cancelled: true };
      }
      return { cancelled: false, value: value === "adopt" ? "adopt" : "leave" };
    },
  };
}

function skillOption(skill: WizardSkill): { value: string; label: string; hint: string } {
  const deps = skill.dependencies.length > 0 ? `requires ${skill.dependencies.join(", ")}` : undefined;
  const hint = deps ? `${skill.description} (${deps})` : skill.description;
  return { value: skill.name, label: skill.name, hint };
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
  const picked = recap.pickedSkills.length > 0 ? recap.pickedSkills.join(", ") : "(none)";
  const pulled = recap.pulledSkills.length > 0 ? recap.pulledSkills.join(", ") : "(none)";
  const technologies = recap.technologies.length > 0 ? recap.technologies.join(", ") : "(none)";
  const rules = recap.rules.length > 0 ? recap.rules.join(", ") : "(none)";
  const docs = recap.docs.length > 0 ? recap.docs.join(", ") : "(none)";
  return `Picked: ${picked}\nDependencies: ${pulled}\nTechnologies: ${technologies}\nRules: ${rules}\nDocs: ${docs}`;
}

function planLines(items: readonly PreviewPlanItem[]): string {
  return items.map((item) => `${item.status}\t${item.name}\t${item.dest}`).join("\n");
}

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
