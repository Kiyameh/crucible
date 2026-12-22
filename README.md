# Crucible

Tres cosas en un repo: el arnés (el contenido), la CLI (cómo lo pones en un proyecto) y White Room (el dashboard).

## Crucible Harness

## Crucible CLI

Esto es lo que usas para instalar el arnés en **tu** repo. Skills, rules y los docs de contexto que elijas. No hace falta clonar Crucible.

Hace falta Node 20 y git. En la raíz del proyecto:

```bash
npx --yes @kiyameh/crucible-cli
```

En un terminal de verdad te sale un menú: install, update, remove, propose.

`install` te pregunta skills por fase (en Stack buscas por tecnología). También `clean-code` y `clean-workflow`, y cada archivo de `docs/context`. Dos rules van siempre: `project-context` y `style-context`. Si una skill tira de otras, te lo dice y las instala juntas.

Si el skill o la rule ya estaban, ves el diff y aceptas (o no). Un doc de contexto con texto no se pisa.

`update` refresca skills y rules. Los docs no. `remove` borra lo que marques; esas dos rules de router se quedan. `propose` abre un PR en [github.com/Kiyameh/crucible](https://github.com/Kiyameh/crucible) con tus cambios locales (skills y rules vuestras, no las de terceros). Para eso hace falta `gh` con sesión.

Si no hay menú (agente, CI, un pipe), pasa flags y `--yes`. `--yes` en un TTY no vale: ahí el preview es a propósito.

```bash
npx --yes @kiyameh/crucible-cli install --agent cursor --skills conceptualize --technologies react --yes
npx --yes @kiyameh/crucible-cli update --all --yes
npx --yes @kiyameh/crucible-cli remove --skills conceptualize --yes
npx --yes @kiyameh/crucible-cli propose --skills conceptualize --yes
```

`--target` si no estás en la raíz. `--help` lista el resto.

Desde este checkout: `cd packages/cli` y `npx tsx src/cli.ts --target /ruta/al/proyecto`. SHA sin publicar: `npx --yes github:Kiyameh/crucible#path:packages/cli`.

## Crucible White Room
