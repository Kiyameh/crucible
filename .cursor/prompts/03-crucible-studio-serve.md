# Fase 03 — Server loopback

Lee `.cursor/prompts/00-studio-program.md`. Luego `to-spec` e implementa solo esta fase.

## Predecesor (01–02)

`.crucible/` se instala con overwrite. Existe un inventory (path → JSON) del harness en disco. Aún no hay HTTP. El binario CLI sigue siendo el instalador; el Studio no debe importar lógica de install para correr.

## Objetivo

Arrancar un servidor HTTP **solo en loopback** desde `.crucible/` (script en esa carpeta, no un subcomando obligatorio del instalador). Sirve estáticos del propio `.crucible/` y expone el inventory del proyecto padre (cwd / flag de target). Sirve el markdown/raw de una ruta de skill, rule o doc bajo el target, con path traversal bloqueado. Puerto documentado y configurable; si está ocupado, fallo claro o siguiente puerto — decídelo en el spec y cúmplelo. UI puede ser una página mínima que muestre el JSON: los paneles Stitch no van aquí.

## Límites

No implementes el chrome ni los tres visores. No bindees `0.0.0.0`. El CLI de install no es el proceso del server (puede imprimir cómo arrancar).

## Hecho

- `docs/specs/crucible-studio-serve/spec.md` + issues.
- `node …` (u equivalente en `.crucible/`) levanta el server contra un fixture y `curl` obtiene inventory + un archivo permitido y 404/403 en path fuera de raíz.
- Tests sin TTY real: bind 127.0.0.1, rechazo de rutas escapadas.
- README o usage corto en `.crucible/` para arrancar.
