---
name: write-for-humans
description: "Rewrite or draft prose so it reads human, not like a chatbot. Use when humanizing, editing, or writing human-facing text in Spanish or English."
metadata:
  version: "1.0.0"
  updated: "2026-12-09"
  dependencies: ""
  category: tools
---

Router for human-facing prose. Pick the reference that matches the **target language of the text**, then follow it. Do not mix the two banks of tells.

- **Spanish** → [references/humanamente.md](references/humanamente.md)
- **English** → [references/humanizer.md](references/humanizer.md)

If the language is mixed or unclear, ask once. Default to the language of the source text, not the chat.

To refresh a reference, replace it with `SKILL.md` from its upstream (link at the top of each file). Keep that upstream line when you replace.
