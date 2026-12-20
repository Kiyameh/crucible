# 01 — Grafo del arnés

Ejecuta `/conceptualize`. Quédate en conversación: no escribas spec.md, no implementes, no toques ficheros. Baja esta feature a detalle de spec. El producto dashboard ya está cerrado; aquí solo el modelo de datos.

Dependencias: ninguna. 03 y 04 consumen el contrato que salga de aquí.

## Qué es

Función pura (o equivalente testable) del paquete `app/` que, dado un catálogo de oferta y la raíz de un proyecto, construye el grafo del arnés de ese proyecto.

Hay dos registros:

- Menú de skills (instalador): `cli/catalog/crucible-catalog.json`. Lo genera el CLI para el wizard. No es el dueño del grafo. El dashboard no importa código del CLI.
- Ticket: `crucible-lock.json` en la raíz del proyecto. `installed[]` (name, origin, pin, dest) y `failed[]`. Los ficheros de skills están en `.cursor/skills/…`. El lockfile no describe rules ni docs; se copian siempre y no se pisan. El lockfile no lleva campo `dashboard`.
- Oferta del mapa: catálogo propio del dashboard (`app/catalog/`, generado en este repo recorriendo `template/agents/skills`). Viaja con el paquete `app` instalado en el proyecto, o con el que npx acaba de bajar al instalar. Dos pines, dos JSON respecto al CLI: aceptado. En runtime manda lockfile + ficheros en `.cursor/skills`. El catálogo del dashboard es oferta (skills no instaladas, update), no la fuente de verdad de lo que hay en el proyecto.

Cruce asentado:

- Disponible = una fila del catálogo de oferta del dashboard.
- En el proyecto = esa skill está en `installed` y existe `dest` en disco.
- Rota = está en `installed` y `dest` no existe.
- Fallida = está en `failed` (no es nodo del mapa v1).
- Hueco = una `metadata.dependencies` apunta a un nombre que no está en el proyecto.
- Huérfano en `.cursor/skills` sin fila en el lockfile = fuera del grafo.

El grafo se calcula en el proyecto. Las aristas salen de `metadata.dependencies` del `SKILL.md` en `dest` (invocar / seguir / cargar). Una mención en el texto no es arista. Stack casi no declara deps: islas.

Fases = primer segmento de carpeta bajo skills (`concept`, `design`, `development`, `stack`, `content`, `validation`, `distribution`). Always-on en el catálogo: `config`, `tools`, `documentation`, `core`. `stack` se agrupa por `technology`.

v1 pinta el subset en el proyecto. El catálogo entero va en el resultado (oferta) para no rediseñar cuando lleguen «skills sugeridas» y «update skill». Esos feats no se diseñan aquí.

No hay paquete compartido con el CLI. Si el tipo del lockfile se duplica entre `cli` y `app`, se duplica.

## Fuera

Wizard de skills, flags del CLI, HTTP, UI, notes, PRs, sugerencias. Rules y docs no entran en el grafo. El grafo no depende de un campo del lockfile.

## Ancla en el repo

Lee de verdad, no inventes formas:

- `app/` (paquete del dashboard; el código del grafo irá en `app/src/`)
- `cli/src/install/types.ts` (`CrucibleLockfile`: forma del ticket; no importar el CLI en runtime)
- `cli/src/catalog/types.ts`, `cli/catalog/crucible-catalog.json` (forma del menú; referencia, no dueño)
- `cli/src/catalog/generate-catalog.ts` (cómo sale `phase` / `technology`; el dashboard puede generar `app/catalog/` de forma análoga, sin reusar el paquete CLI)
- `cli/src/template-layout.ts`
- Un `SKILL.md` con `metadata.dependencies` y `validate-harness` (qué cuenta como dep)

Si `app/catalog/` aún no existe, no inventes otro formato: la sesión cierra el contrato contra el JSON del CLI como referencia de forma.

## Cierra en esta sesión

1. Contrato de entrada (catálogo de oferta + cwd + fs) y de salida (JSON o tipos). Nodos, aristas, oferta, estados (en proyecto / rota / hueco / fallida / disponible no instalada).
2. Existir `dest`: ¿directorio, o `dest/SKILL.md`?
3. Skill en lockfile que ya no está en el catálogo de oferta de esta app.
4. Dep que no es nombre de skill de catálogo.
5. Always-on: ¿salen como nodos si están en `installed` (sí, tras un install normal)?
6. Seam de tests: casos mínimos (vacío, always-on, hueco, rota, failed, stack por tech). Los tests viven en `app/`.

## Hecho

Síntesis en el chat: decisiones, contrato, casos borde, preguntas abiertas. Bastante para que `/to-spec` escriba `docs/specs/` de esta feature sola.
