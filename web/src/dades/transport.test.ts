import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  desDe,
  finsA,
  avui,
  de,
  momentDe,
  nomDia,
  percentatge,
  sumaLinies,
  totals,
  ultimsDies,
  type Dia,
  type LiniaRodalies,
} from './transport.ts';

const dia = (d: string, rodalies: Dia['rodalies']): Dia => ({
  dia: d,
  fotos: 48,
  primera: `${d}T00:07:00Z`,
  darrera: `${d}T23:37:00Z`,
  rodalies,
  fgc: {},
  tmb: { metro: {}, bus: {} },
});

const r = (trens: number, amb: number, cancellats = 0) => ({
  trens,
  amb_retard_de_5_min_o_mes: amb,
  cancellats,
  sense_retard_publicat: 0,
});

test('suma les línies de tots els dies, en l’ordre del codi de línia', () => {
  const dies = [
    dia('2026-11-23', { R11: r(10, 2), R2: r(20, 5, 1) }),
    dia('2026-11-22', { R2: r(30, 3), R1: r(40, 4) }),
  ];
  const linies = sumaLinies<LiniaRodalies>(dies, 'rodalies');
  assert.deepEqual(
    linies.map(([l, x]) => [l, x.trens, x.amb_retard_de_5_min_o_mes, x.cancellats]),
    [
      ['R1', 40, 4, 0],
      ['R2', 50, 8, 1],
      ['R11', 10, 2, 0],
    ],
  );
  assert.equal(totals(linies).trens, 100);
});

test('els últims dies, del més antic al més recent', () => {
  const dies = ['2026-11-23', '2026-11-22', '2026-11-21'].map((d) => dia(d, {}));
  assert.deepEqual(
    ultimsDies(dies, 2).map((d) => d.dia),
    ['2026-11-22', '2026-11-23'],
  );
});

test('sense trens no hi ha percentatge, i no és un zero', () => {
  assert.equal(percentatge(0, 0), null);
  assert.equal(percentatge(0, 7), '0 %');
  assert.equal(percentatge(1, 3), '33 %');
});

test('les dates i les hores són les de Catalunya', () => {
  assert.equal(nomDia('2026-11-23'), '23 de novembre');
  assert.equal(momentDe('2026-11-23T23:20:00Z'), 'el 24 de novembre a les 00.20');
});

test('davant d’un dia que comença amb vocal, l’article s’apostrofa', () => {
  assert.equal(momentDe('2026-12-01T08:05:00Z'), 'l’1 de desembre a les 09.05');
  assert.equal(momentDe('2026-12-11T08:05:00Z'), 'l’11 de desembre a les 09.05');
  assert.equal(momentDe('2026-12-10T08:05:00Z'), 'el 10 de desembre a les 09.05');
});

test('«de» s’apostrofa davant dels nombres que es llegeixen amb vocal', () => {
  assert.equal(de(1), 'd’1');
  assert.equal(de(11), 'd’11');
  assert.equal(de(11_500), 'd’11.500');
  assert.equal(de(1_200_000), 'd’1.200.000');
  assert.equal(de(10), 'de 10');
  assert.equal(de(131), 'de 131');
  assert.equal(de(1_146), 'de 1.146');
  assert.equal(de(111), 'de 111');
});

test('avui és el dia a Catalunya', () => {
  assert.equal(avui(new Date('2026-11-23T23:20:00Z')), '2026-11-24');
});

test('el període d’un avís es diu com es pronuncia', () => {
  assert.equal(desDe('5 de desembre'), 'Des del 5 de desembre');
  assert.equal(desDe('1 de desembre'), 'Des de l’1 de desembre');
  assert.equal(desDe('11 de desembre'), 'Des de l’11 de desembre');
  assert.equal(finsA('14 de desembre'), 'fins al 14 de desembre');
  assert.equal(finsA('1 de gener'), 'fins a l’1 de gener');
});
