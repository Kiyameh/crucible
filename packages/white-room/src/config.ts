import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { isAgentTarget, type AgentTarget } from "./parse-args.ts";

export const CONFIG_DIR = ".crucible";
export const CONFIG_FILENAME = "config.json";
export const LOCKFILE_NAME = "crucible-lock.json";

export type SkillsLayout = "nested" | "flat";
export type ProjectKind = "host" | "user" | "linked";

export interface WhiteRoomProject {
  id: string;
  kind: ProjectKind;
  label: string;
  profile: AgentTarget;
  skillsRoot: string;
  rulesRoot: string;
  docsRoot: string;
  skillsLayout: SkillsLayout;
  indexFile?: string;
  root?: string;
}

export interface WhiteRoomConfig {
  version: 1;
  activeProjectId: string;
  projects: WhiteRoomProject[];
}

export interface ConfigLoadOptions {
  homedir?: string;
  hostLabel?: string;
}

const PROJECT_DEFAULTS: Record<AgentTarget, Omit<WhiteRoomProject, "id" | "kind" | "label">> = {
  cursor: {
    profile: "cursor",
    skillsRoot: ".cursor/skills",
    rulesRoot: ".cursor/rules",
    docsRoot: "docs",
    skillsLayout: "nested",
  },
  claude: {
    profile: "claude",
    skillsRoot: ".claude/skills",
    rulesRoot: ".claude/rules",
    docsRoot: "docs",
    skillsLayout: "flat",
    indexFile: "CLAUDE.md",
  },
  other: {
    profile: "other",
    skillsRoot: ".agents/skills",
    rulesRoot: ".agents/rules",
    docsRoot: "docs",
    skillsLayout: "nested",
    indexFile: "AGENTS.md",
  },
};

const USER_DEFAULTS: Record<AgentTarget, Omit<WhiteRoomProject, "id" | "kind" | "label" | "root">> = {
  cursor: {
    profile: "cursor",
    skillsRoot: "skills",
    rulesRoot: "rules",
    docsRoot: "docs",
    skillsLayout: "nested",
  },
  claude: {
    profile: "claude",
    skillsRoot: "skills",
    rulesRoot: "rules",
    docsRoot: "docs",
    skillsLayout: "flat",
    indexFile: "CLAUDE.md",
  },
  other: {
    profile: "other",
    skillsRoot: "skills",
    rulesRoot: "rules",
    docsRoot: "docs",
    skillsLayout: "nested",
    indexFile: "AGENTS.md",
  },
};

const AGENT_DIR: Record<AgentTarget, string> = {
  cursor: ".cursor",
  claude: ".claude",
  other: ".agents",
};

export function userRootForProfile(homedir: string, profile: AgentTarget): string {
  return path.join(homedir, AGENT_DIR[profile]);
}

export function projectOverlay(profile: AgentTarget): Omit<WhiteRoomProject, "id" | "kind" | "label"> {
  return { ...PROJECT_DEFAULTS[profile] };
}

export function userOverlay(profile: AgentTarget): Omit<WhiteRoomProject, "id" | "kind" | "label" | "root"> {
  return { ...USER_DEFAULTS[profile] };
}

export function overlayForKind(
  kind: ProjectKind,
  profile: AgentTarget,
): Omit<WhiteRoomProject, "id" | "kind" | "label" | "root"> {
  return kind === "user" ? userOverlay(profile) : projectOverlay(profile);
}

export function hostProject(profile: AgentTarget, label: string): WhiteRoomProject {
  return { id: "host", kind: "host", label, ...PROJECT_DEFAULTS[profile] };
}

export function userProject(profile: AgentTarget, root: string): WhiteRoomProject {
  return { id: "user", kind: "user", label: "User", root, ...USER_DEFAULTS[profile] };
}

export function defaultConfig(
  profile: AgentTarget = "cursor",
  options: ConfigLoadOptions = {},
): WhiteRoomConfig {
  const homedir = options.homedir ?? os.homedir();
  const hostLabel = options.hostLabel ?? "host";
  return {
    version: 1,
    activeProjectId: "host",
    projects: [hostProject(profile, hostLabel), userProject(profile, userRootForProfile(homedir, profile))],
  };
}

