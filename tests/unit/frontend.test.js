/** Arranque y vistas del frontend, con un navegador falso. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { installFakeBrowser } from '../helpers/fake-browser.js';

const admin = { id: 1, name: 'Ana Admin', email: 'ana@test.local', role: 'admin' };
const browser = installFakeBrowser({
  '/api/me': { user: admin },
  '/api/instructor/submissions?status=pending': [],
  '/api/courses?q=&category=': [],
  '/api/categories': [],
  '/api/admin/users': [],
  '/api/admin/stats': { users: 9, courses: 8, enrollments: 7, completions: 6, pendingReviews: 3, certificates: 5 },
});

describe('frontend', () => {
  it('al recargar la página se conserva la sesión iniciada', async () => {
    await import('../../public/js/main.js');
    await new Promise((done) => setTimeout(done, 50));
    const { session } = await import('../../public/js/core/session.js');
    assert.equal(session.user?.name, 'Ana Admin');
    assert.match(browser.element('nav').innerHTML, /Mi aprendizaje/);
  });

  it('el formulario de curso entrega los campos y si queda publicado', async () => {
    const { courseFormValues } = await import('../../public/js/views/teach.js');
    const form = { fields: { title: 'Curso nuevo' }, published: { checked: true } };
    assert.deepEqual(courseFormValues(form), { title: 'Curso nuevo', published: true });
  });

  it('el panel de administración muestra las entregas por revisar', async () => {
    const { session } = await import('../../public/js/core/session.js');
    const { viewAdmin } = await import('../../public/js/views/admin.js');
    session.user = admin;
    await viewAdmin();
    assert.match(browser.element('app').innerHTML, /<div class="v">3<\/div><div class="l">Entregas por revisar/);
  });
});
