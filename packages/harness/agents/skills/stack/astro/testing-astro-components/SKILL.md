---
name: testing-astro-components
description: Guía para testear componentes Astro aislados usando Vitest, renderAstro y Testing Library con enfoque user-first y accesible. Usar al escribir o revisar tests de componentes `.astro` que no son páginas completas.
metadata:
  version: "1.0.0"
  updated: "2026-12-09"
  category: stack
---

# Testing de Componentes Astro (testing-astro-components)

## Cuándo usar esta skill

Usar cuando:

- Escribes o modificas tests de **componentes Astro** (`*.astro`) que:
  - Renderizan fragmentos de UI (cards, secciones, layouts parciales).
  - No son páginas completas (`src/pages/**`), sino piezas reutilizables.
- Quieres asegurar:
  - **Renderizado correcto** según props.
  - **Semántica accesible** (roles, headings, listas, labels).
  - **Estados opcionales y condicionales** (mostrar/ocultar partes).

---

## Infraestructura base (recordatorio)

### renderAstro

Todos los tests de componentes deben usar `renderAstro`:

```ts
import { renderAstro } from "@/test/renderAstro";
```

`renderAstro`:

- Renderiza el componente con `experimental_AstroContainer` en entorno **Node**.
- Crea un `JSDOM` local y devuelve:
  - `container` (body del documento).
  - `document` (para cosas como `document.title` en páginas).
  - Todas las queries de Testing Library (`getByRole`, `getByText`, `queryByRole`, etc.).
  - `within` para acotar queries.

No necesitas `@vitest-environment jsdom`; los tests corren en node con JSDOM local.

---

## Principios de testing para componentes Astro

- **Testea como un usuario**:
  - Usa queries accesibles (`getByRole`, `getByText`) siempre que sea posible.
  - Evita comprobar HTML crudo (`toContain('<h2')`) o clases salvo que sea estrictamente necesario.
- **Cubre variantes de props y estados condicionales**:
  - Versión mínima (props obligatorias).
  - Props opcionales presentes/ausentes.
  - Listas vacías vs. con contenido.
- **Incluye una sección explícita de accesibilidad cuando aplique**:
  - Roles (`article`, `list`, `main`, etc.).
  - Headings únicos y jerárquicos.
  - Nombres accesibles (`aria-label`, `alt`, textos visibles).

---

## Ejemplo 1: Card con contenido dinámico y accesibilidad

```ts
// src/test/playground/FakeCard.test.ts
import { describe, it, expect } from "vitest";
import { within } from "@testing-library/dom";
import { renderAstro } from "@/test/renderAstro";
import FakeCard from "./FakeCard.astro";

describe("FakeCard", () => {
  describe("Estructura y contenido", () => {
    it("muestra el título en un heading de nivel 2", async () => {
      const { getByRole } = await renderAstro(FakeCard, {
        title: "Título de prueba",
      });
      expect(
        getByRole("heading", { level: 2, name: "Título de prueba" }),
      ).toBeInTheDocument();
    });

    it("muestra la descripción cuando se pasa", async () => {
      const { getByText } = await renderAstro(FakeCard, {
        title: "Título",
        description: "Descripción de la card",
      });
      expect(getByText("Descripción de la card")).toBeInTheDocument();
    });

    it("no muestra descripción cuando no se pasa", async () => {
      const { queryByText } = await renderAstro(FakeCard, {
        title: "Solo título",
      });
      expect(queryByText(/descripción/i)).not.toBeInTheDocument();
    });

    it("muestra enlace 'Leer más' con la href correcta cuando se pasa href", async () => {
      const { getByRole } = await renderAstro(FakeCard, {
        title: "Título",
        href: "/detalle",
      });
      expect(getByRole("link", { name: "Leer más" })).toHaveAttribute(
        "href",
        "/detalle",
      );
    });

    it("no muestra enlace cuando no se pasa href", async () => {
      const { queryByRole } = await renderAstro(FakeCard, { title: "Título" });
      expect(queryByRole("link", { name: "Leer más" })).not.toBeInTheDocument();
    });

    it("muestra las etiquetas en una lista accesible cuando se pasan tags", async () => {
      const { getByRole } = await renderAstro(FakeCard, {
        title: "Título",
        tags: ["tag1", "tag2"],
      });
      const list = getByRole("list", { name: "Etiquetas" });
      expect(within(list).getByText("tag1")).toBeInTheDocument();
      expect(within(list).getByText("tag2")).toBeInTheDocument();
    });

    it("no muestra lista de etiquetas cuando no se pasan tags", async () => {
      const { queryByRole } = await renderAstro(FakeCard, { title: "Título" });
      expect(
        queryByRole("list", { name: "Etiquetas" }),
      ).not.toBeInTheDocument();
    });
  });

  describe("Accesibilidad", () => {
    it("usa article como contenedor semántico", async () => {
      const { getByRole } = await renderAstro(FakeCard, { title: "Título" });
      expect(getByRole("article")).toBeInTheDocument();
    });

    it("el título es el único heading de la card", async () => {
      const { getAllByRole } = await renderAstro(FakeCard, {
        title: "Único heading",
      });
      expect(getAllByRole("heading")).toHaveLength(1);
    });
  });
});
```

