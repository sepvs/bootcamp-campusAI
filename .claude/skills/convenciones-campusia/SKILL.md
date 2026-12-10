---
name: convenciones-campusia
description: Convenciones y parámetros de trabajo del repo CampusIA (LMS en Node sin dependencias). Consúltala ANTES de escribir, modificar o revisar cualquier código en src/, tests/, public/ o src/database/migrations/ — al agregar un endpoint, dominio, tabla, vista o test, al corregir un bug, al cambiar una regla de negocio o al revisar un PR. Define capas, importaciones permitidas, nombres, errores, TDD, migraciones, frontend y la definición de "terminado".
---

# Convenciones de CampusIA

Este documento es el contrato de trabajo para cualquier agente que toque este repo. Resume y vuelve accionable lo que dice `CLAUDE.md` (que sigue siendo la fuente de verdad) y lo que hace cumplir `tests/architecture/architecture.test.js`. Si algo de aquí choca con `CLAUDE.md`, gana `CLAUDE.md`.

Plantillas de código listas para copiar: [plantillas.md](plantillas.md).

## 1. Parámetros de trabajo del agente

**Puedes hacer sin preguntar**
- Leer cualquier archivo; correr `npm test`, `npm run test:*` y `node --test <archivo> --disable-warning=ExperimentalWarning`.
- Crear tests, migraciones **nuevas**, archivos permitidos en un dominio y vistas.
- Refactorizar sin cambiar comportamiento mientras la suite siga en verde.

**Nunca hagas**
- Editar o borrar una migración existente (`src/database/migrations/NNN_*.sql`) ni tocar `data/`.
- Desactivar, saltar (`.skip`, `.only`, `{ skip: true }`) o relajar tests, incluidos los de arquitectura.
- Agregar dependencias npm o un paso de build.
- Importar un dominio desde otro, meter SQL fuera de `repository.js`, leer `process.env` fuera de `src/config.js` o usar `console.*` en `src/`.
- Quitar la exigencia de `Content-Type: application/json` en peticiones que modifican datos.
- Commitear o hacer push si no te lo pidieron.

**Detente y pregunta** cuando:
- La tarea parezca exigir romper una regla de las de arriba.
- Un test existente contradiga lo pedido y no esté claro si la regla de producto cambió.
- Haga falta un dominio nuevo, una tabla nueva o un cambio en un invariante de negocio (sección 8) que la tarea no menciona explícitamente.

## 2. Capas y responsabilidades

Flujo único: `router.js → service.js → repository.js`. Cada dominio vive en `src/domains/<dominio>/` y solo puede contener estos archivos:

| Archivo | Hace | Puede importar | Nunca |
|---|---|---|---|
| `router.js` | Registra rutas, autentica (`requireUser`/`requireRole`), pone `ctx.status = 201` al crear | `../../core/{guards,http,validation,errors}.js` | Lógica de negocio, SQL, comprobar dueños |
| `service.js` | Reglas de negocio y autorización sobre recursos; lanza errores de dominio | `node:*`, `../../core/{errors,validation}.js`, `./schemas.js`, `./helpers.js` | SQL, `ctx`, `req`, `res`, `setCookie`, `statusCode`, `HttpError` |
| `repository.js` | SQL parametrizado con `?` | `../../database/connection.js` | Reglas, validaciones, permisos |
| `schemas.js` (opc.) | Valida y normaliza entrada con `core/validation.js` | `../../core/{errors,validation}.js` | Acceso a datos |
| `helpers.js` (opc.) | Funciones puras | `node:*`, `../../core/{errors,validation}.js` | Efectos secundarios |

- `service.js` y `repository.js` son obligatorios en todo dominio. ¿Necesitas otro servicio? Crea otro dominio.
- Las dependencias entre dominios se **inyectan por constructor en `src/app.js`**, el único archivo que los conecta. Documenta las dependencias con JSDoc `import('../x/service.js').XService` (los tipos en JSDoc no son `import`, así que no rompen la regla).
- Todo dominio con `router.js` se registra en `src/app.js` **y** tiene `tests/integration/<dominio>.test.js`.
- Ningún archivo de `src/` (salvo `seed/`) supera **300 líneas**. Si te acercas, divide por responsabilidad.

