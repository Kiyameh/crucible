import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  activeProjectOf,
  diskRootFor,
  ensureHostAndUser,
  loadWhiteRoomConfig,
  overlayForKind,
  parseProject,
  parseWhiteRoomConfig,
  writeWhiteRoomConfig,
} from "./config.mjs";
import { createFsMetadataRepository } from "./fs-metadata-repository.mjs";
import {
  acknowledgeMemory,
  applyClearTags,
  applySkillCategoryOp,
  applySkillScoreOp,
  applySkillTagOp,
  clearDependencies,
  createCategory,
  createDependency,
  createTag,
  deleteCategory,
  deleteDependency,
  deleteTag,
  listCategoryDtos,
  listDependencyDtos,
  listMemoryDtos,
  listTagDtos,
  parseDependenciesPatchBody,
  parseCategoriesPatchBody,
  parseMemoryPatchBody,
  parseTagsPatchBody,
  updateCategory,
  updateTag,
} from "./memory-http.mjs";
import { indexFilePaths, readInventory } from "./read-inventory.mjs";
import { syncArtifactMemory } from "./sync-artifact-memory.mjs";

const LOOPBACK = "127.0.0.1";
const DEFAULT_PORT = 4320;
const MIN_PORT = 1;
const MAX_PORT = 65535;
const CONFIG_METHODS = new Set(["GET", "PUT", "PATCH"]);
const PROJECTS_METHODS = new Set(["GET", "PATCH"]);
const MEMORY_METHODS = new Set(["GET", "PATCH"]);
const MEMORY_KINDS = {
  "/api/memory/skills": "skills",
  "/api/memory/rules": "rules",
};
const TEXT_HTML = "text/html; charset=utf-8";
const TEXT_PLAIN = "text/plain; charset=utf-8";
const TEXT_CSS = "text/css; charset=utf-8";
const TEXT_JS = "text/javascript; charset=utf-8";
const IMAGE_SVG = "image/svg+xml";
const FONT_WOFF2 = "font/woff2";
const FONT_WOFF = "font/woff";
const APPLICATION_JSON = "application/json; charset=utf-8";

export function parseServeArgs(argv, env = {}) {
  let port;
  let target;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--port") {
      port = parsePort(argv[index + 1], "--port");
      index += 1;
      continue;
    }
    if (arg === "--target") {
      const value = argv[index + 1];
      if (!value) {
        throw new Error("Missing --target value");
      }
      target = value;
      index += 1;
    }
  }
  if (port === undefined) {
    const fromEnv = env.CRUCIBLE_STUDIO_PORT;
    port =
      fromEnv !== undefined && fromEnv !== ""
        ? parsePort(fromEnv, "CRUCIBLE_STUDIO_PORT")
        : DEFAULT_PORT;
  }
  const parsed = { port };
  if (target) {
    parsed.target = target;
  }
  return parsed;
}

function parsePort(raw, label) {
  const port = Number(raw);
  if (!Number.isInteger(port) || port < MIN_PORT || port > MAX_PORT) {
    throw new Error(`Invalid ${label} port: ${raw}`);
  }
  return port;
}

export async function startStudioServer(options) {
  const host = LOOPBACK;
  const port = options.port;
  const projectRoot = options.projectRoot;
  const studioRoot = options.studioRoot;
  const homedir = options.homedir;
  const server = http.createServer((request, response) => {
    void handleRequest(request, response, { projectRoot, studioRoot, homedir });
  });
  await listenLoopback(server, host, port);
  const address = server.address();
  return {
    host: address.address,
    port: address.port,
    close: () => closeServer(server),
  };
}

