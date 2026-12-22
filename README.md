# Crucible

El repositorio contiene tres productos. El Harness es el contenido. La CLI instala ese contenido en un proyecto. White Room es el dashboard.

El Harness no se publica en npm. La CLI descarga el Harness en un SHA de git. La CLI no escribe `.crucible/`. White Room usa otro comando.

## Crucible Harness

El Harness es lo que el agente lee: skills, rules y docs de contexto. El árbol vive en `packages/harness`. La CLI copia ese árbol al proyecto destino. El Harness no es un runtime.

```
packages/harness/
  agents/skills/     fases (concept, design, stack/react, …)
  agents/rules/      routers + clean-code / clean-workflow
  docs/context/      plantillas por tema
```

El destino de skills y rules depende de `--agent`. Los docs de contexto van siempre a `docs/context/`. Si un archivo de contexto falta o está vacío, el proyecto no define esa convención. El agente no inventa una.

### Skills

Cada skill es un directorio con `SKILL.md`. Ese archivo declara propósito, disparadores y dependencias. El directorio puede incluir scripts y referencias.

Si el usuario selecciona una skill, la CLI instala también sus dependencias.

Orígenes:

- `own`: contenido de Crucible
- `inspired_by`: adaptación de un origen externo
- `third_party`: copia clavada a un SHA, no a `main`

El catálogo agrupa skills por fase. El menú de `install` recorre las fases. La CLI omite fases vacías.

En la fase `stack` el usuario selecciona tecnologías, no skills sueltas.

- Propias: `react`, `astro`, `css`, `typescript`
- Terceros: `firebase`, `next`, `tailwind`, `vercel`, `mongodb`

| Fase | Función |
| --- | --- |
| config | Instalar y validar el Harness (`setup-harness`, `validate-harness`) |
| tools | Entrevistar, investigar APIs, redactar para humanos, agents o devs |
| documentation | Contrato de context-store, knowledge-store y specs-store |
| core | Nombres, a11y, tests, TDD |
| concept | De idea a claridad, research y volcado a docs |
| design | Dominio e interfaz |
| development | Implementar, diagnosticar, review, triage, retro |
| stack | Convenciones del stack elegido |
| validation | Auditoría de calidad, tests y a11y |
| distribution | Git, commits, deploys, publicar npm |

Los skills de documentation no escriben un README. Definen tres almacenes:

- `docs/context/`: convenciones de este proyecto. Los routers apuntan aquí.
- `docs/GLOSSARY.md` y `docs/adr/`: vocabulario y decisiones. La CLI no crea estos paths. Los skills de knowledge sí.
- `docs/specs/`: specs e issues. Estos paths no aparecen en el picker de `install`.

Si el cambio debe publicarse a otros proyectos, edite `packages/harness`. No use el `.cursor/` de este checkout como fuente.

### Rules

El Harness define cuatro rules. La CLI instala siempre los dos routers.

- `project-context` y `style-context`: leen `docs/context/` antes de planificar o generar UI. Si el archivo falta o está vacío, no hay convención.
- `clean-code` y `clean-workflow`: opcionales. Código limpio y protocolo del agente.

En `cursor` las rules son `.mdc` con YAML. En `claude` y `other` la CLI copia el cuerpo Markdown a `.md`. Un bloque en `CLAUDE.md` o `AGENTS.md` lista las cuatro.

## Crucible CLI

La CLI instala el Harness en un proyecto. No exige clonar este repositorio.

Requisitos:

- Node 20+
- git
- `gh` autenticado, solo para `propose`

En la raíz del proyecto destino:

```bash
npx --yes @kiyameh/crucible-cli
```

Si stdin es un TTY y no hay subcomando, la CLI muestra el menú: `install`, `update`, `remove`, `propose`.

### Destino (`--agent`)

`install` pide el agente primero. Ese valor fija las rutas. Queda en el lockfile como `agentTarget`.

PRECAUCIÓN: Si `--agent` no coincide con `agentTarget` del lockfile, la CLI aborta. No mezcla layouts.

