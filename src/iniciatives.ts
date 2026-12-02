// Les iniciatives legislatives de la legislatura en curs: els projectes de llei del Govern, les
// proposicions de llei dels grups parlamentaris i les iniciatives legislatives populars, amb qui les
// presenta i en quin punt són. No és un servidor MCP: src/dades.ts ho desa a iniciatives.json perquè
// la web ho pugui mostrar.
//
// L'API del SIAP (el cercador d'expedients del Parlament) només respon per número d'expedient, i les
// llistes del web no diuen qui presenta cada iniciativa ni porten les que ja són llei. Per això es
// llegeixen totes dues: les llistes, per saber fins a quin número arriba la legislatura i amb quin
// motiu es va tancar cada iniciativa, i l'API, expedient per expedient, per a la resta.
import { createHash } from 'node:crypto';
import {
  comprovaCodificacio,
  getBytes,
  getJson,
  getText,
  pausa,
  SourceError,
  text,
  type Fetch,
} from './comun.ts';

const PARLAMENT = 'https://www.parlament.cat';
const INICIATIVES = `${PARLAMENT}/web/activitat-parlamentaria/iniciatives-legislatives`;
export const LLISTES = {
  projecte: `${INICIATIVES}/projectes-llei/index.html`,
  proposicio: `${INICIATIVES}/proposicions-llei/index.html`,
  ilp: `${INICIATIVES}/iniciativa-legislativa-popular-ilp/index.html`,
} as const;
export const API = `${PARLAMENT}/api/siapcerca/v1/expedient`;
/** Les tipologies del SIAP: 200 són els projectes de llei, i 202, les proposicions, també les ILP. */
const TIPOLOGIES = ['200', '202'] as const;
/**
 * Quants números seguits sense expedient, passat l'últim de les llistes, vol dir que la numeració
 * s'ha acabat. Les llistes no porten les iniciatives que ja són llei, i l'última d'una tipologia
 * podria ser-ho.
 */
const BUITS = 5;

export const urlExpedient = (expedient: string) =>
  `${PARLAMENT}/ext/f?p=siap-cerca:expedient:::::p15_num_expedient:${expedient}`;

/**
 * Els tràmits d'un expedient en CSV: l'exportació de l'informe «Llistat de tràmits» de la pàgina de
 * l'expedient. És l'única via per GET als tràmits; l'identificador de l'informe és intern de la
 * pàgina, i si el Parlament la refà deixarà de respondre amb aquestes columnes i la lectura fallarà.
 */
export const urlTramits = (expedient: string) =>
  `${PARLAMENT}/ext/f?p=siap-cerca:expedient:0:FLOW_EXCEL_OUTPUT_R1808794547515411488_ca:NO::p15_num_expedient:${expedient}`;
const COLUMNES_TRAMITS =
  'Tràmit;Data;Observacions;Òrgan;Núm. sessió;Núm. reunió;Publicacions;Publicació';
/** El tràmit que publica al BOPC el text de la proposició d'una ILP admesa. */
export const PUBLICACIO_ILP = 'Publicació obertura tram. iniciativa legislativa popular';

/** Les files d'un CSV separat per punts i coma, amb les cometes dobles de l'RFC 4180. */
export function llegirCsv(csv: string) {
  const files: string[][] = [];
  let fila: string[] = [];
  let camp = '';
  let cometes = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i]!;
    if (cometes) {
      if (c === '"' && csv[i + 1] === '"') {
        camp += '"';
        i++;
      } else if (c === '"') cometes = false;
      else camp += c;
    } else if (c === '"') cometes = true;
    else if (c === ';') {
      fila.push(camp);
      camp = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && csv[i + 1] === '\n') i++;
      fila.push(camp);
      files.push(fila);
      fila = [];
      camp = '';
    } else camp += c;
  }
  if (cometes) throw new SourceError('El CSV té unes cometes sense tancar.');
  if (camp !== '' || fila.length > 0) files.push([...fila, camp]);
  return files;
}

/**
 * El PDF del BOPC on es publica el text d'una ILP, segons els tràmits de l'expedient, o null si encara
 * no s'ha publicat. L'empremta permet comprovar que un resum és d'aquest text i no d'un altre.
 */
