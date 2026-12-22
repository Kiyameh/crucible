---
name: css-modules
description: Convenciones de CSS Modules. Usar al crear o editar archivos `.module.css` y al cablear clases en componentes.
metadata:
  version: "1.0.0"
  updated: "2026-12-09"
  category: stack
---

# CSS Modules

## Trigger

Usar cuando se va a crear o editar un archivo `.module.css`, o aplicar sus clases en un componente.

- Usar también la skill `css-conventions`

## Generalidades

- En React, el CSS de componente vive en CSS Modules. Astro usa `<style>` con scope propio; no uses `.module.css` ahí salvo que el proyecto ya lo haga.
- Un módulo por componente, colocalizado: `Card.tsx` + `Card.module.css`.
- Clases solo si son necesarias. Nombres breves y descriptivos (`title`, `elevated`, `red-button`).
- Usar siempre que sea posible las variables de `@/styles/global.css`.

## Cableado en el componente

- Importar el módulo como default y aplicar clases con `className={styles.nombre}`.
- No interpolar strings de clase sueltos ni copiar hashes a mano.

```tsx
import styles from "./Card.module.css";

interface Props {
  title: string;
}

const Card = ({ title }: Props) => (
  <article className={styles.container}>
    <h2 className={styles.title}>{title}</h2>
  </article>
);

export default Card;
```

## Alcance

- Las clases del módulo son locales. No dependas de que el nombre escrito coincida en el DOM.
- `:global(...)` solo para un selector que deba escapar el scope (p.e. una clase de `global.css` o un hijo de terceros).
- Varias clases: array/`classnames` con valores del módulo, no concatenar nombres en crudo.

## Anti-patrones

- Mezclar `.css` global y `.module.css` en el mismo componente sin motivo.
- Selectores de elemento sueltos que filtren fuera del módulo.
- `!important` como solución habitual.
- Repetir valores mágicos que ya existen como tokens.
