Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Ship pure functions that turn inventory rules plus search/auto filters into ordered cards, kind, stats, summaries, and heading sections.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#6, #9–#12, #14, #16, #20, #22–#23
- **Relevant Decisions:** map-model-style seam; canonical base filenames; search fields; stats ignore filters; real body split on ATX headings.

## Scope & Target Modules

- `template/.crucible/rules-viewer-model.mjs`
- `cli/src/studio/rules-viewer-model.test.ts`
- Do not change HTML, serve, or Skills/Docs in this ticket.

## Acceptance Criteria

- [x] Canonical files present are `kind: "base"` in harness order; extras are `additional` after, sorted by filename.
- [x] A missing canonical name is omitted (no empty base slot).
- [x] Search matches filename, globs, headings, summary, and body; auto-only keeps `scope === "always"`.
- [x] Stats use the unfiltered installed set (files, heading count, auto count).
- [x] Empty glob is an em dash; always/glob/manual labels match scope.
- [x] Sections split the markdown after frontmatter; tests assert titles and body text from a fixture file.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Public seam: exported functions. Input is plain inventory rule objects (`filename`, `alwaysApply`, `globs`, `headings`, `body`, `scope`) plus `query` and `onlyAuto`.
- Temp fixtures in the test file. `node:assert/strict`. Do not import the offer catalog.

## Comments

- 2026-12-20: Implemented.
