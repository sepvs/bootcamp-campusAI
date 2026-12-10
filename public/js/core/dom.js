// Utilidades de DOM: selección, toast, modal y formularios.
import { esc } from './html.js';
import { icon } from './icons.js';

export const $app = document.getElementById('app');
export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];
let toastTimer;
export function toast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = `toast show ${type}`;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.className = 'toast'), 3200);
}
export function modal({ title, body, submitLabel = 'Guardar', onSubmit, wide = false }) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal-backdrop"><form class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" ${wide ? 'style="max-width:920px"' : ''} novalidate>
    <header><h3 id="modal-title">${esc(title)}</h3><button type="button" class="icon-btn" data-close aria-label="Cerrar">${icon('x', 18)}</button></header>
    <div class="modal-body">${body}</div>
    <footer><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn" type="submit">${esc(submitLabel)}</button></footer>
  </form></div>`;
  const form = qs('form', root);
  const close = () => (root.innerHTML = '');
  qsa('[data-close]', root).forEach((b) => (b.onclick = close));
  qs('.modal-backdrop', root).addEventListener('mousedown', (e) => { if (e.target.classList.contains('modal-backdrop')) close(); });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = qs('button[type=submit]', form); btn.disabled = true;
    try { await onSubmit(form); close(); } catch (err) { toast(err.message, 'error'); } finally { btn.disabled = false; }
  };
  return form;
}
export function confirmDialog(message) { return Promise.resolve(window.confirm(message)); }
export const formData = (form) => Object.fromEntries(new FormData(form).entries());
