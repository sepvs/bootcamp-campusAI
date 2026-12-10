// Vista: viewLearn
import { api } from '../core/api.js';
import { $app, qs, qsa, toast } from '../core/dom.js';
import { TYPE_ICON, TYPE_LABEL, progressBar } from '../core/format.js';
import { esc } from '../core/html.js';
import { md, videoEmbed } from '../core/markdown.js';
import { requireLogin } from '../core/session.js';
import { firstPendingLesson, isLessonLocked, nextLesson } from '../core/progression.js';
import { icon } from '../core/icons.js';

export async function viewLearn(courseId, lessonId) {
  if (!requireLogin()) return;
  const d = await api('GET', `/api/courses/${courseId}`);
  if (!d.enrolled && !d.canManage) { location.hash = `#/curso/${courseId}`; return; }
  const flat = d.modules.flatMap((m) => m.lessons);
  if (!flat.length) { $app.innerHTML = '<div class="empty">Este curso aún no tiene lecciones.</div>'; return; }
  const currentId = Number(lessonId) || firstPendingLesson(d.modules);
  const idx = flat.findIndex((l) => l.id === currentId);
  if (idx < 0) { location.hash = `#/aprender/${courseId}/${flat[0].id}`; return; }
  let ld;
  try { ld = await api('GET', `/api/lessons/${currentId}`); } catch (err) {
    toast(err.message, 'error');
    const target = firstPendingLesson(d.modules);
    if (isLessonLocked(d.modules, currentId) && target !== currentId) location.hash = `#/aprender/${courseId}/${target}`;
    else $app.innerHTML = `<div class="empty">${esc(err.message)}</div>`;
    return;
  }
  const L = ld.lesson; const prev = flat[idx - 1]; const next = flat[idx + 1];
  const nextLocked = !!nextLesson(d.modules, currentId)?.locked;
  const lessonBody = (L.content || '').replace(/^\s*#\s+(.+)\r?\n+/, (all, t) => (t.trim() === L.title.trim() ? '' : all));
  const p = d.progress || { percent: 0, finished: false };

  const finishedBanner = p.finished && d.responsibilities.length ? `
    <div class="banner ok" style="margin-bottom:20px"><span class="big">${icon('award', 28)}</span><div style="flex:1"><b>¡Completaste todo el flujo de IA!</b>
      <div class="small">Ahora tienes ${d.responsibilities.length} responsabilidades por cumplir para obtener tu certificado.</div></div>
      <a class="btn ok" href="#/curso/${courseId}/responsabilidades">Ver mis responsabilidades</a></div>` : '';

  let body = '';
  if (L.type === 'quiz') {
    body = `<div class="banner info" style="margin-bottom:18px"><div>Responde todas las preguntas. Necesitas <b>${ld.passScore}%</b> para aprobar.
      ${ld.attempts ? ` Mejor puntaje: <b>${ld.bestScore}%</b> en ${ld.attempts} intento(s).` : ''}</div></div>
      ${lessonBody ? `<div class="prose">${md(lessonBody)}</div>` : ''}
      <form id="quiz" novalidate>${ld.questions.map((q, i) => `
        <div class="quiz-q" data-q="${i}"><h4>${i + 1}. ${esc(q.question)}</h4>
          ${q.options.map((o, j) => `<label class="quiz-opt"><input type="radio" name="q${i}" value="${j}"> ${esc(o)}</label>`).join('')}
          <div class="explain" hidden></div></div>`).join('')}
        <div class="row"><button class="btn" id="quiz-submit">Enviar respuestas</button><span id="quiz-result"></span></div>
      </form>`;
  } else {
    body = `${L.type === 'video' ? videoEmbed(L.video_url) : ''}<div class="prose">${md(lessonBody)}</div>`;
  }

  $app.innerHTML = `<div class="learn">
    <aside class="outline">
      <div class="outline-head"><a href="#/curso/${courseId}" class="small back">${icon('chevron-left', 14)} ${esc(d.course.title)}</a>
        <div style="margin-top:8px">${progressBar(p.percent)}</div><div class="small muted">${p.percent}% completado</div></div>
      ${d.modules.map((m, i) => `<h4>${m.locked ? `${icon('lock', 14)} ` : ''}Módulo ${i + 1} · ${esc(m.title)}</h4>${m.lessons.map((l) => m.locked ? `
        <span class="lesson-locked" aria-disabled="true"><span class="check plain">${icon('lock', 12)}</span>
          <span style="flex:1">${esc(l.title)}</span><span class="small muted">${TYPE_ICON[l.type]}</span></span>` : `
        <a href="#/aprender/${courseId}/${l.id}" class="${l.id === currentId ? 'current' : ''}"><span class="check ${l.completed ? 'done' : ''}">${l.completed ? icon('check', 12) : ''}</span>
          <span style="flex:1">${esc(l.title)}</span><span class="small muted">${TYPE_ICON[l.type]}</span></a>`).join('')}`).join('')}
      ${d.responsibilities.length ? `<h4>Después de la ruta</h4><a href="#/curso/${courseId}/responsabilidades"><span class="check plain">${icon(p.finished ? 'unlock' : 'lock', 14)}</span><span style="flex:1">Responsabilidades post-ruta</span></a>` : ''}
      <h4>Comunidad</h4><a href="#/curso/${courseId}/foro"><span class="check plain">${icon('message', 14)}</span>Foro del curso</a>
    </aside>
    <article class="lesson-content">
      ${finishedBanner}
      <div class="row muted small"><span>${TYPE_ICON[L.type]} ${TYPE_LABEL[L.type]}</span><span>· ${L.duration_min} min</span>
        ${ld.completed ? '<span class="badge ok">Completada</span>' : ''}</div>
      <h1 style="margin-top:6px">${esc(L.title)}</h1>
      ${body}
      <div class="lesson-nav">
        ${prev ? `<a class="btn ghost" href="#/aprender/${courseId}/${prev.id}">${icon('chevron-left')} Anterior</a>` : '<span></span>'}
        <div class="row">
          ${L.type !== 'quiz' && !ld.completed && d.enrolled ? `<button class="btn ok" id="complete">${icon('check')} Marcar como completada</button>` : ''}
          ${next ? (nextLocked ? `<button class="btn" id="next-locked">Siguiente ${icon('lock')}</button>` : `<a class="btn" href="#/aprender/${courseId}/${next.id}">Siguiente ${icon('chevron-right')}</a>`) : (d.responsibilities.length ? `<a class="btn" href="#/curso/${courseId}/responsabilidades">Ir a responsabilidades ${icon('chevron-right')}</a>` : '')}
        </div>
      </div>
    </article></div>`;

  const nl = qs('#next-locked');
  if (nl) nl.onclick = () => toast('Completa el módulo anterior para desbloquear la siguiente lección', 'error');

  // Decide con el temario fresco del servidor: al terminar un módulo, el siguiente se desbloquea.
  // `from` es la pantalla donde se pidió avanzar: si ya se pasó a otra, no se hace nada.
  const goNext = async (finished, from) => {
    if (location.hash !== from) return;
    if (finished) { viewLearn(courseId, L.id); return; }
    const fresh = await api('GET', `/api/courses/${courseId}`);
    if (location.hash !== from) return;
    const n = nextLesson(fresh.modules, L.id);
    if (n && !n.locked) location.hash = `#/aprender/${courseId}/${n.id}`; else viewLearn(courseId, L.id);
  };

  const cb = qs('#complete');
  if (cb) cb.onclick = async () => {
    const clickedAt = location.hash;
    try {
      const r = await api('POST', `/api/lessons/${L.id}/complete`);
      toast(r.progress.finished ? '¡Completaste todo el contenido!' : 'Lección completada');
      await goNext(r.progress.finished, clickedAt);
    } catch (err) { toast(err.message, 'error'); }
  };

  const quiz = qs('#quiz');
  if (quiz) quiz.onsubmit = async (e) => {
    e.preventDefault();
    const answers = ld.questions.map((_, i) => { const c = qs(`input[name=q${i}]:checked`, quiz); return c ? Number(c.value) : null; });
    if (answers.some((a) => a === null)) { toast('Responde todas las preguntas', 'error'); return; }
    const submittedAt = location.hash;
    try {
      const r = await api('POST', `/api/lessons/${L.id}/quiz`, { answers });
      r.results.forEach((res, i) => {
        const box = qs(`[data-q="${i}"]`, quiz);
        qsa('.quiz-opt', box).forEach((opt, j) => {
          opt.classList.remove('right', 'wrong');
          if (j === res.correct_index) opt.classList.add('right');
          else if (j === answers[i]) opt.classList.add('wrong');
        });
        const ex = qs('.explain', box); ex.hidden = false;
        ex.textContent = `${res.correct ? 'Correcto.' : 'Incorrecto.'} ${res.explanation || ''}`;
      });
      qs('#quiz-result').innerHTML = r.passed
        ? `<span class="badge ok">Aprobado: ${r.score}% (${r.correct}/${r.total})</span>`
        : `<span class="badge err">${r.score}% — necesitas ${r.passScore}%. ¡Inténtalo de nuevo!</span>`;
      qs('#quiz-submit').textContent = 'Reintentar';
      if (r.passed) {
        toast(r.progress.finished ? '¡Completaste todo el contenido!' : '¡Quiz aprobado!');
        setTimeout(() => goNext(r.progress.finished, submittedAt).catch((e) => toast(e.message, 'error')), 1800);
      }
    } catch (err) { toast(err.message, 'error'); }
  };
}
