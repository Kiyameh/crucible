# 02 — Instalar el dashboard

Ejecuta `/conceptualize`. Quédate en conversación: no escribas spec.md, no implementes, no toques ficheros. Baja esta feature a detalle de spec. El producto dashboard ya está cerrado; aquí solo el instalador del dashboard en el proyecto.

Dependencias: ninguna. Puede ir en paralelo a 01. 03 exige que la app esté instalada en el proyecto y que haya arnés.

## Qué es

Segundo instalador, independiente del CLI del arnés. Copia (o enlaza) el dashboard al proyecto consumidor. No pregunta en el wizard de skills. No escribe `dashboard` en `crucible-lock.json`. Lockfiles viejos con ese campo se ignoran.

Invocación canónica, desde la raíz del proyecto destino:

```bash
npx --yes github:Kiyameh/crucible#path:app
```

El CLI del arnés sigue siendo `npx --yes github:Kiyameh/crucible#path:cli`. No gana subcomandos ni `--dashboard`.

Asentado:

- Destino propuesto: `.crucible/dashboard/`. La sesión confirma el path.
- No toca skills, rules ni `docs/` del arnés.
- Sin TTY: flags propios del paquete `app` (`--target`, `--help`). No `--dashboard` en el CLI.
- Si no hay arnés (`crucible-lock.json` y/o `.cursor/skills`): fail con mensaje; no instalar un mapa huérfano. La sesión cierra si hace falta una de las dos señales o las dos.
- Re-install: regla explícita para no pisar (o sí pisar) la copia anterior. Misma clase de decisión que rules/docs del CLI, o más agresiva si la app es generada y no se edita a mano.
- USAGE y README del paquete `app`, no el del CLI.

No sirve el mapa. No arranca servidor. Solo el contrato de install.

## Fuera

Grafo, HTTP, UI, wizard de skills. Notas, sugerencias, update skill. Candado `dashboard: true` (ya no existe).

## Ancla en el repo

- `app/package.json` y el bin del paquete `app`
- `README.md` (dos productos, dos npx)
- `cli/src/install/types.ts` (el lockfile es ticket de skills; no añadir campo dashboard)
- Documentar, si hace falta, que `cli/src/cli/parse-args.ts` no conoce este producto

## Cierra en esta sesión

1. Path destino en el consumidor.
2. Qué se copia vs qué se deja como dep npm.
3. Re-install: se pisa siempre, o se conserva lo que el usuario haya tocado.
4. Flags no-interactivos (`--target`, `--help`, otros).
5. Señal de arnés: lockfile, `.cursor/skills`, o ambas. Mensaje y exit code si falta.
6. USAGE y resumen que imprime el instalador de `app`.
7. Tests: con arnés, sin arnés, re-install, `--target`.

## Hecho

Síntesis en el chat: decisiones, contrato de install, flags, casos borde. Bastante para que `/to-spec` escriba `docs/specs/` de esta feature sola.
