import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateCatalog } from "./catalog/generate-catalog.ts";
import { INSPIRED_BY_PATHS } from "./catalog/inspired-paths.ts";
import type { ThirdPartyStub } from "./catalog/types.ts";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.resolve(packageRoot, "../..");
const skillsRoot = path.join(repoRoot, "packages", "harness", "agents", "skills");
const stubsPath = path.join(packageRoot, "catalog", "third-party.json");
const outputPath = path.join(packageRoot, "catalog", "crucible-catalog.json");

const parsedStubs: unknown = JSON.parse(readFileSync(stubsPath, "utf8"));
const thirdPartyStubs = parseThirdPartyStubs(parsedStubs);
const catalog = generateCatalog({
  skillsRoot,
  inspiredPaths: INSPIRED_BY_PATHS,
  thirdPartyStubs,
  version: "1",
});

mkdirSync(path.dirname(outputPath), { recursive: true });
writeFileSync(outputPath, `${JSON.stringify(catalog, null, 2)}\n`);
process.stdout.write(`Wrote ${catalog.skills.length} skills to ${outputPath}\n`);

function parseThirdPartyStubs(value: unknown): ThirdPartyStub[] {
  if (!Array.isArray(value)) {
    throw new Error("Invalid third-party stubs: expected an array");
  }
  return value.map((item, index) => parseThirdPartyStub(item, index));
}

function parseThirdPartyStub(value: unknown, index: number): ThirdPartyStub {
  if (!isRecord(value)) {
    throw new Error(`Invalid third-party stubs: stub[${index}] is not an object`);
  }
  if (typeof value.name !== "string") {
    throw new Error(`Invalid third-party stubs: stub[${index}] missing name`);
  }
  if (typeof value.description !== "string") {
    throw new Error(`Invalid third-party stubs: stub[${index}] missing description`);
  }
  if (value.technology !== null && typeof value.technology !== "string") {
    throw new Error(`Invalid third-party stubs: stub[${index}] missing technology`);
  }
  if (typeof value.phase !== "string") {
    throw new Error(`Invalid third-party stubs: stub[${index}] missing phase`);
  }
  if (typeof value.remote !== "string") {
    throw new Error(`Invalid third-party stubs: stub[${index}] missing remote`);
  }
  if (typeof value.pin !== "string") {
    throw new Error(`Invalid third-party stubs: stub[${index}] missing pin`);
  }
  if (typeof value.dest !== "string") {
    throw new Error(`Invalid third-party stubs: stub[${index}] missing dest`);
  }
  if (typeof value.remotePath !== "string") {
    throw new Error(`Invalid third-party stubs: stub[${index}] missing remotePath`);
  }

  const stub = {
    name: value.name,
    description: value.description,
    technology: value.technology,
    phase: value.phase,
    remote: value.remote,
    pin: value.pin,
    dest: value.dest,
    remotePath: value.remotePath,
  } satisfies ThirdPartyStub;
  return stub;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
