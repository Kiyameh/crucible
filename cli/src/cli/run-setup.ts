import type { CrucibleCatalog } from "../catalog/types.ts";
import { installHarness } from "../install/install-harness.ts";
import type { InstallHarnessResult, ThirdPartyFetcher } from "../install/types.ts";
import { STACK_CATEGORY } from "../catalog/generate-catalog.ts";
import { buildWizardModel } from "./wizard-model.ts";
import { SetupCancelled, type WizardChoice, type WizardUi } from "./wizard-ui.ts";

export interface RunSetupInput {
  cwd: string;
  skills: readonly string[];
  technologies: readonly string[];
  interactive: boolean;
  isTty?: boolean;
  skipConfirm?: boolean;
  installStudio?: boolean;
  loadCatalog: () => Promise<CrucibleCatalog>;
  sourceRoot: string;
  fetcher: ThirdPartyFetcher;
  wizard: WizardUi;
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
  let installStudio = input.installStudio === true;
  if (input.interactive) {
    input.wizard.start?.();
    const selection = await promptWizard(catalog, input.wizard);
    skills = selection.skills;
    technologies = selection.technologies;
    if (!input.skipConfirm) {
      const confirmed = unwrap(
        await input.wizard.confirm({ skills, technologies }),
        "cancel",
      );
      if (!confirmed) {
        throw new SetupCancelled("declined");
      }
    }
    if (!installStudio) {
      installStudio = unwrap(await input.wizard.confirmStudio(), "cancel");
    }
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
    ...(installStudio ? { installStudio: true } : {}),
  });
}

async function promptWizard(
  catalog: CrucibleCatalog,
  wizard: WizardUi,
): Promise<{ skills: string[]; technologies: string[] }> {
  const model = buildWizardModel(catalog);
  const skills: string[] = [];
  const technologies: string[] = [];
  for (const phase of model.phases) {
    if (phase.id === STACK_CATEGORY) {
      if (phase.technologies.length === 0) {
        continue;
      }
      technologies.push(...unwrap(await wizard.selectTechnologies(phase.technologies), "cancel"));
      continue;
    }
    if (phase.skills.length === 0) {
      continue;
    }
    skills.push(...unwrap(await wizard.selectSkills(phase.id, phase.skills), "cancel"));
  }
  return { skills, technologies };
}

function unwrap<T>(choice: WizardChoice<T>, reason: "cancel"): T {
  if (choice.cancelled) {
    throw new SetupCancelled(reason);
  }
  return choice.value;
}
