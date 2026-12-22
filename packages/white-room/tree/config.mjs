import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

export const CONFIG_DIR = ".crucible";
export const CONFIG_FILENAME = "config.json";
export const LOCKFILE_NAME = "crucible-lock.json";

const AGENT_TARGETS = ["cursor", "claude", "other"];

const PROFILE_DEFAULTS = {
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

export function isAgentTarget(value) {
  return typeof value === "string" && AGENT_TARGETS.includes(value);
}

export function profileOverlay(profile) {
  const defaults = PROFILE_DEFAULTS[profile];
  if (!defaults) {
    throw new Error(`Unknown profile: ${profile}. Use cursor, claude, or other.`);
  }
  return { id: "local", ...defaults };
}

export function defaultConfig(profile = "cursor") {
  return {
    version: 1,
    activeProjectId: "local",
    projects: [profileOverlay(profile)],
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

export function loadWhiteRoomConfig(projectRoot) {
  return readWhiteRoomConfigFile(projectRoot) ?? defaultConfig("cursor");
}

export function writeWhiteRoomConfig(projectRoot, config) {
  const filePath = configPath(projectRoot);
  const parsed = parseWhiteRoomConfig(config, filePath);
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, `${JSON.stringify(parsed, null, 2)}\n`);
  return parsed;
}

export function activeProjectOf(config) {
  const project = config.projects.find((item) => item.id === config.activeProjectId);
  if (!project) {
    throw new Error(`Invalid White Room config: active project ${config.activeProjectId} is missing`);
  }
  return project;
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
  if (!projects.some((project) => project.id === record.activeProjectId)) {
    throw new Error(`Invalid White Room config: ${label}`);
  }
  return {
    version: 1,
    activeProjectId: record.activeProjectId,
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
  const project = {
    id: record.id,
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
  return project;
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
