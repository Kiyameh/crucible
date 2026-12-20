Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Document the TTY menu and the flag path so humans and the setup-harness skill do not tell people to type csv names.

## Context & Spec Reference

- **Satisfies User Stories:** #23, #24
- **Relevant Decisions:** documented npx command is unchanged; README and setup-harness describe menus vs `--skills` / `--technologies`.

## Scope & Target Modules

- `README.md` installer section.
- `template/agents/skills/config/setup-harness/SKILL.md` (the shipped skill, not a consumer `.cursor` copy).
- USAGE string if ticket 02 did not already cover the help text.
- Do not change dashboard install docs except a one-line pointer if they still describe the harness wizard as csv.

## Acceptance Criteria

- [ ] README says a real TTY opens a keyboard menu (arrows, space, enter) and that no-TTY needs `--skills` and/or `--technologies`.
- [ ] setup-harness tells an agent to pass flags when the session is not a TTY, and not to try driving the menu.
- [ ] `--help` matches that split.
- [ ] The public npx invocation is still the git-root package command already documented.

## Implementation & Testing Notes

- No new product behavior. If 01–03 already updated USAGE, this ticket is README + skill copy only.
