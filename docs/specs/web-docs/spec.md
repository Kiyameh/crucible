Status: approved

## Problem Statement

Crucible is three products. Docs live as English Markdown in `docs/site/` with no app, no per-product sidebar, and no public URL tree. `_index.md` files are TOCs, not pages. Landings sit beside reference pages. A reader cannot switch products in chrome or land on a product splash that feels like its own site. `packages/web` does not exist. The White Room dashboard stays a static tree; this site is not that UI.

## Solution

One private Astro + Starlight app at `packages/web` (`@kiyameh/crucible-web`) publishes one docs site. Three product topics (CLI, Harness, White Room) share the host and Pagefind index. Each topic has its own sidebar. Product switching lives in the header. `/` is an umbrella splash, not a topic. Canonical pages after ship are `packages/web/src/content/docs/`. Facts stay those in `docs/site/`. Copy stays English.

## User Stories

1. As a reader on any docs URL, I want a header `<nav>` of the three products, so that I can switch product without using the sidebar.
2. As a reader on a product URL, I want that product marked `aria-current="page"` in the header, so that I know which docs I am in.
3. As a reader, I want a Crucible home control that always goes to `/`, so that I can leave a product and return to the umbrella.
4. As a reader on `/`, I want no product marked current, so that the umbrella is not a fourth product.
5. As a keyboard user, I want Tab, Shift+Tab, and Enter to reach and activate home and product links, with a visible focus ring that meets WCAG AA, so that I do not need a pointer.
6. As a reader inside CLI, Harness, or White Room docs, I want the sidebar to list only that product’s pages, so that the other two products do not appear as a topic list above the sidebar.
7. As a reader on `/cli/`, `/harness/`, or `/white-room/`, I want a splash with that product’s landing facts and CTAs, so that the first product URL is a landing, not a TOC.
8. As a reader on the CLI splash, I want the install command `npx --yes @kiyameh/crucible-cli` and a path into CLI get-started, so that I can install or read next.
9. As a reader on the Harness splash, I want the same CLI install command (the harness has no bin) and a path into Harness get-started, so that I do not look for a harness npm command.
10. As a reader on the White Room splash, I want `npx --yes @kiyameh/crucible-white-room` and `node .crucible/serve.mjs`, plus a path into White Room get-started, so that copy and serve stay two steps.
11. As a reader on `/`, I want three product entries that link to `/cli/`, `/harness/`, and `/white-room/`, so that the umbrella names the split and sends me into a product.
12. As a reader, I want Starlight Pagefind search to query the whole site, so that a Harness term is findable while I am in CLI docs.
13. As a reader who hits an unknown path, I want a 404 that keeps header chrome, site-wide search, and a way to `/`, so that a bad URL is recoverable.
14. As a reader, I want kebab-case product prefixes (`/cli/…`, `/harness/…`, `/white-room/…`), so that URLs match product names.
15. As a reader, I want former `docs/site/<product>/index.md` content at `/<product>/get-started`, so that get-started is not the splash.
16. As a developer of Crucible, I want `@kiyameh/crucible-web` private with no bin, so that the docs site is not an npx product.
17. As a developer of Crucible, I want `packages/web` on the root workspaces list, so that the site installs with the repo.
18. As a developer of Crucible, I want root scripts `web` and `web:build`, so that I run and build the site from the workspace root.
19. As a developer of Crucible, I want this package not to be `app/`, so that White Room’s dashboard stays a static `.crucible/` tree.
20. As a developer of the site, I want Node `>=22.23.4` on the web package (local 22.23.5), so that Astro 7 and Starlight 0.42+ run.
21. As a developer of the CLIs, I want CLI, Harness, and White Room engines to stay Node 20+, so that the docs site does not raise their runtime.
22. As a developer of the site, I want `starlight-links-validator` to fail `web:build` on broken internal links, so that moved Markdown does not ship dead hrefs.
23. As a reader, I want placeholder chrome until real logo, marks, favicon, and OG files exist, so that the site does not invent brand art.

## Implementation Decisions

### Package and workspace

