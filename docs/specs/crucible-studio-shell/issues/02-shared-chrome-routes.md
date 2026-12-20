Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Ship three static panel pages with shared chrome and placeholders.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#6, #9–#16, #18–#20
- **Relevant Decisions:** `/`, `/rules.html`, `/docs.html`; shared css/js; aria-current in HTML; no selector or ratings.

## Scope & Target Modules

- `template/.crucible/index.html`, `rules.html`, `docs.html`, `chrome.css`, `chrome.js`.
- MIME for css/js in `serve.mjs`. Replace the inventory dump on `/`.
- Tests fetch the shipped Studio root.

## Acceptance Criteria

- [ ] `/` is Skills chrome with placeholder main and `aria-current` on Skills.
- [ ] `/rules.html` and `/docs.html` likewise for their panels.
- [ ] All three include links to `/`, `/rules.html`, `/docs.html` and the text Harness Studio.
- [ ] Host and project elements exist for chrome.js to fill.
- [ ] No project select and no rating controls.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Point `studioRoot` at `template/.crucible`. Do not assert Stitch mock project names.

## Comments

- 2026-12-20: Implemented.
