/**
 * Flujo crítico de punta a punta usando los datos demo:
 * estudiante termina la ruta de IA → entrega las 5 responsabilidades →
 * instructor revisa → certificado público verificable.
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { SUBMISSION } from '../helpers/factories.js';
import { startTestApp } from '../helpers/test-app.js';

describe('flujo completo de la Ruta de IA', () => {
  let app;
  before(async () => { app = await startTestApp(); });
  after(() => app.close());

  it('del primer módulo al certificado', async () => {
    const student = await app.loginAs('student');
    const instructor = await app.loginAs('instructor');
    const ai = (await student.get('/api/my/courses')).body.find((c) => c.title.includes('Inteligencia Artificial'));
    assert.equal(ai.responsibilities_count, 5);

    // 1. Terminar el contenido (lecturas + quizzes con las respuestas correctas del editor)
    const full = (await instructor.get(`/api/instructor/courses/${ai.id}/full`)).body;
    for (const lesson of full.modules.flatMap((m) => m.lessons)) {
      const res = lesson.type === 'quiz'
        ? await student.post(`/api/lessons/${lesson.id}/quiz`, { answers: lesson.questions.map((q) => q.correct_index) })
        : await student.post(`/api/lessons/${lesson.id}/complete`);
      assert.equal(res.status, 200, `Lección ${lesson.title}: ${JSON.stringify(res.body)}`);
    }
    const resp = (await student.get(`/api/courses/${ai.id}/responsibilities`)).body;
    assert.equal(resp.unlocked, true);
    assert.equal(resp.items.length, 5);

    // 2. Entregar las 5 responsabilidades
    for (const item of resp.items) {
      assert.equal((await student.post(`/api/responsibilities/${item.id}/submit`, SUBMISSION)).status, 200);
    }

    // 3. El instructor revisa: pide cambios en una y aprueba el resto
    const subs = (await instructor.get(`/api/instructor/submissions?course=${ai.id}`)).body;
    assert.equal(subs.length, 5);
    await instructor.post(`/api/submissions/${subs[0].id}/review`, { status: 'changes_requested', feedback: 'Falta el enlace a la demo' });
    for (const s of subs.slice(1)) await instructor.post(`/api/submissions/${s.id}/review`, { status: 'approved' });
    assert.equal((await student.get(`/api/courses/${ai.id}`)).body.certificate, null);

    // 4. Reenvío y aprobación final → certificado
    await student.post(`/api/responsibilities/${subs[0].responsibility_id}/submit`, { ...SUBMISSION, link: 'https://example.com/demo' });
    await instructor.post(`/api/submissions/${subs[0].id}/review`, { status: 'approved' });
    const { certificate } = (await student.get(`/api/courses/${ai.id}`)).body;
    assert.ok(certificate?.code);

    // 5. Verificación pública
    const verify = await app.client().get(`/api/certificates/${certificate.code}`);
    assert.equal(verify.status, 200);
    assert.equal(verify.body.student_name, 'Carlos Estudiante');
    assert.equal(verify.body.responsibilities_count, 5);
  });

  it('la app sirve el frontend en cualquier ruta que no sea /api', async () => {
    const res = await fetch(`${app.baseUrl}/cualquier/ruta`);
    assert.equal(res.status, 200);
    assert.match(await res.text(), /id="app"/);
  });

  it('una URL mal formada recibe un 400 y el servidor sigue atendiendo', async () => {
    const { port } = new URL(app.baseUrl);
    const status = await new Promise((resolve, reject) => {
      const req = http.get({ host: 'localhost', port, path: '//' }, (res) => { res.resume(); resolve(res.statusCode); });
      req.on('error', reject);
      req.setTimeout(1000, () => req.destroy(new Error('el servidor no respondió')));
    });
    assert.equal(status, 400);
    assert.equal((await app.client().get('/api/categories')).status, 200);
  });
});
