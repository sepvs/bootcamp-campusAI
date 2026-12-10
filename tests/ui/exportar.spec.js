import { readFile } from 'node:fs/promises';
import { test } from '@playwright/test';
import { apiPost, createCourse, DEMO_USERS, expect, loginPage, newStudent, reading } from './helpers/fixtures.js';

const COURSE_BUTTON = 'Exportar CSV';
const GENERAL_BUTTON = 'Exportar progreso de cursos (CSV)';

/** Curso de dos lecturas con un estudiante que completó una. */
async function courseWithProgress(baseURL) {
  const course = await createCourse(baseURL, { lessons: [reading('Lectura uno'), reading('Lectura dos')] });
  const student = await newStudent(baseURL);
  await apiPost(student.api, `/api/courses/${course.id}/enroll`);
  await apiPost(student.api, `/api/lessons/${course.lessons[0].id}/complete`);
  return { course, student };
}

async function download(page, button) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: button, exact: true }).click();
  const file = await pending;
  return { name: file.suggestedFilename(), text: await readFile(await file.path(), 'utf8') };
}

for (const role of ['instructor', 'admin']) {
  test(`el ${role} descarga el progreso de los estudiantes de un curso`, async ({ page, baseURL }) => {
    const { course, student } = await courseWithProgress(baseURL);
    await loginPage(page, DEMO_USERS[role]);
    await page.goto(`/#/ensenar/curso/${course.id}/estudiantes`);

    const file = await download(page, COURSE_BUTTON);

    expect(file.name).toMatch(new RegExp(`^progreso-${course.title.toLowerCase().replace(' ', '-')}-\\d{4}-\\d{2}-\\d{2}\\.csv$`));
    expect(file.text).toContain('Estudiante,Correo,');
    expect(file.text).toMatch(new RegExp(`${student.name},${student.email},\\d{4}-\\d{2}-\\d{2},1,2,50,0,0,0,`));
  });
}

test('el admin descarga el progreso general de los cursos', async ({ page, baseURL }) => {
  const { course } = await courseWithProgress(baseURL);
  await loginPage(page, DEMO_USERS.admin);
  await page.goto('/#/admin');

  const file = await download(page, GENERAL_BUTTON);

  expect(file.name).toMatch(/^progreso-cursos-\d{4}-\d{2}-\d{2}\.csv$/);
  expect(file.text).toContain('Curso,Instructor,Estado,');
  expect(file.text).toMatch(new RegExp(`${course.title},[^,\r\n]+,Publicado,1,50,0,0,0`));
  expect(file.text).toContain('Ruta de Inteligencia Artificial Aplicada');
});

test('un estudiante no puede exportar el progreso', async ({ page, baseURL }) => {
  const { course, student } = await courseWithProgress(baseURL);
  await loginPage(page, student);

  const rejected = page.waitForResponse((r) => new URL(r.url()).pathname === `/api/instructor/courses/${course.id}/full`);
  await page.goto(`/#/ensenar/curso/${course.id}/estudiantes`);
  expect((await rejected).status()).toBe(403);
  await expect(page.getByRole('button', { name: COURSE_BUTTON, exact: true })).toHaveCount(0);

  await page.goto('/#/admin');
  await expect(page.getByRole('button', { name: GENERAL_BUTTON })).toHaveCount(0);
});

test('el instructor no puede exportar el progreso general', async ({ page }) => {
  await loginPage(page, DEMO_USERS.instructor);
  await page.goto('/#/admin');

  await expect(page.getByRole('heading', { name: 'Administración' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: GENERAL_BUTTON })).toHaveCount(0);
});
