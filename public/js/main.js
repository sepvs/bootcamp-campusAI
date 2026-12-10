// Punto de entrada del frontend: rutas (hash router) y arranque.
import { api } from './core/api.js';
import { $app, qs } from './core/dom.js';
import { esc } from './core/html.js';
import { refreshPending, renderNav, session } from './core/session.js';
import { viewAdmin } from './views/admin.js';
import { viewLogin, viewProfile, viewRegister } from './views/auth.js';
import { viewCatalog } from './views/catalog.js';
import { viewCertificate, viewVerify } from './views/certificate.js';
import { viewCourseEditor } from './views/course-editor.js';
import { viewCourse } from './views/course.js';
import { viewForum } from './views/forum.js';
import { viewLearn } from './views/learn.js';
import { viewMyLearning } from './views/my-learning.js';
import { viewResponsibilities } from './views/responsibilities.js';
import { viewReviews } from './views/submission-reviews.js';
import { viewTeach } from './views/teach.js';
import { icon } from './core/icons.js';

export const ROUTES = [
  [/^\/$/, (m, p) => viewCatalog(p)],
  [/^\/login$/, (m, p) => viewLogin(p)],
  [/^\/registro$/, () => viewRegister()],
  [/^\/perfil$/, () => viewProfile()],
  [/^\/curso\/(\d+)$/, (m) => viewCourse(m[1])],
  [/^\/curso\/(\d+)\/responsabilidades$/, (m) => viewResponsibilities(m[1])],
  [/^\/curso\/(\d+)\/foro$/, (m) => viewForum(m[1])],
  [/^\/aprender\/(\d+)\/?(\d+)?$/, (m) => viewLearn(m[1], m[2])],
  [/^\/mi-aprendizaje$/, () => viewMyLearning()],
  [/^\/certificado\/([\w-]+)$/, (m) => viewCertificate(m[1])],
  [/^\/verificar$/, () => viewVerify()],
  [/^\/ensenar$/, () => viewTeach()],
  [/^\/ensenar\/curso\/(\d+)\/?(\w+)?$/, (m) => viewCourseEditor(m[1], m[2] || 'info')],
  [/^\/revisiones$/, (m, p) => viewReviews(p)],
  [/^\/admin$/, () => viewAdmin()],
];
export async function router() {
  const raw = (location.hash || '#/').slice(1);
  const [path, query = ''] = raw.split('?');
  const params = new URLSearchParams(query);
  document.getElementById('modal-root').innerHTML = '';
  if (session.user && session.user.role !== 'student') await refreshPending();
  renderNav();
  const match = ROUTES.map(([re, fn]) => [path.match(re), fn]).find(([m]) => m);
  window.scrollTo(0, 0);
  if (!match) { $app.innerHTML = `<div class="empty"><div class="big">${icon('compass', 40)}</div>Página no encontrada. <a href="#/">Volver al inicio</a></div>`; return; }
  try {
    await match[1](match[0], params);
  } catch (err) {
    if (err.status === 401) { session.user = null; renderNav(); location.hash = `#/login?next=${encodeURIComponent(location.hash)}`; return; }
    $app.innerHTML = `<div class="empty"><div class="big">${icon('alert', 40)}</div>${esc(err.message)}<p><a class="btn" href="#/">Ir al inicio</a></p></div>`;
  }
}

document.getElementById('search-form').onsubmit = (e) => {
  e.preventDefault();
  const q = qs('#search-input').value.trim();
  location.hash = `#/?q=${encodeURIComponent(q)}`;
};

window.addEventListener('hashchange', router);
(async () => {
  try { session.user = (await api('GET', '/api/me')).user; } catch { session.user = null; }
  await refreshPending();
  router();
})();
