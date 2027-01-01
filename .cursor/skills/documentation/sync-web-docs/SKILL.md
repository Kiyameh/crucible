---
name: sync-web-docs
description: >-
  Sync public docs on the Crucible Starlight site after CLI, Harness, or White
  Room work. Use when a command, flag, lockfile, skill, rule, context doc,
  install, serve, or dashboard contract changes, or when the user asks to
  document or update packages/web content.
metadata:
  version: "1.0.0"
  updated: "2027-01-01"
  dependencies: ""
---

# Sync Web Docs

Keep the **site** (`packages/web`) aligned with the public contract of CLI, Harness, and White Room. Map the live tree. Do not recall a page list.

Code and the three package READMEs are source of truth. Specs and `docs/site/` are not the site.

## 1. Map

Read, do not remember:

| Lookup | What it tells you |
| --- | --- |
| `packages/web/astro.config.mjs` | Products: each topic `label`, `link`, and `items` slugs. That is the sidebar. |
| `packages/web/src/overrides/SiteTitle.astro` | Header items that are not topics (disabled entries included). |
| Glob `packages/web/src/content/docs/**/*.md` | Live pages. Product folder. `index.md` is the landing. Other files are pages. |
| Frontmatter of the landing plus any page whose slug or title matches the change | Hero, sidebar, and whether the page already owns the seam. |
| `packages/<cli\|harness\|white-room>/README.md` | Public names, bins, and boundaries for that product. |
| `packages/web/package.json` | Site scripts (`typecheck`, `build`). |

`docs/site/` is draft. Installed `docs/context/` is harness content, not the site.

Done when you can name the owning product, the live pages that already cover the seam, and whether the header or sidebar already has a slot.

## 2. Verdict

Choose one. State it with target paths before writing.

- **Patch** — a live page already owns the seam (same command, flag, file the user installs, or dashboard behavior).
- **Add** — a public seam has no page. New file in that product folder, plus its slug in that topic’s `items`.
- **Skip** — no public contract changed. Stop and say so in two lines.

Write only in the owning product folder. Cross-link; do not copy. Touch the product landing when the product story changed. Touch home (`src/content/docs/index.md`) only when the three-product story changed. Patch the matching package README when the npm contract changed.

Done when the verdict names every file that will change, or skip.

## 3. Source

For every claim you will publish, read the implementation: flags, `--help`, tests, and the package README. Drop anything those sources do not support.

Done when each sentence in the draft traces to one of those sources.

## 4. Draft

Follow [references/voice.md](references/voice.md).

- Copy frontmatter keys from a sibling in the same folder. Landings also copy `template: splash` and the `hero` shape from another landing.
- New filenames are kebab-case. The Starlight slug is the path under `src/content/docs/` without `.md`.
- Match sibling heading patterns (what it is, flags, FAQ) instead of inventing a template.
- New pages: set `sidebar.order` from the neighboring files in that folder.

Done when the markdown exists at the verdict paths.

## 5. Wire

If you added a page, append its slug to that product’s `items` in `astro.config.mjs`. The explicit list is the sidebar; a file on disk is not enough.

Leave topics, header extras, and overrides untouched unless the verdict named them.

Done when the sidebar list and the content tree agree.

## 6. Verify

```bash
npm --prefix packages/web run typecheck
npm --prefix packages/web run build
```

Build runs the links validator. Fix broken links in this change.

If the verdict touched a landing, the header, or topics, check that surface in the browser.

Done when typecheck and build pass, and any chrome you changed has been seen in the browser.
