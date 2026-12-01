// Files sintètiques amb la forma de les dels acords del Govern a Dades obertes de Catalunya del
// 30/11/2026. Els acords són inventats.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACORDS, construirAcords, tipus } from './acords.ts';
import { SourceError, type Fetch } from './comun.ts';
import { DECLARACIONS } from './institucions.ts';

const META = {
  name: 'Acords del Govern',
  attribution: 'Departament de la Presidència',
  rowsUpdatedAt: 1795543213,
  columns: ['codi', 'departament', 'titol', 'any', 'datasessio', 'document2', 'document1'].map(
    (fieldName) => ({ fieldName, name: fieldName, description: '' }),
  ),
};
const META_DECLARACIONS = {
  name: 'Declaracions d’activitats',
  attribution: "Secretaria d'Administració i Funció Pública",
  rowsUpdatedAt: 1795320079,
};
const PRESIDENT = [
  { carrec: 'President de la Generalitat de Catalunya', data_nomenament: '10/8/2024' },
];

function acord(codi: string, datasessio: string, mes: Record<string, unknown> = {}) {
  return {
    codi,
    titol: `Acord del Govern pel qual s'aprova la prova ${codi}`,
    departament: 'Departament de Prova',
    any: datasessio.slice(0, 4),
    datasessio: `${datasessio}T00:00:00.000`,
    tipus_document: 'Acord del Govern',
    document1: { url: `https://documents.dadesobertes.gencat.cat/acordsgovern/docs/${codi}.pdf` },
    ':created_at': '2026-11-24T18:00:12.674Z',
    ':updated_at': '2026-11-24T18:00:13.849Z',
    ...mes,
  };
}

const FILES = [
  acord('SIG26PRE0002', '2026-11-17', {
    titol: 'Acord GOV/291/2026, de 17 de novembre,  de nomenament del senyor Fulano de Tal',
    departament: 'Departament de la Presidència',
    document1: { url: 'https://dogc.gencat.cat/ca/document-del-dogc/?documentId=1' },
    document2: { url: 'https://documents.dadesobertes.gencat.cat/acordsgovern/docs/b_2.pdf' },
  }),
  acord('SIG26ECO0001', '2026-11-17', {
    ':created_at': '2026-10-13T18:00:12.650Z',
    ':updated_at': '2026-11-18T10:12:45.042Z',
  }),
  acord('SIG24SLT0003', '2024-08-13'),
];

function font(files: unknown[], president: unknown[] = PRESIDENT) {
  const urls: string[] = [];
  const fetchImpl: Fetch = async (input) => {
    const url = new URL(String(input));
    urls.push(String(input));
    if (url.pathname === `/api/views/${ACORDS}.json`) return Response.json(META);
    if (url.pathname === `/api/views/${DECLARACIONS}.json`) return Response.json(META_DECLARACIONS);
    if (url.pathname === `/resource/${DECLARACIONS}.json`) return Response.json(president);
    if (url.pathname === `/resource/${ACORDS}.json`) return Response.json(files);
    throw new Error(`URL inesperat: ${url}`);
  };
  return { fetchImpl, urls };
}

test('publica els acords des del nomenament del president, per sessió i amb tots els documents', async () => {
  const { fetchImpl, urls } = font(FILES);
  const acords = await construirAcords(fetchImpl);
  const consulta = new URL(urls.at(-1)!).searchParams;
  assert.equal(consulta.get('$where'), "datasessio >= '2024-08-10'");
  // Les columnes de documents surten de les metadades, en ordre, encara que n'hi hagi més de cinc.
  assert.match(consulta.get('$select')!, /, document1, document2, :created_at, :updated_at$/);
  assert.equal(acords.inici, '2024-08-10');
  assert.equal(acords.data_dades, '2026-11-24');
  assert.equal(acords.url, `https://analisi.transparenciacatalunya.cat/d/${ACORDS}`);
  assert.equal(acords.url_inici, `https://analisi.transparenciacatalunya.cat/d/${DECLARACIONS}`);
  assert.deepEqual(
    acords.sessions.map((s) => [s.data, s.acords.map((a) => a.codi)]),
    [
      ['2026-11-17', ['SIG26ECO0001', 'SIG26PRE0002']],
      ['2024-08-13', ['SIG24SLT0003']],
    ],
  );
  assert.deepEqual(acords.sessions[0]!.acords[1], {
    codi: 'SIG26PRE0002',
    // El títol es publica tal com és, amb els dos espais.
    titol: 'Acord GOV/291/2026, de 17 de novembre,  de nomenament del senyor Fulano de Tal',
    departament: 'Departament de la Presidència',
    tipus: 'nomenament o cessament',
    documents: [
      'https://dogc.gencat.cat/ca/document-del-dogc/?documentId=1',
      'https://documents.dadesobertes.gencat.cat/acordsgovern/docs/b_2.pdf',
    ],
    creat: '2026-11-24T18:00:12.674Z',
    modificat: '2026-11-24T18:00:13.849Z',
  });
  assert.equal(acords.sessions[0]!.acords[0]!.tipus, null);
  assert.equal(acords.sessions[0]!.acords[0]!.modificat, '2026-11-18T10:12:45.042Z');
});

