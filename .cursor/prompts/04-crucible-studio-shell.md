# Fase 04 — Shell de Studio

Lee `.cursor/prompts/00-studio-program.md`. Luego `to-spec` e implementa solo esta fase.

## Predecesor (01–03)

Install + inventory + loopback. Hay estáticos y API. La “UI” es mínima. Stitch: tres HTML con el mismo chrome (Harness Studio, host:port, proyecto activo como label, nav Skills / Rules / Docs).

## Objetivo

Sustituir el stub visual por el **chrome compartido** del prototipo y **tres rutas** (páginas o equivalente) que navegan entre sí. Cabecera: nombre Studio, loopback visible, nombre del proyecto (cwd o `package.json` name / basename). Nav de paneles. Cada ruta puede dejar un placeholder en el main. Tokens visuales del prototipo (tipografía, densidad, sidebar + main), no pixel-perfect todavía en el contenido de cada panel.

## Límites

No implementes mapa de skills, inspector de rules ni preview de docs. No el selector de tres proyectos. No ratings.

## Hecho

- `docs/specs/crucible-studio-shell/spec.md` + issues.
- Con el server de 03, el browser recorre las tres rutas y el nav marca la activa.
- Estáticos viven en `.crucible/` (fuente `template/.crucible/`) para que el overwrite de 01 los actualice.
- Trae el HTML de Stitch con el CLI oficial si lo usas de referencia; no copies el mock de `PROJECTS`.
