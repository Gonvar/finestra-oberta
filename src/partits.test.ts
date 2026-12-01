// Files sintètiques amb la forma de les dels conjunts de processos electorals i de subvencions de
// Dades obertes de Catalunya de l'1/12/2026. Les candidatures i les formacions són inventades.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SourceError, type Fetch, type Fila } from './comun.ts';
import {
  construirPartits,
  CONVOCATORIES,
  INSTITUCIONS,
  INTERIOR,
  SUBVENCIONS,
  VOTS,
} from './partits.ts';

const META = { name: 'Conjunt', attribution: 'Subdirecció', rowsUpdatedAt: 1795235416 };

const convocatoria = (id: string, data: string) => ({
  id_eleccio: id,
  codi_tipus_eleccio: id[0]!,
  nom_eleccio: `Eleccions ${id}`,
  data_eleccio: `${data}T00:00:00.000`,
});
const CONVOCADES = INSTITUCIONS.flatMap(({ tipus }) => [
  convocatoria(`${tipus}20231`, '2023-05-28'),
  convocatoria(`${tipus}20191`, '2019-05-26'),
]);

const fila = (codi: string, sigles: string, vots: string, escons: string, territori = '9') => ({
  territori_codi: territori,
  candidatura_codi: codi,
  candidatura_sigles: sigles,
  candidatura_denominacio: `Candidatura ${sigles}`,
  candidatura_color: '#e20a16',
  vots,
  escons,
});
const RESULTATS: Record<string, Fila[]> = {
  A20231: [fila('2', 'B', '100', '3'), fila('1', 'A', '300', '3'), fila('3', 'C', '50', '0')],
  S20231: [fila('1', 'A', '900', '1'), fila('1', 'A', '800', '1'), fila('2', 'B', '700', '0')],
  E20231: [fila('1', 'A', '10', ''), fila('2', 'B', '20', '')],
};

const SUBV = [
  {
    any: '2021',
    tipus: 'Electoral',
    proc_s_electoral: 'Parlament',
    formaci_pol_tica: 'Y',
    subvenci_total: '10.5',
  },
  {
    any: '2024',
    tipus: 'Funcionament',
    proc_s_electoral: 'Legislatura',
    formaci_pol_tica: 'X',
    subvenci_total: '5',
  },
  {
    any: '2021',
    tipus: 'Electoral',
    proc_s_electoral: 'Parlament',
    formaci_pol_tica: 'Z',
    subvenci_total: '20',
  },
];

// L'escrutini provisional del 29N, amb la forma del web d'Interior de l'1/12/2026.
const partit = (codigo: string, cargos: number, votos: number) => ({
  codigo,
  cargos: { pro: cargos, def: cargos },
  votos: { pro: votos, def: votos },
});
const ambit = (partidos: unknown[]) => ({
  scope: {
    codigo: '09',
    nombre: 'CATALUNYA',
    escrutinio: {
      fecha: { pro: '2026-11-30T02:12:39.010+00:00' },
      porcMesasEscrutadas: { pro: 99.98 },
      partidos,
    },
  },
});
const AMBITS: Record<string, unknown> = {
  2: ambit([partit('41', 2, 500), partit('43', 3, 400), partit('00', 0, 0)]),
  3: ambit([partit('41', 1, 0), partit('62', 0, 0)]),
};
const fitxa = (siglas: string) => ({ nombre: `Candidatura ${siglas}`, siglas, color: '#0556a1' });
const CATALEG = {
  elecciones: [
    { eleccion: 2, convocatoria: { '11-26': { partidos: { 41: fitxa('P'), 43: fitxa('Q') } } } },
    { eleccion: 3, convocatoria: { '11-26': { partidos: { 41: fitxa('P'), 62: fitxa('R') } } } },
  ],
};