| Target | Skills | Rules | Índice |
| --- | --- | --- | --- |
| `cursor` | `.cursor/skills/<fase>/…` | `.cursor/rules/*.mdc` | — |
| `claude` | `.claude/skills/<nombre>/` (plano) | `.claude/rules/*.md` | bloque en `CLAUDE.md` |
| `other` | `.agents/skills/<fase>/…` | `.agents/rules/*.md` | bloque en `AGENTS.md` |

Si el lockfile omite `agentTarget`, el valor es `cursor`.

Los docs de contexto no cambian de ruta. El árbol git del Harness usa paths Cursor. Al copiar, la CLI reescribe punteros `.cursor/…` al destino del consumidor.

Si no hay TTY y el lockfile no tiene `agentTarget`, `--agent` es obligatorio.

### `install`

El asistente pide skills por fase. En `stack` pide tecnologías. Pide rules opcionales y cada archivo de `docs/context` (`dominio/archivo`).

La CLI no instala una skill salvo selección o dependencia. La CLI instala siempre los routers.

Si una skill o rule ya existe, la CLI muestra plan (`new` / `changed` / `unchanged`), diff y confirmación. Si un doc de contexto tiene texto, la CLI no lo sobrescribe. Si falta o está vacío, la CLI lo rellena.

Un segundo `install` preselecciona el inventario del lockfile. Desmarcar un item no lo elimina. Use `remove`.

Si el disco tiene árboles de Harness y no hay lockfile fiable, esos paths son huérfanos. El usuario adopta (pasan a inventario) o los deja sin gestionar.

Al terminar, la CLI escribe `crucible-lock.json` en la raíz:

- `installerVersion`
- `sourceRevision` (SHA del Harness)
- `agentTarget`
- cada item: origen, destino, pin, `contentHash`

Si un fetch de terceros falla, la CLI continúa. El fallo queda en `failed`.

### `update`

`update` refresca skills y rules con el SHA y los pines de la CLI en ejecución. No actualiza docs. Sí puede actualizar routers.

En TTY, la CLI premarca items cuyo hash no coincide. Sin TTY, `--all` selecciona solo mismatches. No incluye items iguales.

### `remove`

`remove` elimina skills y rules opcionales seleccionadas. No elimina routers ni `CLAUDE.md` / `AGENTS.md`. No elimina docs. `--all` cubre todo lo removable.

### `propose`

`propose` abre un PR en [github.com/Kiyameh/crucible](https://github.com/Kiyameh/crucible). Incluye skills y rules `own` o `inspired_by` del proyecto. Excluye docs y terceros.

Requiere `gh` en PATH y sesión autenticada. No requiere un clone local de Crucible. En TTY marca items modificados. El éxito imprime la URL del PR.

### Sin TTY

Pase comando, flags de selección y `--yes`.

ADVERTENCIA: `--yes` en un TTY produce error. El preview es obligatorio en sesión interactiva.

Si falta TTY y faltan flags de selección, `install` no abre el menú. Falla.

```bash
npx --yes @kiyameh/crucible-cli install --agent cursor --skills conceptualize --technologies react --yes
npx --yes @kiyameh/crucible-cli update --all --yes
npx --yes @kiyameh/crucible-cli remove --skills conceptualize --yes
npx --yes @kiyameh/crucible-cli propose --skills conceptualize --yes
```

- `--target`: directorio destino. Por defecto, cwd.
- `--docs`: CSV `dominio/archivo` sin `.md`
- `--source` y `--catalog`: overrides de desarrollo
- `--help`: resto de flags

Si hay TTY, el éxito imprime un resumen. Si no hay TTY, `install`, `update` y `remove` imprimen el lockfile JSON. `propose` imprime la URL.

Desde este checkout:

1. Entre en `packages/cli`.
2. Ejecute `npx tsx src/cli.ts --target /ruta/al/proyecto`.

SHA no publicado:

```bash
npx --yes github:Kiyameh/crucible#path:packages/cli
```

## Crucible White Room
