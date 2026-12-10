import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { completeContent, createCourse, createUser, enroll } from '../helpers/factories.js';
import { startTestApp } from '../helpers/test-app.js';

describe('reviews (reseñas y calificaciones)', () => {
  let app;
  let instructor;
  before(async () => {
    app = await startTestApp();
    instructor = await createUser(app, { role: 'instructor' });
  });
  after(() => app.close());

  /** Estudiante inscrito que terminó el 100 % del contenido de un curso. */
  async function finishedStudent(courseId, opts) {
    const student = await createUser(app, opts);
    await enroll(student, courseId);
    await completeContent(student, courseId);
    return student;
  }

  async function courseWithFinishedStudent() {
    const { courseId } = await createCourse(instructor, { lessons: 1 });
    const student = await finishedStudent(courseId);
    return { courseId, student };
  }

  // ---- PUT /api/courses/:id/reviews/me ------------------------------------
  describe('PUT /api/courses/:id/reviews/me', () => {
    it('el estudiante que terminó el curso crea su reseña (201) y aparece en el listado', async () => {
      const { courseId, student } = await courseWithFinishedStudent();
      const res = await student.put(`/api/courses/${courseId}/reviews/me`, { rating: 4, comment: 'Muy claro' });
      assert.equal(res.status, 201);
      assert.ok(Number.isInteger(res.body.id));

      const list = await student.get(`/api/courses/${courseId}/reviews`);
      assert.equal(list.status, 200);
      assert.equal(list.body.count, 1);
      assert.equal(list.body.average, 4);
      const [item] = list.body.items;
      assert.equal(item.rating, 4);
      assert.equal(item.comment, 'Muy claro');
      assert.equal(item.mine, true);
    });

    it('el comentario es opcional y por defecto queda vacío', async () => {
      const { courseId, student } = await courseWithFinishedStudent();
      assert.equal((await student.put(`/api/courses/${courseId}/reviews/me`, { rating: 5 })).status, 201);
      const [item] = (await student.get(`/api/courses/${courseId}/reviews`)).body.items;
      assert.equal(item.comment, '');
    });

    it('repetir PUT actualiza la reseña existente (200) sin crear duplicados', async () => {
      const { courseId, student } = await courseWithFinishedStudent();
      const first = await student.put(`/api/courses/${courseId}/reviews/me`, { rating: 2, comment: 'Regular' });
      assert.equal(first.status, 201);
      const second = await student.put(`/api/courses/${courseId}/reviews/me`, { rating: 5, comment: 'Mejoró mucho' });
      assert.equal(second.status, 200);
      assert.equal(second.body.id, first.body.id);

      const list = (await student.get(`/api/courses/${courseId}/reviews`)).body;
      assert.equal(list.count, 1);
      assert.equal(list.items.length, 1);
      assert.equal(list.items[0].rating, 5);
      assert.equal(list.items[0].comment, 'Mejoró mucho');
      assert.equal(list.average, 5);
    });

    it('sin sesión responde 401', async () => {
      const { courseId } = await createCourse(instructor);
      assert.equal((await app.client().put(`/api/courses/${courseId}/reviews/me`, { rating: 4 })).status, 401);
    });

    it('el estudiante inscrito que no terminó el contenido recibe 403 con "Completa el curso para calificarlo"', async () => {
      const { courseId, lessonIds } = await createCourse(instructor, { lessons: 2 });
      const student = await createUser(app);
      await enroll(student, courseId);
      await student.post(`/api/lessons/${lessonIds[0]}/complete`);
      const res = await student.put(`/api/courses/${courseId}/reviews/me`, { rating: 4 });
      assert.equal(res.status, 403);
      assert.equal(res.body.error, 'Completa el curso para calificarlo');
    });

    it('el estudiante no inscrito recibe 403', async () => {
      const { courseId } = await createCourse(instructor);
      const student = await createUser(app);
      const res = await student.put(`/api/courses/${courseId}/reviews/me`, { rating: 4 });
      assert.equal(res.status, 403);
      assert.equal(res.body.error, 'Completa el curso para calificarlo');
    });

    it('el instructor no puede reseñar su propio curso (403)', async () => {
      const { courseId } = await createCourse(instructor);
      await enroll(instructor, courseId);
      await completeContent(instructor, courseId);
      assert.equal((await instructor.put(`/api/courses/${courseId}/reviews/me`, { rating: 5 })).status, 403);
    });

    it('curso inexistente responde 404 e id inválido 400', async () => {
      const student = await createUser(app);
      assert.equal((await student.put('/api/courses/999999/reviews/me', { rating: 4 })).status, 404);
      assert.equal((await student.put('/api/courses/abc/reviews/me', { rating: 4 })).status, 400);
    });

    it('curso no publicado responde 404 a quien no lo gestiona', async () => {
      const { courseId } = await createCourse(instructor, { published: false });
      const student = await createUser(app);
      assert.equal((await student.put(`/api/courses/${courseId}/reviews/me`, { rating: 4 })).status, 404);
    });

    for (const rating of [0, 6, 3.5, 'cinco', null, undefined]) {
      it(`rechaza rating ${JSON.stringify(rating)} con 400`, async () => {
        const { courseId, student } = await courseWithFinishedStudent();
        const res = await student.put(`/api/courses/${courseId}/reviews/me`, { rating, comment: 'x' });
        assert.equal(res.status, 400);
        const list = (await student.get(`/api/courses/${courseId}/reviews`)).body;
        assert.equal(list.count, 0);
      });
    }

    it('acepta un comentario de 1000 caracteres y rechaza uno de 1001 con 400', async () => {
      const { courseId, student } = await courseWithFinishedStudent();
      assert.equal((await student.put(`/api/courses/${courseId}/reviews/me`, { rating: 3, comment: 'a'.repeat(1001) })).status, 400);
      assert.equal((await student.put(`/api/courses/${courseId}/reviews/me`, { rating: 3, comment: 'a'.repeat(1000) })).status, 201);
    });
  });

  // ---- GET /api/courses/:id/reviews ---------------------------------------
  describe('GET /api/courses/:id/reviews', () => {
    it('un visitante sin sesión ve promedio, cantidad y reseñas de un curso publicado', async () => {
      const { courseId, student } = await courseWithFinishedStudent();
      await student.put(`/api/courses/${courseId}/reviews/me`, { rating: 5, comment: 'Excelente' });
      const res = await app.client().get(`/api/courses/${courseId}/reviews`);
      assert.equal(res.status, 200);
      assert.equal(res.body.count, 1);
      assert.equal(res.body.average, 5);
      assert.equal(res.body.items[0].mine, false);
    });

    it('sin reseñas el promedio es null y la cantidad 0', async () => {
      const { courseId } = await createCourse(instructor);
      const res = await app.client().get(`/api/courses/${courseId}/reviews`);
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { average: null, count: 0, items: [] });
    });

    it('el promedio se redondea a 1 decimal', async () => {
      const { courseId } = await createCourse(instructor);
      for (const rating of [5, 4, 4]) {
        const student = await finishedStudent(courseId);
        await student.put(`/api/courses/${courseId}/reviews/me`, { rating });
      }
      const res = await app.client().get(`/api/courses/${courseId}/reviews`);
      assert.equal(res.body.count, 3);
      assert.equal(res.body.average, 4.3);

      const extra = await finishedStudent(courseId);
      await extra.put(`/api/courses/${courseId}/reviews/me`, { rating: 5 });
      // (5 + 4 + 4 + 5) / 4 = 4.5
      assert.equal((await app.client().get(`/api/courses/${courseId}/reviews`)).body.average, 4.5);
    });

    it('lista las reseñas más recientes primero con el nombre del autor y sin su correo', async () => {
      const { courseId } = await createCourse(instructor);
      const first = await finishedStudent(courseId, { name: 'Primera Autora' });
      await first.put(`/api/courses/${courseId}/reviews/me`, { rating: 3, comment: 'Primera' });
      const second = await finishedStudent(courseId, { name: 'Segundo Autor' });
      await second.put(`/api/courses/${courseId}/reviews/me`, { rating: 4, comment: 'Segunda' });

      const res = await second.get(`/api/courses/${courseId}/reviews`);
      assert.deepEqual(res.body.items.map((i) => i.comment), ['Segunda', 'Primera']);
      const item = res.body.items[0];
      for (const key of ['id', 'rating', 'comment', 'author', 'created_at', 'updated_at', 'mine']) {
        assert.ok(key in item, `falta ${key}`);
      }
      assert.equal(item.author, 'Segundo Autor');
      assert.equal(item.mine, true);
      assert.equal(res.body.items[1].mine, false);

      const raw = JSON.stringify(res.body);
      assert.ok(!raw.includes('@'), 'no debe exponer correos');
      assert.ok(!raw.includes('password'), 'no debe exponer contraseñas');
      assert.ok(!('email' in item));
      assert.ok(!('user_id' in item));
    });

    it('curso inexistente 404, no publicado 404 para visitantes, id inválido 400', async () => {
      const { courseId } = await createCourse(instructor, { published: false });
      assert.equal((await app.client().get('/api/courses/999999/reviews')).status, 404);
      assert.equal((await app.client().get(`/api/courses/${courseId}/reviews`)).status, 404);
      assert.equal((await app.client().get('/api/courses/abc/reviews')).status, 400);
    });
  });

  // ---- DELETE /api/courses/:id/reviews/me ---------------------------------
  describe('DELETE /api/courses/:id/reviews/me', () => {
    it('el autor borra su reseña', async () => {
      const { courseId, student } = await courseWithFinishedStudent();
      await student.put(`/api/courses/${courseId}/reviews/me`, { rating: 4 });
      assert.equal((await student.delete(`/api/courses/${courseId}/reviews/me`)).status, 200);
      const list = (await student.get(`/api/courses/${courseId}/reviews`)).body;
      assert.equal(list.count, 0);
      assert.equal(list.average, null);
    });

    it('sin reseña propia responde 404', async () => {
      const { courseId, student } = await courseWithFinishedStudent();
      assert.equal((await student.delete(`/api/courses/${courseId}/reviews/me`)).status, 404);
    });

    it('no borra la reseña de otro estudiante', async () => {
      const { courseId, student } = await courseWithFinishedStudent();
      await student.put(`/api/courses/${courseId}/reviews/me`, { rating: 4 });
      const other = await finishedStudent(courseId);
      assert.equal((await other.delete(`/api/courses/${courseId}/reviews/me`)).status, 404);
      assert.equal((await student.get(`/api/courses/${courseId}/reviews`)).body.count, 1);
    });

    it('sin sesión 401, curso inexistente 404, id inválido 400', async () => {
      const { courseId } = await createCourse(instructor);
      const student = await createUser(app);
      assert.equal((await app.client().delete(`/api/courses/${courseId}/reviews/me`)).status, 401);
      assert.equal((await student.delete('/api/courses/999999/reviews/me')).status, 404);
      assert.equal((await student.delete('/api/courses/abc/reviews/me')).status, 400);
    });
  });

  // ---- DELETE /api/reviews/:id (moderación) -------------------------------
  describe('DELETE /api/reviews/:id', () => {
    async function reviewInCourse() {
      const { courseId, student } = await courseWithFinishedStudent();
      const { id } = (await student.put(`/api/courses/${courseId}/reviews/me`, { rating: 1, comment: 'Spam' })).body;
      return { courseId, student, reviewId: id };
    }

    it('el instructor del curso modera (borra) una reseña', async () => {
      const { courseId, reviewId } = await reviewInCourse();
      assert.equal((await instructor.delete(`/api/reviews/${reviewId}`)).status, 200);
      assert.equal((await app.client().get(`/api/courses/${courseId}/reviews`)).body.count, 0);
    });

    it('un admin modera cualquier reseña', async () => {
      const { courseId, reviewId } = await reviewInCourse();
      const admin = await app.loginAs('admin');
      assert.equal((await admin.delete(`/api/reviews/${reviewId}`)).status, 200);
      assert.equal((await app.client().get(`/api/courses/${courseId}/reviews`)).body.count, 0);
    });

    it('un instructor ajeno al curso recibe 403', async () => {
      const { courseId, reviewId } = await reviewInCourse();
      const other = await createUser(app, { role: 'instructor' });
      assert.equal((await other.delete(`/api/reviews/${reviewId}`)).status, 403);
      assert.equal((await app.client().get(`/api/courses/${courseId}/reviews`)).body.count, 1);
    });

    it('un estudiante (aunque sea el autor) recibe 403', async () => {
      const { reviewId, student } = await reviewInCourse();
      assert.equal((await student.delete(`/api/reviews/${reviewId}`)).status, 403);
    });

    it('sin sesión 401, inexistente 404, id inválido 400', async () => {
      const { reviewId } = await reviewInCourse();
      assert.equal((await app.client().delete(`/api/reviews/${reviewId}`)).status, 401);
      assert.equal((await instructor.delete('/api/reviews/999999')).status, 404);
      assert.equal((await instructor.delete('/api/reviews/abc')).status, 400);
    });
  });

  // ---- catálogo -----------------------------------------------------------
  describe('estadísticas en el catálogo', () => {
    it('GET /api/courses y GET /api/courses/:id incluyen rating_average y rating_count', async () => {
      const { courseId } = await createCourse(instructor);
      for (const rating of [5, 5, 4]) {
        const student = await finishedStudent(courseId);
        await student.put(`/api/courses/${courseId}/reviews/me`, { rating });
      }
      const catalog = (await app.client().get('/api/courses')).body;
      const card = catalog.find((c) => c.id === courseId);
      assert.equal(card.rating_count, 3);
      assert.equal(card.rating_average, 4.7);

      const detail = (await app.client().get(`/api/courses/${courseId}`)).body;
      assert.equal(detail.course.rating_count, 3);
      assert.equal(detail.course.rating_average, 4.7);
    });

    it('un curso sin reseñas tiene rating_average null y rating_count 0', async () => {
      const { courseId } = await createCourse(instructor);
      const card = (await app.client().get('/api/courses')).body.find((c) => c.id === courseId);
      assert.equal(card.rating_count, 0);
      assert.equal(card.rating_average, null);
    });

    it('borrar el curso borra sus reseñas', async () => {
      const { courseId, student } = await courseWithFinishedStudent();
      await student.put(`/api/courses/${courseId}/reviews/me`, { rating: 4 });
      assert.equal((await instructor.delete(`/api/courses/${courseId}`)).status, 200);
      const row = app.db.prepare('SELECT COUNT(*) AS n FROM reviews WHERE course_id = ?').get(courseId);
      assert.equal(row.n, 0);
    });
  });
});
