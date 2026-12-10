import { test } from '@playwright/test';
import { DEMO_USERS, expect } from './helpers/fixtures.js';

test('el estudiante entra por el formulario, llega a "Mi aprendizaje" y conserva la sesión al recargar', async ({ page }) => {
  await page.goto('/#/login');
  await page.getByLabel('Correo').fill(DEMO_USERS.student.email);
  await page.getByLabel('Contraseña').fill(DEMO_USERS.student.password);
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page.getByRole('heading', { name: 'Mi aprendizaje' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mi aprendizaje' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salir' })).toBeVisible();
});
