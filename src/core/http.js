/**
 * Capa HTTP: parsea la petición, resuelve el usuario de la sesión, ejecuta
 * el handler de la ruta y traduce errores de dominio a códigos de estado.
 * También sirve los archivos estáticos de public/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { HttpError, NotFoundError, statusFor } from './errors.js';

const MAX_BODY_BYTES = 1_000_000;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json',
};

export const SESSION_COOKIE = 'sid';

export function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) {
      try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* cookie malformada: se ignora */ }
    }
  }
  return out;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) { reject(new HttpError(413, 'Solicitud demasiado grande')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(parsed && typeof parsed === 'object' ? parsed : {});
      } catch {
        reject(new HttpError(400, 'JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(data));
}

function serveStatic(res, publicDir, pathname) {
  let file;
  try { file = path.normalize(path.join(publicDir, decodeURIComponent(pathname))); } catch { res.writeHead(400); return res.end(); }
  if (!file.startsWith(publicDir)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(publicDir, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
  fs.createReadStream(file).pipe(res);
}

/**
 * @param {{router: import('./router.js').Router, resolveUser: (token: string) => object|null, publicDir: string, logger: object}} deps
 * @returns {(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => Promise<void>}
 */
export function createRequestHandler({ router, resolveUser, publicDir, logger }) {
  return async (req, res) => {
    let url;
    try { url = new URL(req.url, 'http://localhost'); } catch { res.writeHead(400); return res.end(); }
    if (!url.pathname.startsWith('/api/')) return serveStatic(res, publicDir, url.pathname);

    try {
      const route = router.match(req.method, url.pathname);
      if (!route) throw new NotFoundError('Ruta no encontrada');
      if (req.method !== 'GET' && !(req.headers['content-type'] || '').includes('application/json')) {
        throw new HttpError(415, 'Se requiere Content-Type: application/json');
      }
      const token = parseCookies(req.headers.cookie)[SESSION_COOKIE] || null;
      const ctx = {
        params: route.params,
        query: url.searchParams,
        body: req.method === 'GET' ? {} : await readJsonBody(req),
        user: token ? resolveUser(token) : null,
        token,
        status: 200,
        setCookie(name, value, { maxAge }) {
          res.setHeader('Set-Cookie', `${name}=${encodeURIComponent(value)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}`);
        },
      };
      const data = await route.handler(ctx);
      sendJson(res, ctx.status, data ?? { ok: true });
    } catch (err) {
      const status = statusFor(err);
      if (status === 500) logger.error(`${req.method} ${url.pathname}`, err);
      sendJson(res, status, { error: status === 500 ? 'Error interno del servidor' : err.message });
    }
  };
}
