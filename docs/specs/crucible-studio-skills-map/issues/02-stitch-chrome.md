Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Replace the phase-04 header chrome with the Stitch sidebar shell in English on all three routes, and ship Tailwind, fonts, and Tabler SVGs.

## Context & Spec Reference

- **Satisfies User Stories:** #23–#25, #27–#29, #31
- **Relevant Decisions:** sidebar chrome; no project select; vendored assets; MIME for svg/fonts.

## Scope & Target Modules

- `template/.crucible/index.html`, `rules.html`, `docs.html`, `chrome.js`
- `template/.crucible/tailwind.config.js`, vendor Tailwind script, font CSS/files, `icons/*.svg`
- `template/.crucible/serve.mjs` MIME for `.svg`, `.woff2`, `.woff`
- `cli/src/studio/serve.test.ts` chrome assertions
- Do not implement map rendering in this ticket beyond Skills landmarks if already present from a later file; Rules/Docs mains stay placeholders.

## Acceptance Criteria

- [ ] All three pages use the sidebar shell: Harness Studio, host and project elements, English Skills/Rules/Docs nav, `aria-current` on the active item.
- [ ] No project `<select>`.
- [ ] Rules and Docs mains still placeholder copy.
- [ ] Tailwind config and Play script, font files, and Tabler SVGs are served from Studio (200 + MIME).
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Fetch shipped `template/.crucible`. Update `assertChrome` so Skills may contain rating UI later; Rules/Docs must not require map grids.
- If a font or SVG download fails, stop and list URLs for the human.

## Comments

- 2026-12-20: Implemented.
