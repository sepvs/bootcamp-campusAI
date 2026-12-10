// Sección "Reseñas" de la ficha del curso: promedio, lista, formulario propio y moderación.
import { api } from '../core/api.js';
import { confirmDialog, qs, qsa, toast } from '../core/dom.js';
import { fmtDate } from '../core/format.js';
import { esc } from '../core/html.js';
import { icon } from '../core/icons.js';
import { RATING_VALUES, ratingLabel } from '../core/rating.js';

const stars = (n) => `<span class="stars" role="img" aria-label="${n} de 5 estrellas">${RATING_VALUES.map((v) => `<span class="star ${v <= n ? 'on' : ''}">${icon('star', 16)}</span>`).join('')}</span>`;

function reviewItem(r, canManage) {
  return `<li class="review" data-id="${r.id}">
    <div class="row"><b>${esc(r.author)}</b>${r.mine ? '<span class="badge">Tu reseña</span>' : ''}${stars(r.rating)}
      <span class="muted small">${esc(fmtDate(r.created_at))}</span><span class="spacer"></span>
      ${canManage ? `<button class="btn danger sm" data-moderate="${r.id}">${icon('x', 14)} Eliminar</button>` : ''}</div>
    ${r.comment ? `<p class="review-comment">${esc(r.comment)}</p>` : ''}</li>`;
}

function reviewForm(mine) {
  const current = mine ? mine.rating : 0;
  return `<form class="review-form stack" id="review-form">
    <h3>${mine ? 'Edita tu reseña' : 'Califica este curso'}</h3>
    <div class="field"><label id="rating-label">Tu calificación</label>
      <div class="star-picker" role="radiogroup" aria-labelledby="rating-label">${RATING_VALUES.map((v) => `
        <button type="button" class="star-btn ${v <= current ? 'on' : ''}" role="radio" data-value="${v}" aria-checked="${v === current}" aria-label="${v} ${v === 1 ? 'estrella' : 'estrellas'}">${icon('star', 24)}</button>`).join('')}
      </div></div>
    <div class="field"><label for="review-comment">Comentario <span class="hint">(opcional, máximo 1000 caracteres)</span></label>
      <textarea id="review-comment" name="comment" maxlength="1000">${esc(mine ? mine.comment : '')}</textarea></div>
    <div class="row"><button class="btn" type="submit">${mine ? 'Guardar cambios' : 'Publicar reseña'}</button>
      ${mine ? '<button class="btn danger" type="button" id="review-delete">Borrar mi reseña</button>' : ''}</div>
  </form>`;
}

/**
 * Pinta la sección en `box` y vuelve a pintarla tras cada cambio.
 * @param {HTMLElement} box
 * @param {{ id: number }} course
 * @param {{ enrolled: boolean, canManage: boolean, progress: { finished: boolean } }} d  respuesta de GET /api/courses/:id
 */
export async function renderReviews(box, course, d) {
  const data = await api('GET', `/api/courses/${course.id}/reviews`);
  const mine = data.items.find((r) => r.mine) || null;
  const canReview = Boolean(d.enrolled && d.progress?.finished && !d.canManage);
  const refresh = () => renderReviews(box, course, d);
  box.innerHTML = `<h2>Reseñas</h2>
    <div class="row review-summary">${icon('star', 20)} <b>${esc(ratingLabel(data.average, data.count))}</b></div>
    ${canReview ? reviewForm(mine) : ''}
    ${data.items.length ? `<ul class="reviews">${data.items.map((r) => reviewItem(r, d.canManage)).join('')}</ul>` : '<p class="muted">Aún no hay reseñas.</p>'}`;

  let rating = mine ? mine.rating : 0;
  const buttons = qsa('.star-btn', box);
  buttons.forEach((b) => (b.onclick = () => {
    rating = Number(b.dataset.value);
    buttons.forEach((x) => {
      x.classList.toggle('on', Number(x.dataset.value) <= rating);
      x.setAttribute('aria-checked', String(Number(x.dataset.value) === rating));
    });
  }));
  const form = qs('#review-form', box);
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    if (!rating) return toast('Elige de 1 a 5 estrellas', 'error');
    try {
      await api('PUT', `/api/courses/${course.id}/reviews/me`, { rating, comment: qs('#review-comment', box).value.trim() });
      toast(mine ? 'Reseña actualizada' : 'Reseña publicada');
      await refresh();
    } catch (err) { toast(err.message, 'error'); }
  };
  const del = qs('#review-delete', box);
  if (del) del.onclick = async () => {
    if (!(await confirmDialog('¿Borrar tu reseña?'))) return;
    try { await api('DELETE', `/api/courses/${course.id}/reviews/me`); toast('Reseña eliminada'); await refresh(); }
    catch (err) { toast(err.message, 'error'); }
  };
  qsa('[data-moderate]', box).forEach((b) => (b.onclick = async () => {
    if (!(await confirmDialog('¿Eliminar esta reseña? Esta acción no se puede deshacer.'))) return;
    try { await api('DELETE', `/api/reviews/${b.dataset.moderate}`); toast('Reseña eliminada'); await refresh(); }
    catch (err) { toast(err.message, 'error'); }
  }));
}
