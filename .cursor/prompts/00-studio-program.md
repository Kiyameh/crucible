# Harness Studio — programa

Documento de contexto para las fases `01`–`07`. No implementes desde aquí.

## Producto

Harness Studio es un dashboard local del harness instalado en un proyecto. Vive en `.crucible/` en la raíz del consumidor. El runtime no importa el instalador. El CLI solo copia y pisa esa carpeta.

## Decisiones cerradas

- Entrega **A:** carpeta en el repo, no skill, no paquete npm.
- Nombre: `.crucible/`. Fuente de envío: `template/.crucible/` → destino: `<target>/.crucible/`.
- El CLI **ofrece** instalar el Studio (no es silencioso ni siempre-on sin pregunta).
- Si se instala (o se reinstala con Studio), el CLI **sobrescribe** `.crucible/` entero. Actualización = volver a instalar.
- Rules y docs del harness siguen la política actual (no pisar existentes). Skills se siguen sustituyendo. Solo `.crucible/` usa overwrite en bloque.
- Loopback. El Studio lee el harness del `--target` / cwd: `.cursor/skills`, `.cursor/rules`, `docs/`, `crucible-lock.json` (opcional).
- v1 es visor. No instala ni quita skills. Votos: `localStorage` como el prototipo Stitch, sin backend.
- Un proyecto = el cwd. El selector de tres proyectos del mock no se implementa.
- El prototipo Stitch es el contrato de interacción. El contenido sale del disco real, no del JSON inventado.
- `stack/` sí entra en el mapa, agrupado por technology.
- Docs reales: `docs/GLOSSARY.md`, `docs/specs/<feature>/`, `docs/context/`, `docs/adr/`. No copies rutas `SPEC-01-*.md` ni `docs/adrs/` del mock.
- Status/owner del mock de docs no existen en el árbol real: no los inventes. Usa lo que el archivo dé (fecha git o `updated` de metadata solo si está).

## Stitch (prototipo UI)

Proyecto: `14188130691306599279` (Project Skills Harness Dashboard).

| Panel | Screen ID | Archivo Stitch |
|---|---|---|
| Skills | `node_4897609334808075037` | `screens/harness-skills-dashboard/HarnessSkillsDashboard.html` |
| Rules | `node_3413488653249931911` | `screens/harness-rules-viewer/HarnessRulesViewer.html` |
| Docs | `node_17292074988098070969` | `screens/harness-docs-viewer/HarnessDocsViewer.html` |

Tres HTML enlazados, chrome duplicado. Trae el prototipo con `npx @google/stitch batch-get` si hace falta. No hay screenshots en Stitch.

## Fases (orden)

| # | Spec slug | Entrega |
|---|---|---|
| 01 | `install-crucible-studio` | Oferta CLI + copy overwrite de `.crucible/` |
| 02 | `harness-inventory` | Modelo JSON del harness en disco |
| 03 | `crucible-studio-serve` | HTTP loopback + estáticos + inventory |
| 04 | `crucible-studio-shell` | Chrome compartido y tres rutas |
| 05 | `crucible-studio-skills-map` | Mapa de skills (Stitch) |
| 06 | `crucible-studio-rules-viewer` | Visor de rules (Stitch) |
| 07 | `crucible-studio-docs-viewer` | Visor de docs (Stitch) |

## Cómo corre cada fase

1. Lee este archivo y el prompt numerado de la fase.
2. Inspecciona el código y, si existe, el spec de la fase anterior.
3. Sigue `.cursor/skills/concept/to-spec/SKILL.md`: publica `docs/specs/<slug>/spec.md` y issues atómicos. Sin entrevista. Inglés en specs, como el resto de `docs/specs/`.
4. Implementa esos issues en orden. Sigue `implement` + TDD. Tests en el seam público. `npm --prefix cli test` y typecheck al cerrar si tocas `cli/`.
5. Para cuando el spec está publicado, los issues de la fase están `done` o el código los cubre, y la suite relevante pasa.
6. No empieces la fase siguiente.

## Fuera del programa

Publicar npm. Mutar el harness desde la UI. Ratings remotos. Selector multi-proyecto. Astro/React salvo que una fase UI lo justifique contra el HTML de Stitch.
