Status: draft

## Problem Statement

White Room inventories one disk: the parent of `.crucible/`. A developer who keeps harnesses in several clones, plus personal skills under `~/.cursor` or `~/.claude`, must restart serve with `--target` or lose that user tree. `white-room-agent-layouts` already stores `projects[]` and `activeProjectId`, but it ignores extra entries and does not store a filesystem `root`. The chrome shows a static project name, not a source switch.

This spec requires `white-room-agent-layouts` (config file, profile overlay, inventory by roots, Settings writer, lockfile mismatch). It does not change Crucible CLI dests.

## Solution

The dashboard lists **sources**. Each source is one inventory: skills, rules, and docs under that source’s `root` + overlay. A control at the top of the left aside (`#studio-project`) selects the active source. The map, rules, and docs panels show only that source.

Three kinds:

- **host** — the repo that contains this `.crucible/`. Always present. Not removable. Disk root is the serve project root (parent of the studio directory).
- **user** — personal agent folder. Always present. Not removable. Default root is OS home plus the host profile’s agent dir (`~/.cursor`, `~/.claude`, `~/.agents`). Settings can change that path.
- **linked** — extra local clones. Added and removed in Settings. Each has an absolute `root` and its own `profile`.

Inventories are never merged. `activeProjectId` is the selector. `/api/file` allows only the **active** source’s roots.

## User Stories

1. As a project owner, I want a repository selector at the top left of the chrome, so that I can switch source without restarting serve.
2. As a project owner, I want that selector to list host, user, and every linked clone, so that I see every configured source.
3. As a project owner, I want choosing a source to reload skills, rules, and docs for that source only, so that the panels do not mix trees.
4. As a project owner, I want the host source always listed, so that the install target never disappears.
5. As a project owner, I want a user source always listed, so that personal skills are one click away.
6. As a project owner, I want to be unable to delete host or user, so that those two slots cannot vanish from Settings.
7. As a Cursor user, I want the user default root to be `~/.cursor` (Windows: `%USERPROFILE%\.cursor`), so that it matches Cursor’s personal skills folder.
8. As a Claude Code user, I want that default to be `~/.claude` / `%USERPROFILE%\.claude`, so that it matches Claude Code personal skills.
9. As an Other-agent user, I want that default to be `~/.agents` / `%USERPROFILE%\.agents`.
10. As a project owner, I want Settings to let me replace the user root with another absolute path, so that a custom personal dir still works.
11. As a project owner, I want Settings to add a linked source by absolute path and label, so that I can point at another clone.
12. As a project owner, I want a linked source to get the host profile’s overlay defaults when I add it, so that I am not forced to re-pick Cursor/Claude/Other.
13. As a project owner, I want each linked source to keep its own profile and roots, so that a Claude clone and a Cursor clone can both sit in the list.
14. As a project owner, I want to remove a linked source in Settings, so that a dead path leaves the selector.
15. As a project owner, I want a missing or empty source tree to yield empty panels, so that a bad path does not crash serve.
16. As a project owner, I want the selector to persist `activeProjectId` in `.crucible/config.json`, so that a refresh keeps the same source.
17. As a project owner, I want `/api/file` to stay inside the active source’s `root` + overlay prefixes, so that switching source drops access to the previous tree.
18. As a project owner, I want lockfile mismatch checked against the **active or edited** source’s own `crucible-lock.json`, so that host lockfile does not block a linked Claude repo.
19. As a project owner, I want the user source without a lockfile to accept any profile, so that personal folders are not treated as a CLI install.
20. As a project owner who reinstalls White Room, I want host, user, and linked entries preserved in config, so that the selector list survives a tree replace.
21. As a developer, I want tests on temp dirs for host, user, and linked roots, so that allowlist and selector behavior are asserted without a TTY.

## Implementation Decisions

- Depends on `white-room-agent-layouts`. Install still resolves host profile the same way. This spec extends the config shape and the chrome/serve readers.
- Config path unchanged: `.crucible/config.json`. Preserve on reinstall keeps the **whole** document (all kinds), then ensures host and user entries exist (add missing user with defaults; do not drop linked).
- Extended shape:

```ts
type ProjectKind = "host" | "user" | "linked";

type WhiteRoomProject = {
  id: string;
  kind: ProjectKind;
  label: string;
  profile: "cursor" | "claude" | "other";
  skillsRoot: string; // posix, relative to this source's disk root
  rulesRoot: string;
  docsRoot: string;
  skillsLayout: "nested" | "flat";
  indexFile?: string;
  root?: string; // absolute; required for user and linked; ignored for host
};

type WhiteRoomConfig = {
  version: 1;
  activeProjectId: string;
  projects: WhiteRoomProject[];
};
```

