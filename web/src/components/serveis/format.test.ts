import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  adreca,
  avuiLocal,
  dia,
  diaCurt,
  diesFins,
  enllac,
  importEuros,
  pla,
  quantFalta,
  quantesPlaces,
  SENSE_VALOR,
} from './format.ts';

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
    original: null,
  });
  assert.deepEqual(enllac('www.alcoletge.cat'), {
    href: 'https://www.alcoletge.cat',
    text: 'alcoletge.cat',
    original: null,
  });
  assert.deepEqual(enllac('JGL'), { href: null, text: 'JGL', original: null });
  assert.deepEqual(enllac('Instància genèrica - Ajuntament de Montmeló'), {
    href: null,
    text: 'Instància genèrica - Ajuntament de Montmeló',
    original: null,
  });
});

test('treu l’única adreça d’un camp sense espais i en conserva el text original', () => {
  assert.deepEqual(enllac('(https://www.infosubvenciones.es/x/908888)'), {
    href: 'https://www.infosubvenciones.es/x/908888',
    text: 'infosubvenciones.es',
    original: '(https://www.infosubvenciones.es/x/908888)',
  });
  const prefix =
    'chrome-extension://efaidnbmnnnibpcajpcglclefindmkaj/https://seu.palafrugell.cat/a.pdf';
  assert.deepEqual(enllac(prefix), {
    href: 'https://seu.palafrugell.cat/a.pdf',
    text: 'seu.palafrugell.cat',
    original: prefix,
  });
});

test('no enllaça cap camp amb espais, amb dues adreces o amb una adreça sense domini', () => {
  // Una adreça partida per un espai portaria a una pàgina que no existeix.
  assert.equal(
    enllac('https://ebop.diputaciolleida.cat/bop/fitxers /pdf/2016/89/a.pdf').href,
    null,
  );
  assert.equal(enllac('https://habitatge.barcelona/ca i http://www.bcn.cat/').href, null);
  assert.equal(enllac('Inscripció a l’app - https://www.lesfranqueses.cat/a.html').href, null);
  assert.equal(enllac('https://a.cat/x(https://b.cat/y)').href, null);
  assert.deepEqual(enllac('https://'), { href: null, text: 'https://', original: null });
});

test('una adreça que falta es diu com qualsevol altre camp buit', () => {
  assert.deepEqual(adreca(null), { href: null, text: SENSE_VALOR, original: null });
  assert.equal(adreca('www.alcoletge.cat').href, 'https://www.alcoletge.cat');
});

test('les places van en singular només quan n’hi ha una', () => {
  assert.equal(quantesPlaces(1), '1 plaça');
  assert.equal(quantesPlaces(0), '0 places');
  assert.equal(quantesPlaces(1200), '1.200 places');
});

test('la data curta treu l’any només quan és el d’avui', () => {
  assert.equal(diaCurt('2026-12-31', '2026-11-30'), '31 de desembre');
  assert.equal(diaCurt('2027-01-05', '2026-11-30'), dia('2027-01-05'));
});

test('la cerca no distingeix accents ni majúscules', () => {
  assert.equal(pla('Educació LLEIDA'), 'educacio lleida');
});
