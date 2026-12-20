import { existsSync } from "node:fs";
import path from "node:path";

export const TEMPLATE_SKILLS = path.join("agents", "skills");
export const TEMPLATE_RULES = path.join("agents", "rules");
export const TEMPLATE_DOCS = "docs";
export const TEMPLATE_CRUCIBLE = ".crucible";

export const CURSOR_SKILLS = path.join(".cursor", "skills");
export const CURSOR_RULES = path.join(".cursor", "rules");
export const PROJECT_DOCS = "docs";
export const PROJECT_CRUCIBLE = ".crucible";

export const CURSOR_SKILLS_POSIX = ".cursor/skills";

export function isTemplateRoot(dir: string): boolean {
  return existsSync(path.join(dir, TEMPLATE_SKILLS));
}