- Host: `id` `"host"` (migrate layouts-only `id: "local"` / missing `kind` to host). `root` omitted. Disk root = serve `projectRoot` (parent of `.crucible/`). Overlay relative paths stay the **project** defaults from layouts (`.cursor/skills`, …).
- User: `id` `"user"`. Always in `projects`. `root` is absolute. Default `root` = `path.join(os.homedir(), agentDir(host.profile))` where `agentDir` is `.cursor` | `.claude` | `.agents`. Linux uses the same homedir rule as macOS. Overlay relative to that folder: `skills`, `rules`, `docs` (not `.cursor/skills`). `skillsLayout` / `indexFile` follow the user `profile` (default = host profile). Settings may change `root` and overlay; Settings may not delete the entry.
- Linked: `kind: "linked"`. `id` is a new unique string (not `host` or `user`). `root` absolute, existing or not. Overlay uses **project** defaults for the chosen profile (`.cursor/skills` under that clone). Add: label + absolute path; profile defaults to host profile. Remove: allowed. Host and user remove: rejected.
- Labels: host default = `package.json` name or folder basename (same as today’s `/api/project`). User default = `"User"`. Linked default = basename of `root` if label empty.
- Absolute `root` values: must be absolute, must not contain `\0`, after `realpath` (when the path exists) must not be a file. Non-existent `root` is allowed; inventory is empty. Relative `skillsRoot` / `rulesRoot` / `docsRoot` still forbid `..` and absolute.
- Selector: replace the static `#studio-project` text in the aside with a labeled control (`aria-label`: Repositories). Options = `projects[]` in stable order: host, user, then linked by label. Changing it PATCHes `activeProjectId` and refetches inventory on Skills, Rules, and Docs. If `activeProjectId` is missing from the list, fall back to host.
- `GET /api/projects` returns `{ activeProjectId, projects: [{ id, kind, label }] }` for the chrome. Inventory and file APIs use the active project only.
- `readInventory` takes the active source’s disk root (host → serve projectRoot; else `root`) and that source’s overlay. Lockfile path is `crucible-lock.json` under **that** disk root. Join by skill name unchanged.
- `GET /api/file?path=` resolves `path` against the active disk root. Allowed prefixes are that source’s `skillsRoot`, `rulesRoot`, `docsRoot`. Escape, absolute, NUL, and realpath-out-of-root stay 403. A path valid for a non-active source is 403.
- Settings: list all sources; edit overlay per source; edit user `root`; add/remove linked. Changing a source `profile` reapplies **that kind’s** default relative roots (project defaults vs user `skills`/`rules`/`docs`). Save that disagrees with **that source’s** lockfile `agentTarget` is rejected. No lockfile on that root: save allowed.
- Adding a linked path that equals host disk root or user `root` is rejected (duplicate source).
- Loopback bind unchanged. This spec does not clone git remotes; only local paths.
- Chrome product label stays `Crucible`.

## Testing Decisions

- Serve tests use three temp directories: host fixture (studio + `.cursor` or `.claude` tree), user fixture (`skills/SKILL.md`), linked fixture. Config points `user.root` and a linked `root` at those temps (do not use the real homedir).
- Assert: `GET /api/projects` lists host, user, linked. PATCH active to linked → inventory skills match the linked fixture only. PATCH to user → only user skills.
- Assert: `/api/file` 200 for a skill under the active root; 403 for the same relative path aimed at another source’s file; 403 for `../` and for a path under `os.homedir()` that is not the configured user root.
- Assert: missing linked `root` → inventory skills/rules/docs empty, HTTP 200.
- Assert: cannot delete host or user via Settings API; can delete linked; config after delete has no that id; if it was active, active becomes host.
- Assert: default user root helper: fake homedir + profile cursor → `.../.cursor`; claude → `.../.claude`; win32 homedir style still joins `.cursor` (Node `path.join`).
- Assert: migrate config with a single `local` project and no `kind` → host + synthesized user on read/save.
- Assert: reinstall preserve keeps a linked entry.
- Assert: lockfile in linked root `agentTarget: cursor` + save profile `claude` rejected; user root without lockfile + profile change allowed.
- Selector is chrome: serve tests cover API; a small DOM test is optional. No real TTY, no npm publish, no bind on `0.0.0.0`.
- Prior art: `serve.test.ts` loopback fetch, layouts config tests, `os.homedir` injected or stubbed via a `userRootForProfile(homedir, profile)` seam.

## Out of Scope

- Merging several sources into one map.
- Git clone / GitHub URL as a source.
- Native OS folder picker.
- Remote SSH, Cloud Agents, or reading a machine that is not this serve process.
- Fourth agent profile or extra user dirs (`~/.codex/skills`) as built-in kinds. A user can point `user.root` at those paths by hand.
- Changing Crucible CLI or lockfile schema.
- White Room CLI starting the server.
- Syncing selector state across browsers beyond `config.json` (tab last-write-wins is accepted).

## Further Notes

- Seam: config `projects[]` is the source list; `activeProjectId` is the switch; inventory/file take (diskRoot, overlay). Host disk root stays “parent of studio,” not a stored absolute, so moving the clone with `.crucible/` still works.
- Trade-off: user disk root is the agent folder (`~/.cursor`), not `$HOME`, so `docsRoot: docs` cannot read `~/Documents`. Personal docs only appear if they live under that agent folder.
- Trade-off: `/api/file` uses the active source only. Safer than a union allowlist. The selector must PATCH before a panel fetch.
- Trade-off: typed absolute paths instead of a folder picker. Wrong path ⇒ empty inventory, not an install failure.
- `white-room-agent-layouts` out-of-scope “multiple dashboard projects” is this spec.

## Comments

- 2026-12-22: Captured from conceptualize. Settled: user = agent dir not homedir; host+user always listed; linked have own root+profile; persist activeProjectId; add via absolute path; lockfile check per source root.
