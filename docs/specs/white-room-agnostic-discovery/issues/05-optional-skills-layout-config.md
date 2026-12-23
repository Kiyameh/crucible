Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Make `skillsLayout` optional and unused, omit it from new config writes, and remove it from Settings.

## Context & Spec Reference

- **Satisfies User Stories:** #19, #49, #50, #51
- **Relevant Decisions:** parse without `skillsLayout`; ignore if present; new writes omit it; Settings control gone; profile change still resets roots and `indexFile`.

## Scope & Target Modules

- `packages/white-room/src/config.ts` and `packages/white-room/tree/config.mjs`
- `packages/white-room/src/config.test.ts`
- `packages/white-room/src/install-white-room.ts` and `packages/white-room/src/install-white-room.test.ts` — default config objects.
- `packages/white-room/tree/settings.js` and `packages/white-room/tree/settings.html`
- `packages/white-room/src/studio/serve.test.ts` if they assert `skillsLayout` on writes.
- Do not change discovery walks (already ignore layout after issue 02).

## Acceptance Criteria

- [ ] Config JSON without `skillsLayout` parses.
- [ ] Config JSON with `skillsLayout` `nested` or `flat` still parses.
- [ ] Fresh install writes omit `skillsLayout` on host and user projects.
- [ ] Settings UI has no skills-layout control; saving does not require or rewrite the field as a discovery mode.
- [ ] Changing profile still applies that profile’s default roots and `indexFile`.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- TypeScript `SkillsLayout` may remain only if still on the parsed object as optional; prefer omitting from `WhiteRoomProject` if nothing reads it.
- Prior art: `config.test.ts`; `install-white-room.test.ts` default assertions; `settings.js` profile defaults.
