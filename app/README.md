# Dashboard de Crucible

Paquete aparte del CLI del arnés. Se instala en un proyecto que ya tiene `crucible-lock.json` y se sirve en localhost.

Desde un checkout local, después de generar el catálogo y compilar:

```bash
node dist/cli.js --target /ruta/al/proyecto
node /ruta/al/proyecto/.crucible/dashboard/cli.js serve --target /ruta/al/proyecto
```

La página queda en `http://127.0.0.1:3847`.
