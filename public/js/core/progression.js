/** Navegación por el temario: solo lee `locked` del servidor, nunca recalcula la regla. */

export function firstPendingLesson(modules) {
  for (const m of modules) {
    if (m.locked) continue;
    for (const l of m.lessons) if (!l.completed) return l.id;
  }
  return modules.flatMap((m) => m.lessons)[0]?.id;
}

export function isLessonLocked(modules, lessonId) {
  return modules.some((m) => m.locked === true && m.lessons.some((l) => l.id === lessonId));
}

export function nextLesson(modules, lessonId) {
  const flat = modules.flatMap((m) => m.lessons.map((l) => ({ id: l.id, locked: m.locked === true })));
  const i = flat.findIndex((l) => l.id === lessonId);
  return i >= 0 && flat[i + 1] ? flat[i + 1] : null;
}