async function handleRequest(request, response, context) {
  try {
    const url = new URL(request.url ?? "/", `http://${LOOPBACK}`);
    if (url.pathname === "/api/config") {
      await handleConfig(request, response, context);
      return;
    }
    if (url.pathname === "/api/projects") {
      await handleProjects(request, response, context);
      return;
    }
    if (url.pathname === "/api/memory/tags") {
      await handleTags(request, response, context);
      return;
    }
    if (url.pathname === "/api/memory/categories") {
      await handleCategories(request, response, context);
      return;
    }
    if (url.pathname === "/api/memory/dependencies") {
      await handleDependencies(request, response, context);
      return;
    }
    const memoryKind = MEMORY_KINDS[url.pathname];
    if (memoryKind) {
      await handleMemory(request, response, context, memoryKind);
      return;
    }
    if (request.method !== "GET") {
      response.setHeader("Allow", "GET");
      sendText(response, 405, TEXT_PLAIN, "Method not allowed");
      return;
    }
    if (url.pathname === "/api/inventory") {
      await sendInventory(response, context);
      return;
    }
    if (url.pathname === "/api/project") {
      sendProject(response, context.projectRoot);
      return;
    }
    if (url.pathname === "/api/file") {
      sendHarnessFile(response, context, url.searchParams.get("path"));
      return;
    }
    sendStudioStatic(response, context.studioRoot, url.pathname);
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    sendText(response, status, TEXT_PLAIN, error instanceof Error ? error.message : "Internal error");
  }
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.name = "HttpError";
  }
}

function configOptions(context) {
  return {
    homedir: context.homedir,
    hostLabel: readProjectName(context.projectRoot),
  };
}

function loadConfig(context) {
  return loadWhiteRoomConfig(context.projectRoot, configOptions(context));
}

async function sendInventory(response, context) {
  const config = loadConfig(context);
  const active = activeProjectOf(config);
  const diskRoot = diskRootFor(active, context.projectRoot);
  const inventory = await readInventory(diskRoot, active);
  sendText(response, 200, APPLICATION_JSON, `${JSON.stringify(inventory)}\n`);
}

async function handleMemory(request, response, context, kind) {
  const method = request.method ?? "GET";
  if (!MEMORY_METHODS.has(method)) {
    response.setHeader("Allow", "GET, PATCH");
    sendText(response, 405, TEXT_PLAIN, "Method not allowed");
    return;
  }
  const synced = await syncActiveMemory(context, kind);
  if (method === "GET") {
    const records = await listMemoryDtos(synced.repository, kind, synced.items, synced.projectId);
    sendText(response, 200, APPLICATION_JSON, `${JSON.stringify({ records })}\n`);
    return;
  }
  const raw = await readRequestBody(request);
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
  const command = parseMemoryPatchBody(kind, parsed);
  if (command.kind === "invalid") {
    throw new HttpError(400, "Invalid memory patch");
  }
  const result =
    command.op === "acknowledge"
      ? await acknowledgeMemory(synced.repository, kind, synced.items, synced.projectId, command.id)
      : command.op === "addTag" || command.op === "removeTag"
        ? await applySkillTagOp(synced.repository, synced.items, synced.projectId, command)
        : command.op === "clearTags"
          ? await applyClearTags(synced.repository, synced.items, synced.projectId, command)
          : command.op === "setCategory" || command.op === "clearCategory"
            ? await applySkillCategoryOp(synced.repository, synced.items, synced.projectId, command)
            : await applySkillScoreOp(synced.repository, synced.items, synced.projectId, command);
  if (result.kind === "missing") {
    throw new HttpError(404, "Not found");
  }
  if (result.kind === "orphan" || result.kind === "empty") {
    throw new HttpError(409, "Conflict");
  }
  sendText(response, 200, APPLICATION_JSON, `${JSON.stringify(result.record)}\n`);
}

async function handleTags(request, response, context) {
  const method = request.method ?? "GET";
  if (!MEMORY_METHODS.has(method)) {
    response.setHeader("Allow", "GET, PATCH");
    sendText(response, 405, TEXT_PLAIN, "Method not allowed");
    return;
  }
  const config = loadConfig(context);
  const active = activeProjectOf(config);
  const diskRoot = diskRootFor(active, context.projectRoot);
  const repository = createFsMetadataRepository(context.projectRoot, { contentRoot: diskRoot });
  if (method === "GET") {
    const records = await listTagDtos(repository, active.id);
    sendText(response, 200, APPLICATION_JSON, `${JSON.stringify({ records })}\n`);
    return;
  }
  const raw = await readRequestBody(request);
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
  const command = parseTagsPatchBody(parsed);
  if (command.kind === "invalid") {
    throw new HttpError(400, "Invalid memory patch");
  }
  const result =
    command.op === "createTag"
      ? await createTag(repository, active.id, command.label)
      : command.op === "updateTag"
        ? await updateTag(repository, active.id, command.id, command.label)
        : await deleteTag(repository, active.id, command.id);
  if (result.kind === "empty") {
    throw new HttpError(400, "Invalid memory patch");
  }
  if (result.kind === "duplicate") {
    throw new HttpError(409, "Conflict");
  }
  if (result.kind === "missing") {
    throw new HttpError(404, "Not found");
  }
  sendText(response, 200, APPLICATION_JSON, `${JSON.stringify(result.record)}\n`);
}

