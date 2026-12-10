// Vista: viewForum
import { api } from '../core/api.js';
import { $app, confirmDialog, qs, qsa, toast } from '../core/dom.js';
import { ROLE_LABEL, fmtDateTime, initials } from '../core/format.js';
import { esc } from '../core/html.js';
import { requireLogin } from '../core/session.js';
import { icon } from '../core/icons.js';

export async function viewForum(courseId) {
  if (!requireLogin()) return;
  const [d, threads] = await Promise.all([api('GET', `/api/courses/${courseId}`), api('GET', `/api/courses/${courseId}/discussions`)]);
  const author = (p) => `<span class="avatar" style="width:24px;height:24px;font-size:.65rem">${esc(initials(p.author))}</span><b>${esc(p.author)}</b>
    ${p.author_role !== 'student' ? `<span class="badge">${ROLE_LABEL[p.author_role]}</span>` : ''}<span>${fmtDateTime(p.created_at)}</span>
    ${p.canDelete ? `<button class="linkish small" data-del="${p.id}" style="color:var(--err)">Eliminar</button>` : ''}`;
  $app.innerHTML = `<div class="small"><a class="back" href="#/curso/${courseId}">${icon('chevron-left', 14)} ${esc(d.course.title)}</a></div>
    <h1>Foro del curso</h1>
    <form id="new-thread" class="card" novalidate><div class="field"><label for="thread-body">Inicia una conversación</label>
      <textarea id="thread-body" name="body" placeholder="Comparte una duda, un recurso o tu avance…" required></textarea></div><button class="btn">Publicar</button></form>
    <div class="stack" style="margin-top:20px">${threads.map((t) => `
      <div class="post"><div class="meta">${author(t)}</div><div class="post-body">${esc(t.body)}</div>
        <div class="replies">${t.replies.map((r) => `<div class="reply"><div class="meta">${author(r)}</div><div class="post-body">${esc(r.body)}</div></div>`).join('')}
          <form class="reply-form row" data-parent="${t.id}" style="margin-top:8px" novalidate><input type="text" name="body" placeholder="Responder…" style="flex:1"><button class="btn sm">Responder</button></form>
        </div></div>`).join('') || '<div class="empty">Aún no hay conversaciones. ¡Sé el primero!</div>'}</div>`;
  const post = async (body, parent_id) => {
    try { await api('POST', `/api/courses/${courseId}/discussions`, { body, parent_id }); viewForum(courseId); } catch (err) { toast(err.message, 'error'); }
  };
  qs('#new-thread').onsubmit = (e) => { e.preventDefault(); post(e.target.body.value); };
  qsa('.reply-form').forEach((f) => (f.onsubmit = (e) => { e.preventDefault(); post(f.body.value, Number(f.dataset.parent)); }));
  qsa('[data-del]').forEach((b) => (b.onclick = async () => {
    if (!(await confirmDialog('¿Eliminar este mensaje?'))) return;
    await api('DELETE', `/api/discussions/${b.dataset.del}`); viewForum(courseId);
  }));
}
