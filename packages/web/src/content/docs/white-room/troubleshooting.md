---
title: "Troubleshooting"
description: "Port, config, 403, reinstall, and historical naming."
sidebar:
  order: 8
---

| Symptom | Cause | What to do |
| --- | --- | --- |
| `Port 4320 is already in use` | The port is in use. The server does not jump. | Free the port or pass `--port`. |
| `Invalid --port port:` / `Invalid CRUCIBLE_STUDIO_PORT port:` | Port is not an integer, `<1` or `>65535`. | Pass an integer 1–65535. |
| `Missing --target value` | `--target` without a path. | Pass the project directory. |
| `Pass --agent cursor, --agent claude, or --agent other when there is no TTY.` | CI with no agent and no config. | Pass `--agent`. The destination stays intact. |
| `Unknown --agent:` | Value outside `cursor\|claude\|other`. | Use one of the three. |
| `Invalid White Room config:` | Invalid JSON. Abort **before** the copy. | Fix `.crucible/config.json`. Stray files in `.crucible/` stay there. |
| Wizard cancel, exit 1 | You canceled the selector. | There are no writes if `.crucible/` did not exist. |
| Empty lists, HTTP 200 | Source without `SKILL.md` / rules / docs. | Normal. A harness is not required. |
| Path 403 on `/api/file` | Outside roots or indexes of the active source. | Adjust overlay or switch source. |
| `memory/` 403 | Static deny of the sidecar. | Use `/api/memory/*`. |
| Theme does not follow when changing port | `localStorage` per origin. | Set appearance again. |
| Reinstall deletes an extra in `.crucible/` | Full tree replace. | Do not leave foreign files there. A valid `config.json` and `memory/` are kept. |
| Lockfile with another agent | White Room does not read the lockfile. | Adjust `profile` in Settings or reinstall with `--agent`. |

Install does not start the server. After the copy: `node .crucible/serve.mjs`.

## Historical naming note

The product was called Studio / Crucible Studio. The harness CLI had a `--studio` flag. That no longer applies. The dashboard installer is `@kiyameh/crucible-white-room`. The harness CLI has no `--studio`.

Internal names remain: `CRUCIBLE_STUDIO_PORT`, `startStudioServer`, HTML ids such as `#studio-project`, key `harness_studio_appearance`. Visible chrome says Crucible. The package and these docs say White Room.

Next: [Serve](/white-room/serve) · [Install](/white-room/install)
