Status: draft

## Problem Statement

Crucible CLI always writes skills and rules under `.cursor/`. Claude Code does not load that tree (and does not discover nested skill folders). Other Agent Skills clients look at `.agents/skills/` and `AGENTS.md`. A project owner on Claude or Codex cannot install the same harness without a second, Cursor-shaped layout.

This spec requires the install lockfile and apply/preview seams, plus `update`, `remove`, and `propose` as already specified. It does not require White Room.

## Solution

`install` asks for an **agent target** first: `cursor`, `claude`, or `other`. That value is stored on the lockfile as `agentTarget` and drives every dest, rewrite, and later command.

- **cursor** — current layout: nested `.cursor/skills/<path>/`, `.cursor/rules/<name>.mdc`.
- **claude** — flat `.claude/skills/<name>/`, `.claude/rules/<name>.md` (body of the harness `.mdc`, no Cursor YAML), `CLAUDE.md` at the repo root with a managed Crucible block that points at those four rule files.
- **other** — nested `.agents/skills/<path>/` (same relative path as Cursor), `.agents/rules/<name>.md`, `AGENTS.md` at the repo root with the same kind of managed block.

Optional rules stay optional: unselected `clean-code` / `clean-workflow` are absent on disk. The index block still names all four files and tells the agent that a missing file means no convention. Context routers still always install. `docs/context` dests do not change.

Each first-party skill declares `metadata.category` in `SKILL.md` (the phase folder). Catalog generation fails if it disagrees with the first path segment. Third-party dests are computed at install from the target, not copied from a hardcoded `.cursor/` prefix. Copied skill and rule files have `.cursor/` pointers rewritten to the consumer dest. The Harness git tree keeps Cursor-shaped paths. `validate-harness` checks lockfile dests, not `.cursor/` literals.

`update` / `remove` / `propose` honor `agentTarget`. The index files behave as routers: always installed for `claude`/`other`, included in `update`, never removed. White Room is unchanged.

## User Stories

1. As a project owner in a TTY, I want `install` to offer Cursor, Claude, or Other before any skill picker, so that dests match the agent I use.
2. As an agent or CI job, I want `--agent cursor|claude|other` required when stdin is not a TTY, so that install does not guess the layout.
3. As a project owner in a TTY, I want `--agent` to skip that selector, so that I can script a TTY session without an error.
4. As a Cursor user, I want nested `.cursor/skills` and `.mdc` rules exactly as today, so that existing installs keep working.
5. As a Claude Code user, I want every selected skill at `.claude/skills/<name>/` with no category folder, so that Claude discovers it (one level under `skills/`).
6. As a Codex or mixed-agent user, I want nested `.agents/skills/<path>/`, so that category folders stay as in the Harness.
7. As a Claude or Other user, I want selected rules as `.md` files under `.claude/rules/` or `.agents/rules/`, so that I am not depending on `.mdc`.
8. As a Claude or Other user, I want those `.md` files to be the Markdown body of the Harness `.mdc` (Cursor YAML stripped), so that `alwaysApply` / `globs` do not leak.
9. As a project owner, I want `clean-code` and `clean-workflow` still optional on every target, so that unselected rules are missing files, not empty stubs.
10. As a Claude user, I want `CLAUDE.md` at the repo root with pointers to the four rule paths, so that Claude loads routing without `.mdc`.
11. As an Other user, I want `AGENTS.md` at the repo root with the same pointers under `.agents/rules/`, so that Codex/Copilot/Devin load them.
12. As a project owner, I want that index block to say that a missing rule file means no convention, so that optional rules do not look like broken links.
13. As a project owner who already has `CLAUDE.md` or `AGENTS.md`, I want Crucible to inject or refresh a marked block and leave the rest of the file, so that my own instructions survive.
14. As a project owner with no such file, I want install to create it containing only that block, so that greenfield stays small.
15. As a project owner, I want `project-context` and `style-context` always installed as the target’s rule files, so that context routing still exists off Cursor.
16. As a developer of the Harness, I want each first-party `SKILL.md` to declare `metadata.category` equal to its phase folder, so that a flattened Claude tree still has a phase.
17. As a developer of the CLI, I want catalog generation to fail when `metadata.category` ≠ first path segment, so that metadata cannot drift from the tree.
18. As a project owner, I want copied skills/rules to mention the consumer paths (`.claude/…` or `.agents/…`), not `.cursor/…`, so that routers and skill-to-skill pointers work.
19. As a maintainer of the Harness, I want the git sources to keep `.cursor/` pointers where they already are, so that Cursor remains the canonical tree.
20. As a project owner, I want `docs/context` never rewritten for agent paths, so that context docs stay target-agnostic.
21. As a project owner, I want third-party skills to land under the same skills root and nesting rules as first-party for that target (Claude: flat by `name`), so that Firebase/Vercel dests are not stuck on `.cursor/`.
22. As a project owner, I want `crucible-lock.json` to record `agentTarget`, so that later commands do not re-guess.
23. As a project owner with a lockfile that has no `agentTarget`, I want commands to treat it as `cursor`, so that current installs do not break.
24. As a project owner running a second `install`, I want no agent selector when `agentTarget` is already set, so that I only add skills.
25. As a project owner who passes `--agent` that disagrees with the lockfile, I want the command to abort before writes, so that `.cursor` and `.claude` are never mixed.
26. As a project owner with harness-looking `.claude/`, `.agents/`, `CLAUDE.md`, or `AGENTS.md` and no trustworthy lockfile, I want those paths treated as orphans (adopt or leave), so that a foreign tree is not assumed managed.
27. As a project owner, I want `update` to refresh skills, rules, and the index block for the locked target, so that I do not re-run the wizard to pick an agent.
28. As a project owner, I want `remove` to delete skills and optional rules on that target’s dests, and to refuse removing routers **and** the index file, so that context routing cannot be deleted.
29. As a project owner, I want `propose` to map consumer dests back to `packages/harness/agents/skills/<path>` and `agents/rules/<name>.mdc` using catalog `name` → `origin.path` (not a `.cursor/` prefix strip), so that Claude’s flat dests still produce a correct PR.
30. As a project owner, I want `propose` to omit `CLAUDE.md` / `AGENTS.md`, so that a generated index is not sent upstream.
31. As a project owner, I want `propose` to copy consumer rule `.md` bodies onto harness `.mdc` files without inventing Cursor YAML, so that a proposed rule is the Markdown we maintain.
32. As a Cursor agent following `setup-harness`, I want that skill and `install --help` to document the selector and `--agent`, so that I do not teach a Cursor-only install.
33. As a project owner running `validate-harness`, I want it to assert dests from the lockfile for this target (including a flat Claude skills dir), so that validation is not hardcoded to `.cursor/`.

