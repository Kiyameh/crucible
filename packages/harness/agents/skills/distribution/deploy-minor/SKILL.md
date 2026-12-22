---
name: deploy-minor
description: Release a minor version after quality checks and a clean tree, then commit and push. Use when asked to deploy, ship, or release a minor.
metadata:
  version: "1.0.0"
  updated: "2026-12-20"
  dependencies: "validate-code-quality, git-commit"
  category: distribution
---

# Deploy Minor

Ship a **minor** version bump (`x.y.z` → `x.(y+1).0`). Run only when the user asked to deploy a minor.

## 1. Branch notice

Read the current branch with `git rev-parse --abbrev-ref HEAD` and the default branch from `origin/HEAD` or `docs/context/ecosystem/repository.md` when that file has content.

If the current branch is not the default branch, warn the user which branch is active. Continue the same flow on that branch. Do not switch branches.

Done when the current branch is known and, if it is not the default branch, the user has been warned.

## 2. Validate code quality

Invoke `validate-code-quality`. Continue only when that skill's verdict is pass.

If the verdict is not pass, stop. Show the quality summary. Do not bump, commit, or push.

Done when quality validation has passed, or the deploy has stopped on a failed verdict.

## 3. Require a clean tree

Run `git status`. The working tree must have no staged, unstaged, or untracked changes.

If anything is uncommitted, stop. Show the dirty status. Do not bump, commit, or push.

Done when the working tree is clean, or the deploy has stopped on uncommitted work.

## 4. Bump the minor version

Read `docs/context/ecosystem/repository.md` and `docs/context/ecosystem/deployment.md` when they have content. Find the project's canonical version in the root manifest (`package.json`, or the stack equivalent).

If no version field exists, or several manifests disagree, stop and ask the user.

Apply the minor bump and update every file that version bump must change (manifest, lockfile, or equivalent). Reset patch to `0`.

Done when the working tree contains only the version-bump changes and the new version is `x.(y+1).0`.

## 5. Commit the version bump

Invoke `git-commit` for the version files only. Message: `chore: Bump version to <new-version>`.

Do not skip hooks. Do not amend. Do not add unrelated files.

Done when `git status` shows a clean tree and `HEAD` is the version-bump commit.

## 6. Push

Push the current branch to its remote. If it has no upstream, push with `-u`. Never force-push.

If the push fails, stop and report the error.

Done when the version-bump commit is on the remote for the current branch. Report the branch, the new version, and the commit.
