// Utilidades comunes de los specs: sesión y datos sembrados por la API.
import { expect, request as playwrightRequest } from '@playwright/test';
import { DEMO_USERS } from '../../../src/database/seed/index.js';

export { DEMO_USERS, expect };

let counter = 0;
export const unique = () => `${Date.now().toString(36)}${(counter++).toString(36)}`;

async function ok(response) {
  expect(response.ok(), `${response.url()} respondió ${response.status()}: ${await response.text()}`).toBeTruthy();
  return response.json();
}

export const apiPost = async (api, url, data = {}) => ok(await api.post(url, { data }));
export const apiGet = async (api, url) => ok(await api.get(url));

/** Cliente de la API con sesión propia (no comparte cookies con la página). */
export async function apiAs(baseURL, { email, password }) {
  const api = await playwrightRequest.newContext({ baseURL });
  await apiPost(api, '/api/auth/login', { email, password });
  return api;
}

/** Estudiante nuevo, para que cada prueba sea independiente. */
export async function newStudent(baseURL) {
  const id = unique();
  const user = { name: `Estudiante ${id}`, email: `ui${id}@test.local`, password: 'password123' };
  const api = await playwrightRequest.newContext({ baseURL });
  await apiPost(api, '/api/auth/register', user);
  return { ...user, api };
}

export const reading = (title) => ({ title, type: 'reading', content: `Contenido de ${title}.` });
export const quiz = (title, questions) => ({ title, type: 'quiz', questions });

/** Curso publicado y propio de la prueba, creado por el instructor demo. */
export async function createCourse(baseURL, { lessons, modules, responsibilities = [] }) {
  const api = await apiAs(baseURL, DEMO_USERS.instructor);
  const title = `Curso ${unique()}`;
  const { id } = await apiPost(api, '/api/courses', { title, published: true });
  // Con `modules` (lista de listas de lecciones) se crea un módulo por cada una.
  const created = [];
  for (const [i, group] of (modules || [lessons]).entries()) {
    const module = await apiPost(api, `/api/courses/${id}/modules`, { title: `Módulo de prueba ${i + 1}` });
    for (const lesson of group) {
      created.push({ ...lesson, ...(await apiPost(api, `/api/modules/${module.id}/lessons`, lesson)) });
    }
  }
  const resps = [];
  for (const responsibility of responsibilities) {
    resps.push({ title: responsibility, ...(await apiPost(api, `/api/courses/${id}/responsibilities`, { title: responsibility })) });
  }
  await api.dispose();
  return { id, title, lessons: created, responsibilities: resps };
}

/** Inicia sesión en la página sin pasar por el formulario. */
export async function loginPage(page, { email, password }) {
  await apiPost(page.request, '/api/auth/login', { email, password });
}
