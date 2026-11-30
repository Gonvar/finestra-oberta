import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  circumscripcions,
  departaments,
  einesDeControl,
  majoriaAbsoluta,
  marc,
  nomDepartament,
  regidorsPerMunicipi,
  seients,
} from './com-funciona.ts';

test('la majoria absoluta és més de la meitat dels escons', () => {
  assert.equal(majoriaAbsoluta(135), 68);
  assert.equal(majoriaAbsoluta(100), 51);
});

test('compta els escons de cada circumscripció i les ordena alfabèticament', () => {
  const diputats = ['Tarragona', 'Barcelona', 'Lleida', 'Barcelona', 'Girona'].map(
    (circumscripcio) => ({ circumscripcio }),
  );
  assert.deepEqual(circumscripcions(diputats), [
    { nom: 'Barcelona', escons: 2 },
    { nom: 'Girona', escons: 1 },
    { nom: 'Lleida', escons: 1 },
    { nom: 'Tarragona', escons: 1 },
  ]);
});

// Grups i persones sintètics, amb la forma de dades/parlament.json.
const grups = [
  { nom: 'Grup A', sigla: 'A', color: '#111111', escons: 2 },
  { nom: 'Grup B', sigla: 'B', color: '#222222', escons: 1 },
];
const diputat = (nom: string, grup: string, esco: number) => ({
  nom,
  grup,
  esco,
  posicio: { x: esco * 10, y: esco * 5 },
});

test("els escons surten per l'ordre de grups de la font i amb el color de la font", () => {
  const punts = seients(
    [
      diputat('Persona 3', 'Grup B', 3),
      diputat('Persona 2', 'Grup A', 2),
      diputat('Persona 1', 'Grup A', 1),
    ],
    grups,
  );
  assert.deepEqual(
    punts.map((p) => [p.nom, p.color, p.grup]),
    [
      ['Persona 1', '#111111', 0],
      ['Persona 2', '#111111', 0],
      ['Persona 3', '#222222', 1],
    ],
  );
});

test('cada escó guarda la seva posició al mapa de la font, que és l’ordre en què apareix', () => {
  const punts = seients(
    [
      diputat('Persona 3', 'Grup B', 3),
      diputat('Persona 2', 'Grup A', 2),
      diputat('Persona 1', 'Grup A', 1),
    ],
    grups,
  );
  assert.deepEqual(
    punts.map((p) => [p.nom, p.ordre]),
    [
      ['Persona 1', 2],
      ['Persona 2', 1],
      ['Persona 3', 0],
    ],
  );
});

test('una persona d’un grup que no és a la llista atura el build', () => {
  assert.throws(() => seients([diputat('Persona', 'Grup C', 1)], grups), /Grup C/);
});

test('el requadre conté tots els punts amb el seu radi', () => {
  assert.deepEqual(
    marc(
      [
        { x: 10, y: 20 },
        { x: 30, y: 60 },
      ],
      5,
    ),
    { viewBox: '4 14 32 52', ample: 32, alt: 52 },
  );
});

test('el nom del departament perd només el prefix comú', () => {
  assert.equal(nomDepartament("Departament d'Economia i Finances"), 'Economia i Finances');
  assert.equal(nomDepartament('Departament de la Presidència'), 'Presidència');
  assert.equal(nomDepartament('Departament de Salut'), 'Salut');
  assert.throws(() => nomDepartament('Secretaria General'), /Secretaria General/);
});

test('un departament que porten dues persones surt una sola vegada', () => {
  assert.deepEqual(
    departaments([
      { departament: 'Departament A' },
      { departament: 'Departament B' },
      { departament: 'Departament A' },
    ]),
    ['Departament A', 'Departament B'],
  );
});

test('compta preguntes, interpel·lacions i mocions pel tipus que diu el títol', () => {
  const punts = [
    'Pregunta al Govern a respondre oralment en el Ple sobre les escoles',
    'Pregunta al president de la Generalitat a respondre oralment en el Ple sobre el pressupost',
    'Interpel·lació al Govern sobre el transport',
    'Moció subsegüent a la interpel·lació al Govern sobre el transport',
    'Projecte de llei de residus',
    'Proposta de resolució sobre una pregunta al Govern',
  ].map((titol, i) => ({ titol, expedient: `exp-${i}`, resultat: 'aprovat' }));
  assert.deepEqual(einesDeControl([{ punts: punts.slice(0, 3) }, { punts: punts.slice(3) }]), {
    preguntes: 2,
    interpellacions: 1,
    mocions: 1,
  });
});

test('una iniciativa ajornada que torna a sortir en una altra sessió es compta una vegada', () => {
  const pregunta = {
    titol: 'Pregunta al Govern a respondre oralment en el Ple sobre les escoles',
    expedient: '310-00001/15',
    resultat: null,
  };
  assert.equal(einesDeControl([{ punts: [pregunta] }, { punts: [pregunta] }]).preguntes, 1);
});

test('una moció compta quan el Ple la vota, no quan surt la comissió que en segueix el compliment', () => {
  const titol = 'Moció subsegüent a la interpel·lació al Govern sobre el transport';
  const sessions = [
    { punts: [{ titol, expedient: '302-00001/15', resultat: null }] },
    {
      punts: [
        { titol, expedient: '302-00001/15', resultat: 'rebutjat' },
        { titol, expedient: '390-00001/15', resultat: null },
      ],
    },
  ];
  assert.equal(einesDeControl(sessions).mocions, 1);
});

test('agrupa els municipis pel nombre de regidors que trien', () => {
  const municipi = (...regidors: number[]) => ({
    candidatures: regidors.map((r) => ({ regidors: r })),
  });
  assert.deepEqual(
    regidorsPerMunicipi([municipi(4, 3), municipi(2, 1), municipi(5, 2), municipi(3)]),
    [
      { regidors: 3, municipis: 2 },
      { regidors: 7, municipis: 2 },
    ],
  );
});