export function configPath(projectRoot: string): string {
  return path.join(projectRoot, CONFIG_DIR, CONFIG_FILENAME);
}

export function readWhiteRoomConfigFile(projectRoot: string): WhiteRoomConfig | undefined {
  const filePath = configPath(projectRoot);
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    throw new Error(`Invalid White Room config: ${filePath}`);
  }
  return parseWhiteRoomConfig(parsed, filePath);
}

export function loadWhiteRoomConfig(projectRoot: string, options: ConfigLoadOptions = {}): WhiteRoomConfig {
  const homedir = options.homedir ?? os.homedir();
  const loadOptions: ConfigLoadOptions = options.hostLabel
    ? { homedir, hostLabel: options.hostLabel }
    : { homedir };
  const loaded = readWhiteRoomConfigFile(projectRoot) ?? defaultConfig("cursor", loadOptions);
  return ensureHostAndUser(loaded, loadOptions);
}

export function writeWhiteRoomConfig(projectRoot: string, config: WhiteRoomConfig): WhiteRoomConfig {
  const filePath = configPath(projectRoot);
  const parsed = parseWhiteRoomConfig(config, filePath);
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, `${JSON.stringify(parsed, null, 2)}\n`);
  return parsed;
}

export function activeProjectOf(config: WhiteRoomConfig): WhiteRoomProject {
  const project =
    config.projects.find((item) => item.id === config.activeProjectId) ??
    config.projects.find((item) => item.kind === "host");
  if (!project) {
    throw new Error("Invalid White Room config: host project is missing");
  }
  return project;
}

export function ensureHostAndUser(config: WhiteRoomConfig, options: ConfigLoadOptions): WhiteRoomConfig {
  const homedir = options.homedir ?? os.homedir();
  const existingHost = config.projects.find((project) => project.kind === "host");
  const hostProfile = existingHost?.profile ?? config.projects[0]?.profile ?? "cursor";
  const host = existingHost
    ? { ...existingHost, id: "host", kind: "host" as const, label: options.hostLabel ?? existingHost.label }
    : hostProject(hostProfile, options.hostLabel ?? "host");
  const existingUser = config.projects.find((project) => project.kind === "user");
  const user = existingUser
    ? { ...existingUser, id: "user", kind: "user" as const, label: existingUser.label || "User" }
    : userProject(host.profile, userRootForProfile(homedir, host.profile));
  const linked = config.projects
    .filter((project) => project.kind === "linked")
    .slice()
    .sort((left, right) => left.label.localeCompare(right.label));
  const projects = [host, user, ...linked];
  let activeProjectId = config.activeProjectId === "local" ? "host" : config.activeProjectId;
  if (!projects.some((project) => project.id === activeProjectId)) {
    activeProjectId = "host";
  }
  return { version: 1, activeProjectId, projects };
}

export function parseWhiteRoomConfig(value: unknown, label: string): WhiteRoomConfig {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  const record = value as Record<string, unknown>;
  if (record.version !== 1) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  if (typeof record.activeProjectId !== "string" || !record.activeProjectId) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  if (!Array.isArray(record.projects) || record.projects.length === 0) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  const projects = record.projects.map((project, index) =>
    parseProject(project, `${label} projects[${index}]`),
  );
  let activeProjectId = record.activeProjectId === "local" ? "host" : record.activeProjectId;
  if (!projects.some((project) => project.id === activeProjectId)) {
    const host = projects.find((project) => project.kind === "host");
    activeProjectId = host?.id ?? projects[0]?.id ?? "host";
  }
  return {
    version: 1,
    activeProjectId,
    projects,
  };
}

