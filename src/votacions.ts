// El recompte de cada votació del Ple, tal com el llegeix la presidència i el recull el Diari de
// Sessions (DSPC-P). No és un servidor MCP: src/dades.ts ho desa a votacions.json perquè la web ho
// pugui mostrar.
//
// El Parlament no publica el recompte en cap altre lloc: només és dins el PDF de cada Diari. La llista
// de Diaris amb el PDF de cada un només surt del cercador de publicacions del Parlament, una aplicació
// Oracle APEX que carrega els resultats amb un POST. Per això aquesta font és l'única que fa POST, i
// les còpies en desen el cos (src/procedencia.ts).
//
// Tampoc no publica qui ha votat què. El Diari només diu el nom de les persones que voten a distància
// quan la presidència els demana el vot en veu alta, i aquí no es desa: no és el vot de tothom.
import { consulta, getBytes, pausa, SourceError, text, type Fetch } from './comun.ts';
import { liniesDelPdf } from './pdf.ts';

const PARLAMENT = 'https://www.parlament.cat';
export const CERCADOR = `${PARLAMENT}/ext/r/pcat_portal/siap-cerca/cerca-de-documents?clear=100&p100_tipus_document=PUB_DSPCP&p100_ordenacio=LEG_DESC_TITOL_DESC&p100_cerca_executada=S`;
/** Les files de cada pàgina de resultats: el cercador no en dona més de 100. */
export const PER_PAGINA = 100;

/** El primer grup de `re` dins `html`, sense entitats, o un SourceError si el cercador ha canviat. */
function camp(html: string, re: RegExp, que: string) {
  const m = html.match(re);
  if (m === null) throw new SourceError(`El cercador del Parlament no té ${que}.`);
  return text(m[1]!);
}

/**
 * Tot el que el formulari del cercador envia per demanar una pàgina de resultats, tal com el construeix
 * el JavaScript d'APEX a partir de la pàgina: els camps de la regió de resultats amb el seu valor i, si
 * en tenen, la suma de control que en protegeix el valor.
 */
export function formulari(html: string) {
  const regio = html.match(
    /apex\.widget\.report\.init\("resultats_cerca","([^"]+)",\{"pageItems":"([^"]+)"/,
  );
  if (regio === null)
    throw new SourceError('El cercador del Parlament no té la regió de resultats.');
  const legislatures = html.match(/<select[^>]*id="P100_LEGISLATURA"[\s\S]*?<\/select>/);
  if (legislatures === null)
    throw new SourceError('El cercador del Parlament no té la llista de legislatures.');
  // La primera legislatura de la llista, després de «Totes les legislatures», és la més nova.
  const legislatura = legislatures[0].match(/<option value="(\d+)"/);
  if (legislatura === null)
    throw new SourceError('El cercador del Parlament no té cap legislatura a la llista.');
  const valor = (nom: string) => {
    const formes = [
      new RegExp(`<input type="hidden" name="${nom}" id="${nom}(?:_HIDDENVALUE)?" value="([^"]*)"`),
      new RegExp(`<input[^>]*id="${nom}"[^>]*value="([^"]*)"`),
      new RegExp(`<a-date-picker id="${nom}"[^>]*?(?: value="([^"]*)")?[^>]*>`),
    ];
    const select = html.match(new RegExp(`<select[^>]*id="${nom}"[\\s\\S]*?</select>`));
    if (select !== null) {
      const triat = select[0].match(/<option value="([^"]*)" selected="selected"/);
      return triat === null ? '' : text(triat[1]!);
    }
    for (const forma of formes) {
      const m = html.match(forma);
      if (m !== null) return m[1] === undefined ? '' : text(m[1]);
    }
    throw new SourceError(`El cercador del Parlament no té el camp ${nom}.`);
  };
  const instancia = camp(html, /name="p_instance" value="(\d+)"/, 'la sessió');
  return {
    legislatura: Number(legislatura[1]),
    instancia,
    // El JavaScript de la pàgina escriu «/» com a / dins les cadenes.
    regio: regio[1]!.replaceAll('\\u002F', '/'),
    idRegio: camp(html, /id="report_(\d+)_catch"/, 'el número de la regió de resultats'),
    camps: regio[2]!.split(',').map((selector) => {
      const nom = selector.replace(/^#/, '');
      const control = html.match(new RegExp(`data-for="${nom}" value="([^"]+)"`));
      return { nom, valor: valor(nom), ...(control === null ? {} : { ck: text(control[1]!) }) };
    }),
    protegits: camp(html, /id="pPageItemsProtected" value="([^"]+)"/, 'els camps protegits'),
    sal: camp(html, /name="p_page_submission_id" value="(\d+)"/, "l'identificador del formulari"),
  };
}

