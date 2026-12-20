Status: draft

## Problem Statement

The harness installer already asks questions in a TTY, but the answers are comma-separated names typed from a printed list. That is slow, easy to mistype, and unlike the installers people already use (`npx skills`, create-vite). Without flags, an agent session has no TTY and cannot use a menu; that path must stay flag-driven.

## Solution

Interactive setup becomes a keyboard menu: arrows to move, space to mark, enter to continue. Phases and always-on rules stay the same. Non-TTY and `--skills` / `--technologies` still skip the menu and install from flags. The person in a real terminal sees progress and a short recap instead of a JSON dump.

## User Stories

1. As a project owner in a real terminal, I want to run the installer with no selection flags, so that I can choose skills without looking up names.
2. As a project owner, I want to move with arrow keys and mark with space, so that I do not type comma-separated identifiers.
3. As a project owner, I want each optional phase as its own screen, so that Concept, Design, Development, Stack, Content, Validation, and Distribution stay distinct.
4. As a project owner, I want empty phases omitted, so that I am not shown a blank menu.
5. As a project owner, I want always-on categories installed without asking, so that config, tools, documentation, and core are not a checklist.
6. As a project owner, I want Stack grouped by technology, so that choosing `react` installs that technology's skills rather than picking each skill.
7. As a project owner, I want each option to show a short description, so that I can decide without opening the catalog.
8. As a project owner, I want to leave a phase with nothing selected, so that I can skip it.
9. As a project owner, I want a filter on Stack, so that a long technology list is searchable instead of a wall of names.
10. As a project owner, I want a recap and confirm before files are written, so that I can abort a bad selection.
11. As a project owner, I want `--yes` to skip that confirm after I already passed selection flags, so that scripts stay non-interactive.
12. As a project owner, I want Escape or Ctrl+C to cancel with no lockfile and no partial harness write, so that backing out is safe.
13. As a project owner, I want a visible start and end of the installer, so that the session feels like a single setup, not a raw prompt loop.
14. As a project owner, I want a spinner while the template or third-party skills are fetched, so that a slow git clone is not a silent hang.
15. As a project owner, I want a short success summary (counts, failed fetches, lockfile path), so that I do not have to parse JSON in the terminal.
16. As an agent or CI job, I want `--skills` and/or `--technologies` to skip the menu, so that a session without a TTY still installs.
17. As an agent or CI job, I want a missing TTY without those flags to fail with a clear error, so that the job does not wait forever.
18. As an agent or CI job, I want the lockfile JSON on stdout in non-interactive mode, so that existing automation keeps working.
19. As a project owner in interactive mode, I want the menu and logs on the terminal UI stream, not mixed into a JSON blob, so that the screen stays readable.
20. As a project owner, I want overwrite rules unchanged (skills replaced, existing rules and docs kept), so that a nicer menu does not change what lands on disk.
21. As a project owner, I want unknown names in flags to keep warning and continuing, so that the non-interactive contract does not change.
22. As a developer of the installer, I want the menu library isolated behind a wizard port, so that setup logic can be tested without a real TTY.
23. As a project owner, I want `--help` to mention the interactive menu and the non-interactive flags, so that I know which path I am on.
24. As a Cursor agent following setup-harness, I want the skill to keep telling me to pass flags when there is no TTY, so that I do not try to drive arrow keys.

## Implementation Decisions

- Interactive UI uses `@clack/prompts`, the same library as the Vercel Labs `skills` CLI. Color follows whatever that package already uses.
- Setup logic does not import that library. It talks to a wizard port: select skills for a phase, select technologies for Stack, confirm the recap, report cancel. Production wires Clack; tests stub the port.
- The phase model is unchanged: Concept, Design, Development, Stack, Content, Validation, Distribution. Always-on categories are not in the menus.
- Skill phases use a multiselect. Stack uses a filterable multiselect of technology ids. Empty phases are skipped before any prompt.
- A phase with no marks is a valid skip. Transitive dependencies of selected skills still install as they do today.
- After the menus, interactive setup shows a recap (selected skills, selected technologies, always-on implied) and a confirm. Decline or cancel writes nothing.
- `--skills` and/or `--technologies` still mean non-interactive selection. `--yes` skips confirm only; it does not invent a skill list. Interactive mode without a TTY still errors and tells the user to pass selection flags.
- Cancel (Clack cancel symbol, Escape, Ctrl+C) exits without calling the harness copy step. Exit code 0. No lockfile.
- Clack intro at start, outro at success. Fetch of the template and of third-party skills show a spinner in interactive mode. Warnings for failed third-party fetches stay visible.
- Interactive success: human summary on the UI stream. Lockfile still written to the target root. Full lockfile JSON is not printed on stdout in interactive mode.
- Non-interactive success: lockfile JSON on stdout, same as today.
- `--help` and README describe both paths. The documented `npx` command stays the git entry; this spec does not change how npm resolves the package.
- The dashboard installer is a separate product and keeps its own CLI.

## Testing Decisions

- Tests drive the setup entry with a fake wizard port and temporary directories. They do not spawn Clack or require a TTY.
- Assert: menus called once per non-empty phase; Stack receives technologies not skill names; empty phases never prompt; always-on skills appear in the lockfile without a menu; confirm false writes nothing; cancel writes nothing; selection flags skip the port; no TTY without flags throws; interactive success does not require parsing stdout JSON; non-interactive still prints JSON when the CLI is run that way.
- Prior art: existing setup tests that inject `prompt` and install into a temp directory.

## Out of Scope

- Dashboard installer UI.
- Changing catalog generation, phase ids, always-on categories, or copy/overwrite policy.
- Agent-driven Clack (a machine answering the menus).
- Publishing the CLI to the npm registry.
- Replacing git fetch of third-party pins.

## Further Notes

- Seam: the setup function plus an injected wizard port. Clack is an adapter at the process edge.
- Trade-off: the CLI gains a runtime dependency. That is accepted so the menu matches `npx skills` instead of a hand-rolled raw-mode loop.
- Long Stack lists are why Stack is filterable; other phases stay a plain multiselect unless a phase grows large enough to need the same filter.
