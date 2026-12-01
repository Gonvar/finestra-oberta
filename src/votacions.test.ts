// Un cercador i uns PDF sintètics amb la forma dels del Parlament de l'1/12/2026. Els títols, els
// números i els recomptes són inventats.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateSync } from 'node:zlib';
import { SourceError, type Fetch } from './comun.ts';
import { liniesDelPdf } from './pdf.ts';
import {
  CERCADOR,
  construirVotacions,
  formulari,
  llegirDiari,
  llegirResultats,
  llegirVotacions,
  PER_PAGINA,
  peticioDeResultats,
  textDelDiari,
} from './votacions.ts';

/**
 * Un PDF amb un flux de contingut per pàgina: cada línia és un Tm i una cadena, amb una marca de
 * contingut que porta una cadena que no és text. El tipus de lletra, dins d'un flux d'objectes, diu que
 * el codi 30 és la lligadura «fi» i el 31 un espai no separable. Els fluxos són al fitxer en l'ordre
 * contrari de les pàgines, que és el de l'arbre.
 */
function pdf(pagines: string[][], ordre = pagines.map((_, i) => i)) {
  const objecte = (num: number, cos: string) =>
    Buffer.from(`${num} 0 obj\n${cos}\nendobj\n`, 'latin1');
  const flux = (num: number, dic: string, dades: Buffer) => {
    const comprimit = deflateSync(dades);
    return Buffer.concat([
      Buffer.from(
        `${num} 0 obj\n<<${dic}/Length ${comprimit.length}/Filter/FlateDecode>>stream\r\n`,
        'latin1',
      ),
      comprimit,
      Buffer.from('\r\nendstream\nendobj\n', 'latin1'),
    ]);
  };
  const font = '<</Type/Font/Subtype/Type1/BaseFont/Exemple/Encoding 4 0 R>>';
  const codificacio = '<</Type/Encoding/Differences[30/f_i/uni00A0]>>';
  const capcaleraObjectes = `3 0 4 ${font.length + 1} `;
  const objectes = flux(
    5,
    `/Type/ObjStm/N 2/First ${capcaleraObjectes.length}`,
    Buffer.from(`${capcaleraObjectes}${font}\n${codificacio}`, 'latin1'),
  );
  const fills = ordre.map((i) => `${10 + 2 * i} 0 R`).join(' ');
  const fluxos = pagines
    .map((linies, i) => {
      const contingut = `/P <</Lang (ca)/MCID 0>> BDC BT\n/F1 1 Tf\n${linies.map((l, j) => `1 0 0 1 72 ${700 - j * 12} Tm\n(${l.replaceAll('(', '\\(').replaceAll(')', '\\)')})Tj`).join('\n')}\nET EMC`;
      return Buffer.concat([
        objecte(10 + 2 * i, `<</Type/Page/Parent 2 0 R/Contents ${11 + 2 * i} 0 R>>`),
        flux(11 + 2 * i, '', Buffer.from(contingut, 'latin1')),
      ]);
    })
    .reverse();
  return new Uint8Array(
    Buffer.concat([
      Buffer.from('%PDF-1.6\n', 'latin1'),
      objecte(1, '<</Type/Catalog/Pages 2 0 R>>'),
      objecte(
        2,
        `<</Type/Pages/Kids[${fills}]/Count ${pagines.length}/Resources<</Font<</F1 3 0 R>>>>>>`,
      ),
      objectes,
      ...fluxos,
    ]),
  );
}

const capcalera = (pagina: number) => [
  'DSPC-P 122',
  '5 de novembre de 2026',
  'Sessió 56.2',
  String(pagina),
];

const DIARI = [
  ['TAULA DE CONTINGUT', 'Moció sobre els trens', '302-00001/15', '3', ...capcalera(2)],
  [
    ...capcalera(3),
    'Moció sobre els trens',
    '302-00001/15',
    'El president',
    'Votem el punt 1.',
    'Comença la votació.',
    'El president',
    'Aquest punt ha estat rebutjat per 70 vots en contra, 60 vots a favor i 3 absten',
    '-',
    'cions.',
  ],
  [
    ...capcalera(4),
    'Votem el punt 2. Comença la votació.',
    'Senyor Exemple?',
    'Persona Exemple',
    'Sí.',
    'El president',
    'Aquest punt ha estat aprovat per 120 vots a favor, cap vot en contra i 13 abstencions.',
    'Ha estat aprovat per aquest Parlament en altres ocasions.',
    'Proposició de llei de les biblioteques',
    '202-00002/15',
    'Comença la votació.',
    'Aquests punts han estat aprovats per unanimitat.',
  ],
];

