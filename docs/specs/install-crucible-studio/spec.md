Status: draft

## Problem Statement

A project that already uses the Crucible installer can receive skills, rules, and docs, but it has no way to land Crucible. Studio is a local folder in the consumer project, not a skill and not an npm package. Without an explicit offer, an install must not create that folder, and it must not delete one that is already there.

## Solution

The installer offers Studio. In a TTY it asks after the skill recap. Without a TTY it installs Studio only when `--studio` is passed. Yes copies the shipped Studio tree into the destination and replaces that folder entirely. No leaves `.crucible/` untouched. Reinstalling with Studio is how Studio is updated.

## User Stories

1. As a project owner in a real terminal, I want an explicit yes/no after I accept the skill recap, so that Studio is never a silent extra.
2. As a project owner in a real terminal, I want that question to default to no, so that Enter does not install Studio.
3. As a project owner, I want declining Studio to still install the harness, so that I can take skills without the dashboard folder.
4. As a project owner, I want declining Studio to leave an existing `.crucible/` as it is, so that a later harness-only run does not wipe Studio.
5. As a project owner, I want declining Studio not to create `.crucible/` if it was missing, so that no means no.
6. As a project owner, I want Escape or Ctrl+C on the Studio question to abort the whole setup before any writes, so that backing out stays consistent with the rest of the wizard.
7. As a project owner, I want accepting Studio to copy the shipped Studio tree into the destination root, so that the folder exists after install.
8. As a project owner, I want a reinstall with Studio to replace the entire destination Studio folder, so that extra files from an older copy disappear.
9. As a project owner, I want `--yes` to skip only the skill recap, so that it does not secretly install Studio.
10. As a project owner in a TTY, I want `--yes` without `--studio` to still ask about Studio, so that unattended yes is not an implicit dashboard install.
11. As a project owner in a TTY, I want `--studio` to skip the Studio question and install Studio, so that I can opt in from the command line.
12. As an agent or CI job, I want `--studio` on a non-interactive run to install Studio, so that a session without a TTY can still opt in.
13. As an agent or CI job, I want a non-interactive run without `--studio` not to touch `.crucible/`, so that existing automation does not grow a new folder.
14. As an agent or CI job, I want `--studio` not to replace `--skills` or `--technologies`, so that a missing TTY still requires a skill selection.
15. As a project owner, I want `--help` to list `--studio`, so that the opt-in is discoverable.
16. As a project owner, I want the interactive success summary to say whether Studio was installed or omitted, so that I do not have to inspect the disk to know.
17. As an agent or CI job, I want non-interactive stdout to stay lockfile JSON with no new Studio field, so that parsers keep working.
18. As a developer of the installer, I want the lockfile to stay a skill ticket, so that Studio presence is the folder on disk, not a second source of truth.
19. As a project owner, I want a missing shipped Studio tree to fail the install when Studio was requested, so that a “success” cannot hide a no-op.
20. As a project owner, I want skills still replaced and existing rules/docs still kept, so that offering Studio does not change harness copy policy.
21. As a project owner, I want the installer not to add `.crucible/` to gitignore, so that the copied tree can be versioned like the rest of the harness.
22. As a developer of the installer, I want tests to drive setup through the wizard port, so that Studio prompts are covered without a real TTY or Clack.
23. As a developer of Crucible, I want the shipped Studio tree to start as a short English README, so that later phases can add a server and UI without this phase inventing them.
24. As an agent following setup-harness, I want the skill and consumer README to mention `--studio`, so that I pass it when the person asked for Studio in a non-TTY session.

## Implementation Decisions

- Studio lives at `.crucible/` in the destination project root. The shipped source is the `.crucible/` directory of the template root already used for skills, rules, and docs.
- `--studio` is a boolean flag parsed like `--yes`. It does not make the run interactive and it does not count as a skill selection flag.
- `--yes` remains skip-confirm for the skill recap only. It never sets Studio to yes.
- Interactive setup asks Studio only after the skill recap is accepted (or skipped with `--yes`). Default answer is no.
- `--studio` in interactive mode skips the Studio prompt and installs Studio.
- Non-interactive mode never prompts. Studio is installed only when `--studio` is present.
- There is no `--no-studio` flag. A TTY without `--studio` always asks.
- Wizard port grows one method: confirm Studio, returning the same cancelled-or-value shape as the skill recap confirm. Setup logic does not import Clack.
- Cancel on that method is a setup cancel (no lockfile, no harness write, no Studio write). A false value continues the harness install and does not touch `.crucible/`.
- When Studio is requested, the installer replaces the destination `.crucible/` directory as a whole (same replace-directory approach used for skill trees). When it is not requested, that directory is not created, updated, or deleted.
- If Studio is requested and the template tree is missing, the install throws. Skills and rules copied earlier in the same run are not rolled back (same fail-forward behavior as a late skill copy failure). Copy Studio after rules and docs and before writing the lockfile so a missing tree does not emit a lockfile that claims success.
- The lockfile schema does not gain a Studio field. The install result may report whether Studio was copied so the interactive summary can mention it. Non-interactive stdout is still only the lockfile JSON.
- The shipped tree in this phase is an English README that states the folder is Crucible and that the CLI overwrites it. No HTTP, inventory, or UI files.
- The installer does not write gitignore entries for `.crucible/`.
- Harness overwrite policy is unchanged: skills replaced, missing-only rules and docs.
- `--help`, the consumer README, and setup-harness document `--studio` and the `--yes` distinction. Context notes that the CLI can copy `.crucible/`; they do not claim a running dashboard.

## Testing Decisions

- Tests assert observable CLI and disk behavior at public seams: argument parsing, setup with an injected wizard, and harness install into a temp directory.
- They do not spawn Clack, require a TTY, or inspect private copy helpers.
- Cover: first copy, full overwrite (extra destination files gone), skip (missing stays missing, existing stays), `--yes` without `--studio` still prompts in interactive setup, `--studio` skips that prompt, non-interactive without `--studio` does not copy, missing template tree throws when requested, `--help` mentions `--studio`, interactive summary mentions installed vs omitted, lockfile JSON stdout has no Studio field.
- Prior art: existing parse-args, run-setup, run-cli, and install-harness tests that inject a fake wizard and write temp trees.

## Out of Scope

- HTTP server, inventory JSON, and any Studio UI.
- Reading the installed harness from disk for display.
- validate-harness checks for `.crucible/`.
- `--no-studio`.
- Changing skill, rule, or docs copy policy.
- Recording Studio in the lockfile.
- Publishing the CLI to npm.

## Further Notes

- Seams: parse args, setup (wizard port), install harness. Clack is the process-edge adapter for the new confirm only.
- Trade-off: opt-in is stricter than `--yes` meaning “accept everything.” That keeps existing unattended TTY/`npx --yes` runs from planting a dashboard folder.
- Presence of `.crucible/` is the only install record for Studio. Later serve/UI phases consume that folder; this phase only delivers it.

## Comments

- 2026-12-22: Client Studio copy is superseded by `docs/specs/split-three-products/`. White Room installs `.crucible/`. This spec stays historical.
