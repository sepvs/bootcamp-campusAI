/**
 * Progresión secuencial por módulos.
 * - Backend: regla pura que decide qué módulos están bloqueados (src/domains/learning/helpers.js).
 * - Frontend: navegación que solo LEE `locked` del servidor (public/js/core/progression.js),
 *   sin recalcular la regla.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { firstPendingLesson, isLessonLocked, nextLesson } from '../../public/js/core/progression.js';
import { withModuleLocks } from '../../src/domains/learning/helpers.js';

const mod = (...completed) => ({ lessons: completed.map((c, i) => ({ id: i, completed: c })) });

describe('withModuleLocks (regla del backend)', () => {
  it('el primer módulo nunca está bloqueado, aunque no tenga avance', () => {
    assert.deepEqual(withModuleLocks([mod(0, 0), mod(0)]).map((m) => m.locked), [false, true]);
  });

  it('un módulo se desbloquea cuando todas las lecciones de los anteriores están completas', () => {
    assert.deepEqual(withModuleLocks([mod(1, 1), mod(1, 0), mod(0)]).map((m) => m.locked), [false, false, true]);
  });

  it('basta una lección pendiente en cualquier módulo anterior para bloquear los siguientes', () => {
    assert.deepEqual(withModuleLocks([mod(1, 0), mod(1), mod(1)]).map((m) => m.locked), [false, true, true]);
  });

  it('un módulo sin lecciones no bloquea a los siguientes', () => {
    assert.deepEqual(withModuleLocks([mod(1), mod(), mod(0)]).map((m) => m.locked), [false, false, false]);
  });

  it('acepta completed como booleano o como 0/1 y conserva el resto de los datos del módulo', () => {
    const [first, second] = withModuleLocks([{ id: 7, title: 'A', lessons: [{ id: 1, completed: true }] }, { id: 8, title: 'B', lessons: [] }]);
    assert.deepEqual(first, { id: 7, title: 'A', lessons: [{ id: 1, completed: true }], locked: false });
    assert.equal(second.locked, false);
    assert.equal(second.title, 'B');
  });

  it('una lista vacía devuelve una lista vacía', () => {
    assert.deepEqual(withModuleLocks([]), []);
  });
});

/** Temario tal como lo devuelve GET /api/courses/:id (con `locked` calculado por el servidor). */
const outline = () => [
  { id: 1, locked: false, lessons: [{ id: 11, completed: 1 }, { id: 12, completed: 1 }] },
  { id: 2, locked: false, lessons: [{ id: 21, completed: 1 }, { id: 22, completed: 0 }] },
  { id: 3, locked: true, lessons: [{ id: 31, completed: 0 }] },
];

describe('progression.js (navegación del frontend)', () => {
  it('firstPendingLesson devuelve la primera lección pendiente de un módulo desbloqueado', () => {
    assert.equal(firstPendingLesson(outline()), 22);
  });

  it('firstPendingLesson nunca devuelve una lección de un módulo bloqueado', () => {
    const modules = outline();
    modules[1].lessons[1].completed = 1;
    // Todo lo abierto está hecho y lo pendiente está bloqueado: vuelve a la primera lección.
    assert.equal(firstPendingLesson(modules), 11);
  });

  it('firstPendingLesson obedece a locked del servidor aunque la lección esté pendiente', () => {
    const modules = [
      { id: 1, locked: false, lessons: [{ id: 11, completed: 1 }] },
      { id: 2, locked: true, lessons: [{ id: 21, completed: 0 }] },
    ];
    assert.equal(firstPendingLesson(modules), 11);
  });

  it('firstPendingLesson sin lecciones devuelve undefined', () => {
    assert.equal(firstPendingLesson([]), undefined);
    assert.equal(firstPendingLesson([{ id: 1, locked: false, lessons: [] }]), undefined);
  });

  it('firstPendingLesson trata la ausencia de locked como desbloqueado (gestores y no inscritos)', () => {
    assert.equal(firstPendingLesson([{ id: 1, lessons: [{ id: 11, completed: 1 }] }, { id: 2, lessons: [{ id: 21, completed: 0 }] }]), 21);
  });

  it('isLessonLocked indica si la lección pertenece a un módulo bloqueado', () => {
    assert.equal(isLessonLocked(outline(), 31), true);
    assert.equal(isLessonLocked(outline(), 22), false);
    assert.equal(isLessonLocked(outline(), 999), false);
  });

  it('nextLesson devuelve la lección siguiente del temario (cruzando módulos) y si está bloqueada', () => {
    assert.deepEqual(nextLesson(outline(), 11), { id: 12, locked: false });
    assert.deepEqual(nextLesson(outline(), 12), { id: 21, locked: false });
    assert.deepEqual(nextLesson(outline(), 22), { id: 31, locked: true });
  });

  it('nextLesson devuelve null en la última lección o si la lección no existe', () => {
    assert.equal(nextLesson(outline(), 31), null);
    assert.equal(nextLesson(outline(), 999), null);
  });
});
