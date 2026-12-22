import { STACK_CATEGORY } from "../catalog/generate-catalog.ts";
import type { CrucibleCatalog } from "../catalog/types.ts";

export const WIZARD_PHASE_IDS = [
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
}

export interface WizardTechnology {
  id: string;
  skillNames: string[];
}

export interface WizardPhase {
  id: (typeof WIZARD_PHASE_IDS)[number];
  skills: WizardSkill[];
  technologies: WizardTechnology[];
}

export interface WizardModel {
  phases: WizardPhase[];
}

export function buildWizardModel(catalog: CrucibleCatalog): WizardModel {
  const alwaysOn = new Set(catalog.alwaysOnCategories);
  return {
    phases: WIZARD_PHASE_IDS.map((id) => {
      const phaseSkills = catalog.skills.filter(
        (skill) => skill.phase === id && !alwaysOn.has(skill.phase),
      );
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
        })),
        technologies: [],
      };
    }),
  };
}
