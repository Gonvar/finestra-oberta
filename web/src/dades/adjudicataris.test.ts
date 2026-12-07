import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cerca, compacta, paraules, pla, type FilaAdjudicatari } from './adjudicataris.ts';

const fila = (
  organisme: string,
  adjudicatari: string | null,
  inscripcions: number,
  import_: number,
): FilaAdjudicatari => ({
  ambit: 'Un àmbit',
  organisme_codi: organisme === 'Organisme B' ? '2' : '1',
  organisme,
  adjudicatari,
  inscripcions,
  import: import_,
});

const files = [
  fila('Organisme A', 'Zeta Obres, SL', 1, 100),
  fila('Organisme A', 'Àlfa Serveis, SA', 2, 200),
  fila('Organisme A', null, 1, 50),
  fila('Organisme B', 'Zeta Obres, SL', 3, 300),
  fila('Organisme B', 'ZETA OBRES SL', 1, 10),
];

test('compacta: cada nom i cada organisme una vegada, i les files per nom i en l’ordre de la font', () => {
  const c = compacta(files);
  assert.deepEqual(c.noms, ['Àlfa Serveis, SA', 'ZETA OBRES SL', 'Zeta Obres, SL', null]);
  assert.deepEqual(c.organismes, [
    ['Organisme A', 'Un àmbit'],
    ['Organisme B', 'Un àmbit'],
  ]);
  assert.deepEqual(c.files, [
    [0, 0, 2, 200],
    [1, 1, 1, 10],
    [2, 0, 1, 100],
    [2, 1, 3, 300],
    [3, 0, 1, 50],
  ]);
});

test('compacta no ajunta dos noms escrits de manera diferent ni suma entre organismes', () => {
  const c = compacta(files);
  assert.equal(c.files.length, files.length);
  const total = (f: FilaAdjudicatari[]) => f.reduce((s, x) => s + x.import, 0);
  assert.equal(
    c.files.reduce((s, f) => s + f[3], 0),
    total(files),
  );
});

test('un organisme que canvia de nom amb el mateix codi en són dos', () => {
  const c = compacta([fila('Organisme A', 'X', 1, 1), fila('Organisme A (nou)', 'X', 1, 1)]);
  assert.equal(c.organismes.length, 2);
});

test('la cerca troba totes les paraules sense accents ni majúscules', () => {
  const c = compacta(files);
  const plans = c.noms.map((n) => (n === null ? '' : pla(n)));
  assert.deepEqual(
    cerca(c, plans, paraules('zeta obres')!).map((f) => c.noms[f[0]]),
    ['ZETA OBRES SL', 'Zeta Obres, SL', 'Zeta Obres, SL'],
  );
  assert.deepEqual(
    cerca(c, plans, paraules('alfa')!).map((f) => c.noms[f[0]]),
    ['Àlfa Serveis, SA'],
  );
  assert.deepEqual(cerca(c, plans, paraules('cap empresa')!), []);
});

test('amb menys de 3 lletres no es cerca', () => {
  assert.equal(paraules(''), null);
  assert.equal(paraules(' a b '), null);
  assert.deepEqual(paraules('Àl fa'), ['al', 'fa']);
});
