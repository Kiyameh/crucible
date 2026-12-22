import { existsSync } from "node:fs";
import path from "node:path";

export const TEMPLATE_SKILLS = path.join("agents", "skills");
export const TEMPLATE_RULES = path.join("agents", "rules");
export const TEMPLATE_DOCS = "docs";

export const CURSOR_SKILLS = path.join(".cursor", "skills");
export const CURSOR_RULES = path.join(".cursor", "rules");
export const PROJECT_DOCS = "docs";

export const CURSOR_SKILLS_POSIX = ".cursor/skills";
export const CURSOR_RULES_POSIX = ".cursor/rules";
export const CLAUDE_SKILLS_POSIX = ".claude/skills";
export const CLAUDE_RULES_POSIX = ".claude/rules";
export const AGENTS_SKILLS_POSIX = ".agents/skills";
export const AGENTS_RULES_POSIX = ".agents/rules";

export function isTemplateRoot(dir: string): boolean {
  return existsSync(path.join(dir, TEMPLATE_SKILLS));
}
