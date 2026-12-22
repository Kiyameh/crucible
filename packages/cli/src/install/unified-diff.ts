import { posixPath } from "./content-hash.ts";

export function unifiedDiff(oldPath: string, newPath: string, oldText: string, newText: string): string {
  const oldLines = splitLines(oldText);
  const newLines = splitLines(newText);
  const lines = [
    `--- a/${posixPath(oldPath)}`,
    `+++ b/${posixPath(newPath)}`,
    `@@ -1,${oldLines.length} +1,${newLines.length} @@`,
  ];
  for (const line of oldLines) {
    lines.push(`-${line}`);
  }
  for (const line of newLines) {
    lines.push(`+${line}`);
  }
  return lines.join("\n");
}

export function unifiedDiffForTrees(
  destLabel: string,
  sourceLabel: string,
  destFiles: Record<string, string>,
  sourceFiles: Record<string, string>,
): string {
  const paths = [...new Set([...Object.keys(destFiles), ...Object.keys(sourceFiles)])].sort((left, right) =>
    left.localeCompare(right),
  );
  const chunks: string[] = [];
  for (const relativePath of paths) {
    const oldText = destFiles[relativePath];
    const newText = sourceFiles[relativePath];
    if (oldText === newText) {
      continue;
    }
    chunks.push(
      unifiedDiff(
        `${destLabel}/${relativePath}`,
        `${sourceLabel}/${relativePath}`,
        oldText ?? "",
        newText ?? "",
      ),
    );
  }
  return chunks.join("\n");
}

function splitLines(text: string): string[] {
  if (text === "") {
    return [];
  }
  return text.split("\n");
}
