Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Map selected own/inspired destination skills and rules onto `packages/harness/agents/skills|rules` and reject docs and third-party items.

## Context & Spec Reference

- **Satisfies User Stories:** #2, #5–#7, #13, #20–#22
- **Relevant Decisions:** dest under `.cursor/skills` → harness `agents/skills` by relative path; rules by filename; no path escape; third_party and docs excluded; new local files allowed as additions.

## Scope & Target Modules

- New mapper module under `packages/cli/src/` (propose or install-adjacent) + tests with temp dest trees and a fake harness layout.
- Read lockfile inventory; classify `modified` via `contentHash`.
- Do not spawn `gh` yet. Do not open PRs.

## Acceptance Criteria

- [ ] A skill dest `.cursor/skills/concept/conceptualize` maps to `packages/harness/agents/skills/concept/conceptualize`.
- [ ] A rule dest `.cursor/rules/clean-code.mdc` maps to `packages/harness/agents/rules/clean-code.mdc`.
- [ ] Third-party dests are rejected.
- [ ] Doc dests are rejected.
- [ ] A relative dest that would leave `agents/` throws.
- [ ] Items with local hash ≠ lockfile hash are flagged `modified`.
- [ ] A dest that is own/inspired and missing upstream is still mapped (addition).

## Implementation & Testing Notes

- Reuse `resolveInsideRoot` style checks from `install-harness.ts` / `git-fetcher.ts`.
- Fixtures: write a lockfile with mixed origins.

## Comments

- 2026-12-22: Mapper in `packages/cli/src/propose/map-harness-paths.ts`. Own/inspired lockfile records only (no catalog-orphan dests without a lockfile row). `modified` is local `contentHash` vs lockfile. Missing mapped path in an optional upstream tree is `addition`.
