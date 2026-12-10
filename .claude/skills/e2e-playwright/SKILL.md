---
name: e2e-playwright
description: Convenciones para escribir y revisar pruebas de interfaz con Playwright en CampusIA (tests/ui/*.spec.js). Usar antes de crear, modificar o revisar un spec, o cuando se pida probar la aplicación de extremo a extremo en el navegador.
---

# e2e-playwright

## Ejecutar

- `npm run test:ui` corre todos los specs. `npx playwright test tests/ui/smoke.spec.js` corre uno.
- El servidor arranca solo en el puerto 3100 con `data/e2e.db`, que se borra y se siembra en cada corrida. No se usa `data/lms.db`.
- `npm test` y `npm start` no dependen de Playwright.

## Dónde y cómo

- Specs en `tests/ui/<flujo>.spec.js`. Nunca `.test.js`, porque el runner de Node lo tomaría como suyo.
- Utilidades en `tests/ui/helpers/fixtures.js`: `apiAs`, `newStudent`, `loginPage`, `apiPost`, `apiGet`, `unique`, `DEMO_USERS`. Ampliarlas antes que repetir código.
- Nombres de pruebas en español y según el comportamiento.

## Datos y sesión

- Cada prueba es independiente: no depende del orden ni de lo que hizo otra.
- Lo que se modifica se crea para la prueba (estudiante nuevo, curso propio con `unique()`). Los usuarios demo solo se usan para leer o para actuar como instructor o admin.
- Preparar por la API lo que no es objeto de la prueba. Por la interfaz va lo que la prueba verifica.
- El único spec que hace todo por la interfaz es el recorrido completo desde cero.
- La base es compartida durante la corrida: no afirmar cantidades totales de cursos, usuarios o entregas.

## Localizadores y esperas

- Solo `getByRole`, `getByLabel`, `getByText` y `getByPlaceholder`. Para acotar, `filter({ hasText })` sobre un rol.
- Prohibido selectores CSS, XPath y `page.waitForTimeout()`. Usar aserciones que reintentan (`await expect(locator).toBeVisible()`).
- Para respuestas de red, crear `page.waitForResponse(...)` antes de la acción que la provoca.
- Los diálogos de confirmación usan `window.confirm`: registrar `page.once('dialog', (d) => d.accept())` antes del clic.

## Accesibilidad

Si algo no se puede localizar de forma accesible, se corrige el HTML de la vista en `public/` (asociar `label` con `for` e `id`, dar `aria-label`, usar el elemento semántico). No se cambia el estilo ni el comportamiento, y los `id` deben ser únicos en la página.

## Cuando un spec falla

- Si el error es de la aplicación, no ajustar la prueba para que pase. Reportarlo.
- No usar `test.skip`, `test.only` ni reintentos para esconder inestabilidad.