/** El cos del POST que demana una pàgina de resultats del cercador. */
export function peticioDeResultats(f: ReturnType<typeof formulari>, desplacament: number) {
  const fixos: Record<string, string> = {
    P100_LEGISLATURA: String(f.legislatura),
    P100_PAGE_OFFSET: String(desplacament),
    P100_PAGE_LIMIT: String(PER_PAGINA),
  };
  const itemsToSubmit = f.camps.map(({ nom, valor, ck }) => {
    const v = Object.hasOwn(fixos, nom) ? fixos[nom]! : valor;
    // El tipus de document és una llista de valors: APEX l'envia com una matriu.
    const item =
      nom === 'P100_TIPUS_DOCUMENT' ? { n: nom, v: v.split('|'), s: '|' } : { n: nom, v };
    return ck === undefined ? item : { ...item, ck };
  });
  return new URLSearchParams({
    p_flow_id: '300',
    p_flow_step_id: '100',
    p_instance: f.instancia,
    p_debug: '',
    p_request: `PLUGIN=${f.regio}`,
    p_widget_action: 'reset',
    x01: f.idRegio,
    p_json: JSON.stringify({
      pageItems: { itemsToSubmit, protected: f.protegits, rowVersion: '', formRegionChecksums: [] },
      salt: f.sal,
    }),
  });
}

/** Les files d'una pàgina de resultats: cada Diari, el dia, les sessions que recull i el PDF. */
export function llegirResultats(html: string) {
  if (!html.includes('id="report_resultats_cerca"'))
    throw new SourceError(
      `El cercador del Parlament no ha tornat resultats: ${html.slice(0, 200)}`,
    );
  const files = html.split('<tr>').filter((fila) => fila.includes('headers="TITOL_DOCUMENT"'));
  return files.map((fila) => {
    const cela = (nom: string) =>
      camp(fila, new RegExp(`headers="${nom}"[^>]*>([\\s\\S]*?)</td>`), `la columna ${nom}`);
    const titol = cela('TITOL_DOCUMENT');
    const data = cela('DATA_DOCUMENT').match(/^(\d\d)\/(\d\d)\/(\d{4})$/);
    if (data === null) throw new SourceError(`${titol} no té una data del cercador.`);
    const sessions = camp(fila, /headers="SESSIONS">([\s\S]*?)<\/td>/, 'les sessions');
    const pdf = fila.match(
      /href="(https:\/\/www\.parlament\.cat\/api\/siapcerca\/v1\/document\?id_document=\d+)"/,
    );
    if (pdf === null) throw new SourceError(`${titol} no té l'enllaç al PDF.`);
    if (!/^DSPC-P \d+$/.test(titol))
      throw new SourceError(`Un resultat no és un Diari del Ple: ${titol}.`);
    const llistaDeSessions = [...sessions.matchAll(/(\d+\.\d+), ([^\d]+?)(?=\s+\d+\.\d+,|$)/g)].map(
      ([, numero, caracter]) => ({ numero: numero!, caracter: caracter! }),
    );
    if (llistaDeSessions.length === 0)
      throw new SourceError(`${titol} no diu de quina sessió és: «${sessions}».`);
    return {
      titol,
      legislatura: Number(cela('LEGISLATURA')),
      data: `${data[3]}-${data[2]}-${data[1]}`,
      // «56.2, ordinària» o, si un Diari en recull més d'una, «50.3, ordinària 51.1, específica».
      sessions: llistaDeSessions,
      url: pdf[1]!,
    };
  });
}

