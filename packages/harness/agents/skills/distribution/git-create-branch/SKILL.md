---
name: git-create-branch
description: Create a new branch
disable-model-invocation: true
metadata:
  version: "1.0.0"
  updated: "2026-12-09"
  dependencies: ""
  category: distribution
---

# Create a branch

**Never create branches automatically.** Run this skill only when the user explicitly invokes `/git-create-branch`.

## Process

### 1. Analyze the user's prompt to decide the branch name

- Descriptive names
- No accents, ñ, or special characters
- Words separated by underscores
- Maximum 6 words

```examples
astro_6_update
blog_pages_visual_redesign
strapi_cms_migration
```

### 2. Show the user

Before running anything, show:

- New branch name
- Source branch name

Ask for confirmation or adjustments.

### 3. Update remote changes on main

Only after the user confirms:

```bash
git checkout main
git pull origin main
```

## 4. Create the new branch

```bash
git checkout -b branch-name
```
