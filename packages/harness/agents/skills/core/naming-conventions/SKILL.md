---
name: naming-conventions
description: Apply naming conventions for files, variables, components, URLs, and tests. Use when creating or renaming anything that needs a name.
metadata:
  version: "1.0.1"
  updated: "2026-12-20"
  dependencies: ""
  category: core
---

# Naming Conventions

## Trigger

Use when creating files, variables, components, URLs, or anything else that needs a name.

## UPPERCASE SNAKE

- Global constants `const GLOBAL_CONFIG = ....`

## camelCase

- Local constants `const greenObject = ....` _(limited scope)_
- Functions `createThing()`
- Variable names `let blueObject = ....`
- Properties `firstName: "John"`

## kebab-case

- HTML ids `id="my-id"`
- URLs `/my-profile/`
- Page names `big-page.astro` _(prefer simple names)_
- Directories `components` _(prefer simple names)_
- `.ts` files `astro-container` _(prefer simple names)_

## PascalCase

- Components `Button.astro`
- Classes `Person.ts`

## Tests:

- Name them after the object they test, with a `.test.` suffix
- In the pages folder (`app/pages`), always start with an underscore `_mypage.test.ts`
