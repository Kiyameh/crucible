import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateCatalog } from "./catalog/generate-catalog.ts";
import { INSPIRED_BY_PATHS } from "./catalog/inspired-paths.ts";
import type { ThirdPartyStub } from "./catalog/types.ts";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.resolve(packageRoot, "..");
const skillsRoot = path.join(repoRoot, ".cursor", "skills");
const stubsPath = path.join(packageRoot, "catalog", "third-party.json");
const outputPath = path.join(packageRoot, "catalog", "crucible-catalog.json");

const thirdPartyStubs = JSON.parse(readFileSync(stubsPath, "utf8")) as ThirdPartyStub[];
const catalog = generateCatalog({
  skillsRoot,
  inspiredPaths: INSPIRED_BY_PATHS,
  thirdPartyStubs,
  version: "1",
});

mkdirSync(path.dirname(outputPath), { recursive: true });
writeFileSync(outputPath, `${JSON.stringify(catalog, null, 2)}\n`);
process.stdout.write(`Wrote ${catalog.skills.length} skills to ${outputPath}\n`);
