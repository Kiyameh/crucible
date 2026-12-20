# Fase 06 — Visor de rules

Lee `.cursor/prompts/00-studio-program.md`. Luego `to-spec` e implementa solo esta fase.

## Predecesor (01–05)

Skills map vivo. Ruta Rules sigue en placeholder. Inventory ya clasifica rules (alwaysApply, glob, manual), headings y cuerpo. Prototipo: `HarnessRulesViewer.html` (screen `node_3413488653249931911`).

## Objetivo

La ruta Rules replica el prototipo: lista de archivos (base = las cuatro canónicas si existen; adicionales = el resto), filtros (búsqueda + solo autoinvocadas), stats (archivos, secciones, autoinvocadas), inspector con glob, modo de invocación, TOC de títulos internos y cuerpo. El cuerpo sale del `.mdc` real, no de `sections[]` inventadas.

## Límites

No cambies el mapa de skills ni Docs. No edites rules en disco.

## Hecho

- `docs/specs/crucible-studio-rules-viewer/spec.md` + issues.
- Fixture con alwaysApply, glob y manual: filtros y inspector coinciden con el frontmatter/cuerpo.
- Click en heading del TOC lleva a esa sección.
