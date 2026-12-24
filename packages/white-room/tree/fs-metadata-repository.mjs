import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseMemoryEnvelope } from "./memory-envelope.mjs";

const MEMORY_DIR = ".crucible/memory";
const ENVELOPE_FILES = {
  skills: "skills.json",
  rules: "rules.json",
  tags: "tags.json",
  categories: "categories.json",
  dependencies: "dependencies.json",
};

export function createFsMetadataRepository(projectRoot, options = {}) {
  const contentRoot = options.contentRoot ?? projectRoot;
  return {
    async hasEnvelope(kind) {
      return existsSync(envelopePath(projectRoot, kind));
    },
    async loadEnvelope(kind) {
      const filePath = envelopePath(projectRoot, kind);
      if (!existsSync(filePath)) {
        return { version: 1, records: {} };
      }
      let parsed;
      try {
        parsed = JSON.parse(readFileSync(filePath, "utf8"));
      } catch {
        throw new Error(`Invalid ${kind} memory JSON: ${filePath}`);
      }
      return parseMemoryEnvelope(parsed, kind);
    },
    async saveEnvelope(kind, envelope) {
      const parsed = parseMemoryEnvelope(envelope, kind);
      const filePath = envelopePath(projectRoot, kind);
      mkdirSync(path.dirname(filePath), { recursive: true });
      writeFileSync(filePath, `${JSON.stringify(parsed, null, 2)}\n`);
    },
    async hashFile(relativePosix) {
      const absolute = path.join(contentRoot, ...relativePosix.split("/"));
      const text = readFileSync(absolute, "utf8");
      return createHash("sha256").update(text, "utf8").digest("hex");
    },
  };
}

export function envelopePath(projectRoot, kind) {
  const filename = ENVELOPE_FILES[kind];
  if (!filename) {
    throw new Error(`Unknown memory envelope: ${kind}`);
  }
  return path.join(projectRoot, MEMORY_DIR, filename);
}
