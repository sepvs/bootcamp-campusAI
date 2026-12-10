// Vista: viewAdmin
import { api } from '../core/api.js';
import { $app, qsa, toast } from '../core/dom.js';
import { ROLE_LABEL, fmtDate } from '../core/format.js';
import { esc } from '../core/html.js';
import { requireLogin, session } from '../core/session.js';

export async function viewAdmin() {
  if (!requireLogin()) return;
  if (session.user.role !== 'admin') { location.hash = '#/'; return; }
  const [stats, users] = await Promise.all([api('GET', '/api/admin/stats'), api('GET', '/api/admin/users')]);
  const kpi = (v, l) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  $app.innerHTML = `<h1>Administración</h1>
    <div class="kpis">${kpi(stats.users, 'Usuarios')}${kpi(stats.courses, 'Cursos')}${kpi(stats.enrollments, 'Inscripciones')}
      ${kpi(stats.completions, 'Contenidos completados')}${kpi(stats.pendingReviews, 'Entregas por revisar')}${kpi(stats.certificates, 'Certificados')}</div>
    <div class="table-wrap"><table><thead><tr><th>Usuario</th><th>Registro</th><th>Inscripciones</th><th>Certificados</th><th>Rol</th></tr></thead>
    <tbody>${users.map((u) => `<tr><td><b>${esc(u.name)}</b><div class="small muted">${esc(u.email)}</div></td><td class="small">${fmtDate(u.created_at)}</td>
      <td>${u.enrollments}</td><td>${u.certificates}</td>
      <td><select data-uid="${u.id}" aria-label="Rol de ${esc(u.name)}" style="width:auto" ${u.id === session.user.id ? 'disabled' : ''}>${Object.entries(ROLE_LABEL).map(([k, v]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`;
  qsa('[data-uid]').forEach((s) => (s.onchange = async () => {
    try { await api('PUT', `/api/admin/users/${s.dataset.uid}`, { role: s.value }); toast('Rol actualizado'); } catch (err) { toast(err.message, 'error'); viewAdmin(); }
  }));
}