export function parseProject(value: unknown, label: string): WhiteRoomProject {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || !record.id) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  if (!isAgentTarget(record.profile)) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  if (record.skillsLayout !== "nested" && record.skillsLayout !== "flat") {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  const skillsLayout: SkillsLayout = record.skillsLayout;
  const kind = inferKind(record);
  const id = kind === "host" ? "host" : kind === "user" ? "user" : record.id;
  if (kind === "linked" && (id === "host" || id === "user")) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  const overlay = {
    skillsRoot: assertRelativeRoot(record.skillsRoot, `${label} skillsRoot`),
    rulesRoot: assertRelativeRoot(record.rulesRoot, `${label} rulesRoot`),
    docsRoot: assertRelativeRoot(record.docsRoot, `${label} docsRoot`),
    skillsLayout,
  };
  const labelValue =
    typeof record.label === "string" && record.label
      ? record.label
      : defaultLabel(kind, id, typeof record.root === "string" ? record.root : undefined);
  const project: WhiteRoomProject = {
    id,
    kind,
    label: labelValue,
    profile: record.profile,
    ...overlay,
  };
  if (record.indexFile !== undefined) {
    if (typeof record.indexFile !== "string" || !record.indexFile) {
      throw new Error(`Invalid White Room config: ${label}`);
    }
    project.indexFile = record.indexFile;
  }
  if (kind === "user" || kind === "linked") {
    project.root = assertAbsoluteRoot(record.root, `${label} root`);
  }
  return project;
}

function inferKind(record: Record<string, unknown>): ProjectKind {
  if (record.kind === "host" || record.kind === "user" || record.kind === "linked") {
    return record.kind;
  }
  if (record.kind !== undefined) {
    throw new Error("Invalid White Room config: kind");
  }
  if (record.id === "user") {
    return "user";
  }
  return "host";
}

function defaultLabel(kind: ProjectKind, id: string, root: string | undefined): string {
  if (kind === "user") {
    return "User";
  }
  if (kind === "linked") {
    return root ? path.basename(root) : id;
  }
  return "host";
}

export function assertRelativeRoot(value: unknown, label: string): string {
  if (typeof value !== "string" || value === "") {
    throw new Error(`Invalid ${label}: must be a relative posix path`);
  }
  const posix = value.split(path.sep).join("/");
  if (posix !== value || posix.startsWith("/") || posix.startsWith("\\") || /^[A-Za-z]:/.test(posix)) {
    throw new Error(`Invalid ${label}: must be a relative posix path`);
  }
  if (posix.split("/").includes("..")) {
    throw new Error(`Invalid ${label}: must not contain ..`);
  }
  return posix;
}

export function assertAbsoluteRoot(value: unknown, label: string): string {
  if (typeof value !== "string" || value === "" || value.includes("\0")) {
    throw new Error(`Invalid ${label}: must be an absolute path`);
  }
  if (!path.isAbsolute(value)) {
    throw new Error(`Invalid ${label}: must be an absolute path`);
  }
  if (existsSync(value)) {
    const resolved = realpathSync(value);
    if (statSync(resolved).isFile()) {
      throw new Error(`Invalid ${label}: must not be a file`);
    }
  }
  return value;
}

export function diskRootFor(project: WhiteRoomProject, hostRoot: string): string {
  if (project.kind === "host") {
    return hostRoot;
  }
  return project.root ?? hostRoot;
}

export function readResolvableLockfileAgent(
  projectRoot: string,
): { present: false } | { present: true; agentTarget?: AgentTarget } {
  const lockfilePath = path.join(projectRoot, LOCKFILE_NAME);
  if (!existsSync(lockfilePath) || !statSync(lockfilePath).isFile()) {
    return { present: false };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(lockfilePath, "utf8"));
  } catch {
    throw new Error(`Invalid harness lockfile: ${lockfilePath}`);
  }
  if (!isLockfileShape(parsed)) {
    throw new Error(`Invalid harness lockfile: ${lockfilePath}`);
  }
  if (parsed.agentTarget === undefined || parsed.agentTarget === null || parsed.agentTarget === "") {
    return { present: true, agentTarget: "cursor" };
  }
  if (isAgentTarget(parsed.agentTarget)) {
    return { present: true, agentTarget: parsed.agentTarget };
  }
  return { present: true };
}

export function assertProfileMatchesLockfile(projectRoot: string, profile: AgentTarget): void {
  const locked = readResolvableLockfileAgent(projectRoot);
  if (locked.present && locked.agentTarget !== undefined && locked.agentTarget !== profile) {
    throw new Error(
      `Resolved profile ${profile} does not match lockfile agentTarget ${locked.agentTarget}`,
    );
  }
}

function isLockfileShape(
  value: unknown,
): value is { installed: unknown[]; failed: unknown[]; agentTarget?: unknown } {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const record = value as Record<string, unknown>;
  return Array.isArray(record.installed) && Array.isArray(record.failed);
}