function fake({
  convocades = CONVOCADES as Fila[],
  resultats = RESULTATS,
  subv = SUBV as Fila[],
  ambits = AMBITS,
  cataleg = CATALEG as unknown,
} = {}) {
  const fetchImpl: Fetch = async (input) => {
    const url = new URL(String(input));
    if (url.origin === INTERIOR.url) {
      if (url.pathname.endsWith('/getPartidosColorAgrup')) return Response.json(cataleg);
      const m = new RegExp(`/getScopeData/${INTERIOR.catalunya}/1/(\\d)/1/0$`).exec(url.pathname)!;
      return Response.json(ambits[m[1]!]);
    }
    if (url.pathname.startsWith('/api/views/')) return Response.json(META);
    const p = url.searchParams;
    if (url.pathname === `/resource/${CONVOCATORIES}.json`) return Response.json(convocades);
    if (url.pathname === `/resource/${SUBVENCIONS}.json`) return Response.json(subv);
    assert.equal(url.pathname, `/resource/${VOTS}.json`);
    if (p.get('$select') === 'distinct id_eleccio')
      return Response.json(
        [...new Set(convocades.map((c) => c.id_eleccio))].map((id_eleccio) => ({ id_eleccio })),
      );
    const id = /^id_eleccio = '(\w+)' and id_nivell_territorial = '\w+'$/.exec(
      p.get('$where')!,
    )![1]!;
    return Response.json(resultats[id] ?? [fila('1', 'A', '1', '1')]);
  };
  return fetchImpl;
}

test('llegeix l’última elecció de cada institució i ordena per escons, vots i sigles', async () => {
  const { eleccions } = await construirPartits(fake());
  assert.deepEqual(
    eleccions.institucions.map((i) => [i.tipus, i.eleccio, i.data, i.provisional === null]),
    [
      ['A', 'A20231', '2023-05-28', true],
      ['G', 'interior-11-26', '2026-11-29', false],
      ['S', 'interior-11-26', '2026-11-29', false],
      ['E', 'E20231', '2023-05-28', true],
    ],
  );
  const parlament = eleccions.institucions[0]!;
  assert.equal(parlament.escons, 6);
  assert.deepEqual(
    parlament.candidatures.map((c) => [c.codi, c.sigles, c.vots, c.escons]),
    [
      ['1', 'A', 300, 3],
      ['2', 'B', 100, 3],
      ['3', 'C', 50, 0],
    ],
  );
});

// Unes generals de la Generalitat del dia del 29N, perquè no es consulti l'escrutini provisional.
const AMB_GENERALS = [
  ...CONVOCADES,
  convocatoria('G20261', INTERIOR.data),
  convocatoria('S20261', INTERIOR.data),
];

test('al Senat suma els escons de cada persona i no dona vots', async () => {
  const { eleccions } = await construirPartits(
    fake({
      convocades: AMB_GENERALS,
      resultats: { S20261: RESULTATS.S20231!.map((f) => ({ ...f, vots: '' })) },
    }),
  );
  const senat = eleccions.institucions.find((i) => i.tipus === 'S')!;
  assert.deepEqual(
    senat.candidatures.map((c) => [c.sigles, c.vots, c.escons]),
    [
      ['A', null, 2],
      ['B', null, 0],
    ],
  );
});

test('al Parlament Europeu ordena per vots i no dona escons', async () => {
  const { eleccions } = await construirPartits(fake());
  const europeu = eleccions.institucions.find((i) => i.tipus === 'E')!;
  assert.equal(europeu.escons, null);
  assert.deepEqual(
    europeu.candidatures.map((c) => [c.sigles, c.vots, c.escons]),
    [
      ['B', 20, null],
      ['A', 10, null],
    ],
  );
});

test('dona el color de la font en majúscules', async () => {
  const { eleccions } = await construirPartits(fake());
  assert.equal(eleccions.institucions[0]!.candidatures[0]!.color, '#E20A16');
});

test('les generals del 29N surten de l’escrutini provisional mentre la Generalitat no les té', async () => {
  const { eleccions } = await construirPartits(fake());
  const [congres, senat] = eleccions.institucions.slice(1);
  assert.equal(congres!.nom, 'Eleccions al Congrés 2026');
  assert.equal(congres!.escons, 5);
  assert.deepEqual(
    congres!.candidatures.map((c) => [c.codi, c.sigles, c.color, c.vots, c.escons]),
    [
      ['43', 'Q', '#0556A1', 400, 3],
      ['41', 'P', '#0556A1', 500, 2],
    ],
  );
  assert.deepEqual(congres!.provisional!.escrutat, 99.98);
  assert.deepEqual(
    senat!.candidatures.map((c) => [c.sigles, c.vots, c.escons]),
    [
      ['P', null, 1],
      ['R', null, 0],
    ],
  );
});

