// Concessions sintètiques amb la forma de les de l'API de la BDNS del 6/12/2026. Els beneficiaris,
// les convocatòries i els imports són inventats.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Fetch } from './comun.ts';
import {
  beneficiari,
  construirSubvencionsEstat,
  mesos,
  PAGINA,
  REGIONS,
} from './subvencions-estat.ts';

const AVUI = '2026-02-10';

let seguent = 1;
const concessio = (camps: Record<string, unknown>) => ({
  id: seguent++,
  codConcesion: `SB${seguent}`,
  fechaConcesion: '2026-01-15',
  beneficiario: 'B00000000 ENTITAT DE PROVA SL',
  instrumento: 'SUBVENCIÓN y ENTREGA DINERARIA SIN CONTRAPRESTACIÓN',
  importe: 100,
  ayudaEquivalente: 100,
  numeroConvocatoria: '900001',
  convocatoria: 'Convocatòria de prova',
  nivel1: 'ESTADO',
  nivel2: 'MINISTERIO A',
  nivel3: 'ORGANISMO A1',
  ...camps,
});

/**
 * Respon les concessions de cada mes, en pàgines de `PAGINA`, i desa les URL demanades. El mes
 * `noAvui` diu una concessió més de les que torna.
 */
function font(perMes: Record<string, unknown[]>, noAvui = '') {
  const urls: URL[] = [];
  const fetchImpl: Fetch = async (input) => {
    const url = new URL(String(input));
    urls.push(url);
    const totes = perMes[url.searchParams.get('fechaDesde')!] ?? [];
    const pagina = Number(url.searchParams.get('page'));
    const content = totes.slice(pagina * PAGINA, (pagina + 1) * PAGINA);
    return Response.json({
      content,
      totalElements: totes.length + (url.searchParams.get('fechaDesde') === noAvui ? 1 : 0),
      last: (pagina + 1) * PAGINA >= totes.length,
    });
  };
  return { fetchImpl, urls };
}

test('separa el nom de les entitats i no torna el de les persones físiques', () => {
  assert.equal(beneficiari('B67586024 VIPERTRANS ANOIA SL'), 'VIPERTRANS ANOIA SL');
  assert.equal(beneficiari('G25476219 ASSOCIACIÓ DE PROVA    '), 'ASSOCIACIÓ DE PROVA');
  assert.equal(beneficiari('***3640** NOM COGNOM'), null);
  assert.equal(beneficiari('****2163* NOM COGNOM'), null);
  assert.equal(beneficiari('12345678Z NOM COGNOM'), null);
  assert.equal(beneficiari('X1234567L NOM COGNOM'), null);
  assert.equal(beneficiari('K1234567A NOM COGNOM'), null);
  assert.equal(beneficiari('M1234567B NOM COGNOM'), null);
  assert.throws(() => beneficiari('B67586024'), /sense NIF i nom/);
});

test("demana cada mes de l'any fins avui, amb el dia d'avui com a últim", () => {
  assert.deepEqual(mesos('2026-03-05'), [
    { des: '01/01/2026', fins: '31/01/2026' },
    { des: '01/02/2026', fins: '28/02/2026' },
    { des: '01/03/2026', fins: '05/03/2026' },
  ]);
});

test('suma per ministeri, organisme, convocatòria i entitat, i compta les persones físiques a part', async () => {
  const gener = [
    concessio({ importe: 1000.1, ayudaEquivalente: 1000.1 }),
    concessio({ beneficiario: '***3640** NOM COGNOM', importe: 50.2, ayudaEquivalente: 50.2 }),
    concessio({
      beneficiario: 'G00000000 FUNDACIÓ DE PROVA',
      nivel2: 'MINISTERIO B',
      nivel3: 'ORGANISMO B1',
      numeroConvocatoria: '900002',
      convocatoria: 'Préstecs de prova',
      importe: 5000,
      ayudaEquivalente: 250,
    }),
  ];
  const febrer = [concessio({ fechaConcesion: '2026-02-03', importe: 0.7, ayudaEquivalente: 0.7 })];
  const { fetchImpl, urls } = font({ '01/01/2026': gener, '01/02/2026': febrer });
  const s = await construirSubvencionsEstat(fetchImpl, AVUI);

  assert.equal(urls.length, 2);
  for (const url of urls) {
    assert.equal(url.searchParams.get('tipoAdministracion'), 'C');
    assert.equal(url.searchParams.get('regiones'), REGIONS.join(','));
  }
  assert.equal(urls[1]!.searchParams.get('fechaHasta'), '10/02/2026');
  assert.deepEqual(s.total, { concessions: 4, import: 6051, ajuda_equivalent: 1301 });
  assert.deepEqual(s.persones_fisiques, { concessions: 1, import: 50.2, ajuda_equivalent: 50.2 });
  assert.deepEqual(s.ministeris, [
    { ministeri: 'MINISTERIO B', concessions: 1, import: 5000, ajuda_equivalent: 250 },
    { ministeri: 'MINISTERIO A', concessions: 3, import: 1051, ajuda_equivalent: 1051 },
  ]);
  assert.deepEqual(
    s.convocatories.map((c) => [c.codi_bdns, c.titol, c.organisme, c.concessions]),
    [
      ['900002', 'Préstecs de prova', 'ORGANISMO B1', 1],
      ['900001', 'Convocatòria de prova', 'ORGANISMO A1', 3],
    ],
  );
  assert.deepEqual(s.entitats, [
    { nom: 'FUNDACIÓ DE PROVA', concessions: 1, import: 5000, ajuda_equivalent: 250 },
    { nom: 'ENTITAT DE PROVA SL', concessions: 2, import: 1000.8, ajuda_equivalent: 1000.8 },
  ]);
  assert.ok(!JSON.stringify(s).includes('NOM COGNOM'));
  assert.ok(!JSON.stringify(s).includes('B00000000'));
});

test('llegeix totes les pàgines d’un mes', async () => {
  const moltes = Array.from({ length: PAGINA + 3 }, () => concessio({}));
  const { fetchImpl, urls } = font({ '01/01/2026': moltes });
  const s = await construirSubvencionsEstat(fetchImpl, AVUI);
  assert.equal(s.total.concessions, PAGINA + 3);
  assert.deepEqual(
    urls.map((u) => u.searchParams.get('page')),
    ['0', '1', '0'],
  );
});

test("falla si una concessió surt dues vegades, si no és de l'Estat o si no n'hi ha cap", async () => {
  const c = concessio({});
  await assert.rejects(
    construirSubvencionsEstat(font({ '01/01/2026': [c], '01/02/2026': [c] }).fetchImpl, AVUI),
    /dues pàgines/,
  );
  await assert.rejects(
    construirSubvencionsEstat(
      font({ '01/01/2026': [concessio({ nivel1: 'AUTONOMICA' })] }).fetchImpl,
      AVUI,
    ),
    /no és de l'Estat/,
  );
  await assert.rejects(
    construirSubvencionsEstat(
      font({ '01/01/2026': [concessio({ importe: null })] }).fetchImpl,
      AVUI,
    ),
    /importe null/,
  );
  await assert.rejects(
    construirSubvencionsEstat(
      font({ '01/01/2026': [concessio({})] }, '01/01/2026').fetchImpl,
      AVUI,
    ),
    /diu 2 concessions/,
  );
  await assert.rejects(construirSubvencionsEstat(font({}).fetchImpl, AVUI), /cap concessió/);
});
