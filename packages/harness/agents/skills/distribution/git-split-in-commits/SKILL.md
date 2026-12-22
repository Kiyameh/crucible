---
name: git-split-in-commits
description: "Split uncommitted work into atomic commits. Use when closing a feature, organizing git history, or the user asks to split commits."
metadata:
  version: "1.0.0"
  updated: "2026-12-09"
  dependencies: "git-commit"
  category: distribution
---

# Split changes into several commits

Do not invent a split: run only when the user asked, or when another skill invoked this one.

## Process

### 1. Analyze changes

```bash
git status
git diff --staged
git diff
```

### 2. Decide the split into several commits

- Separate changes into different thematic blocks.
- Each block should affect only one category, or at most two related categories:

```example
Commit1
 - Changes in @/schemas and @/collections
Commit2
 - Changes in @/components
Commit3
 - Changes in @/pages
```

- If a single commit affects more than 12 files, split it into subcommits

```example
Commit1
 - Changes in @/schemas and @/collections
Commit2
 - Changes in @/components/blog
Commit3
 - Changes in @/components/onboard
Commit4
 - Changes in @/pages
```

### 3. Order commits by dependencies

- Avoid commits that are not functional without later commits.
- Organize commits inside-out in the architecture

```example
1. Core changes: schemas/types/config/collections
2. Middle layers: services/utils
3. Components
4. Pages
5. Tests
```

### 4. Use the `git-commit` skill to decide commit names

- Call the Skill tool with `git-commit` to choose an appropriate name for each commit

### 6. Run the commits

Run every commit with:

```bash
git add <files>
git commit -m "<message>"
```
