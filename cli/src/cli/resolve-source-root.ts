import { existsSync } from "node:fs";
import path from "node:path";

const SKILLS_RELATIVE_PATH = path.join(".cursor", "skills");

export function resolveSourceRoot(
  sourceFlag: string | undefined,
  packageRoot: string,
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  if (sourceFlag) {
    return path.resolve(sourceFlag);
  }
  if (env.CRUCIBLE_SOURCE) {
    return path.resolve(env.CRUCIBLE_SOURCE);
  }
  const candidates = [packageRoot, path.dirname(packageRoot)];
  return candidates.find((candidate) => existsSync(path.join(candidate, SKILLS_RELATIVE_PATH)));
}