test('marca els nomenaments i els cessaments només quan el títol ho diu just després de l’encapçalament', () => {
  for (const titol of [
    "Acord del Govern de cessament i nomenament d'una vocalia del Consell d'Administració de l'Institut Català de la Salut",
    'ACORD GOV/197/2024, de 17 de setembre, de cessament de la senyora Fulana com a directora general.',
    "Acord GOV/30/2025, de 4 de febrer, de cessament i nomenament d'un membre del Consell de Treball",
    "Acord del Govern  de nomenament de vocals del Consell d'Administració de l'Entitat Autònoma",
    "Acord GOV/28/2025, d’11 de febrer, de designació d'un vocal de la Junta de Govern",
    "Acord del Govern de cessament, designació i ratificació dels representants de l'Administració",
    'Acord del Govern pel qual es nomena un patró del Patronat de la Fundació Universitària Balmes (FUB)',
    "Acord del Govern pel qual es nomenen membres del Consell d'Administració de l'Agència",
  ])
    assert.equal(tipus(titol), 'nomenament o cessament', titol);
  for (const titol of [
    // «Designa» a vegades designa un departament o un organisme, no una persona.
    'Acord del Govern pel qual es designa el Departament de la Presidència responsable de la commemoració',
    // La proposta no és el nomenament: el fa la junta.
    "Acord del Govern pel qual es proposa a la Junta General d'Accionistes de Fira 2000, SA el nomenament i cessament de consellers",
    "Acord GOV/305/2025, de 23 de desembre, pel qual s'autoritza la cessió gratuïta del domini",
    "Acord GOV/109/2026, de 19 de maig, pel qual es modifica l'Acord GOV/247/2023, de 28 de novembre, de nomenament de la presidència",
    "Acord GOV/71/2026, de 24 de març, pel qual es declara d'interès públic que les persones nomenades",
    'Acord del Govern de nomenaments diversos',
    'Decret de nomenament del conseller',
  ])
    assert.equal(tipus(titol), null, titol);
});

test('para si no hi ha un sol president de la Generalitat en actiu', async () => {
  for (const president of [[], [...PRESIDENT, ...PRESIDENT]])
    await assert.rejects(
      construirAcords(font(FILES, president).fetchImpl),
      (error) => error instanceof SourceError && /presidents de la Generalitat/.test(error.message),
    );
});

test('para si la forma dels acords canvia', async () => {
  const sense = ({ document1: _, ...resta }: ReturnType<typeof acord>) => resta;
  for (const [files, missatge] of [
    [[], /no en tenen cap/],
    [[FILES[0], FILES[0]], /surt dues vegades/],
    [[acord('SIG26PRE0001', '2026-11-17', { tipus_document: 'Decret' })], /un altre tipus/],
    [[sense(acord('SIG26PRE0001', '2026-11-17'))], /no té document1/],
    [
      [acord('SIG26PRE0001', '2026-11-17', { document2: 'https://x.gencat.cat' })],
      /no és un enllaç/,
    ],
    [
      [acord('SIG26PRE0001', '2026-11-17', { document1: { url: 'http://dogc.gencat.cat/a' } })],
      /no és una adreça https/,
    ],
    [
      [acord('SIG26PRE0001', '2026-11-17', { datasessio: '2026-11-17T10:00:00.000' })],
      /no és un dia/,
    ],
    [[acord('SIG26PRE0001', '2026-11-17', { any: '2025' })], /no és el de la sessió/],
    [[acord('SIG26PRE0001', '2024-08-06')], /d'abans del 2024-08-10/],
    [[acord('26PRE0001', '2026-11-17')], /Codi d'acord del Govern inesperat/],
    [[acord('SIG26PRE0001', '2026-11-17', { titol: ' ' })], /no té titol/],
    [[acord('SIG26PRE0001', '2026-11-17', { ':updated_at': '2026-11-24' })], /no és un moment/],
  ] as const)
    await assert.rejects(
      construirAcords(font([...files]).fetchImpl),
      (error) => error instanceof SourceError && missatge.test(error.message),
      String(missatge),
    );
});
