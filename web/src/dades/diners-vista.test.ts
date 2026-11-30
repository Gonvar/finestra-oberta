import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deCada100, organismes, RESTA, teAbreviatura } from './diners-vista.ts';
import type { contractes } from './contractes.ts';

const part = (clau: string, euros: number) => ({ clau, nom: `Part ${clau}`, euros });
const resta = (n: number) => `Les altres ${n}`;

test('de cada 100 euros: sempre 100 quadres, de més a menys, i les petites juntes al final', () => {
  const grups = deCada100(
    [part('a', 1), part('b', 50), part('c', 2), part('d', 47), part('e', 0)],
    0.05,
    resta,
  );
  assert.deepEqual(
    grups.map((g) => [g.clau, g.quadres]),
    [
      ['b', 50],
      ['d', 47],
      [RESTA, 3],
    ],
  );
  assert.equal(grups[2]!.nom, 'Les altres 2');
  assert.deepEqual(
    grups[2]!.dins.map((p) => p.clau),
    ['c', 'a'],
  );
});

test("l'arrodoniment no fa sumar ni 99 ni 101 quadres", () => {
  const grups = deCada100([part('a', 1), part('b', 1), part('c', 1)], 0, resta);
  assert.deepEqual(
    grups.map((g) => g.quadres),
    [34, 33, 33],
  );
});

test('una sola part petita surt amb el seu nom, no com a «la resta»', () => {
  const grups = deCada100([part('a', 98), part('b', 2)], 0.05, resta);
  assert.deepEqual(
    grups.map((g) => [g.clau, g.nom, g.quadres, g.dins.length]),
    [
      ['a', 'Part a', 98, 0],
      ['b', 'Part b', 2, 0],
    ],
  );
});

test('sense diners no es pot repartir', () => {
  assert.throws(() => deCada100([part('a', 0)], 0.05, resta), /no és positiu/);
});

type Fila = (typeof contractes.files)[number];
const fila = (codi: string, nom: string, inscripcions: number, import_: number): Fila => ({
  ambit: 'Un àmbit',
  organisme_codi: codi,
  organisme: nom,
  procediment: 'Obert',
  inscripcions,
  import: import_,
});

test('els organismes sumen tots els procediments i van de més a menys import', () => {
  const o = organismes([fila('1', 'A', 2, 10), fila('2', 'B', 1, 50), fila('1', 'A', 3, 5)]);
  assert.deepEqual(
    o.map((x) => [x.nom, x.contractes, x.import]),
    [
      ['B', 1, 50],
      ['A', 5, 15],
    ],
  );
});

test('un mateix codi amb dos noms surt dues vegades, com a la font', () => {
  const o = organismes([fila('1', 'Nom vell', 1, 10), fila('1', 'Nom nou', 1, 20)]);
  assert.deepEqual(
    o.map((x) => x.nom),
    ['Nom nou', 'Nom vell'],
  );
});

test('es detecten els noms que la font escurça amb un punt, i no els sencers', () => {
  assert.equal(teAbreviatura('Agricultura, Ramad., Pesca i Alim.'), true);
  assert.equal(teAbreviatura('Territori, Habitatge i Transició Ecol.'), true);
  assert.equal(teAbreviatura('Salut'), false);
  assert.equal(teAbreviatura('Drets Socials i Inclusió'), false);
});