/**
 * Una línia d'encapçalament de pàgina del Diari, «DSPC-P 122», seguida del dia, la sessió (no sempre) i
 * el número de pàgina. Aquestes línies es treuen perquè tallen les frases del text.
 */
const CAPCALERA = /^DSPC-P \d+$/;
const DIA = /^\d{1,2} (?:d(?:e |’))?\p{L}+ de \d{4}$/u;

/**
 * El text del Diari en un sol paràgraf, amb un marcador «⟦302-00310/15⟧» on hi ha un encapçalament
 * amb el número d'expedient de l'assumpte que es debat. Torna també els números de pàgina, per
 * comprovar que el text surt en ordre.
 */
export function textDelDiari(linies: string[]) {
  const pagines: number[] = [];
  // La primera capçalera amb la línia de la sessió: les d'abans són de la taula de contingut.
  let primeraDeSessio: number | null = null;
  const net: string[] = [];
  // Les línies que fa la capçalera que comença a la línia i, o 0 si no n'hi comença cap. Els Diaris de
  // les primeres sessions de la legislatura no hi tenen la línia de la sessió.
  const capcalera = (i: number) => {
    if (i + 2 >= linies.length || !CAPCALERA.test(linies[i]!) || !DIA.test(linies[i + 1]!))
      return 0;
    const ambSessio = /^Sessió /.test(linies[i + 2]!) ? 1 : 0;
    const pagina = linies[i + 2 + ambSessio];
    if (pagina === undefined || !/^\d+$/.test(pagina)) return 0;
    pagines.push(Number(pagina));
    if (ambSessio === 1 && primeraDeSessio === null) primeraDeSessio = pagines.length - 1;
    return 3 + ambSessio;
  };
  for (let i = 0; i < linies.length; i++) {
    const linia = linies[i]!;
    const llargada = capcalera(i);
    if (llargada > 0) i += llargada - 1;
    else if (linia === '-' && net.length > 0 && i + 1 < linies.length) {
      // El guionet de partició de mots va sol en una línia: «competènci» «-» «es». Si el mot es parteix
      // entre dues pàgines, la capçalera de la pàgina nova va entremig.
      i += 1 + capcalera(i + 1);
      if (i < linies.length) net[net.length - 1] += linies[i]!;
    } else if (/^\d{3}-\d{5}\/\d{2}$/.test(linia)) net.push(`⟦${linia}⟧`);
    else net.push(linia);
  }
  return { text: net.join(' ').replace(/\s+/g, ' '), pagines, primeraDeSessio };
}

/**
 * Una votació del Diari. Quan és per unanimitat, el Diari no diu quants vots hi ha hagut. Un recompte
 * que la frase no diu («aprovat per 74 vots a favor i 35 en contra», sense abstencions) és null, no
 * zero; i si la frase no quadra (un nombre que no se sap de què és, o més vots que escons), els tres
 * són null i només queda la frase.
 */
export type Votacio = {
  expedient: string;
  anunci: string | null;
  text: string;
  resultat: 'aprovat' | 'rebutjat' | 'convalidat' | null;
} & (
  | { unanimitat: true; a_favor: null; en_contra: null; abstencions: null }
  | {
      unanimitat: false;
      a_favor: number | null;
      en_contra: number | null;
      abstencions: number | null;
    }
);

/** Els escons del Parlament: un recompte més gran és una frase mal dita o mal transcrita. */
const ESCONS = 135;

/** Una frase sense el marcador d'expedient ni el nom de la presidència que la diu. */
const senseQuiParla = (frase: string) =>
  frase
    .slice(frase.lastIndexOf('⟧') + 1)
    .replace(
      /^\s*(?:El president|La presidenta|El vicepresident \p{L}+|La vicepresidenta \p{L}+)\s/u,
      '',
    )
    .trim();

/** Els nombres petits, que el Diari escriu amb lletres: «dues abstencions», «un vot en contra». */
const PARAULES: Record<string, number> = {
  cap: 0,
  un: 1,
  una: 1,
  dos: 2,
  dues: 2,
  tres: 3,
  quatre: 4,
  cinc: 5,
  sis: 6,
  set: 7,
  vuit: 8,
  nou: 9,
  deu: 10,
};
const NOMBRE = `(?:\\d+|${Object.keys(PARAULES).join('|')})`;

