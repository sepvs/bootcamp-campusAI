import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createCourse, createUser, enroll, question } from '../helpers/factories.js';
import { startTestApp } from '../helpers/test-app.js';

describe('learning', () => {
  let app;
  let instructor;
  before(async () => {
    app = await startTestApp();
    instructor = await createUser(app, { role: 'instructor' });
  });
  after(() => app.close());

  /** Agrega al curso un módulo nuevo (al final) con `n` lecturas y devuelve sus ids. */
  async function addModule(courseId, n = 1, { quiz } = {}) {
    const mod = await instructor.post(`/api/courses/${courseId}/modules`, { title: 'Módulo extra' });
    assert.equal(mod.status, 201);
    const ids = [];
    for (let i = 0; i < n; i++) {
      ids.push((await instructor.post(`/api/modules/${mod.body.id}/lessons`, { title: `Lectura extra ${i + 1}`, type: 'reading', content: 'Contenido' })).body.id);
    }
    if (quiz) ids.push((await instructor.post(`/api/modules/${mod.body.id}/lessons`, { title: 'Quiz extra', type: 'quiz', questions: quiz })).body.id);
    return ids;
  }

  it('para ver una lección hay que estar inscrito', async () => {
    const { courseId, lessonIds } = await createCourse(instructor);
    const student = await createUser(app);
    assert.equal((await student.get(`/api/lessons/${lessonIds[0]}`)).status, 403);
    await enroll(student, courseId);
    assert.equal((await student.get(`/api/lessons/${lessonIds[0]}`)).status, 200);
  });

  it('sin sesión no se puede inscribir', async () => {
    const { courseId } = await createCourse(instructor);
    assert.equal((await app.client().post(`/api/courses/${courseId}/enroll`)).status, 401);
  });

  it('inscribirse dos veces es idempotente', async () => {
    const { courseId } = await createCourse(instructor);
    const student = await createUser(app);
    await enroll(student, courseId);
    await enroll(student, courseId);
    assert.equal((await student.get('/api/my/courses')).body.length, 1);
  });

  // Regla vieja: navegación libre por todo el curso. Regla nueva (progresión secuencial):
  // la libertad de orden solo aplica DENTRO de un módulo abierto; el módulo siguiente
  // queda bloqueado hasta terminar el anterior.
  it('dentro de un módulo abierto el estudiante abre las lecciones en cualquier orden, pero no las del módulo siguiente', async () => {
    const { courseId, lessonIds } = await createCourse(instructor, { lessons: 3 });
    const [nextLesson] = await addModule(courseId, 1);
    const student = await createUser(app);
    await enroll(student, courseId);
    const last = await student.get(`/api/lessons/${lessonIds[2]}`);
    assert.equal(last.status, 200);
    assert.equal((await student.post(`/api/lessons/${lessonIds[2]}/complete`)).status, 200);
    assert.equal((await student.get(`/api/lessons/${nextLesson}`)).status, 403);
  });

  it('completar lecciones actualiza el progreso y al 100% marca el curso como completado', async () => {
    const { courseId, lessonIds } = await createCourse(instructor, { lessons: 2 });
    const student = await createUser(app);
    await enroll(student, courseId);
    const first = await student.post(`/api/lessons/${lessonIds[0]}/complete`);
    assert.deepEqual(first.body.progress, { total: 2, done: 1, percent: 50, finished: false });
    const second = await student.post(`/api/lessons/${lessonIds[1]}/complete`);
    assert.equal(second.body.progress.finished, true);
    const my = (await student.get('/api/my/courses')).body[0];
    assert.equal(my.progress.percent, 100);
  });

  it('un quiz no se completa con /complete', async () => {
    const { courseId, quizIds } = await createCourse(instructor, { lessons: 0, quizzes: [{ questions: [question(1)] }] });
    const student = await createUser(app);
    await enroll(student, courseId);
    assert.equal((await student.post(`/api/lessons/${quizIds[0]}/complete`)).status, 400);
  });

  it('un quiz con todas las respuestas correctas se aprueba y cuenta como lección completada', async () => {
    const { courseId, quizIds } = await createCourse(instructor, { lessons: 0, quizzes: [{ questions: [question(1), question(2)] }] });
    const student = await createUser(app);
    await enroll(student, courseId);
    const res = await student.post(`/api/lessons/${quizIds[0]}/quiz`, { answers: [1, 2] });
    assert.equal(res.status, 200);
    assert.equal(res.body.score, 100);
    assert.equal(res.body.passed, true);
    assert.equal(res.body.progress.finished, true);
  });

  it('un quiz reprobado no completa la lección y devuelve la retroalimentación', async () => {
    const { courseId, quizIds } = await createCourse(instructor, { lessons: 0, quizzes: [{ questions: [question(0), question(0), question(0)] }] });
    const student = await createUser(app);
    await enroll(student, courseId);
    const res = await student.post(`/api/lessons/${quizIds[0]}/quiz`, { answers: [0, 1, 1] });
    assert.equal(res.body.score, 33);
    assert.equal(res.body.passed, false);
    assert.deepEqual(res.body.results.map((r) => r.correct), [true, false, false]);
    assert.ok(res.body.results.every((r) => r.correct_index === 0));
    const lesson = await student.get(`/api/lessons/${quizIds[0]}`);
    assert.equal(lesson.body.completed, false);
    assert.equal(lesson.body.attempts, 1);
    assert.equal(lesson.body.bestScore, 33);
  });

  it('exige responder todas las preguntas del quiz', async () => {
    const { courseId, quizIds } = await createCourse(instructor, { lessons: 0, quizzes: [{ questions: [question(0), question(0)] }] });
    const student = await createUser(app);
    await enroll(student, courseId);
    assert.equal((await student.post(`/api/lessons/${quizIds[0]}/quiz`, { answers: [0] })).status, 400);
    assert.equal((await student.post(`/api/lessons/${quizIds[0]}/quiz`, { answers: [0, null] })).status, 400);
  });

  it('el instructor ve el progreso de sus estudiantes; otros instructores no', async () => {
    const { courseId, lessonIds } = await createCourse(instructor, { lessons: 2 });
    const student = await createUser(app);
    await enroll(student, courseId);
    await student.post(`/api/lessons/${lessonIds[0]}/complete`);
    const list = await instructor.get(`/api/instructor/courses/${courseId}/students`);
    assert.equal(list.body.length, 1);
    assert.equal(list.body[0].progress.percent, 50);
    const other = await createUser(app, { role: 'instructor' });
    assert.equal((await other.get(`/api/instructor/courses/${courseId}/students`)).status, 403);
  });

  it('cancelar la inscripción quita el curso de "mi aprendizaje"', async () => {
    const { courseId } = await createCourse(instructor);
    const student = await createUser(app);
    await enroll(student, courseId);
    assert.equal((await student.delete(`/api/courses/${courseId}/enroll`)).status, 200);
    assert.equal((await student.get('/api/my/courses')).body.length, 0);
  });

  it('un quiz con exactamente el 70% se aprueba', async () => {
    const questions = Array.from({ length: 10 }, () => question(0));
    const { courseId, quizIds } = await createCourse(instructor, { lessons: 0, quizzes: [{ questions }] });
    const student = await createUser(app);
    await enroll(student, courseId);
    const res = await student.post(`/api/lessons/${quizIds[0]}/quiz`, { answers: [0, 0, 0, 0, 0, 0, 0, 1, 1, 1] });
    assert.equal(res.body.score, 70);
    assert.equal(res.body.passed, true);
  });

  it('el estudiante no recibe las respuestas correctas antes de responder; quien gestiona el curso sí', async () => {
    const { courseId, quizIds } = await createCourse(instructor, { lessons: 0, quizzes: [{ questions: [question(1)] }] });
    const student = await createUser(app);
    await enroll(student, courseId);
    const [seen] = (await student.get(`/api/lessons/${quizIds[0]}`)).body.questions;
    assert.equal(seen.options.length, 3);
    assert.ok(!('correct_index' in seen));
    assert.ok(!('explanation' in seen));
    const [managed] = (await instructor.get(`/api/lessons/${quizIds[0]}`)).body.questions;
    assert.equal(managed.correct_index, 1);
  });

  it('al volver a inscribirse con todo el contenido hecho se recupera el certificado', async () => {
    const { courseId, lessonIds } = await createCourse(instructor, { lessons: 2 });
    const student = await createUser(app);
    await enroll(student, courseId);
    await student.post(`/api/lessons/${lessonIds[0]}/complete`);
    await student.delete(`/api/courses/${courseId}/enroll`);
    // La lección pendiente desaparece mientras el estudiante no está inscrito.
    await instructor.delete(`/api/lessons/${lessonIds[1]}`);
    await enroll(student, courseId);
    assert.ok((await student.get(`/api/courses/${courseId}`)).body.certificate?.code);
  });

  // ---- progresión secuencial por módulos ----------------------------------
  describe('progresión secuencial por módulos', () => {
    const LOCKED_MSG = 'Completa el módulo anterior para desbloquear esta lección';

    /** Curso con módulo 1 (lecturas) y módulo 2 (lecturas); estudiante inscrito sin avance. */
    async function twoModuleCourse({ firstLessons = 2, secondLessons = 1 } = {}) {
      const { courseId, lessonIds } = await createCourse(instructor, { lessons: firstLessons });
      const second = await addModule(courseId, secondLessons);
      const student = await createUser(app);
      await enroll(student, courseId);
      return { courseId, first: lessonIds, second, student };
    }

    const lockedFlags = async (client, courseId) => (await client.get(`/api/courses/${courseId}`)).body.modules.map((m) => m.locked);

    it('el módulo 1 siempre está abierto y el módulo 2 empieza bloqueado', async () => {
      const { courseId, first, student } = await twoModuleCourse();
      assert.equal((await student.get(`/api/lessons/${first[1]}`)).status, 200);
      assert.deepEqual(await lockedFlags(student, courseId), [false, true]);
    });

    it('el módulo 2 se desbloquea al completar todas las lecciones del módulo 1', async () => {
      const { courseId, first, second, student } = await twoModuleCourse();
      await student.post(`/api/lessons/${first[0]}/complete`);
      assert.equal((await student.get(`/api/lessons/${second[0]}`)).status, 403, 'con el módulo 1 a medias sigue bloqueado');
      assert.deepEqual(await lockedFlags(student, courseId), [false, true]);

      await student.post(`/api/lessons/${first[1]}/complete`);
      assert.deepEqual(await lockedFlags(student, courseId), [false, false]);
      assert.equal((await student.get(`/api/lessons/${second[0]}`)).status, 200);
      assert.equal((await student.post(`/api/lessons/${second[0]}/complete`)).status, 200);
    });

    it('un quiz reprobado en el módulo 1 mantiene bloqueado el módulo 2; aprobarlo lo desbloquea', async () => {
      const { courseId, lessonIds, quizIds } = await createCourse(instructor, { lessons: 1, quizzes: [{ questions: [question(0)] }] });
      const [next] = await addModule(courseId, 1);
      const student = await createUser(app);
      await enroll(student, courseId);
      await student.post(`/api/lessons/${lessonIds[0]}/complete`);
      await student.post(`/api/lessons/${quizIds[0]}/quiz`, { answers: [1] });
      assert.equal((await student.get(`/api/lessons/${next}`)).status, 403);
      await student.post(`/api/lessons/${quizIds[0]}/quiz`, { answers: [0] });
      assert.equal((await student.get(`/api/lessons/${next}`)).status, 200);
    });

    it('una lección bloqueada responde 403 con el mensaje en GET, /complete y /quiz, y no registra avance', async () => {
      const { courseId } = await createCourse(instructor, { lessons: 1 });
      const [reading, quiz] = await addModule(courseId, 1, { quiz: [question(2)] });
      const student = await createUser(app);
      await enroll(student, courseId);

      const get = await student.get(`/api/lessons/${reading}`);
      assert.equal(get.status, 403);
      assert.equal(get.body.error, LOCKED_MSG);

      const complete = await student.post(`/api/lessons/${reading}/complete`);
      assert.equal(complete.status, 403);
      assert.equal(complete.body.error, LOCKED_MSG);

      const submit = await student.post(`/api/lessons/${quiz}/quiz`, { answers: [2] });
      assert.equal(submit.status, 403);
      assert.equal(submit.body.error, LOCKED_MSG);

      const overview = (await student.get(`/api/courses/${courseId}`)).body;
      assert.equal(overview.progress.done, 0);
      assert.ok(overview.modules[1].lessons.every((l) => !l.completed));
    });

    it('el instructor del curso y los admins no tienen restricción y ven locked false', async () => {
      const { courseId, second } = await twoModuleCourse();
      const admin = await app.loginAs('admin');
      for (const manager of [instructor, admin]) {
        assert.equal((await manager.get(`/api/lessons/${second[0]}`)).status, 200);
        assert.deepEqual(await lockedFlags(manager, courseId), [false, false]);
      }
    });

    it('quien no está inscrito ve locked false en todos los módulos de la ficha', async () => {
      const { courseId } = await twoModuleCourse();
      assert.deepEqual(await lockedFlags(app.client(), courseId), [false, false]);
      assert.deepEqual(await lockedFlags(await createUser(app), courseId), [false, false]);
    });

    it('si el instructor agrega una lección al módulo 1, el estudiante debe completarla para seguir avanzando', async () => {
      const { courseId, first, second, student } = await twoModuleCourse();
      for (const id of first) await student.post(`/api/lessons/${id}/complete`);
      assert.equal((await student.get(`/api/lessons/${second[0]}`)).status, 200);

      const moduleId = (await instructor.get(`/api/courses/${courseId}`)).body.modules[0].id;
      const added = await instructor.post(`/api/modules/${moduleId}/lessons`, { title: 'Lectura nueva', type: 'reading', content: 'Contenido' });
      assert.equal(added.status, 201);

      assert.equal((await student.get(`/api/lessons/${second[0]}`)).status, 403);
      assert.deepEqual(await lockedFlags(student, courseId), [false, true]);

      await student.post(`/api/lessons/${added.body.id}/complete`);
      assert.equal((await student.get(`/api/lessons/${second[0]}`)).status, 200);
    });

    it('el estudiante demo (módulo 1 completo) ve el módulo 2 abierto y los módulos 3 y 4 bloqueados', async () => {
      const student = await app.loginAs('student');
      const ai = (await student.get('/api/my/courses')).body.find((c) => c.title.includes('Inteligencia Artificial'));
      const overview = (await student.get(`/api/courses/${ai.id}`)).body;
      assert.deepEqual(overview.modules.map((m) => m.locked), [false, false, true, true]);
      assert.equal((await student.get(`/api/lessons/${overview.modules[1].lessons[0].id}`)).status, 200);
      assert.equal((await student.get(`/api/lessons/${overview.modules[2].lessons[0].id}`)).status, 403);
    });
  });
});
