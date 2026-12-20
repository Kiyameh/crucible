Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Ship pure functions that turn inventory docs plus glossary markdown into directory groups, search, filters, and stats.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#12, #18, #20
- **Relevant Decisions:** glossary parse; markdown-only context; stats ignore filters; directory ids glossary/specs/context/adr.

## Scope & Target Modules

- `template/.crucible/docs-viewer-model.mjs`
- `cli/src/studio/docs-viewer-model.test.ts`
- Do not change HTML or serve in this ticket.

## Acceptance Criteria

- [x] Groups and counts match fixture docs; missing glossary omitted.
- [x] Context `.svg` omitted; `.md` kept.
- [x] Search hits glossary terms, spec slugs, and issue filenames.
- [x] Directory filter keeps one group; View-all input is `dirFilter: null`.
- [x] Unparseable glossary yields zero terms.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Input: inventory `docs` shape plus optional `glossaryMarkdown` and `query` / `dirFilter`.
- Temp fixtures in the test file. `node:assert/strict`.

## Comments

- 2026-12-20: Implemented.
