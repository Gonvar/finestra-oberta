// Proves amb noms, llocs i sous inventats, amb la forma que tenen a les relacions de la font.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { textSou } from './carrecs-sou.ts';
import {
  carrec,
  delDarrerAny,
  departamentNet,
  llocLlegible,
  nomDeLaFont,
  nomLlegible,
  paraulesPropies,
  perCarrec,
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
  // Només els noms propis: «Pública» és d'un departament, però «hisenda» no ho és de cap.
  assert.equal(llocLlegible("SECRETARI/ÀRIA D'HISENDA", propies), "Secretari/ària d'hisenda");
  assert.equal(
    llocLlegible('DIRECTOR/A GENERAL DE POLÍTIQUES LGBTI+', propies),
    'Director/a general de polítiques LGBTI+',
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

test('el sou de cada càrrec és el que cobren més persones', () => {
  const p = (lloc: string, retribucio_anual: number) => ({ lloc, retribucio_anual });
  assert.equal(carrec('SECRETARI/ÀRIA GENERAL DE SALUT'), 'Secretari/ària general');
  assert.equal(carrec('SECRETARI/ÀRIA  DE SALUT PÚBLICA'), 'Altres secretaris/àries');
  assert.equal(carrec('ASSESSORIA JURIDICA'), 'Altres càrrecs');
  assert.deepEqual(
    perCarrec([
      p('DIRECTOR/A GENERAL DE PROVES', 99_345.92),
      p('DIRECTOR/A GENERAL D’EXEMPLES', 99_345.92),
      p('DIRECTOR/A GENERAL DE MOSTRES', 103_645.82),
      p('CONSELLER/A DE PROVES', 130_049.1),
      p('ASSESSORIA JURIDICA', 99_345.92),
    ]),
    [
      { carrec: 'Conseller/a', persones: 1, sou: 130_049.1 },
      { carrec: 'Director/a general', persones: 3, sou: 99_345.92 },
      { carrec: 'Altres càrrecs', persones: 1, sou: 99_345.92 },
    ],
  );
});

test('un directiu amb 0 € a la font no té sou fix', () => {
  assert.deepEqual(textSou(0, true), { xifra: 'Sense sou fix', unitat: null });
  assert.equal(textSou(97_396.88, true).unitat, 'fix l’any');
  assert.equal(textSou(99_345.92, false).unitat, 'l’any');
});