test('quan la Generalitat té les generals del 29N, no consulta l’escrutini provisional', async () => {
  const fetchImpl = fake({ convocades: AMB_GENERALS });
  const senseInterior: Fetch = async (input, init) => {
    assert.notEqual(new URL(String(input)).origin, INTERIOR.url);
    return fetchImpl(input, init);
  };
  const { eleccions } = await construirPartits(senseInterior);
  assert.deepEqual(
    eleccions.institucions.map((i) => [i.eleccio, i.provisional]),
    [
      ['A20231', null],
      ['G20261', null],
      ['S20261', null],
      ['E20231', null],
    ],
  );
});

test('una elecció convocada sense resultats no compta', async () => {
  const convocades = [...CONVOCADES, convocatoria('A20271', '2027-01-01')];
  const fetchImpl = fake({ convocades });
  const ambResultats: Fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.searchParams.get('$select') === 'distinct id_eleccio')
      return Response.json(CONVOCADES.map(({ id_eleccio }) => ({ id_eleccio })));
    return fetchImpl(input, init);
  };
  const { eleccions } = await construirPartits(ambResultats);
  assert.equal(eleccions.institucions[0]!.eleccio, 'A20231');
});

test('les subvencions van de la més recent a la més antiga i de més a menys import', async () => {
  const { subvencions } = await construirPartits(fake());
  assert.deepEqual(
    subvencions.files.map((f) => [f.any, f.formacio, f.import]),
    [
      [2024, 'X', 5],
      [2021, 'Z', 20],
      [2021, 'Y', 10.5],
    ],
  );
});

test('atura el grup quan la font no quadra', async () => {
  const casos: [string, Parameters<typeof fake>[0]][] = [
    [
      'una candidatura repetida al Parlament',
      { resultats: { A20231: [fila('1', 'A', '1', '1'), fila('1', 'A', '1', '1')] } },
    ],
    [
      'un codi amb dues sigles',
      {
        convocades: AMB_GENERALS,
        resultats: { S20261: [fila('1', 'A', '1', '1'), fila('1', 'B', '1', '1')] },
      },
    ],
    ['una institució sense files', { resultats: { A20231: [] } }],
    [
      'dos territoris a Catalunya',
      { resultats: { A20231: [fila('1', 'A', '1', '1'), fila('2', 'B', '1', '1', '8')] } },
    ],
    ['uns vots que no són un nombre', { resultats: { A20231: [fila('1', 'A', '', '1')] } }],
    [
      'un color que no és un color',
      { resultats: { A20231: [{ ...fila('1', 'A', '1', '1'), candidatura_color: 'vermell' }] } },
    ],
    [
      'dos colors per a la mateixa candidatura al Senat',
      {
        convocades: AMB_GENERALS,
        resultats: {
          S20261: [
            fila('1', 'A', '1', '1'),
            { ...fila('1', 'A', '1', '1'), candidatura_color: '#000000' },
          ],
        },
      },
    ],
    [
      'un tipus sense cap elecció',
      { convocades: CONVOCADES.filter((c) => c.codi_tipus_eleccio !== 'E') },
    ],
    [
      'dues eleccions del mateix tipus el mateix dia',
      { convocades: [...CONVOCADES, convocatoria('A20232', '2023-05-28')] },
    ],
    ['un import amb coma', { subv: [{ ...SUBV[0]!, subvenci_total: '10,5' }] }],
    ['cap subvenció', { subv: [] }],
    [
      'un escrutini provisional d’un altre àmbit',
      { ambits: { ...AMBITS, 2: { scope: { ...ambit([]).scope, nombre: 'ARAGÓN' } } } },
    ],
    [
      'una candidatura que no és al catàleg',
      { ambits: { ...AMBITS, 2: ambit([partit('99', 1, 1)]) } },
    ],
    [
      'una fila sense candidatura amb vots',
      { ambits: { ...AMBITS, 2: ambit([partit('00', 0, 3)]) } },
    ],
    ['un catàleg sense el 29N', { cataleg: { elecciones: [] } }],
    ['uns escons que no són un nombre', { ambits: { ...AMBITS, 2: ambit([partit('41', -1, 1)]) } }],
  ];
  for (const [nom, opcions] of casos)
    await assert.rejects(construirPartits(fake(opcions)), SourceError, nom);
});
