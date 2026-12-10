// CSV de progreso. Funciones puras: no usan document ni window.

const BOM = '﻿'; // Marca UTF-8 para que las hojas de cálculo lean las tildes.
const FORMULA_START = /^[=+\-@\t\r]/;

function csvCell(value) {
  let text = String(value ?? '');
  // Un texto que empieza así se ejecutaría como fórmula al abrir el archivo.
  if (typeof value === 'string' && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export const toCsv = (rows) => BOM + rows.map((row) => `${row.map(csvCell).join(',')}\r\n`).join('');

/** AAAA-MM-DD en la zona horaria local. */
const localDay = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

// La base guarda las fechas en UTC; se muestra el mismo día que en pantalla (fmtDate).
const storedDay = (s) => (s ? localDay(new Date(`${s.replace(' ', 'T')}Z`)) : '');

/** @param {object[]} students respuesta de GET /api/instructor/courses/:id/students */
export function courseProgressCsv(students) {
  return toCsv([
    ['Estudiante', 'Correo', 'Fecha de inscripción', 'Lecciones completadas', 'Lecciones totales', 'Progreso (%)',
      'Responsabilidades aprobadas', 'Responsabilidades totales', 'Entregas por revisar', 'Certificado'],
    ...students.map((s) => [s.name, s.email, storedDay(s.enrolled_at), s.progress.done, s.progress.total, s.progress.percent,
      s.responsibilityStats.approved, s.responsibilityStats.total, s.responsibilityStats.pending, s.certificate?.code]),
  ]);
}

const sum = (list, fn) => list.reduce((total, item) => total + fn(item), 0);

/** @param {object[]} courses cursos de GET /api/instructor/courses con `students` = lista de inscritos */
export function generalProgressCsv(courses) {
  return toCsv([
    ['Curso', 'Instructor', 'Estado', 'Inscritos', 'Progreso promedio (%)', 'Contenido terminado', 'Certificados', 'Entregas por revisar'],
    ...courses.map(({ title, instructor_name: instructor, published, students }) => [
      title, instructor, published ? 'Publicado' : 'Borrador', students.length,
      students.length ? Math.round(sum(students, (s) => s.progress.percent) / students.length) : 0,
      students.filter((s) => s.progress.finished).length,
      students.filter((s) => s.certificate).length,
      sum(students, (s) => s.responsibilityStats.pending),
    ]),
  ]);
}

/** progreso-<título sin tildes ni símbolos>-AAAA-MM-DD.csv, con la fecha local. */
export function csvFilename(title, date = new Date()) {
  const slug = String(title).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${['progreso', slug, localDay(date)].filter(Boolean).join('-')}.csv`;
}
