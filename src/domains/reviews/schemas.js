/** Validación de la entrada de reseñas. */
import { ValidationError } from '../../core/errors.js';
import * as v from '../../core/validation.js';

export const MAX_COMMENT = 1000;

export function parseReviewInput(body) {
  const { rating } = body || {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ValidationError('La calificación debe ser un entero entre 1 y 5');
  }
  return { rating, comment: v.text(body.comment, { field: 'Comentario', max: MAX_COMMENT }) };
}
