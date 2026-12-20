# 03 — Servir el dashboard

Ejecuta `/conceptualize`. Quédate en conversación: no escribas spec.md, no implementes, no toques ficheros. Baja esta feature a detalle de spec. El producto dashboard ya está cerrado; aquí el proceso localhost y el candado.

Dependencias: 01 (payload = grafo) y 02 (candado = `dashboard: true`). Si 01/02 aún no tienen spec en `docs/specs/`, trata sus invariantes de abajo como cerradas y no las reabras. Los nombres de campos JSON se alinean con 01.

## Qué es

Subcomando del CLI que, en un proyecto con opt-in, abre un servidor solo en loopback y expone el grafo del arnés.

Asentado:

- `npx github:Kiyameh/crucible#path:cli dashboard [--target dir]`. Sin subcomando, el CLI sigue siendo setup. `--target` es el mismo flag que el install (default cwd).
- Sin `dashboard: true` en `crucible-lock.json`, no arranca. `--force` salta el candado (depurar).
- Bind `127.0.0.1`. No LAN.
- Catálogo = el que trae ese CLI (`cli/catalog/crucible-catalog.json` embebido, o `--catalog`). No se lee un catálogo del proyecto.
- Lockfile y `dest` = el proyecto `--target`.
- Crucible repo no tiene lockfile ni `.cursor/skills` en la raíz; el árbol de contenido es `template/`. `--force` contra este repo no es «escanear el menú». v1 es dashboard de proyecto. Vista de plantilla = otro producto.

v1 de esta feature: proceso + candado + endpoint del grafo (y, si hace falta para 04, servir estáticos). La forma visual es 04.

Hoy `parseArgs` ignora cualquier token que no sea flag: `crucible dashboard` ejecutaría setup otra vez.

## Fuera

Wizard, campo del lockfile (02). Cálculo del grafo (01): aquí se llama, no se redefine. Columnas, aristas dibujadas, ficha al clic (04). Notas, sugerencias, PRs.

## Ancla en el repo

- `cli/src/cli.ts`, `cli/src/cli/run-cli.ts`, `cli/src/cli/parse-args.ts`
- `cli/src/catalog/load-catalog.ts`
- `cli/package.json` (`bin`)
- Invariantes 01 y 02 (este prompt y, si existen, specs hermanas)

## Cierra en esta sesión

1. Forma del argv: subcomando posicional, orden respecto a flags, `help` de `dashboard`.
2. Candado: falta lockfile, `dashboard` ausente, `false`, `--force`. Mensajes y exit codes.
3. Cómo inyectas 01 (función en el mismo paquete CLI, no un servicio aparte).
4. Superficie HTTP v1: rutas, content-type, qué error si el grafo falla.
5. Puerto: fijo, flag, o siguiente libre. ¿Imprime URL? ¿Abre el navegador?
6. Ciclo de vida: Ctrl+C, un solo proceso, conflicto de puerto.
7. Tests: parseo, candado, bind loopback, 200 del grafo con fixture de proyecto.

## Hecho

Síntesis en el chat: decisiones, flujos, contrato HTTP/CLI, casos borde. Bastante para que `/to-spec` escriba `docs/specs/` de esta feature sola.
