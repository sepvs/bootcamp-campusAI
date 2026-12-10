// Vista: viewAdmin
import { api } from '../core/api.js';
import { csvFilename, generalProgressCsv } from '../core/csv.js';
import { $app, bindCsvExport, qs, qsa, toast } from '../core/dom.js';
import { ROLE_LABEL, fmtDate } from '../core/format.js';
import { esc } from '../core/html.js';
import { icon } from '../core/icons.js';
import { requireLogin, session } from '../core/session.js';

/** Para el admin la lista del instructor trae todos los cursos, incluidos los borradores. */
async function generalExport() {
  const courses = await api('GET', '/api/instructor/courses');
  const detailed = await Promise.all(courses.map(async (c) => ({ ...c, students: await api('GET', `/api/instructor/courses/${c.id}/students`) })));
  return { filename: csvFilename('cursos'), content: generalProgressCsv(detailed) };
}

export async function viewAdmin() {
  if (!requireLogin()) return;
  if (session.user.role !== 'admin') { location.hash = '#/'; return; }
  const [stats, users] = await Promise.all([api('GET', '/api/admin/stats'), api('GET', '/api/admin/users')]);
  const kpi = (v, l) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  $app.innerHTML = `<div class="row" style="margin-bottom:16px"><h1 style="margin:0">Administración</h1><span class="spacer"></span>
      <button class="btn secondary" id="export-csv">${icon('download')} Exportar progreso de cursos (CSV)</button></div>
    <div class="kpis">${kpi(stats.users, 'Usuarios')}${kpi(stats.courses, 'Cursos')}${kpi(stats.enrollments, 'Inscripciones')}
      ${kpi(stats.completions, 'Contenidos completados')}${kpi(stats.pendingReviews, 'Entregas por revisar')}${kpi(stats.certificates, 'Certificados')}</div>
    <div class="table-wrap"><table><thead><tr><th>Usuario</th><th>Registro</th><th>Inscripciones</th><th>Certificados</th><th>Rol</th></tr></thead>
    <tbody>${users.map((u) => `<tr><td><b>${esc(u.name)}</b><div class="small muted">${esc(u.email)}</div></td><td class="small">${fmtDate(u.created_at)}</td>
      <td>${u.enrollments}</td><td>${u.certificates}</td>
      <td><select data-uid="${u.id}" aria-label="Rol de ${esc(u.name)}" style="width:auto" ${u.id === session.user.id ? 'disabled' : ''}>${Object.entries(ROLE_LABEL).map(([k, v]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`;
  bindCsvExport(qs('#export-csv'), generalExport);
  qsa('[data-uid]').forEach((s) => (s.onchange = async () => {
    try { await api('PUT', `/api/admin/users/${s.dataset.uid}`, { role: s.value }); toast('Rol actualizado'); } catch (err) { toast(err.message, 'error'); viewAdmin(); }
  }));
}
