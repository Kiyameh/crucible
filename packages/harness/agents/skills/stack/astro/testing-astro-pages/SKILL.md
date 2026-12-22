---
name: testing-astro-pages
description: Guía para testear páginas Astro completas (rutas en src/pages/**) usando renderAstro, Testing Library y mocks de infraestructura. Usar al escribir o revisar tests de páginas que representan vistas completas para el usuario.
metadata:
  version: "1.0.0"
  updated: "2026-12-09"
  category: stack
---

# Testing de Páginas Astro (testing-astro-pages)

## Cuándo usar esta skill

Usar cuando:

- Escribes o modificas tests de **páginas Astro** en `src/pages/**`:
  - Rutas con estructura `<html>`, `<head>`, `<body>`, `<main>`, etc.
  - Páginas que combinan varios componentes (cards, hero, listados…).
- Quieres garantizar:
  - **Estructura de documento correcta** (título, `lang`, heading principal, `main`).
  - **Composición de componentes** y contenido dinámico.
  - **Accesibilidad a nivel de página** (landmarks, headings, etc.).

---

## Infraestructura base para páginas

### renderAstro también sirve para páginas

Usa siempre `renderAstro`:

```ts
import { renderAstro } from "@/test/renderAstro";
```

En páginas:

- `document.title` refleja el `<title>` de la página.
- `getByRole("main")`, `getByRole("heading", { level: 1 })`, etc., te permiten comprobar landmarks y estructura principal.

### Mocks de infraestructura

Muchas páginas dependen de:

- Layouts (`HtmlLayout.astro`, etc.).
- Proveedores de autenticación (`@clerk/astro`, etc.).
- Colecciones de contenido o servicios.

Usa `vi.mock` para **aislar la página** y centrar el test en:

- Qué se renderiza en el DOM.
- Qué props importantes recibe desde el server (a menudo mockeadas).

---

## Ejemplo 1: Página de ejemplo con título, main y cards

```ts
// src/test/playground/FakePage.test.ts
import { describe, it, expect } from "vitest";
import { within } from "@testing-library/dom";
import { renderAstro } from "@/test/renderAstro";
import FakePage from "./FakePage.astro";

describe("FakePage", () => {
  describe("Estructura de página", () => {
    it("establece el título del documento en el <title>", async () => {
      const { document } = await renderAstro(FakePage, {
        title: "Título de prueba",
        cards: [],
      });
      expect(document.title).toBe("Título de prueba");
    });

    it("muestra el heading principal con el título de la página", async () => {
      const { getByRole } = await renderAstro(FakePage, {
        title: "Título de prueba",
        cards: [],
      });
      expect(
        getByRole("heading", { level: 1, name: "Título de prueba" }),
      ).toBeInTheDocument();
    });

    it("contiene una región main", async () => {
      const { getByRole } = await renderAstro(FakePage, {
        title: "Título",
        cards: [],
      });
      expect(getByRole("main")).toBeInTheDocument();
    });
  });

  describe("Contenido dinámico", () => {
    it("renderiza las cards dentro del main", async () => {
      const { getByRole } = await renderAstro(FakePage, {
        title: "Página",
        cards: [
          { title: "Card 1", description: "Desc 1" },
          { title: "Card 2" },
        ],
      });
      const main = getByRole("main");
      expect(
        within(main).getByRole("heading", { name: "Card 1" }),
      ).toBeInTheDocument();
      expect(within(main).getByText("Desc 1")).toBeInTheDocument();
      expect(
        within(main).getByRole("heading", { name: "Card 2" }),
      ).toBeInTheDocument();
    });

    it("renderiza tantos articles como cards se pasan", async () => {
      const { getAllByRole } = await renderAstro(FakePage, {
        title: "Página",
        cards: [{ title: "A" }, { title: "B" }, { title: "C" }],
      });
      expect(getAllByRole("article")).toHaveLength(3);
    });

    it("no renderiza articles cuando la lista de cards está vacía", async () => {
      const { queryAllByRole } = await renderAstro(FakePage, {
        title: "Página vacía",
        cards: [],
      });
      expect(queryAllByRole("article")).toHaveLength(0);
    });
  });
});
```

**Qué se está asegurando aquí:**

- La **estructura básica de documento**: título, `h1`, `main`.
- El **renderizado de componentes hijos** (`FakeCard`) dentro de `main`.
- Comportamiento con lista **no vacía** y **vacía**.

---

## Ejemplo 2: Página real con mocks de infraestructura

```ts
// src/pages/navarra/macizos/_[slug].test.ts
import { expect, test, vi } from "vitest";
import { renderAstro } from "@/test/renderAstro";

vi.mock("@clerk/astro/components", () => ({
  Show: ({ children }: { children: unknown }) => children,
  SignInButton: () => null,
  UserButton: () => null,
}));
vi.mock(
  "@/layouts/HtmlLayout.astro",
  () => import("@/test/stubs/PassThrough.astro"),
);

const mockMassif = {
  name: "Macizo Test",
  description: "Descripción macizo",
  cover: undefined,
  location: "Navarra",
  altitude: undefined,
  coordinates: undefined,
  geographicAreas: undefined,
};

test("macizos [slug] renders main, hero and LocationTagProperties", async () => {
  const Page = (await import("./[slug].astro")).default;
  const { getByRole, container } = await renderAstro(Page, {
    massif: mockMassif,
  });
  expect(container.querySelector("main")).toBeInTheDocument();
  expect(container.querySelector("article")).toBeInTheDocument();
  expect(getByRole("heading", { name: "Macizo Test" })).toBeInTheDocument();
});
```

**Buenas prácticas mostradas:**

- **Mocks de componentes de infraestructura**:
  - `@clerk/astro/components` reducido a wrappers que simplemente renderizan `children`.
  - `HtmlLayout.astro` sustituido por un stub (`PassThrough.astro`) para no depender del layout real.
- El test se centra en:
  - Que la página renderiza `main` y `article`.
  - Que el `heading` principal con el nombre del macizo está presente.

---

## Checklist para testear una página Astro

Para cada página importante:

### Estructura de documento

- [ ] `document.title` refleja el título esperado.
- [ ] Existe un **único heading principal** lógico (habitualmente `h1`).
- [ ] Existe una **región principal** (`<main>` con `role="main"` implícito).
- [ ] Si la página tiene navegación propia, se renderiza un `nav` razonable.

### Contenido dinámico y composición

- [ ] Se renderizan los **componentes clave** (hero, listados, tarjetas, etc.) en la región correcta (`main`, `aside`…).
- [ ] Las colecciones o listas:
  - [ ] Muestran elementos cuando hay datos.
  - [ ] Tienen un comportamiento claro y accesible cuando la lista está vacía (mensaje o ausencia silenciosa, según diseño).

### Accesibilidad a nivel de página

- [ ] La jerarquía de headings es consistente (`h1` → `h2` → `h3`…).
- [ ] Landmarks (`main`, `header`, `footer`, `nav`) están presentes y son únicos donde corresponde.
- [ ] Los textos visibles y los nombres accesibles (labels, `aria-label`) permiten navegar la página con `getByRole` y `getByText` sin recurrir a selectores frágiles.

### Aislamiento de infraestructura

- [ ] Cualquier dependencia externa (auth, layouts complejos, providers) está mockeada si:
  - Ralentiza o complica el render.
  - No forma parte del comportamiento que quieres verificar en ese test.

---

## Plantilla recomendada para un nuevo test de página

```ts
import { describe, it, expect, vi } from "vitest";
import { renderAstro } from "@/test/renderAstro";

// 1. Mocks de infraestructura (si aplica)
vi.mock(
  "@/layouts/HtmlLayout.astro",
  () => import("@/test/stubs/PassThrough.astro"),
);

describe("ruta /ejemplo", () => {
  const defaultProps = {
    // Props que recibiría la página desde getStaticPaths/getStaticProps o similar
  };

  it("tiene título de documento y heading principal correctos", async () => {
    const Page = (await import("./index.astro")).default;
    const { document, getByRole } = await renderAstro(Page, defaultProps);

    expect(document.title).toBe("Título esperado");
    expect(
      getByRole("heading", { level: 1, name: "Título esperado" }),
    ).toBeInTheDocument();
  });

  it("renderiza el contenido principal en main", async () => {
    const Page = (await import("./index.astro")).default;
    const { getByRole } = await renderAstro(Page, defaultProps);

    const main = getByRole("main");
    // Comprueba aquí que main contiene secciones, listas, etc. relevantes.
  });

  it("muestra elementos dinámicos cuando hay datos", async () => {
    const Page = (await import("./index.astro")).default;
    const { getByRole } = await renderAstro(Page, {
      ...defaultProps,
      // colección con datos
    });

    const main = getByRole("main");
    // within(main)... para comprobar headings, links, etc.
  });
});
```

Adapta esta plantilla a la ruta concreta, asegurándote de:

- Describir los tests con lenguaje funcional (“muestra”, “renderiza”, “contiene”).
- Usar siempre que sea posible queries accesibles (`getByRole`, `getByText`, `within`).
