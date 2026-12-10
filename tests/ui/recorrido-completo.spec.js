// Único spec que hace todo por la interfaz, desde cero. Del seed solo usa la cuenta del administrador.
import { test } from '@playwright/test';
import { DEMO_USERS, expect, unique } from './helpers/fixtures.js';

const newPerson = (role) => {
  const id = unique();
  return { name: `${role} ${id}`, email: `recorrido${id}@test.local`, password: 'password123' };
};

const nav = (page, name) => page.getByRole('banner').getByRole('link', { name });
const toast = (page) => page.getByRole('status');

async function register(page, person) {
  await page.goto('/');
  await nav(page, 'Únete gratis').click();
  await page.getByLabel('Nombre completo').fill(person.name);
  await page.getByLabel('Correo').fill(person.email);
  await page.getByLabel('Contraseña').fill(person.password);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(nav(page, 'Mi aprendizaje')).toBeVisible();
}

async function login(page, person) {
  await page.goto('/');
  await nav(page, 'Iniciar sesión').click();
  await page.getByLabel('Correo').fill(person.email);
  await page.getByLabel('Contraseña').fill(person.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Mi aprendizaje' })).toBeVisible();
}

test('de cero a certificado: registro, curso, aprendizaje, revisión, verificación, reseña y foro', async ({ browser }) => {
  test.setTimeout(90_000);
  const errors = [];
  const contexts = [];
  const openPage = async () => {
    const context = await browser.newContext();
    contexts.push(context);
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    return page;
  };
  const teacherPage = await openPage();
  const studentPage = await openPage();
  const adminPage = await openPage();
  const visitorPage = await openPage();

  const teacher = newPerson('Instructora');
  const student = newPerson('Estudiante');
  const id = unique();
  const course = {
    title: `Ruta desde cero ${id}`,
    module: `Módulo inicial ${id}`,
    reading: `Lectura inicial ${id}`,
    quiz: `Quiz inicial ${id}`,
    responsibility: `Proyecto aplicado ${id}`,
  };

  await test.step('se registran dos personas y el admin convierte a una en instructora', async () => {
    await register(teacherPage, teacher);
    await register(studentPage, student);

    await login(adminPage, DEMO_USERS.admin);
    await nav(adminPage, 'Admin').click();
    await adminPage.getByLabel(`Rol de ${teacher.name}`).selectOption({ label: 'Instructor' });
    await expect(toast(adminPage)).toHaveText('Rol actualizado');

    await teacherPage.reload();
    await expect(nav(teacherPage, 'Enseñar')).toBeVisible();
  });

  await test.step('la instructora crea el curso con módulo, lectura, quiz y responsabilidad, y lo publica', async () => {
    const page = teacherPage;
    const dialog = (name) => page.getByRole('dialog', { name });

    await nav(page, 'Enseñar').click();
    await page.getByRole('button', { name: '+ Nuevo curso' }).click();
    await dialog('Nuevo curso').getByLabel('Título', { exact: true }).fill(course.title);
    await dialog('Nuevo curso').getByLabel('Subtítulo').fill('Creado por completo desde la interfaz');
    await dialog('Nuevo curso').getByRole('button', { name: 'Crear curso' }).click();
    await expect(page.getByRole('heading', { name: course.title })).toBeVisible();

    await page.getByRole('button', { name: '+ Módulo' }).click();
    await dialog('Nuevo módulo').getByLabel('Título').fill(course.module);
    await dialog('Nuevo módulo').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText(course.module)).toBeVisible();

    const lesson = dialog('Nueva lección');
    await page.getByRole('button', { name: '+ Lección' }).click();
    await lesson.getByLabel('Título', { exact: true }).fill(course.reading);
    await lesson.getByLabel('Contenido').fill('Texto de la lectura inicial.');
    await lesson.getByRole('button', { name: 'Guardar lección' }).click();
    await expect(page.getByText(course.reading)).toBeVisible();

    await page.getByRole('button', { name: '+ Lección' }).click();
    await lesson.getByLabel('Título', { exact: true }).fill(course.quiz);
    await lesson.getByLabel('Tipo').selectOption({ label: 'Quiz' });
    await lesson.getByPlaceholder('Escribe la pregunta').fill('¿Qué respuesta es la correcta?');
    await lesson.getByLabel('Opciones').fill('La equivocada\nLa acertada');
    await lesson.getByLabel('N.º de la opción correcta').fill('2');
    await lesson.getByLabel('Explicación').fill('La segunda opción es la acertada.');
    await lesson.getByRole('button', { name: 'Guardar lección' }).click();
    await expect(page.getByText(course.quiz)).toBeVisible();

    await page.getByRole('link', { name: /^Responsabilidades \(/ }).click();
    await page.getByRole('button', { name: '+ Responsabilidad' }).click();
    const responsibility = dialog('Nueva responsabilidad');
    await responsibility.getByLabel('Título', { exact: true }).fill(course.responsibility);
    await responsibility.getByLabel('Descripción y criterios').fill('Aplica lo aprendido en un caso real.');
    await responsibility.getByLabel('Entregable esperado').fill('Un informe breve.');
    await responsibility.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('heading', { name: course.responsibility })).toBeVisible();

    await page.getByRole('link', { name: 'Información' }).click();
    await page.getByRole('checkbox', { name: 'Publicado en el catálogo' }).check();
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByText('Publicado', { exact: true })).toBeVisible();
  });

  const myResponsibility = studentPage.getByRole('article').filter({ hasText: course.responsibility });

  await test.step('la estudiante se inscribe, completa el contenido y entrega la responsabilidad', async () => {
    const page = studentPage;
    await nav(page, 'Explorar').click();
    await page.getByRole('searchbox', { name: 'Buscar cursos' }).fill(course.title);
    await page.getByRole('searchbox', { name: 'Buscar cursos' }).press('Enter');
    await page.getByRole('link').filter({ hasText: course.title }).click();
    await page.getByRole('button', { name: 'Inscribirme gratis' }).click();

    await expect(page.getByRole('heading', { name: course.reading })).toBeVisible();
    await page.getByRole('button', { name: 'Marcar como completada' }).click();

    await expect(page.getByRole('heading', { name: course.quiz })).toBeVisible();
    await page.getByRole('radio', { name: 'La acertada' }).check();
    await page.getByRole('button', { name: 'Enviar respuestas' }).click();
    await expect(page.getByText('Aprobado: 100% (1/1)')).toBeVisible();
    await page.getByRole('link', { name: 'Ver mis responsabilidades' }).click();

    await myResponsibility.getByLabel('Tu entrega').fill('Primera versión del informe con mi caso de uso.');
    await myResponsibility.getByLabel('Enlace').fill('https://example.com/informe');
    await myResponsibility.getByRole('button', { name: 'Enviar entrega' }).click();
    await expect(myResponsibility.getByText('En revisión', { exact: true })).toBeVisible();
  });

  const submission = teacherPage.getByRole('article').filter({ hasText: student.name });

  await test.step('la instructora pide cambios, la estudiante reenvía y la instructora aprueba', async () => {
    const feedback = 'Falta indicar cómo medirás el resultado.';
    await nav(teacherPage, /^Revisiones/).click();
    await submission.getByLabel('Retroalimentación').fill(feedback);
    await submission.getByRole('button', { name: 'Solicitar cambios' }).click();
    await expect(submission).toHaveCount(0);

    await studentPage.reload();
    await expect(myResponsibility.getByText('Requiere cambios', { exact: true })).toBeVisible();
    await expect(myResponsibility.getByText(feedback)).toBeVisible();
    await myResponsibility.getByLabel('Actualizar entrega').fill('Segunda versión: mediré el tiempo ahorrado cada semana.');
    await myResponsibility.getByRole('button', { name: 'Reenviar para revisión' }).click();
    await expect(myResponsibility.getByText('En revisión', { exact: true })).toBeVisible();

    await teacherPage.reload();
    await submission.getByRole('button', { name: 'Aprobar' }).click();
    await expect(submission).toHaveCount(0);
  });

  await test.step('la estudiante abre su certificado y se verifica por código sin sesión', async () => {
    await studentPage.reload();
    await expect(myResponsibility.getByText('Aprobada', { exact: true })).toBeVisible();
    await studentPage.getByRole('link', { name: 'Ver certificado' }).click();
    await expect(studentPage.getByText('Certificado válido')).toBeVisible();
    const code = studentPage.url().split('/certificado/')[1];

    await visitorPage.goto('/');
    await nav(visitorPage, 'Verificar certificado').click();
    await visitorPage.getByPlaceholder('CIA-XXXXXXXXXX').fill(code);
    await visitorPage.getByRole('button', { name: 'Verificar' }).click();
    await expect(visitorPage.getByText('Certificado válido')).toBeVisible();
    await expect(visitorPage.getByText(student.name, { exact: true })).toBeVisible();
    await expect(visitorPage.getByText(course.title, { exact: true })).toBeVisible();
    await expect(nav(visitorPage, 'Iniciar sesión')).toBeVisible();
  });

  await test.step('la estudiante deja una reseña y publica en el foro', async () => {
    const page = studentPage;
    const comment = `Ruta muy clara ${id}`;
    const message = `Terminé la ruta y comparto mi avance ${id}`;
    await nav(page, 'Mi aprendizaje').click();
    await page.getByRole('link', { name: course.title }).click();

    await page.getByRole('radio', { name: '5 estrellas' }).click();
    await page.getByLabel('Comentario').fill(comment);
    await page.getByRole('button', { name: 'Publicar reseña' }).click();
    const review = page.getByRole('listitem').filter({ hasText: comment });
    await expect(review.getByText('Tu reseña')).toBeVisible();
    await expect(review.getByRole('img', { name: '5 de 5 estrellas' })).toBeVisible();

    await page.getByRole('link', { name: 'Foro del curso' }).click();
    await page.getByLabel('Inicia una conversación').fill(message);
    await page.getByRole('button', { name: 'Publicar', exact: true }).click();
    await expect(page.getByText(message)).toBeVisible();
  });

  expect(errors).toEqual([]);
  for (const context of contexts) await context.close();
});
