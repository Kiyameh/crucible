# 03 — Servir el dashboard

Ejecuta `/conceptualize`. Quédate en conversación: no escribas spec.md, no implementes, no toques ficheros. Baja esta feature a detalle de spec. El producto dashboard ya está cerrado; aquí el proceso localhost y el candado.

Dependencias: 01 (payload = grafo) y 02 (app instalada en el proyecto; path destino). Si 01/02 aún no tienen spec en `docs/specs/`, trata sus invariantes de abajo como cerradas y no las reabras. Los nombres de campos JSON se alinean con 01.

## Qué es

Proceso de la app ya instalada en el proyecto. Abre un servidor solo en loopback y expone el grafo del arnés. No es un subcomando del CLI.

Asentado:

- Arranque: bin o script de la copia en el proyecto (propuesta: `.crucible/dashboard/`). No `npx github:Kiyameh/crucible#path:cli dashboard`.
- Candado: hay arnés en la raíz del proyecto (`crucible-lock.json` y/o `.cursor/skills`, según cierre 02). No hay `dashboard: true`. `--force` salta el candado (depurar).
- `--target` apunta a la raíz del proyecto, no a la carpeta `.crucible`.
- Bind `127.0.0.1`. No LAN.
- Catálogo = el embebido en **esta** app (o `--catalog` del paquete app). No se lee el catálogo del CLI ni un catálogo del proyecto.
- Lockfile y `dest` = el proyecto `--target`.
- Crucible repo no tiene lockfile ni `.cursor/skills` en la raíz; el árbol de contenido es `template/`. `--force` contra este repo no es «escanear el menú». v1 es dashboard de proyecto. Vista de plantilla = otro producto. Instalar `app/` dentro del repo Crucible no es el caso feliz.

v1 de esta feature: proceso + candado + endpoint del grafo (y, si hace falta para 04, servir el bundle de la UI). La forma visual es 04.

El argv lo parsea el paquete `app`. No reabrir `cli/src/cli/parse-args.ts` para un posicional `dashboard`.

## Fuera

Wizard de skills, instalador del dashboard (02). Cálculo del grafo (01): aquí se llama, no se redefine. Columnas, aristas dibujadas, ficha al clic (04). Notas, sugerencias, PRs.

## Ancla en el repo

- `app/` (bin, servidor, tests de candado y bind)
- Invariantes 01 y 02 (este prompt y, si existen, specs hermanas)

## Cierra en esta sesión

1. Forma del argv del bin de `app` (subcomando serve vs un solo entry, orden respecto a flags, `help`).
2. Candado: falta lockfile / `.cursor/skills`, `--force`. Mensajes y exit codes.
3. Cómo inyectas 01 (import local en `app`, no el paquete CLI).
4. Superficie HTTP v1: rutas, content-type, qué error si el grafo falla.
5. Puerto: fijo, flag, o siguiente libre. ¿Imprime URL? ¿Abre el navegador?
6. Ciclo de vida: Ctrl+C, un solo proceso, conflicto de puerto.
7. Tests: parseo, candado, bind loopback, 200 del grafo con fixture de proyecto.

## Hecho

Síntesis en el chat: decisiones, flujos, contrato HTTP/argv, casos borde. Bastante para que `/to-spec` escriba `docs/specs/` de esta feature sola.
