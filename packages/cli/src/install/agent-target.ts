import { createHash } from "node:crypto";
import type { CatalogSkill, CrucibleCatalog } from "../catalog/types.ts";
import {
  AGENTS_RULES_POSIX,
  AGENTS_SKILLS_POSIX,
  CLAUDE_RULES_POSIX,
  CLAUDE_SKILLS_POSIX,
  CURSOR_RULES_POSIX,
  CURSOR_SKILLS_POSIX,
} from "../template-layout.ts";
import { OPTIONAL_RULE_NAMES, ROUTER_RULE_NAMES } from "./harness-items.ts";
import { posixPath } from "./content-hash.ts";

export const AGENT_TARGETS = ["cursor", "claude", "other"] as const;
export type AgentTarget = (typeof AGENT_TARGETS)[number];

export const INDEX_RULE_NAMES = ["CLAUDE.md", "AGENTS.md"] as const;
export type IndexRuleName = (typeof INDEX_RULE_NAMES)[number];

export const RULE_NAMES = [...ROUTER_RULE_NAMES, ...OPTIONAL_RULE_NAMES] as const;

export const CRUCIBLE_RULES_START = "<!-- crucible-rules -->";
export const CRUCIBLE_RULES_END = "<!-- /crucible-rules -->";

const SKILLS_PREFIXES = [
  `${CURSOR_SKILLS_POSIX}/`,
  `${CLAUDE_SKILLS_POSIX}/`,
  `${AGENTS_SKILLS_POSIX}/`,
] as const;

export function isAgentTarget(value: unknown): value is AgentTarget {
  return typeof value === "string" && (AGENT_TARGETS as readonly string[]).includes(value);
}

export function resolveAgentTarget(value: unknown): AgentTarget {
  if (value === undefined || value === null || value === "") {
    return "cursor";
  }
  if (isAgentTarget(value)) {
    return value;
  }
  throw new Error(`Unknown agent target: ${String(value)}. Use cursor, claude, or other.`);
}

export function assertAgentMatchesLockfile(
  requested: AgentTarget | undefined,
  locked: AgentTarget | undefined,
): AgentTarget | undefined {
  if (requested !== undefined && locked !== undefined && requested !== locked) {
    throw new Error(`--agent ${requested} does not match lockfile agentTarget ${locked}`);
  }
  return requested ?? locked;
}

export function isIndexRuleName(name: string): name is IndexRuleName {
  return (INDEX_RULE_NAMES as readonly string[]).includes(name);
}

export function skillsTreeRelative(dest: string): string {
  const posix = posixPath(dest).replace(/^\.\/+/, "").replace(/\/+$/, "");
  for (const prefix of SKILLS_PREFIXES) {
    if (posix.startsWith(prefix)) {
      return posix.slice(prefix.length);
    }
  }
  return posix;
}

export function skillDestForTarget(target: AgentTarget, skill: CatalogSkill): string {
  if (target === "claude") {
    return posixPath(`${CLAUDE_SKILLS_POSIX}/${assertTreeRelative(skill.name)}`);
  }
  const relative = assertTreeRelative(
    skill.origin.kind === "third_party" ? skillsTreeRelative(skill.origin.dest) : skill.origin.path,
  );
  const root = target === "other" ? AGENTS_SKILLS_POSIX : CURSOR_SKILLS_POSIX;
  return posixPath(`${root}/${relative}`);
}

function assertTreeRelative(relative: string): string {
  const posix = posixPath(relative).replace(/^\.\/+/, "").replace(/\/+$/, "");
  if (!posix || posix.startsWith("/") || posix.split("/").includes("..")) {
    throw new Error(`Path escapes destination: ${relative}`);
  }
  return posix;
}

export function ruleDestForTarget(target: AgentTarget, name: string): string {
  if (isIndexRuleName(name)) {
    return indexDestForTarget(target) ?? name;
  }
  if (target === "claude") {
    return posixPath(`${CLAUDE_RULES_POSIX}/${name}.md`);
  }
  if (target === "other") {
    return posixPath(`${AGENTS_RULES_POSIX}/${name}.md`);
  }
  return posixPath(`${CURSOR_RULES_POSIX}/${name}.mdc`);
}

