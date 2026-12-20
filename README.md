# Crucible

Crucible es el arnés de agente. Incluye rules, skills y la estructura de `docs/` que un proyecto necesita para trabajar con contexto estable.

El remoto canónico es [github.com/Kiyameh/crucible](https://github.com/Kiyameh/crucible). El paquete del CLI es privado: no se publica en npm.

`cli/` instala el arnés en un proyecto. Specs: `docs/specs/`. Convenciones de este repo: `docs/context/`.

## Instalar el arnés en otro proyecto

Desde la raíz del proyecto destino, con Node 20+ y git:

```bash
npx --yes github:Kiyameh/crucible#path:cli
```

npx instala el `package.json` de la raíz del repo. npm no lee un subdirectorio git (`#path:cli` no cambia el paquete); el bin es el CLI. El paquete incluye `template/` (`agents/skills`, `agents/rules`, `docs`, `.crucible/`). En un checkout local el CLI lee ese `template/` al lado de `cli/`. Si no está, hace un sparse-checkout. No clones el repo a mano ni instales desde npm.

Instala siempre las categorías `config`, `tools`, `documentation`, `core`, más `.cursor/rules/` y `docs/`. En un terminal real, sin `--skills` ni `--technologies`, abre un menú por fases (flechas, espacio, enter; Stack se puede filtrar). Concept, Design, Development, Stack, Content, Validation, Distribution. Las fases vacías se omiten. Recap y confirmación antes de escribir; `--yes` se salta el confirm de skills, no instala Studio. Después del recap pregunta si copiar Harness Studio a `.crucible/` (por defecto no). Si dices que sí, pisa esa carpeta entera.

Las skills existentes se sustituyen. Si un rule o un archivo de `docs/` ya existe, no se pisa.

Las skills de terceros salen del remoto oficial en el pin del catálogo (SHA, no una rama). Si un fetch falla, queda en `crucible-lock.json` bajo `failed` y el CLI sigue.

Sin TTY (agente, CI, pipe) hay que pasar `--skills` y/o `--technologies`. No intentes manejar el menú. Si faltan esos flags, el CLI sale con error:

```bash
npx --yes github:Kiyameh/crucible#path:cli --skills conceptualize,implement --technologies react,css
```

Con Studio, añade `--studio`. Sin ese flag, un run sin TTY no toca `.crucible/`.

Flags: `--target` (por defecto el directorio actual), `--skills`, `--technologies`, `--yes`, `--studio`, `--help`. `--source` y `--catalog` son opcionales y solo para uso local/dev.

Éxito: exit 0 y `crucible-lock.json` en la raíz del destino. En modo no interactivo, ese JSON va por stdout (sin campo de Studio). En el menú TTY, un resumen corto (conteos, si Studio se instaló u omitió, y ruta del lockfile).

En un checkout local de Crucible:

```bash
cd cli
npx tsx src/cli.ts --target /ruta/al/proyecto
```

Desde Cursor, `/setup-harness` lanza el mismo CLI. El agente lee `crucible-lock.json` y resume skills instaladas, orígenes, pins y fetches fallidos.

Valida el arnés con la skill `config`. Invócala por su nombre.

### setup-harness

Usa `/setup-harness` al iniciar un proyecto. En un terminal real, el comando sin `--skills` abre el menú. Un agente pasa `--skills` y/o `--technologies`.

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
