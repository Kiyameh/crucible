import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  extractIndexBlock,
  hashIndexBlock,
  indexBlockForTarget,
  indexDestForTarget,
  upsertIndexBlock,
  type AgentTarget,
} from "./agent-target.ts";
import { resolveInsideRoot } from "./paths.ts";
import type { InstalledItem, PreviewPlanItem } from "./types.ts";

export interface IndexPlan {
  name: string;
  dest: string;
  status: "new" | "changed" | "unchanged";
  nextText: string;
  contentHash: string;
  pin: string | null;
  plan: PreviewPlanItem;
}

export function planIndexItem(input: {
  cwd: string;
  agentTarget: AgentTarget;
  unmanagedDests: ReadonlySet<string>;
  pin: string | null;
}): IndexPlan | undefined {
  const dest = indexDestForTarget(input.agentTarget);
  if (!dest) {
    return undefined;
  }
  if (input.unmanagedDests.has(dest)) {
    return undefined;
  }
  const block = indexBlockForTarget(input.agentTarget);
  const destAbs = path.join(input.cwd, dest);
  const exists = existsSync(destAbs);
  const current = exists ? readFileSync(destAbs, "utf8") : undefined;
  const nextText = upsertIndexBlock(current, block);
  const nextBlock = extractIndexBlock(nextText) ?? block;
  const contentHash = hashIndexBlock(nextBlock);
  const currentBlock = current ? extractIndexBlock(current) : undefined;
  const status: IndexPlan["status"] = !exists
    ? "new"
    : currentBlock === nextBlock
      ? "unchanged"
      : "changed";
  return {
    name: dest,
    dest,
    status,
    nextText,
    contentHash,
    pin: input.pin,
    plan: { kind: "rule", name: dest, dest, status },
  };
}

export function writeIndexItem(cwd: string, item: IndexPlan): InstalledItem {
  const destAbs = resolveInsideRoot(cwd, item.dest);
  mkdirSync(path.dirname(destAbs), { recursive: true });
  writeFileSync(destAbs, item.nextText);
  return {
    kind: "rule",
    name: item.name,
    origin: "own",
    dest: item.dest,
    pin: item.pin,
    contentHash: item.contentHash,
  };
}
