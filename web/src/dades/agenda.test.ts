import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  interval,
  ordena,
  perSetmanes,
  recompteSetmana,
  setmanaDe,
  type ActeGovern,
  type ActeParlament,
  type Agenda,
} from './agenda.ts';

// Dades sintètiques amb la forma de dades/agenda.json.
const govern = (data: string, hora: string, titol: string): ActeGovern => ({
  id: titol,
  data,
  hora,
  titol,
  descripcio: `Descripció de ${titol}`,
  municipi: 'Vic',
  autoritat: 'Consellers',
  departament: 'Cultura',
});
const parlament = (data: string, titol: string, hora?: string): ActeParlament => ({
  data,
  ...(hora && { hora }),
  titol,
  detalls: ['Sessió ordinària', 'Sala 1'],
  enllacos: [],
  categoria: 'Sessions dels òrgans',
});
const agenda = (g: ActeGovern[], p: ActeParlament[]): Agenda => ({
  govern: { font: 'g', url: 'https://g', data_dades: '2026-11-21', actes: g },
  parlament: {
    font: 'p',
    url: 'https://p',
    data_consulta: '2026-11-22',
    des_de: '2026-10-01',
    actes: p,
  },
});

test('separa el que és previst del que ja s’ha fet, amb els dies més propers primer', () => {
  const { propers, fets } = ordena(
    agenda(
      [govern('2026-11-20', '10:00', 'Visita'), govern('2026-11-21', '09:00', 'Inauguració')],
      [parlament('2026-11-25', 'Ple'), parlament('2026-11-22', 'Mesa', '09:30')],
    ),
    '2026-11-22',
  );
  assert.deepEqual(
    propers.map((d) => d.data),
    ['2026-11-22', '2026-11-25'],
  );
  assert.deepEqual(
    fets.map((d) => d.data),
    ['2026-11-21', '2026-11-20'],
  );
});

test('dins d’un dia ordena per hora, i un acte sense hora va després del que el precedeix al web', () => {
  const { propers } = ordena(
    agenda(
      [govern('2026-11-23', '10:00', 'Visita a Reus'), govern('2026-11-23', '12:00', 'Acte')],
      [
        parlament('2026-11-23', 'Mesa del Parlament'),
        parlament('2026-11-23', 'Ple del Parlament', '10:00'),
        parlament('2026-11-23', 'Comissió de Salut'),
        parlament('2026-11-23', 'Conferència de premsa', '18:00'),
      ],
    ),
    '2026-11-22',
  );
  assert.deepEqual(
    propers[0]!.actes.map((a) => [a.institucio, a.hora, a.titol]),
    [
      ['par', undefined, 'Mesa del Parlament'],
      ['gov', '10:00', 'Visita a Reus'],
      ['par', '10:00', 'Ple del Parlament'],
      ['par', undefined, 'Comissió de Salut'],
      ['gov', '12:00', 'Acte'],
      ['par', '18:00', 'Conferència de premsa'],
    ],
  );
});

test('els actes del Govern d’avui ja s’han fet, i els del Parlament d’avui encara són previstos', () => {
  const { propers, fets } = ordena(
    agenda([govern('2026-11-22', '09:00', 'Visita')], [parlament('2026-11-22', 'Ple', '10:00')]),
    '2026-11-22',
  );
  assert.deepEqual(
    propers.flatMap((d) => d.actes.map((a) => a.titol)),
    ['Ple'],
  );
  assert.deepEqual(
    fets.flatMap((d) => d.actes.map((a) => a.titol)),
    ['Visita'],
  );
});

test('dona a tots dos actes els mateixos camps: qui, els detalls i el text', () => {
  const [g, p] = ordena(
    agenda([govern('2026-11-23', '10:00', 'Visita')], [parlament('2026-11-23', 'Ple', '11:00')]),
    '2026-11-22',
  ).propers[0]!.actes;
  assert.deepEqual(g, {
    institucio: 'gov',
    data: '2026-11-23',
    hora: '10:00',
    qui: 'Cultura',
    titol: 'Visita',
    text: 'Descripció de Visita',
    detalls: ['Vic'],
    enllacos: [],
  });
  assert.deepEqual(p, {
    institucio: 'par',
    data: '2026-11-23',
    hora: '11:00',
    qui: 'Sessions dels òrgans',
    titol: 'Ple',
    detalls: ['Sessió ordinària', 'Sala 1'],
    enllacos: [],
  });
});

test('la setmana va de dilluns a diumenge, també quan el dia és diumenge', () => {
  // El 30 de novembre del 2026 és dilluns, i el 6 de desembre, diumenge.
  assert.deepEqual(setmanaDe('2026-11-30'), [
    '2026-11-30',
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
    '2026-12-06',
  ]);
  assert.equal(setmanaDe('2026-12-06')[0], '2026-11-30');
  assert.equal(setmanaDe('2026-11-29')[0], '2026-11-23');
});

test('compta els actes de cada institució cada dia de la setmana, sense els desconvocats', () => {
  const desconvocat = {
    ...parlament('2026-11-24', 'Comissió', '12:00'),
    desconvocat: '2026-11-20',
  };
  const { propers, fets } = ordena(
    agenda(
      [govern('2026-11-22', '09:00', 'Visita'), govern('2026-11-23', '10:00', 'Acte')],
      [
        parlament('2026-11-22', 'Ple', '10:00'),
        parlament('2026-11-24', 'Mesa', '09:00'),
        desconvocat,
        parlament('2026-11-30', 'Una altra setmana', '09:00'),
      ],
    ),
    '2026-11-22',
  );
  const recompte = recompteSetmana([...propers, ...fets], '2026-11-22');
  // El 22 és diumenge: la setmana comença el dilluns 16.
  assert.equal(recompte.length, 7);
  assert.deepEqual(recompte.at(-1), { data: '2026-11-22', gov: 1, par: 1 });
  assert.deepEqual(
    recompte.slice(0, 6).map((r) => r.gov + r.par),
    [0, 0, 0, 0, 0, 0],
  );
  const seguent = recompteSetmana([...propers, ...fets], '2026-11-24');
  assert.deepEqual(seguent[1], { data: '2026-11-24', gov: 0, par: 1 });
});

test('agrupa els dies per setmanes i en conserva l’ordre', () => {
  const dia = (data: string) => ({ data, actes: [] });
  assert.deepEqual(
    perSetmanes([dia('2026-11-24'), dia('2026-11-23'), dia('2026-11-22'), dia('2026-11-16')]).map(
      (s) => [s.dilluns, s.dies.map((d) => d.data)],
    ),
    [
      ['2026-11-23', ['2026-11-24', '2026-11-23']],
      ['2026-11-16', ['2026-11-22', '2026-11-16']],
    ],
  );
});

test('escriu l’interval d’una setmana amb l’apostrofació de l’1 i l’11', () => {
  assert.equal(interval('2026-11-23', '2026-11-29'), 'Del 23 al 29 de novembre');
  assert.equal(interval('2026-11-30', '2026-12-06'), 'Del 30 de novembre al 6 de desembre');
  assert.equal(interval('2026-06-01', '2026-06-07'), 'De l’1 al 7 de juny');
  assert.equal(interval('2026-05-25', '2026-06-01'), 'Del 25 de maig a l’1 de juny');
  assert.equal(interval('2026-05-11', '2026-05-17'), 'De l’11 al 17 de maig');
});
