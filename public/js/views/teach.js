// Vista: viewTeach
import { api } from '../core/api.js';
import { $app, formData, modal, qs, toast } from '../core/dom.js';
import { esc } from '../core/html.js';
import { requireLogin, session } from '../core/session.js';

export function courseFormBody(c = {}) {
  return `<div class="field"><label for="course-title">Título</label><input id="course-title" type="text" name="title" value="${esc(c.title)}" required></div>
    <div class="field"><label for="course-subtitle">Subtítulo</label><input id="course-subtitle" type="text" name="subtitle" value="${esc(c.subtitle)}"></div>
    <div class="field"><label for="course-description">Descripción <span class="hint">(admite **negrita**, listas con "-", títulos con "#")</span></label><textarea id="course-description" name="description" rows="8">${esc(c.description)}</textarea></div>
    <div class="grid-2">
      <div class="field"><label for="course-category">Categoría</label><input id="course-category" type="text" name="category" value="${esc(c.category || 'Inteligencia Artificial')}"></div>
      <div class="field"><label for="course-level">Nivel</label><select id="course-level" name="level">${['Principiante', 'Intermedio', 'Avanzado'].map((l) => `<option ${c.level === l ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label for="course-color">Color</label><input id="course-color" type="color" name="color" value="${esc(c.color || '#4f46e5')}" style="height:42px;width:100%"></div>
      <div class="field"><label>&nbsp;</label><label class="checkbox"><input type="checkbox" name="published" ${c.published ? 'checked' : ''}> Publicado en el catálogo</label></div>
    </div>`;
}
export const courseFormValues = (f) => ({ ...formData(f), published: f.published.checked });
export async function viewTeach() {
  if (!requireLogin()) return;
  if (session.user.role === 'student') { $app.innerHTML = '<div class="empty">Esta sección es para instructores. Pide a un administrador que cambie tu rol.</div>'; return; }
  const courses = await api('GET', '/api/instructor/courses');
  $app.innerHTML = `<div class="row"><h1 style="margin:0">Panel del instructor</h1><span class="spacer"></span>
      <a class="btn ghost" href="#/revisiones">Revisiones pendientes${session.pendingReviews ? ` (${session.pendingReviews})` : ''}</a><button class="btn" id="new-course">+ Nuevo curso</button></div>
    <div class="table-wrap" style="margin-top:20px"><table>
      <thead><tr><th>Curso</th><th>Estado</th><th>Lecciones</th><th>Responsab.</th><th>Estudiantes</th><th>Por revisar</th><th></th></tr></thead>
      <tbody>${courses.map((c) => `<tr>
        <td><b>${esc(c.title)}</b><div class="small muted">${esc(c.category)}${session.user.role === 'admin' ? ` · ${esc(c.instructor_name)}` : ''}</div></td>
        <td>${c.published ? '<span class="badge ok">Publicado</span>' : '<span class="badge warn">Borrador</span>'}</td>
        <td>${c.lessons_count}</td><td>${c.responsibilities_count}</td><td>${c.students}</td>
        <td>${c.pending_reviews ? `<a href="#/revisiones?course=${c.id}" class="badge err">${c.pending_reviews}</a>` : '<span class="muted">0</span>'}</td>
        <td><div class="row"><a class="btn sm" href="#/ensenar/curso/${c.id}">Editar</a><a class="btn ghost sm" href="#/curso/${c.id}">Ver</a></div></td></tr>`).join('')
        || '<tr><td colspan="7" class="muted" style="text-align:center;padding:30px">Aún no has creado cursos.</td></tr>'}</tbody></table></div>`;
  qs('#new-course').onclick = () => modal({
    title: 'Nuevo curso', body: courseFormBody(), submitLabel: 'Crear curso',
    onSubmit: async (f) => { const r = await api('POST', '/api/courses', courseFormValues(f)); toast('Curso creado'); location.hash = `#/ensenar/curso/${r.id}/contenido`; },
  });
}
