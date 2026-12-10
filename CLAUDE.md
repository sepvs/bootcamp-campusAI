# CLAUDE.md: CampusIA

Plataforma de cursos en línea (LMS) en producción. Estudiantes toman rutas de aprendizaje (lecciones, quizzes, foro). Al terminar el contenido se desbloquean **responsabilidades post-ruta** que revisa un instructor; con todas aprobadas se emite un **certificado verificable**.

Lee este archivo completo antes de tocar código. Si una instrucción de aquí choca con lo que "parece más rápido", gana este archivo.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm start` | Corre **toda** la suite de tests y solo si pasa levanta el servidor en http://localhost:3000 |
| `npm test` | Suite completa (unit + integración + arquitectura + e2e). Tarda unos 3 s |
| `npm run test:unit` / `test:integration` / `test:arch` / `test:e2e` | Un subconjunto |
| `node --test tests/integration/learning.test.js` | Un archivo (agrega `--disable-warning=ExperimentalWarning`) |
| `npm run test:ui` | Pruebas de interfaz con Playwright (`tests/ui/`). No forman parte de `npm test` ni de `npm start` |
| `npm run db:reset` | Borra `data/lms.db`; al arrancar se recrea con datos demo |

Requisitos: Node.js ≥ 22.13. **La aplicación no tiene dependencias npm**: `node:sqlite`, `node:http`, `node:test`. La única `devDependency` es `@playwright/test`, para las pruebas de interfaz. No agregues dependencias sin que la tarea lo pida explícitamente.

Para correr las pruebas de interfaz, una sola vez: `npm install` y `npx playwright install chromium`. El servidor de prueba arranca solo en el puerto 3100 con `data/e2e.db`, que se recrea en cada corrida.

Usuarios demo (contraseñas en `src/database/seed/index.js`): `estudiante@campusia.local`, `instructor@campusia.local`, `admin@campusia.local`.

## Mapa del repositorio

```
src/
  server.js              Arranque: config → DB → migraciones → seed → HTTP
  app.js                 Composition root: ÚNICO lugar donde se crean y conectan repos, servicios y rutas
  config.js              ÚNICO lugar que lee process.env
  core/                  Infraestructura sin lógica de negocio
    errors.js            Errores de dominio → códigos HTTP (statusFor)
    validation.js        Validadores puros (text, integer, id, email, optionalUrl…)
    guards.js            requireUser / requireRole (para routers)
    http.js              Parseo de petición, cookies, JSON, archivos estáticos
    router.js            Router (falla al arrancar si hay rutas duplicadas)
    logger.js            Logger (nunca uses console.* en src/)
  database/
    connection.js        openDatabase, transaction
    migrator.js          Migraciones con checksum
    migrations/NNN_*.sql Esquema versionado
    seed/                Datos demo (content.js es contenido puro)
  domains/<dominio>/     Un dominio = una carpeta
    router.js            HTTP: rutas, guardas de sesión, status. Sin lógica
    service.js           Reglas de negocio y permisos sobre recursos
    repository.js        SQL. Sin reglas
    schemas.js           Validación/normalización de entrada (opcional)
    helpers.js           Funciones puras (opcional)
public/                  Frontend SPA sin build (ES modules)
  js/main.js             Rutas del frontend (hash router) y arranque
  js/core/               api.js, dom.js, html.js (esc), icons.js, markdown.js, format.js, session.js, progression.js, rating.js, csv.js
  js/views/              Una vista por archivo
