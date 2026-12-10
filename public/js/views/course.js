// Vista: viewCourse
import { api } from '../core/api.js';
import { $app, confirmDialog, qs, toast } from '../core/dom.js';
import { TYPE_ICON, TYPE_LABEL, hours, progressBar } from '../core/format.js';
import { esc } from '../core/html.js';
import { md } from '../core/markdown.js';
import { session } from '../core/session.js';
import { icon } from '../core/icons.js';
import { renderReviews } from './reviews.js';

export function firstPendingLesson(modules) {
  for (const m of modules) for (const l of m.lessons) if (!l.completed) return l.id;
  return modules[0]?.lessons[0]?.id;
}
export async function viewCourse(id) {
  const d = await api('GET', `/api/courses/${id}`);
  const c = d.course;
  const allLessons = d.modules.flatMap((m) => m.lessons);
  const cta = !session.user
    ? `<a class="btn lg block" href="#/login?next=${encodeURIComponent('#/curso/' + c.id)}">Inicia sesión para inscribirte</a>`
    : d.enrolled
      ? `<a class="btn lg block" href="#/aprender/${c.id}/${firstPendingLesson(d.modules) || ''}">${d.progress.done ? 'Continuar' : 'Comenzar'}</a>`
      : `<button class="btn lg block" id="enroll">Inscribirme gratis</button>`;
  const rs = d.responsibilityStats;
  $app.innerHTML = `
    <section class="course-hero" style="background:linear-gradient(120deg, ${esc(c.color)}, #111827)">
      <div class="small" style="opacity:.85"><a href="#/" style="color:#fff">Catálogo</a> / ${esc(c.category)}</div>
      <h1>${esc(c.title)}</h1>
      <p>${esc(c.subtitle)}</p>
      <div class="row small" style="opacity:.9">
        <span>${icon('user', 14)} ${esc(c.instructor_name)}</span><span>${icon('book', 14)} ${c.lessons_count} lecciones</span><span>${icon('clock', 14)} ${hours(c.total_minutes)}</span>
        <span>${icon('users', 14)} ${c.students} inscritos</span><span>${icon('signal', 14)} ${esc(c.level)}</span>${c.published ? '' : '<span class="badge warn">Borrador</span>'}
      </div>
    </section>
    <div class="course-layout">
      <div class="stack">
        <div class="card prose">${md(c.description) || '<p class="muted">Sin descripción.</p>'}</div>
        <div>
          <h2>Contenido del curso</h2>
          <div class="syllabus">${d.modules.map((m, i) => `
            <details class="module" ${i === 0 ? 'open' : ''}>
              <summary><span class="badge gray">Módulo ${i + 1}</span>${esc(m.title)}<span class="spacer"></span>
                <span class="muted small">${m.lessons.filter((l) => l.completed).length}/${m.lessons.length}</span></summary>
              <ul>${m.lessons.map((l) => `<li><span class="check ${l.completed ? 'done' : ''}">${l.completed ? icon('check', 12) : ''}</span>
                ${d.enrolled || d.canManage ? `<a href="#/aprender/${c.id}/${l.id}">${esc(l.title)}</a>` : esc(l.title)}
                <span class="spacer"></span><span class="muted small">${TYPE_ICON[l.type]} ${TYPE_LABEL[l.type]} · ${l.duration_min} min</span></li>`).join('')}
              </ul></details>`).join('') || '<div class="empty">Este curso aún no tiene contenido.</div>'}
          </div>
        </div>
        ${d.responsibilities.length ? `
        <div class="card">
          <h2>Responsabilidades post-ruta</h2>
          <p class="muted">Al completar todo el contenido se desbloquean estas ${d.responsibilities.length} responsabilidades. Tu instructor revisa cada entrega y, al aprobarlas todas, recibes tu certificado.</p>
          <ol class="resp-preview" style="padding-left:0;list-style:none">${d.responsibilities.map((r, i) => `
            <li><span class="resp-num">${i + 1}</span><div><b>${esc(r.title)}</b><div class="small muted">${esc(r.deliverable)}</div></div></li>`).join('')}</ol>
        </div>` : ''}
        <div class="card" id="reviews"></div>
      </div>
      <aside class="card sticky stack">
        ${d.enrolled ? `<div><div class="row"><b>Tu progreso</b><span class="spacer"></span><b>${d.progress.percent}%</b></div>${progressBar(d.progress.percent)}
          <div class="muted small">${d.progress.done} de ${d.progress.total} lecciones</div></div>` : ''}
        ${cta}
        ${d.enrolled && rs.total ? `<a class="btn secondary block" href="#/curso/${c.id}/responsabilidades">${icon('target')} Responsabilidades (${rs.approved}/${rs.total})</a>` : ''}
        ${d.certificate ? `<a class="btn ok block" href="#/certificado/${d.certificate.code}">${icon('award')} Ver certificado</a>` : ''}
        ${d.enrolled || d.canManage ? `<a class="btn ghost block" href="#/curso/${c.id}/foro">${icon('message')} Foro del curso</a>` : ''}
        ${d.canManage ? `<a class="btn ghost block" href="#/ensenar/curso/${c.id}">${icon('pencil')} Editar curso</a>` : ''}
        <div class="small muted">
          <div>${icon('check', 14)} Acceso a todo el contenido</div><div>${icon('check', 14)} Quizzes con retroalimentación (aprobación ≥ 70%)</div>
          <div>${icon('check', 14)} Certificado verificable</div>
        </div>
        ${d.enrolled && !d.certificate ? '<button class="linkish small" id="unenroll" style="color:var(--muted)">Cancelar inscripción</button>' : ''}
      </aside>
    </div>`;
  renderReviews(qs('#reviews'), c, d).catch((err) => toast(err.message, 'error'));
  const en = qs('#enroll');
  if (en) en.onclick = async () => {
    await api('POST', `/api/courses/${c.id}/enroll`); toast('¡Inscripción exitosa!');
    const fresh = await api('GET', `/api/courses/${c.id}`);
    location.hash = `#/aprender/${c.id}/${firstPendingLesson(fresh.modules) || ''}`;
  };
  const un = qs('#unenroll');
  if (un) un.onclick = async () => {
    if (!(await confirmDialog('¿Seguro que quieres cancelar tu inscripción? Tu progreso se conservará si vuelves a inscribirte.'))) return;
    await api('DELETE', `/api/courses/${c.id}/enroll`); toast('Inscripción cancelada'); viewCourse(id);
  };
}
