# Crucible

Crucible es el arnés de agente. Incluye rules, skills y la estructura de `docs/` que un proyecto necesita para trabajar con contexto estable.

El remoto canónico es [github.com/Kiyameh/crucible](https://github.com/Kiyameh/crucible). Este repo es un workspace privado con tres paquetes: Crucible CLI (`@kiyameh/crucible-cli`, bin `crucible-cli`), Harness (`packages/harness`, no se publica) y White Room (`@kiyameh/crucible-white-room`). La raíz no es un producto npx.

Specs: `docs/specs/`. Convenciones de este repo: `docs/context/`.

## Instalar el arnés en otro proyecto

Desde la raíz del proyecto destino, con Node 20+ y git:

```bash
npx --yes @kiyameh/crucible-cli
```

Crucible CLI no incluye el arnés en el tarball. Lee un `harnessRef` (remoto, ref y ruta `packages/harness`) y hace sparse-checkout. En este checkout, usa el paquete hermano `packages/harness` sin red. `--source` apunta a la raíz del Harness (el directorio que contiene `agents/skills`).

Instala siempre las categorías `config`, `tools`, `documentation`, `core`, más `.cursor/rules/` y `docs/`. En un terminal real, sin subcomando ni `--skills` ni `--technologies`, abre un menú de comandos (solo `install` en esta versión). Elegir `install` es lo mismo que `crucible-cli install`. Luego el menú por fases (flechas, espacio, enter; Stack se puede filtrar). Concept, Design, Development, Stack, Content, Validation, Distribution. Las fases vacías se omiten. Recap y confirmación antes de escribir.

Las skills existentes se sustituyen. Si un rule o un archivo de `docs/` ya existe, no se pisa. Crucible CLI no crea, reemplaza ni borra `.crucible/`.

Las skills de terceros salen del remoto oficial en el pin del catálogo (SHA, no una rama). Si un fetch falla, queda en `crucible-lock.json` bajo `failed` y el CLI sigue.

Sin TTY (agente, CI, pipe) hay que pasar `--skills` y/o `--technologies`. No intentes manejar el menú. Si faltan esos flags, el CLI sale con error:

```bash
npx --yes @kiyameh/crucible-cli --skills conceptualize,implement --technologies react,css
```

Flags: `--target` (por defecto el directorio actual), `--skills`, `--technologies`, `--yes`, `--help`. `--source` y `--catalog` son opcionales y solo para uso local/dev. No hay `--studio`. `--skills` y `--technologies` sin subcomando equivalen a `install`.

Éxito: exit 0 y `crucible-lock.json` en la raíz del destino. En modo no interactivo, ese JSON va por stdout. En el menú TTY, un resumen corto.

En un checkout local de Crucible:

```bash
cd packages/cli
npx tsx src/cli.ts --target /ruta/al/proyecto
```

Git (rama o SHA sin publicar): `npx --yes github:Kiyameh/crucible#path:packages/cli`. No uses `#path:packages/client` ni el repo raíz como bin.

Desde Cursor, `/setup-harness` lanza el mismo CLI. El agente lee `crucible-lock.json` y resume skills instaladas, orígenes, pins y fetches fallidos.

Valida el arnés con la skill `config`. Invócala por su nombre.

## Instalar White Room (dashboard local)

Comando aparte. Copia el árbol del dashboard a `<destino>/.crucible/` y lo reemplaza entero si ya existía. No escribe lockfile. No arranca el servidor.

```bash
npx --yes @kiyameh/crucible-white-room
```

Checkout local: `cd packages/white-room` y `npx tsx src/cli.ts --target /ruta/al/proyecto`. Git: `npx --yes github:Kiyameh/crucible#path:packages/white-room`.

Arranque:

```bash
node .crucible/serve.mjs
```

### setup-harness

Usa `/setup-harness` al iniciar un proyecto. En un terminal real, el comando sin subcomando abre el menú. Un agente pasa `--skills` y/o `--technologies`. Si piden el dashboard, usa el comando White Room.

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
