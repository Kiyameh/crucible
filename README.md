# Crucible

Crucible es el arnés de agente. Incluye rules, skills y la estructura de `docs/` que un proyecto necesita para trabajar con contexto estable.

El remoto canónico es [github.com/Kiyameh/crucible](https://github.com/Kiyameh/crucible). El CLI no se publica en npm.

## Instalar en otro proyecto

Desde la raíz del proyecto destino, con Node 20+ y git:

```bash
npx --yes github:Kiyameh/crucible#path:cli
```

Eso instala siempre `config`, `tools`, `documentation`, `core`, `.cursor/rules/` y `docs/`, y luego un asistente TTY por fases (Concept, Design, Development, Stack por tecnología, Content, Validation, Distribution). Skills de terceros se descargan del remoto oficial en el pin del catálogo. Si un rule o un archivo de `docs/` ya existe, no se pisa.

Sin asistente:

```bash
npx --yes github:Kiyameh/crucible#path:cli --skills conceptualize,implement --technologies react,css
```

El destino por defecto es el directorio actual. Otro path: `--target /ruta/al/proyecto`.

En un checkout local de Crucible:

```bash
cd cli
npm install
npx tsx src/cli.ts --target /ruta/al/proyecto --skills conceptualize --technologies css
```

Desde Cursor, `/setup-harness` lanza el mismo CLI.

Valida el arnés con la skill `config`. Invócala por su nombre.

### setup-harness

Usa `/setup-harness` al iniciar un proyecto. El agente debe ejecutar `npx --yes github:Kiyameh/crucible#path:cli`, no clonar este repositorio ni correr el script de Python.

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
