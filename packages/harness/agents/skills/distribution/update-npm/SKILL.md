---
name: update-npm
description: Publish a Crucible CLI or White Room version to the public npm registry. Use when asked to publish, update npm, bump and release a package, or ship @kiyameh/crucible-cli or @kiyameh/crucible-white-room.
metadata:
  version: "1.0.0"
  updated: "2026-12-22"
  dependencies: "git-commit"
  category: distribution
---

# Update npm

Publish **one** public package: Crucible CLI or White Room. Run only when the user asked to publish or update npm.

Do not publish the workspace root. Do not publish the Harness package. Do not search for npm tokens, OTP codes, or credential files. Do not put a token in a remote URL.

## 1. Which package

Infer the target from this conversation and the working tree:

- **CLI** — user named Crucible CLI, `crucible-cli`, `@kiyameh/crucible-cli`, or `packages/cli`
- **White Room** — user named White Room, the dashboard, `@kiyameh/crucible-white-room`, or `packages/white-room`

If both are plausible, or neither is, stop and ask: CLI or White Room. Do not publish both in one run unless the user named both after that question.

Set:

| | CLI | White Room |
|---|---|---|
| Directory | `packages/cli` | `packages/white-room` |
| npm name | `@kiyameh/crucible-cli` | `@kiyameh/crucible-white-room` |
| Git tag | `cli-v<version>` | `white-room-v<version>` |

Read `docs/context/ecosystem/deployment.md` and that package's `package.json`.

Done when exactly one package is chosen.

## 2. Version bump

If the user named patch, minor, or major, use that. If they named the next version, use that. Otherwise stop and ask: patch, minor, or major.

Read `version` in the target `package.json` only. Other packages keep their versions.

Done when the bump kind is known.

## 3. Branch and tree

Read the current branch (`git rev-parse --abbrev-ref HEAD`) and the default branch (`origin/HEAD` or context docs). If this is not the default branch, warn and continue on the current branch. Do not switch branches.

`git status` must be clean (no staged, unstaged, or untracked files). If it is dirty, stop and show the status. The user commits product work first; this skill only commits the release bump.

The bump commit's parent must already be on the remote (`git push` is a no-op for that parent). CLI `harnessRef.ref` will pin that parent SHA; if harness files are not on the remote, `npx` install will fail.

Done when the branch is known and the tree is clean.

## 4. Quality

Run tests and typecheck in the **target package** (`npm test`, `npm run typecheck`). Optionally invoke `validate-code-quality` if the user asked for the full suite.

If either command fails, stop. Do not bump or publish.

Done when those checks pass.

## 5. Bump and pin

In the target `package.json`:

1. Apply the version bump (`npm version <patch|minor|major> --no-git-tag-version` from the package directory, or edit `version` the same way).
2. **CLI only:** set `harnessRef.ref` to the current `git rev-parse HEAD` (40-character SHA already on the remote). Leave `remote` and `path` (`packages/harness`) unchanged. If the catalog is generated from the Harness, regenerate it (`npm run generate-catalog` in `packages/cli`) so it matches that SHA; include catalog files in the bump if they change.
3. **White Room:** no `harnessRef`. Payload stays `dist` and `tree`.

Do not change the other product's manifest.

Done when the working tree contains only this release bump (and CLI catalog if regenerated) and `version` is the new value.

## 6. Commit, tag, push

Invoke `git-commit` for those files only. Message: `chore: Bump <npm-name> to <new-version>`.

Create an annotated tag named as in the table (`cli-v1.2.3` / `white-room-v1.2.3`). Push the branch. Push the tag. Never force-push.

If commit or push fails, stop. Do not publish a version whose git pin is not on the remote.

Done when the bump commit and tag exist on the remote.

## 7. Two-factor window (human)

npm requires 2FA for publish. After the user authenticates in **this** terminal, npm authorizes publishes for about **five minutes**. The agent cannot complete 2FA.

1. Tell the user to run `npm login` in the same environment if `npm whoami` fails, then complete the 2FA / browser / authenticator step npm shows so this terminal may publish.
2. Wait until they say they are done. Do not invent an OTP. Do not retry login for them with stored secrets.
3. Run `npm whoami`. Expect the npm user that owns scope `@kiyameh` (today: a user named `kiyameh`, not an org). If whoami fails, stop and send them back to login.

Clock starts when they finish 2FA. Do the next step immediately.

Done when `npm whoami` succeeds and the user has confirmed the publish window is open.

## 8. Publish

From the **target package directory** (not the repo root):

```bash
npm publish --dry-run
```

The tarball must be that package's `files` list (CLI: `dist` + `catalog`; White Room: `dist` + `tree`). It must not include the Harness tree or the other CLI.

Then:

```bash
npm publish
```

`publishConfig.access` is already `public`. Do not pass `--otp` unless npm prompts in that TTY and the **user** types it. If npm returns **403** / 2FA / token, stop. Tell the user the window expired or 2FA is still required. Ask them to authenticate again, then retry **only** `npm publish` (do not bump a second time).

Done when `npm publish` exits 0.

## 9. Verify

```bash
npm view <npm-name> version
```

That version must equal the bump. Optionally `npx --yes <npm-name> --help` (or the product `--help`) to confirm the bin.

Report: package name, version, tag, `npm whoami`, and the `npm view` version.

Done when the registry shows the new version.
