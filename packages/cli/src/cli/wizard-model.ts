import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { STACK_CATEGORY } from "../catalog/generate-catalog.ts";
import type { CrucibleCatalog } from "../catalog/types.ts";
import { OPTIONAL_RULE_NAMES } from "../install/harness-items.ts";
import { PROJECT_DOCS } from "../template-layout.ts";

export const WIZARD_PHASE_IDS = [
  "config",
  "tools",
  "documentation",
  "core",
  "concept",
  "design",
  "development",
  STACK_CATEGORY,
  "content",
  "validation",
  "distribution",
] as const;

export interface WizardSkill {
  name: string;
  description: string;
  dependencies: readonly string[];
}

export interface WizardTechnology {
  id: string;
  skillNames: string[];
}

export interface WizardRule {
  name: string;
}

export interface WizardDoc {
  id: string;
  hint: string;
}

export interface WizardPhase {
  id: (typeof WIZARD_PHASE_IDS)[number];
  skills: WizardSkill[];
  technologies: WizardTechnology[];
}

export interface WizardModel {
  phases: WizardPhase[];
  optionalRules: WizardRule[];
  contextDocs: WizardDoc[];
}

export function buildWizardModel(catalog: CrucibleCatalog, contextDocs: readonly WizardDoc[] = []): WizardModel {
  return {
    phases: WIZARD_PHASE_IDS.map((id) => {
      const phaseSkills = catalog.skills.filter((skill) => skill.phase === id);
      if (id === STACK_CATEGORY) {
        const byTech = new Map<string, string[]>();
        for (const skill of phaseSkills) {
          if (!skill.technology) {
            continue;
          }
          const names = byTech.get(skill.technology) ?? [];
          names.push(skill.name);
          byTech.set(skill.technology, names);
        }
        return {
          id,
          skills: [],
          technologies: [...byTech.entries()]
            .sort(([left], [right]) => left.localeCompare(right))
            .map(([techId, skillNames]) => ({ id: techId, skillNames })),
        };
      }
      return {
        id,
        skills: phaseSkills.map((skill) => ({
          name: skill.name,
          description: skill.description,
          dependencies: skill.dependencies,
        })),
        technologies: [],
      };
    }),
    optionalRules: OPTIONAL_RULE_NAMES.map((name) => ({ name })),
    contextDocs: [...contextDocs],
  };
}

export function listContextDocs(sourceRoot: string): WizardDoc[] {
  const contextRoot = path.join(sourceRoot, PROJECT_DOCS, "context");
  if (!existsSync(contextRoot) || !statSync(contextRoot).isDirectory()) {
    return [];
  }
  const docs: WizardDoc[] = [];
  function walk(dir: string): void {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (!entry.isFile() || !entry.name.endsWith(".md")) {
        continue;
      }
      const relative = path.relative(contextRoot, fullPath).split(path.sep).join("/");
      const id = relative.replace(/\.md$/, "");
      const domain = id.split("/")[0] ?? id;
      docs.push({ id, hint: domain });
    }
  }
  walk(contextRoot);
  docs.sort((left, right) => left.id.localeCompare(right.id));
  return docs;
}
