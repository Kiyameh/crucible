import { readFileSync } from "node:fs";
import type { CrucibleCatalog } from "./types.ts";

export const DEFAULT_CATALOG_URL =
  "https://raw.githubusercontent.com/Kiyameh/crucible/main/cli/catalog/crucible-catalog.json";

export async function loadCatalog(
  source: string,
  fetchImpl: typeof fetch = fetch,
): Promise<CrucibleCatalog> {
  if (source.startsWith("http://") || source.startsWith("https://")) {
    const response = await fetchImpl(source);
    if (!response.ok) {
      throw new Error(`Failed to fetch catalog: ${response.status} ${response.statusText}`);
    }
    return (await response.json()) as CrucibleCatalog;
  }
  return JSON.parse(readFileSync(source, "utf8")) as CrucibleCatalog;
}