## Implementation Decisions

- `AgentTarget = "cursor" | "claude" | "other"`. TTY `install` with no lockfile `agentTarget`: first wizard step, three options. `--agent` on TTY skips that step. Non-TTY `install` without `--agent` errors (same class of error as missing selection flags). `--yes` rules unchanged: still illegal on TTY.
- Lockfile header gains `agentTarget`. Missing field ⇒ `"cursor"`. Writes after a successful install/update persist the resolved target. Any command that would apply or delete harness files compares `--agent` (if passed) to the lockfile and **aborts** on mismatch. `install` with an existing target does not show the selector.
- Skills dest:
  - `cursor`: `.cursor/skills/<origin.path>/` (today).
  - `claude`: `.claude/skills/<name>/` (leaf `name` from catalog; no phase/tech folders).
  - `other`: `.agents/skills/<origin.path>/`.
  Third-party: same functions; do not use a catalog `dest` that starts with `.cursor/`. Stubs store a skills-tree relative path (or equivalent) plus `name`; install prefixes the target root. Claude still uses `name` only.
- Rules dest (file basename = rule `name`):
  - `cursor`: `.cursor/rules/<name>.mdc` (copy of harness file, including YAML).
  - `claude`: `.claude/rules/<name>.md`.
  - `other`: `.agents/rules/<name>.md`.
  Non-Cursor: write Markdown **after** the first closing `---` of the harness `.mdc`. If there is no frontmatter, write the whole file. Do not emit Cursor YAML.
- Apply set for rules is unchanged: routers `project-context` and `style-context` always; `clean-code` and `clean-workflow` from the existing picker/flags.
- Index item (claude → `CLAUDE.md`, other → `AGENTS.md`, repo root, posix). `kind: rule`. Names `CLAUDE.md` / `AGENTS.md`. Always in the install/update apply set for those targets. Never in `remove` (same refusal as context routers). Not created for `cursor`. `propose` excludes these names.
- Index payload is a **marked block** bounded by `<!-- crucible-rules -->` and `<!-- /crucible-rules -->`. The block lists the four rule dests for the target and states: if a listed file is missing or empty, that convention does not apply (same semantics as empty context docs). If the file does not exist, create it with only the block plus a trailing newline. If it exists, replace the inner block when markers are present; if markers are absent and the file is **unmanaged**, leave the file and treat it as an orphan (adopt/leave). If unmanaged and the owner adopts, subsequent apply injects the block once (append) and then owns the block. If markers exist, `contentHash` is SHA-256 of the block contents (not the whole file). Preview `changed` is block-vs-block.
- `metadata.category`: required YAML field on first-party `SKILL.md`. Must equal the first path segment under `agents/skills` (`concept`, `core`, `stack`, …). `generate-catalog` throws on missing or mismatched `metadata.category`. Catalog `phase` stays the wizard grouping key and equals `category`. Stack `technology` is unchanged (second segment). Third-party stubs do not need `category` on a SKILL.md the CLI does not author; catalog `phase` on the stub is enough.
- Pointer rewrite runs on copied skill directories (all UTF-8 text files) and on non-Cursor rule `.md` bodies, **after** YAML strip for rules. Harness sources on disk are not edited. `docs/context` is not rewritten. Hash lockfile entries **after** rewrite (and after YAML strip). Replace longer `.cursor/` paths first:
  - `.cursor/skills/<origin.path>` → that skill’s consumer dest (Claude: `.claude/skills/<name>`).
  - `.cursor/rules/<name>.mdc` → that rule’s consumer dest (`.md` on non-Cursor).