- New workspace package `packages/web`. npm name `@kiyameh/crucible-web`. `"private": true`. No `bin`. Not published.
- Root `workspaces` includes `packages/web` next to `packages/cli`, `packages/harness`, and `packages/white-room`.
- Root scripts: `web` runs the web package `dev` server; `web:build` runs the web package production build. Match existing `npm --prefix packages/<pkg>` style. No product bin at the repo root.
- Root `prepare`, `test`, and `typecheck` still target the CLIs. They do not have to build the docs site. `web:build` is the docs quality gate.
- Root `engines.node` stays `>=20`. `packages/web` sets `engines.node` to `>=22.23.4`. Developers of the site use Node 22.23.5. CLI, Harness, and White Room keep `>=20`.
- Do not add an `app/` package. Do not move White Room onto Astro. Do not rewrite `packages/cli`, `packages/harness`, or `packages/white-room` for this site.

### Stack

- Astro `^7.2.10` and `@astrojs/starlight` `>=0.42`.
- Product independence: `starlight-sidebar-topics` (HiDeoo). That plugin’s peers are `@astrojs/starlight` `>=0.42` and `astro` `^7.2.10`.
- One Starlight site. Three topics. Topic labels: CLI, Harness, White Room. Topic links: `/cli/`, `/harness/`, `/white-room/`. `/` is not a topic.
- Site `title` is Crucible. `lang` is `en`. Starlight built-in light/dark. No custom design system (`docs/context/styling/theme.md` is empty).
- Pagefind stays on. Search is site-wide. Topic membership does not filter the index.
- `starlight-links-validator` is a Starlight plugin. `web:build` fails on broken internal links.

### Header product switcher

- Topics appear in the header, not above the sidebar.
- Override `Sidebar` with Starlight’s default `Sidebar.astro` so the plugin still filters sidebar items per topic and does not render the topic list in the sidebar.
- Override `Header` and/or `SiteTitle` to render a `<nav>` of products from `Astro.locals.starlightSidebarTopics`. Prefer keeping Starlight’s Search, theme, and skip link. Put the product list next to the home control.
- The `<nav>` has an accessible name (for example `aria-label="Products"`). Each item is a link to that topic’s landing.
- A Crucible home link (wordmark or text) always targets `/`. It is not a fourth topic.
- When a topic is current, that product link sets `aria-current="page"`. On `/` and on 404, no product link is current. The home link may use `aria-current="page"` on `/`.
- Product chrome uses text labels until product marks exist. Keyboard order follows visual order. Focus is visible. Do not drop `outline` without an AA replacement (≥3:1). Contrast for text and controls meets WCAG 2.1 AA. One `h1` per page. `html` has `lang="en"`.

### Routes

Starlight content files under `packages/web/src/content/docs/` own these kebab-case paths (trailing slash follows Starlight’s default):

| URL | Page |
| --- | --- |
| `/` | Umbrella splash. Three products. Not a topic. |
| `/cli/` | CLI landing. `template: splash`. |
| `/cli/get-started` | CLI get-started. |
| `/cli/install` | Install. |
| `/cli/update` | Update. |
| `/cli/remove` | Remove. |
| `/cli/propose` | Propose. |
| `/cli/lockfile` | Lockfile. |
| `/cli/agent-targets` | Agent targets. |
| `/cli/troubleshooting` | CLI troubleshooting. |
| `/cli/reference` | Reference. |
| `/harness/` | Harness landing. `template: splash`. |
| `/harness/get-started` | What a harness is. |
| `/harness/phases` | Phases. |
| `/harness/skills` | Skills. |
| `/harness/rules` | Rules. |
| `/harness/stores` | Stores. |
| `/harness/stacks` | Stacks. |
| `/harness/contribute` | Contribute. |
| `/white-room/` | White Room landing. `template: splash`. |
| `/white-room/get-started` | White Room get-started. |
| `/white-room/install` | Install. |
| `/white-room/serve` | Serve. |
| `/white-room/sources` | Sources. |
| `/white-room/panels` | Panels. |
| `/white-room/config` | config.json. |
| `/white-room/memory` | Memory. |
| `/white-room/troubleshooting` | White Room troubleshooting. |

Unknown paths render Starlight’s 404. The 404 keeps the header (home + product `<nav>`), Pagefind, and a link to `/`. It is not a product topic.

### Content source and mapping