/** «105», «cap» o «dues» com a nombre. */
const nombre = (paraula: string) =>
  Object.hasOwn(PARAULES, paraula) ? PARAULES[paraula]! : Number(paraula);

// El punt d'una frase va seguit d'una majúscula: «punts 2. b , 2. c» (subapartats) no en són el final.
const FI_DE_FRASE = /(?<=[.?!])\s+(?=[\p{Lu}«¿¡])/gu;

const sentitDelVerb = (verb: string) =>
  /^aprova|^adopta|^acorda/.test(verb)
    ? 'aprovat'
    : /^rebutja/.test(verb)
      ? 'rebutjat'
      : /^convalida|^valida/.test(verb)
        ? 'convalidat'
        : null;

// Les frases de resultat que diu la presidència: «Aquest punt ha estat aprovat per 70 vots…», «Ha
// quedat aprovada per…», «Aquests punts s’han aprovat per…», «El text … queda aprovat per…», «El
// resultat de la votació ha estat el següent: 70 vots…» o «… és el següent:», la correcció «el
// resultat, computant aquest vot, seria…», i els empats («S’ha produït un empat: 44 vots…»).
// Només compten si després hi ha un recompte o «unanimitat»: «ha estat aprovat per aquest Parlament»,
// dins d'un discurs, no és un resultat.
const RESULTAT = new RegExp(
  `(?:${[
    `\\b(?:(?:[Hh]an?|[Ss][’']han?) (?:(?:estat|quedat) )?|[Qq]ueda(?:n)? )(\\p{L}+),? (?:per|amb) (${NOMBRE} vots? [^.]*|unanimitat[^.]*)`,
    `\\b[Ee]l resultat(?: de la votació)? (?:ha estat|és|són)(?: el següent:| de:)? (${NOMBRE} vots? [^.]*)`,
    `\\b[Ee]l resultat, computant [^,.]*, seria (${NOMBRE} vots? [^.]*)`,
    `\\bempat(?: persisteix)?: (${NOMBRE} vots? [^.]*)`,
  ]
    .map((r) => `(?:${r})`)
    .join('|')})\\.`,
  'gu',
);
const A_FAVOR = new RegExp(`\\b(${NOMBRE})(?: vots?)? (?:a favor|favor|favorables?)\\b`, 'g');
const EN_CONTRA = new RegExp(`\\b(${NOMBRE})(?: vots?)? (?:en contra|contraris?)\\b`, 'g');
const ABSTENCIONS = new RegExp(`\\b(${NOMBRE})(?: vots? d’)? abs-? ?ten`, 'g');

// «… i hi ha hagut un diputat o una diputada que no ha votat», «5 diputats no han votat»: no és cap
// dels tres recomptes, i no es desa.
const NO_VOTEN = new RegExp(
  `\\b${NOMBRE} (?:diputa|persones)[^.]*?no (?:ha|han) (?:votat|participat)|\\bno han votat ${NOMBRE} \\p{L}+`,
  'giu',
);

/** Els tres recomptes d'una frase, o null si no quadra. */
function recomptes(tota: string) {
  const frase = tota.replace(NO_VOTEN, '');
  const compta = (re: RegExp) => {
    const trobats = [...frase.matchAll(re)];
    return { n: trobats.length === 1 ? nombre(trobats[0]![1]!) : null, trobats: trobats.length };
  };
  const [a_favor, en_contra, abstencions] = [A_FAVOR, EN_CONTRA, ABSTENCIONS].map(compta);
  // Els nombres que van davant d'un vot: «cap equivocació» o «els punts 4, 10» no en són.
  const xifres = [
    ...frase.matchAll(
      new RegExp(`\\b${NOMBRE}(?= (?:vots?\\b|abs|en contra|a favor|favor|contrari))`, 'g'),
    ),
  ].length;
  const llegits = a_favor!.trobats + en_contra!.trobats + abstencions!.trobats;
  const suma = [a_favor!.n, en_contra!.n, abstencions!.n].reduce((t: number, n) => t + (n ?? 0), 0);
  // Cada nombre de la frase ha de ser d'un recompte, una sola vegada, i no poden passar dels escons.
  if (
    llegits !== xifres ||
    [a_favor, en_contra, abstencions].some((c) => c!.trobats > 1) ||
    suma > ESCONS
  )
    return { a_favor: null, en_contra: null, abstencions: null };
  return { a_favor: a_favor!.n, en_contra: en_contra!.n, abstencions: abstencions!.n };
}

/**
 * Cada votació d'un Diari: el número d'expedient de l'encapçalament sota el qual es vota, la frase de
 * la presidència que anuncia què es vota, la frase que en diu el resultat, i el recompte.
 */
export function llegirVotacions(text: string, nom: string) {
  const votacions: Votacio[] = [];
  let anterior = 0;
  for (const m of text.matchAll(RESULTAT)) {
    const abans = text.slice(0, m.index);
    const expedients = [...abans.matchAll(/⟦(\d{3}-\d{5}\/\d{2})⟧/g)];
    const expedient = expedients.at(-1);
    if (expedient === undefined)
      throw new SourceError(`${nom} té una votació abans de cap encapçalament: ${m[0]}`);
    // La frase sencera: des del final de l'anterior, sense l'encapçalament ni el nom de qui presideix.
    const finals = [...text.slice(0, m.index + 1).matchAll(FI_DE_FRASE)];
    const inici = finals.length === 0 ? 0 : finals.at(-1)!.index + finals.at(-1)![0].length;
    const frase = senseQuiParla(text.slice(inici, m.index + m[0].length));
    const tram = text.slice(Math.max(anterior, expedient.index), m.index);
    anterior = m.index + m[0].length;
    // Si la frase del recompte no diu el resultat, el diu la següent: «Vist el resultat de la votació,
    // el Decret llei 4/2026 ha estat validat.» Si n'hi ha més d'una cosa («… i d'acord amb l'article
    // 158.4 …»), no es dedueix res.
    const seguent = text
      .slice(anterior)
      .match(/^\s*Vist el resultat de la votació, [^.]*?\b(?:ha|han) (?:estat|quedat) (\p{L}+)\./u);
    const verb = m[1] ?? (seguent === null ? null : seguent[1]!);
    const resultat = verb === null ? null : sentitDelVerb(verb);
    const recompte = m[2] ?? m[3] ?? m[4] ?? m[5]!;
    const vots = /^unanimitat/.test(recompte)
      ? { unanimitat: true as const, a_favor: null, en_contra: null, abstencions: null }
      : { unanimitat: false as const, ...recomptes(recompte) };

    // Un resultat just després d'un altre, sense cap «Comença la votació.» ni cap «Votem…» entremig, el
    // corregeix:
    // «… per unanimitat. (Remor de veus.) Ah, no… Aquests punts s’han aprovat per 133 vots…», o un
    // vot a distància que s'hi afegeix.
    const darrera = votacions.at(-1);
    if (
      darrera !== undefined &&
      darrera.expedient === expedient[1] &&
      !tram.includes('Comença la votació.') &&
      !/\b(?:[Vv]otem|[Vv]otarem|[Tt]ornem a votar|[Rr]epetim la votació)\b/.test(tram) &&
      tram.length < 400
    ) {
      votacions[votacions.length - 1] = {
        ...darrera,
        ...vots,
        text: `${darrera.text} ${frase}`,
        resultat: resultat === null ? darrera.resultat : resultat,
      };
      continue;
    }
    // La frase de la presidència que diu què es vota és just abans de «Comença la votació.», si n'hi ha.
    const trossos = tram.split('Comença la votació.');
    const anuncis =
      trossos.length < 2
        ? []
        : trossos
            .at(-2)!
            .split(FI_DE_FRASE)
            .filter((f) => /\bvot/i.test(f));
    const anunci = anuncis.length === 0 ? null : senseQuiParla(anuncis.at(-1)!);
    votacions.push({ expedient: expedient[1]!, anunci, text: frase, resultat, ...vots });
  }
  return votacions;
}

/** Les votacions d'un Diari a partir dels bytes del PDF. */
export function llegirDiari(bytes: Uint8Array, nom: string) {
  const { text, pagines, primeraDeSessio } = textDelDiari(liniesDelPdf(bytes, nom));
  if (pagines.length === 0) throw new SourceError(`${nom} no té cap encapçalament de pàgina.`);
  // Les pàgines han de ser totes i en ordre: una que falta, o un flux tallat que se'n menja la
  // capçalera, deixaria votacions fora sense cap avís.
  // Entre la taula de contingut i el text de la sessió hi ha la pàgina de crèdits, sense capçalera.
  // Des de la primera pàgina de la sessió (o des del principi, als Diaris que no diuen la sessió a la
  // capçalera), hi han de ser totes.
  const inici = primeraDeSessio === null ? 0 : primeraDeSessio;
  const salts = pagines.flatMap((p, i) =>
    i > 0 && (p <= pagines[i - 1]! || (i > inici && p !== pagines[i - 1]! + 1))
      ? [`${pagines[i - 1]} → ${p}`]
      : [],
  );
  if (salts.length > 0)
    throw new SourceError(
      `Les pàgines de ${nom} no surten totes i en ordre (${salts.join(', ')}): el text es llegiria barrejat o incomplet.`,
    );
  return llegirVotacions(text, nom);
}

/** Tots els Diaris del Ple de la legislatura en curs, amb les votacions de cadascun. */
export async function construirVotacions(fetchImpl: Fetch, avui: string, pausaMs = 300) {
  const pagina = await consulta(fetchImpl, CERCADOR, { headers: { Accept: 'text/html' } });
  const f = formulari(await pagina.text());
  // APEX guarda l'estat del formulari a la sessió: els POST han d'anar amb la galeta de la pàgina.
  const galeta = pagina.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  const diaris = [];
  for (let desplacament = 0; ; desplacament += PER_PAGINA) {
    await pausa(pausaMs);
    const resposta = await consulta(
      fetchImpl,
      `${PARLAMENT}/ext/wwv_flow.ajax?p_context=siap-cerca/cerca-de-documents/${f.instancia}`,
      {
        method: 'POST',
        body: peticioDeResultats(f, desplacament),
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          // A la reproducció des de les còpies no hi ha capçaleres: la galeta no hi fa falta.
          ...(galeta === '' ? {} : { Cookie: galeta }),
        },
      },
    );
    const files = llegirResultats(await resposta.text());
    const altres = files.filter((d) => d.legislatura !== f.legislatura);
    if (altres.length > 0)
      throw new SourceError(
        `El cercador ha tornat ${altres[0]!.titol} de la legislatura ${altres[0]!.legislatura}.`,
      );
    diaris.push(...files);
    // Si el cercador no fes cas del desplaçament, tornaria sempre la mateixa pàgina.
    if (new Set(diaris.map((d) => d.titol)).size !== diaris.length)
      throw new SourceError(
        `El cercador ha tornat un Diari repetit a la pàgina ${desplacament / PER_PAGINA + 1}.`,
      );
    if (files.length < PER_PAGINA) break;
  }
  const titols = new Set(diaris.map((d) => d.titol));
  if (diaris.length === 0 || titols.size !== diaris.length)
    throw new SourceError(
      `El cercador ha tornat ${diaris.length} Diaris i ${titols.size} de diferents.`,
    );

  const ambVotacions = [];
  for (const diari of diaris) {
    await pausa(pausaMs);
    ambVotacions.push({
      ...diari,
      votacions: llegirDiari(await getBytes(fetchImpl, diari.url), diari.titol),
    });
  }
  return {
    font: 'Parlament de Catalunya: Diari de Sessions del Ple',
    url: CERCADOR,
    data_consulta: avui,
    legislatura: f.legislatura,
    nota: 'El recompte de cada votació és el que llegeix la presidència i recull el Diari de Sessions del Ple, en PDF. `text` és la frase literal del Diari; `anunci`, la frase de la presidència que diu què es vota, si n’hi ha. `expedient` és el de l’encapçalament sota el qual es vota. El Parlament no publica qui ha votat què: el Diari només diu el vot de les persones que voten a distància, i aquí no es desa. Quan es vota per unanimitat, el Diari no diu quants vots hi ha hagut.',
    diaris: ambVotacions,
  };
}