test('el lector de PDF treu el text de cada pàgina en ordre, amb els accents de WinAnsi i les lligadures del tipus de lletra', () => {
  const linies = liniesDelPdf(
    pdf([
      ['Moci\\363 sobre l\\222habitatge', 'Comen\\347a la votaci\\363.'],
      ['Modi\\036caci\\363 de\\037la llei', 'L\x92Ajuntament'],
    ]),
    'prova',
  );
  assert.deepEqual(linies, [
    'Moció sobre l’habitatge',
    'Comença la votació.',
    'Modificació de la llei',
    'L’Ajuntament',
  ]);
  assert.throws(() => liniesDelPdf(new Uint8Array([1, 2, 3]), 'prova'), SourceError);
});

test('el text del Diari treu les capçaleres de pàgina, ajunta els mots partits i marca els expedients', () => {
  const { text, pagines } = textDelDiari(DIARI.flat());
  assert.deepEqual(pagines, [2, 3, 4]);
  assert.match(text, /3 abstencions\./);
  assert.doesNotMatch(text, /DSPC-P 122/);
  assert.match(text, /Moció sobre els trens ⟦302-00001\/15⟧ El president/);
  // Un mot partit entre dues pàgines: la capçalera va entre el guionet i la resta del mot.
  assert.deepEqual(textDelDiari(['impor', '-', ...capcalera(5), 'tància']), {
    text: 'importància',
    pagines: [5],
    primeraDeSessio: 0,
  });
  // Els Diaris de les primeres sessions no tenen la línia de la sessió a la capçalera.
  assert.deepEqual(textDelDiari(['DSPC-P 4', '25 de juliol de 2024', '8', 'Sessió 4']), {
    text: 'Sessió 4',
    pagines: [8],
    primeraDeSessio: null,
  });
});

test('cada votació té el seu expedient, l’anunci, la frase literal i el recompte', () => {
  const votacions = llegirDiari(pdf(DIARI), 'DSPC-P 122');
  assert.deepEqual(votacions, [
    {
      expedient: '302-00001/15',
      anunci: 'Votem el punt 1.',
      text: 'Aquest punt ha estat rebutjat per 70 vots en contra, 60 vots a favor i 3 abstencions.',
      resultat: 'rebutjat',
      unanimitat: false,
      a_favor: 60,
      en_contra: 70,
      abstencions: 3,
    },
    {
      expedient: '302-00001/15',
      anunci: 'Votem el punt 2.',
      text: 'Aquest punt ha estat aprovat per 120 vots a favor, cap vot en contra i 13 abstencions.',
      resultat: 'aprovat',
      unanimitat: false,
      a_favor: 120,
      en_contra: 0,
      abstencions: 13,
    },
    {
      expedient: '202-00002/15',
      anunci: null,
      text: 'Aquests punts han estat aprovats per unanimitat.',
      resultat: 'aprovat',
      unanimitat: true,
      a_favor: null,
      en_contra: null,
      abstencions: null,
    },
  ]);
});

test('un recompte que la frase no diu és null, no zero, i una frase que no quadra no en dona cap', () => {
  const recompte = (frase: string) =>
    llegirVotacions(`⟦302-00001/15⟧ Votem el punt 1. Comença la votació. ${frase}`, 'prova').map(
      (v) => [v.a_favor, v.en_contra, v.abstencions],
    );
  assert.deepEqual(recompte('Aquest punt ha estat aprovat per 70 vots a favor i 3 abstencions.'), [
    [70, null, 3],
  ]);
  // Més vots que escons, i un nombre que no se sap de què és: es desa la frase, sense recompte.
  assert.deepEqual(
    recompte(
      'Aquest punt ha estat aprovat per 100 vots a favor, 40 vots en contra i cap abstenció.',
    ),
    [[null, null, null]],
  );
  assert.deepEqual(
    recompte(
      'El decret llei ha estat aprovat per 52 vots a vots a favor, 28 vots en contra i 55 vots a favor.',
    ),
    [[null, null, null]],
  );
  assert.deepEqual(
    recompte('Han estat rebutjades per 73 vots en contra, 62 favorables i cap abs- tenció.'),
    [[62, 73, 0]],
  );
  assert.deepEqual(
    recompte(
      'El resultat de la votació és de: 117 vots a favor, 12 abstenció, 5 diputats no han votat.',
    ),
    [[117, null, 12]],
  );
  assert.deepEqual(
    recompte('S’ha produït un empat: 44 vots a favor, 44 vots en contra i 46 abstencions.'),
    [[44, 44, 46]],
  );
  assert.deepEqual(
    recompte(
      'El text de la llei queda aprovat per 102 vots a favor, 2 vots en contra i 29 abstencions.',
    ),
    [[102, 2, 29]],
  );
  assert.throws(
    () => llegirVotacions('Aquest punt ha estat aprovat per unanimitat.', 'prova'),
    /cap encapçalament/,
  );
});

