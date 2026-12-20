Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Copy `template/.crucible/` onto the destination as a whole-directory replace when install requests Studio, and leave the destination folder alone otherwise.

## Context & Spec Reference

- **Satisfies User Stories:** #4, #5, #7, #8, #13, #18, #19, #21, #23
- **Relevant Decisions:** replace the destination folder; missing source throws; lockfile unchanged; copy after rules/docs and before lockfile write; no gitignore.

## Scope & Target Modules

- `cli/src/install/install-harness.ts`, `types.ts`, `install-harness.test.ts`
- `cli/src/template-layout.ts` for the source/dest names
- Create `template/.crucible/README.md` (English placeholder)
- Do not prompt. Do not change wizard or parse-args beyond using an `installStudio` input on the install function.

## Acceptance Criteria

- [ ] `installStudio: true` copies the template tree to `<cwd>/.crucible/`.
- [ ] Reinstall with Studio replaces the folder; files that were only in the destination are gone.
- [ ] `installStudio` false/omitted does not create `.crucible/` and does not delete an existing one.
- [ ] `installStudio: true` with no source tree throws and does not write the lockfile.
- [ ] Lockfile JSON has no Studio field. Result reports whether Studio was copied.
- [ ] Shipped template contains the README placeholder.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Reuse the existing skill-directory replace (staging + swap). Do not invent a second copy policy.
- Tests use temp source/dest trees; write a fake `.crucible/` on the source side.
- Update existing `installHarness` callers/tests that construct `InstallHarnessResult` if the result type grows `studioInstalled`.

## Comments

- 2026-12-20: Implemented. Whole-directory replace; result.studioInstalled; placeholder README shipped.
