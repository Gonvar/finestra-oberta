// Files sintètiques amb la forma de les de la liquidació del pressupost dels ens locals a Dades
// obertes de Catalunya del 6/12/2026. Els ajuntaments, les polítiques i els imports són inventats.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Fetch } from './comun.ts';
import { construirPressupostMunicipal, LIQUIDACIONS } from './pressupost-municipal.ts';

const META = {
  name: 'Liquidació del pressupost',
  attribution: 'Consorci AOC',
  rowsUpdatedAt: 1796527661,
};

const fila = (codi_ens: string, any: string, codi: string, prev = '100.5') => ({
  codi_ens,
  nom_complert: `Ajuntament ${codi_ens}`,
  any_exercici: any,
  codi_pantalla: codi,
  descripcio: `Política ${codi}`,
  import_prev_cred: prev,
  import_dret_oblig: '80.25',
  import_rec_pag: '-1.5',
});

// Ordenades com les demana la consulta: per ens, exercici i política.
const FILES = [
  fila('801930008', '2024', '32'),
  fila('801930008', '2025', '13'),
  fila('801930008', '2025', '32', '200'),
  fila('1700100000', '2024', '92'),
];

function font({ anys = ['2025', '2024'] as string[], files = FILES as unknown[] } = {}) {
  const urls: URL[] = [];
  const fetchImpl: Fetch = async (input) => {
    const url = new URL(String(input));
    urls.push(url);
    if (url.pathname === `/api/views/${LIQUIDACIONS}.json`) return Response.json(META);
    if (url.searchParams.get('$limit') === '2')
      return Response.json(anys.map((a) => ({ any_exercici: a })));
    if (url.pathname === `/resource/${LIQUIDACIONS}.json`) return Response.json(files);
    throw new Error(`URL inesperada: ${url}`);
  };
  return { fetchImpl, urls };
}

test("publica de cada ajuntament l'últim exercici que ha presentat, per política", async () => {
  const { fetchImpl, urls } = font();
  const dades = await construirPressupostMunicipal(fetchImpl);
  const consulta = urls.at(-1)!;
  assert.match(consulta.searchParams.get('$where')!, /any_exercici IN \('2025', '2024'\)/);
  assert.match(consulta.searchParams.get('$where')!, /tipus_classif = 'F' AND nivell = 2/);
  assert.deepEqual(dades.exercicis, [2025, 2024]);
  // El zero que la font treu del codi torna a ser-hi: 0801930008 és el municipi 080193.
  assert.deepEqual(
    dades.municipis.map((m) => [m.codi, m.exercici]),
    [
      ['080193', 2025],
      ['170010', 2024],
    ],
  );
  assert.deepEqual(dades.municipis[0], {
    codi: '080193',
    ens: 'Ajuntament 801930008',
    exercici: 2025,
    politiques: [
      {
        codi: '13',
        politica: 'Política 13',
        credits_definitius: 100.5,
        obligacions_reconegudes: 80.25,
        pagaments: -1.5,
      },
      {
        codi: '32',
        politica: 'Política 32',
        credits_definitius: 200,
        obligacions_reconegudes: 80.25,
        pagaments: -1.5,
      },
    ],
  });
  assert.equal(dades.data_dades, '2026-12-06');
  assert.equal(dades.url, `https://analisi.transparenciacatalunya.cat/d/${LIQUIDACIONS}`);
});

test("s'atura si els exercicis o els codis no tenen la forma esperada", async () => {
  await assert.rejects(
    construirPressupostMunicipal(font({ anys: ["2025' or 1=1"] }).fetchImpl),
    /Exercicis inesperats/,
  );
  await assert.rejects(
    construirPressupostMunicipal(font({ files: [fila('8019300', '2025', '13')] }).fetchImpl),
    /Codi d'ens inesperat/,
  );
  await assert.rejects(
    construirPressupostMunicipal(font({ files: [fila('801930008', '2025', '1')] }).fetchImpl),
    /Política de despesa inesperada/,
  );
});

test("s'atura si un import no és un nombre, si falta un camp o si la consulta és buida", async () => {
  const malament = { ...fila('801930008', '2025', '13'), import_dret_oblig: '1,5' };
  await assert.rejects(
    construirPressupostMunicipal(font({ files: [malament] }).fetchImpl),
    /no és un import/,
  );
  const sense = { ...fila('801930008', '2025', '13'), descripcio: undefined };
  await assert.rejects(
    construirPressupostMunicipal(font({ files: [sense] }).fetchImpl),
    /no té descripcio/,
  );
  await assert.rejects(construirPressupostMunicipal(font({ files: [] }).fetchImpl), /cap fila/);
});

test("s'atura si una política surt dues vegades o dos ajuntaments són del mateix municipi", async () => {
  const doble = [fila('801930008', '2025', '13'), fila('801930008', '2025', '13')];
  await assert.rejects(
    construirPressupostMunicipal(font({ files: doble }).fetchImpl),
    /repeteix la política 13/,
  );
  const dos = [fila('801930008', '2025', '13'), fila('801930001', '2025', '13')];
  await assert.rejects(
    construirPressupostMunicipal(font({ files: dos }).fetchImpl),
    /dos ajuntaments amb el codi de municipi 080193/,
  );
});
