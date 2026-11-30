import assert from 'node:assert/strict';
import { test } from 'node:test';
import { xifres } from './dades-xifres.ts';
import { pagines } from './pagines.ts';

test('cada xifra és d’una pàgina que existeix', () => {
  const rutes = new Set(pagines.map((p) => p.ruta));
  for (const ruta of Object.keys(xifres)) assert.ok(rutes.has(ruta), ruta);
});

test('cada xifra porta un valor, la font amb l’enllaç i la data', () => {
  for (const [ruta, x] of Object.entries(xifres)) {
    assert.match(x.valor, /\d/, ruta);
    assert.ok(x.font.nom.length > 0, ruta);
    assert.match(x.font.url, /^https:\/\//, ruta);
    assert.match(x.font.dia, /^\d{4}-\d{2}-\d{2}/, ruta);
  }
});
