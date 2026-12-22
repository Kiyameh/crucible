---
name: audit-accessibility
description: Audit a whole project or named views for WCAG 2.1 AA against accessibility-guidelines. Use when asked to review accessibility of a site, pages, screens, routes, or UI components.
metadata:
  version: "1.0.0"
  updated: "2026-12-20"
  dependencies: "accessibility-guidelines, context-store"
  category: validation
---

# Audit Accessibility

Evaluate a whole project, or the views named in the prompt, and decide whether each in-scope surface meets `accessibility-guidelines`. Do **not** modify production code during an audit unless explicitly requested afterward.

## 1. Resolve Scope

- **Named views:** If the prompt lists pages, routes, screens, files, or components, audit only those.
- **Whole project:** If the prompt asks for the project and names no views, discover every user-facing surface (routes, pages, layouts, shared navigation, forms, dialogs, and other interactive components).
- **Missing or ambiguous scope:** Ask which surfaces to audit. Do not guess.

Done when every in-scope surface is listed with its route, view, or component and the source files that render it.

## 2. Load Standards and Context

- **Quality Rubric:** Invoke `accessibility-guidelines`. Apply its mandatory minimums, quick checklist, recommended testing flow, and critical blockers. Do not restate those rules here.
- **Project Conventions (`context-store`):** Read `styling/theme.md`, `interface/i18n.md`, `interface/design-system.md`, and `interface/responsiveness.md` when those files have content. Skip empty files. Use them for contrast tokens, page language, component patterns, and zoom/responsive expectations.
- **Runtime:** If `context-store` (`ecosystem/commands.md`) documents how to run the app, use that. Otherwise infer from the repo. Prefer inspecting the rendered UI when a local server is already up or can be started from documented commands.

Done when the rubric is loaded and every relevant project convention for the in-scope surfaces has been read or confirmed empty.

## 3. Inspect Each Surface

For every in-scope surface:

- Read the source that produces the view: markup, components, styles, and interactive behavior.
- Check structure, names, labels, keyboard and focus, forms and errors, contrast and motion, and ARIA/dynamic content against `accessibility-guidelines`.
- When the rendered UI is available, follow that skill's keyboard, 200% zoom, and light-automation checks on the same surface.
- When a live check cannot run, audit from source and mark that check unverified. Do not treat an unverified minimum as a pass.

Done when every in-scope surface has a result for each mandatory minimum and each applicable checklist section, including which live checks ran.

## 4. Deliver the Audit Report

Present findings without altering production code. Group them by severity:

1. **High — Blockers:** Any failed mandatory minimum or critical error from `accessibility-guidelines` (include the surface, the evidence, and the rule that failed).
2. **Medium — Checklist gaps:** Applicable checklist items that fail but are not listed as blockers.
3. **Low — Quality:** Remaining improvements that raise quality above the AA minimum.
4. **Unverified:** Live checks that could not run, and why.

State explicitly whether the in-scope surfaces meet the accessibility minimums. Ask the user if they want the recommended fixes applied.