async function handleCategories(request, response, context) {
  const method = request.method ?? "GET";
  if (!MEMORY_METHODS.has(method)) {
    response.setHeader("Allow", "GET, PATCH");
    sendText(response, 405, TEXT_PLAIN, "Method not allowed");
    return;
  }
  const config = loadConfig(context);
  const active = activeProjectOf(config);
  const diskRoot = diskRootFor(active, context.projectRoot);
  const repository = createFsMetadataRepository(context.projectRoot, { contentRoot: diskRoot });
  if (method === "GET") {
    const records = await listCategoryDtos(repository, active.id);
    sendText(response, 200, APPLICATION_JSON, `${JSON.stringify({ records })}\n`);
    return;
  }
  const raw = await readRequestBody(request);
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
  const command = parseCategoriesPatchBody(parsed);
  if (command.kind === "invalid") {
    throw new HttpError(400, "Invalid memory patch");
  }
  const result =
    command.op === "createCategory"
      ? await createCategory(repository, active.id, command.label)
      : command.op === "updateCategory"
        ? await updateCategory(repository, active.id, command.id, command.label)
        : await deleteCategory(repository, active.id, command.id);
  if (result.kind === "empty") {
    throw new HttpError(400, "Invalid memory patch");
  }
  if (result.kind === "duplicate") {
    throw new HttpError(409, "Conflict");
  }
  if (result.kind === "missing") {
    throw new HttpError(404, "Not found");
  }
  sendText(response, 200, APPLICATION_JSON, `${JSON.stringify(result.record)}\n`);
}

async function handleDependencies(request, response, context) {
  const method = request.method ?? "GET";
  if (!MEMORY_METHODS.has(method)) {
    response.setHeader("Allow", "GET, PATCH");
    sendText(response, 405, TEXT_PLAIN, "Method not allowed");
    return;
  }
  const config = loadConfig(context);
  const active = activeProjectOf(config);
  const diskRoot = diskRootFor(active, context.projectRoot);
  const repository = createFsMetadataRepository(context.projectRoot, { contentRoot: diskRoot });
  if (method === "GET") {
    const records = await listDependencyDtos(repository, active.id);
    sendText(response, 200, APPLICATION_JSON, `${JSON.stringify({ records })}\n`);
    return;
  }
  const synced = await syncActiveMemory(context, "skills");
  const raw = await readRequestBody(request);
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
  const command = parseDependenciesPatchBody(parsed);
  if (command.kind === "invalid") {
    throw new HttpError(400, "Invalid memory patch");
  }
  const result =
    command.op === "createDependency"
      ? await createDependency(
          synced.repository,
          synced.items,
          synced.projectId,
          command.fromId,
          command.toId,
        )
      : command.op === "clearDependencies"
        ? await clearDependencies(synced.repository, synced.projectId, command.skillId ?? null)
        : await deleteDependency(synced.repository, synced.projectId, command.id);
  if (result.kind === "invalid") {
    throw new HttpError(400, "Invalid memory patch");
  }
  if (result.kind === "missing") {
    throw new HttpError(404, "Not found");
  }
  if (result.kind === "orphan") {
    throw new HttpError(409, "Conflict");
  }
  sendText(response, 200, APPLICATION_JSON, `${JSON.stringify(result.record)}\n`);
}

async function syncActiveMemory(context, kind) {
  const config = loadConfig(context);
  const active = activeProjectOf(config);
  const diskRoot = diskRootFor(active, context.projectRoot);
  const repository = createFsMetadataRepository(context.projectRoot, { contentRoot: diskRoot });
  const inventory = await readInventory(diskRoot, active);
  await syncArtifactMemory(repository, inventory, active.id);
  return {
    repository,
    items: kind === "skills" ? inventory.skills : inventory.rules,
    projectId: active.id,
  };
}

