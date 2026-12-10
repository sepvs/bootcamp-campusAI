import { test } from '@playwright/test';
import { expect } from './helpers/fixtures.js';

const DEMO_COURSES = ['Ruta de Inteligencia Artificial Aplicada', 'Python para análisis de datos', 'Productividad con asistentes de IA'];

test('la portada carga y el catálogo muestra los tres cursos demo', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Catálogo de cursos' })).toBeVisible();
  for (const title of DEMO_COURSES) await expect(page.getByRole('heading', { name: title })).toBeVisible();
  expect(errors).toEqual([]);
});
