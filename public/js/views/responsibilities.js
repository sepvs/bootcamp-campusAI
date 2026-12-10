// Vista: viewResponsibilities
import { api } from '../core/api.js';
import { $app, formData, qsa, toast } from '../core/dom.js';
import { fmtDate, fmtDateTime, progressBar, statusBadge } from '../core/format.js';
import { esc } from '../core/html.js';
import { md } from '../core/markdown.js';
import { requireLogin } from '../core/session.js';
import { icon } from '../core/icons.js';

export async function viewResponsibilities(courseId) {
  if (!requireLogin()) return;
  const d = await api('GET', `/api/courses/${courseId}/responsibilities`);
  const s = d.stats;
  const header = d.certificate
    ? `<div class="banner ok"><span class="big">${icon('award', 28)}</span><div style="flex:1"><b>¡Felicitaciones! Completaste la ruta y todas tus responsabilidades.</b>
        <div class="small">Certificado emitido el ${fmtDate(d.certificate.issued_at)}.</div></div><a class="btn ok" href="#/certificado/${d.certificate.code}">Ver certificado</a></div>`
    : d.unlocked
      ? `<div class="banner info"><span class="big">${icon('unlock', 28)}</span><div style="flex:1"><b>Responsabilidades desbloqueadas</b>
          <div class="small">Completaste el contenido${d.contentCompletedAt ? ` el ${fmtDate(d.contentCompletedAt)}` : ''}. Entrega cada responsabilidad; tu instructor la revisará.</div></div></div>`
      : `<div class="banner warn"><span class="big">${icon('lock', 28)}</span><div style="flex:1"><b>Aún no están disponibles</b>
          <div class="small">Completa todo el flujo de aprendizaje (${d.progress.done}/${d.progress.total} lecciones) para desbloquear tus responsabilidades.</div>
          <div style="max-width:320px;margin-top:6px">${progressBar(d.progress.percent)}</div></div>
          <a class="btn" href="#/aprender/${courseId}/">Continuar la ruta</a></div>`;

  const dueDate = (days) => {
    if (!d.contentCompletedAt) return `${days} días después de completar el contenido`;
    const dt = new Date(d.contentCompletedAt.replace(' ', 'T') + 'Z'); dt.setDate(dt.getDate() + days);
    return dt.toLocaleDateString('es', { year: 'numeric', month: 'long', day: 'numeric' });
  };

  $app.innerHTML = `
    <div class="small"><a class="back" href="#/curso/${courseId}">${icon('chevron-left', 14)} ${esc(d.course.title)}</a></div>
    <h1>Mis responsabilidades post-ruta</h1>
    <div class="kpis">
      <div class="kpi"><div class="v">${s.total}</div><div class="l">Responsabilidades</div></div>
      <div class="kpi"><div class="v" style="color:var(--ok)">${s.approved}</div><div class="l">Aprobadas</div></div>
      <div class="kpi"><div class="v" style="color:var(--primary)">${s.pending}</div><div class="l">En revisión</div></div>
      <div class="kpi"><div class="v" style="color:var(--warn)">${s.changes}</div><div class="l">Requieren cambios</div></div>
    </div>
    ${header}
    <div class="stack" style="margin-top:20px">
      ${d.items.length ? d.items.map((r, i) => `
      <article class="resp-card ${d.unlocked ? r.status || '' : 'locked'}" data-id="${r.id}">
        <div class="row" style="align-items:flex-start"><span class="resp-num">${i + 1}</span>
          <div style="flex:1"><h3 style="margin:0">${esc(r.title)}</h3><div class="small muted">${icon('calendar', 13)} Fecha límite sugerida: ${dueDate(r.due_days)}</div></div>
          ${d.unlocked ? statusBadge(r.status) : `<span class="badge gray">${icon('lock', 12)} Bloqueada</span>`}</div>
        <div class="prose" style="margin-top:12px">${md(r.description)}</div>
        ${r.deliverable ? `<div class="deliverable"><b>${icon('package', 14)} Entregable:</b> ${esc(r.deliverable)}</div>` : ''}
        ${r.feedback ? `<div class="feedback ${r.status === 'approved' ? 'ok' : ''}"><b>${icon('message', 14)} Retroalimentación del instructor:</b><div class="post-body">${esc(r.feedback)}</div></div>` : ''}
        ${r.submission_id ? `<details ${r.status === 'approved' ? '' : 'open'}><summary class="small"><b>Tu entrega</b> · ${fmtDateTime(r.submitted_at)}</summary>
          <div class="submission-box" style="margin-top:8px">${esc(r.content)}</div>
          ${r.link ? `<div class="small" style="margin-top:6px">${icon('link', 13)} <a href="${esc(r.link)}" target="_blank" rel="noopener">${esc(r.link)}</a></div>` : ''}</details>` : ''}
        ${d.unlocked && r.status !== 'approved' ? `
          <form class="submit-form" style="margin-top:14px" novalidate>
            <div class="field"><label for="submission-content-${r.id}">${r.submission_id ? 'Actualizar entrega' : 'Tu entrega'} <span class="hint">(describe lo que hiciste, mín. 20 caracteres)</span></label>
              <textarea id="submission-content-${r.id}" name="content" required>${r.submission_id ? esc(r.content) : ''}</textarea></div>
            <div class="field"><label for="submission-link-${r.id}">Enlace <span class="hint">(repositorio, documento, presentación… opcional)</span></label>
              <input id="submission-link-${r.id}" type="url" name="link" placeholder="https://" value="${esc(r.link || '')}"></div>
            <button class="btn">${r.submission_id ? 'Reenviar para revisión' : 'Enviar entrega'}</button>
          </form>` : ''}
      </article>`).join('') : '<div class="empty">Este curso no tiene responsabilidades definidas.</div>'}
    </div>`;

  qsa('.submit-form').forEach((f) => (f.onsubmit = async (e) => {
    e.preventDefault();
    const id = f.closest('.resp-card').dataset.id;
    try { await api('POST', `/api/responsibilities/${id}/submit`, formData(f)); toast('Entrega enviada para revisión'); viewResponsibilities(courseId); }
    catch (err) { toast(err.message, 'error'); }
  }));
}
