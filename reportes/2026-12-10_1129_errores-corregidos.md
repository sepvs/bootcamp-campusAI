# Reporte de cambios — errores encontrados y corregidos

**Fecha:** 2026-12-10 11:29 · **Alcance:** `main...fix/sesion-y-errores-detectados` (PR #2) · **Archivos:** 15 (+188 / −15 líneas)

## Resumen
Se revisó la aplicación y se corrigieron 11 errores de sesión, seguridad, reglas de negocio y maquetación móvil, cada uno con prueba de regresión. La suite quedó en 185 de 185 y las pantallas se recorrieron en Chrome a 375 px. Al escribir este reporte el PR #2 se acababa de crear y los cambios no estaban en `main`.

## Errores corregidos
| # | Error | Causa | Corrección (archivo) |
|---|---|---|---|
| 1 | La sesión se perdía al recargar | `api` sin importar | `public/js/main.js` |
| 2 | La barra superior se cortaba en móvil | No pasaba a varias líneas | `public/styles.css` |
| 3 | `GET //` sin sesión tumbaba el servidor | URL inválida sin capturar, ahora responde 400 | `src/core/http.js` |
| 4 | El estudiante recibía las respuestas del quiz | Se enviaban a cualquiera con acceso | `src/domains/learning/service.js` |
| 5 | No se podían crear ni editar cursos | `formData` sin importar | `public/js/views/teach.js` |
| 6 | El panel de administración no cargaba | Leía `stats.session.pendingReviews` | `public/js/views/admin.js` |
| 7 | Un quiz con 70 % salía reprobado | Usaba `>` en lugar de `>=` | `src/domains/learning/service.js` |
| 8 | Reinscribirse con todo hecho no certificaba | No se revisaba el avance al inscribir | `src/domains/learning/service.js` |
| 9 | Eliminar una lección o módulo no certificaba a quien quedaba al 100 % | No se recalculaban las inscripciones | `src/domains/content/{service,repository}.js`, `src/app.js` |
| 10 | El editor de contenido se salía en móvil | Filas sin ajuste de línea | `public/styles.css` |
| 11 | Los enlaces largos de las entregas ensanchaban la página | Enlace sin partir | `public/styles.css` |

**Pruebas:** nuevas `tests/unit/frontend.test.js`, `tests/unit/styles.test.js` y `tests/helpers/fake-browser.js`; ampliadas `tests/integration/{learning,content}.test.js` y `tests/e2e/flujo-completo.test.js`. No se borró ni desactivó ninguna.

## ⚠️ Para revisar
Sobre los cambios hechos:
- `src/domains/content/service.js`: ahora recibe `certificateService`; eliminar contenido puede emitir certificados.
- `tests/unit/styles.test.js`: solo comprueba que existan las reglas CSS, no el resultado visual.
- En móvil la barra superior ocupa tres líneas.
- Quien ya reprobó un quiz con 70 % debe reintentarlo.

Encontrado y **no** corregido (requiere decisión):
- Un inscrito sigue abriendo lecciones de un curso despublicado.
- Un instructor sin rol de instructor sigue pudiendo editar sus cursos.
- Cambiar la contraseña no cierra otras sesiones y no hay límite de intentos de inicio de sesión.
- Una entrega aprobada se puede volver a marcar como "requiere cambios".

Menores pendientes:
- Inscribirse, completar una lección y borrar un mensaje del foro no avisan si fallan.
- Una URL mal codificada en la API responde 500 en vez de 400.
- En móvil no hay buscador.

## Cómo verificar
- `git switch fix/sesion-y-errores-detectados` y luego `npm test`.
- `npm start`, iniciar sesión, recargar, crear un curso como instructor y abrir el panel como admin.
