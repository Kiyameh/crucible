import { cpSync, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import path from "node:path";
import { hasLockfile } from "../graph/read-lockfile.ts";

export const DASHBOARD_DEST = path.join(".crucible", "dashboard");

export interface InstallDashboardInput {
  target: string;
  packageRoot: string;
}

export function installDashboard(input: InstallDashboardInput): string {
  if (!hasLockfile(input.target)) {
    throw new Error("crucible-lock.json is required. Install the harness first.");
  }

  const dest = path.join(input.target, DASHBOARD_DEST);
  const runtimeRoot = resolveInstallRuntime(input.packageRoot);
  const uiRoot = resolveAssetRoot(input.packageRoot, runtimeRoot, "ui");
  const catalogFile = resolveCatalogFile(input.packageRoot, runtimeRoot);

  if (!existsSync(path.join(runtimeRoot, "cli.js"))) {
    throw new Error("Dashboard runtime is missing. Build the app package first.");
  }
  if (!existsSync(uiRoot)) {
    throw new Error("Dashboard UI is missing. Build the app package first.");
  }
  if (!existsSync(catalogFile)) {
    throw new Error("Dashboard catalog is missing. Generate the catalog first.");
  }

  mkdirSync(path.dirname(dest), { recursive: true });
  const staging = `${dest}.tmp`;
  rmSync(staging, { recursive: true, force: true });
  try {
    cpSync(runtimeRoot, staging, { recursive: true });
    cpSync(uiRoot, path.join(staging, "ui"), { recursive: true });
    mkdirSync(path.join(staging, "catalog"), { recursive: true });
    cpSync(catalogFile, path.join(staging, "catalog", "crucible-catalog.json"));
    rmSync(dest, { recursive: true, force: true });
    renameSync(staging, dest);
  } catch (error) {
    rmSync(staging, { recursive: true, force: true });
    throw error;
  }

  return dest;
}

function resolveInstallRuntime(packageRoot: string): string {
  const distCli = path.join(packageRoot, "dist", "cli.js");
  if (existsSync(distCli)) {
    return path.join(packageRoot, "dist");
  }
  return packageRoot;
}

function resolveAssetRoot(packageRoot: string, runtimeRoot: string, name: string): string {
  const fromPackage = path.join(packageRoot, name);
  if (existsSync(fromPackage)) {
    return fromPackage;
  }
  return path.join(runtimeRoot, name);
}

function resolveCatalogFile(packageRoot: string, runtimeRoot: string): string {
  const fromPackage = path.join(packageRoot, "catalog", "crucible-catalog.json");
  if (existsSync(fromPackage)) {
    return fromPackage;
  }
  return path.join(runtimeRoot, "catalog", "crucible-catalog.json");
}
