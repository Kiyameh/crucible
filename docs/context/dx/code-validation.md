**Typecheck:** `npm --prefix cli run typecheck` (`tsc --noEmit`, `strict`). Generated `cli/dist/` is gitignored; do not edit it.

**Harness format:** `python3 .cursor/skills/config/validate-harness/scripts/validate_harness.py --target .` covers layout; real skill dependencies are an agent review via `/validate-harness`.
