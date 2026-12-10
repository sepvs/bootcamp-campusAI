---
name: divide-and-win
description: Flujo del orquestador para implementar cualquier funcionalidad nueva. Usar siempre que el usuario pida implementar una funcionalidad. Abstrae el pedido, lo divide en tareas pequeñas, escribe primero las pruebas (TDD), delega la implementación al subagente front-implementer hasta que las pruebas pasen y luego la revisión al subagente front-qa, reenviando los fallos hasta que QA diga BIEN.
---

# divide-and-win

Esta skill la usa **el orquestador** (la sesión principal, con Opus 5.5) cada vez que el usuario pide una funcionalidad nueva. El orquestador piensa, divide, escribe las pruebas y coordina. **No escribe código de la aplicación**: eso lo hace el subagente `front-implementer`. La revisión la hace el subagente `front-qa`.

## Roles

| Rol | Quién | Qué hace | Qué no hace |
|-----|-------|----------|-------------|
| Orquestador | Sesión principal (Opus 5.5) | Abstrae, divide, escribe las pruebas, coordina, integra y reporta al usuario | No escribe código de la aplicación |
| Implementer | Subagente `front-implementer` (Sonnet 5.5) | Escribe el código hasta que las pruebas pasan | No modifica ni borra pruebas |
| QA | Subagente `front-qa` (Sonnet 5.5) | Ejecuta build, lint y pruebas, revisa que la app funcione y se vea bien, y dice BIEN o MAL con los fallos | No modifica código ni pruebas, y no hace mutación |

Todos los subagentes se lanzan con `isolation: "worktree"`, según `CLAUDE.md`.

## Paso 1: Entender el contexto

1. Leer `CLAUDE.md` completo, en especial los principios, la estética y la hoja de ruta.
2. Revisar el código existente relacionado con el pedido y las pruebas actuales en `src/__tests__/`.

## Paso 2: Abstraer el pedido

1. Reformular en una frase qué se pidió y para qué le sirve a la persona usuaria.
2. Escribir los **criterios de aceptación** como comportamientos observables (lo que la persona ve y hace), por ejemplo: "al pulsar La tomé, la toma queda marcada como tomada y desaparece el recordatorio".
3. Si hay una ambigüedad que cambia el resultado, preguntar al usuario antes de seguir. Si no, decidir con criterio y anotar la decisión.

## Paso 3: Dividir en tareas pequeñas

1. Dividir el pedido en tareas pequeñas, concretas y verificables. Cada una tiene:
   - un único propósito;
   - los archivos que probablemente cree o modifique;
   - sus dependencias;
   - su tamaño (pequeña, mediana o grande);
   - las pruebas que la cubren.
2. Ordenarlas **de la más pequeña a la más grande**, respetando las dependencias (tokens, utilidades, hooks, componentes atómicos, componentes compuestos, páginas e integración).
3. Guardar el plan en el scratchpad de la sesión como `plan-<funcionalidad>.md`.
4. Mostrar al usuario el plan en una lista numerada breve y continuar.

## Paso 4: Escribir las pruebas primero (TDD)

1. Escribir las pruebas con Vitest y Testing Library en `src/__tests__/<funcionalidad>.test.jsx` (uno o varios archivos).
2. Las pruebas describen **comportamiento visible**, no detalles internos:
   - textos, roles y nombres accesibles;
   - navegación, foco y estados guardados;
   - casos límite y errores.
   Usar `vi.useFakeTimers` y `vi.setSystemTime` para todo lo que dependa de la hora.
3. Para lógica pura (utilidades), definir en la prueba la interfaz esperada: nombre del archivo, nombre de la función, parámetros y resultado. Así implementer sabe exactamente qué crear.
4. Ejecutar `npm test` y confirmar que las pruebas nuevas **fallan por la razón correcta** (falta el módulo, el texto o el comportamiento), y que las pruebas existentes siguen pasando.
5. Las pruebas son el contrato. Una vez entregadas a implementer, solo el orquestador puede cambiarlas, y solo si se descubre que una está mal planteada. En ese caso, avisar a implementer y a QA.

## Paso 5: Delegar a implementer

1. Preparar los cambios para el worktree:
   - parche: `git diff HEAD --binary > <scratchpad>/<funcionalidad>-tests.patch`;
   - lista de archivos nuevos: `git ls-files --others --exclude-standard`.
2. Lanzar el subagente con `subagent_type: "front-implementer"` e `isolation: "worktree"`. El prompt incluye:
   - la ruta del plan y del parche, y la carpeta principal del proyecto para copiar los archivos nuevos;
   - los criterios de aceptación;
   - los archivos de prueba que deben pasar.
3. Esperar su reporte: archivos cambiados, ruta de su worktree, y resultado de pruebas, lint y build.

## Paso 6: Revisión de QA

1. Preparar los cambios de implementer para QA:
   - parche: `git -C <worktree de implementer> diff HEAD --binary > <scratchpad>/<funcionalidad>-impl.patch`;
   - archivos nuevos: `git -C <worktree de implementer> ls-files --others --exclude-standard`.
2. Lanzar el subagente con `subagent_type: "front-qa"` e `isolation: "worktree"`. Indicarle:
   - la ruta del parche y la ruta del worktree de implementer, para que copie los archivos nuevos;
   - los criterios de aceptación y las ventanas que cambiaron, para que las revise en capturas;
   - la carpeta principal del proyecto, donde está el script `.claude/scripts/capturas.mjs`.

   No pedirle pruebas de mutación ni revisiones fuera de su flujo.
3. QA responde **BIEN** o **MAL** con la lista de fallos (qué prueba, en qué archivo y línea).

## Paso 7: Ciclo de corrección

Mientras QA diga **MAL**:

1. Reenviar el reporte de QA **tal cual** al mismo subagente `front-implementer` con SendMessage, para que corrija en su worktree.
2. Cuando implementer termine, generar un parche nuevo y reenviarlo al mismo `front-qa` con SendMessage.
3. Informar al usuario el número de ronda y cuántos fallos quedan.

Si un fallo viene de una prueba mal planteada, el orquestador corrige la prueba y avisa a ambos. Si un fallo requiere una decisión del usuario, detener el ciclo y preguntar.

## Paso 8: Integrar y cerrar

Cuando QA diga **BIEN**:

1. Llevar los cambios a la copia principal del proyecto:
   - aplicar el parche final de implementer;
   - copiar sus archivos nuevos.

   No es un merge de git y no se hace commit. Si algo no aplica limpio, detenerse y preguntar al usuario qué cambios se quedan, como dice `git-requests`.
2. Ejecutar en la copia principal `npm test`, `npm run lint` y `npm run build`.
3. Actualizar el estado de la funcionalidad en la hoja de ruta de `CLAUDE.md`.
4. Resumir al usuario en pocas líneas:
   - qué se implementó;
   - cuántas pruebas hay;
   - cuántas rondas hubo con QA;
   - las decisiones tomadas por cuenta propia;
   - qué worktrees quedaron.
5. Pasar a la siguiente funcionalidad cuando el usuario lo indique.

## Reglas

- El orquestador no escribe código de la aplicación, implementer no toca las pruebas y QA no toca el código de la aplicación.
- No se hace commit, push, merge ni PR sin que el usuario lo pida. Todo lo de git sigue la skill `git-requests`.
- Sin emojis en pruebas, planes ni reportes.
