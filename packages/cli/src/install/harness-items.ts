export const ROUTER_RULE_NAMES = ["project-context", "style-context"] as const;
export const OPTIONAL_RULE_NAMES = ["clean-code", "clean-workflow"] as const;

export const LOCKFILE_NAME = "crucible-lock.json";

export type RouterRuleName = (typeof ROUTER_RULE_NAMES)[number];
export type OptionalRuleName = (typeof OPTIONAL_RULE_NAMES)[number];

export function isOptionalRuleName(name: string): name is OptionalRuleName {
  return (OPTIONAL_RULE_NAMES as readonly string[]).includes(name);
}

export function isRouterRuleName(name: string): name is RouterRuleName {
  return (ROUTER_RULE_NAMES as readonly string[]).includes(name);
}

export function isProtectedRuleName(name: string): boolean {
  return isRouterRuleName(name) || name === "CLAUDE.md" || name === "AGENTS.md";
}
