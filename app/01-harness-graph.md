# 01 — Grafo del arnés

Ejecuta `/conceptualize`. Quédate en conversación: no escribas spec.md, no implementes, no toques ficheros. Baja esta feature a detalle de spec. El producto dashboard ya está cerrado; aquí solo el modelo de datos.

Dependencias: ninguna. 03 y 04 consumen el contrato que salga de aquí.

## Qué es

Función pura (o equivalente testable) que, dado un catálogo Crucible y la raíz de un proyecto, construye el grafo del arnés de ese proyecto.

Hay dos registros:

- Menú: `cli/catalog/crucible-catalog.json`. Lo genera el CLI recorriendo `template/agents/skills` más stubs de `cli/catalog/third-party.json`. Cada skill: nombre, description, phase, technology opcional, origin (`own` / `inspired_by` / `third_party`). El contenido está en `template/` (`agents/skills`, `agents/rules`, `docs`). El catálogo no vive en el proyecto.
- Ticket: `crucible-lock.json` en la raíz del proyecto. `installed[]` (name, origin, pin, dest) y `failed[]`. Los ficheros de skills están en `.cursor/skills/…`. El lockfile no describe rules ni docs; se copian siempre y no se pisan.

Cruce asentado:

- Disponible = una fila del catálogo.
- En el proyecto = esa skill está en `installed` y existe `dest` en disco.
- Rota = está en `installed` y `dest` no existe.
- Fallida = está en `failed` (no es nodo del mapa v1).
- Hueco = una `metadata.dependencies` apunta a un nombre que no está en el proyecto.
- Huérfano en `.cursor/skills` sin fila en el lockfile = fuera del grafo.

El catálogo viaja con el CLI que ejecuta. El grafo se calcula en el proyecto. Las aristas salen de `metadata.dependencies` del `SKILL.md` en `dest` (invocar / seguir / cargar). Una mención en el texto no es arista. Stack casi no declara deps: islas.

Fases = primer segmento de carpeta bajo skills (`concept`, `design`, `development`, `stack`, `content`, `validation`, `distribution`). Always-on en el catálogo: `config`, `tools`, `documentation`, `core`. `stack` se agrupa por `technology`.

v1 pinta el subset en el proyecto. El catálogo entero va en el resultado (oferta) para no rediseñar cuando lleguen «skills sugeridas» y «update skill». Esos feats no se diseñan aquí.

## Fuera

Opt-in `dashboard: true`, wizard, flags CLI, subcomando, HTTP, UI, notes, PRs, sugerencias. Rules y docs no entran en el grafo.

## Ancla en el repo

Lee de verdad, no inventes formas:

- `cli/catalog/types.ts`, `cli/catalog/crucible-catalog.json`
- `cli/src/install/types.ts` (`CrucibleLockfile`)
- `cli/src/template-layout.ts`
- `cli/src/catalog/generate-catalog.ts` (cómo sale `phase` / `technology`)
- Un `SKILL.md` con `metadata.dependencies` y `validate-harness` (qué cuenta como dep)

## Cierra en esta sesión

1. Contrato de entrada (catálogo + cwd + fs) y de salida (JSON o tipos). Nodos, aristas, oferta, estados (en proyecto / rota / hueco / fallida / disponible no instalada).
2. Existir `dest`: ¿directorio, o `dest/SKILL.md`?
3. Skill en lockfile que ya no está en el catálogo del CLI.
4. Dep que no es nombre de skill de catálogo.
5. Always-on: ¿salen como nodos si están en `installed` (sí, tras un install normal)?
6. Seam de tests: casos mínimos (vacío, always-on, hueco, rota, failed, stack por tech).

## Hecho

Síntesis en el chat: decisiones, contrato, casos borde, preguntas abiertas. Bastante para que `/to-spec` escriba `docs/specs/` de esta feature sola.
