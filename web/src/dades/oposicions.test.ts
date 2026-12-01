import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  acabenAviat,
  borses,
  borsesSensePlaces,
  compacta,
  facetes,
  places,
  placesPerAmbit,
  type Proces,
} from './oposicions.ts';

// Processos sintètics, amb la forma de dades/oposicions.json.
const proces = (id: string, canvis: Partial<Proces>): Proces => ({
  id,
  identificador: id,
  titol: `1 plaça ${id}`,
  institucio: 'Ajuntament A',
  ambit: 'Administració autonòmica',
  borsa_treball: false,
  tipus_personal: 'Funcionari',
  grup_titulacio: 'A1 - Grau universitari',
  sistema_seleccio: 'Oposició o prova',
  places: 1,
  inici: null,
  fi: '2026-12-31',
  hora_fi: null,
  observacions_termini: null,
  url: `https://cido.diba.cat/oposicions/${id}`,
  ...canvis,
});

const llista = [
  proces('1', { fi: '2026-12-01', places: 3, grup_titulacio: 'C2 - ESO' }),
  proces('2', { borsa_treball: true, places: 0, grup_titulacio: 'Agrupacions professionals' }),
  proces('3', { fi: null, grup_titulacio: null, tipus_personal: null }),
  proces('4', { grup_titulacio: 'A - Grau universitari', sistema_seleccio: null }),
  proces('5', {}),
];

test('suma les places i compta les borses de treball', () => {
  assert.equal(places(llista), 6);
  assert.equal(borses(llista), 1);
});

test('compta les borses que diuen 0 places, però no els altres processos sense places', () => {
  const ambZero = [
    ...llista,
    proces('6', { places: 0 }),
    proces('7', { borsa_treball: true, places: 4 }),
  ];
  assert.equal(borsesSensePlaces(ambZero), 1);
});

test('cada àmbit suma les seves places i els seus processos, de més a menys places', () => {
  const llistaAmbits = [
    proces('1', { ambit: 'B', places: 2 }),
    proces('2', { ambit: 'A', places: 2 }),
    proces('3', { ambit: 'C', places: 1 }),
    proces('4', { ambit: 'C', places: 4, borsa_treball: true }),
    proces('5', { ambit: 'D', places: 0 }),
  ];
  assert.deepEqual(placesPerAmbit(llistaAmbits), [
    { ambit: 'C', places: 5, processos: 2 },
    { ambit: 'A', places: 2, processos: 1 },
    { ambit: 'B', places: 2, processos: 1 },
    { ambit: 'D', places: 0, processos: 1 },
  ]);
});

test('els que no tenen data final no compten com a propers', () => {
  assert.equal(acabenAviat(llista, '2026-11-30'), 1);
  assert.equal(acabenAviat(llista, '2026-12-31'), 4);
});

test('els grups van per codi, després els que no en tenen i al final els que la font no diu', () => {
  assert.deepEqual(
    facetes(llista).grup.map((o) => o.valor),
    [
      'A - Grau universitari',
      'A1 - Grau universitari',
      'C2 - ESO',
      'Agrupacions professionals',
      null,
    ],
  );
});

test('el JSON compacte manté l’ordre de la font i els valors que falten', () => {
  const f = facetes(llista);
  const c = compacta(llista, f);
  assert.deepEqual(
    c.files.map((fila) => fila[11]),
    llista.map((p) => p.url),
  );
  assert.deepEqual(c.institucions, ['Ajuntament A']);
  const [, , , grup, personal, sistema, , , fi] = c.files[2]!;
  assert.equal(f.grup[grup]!.valor, null);
  assert.equal(f.personal[personal]!.valor, null);
  assert.equal(c.sistemes[sistema!], 'Oposició o prova');
  assert.equal(fi, null);
  assert.equal(c.files[3]![5], null);
});
