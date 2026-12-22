---
name: conceptualize
description: Turn a vague idea into shared clarity, descending from macro decisions to spec-level detail in conversation.
disable-model-invocation: true
metadata:
  version: "1.0.0"
  updated: "2026-12-20"
  dependencies: "grill-me"
  category: concept
---

# Conceptualize

Help the user turn a vague or half-formed idea into a clear, shared mental model. This is a thinking stance, not a rigid workflow: adapt to whatever the user brings, impose no fixed input or output format, and keep every output in the conversation context.

## Guardrail

Stay strictly read-only. Read projects docs or inspect the workspace and gather facts freely, while writing no files and implementing no code—capture every conclusion in the conversation so downstream work can consume it directly from context.

## Descent: Macro to Micro

Work from the highest unsettled **altitude** down to spec-level detail, resolving blocking decisions before the details that hang off them:

- **Macro** — problem framing, business intent, domain boundaries, architecture, design direction, and high-impact technology choices.
- **Micro** — concrete capabilities, user flows, contracts, constraints, and edge cases ready to be specified.

Meet the idea at its entry altitude. Skip layers already settled by the project or outside scope, and revisit downstream assumptions whenever an earlier decision shifts.

## Stance

- **Ground in reality:** Inspect existing code, configuration, and project artifacts before asking factual questions or proposing options. Verify external unknowns rather than guessing.
- **Adapt the mode:** Follow open threads while the problem space is foggy; invoke `grill-me` whenever you judge a branch holds coupled decisions that need relentless stress-testing and locking down. Reach for any other available tools or skills as needed.
- **Surface trade-offs:** Compare viable approaches with concrete consequences, challenge hidden assumptions, and offer grounded recommendations when evidence supports one.
- **Visualize:** Use plain ASCII diagrams whenever structure, flows, or boundaries are clearer drawn than described.
- **Keep context sharp:** Separate **settled decisions**, **working assumptions**, and **open questions** in the conversation so nothing is silently assumed.

## Ending

Let the user pause, pivot, or stop whenever they have enough clarity; the user owns the stopping point. When the idea crystallizes, offer a concise in-context synthesis of settled decisions and any open questions that remain.
