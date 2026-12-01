// Proves amb noms, llocs i sous inventats, amb la forma que tenen a les relacions de la font.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  delDarrerAny,
  departamentNet,
  llocLlegible,
  nomDeLaFont,
  nomLlegible,
  paraulesPropies,
  perSou,
  perTram,
  quantsPerDepartament,
} from './carrecs.ts';

test('escriu el nom amb el nom davant i els cognoms en minúscula', () => {
  assert.equal(nomLlegible('PROVA EXEMPLE, FULANA'), 'Fulana Prova Exemple');
  assert.equal(nomLlegible('DE LA PROVA GIL, MA. JOSEP'), 'Ma. Josep de la Prova Gil');
  assert.equal(nomLlegible("D'EXEMPLE PROVA, JOAN-MARIA"), "Joan-Maria d'Exemple Prova");
  // Sense coma no se sap on comença el nom, i l'ordre es deixa com el de la font.
  assert.equal(nomLlegible('PROVA EXEMPLE FULANA'), 'Prova Exemple Fulana');
});

test('un nom «N/A» de la font és un lloc sense nom', () => {
  assert.equal(nomDeLaFont('N/A'), null);
  assert.equal(nomDeLaFont('PROVA PROVA, FULANA'), 'PROVA PROVA, FULANA');
});

test('torna la majúscula als noms propis d’un lloc escrit en majúscules', () => {
  const propies = paraulesPropies(["Departament d'Economia i Finances", 'Departament de Salut']);
  assert.equal(
    llocLlegible("SECRETARI/ÀRIA  GENERAL D'ECONOMIA I FINANCES", propies),
    "Secretari/ària general d'Economia i Finances",
  );
  assert.equal(
    llocLlegible('PRESIDENT DE LA GENERALITAT DE CATALUNYA', propies),
    'President de la Generalitat de Catalunya',
  );
  // Un lloc que la font ja escriu en minúscules es deixa com és.
  assert.equal(llocLlegible('Director/a de Salut', propies), 'Director/a de Salut');
});

test('un departament escrit de dues maneres és el mateix', () => {
  assert.equal(
    departamentNet('Departament d’Agricultura'),
    departamentNet("Departament d'Agricultura"),
  );
  assert.equal(
    departamentNet('Departament de Justícia I Qualitat Democràtica'),
    'Departament de Justícia i Qualitat Democràtica',
  );
});

test('compta quantes persones cobren cada sou, del més alt al més baix', () => {
  assert.deepEqual(perSou([99_345.92, 130_049.1, 99_345.92]), [
    { sou: 130_049.1, n: 1 },
    { sou: 99_345.92, n: 2 },
  ]);
});

test('reparteix els sous en trams, amb els que no tenen sou fix a part', () => {
  assert.deepEqual(
    perTram([0, 59_999, 60_000, 99_345.92, 120_000, 130_000]).map((t) => [t.nom, t.n]),
    [
      ['Sense sou fix', 1],
      ['Menys de 60.000 €', 1],
      ['De 60.000 € a 80.000 €', 1],
      ['De 80.000 € a 100.000 €', 1],
      ['De 100.000 € a 120.000 €', 0],
      ['120.000 € o més', 2],
    ],
  );
});

test('compta de més a menys i, si empaten, per ordre alfabètic', () => {
  assert.deepEqual(quantsPerDepartament(['Salut', 'Cultura', 'Salut', 'Cultura', 'Acció']), [
    { departament: 'Cultura', n: 2 },
    { departament: 'Salut', n: 2 },
    { departament: 'Acció', n: 1 },
  ]);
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
