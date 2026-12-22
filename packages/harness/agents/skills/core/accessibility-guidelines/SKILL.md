---
name: accessibility-guidelines
description: Lightweight guide for reviewing web accessibility (WCAG AA) during interface development. Use when designing or modifying components/pages, forms, navigation, modals, and any UI interaction
metadata:
  version: "1.0.0"
  updated: "2026-12-09"
  dependencies: ""
  category: core
---

# Web Accessibility (A11y)

Compact practical guide so **every interface meets at least WCAG 2.1 AA** and is usable with keyboard, screen reader, and different visual settings.

## When to use this skill

Use this skill **continuously**, especially when:

- **You design or modify UI**
- **You create forms**
- **You implement complex interaction**: modals, dialogs, dropdowns, tabs, menus, sliders.
- **You review a view**

## Expected result (mandatory minimums)

For a view to be **acceptable**, these must always hold:

- **Keyboard**: everything is usable with keyboard only, with no focus traps.
- **Visible focus**: there is always a clear focus indicator with enough contrast.
- **Alternative text**: every meaningful image/icon has an accessible name.
- **Labeled forms**: no field relies on `placeholder` alone.
- **Contrast**: text and controls meet WCAG AA.
- **Semantic structure**: logical HTML (headings, landmarks, native roles).

The rest of the rules improve quality, but these are **non-negotiable**.

---

## Quick checklist (for each screen)

Go through this list before treating a UI as done:

### 1. Structure and semantics

- [ ] The page has the correct `lang` on `html` (for example `lang="en"`).
- [ ] There is **a single `h1`** per page and heading hierarchy is logical (`h2`, `h3`…).
- [ ] Native HTML elements (`button`, `a`, `nav`, `main`, `header`, `footer`) are used instead of `div`/`span` with ARIA when possible.
- [ ] Primary navigation is consistent across pages and, when applicable, has a `nav` with a descriptive `aria-label`.
- [ ] There is a **skip link** to the main content (`Skip to main content`) that appears on focus.

### 2. Images, icons, and alternative text

- [ ] Every **meaningful image** has a descriptive `alt`.
- [ ] **Decorative** images use `alt=""` and/or `aria-hidden="true"`.
- [ ] Buttons/icons without visible text (hamburger menu, close, etc.) have an **accessible name** (`aria-label` or visually hidden text).

### 3. Keyboard and focus

- [ ] Everything that can be done with a mouse can be done with **Tab / Shift+Tab + Enter/Space**.
- [ ] Focus order follows **visual order** and is not manipulated with `tabindex > 0`.
- [ ] `outline: none` is never used without providing a clear alternative focus style.
- [ ] Modals, dialogs, and menus:
  - [ ] In modals, focus moves inside the modal on open and is **trapped** there until close.
  - [ ] It can be closed with the **Escape** key and with the close button.
  - [ ] On close, focus returns to a logical element (usually the trigger).

### 4. Forms and errors

- [ ] Every `input`, `select`, `textarea` has an **explicit or implicit label** (never `placeholder` only).
- [ ] Required fields are indicated with clear text, not color alone.
- [ ] Error messages:
  - [ ] Are associated with the field (`aria-describedby` or a clear visual relationship).
  - [ ] Are announced to screen readers (`role="alert"` or a container with `aria-live`).
  - [ ] On submit with errors, focus moves to the **first field with an error** or to an accessible summary.

### 5. Color, contrast, and motion

- [ ] Normal text has contrast ≥ **4.5:1** against the background; large text (≥18px or ≥14px bold) ≥ **3:1**.
- [ ] **Focus/hover/active** states also keep enough contrast (≥3:1).
- [ ] Information is never conveyed by color alone (add an icon, text, or pattern).
- [ ] Animations **respect `prefers-reduced-motion`**: they are disabled or reduced for users who prefer that.

### 6. ARIA and dynamic content

- [ ] Native elements first; ARIA only when there is no HTML equivalent.
- [ ] Any custom component (tabs, accordions, menus, dialogs) follows known ARIA patterns:
  - `role="tablist"`, `role="tab"`, `role="tabpanel"` for tabs.
  - `role="dialog"`, `aria-modal="true"` for modals.
- [ ] Important state changes (notifications, search results, form submissions) are announced with **live regions** (`aria-live="polite"` or `"assertive"`).

---

## Recommended flow during development

### Phase 1: Design / layout

- **Think in semantic HTML from the start**: define headings, landmarks (`header`, `main`, `nav`, `footer`), and content structure.
- Make sure the UI works **mobile first** without depending on hover effects.
- Define from design:
  - Colors with AA contrast.
  - Visible focus states for every interactive component.

### Phase 2: Implementation

When implementing components (Astro or React):

- Always use native tags:
  - Navigation links → `a` with `href`.
  - Actions → `button type="button"` (or `submit` in forms).
- When you create complex components (tabs, dropdowns, modals), review:
  - Focus management (entry, movement, exit).
  - Keyboard events (Enter, Space, Escape, arrows when relevant).
  - Minimum necessary ARIA attributes (do not add redundant attributes).

### Phase 3: Quick testing

For every important page/view:

- **Manual keyboard test**:
  - Use only Tab / Shift+Tab, Enter, and Space.
  - Check that you always know where focus is.
  - Verify you can open/close modals, menus, dropdowns and activate every control.
- **Zoom and responsive**:
  - Scale to at least **200%** and check that content remains usable (no clipped text or inaccessible elements).
- **Light automation** (when applicable):
  - Run a check with **Lighthouse (Accessibility category)** or **axe DevTools** and fix critical violations:
    - Missing `alt`, missing labels, insufficient contrast, focus problems, etc.

---

## Critical errors to avoid (they break accessibility)

Treat these problems as **blockers** before shipping:

- **Missing alternative text** on meaningful images or action icons.
- **Form fields without an associated label**.
- **Controls inaccessible by keyboard** (mouse click only, or `onClick` without keyboard support).
- **Keyboard traps**: focus that cannot leave a component, or that disappears.
- **Missing or too-subtle focus indicator** (for example, removing `outline` with no clear alternative).
- **Insufficient contrast** on primary text or interactive controls.
- **Page language not defined** (`<html lang="…">` missing or incorrect).

---

## How to use this skill on a PR

When reviewing a UI PR:

1. **Identify the scope**: which components/pages change?
2. **Apply the quick checklist** on those components:
   - Semantics and structure.
   - Keyboard and focus.
   - Forms and errors (if applicable).
   - Contrast and use of color.
3. **If there is time**, run a quick keyboard pass and, optionally, an automated tool.
4. **Mark explicitly** in the review comment whether the accessibility minimums are met.

---

## Useful external references (no need to memorize them)

Use these references only when more detail is needed:

- WCAG 2.1 / 2.2 Quick Reference (criteria by level A/AA/AAA).
- WAI-ARIA Authoring Practices (patterns for tabs, menus, dialogs, etc.).
- axe-core and Lighthouse docs for interpreting automated violations.
