import path from "node:path";
import { fileURLToPath } from "node:url";

export function resolvePackageRoot(moduleUrl: string): string {
  const dir = path.dirname(fileURLToPath(moduleUrl));
  const base = path.basename(dir);
  if (base === "dist" || base === "src") {
    return path.resolve(dir, "..");
  }
  return dir;
}
