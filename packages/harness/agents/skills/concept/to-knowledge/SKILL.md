---
name: to-knowledge
description: Store domain vocabulary or architectural decisions from the conversation into docs/ via knowledge-store.
disable-model-invocation: true
metadata:
  version: "1.0.0"
  updated: "2026-12-20"
  dependencies: "knowledge-store"
  category: concept
---

# To Knowledge

Invoke `knowledge-store` to store canonical domain terms (`docs/GLOSSARY.md`) and/or architectural decisions (`docs/adr/`) from the current conversation (or the user's prompt).

1. **Extract:** Identify the domain terms and/or architectural decisions to persist. If a term's meaning, a decision's rationale, or which artifact type applies is unclear, ask the user to clarify before writing.
2. **Store:** Follow `knowledge-store` and its reference formats strictly—read existing knowledge first to stay consistent, upsert glossary terms cleanly free of implementation details, and publish or supersede ADRs only when the decision meets the ADR bar.
3. **Report:** List the created or updated file paths and flag any candidate decision skipped for not meeting the ADR bar.
