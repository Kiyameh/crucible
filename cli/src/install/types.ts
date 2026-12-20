import type { CrucibleCatalog } from "../catalog/types.ts";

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

export interface InstallHarnessInput {
  cwd: string;
  catalog: CrucibleCatalog;
  sourceRoot: string;
  skills: readonly string[];
  technologies: readonly string[];
  fetcher: ThirdPartyFetcher;
  warn?: (message: string) => void;
  installerVersion?: string;
  sourceRevision?: string;
  installStudio?: boolean;
}

export interface InstalledSkillRecord {
  name: string;
  origin: "own" | "inspired_by" | "third_party";
  pin: string | null;
  dest: string;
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
  installed: InstalledSkillRecord[];
  failed: FailedThirdPartyRecord[];
  installerVersion?: string;
  sourceRevision?: string;
}

export interface InstallHarnessResult {
  lockfile: CrucibleLockfile;
  studioInstalled: boolean;
}
