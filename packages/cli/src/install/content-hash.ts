import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

export function contentHashForPath(absPath: string): string {
  if (!existsSync(absPath)) {
    throw new Error(`Cannot hash missing path: ${absPath}`);
  }
  if (statSync(absPath).isFile()) {
    return hashSortedFileBytes([[posixPath(path.basename(absPath)), readFileSync(absPath)]]);
  }
  return hashSortedFileBytes(listFileBytes(absPath));
}

export function contentHashForFileMap(files: Record<string, string | Buffer>): string {
  const entries: Array<[string, Buffer]> = Object.entries(files).map(([relativePath, contents]) => [
    posixPath(relativePath),
    typeof contents === "string" ? Buffer.from(contents) : contents,
  ]);
  return hashSortedFileBytes(entries);
}

export function listFileBytes(root: string): Array<[string, Buffer]> {
  return listRelativeFiles(root).map((relativePath) => [
    posixPath(relativePath),
    readFileSync(path.join(root, relativePath)),
  ]);
}

export function listRelativeFiles(root: string): string[] {
  const files: string[] = [];
  function walk(dir: string): void {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (entry.isFile()) {
        files.push(path.relative(root, fullPath));
      }
    }
  }
  if (statSync(root).isDirectory()) {
    walk(root);
  }
  return files;
}

export function posixPath(value: string): string {
  return value.split(path.sep).join("/");
}

function hashSortedFileBytes(files: ReadonlyArray<readonly [string, Buffer]>): string {
  const sorted = [...files].sort(([left], [right]) => left.localeCompare(right));
  const hash = createHash("sha256");
  for (const [, bytes] of sorted) {
    hash.update(bytes);
  }
  return hash.digest("hex");
}
