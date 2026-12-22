---
name: to-context
description: Store settled project or styling conventions from the conversation into docs/context/ via context-store.
disable-model-invocation: true
metadata:
  version: "1.0.0"
  updated: "2026-12-20"
  dependencies: "context-store"
  category: concept
---

# To Context

Invoke `context-store` to store the settled project or styling characteristics from the current conversation (or the user's prompt) into `docs/context/`.

1. **Extract:** Identify the concrete stack, architecture, interface, DX, or styling rules to persist. If the target conventions are missing, vague, or conflict with existing context, ask the user to clarify before writing.
2. **Store:** Follow `context-store` conventions strictly—read only the relevant topic files, upsert each rule into its canonical file, and respect its scope boundaries and lazy-initialization rules.
3. **Report:** List the created or updated file paths and note anything left out because it belongs in another store.
