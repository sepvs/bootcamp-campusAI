import { test } from '@playwright/test';
import { apiPost, createCourse, expect, loginPage, newStudent, quiz, reading } from './helpers/fixtures.js';

const QUESTION = { question: '¿Cuánto es tres más tres?', options: ['Cinco', 'Seis'], correct_index: 1 };
const LOCKED = 'Completa el módulo anterior para desbloquear';

/** Estudiante nuevo, inscrito en un curso propio con los módulos dados y con sesión en la página. */
async function enrolledStudent(page, baseURL, modules) {
  const course = await createCourse(baseURL, { modules });
  const student = await newStudent(baseURL);
  await apiPost(student.api, `/api/courses/${course.id}/enroll`);
  await loginPage(page, student);
  return course;
}

const heading = (page, name) => page.getByRole('heading', { name });
const link = (page, name) => page.getByRole('link', { name, exact: true });

test('el segundo módulo está bloqueado en el curso, en el temario, en "Siguiente" y por dirección directa', async ({ page, baseURL }) => {
  const course = await enrolledStudent(page, baseURL, [[reading('Base pendiente')], [reading('Tema avanzado')]]);
  const [first, second] = course.lessons;

  await page.goto(`/#/curso/${course.id}`);
  await page.getByText('Módulo de prueba 2').click();
  await expect(page.getByText('Tema avanzado')).toBeVisible();
  await expect(link(page, 'Tema avanzado')).toHaveCount(0);

  await page.goto(`/#/aprender/${course.id}/${first.id}`);
  await expect(heading(page, 'Base pendiente')).toBeVisible();
  await expect(link(page, 'Tema avanzado')).toHaveCount(0);
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(LOCKED);
  await expect(heading(page, 'Base pendiente')).toBeVisible();

  await page.goto(`/#/aprender/${course.id}/${second.id}`);
  await expect(heading(page, 'Base pendiente')).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/aprender/${course.id}/${first.id}$`));
});

test('completar el primer módulo desbloquea el segundo y avanza a él', async ({ page, baseURL }) => {
  const course = await enrolledStudent(page, baseURL, [[reading('Base pendiente')], [reading('Tema avanzado')]]);
  await page.goto(`/#/aprender/${course.id}/${course.lessons[0].id}`);

  await page.getByRole('button', { name: 'Marcar como completada' }).click();

  await expect(heading(page, 'Tema avanzado')).toBeVisible();
  await expect(link(page, 'Tema avanzado')).toBeVisible();
});

test('aprobar el quiz que cierra un módulo avanza solo a la lección desbloqueada', async ({ page, baseURL }) => {
  const course = await enrolledStudent(page, baseURL, [[quiz('Quiz de cierre', [QUESTION])], [reading('Tema avanzado')]]);
  await page.goto(`/#/aprender/${course.id}/${course.lessons[0].id}`);

  await page.getByRole('radio', { name: 'Seis' }).check();
  await page.getByRole('button', { name: 'Enviar respuestas' }).click();

  await expect(page.getByText('Aprobado: 100% (1/1)')).toBeVisible();
  await expect(heading(page, 'Tema avanzado')).toBeVisible();
});

test('cambiar de lección mientras se prepara el avance automático no arrastra a la siguiente', async ({ page, baseURL }) => {
  const course = await enrolledStudent(page, baseURL, [
    [quiz('Quiz de entrada', [QUESTION]), reading('Lectura intermedia'), reading('Lectura elegida')],
  ]);
  await page.goto(`/#/aprender/${course.id}/${course.lessons[0].id}`);
  await page.getByRole('radio', { name: 'Seis' }).check();

  // Se retiene la primera consulta del temario tras aprobar, que es la del avance automático.
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  let requested;
  const advancing = new Promise((resolve) => { requested = resolve; });
  await page.route(`**/api/courses/${course.id}`, async (route) => {
    requested();
    await held;
    await route.continue();
  }, { times: 1 });

  await page.getByRole('button', { name: 'Enviar respuestas' }).click();
  await advancing;
  await link(page, 'Lectura elegida').click();
  await expect(heading(page, 'Lectura elegida')).toBeVisible();

  const answered = page.waitForResponse((r) => new URL(r.url()).pathname === `/api/courses/${course.id}`);
  release();
  await (await answered).finished();
  // Otra ida y vuelta da tiempo a que la vista reaccione a la respuesta retenida.
  await page.evaluate(() => fetch('/api/categories').then((r) => r.json()));

  await expect(page).toHaveURL(new RegExp(`/aprender/${course.id}/${course.lessons[2].id}$`));
  await expect(heading(page, 'Lectura elegida')).toBeVisible();
});
