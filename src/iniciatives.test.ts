// Pàgines i respostes sintètiques amb la forma de les llistes d'iniciatives del Parlament i de l'API
// del SIAP de l'1/12/2026. Els títols, les persones i els números són inventats.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Fetch } from './comun.ts';
import { createHash } from 'node:crypto';
import {
  API,
  construirIniciatives,
  LLISTES,
  llegirCsv,
  llegirLlista,
  PUBLICACIO_ILP,
  urlExpedient,
  urlTramits,
} from './iniciatives.ts';

const element = (expedient: string, cloenda?: string) => `<li>
                <h2><span>Proposició de llei d'exemple ${expedient}</span></h2>
                <ul class="links_relacionats"><li><a target="_self" title="Vegeu" href="https://www.parlament.cat/ext/f?p=siap-cerca:expedient:::::p15_num_expedient:${expedient}">Número d'expedient: ${expedient}${cloenda === undefined ? '' : ` <i>(Cloenda: ${cloenda})</i>`}</a></li></ul></li>`;

const pagina = (pagina: number, de: number, elements: string[]) =>
  `<h1 class="titol_pagina"><span>Llista</span></h1><div class="paginacio pagines_top"><div><p class="pagines_num">P&agrave;gina ${pagina} de ${de}</p></div></div><div class="llista_completa"><ul class="aire_elements">${elements.join('')}</ul></div>`;

const expedient = (camps: Record<string, string | number>): Record<string, string | number> => ({
  legislatura: 15,
  titol_tramitacio: `Iniciativa ${camps.num_expedient}`,
  codi_tipologia: String(camps.num_expedient).slice(0, 3),
  codi_procediment: 'O',
  data_obertura: '2026-03-02T10:00:00Z',
  codi_situacio_expedient: 'TR',
  ...camps,
});

const resposta = (expedients: unknown[]) =>
  JSON.stringify({
    meta: { date: '01122026172931', version: 'v1' },
    data: { expedients },
  });

/** Un fetch fals: cada URL té la seva resposta, i un expedient que no hi és torna la llista buida. */
function font(
  pagines: Record<string, string | Uint8Array<ArrayBuffer>>,
  expedients: Record<string, unknown>[],
) {
  const demanades: string[] = [];
  const fetchFals: Fetch = async (input) => {
    const url = String(input);
    demanades.push(url);
    if (url.startsWith(`${API}?`)) {
      const num = new URL(url).searchParams.get('num_expedient');
      const trobat = expedients.filter((e) => e.num_expedient === num);
      return new Response(resposta(trobat), { headers: { 'content-type': 'application/json' } });
    }
    const cos = pagines[url];
    if (cos === undefined) return new Response('', { status: 404 });
    return new Response(cos, { headers: { 'content-type': 'text/html' } });
  };
  return { fetchFals, demanades };
}

test('la llista dona el número de cada expedient i el motiu de la cloenda', () => {
  const html = pagina(1, 3, [element('202-00003/15'), element('202-00002/15', 'Retirada')]);
  assert.deepEqual(llegirLlista(html, 'u'), {
    pagines: 3,
    iniciatives: [
      { expedient: '202-00003/15', cloenda: null },
      { expedient: '202-00002/15', cloenda: 'Retirada' },
    ],
  });
});

test('una cloenda sense motiu queda sense motiu', () => {
  const html = pagina(1, 1, [element('202-00001/15', '')]);
  assert.deepEqual(llegirLlista(html, 'u').iniciatives, [
    { expedient: '202-00001/15', cloenda: null },
  ]);
});

