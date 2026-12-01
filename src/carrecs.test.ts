// Files sintètiques amb la forma de les dels quatre conjunts d'alts càrrecs a Dades obertes de
// Catalunya de l'1/12/2026. Les persones i els imports són inventats.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  construirAltsCarrecs,
  construirCarrecsTransparencia,
  construirDirectius,
  construirEventuals,
  DIRECTIUS,
  EVENTUALS,
  TRANSPARENCIA,
} from './carrecs.ts';
import { SourceError, type Fetch } from './comun.ts';
import { ALTS_CARRECS } from './institucions.ts';

const ALTS = [
  {
    cognoms_nom: 'PROVA PROVA, FULANA',
    sexe: 'Dona',
    denominacio_lloc: 'DIRECTOR/A GENERAL DE PROVES',
    departament: 'Departament de Prova',
    retribucio_anual_prevista: '99.345,92 €',
  },
  {
    cognoms_nom: 'N/A',
    sexe: 'N/A',
    denominacio_lloc: 'DIRECTOR/A DE SERVEIS',
    departament: 'Departament de Prova',
    retribucio_anual_prevista: '103.645,82 €',
  },
];
const DIR = [
  {
    cognoms_i_nom: 'EXEMPLE EXEMPLE, MENGANO',
    denominaci_del_lloc: 'Director/a',
    entitat: 'Agència de Prova',
    departament: 'Departament de Prova',
    retribuci_fixa_anual_prevista: '97396.88',
    lloc_del_c_rrec_acumulat: 'N/A',
    data_d_actualitzaci_: '2026-03-13T00:00:00.000',
  },
  {
    cognoms_i_nom: 'EXEMPLE EXEMPLE, ZUTANA',
    denominaci_del_lloc: 'President/a',
    entitat: 'Empresa de Prova, SA',
    departament: 'Departament de Prova',
    retribuci_fixa_anual_prevista: '0',
    lloc_del_c_rrec_acumulat: 'Càrrec acumulat\n(Presidència de Prova)',
    data_d_actualitzaci_: '2026-02-27T00:00:00.000',
  },
];
const EV = [
  {
    any: '2025',
    departament: 'Presidència',
    unitat_directiva: 'Gabinet del President o Presidenta',
    codi: '279',
    nom_lloc: 'Adjunt/a al Gabinet de Relacions Externes i Protocol',
    condicio: 'AE',
    grup: 'A',
    nivell: '27',
    complement_espec_fic: '36181.68',
  },
  {
    any: '2025',
    departament: 'Presidència',
    unitat_directiva: 'Conselleria',
    codi: '280',
    nom_lloc: 'Secretari/ària',
    condicio: 'ES',
    grup: 'NA',
    nivell: 'NA',
    complement_espec_fic: '0',
  },
];
const TR = [
  {
    codi_d_informaci: '6',
    dep: 'Departament de Prova',
    nom: 'Departament de Prova',
    resp: 'Fulana Prova Prova',
    tractament_responsable: 'Hble. Sra.',
    carrec: 'Consellera de Prova',
    tipologia: 'ALT CARREC',
  },
  {
    codi_d_informaci: '21153',
    dep: 'Departament de Prova',
    nom: 'Subdirecció General de Proves',
    resp: 'null',
    tractament_responsable: 'Sra.',
    carrec: 'null',
    tipologia: 'SUBDIRECCIO O ASSIMILATS_AGENDA PUBLICA',
  },
];

const meta = (name: string) => ({
  name,
  attribution: 'Organisme de Prova',
  rowsUpdatedAt: 1796101505,
});

function font(files: Partial<Record<string, readonly unknown[]>> = {}) {
  const totes: Record<string, readonly unknown[] | undefined> = {
    [ALTS_CARRECS]: ALTS,
    [DIRECTIUS]: DIR,
    [EVENTUALS]: EV,
    [TRANSPARENCIA]: TR,
    ...files,
  };
  const urls: string[] = [];
  const fetchImpl: Fetch = async (input) => {
    const url = new URL(String(input));
    urls.push(String(input));
    for (const [id, filesId] of Object.entries(totes)) {
      if (url.pathname === `/api/views/${id}.json`) return Response.json(meta(`Conjunt ${id}`));
      if (url.pathname === `/resource/${id}.json`) return Response.json(filesId);
    }
    throw new Error(`URL inesperat: ${url}`);
  };
  return { fetchImpl, urls };
}

