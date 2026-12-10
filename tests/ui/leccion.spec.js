import { test } from '@playwright/test';
import { apiPost, createCourse, expect, loginPage, newStudent, reading } from './helpers/fixtures.js';

test('completar una lectura actualiza el porcentaje de progreso', async ({ page, baseURL }) => {
  const course = await createCourse(baseURL, { lessons: [reading('Primera lectura'), reading('Segunda lectura')] });
  const student = await newStudent(baseURL);
  await apiPost(student.api, `/api/courses/${course.id}/enroll`);
  await loginPage(page, student);

  await page.goto(`/#/aprender/${course.id}/${course.lessons[0].id}`);
  await expect(page.getByText('0% completado', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Marcar como completada' }).click();

  await expect(page.getByRole('heading', { name: 'Segunda lectura' })).toBeVisible();
  await expect(page.getByText('50% completado', { exact: true })).toBeVisible();
});
