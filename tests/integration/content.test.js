import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createCourse, createUser, question } from '../helpers/factories.js';
import { startTestApp } from '../helpers/test-app.js';

describe('content (editor del instructor)', () => {
  let app;
  let instructor;
  before(async () => {
    app = await startTestApp();
    instructor = await createUser(app, { role: 'instructor' });
  });
  after(() => app.close());

  it('crea módulos y lecciones y los devuelve en el editor con las respuestas correctas', async () => {
    const { courseId } = await createCourse(instructor, { lessons: 1, quizzes: [{ questions: [question(2)] }] });
    const full = await instructor.get(`/api/instructor/courses/${courseId}/full`);
    assert.equal(full.status, 200);
    const quiz = full.body.modules[0].lessons.find((l) => l.type === 'quiz');
    assert.equal(quiz.questions[0].correct_index, 2);
  });

  it('valida las preguntas del quiz', async () => {
    const { moduleId } = await createCourse(instructor, { lessons: 0 });
    const post = (questions) => instructor.post(`/api/modules/${moduleId}/lessons`, { title: 'Q', type: 'quiz', questions });
    assert.equal((await post([])).status, 400);
    assert.equal((await post([{ question: '¿?', options: ['solo una'], correct_index: 0 }])).status, 400);
    assert.equal((await post([{ question: '¿?', options: ['a', 'b'], correct_index: 5 }])).status, 400);
    assert.equal((await post([{ question: '', options: ['a', 'b'], correct_index: 0 }])).status, 400);
  });

  it('rechaza URLs de video que no son http(s)', async () => {
    const { moduleId } = await createCourse(instructor, { lessons: 0 });
    const res = await instructor.post(`/api/modules/${moduleId}/lessons`, { title: 'V', type: 'video', video_url: 'javascript:alert(1)' });
    assert.equal(res.status, 400);
  });

  it('edita una lección y reemplaza sus preguntas', async () => {
    const { courseId, quizIds } = await createCourse(instructor, { lessons: 0, quizzes: [{ questions: [question(0), question(0)] }] });
    const res = await instructor.put(`/api/lessons/${quizIds[0]}`, { title: 'Quiz editado', type: 'quiz', questions: [question(1)] });
    assert.equal(res.status, 200);
    const full = await instructor.get(`/api/instructor/courses/${courseId}/full`);
    const lesson = full.body.modules[0].lessons[0];
    assert.equal(lesson.title, 'Quiz editado');
    assert.equal(lesson.questions.length, 1);
  });

  it('reordena módulos y lecciones', async () => {
    const { courseId, moduleId, lessonIds } = await createCourse(instructor, { lessons: 3 });
    await instructor.post(`/api/lessons/${lessonIds[2]}/move`, { dir: -1 });
    const m2 = (await instructor.post(`/api/courses/${courseId}/modules`, { title: 'Módulo 2' })).body.id;
    await instructor.post(`/api/modules/${m2}/move`, { dir: -1 });
    const full = (await instructor.get(`/api/instructor/courses/${courseId}/full`)).body;
    assert.deepEqual(full.modules.map((m) => m.id), [m2, moduleId]);
    assert.deepEqual(full.modules[1].lessons.map((l) => l.id), [lessonIds[0], lessonIds[2], lessonIds[1]]);
  });

  it('borrar un módulo borra sus lecciones', async () => {
    const { courseId, moduleId, lessonIds } = await createCourse(instructor, { lessons: 2 });
    assert.equal((await instructor.delete(`/api/modules/${moduleId}`)).status, 200);
    assert.equal((await instructor.get(`/api/lessons/${lessonIds[0]}`)).status, 404);
    assert.equal((await instructor.get(`/api/instructor/courses/${courseId}/full`)).body.modules.length, 0);
  });

  it('otro instructor no puede tocar el contenido ajeno', async () => {
    const { courseId, moduleId, lessonIds } = await createCourse(instructor, { lessons: 1 });
    const other = await createUser(app, { role: 'instructor' });
    assert.equal((await other.get(`/api/instructor/courses/${courseId}/full`)).status, 403);
    assert.equal((await other.post(`/api/courses/${courseId}/modules`, { title: 'x' })).status, 403);
    assert.equal((await other.put(`/api/modules/${moduleId}`, { title: 'x' })).status, 403);
    assert.equal((await other.delete(`/api/lessons/${lessonIds[0]}`)).status, 403);
  });

  for (const target of ['la lección', 'el módulo']) {
    it(`al eliminar ${target} pendiente, quien queda con el 100% recibe su certificado`, async () => {
      const { courseId, lessonIds } = await createCourse(instructor, { lessons: 1 });
      const { id: moduleId } = (await instructor.post(`/api/courses/${courseId}/modules`, { title: 'Extra' })).body;
      const { id: extraId } = (await instructor.post(`/api/modules/${moduleId}/lessons`, { title: 'Pendiente', type: 'reading' })).body;
      const student = await createUser(app);
      await student.post(`/api/courses/${courseId}/enroll`);
      await student.post(`/api/lessons/${lessonIds[0]}/complete`);
      await instructor.delete(target === 'la lección' ? `/api/lessons/${extraId}` : `/api/modules/${moduleId}`);
      assert.ok((await student.get(`/api/courses/${courseId}`)).body.certificate?.code);
      const [row] = (await instructor.get(`/api/instructor/courses/${courseId}/students`)).body;
      assert.ok(row.completed_at);
    });
  }
});
