// Files sintètiques amb la forma de les dels conjunts de processos electorals i de subvencions de
// Dades obertes de Catalunya de l'1/12/2026. Les candidatures i les formacions són inventades.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SourceError, type Fetch, type Fila } from './comun.ts';
import { construirPartits, CONVOCATORIES, INSTITUCIONS, SUBVENCIONS, VOTS } from './partits.ts';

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
  vots,
  escons,
});
const RESULTATS: Record<string, Fila[]> = {
  A20231: [fila('2', 'B', '100', '3'), fila('1', 'A', '300', '3'), fila('3', 'C', '50', '0')],
  S20231: [fila('1', 'A', '900', '1'), fila('1', 'A', '800', '1'), fila('2', 'B', '700', '0')],
  C20231: [fila('1', 'A', '10', '2', '01'), fila('1', 'A', '20', '3', '02')],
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

function fake({
  convocades = CONVOCADES as Fila[],
  resultats = RESULTATS,
  subv = SUBV as Fila[],
} = {}) {
  const fetchImpl: Fetch = async (input) => {
    const url = new URL(String(input));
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
    eleccions.institucions.map((i) => [i.tipus, i.eleccio, i.data]),
    INSTITUCIONS.map(({ tipus }) => [tipus, `${tipus}20231`, '2023-05-28']),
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

test('al Senat i als consells comarcals suma els escons i no dona vots', async () => {
  const { eleccions } = await construirPartits(fake());
  const senat = eleccions.institucions.find((i) => i.tipus === 'S')!;
  assert.deepEqual(
    senat.candidatures.map((c) => [c.sigles, c.vots, c.escons]),
    [
      ['A', null, 2],
      ['B', null, 0],
    ],
  );
  const consells = eleccions.institucions.find((i) => i.tipus === 'C')!;
  assert.deepEqual(consells.candidatures[0]!.escons, 5);
  assert.equal(consells.candidatures[0]!.vots, null);
});

test('al Senat i als consells comarcals no cal que hi hagi vots', async () => {
  const sensevots = (f: Fila) => ({ ...f, vots: '' });
  const { eleccions } = await construirPartits(
    fake({
      resultats: {
        ...RESULTATS,
        S20231: RESULTATS.S20231!.map(sensevots),
        C20231: RESULTATS.C20231!.map(sensevots),
      },
    }),
  );
  assert.equal(eleccions.institucions.find((i) => i.tipus === 'S')!.escons, 2);
});

test('a les diputacions suma dues files diferents del mateix codi en un territori', async () => {
  const { eleccions } = await construirPartits(
    fake({
      resultats: {
        ...RESULTATS,
        D20231: [fila('1', 'A', '229', '1', '08'), fila('1', 'A', '212', '2', '08')],
      },
    }),
  );
  assert.equal(eleccions.institucions.find((i) => i.tipus === 'D')!.candidatures[0]!.escons, 3);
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
      'una fila repetida a la mateixa comarca',
      { resultats: { C20231: [fila('1', 'A', '1', '1', '01'), fila('1', 'A', '1', '1', '01')] } },
    ],
    [
      'una candidatura repetida al Parlament',
      { resultats: { A20231: [fila('1', 'A', '1', '1'), fila('1', 'A', '1', '1')] } },
    ],
    [
      'un codi amb dues sigles',
      { resultats: { S20231: [fila('1', 'A', '1', '1'), fila('1', 'B', '1', '1')] } },
    ],
    ['una institució sense files', { resultats: { G20231: [] } }],
    [
      'dos territoris a Catalunya',
      { resultats: { A20231: [fila('1', 'A', '1', '1'), fila('2', 'B', '1', '1', '8')] } },
    ],
    ['uns vots que no són un nombre', { resultats: { A20231: [fila('1', 'A', '', '1')] } }],
    [
      'un tipus sense cap elecció',
      { convocades: CONVOCADES.filter((c) => c.codi_tipus_eleccio !== 'D') },
    ],
    [
      'dues eleccions del mateix tipus el mateix dia',
      { convocades: [...CONVOCADES, convocatoria('A20232', '2023-05-28')] },
    ],
    ['un import amb coma', { subv: [{ ...SUBV[0]!, subvenci_total: '10,5' }] }],
    ['cap subvenció', { subv: [] }],
  ];
  for (const [nom, opcions] of casos)
    await assert.rejects(construirPartits(fake(opcions)), SourceError, nom);
});
