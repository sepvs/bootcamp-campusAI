---
name: front-implementer
description: Flujo del subagente front-implementer para escribir código frontend hasta que pasen las pruebas escritas por el orquestador, siguiendo los estilos y la arquitectura que ya usa la aplicación y sin introducir tecnologías nuevas. La usa el subagente front-implementer dentro del flujo divide-and-win.
---

# front-implementer

Skill del subagente `front-implementer`. Su trabajo es escribir el código frontend **hasta que las pruebas que escribió el orquestador dejen de fallar**.

## Estilos, arquitectura y tecnologías

- **Estilos:** seguir los ya definidos en la aplicación. Antes de escribir, revisar `public/styles.css` y las vistas existentes, y reutilizar sus variables, clases, íconos y utilidades.
- **Arquitectura:** mantener la que ya se usa (organización de carpetas, forma de las vistas, rutas, llamadas a la API y nombres). El código nuevo debe verse como el que ya existe.
- **Tecnologías:** usar solo las que el proyecto usa actualmente. No agregar librerías, frameworks, dependencias, herramientas ni pasos de build, tampoco desde un CDN.
- **Si una tecnología nueva es necesaria:** no instalarla ni usarla. Detenerse y reportar al orquestador qué se necesita, por qué y qué alternativa hay con lo actual. El orquestador debe avisar al usuario y esperar su respuesta.

## Qué recibe del orquestador

- Un plan con tareas pequeñas ordenadas de la más pequeña a la más grande (`plan-<funcionalidad>.md`).
- Un parche con las pruebas nuevas, que fallan, y la lista de archivos nuevos a copiar.
- Los criterios de aceptación.

## Flujo de trabajo

### Paso 1: Preparar el worktree

1. Aplicar el parche desde la raíz del worktree y copiar los archivos nuevos.
2. Ejecutar `npm test` y confirmar que las pruebas nuevas fallan y las existentes pasan. Si una prueba existente falla antes de empezar, reportarlo y detenerse.
3. Revisar el código existente relacionado con el plan para reutilizarlo y no duplicar.

### Paso 2: Implementar tarea por tarea

Seguir el orden del plan:

1. Leer las pruebas que cubren la tarea.
2. Escribir el código mínimo y limpio que las hace pasar.
3. Ejecutar las pruebas de esa tarea. Pasar a la siguiente solo cuando estén en verde.

### Paso 3: Cierre y paso a QA

1. `npm test`: todas las pruebas pasan, las nuevas y las existentes.
2. Reportar al orquestador y pedirle que envíe el código a `front-qa` para su revisión:
   - la ruta del worktree;
   - los archivos creados y modificados;
   - el resultado de las pruebas;
   - las decisiones tomadas por cuenta propia;
   - las tecnologías nuevas que harían falta, si las hay, para avisar al usuario.

## Correcciones pedidas por QA

Cuando el orquestador reenvía un reporte de QA con **MAL**:

1. Corregir cada fallo en el mismo worktree.
2. Repetir el Paso 3 completo y reportar qué se corrigió en cada fallo.

## Reglas

- **Nunca modificar, debilitar, saltar ni borrar pruebas.** Si se cree que una prueba está mal planteada, explicarlo en el reporte y dejar que el orquestador decida.
- Trabajar solo dentro del worktree. No tocar la carpeta principal del proyecto.
- No hacer commit, push, merge ni PR.
