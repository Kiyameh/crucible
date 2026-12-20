# Fase 01 — Instalar `.crucible/`

Lee `.cursor/prompts/00-studio-program.md`. Luego `to-spec` e implementa solo esta fase.

## Predecesor

Nada de Studio en el repo. El CLI (`cli/`) instala skills, rules y docs. Flags actuales: `--skills`, `--technologies`, `--yes`, `--target`, `--source`, `--catalog`, `--help`. Sin TTY hay que pasar selección. Rules/docs: copy-missing. Skills: replace. `template/` no tiene `.crucible/`. `tech-stack` aún dice que no hay dashboard: actualízalo cuando el comportamiento exista.

## Objetivo

Un proyecto destino puede recibir `.crucible/` vía el CLI. El instalador **pregunta** (TTY) u **ofrece por flag** (no TTY) si copiar el Studio. Si la respuesta es sí, copia `template/.crucible/` → `<target>/.crucible/` y **pisa** esa carpeta entera. Reinstall con Studio = actualización. Sin Studio, no crea ni borra `.crucible/` existente. El árbol copiado puede ser mínimo (placeholder servible más adelante); no construyas inventory, HTTP ni UI.

## Límites

No leas el harness. No abras un puerto. No implementes paneles. El copy de skills/rules/docs no cambia de política.

## Hecho

- `docs/specs/install-crucible-studio/spec.md` + issues.
- TTY: oferta explícita; cancelar o “no” deja el destino sin tocar `.crucible/`.
- Flag no interactivo documentado y testeado (incluido `--yes` vs oferta Studio).
- Tests de copy: primera vez, overwrite, y “no instalar Studio”.
- `template/.crucible/` existe y es lo que se copia.
