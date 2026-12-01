import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  acabenAviat,
  beneficiarisDe,
  compacta,
  facetes,
  organismes,
  senseFinalLlegible,
  type Convocatoria,
} from './ajuts.ts';

// Convocatòries sintètiques, amb la forma de dades/ajuts.json.
const convocatoria = (codi: string, canvis: Partial<Convocatoria>): Convocatoria => ({
  codi_raisc: codi,
  codi_bdns: '1',
  titol: `Ajut ${codi}`,
  organisme: 'Ajuntament A',
  administracio: 'Local / Municipi',
  tipus: 'Subvenció amb concurrència',
  instrument: 'Subvenció',
  finalitat: 'Cultura',
  beneficiaris: 'Persones físiques',
  import_total: 1000,
  inici: null,
  fi: '2026-12-31',
  inici_font: '-',
  fi_font: '31/12/2026',
  seu_electronica: null,
  bases_reguladores: 'https://dogc.gencat.cat/a',
  ...canvis,
});

const llista = [
  convocatoria('1', { fi: '2026-11-30', beneficiaris: 'Gran empresa; Persones físiques' }),
  convocatoria('2', { fi: '2026-12-07', organisme: 'Consell B', finalitat: 'Educació' }),
  convocatoria('3', { seu_electronica: 'www.a.cat', bases_reguladores: 'www.a.cat' }),
];

test('separa els beneficiaris en l’ordre de la font', () => {
  assert.deepEqual(beneficiarisDe(llista[0]!), ['Gran empresa', 'Persones físiques']);
});

test('compta les que acaben en 7 dies o menys des de la consulta', () => {
  assert.equal(acabenAviat(llista, '2026-11-30'), 2);
});

test('compta les convocatòries que la font no dona amb una data final', () => {
  assert.equal(senseFinalLlegible([{ convocatories: 6 }, { convocatories: 19 }]), 25);
});

test('compta els organismes diferents', () => {
  assert.equal(organismes(llista), 2);
});

test('les facetes van de més a menys convocatòries', () => {
  const f = facetes(llista);
  assert.deepEqual(f.beneficiaris, [
    { valor: 'Persones físiques', n: 3 },
    { valor: 'Gran empresa', n: 1 },
  ]);
  assert.deepEqual(
    f.finalitat.map((o) => o.valor),
    ['Cultura', 'Educació'],
  );
});

test('el JSON compacte desa cada text repetit un cop i manté l’ordre de la font', () => {
  const f = facetes(llista);
  const c = compacta(llista, f);
  assert.deepEqual(
    c.files.map((fila) => fila[10]),
    ['1', '2', '3'],
  );
  assert.deepEqual(c.organismes, ['Ajuntament A', 'Consell B']);
  assert.deepEqual(c.adreces, ['https://dogc.gencat.cat/a', 'www.a.cat']);
  const [, organisme, , beneficiaris, finalitat, , , , seu, bases] = c.files[2]!;
  assert.equal(c.organismes[organisme], 'Ajuntament A');
  assert.deepEqual(
    beneficiaris.map((b) => f.beneficiaris[b]!.valor),
    ['Persones físiques'],
  );
  assert.equal(f.finalitat[finalitat]!.valor, 'Cultura');
  assert.equal(c.adreces[seu!], 'www.a.cat');
  assert.equal(c.adreces[bases], 'www.a.cat');
  assert.equal(c.files[0]![8], null);
});