## 3. Nombres y estilo

- Código en inglés (`ResponsibilityService`, `listForStudent`); textos para el usuario, comentarios y nombres de tests en **español**.
- Clases: `<Dominio>Service`, `<Dominio>Repository`. Router: `export function register<Dominio>Routes(router, { <dominio>Service })`.
- Schemas: `parse<Cosa>Input(body)` devuelve un objeto normalizado. Constantes de valores permitidos en MAYÚSCULAS (`REVIEW_STATUSES`).
- Métodos privados del servicio con `#` (`#find`, `#managed`) para "buscar o 404" y "buscar y exigir gestión".
- Cada archivo empieza con un comentario `/** ... */` de una línea que diga qué contiene.
- ES modules, rutas relativas con extensión `.js`, `node:` como prefijo de módulos nativos.
- Rutas HTTP: `/api/<recurso>/:id`, vistas del instructor bajo `/api/instructor/...`, del usuario actual bajo `/api/my/...`. Acciones que no son CRUD como `POST /api/<recurso>/:id/<verbo>` (`/submit`, `/review`, `/move`, `/complete`).
- Migraciones: `src/database/migrations/00N_descripcion_en_snake_case.sql` con el siguiente número libre.

## 4. Errores, autenticación y autorización

| Error (`src/core/errors.js`) | HTTP | Cuándo |
|---|---|---|
| `ValidationError` | 400 | Entrada inválida, id no numérico (`v.id()` ya lo lanza) |
| `UnauthorizedError` | 401 | Sin sesión (lo lanza `requireUser`) |
| `ForbiddenError` | 403 | Rol incorrecto o recurso ajeno |
| `NotFoundError` | 404 | No existe, **o** curso no publicado visto por quien no lo gestiona |
| `ConflictError` | 409 | Choca con el estado actual (duplicado, ya aprobado, ya certificado) |

Cualquier otro error es 500 y el cliente solo ve "Error interno del servidor". Mensajes de error en español y pensados para el usuario final.

- **Autenticación** (¿hay sesión?, ¿qué rol?) → en el router con `requireUser(ctx.user)` / `requireRole(ctx.user, 'instructor', 'admin')`.
- **Autorización sobre un recurso** → en el servicio, reutilizando `courseService.assertCanManage(actor, course)`, `assertCanAccess(user, course)` o `getVisibleCourse`. No dupliques esa lógica.
- El admin puede todo lo que puede un instructor, sobre cualquier curso.

## 5. Tests y TDD (obligatorio)

Para **cada** cambio de comportamiento: **rojo** (test que falla por la razón correcta, ejecutado y visto fallar) → **verde** (lo mínimo) → **refactor** → `npm test` completo.

| Qué pruebas | Dónde |
|---|---|
| Validación o regla pura | `tests/unit/` (servicios con repos falsos, como `progress-and-certificates.test.js`) |
| Endpoint o regla con permisos | `tests/integration/<dominio>.test.js` |
| Flujo de negocio completo | `tests/e2e/flujo-completo.test.js` |
| Reglas del repo | `tests/architecture/` (no se relaja nunca) |

Convenciones de tests de integración:
- `node:test` (`describe`, `it`, `before`, `after`) y `node:assert/strict`.
- Una app por archivo: `app = await startTestApp()` en `before`, `app.close()` en `after`.
- Datos con factories de `tests/helpers/factories.js`: `createUser(app, { role })`, `createCourse(instructor, { lessons, quizzes, responsibilities, published })`, `enroll`, `completeContent`, `question`, `SUBMISSION`. Usuarios demo: `app.loginAs('student' | 'instructor' | 'admin')`.
- Los tests son independientes: cada uno crea sus propios datos; no dependas del orden.
- Nombra el test por el **comportamiento** en español (`'el estudiante no recibe las respuestas correctas antes de responder'`), nunca por el ticket.

