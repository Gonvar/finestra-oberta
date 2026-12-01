import assert from 'node:assert/strict';
import { test } from 'node:test';
import { delDarrerAny, nomDeLaFont, perDepartament, quantsPerDepartament } from './carrecs.ts';

// Files sintètiques, amb només el camp que fa servir l'agrupació.
const files = [
  { departament: 'Departament de Salut', nom: 'b' },
  { departament: 'Departament d’Acció Climàtica', nom: 'a' },
  { departament: 'Departament de Salut', nom: 'c' },
  { departament: 'Departament de Cultura', nom: 'd' },
  { departament: 'Departament de Cultura', nom: 'e' },
];

test('agrupa per departament, en ordre alfabètic, i deixa les files en l’ordre de la font', () => {
  assert.deepEqual(
    perDepartament(files).map((g) => [g.departament, g.files.map((f) => f.nom)]),
    [
      ['Departament d’Acció Climàtica', ['a']],
      ['Departament de Cultura', ['d', 'e']],
      ['Departament de Salut', ['b', 'c']],
    ],
  );
});

test('compta de més a menys i, si empaten, per ordre alfabètic', () => {
  assert.deepEqual(quantsPerDepartament(files), [
    { departament: 'Departament de Cultura', n: 2 },
    { departament: 'Departament de Salut', n: 2 },
    { departament: 'Departament d’Acció Climàtica', n: 1 },
  ]);
});

test('un nom «N/A» de la font és un lloc sense nom', () => {
  assert.equal(nomDeLaFont('N/A'), null);
  assert.equal(nomDeLaFont('PROVA PROVA, FULANA'), 'PROVA PROVA, FULANA');
});

test('dels llocs eventuals, només la relació de l’any més recent', () => {
  const llocs = [
    { any: '2025', codi: '279' },
    { any: '2026', codi: '279' },
    { any: '2026', codi: '280' },
  ];
  assert.deepEqual(delDarrerAny(llocs), {
    any: '2026',
    llocs: [
      { any: '2026', codi: '279' },
      { any: '2026', codi: '280' },
    ],
  });
});