test('publica les quatre relacions en l’ordre de la font, amb els imports en euros', async () => {
  const { fetchImpl, urls } = font();
  const carrecs = {
    alts_carrecs: await construirAltsCarrecs(fetchImpl),
    directius: await construirDirectius(fetchImpl),
    personal_eventual: await construirEventuals(fetchImpl),
    carrecs_transparencia: await construirCarrecsTransparencia(fetchImpl),
  };
  for (const url of urls.filter((u) => u.includes('/resource/')))
    assert.equal(new URL(url).searchParams.get('$order'), ':id');

  assert.equal(
    carrecs.alts_carrecs.url,
    `https://analisi.transparenciacatalunya.cat/d/${ALTS_CARRECS}`,
  );
  assert.equal(carrecs.alts_carrecs.data_dades, '2026-12-01');
  assert.deepEqual(carrecs.alts_carrecs.persones, [
    {
      nom: 'PROVA PROVA, FULANA',
      sexe: 'Dona',
      lloc: 'DIRECTOR/A GENERAL DE PROVES',
      departament: 'Departament de Prova',
      retribucio_anual: 99345.92,
    },
    // Un lloc vacant es publica tal com el dona la font.
    {
      nom: 'N/A',
      sexe: 'N/A',
      lloc: 'DIRECTOR/A DE SERVEIS',
      departament: 'Departament de Prova',
      retribucio_anual: 103645.82,
    },
  ]);
  assert.deepEqual(carrecs.directius.persones[1], {
    nom: 'EXEMPLE EXEMPLE, ZUTANA',
    lloc: 'President/a',
    entitat: 'Empresa de Prova, SA',
    departament: 'Departament de Prova',
    retribucio_fixa_anual: 0,
    carrec_acumulat: 'Càrrec acumulat\n(Presidència de Prova)',
    data_actualitzacio: '2026-02-27',
  });
  assert.deepEqual(carrecs.personal_eventual.llocs[0], {
    any: '2025',
    departament: 'Presidència',
    unitat: 'Gabinet del President o Presidenta',
    codi: '279',
    lloc: 'Adjunt/a al Gabinet de Relacions Externes i Protocol',
    condicio: 'AE',
    grup: 'A',
    nivell: '27',
    complement_especific: 36181.68,
  });
  // El personal eventual no porta cap nom: la font no el publica.
  for (const lloc of carrecs.personal_eventual.llocs)
    assert.equal(Object.hasOwn(lloc, 'nom'), false);
  assert.deepEqual(carrecs.carrecs_transparencia.carrecs[1], {
    codi: '21153',
    departament: 'Departament de Prova',
    unitat: 'Subdirecció General de Proves',
    responsable: null,
    tractament: 'Sra.',
    carrec: null,
    tipologia: 'SUBDIRECCIO O ASSIMILATS_AGENDA PUBLICA',
  });
});

test('para si una relació canvia de forma', async () => {
  const sense = <T extends object, K extends keyof T>(fila: T, camp: K) => {
    const { [camp]: _, ...resta } = fila;
    return resta;
  };
  for (const [files, missatge] of [
    [{ [ALTS_CARRECS]: [] }, /no té cap fila/],
    [
      { [ALTS_CARRECS]: [{ ...ALTS[0], retribucio_anual_prevista: '99345,92' }] },
      /forma inesperada/,
    ],
    [{ [ALTS_CARRECS]: [sense(ALTS[0]!, 'cognoms_nom')] }, /no té cognoms_nom/],
    [{ [DIRECTIUS]: [{ ...DIR[0], retribuci_fixa_anual_prevista: '' }] }, /no té retribuci/],
    [{ [DIRECTIUS]: [{ ...DIR[0], retribuci_fixa_anual_prevista: '-5' }] }, /no és un import/],
    [{ [DIRECTIUS]: [{ ...DIR[0], data_d_actualitzaci_: '13/03/2026' }] }, /no és un dia/],
    [{ [EVENTUALS]: [EV[0], EV[0]] }, /surt dues vegades/],
    [{ [EVENTUALS]: [EV[0], { ...EV[0], any: '' }] }, /no té any/],
    [{ [EVENTUALS]: [{ ...EV[0], complement_espec_fic: 'NA' }] }, /no és un import/],
    [{ [TRANSPARENCIA]: [sense(TR[0]!, 'tipologia')] }, /no té tipologia/],
  ] as const)
    await assert.rejects(
      Promise.all(
        [
          construirAltsCarrecs,
          construirDirectius,
          construirEventuals,
          construirCarrecsTransparencia,
        ].map((construeix) => construeix(font(files).fetchImpl)),
      ),
      (error) => error instanceof SourceError && missatge.test(error.message),
      String(missatge),
    );
});

test('un mateix codi de lloc pot sortir en relacions d’anys diferents', async () => {
  const eventuals = await construirEventuals(
    font({ [EVENTUALS]: [EV[0], { ...EV[0], any: '2026' }] }).fetchImpl,
  );
  assert.deepEqual(
    eventuals.llocs.map((l) => [l.any, l.codi]),
    [
      ['2025', '279'],
      ['2026', '279'],
    ],
  );
});

test('publica les dues files d’un codi repetit als càrrecs amb obligacions de transparència', async () => {
  // El 1/12/2026 la font tenia el codi 2011447 dues vegades, una amb cada tipologia.
  const transparencia = await construirCarrecsTransparencia(
    font({
      [TRANSPARENCIA]: [TR[0], { ...TR[0], tipologia: 'SUBDIRECCIO O ASSIMILATS_AGENDA PUBLICA' }],
    }).fetchImpl,
  );
  assert.deepEqual(
    transparencia.carrecs.map((c) => [c.codi, c.tipologia]),
    [
      ['6', 'ALT CARREC'],
      ['6', 'SUBDIRECCIO O ASSIMILATS_AGENDA PUBLICA'],
    ],
  );
});
