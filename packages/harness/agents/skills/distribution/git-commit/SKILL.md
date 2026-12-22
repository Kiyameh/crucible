---
name: git-commit
description: "Create a semantic commit. Use when splitting commits or the user asks to commit."
metadata:
  version: "1.0.0"
  updated: "2026-12-09"
  dependencies: ""
  category: distribution
---

# Semantic Commit

Do not invent a commit: run only when the user asked, or when another skill invoked this one.

## Process

### 1. Analyze changes (if not already done)

```bash
git status
git diff --staged
git diff
```

### 2. Generate the commit message

Format: `<type>: <description>`

**Allowed types:**

- `feature`: New functionality
- `fix`: Bug fix
- `refactor`: Code change that neither adds functionality nor fixes a bug
- `docs`: Documentation changes
- `style`: Formatting changes (spaces, commas, etc.)
- `test`: Add or modify tests
- `chore`: Maintenance tasks (deps, config, etc.)

**Description:** Descriptive, first letter capitalized, no trailing period. Maximum 72 characters. English unless the user asks otherwise.

### 3. Run the commit

```bash
git add <files>
git commit -m "<message>"
```

## Examples

```
feature: Add the option to download documents
fix: Correct the visual defect in the prices table
refactor: Extract Card component logic from the about page
docs: Update installation instructions
```
