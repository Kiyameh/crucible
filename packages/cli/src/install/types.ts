import type { CrucibleCatalog } from "../catalog/types.ts";
import type { AgentTarget } from "./agent-target.ts";

export type { AgentTarget };

export interface FetchedSkillTree {
  files: Record<string, string | Buffer>;
}

export interface ThirdPartyFetcher {
  fetchSkill(request: {
    name: string;
    remote: string;
    pin: string;
    remotePath: string;
  }): Promise<FetchedSkillTree>;
}

export type ItemKind = "skill" | "rule" | "doc";

export interface InstalledItem {
  kind: ItemKind;
  name: string;
  origin: "own" | "inspired_by" | "third_party";
  dest: string;
  pin: string | null;
  contentHash: string;
}

export interface FailedThirdPartyRecord {
  name: string;
  remote: string;
  pin: string;
  dest: string;
  error: string;
}

export interface CrucibleLockfile {
  catalogVersion: string;
  installerVersion?: string;
  sourceRevision?: string;
  agentTarget?: AgentTarget;
  installed: InstalledItem[];
  failed: FailedThirdPartyRecord[];
}

export type PlanStatus = "new" | "changed" | "unchanged";

export interface PreviewPlanItem {
  kind: "skill" | "rule";
  name: string;
  dest: string;
  status: PlanStatus;
  diff?: string;
}

export interface PreviewDecision {
  accepted: boolean;
  selected: readonly string[];
}

export type PreviewChoice<T> = { cancelled: true } | { cancelled: false; value: T };

export interface PreviewPort {
  reviewPlan(items: readonly PreviewPlanItem[]): Promise<PreviewChoice<PreviewDecision>>;
}

export interface OrphanItem {
  kind: ItemKind;
  name: string;
  dest: string;
}

export interface InstallHarnessInput {
  cwd: string;
  catalog: CrucibleCatalog;
  sourceRoot: string;
  agentTarget?: AgentTarget;
  skills: readonly string[];
  technologies: readonly string[];
  rules?: readonly string[];
  docs?: readonly string[];
  fetcher: ThirdPartyFetcher;
  warn?: (message: string) => void;
  installerVersion?: string;
  sourceRevision?: string;
  yes?: boolean;
  isTty?: boolean;
  preview?: PreviewPort;
  previousLockfile?: CrucibleLockfile | null;
  unmanagedDests?: ReadonlySet<string>;
}

export interface InstallHarnessResult {
  lockfile: CrucibleLockfile;
}

/** @deprecated Use InstalledItem. Kept as an alias for callers that still name skill records. */
export type InstalledSkillRecord = InstalledItem;
