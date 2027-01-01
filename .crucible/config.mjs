import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export const CONFIG_DIR = ".crucible";
export const CONFIG_FILENAME = "config.json";
export const LOCKFILE_NAME = "crucible-lock.json";

const AGENT_TARGETS = ["cursor", "claude", "other"];

const PROJECT_DEFAULTS = {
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

const USER_DEFAULTS = {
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

const AGENT_DIR = {
  cursor: ".cursor",
  claude: ".claude",
  other: ".agents",
};

export function isAgentTarget(value) {
  return typeof value === "string" && AGENT_TARGETS.includes(value);
}

export function userRootForProfile(homedir, profile) {
  return path.join(homedir, AGENT_DIR[profile]);
}

export function projectOverlay(profile) {
  const defaults = PROJECT_DEFAULTS[profile];
  if (!defaults) {
    throw new Error(`Unknown profile: ${profile}. Use cursor, claude, or other.`);
  }
  return { ...defaults };
}

export function userOverlay(profile) {
  const defaults = USER_DEFAULTS[profile];
  if (!defaults) {
    throw new Error(`Unknown profile: ${profile}. Use cursor, claude, or other.`);
  }
  return { ...defaults };
}

export function overlayForKind(kind, profile) {
  return kind === "user" ? userOverlay(profile) : projectOverlay(profile);
}

export function hostProject(profile, label) {
  return { id: "host", kind: "host", label, ...projectOverlay(profile) };
}

export function userProject(profile, root) {
  return { id: "user", kind: "user", label: "User", root, ...userOverlay(profile) };
}

export function defaultConfig(profile = "cursor", options = {}) {
  const homedir = options.homedir ?? os.homedir();
  const hostLabel = options.hostLabel ?? "host";
  return {
    version: 1,
    activeProjectId: "host",
    projects: [hostProject(profile, hostLabel), userProject(profile, userRootForProfile(homedir, profile))],
  };
}

export function configPath(projectRoot) {
  return path.join(projectRoot, CONFIG_DIR, CONFIG_FILENAME);
}

export function readWhiteRoomConfigFile(projectRoot) {
  const filePath = configPath(projectRoot);
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    return undefined;
  }
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    throw new Error(`Invalid White Room config: ${filePath}`);
  }
  return parseWhiteRoomConfig(parsed, filePath);
}

export function loadWhiteRoomConfig(projectRoot, options = {}) {
  const homedir = options.homedir ?? os.homedir();
  const hostLabel = options.hostLabel;
  const loaded = readWhiteRoomConfigFile(projectRoot) ?? defaultConfig("cursor", { homedir, hostLabel });
  return ensureHostAndUser(loaded, { homedir, hostLabel });
}

export function writeWhiteRoomConfig(projectRoot, config) {
  const filePath = configPath(projectRoot);
  const parsed = parseWhiteRoomConfig(config, filePath);
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, `${JSON.stringify(parsed, null, 2)}\n`);
  return parsed;
}

export function activeProjectOf(config) {
  const project =
    config.projects.find((item) => item.id === config.activeProjectId) ??
    config.projects.find((item) => item.kind === "host");
  if (!project) {
    throw new Error("Invalid White Room config: host project is missing");
  }
  return project;
}

export function ensureHostAndUser(config, options = {}) {
  const homedir = options.homedir ?? os.homedir();
  const existingHost = config.projects.find((project) => project.kind === "host");
  const hostProfile = existingHost?.profile ?? config.projects[0]?.profile ?? "cursor";
  const host = existingHost
    ? { ...existingHost, id: "host", kind: "host", label: options.hostLabel ?? existingHost.label }
    : hostProject(hostProfile, options.hostLabel ?? "host");
  const existingUser = config.projects.find((project) => project.kind === "user");
  const user = existingUser
    ? { ...existingUser, id: "user", kind: "user", label: existingUser.label || "User" }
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

export function parseWhiteRoomConfig(value, label) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  const record = value;
  if (record.version !== 1) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  if (typeof record.activeProjectId !== "string" || !record.activeProjectId) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  if (!Array.isArray(record.projects) || record.projects.length === 0) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  const projects = record.projects.map((project, index) => parseProject(project, `${label} projects[${index}]`));
  let activeProjectId = record.activeProjectId === "local" ? "host" : record.activeProjectId;
  if (!projects.some((project) => project.id === activeProjectId)) {
    const host = projects.find((project) => project.kind === "host");
    activeProjectId = host?.id ?? projects[0].id;
  }
  return {
    version: 1,
    activeProjectId,
    projects,
  };
}

export function parseProject(value, label) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  const record = value;
  if (typeof record.id !== "string" || !record.id) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  if (!isAgentTarget(record.profile)) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  if (record.skillsLayout !== "nested" && record.skillsLayout !== "flat") {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  const kind = inferKind(record);
  const id = kind === "host" ? "host" : kind === "user" ? "user" : record.id;
  if (kind === "linked" && (id === "host" || id === "user")) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  const project = {
    id,
    kind,
    label:
      typeof record.label === "string" && record.label
        ? record.label
        : defaultLabel(kind, id, typeof record.root === "string" ? record.root : undefined),
    profile: record.profile,
    skillsRoot: assertRelativeRoot(record.skillsRoot, `${label} skillsRoot`),
    rulesRoot: assertRelativeRoot(record.rulesRoot, `${label} rulesRoot`),
    docsRoot: assertRelativeRoot(record.docsRoot, `${label} docsRoot`),
    skillsLayout: record.skillsLayout,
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

function inferKind(record) {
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

function defaultLabel(kind, id, root) {
  if (kind === "user") {
    return "User";
  }
  if (kind === "linked") {
    return root ? path.basename(root) : id;
  }
  return "host";
}

export function assertRelativeRoot(value, label) {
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

export function assertAbsoluteRoot(value, label) {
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

export function diskRootFor(project, hostRoot) {
  if (project.kind === "host") {
    return hostRoot;
  }
  return project.root ?? hostRoot;
}

export function readResolvableLockfileAgent(projectRoot) {
  const lockfilePath = path.join(projectRoot, LOCKFILE_NAME);
  if (!existsSync(lockfilePath) || !statSync(lockfilePath).isFile()) {
    return { present: false };
  }
  let parsed;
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

export function assertProfileMatchesLockfile(projectRoot, profile) {
  const locked = readResolvableLockfileAgent(projectRoot);
  if (locked.present && locked.agentTarget !== undefined && locked.agentTarget !== profile) {
    throw new Error(
      `Resolved profile ${profile} does not match lockfile agentTarget ${locked.agentTarget}`,
    );
  }
}

function isLockfileShape(value) {
  if (value === null || typeof value !== "object") {
    return false;
  }
  return Array.isArray(value.installed) && Array.isArray(value.failed);
}
