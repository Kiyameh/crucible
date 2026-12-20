Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Inventory GLOSSARY, feature specs, context files, and ADRs from the real docs layout.

## Context & Spec Reference

- **Satisfies User Stories:** #17–#22, #23
- **Relevant Decisions:** no `SPEC-01-*` or `docs/adrs/`; status only from `Status:`; updated only from git or metadata; skip `_inbox` unless it has `spec.md`.

## Scope & Target Modules

- Extend inventory types, `read-inventory.ts`, and tests.
- Optional git `updated` via `git log`; if the temp tree is not a repo, omit `updated` and do not fail.

## Acceptance Criteria

- [ ] Missing `docs/` yields empty glossary/specs/context/adr.
- [ ] Present `docs/GLOSSARY.md` is listed; absent is null/omitted glossary.
- [ ] A `docs/specs/<feature>/spec.md` appears with slug = folder name; `Status:` is copied when present.
- [ ] Files under `docs/context/` are listed by relative path.
- [ ] `docs/adr/*.md` are listed; `docs/adrs/` is ignored.
- [ ] No owner field. No invented status.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Follow knowledge-store / specs-store paths. Do not require git in the happy-path fixture.

## Comments

- 2026-12-20: GLOSSARY, specs, context, adr. No owner. `_inbox` skipped without spec.md.
