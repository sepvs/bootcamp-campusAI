import { test } from '@playwright/test';
import { apiPost, createCourse, expect, loginPage, newStudent, quiz, reading } from './helpers/fixtures.js';

const QUESTION = {
  question: '¿Cuánto es dos más dos?',
  options: ['Cinco', 'Cuatro'],
  correct_index: 1,
  explanation: 'La suma de dos y dos es cuatro.',
};

/** Estudiante nuevo, inscrito en un curso propio con las lecciones dadas y con sesión en la página. */
async function enrolledStudent(page, baseURL, lessons) {
  const course = await createCourse(baseURL, { lessons });
  const student = await newStudent(baseURL);
  await apiPost(student.api, `/api/courses/${course.id}/enroll`);
  await loginPage(page, student);
  return course;
}

test('responder mal muestra la retroalimentación y permite reintentar hasta aprobar', async ({ page, baseURL }) => {
  const course = await enrolledStudent(page, baseURL, [quiz('Quiz de sumas', [QUESTION])]);
  await page.goto(`/#/aprender/${course.id}/${course.lessons[0].id}`);

  await page.getByRole('radio', { name: 'Cinco' }).check();
  await page.getByRole('button', { name: 'Enviar respuestas' }).click();

  await expect(page.getByText(`Incorrecto. ${QUESTION.explanation}`)).toBeVisible();
  await expect(page.getByText('0% — necesitas 70%')).toBeVisible();

  await page.getByRole('radio', { name: 'Cuatro' }).check();
  await page.getByRole('button', { name: 'Reintentar' }).click();

  await expect(page.getByText('Aprobado: 100% (1/1)')).toBeVisible();
  // Al aprobar, la lección se vuelve a pintar como completada.
  await expect(page.getByText('Completada', { exact: true })).toBeVisible();
  await expect(page.getByText('100% completado', { exact: true })).toBeVisible();
});

test('el estudiante no recibe la respuesta correcta al abrir un quiz', async ({ page, baseURL }) => {
  const course = await enrolledStudent(page, baseURL, [quiz('Quiz de sumas', [QUESTION])]);
  const lessonId = course.lessons[0].id;
  const lessonResponse = page.waitForResponse((r) => new URL(r.url()).pathname === `/api/lessons/${lessonId}`);

  await page.goto(`/#/aprender/${course.id}/${lessonId}`);
  const body = await (await lessonResponse).text();

  expect(body).toContain(QUESTION.question);
  expect(body).not.toContain('correct_index');
  expect(body).not.toContain(QUESTION.explanation);
});

test('pasar a otra lección justo después de aprobar no devuelve al quiz', async ({ page, baseURL }) => {
  const course = await enrolledStudent(page, baseURL, [quiz('Quiz de sumas', [QUESTION]), reading('Lectura siguiente')]);
  await page.clock.install();
  await page.goto(`/#/aprender/${course.id}/${course.lessons[0].id}`);
  await page.getByRole('radio', { name: 'Cuatro' }).check();
  // Reloj detenido: el refresco automático del quiz solo ocurre cuando la prueba avanza el tiempo.
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await page.getByRole('button', { name: 'Enviar respuestas' }).click();
  await expect(page.getByText('Aprobado: 100% (1/1)')).toBeVisible();

  await page.getByRole('link', { name: 'Siguiente', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Lectura siguiente' })).toBeVisible();

  const reloads = [];
  page.on('request', (r) => { if (new URL(r.url()).pathname === `/api/courses/${course.id}`) reloads.push(r.url()); });
  await page.clock.runFor(2000);
  // Una ida y vuelta al servidor garantiza que ya se registraron las peticiones que disparó el temporizador.
  await page.evaluate(() => fetch('/api/categories').then((r) => r.json()));

  expect(reloads).toEqual([]);
  await expect(page.getByRole('heading', { name: 'Lectura siguiente' })).toBeVisible();
});
