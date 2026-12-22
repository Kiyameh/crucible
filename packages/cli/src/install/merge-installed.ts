import type { InstalledItem } from "./types.ts";

export function mergeByDest(items: readonly InstalledItem[]): Map<string, InstalledItem> {
  const map = new Map<string, InstalledItem>();
  for (const item of items) {
    map.set(item.dest, item);
  }
  return map;
}

export function mergeInstalled(previous: Map<string, InstalledItem>, thisRun: InstalledItem[]): InstalledItem[] {
  const merged = new Map(previous);
  for (const item of thisRun) {
    merged.set(item.dest, item);
  }
  return [...merged.values()].sort((left, right) => left.dest.localeCompare(right.dest));
}
