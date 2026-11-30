import assert from 'node:assert/strict';
import { test } from 'node:test';
import { termini, trams } from './termini.ts';

test('compta les files de cada tram de dies, amb els quatre trams encara que siguin zero', () => {
  const finals = [
    '2026-11-30',
    '2026-11-30',
    '2026-12-01',
    '2026-12-07',
    '2026-12-08',
    '2026-12-31',
  ];
  assert.deepEqual(trams(finals, '2026-11-30'), [
    { nom: 'Avui', n: 2 },
    { nom: 'D’1 a 7 dies', n: 2 },
    { nom: 'De 8 a 31 dies', n: 2 },
    { nom: 'Més de 31 dies', n: 0 },
  ]);
});

test('les files sense data i les que ja han passat van a part, i no es perd cap fila', () => {
  const finals = ['2026-11-29', null, null, '2027-01-01'];
  const t = trams(finals, '2026-11-30');
  assert.deepEqual(t.slice(3), [
    { nom: 'Més de 31 dies', n: 1 },
    { nom: 'La data ja ha passat', n: 1 },
    { nom: 'La font no dona la data final', n: 2 },
  ]);
  assert.equal(
    t.reduce((suma, x) => suma + x.n, 0),
    finals.length,
  );
});

test('el termini d’una fila diu la data sense l’any si és el d’avui, i l’hora si la font la dona', () => {
  assert.deepEqual(termini('2026-12-31', '14:00', null, '2026-11-30'), {
    falta: 'Queden 31 dies',
    aviat: false,
    fins: true,
    text: '31 de desembre a les 14:00',
  });
  assert.deepEqual(termini(null, null, 'Obert permanentment', '2026-11-30'), {
    falta: null,
    aviat: false,
    fins: false,
    text: 'Obert permanentment',
  });
});
