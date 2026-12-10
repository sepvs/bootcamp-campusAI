/** Reglas de estilo que evitan regresiones de maquetación. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';

const css = fs.readFileSync(new URL('../../public/styles.css', import.meta.url), 'utf8');
const mobile = css.match(/@media \(max-width: 900px\) \{([\s\S]*?)\n\}/)[1];

describe('barra superior en pantallas pequeñas', () => {
  for (const selector of ['.topbar-inner', '.nav']) {
    it(`${selector} pasa a varias líneas en lugar de cortarse`, () => {
      assert.match(mobile, new RegExp(`\\${selector}\\s*\\{[^}]*flex-wrap:\\s*wrap`));
    });
  }
});

describe('contenido ancho en pantallas pequeñas', () => {
  it('las filas del editor de contenido pasan a varias líneas', () => {
    assert.match(mobile, /\.editor-module > header, \.editor-lesson\s*\{[^}]*flex-wrap:\s*wrap/);
  });
  it('un enlace largo en una entrega se parte en lugar de ensanchar la página', () => {
    assert.match(css, /\.resp-card a\s*\{[^}]*overflow-wrap:\s*anywhere/);
  });
});
