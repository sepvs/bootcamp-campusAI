// Vista: viewCourseEditor
import { api } from '../core/api.js';
import { courseProgressCsv, csvFilename } from '../core/csv.js';
import { $app, bindCsvExport, confirmDialog, formData, modal, qs, qsa, toast } from '../core/dom.js';
import { TYPE_ICON, TYPE_LABEL, fmtDate, progressBar } from '../core/format.js';
import { esc } from '../core/html.js';
import { md } from '../core/markdown.js';
import { requireLogin } from '../core/session.js';
import { courseFormBody, courseFormValues } from './teach.js';
import { icon } from '../core/icons.js';

// Numera las preguntas del editor para que sus ids no se repitan.
let questionSeq = 0;

export function lessonEditor(lesson, onSave) {
  const l = lesson || { type: 'reading', duration_min: 10, questions: [] };
  const qHtml = (q = { options: ['', '', '', ''], correct_index: 0 }) => {
    const n = ++questionSeq;
    return `
    <div class="q-editor"><div class="row"><b>Pregunta</b><span class="spacer"></span><button type="button" class="btn danger sm" data-rmq>Quitar</button></div>
      <div class="field"><input type="text" data-k="question" value="${esc(q.question)}" placeholder="Escribe la pregunta"></div>
      <div class="field"><label for="q-options-${n}">Opciones <span class="hint">(una por línea)</span></label><textarea id="q-options-${n}" data-k="options" rows="4">${esc((q.options || []).join('\n'))}</textarea></div>
      <div class="grid-2"><div class="field"><label for="q-correct-${n}">N.º de la opción correcta</label><input id="q-correct-${n}" type="number" min="1" data-k="correct" value="${(q.correct_index ?? 0) + 1}"></div>
      <div class="field"><label for="q-explanation-${n}">Explicación</label><input id="q-explanation-${n}" type="text" data-k="explanation" value="${esc(q.explanation)}"></div></div></div>`;
  };
  const form = modal({
    title: lesson ? 'Editar lección' : 'Nueva lección', wide: true, submitLabel: 'Guardar lección',
    body: `<div class="grid-2">
        <div class="field"><label for="lesson-title">Título</label><input id="lesson-title" type="text" name="title" value="${esc(l.title)}" required></div>
        <div class="grid-2"><div class="field"><label for="lesson-type">Tipo</label><select id="lesson-type" name="type">${Object.entries(TYPE_LABEL).map(([k, v]) => `<option value="${k}" ${l.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="field"><label for="lesson-duration">Duración (min)</label><input id="lesson-duration" type="number" name="duration_min" min="1" value="${l.duration_min}"></div></div></div>
      <div class="field" data-show="video"><label for="lesson-video-url">URL del video <span class="hint">(YouTube, Vimeo o .mp4)</span></label><input id="lesson-video-url" type="url" name="video_url" value="${esc(l.video_url)}" placeholder="https://"></div>
      <div class="field"><label for="lesson-content">Contenido <span class="hint">(markdown simple: # título, **negrita**, - listas, \`\`\` código)</span></label><textarea id="lesson-content" name="content" rows="10">${esc(l.content)}</textarea></div>
      <div data-show="quiz"><h3>Preguntas del quiz</h3><div id="qs">${(l.questions || []).map(qHtml).join('')}</div>
        <button type="button" class="btn secondary sm" id="add-q">+ Agregar pregunta</button></div>`,
    onSubmit: async (f) => {
      const data = formData(f);
      data.questions = qsa('.q-editor', f).map((box) => ({
        question: qs('[data-k=question]', box).value,
        options: qs('[data-k=options]', box).value.split('\n').map((s) => s.trim()).filter(Boolean),
        correct_index: Number(qs('[data-k=correct]', box).value) - 1,
        explanation: qs('[data-k=explanation]', box).value,
      }));
      await onSave(data);
    },
  });
  const sync = () => qsa('[data-show]', form).forEach((el) => (el.style.display = form.type.value === el.dataset.show ? '' : 'none'));
  form.type.onchange = () => { sync(); if (form.type.value === 'quiz' && !qsa('.q-editor', form).length) qs('#add-q', form).click(); };
  const bindRm = () => qsa('[data-rmq]', form).forEach((b) => (b.onclick = () => b.closest('.q-editor').remove()));
  qs('#add-q', form).onclick = () => { qs('#qs', form).insertAdjacentHTML('beforeend', qHtml()); bindRm(); };
  bindRm(); sync();
}
export function respFormBody(r = {}) {
  return `<div class="field"><label for="resp-title">Título</label><input id="resp-title" type="text" name="title" value="${esc(r.title)}" required></div>
    <div class="field"><label for="resp-description">Descripción y criterios de aprobación <span class="hint">(markdown simple)</span></label><textarea id="resp-description" name="description" rows="8">${esc(r.description)}</textarea></div>
    <div class="field"><label for="resp-deliverable">Entregable esperado</label><textarea id="resp-deliverable" name="deliverable" rows="3">${esc(r.deliverable)}</textarea></div>
    <div class="field"><label for="resp-due-days">Plazo sugerido (días después de terminar el contenido)</label><input id="resp-due-days" type="number" name="due_days" min="1" value="${r.due_days ?? 14}"></div>`;
}
export async function viewCourseEditor(id, tab = 'info') {
  if (!requireLogin()) return;
  const d = await api('GET', `/api/instructor/courses/${id}/full`);
  const c = d.course;
  const tabs = [['info', 'Información'], ['contenido', 'Contenido'], ['responsabilidades', `Responsabilidades (${d.responsibilities.length})`], ['estudiantes', 'Estudiantes']];
  let body = '';
  if (tab === 'info') {
    body = `<form id="course-form" class="card" novalidate>${courseFormBody(c)}<div class="row"><button class="btn">Guardar cambios</button><span class="spacer"></span>
      <button type="button" class="btn danger" id="del-course">Eliminar curso</button></div></form>`;
  } else if (tab === 'contenido') {
    body = `<div class="row" style="margin-bottom:14px"><span class="muted">Organiza módulos y lecciones. Los estudiantes desbloquean las responsabilidades al completar todas las lecciones.</span>
      <span class="spacer"></span><button class="btn" id="add-module">+ Módulo</button></div>
      ${d.modules.map((m, i) => `<div class="editor-module" data-mid="${m.id}">
        <header><span class="badge gray">Módulo ${i + 1}</span><b style="flex:1">${esc(m.title)}</b>
          <button class="icon-btn" data-mmove="-1" title="Subir" aria-label="Subir">${icon('chevron-up')}</button><button class="icon-btn" data-mmove="1" title="Bajar" aria-label="Bajar">${icon('chevron-down')}</button>
          <button class="btn ghost sm" data-medit>Renombrar</button><button class="btn danger sm" data-mdel>Eliminar</button></header>
        ${m.lessons.map((l) => `<div class="editor-lesson" data-lid="${l.id}"><span>${TYPE_ICON[l.type]}</span><span style="flex:1">${esc(l.title)}
          <span class="small muted">· ${TYPE_LABEL[l.type]} · ${l.duration_min} min${l.type === 'quiz' ? ` · ${l.questions.length} preguntas` : ''}</span></span>
          <button class="icon-btn" data-lmove="-1" title="Subir" aria-label="Subir">${icon('chevron-up')}</button><button class="icon-btn" data-lmove="1" title="Bajar" aria-label="Bajar">${icon('chevron-down')}</button>
          <button class="btn ghost sm" data-ledit>Editar</button><button class="btn danger sm" data-ldel>Eliminar</button></div>`).join('')}
        <div class="editor-lesson"><button class="btn secondary sm" data-ladd>+ Lección</button></div></div>`).join('') || '<div class="empty">Agrega tu primer módulo.</div>'}`;
  } else if (tab === 'responsabilidades') {
    body = `<div class="banner info" style="margin-bottom:16px"><span class="big">${icon('target', 28)}</span><div style="flex:1">Las <b>responsabilidades post-ruta</b> se desbloquean cuando el estudiante termina todo el contenido.
      El certificado se emite automáticamente cuando apruebas todas sus entregas. Recomendado: 4–5 responsabilidades.</div>
      <button class="btn" id="add-resp">+ Responsabilidad</button></div>
      <div class="stack">${d.responsibilities.map((r, i) => `<div class="resp-card" data-rid="${r.id}">
        <div class="row" style="align-items:flex-start"><span class="resp-num">${i + 1}</span><div style="flex:1"><h3 style="margin:0">${esc(r.title)}</h3>
          <div class="small muted">Plazo sugerido: ${r.due_days} días</div></div>
          <button class="icon-btn" data-rmove="-1" title="Subir" aria-label="Subir">${icon('chevron-up')}</button><button class="icon-btn" data-rmove="1" title="Bajar" aria-label="Bajar">${icon('chevron-down')}</button>
          <button class="btn ghost sm" data-redit>Editar</button><button class="btn danger sm" data-rdel>Eliminar</button></div>
        <div class="prose small" style="margin-top:10px">${md(r.description)}</div>
        ${r.deliverable ? `<div class="deliverable"><b>${icon('package', 14)} Entregable:</b> ${esc(r.deliverable)}</div>` : ''}</div>`).join('') || '<div class="empty">Sin responsabilidades: el certificado se emitirá al completar el contenido.</div>'}</div>`;
  } else if (tab === 'estudiantes') {
    const students = await api('GET', `/api/instructor/courses/${id}/students`);
    body = `<div class="row" style="margin-bottom:14px"><span class="spacer"></span><button class="btn secondary" id="export-csv">${icon('download')} Exportar CSV</button></div>
      <div class="table-wrap"><table><thead><tr><th>Estudiante</th><th>Inscripción</th><th>Progreso</th><th>Responsabilidades</th><th>Certificado</th></tr></thead>
      <tbody>${students.map((s) => `<tr><td><b>${esc(s.name)}</b><div class="small muted">${esc(s.email)}</div></td><td class="small">${fmtDate(s.enrolled_at)}</td>
        <td style="min-width:160px">${progressBar(s.progress.percent)}<span class="small muted">${s.progress.done}/${s.progress.total} lecciones</span></td>
        <td>${s.responsibilityStats.total ? `<span class="badge ${s.responsibilityStats.approved === s.responsibilityStats.total ? 'ok' : ''}">${s.responsibilityStats.approved}/${s.responsibilityStats.total} aprobadas</span>
          ${s.responsibilityStats.pending ? `<a class="badge err" href="#/revisiones?course=${id}">${s.responsibilityStats.pending} por revisar</a>` : ''}` : '<span class="muted">—</span>'}</td>
        <td>${s.certificate ? `<a href="#/certificado/${s.certificate.code}">${esc(s.certificate.code)}</a>` : '<span class="muted">—</span>'}</td></tr>`).join('')
        || '<tr><td colspan="5" class="muted" style="text-align:center;padding:30px">Aún no hay estudiantes inscritos.</td></tr>'}</tbody></table></div>`;
  }
  $app.innerHTML = `<div class="small"><a class="back" href="#/ensenar">${icon('chevron-left', 14)} Panel del instructor</a></div>
    <div class="row"><h1 style="margin:0">${esc(c.title)}</h1>${c.published ? '<span class="badge ok">Publicado</span>' : '<span class="badge warn">Borrador</span>'}
      <span class="spacer"></span><a class="btn ghost" href="#/curso/${c.id}">Vista del estudiante ${icon('external', 14)}</a></div>
    <nav class="tabs" style="margin-top:16px">${tabs.map(([k, v]) => `<a href="#/ensenar/curso/${id}/${k}" class="${k === tab ? 'active' : ''}">${v}</a>`).join('')}</nav>
    ${body}`;

  const reload = () => viewCourseEditor(id, tab);
  const act = (fn, msg) => async (...args) => { try { await fn(...args); if (msg) toast(msg); reload(); } catch (err) { toast(err.message, 'error'); } };

  if (tab === 'info') {
    qs('#course-form').onsubmit = async (e) => { e.preventDefault(); try { await api('PUT', `/api/courses/${id}`, courseFormValues(e.target)); toast('Curso guardado'); reload(); } catch (err) { toast(err.message, 'error'); } };
    qs('#del-course').onclick = async () => {
      if (!(await confirmDialog('¿Eliminar este curso con todo su contenido, inscripciones y entregas? Esta acción no se puede deshacer.'))) return;
      await api('DELETE', `/api/courses/${id}`); toast('Curso eliminado'); location.hash = '#/ensenar';
    };
  }
  if (tab === 'contenido') {
    qs('#add-module').onclick = () => modal({ title: 'Nuevo módulo', body: '<div class="field"><label for="module-title">Título</label><input id="module-title" type="text" name="title" required></div>',
      onSubmit: async (f) => { await api('POST', `/api/courses/${id}/modules`, formData(f)); toast('Módulo creado'); reload(); } });
    qsa('.editor-module').forEach((box) => {
      const mid = box.dataset.mid; const mod = d.modules.find((m) => String(m.id) === mid);
      qs('[data-medit]', box).onclick = () => modal({ title: 'Renombrar módulo', body: `<div class="field"><label for="module-title">Título</label><input id="module-title" type="text" name="title" value="${esc(mod.title)}" required></div>`,
        onSubmit: async (f) => { await api('PUT', `/api/modules/${mid}`, formData(f)); reload(); } });
      qs('[data-mdel]', box).onclick = async () => { if (await confirmDialog(`¿Eliminar el módulo "${mod.title}" y todas sus lecciones?`)) act(() => api('DELETE', `/api/modules/${mid}`), 'Módulo eliminado')(); };
      qsa('[data-mmove]', box).forEach((b) => (b.onclick = act(() => api('POST', `/api/modules/${mid}/move`, { dir: Number(b.dataset.mmove) }))));
      qs('[data-ladd]', box).onclick = () => lessonEditor(null, async (data) => { await api('POST', `/api/modules/${mid}/lessons`, data); toast('Lección creada'); reload(); });
      qsa('[data-lid]', box).forEach((row) => {
        const lid = row.dataset.lid; const les = mod.lessons.find((l) => String(l.id) === lid);
        qs('[data-ledit]', row).onclick = () => lessonEditor(les, async (data) => { await api('PUT', `/api/lessons/${lid}`, data); toast('Lección guardada'); reload(); });
        qs('[data-ldel]', row).onclick = async () => { if (await confirmDialog(`¿Eliminar la lección "${les.title}"?`)) act(() => api('DELETE', `/api/lessons/${lid}`), 'Lección eliminada')(); };
        qsa('[data-lmove]', row).forEach((b) => (b.onclick = act(() => api('POST', `/api/lessons/${lid}/move`, { dir: Number(b.dataset.lmove) }))));
      });
    });
  }
  if (tab === 'estudiantes') {
    bindCsvExport(qs('#export-csv'), async () => ({
      filename: csvFilename(c.title),
      content: courseProgressCsv(await api('GET', `/api/instructor/courses/${id}/students`)),
    }));
  }
  if (tab === 'responsabilidades') {
    qs('#add-resp').onclick = () => modal({ title: 'Nueva responsabilidad', body: respFormBody(), wide: true,
      onSubmit: async (f) => { await api('POST', `/api/courses/${id}/responsibilities`, formData(f)); toast('Responsabilidad creada'); reload(); } });
    qsa('[data-rid]').forEach((box) => {
      const rid = box.dataset.rid; const r = d.responsibilities.find((x) => String(x.id) === rid);
      qs('[data-redit]', box).onclick = () => modal({ title: 'Editar responsabilidad', body: respFormBody(r), wide: true,
        onSubmit: async (f) => { await api('PUT', `/api/responsibilities/${rid}`, formData(f)); toast('Guardado'); reload(); } });
      qs('[data-rdel]', box).onclick = async () => { if (await confirmDialog(`¿Eliminar "${r.title}"? También se eliminarán las entregas asociadas.`)) act(() => api('DELETE', `/api/responsibilities/${rid}`), 'Eliminada')(); };
      qsa('[data-rmove]', box).forEach((b) => (b.onclick = act(() => api('POST', `/api/responsibilities/${rid}/move`, { dir: Number(b.dataset.rmove) }))));
    });
  }
}
