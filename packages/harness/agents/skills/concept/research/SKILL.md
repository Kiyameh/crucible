---
name: research
description: >
  Investigate a topic in depth across all relevant sources—project docs, codebase, web,
  and user-provided inputs—and synthesize cited findings. Use when a topic needs thorough
  cross-source research, evidence-backed option comparison, or deep context before deciding.
metadata:
  version: "1.0.0"
  updated: "2026-12-20"
  dependencies: "context-store, knowledge-store, specs-store, technical-web-research"
  category: concept
---

# Research

Investigate the requested topic thoroughly and deliver grounded, cited findings. Keep the process adaptable to the question rather than forcing a rigid template.

## Scope & Delegation

If the goal is ambiguous, clarify the research question briefly before digging. When gathering spans many files, pages, or sources, prefer delegating heavy reading to a subagent with a fresh context window so raw noise stays out of the main conversation.

## Sources

Pull from whichever sources bear on the question:

- **Project docs:** Consult `context-store`, `knowledge-store`, and `specs-store` for existing conventions, vocabulary, ADRs, and specs.
- **Codebase:** Inspect relevant source, tests, and configuration directly.
- **Web:** Search and read primary sources; invoke `technical-web-research` when verifying library APIs, versions, breaking changes, or external technical solutions.
- **User-provided sources:** Use any files, links, tools, or MCPs available in the session.

Trace claims back to their primary source whenever one exists—treat secondary summaries as pointers to the primary.

## Output

Deliver the synthesis directly in the conversation context by default; write it to a file only when the user explicitly asks to persist it.

Keep findings concise, cited, and honest about confidence: separate **verified facts** (with source paths or URLs), **conflicts or trade-offs**, and **open unknowns**.
