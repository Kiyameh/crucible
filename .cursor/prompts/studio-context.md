# Harness Studio — contexto y decisiones

Síntesis de la conceptualización (2026-12-20). Las fases de ejecución están en `00-studio-program.md` y `01`–`07`. Este archivo es el volcado: por qué, qué se cerró, qué se rechazó, y qué hay en las vistas Stitch.

## Problema

Crucible instala un harness de agente en otros proyectos: skills, rules y `docs/`. Eso vive en disco (`.cursor/skills`, `.cursor/rules`, `docs/`, `crucible-lock.json`) y solo se inspecciona a mano.

El Studio es un dashboard local para ver e interactuar con ese harness, análogo a Storybook en el gesto (carpeta en el repo + server local), no en el runtime del CLI.

## Hechos del repo (al conceptualizar)

- Producto: instalador + `template/`. Remoto canónico `github.com/Kiyameh/crucible`. CLI no está en npm; entrada `npx` git.
- `cli/` copia skills (replace), rules y docs (copy-missing). Sin subcomandos: `crucible [options]` siempre instala.
- Catálogo: fases concept/design/development/content/validation/distribution + always-on `config`, `tools`, `documentation`, `core`. Stack por `technology`.
- Lockfile = ticket de lo instalado (origin, pin, dest, failed), no fuente del catálogo de oferta.
- `validate-harness` omite skills bajo `stack/` al validar formato; el Studio **sí** las muestra.
- `docs/context/ecosystem/tech-stack.md` decía “no app UI / no `app/`” — había un intento anterior de dashboard en `app/` (graph, install copy, serve, map) que se eliminó. No se restaura ese diseño.
- El CLI **no** copiaba nada fuera de skills/rules/docs. `.crucible/` es un árbol nuevo con política de overwrite propia.

## Decisión de entrega

Tres opciones:

| | Qué es | Update | Si muere el CLI |
|---|---|---|---|
| **A (elegida)** | Carpeta en el repo | Overwrite al reinstalar | Sigue: copy a mano o otra herramienta |
| B | Skill `config/harness-studio` | Skills se pisan | Solo si alguien sigue copiando skills |
| C | Paquete npm | semver | Independiente; implica publicar npm y Node en todos los consumidores |

A se eligió porque el Studio es app local del proyecto, no workflow de agente y no producto npm paralelo.

Detalle de A, cerrado después:

- Carpeta: **`.crucible/`** en la raíz del consumidor.
- Fuente: **`template/.crucible/`**.
- El CLI **ofrece** instalarlo (TTY pregunta; no TTY, flag). No always-on silencioso.
- Si se instala o se reinstala con Studio: **pisa `.crucible/` entero**. Eso es la actualización.
- Si el usuario dice no: no crea ni borra un `.crucible/` existente.
- Rules/docs del harness no cambian de política. Skills siguen en replace.

Runtime del Studio **no importa** `cli/src/install`. El instalador solo coloca archivos.

## Arquitectura

```
template/.crucible/     --CLI copy overwrite-->   <proyecto>/.crucible/
                                                  serve (loopback)
                                                       |
                         .cursor/skills  --------------+
                         .cursor/rules   --------------+--> inventory JSON --> UI (3 paneles)
                         docs/           --------------+
                         crucible-lock.json (opcional)-+
```

Arranque: script en `.crucible/` (p. ej. `node .crucible/serve.mjs`), no un proceso de install. Bind `127.0.0.1`. Puerto configurable; ocupado = decisión de la spec 03.

Fuente de datos = harness **instalado** en disco, no el catálogo de oferta.

## Interacción (v1)

Visor. No instalar/quitar skills desde la UI.

Tres paneles (HTML Stitch enlazados, no SPA):

1. Mapa de skills
2. Visor de rules
3. Visor de docs

Chrome compartido: “Harness Studio”, host:port, label de proyecto, nav.

Un proyecto = cwd. El `<select>` de tres proyectos del mock **no** se implementa.

Votos: `localStorage` (prototipo: `harness_studio_votes_v1`). Sin backend.

## Stitch

MCP Stitch no estaba en la sesión. Las tres pantallas se leyeron con `npx @google/stitch batch-get`. Download de screenshots falló (no hay artefacto).

