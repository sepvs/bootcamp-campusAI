# Reporte de cambios — backend de reseñas y calificaciones

**Fecha:** 2026-12-10 11:35 · **Alcance:** cambios sin commit en src/ · **Archivos:** 7 (+138 / −1 líneas aprox.)

## Resumen
Se agregó el dominio `reviews` (tabla, repositorio, esquema, servicio y rutas) para que los estudiantes que terminaron un curso lo califiquen (1 a 5) y comenten. Los cursos del catálogo ahora devuelven `rating_average` y `rating_count`.

## Cambios
| Archivo | Tipo | Qué cambió |
|---|---|---|
| src/database/migrations/002_resenas.sql | Nuevo | Tabla `reviews` con FK en cascada, CHECK 1..5, UNIQUE(course_id, user_id) e índices |
| src/domains/reviews/repository.js | Nuevo | SQL parametrizado: buscar, estadísticas, listado, crear, actualizar, borrar |
| src/domains/reviews/schemas.js | Nuevo | Valida rating entero 1..5 y comentario de hasta 1000 caracteres |
| src/domains/reviews/service.js | Nuevo | Reglas: curso visible, gestor no puede reseñar, exige contenido al 100 %, upsert, moderación |
| src/domains/reviews/router.js | Nuevo | GET listado, PUT/DELETE `/me`, DELETE `/api/reviews/:id` |
| src/app.js | Modificado | Registra `ReviewService` (inyecta courseService y progressService) y sus rutas |
| src/domains/courses/repository.js | Modificado | `LIST_SQL` suma `rating_average` y `rating_count` |

## ⚠️ Para revisar
- src/domains/reviews/service.js: en PUT la elegibilidad (403) se comprueba antes de validar el cuerpo (400).
- src/domains/reviews/service.js: `removeMine` usa `getCourse`, no `getVisibleCourse`; en un curso no publicado sin reseña propia responde 404 igualmente.
- Orden "recientes primero" por `created_at DESC, id DESC`; `created_at` tiene resolución de segundos, el desempate depende del id.
- tests/unit/rating.test.js sigue fallando a propósito (falta `public/js/core/rating.js`, tarea de frontend).

## Cómo verificar
- `npm test` (213 pruebas: 212 pasan; falla solo rating.test.js).
- `node --test tests/integration/reviews.test.js --disable-warning=ExperimentalWarning`
