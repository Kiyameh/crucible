import path from "node:path";
import { isTemplateRoot } from "../template-layout.ts";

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
  const siblingHarness = path.join(path.dirname(packageRoot), "harness");
  if (isTemplateRoot(siblingHarness)) {
    return siblingHarness;
  }
  return undefined;
}
