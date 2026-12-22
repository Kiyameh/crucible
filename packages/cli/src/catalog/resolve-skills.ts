export interface SkillDependencyNode {
  name: string;
  dependencies: readonly string[];
}

export function assertDeclaredDependenciesExist(skills: readonly SkillDependencyNode[]): void {
  const names = new Set(skills.map((skill) => skill.name));
  for (const skill of skills) {
    for (const dependency of skill.dependencies) {
      if (!names.has(dependency)) {
        throw new Error(`Unknown skill: ${dependency}`);
      }
    }
  }
}

export function resolveSkillNames(
  skills: readonly SkillDependencyNode[],
  requestedNames: readonly string[],
): string[] {
  const byName = new Map(skills.map((skill) => [skill.name, skill]));
  assertDeclaredDependenciesExist(skills);

  for (const name of requestedNames) {
    if (!byName.has(name)) {
      throw new Error(`Unknown skill: ${name}`);
    }
  }

  const resolved: string[] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();

  const visit = (name: string, stack: readonly string[]): void => {
    if (visited.has(name)) {
      return;
    }
    if (visiting.has(name)) {
      throw new Error(`Circular skill dependency: ${[...stack, name].join(" -> ")}`);
    }
    const skill = byName.get(name);
    if (skill === undefined) {
      throw new Error(`Unknown skill: ${name}`);
    }
    visiting.add(name);
    for (const dependency of skill.dependencies) {
      visit(dependency, [...stack, name]);
    }
    visiting.delete(name);
    visited.add(name);
    resolved.push(name);
  };

  for (const name of requestedNames) {
    visit(name, []);
  }
  return resolved;
}