async function handleProjects(request, response, context) {
  const method = request.method ?? "GET";
  if (!PROJECTS_METHODS.has(method)) {
    response.setHeader("Allow", "GET, PATCH");
    sendText(response, 405, TEXT_PLAIN, "Method not allowed");
    return;
  }
  if (method === "GET") {
    sendProjects(response, loadConfig(context), context.projectRoot);
    return;
  }
  const raw = await readRequestBody(request);
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
  const current = loadConfig(context);
  const activeProjectId =
    parsed && typeof parsed === "object" && typeof parsed.activeProjectId === "string"
      ? parsed.activeProjectId
      : "";
  if (!activeProjectId) {
    throw new HttpError(400, "Invalid activeProjectId");
  }
  const next = ensureHostAndUser(
    { ...current, activeProjectId },
    configOptions(context),
  );
  writeWhiteRoomConfig(context.projectRoot, next);
  sendProjects(response, next, context.projectRoot);
}

function sendProjects(response, config, projectRoot) {
  const projects = config.projects.map((project) => ({
    id: project.id,
    kind: project.kind,
    label: project.kind === "host" ? readProjectName(projectRoot) : project.label,
  }));
  sendText(
    response,
    200,
    APPLICATION_JSON,
    `${JSON.stringify({ activeProjectId: config.activeProjectId, projects })}\n`,
  );
}

async function handleConfig(request, response, context) {
  const method = request.method ?? "GET";
  if (!CONFIG_METHODS.has(method)) {
    response.setHeader("Allow", "GET, PUT, PATCH");
    sendText(response, 405, TEXT_PLAIN, "Method not allowed");
    return;
  }
  if (method === "GET") {
    const config = loadConfig(context);
    sendText(response, 200, APPLICATION_JSON, `${JSON.stringify(config)}\n`);
    return;
  }
  const raw = await readRequestBody(request);
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
  let next;
  try {
    next = nextConfigFromBody(context, parsed);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Invalid config");
  }
  writeWhiteRoomConfig(context.projectRoot, next);
  sendText(response, 200, APPLICATION_JSON, `${JSON.stringify(next)}\n`);
}

function nextConfigFromBody(context, parsed) {
  const current = loadConfig(context);
  const options = configOptions(context);
  if (parsed && typeof parsed === "object" && typeof parsed.deleteProjectId === "string") {
    if (parsed.deleteProjectId === "host" || parsed.deleteProjectId === "user") {
      throw new Error("Cannot delete host or user");
    }
    const remaining = current.projects.filter((project) => project.id !== parsed.deleteProjectId);
    const activeProjectId =
      current.activeProjectId === parsed.deleteProjectId ? "host" : current.activeProjectId;
    return ensureHostAndUser({ version: 1, activeProjectId, projects: remaining }, options);
  }
  if (parsed && typeof parsed === "object" && parsed.addLinked && typeof parsed.addLinked === "object") {
    return addLinkedSource(current, parsed.addLinked, context.projectRoot, options);
  }
  if (parsed && typeof parsed === "object" && typeof parsed.activeProjectId === "string" && parsed.projects === undefined) {
    return ensureHostAndUser({ ...current, activeProjectId: parsed.activeProjectId }, options);
  }
  if (parsed && typeof parsed === "object" && Array.isArray(parsed.projects)) {
    const incoming = parseWhiteRoomConfig(parsed, "request body");
    const merged = incoming.projects.map((project) => applyProfileDefaults(current, project));
    const next = ensureHostAndUser(
      { version: 1, activeProjectId: incoming.activeProjectId, projects: merged },
      options,
    );
    assertProtectedSources(current, next);
    assertNoDuplicateRoots(next, context.projectRoot);
    return next;
  }
  const currentActive = activeProjectOf(current);
  const incoming = parseProject({ ...currentActive, ...parsed, id: currentActive.id }, "request body");
  const nextActive = applyProfileDefaults(current, incoming);
  return ensureHostAndUser(
    {
      version: 1,
      activeProjectId: current.activeProjectId,
      projects: current.projects.map((project) =>
        project.id === current.activeProjectId ? nextActive : project,
      ),
    },
    options,
  );
}

