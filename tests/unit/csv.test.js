/** Contenido de los CSV de progreso que se descargan desde la interfaz. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { courseProgressCsv, csvFilename, generalProgressCsv, toCsv } from '../../public/js/core/csv.js';

const BOM = '\uFEFF';
const lines = (csv) => csv.replace(BOM, '').split('\r\n').filter(Boolean);

const student = (over = {}) => ({
  name: 'Ana Pérez',
  email: 'ana@test.local',
  enrolled_at: '2026-03-05 14:20:00',
  progress: { done: 1, total: 4, percent: 25, finished: false },
  responsibilityStats: { total: 2, approved: 1, pending: 1 },
  certificate: null,
  ...over,
});

describe('formato CSV', () => {
  it('separa con comas, termina cada fila con CRLF y marca UTF-8 para que se lean las tildes', () => {
    assert.equal(toCsv([['a', 'b'], [1, 0]]), `${BOM}a,b\r\n1,0\r\n`);
  });

  it('encierra entre comillas los valores con comas, comillas o saltos de línea', () => {
    assert.equal(toCsv([['Pérez, Ana', 'dijo "hola"', 'uno\ndos']]), `${BOM}"Pérez, Ana","dijo ""hola""","uno\ndos"\r\n`);
  });

  it('deja vacíos los valores ausentes', () => {
    assert.equal(toCsv([[null, undefined, 'x']]), `${BOM},,x\r\n`);
  });

  it('un texto que parece fórmula no se ejecuta al abrirlo en una hoja de cálculo', () => {
    for (const value of ['=1+1', '+57', '-2', '@SUM(A1)', '\tx']) {
      assert.ok(toCsv([[value]]).startsWith(`${BOM}'${value}`) || toCsv([[value]]).startsWith(`${BOM}"'${value}`), value);
    }
  });
});

describe('progreso de los estudiantes de un curso', () => {
  it('tiene encabezado y una fila por estudiante con su avance', () => {
    const csv = courseProgressCsv([
      student(),
      student({ name: 'Luis', email: 'luis@test.local', progress: { done: 4, total: 4, percent: 100 }, responsibilityStats: { total: 2, approved: 2, pending: 0 }, certificate: { code: 'CIA-ABC123' } }),
    ]);
    assert.deepEqual(lines(csv), [
      'Estudiante,Correo,Fecha de inscripción,Lecciones completadas,Lecciones totales,Progreso (%),Responsabilidades aprobadas,Responsabilidades totales,Entregas por revisar,Certificado',
      'Ana Pérez,ana@test.local,2026-03-05,1,4,25,1,2,1,',
      'Luis,luis@test.local,2026-03-05,4,4,100,2,2,0,CIA-ABC123',
    ]);
  });

  it('la fecha de inscripción es la del día local, la misma que se ve en pantalla', () => {
    // Se guarda en UTC: cerca de medianoche el día local puede ser otro.
    for (const stored of ['2026-03-05 00:30:00', '2026-03-05 23:30:00']) {
      const local = new Date(`${stored.replace(' ', 'T')}Z`);
      const expected = [local.getFullYear(), local.getMonth() + 1, local.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
      assert.equal(lines(courseProgressCsv([student({ enrolled_at: stored })]))[1].split(',')[2], expected);
    }
  });

  it('sin inscritos entrega solo el encabezado', () => {
    assert.equal(lines(courseProgressCsv([])).length, 1);
  });
});

describe('progreso general de los cursos', () => {
  it('resume cada curso con inscritos, promedio, terminados, certificados y pendientes', () => {
    const csv = generalProgressCsv([
      {
        title: 'Curso A',
        instructor_name: 'Marta',
        published: 1,
        students: [
          student({ progress: { done: 1, total: 3, percent: 33, finished: false } }),
          student({ progress: { done: 3, total: 3, percent: 100, finished: true }, certificate: { code: 'CIA-1' }, responsibilityStats: { total: 2, approved: 2, pending: 0 } }),
        ],
      },
      { title: 'Borrador', instructor_name: 'Juan', published: 0, students: [] },
    ]);
    assert.deepEqual(lines(csv), [
      'Curso,Instructor,Estado,Inscritos,Progreso promedio (%),Contenido terminado,Certificados,Entregas por revisar',
      'Curso A,Marta,Publicado,2,67,1,1,1',
      'Borrador,Juan,Borrador,0,0,0,0,0',
    ]);
  });
});

describe('nombre del archivo', () => {
  it('usa un nombre sin tildes ni símbolos y la fecha', () => {
    assert.equal(csvFilename('Python: análisis de datos!', new Date(2026, 2, 5)), 'progreso-python-analisis-de-datos-2026-03-05.csv');
  });

  it('si el título no deja letras, queda el nombre genérico', () => {
    assert.equal(csvFilename('???', new Date(2026, 11, 31)), 'progreso-2026-12-31.csv');
  });
});
