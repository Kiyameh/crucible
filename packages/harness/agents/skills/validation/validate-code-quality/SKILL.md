---
name: validate-code-quality
description: Discover and run the project's lint, format, test, typecheck, and related quality scripts, then summarize their findings. Use when asked to validate code quality, run project checks, or verify lint, format, tests, or types.
metadata:
  version: "1.0.0"
  updated: "2026-12-20"
  dependencies: "context-store"
  category: validation
---

# Validate Code Quality

Find the project's quality scripts, run them, and return a text summary of the cases those scripts report. Do **not** modify production code, configs, or lockfiles unless the user explicitly asks to apply fixes.

## 1. Discover Scripts

Read `context-store` files `ecosystem/commands.md`, `dx/code-validation.md`, and `dx/testing.md` when they have content. Skip empty files.

Then inspect the repo for the real script surface: package-manager manifests (`package.json` and lockfiles), `Makefile`, `justfile`, and equivalent task files for the stack. Prefer documented commands when they match a real script. Otherwise use the scripts that exist.

Collect every quality script in these families:

- **Lint**
- **Format**
- **Test**
- **Typecheck**
- **Other quality gates** named `check`, `validate`, or `ci` when they run the families above or an equivalent static check

Skip `dev`, `start`, `preview`, `build`, `deploy`, and install scripts.

For format, prefer a non-mutating check (`format:check`, `--check`, `--dry-run`). If the only format script rewrites files, do not run it; record it as skipped unless the user asked to apply formatting.

Done when every discovered quality script is listed with its exact command, family, and whether it is safe to run without writing files.

## 2. Run Each Script

Run every safe discovered script. Capture the command, exit code, and the cases it reports (errors, warnings, failed tests, type failures, format diffs).

If a script is missing for a family, record that family as absent. Do not invent a substitute command.

If a script cannot start (missing binary, missing dependencies, wrong package manager), record the failure and continue with the remaining scripts.

Done when every safe discovered script has been executed or explicitly recorded as skipped or unable to start.

## 3. Return the Summary

Reply with a text summary, not a raw log dump. Include:

1. **Verdict:** pass only when every executed script exited 0.
2. **Per script:** family, command, exit code, and pass/fail/skipped.
3. **Cases:** the findings each failing script returned, grouped by script. Keep file, line, and message when the tool provides them.
4. **Gaps:** absent families, skipped mutating format scripts, and scripts that could not start.

Ask the user if they want the reported cases fixed.
