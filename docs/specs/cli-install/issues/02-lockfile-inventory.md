Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Record skills, rules, and docs in `crucible-lock.json` with `kind`, pin, and SHA-256 `contentHash`, and treat missing or legacy lockfiles as orphans until adopt.

## Context & Spec Reference

- **Satisfies User Stories:** #33–#37, #45
- **Relevant Decisions:** lockfile shape in the spec; posix dest; legacy skill-only lockfile maps to `kind: skill`; extra disk rules/docs are orphans; adopt vs leave unmanaged.

## Scope & Target Modules

- `packages/cli/src/install/types.ts` lockfile types.
- Hash helper and lockfile read/migrate/write used by install (new module under `packages/cli/src/install/` is fine).
- `install-harness.ts` / tests: write the new shape for whatever this ticket still copies (may still be old copy policy until issues 03–04; at minimum skills copied today plus any rules/docs the current copier writes must be recorded with `kind`).
- Adopt prompt belongs on the wizard port; if copy policy is still old, implement read/migrate + hash + write, and a function `readInventory(cwd)` that classifies managed vs orphan. Wire adopt UI in issue 04 if this ticket would mix too much TUI—then this ticket ships library + tests only and install still writes hashes for copied items.
- Prefer shipping write+read+legacy migrate with tests here; TTY adopt prompt can land in 04. Non-TTY: if orphans exist and `--yes` is not set, fail later in 05; here just expose detection.

## Acceptance Criteria

- [ ] New lockfile JSON includes `installed[].kind` of `skill | rule | doc`, `pin`, `contentHash`.
- [ ] `contentHash` is SHA-256 of sorted posix-relative file bytes for the item.
- [ ] Reading a Client-era lockfile (no `kind`) yields skill records plus orphans for extra rule/doc files.
- [ ] Missing lockfile with `.cursor/skills` present yields orphans, not a crash.
- [ ] Existing install tests updated to the new lockfile shape (or a compatibility reader in tests).

## Implementation & Testing Notes

- Prior art: `install-harness.test.ts` lockfile assertions; White Room inventory tests that read optional lockfiles (`packages/white-room/src/inventory/read-inventory.test.ts`)—do not break dashboard parse of unknown extra fields if possible; if White Room assumes old skill records, add tolerant parse there or keep `installed` entries backward-compatible enough to ignore unknown fields. Check `read-inventory` before changing shape.

## Comments