export function indexDestForTarget(target: AgentTarget): IndexRuleName | undefined {
  if (target === "claude") {
    return "CLAUDE.md";
  }
  if (target === "other") {
    return "AGENTS.md";
  }
  return undefined;
}

export function stripCursorFrontmatter(text: string): string {
  if (!text.startsWith("---")) {
    return text;
  }
  const endIndex = text.indexOf("\n---", 3);
  if (endIndex === -1) {
    return text;
  }
  let body = text.slice(endIndex + 4);
  if (body.startsWith("\n")) {
    body = body.slice(1);
  }
  return body;
}

export function rewriteConsumerPointers(
  text: string,
  target: AgentTarget,
  catalog: CrucibleCatalog,
): string {
  if (target === "cursor") {
    return text;
  }
  const replacements: Array<[string, string]> = [];
  for (const skill of catalog.skills) {
    const fromPath =
      skill.origin.kind === "third_party" ? skillsTreeRelative(skill.origin.dest) : skill.origin.path;
    replacements.push([`.cursor/skills/${fromPath}`, skillDestForTarget(target, skill)]);
  }
  for (const name of RULE_NAMES) {
    replacements.push([`.cursor/rules/${name}.mdc`, ruleDestForTarget(target, name)]);
  }
  replacements.sort((left, right) => right[0].length - left[0].length);
  let out = text;
  for (const [from, to] of replacements) {
    out = out.split(from).join(to);
  }
  return out;
}

export function isUtf8Text(bytes: Buffer): boolean {
  if (bytes.includes(0)) {
    return false;
  }
  return Buffer.from(bytes.toString("utf8"), "utf8").equals(bytes);
}

export function rewriteUtf8Contents(
  contents: string | Buffer,
  target: AgentTarget,
  catalog: CrucibleCatalog,
): string | Buffer {
  const bytes = typeof contents === "string" ? Buffer.from(contents, "utf8") : contents;
  if (!isUtf8Text(bytes)) {
    return contents;
  }
  return rewriteConsumerPointers(bytes.toString("utf8"), target, catalog);
}

export function rulePayload(sourceText: string, target: AgentTarget, catalog: CrucibleCatalog): string {
  const body = target === "cursor" ? sourceText : stripCursorFrontmatter(sourceText);
  return rewriteConsumerPointers(body, target, catalog);
}

export function indexBlockForTarget(target: AgentTarget): string {
  const rulesRoot = target === "other" ? AGENTS_RULES_POSIX : CLAUDE_RULES_POSIX;
  const lines = [
    CRUCIBLE_RULES_START,
    "# Crucible rules",
    "",
    "This project routes agent conventions through these files. If a listed file is missing or empty, that convention does not apply.",
    "",
    ...RULE_NAMES.map((name) => `- \`${rulesRoot}/${name}.md\``),
    CRUCIBLE_RULES_END,
  ];
  return `${lines.join("\n")}\n`;
}

export function extractIndexBlock(fileText: string): string | undefined {
  const start = fileText.indexOf(CRUCIBLE_RULES_START);
  const end = fileText.indexOf(CRUCIBLE_RULES_END);
  if (start === -1 || end === -1 || end < start) {
    return undefined;
  }
  return fileText.slice(start, end + CRUCIBLE_RULES_END.length);
}

export function upsertIndexBlock(fileText: string | undefined, block: string): string {
  const nextBlock = block.endsWith("\n") ? block.slice(0, -1) : block;
  if (fileText === undefined || fileText.trim() === "") {
    return `${nextBlock}\n`;
  }
  const start = fileText.indexOf(CRUCIBLE_RULES_START);
  const end = fileText.indexOf(CRUCIBLE_RULES_END);
  if (start === -1 || end === -1 || end < start) {
    const prefix = fileText.endsWith("\n") ? fileText : `${fileText}\n`;
    return `${prefix}${nextBlock}\n`;
  }
  return `${fileText.slice(0, start)}${nextBlock}${fileText.slice(end + CRUCIBLE_RULES_END.length)}`;
}

export function hashIndexBlock(block: string): string {
  return createHash("sha256").update(block).digest("hex");
}
