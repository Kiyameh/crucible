# 02 — Opt-in del dashboard

Ejecuta `/conceptualize`. Quédate en conversación: no escribas spec.md, no implementes, no toques ficheros. Baja esta feature a detalle de spec. El producto dashboard ya está cerrado; aquí solo el interruptor de install.

Dependencias: ninguna. Puede ir en paralelo a 01. 03 exige este flag en el lockfile.

## Qué es

Durante el setup del arnés, el usuario elige si este proyecto usa dashboard. Si sí, el lockfile lleva `dashboard: true`. Si no, el campo queda ausente o false. Nadie copia una app al repo.

Asentado:

- Pregunta en el wizard interactivo, después de las fases (Concept, Design, Development, Stack, Content, Validation, Distribution). Always-on no se pregunta.
- Sin TTY: hace falta `--dashboard` para activarlo. Por defecto no.
- Re-ejecutar setup debe tener una regla explícita para no pisar o sí pisar el valor anterior (hoy el lockfile se reescribe entero).
- El CLI hoy no tiene subcomandos ni `--dashboard`. `parseArgs` ignora tokens que no empiezan por `--`. Invocación canónica: `npx --yes github:Kiyameh/crucible#path:cli`.

No sirve el mapa. No arranca servidor. Solo el contrato de install.

## Fuera

Grafo, HTTP, UI, `--force`, subcomando `dashboard`. Notas, sugerencias, update skill.

## Ancla en el repo

- `cli/src/cli/parse-args.ts` y sus tests
- `cli/src/cli/run-setup.ts` (`promptWizard`)
- `cli/src/cli/run-cli.ts` (USAGE, lockfile por stdout)
- `cli/src/install/install-harness.ts` y `cli/src/install/types.ts` (`CrucibleLockfile`)
- `README.md` (TTY vs `--skills` / `--technologies`)

## Cierra en esta sesión

1. Forma del campo en el lockfile (nombre, tipo, omisión vs `false`, compat con lockfiles viejos).
2. Texto y parseo de la pregunta TTY (qué cuenta como sí).
3. Flag no-interactivo: `--dashboard` solo, o también `--dashboard false`.
4. Re-install: el valor nuevo pisa siempre, o se conserva si el usuario no pasa el flag.
5. USAGE y resumen que imprime el CLI / `setup-harness`.
6. Tests: interactivo sí/no, no-interactivo con y sin flag, lockfile resultante.

## Hecho

Síntesis en el chat: decisiones, contrato del lockfile y de los flags, flujo wizard, casos borde. Bastante para que `/to-spec` escriba `docs/specs/` de esta feature sola.