test('el recompte amb nombres en lletres, la frase «El resultat…», la correcció, el resultat de la frase següent i una votació sense «Comença»', () => {
  const votacions = llegirVotacions(
    [
      'Decret llei 4/2026 ⟦203-00033/15⟧ Passem a la votació sobre la validació del Decret llei 4/2026.',
      'Comença la votació. El resultat de la votació ha estat el següent: 110 vots a favor, un vot en contra i dues abstencions.',
      'Senyor Exemple? Sí. Per tant, el resultat, computant aquest vot, seria 111 vots a favor, un vot en contra i dues abstencions.',
      'Vist el resultat de la votació, el Decret llei 4/2026 ha estat validat.',
      'Moció sobre els trens ⟦302-00001/15⟧ Votem els punts 2. b , 2. c i 3. Comença la votació.',
      'Molt bé. Per tant, el resultat de la votació ha estat el següent: 70 vots en contra, 60 vots a favor i cap abstenció.',
      'Vist el resultat de la votació, aquesta moció ha estat rebutjada.',
      // Sense «Comença la votació.», però amb «Votem»: és una altra votació, no una correcció.
      'Votem el punt 4. Aquest punt ha estat aprovat per 100 vots a favor, 30 vots en contra i cap abstenció.',
    ].join(' '),
    'prova',
  );
  assert.deepEqual(
    votacions.map((v) => [
      v.expedient,
      v.anunci,
      v.resultat,
      v.a_favor,
      v.en_contra,
      v.abstencions,
    ]),
    [
      [
        '203-00033/15',
        'Passem a la votació sobre la validació del Decret llei 4/2026.',
        'convalidat',
        111,
        1,
        2,
      ],
      ['302-00001/15', 'Votem els punts 2. b , 2. c i 3.', 'rebutjat', 60, 70, 0],
      ['302-00001/15', null, 'aprovat', 100, 30, 0],
    ],
  );
  assert.match(votacions[0]!.text, /110 vots a favor.*computant aquest vot, seria 111/);
});

test('les pàgines desordenades o que falten són un error: el text es llegiria barrejat o incomplet', () => {
  assert.throws(
    () => llegirDiari(pdf(DIARI, [0, 2, 1]), 'DSPC-P 122'),
    /no surten totes i en ordre/,
  );
  // La pàgina de crèdits, entre la taula de contingut i la sessió, no té capçalera.
  const taula = ['DSPC-P 122', '5 de novembre de 2026', '2', 'Taula de contingut'];
  assert.doesNotThrow(() =>
    llegirDiari(pdf([taula, ['DL: B-27.966-1980'], ...DIARI.slice(1)]), 'DSPC-P 122'),
  );
  // Una pàgina que falta també: se'n perdrien les votacions.
  assert.throws(
    () => llegirDiari(pdf([DIARI[0]!, DIARI[2]!]), 'DSPC-P 122'),
    /no surten totes i en ordre/,
  );
});

// El cercador d'APEX: la pàgina amb el formulari i la resposta del POST amb la taula.
const PAGINA = `<form><input type="hidden" name="p_flow_id" value="300" id="pFlowId" /><input type="hidden" name="p_instance" value="123456" id="pInstance" /><input type="hidden" name="p_page_submission_id" value="98765" id="pPageSubmissionId" />
<input type="hidden" id="pPageItemsProtected" value="UDEw&#x2F;abc" />
<input type="hidden" name="P100_CERCA_EXECUTADA" id="P100_CERCA_EXECUTADA" value="S">
<input type="hidden" name="P100_MOSTRA_DSPC" id="P100_MOSTRA_DSPC" value="S"><input type="hidden" data-for="P100_MOSTRA_DSPC" value="ck&#x2F;1">
<select  id="P100_LEGISLATURA" name="P100_LEGISLATURA"><option value="" selected="selected" >- Totes les legislatures -</option>
<option value="15">XV legislatura</option>
<option value="13">XIII-XIV legislatura</option></select>
<input type="hidden" name="P100_TIPUS_DOCUMENT" id="P100_TIPUS_DOCUMENT_HIDDENVALUE" value="PUB_DSPCP">
<input type="text"  id="P100_TITOL" name="P100_TITOL" value="" size="30"  />
<a-date-picker id="P100_DATA_INI" format="DD"></a-date-picker>
<input type="hidden" name="P100_PAGE_OFFSET" id="P100_PAGE_OFFSET" value="0">
<select id="P100_PAGE_LIMIT"><option value="15" selected="selected" >15</option><option value="100">100</option></select>
<div id="report_4242_catch"></div></form>
<script>(function(){apex.widget.report.init("resultats_cerca","UkVH\\u002Fxyz",{"pageItems":"#P100_CERCA_EXECUTADA,#P100_LEGISLATURA,#P100_TIPUS_DOCUMENT,#P100_TITOL,#P100_DATA_INI,#P100_PAGE_OFFSET,#P100_PAGE_LIMIT,#P100_MOSTRA_DSPC"});})();</script>`;

