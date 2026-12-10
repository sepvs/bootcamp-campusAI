// Vista: viewLogin, viewRegister, viewProfile
import { api } from '../core/api.js';
import { $app, formData, qs, qsa, toast } from '../core/dom.js';
import { ROLE_LABEL, initials } from '../core/format.js';
import { esc } from '../core/html.js';
import { refreshPending, renderNav, requireLogin, session } from '../core/session.js';
import { icon } from '../core/icons.js';

export function viewLogin(params) {
  const next = params.get('next') || '#/mi-aprendizaje';
  $app.innerHTML = `<div class="auth-box card">
    <h2>Iniciar sesión</h2>
    <form id="f" novalidate>
      <div class="field"><label for="login-email">Correo</label><input id="login-email" type="email" name="email" required autocomplete="email"></div>
      <div class="field"><label for="login-password">Contraseña</label><input id="login-password" type="password" name="password" required autocomplete="current-password"></div>
      <button class="btn block">Entrar</button>
    </form>
    <p class="small muted">¿No tienes cuenta? <a href="#/registro">Regístrate</a></p>
    <div class="demo-accounts"><b>Cuentas de demostración</b>
      <button class="linkish" data-e="estudiante@campusia.local" data-p="Estudiante123!">${icon('graduation', 14)} Estudiante</button>
      <button class="linkish" data-e="instructor@campusia.local" data-p="Instructor123!">${icon('presentation', 14)} Instructor</button>
      <button class="linkish" data-e="admin@campusia.local" data-p="Admin123!">${icon('shield', 14)} Administrador</button>
    </div></div>`;
  const f = qs('#f');
  qsa('.demo-accounts button').forEach((b) => (b.onclick = () => { f.email.value = b.dataset.e; f.password.value = b.dataset.p; f.requestSubmit(); }));
  f.onsubmit = async (e) => {
    e.preventDefault();
    try {
      session.user = (await api('POST', '/api/auth/login', formData(f))).user;
      await refreshPending(); renderNav(); toast(`¡Hola, ${session.user.name}!`);
      location.hash = next;
    } catch (err) { toast(err.message, 'error'); }
  };
}
export function viewRegister() {
  $app.innerHTML = `<div class="auth-box card">
    <h2>Crea tu cuenta</h2>
    <form id="f" novalidate>
      <div class="field"><label for="register-name">Nombre completo</label><input id="register-name" type="text" name="name" required autocomplete="name"></div>
      <div class="field"><label for="register-email">Correo</label><input id="register-email" type="email" name="email" required autocomplete="email"></div>
      <div class="field"><label for="register-password">Contraseña <span class="hint">(mínimo 8 caracteres)</span></label><input id="register-password" type="password" name="password" required autocomplete="new-password"></div>
      <button class="btn block">Crear cuenta</button>
    </form>
    <p class="small muted">¿Ya tienes cuenta? <a href="#/login">Inicia sesión</a></p></div>`;
  qs('#f').onsubmit = async (e) => {
    e.preventDefault();
    try {
      session.user = (await api('POST', '/api/auth/register', formData(e.target))).user;
      renderNav(); toast('¡Cuenta creada! Bienvenido/a a CampusIA'); location.hash = '#/';
    } catch (err) { toast(err.message, 'error'); }
  };
}
export function viewProfile() {
  if (!requireLogin()) return;
  $app.innerHTML = `<div class="auth-box card" style="max-width:520px">
    <div class="row"><span class="avatar" style="width:48px;height:48px">${esc(initials(session.user.name))}</span><div><h2 style="margin:0">${esc(session.user.name)}</h2>
      <div class="muted small">${esc(session.user.email)} · ${ROLE_LABEL[session.user.role]}</div></div></div>
    <form id="f" style="margin-top:20px" novalidate>
      <div class="field"><label for="profile-name">Nombre</label><input id="profile-name" type="text" name="name" value="${esc(session.user.name)}"></div>
      <h3 style="margin-top:20px">Cambiar contraseña <span class="hint small muted">(opcional)</span></h3>
      <div class="field"><label for="profile-current-password">Contraseña actual</label><input id="profile-current-password" type="password" name="current_password" autocomplete="current-password"></div>
      <div class="field"><label for="profile-new-password">Nueva contraseña</label><input id="profile-new-password" type="password" name="new_password" autocomplete="new-password"></div>
      <button class="btn">Guardar cambios</button>
    </form></div>`;
  qs('#f').onsubmit = async (e) => {
    e.preventDefault();
    try { session.user = (await api('PUT', '/api/me', formData(e.target))).user; renderNav(); toast('Perfil actualizado'); viewProfile(); } catch (err) { toast(err.message, 'error'); }
  };
}