export async function textOficial(fetchImpl: Fetch, expedient: string) {
  // El servidor diu UTF-8, però els bytes són Windows-1252.
  const csv = new TextDecoder('windows-1252').decode(
    await getBytes(fetchImpl, urlTramits(expedient)),
  );
  const [capcalera, ...files] = llegirCsv(csv);
  if (capcalera?.join(';') !== COLUMNES_TRAMITS)
    throw new SourceError(`Els tràmits de ${expedient} no tenen les columnes esperades.`);
  const publicacions = files.filter((f) => f[0] === PUBLICACIO_ILP);
  if (publicacions.length === 0) return null;
  if (publicacions.length > 1)
    throw new SourceError(
      `L'expedient ${expedient} té ${publicacions.length} publicacions del text.`,
    );
  const enllac = publicacions[0]![6]!.match(
    /href="(https:\/\/www\.parlament\.cat\/document\/bopc\/\d+\.pdf)(?:#page=(\d+))?"/,
  );
  if (enllac === null)
    throw new SourceError(`La publicació del text de ${expedient} no enllaça cap PDF del BOPC.`);
  const pdf = await getBytes(fetchImpl, enllac[1]!);
  return {
    url: enllac[1]!,
    pagina: enllac[2] === undefined ? null : Number(enllac[2]),
    sha256: createHash('sha256').update(pdf).digest('hex'),
  };
}

type Llistada = { expedient: string; cloenda: string | null };

