# Crucible

Crucible es el arnés de agente. Incluye rules, skills y la estructura de `docs/` que un proyecto necesita para trabajar con contexto estable.

El remoto canónico es [github.com/Kiyameh/crucible](https://github.com/Kiyameh/crucible). Los paquetes son privados: ni el CLI ni el dashboard se publican en npm.

Hay dos productos, con comandos distintos:

- `cli/` instala el arnés en un proyecto.
- `app/` instala el dashboard en ese mismo proyecto, si lo quieres. El CLI no lo pregunta y `crucible-lock.json` no lleva campo de dashboard.

Los briefs de conceptualize del dashboard están en `docs/conceptualize/dashboard/`. Las specs, en `docs/specs/`.

## Instalar el arnés en otro proyecto

Desde la raíz del proyecto destino, con Node 20+ y git:

```bash
npx --yes github:Kiyameh/crucible#path:cli
```

npx instala el `package.json` de la raíz del repo. npm no lee un subdirectorio git (`#path:cli` no cambia el paquete); el bin es el CLI. La fuente es `template/` (`agents/skills`, `agents/rules`, `docs`). En un checkout local el CLI la lee al lado de `cli/`. Si el paquete no trae `template/`, hace un sparse-checkout. No clones el repo a mano ni instales desde npm.

Instala siempre las categorías `config`, `tools`, `documentation`, `core`, más `.cursor/rules/` y `docs/`. En un terminal real, sin `--skills` ni `--technologies`, abre un menú por fases (flechas, espacio, enter; Stack se puede filtrar). Concept, Design, Development, Stack, Content, Validation, Distribution. Las fases vacías se omiten. Recap y confirmación antes de escribir; `--yes` se salta el confirm.

Las skills existentes se sustituyen. Si un rule o un archivo de `docs/` ya existe, no se pisa.

Las skills de terceros salen del remoto oficial en el pin del catálogo (SHA, no una rama). Si un fetch falla, queda en `crucible-lock.json` bajo `failed` y el CLI sigue.

Sin TTY (agente, CI, pipe) hay que pasar `--skills` y/o `--technologies`. No intentes manejar el menú. Si faltan esos flags, el CLI sale con error:

```bash
npx --yes github:Kiyameh/crucible#path:cli --skills conceptualize,implement --technologies react,css
```

Flags: `--target` (por defecto el directorio actual), `--skills`, `--technologies`, `--yes`, `--help`. `--source` y `--catalog` son opcionales y solo para uso local/dev.

Éxito: exit 0 y `crucible-lock.json` en la raíz del destino. En modo no interactivo, ese JSON va por stdout. En el menú TTY, un resumen corto (conteos y ruta del lockfile).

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

## Instalar el dashboard

Hace falta el arnés ya instalado. El dashboard se copia a `.crucible/dashboard/`. No escribe nada en el lockfile.

En un checkout local, genera el catálogo y compila una vez:

```bash
cd app
npm install
```

Luego, en un proyecto que ya tenga arnés:

```bash
node /ruta/a/crucible/app/dist/cli.js --target .
node .crucible/dashboard/cli.js serve --target .
```

Abre `http://127.0.0.1:3847`. El mapa muestra las skills del lockfile. Clic o Enter abre la ficha. Escape la cierra.

Cuando este código esté en el remoto, el instalador será:

```bash
npx --yes github:Kiyameh/crucible#path:app
```

Sin `crucible-lock.json`, install y serve salen con error.
