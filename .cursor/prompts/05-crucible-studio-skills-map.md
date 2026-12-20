# Fase 05 — Mapa de skills

Lee `.cursor/prompts/00-studio-program.md`. Luego `to-spec` e implementa solo esta fase.

## Predecesor (01–04)

Shell con tres rutas. Inventory incluye skills, deps, categorías, stack/technology, origin. La ruta Skills es placeholder. Prototipo: `HarnessSkillsDashboard.html` (screen `node_4897609334808075037`).

## Objetivo

La ruta Skills es el mapa del prototipo alimentado por inventory: columnas de fases vs transversales; `stack` visible (por technology); sidebar de categorías con conteo; búsqueda; hover/selección pinta aristas SVG (depende-de vs usada-por) y atenuación; toggle de rutas en reposo; ficha (descripción, version, updated, deps); estrellas 1–5 en `localStorage` (misma idea que `harness_studio_votes_v1`). Stats: nº skills, nº deps, media local si hay votos. “Mejor valoradas” reordena con los votos locales + lo que el prototipo haga con rating agregado: sin backend, define en el spec cómo degradar el promedio global del mock.

## Límites

No toques Rules/Docs más allá del nav. No mutes skills en disco.

## Hecho

- `docs/specs/crucible-studio-skills-map/spec.md` + issues.
- Fixture con deps cruzadas: hover muestra aristas; click abre ficha; voto sobrevive reload.
- Datos = inventory, no el array `prd-brief` / `core-api` del mock.
