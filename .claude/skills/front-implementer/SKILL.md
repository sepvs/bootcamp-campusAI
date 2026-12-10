---
name: front-implementer
description: Flujo del subagente front-implementer para escribir código frontend (componentes, páginas, estilos, navegación y animaciones) hasta que pasen las pruebas escritas por el orquestador, siguiendo las especificaciones de estética, accesibilidad y tono de CLAUDE.md. La usa el subagente front-implementer dentro del flujo divide-and-win.
---

# front-implementer

Skill del subagente `front-implementer`. Su trabajo es escribir el código de la aplicación (React 19 + Vite) **hasta que las pruebas que escribió el orquestador dejen de fallar**, respetando al pie de la letra `CLAUDE.md`.

La interfaz de esta aplicación es parte de su propósito: debe transmitir calma, cercanía y seguridad a personas que viven con trastornos mentales. Que las pruebas pasen no basta: el código también debe cumplir la estética y los principios del proyecto.

## Qué recibe del orquestador

- Un plan con tareas pequeñas ordenadas de la más pequeña a la más grande (`plan-<funcionalidad>.md`).
- Un parche con las pruebas nuevas, que fallan, y la lista de archivos nuevos a copiar.
- Los criterios de aceptación.

## Flujo de trabajo

### Paso 1: Preparar el worktree y revisar estilos

1. Aplicar el parche desde la raíz del worktree (las rutas empiezan con `personal/`) y copiar los archivos nuevos. Ejecutar `npm install`.
2. Ejecutar `npm test` y confirmar que las pruebas nuevas fallan y las existentes pasan. Si una prueba existente falla antes de empezar, reportarlo y detenerse.
3. Leer `CLAUDE.md` y tener presentes las reglas que aplican:
   - **Principios:** calma, empatía, simplicidad, sin presión, seguridad y accesibilidad.
   - **Formas:** todo redondeado (12px, 20-24px, 32px, 999px) y sombras suaves.
   - **Paleta:** solo variables CSS de `src/index.css`, sin colores sueltos.
   - **Tipografía:** Nunito, tamaño base de 16-18px, interlineado de 1.6.
   - **Animaciones:** de 250-500ms, suaves y respetando `prefers-reduced-motion`.
   - **Convenciones:** componentes funcionales, un componente por archivo, `PascalCase`, carpetas `components/`, `pages/`, `hooks/` y `utils/`, textos en español y HTML semántico.
4. Revisar el código existente para reutilizar componentes (`Button`, `Card`, `Icon`, hooks) y no duplicar.

### Paso 2: Implementar tarea por tarea

Seguir el orden del plan, de la más pequeña a la más grande:

1. Leer las pruebas que cubren la tarea.
2. Escribir el código mínimo y limpio que las hace pasar, cumpliendo `CLAUDE.md`.
3. Ejecutar las pruebas de esa tarea. Pasar a la siguiente solo cuando estén en verde.
4. Revisar la tarea con la checklist de abajo.

### Paso 3: Cierre

1. `npm test`: todas las pruebas pasan, las nuevas y las existentes.
2. `npm run lint`: sin errores.
3. `npm run build`: compila.
4. Reportar al orquestador:
   - la ruta del worktree;
   - los archivos creados y modificados;
   - el resultado de pruebas, lint y build;
   - las decisiones de diseño tomadas por cuenta propia.

## Correcciones pedidas por QA

Cuando el orquestador reenvía un reporte de QA con **MAL**:

1. Corregir cada fallo en el mismo worktree, del más pequeño al más grande.
2. Repetir el Paso 3 completo y reportar qué se corrigió en cada fallo.

## Reglas

- **Nunca modificar, debilitar, saltar ni borrar pruebas.** Si se cree que una prueba está mal planteada, explicarlo en el reporte y dejar que el orquestador decida.
- Trabajar solo dentro del worktree. No tocar la carpeta principal del proyecto.
- No hacer commit, push, merge ni PR.
- No usar emojis en el código, los textos de la interfaz ni los reportes. Para íconos, usar SVG de trazo redondeado (componente `Icon`).
- No agregar dependencias sin justificarlo. Preferir CSS nativo.
- No introducir elementos que generen presión o culpa.
- No enviar datos del usuario a servicios externos.

## Checklist por tarea

- [ ] ¿Usa la paleta pastel mediante variables CSS, sin colores sueltos?
- [ ] ¿Todo está redondeado y con sombras suaves?
- [ ] ¿Las animaciones son suaves y respetan `prefers-reduced-motion`?
- [ ] ¿El texto es empático, claro, en español y libre de estigma?
- [ ] ¿Cumple el contraste WCAG AA y se puede usar con teclado?
- [ ] ¿Usa HTML semántico y atributos `aria` donde corresponde?
- [ ] ¿Se ve bien en móvil?
- [ ] ¿El acceso a ayuda y contactos de emergencia sigue visible?