function addLinkedSource(current, addLinked, hostRoot, options) {
  const host = current.projects.find((project) => project.kind === "host") ?? current.projects[0];
  const label =
    typeof addLinked.label === "string" && addLinked.label ? addLinked.label : undefined;
  const root = addLinked.root;
  const profile = addLinked.profile ?? host.profile;
  const overlay = overlayForKind("linked", profile);
  const id = uniqueLinkedId(current, label, root);
  const project = parseProject(
    {
      id,
      kind: "linked",
      label: label ?? "",
      profile,
      root,
      ...overlay,
    },
    "addLinked",
  );
  const next = ensureHostAndUser(
    { version: 1, activeProjectId: current.activeProjectId, projects: [...current.projects, project] },
    options,
  );
  assertNoDuplicateRoots(next, hostRoot);
  return next;
}

function uniqueLinkedId(current, label, root) {
  const base = `linked-${(label || (typeof root === "string" ? path.basename(root) : "clone")).replace(/\s+/g, "-")}`;
  const ids = new Set(current.projects.map((project) => project.id));
  if (!ids.has(base) && base !== "host" && base !== "user") {
    return base;
  }
  let index = 2;
  while (ids.has(`${base}-${index}`)) {
    index += 1;
  }
  return `${base}-${index}`;
}

function applyProfileDefaults(current, incoming) {
  const previous = current.projects.find((project) => project.id === incoming.id);
  if (!previous || previous.profile === incoming.profile) {
    return incoming;
  }
  const overlay = overlayForKind(incoming.kind, incoming.profile);
  return {
    ...incoming,
    ...overlay,
    id: incoming.id,
    kind: incoming.kind,
    label: incoming.label,
    root: incoming.root,
  };
}

function assertProtectedSources(current, next) {
  if (!next.projects.some((project) => project.kind === "host")) {
    throw new Error("Cannot delete host");
  }
  if (!next.projects.some((project) => project.kind === "user")) {
    throw new Error("Cannot delete user");
  }
  if (current.projects.some((project) => project.kind === "host") && !next.projects.some((project) => project.id === "host")) {
    throw new Error("Cannot delete host");
  }
  if (current.projects.some((project) => project.kind === "user") && !next.projects.some((project) => project.id === "user")) {
    throw new Error("Cannot delete user");
  }
}

function assertNoDuplicateRoots(config, hostRoot) {
  const seen = new Map();
  for (const project of config.projects) {
    const diskRoot = resolveDiskRoot(diskRootFor(project, hostRoot));
    const owner = seen.get(diskRoot);
    if (owner) {
      throw new Error(`Duplicate source root: ${diskRoot}`);
    }
    seen.set(diskRoot, project.id);
  }
}

function resolveDiskRoot(diskRoot) {
  try {
    if (existsSync(diskRoot)) {
      return realpathSync(diskRoot);
    }
  } catch {
    /* missing is allowed */
  }
  return path.resolve(diskRoot);
}

function readRequestBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    request.on("data", (chunk) => {
      chunks.push(chunk);
    });
    request.on("end", () => {
      resolve(Buffer.concat(chunks).toString("utf8"));
    });
    request.on("error", reject);
  });
}

function sendProject(response, projectRoot) {
  sendText(response, 200, APPLICATION_JSON, `${JSON.stringify({ name: readProjectName(projectRoot) })}\n`);
}

