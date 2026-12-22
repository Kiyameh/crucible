import path from "node:path";

export function resolveInsideRoot(root: string, relativePath: string): string {
  if (path.isAbsolute(relativePath)) {
    throw new Error(`Path escapes destination: ${relativePath}`);
  }
  const rootDir = path.resolve(root);
  const resolved = path.resolve(rootDir, relativePath);
  const relative = path.relative(rootDir, resolved);
  if (relative === "") {
    return resolved;
  }
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Path escapes destination: ${relativePath}`);
  }
  return resolved;
}
