import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ambVotacions, recompteEnText, resultatsEnText } from './votacions-vista.ts';

const nombre = (n: number) => String(n);

test('el recompte en text només diu el que diu el Diari', () => {
  assert.equal(
    recompteEnText({ a_favor: 70, en_contra: 0, abstencions: 1 }, nombre),
    '70 a favor · 0 en contra · 1 abstenció',
  );
  assert.equal(
    recompteEnText({ a_favor: 74, en_contra: 35, abstencions: null }, nombre),
    '74 a favor · 35 en contra',
  );
  assert.equal(recompteEnText({ a_favor: null, en_contra: null, abstencions: null }, nombre), null);
});

test('el repartiment de resultats suma totes les votacions, o no es diu', () => {
  const vot = (resultat: 'aprovat' | 'rebutjat' | 'convalidat' | null) => ({ resultat });
  assert.equal(resultatsEnText([vot('aprovat')]), '1 aprovada');
  assert.equal(
    resultatsEnText([vot('rebutjat'), vot('aprovat'), vot('aprovat')]),
    '2 aprovades i 1 rebutjada',
  );
  assert.equal(
    resultatsEnText([vot('rebutjat'), vot('convalidat'), vot('aprovat')]),
    '1 aprovada, 1 convalidada i 1 rebutjada',
  );
  assert.equal(resultatsEnText([vot('aprovat'), vot(null)]), null);
});

// Dades sintètiques amb la forma d'activitat.json (les sessions amb els acords) i de votacions.json.
const sessio = (numero: number, data: string, expedients: string[]) => ({
  numero,
  data,
  fetes: expedients.map((expedient) => ({ expedient })),
});
const diari = (data: string, sessions: string[], expedients: string[]) => ({
  data,
  sessions: sessions.map((numero) => ({ numero })),
  votacions: expedients.map((expedient, i) => ({ expedient, i })),
});

test('cada acord té les votacions del seu expedient als Diaris de la mateixa sessió, en ordre', () => {
  const [s] = ambVotacions(
    [sessio(7, '2026-03-03', ['m-1', 'm-2', 'l-1'])],
    [diari('2026-03-05', ['7.3'], ['m-2', 'm-2', 'r-1']), diari('2026-03-04', ['7.2'], ['m-1'])],
  );
  assert.deepEqual(
    s!.fetes.map((f) => [f.expedient, f.votacions.length]),
    [
      ['m-1', 1],
      ['m-2', 2],
      ['l-1', 0],
    ],
  );
  assert.deepEqual(
    s!.diaris.map((d) => d.data),
    ['2026-03-04', '2026-03-05'],
  );
  // r-1 no és cap acord, com una proposta de resolució.
  assert.equal(s!.altresVotacions, 1);
  assert.equal(s!.senseDiari, false);
});

test('un expedient votat en una altra sessió no compta per a aquesta', () => {
  const [nova, vella] = ambVotacions(
    [sessio(8, '2026-04-01', ['l-1']), sessio(7, '2026-03-03', ['l-1'])],
    [diari('2026-04-01', ['8.1'], ['l-1']), diari('2026-03-03', ['7.1'], ['l-1', 'l-1'])],
  );
  assert.equal(nova!.fetes[0]!.votacions.length, 1);
  assert.equal(vella!.fetes[0]!.votacions.length, 2);
});

test('un Diari de dues sessions dona a cadascuna les votacions dels seus acords', () => {
  const [segona, primera] = ambVotacions(
    [sessio(9, '2026-05-06', ['b']), sessio(8, '2026-05-05', ['a'])],
    [diari('2026-05-06', ['8.2', '9.1'], ['a', 'b', 'x'])],
  );
  assert.deepEqual(
    [primera!.fetes[0]!.votacions.length, segona!.fetes[0]!.votacions.length],
    [1, 1],
  );
  // Només x no és de cap acord, i el Diari és de totes dues sessions.
  assert.equal(primera!.altresVotacions, 1);
  assert.equal(segona!.altresVotacions, 1);
});

test('una sessió posterior a l’últim Diari encara no en té, i una sense votacions no hi enllaça', () => {
  const [nova, sensevots] = ambVotacions(
    [sessio(9, '2026-06-02', ['a']), sessio(8, '2026-05-05', ['b'])],
    [diari('2026-05-05', ['8.1'], [])],
  );
  assert.equal(nova!.senseDiari, true);
  assert.equal(nova!.fetes[0]!.votacions.length, 0);
  assert.equal(sensevots!.senseDiari, false);
  assert.deepEqual(sensevots!.diaris, []);
  // Sense cap Diari publicat, no es pot dir que en falti cap.
  assert.equal(ambVotacions([sessio(9, '2026-06-02', ['a'])], [])[0]!.senseDiari, false);
});

test('dos acords amb el mateix expedient no repeteixen els vots', () => {
  const [s] = ambVotacions(
    [sessio(7, '2026-03-03', ['l-1', 'l-1'])],
    [diari('2026-03-04', ['7.2'], ['l-1', 'l-1'])],
  );
  assert.deepEqual(
    s!.fetes.map((f) => f.votacions.length),
    [2, 0],
  );
});
