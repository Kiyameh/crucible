export interface InventorySkill {
  name: string;
  description: string;
  phase: string;
  technology: string | null;
  dependencies: string[];
  path: string;
  version?: string;
  updated?: string;
  origin?: "own" | "inspired_by" | "third_party";
  pin?: string | null;
  dest?: string;
}

export interface InventoryRule {
  filename: string;
  alwaysApply: boolean;
  globs: string[];
  headings: string[];
  body: string;
  scope: "always" | "glob" | "unscoped";
}

export interface InventoryDocRef {
  path: string;
  updated?: string;
}

export interface InventorySpecRef {
  slug: string;
  path: string;
  status?: string;
  updated?: string;
}

export interface InventoryAdrRef {
  path: string;
  title?: string;
  updated?: string;
}

export interface InventoryDocs {
  glossary: InventoryDocRef | null;
  specs: InventorySpecRef[];
  context: InventoryDocRef[];
  adr: InventoryAdrRef[];
}

export interface InventoryFailedFetch {
  name: string;
  remote: string;
  pin: string;
  dest: string;
  error: string;
}

export interface HarnessInventory {
  skills: InventorySkill[];
  rules: InventoryRule[];
  docs: InventoryDocs;
  failed: InventoryFailedFetch[];
}
