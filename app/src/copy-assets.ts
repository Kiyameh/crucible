import { cpSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const distRoot = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(distRoot, "..");

mkdirSync(path.join(distRoot, "ui"), { recursive: true });
mkdirSync(path.join(distRoot, "catalog"), { recursive: true });
cpSync(path.join(packageRoot, "ui"), path.join(distRoot, "ui"), { recursive: true });
cpSync(
  path.join(packageRoot, "catalog", "crucible-catalog.json"),
  path.join(distRoot, "catalog", "crucible-catalog.json"),
);