- Current source: English Markdown in `docs/site/`.
- Canonical after ship: `packages/web/src/content/docs/`. Edit there. Do not keep a second live tree in `docs/site/` after the move.
- Every published page has Starlight `title` and `description`. If the source has no `description`, add one sentence from that page’s facts. Do not add product claims the source does not make.
- Map `navOrder` to `sidebar.order`. Keep source `title`s. Body facts stay the source facts. English only.
- Splash pages use `template: splash` and Starlight `hero`. Topic landings are the topic `link`. They are not sidebar items. Sidebar lists the get-started and reference pages for that topic, ordered by `sidebar.order`.
- Rewrite in-body links to the new routes. `docs/site/<product>/index.md` targets become `/<product>/get-started`. Landing targets become `/cli/`, `/harness/`, `/white-room/`. Cross-product links stay allowed; search is site-wide.
- Do not publish these as pages: `docs/site/cli/_index.md`, `docs/site/harness/_index.md`, `docs/site/white-room/_index.md`, `docs/site/README.md`, `docs/site/landings/README.md`.

| Source | Destination | Notes |
| --- | --- | --- |
| (facts from `docs/site/README.md`) | `index.md` | Umbrella splash at `/`. New Starlight page; not a copy of README as a route. |
| `docs/site/landings/cli.md` | `cli/index.md` | `template: splash` + `hero`. CTA: CLI install command + get-started. |
| `docs/site/landings/harness.md` | `harness/index.md` | `template: splash` + `hero`. CTA: CLI install command + get-started. |
| `docs/site/landings/white-room.md` | `white-room/index.md` | `template: splash` + `hero`. CTA: White Room install, serve, get-started. |
| `docs/site/cli/index.md` | `cli/get-started.md` | `sidebar.order` 1. Title Get started. |
| `docs/site/cli/install.md` | `cli/install.md` | `sidebar.order` 2. |
| `docs/site/cli/update.md` | `cli/update.md` | `sidebar.order` 3. |
| `docs/site/cli/remove.md` | `cli/remove.md` | `sidebar.order` 4. |
| `docs/site/cli/propose.md` | `cli/propose.md` | `sidebar.order` 5. |
| `docs/site/cli/lockfile.md` | `cli/lockfile.md` | `sidebar.order` 6. |
| `docs/site/cli/agent-targets.md` | `cli/agent-targets.md` | `sidebar.order` 7. |
| `docs/site/cli/troubleshooting.md` | `cli/troubleshooting.md` | `sidebar.order` 8. |
| `docs/site/cli/reference.md` | `cli/reference.md` | `sidebar.order` 9. |
| `docs/site/harness/index.md` | `harness/get-started.md` | `sidebar.order` 1. Title What is a harness. |
| `docs/site/harness/phases.md` | `harness/phases.md` | `sidebar.order` 2. |
| `docs/site/harness/skills.md` | `harness/skills.md` | `sidebar.order` 3. |
| `docs/site/harness/rules.md` | `harness/rules.md` | `sidebar.order` 4. |
| `docs/site/harness/stores.md` | `harness/stores.md` | `sidebar.order` 5. |
| `docs/site/harness/stacks.md` | `harness/stacks.md` | `sidebar.order` 6. |
| `docs/site/harness/contribute.md` | `harness/contribute.md` | `sidebar.order` 7. |
| `docs/site/white-room/index.md` | `white-room/get-started.md` | `sidebar.order` 1. Title White Room. |
| `docs/site/white-room/install.md` | `white-room/install.md` | `sidebar.order` 2. |
| `docs/site/white-room/serve.md` | `white-room/serve.md` | `sidebar.order` 3. |
| `docs/site/white-room/sources.md` | `white-room/sources.md` | `sidebar.order` 4. |
| `docs/site/white-room/panels.md` | `white-room/panels.md` | `sidebar.order` 5. |
| `docs/site/white-room/config.md` | `white-room/config.md` | `sidebar.order` 6. Title config.json. |
| `docs/site/white-room/memory.md` | `white-room/memory.md` | `sidebar.order` 7. |
| `docs/site/white-room/troubleshooting.md` | `white-room/troubleshooting.md` | `sidebar.order` 8. |

