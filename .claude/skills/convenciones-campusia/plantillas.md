# Plantillas de CampusIA

Esqueletos que siguen las convenciones de `SKILL.md`. Están tomados del dominio `responsibilities`, que es la referencia: cópialos y ajusta los nombres. `<Dom>` / `<dom>` es el nombre del dominio.

## schemas.js

```js
/** Validación de <qué valida este dominio>. */
import { ValidationError } from '../../core/errors.js';
import * as v from '../../core/validation.js';

export const ALLOWED_STATUSES = ['a', 'b'];

export function parseThingInput(body) {
  return {
    title: v.text(body.title, { field: 'Título', required: true, max: 200 }),
    score: v.integer(body.score, { min: 1, max: 5, fallback: 0 }),
    link: v.optionalUrl(body.link, 'Enlace'),
  };
}
```

Validadores disponibles en `src/core/validation.js`: `text`, `integer`, `id`, `isHttpUrl`, `optionalUrl`, `email`, `oneOf`, `hexColor`.

## repository.js

```js
/** Acceso a datos de <dominio>. */
import { transaction } from '../../database/connection.js';

export class <Dom>Repository {
  /** @param {import('node:sqlite').DatabaseSync} db */
  constructor(db) { this.db = db; }

  findById(id) {
    return this.db.prepare('SELECT * FROM things WHERE id = ?').get(id) || null;
  }

  create(courseId, userId, f) {
    return Number(this.db.prepare('INSERT INTO things (course_id, user_id, title) VALUES (?, ?, ?)')
      .run(courseId, userId, f.title).lastInsertRowid);
  }
}
```

## service.js

```js
/** Reglas de negocio de <dominio>. */
import { ConflictError, NotFoundError } from '../../core/errors.js';
import * as v from '../../core/validation.js';
import { parseThingInput } from './schemas.js';

export class <Dom>Service {
  /**
   * @param {import('./repository.js').<Dom>Repository} repository
   * @param {{courseService: import('../courses/service.js').CourseService}} deps
   */
  constructor(repository, { courseService }) {
    this.repo = repository;
    this.courses = courseService;
  }

  #find(id) {
    const row = this.repo.findById(v.id(id, 'Cosa'));
    if (!row) throw new NotFoundError('Cosa no encontrada');
    return row;
  }

  create(user, courseId, body) {
    const course = this.courses.getCourse(courseId);
    this.courses.assertCanAccess(user, course);
    const input = parseThingInput(body);
    // reglas de negocio → ConflictError / ForbiddenError según corresponda
    return { id: this.repo.create(course.id, user.id, input) };
  }
}
```

## router.js

```js
/** Rutas de <dominio>. */
import { requireRole, requireUser } from '../../core/guards.js';

export function register<Dom>Routes(router, { <dom>Service }) {
  router.get('/api/courses/:id/things', (ctx) => <dom>Service.list(requireUser(ctx.user), ctx.params.id));
  router.post('/api/courses/:id/things', (ctx) => {
    ctx.status = 201;
    return <dom>Service.create(requireUser(ctx.user), ctx.params.id, ctx.body);
  });
  router.get('/api/instructor/things', (ctx) => <dom>Service.listForInstructor(requireRole(ctx.user, 'instructor', 'admin')));
}
```

## Registro en src/app.js

```js
import { <Dom>Repository } from './domains/<dom>/repository.js';
import { register<Dom>Routes } from './domains/<dom>/router.js';
import { <Dom>Service } from './domains/<dom>/service.js';
// en services:
<dom>Service: new <Dom>Service(new <Dom>Repository(db), { courseService }),
// en rutas: register<Dom>Routes(router, services);
```

## Migración nueva

```sql
-- src/database/migrations/00N_descripcion.sql
CREATE TABLE things (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (course_id, user_id)
);
CREATE INDEX idx_things_course ON things(course_id);
CREATE INDEX idx_things_user ON things(user_id);
```

Revisa `001_esquema_inicial.sql` para copiar el estilo exacto de columnas y fechas antes de escribir la tuya.

## Test de integración

```js
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createCourse, createUser, enroll } from '../helpers/factories.js';
import { startTestApp } from '../helpers/test-app.js';

describe('<dominio>', () => {
  let app;
  let instructor;
  before(async () => {
    app = await startTestApp();
    instructor = await createUser(app, { role: 'instructor' });
  });
  after(() => app.close());

  it('el estudiante inscrito puede crear una cosa', async () => {
    const { courseId } = await createCourse(instructor, { lessons: 1 });
    const student = await createUser(app);
    await enroll(student, courseId);
    const res = await student.post(`/api/courses/${courseId}/things`, { title: 'Hola' });
    assert.equal(res.status, 201);
  });

  it('sin sesión responde 401', async () => { /* const anon = app.client(); */ });
  it('con rol incorrecto responde 403', async () => {});
  it('sobre un recurso ajeno responde 403', async () => {});
  it('si no existe responde 404', async () => {});
  it('con id inválido responde 400', async () => {});
  it('valida la entrada y responde 400', async () => {});
});
```

## Vista del frontend

```js
import { api } from '../core/api.js';
import { $app, toast } from '../core/dom.js';
import { esc } from '../core/html.js';
import { icon } from '../core/icons.js';

export async function thingsView(courseId) {
  try {
    const data = await api('GET', `/api/courses/${courseId}/things`);
    $app.innerHTML = `<h1>${icon('book', 20)} ${esc(data.title)}</h1>`;
  } catch (err) {
    toast(err.message, 'error');
  }
}
```

Comprueba los nombres exactos de exportación en `public/js/core/*.js` antes de importar.
