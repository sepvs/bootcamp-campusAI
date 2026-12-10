// Vista: viewCatalog
import { api } from '../core/api.js';
import { $app, qs, qsa } from '../core/dom.js';
import { CAT_ICON, DEFAULT_CAT_ICON, hours, progressBar } from '../core/format.js';
import { esc } from '../core/html.js';
import { session } from '../core/session.js';
import { icon } from '../core/icons.js';
import { ratingLabel } from '../core/rating.js';

export function courseCard(c) {
  return `<a class="course-card" href="#/curso/${c.id}">
    <div class="course-banner" style="background:linear-gradient(135deg, ${esc(c.color)}, ${esc(c.color)}cc)">
      <span class="cat">${esc(c.category)}</span><span class="icon">${CAT_ICON[c.category] || DEFAULT_CAT_ICON}</span>
    </div>
    <div class="course-body">
      <h3>${esc(c.title)}</h3>
      <div class="muted small">${esc(c.instructor_name)}</div>
      <div class="small">${esc(c.subtitle)}</div>
      <div class="rating-line small ${c.rating_count ? '' : 'muted'}">${icon('star', 14)} ${esc(ratingLabel(c.rating_average, c.rating_count))}</div>
      ${c.enrolled ? `<div class="small" style="margin-top:6px">${progressBar(c.progress)}<span class="muted">${c.progress}% completado</span></div>` : ''}
      <div class="course-meta"><span>${icon('book', 13)} ${c.lessons_count} lecciones</span><span>${icon('clock', 13)} ${hours(c.total_minutes)}</span><span>${icon('users', 13)} ${c.students}</span><span>${esc(c.level)}</span>
        ${c.responsibilities_count ? `<span>${icon('target', 13)} ${c.responsibilities_count} responsabilidades</span>` : ''}</div>
    </div></a>`;
}
export async function viewCatalog(params) {
  const q = params.get('q') || '';
  const category = params.get('cat') || '';
  qs('#search-input').value = q;
  const [courses, categories] = await Promise.all([
    api('GET', `/api/courses?q=${encodeURIComponent(q)}&category=${encodeURIComponent(category)}`),
    api('GET', '/api/categories'),
  ]);
  const hero = !q && !category ? `
    <section class="hero">
      <h1>Aprende Inteligencia Artificial y conviértela en impacto real</h1>
      <p>Rutas guiadas con lecciones, quizzes, foro y responsabilidades prácticas al final. Obtén un certificado verificable cuando las completes.</p>
      <div class="row" style="margin-top:20px">
        ${session.user ? '<a class="btn lg" href="#/mi-aprendizaje">Continuar aprendiendo</a>' : '<a class="btn lg" href="#/registro">Empieza gratis</a><a class="btn lg secondary" href="#/login">Ya tengo cuenta</a>'}
      </div>
    </section>
    <div class="steps">
      <div class="step"><div class="n">1</div><b>Inscríbete</b><div class="muted small">Elige una ruta y avanza a tu ritmo.</div></div>
      <div class="step"><div class="n">2</div><b>Aprende y practica</b><div class="muted small">Lecturas, videos y quizzes con retroalimentación.</div></div>
      <div class="step"><div class="n">3</div><b>Cumple tus responsabilidades</b><div class="muted small">Al terminar el flujo de IA, aplica lo aprendido en entregas reales.</div></div>
      <div class="step"><div class="n">4</div><b>Certifícate</b><div class="muted small">Tu instructor aprueba y recibes un certificado verificable.</div></div>
    </div>` : '';
  $app.innerHTML = `${hero}
    <div class="row" style="margin-bottom:12px"><h2 style="margin:0">${q ? `Resultados para “${esc(q)}”` : 'Catálogo de cursos'}</h2><span class="muted">${courses.length} curso(s)</span></div>
    <div class="chips">
      <button class="chip ${!category ? 'active' : ''}" data-cat="">Todos</button>
      ${categories.map((c) => `<button class="chip ${c === category ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
    </div>
    ${courses.length ? `<div class="course-grid">${courses.map(courseCard).join('')}</div>` : `<div class="empty"><div class="big">${icon('search', 40)}</div>No encontramos cursos con ese criterio.</div>`}`;
  qsa('.chip').forEach((b) => (b.onclick = () => {
    const p = new URLSearchParams(); if (q) p.set('q', q); if (b.dataset.cat) p.set('cat', b.dataset.cat);
    location.hash = `#/?${p}`;
  }));
}
