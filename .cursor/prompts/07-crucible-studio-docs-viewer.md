# Fase 07 — Visor de docs

Lee `.cursor/prompts/00-studio-program.md`. Luego `to-spec` e implementa solo esta fase.

## Predecesor (01–06)

Shell + skills + rules. Ruta Docs es placeholder. Inventory indexa GLOSSARY, `docs/specs/`, `docs/context/`, `docs/adr/`. Prototipo: `HarnessDocsViewer.html` (screen `node_17292074988098070969`).

## Objetivo

La ruta Docs replica el prototipo contra el árbol **canónico** de Crucible: GLOSSARY (términos si se pueden parsear; si no, markdown completo), directorios specs / context / adr, filtro por directorio, búsqueda, preview + ampliar. Specs: una entrada por feature (`spec.md` + issues), no `SPEC-01-….md`. ADRs: `docs/adr/0001-….md`. Sin campos owner/status ficticios. Markdown renderizado en preview, no JSON `sections[]` del mock.

## Límites

Cierra el programa de UI. No instales Studio otra vez. No añadas mutación ni ratings de docs.

## Hecho

- `docs/specs/crucible-studio-docs-viewer/spec.md` + issues.
- Fixture con GLOSSARY, un feature spec + issue, un context file, un ADR: navegación, preview y modal.
- Las tres rutas del shell usan inventory real; el overwrite de `.crucible/` sigue actualizando esta UI.
