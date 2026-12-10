import { test } from '@playwright/test';
import { apiPost, createCourse, DEMO_USERS, expect, loginPage, newStudent, reading } from './helpers/fixtures.js';

test('el instructor aprueba una entrega desde "Revisiones" y el estudiante la ve aprobada', async ({ page, browser, baseURL }) => {
  const course = await createCourse(baseURL, { lessons: [reading('Lectura única')], responsibilities: ['Proyecto final'] });
  const student = await newStudent(baseURL);
  await apiPost(student.api, `/api/courses/${course.id}/enroll`);
  await apiPost(student.api, `/api/lessons/${course.lessons[0].id}/complete`);
  await apiPost(student.api, `/api/responsibilities/${course.responsibilities[0].id}/submit`, {
    content: 'Esta es mi entrega con suficiente detalle para revisar.',
  });

  await loginPage(page, DEMO_USERS.instructor);
  await page.goto('/');
  await page.getByRole('banner').getByRole('link', { name: /^Revisiones/ }).click();
  const submission = page.getByRole('article').filter({ hasText: student.name });
  await submission.getByRole('button', { name: 'Aprobar' }).click();

  await expect(page.getByRole('status')).toHaveText('Entrega aprobada');
  await expect(submission).toHaveCount(0);

  const studentContext = await browser.newContext();
  const studentPage = await studentContext.newPage();
  await loginPage(studentPage, student);
  await studentPage.goto(`/#/curso/${course.id}/responsabilidades`);
  const responsibility = studentPage.getByRole('article').filter({ hasText: 'Proyecto final' });
  await expect(responsibility.getByText('Aprobada', { exact: true })).toBeVisible();
  await studentContext.close();
});