/** Una pàgina d'una llista d'iniciatives: el número de cada expedient i, si s'ha tancat, el motiu. */
export function llegirLlista(html: string, url: string) {
  comprovaCodificacio(html, url);
  const pagines = html.match(/P(?:à|&agrave;)gina \d+ de (\d+)</);
  if (pagines === null) throw new SourceError(`${url} no diu quantes pàgines té.`);
  const iniciatives: Llistada[] = [
    ...html.matchAll(
      /p15_num_expedient:([^"]+)">Número d'expedient: [^<]*?(?:<i>\(([^)]*)\)<\/i>)?\s*<\/a>/g,
    ),
  ].map(([, expedient, cloenda]) => {
    if (cloenda !== undefined && !cloenda.startsWith('Cloenda:'))
      throw new SourceError(`${url}: l'expedient ${expedient} diu «${cloenda}».`);
    const motiu = cloenda === undefined ? '' : text(cloenda.slice('Cloenda:'.length));
    return { expedient: expedient!, cloenda: motiu === '' ? null : motiu };
  });
  // Cada iniciativa porta un títol: si n'hi ha que no s'han pogut llegir, la pàgina ha canviat.
  const titols = (html.match(/<h2><span>/g) ?? []).length;
  if (iniciatives.length !== titols)
    throw new SourceError(
      `${url} té ${titols} iniciatives i se n'han pogut llegir ${iniciatives.length}.`,
    );
  return { pagines: Number(pagines[1]), iniciatives };
}

const legislaturaDe = (expedient: string) => Number(expedient.split('/')[1]);
const numeroDe = (expedient: string) => Number(expedient.slice(4, 9));

/**
 * Les iniciatives d'una llista que són de la legislatura `legislatura`, o de la de la primera
 * iniciativa si no se'n diu cap. La llista va de la legislatura més nova a la més antiga: quan una
 * pàgina en porta d'una altra, ja no cal seguir.
 */
async function llegirLlistaSencera(
  fetchImpl: Fetch,
  url: string,
  pausaMs: number,
  legislatura?: number,
) {
  const iniciatives: Llistada[] = [];
  for (let pagina = 1; ; pagina++) {
    const adreca = pagina === 1 ? url : `${url}?p_pagina=${pagina}`;
    if (pagina > 1) await pausa(pausaMs);
    const llegida = llegirLlista(await getText(fetchImpl, adreca), adreca);
    if (llegida.iniciatives.length === 0) throw new SourceError(`${adreca} no té cap iniciativa.`);
    legislatura ??= legislaturaDe(llegida.iniciatives[0]!.expedient);
    const daquesta = llegida.iniciatives.filter((i) => legislaturaDe(i.expedient) === legislatura);
    // Si l'ordre no fos aquest, les que queden després d'una d'una altra legislatura es perdrien.
    if (
      llegida.iniciatives
        .slice(0, daquesta.length)
        .some((i) => legislaturaDe(i.expedient) !== legislatura)
    )
      throw new SourceError(
        `${adreca} barreja les iniciatives de la legislatura ${legislatura} amb altres.`,
      );
    iniciatives.push(...daquesta);
    if (daquesta.length < llegida.iniciatives.length || pagina >= llegida.pagines)
      return { legislatura, iniciatives };
  }
}

/** Un expedient tal com el torna l'API del SIAP. Els camps que no diu la font no hi són. */
type Expedient = {
  legislatura: number;
  num_expedient: string;
  titol_tramitacio: string;
  codi_tipologia: string;
  codi_procediment: string;
  data_obertura: string;
  proponents_breu: string;
  codi_situacio_expedient: string;
  entitat_com_tramitadora?: string;
  descriptors?: string;
  data_cloenda?: string;
  codi_tipologia_finalitzacio?: string;
  titol_definitiu?: string;
  data_promulgacio_llei?: string;
};

const OBLIGATORIS = [
  'num_expedient',
  'titol_tramitacio',
  'codi_tipologia',
  'codi_procediment',
  'data_obertura',
  'proponents_breu',
  'codi_situacio_expedient',
] as const;

/** L'expedient amb aquest número, o null si no n'hi ha cap. */
export async function llegirExpedient(fetchImpl: Fetch, expedient: string) {
  const url = `${API}?${new URLSearchParams({ num_expedient: expedient })}`;
  const resposta = await getJson<{ data?: { expedients?: unknown } }>(fetchImpl, url);
  const expedients = resposta.data?.expedients;
  if (!Array.isArray(expedients)) throw new SourceError(`${url} no porta la llista d'expedients.`);
  if (expedients.length === 0) return null;
  if (expedients.length > 1) throw new SourceError(`${url} torna ${expedients.length} expedients.`);
  const e = expedients[0] as Record<string, unknown>;
  for (const camp of OBLIGATORIS)
    if (typeof e[camp] !== 'string' || (e[camp] as string).trim() === '')
      throw new SourceError(`L'expedient ${expedient} no té ${camp}.`);
  if (e.num_expedient !== expedient)
    throw new SourceError(`${url} torna l'expedient ${e.num_expedient}.`);
  return e as Expedient;
}

const MOMENT = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/;
const aCatalunya = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' });
/** El dia a Catalunya: el SIAP dona l'hora en UTC, i una entrada a les 23.30 UTC ja és l'endemà. */
function dia(valor: string | undefined, camp: string, expedient: string) {
  if (valor === undefined || !MOMENT.test(valor))
    throw new SourceError(`L'expedient ${expedient} no té ${camp} amb un dia.`);
  return aCatalunya.format(new Date(valor));
}

/** Els que presenten la iniciativa, tal com els escriu la font, separats per comes. */
function proponents(e: Expedient) {
  const llista = e.proponents_breu.split(', ');
  if (llista.some((p) => p.trim() !== p || p === ''))
    throw new SourceError(`L'expedient ${e.num_expedient} té un proponent buit.`);
  return llista;
}

export const GRUP = 'Grup Parlamentari ';

/**
 * Una iniciativa per publicar. `cloenda` és el motiu de tancament que escriu la llista del Parlament
 * («Retirada», «Rebuig»…). Les ILP no porten qui les presenta: són persones de la comissió promotora,
 * i no tenen cap càrrec públic.
 */
export function iniciativa(
  e: Expedient,
  tipus: 'projecte' | 'proposicio' | 'ilp',
  cloenda: string | null,
) {
  const exp = e.num_expedient;
  const tancada = e.data_cloenda !== undefined;
  // TR (en tràmit) és l'única situació sense dia de cloenda: si no quadra, el codi no l'entén.
  if (tancada === (e.codi_situacio_expedient === 'TR'))
    throw new SourceError(
      `L'expedient ${exp} és a la situació ${e.codi_situacio_expedient} amb data_cloenda ${e.data_cloenda}.`,
    );
  const llei = e.codi_tipologia_finalitzacio === 'LLEI';
  if (llei && e.titol_definitiu === undefined)
    throw new SourceError(`L'expedient ${exp} és llei i no en té el títol.`);
  if (!tancada && cloenda !== null)
    throw new SourceError(`L'expedient ${exp} és en tràmit i la llista diu «${cloenda}».`);
  const qui = tipus === 'ilp' ? [] : proponents(e);
  return {
    expedient: exp,
    tipus,
    titol: e.titol_tramitacio,
    presentada: dia(e.data_obertura, 'data_obertura', exp),
    proponents: qui,
    grups: qui.filter((p) => p.startsWith(GRUP)),
    comissio: e.entitat_com_tramitadora ?? null,
    // Els descriptors són els temes que el Parlament assigna a l'expedient. Molts encara no en tenen.
    temes: e.descriptors === undefined ? [] : e.descriptors.split('|'),
    estat: !tancada ? ('en tràmit' as const) : llei ? ('llei' as const) : ('tancada' as const),
    data_cloenda: tancada ? dia(e.data_cloenda, 'data_cloenda', exp) : null,
    cloenda: llei ? null : cloenda,
    llei: llei
      ? {
          titol: e.titol_definitiu!,
          data: dia(e.data_promulgacio_llei, 'data_promulgacio_llei', exp),
        }
      : null,
    url: urlExpedient(exp),
    // Només a les ILP: el PDF del BOPC amb el text de la proposició (vegeu textOficial).
    text_oficial: null as Awaited<ReturnType<typeof textOficial>>,
  };
}

export type Iniciativa = ReturnType<typeof iniciativa>;

/** Totes les iniciatives legislatives de la legislatura en curs, de la més nova a la més antiga. */
export async function construirIniciatives(fetchImpl: Fetch, avui: string, pausaMs = 300) {
  // La primera iniciativa de la llista de projectes de llei és de la legislatura en curs.
  const projectes = await llegirLlistaSencera(fetchImpl, LLISTES.projecte, pausaMs);
  const legislatura = projectes.legislatura;
  const llistades = new Map<string, Llistada & { llista: keyof typeof LLISTES }>();
  for (const llista of Object.keys(LLISTES) as (keyof typeof LLISTES)[]) {
    const llegides =
      llista === 'projecte'
        ? projectes
        : (await pausa(pausaMs),
          await llegirLlistaSencera(fetchImpl, LLISTES[llista], pausaMs, legislatura));
    for (const i of llegides.iniciatives) {
      // Una ILP surt a la llista de les ILP i a la de proposicions de llei, amb el mateix motiu.
      const vista = llistades.get(i.expedient);
      if (vista !== undefined && vista.cloenda !== i.cloenda)
        throw new SourceError(`L'expedient ${i.expedient} surt amb motius de cloenda diferents.`);
      if (vista === undefined || llista === 'ilp') llistades.set(i.expedient, { ...i, llista });
    }
  }

  const iniciatives: Iniciativa[] = [];
  for (const tipologia of TIPOLOGIES) {
    const ultimaLlistada = Math.max(
      0,
      ...[...llistades.keys()].filter((e) => e.startsWith(`${tipologia}-`)).map(numeroDe),
    );
    let buits = 0;
    for (let n = 1; n <= ultimaLlistada || buits < BUITS; n++) {
      const numero = `${tipologia}-${String(n).padStart(5, '0')}/${legislatura}`;
      await pausa(pausaMs);
      const e = await llegirExpedient(fetchImpl, numero);
      if (e === null) {
        buits++;
        continue;
      }
      buits = 0;
      if (e.codi_tipologia !== tipologia || e.legislatura !== legislatura)
        throw new SourceError(`L'expedient ${numero} és de la tipologia ${e.codi_tipologia}.`);
      const llistada = llistades.get(numero);
      const tipus =
        tipologia === '200' ? 'projecte' : e.codi_procediment === 'I' ? 'ilp' : 'proposicio';
      if ((tipus === 'ilp') !== (llistada?.llista === 'ilp') && llistada !== undefined)
        throw new SourceError(
          `L'expedient ${numero} té el procediment ${e.codi_procediment} i surt a la llista ${llistada.llista}.`,
        );
      // Les llistes porten totes les iniciatives que no són llei: una de tancada que no hi surt no
      // tindria el motiu.
      if (
        llistada === undefined &&
        e.data_cloenda !== undefined &&
        e.codi_tipologia_finalitzacio !== 'LLEI'
      )
        throw new SourceError(`L'expedient ${numero} és tancat i no surt a cap llista.`);
      const nova = iniciativa(e, tipus, llistada?.cloenda ?? null);
      if (tipus === 'ilp') {
        await pausa(pausaMs);
        nova.text_oficial = await textOficial(fetchImpl, numero);
      }
      iniciatives.push(nova);
    }
  }
  const trobats = new Set(iniciatives.map((i) => i.expedient));
  for (const e of llistades.keys())
    if (!trobats.has(e)) throw new SourceError(`L'expedient ${e} de les llistes no és a l'API.`);

  return {
    font: 'Parlament de Catalunya: iniciatives legislatives i cercador d’expedients (SIAP)',
    url: `${INICIATIVES}/index.html`,
    data_consulta: avui,
    nota: 'Les iniciatives legislatives de la legislatura en curs: els projectes de llei (els presenta el Govern), les proposicions de llei (els grups parlamentaris, els diputats i diputades o òrgans del Parlament) i les iniciatives legislatives populars (ILP, una comissió promotora de ciutadans). `proponents` és el camp `proponents_breu` del SIAP partit per les comes (els diputats i diputades de vegades hi porten la sigla del seu grup), i `grups`, els que comencen per «Grup Parlamentari». Les ILP no porten proponents: són persones sense càrrec públic. `estat` és «llei» quan el SIAP diu que la iniciativa ha acabat en llei, «tancada» quan s’ha tancat d’una altra manera, i «en tràmit» quan no té dia de cloenda. `temes` són els descriptors que el Parlament assigna a l’expedient, si n’hi ha. `cloenda` és el motiu que escriu la llista del Parlament. `text_oficial`, només a les ILP, és el PDF del Butlletí Oficial del Parlament on es publica el text de la proposició, amb la pàgina que diuen els tràmits i l’empremta SHA-256 del PDF, o null si encara no s’ha publicat. Una iniciativa presentada per diversos grups surt a cadascun.',
    legislatura,
    iniciatives: iniciatives.sort(
      (a, b) => b.presentada.localeCompare(a.presentada) || b.expedient.localeCompare(a.expedient),
    ),
  };
}