- Proyecto: **Project Skills Harness Dashboard** `14188130691306599279`
- Skills: `node_4897609334808075037` → `screens/harness-skills-dashboard/HarnessSkillsDashboard.html`
- Rules: `node_3413488653249931911` → `screens/harness-rules-viewer/HarnessRulesViewer.html`
- Docs: `node_17292074988098070969` → `screens/harness-docs-viewer/HarnessDocsViewer.html`

Puerto `localhost:4320` en el mock es cosmética (default Astro), no obliga stack.

### Skills (comportamiento del prototipo)

- Categorías fase: concept, design, development, validation, content, distribution.
- Transversales: config, documentation, tools, core.
- Columnas por categoría; cards con nombre + estrella.
- Sidebar: filtro por categoría + conteo; “Ver todas”.
- Búsqueda por name/description/category.
- Hover/selección: aristas SVG Bézier; naranja = depende de (salida); verde = usada por (entrada); reposo atenuado; toggle “Rutas visibles”.
- Ficha: category, version, updated, description, chips de relaciones, estrellas 1–5, media y recuento.
- “Mejor valoradas” reordena. Stats: nº skills, nº deps, media.
- Mock: tres grafos ficticios (`prd-brief`, `funnel-brief`, `eval-spec`, …). **No** es el catálogo Crucible.

Degradación v1: no hay `ratingSum` global. Media = votos locales o se oculta el promedio global; la spec 05 lo fija.

### Rules

- Lista + inspector. Base (cuatro canónicas) vs adicional.
- Tres modos: `alwaysApply: true` / glob / manual.
- Chip “Solo autoinvocadas”. Búsqueda en filename, glob, summary, secciones.
- Stats: archivos, secciones, autoinvocadas.
- Inspector: glob, modo, TOC de headings, cuerpo. Click en TOC scrollea.

Cuerpo v1 = `.mdc` real, no `sections[]` del mock.

### Docs

- GLOSSARY destacado (términos) + dirs `specs/` `context/` `adrs/`.
- Filtro por directorio, búsqueda, preview + modal Ampliar.
- Mock: `SPEC-01-….md`, `docs/adrs/ADR-004-….md`, campos status/owner/updated.

Árbol real Crucible:

- `docs/GLOSSARY.md` (sin frontmatter)
- `docs/specs/<feature>/spec.md` + `issues/NN-….md`
- `docs/context/` árbol canónico
- `docs/adr/0001-decision-slug.md`

No copiar rutas ni status/owner ficticios. Markdown renderizado. GLOSSARY: términos si el formato lo permite; si no, el archivo entero.

## Fases de implementación

| Prompt | Slug | Entrega |
|---|---|---|
| `01-install-crucible-studio.md` | `install-crucible-studio` | Oferta CLI + copy overwrite |
| `02-harness-inventory.md` | `harness-inventory` | JSON disco+lockfile |
| `03-crucible-studio-serve.md` | `crucible-studio-serve` | Loopback, estáticos, inventory, raw files, anti-traversal |
| `04-crucible-studio-shell.md` | `crucible-studio-shell` | Chrome + 3 rutas |
| `05-crucible-studio-skills-map.md` | `crucible-studio-skills-map` | Mapa Stitch |
| `06-crucible-studio-rules-viewer.md` | `crucible-studio-rules-viewer` | Rules Stitch |
| `07-crucible-studio-docs-viewer.md` | `crucible-studio-docs-viewer` | Docs Stitch |

Cada fase: `to-spec` (spec + issues en inglés, como el resto de `docs/specs/`) y luego implementar con TDD. No adelantar la siguiente.

`00-studio-program.md` es el contrato operativo para esos agentes.

## Rechazado / aplazado

- Dashboard como subcomando cuyo runtime vive en `cli/` (el CLI puede abandonarse).
- Copiar UI a `.crucible` *sin* oferta (always-on silencioso): no; se ofrece.
- Skill que envuelve la app web.
- Paquete npm `@kiyameh/harness-studio`.
- Restaurar `app/` + “install dashboard copy” del intento viejo.
- Mutar el harness desde la UI.
- Ratings remotos.
- Selector multi-proyecto.
- `file://` sin HTTP (hace falta listar dirs y servir markdown).
- Poner el Studio bajo `docs/` (copy-missing no actualiza).

## Cómo usar esto

1. Agente de una fase: `00` + prompt `0N` + este archivo si hace falta el “por qué”.
2. Stitch: IDs arriba; `npx @google/stitch batch-get file <paths> --project 14188130691306599279`.
3. No reabrir A/B/C ni el nombre de carpeta ni overwrite salvo que el usuario lo pida.
