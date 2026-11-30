import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avuiLocal, diesFins, enllac, importEuros, pla, quantFalta } from './format.ts';

test('compta els dies fins al final del termini', () => {
  assert.equal(diesFins('2026-12-31', '2026-11-30'), 31);
  assert.equal(diesFins('2026-11-30', '2026-11-30'), 0);
  assert.equal(diesFins('2027-03-30', '2027-03-27'), 3);
});

test('diu quant falta en paraules, i res més enllà d’un mes', () => {
  assert.equal(quantFalta('2026-11-30', '2026-11-30'), 'Acaba avui');
  assert.equal(quantFalta('2026-12-01', '2026-11-30'), 'Acaba demà');
  assert.equal(quantFalta('2026-12-07', '2026-11-30'), 'Queden 7 dies');
  assert.equal(quantFalta('2026-11-29', '2026-11-30'), 'El termini ja ha acabat');
  assert.equal(quantFalta('2027-06-30', '2026-11-30'), null);
});

test('el dia d’avui és el local, en la forma AAAA-MM-DD', () => {
  assert.equal(avuiLocal(new Date(2026, 0, 5, 23, 30)), '2026-01-05');
});

test('l’import porta cèntims només si en té', () => {
  assert.equal(importEuros(3000).replace(/\s/g, ' '), '3.000 €');
  assert.equal(importEuros(991.2).replace(/\s/g, ' '), '991,20 €');
});

test('enllaça les adreces web i els dominis sols, i deixa la resta com a text', () => {
  assert.deepEqual(enllac('https://dogc.gencat.cat/ca/document?id=1'), {
    href: 'https://dogc.gencat.cat/ca/document?id=1',
    text: 'dogc.gencat.cat',
  });
  assert.deepEqual(enllac('www.alcoletge.cat'), {
    href: 'https://www.alcoletge.cat',
    text: 'alcoletge.cat',
  });
  assert.deepEqual(enllac('JGL'), { href: null, text: 'JGL' });
  assert.deepEqual(enllac('Instància genèrica - Ajuntament de Montmeló'), {
    href: null,
    text: 'Instància genèrica - Ajuntament de Montmeló',
  });
  assert.equal(enllac('(https://www.infosubvenciones.es/x)').href, null);
  assert.equal(enllac('chrome-extension://abc/https://seu.palafrugell.cat/a.pdf').href, null);
  assert.equal(enllac('https://habitatge.barcelona/ca i http://www.bcn.cat/').href, null);
});

test('la cerca no distingeix accents ni majúscules', () => {
  assert.equal(pla('Educació LLEIDA'), 'educacio lleida');
});
