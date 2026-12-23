Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Inventory nested rule files plus root indexes, and list them without canonical “base” names.

## Context & Spec Reference

- **Satisfies User Stories:** #20–#29, #43, #44 (index paths), #45
- **Relevant Decisions:** recursive `.md`/`.mdc`; union of `indexFile`, `CLAUDE.md`, `AGENTS.md`; path identity; same list; no BASE_FILENAMES; scope from YAML only; body stays on the rule object.

## Scope & Target Modules

- `packages/white-room/tree/read-inventory.mjs` — rules + index merge.
- `packages/white-room/src/inventory/read-inventory.test.ts`
- `packages/white-room/tree/serve.mjs` — allow `GET /api/file` for those exact index paths (keep existing root prefixes).
- `packages/white-room/src/studio/serve.test.ts` — index path allowed / outside still forbidden.
- `packages/white-room/tree/rules-viewer-model.mjs`
- `packages/white-room/src/studio/rules-viewer-model.test.ts`
- `packages/white-room/tree/rules-viewer.js` and `packages/white-room/tree/rules.html` as needed for path vs filename.
- Do not change skills/docs discovery.

## Acceptance Criteria

- [ ] Nested `.mdc` under the rules root appears; YAML-less `.md` is `unscoped`.
- [ ] Existing `CLAUDE.md` / `AGENTS.md` at the project root appear; overlay `indexFile` is included when the file exists.
- [ ] `indexFile: CLAUDE.md` plus auto-detect yields one rule.
- [ ] Two `notes.md` files in different folders have distinct `path` values; `filename` is the label.
- [ ] Rules sort by path; view-model has no `kind` / `baseCount` / privileged filename order.
- [ ] Search, auto-only, inspector body, and heading chips still work.
- [ ] `/api/file` serves an allowed index path and still 403s paths outside roots and indexes.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Do not parse `<!-- crucible-rules -->`; store the whole file body.
- Do not pick `AGENTS.md` from inside a skill directory as an index.
- Prior art: `read-inventory.test.ts` rules tests; `rules-viewer-model.test.ts`; `serve.test.ts` file allowlist.
