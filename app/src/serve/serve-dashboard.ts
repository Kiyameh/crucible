import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { loadCatalogFile } from "../catalog/load-catalog.ts";
import { buildHarnessGraph } from "../graph/build-graph.ts";
import { hasLockfile } from "../graph/read-lockfile.ts";

const HOST = "127.0.0.1";

export interface ServeDashboardInput {
  target: string;
  packageRoot: string;
  port: number;
  force: boolean;
  catalogPath?: string;
}

export interface DashboardServer {
  url: string;
  close: () => Promise<void>;
}

export async function serveDashboard(input: ServeDashboardInput): Promise<DashboardServer> {
  if (!input.force && !hasLockfile(input.target)) {
    throw new Error("crucible-lock.json is required. Install the harness first.");
  }

  const catalogPath = input.catalogPath ?? defaultCatalogPath(input.packageRoot);
  const uiRoot = defaultUiRoot(input.packageRoot);

  const server = createServer((request, response) => {
    void handleRequest(request, response, input.target, catalogPath, uiRoot);
  });

  await listen(server, input.port);

  return {
    url: `http://${HOST}:${input.port}`,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      }),
  };
}

async function handleRequest(
  request: IncomingMessage,
  response: ServerResponse,
  target: string,
  catalogPath: string,
  uiRoot: string,
): Promise<void> {
  const url = new URL(request.url ?? "/", `http://${HOST}`);
  if (request.method !== "GET") {
    send(response, 405, "text/plain; charset=utf-8", "Method not allowed");
    return;
  }

  if (url.pathname === "/api/graph") {
    try {
      const catalog = loadCatalogFile(catalogPath);
      const graph = buildHarnessGraph({ projectRoot: target, catalog });
      send(response, 200, "application/json; charset=utf-8", `${JSON.stringify(graph)}\n`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      send(response, 500, "application/json; charset=utf-8", `${JSON.stringify({ error: message })}\n`);
    }
    return;
  }

  const relative = url.pathname === "/" ? "index.html" : url.pathname.replace(/^\/+/, "");
  const filePath = safeJoin(uiRoot, relative);
  if (!filePath || !existsSync(filePath) || !statSync(filePath).isFile()) {
    send(response, 404, "text/plain; charset=utf-8", "Not found");
    return;
  }
  send(response, 200, contentType(filePath), readFileSync(filePath));
}

function defaultCatalogPath(packageRoot: string): string {
  const fromPackage = path.join(packageRoot, "catalog", "crucible-catalog.json");
  if (existsSync(fromPackage)) {
    return fromPackage;
  }
  return path.join(packageRoot, "dist", "catalog", "crucible-catalog.json");
}

function defaultUiRoot(packageRoot: string): string {
  const fromPackage = path.join(packageRoot, "ui");
  if (existsSync(fromPackage)) {
    return fromPackage;
  }
  return path.join(packageRoot, "dist", "ui");
}

function safeJoin(root: string, relative: string): string | undefined {
  const resolved = path.resolve(root, relative);
  const normalizedRoot = path.resolve(root);
  if (resolved !== normalizedRoot && !resolved.startsWith(`${normalizedRoot}${path.sep}`)) {
    return undefined;
  }
  return resolved;
}

function contentType(filePath: string): string {
  if (filePath.endsWith(".html")) {
    return "text/html; charset=utf-8";
  }
  if (filePath.endsWith(".css")) {
    return "text/css; charset=utf-8";
  }
  if (filePath.endsWith(".js")) {
    return "text/javascript; charset=utf-8";
  }
  return "application/octet-stream";
}

function send(
  response: ServerResponse,
  status: number,
  type: string,
  body: string | Buffer,
): void {
  response.writeHead(status, { "content-type": type });
  response.end(body);
}

function listen(server: ReturnType<typeof createServer>, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    server.once("error", (error: NodeJS.ErrnoException) => {
      if (error.code === "EADDRINUSE") {
        reject(new Error(`Port ${port} is already in use`));
        return;
      }
      reject(error);
    });
    server.listen(port, HOST, () => {
      resolve();
    });
  });
}