**Buenas prácticas del ejemplo:**

- `describe` separados para **estructura/contenido** y **accesibilidad**.
- Se cubren:
  - Props opcionales presentes/ausentes (`description`, `href`, `tags`).
  - Elementos accesibles (`heading`, `list` con `aria-label`).
  - Consistencia de estructura (`único heading`).

---

## Ejemplo 2: Componente con imagen accesible

```ts
// src/components/navarra/shared/HeroSection.test.ts
import { expect, test, describe } from "vitest";
import HeroSection from "./HeroSection.astro";
import { renderAstro } from "@/test/renderAstro";
import { onePhotography } from "@/test/shared";

describe("HeroSection", () => {
  const defaultProps = {
    title: "Título sin imagen",
    description: "Descripción sin imagen",
    photo: onePhotography().build(),
  };

  describe("rendering", () => {
    test("Should render header when photo is not provided", async () => {
      const { getByRole, getByText } = await renderAstro(HeroSection, {
        ...defaultProps,
        photo: undefined,
      });

      const title = getByRole("heading", { name: defaultProps.title });
      const description = getByText(defaultProps.description);
      expect(title).toBeVisible();
      expect(description).toBeVisible();
    });

    test("Renders image when photo is provided", async () => {
      const { container } = await renderAstro(HeroSection, {
        ...defaultProps,
        photo: onePhotography().build(),
      });
      const image = container.querySelector("img");
      expect(image).toBeVisible();
    });
  });

  describe("accessibility", () => {
    test("image should have alt text when photo is provided", async () => {
      const { getByRole } = await renderAstro(HeroSection, {
        ...defaultProps,
        photo: onePhotography().build(),
      });

      const image = getByRole("img");
      expect(image).toHaveAttribute("alt", defaultProps.photo.caption);
    });
  });
});
```

**Puntos clave:**

- Uso de **builders de test** (`onePhotography`) para generar props realistas.
- Verificación de:
  - Visibilidad de contenido.
  - **Texto alternativo correcto** en la imagen (`alt`).

---

## Checklist para testear un componente Astro

Para cada componente `.astro`:

- **Renderizado básico**
  - [ ] ¿Se renderiza con las **props mínimas** requeridas?
  - [ ] ¿Muestra correctamente los textos y elementos principales?

- **Props opcionales y estados**
  - [ ] ¿Hay tests con cada prop opcional presente/ausente?
  - [ ] ¿Se cubren listas vacías y no vacías?

- **Accesibilidad y semántica**
  - [ ] ¿Se usan roles y elementos nativos apropiados (`article`, `section`, `list`, `button`, `link`)?
  - [ ] ¿Las imágenes con significado tienen `alt` informativo?
  - [ ] ¿Las listas, tablas u otros agrupadores tienen nombres accesibles cuando aplica (`aria-label`, headings cercanos)?

- **Acoplamiento mínimo**
  - [ ] ¿Los asserts se basan en **texto visible y roles**, no en clases o estructura interna frágil?
  - [ ] ¿Evitas `querySelector` salvo para casos muy concretos que no tienen query accesible?

---

## Plantilla recomendada para un nuevo test de componente Astro

```ts
import { describe, it, expect } from "vitest";
import { renderAstro } from "@/test/renderAstro";
import MyComponent from "./MyComponent.astro";

describe("MyComponent", () => {
  const defaultProps = {
    // props mínimas y razonables
  };

  describe("rendering", () => {
    it("muestra el contenido principal con las props mínimas", async () => {
      const { getByRole, getByText } = await renderAstro(
        MyComponent,
        defaultProps,
      );

      expect(getByRole("heading", { name: /título/i })).toBeInTheDocument();
      expect(getByText(/descripción/i)).toBeInTheDocument();
    });

    it("maneja correctamente una prop opcional", async () => {
      const { queryByText } = await renderAstro(MyComponent, {
        ...defaultProps,
        optionalProp: undefined,
      });

      expect(queryByText(/texto opcional/i)).not.toBeInTheDocument();
    });
  });

  describe("accessibility", () => {
    it("usa elementos y roles semánticos correctos", async () => {
      const { getByRole } = await renderAstro(MyComponent, defaultProps);

      expect(getByRole("article")).toBeInTheDocument();
      // Añade aquí más asserts de roles/nombres accesibles.
    });
  });
});
```

Adapta la plantilla al componente concreto, manteniendo siempre:

- Descripciones legibles en los tests.
- Queries centradas en **lo que el usuario ve o el lector de pantalla expone**.
