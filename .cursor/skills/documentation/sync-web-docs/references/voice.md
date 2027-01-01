# Site voice

Public site copy is English. Chat language is irrelevant.

Write for a developer who will run the command. Short sentences. Present tense. Facts, not pitch.

## Names

Take product names, bins, and package ids from the three package READMEs.

Hard names:

- CLI package: `@kiyameh/crucible-cli`. Never `@kiyameh/crucible`.
- Routers `project-context` and `style-context` always install. Other skills and rules are selected.
- No `--studio` flag. Do not call the CLI “Client”. “Studio” appears only as the existing historical note on the White Room landing.

## Boundaries

CLI copies harness files and writes `crucible-lock.json`. It does not install White Room or write `.crucible/`.

Harness is files. It has no bin.

White Room copies `tree/` to `.crucible/`. Serve is `node .crucible/serve.mjs` on `127.0.0.1`. It does not install the harness.

## Claims

Name the flag, the file on disk, or the HTTP route. Separate TTY from CI. If a command refuses a combination, say so.

Do not invent commands, flags, skills, or routes. Do not document visual chrome of the site unless the user asked.
