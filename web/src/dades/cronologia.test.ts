import assert from 'node:assert/strict';
import { test } from 'node:test';
import { delDarrerDia, fetsRecents, type Entrades } from './cronologia.ts';

test('delDarrerDia torna tots els elements del dia més recent, en el seu ordre', () => {
  const e = [
    { id: 'a', d: '2026-11-02' },
    { id: 'b', d: '2026-11-03' },
    { id: 'c', d: '2026-11-01' },
    { id: 'd', d: '2026-11-03' },
  ];
  assert.deepEqual(
    delDarrerDia(e, (x) => x.d).map((x) => x.id),
    ['b', 'd'],
  );
  assert.deepEqual(delDarrerDia([], (x: { d: string }) => x.d), []);
});

const entrades = (canvis: Partial<Entrades> = {}): Entrades => ({
  normes: [
    { titol: 'Llei 1/2026, d’exemple', rang: 'Llei', data_publicacio: '2026-11-10', url: 'https://n/1' },
    { titol: 'Decret llei 2/2026, d’exemple', rang: 'Decret llei', data_publicacio: '2026-11-20', url: 'https://n/2' },
    { titol: 'Llei 3/2026, d’exemple', rang: 'Llei', data_publicacio: '2026-11-20', url: 'https://n/3' },
  ],
  sessionsPle: [
    { data: '2026-11-18', caracter: 'ordinària', punts: [1, 2, 3], url: 'https://p/2' },
    { data: '2026-11-04', caracter: 'ordinària', punts: [1], url: 'https://p/1' },
  ],
  sessionsGovern: {
    sessions: [
      { data: '2026-11-17', acords: [1] },
      { data: '2026-11-10', acords: [1, 2] },
    ],
    url: 'https://g',
  },
  iniciatives: {
    llista: [
      { titol: 'Proposició de llei A', presentada: '2026-11-12', url: 'https://i/a' },
      { titol: 'Proposició de llei B', presentada: '2026-11-12', url: 'https://i/b' },
      { titol: 'Proposició de llei C', presentada: '2026-11-05', url: 'https://i/c' },
    ],
    qui: () => 'Un grup',
  },
  pressupost: { data: '2026-11-18', frase: 'Una frase del pressupost.', url: 'https://d', font: 'Font' },
  ...canvis,
});

test('de cada tipus, el dia més recent sencer, i tots del més nou al més antic', () => {
  const fets = fetsRecents(entrades());
  assert.deepEqual(
    fets.map((f) => [f.data, f.tipus, f.frase]),
    [
      ['2026-11-20', 'Decret llei publicat', 'Decret llei 2/2026, d’exemple'],
      ['2026-11-20', 'Llei publicada', 'Llei 3/2026, d’exemple'],
      ['2026-11-18', 'Sessió del Ple', 'Sessió ordinària, amb 3 punts a l’ordre del dia.'],
      ['2026-11-18', 'Pressupost de la Generalitat', 'Una frase del pressupost.'],
      ['2026-11-17', 'Sessió del Govern', 'El Govern va aprovar 1 acord.'],
      ['2026-11-12', 'Iniciativa legislativa presentada', 'Proposició de llei A'],
      ['2026-11-12', 'Iniciativa legislativa presentada', 'Proposició de llei B'],
    ],
  );
});

test('cada fet porta la institució, qui ho fa i la font', () => {
  const [decret, llei] = fetsRecents(entrades());
  assert.deepEqual(
    [decret!.institucio, decret!.qui, decret!.font],
    ['gov', 'Govern de la Generalitat', { nom: 'DOGC', url: 'https://n/2' }],
  );
  assert.deepEqual([llei!.institucio, llei!.qui], ['par', 'Parlament de Catalunya']);
  const iniciativa = fetsRecents(entrades()).find((f) => f.tipus.startsWith('Iniciativa'))!;
  assert.deepEqual([iniciativa.qui, iniciativa.font.url], ['Un grup', 'https://i/a']);
});

test('sense iniciatives.json ni normes, la resta hi surt igual', () => {
  const fets = fetsRecents(entrades({ iniciatives: null, normes: [] }));
  assert.deepEqual(
    fets.map((f) => f.tipus),
    ['Sessió del Ple', 'Pressupost de la Generalitat', 'Sessió del Govern'],
  );
});

test('una norma d’un rang desconegut atura el build', () => {
  assert.throws(
    () =>
      fetsRecents(
        entrades({ normes: [{ titol: 'X', rang: 'Decret', data_publicacio: '2026-11-01', url: 'u' }] }),
      ),
    /rang que la portada no coneix: Decret/,
  );
});
