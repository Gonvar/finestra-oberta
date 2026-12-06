// Files sintètiques amb la forma de les concessions del RAISC a Dades obertes de Catalunya del
// 23/11/2026. Els organismes, els beneficiaris i els imports són inventats.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Fetch } from './comun.ts';
import { CONCESSIONS, construirConcessions } from './concessions.ts';

const META = {
  name: 'Concessions del RAISC',
  attribution: "Departament d'Economia i Finances",
  rowsUpdatedAt: 1793214009,
};

const grup = (organisme: string, beneficiari: string | undefined, n: number, imp: string) => ({
  administraci_: 'Autonòmica',
  entitat_oo_aa_o_departament: organisme,
  entitat_oo_aa_o_departament_1: `Organisme ${organisme}`,
  ...(beneficiari === undefined ? {} : { ra_social_del_beneficiari: beneficiari }),
  concessions: String(n),
  amb_import: String(n),
  import: imp,
});

/** Les respostes de la font per mes ('2026-01', …), i les consultes que s'hi han fet. */
function font(perMes: Record<string, unknown[]>, recomptes = { posteriors: '0', senseData: '0' }) {
  const consultes: URL[] = [];
  const fetchImpl: Fetch = async (input) => {
    const url = new URL(String(input));
    consultes.push(url);
    if (url.pathname === `/api/views/${CONCESSIONS}.json`) return Response.json(META);
    const where = url.searchParams.get('$where')!;
    if (where === 'data_concessi IS NULL')
      return Response.json([{ concessions: recomptes.senseData }]);
    if (!url.searchParams.has('$group'))
      return Response.json([{ concessions: recomptes.posteriors }]);
    const mes = /data_concessi >= '(\d{4}-\d{2})-01'/.exec(where)![1]!;
    const files = perMes[mes] ?? [];
    const offset = Number(url.searchParams.get('$offset'));
    return Response.json(files.slice(offset, offset + 50_000));
  };
  return { fetchImpl, consultes };
}

test('suma cada organisme i beneficiari de tots els mesos, en cèntims', async () => {
  const { fetchImpl, consultes } = font({
    '2026-01': [grup('B', 'Entitat X', 1, '0.1'), grup('A', undefined, 2, '10')],
    '2026-02': [grup('B', 'Entitat X', 2, '0.2')],
    '2026-03': [grup('A', 'Benef. no publicable', 5, '500.55')],
  });
  const c = await construirConcessions(fetchImpl, '2026-03-10');
  assert.deepEqual(c.files, [
    {
      administracio: 'Autonòmica',
      organisme_codi: 'A',
      organisme: 'Organisme A',
      beneficiari: 'Benef. no publicable',
      concessions: 5,
      import: 500.55,
    },
    {
      administracio: 'Autonòmica',
      organisme_codi: 'A',
      organisme: 'Organisme A',
      beneficiari: null,
      concessions: 2,
      import: 10,
    },
    {
      administracio: 'Autonòmica',
      organisme_codi: 'B',
      organisme: 'Organisme B',
      beneficiari: 'Entitat X',
      concessions: 3,
      import: 0.3,
    },
  ]);
  assert.equal(c.any, 2026);
  assert.equal(c.data_consulta, '2026-03-10');
  assert.equal(c.data_dades, '2026-10-28');
  // Un mes per consulta, i el mes d'ara només fins al dia de la consulta.
  const mesos = consultes
    .map((u) => u.searchParams.get('$where'))
    .filter((w) => w !== null && w.includes('<'));
  assert.deepEqual(mesos, [
    "data_concessi >= '2026-01-01' and data_concessi < '2026-02-01'",
    "data_concessi >= '2026-02-01' and data_concessi < '2026-03-01'",
    "data_concessi >= '2026-03-01' and data_concessi < '2026-03-11'",
  ]);
});

test('compta a part les concessions posteriors a la consulta i les que no tenen data', async () => {
  const { fetchImpl } = font(
    { '2026-01': [grup('A', 'Entitat X', 1, '1')] },
    { posteriors: '4', senseData: '2' },
  );
  const c = await construirConcessions(fetchImpl, '2026-01-20');
  assert.equal(c.concessions_posteriors, 4);
  assert.equal(c.concessions_sense_data, 2);
});

test('segueix les pàgines i atura si un grup es repeteix', async () => {
  const molts = Array.from({ length: 50_001 }, (_, i) => grup('A', `Entitat ${i}`, 1, '1'));
  const c = await construirConcessions(font({ '2026-01': molts }).fetchImpl, '2026-01-20');
  assert.equal(c.files.length, 50_001);

  const repetit = [...molts.slice(0, 50_000), molts[0]!];
  await assert.rejects(
    construirConcessions(font({ '2026-01': repetit }).fetchImpl, '2026-01-20'),
    /repeteixen un grup de l'organisme A el 2026-01/,
  );
});

test('un grup amb concessions sense import o un import mal escrit aturen la tasca', async () => {
  const senseImport = { ...grup('A', 'Entitat X', 3, '1'), amb_import: '2' };
  await assert.rejects(
    construirConcessions(font({ '2026-01': [senseImport] }).fetchImpl, '2026-01-20'),
    /concessions de l'organisme A sense import/,
  );
  await assert.rejects(
    construirConcessions(font({ '2026-01': [grup('A', 'X', 1, '1.234')] }).fetchImpl, '2026-01-20'),
    /no és un import: 1\.234/,
  );
});

test('a partir del 15 de gener, un any sense cap concessió vol dir que la font ha canviat', async () => {
  await assert.rejects(
    construirConcessions(font({}).fetchImpl, '2026-02-01'),
    /no té cap concessió el 2026/,
  );
  const c = await construirConcessions(font({}).fetchImpl, '2026-01-05');
  assert.deepEqual(c.files, []);
});
