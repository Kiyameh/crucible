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
  const siblingTemplate = path.join(path.dirname(packageRoot), "template");
  if (isTemplateRoot(siblingTemplate)) {
    return siblingTemplate;
  }
  return undefined;
}
