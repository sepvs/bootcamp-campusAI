---
name: mutate-tests
description: Pruebas de mutación para validar que las pruebas del proyecto detectan errores de verdad. Usar solo cuando el usuario la pida explícitamente. No forma parte del flujo divide-and-win ni de la revisión de front-qa. Introduce cambios temporales en el código, confirma que las pruebas fallan correctamente y refuerza las que no lo hacen.
---

# mutate-tests

Una prueba que pasa no demuestra nada si también pasaría con el código roto. Esta skill verifica que cada prueba **falla cuando el comportamiento que protege se rompe**. Para eso se introducen mutaciones (cambios pequeños y deliberados en el código de la aplicación), se ejecutan las pruebas y se comprueba que alguna falla.

El frontend no tiene herramientas para probar el DOM, así que en `public/js/` solo se mutan los módulos que alguna prueba importa. Las vistas sin cobertura se mencionan en el reporte y no se agregan librerías para cubrirlas.

## Cuándo se usa

- **Solo cuando el usuario la pida.** Consume mucho tiempo y muchos tokens, por eso no es parte del flujo normal.

## Flujo

### 1. Revisar las pruebas

Leer cada prueba nueva o modificada y anotar:

- qué comportamiento protege (por ejemplo, "un quiz se aprueba con 70 % o más");
- si tiene aserciones concretas sobre el resultado observable (código HTTP, cuerpo de la respuesta, texto generado, estado guardado);
- debilidades comunes:
  - aserciones demasiado generales (solo `assert.ok` o el código 200 cuando importa el valor exacto);
  - pruebas que dependen de detalles internos (consultas SQL, estado interno) en vez de lo que recibe quien usa la API o el módulo;
  - pruebas sin aserción o con aserciones que siempre se cumplen;
  - dependencia de la hora real, del orden de ejecución o de esperas fijas (posibles pruebas intermitentes).

### 2. Línea base

- Ejecutar todas las pruebas (`npm test`). Todas deben pasar antes de mutar.
- Si alguna falla sin mutaciones, detenerse y reportarlo. No se muta sobre una base rota.

### 3. Diseñar las mutaciones

Por cada comportamiento protegido, al menos una mutación en el **código de la aplicación** (`src/` y `public/js/`, nunca en las pruebas ni en las migraciones). Tipos útiles:

| Tipo | Ejemplo |
|------|---------|
| Límite de condición | `score >= passScore` pasa a `score > passScore` |
| Condición invertida | `if (!user)` pasa a `if (user)` |
| Constante o texto | `quizPassScore: 70` pasa a `60`, o cambiar el estado `pending` |
| Llamada eliminada | quitar la emisión del certificado o `assertCanManage(...)` |
| Rama intercambiada | devolver el valor del `else` en el `if` |
| Dato alterado | quitar `.trim()`, o enviar `correct_index` a un estudiante |
| Permiso o error | cambiar `requireRole` por `requireUser`, o `NotFoundError` por `ForbiddenError` |
| Consulta | quitar una condición del `WHERE` en un `repository.js` |
| Escape | quitar el escape de HTML en `public/js/core/markdown.js` |

Una mutación que rompe la sintaxis o la importación **no cuenta**: la prueba debe fallar por una aserción sobre el comportamiento, no por un error de sintaxis.

### 4. Aplicar las mutaciones una por una

Para cada mutación:

1. Guardar una copia del archivo original en el scratchpad o en una carpeta temporal fuera del proyecto.
2. Aplicar **una sola** mutación.
3. Ejecutar las pruebas (`npm test`). Si solo fallan las de arquitectura, la mutación no cuenta como eliminada.
4. Registrar el resultado:
   - **Eliminada:** al menos una prueba falló por una aserción relacionada con el comportamiento mutado.
   - **Sobrevivió:** todas las pruebas pasaron.
   - **Equivalente:** el cambio no altera ningún comportamiento observable. Justificar por qué.
5. Restaurar el archivo desde la copia y confirmar que quedó idéntico (`cmp` o `git diff` contra la copia).

Nunca acumular mutaciones ni dejar una aplicada al pasar a la siguiente.

### 5. Reforzar las pruebas débiles

Por cada mutación que sobrevivió:

1. Escribir una prueba nueva o reforzar la existente para que detecte ese cambio.
2. Volver a aplicar la misma mutación y confirmar que ahora se elimina.
3. Restaurar el código y confirmar que todas las pruebas pasan.

Solo se modifican archivos de prueba. El código de la aplicación nunca queda cambiado: las mutaciones son siempre temporales.

### 6. Verificación final

- `git status` y `git diff` del código de la aplicación deben ser idénticos a como estaban después de aplicar el parche (solo pueden diferir los archivos de prueba).
- Todas las pruebas pasan.

## Reporte

En el reporte, una sola línea:

```
Mutación: X de Y eliminadas (las que sobrevivieron, con archivo:línea y cambio aplicado)
```

Las mutaciones que sobreviven y revelan un comportamiento que el código no cumple se reportan como fallos para implementer, con archivo y línea. La mutación solo se considera aprobada si todas las mutaciones no equivalentes quedan eliminadas.

## Reglas

- Las mutaciones solo se hacen en una copia aislada (worktree). Nunca en la carpeta principal del proyecto.
- Nunca se hace commit de una mutación.
- No se debilitan pruebas ni se borran para que una mutación "pase".
- Sin emojis en pruebas ni reportes.