tests/
  unit/                  Funciones puras y servicios con repos falsos
  integration/<dominio>.test.js   API real + DB en memoria (uno por dominio con router)
  architecture/          Hacen cumplir las reglas de este archivo
  e2e/                   Flujo completo de negocio vía HTTP
  helpers/               test-app.js (app aislada), test-client.js, factories.js
  ui/*.spec.js           Pruebas de interfaz en navegador (Playwright)
playwright.config.js     Configuración de las pruebas de interfaz
docs/                    ARQUITECTURA.md y enunciados de tareas
```

Dominios: `auth`, `courses` (catálogo + CRUD + política de acceso), `progress` (interno, sin router), `learning` (inscripción, lecciones, quizzes), `content` (editor), `responsibilities`, `certificates`, `discussions`, `reviews` (reseñas y calificaciones), `admin`.

## Arquitectura: reglas duras

Estas reglas las verifica `tests/architecture/architecture.test.js`. Si las rompes, `npm test` falla y `npm start` **no arranca**. Nunca debilites ese test para que pase.

1. **Flujo:** `router → service → repository`. El router no tiene lógica; el servicio no tiene SQL; el repositorio no tiene reglas.
2. **Importaciones permitidas:**
   - `router.js`: solo `core/guards|http|validation|errors`.
   - `service.js`: solo `core/errors|validation`, `./schemas.js`, `./helpers.js` y `node:*`.
   - `repository.js`: solo `database/connection.js`.
   - Ningún dominio importa a otro. Las dependencias entre dominios se **inyectan por constructor en `src/app.js`**.
3. Un dominio solo puede contener `router.js`, `service.js`, `repository.js`, `schemas.js` y `helpers.js`; los dos primeros con `service.js` y `repository.js` obligatorios. Si necesitas otro servicio, crea otro dominio.
4. Todo dominio con `router.js` está registrado en `app.js` **y** tiene `tests/integration/<dominio>.test.js`.
5. SQL (`.prepare(`, `db.exec(`) solo en `repository.js` y `src/database/`.
6. `process.env` solo en `config.js`; `console.*` solo en `core/logger.js`.
7. Ningún archivo de `src/` supera 300 líneas.
8. Los servicios no conocen HTTP: nada de `ctx`, `req`, `res`, cookies ni status. Lanzan errores de `core/errors.js`.
9. No se commitean tests con `.only` ni `.skip`.
10. El frontend (`public/`) no contiene emojis; los íconos salen de `js/core/icons.js`.

### Errores → HTTP
Los servicios lanzan `ValidationError` (400), `UnauthorizedError` (401), `ForbiddenError` (403), `NotFoundError` (404) o `ConflictError` (409). `core/http.js` los traduce. Cualquier otro error es 500 y se registra en el log; el cliente solo ve "Error interno del servidor".

### Autenticación vs. autorización
- **Autenticación** (¿hay sesión?, ¿qué rol tiene?): en el router, con `requireUser` / `requireRole`.
- **Autorización sobre un recurso** (¿es dueño de este curso?): en el servicio, con `courseService.assertCanManage` / `assertCanAccess` / `getVisibleCourse`. No dupliques esta lógica.

## Base de datos y migraciones

- SQLite vía `node:sqlite`. Los tests usan `:memory:`, así que nunca tocan `data/`.
- **Una migración aplicada NO se edita ni se borra.** El migrador guarda un checksum y, si el archivo cambia, la app se niega a arrancar. Para cambiar el esquema crea `src/database/migrations/00N_descripcion.sql` (siguiente número, snake_case).
- Al agregar una tabla: `CREATE TABLE` + índices para las FK + `ON DELETE CASCADE` cuando el dato depende de su padre.
- Usa transacciones (`transaction(db, fn)`) cuando una operación escribe en varias tablas.
- Si la tarea necesita datos demo nuevos, agrégalos en `seed/` y verifica con `npm run db:reset && npm start`.

## Flujo de trabajo: TDD obligatorio

Para **cada** cambio de comportamiento (bug, feature o cambio de regla):

1. **Rojo:** escribe primero el test que describe el comportamiento esperado. Ejecútalo y **confirma que falla por la razón correcta**.
2. **Verde:** implementa lo mínimo para que pase.
3. **Refactor:** limpia sin cambiar comportamiento; la suite completa sigue en verde.
4. Corre `npm test` completo antes de dar el trabajo por terminado.

Dónde va cada test:
- Regla de negocio pura o validación: `tests/unit/` (ver `progress-and-certificates.test.js`, que usa repos falsos).
- Endpoint o regla con permisos: `tests/integration/<dominio>.test.js`. Usa `startTestApp()`, `app.loginAs('student')` y las factories (`createUser`, `createCourse`, `enroll`, `completeContent`, `question`).
- Comportamiento de la interfaz: `tests/ui/<flujo>.spec.js`, siguiendo la skill `e2e-playwright`. Si cambias `public/`, corre también `npm run test:ui`.
- Bug corregido: un test de regresión **nombrado según el comportamiento**, no según el ticket (`'el estudiante no recibe…'`, no `'bug 123'`).

Matriz mínima para cada endpoint nuevo: camino feliz, sin sesión (401), rol incorrecto (403), recurso ajeno (403), inexistente (404), id inválido (400) y validaciones de entrada (400).

Si un cambio de **regla de producto** contradice un test existente, el test documenta la regla vieja: **actualízalo** para expresar la nueva regla y explica el cambio en el PR. Nunca lo borres sin reemplazo.

## Cómo agregar un endpoint

1. Test de integración que falle (`tests/integration/<dominio>.test.js`).
2. `schemas.js`: valida y normaliza la entrada con `core/validation.js`.
3. `repository.js`: la consulta SQL, con parámetros `?` y **nunca** interpolando valores del usuario.
4. `service.js`: reglas de negocio y permisos; lanza errores de dominio.
5. `router.js`: `router.get|post|put|delete('/api/...', (ctx) => ...)`. Usa `requireUser`/`requireRole`, pon `ctx.status = 201` al crear y devuelve el JSON.
6. Si es un dominio nuevo: instáncialo y registra sus rutas en `src/app.js`.
7. Frontend: llama con `api('POST', '/api/...', body)` desde la vista.
8. `npm test` en verde.

## Frontend

- SPA sin build. `public/js/main.js` define `ROUTES` (regex sobre el hash → vista). Cada vista es una función `async` que pinta en `$app`.
- **Seguridad:** todo dato del servidor o del usuario que va a `innerHTML` pasa por `esc()` (`js/core/html.js`). El markdown pasa por `md()`, que escapa primero. Las URLs que se muestran como enlaces deben ser http(s).
- Estado de sesión: `session.user` y `session.pendingReviews` en `js/core/session.js`. Muta sus propiedades, nunca reasignes `session`.
- Llamadas a la API: `api(method, url, body)` lanza `Error` con el mensaje del servidor. Captúralo y muéstralo con `toast(err.message, 'error')`.
- Estilos en `public/styles.css` con las variables CSS de `:root`. No metas colores sueltos.
- **Íconos:** usa `icon('nombre', tamaño)` de `js/core/icons.js`, que da SVG de trazo con `currentColor`. Si falta uno, agrégalo ahí. **No uses emojis en la interfaz**: el test de arquitectura lo verifica.

## Reglas de negocio (invariantes)

- Roles: `student`, `instructor` y `admin`. El admin puede todo lo del instructor sobre cualquier curso.
- Un curso no publicado solo lo ven su instructor y los admins (para otros devuelve 404, no 403).
- Para ver lecciones, foro o responsabilidades hay que estar inscrito o gestionar el curso.
- **Progresión secuencial:** los módulos se desbloquean en orden. El módulo 1 siempre está abierto; el módulo N se abre cuando el estudiante completó todas las lecciones de los módulos anteriores (se evalúa con el estado actual del curso). Dentro de un módulo abierto, cualquier orden. Una lección bloqueada responde 403 "Completa el módulo anterior para desbloquear esta lección" en `GET /api/lessons/:id`, `/complete` y `/quiz`. Los gestores no tienen restricción. La regla vive en `learning` (`helpers.js#withModuleLocks`); el frontend solo usa `modules[].locked` de `GET /api/courses/:id`.
- Un quiz se aprueba con puntaje **≥ `quizPassScore` (70 %)**. Aprobarlo completa la lección. Las lecturas y videos se completan con `POST /complete`.
- Las respuestas correctas de un quiz (`correct_index`, `explanation`) solo se envían a quien gestiona el curso, o al estudiante **después** de que responde (en el resultado del intento).
- El contenido está "terminado" cuando el estudiante completó el 100 % de las lecciones. En ese momento se fija `enrollments.completed_at` y se desbloquean las responsabilidades.
- Las entregas tienen tres estados: `pending` → `approved` | `changes_requested`. Pedir cambios exige retroalimentación. Una entrega aprobada no se puede reenviar; una con cambios pedidos sí, y vuelve a `pending`.
- El certificado se emite automáticamente (y una sola vez) cuando el contenido está terminado y **todas** las responsabilidades están aprobadas. Un curso sin responsabilidades certifica solo con el contenido.
- No se puede cancelar la inscripción de un curso ya certificado.
- Reseñas: una por estudiante y curso (rating entero 1..5, comentario ≤ 1000). Solo reseña quien está inscrito y terminó el 100 % del contenido; quien gestiona el curso no puede reseñarlo. El instructor del curso o un admin pueden moderar (borrar) reseñas. El promedio se redondea a 1 decimal (`null` sin reseñas) y nunca se expone el correo del autor.

## Seguridad

- Contraseñas con scrypt y sal; sesión en cookie `HttpOnly; SameSite=Lax`.
- Las peticiones que modifican datos exigen `Content-Type: application/json` (mitiga CSRF). No lo quites.
- SQL siempre parametrizado. Nunca concatenes entrada del usuario en SQL ni en HTML.
- No expongas `password_hash` ni datos de otros usuarios en las respuestas.

## Qué NO hacer

- Editar o borrar migraciones existentes.
- Desactivar, saltar o "relajar" tests (incluidos los de arquitectura) para ponerlos en verde.
- Meter lógica en routers o SQL en servicios.
- Importar un dominio desde otro.
- Agregar dependencias npm o un paso de build sin que la tarea lo pida.
- Usar `console.log` en `src/`.
- Dar una tarea por terminada sin haber corrido `npm test` completo.

## Solución de problemas

- **"La migración … fue modificada después de aplicarse":** revierte el cambio en ese `.sql` y crea una migración nueva. En tu máquina, si no hay nada que conservar, `npm run db:reset`.
- **`npm start` no levanta:** algún test falla. Corre `npm test` y lee el primer `✖`.
- **"Ruta duplicada" al arrancar:** registraste dos veces el mismo método y patrón.
- **El puerto 3000 está ocupado:** usa `PORT=3001 npm start`.
- **`npm run test:ui` dice que falta Playwright o el navegador:** corre `npm install` y `npx playwright install chromium`.
- **`npm run test:ui` dice que el puerto 3100 está en uso:** cierra el proceso que lo ocupa. No se reutiliza un servidor ya levantado.
