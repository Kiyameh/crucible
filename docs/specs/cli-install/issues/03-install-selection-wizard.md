Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Replace always-on skill install with explicit phase selection, visible mandatory dependencies, optional clean rules, always-on routers, and a single filterable context-doc picker.

## Context & Spec Reference

- **Satisfies User Stories:** #5–#19, #28–#30, #42, #44
- **Relevant Decisions:** all phases including former always-on; Stack stays technologies; deps via existing resolver; recap splits picked vs pulled; routers always; `clean-code` / `clean-workflow` optional; docs per file, one screen; no GLOSSARY/adr/specs; second install preselects lockfile items and does not delete unchecked.

## Scope & Target Modules

- `packages/cli/src/cli/wizard-model.ts` and tests: include always-on phases as selectable; drop filtering them out.
- `wizard-ui.ts` / `clack-wizard.ts`: skill options show dependency hints; recap lists picked vs deps; new prompts for optional rules and docs (filterable like Stack).
- `run-setup.ts` / `run-setup.test.ts`: stop treating catalog `alwaysOnCategories` as forced skills; always add the two router rule names to the apply set; preselect from lockfile when present.
- Catalog: stop using `alwaysOnCategories` for selection (field may remain unused). Do not change `installHarness` overwrite/preview yet (issue 04). Do not implement `--docs` flags yet (issue 05) unless parse is easier here—prefer selection model + TTY port in this ticket.

## Acceptance Criteria

- [ ] Interactive install without marking config/core skills does not install those skills (unless pulled as deps).
- [ ] Selecting a skill with dependencies installs the closure; recap received by the port includes both lists.
- [ ] Wizard cannot return a selection that omits a required dependency.
- [ ] Routers are not in the optional-rule menu but are always in the apply set.
- [ ] Optional rules menu offers `clean-code` and `clean-workflow` only.
- [ ] Doc menu is one filterable list of `docs/context` files; GLOSSARY is absent.
- [ ] Empty skill phases are skipped.
- [ ] With a lockfile, the fake wizard receives preselected names for already installed skills/rules/docs.
- [ ] Tests use the wizard port only (no Clack import in setup tests).

## Implementation & Testing Notes

- Prior art: `wizard-model.test.ts`, `run-setup.test.ts`, `clack-wizard.ts` autocomplete for Stack.
- `resolveSkillNames` already enforces closure; call it after the wizard and show pulled names in recap before confirm.

## Comments
