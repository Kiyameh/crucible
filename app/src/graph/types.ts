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

export type NodeStatus = "in_project" | "broken";

export interface GraphNode {
  name: string;
  description: string;
  phase: string;
  technology: string | null;
  origin: "own" | "inspired_by" | "third_party";
  pin: string | null;
  dest: string;
  status: NodeStatus;
  alwaysOn: boolean;
  dependencies: string[];
  gaps: string[];
}

export interface GraphEdge {
  from: string;
  to: string;
  gap: boolean;
}

export interface HarnessGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  offer: unknown[];
  failed: FailedThirdPartyRecord[];
}