test('la llista falla si una iniciativa no es pot llegir', () => {
  const html = pagina(1, 1, [
    element('202-00002/15'),
    '<li><h2><span>Sense número</span></h2></li>',
  ]);
  assert.throws(() => llegirLlista(html, 'u'), /2 iniciatives i se n'han pogut llegir 1/);
});

/** Els tràmits d'un expedient com els exporta el Parlament: en Windows-1252, encara que digui UTF-8. */
const tramits = (...files: string[]): Uint8Array<ArrayBuffer> =>
  Buffer.from(
    [
      'Tràmit;Data;Observacions;Òrgan;Núm. sessió;Núm. reunió;Publicacions;Publicació',
      ...files,
    ].join('\n'),
    'latin1',
  );
const PDF = 'https://www.parlament.cat/document/bopc/123456.pdf';
const publicacio = `${PUBLICACIO_ILP};09/11/2026;;;;;"<a href=""${PDF}#page=74"" title=""Veure Butlletí""><span class=""fa""></span></a>";BOPC 625 T`;

test('el CSV dels tràmits es llegeix amb les cometes doblades', () => {
  assert.deepEqual(llegirCsv('a;"b ""c"";d";\r\ne;;f'), [
    ['a', 'b "c";d', ''],
    ['e', '', 'f'],
  ]);
});

/** Una legislatura petita: dos projectes (un ja és llei), tres proposicions i una ILP. */
function legislatura() {
  const pagines = {
    [LLISTES.projecte]: pagina(1, 2, [element('200-00002/15')]),
    [`${LLISTES.projecte}?p_pagina=2`]: pagina(2, 2, [element('200-00009/14')]),
    [LLISTES.proposicio]: pagina(1, 1, [
      element('202-00004/15', 'Rebuig'),
      element('202-00002/15'),
      element('202-00001/15'),
      element('202-00031/14', 'Caducitat'),
    ]),
    [LLISTES.ilp]: pagina(1, 1, [element('202-00002/15')]),
    [urlTramits('202-00002/15')]: tramits(
      'Obertura de la tramitació iniciativa legislativa popular;03/11/2026;;Mesa del Parlament;142;1;;',
      publicacio,
    ),
    [PDF]: new Uint8Array([1, 2, 3]),
  };
  const expedients = [
    expedient({
      num_expedient: '200-00001/15',
      data_obertura: '2024-10-18T00:00:00Z',
      proponents_breu: 'Pres. Gralitat. (Govern)',
      entitat_com_tramitadora: 'Comissió d’Exemple',
      codi_situacio_expedient: 'CP',
      data_cloenda: '2025-07-16T00:00:00Z',
      codi_tipologia_finalitzacio: 'LLEI',
      titol_definitiu: 'Llei 8/2025, de 30 de juliol, d’exemple',
      data_promulgacio_llei: '2025-07-30T00:00:00Z',
    }),
    expedient({ num_expedient: '200-00002/15', proponents_breu: 'Pres. Gralitat. (Govern)' }),
    expedient({
      num_expedient: '202-00001/15',
      proponents_breu: 'Grup Parlamentari A, Grup Parlamentari B, Fulana Prova (GP A)',
    }),
    expedient({
      num_expedient: '202-00002/15',
      codi_procediment: 'I',
      proponents_breu: 'Persona Inventada (CP ILP Exemple)',
      descriptors: 'tema u|tema dos',
    }),
    // El 202-00003 no existeix: la numeració pot tenir forats.
    expedient({
      num_expedient: '202-00004/15',
      // Les 23.30 UTC ja són l'endemà a Catalunya.
      data_obertura: '2026-05-31T23:30:00Z',
      proponents_breu: 'Mengano Exemple (GP B), Zutana Exemple (GP B)',
      codi_situacio_expedient: 'CP',
      data_cloenda: '2026-10-27T00:00:00Z',
    }),
  ];
  return { pagines, expedients };
}

test('llegeix totes les iniciatives de la legislatura, amb qui les presenta i com han acabat', async () => {
  const { pagines, expedients } = legislatura();
  const { fetchFals, demanades } = font(pagines, expedients);
  const resultat = await construirIniciatives(fetchFals, '2026-12-01', 0);

  assert.equal(resultat.legislatura, 15);
  assert.equal(resultat.data_consulta, '2026-12-01');
  assert.deepEqual(
    resultat.iniciatives.map((i) => [i.expedient, i.tipus, i.presentada, i.estat, i.cloenda]),
    [
      ['202-00004/15', 'proposicio', '2026-06-01', 'tancada', 'Rebuig'],
      ['202-00002/15', 'ilp', '2026-03-02', 'en tràmit', null],
      ['202-00001/15', 'proposicio', '2026-03-02', 'en tràmit', null],
      ['200-00002/15', 'projecte', '2026-03-02', 'en tràmit', null],
      ['200-00001/15', 'projecte', '2024-10-18', 'llei', null],
    ],
  );
  const [rebutjada, ilp, ambGrups, , llei] = resultat.iniciatives;
  assert.deepEqual(ambGrups!.grups, ['Grup Parlamentari A', 'Grup Parlamentari B']);
  assert.deepEqual(ambGrups!.proponents, [
    'Grup Parlamentari A',
    'Grup Parlamentari B',
    'Fulana Prova (GP A)',
  ]);
  assert.deepEqual(rebutjada!.grups, []);
  assert.equal(rebutjada!.data_cloenda, '2026-10-27');
  // Les ILP no porten els noms de la comissió promotora.
  assert.deepEqual(ilp!.proponents, []);
  assert.deepEqual(ilp!.temes, ['tema u', 'tema dos']);
  assert.deepEqual(ilp!.text_oficial, {
    url: PDF,
    pagina: 74,
    sha256: createHash('sha256')
      .update(new Uint8Array([1, 2, 3]))
      .digest('hex'),
  });
  assert.equal(ambGrups!.text_oficial, null);
  assert.deepEqual(ambGrups!.temes, []);
  assert.deepEqual(llei!.llei, {
    titol: 'Llei 8/2025, de 30 de juliol, d’exemple',
    data: '2025-07-30',
  });
  assert.equal(llei!.comissio, 'Comissió d’Exemple');
  assert.equal(llei!.url, urlExpedient('200-00001/15'));

  // Les llistes s'aturen a la primera pàgina d'una altra legislatura, i l'API es llegeix fins a cinc
  // números buits després de l'últim de les llistes.
  assert.ok(demanades.includes(`${LLISTES.projecte}?p_pagina=2`));
  const consultats = demanades
    .filter((u) => u.startsWith(API))
    .map((u) => new URL(u).searchParams.get('num_expedient'));
  assert.deepEqual(
    consultats.filter((e) => e!.startsWith('202-')),
    ['202-00001/15', '202-00002/15', '202-00003/15', '202-00004/15', '202-00005/15'].concat([
      '202-00006/15',
      '202-00007/15',
      '202-00008/15',
      '202-00009/15',
    ]),
  );
});

test('falla si una iniciativa tancada no té motiu a cap llista', async () => {
  const { pagines, expedients } = legislatura();
  expedients.push(
    expedient({
      num_expedient: '202-00005/15',
      proponents_breu: 'Grup Parlamentari A',
      codi_situacio_expedient: 'CP',
      data_cloenda: '2026-10-27T00:00:00Z',
    }),
  );
  await assert.rejects(
    construirIniciatives(font(pagines, expedients).fetchFals, '2026-12-01', 0),
    /202-00005\/15 és tancat i no surt a cap llista/,
  );
});

test('falla si la situació i el dia de cloenda no quadren', async () => {
  const { pagines, expedients } = legislatura();
  expedients[1] = { ...expedients[1]!, data_cloenda: '2026-10-27T00:00:00Z' };
  await assert.rejects(
    construirIniciatives(font(pagines, expedients).fetchFals, '2026-12-01', 0),
    /200-00002\/15 és a la situació TR amb data_cloenda/,
  );
});

test('falla si una iniciativa de les llistes no és a l’API', async () => {
  const { pagines, expedients } = legislatura();
  await assert.rejects(
    construirIniciatives(
      font(
        pagines,
        expedients.filter((e) => e.num_expedient !== '202-00001/15'),
      ).fetchFals,
      '2026-12-01',
      0,
    ),
    /202-00001\/15 de les llistes no és a l'API/,
  );
});

test('falla si un expedient no té qui el presenta', async () => {
  const { pagines, expedients } = legislatura();
  delete expedients[1]!.proponents_breu;
  await assert.rejects(
    construirIniciatives(font(pagines, expedients).fetchFals, '2026-12-01', 0),
    /200-00002\/15 no té proponents_breu/,
  );
});

test('una ILP sense el text publicat no en té', async () => {
  const { pagines, expedients } = legislatura();
  pagines[urlTramits('202-00002/15')] = tramits(
    'Obertura de la tramitació iniciativa legislativa popular;03/11/2026;;Mesa del Parlament;142;1;;',
  );
  const resultat = await construirIniciatives(font(pagines, expedients).fetchFals, '2026-12-01', 0);
  assert.equal(resultat.iniciatives.find((i) => i.tipus === 'ilp')!.text_oficial, null);
});

test('falla si els tràmits no tenen les columnes esperades', async () => {
  const { pagines, expedients } = legislatura();
  pagines[urlTramits('202-00002/15')] = Buffer.from('Tràmit;Data\n', 'latin1');
  await assert.rejects(
    construirIniciatives(font(pagines, expedients).fetchFals, '2026-12-01', 0),
    /Els tràmits de 202-00002\/15 no tenen les columnes esperades/,
  );
});
