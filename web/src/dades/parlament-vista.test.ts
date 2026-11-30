import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  circumscripcions,
  grupsAmbDiputats,
  majoriaAbsoluta,
  ordreDEntrada,
  perAny,
  recompte,
  resultatEnPlural,
} from './parlament-vista.ts';

// Dades sintètiques amb la forma de parlament.json.
const grups = [
  { nom: 'Grup A', sigla: 'A', color: '#111111', escons: 2 },
  { nom: 'Grup B', sigla: 'B', color: '#222222', escons: 1 },
];
const diputat = (nom: string, grup: string, x = 0, y = 0) => ({
  nom,
  grup,
  circumscripcio: 'Lleida',
  posicio: { x, y },
});

test('la majoria absoluta és la meitat dels escons més un', () => {
  assert.equal(majoriaAbsoluta(135), 68);
  assert.equal(majoriaAbsoluta(134), 68);
  assert.equal(majoriaAbsoluta(3), 2);
});

test('compta els escons de cada circumscripció per ordre alfabètic', () => {
  const diputats = [
    { circumscripcio: 'Tarragona' },
    { circumscripcio: 'Barcelona' },
    { circumscripcio: 'Tarragona' },
    { circumscripcio: 'Àger' },
  ];
  assert.deepEqual(circumscripcions(diputats), [
    { nom: 'Àger', escons: 1 },
    { nom: 'Barcelona', escons: 1 },
    { nom: 'Tarragona', escons: 2 },
  ]);
});

test('posa cada persona al seu grup, amb els grups en l’ordre de la font i les persones per ordre alfabètic', () => {
  const resultat = grupsAmbDiputats(grups, [
    diputat('Zoe', 'Grup A'),
    diputat('Èric', 'Grup B'),
    diputat('Anna', 'Grup A'),
  ]);
  assert.deepEqual(
    resultat.map((g) => [g.sigla, g.i, g.diputats.map((d) => d.nom)]),
    [
      ['A', 0, ['Anna', 'Zoe']],
      ['B', 1, ['Èric']],
    ],
  );
});

test('atura el build si una persona és d’un grup que no és a la llista', () => {
  assert.throws(() => grupsAmbDiputats(grups, [diputat('Anna', 'Grup C')]), /Grup C/);
});

test('els escons entren d’esquerra a dreta de l’hemicicle, sigui quin sigui el grup', () => {
  // Un semicercle: dreta, dalt, esquerra, i un escó de la fila interior a l'esquerra.
  const punts = [
    { x: 100, y: 100 },
    { x: 50, y: 50 },
    { x: 0, y: 100 },
    { x: 20, y: 90 },
  ];
  assert.deepEqual(ordreDEntrada(punts), [3, 2, 0, 1]);
});

test('resumeix els resultats d’una sessió sempre en el mateix ordre i sense els que no hi són', () => {
  const r = recompte([
    { resultat: 'rebutjat' },
    { resultat: 'aprovat' },
    { resultat: 'aprovat' },
  ]);
  assert.deepEqual(r, [
    { resultat: 'aprovat', quants: 2 },
    { resultat: 'rebutjat', quants: 1 },
  ]);
  assert.deepEqual(r.map(resultatEnPlural), ['2 aprovats', '1 rebutjat']);
  assert.deepEqual(recompte([]), []);
});

test('agrupa les sessions per any i en conserva l’ordre', () => {
  const s = [{ data: '2026-01-10' }, { data: '2025-12-03' }, { data: '2025-06-01' }];
  assert.deepEqual(
    perAny(s).map((a) => [a.any, a.sessions.length]),
    [
      ['2026', 1],
      ['2025', 2],
    ],
  );
});
