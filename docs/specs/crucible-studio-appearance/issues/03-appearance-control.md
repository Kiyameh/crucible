Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Add the header appearance cycle button on all three routes and wire it to persist and apply.

## Context & Spec Reference

- **Satisfies User Stories:** #1, #3, #6–#9, #20–#22
- **Relevant Decisions:** header cycle button `appearance-cycle`; system → dark → light; accent border only; English `aria-label`; Tabler `sun`, `moon`, `device-desktop`; no `<select>`.

## Scope & Target Modules

- `template/.crucible/index.html`, `rules.html`, `docs.html`
- `template/.crucible/chrome.js`
- `template/.crucible/icons/sun.svg`, `moon.svg`, `device-desktop.svg`
- `cli/src/studio/serve.test.ts` (`assertChrome` + appearance ids)
- Do not implement icon masks (issue 04) beyond using `.studio-icon` like today.

## Acceptance Criteria

- [x] All three pages render `appearance-cycle`; `aria-label` names the stored preference.
- [x] Clicking the button cycles preference, writes `harness_studio_appearance`, and updates `html.dark` via the resolver.
- [x] System listens to `prefers-color-scheme` `change` while that preference is active.
- [x] `assertChrome` still asserts no `<select>`.
- [x] `/icons/sun.svg`, `/icons/moon.svg`, `/icons/device-desktop.svg` return 200 + SVG MIME.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Fetch Tabler SVGs the same way existing icons were vendored. If a download fails, stop and list URLs.
- HTTP tests assert landmarks, not storage.
- Depends on issue 01. Can land after or with 02; classes on the new control must use semantic tokens if 02 already landed.

## Comments

- 2026-12-21: Implemented.
- 2026-12-21: Replaced the three sidebar buttons with one header cycle control.