function readProjectName(projectRoot) {
  const fallback = path.basename(path.resolve(projectRoot));
  const packagePath = path.join(projectRoot, "package.json");
  if (!existsSync(packagePath) || !statSync(packagePath).isFile()) {
    return fallback;
  }
  try {
    const parsed = JSON.parse(readFileSync(packagePath, "utf8"));
    if (parsed && typeof parsed.name === "string" && parsed.name.trim()) {
      return parsed.name.trim();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function sendHarnessFile(response, context, requestedPath) {
  const active = activeProjectOf(loadConfig(context));
  const prefixes = [active.skillsRoot, active.rulesRoot, active.docsRoot];
  const indexes = indexFilePaths(active);
  sendRootFile(
    response,
    diskRootFor(active, context.projectRoot),
    requestedPath,
    (posixPath) => isAllowedHarnessPath(posixPath, prefixes, indexes),
    () => TEXT_PLAIN,
  );
}

function sendStudioStatic(response, studioRoot, pathname) {
  let relative;
  try {
    relative = pathname === "/" ? "index.html" : decodeURIComponent(pathname.slice(1));
  } catch {
    sendText(response, 403, TEXT_PLAIN, "Forbidden");
    return;
  }
  const posix = toPosix(relative);
  if (posix === "memory" || posix.startsWith("memory/")) {
    sendText(response, 403, TEXT_PLAIN, "Forbidden");
    return;
  }
  sendRootFile(response, studioRoot, relative, null, contentTypeFor);
}

function sendRootFile(response, root, requestedPath, allow, contentType) {
  const resolved = resolveInsideRoot(root, requestedPath);
  if (resolved.kind !== "inside" || (allow && !allow(resolved.posix))) {
    sendText(response, 403, TEXT_PLAIN, "Forbidden");
    return;
  }
  if (!existsSync(resolved.absolute) || !statSync(resolved.absolute).isFile()) {
    sendText(response, 404, TEXT_PLAIN, "Not found");
    return;
  }
  const real = realpathInsideRoot(root, resolved.absolute);
  if (real.kind === "missing") {
    sendText(response, 404, TEXT_PLAIN, "Not found");
    return;
  }
  if (real.kind !== "inside" || (allow && !allow(real.posix))) {
    sendText(response, 403, TEXT_PLAIN, "Forbidden");
    return;
  }
  const type = contentType(real.posix);
  const body = type.startsWith("font/")
    ? readFileSync(real.absolute)
    : readFileSync(real.absolute, "utf8");
  sendText(response, 200, type, body);
}

function resolveInsideRoot(root, requestedPath) {
  if (!requestedPath || requestedPath.includes("\0") || path.isAbsolute(requestedPath)) {
    return { kind: "forbidden" };
  }
  const absolute = path.resolve(root, requestedPath);
  const relative = path.relative(root, absolute);
  if (leavesRoot(relative)) {
    return { kind: "forbidden" };
  }
  return { kind: "inside", absolute, posix: toPosix(relative) };
}

function realpathInsideRoot(root, absolute) {
  let realRoot;
  let realFile;
  try {
    realRoot = realpathSync(root);
    realFile = realpathSync(absolute);
  } catch {
    return { kind: "missing" };
  }
  const relative = path.relative(realRoot, realFile);
  if (leavesRoot(relative)) {
    return { kind: "forbidden" };
  }
  return { kind: "inside", absolute: realFile, posix: toPosix(relative) };
}

function leavesRoot(relative) {
  return relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative);
}

function toPosix(relative) {
  return relative.split(path.sep).join("/");
}

function isAllowedHarnessPath(posixPath, prefixes, indexes) {
  if (indexes.includes(posixPath)) {
    return true;
  }
  return prefixes.some((prefix) => posixPath === prefix || posixPath.startsWith(`${prefix}/`));
}

function contentTypeFor(posixPath) {
  if (posixPath.endsWith(".html")) {
    return TEXT_HTML;
  }
  if (posixPath.endsWith(".css")) {
    return TEXT_CSS;
  }
  if (posixPath.endsWith(".js") || posixPath.endsWith(".mjs")) {
    return TEXT_JS;
  }
  if (posixPath.endsWith(".svg")) {
    return IMAGE_SVG;
  }
  if (posixPath.endsWith(".woff2")) {
    return FONT_WOFF2;
  }
  if (posixPath.endsWith(".woff")) {
    return FONT_WOFF;
  }
  return TEXT_PLAIN;
}

function sendText(response, status, contentType, body) {
  response.statusCode = status;
  response.setHeader("Content-Type", contentType);
  response.end(body);
}

function listenLoopback(server, host, port) {
  return new Promise((resolve, reject) => {
    const onError = (error) => {
      if (error.code === "EADDRINUSE") {
        reject(new Error(`Port ${port} is already in use`));
        return;
      }
      reject(error);
    };
    server.once("error", onError);
    server.listen({ host, port }, () => {
      server.off("error", onError);
      resolve();
    });
  });
}

function closeServer(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

function isMainModule() {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  return fileURLToPath(import.meta.url) === path.resolve(entry);
}

if (isMainModule()) {
  const args = parseServeArgs(process.argv.slice(2), process.env);
  const studioRoot = path.dirname(fileURLToPath(import.meta.url));
  const projectRoot = args.target ? path.resolve(args.target) : path.dirname(studioRoot);
  startStudioServer({ port: args.port, projectRoot, studioRoot })
    .then((started) => {
      console.log(`Crucible http://${started.host}:${started.port}`);
    })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    });
}
