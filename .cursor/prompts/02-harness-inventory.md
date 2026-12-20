# Fase 02 — Inventory del harness

Lee `.cursor/prompts/00-studio-program.md`. Luego `to-spec` e implementa solo esta fase.

## Predecesor (01)

El CLI puede copiar y pisar `.crucible/` desde `template/.crucible/`. El contenido de esa carpeta es un stub. El instalador no genera JSON de skills. Catalog + lockfile + layout de skills/rules/docs siguen igual (`cli/src/catalog`, `cli/src/install`, `cli/src/template-layout.ts`).

## Objetivo

Dado un directorio proyecto, producir un **inventory** del harness **instalado**: skills (name, description, version, updated, dependencies, phase/categoría, technology si es stack, origin/pin/dest si el lockfile está), rules (filename, alwaysApply, globs, headings, cuerpo), docs (GLOSSARY, specs por feature, context tree, adr). Incluye `stack/`. Incluye `failed` del lockfile si existe. Sin HTTP. Consumible por el server de la fase 03.

## Límites

No sirvas archivos. No pintes UI. No mutes el harness. No uses el catálogo de oferta como fuente del mapa: la fuente es disco (+ lockfile). No inventes status/owner de docs.

## Hecho

- `docs/specs/harness-inventory/spec.md` + issues.
- Seam testeable: función o módulo que recibe un path y devuelve el modelo.
- Fixtures de proyecto temporal: skills con deps, rule alwaysApply vs glob vs manual, docs en layout canónico, lockfile ausente vs presente vs failed.
- El stub `.crucible/` de 01 puede quedar; no hace falta que el CLI llame al inventory todavía.
