---
name: technical-web-research
description: >
  Conduct disciplined web research to verify library APIs, debug unfamiliar errors,
  check breaking changes, or compare technical solutions against local project versions.
  Use when knowledge may be outdated or when exact error/API verification is needed.
  Do not use for standard language syntax, local codebase searches, or pure logic tasks.
metadata:
  version: "1.0.0"
  updated: "2026-12-13"
  dependencies: ""
---

# Technical Web Research Protocol

Act as a technical researcher. Gather only the minimum external context required to solve the engineering problem accurately without polluting the context window.

## When to activate

- The user asks to research any topic in depth
- The user says "research", "deep dive", "investigate", or "what's the current state of"
- Deep knowledge is required about a technology or service used in the project

## Workflow

## 1. Understand the Goal

If the topic is unfamiliar, run one quick search to map the landscape.
If the goal or scope is not clearly defined, clarify it with short, concise questions.

## 2. Local Grounding First

Check local versions: inspect `package.json`, `Cargo.toml`, `pyproject.toml`, `go.mod`, or equivalent manifest files before forming any query. Never search generically if the project uses a specific version.

## 3. Query Formulation

For complex problems, break the topic into 3–5 research sub-questions.
Then, for each sub-question, choose a search query. Prefer keywords and technical language. Apply web search best practices.

## 4. Categorize Sources

Run queries through any available service (generic search or MCPs) and collect available sources (maximum 20). Rate each source on a scale of 1 to 5, where 5 is highly reliable and 1 is low reliability.

- Official documentation for a technology: 5
- A GitHub issues discussion: 4
- An SEO aggregator blog: 2
- Social media: 1

## 5. Execute Search

Pick the three most reliable sources and read each page in full.
For each source, draw a conclusion related to the original topic, note the publication date when available, the URL, and the reliability score (1–5).

## 6. Output Format

Output a concise **Research Brief** that includes, when applicable:

- **Verified Finding:** Facts corroborated in one or more sources
- **Discrepancies:** Claims that conflict across sources
- **Unresolved / Caveats:** Information that could not be corroborated or localized edge cases

Always phrase findings so reliability, date, and source URL are visible.

---

## Applied example: Can React 16 use `<Suspense>`?

Research question: whether apps on **React 16** can render the stable `<Suspense>` component and for which use cases.

### Verified Finding

- **Yes, but only from React 16.6.0 onward (October 23, 2018).** That release exports `<Suspense>` (formerly `unstable_Placeholder` in canary) along with `React.lazy()` for client-side code splitting. [5 — Nov 2018 — legacy.reactjs.org](https://legacy.reactjs.org/blog/2018/10/23/react-v-16-6.html); [5 — Oct 2018 — github.com](https://github.com/facebook/react/releases/tag/v16.6.0)

- **In React 16.6, the only officially supported use of Suspense is code splitting:** wrap a component loaded with `React.lazy(() => import(...))` and pass a `fallback` while the chunk loads. [5 — Nov 2018 — legacy.reactjs.org](https://legacy.reactjs.org/blog/2018/11/27/react-16-roadmap.html)

- **In React 16.6, concurrent mode and Suspense for data fetching were not production-ready.** In the launch umbrella issue, `@gaearon` confirms that v16.6 ships lazy loading only and only in sync mode; Concurrent Mode remained WIP. [4 — Oct 2018 — github.com](https://github.com/facebook/react/issues/13206)

- **Minimal valid usage on React 16.6+ (client):**

```tsx
import React, { lazy, Suspense } from "react";

const Other = lazy(() => import("./Other"));

export function App() {
  return (
    <Suspense fallback={<div>Loading…</div>}>
      <Other />
    </Suspense>
  );
}
```

[5 — legacy.reactjs.org](https://legacy.reactjs.org/docs/code-splitting.html)

### Unresolved / Caveats

- **“Suspense-like” APIs in later 16.x:** React 18+ documents Suspense for streaming SSR and data with libraries that suspend; that is **not** the same as the React 16.6 subset. Do not extrapolate current guidance from [react.dev](https://react.dev/reference/react/Suspense) to an app stuck on 16.6 without reading limitations from that era.

### Quick reference

| React 16 version | Stable `<Suspense>` | With `React.lazy` | Data fetching with Suspense | SSR with Suspense (16.6 era) |
| ---------------- | ------------------- | ----------------- | --------------------------- | ---------------------------- |
| 16.0 – 16.5      | No                  | No                | No                          | No                           |
| ≥ 16.6.0         | Yes                 | Yes (client)      | No (experimental/WIP only)  | No in 16.6                   |