const filaResultat = (n: number, sessions: string, id: number, legislatura = 15) =>
  `<tr><td class="t-Report-cell"  headers="TITOL_DOCUMENT" role="rowheader" >DSPC-P ${String(n).padStart(3, '0')}</td><td class="t-Report-cell"  headers="LEGISLATURA">${legislatura}</td><td class="t-Report-cell"  headers="DATA_DOCUMENT">05&#x2F;11&#x2F;2026</td><td class="t-Report-cell"  headers="SESSIONS"><p>${sessions}</p></td><td class="t-Report-cell"  align="center"  headers="DESCARREGAR"><a href="https://www.parlament.cat/api/siapcerca/v1/document?id_document=${id}" title="Veure">x</a></td></tr>`;
const resultats = (files: string[]) =>
  `<div id="report_4242_catch"><div class="t-Report" id="report_resultats_cerca"><table><tbody>${files.join('\n')}</tbody></table></div></div>`;

test('el formulari del cercador demana els Diaris de la legislatura més nova, cent per pàgina', () => {
  const f = formulari(PAGINA);
  assert.equal(f.legislatura, 15);
  assert.equal(f.regio, 'UkVH/xyz');
  assert.equal(f.protegits, 'UDEw/abc');
  const cos = peticioDeResultats(f, PER_PAGINA);
  assert.equal(cos.get('p_request'), 'PLUGIN=UkVH/xyz');
  assert.equal(cos.get('x01'), '4242');
  const json = JSON.parse(cos.get('p_json')!);
  assert.equal(json.salt, '98765');
  assert.deepEqual(json.pageItems.itemsToSubmit, [
    { n: 'P100_CERCA_EXECUTADA', v: 'S' },
    { n: 'P100_LEGISLATURA', v: '15' },
    { n: 'P100_TIPUS_DOCUMENT', v: ['PUB_DSPCP'], s: '|' },
    { n: 'P100_TITOL', v: '' },
    { n: 'P100_DATA_INI', v: '' },
    { n: 'P100_PAGE_OFFSET', v: '100' },
    { n: 'P100_PAGE_LIMIT', v: '100' },
    { n: 'P100_MOSTRA_DSPC', v: 'S', ck: 'ck/1' },
  ]);
  assert.throws(() => formulari('<html></html>'), SourceError);
});

test('cada resultat diu el Diari, el dia, les sessions que recull i el PDF', () => {
  assert.deepEqual(
    llegirResultats(resultats([filaResultat(110, '50.3, ordinària <br> 51.1, específica', 7)])),
    [
      {
        titol: 'DSPC-P 110',
        legislatura: 15,
        data: '2026-11-05',
        sessions: [
          { numero: '50.3', caracter: 'ordinària' },
          { numero: '51.1', caracter: 'específica' },
        ],
        url: 'https://www.parlament.cat/api/siapcerca/v1/document?id_document=7',
      },
    ],
  );
  assert.throws(() => llegirResultats('{"error":"ORA-20987"}'), /no ha tornat resultats/);
});

test('construirVotacions llegeix el cercador amb la galeta de la pàgina i cada PDF', async () => {
  const demanades: string[] = [];
  const fetchImpl: Fetch = async (input, init) => {
    const url = String(input);
    demanades.push(`${init?.method ?? 'GET'} ${url}`);
    if (url === CERCADOR)
      return new Response(PAGINA, {
        headers: { 'Set-Cookie': 'ORA_WWV_APP_300=ABC; path=/; HttpOnly' },
      });
    if (url.includes('wwv_flow.ajax')) {
      assert.equal(new Headers(init!.headers).get('Cookie'), 'ORA_WWV_APP_300=ABC');
      return new Response(resultats([filaResultat(122, '56.2, ordinària', 1)]));
    }
    return new Response(pdf(DIARI));
  };
  const dades = await construirVotacions(fetchImpl, '2026-12-01', 0);
  assert.deepEqual(demanades, [
    `GET ${CERCADOR}`,
    'POST https://www.parlament.cat/ext/wwv_flow.ajax?p_context=siap-cerca/cerca-de-documents/123456',
    'GET https://www.parlament.cat/api/siapcerca/v1/document?id_document=1',
  ]);
  assert.equal(dades.legislatura, 15);
  assert.equal(dades.diaris[0]!.votacions.length, 3);
});

test('un resultat d’una altra legislatura és un error', async () => {
  const fetchImpl: Fetch = async (input) =>
    String(input) === CERCADOR
      ? new Response(PAGINA)
      : new Response(resultats([filaResultat(150, '72.1, ordinària', 2, 13)]));
  await assert.rejects(construirVotacions(fetchImpl, '2026-12-01', 0), /legislatura 13/);
});
