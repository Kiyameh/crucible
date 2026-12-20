Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Return installed skills from `.cursor/skills` on disk, including stack technology, without reading the offer catalog.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#8, #23–#25
- **Relevant Decisions:** `readInventory(projectRoot)`; phase from path; technology only under `stack/`; frontmatter name/description/version/updated/dependencies; missing skills dir is empty.

## Scope & Target Modules

- Add `cli/src/inventory/types.ts` and `cli/src/inventory/read-inventory.ts` plus `read-inventory.test.ts`.
- Do not read `crucible-lock.json` yet (empty `failed`, no origin/pin/dest).
- Do not scan rules/docs yet (empty rules and empty docs collections).
- Do not change the installer or `template/.crucible/`.

## Acceptance Criteria

- [ ] A skill with `SKILL.md` appears with name, description, dependencies, and phase from the first path segment.
- [ ] A skill under `.cursor/skills/stack/<tech>/...` has that technology; a non-stack skill has null/omitted technology.
- [ ] Version and updated are present when frontmatter has them, omitted when not.
- [ ] Missing `.cursor/skills` yields `skills: []`.
- [ ] The reader is not imported by install/CLI entry in this ticket.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Temp dir fixtures; do not compare against `generateCatalog`.
- Rules/docs can be empty objects/arrays so later tickets fill them without changing the seam name.

## Comments

- 2026-12-20: Implemented `readInventory` skill scan. Git `updated` with frontmatter fallback.