Hero `actions` are links. The npx strings are not URLs. Show install commands in the splash body (or hero content) as copyable commands. Use `hero.actions` for in-site next steps (get-started). Keep landing headlines, descriptions, and FAQ facts from the landing files.

### Assets

Brand files live under `packages/web/src/assets/` and `packages/web/public/`. Do not invent extra marks. Header products stay text; lockups go on product splash heroes. Extension lockup and OG stay on disk and out of the nav.

Slots (paths under `packages/web/`):

| Slot | Role |
| --- | --- |
| `src/assets/logo-light.svg` | Site logo, light scheme. Starlight `logo.light`. |
| `src/assets/logo-dark.svg` | Site logo, dark scheme. Starlight `logo.dark`. |
| `src/assets/mark-cli.svg` | CLI lockup on the CLI splash. |
| `src/assets/mark-harness.svg` | Harness lockup on the Harness splash. |
| `src/assets/mark-white-room.svg` | White Room lockup on the White Room splash. |
| `src/assets/mark-extension.svg` | Extension lockup. Reserved; not in chrome. |
| `public/favicon.svg` | Favicon. |
| `public/apple-touch-icon.png` | Apple touch icon. |
| `src/assets/og-home.jpeg` | Open Graph image for `/`. |
| `src/assets/og-cli.jpeg` | Open Graph image for CLI URLs. |
| `src/assets/og-harness.jpeg` | Open Graph image for Harness URLs. |
| `src/assets/og-white-room.jpeg` | Open Graph image for White Room URLs. |
| `src/assets/og-extension.jpeg` | Open Graph for Extension. Reserved. |

## Testing Decisions

- `web:build` is the gate. It must produce the route table above and fail when `starlight-links-validator` reports a broken internal link.
- Assert workspace membership (`packages/web`), package name `@kiyameh/crucible-web`, `private: true`, no `bin`, `engines.node` `>=22.23.4`, and root scripts `web` / `web:build`.
- Built HTML on a product doc URL includes the products `<nav>`, `aria-current="page"` on that product, and a home href of `/`. Built HTML on `/` has the same nav with no product `aria-current="page"`.
- Built HTML on `/cli/get-started` (and the Harness/White Room equivalents) does not include the plugin topic list as sidebar items for the other products. Sidebar links stay inside the current prefix.
- Splash builds (`/`, `/cli/`, `/harness/`, `/white-room/`) include the landing CTAs named in the user stories.
- 404 template still exposes header nav and Pagefind.
- Do not pixel-test theme or placeholder assets. Do not require Playwright for the first ship if build HTML assertions cover chrome landmarks. Do not boot White Room `serve.mjs` or run CLI install in these tests.

## Out of Scope

- i18n / locales (`docs/context/interface/i18n.md` is empty).
- Auth, accounts, or gated docs.
- Choosing a hosting provider, DNS, or CI deploy target.
- Rewriting CLI, Harness, or White Room packages, bins, or dashboard UI.
- A custom design system or theme tokens (`docs/context/styling/theme.md` is empty). Starlight default theme.
- Inventing logo, product marks, favicon, apple-touch, or OG art.
- An `app/` package or a frontend framework for White Room.
- A docs-site npm bin or npx entry.
- Publishing `@kiyameh/crucible-web`.
- Per-topic search indexes. Pagefind stays site-wide.
- Changing CLI/Harness/White Room Node 20+ engines to 22.

## Further Notes

- Seam: Starlight config (`starlight-sidebar-topics` + component overrides + `starlight-links-validator`) and the content collection. Sidebar filtering is the plugin. Topic UI is the header override.
- Trade-off: one host and one Pagefind index keep cross-product links and search honest. Independence is chrome and sidebars, not three deploys.
- Trade-off: default Starlight `Sidebar.astro` drops the plugin’s topic list. Without that override, topics render above the sidebar and the header switcher duplicates them.
- Assumption: `Astro.locals.starlightSidebarTopics` is the topic list the header maps over (`label`, `link`, current flag). Do not hard-code a second product list that can drift from plugin config.
- Assumption: splash `template` hides the in-page sidebar on landings; header switcher still shows. Doc pages show the filtered sidebar.
- White Room chrome in the dashboard still says Crucible. This site may say White Room in the product nav; that does not rename the dashboard.
