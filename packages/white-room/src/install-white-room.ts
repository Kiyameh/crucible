import { cpSync, existsSync, rmSync, statSync } from "node:fs";
import path from "node:path";

const DEST_DIR = ".crucible";

export function installWhiteRoom(input: { packageRoot: string; target: string }): void {
  const source = path.join(input.packageRoot, "tree");
  if (!existsSync(source) || !statSync(source).isDirectory()) {
    throw new Error(`White Room tree is missing: ${source}`);
  }
  if (!existsSync(path.join(source, "serve.mjs"))) {
    throw new Error(`White Room tree is missing serve.mjs: ${source}`);
  }
  const dest = path.join(input.target, DEST_DIR);
  rmSync(dest, { recursive: true, force: true });
  cpSync(source, dest, { recursive: true });
}
