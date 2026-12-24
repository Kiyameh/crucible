import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const EMPTY_MEMORY_ENVELOPE = { version: 1, records: {} };

const DEST_DIR = ".crucible";
const MEMORY_DIR = "memory";
const SKILLS_ENVELOPE = "skills.json";
const RULES_ENVELOPE = "rules.json";
const TAGS_ENVELOPE = "tags.json";
const CATEGORIES_ENVELOPE = "categories.json";
const DEPENDENCIES_ENVELOPE = "dependencies.json";

export function installWhiteRoom(input: { packageRoot: string; target: string }): void {
  const source = path.join(input.packageRoot, "tree");
  if (!existsSync(source) || !statSync(source).isDirectory()) {
    throw new Error(`White Room tree is missing: ${source}`);
  }
  if (!existsSync(path.join(source, "serve.mjs"))) {
    throw new Error(`White Room tree is missing serve.mjs: ${source}`);
  }
  const dest = path.join(input.target, DEST_DIR);
  const memory = path.join(dest, MEMORY_DIR);
  let aside: string | undefined;
  if (existsSync(memory) && statSync(memory).isDirectory()) {
    aside = mkdtempSync(path.join(tmpdir(), "crucible-wr-memory-"));
    cpSync(memory, aside, { recursive: true });
  }
  rmSync(dest, { recursive: true, force: true });
  cpSync(source, dest, { recursive: true });
  if (aside) {
    cpSync(aside, path.join(dest, MEMORY_DIR), { recursive: true });
    rmSync(aside, { recursive: true, force: true });
  }
  writeEmptyMemoryEnvelopes(dest);
}

function writeEmptyMemoryEnvelopes(dest: string): void {
  const dir = path.join(dest, MEMORY_DIR);
  mkdirSync(dir, { recursive: true });
  const body = `${JSON.stringify(EMPTY_MEMORY_ENVELOPE, null, 2)}\n`;
  for (const name of [
    SKILLS_ENVELOPE,
    RULES_ENVELOPE,
    TAGS_ENVELOPE,
    CATEGORIES_ENVELOPE,
    DEPENDENCIES_ENVELOPE,
  ]) {
    const file = path.join(dir, name);
    if (existsSync(file)) {
      continue;
    }
    writeFileSync(file, body);
  }
}
