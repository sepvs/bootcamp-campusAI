// Calificaciones de cursos: valores permitidos y etiqueta de texto (módulo puro).
export const RATING_VALUES = [1, 2, 3, 4, 5];

/** '4,3 (12 reseñas)', '5,0 (1 reseña)' o 'Sin reseñas'. */
export function ratingLabel(average, count) {
  if (!count) return 'Sin reseñas';
  const avg = Number(average).toFixed(1).replace('.', ',');
  return `${avg} (${count} ${count === 1 ? 'reseña' : 'reseñas'})`;
}
