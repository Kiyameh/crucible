# Crucible

Crucible es el arnés de agente. Incluye rules, skills y la estructura de `docs/` que un proyecto necesita para trabajar con contexto estable.

El remoto canónico es [github.com/Kiyameh/crucible](https://github.com/Kiyameh/crucible).

## Uso

Instala y valida el arnés con las skills de `config`. Invócalas por su nombre.

### setup-harness

Usa `/setup-harness` al iniciar un proyecto.

1. El agente lee el catálogo remoto de skills.
2. Instala siempre `config`, `tools`, `documentation` y `core`.
3. Instala siempre las rules y el árbol `docs/`.
4. Pregunta, fase a fase: Concept, Design, Development, Stack, Content, Validation y Distribution.
5. En Stack pregunta por tecnología, no por skill.
6. Resuelve las dependencias de `metadata.dependencies`.
7. Muestra la lista final y pide confirmación.
8. Copia las skills elegidas al proyecto.

Si un rule o un archivo de `docs/` ya existe, el instalador no lo pisa. No copia `.cursor/agents/`.

Para ejecutar el instalador a mano:

```bash
python3 .cursor/skills/config/setup-harness/scripts/setup_harness.py catalog
python3 .cursor/skills/config/setup-harness/scripts/setup_harness.py install --target . --skills conceptualize,implement --technologies react,css
```

### validate-harness

Usa `/validate-harness` para comprobar el formato del arnés en el proyecto.

La skill revisa:

- skills fuera de `stack`: `name`, `description`, metadata y dependencias reales
- `docs/` y el árbol canónico de contexto
- `.cursor/rules/`, con al menos `clean-code.mdc`, `clean-workflow.mdc`, `project-context.mdc` y `style-context.mdc`

Una mención literal a otra skill no cuenta como dependencia. Cuenta solo si la skill debe invocarla, seguirla o cargarla para completar su trabajo.

Para ejecutar el validador a mano:

```bash
python3 .cursor/skills/config/validate-harness/scripts/validate_harness.py --target .
```

El script cubre el formato. La revisión de dependencias reales la hace el agente al seguir `/validate-harness`.