**Matriz mínima por endpoint nuevo:** camino feliz · sin sesión (401) · rol incorrecto (403) · recurso ajeno (403) · inexistente (404) · id inválido (400) · validaciones de entrada (400). Si el recurso cuelga de un curso no publicado, agrega el 404 para quien no lo gestiona.

Si un cambio de **regla de producto** contradice un test existente, actualiza ese test para expresar la regla nueva (no lo borres sin reemplazo) y explícalo en el PR.

## 6. Base de datos

- SQLite con `node:sqlite`; los tests usan `:memory:`.
- Cambiar el esquema = **migración nueva**. El migrador guarda checksum: editar una aplicada impide arrancar.
- Tabla nueva: `CREATE TABLE` + `FOREIGN KEY ... ON DELETE CASCADE` cuando el dato depende de su padre + `CREATE INDEX` para cada FK + `UNIQUE` para las reglas "uno por (x, y)".
- Escrituras en varias tablas: `transaction(db, fn)` de `database/connection.js`, dentro del repositorio.
- SQL siempre con `?`; nunca interpoles valores del usuario. Los repos devuelven `null` (no `undefined`) cuando no encuentran (`.get(id) || null`) y `Number(lastInsertRowid)` al insertar.
- Datos demo nuevos en `src/database/seed/`; verifica con `npm run db:reset && npm start`.

## 7. Frontend (`public/`)

- SPA sin build. Rutas en `ROUTES` de `public/js/main.js`; una vista por archivo en `public/js/views/`, función `async` que pinta en `$app`.
- Todo dato del servidor o del usuario que va a `innerHTML` pasa por `esc()` (`js/core/html.js`); el markdown, por `md()`. Los enlaces solo si son http(s).
- API: `api(method, url, body)`; captura el error y muéstralo con `toast(err.message, 'error')`.
- Sesión: muta `session.user` / `session.pendingReviews`; nunca reasignes `session`.
- Estilos en `public/styles.css` con las variables de `:root`; nada de colores sueltos.
- Íconos con `icon('nombre', tamaño)` de `js/core/icons.js` (agrega el que falte ahí). **Cero emojis** en `public/`.

## 8. Invariantes de negocio (no los cambies sin que la tarea lo pida)

- Curso no publicado: solo lo ven su instructor y los admins; para los demás, 404.
- Lecciones, foro y responsabilidades: hay que estar inscrito o gestionar el curso.
- Quiz aprobado con puntaje ≥ `quizPassScore` (70 %, en `config.js`); aprobarlo completa la lección. Lecturas y videos se completan con `POST /complete`.
- `correct_index` y `explanation` solo para quien gestiona el curso, o para el estudiante en el resultado de su intento.
- Contenido terminado = 100 % de lecciones → se fija `enrollments.completed_at` y se desbloquean las responsabilidades.
- Entregas: `pending` → `approved` | `changes_requested`. Pedir cambios exige retroalimentación. Aprobada no se reenvía; con cambios pedidos sí y vuelve a `pending`.
- Certificado automático y único cuando el contenido está terminado y todas las responsabilidades aprobadas (sin responsabilidades basta el contenido).
- No se cancela la inscripción de un curso certificado.
- Nunca expongas `password_hash` ni datos de otros usuarios.

## 9. Definición de terminado

Antes de reportar una tarea como terminada, verifica cada punto:

- [ ] Hay un test que primero falló por la razón correcta y ahora pasa.
- [ ] Endpoints nuevos cubren la matriz mínima de la sección 5.
- [ ] Ninguna migración existente cambió; los cambios de esquema están en una migración nueva.
- [ ] Sin SQL fuera de repositorios, sin imports entre dominios, sin `console.*`, sin `process.env` fuera de `config.js`.
- [ ] Ningún archivo de `src/` supera 300 líneas.
- [ ] Frontend: `esc()` en todo lo dinámico, íconos con `icon()`, sin emojis, sin colores sueltos.
- [ ] Si cambió una regla de producto, los tests viejos se actualizaron (no se borraron) y el cambio está explicado.
- [ ] `npm test` completo en verde, y el resultado real se informa (si algo falla, se dice con la salida).
