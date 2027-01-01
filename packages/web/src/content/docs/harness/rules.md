---
title: "Rules"
description: "Two routers always install. clean-code and clean-workflow are optional."
sidebar:
  order: 4
---

A rule is a convention the agent loads. There are two routers and two optional rules.

## Routers (always)

| id | Job |
| --- | --- |
| `project-context` | Reads `docs/context/{ecosystem,logic,interface,dx}`. In Cursor it points to a11y and naming skills. |
| `style-context` | Reads `docs/context/styling/{theme,layout,components,content}`. |

The CLI installs them on every `install`. `update` can refresh them. `remove` does not take them out.

If a flag names a router: warn `"Cannot remove context router"` and skip.

Why there is no router `remove`: they are the mandatory map to the context store. Without them the agent has no router to the conventions.

Claude and other also write the index `CLAUDE.md` / `AGENTS.md` (`<!-- crucible-rules -->` block). That index is protected the same way. `propose` does not include it.

If the context file is missing or empty, that convention does not apply. The agent does not invent rules.

## Optional

| id | Job |
| --- | --- |
| `clean-code` | Clean code principles. |
| `clean-workflow` | Read first, small edits, do not assume. |

`install` and `remove` do cover them.

## `alwaysApply`

The four files declare `alwaysApply: true` in the frontmatter.

On routers that holds from the first install. On optionals it holds **if** they are installed: install opt-in. Once installed, `alwaysApply: true` always loads them.

Cursor uses `.mdc` with YAML. Claude and other use `.md` without that Cursor frontmatter.

Next: [Stores](/harness/stores) · [Remove](/cli/remove)