- `update`: apply set remains lockfile skills/rules for this target, **including** the index item and routers, excluding docs. Compare hashes of rewritten consumer bytes to the rewritten source. `agentTarget` is not changed.
- `remove`: dests are lockfile dests. Routers and index names are skipped with a warning if passed in flags. Optional rule remove deletes the `.md`/`.mdc` only; it does not edit or delete the index file (the block already allows missing files).
- `propose` map: skills — catalog `name` → `origin.path` → `packages/harness/agents/skills/<origin.path>` (escape checks unchanged). Rules — basename without extension → `packages/harness/agents/rules/<name>.mdc`. Consumer `.md` body is the file content written to the `.mdc` (no new frontmatter). Index dests and `kind: doc` stay excluded. Third-party excluded as today.
- Orphans (in addition to `.cursor/` and `docs/context`): `.claude/skills`, `.claude/rules`, `.agents/skills`, `.agents/rules`, repo-root `CLAUDE.md`, repo-root `AGENTS.md`. Adopt/leave policy from the install spec applies. Unmanaged index files are never overwritten; unmanaged skill/rule paths follow existing preview-after-adopt rules.
- `validate-harness` (Harness skill + its script): required checks use lockfile `installed[].dest` and `agentTarget`. It does not require `.cursor/rules` or nested `.cursor/skills/stack/` when the target is not `cursor`. Missing lockfile remains an error. Skip stack still means skip skills whose catalog `phase` is `stack`, not a hardcoded folder.
- `setup-harness` and `install --help` describe the three targets and `--agent`. They do not mention White Room.

Lockfile shape (additive; prior fields unchanged):

```ts
type AgentTarget = "cursor" | "claude" | "other";

type CrucibleLockfile = {
  catalogVersion: string;
  installerVersion?: string;
  sourceRevision?: string;
  agentTarget?: AgentTarget; // missing ⇒ "cursor"
  installed: InstalledItem[];
  failed: Array<{
    name: string;
    remote: string;
    pin: string;
    dest: string;
    error: string;
  }>;
};
```

`InstalledItem.dest` is always the consumer posix path actually written.

## Testing Decisions

- Fake wizard: first prompt is agent target unless `--agent` or lockfile `agentTarget` is set. Assert dest roots per target; Cursor dests unchanged from current install tests.
- Claude: skill dirs are `.claude/skills/<name>` not `.claude/skills/<phase>/...`; `CLAUDE.md` contains both markers; optional rule absent ⇒ file missing, block still lists it; existing `CLAUDE.md` without markers is orphaned and not overwritten on leave.
- Other: dest `.agents/skills/<origin.path>`; `AGENTS.md` block points at `.agents/rules/...`.
- Non-Cursor rule files have no `alwaysApply` YAML. Pointers inside copied `project-context` / skills use consumer dests; harness fixture sources still contain `.cursor/` where tests seed them.
- `--agent` omitted on non-TTY install throws. `--agent claude` with lockfile `cursor` throws before writes. Legacy lockfile without `agentTarget` updates Cursor dests.
- `update` rewrites dests for the locked target and refreshes the index block when it changed. `remove` cannot delete `CLAUDE.md` / `AGENTS.md` / routers. `propose` maps a flat Claude skill dest to `agents/skills/<origin.path>` and does not include `CLAUDE.md`.
- Catalog generate throws on wrong `metadata.category`. `validate-harness` tests use a temp lockfile, not `.cursor/` presence.
- Prior art: install apply/preview, `map-harness-paths`, `run-update`, `run-remove`, `run-propose`. No Clack. No real GitHub.

## Out of Scope

- White Room / harness inventory HTTP (still `.cursor/` until a later spec).
- Cursor Cloud Agents as a fourth target (repo `.cursor/` already covers them).
- `CLAUDE.md` vs `.claude/CLAUDE.md` duplicates; only repo-root `CLAUDE.md`.
- Migrating a repo from one `agentTarget` to another (abort, no converter).
- Rewriting `docs/context` or the Harness git sources to drop `.cursor/` pointers.
- Copilot-only `.github/skills/` or Devin-only `.devin/skills/` as extra dests (`other` is `.agents/` + `AGENTS.md`).
- Changing skill selection, doc picker, or SHA pin behavior from the install spec except dest computation and the agent step.

## Further Notes

- Seam: one `agentTarget` + dest/rewrite functions used by install, update, remove, propose, and catalog third-party dest. Preview/hash/lockfile stay shared.
- Trade-off: Claude flattening drops category folders on disk; `metadata.category` on `SKILL.md` and catalog `phase` recover that for tools. Nested `.agents/skills` stays for Other because Codex/Cursor recurse.
- Trade-off: a marked block in `AGENTS.md` avoids clobbering Codex project instructions; adopt-then-inject is required when markers are missing.
- Assumption: first-party skill `name` values stay unique (catalog generate already throws on duplicates), so Claude flatten cannot collide.
- Assumption: the four rule names remain `project-context`, `style-context`, `clean-code`, `clean-workflow`.
