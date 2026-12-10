# Reporte de cambios - resenas-frontend

**Fecha:** 2026-12-10 11:35 · **Alcance:** cambios sin commit en public/ · **Archivos:** 6 (+115 / -1 líneas)

## Resumen
Frontend de reseñas y calificaciones de cursos (Tarea 3). El catálogo muestra estrella y promedio en cada tarjeta. La ficha del curso tiene una sección "Reseñas" con lista, formulario de estrellas y comentario para quien terminó el curso, y moderación para quien gestiona el curso.

## Cambios
| Archivo | Tipo | Qué cambió |
|---|---|---|
| public/js/core/rating.js | Nuevo | `RATING_VALUES` y `ratingLabel(average, count)` (módulo puro) |
| public/js/views/reviews.js | Nuevo | `renderReviews`: resumen, lista, formulario crear/editar/borrar y moderación |
| public/js/core/icons.js | Modificado | Ícono `star` de trazo |
| public/js/views/catalog.js | Modificado | Tarjeta con estrella y `ratingLabel` |
| public/js/views/course.js | Modificado | Tarjeta `#reviews` y llamada a `renderReviews` |
| public/styles.css | Modificado | Estilos de reseñas con variables de `:root` |

## Para revisar
- `public/js/views/reviews.js`: depende de los endpoints del backend (`GET/PUT/DELETE .../reviews/me`, `DELETE /api/reviews/:id`), que no existen en este worktree. La interfaz no se probó en navegador.
- `public/js/views/reviews.js`: el formulario solo aparece si `enrolled && progress.finished && !canManage`; el servidor sigue siendo quien decide (403).
- Los textos de usuario (autor, comentario, fecha) pasan por `esc()`. Sin emojis, sin dependencias nuevas, sin pruebas modificadas.
- `npm test`: 31 fallos, todos de `tests/integration/reviews.test.js` (falta el backend).

## Cómo verificar
- `npm run test:unit` y `npm run test:arch` (en verde).
- Con el backend integrado: `npm start`, entrar a un curso terminado como estudiante y crear, editar y borrar la reseña; como instructor, moderar.
