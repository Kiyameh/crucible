**Typecheck:** `npm run typecheck` at the repo root, or `npm --prefix packages/client run typecheck` / `npm --prefix packages/white-room run typecheck` (`tsc --noEmit`, `strict`). Generated `dist/` is gitignored; do not edit it.

**Harness format:** `python3 .cursor/skills/config/validate-harness/scripts/validate_harness.py --target .` covers layout; real skill dependencies are an agent review via `/validate-harness`.
