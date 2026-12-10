/** Formateo de calificaciones del frontend: módulo puro, se prueba en Node. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { icon } from '../../public/js/core/icons.js';
import { RATING_VALUES, ratingLabel } from '../../public/js/core/rating.js';

describe('ratingLabel (etiqueta de calificación del catálogo)', () => {
  it('muestra el promedio con coma decimal y la cantidad de reseñas', () => {
    assert.equal(ratingLabel(4.3, 12), '4,3 (12 reseñas)');
  });

  it('siempre muestra un decimal', () => {
    assert.equal(ratingLabel(4, 2), '4,0 (2 reseñas)');
  });

  it('usa singular con una sola reseña', () => {
    assert.equal(ratingLabel(5, 1), '5,0 (1 reseña)');
  });

  it('sin reseñas muestra "Sin reseñas"', () => {
    assert.equal(ratingLabel(null, 0), 'Sin reseñas');
    assert.equal(ratingLabel(undefined, undefined), 'Sin reseñas');
    assert.equal(ratingLabel(null, null), 'Sin reseñas');
  });
});

describe('valores de calificación', () => {
  it('son los enteros del 1 al 5', () => {
    assert.deepEqual(RATING_VALUES, [1, 2, 3, 4, 5]);
  });
});

describe('ícono de estrella', () => {
  it('existe el ícono star y es un SVG de trazo', () => {
    const svg = icon('star', 14);
    assert.match(svg, /^<svg /);
    assert.match(svg, /stroke="currentColor"/);
  });
});
