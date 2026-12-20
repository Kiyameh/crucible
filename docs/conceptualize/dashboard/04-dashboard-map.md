# 04 — Mapa esquemático

Ejecuta `/conceptualize`. Quédate en conversación: no escribas spec.md, no implementes, no toques ficheros. Baja esta feature a detalle de spec. El producto dashboard ya está cerrado; aquí solo la vista.

Dependencias: 03 (página servida en localhost por la app instalada) y 01 (JSON del grafo). No reabras el join ni el candado. Si 01/03 no tienen spec aún, usa las invariantes de abajo.

## Qué es

Una sola vista en `http://127.0.0.1:<port>`: mapa de orientación para el humano del proyecto.

Asentado:

- Columnas en orden del wizard: concept → design → development → stack → content → validation → distribution.
- Carril aparte para always-on: `config`, `tools`, `documentation`, `core`. No mezclarlos con el flujo que eliges en el wizard.
- `stack` agrupado por tecnología.
- Fases opcionales sin nodos en el proyecto: ocultas (p. ej. `content` vacío).
- Aristas = `metadata.dependencies`. Dep no instalada = hueco, no nodo fantasma de catálogo.
- Clic en nodo → ficha: description, origin, dest/pin si aplica, deps, huecos, rota.
- v1 no muestra «disponibles no instaladas» como nodos. El JSON puede traer la oferta; la vista no la pinta.
- Fallidas (`failed`) no son nodos del mapa.

La app se instala en el consumidor (02). El visor lo sirve 03. Stack de UI libre (Vite, React u otro). El coste de frontend no está atado al paquete del CLI.

## Fuera

Lockfile, wizard, instalador, candado, cálculo del grafo. Rules y docs.

Lanzador de skills, editor, notas, «sugerir al repo», update: fuera de **esta** feature 04 (el mapa). No son prohibición del dashboard; pueden ir en briefs siguientes.

## Ancla en el repo

- Contrato de 01 (nodos, aristas, estados, fases).
- Cómo 03 entrega el bundle y el JSON.
- `cli/src/cli/wizard-model.ts` (orden de fases, stack por tech; referencia de producto, no código a importar).
- `app/package.json`: Node 20, sin el constraint de no inflar el CLI.

## Cierra en esta sesión

1. Tecnología del visor (stack de `app/`, coste explícito).
2. Layout concreto: columnas + carril, overflow, muchas skills de stack.
3. Aristas hacia always-on: siempre visibles, o solo al seleccionar un nodo (el mapa se llena de flechas a `context-store` / `specs-store`).
4. Huecos y rotas: cómo se distinguen de un nodo sano.
5. Ficha: campos, cerrar, teclado.
6. Vacío: dashboard instalado, lockfile solo con always-on; grafo sin aristas.
7. Accesible en local: mapa no es solo color; ficha usable con teclado.

## Hecho

Síntesis en el chat: decisiones de UI, flujo clic/ficha, estados visuales, stack elegido. Bastante para que `/to-spec` escriba `docs/specs/` de esta feature sola.
