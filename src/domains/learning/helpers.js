/** Funciones puras de la progresión secuencial por módulos. */

/** Devuelve los módulos con `locked`: bloqueado si alguna lección de un módulo anterior está pendiente. */
export function withModuleLocks(modules) {
  let pendingBefore = false;
  return modules.map((m) => {
    const locked = pendingBefore;
    if (m.lessons.some((l) => !l.completed)) pendingBefore = true;
    return { ...m, locked };
  });
}
