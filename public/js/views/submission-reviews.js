// Vista: viewReviews (revisión de entregas de responsabilidades por el instructor)
import { api } from '../core/api.js';
import { $app, qs, qsa, toast } from '../core/dom.js';
import { fmtDateTime, initials, statusBadge } from '../core/format.js';
import { esc } from '../core/html.js';
import { refreshPending, renderNav, requireLogin, session } from '../core/session.js';
import { icon } from '../core/icons.js';

export async function viewReviews(params) {
  if (!requireLogin()) return;
  if (session.user.role === 'student') { location.hash = '#/'; return; }
  const status = params.get('status') || 'pending';
  const course = params.get('course') || '';
  const [subs, courses] = await Promise.all([
    api('GET', `/api/instructor/submissions?status=${status}&course=${course}`),
    api('GET', '/api/instructor/courses'),
  ]);
  const filters = [['pending', 'Por revisar'], ['changes_requested', 'Requieren cambios'], ['approved', 'Aprobadas'], ['all', 'Todas']];
  $app.innerHTML = `<h1>Revisión de responsabilidades</h1>
    <div class="row" style="margin-bottom:16px"><div class="chips" style="margin:0">${filters.map(([k, v]) => `<button class="chip ${k === status ? 'active' : ''}" data-status="${k}">${v}</button>`).join('')}</div>
      <span class="spacer"></span><select id="course-filter" aria-label="Filtrar por curso" style="width:auto"><option value="">Todos los cursos</option>
      ${courses.map((c) => `<option value="${c.id}" ${String(c.id) === course ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}</select></div>
    <div class="stack">${subs.map((s) => `<article class="resp-card ${s.status}" data-sid="${s.id}">
      <div class="row" style="align-items:flex-start"><span class="avatar">${esc(initials(s.student_name))}</span>
        <div style="flex:1"><b>${esc(s.student_name)}</b> <span class="muted small">${esc(s.student_email)}</span>
          <div class="small">${esc(s.course_title)} / <b>${esc(s.responsibility_title)}</b></div>
          <div class="small muted">Enviada: ${fmtDateTime(s.submitted_at)}${s.reviewed_at ? ` · Revisada: ${fmtDateTime(s.reviewed_at)}${s.reviewer_name ? ` por ${esc(s.reviewer_name)}` : ''}` : ''}</div></div>
        ${statusBadge(s.status)}</div>
      ${s.deliverable ? `<div class="deliverable small"><b>Entregable esperado:</b> ${esc(s.deliverable)}</div>` : ''}
      <div class="submission-box">${esc(s.content)}</div>
      ${s.link ? `<div class="small" style="margin-top:6px">${icon('link', 13)} <a href="${esc(s.link)}" target="_blank" rel="noopener">${esc(s.link)}</a></div>` : ''}
      <form class="review-form" style="margin-top:12px" novalidate>
        <div class="field"><label for="feedback-${s.id}">Retroalimentación <span class="hint">(obligatoria si solicitas cambios)</span></label><textarea id="feedback-${s.id}" name="feedback" rows="3">${esc(s.feedback)}</textarea></div>
        <div class="row"><button type="button" class="btn ok" data-review="approved">${icon('check')} Aprobar</button><button type="button" class="btn secondary" data-review="changes_requested">${icon('rotate')} Solicitar cambios</button></div>
      </form></article>`).join('') || `<div class="empty"><div class="big">${icon('inbox', 40)}</div>No hay entregas en este estado.</div>`}</div>`;
  const go = (st, co) => { const p = new URLSearchParams({ status: st }); if (co) p.set('course', co); location.hash = `#/revisiones?${p}`; };
  qsa('[data-status]').forEach((b) => (b.onclick = () => go(b.dataset.status, course)));
  qs('#course-filter').onchange = (e) => go(status, e.target.value);
  qsa('[data-sid]').forEach((box) => qsa('[data-review]', box).forEach((b) => (b.onclick = async () => {
    try {
      await api('POST', `/api/submissions/${box.dataset.sid}/review`, { status: b.dataset.review, feedback: qs('textarea', box).value });
      toast(b.dataset.review === 'approved' ? 'Entrega aprobada' : 'Se solicitaron cambios');
      await refreshPending(); renderNav(); viewReviews(params);
    } catch (err) { toast(err.message, 'error'); }
  })));
}
