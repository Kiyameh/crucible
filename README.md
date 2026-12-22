# Crucible

Crucible es el arnés de agente. Incluye rules, skills y la estructura de `docs/` que un proyecto necesita para trabajar con contexto estable.

El remoto canónico es [github.com/Kiyameh/crucible](https://github.com/Kiyameh/crucible). Este repo es un workspace privado con tres paquetes: Crucible CLI (`@kiyameh/crucible-cli`, bin `crucible-cli`), Harness (`packages/harness`, no se publica) y White Room (`@kiyameh/crucible-white-room`). La raíz no es un producto npx.

Specs: `docs/specs/`. Convenciones de este repo: `docs/context/`.

## Instalar el arnés en otro proyecto

Desde la raíz del proyecto destino, con Node 20+ y git:

```bash
npx --yes @kiyameh/crucible-cli
```

Crucible CLI no incluye el arnés en el tarball. Lee un `harnessRef` (remoto, SHA de commit y ruta `packages/harness`) y hace sparse-checkout de ese commit. En este checkout, usa el paquete hermano `packages/harness` sin red. `--source` apunta a la raíz del Harness (el directorio que contiene `agents/skills`).

No hay categorías always-on de skills. En un terminal real, sin subcomando ni flags de selección, abre un menú de comandos (`install`, `update`, `remove`, `propose`). Elegir `install` es lo mismo que `crucible-cli install`. Luego el menú por fases (flechas, espacio, enter; Stack se puede filtrar), incluidas config, tools, documentation y core. Rules opcionales: `clean-code` y `clean-workflow`. Docs: una lista filtrable de archivos en `docs/context` (`dominio/archivo`). Las fases vacías se omiten. Recap (elegidas vs dependencias) y confirmación antes de escribir.

Los routers `project-context` y `style-context` se instalan siempre. Un archivo de `docs/context` que no elijas no se crea. GLOSSARY, adr y specs no entran en este picker. Crucible CLI no crea, reemplaza ni borra `.crucible/`.

Skills y rules nuevas se copian sin diff. Si ya existen, hay preview (new/changed/unchanged, diff unificado, una confirmación). Un doc de contexto con contenido no se pisa; si está vacío o falta, se rellena. Un segundo `install` no borra lo que desmarques.

Las skills de terceros salen del remoto oficial en el pin del catálogo (SHA, no una rama). Si un fetch falla, queda en `crucible-lock.json` bajo `failed` y el CLI sigue.

Sin TTY (agente, CI, pipe) hay que pasar al menos uno de `--skills`, `--technologies`, `--rules` o `--docs`. `--yes` solo vale sin TTY y sirve para pisar skills/rules existentes. No intentes manejar el menú. Si faltan esos flags, el CLI sale con error:

```bash
npx --yes @kiyameh/crucible-cli --skills conceptualize,implement --technologies react,css --rules clean-code --docs ecosystem/repository,styling/theme
```

Flags: `--target` (por defecto el directorio actual), `--skills`, `--technologies`, `--rules`, `--docs`, `--all`, `--yes`, `--help`. `--source` y `--catalog` son opcionales y solo para uso local/dev. No hay `--studio`. Esos flags de selección sin subcomando equivalen a `install`.

Para refrescar skills y rules ya instaladas (sin tocar docs), desde el proyecto destino:

```bash
npx --yes @kiyameh/crucible-cli update --all --yes
npx --yes @kiyameh/crucible-cli update --skills conceptualize --rules clean-code --yes
```

`--all` en `update` son los skills/rules cuyo hash no coincide con el árbol de este CLI, no los que no han cambiado. En un TTY, `update` preselecciona esos diffs y usa el mismo preview que `install`. `--yes` solo vale sin TTY.

Para borrar skills y rules opcionales (nunca los routers `project-context` y `style-context`, nunca docs):

```bash
npx --yes @kiyameh/crucible-cli remove --skills conceptualize --yes
npx --yes @kiyameh/crucible-cli remove --all --yes
```

`--all` en `remove` son todos los ítems borrables excepto los dos routers. En un TTY no hay nada preseleccionado; confirma las rutas antes de borrar.

Para abrir un pull request en el remoto canónico con skills/rules propias o inspired editadas en el destino (nunca docs ni third-party), hace falta `gh` autenticado:

```bash
npx --yes @kiyameh/crucible-cli propose --skills conceptualize --rules clean-code --yes
```

En un TTY, `propose` lista los ítems own/inspired y marca `modified` si el hash local no coincide con el lockfile. Sin TTY hay que pasar `--skills` y/o `--rules` más `--yes`. `--yes` solo vale sin TTY. El comando clona Crucible en un temporal, no toca el lockfile del destino y escribe la URL del PR.

Éxito: exit 0 y `crucible-lock.json` en la raíz del destino. En modo no interactivo, ese JSON va por stdout (`propose` imprime la URL del PR). En el menú TTY, un resumen corto.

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

Usa `/setup-harness` al iniciar un proyecto. En un terminal real, el comando sin subcomando abre el menú (`install`, `update`, `remove`, `propose`). Un agente pasa `--skills`, `--technologies`, `--rules` y/o `--docs`, y `--yes` si hay que pisar skills o rules. Para refrescar: `update --all --yes` o nombres con `--skills`/`--rules`. Para borrar: `remove --skills` / `--rules` / `--all` más `--yes`. Para proponer cambios al Harness: `propose --skills` / `--rules` más `--yes` (hace falta `gh`). Si piden el dashboard, usa el comando White Room.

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
