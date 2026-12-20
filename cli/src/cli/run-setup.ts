import type { CrucibleCatalog } from "../catalog/types.ts";
import { installHarness } from "../install/install-harness.ts";
import type { InstallHarnessResult, ThirdPartyFetcher } from "../install/types.ts";
import { STACK_CATEGORY } from "../catalog/generate-catalog.ts";
import { splitCsv } from "./split-csv.ts";
import { buildWizardModel } from "./wizard-model.ts";

export interface RunSetupInput {
  cwd: string;
  skills: readonly string[];
  technologies: readonly string[];
  interactive: boolean;
  isTty?: boolean;
  loadCatalog: () => Promise<CrucibleCatalog>;
  sourceRoot: string;
  fetcher: ThirdPartyFetcher;
  prompt: (message: string) => Promise<string>;
  warn?: (message: string) => void;
  installerVersion?: string;
  sourceRevision?: string;
}

export async function runSetup(input: RunSetupInput): Promise<InstallHarnessResult> {
  const isTty = input.isTty ?? true;
  if (input.interactive && !isTty) {
    throw new Error(
      "Interactive setup needs a TTY. Pass --skills and/or --technologies, or run in a TTY.",
    );
  }
  const catalog = await input.loadCatalog();
  let skills = [...input.skills];
  let technologies = [...input.technologies];
  if (input.interactive) {
    const selection = await promptWizard(catalog, input.prompt);
    skills = selection.skills;
    technologies = selection.technologies;
  }
  return installHarness({
    cwd: input.cwd,
    catalog,
    sourceRoot: input.sourceRoot,
    skills,
    technologies,
    fetcher: input.fetcher,
    ...(input.warn ? { warn: input.warn } : {}),
    ...(input.installerVersion !== undefined ? { installerVersion: input.installerVersion } : {}),
    ...(input.sourceRevision !== undefined ? { sourceRevision: input.sourceRevision } : {}),
  });
}

async function promptWizard(
  catalog: CrucibleCatalog,
  prompt: (message: string) => Promise<string>,
): Promise<{ skills: string[]; technologies: string[] }> {
  const model = buildWizardModel(catalog);
  const skills: string[] = [];
  const technologies: string[] = [];
  for (const phase of model.phases) {
    if (phase.id === STACK_CATEGORY) {
      if (phase.technologies.length === 0) {
        continue;
      }
      const lines = phase.technologies
        .map((technology) => `- ${technology.id} (${technology.skillNames.join(", ")})`)
        .join("\n");
      const answer = await prompt(`Stack — choose technologies:\n${lines}\nComma-separated technologies:`);
      technologies.push(...splitCsv(answer));
      continue;
    }
    if (phase.skills.length === 0) {
      continue;
    }
    const lines = phase.skills.map((skill) => `- ${skill.name}: ${skill.description}`).join("\n");
    const answer = await prompt(
      `${titleCase(phase.id)} — choose skills:\n${lines}\nComma-separated skill names:`,
    );
    skills.push(...splitCsv(answer));
  }
  return { skills, technologies };
}

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
