export type OriginKind = "own" | "inspired_by" | "third_party";

export interface OwnOrInspiredOrigin {
  kind: "own" | "inspired_by";
  path: string;
}

export interface ThirdPartyOrigin {
  kind: "third_party";
  remote: string;
  pin: string;
  dest: string;
  remotePath: string;
}

export type SkillOrigin = OwnOrInspiredOrigin | ThirdPartyOrigin;

export interface CatalogSkill {
  name: string;
  description: string;
  phase: string;
  technology: string | null;
  dependencies: readonly string[];
  origin: SkillOrigin;
}

export interface CrucibleCatalog {
  version: string;
  alwaysOnCategories: readonly string[];
  skills: CatalogSkill[];
}

export interface ThirdPartyStub {
  name: string;
  description: string;
  technology: string | null;
  phase: string;
  remote: string;
  pin: string;
  dest: string;
  remotePath: string;
}

export interface GenerateCatalogInput {
  skillsRoot: string;
  inspiredPaths: readonly string[];
  thirdPartyStubs: readonly ThirdPartyStub[];
  version?: string;
}
