---
name: git-merge-branch
description: Merge one branch into another
disable-model-invocation: true
metadata:
  version: "1.0.0"
  updated: "2026-12-09"
  dependencies: ""
  category: distribution
---

# Merge into Main

**Never merge automatically.** Run this skill only when the user explicitly invokes `/git-merge-branch`.

## Process

### 1. State check

- Identify the source branch name
- Identify the destination branch name

If not provided, ask

- Check for uncommitted changes

```bash
git status
```

If there are any, ask the user to commit or stash first.

### 2. User confirmation

Show a summary of the operation:

- Source: source_branch_name
- Destination: destination_branch_name

Ask for explicit confirmation before continuing.

### 3. Sync and merge

Once confirmed, run the safe command sequence:

_Example: Merging feature into main_

```Bash
# 1. Ensure main is up to date
git checkout main
git pull origin main

# 2. Merge the feature branch into main
git merge feature
```

_Example: Merging master into the feature branch_

```Bash
# 1. Ensure we are on feature
git checkout feature

# 2. Merge the main branch into feature
git merge origin main
```

<If conflicts appear>

    ### 3.1 Stop and analyze

    If merge conflicts appear, stop and explain them to the user so they can decide:

    ```text
    ⚠️ Conflict 1: [Brief summary of the difference between both branches]
    - Proposal: [Proposed resolution]
    ```

    ### 3.2 Fix

    After the user confirms, resolve the conflicts as requested.

    ### 3.3 Complete

    Complete the commit and merge

</If conflicts appear>

### 4. Cleanup (post-merge)

After a successful merge, ask the user if they want to delete the local branch that was merged:

Once confirmed:

```Bash
git branch -d your_branch_name
```
