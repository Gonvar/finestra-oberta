import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diccionari, filtra, indexador, opcionsDe } from './filtre.ts';

// Files sintètiques: [nom, valors de la faceta 0, valor de la faceta 1].
type Fila = [string, number[], number];
const files: Fila[] = [
  ['a', [0], 0],
  ['b', [0, 1], 1],
  ['c', [1], 1],
  ['d', [2], 0],
];
const facetes = [(f: Fila) => f[1], (f: Fila) => [f[2]]];
const totes = () => true;

test('sense res triat, es veuen totes i cada opció compta les seves', () => {
  const r = filtra(files, facetes, [3, 2], [null, null], totes);
  assert.deepEqual(
    r.visibles.map((f) => f[0]),
    ['a', 'b', 'c', 'd'],
  );
  assert.deepEqual(r.comptes, [
    [2, 2, 1],
    [2, 2],
  ]);
  assert.deepEqual(r.totals, [4, 4]);
});

test('el número de cada opció diu quantes en quedarien si es triés, amb les altres facetes aplicades', () => {
  const r = filtra(files, facetes, [3, 2], [null, 1], totes);
  assert.deepEqual(
    r.visibles.map((f) => f[0]),
    ['b', 'c'],
  );
  // La faceta 0 compta dins de les que tenen 1 a la faceta 1.
  assert.deepEqual(r.comptes[0], [1, 2, 0]);
  // La faceta 1 no es filtra per ella mateixa: totes hi compten.
  assert.deepEqual(r.comptes[1], [2, 2]);
  assert.deepEqual(r.totals, [2, 4]);
});

test('una fila amb diversos valors entra amb qualsevol d’ells', () => {
  const r = filtra(files, facetes, [3, 2], [1, null], totes);
  assert.deepEqual(
    r.visibles.map((f) => f[0]),
    ['b', 'c'],
  );
});

test('la cerca s’aplica a les files i als recomptes', () => {
  const r = filtra(files, facetes, [3, 2], [null, null], (f) => f[0] !== 'a');
  assert.equal(r.visibles.length, 3);
  assert.deepEqual(r.comptes[0], [1, 2, 1]);
});

test('les opcions van de més a menys files i, si empaten, per ordre alfabètic', () => {
  const opcions = opcionsDe(['Cultura', 'Educació', 'Cultura', 'Atur'], (v) => [v]);
  assert.deepEqual(opcions, [
    { valor: 'Cultura', n: 2 },
    { valor: 'Atur', n: 1 },
    { valor: 'Educació', n: 1 },
  ]);
});

test('una fila que repeteix un valor el compta un cop', () => {
  assert.deepEqual(
    opcionsDe([['x', 'x']], (v) => v),
    [{ valor: 'x', n: 1 }],
  );
});

test('un valor que no és cap opció és un error', () => {
  const index = indexador([{ valor: 'a', n: 1 }]);
  assert.equal(index('a'), 0);
  assert.throws(() => index('b'));
});

test('el diccionari desa cada text un cop', () => {
  const d = diccionari();
  assert.deepEqual([d.de('x'), d.de('y'), d.de('x')], [0, 1, 0]);
  assert.deepEqual(d.valors, ['x', 'y']);
});
