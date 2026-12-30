// L'històric del transport públic: cada 10 minuts, una foto de com van els trens de Rodalies i
// d'FGC i dels avisos de Rodalies i de TMB, feta a partir de les respostes dels operadors, que es desen tal com
// van arribar, i de l'horari de Rodalies del dia. De les fotos d'un dia en surt el resum del dia, que és
// el que mostra la web. Vegeu docs/transport.md.
import { createHash } from 'node:crypto';
import { fitxerZip, GTFS_RENFE } from './colors-linies.ts';
import { esTall, FontNoRespon, numero, SourceError, TEMPS_LIMIT_MS, type Fetch } from './comun.ts';
import {
  enHora,
  FGC,
  isoDeSegons,
  liniaViatge,
  llegeixAvisosRodalies,
  llegeixAvisosTmb,
  NUCLI_RODALIES,
  nucli,
  RENFE_RT,
  retardSegons,
  TMB,
  type AlertaBus,
  type AlertaMetro,
  type AlertaRenfe,
  type Estat,
  type RenfeFeed,
  type Tren,
  type TripUpdate,
} from './operadors.ts';

/** Les respostes que fan una foto. L'adreça de TMB es desa sense la clau. */
export const FONTS = {
  rodalies: `${RENFE_RT}/trip_updates.json`,
  'rodalies-avisos': `${RENFE_RT}/alerts.json`,
  fgc: `${FGC}/posicionament-dels-trens/exports/json?select=id%2Clin%2Cen_hora`,
  'fgc-metadades': `${FGC}/posicionament-dels-trens`,
  'tmb-metro': `${TMB}/alerts/metro/channels/WEB`,
  'tmb-bus': `${TMB}/alerts/bus/channels/WEB`,
} as const;
export type Font = keyof typeof FONTS;

/**
 * Les fonts sense les quals encara es fa la foto. L'API d'FGC no dona els trens moltes nits durant unes
 * hores, i Rodalies i TMB no han de perdre aquestes fotos. La foto diu que falta FGC i per què.
 */
export const FONTS_FGC = ['fgc', 'fgc-metadades'] as const satisfies Font[];

/** Una resposta desada: d'on surt, l'empremta dels bytes i el fitxer on és, comprimit. */
export type Captura = { font: Font; url: string; sha256: string; fitxer: string };

/**
 * La foto, amb les còpies d'on surt. L'horari de Rodalies és a part perquè es fa un cop al dia: la foto
 * en diu el fitxer i l'empremta dels bytes.
 */
export type Foto = ReturnType<typeof construeixFoto> & {
  captures: Captura[];
  horari_rodalies: { fitxer: string; sha256: string };
};

/** El dia i l'hora a Catalunya, que és com s'agrupen les fotos. */
export function diaHora(consultat: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Madrid',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(consultat)
      .map((p) => [p.type, p.value]),
  );
  return {
    dia: `${parts.year}-${parts.month}-${parts.day}`,
    hora: `${parts.hour}:${parts.minute}`,
    // Amb els segons, perquè dues execucions del mateix minut no es trepitgin els fitxers.
    instant: `${parts.hour}${parts.minute}${parts.second}`,
  };
}

const json = <T>(text: string, font: Font) => {
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new SourceError(`La resposta de ${font} no és JSON.`);
  }
};

/**
 * Els trens d'FGC i la data de les dades. Comprova la forma perquè una resposta que no s'entén sigui
 * una foto sense FGC, i no una foto perduda.
 */
export function llegeixFgc(respostaTrens: string, respostaMetadades: string) {
  const trens = json<unknown>(respostaTrens, 'fgc');
  if (!Array.isArray(trens)) throw new SourceError('La resposta de fgc no és una llista de trens.');
  const linies: Record<string, Record<string, boolean | null>> = {};
  for (const t of trens as (Partial<Tren> | null)[]) {
    if (typeof t?.id !== 'string' || typeof t.lin !== 'string' || t.en_hora === undefined)
      throw new SourceError('Un tren de fgc no té els camps esperats.');
    (linies[t.lin] ??= {})[t.id] = enHora(t as Tren);
  }
  const meta = json<{ metas?: { default?: { data_processed?: unknown } } } | null>(
    respostaMetadades,
    'fgc-metadades',
  );
  const dades_de = meta?.metas?.default?.data_processed;
  if (typeof dades_de !== 'string' || Number.isNaN(Date.parse(dades_de)))
    throw new SourceError('La resposta de fgc-metadades no diu de quan són les dades.');
  return { dades_de, linies };
}

/**
 * La foto que surt de les respostes i de l'horari de Rodalies del dia. Només depèn dels bytes i de
 * l'hora de la consulta, perquè qualsevol persona la pugui tornar a fer amb les còpies i comprovar que
 * surt igual.
 */
export function construeixFoto(
  respostes: Partial<Record<Font, string>>,
  horari: Horari,
  consultat: string,
  fgcNoHaRespost: string | null,
) {
  const resposta = (font: Font) => {
    const r = respostes[font];
    if (r === undefined) throw new SourceError(`Falta la resposta de ${font}.`);
    return r;
  };
  const moment = diaHora(new Date(consultat));
  // Amb l'horari d'un altre dia, un tren que encara no ha sortit comptaria com si circulés.
  if (horari.dia !== moment.dia)
    throw new SourceError(
      `L'horari de Rodalies és del ${horari.dia}, i la foto, del ${moment.dia}.`,
    );
  const feed = json<RenfeFeed<TripUpdate>>(resposta('rodalies'), 'rodalies');
  const avisos = json<RenfeFeed<AlertaRenfe>>(resposta('rodalies-avisos'), 'rodalies-avisos');
  const rodalies: Record<string, { retards: Record<string, number | null>; cancellats: string[] }> =
    {};
  // Renfe publica els trens fins a una hora abans que surtin, amb retard 0. Si comptessin, la part de
  // trens amb retard semblaria més petita. Un viatge que no és a l'horari del dia (els SPECIAL_ o els
  // del dia anterior que passen de mitjanit) compta com a tren en circulació.
  const perSortir: string[] = [];
  for (const e of feed.entity ?? []) {
    const id = e.tripUpdate.trip.tripId;
    if (nucli(id) !== NUCLI_RODALIES) continue;
    const { linia } = liniaViatge(id);
    const cancellat = e.tripUpdate.trip.scheduleRelationship === 'CANCELED';
    const sortida = horari.sortides[id];
    if (!cancellat && sortida !== undefined && Date.parse(sortida) > Date.parse(consultat)) {
      perSortir.push(id);
      continue;
    }
    const l = (rodalies[linia] ??= { retards: {}, cancellats: [] });
    if (cancellat) l.cancellats.push(id);
    else l.retards[id] = retardSegons(e.tripUpdate);
  }
  let fgc:
    | { dades_de: string; linies: Record<string, Record<string, boolean | null>> }
    | {
        no_ha_respost: string;
      };
  if (fgcNoHaRespost !== null) {
    if (FONTS_FGC.some((f) => respostes[f] !== undefined))
      throw new SourceError('La foto diu que FGC no ha respost, però en té la resposta.');
    fgc = { no_ha_respost: fgcNoHaRespost };
  } else {
    fgc = llegeixFgc(resposta('fgc'), resposta('fgc-metadades'));
  }
  return {
    consultat,
    ...moment,
    rodalies: {
      dades_de: new Date(Number(feed.header.timestamp) * 1000).toISOString(),
      linies: rodalies,
      per_sortir: perSortir,
    },
    fgc,
    avisos_rodalies: {
      dades_de: isoDeSegons(avisos.header.timestamp),
      // Sense la llista d'estacions de data.renfe.com, perquè si no respon no es perdi la foto dels
      // trens: un avís que només diu l'estació, sense la línia, no hi surt. És a la còpia.
      avisos: llegeixAvisosRodalies(avisos, new Map()).map(({ estacions: _, ...a }) => a),
    },
    tmb: llegeixAvisosTmb(
      json<Estat<{ alerts: AlertaMetro[] }>>(resposta('tmb-metro'), 'tmb-metro'),
      json<Estat<{ alerts: AlertaBus[] }>>(resposta('tmb-bus'), 'tmb-bus'),
    ),
  };
}

export const empremta = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

/**
 * El text d'una resposta, a partir dels bytes que es desen. Un byte que no és UTF-8 és un error:
 * canviar-lo per un altre caràcter faria que la còpia digués una cosa que la font no va dir.
 */
export function decodifica(bytes: Uint8Array, font: string) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new SourceError(`La resposta de ${font} no és UTF-8.`);
  }
}

/** Els bytes d'una resposta, tal com arriben. `params` són els que no es desen, com la clau de TMB. */
export async function baixa(fetchImpl: Fetch, url: string, params: Record<string, string> = {}) {
  const adreca = Object.keys(params).length
    ? `${url}${url.includes('?') ? '&' : '?'}${new URLSearchParams(params)}`
    : url;
  let resposta: Response;
  try {
    resposta = await fetchImpl(adreca, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(TEMPS_LIMIT_MS),
    });
    // El cos també pot tallar-se o esgotar el temps: el GTFS de Renfe, de 16 MB, ho feia alguna nit.
    if (resposta.ok) return new Uint8Array(await resposta.arrayBuffer());
  } catch (error) {
    if (!esTall(error)) throw error;
    throw new FontNoRespon(`${url} no respon.`);
  }
  if (resposta.status === 429 || resposta.status >= 500)
    throw new FontNoRespon(`${url} ha respost ${resposta.status}.`);
  throw new SourceError(`${url} ha respost ${resposta.status}.`);
}

/** Quants cops es demana una resposta abans de donar la font per caiguda, i la pausa entre intents. */
export const INTENTS = 3;
export const PAUSA_MS = 10_000;

/**
 * Com `baixa`, però torna a provar quan la font no respon. Renfe deixa de respondre uns segons
 * diverses vegades al dia, i sense reintents cada cop es perdia la foto sencera. Només es torna a
 * provar el que `baixa` dona per «no respon»: una adreça que ja no hi és falla al primer intent.
 */
export async function baixaAmbReintents(
  fetchImpl: Fetch,
  url: string,
  params: Record<string, string> = {},
  pausaMs = PAUSA_MS,
) {
  for (let intent = 1; ; intent++) {
    try {
      return await baixa(fetchImpl, url, params);
    } catch (error) {
      if (!(error instanceof FontNoRespon) || intent === INTENTS) throw error;
      await new Promise((resol) => setTimeout(resol, pausaMs));
    }
  }
}

// --- Els buits ---

/**
 * Una estona sense foto («foto») o amb fotos sense els trens d'FGC («fgc»): de la primera execució
 * que no ho va poder llegir a la primera que sí. `fins` és null mentre dura, i `motiu`, l'últim error.
 */
export type Buit = {
  que: 'foto' | 'fgc';
  des_de: string;
  fins: string | null;
  execucions: number;
  motiu: string;
};

/**
 * Quant pot durar un buit abans d'avisar. FGC ha arribat a passar 2 hores i 40 minuts sense donar els
 * trens de nit (desembre del 2026). Renfe i TMB, quan fallen, tornen a respondre a l'execució següent.
 */
export const LIMIT_BUIT_MS = { foto: 3600_000, fgc: 6 * 3600_000 } as const;

/** Obre, allarga o tanca el buit segons si aquesta execució ho ha pogut llegir (`motiu` null) o no. */
export function apuntaBuit(
  buits: Buit[],
  que: Buit['que'],
  consultat: string,
  motiu: string | null,
): Buit[] {
  const obert = buits.find((b) => b.que === que && b.fins === null);
  if (obert === undefined)
    return motiu === null
      ? buits
      : [...buits, { que, des_de: consultat, fins: null, execucions: 1, motiu }];
  const nou =
    motiu === null
      ? { ...obert, fins: consultat }
      : { ...obert, execucions: obert.execucions + 1, motiu };
  return buits.map((b) => (b === obert ? nou : b));
}

/** Els buits oberts que ja duren massa, i que algú ha de mirar. */
export const buitsLlargs = (buits: Buit[], consultat: string) =>
  buits.filter(
    (b) => b.fins === null && Date.parse(consultat) - Date.parse(b.des_de) >= LIMIT_BUIT_MS[b.que],
  );

// --- L'horari de Rodalies ---

/**
 * L'hora de sortida de cada viatge de Rodalies d'un dia, segons el GTFS de Renfe, amb la còpia del GTFS
 * d'on surt. Cap camp del temps real no diu si un tren ja ha sortit: cal l'horari. Es fa a la primera
 * foto del dia, i les altres el llegeixen del bucket.
 */
export type Horari = {
  dia: string;
  consultat: string;
  url: string;
  sha256: string;
  fitxer: string;
  sortides: Record<string, string>;
};

/**
 * Les files de Rodalies d'un fitxer del GTFS de Renfe, només amb les columnes que es demanen: la
 * primera ha de començar pel nucli. Renfe omple els camps amb espais fins a una amplada fixa, i cap camp
 * no porta comes.
 */
function* filesGtfs<const C extends readonly string[]>(zip: Uint8Array, nom: string, columnes: C) {
  const linies = decodifica(fitxerZip(zip, nom), `${nom} del GTFS de Renfe`).matchAll(/[^\r\n]+/g);
  const capcalera = linies.next();
  if (capcalera.done) throw new SourceError(`El ${nom} del GTFS de Renfe és buit.`);
  const camps = capcalera.value[0].split(',').map((c) => c.trim());
  const index = columnes.map((c) => camps.indexOf(c));
  if (index.includes(-1))
    throw new SourceError(
      `El ${nom} del GTFS de Renfe no té les columnes esperades: ${capcalera.value[0]}`,
    );
  for (const [fila] of linies) {
    if (fila.trim() === '') continue;
    const valors = fila.split(',');
    // El GTFS és de tot l'Estat, i el servei, la ruta i el viatge comencen pel nucli. Només es
    // comproven les files de Rodalies: una fila estranya d'un altre nucli no ha de deixar el dia sense
    // fotos.
    if (valors[index[0]!]?.trim().slice(0, 2) !== NUCLI_RODALIES) continue;
    if (valors.length !== camps.length)
      throw new SourceError(
        `Una fila del ${nom} del GTFS de Renfe no té ${camps.length} camps: ${fila}`,
      );
    yield index.map((i) => valors[i]!.trim()) as { [K in keyof C]: string };
  }
}

const DIES_SETMANA = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

/**
 * L'hora de sortida de l'origen de cada viatge del nucli de Barcelona que circula el dia, com a instant.
 * El GTFS de Renfe no té calendar_dates.txt: els dies que circula cada servei només són a calendar.txt,
 * que comença el dia que es publica el fitxer. Un dia que no hi és no té horari, i és un error.
 */
export function sortidesRodalies(zip: Uint8Array, dia: string) {
  const data = dia.replaceAll('-', '');
  const setmana = DIES_SETMANA[new Date(`${dia}T12:00:00Z`).getUTCDay()]!;
  const serveis = new Set<string>();
  for (const [servei, circula, inici, fi] of filesGtfs(zip, 'calendar.txt', [
    'service_id',
    setmana,
    'start_date',
    'end_date',
  ])) {
    if (!/^\d{8}$/.test(inici) || !/^\d{8}$/.test(fi))
      throw new SourceError(
        `El servei ${servei} del GTFS de Renfe té unes dates que no s'entenen.`,
      );
    if (circula === '1' && inici <= data && data <= fi) serveis.add(servei);
  }
  const viatges = new Set<string>();
  for (const [ruta, servei, viatge] of filesGtfs(zip, 'trips.txt', [
    'route_id',
    'service_id',
    'trip_id',
  ]))
    if (ruta.slice(0, 2) === NUCLI_RODALIES && serveis.has(servei)) viatges.add(viatge);
  if (viatges.size === 0)
    throw new SourceError(`El GTFS de Renfe no té cap viatge de Rodalies el ${dia}.`);
  const primeres = new Map<string, { ordre: number; sortida: string }>();
  for (const [viatge, sortida, ordre] of filesGtfs(zip, 'stop_times.txt', [
    'trip_id',
    'departure_time',
    'stop_sequence',
  ])) {
    if (!viatges.has(viatge)) continue;
    const n = numero(ordre, `El stop_sequence del viatge ${viatge}`);
    const p = primeres.get(viatge);
    if (p === undefined || n < p.ordre) primeres.set(viatge, { ordre: n, sortida });
  }
  // GTFS compta les hores des del migdia menys 12 hores, que és mitjanit tret dels dies que canvia
  // l'hora, i escriu les de després de mitjanit com a 24:10, 25:05…
  const [a, m, d] = dia.split('-').map(Number);
  const migdia = Date.UTC(a!, m! - 1, d!, 12);
  const zero = migdia - Number(diaHora(new Date(migdia)).hora.slice(0, 2)) * 3600_000;
  // Un viatge de l'horari sense parades (el 6/12/2026 n'hi havia 1) no en té l'hora de sortida: es
  // tracta com un viatge que no és a l'horari.
  const sortides: Record<string, string> = {};
  for (const [viatge, { sortida }] of primeres) {
    const h = /^(\d{1,2}):([0-5]\d):([0-5]\d)$/.exec(sortida);
    if (h === null)
      throw new SourceError(
        `Renfe publica una hora que no s'entén al viatge ${viatge}: ${sortida}.`,
      );
    const segons = (Number(h[1]) * 60 + Number(h[2])) * 60 + Number(h[3]);
    sortides[viatge] = new Date(zero + segons * 1000).toISOString();
  }
  return sortides;
}

/** L'horari del dia de la consulta. `fitxer` és on es desa la còpia del GTFS. */
export function horariRodalies(zip: Uint8Array, consultat: string, fitxer: string): Horari {
  const { dia } = diaHora(new Date(consultat));
  return {
    dia,
    consultat,
    url: GTFS_RENFE,
    sha256: empremta(zip),
    fitxer,
    sortides: sortidesRodalies(zip, dia),
  };
}

// --- El dia ---

/**
 * Tot el que s'ha vist un dia, tren a tren, perquè cada tren es compti un sol cop encara que surti
 * a moltes fotos. De Rodalies es desa el retard més gran que se n'ha vist; d'FGC, si algun cop no
 * anava en hora; dels avisos de Rodalies i de TMB, cada avís amb la primera i l'última foto on surt.
 */
export type Dia = {
  dia: string;
  fotos: string[];
  rodalies: Record<string, { retards: Record<string, number | null>; cancellats: string[] }>;
  fgc: Record<string, Record<string, boolean | null>>;
  avisos_rodalies: Record<
    string,
    {
      inici?: string;
      fi?: string;
      linies: string[];
      textos: string[];
      primer: string;
      darrer: string;
    }
  >;
  tmb: Record<
    string,
    { xarxa: 'metro' | 'bus'; linies: string[]; text: string; primer: string; darrer: string }
  >;
};

const maxim = (a: number | null | undefined, b: number | null) =>
  a === undefined || a === null ? b : b === null ? a : Math.max(a, b);

// Un tren que algun cop no anava en hora no hi va; si mai no se'n sap res, no se'n sap res.
const pitjor = (a: boolean | null | undefined, b: boolean | null) =>
  a === false || b === false ? false : a === true || b === true ? true : null;

/** Els dies desats abans que la foto llegís els avisos de Renfe (30/11/2026) no en tenen. */
export type DiaDesat = Omit<Dia, 'avisos_rodalies'> & Partial<Pick<Dia, 'avisos_rodalies'>>;

export function afegeixFoto(anterior: DiaDesat | null, foto: Foto): Dia {
  if (anterior && anterior.dia !== foto.dia)
    throw new SourceError(`El resum del ${anterior.dia} no és el del dia de la foto, ${foto.dia}.`);
  const desat = anterior ?? { dia: foto.dia, fotos: [], rodalies: {}, fgc: {}, tmb: {} };
  const dia: Dia = structuredClone({ ...desat, avisos_rodalies: desat.avisos_rodalies ?? {} });
  if (dia.fotos.includes(foto.consultat)) return dia;
  dia.fotos.push(foto.consultat);
  // Un tren que en alguna foto surt cancel·lat compta com a cancel·lat, i no també com a circulant.
  for (const [linia, l] of Object.entries(foto.rodalies.linies)) {
    const d = (dia.rodalies[linia] ??= { retards: {}, cancellats: [] });
    d.cancellats = [...new Set([...d.cancellats, ...l.cancellats])];
    for (const [id, r] of Object.entries(l.retards))
      if (!d.cancellats.includes(id)) d.retards[id] = maxim(d.retards[id], r);
    for (const id of d.cancellats) delete d.retards[id];
  }
  // Una foto en què FGC no ha respost no afegeix cap tren d'FGC al dia.
  const linies = 'linies' in foto.fgc ? foto.fgc.linies : {};
  for (const [linia, trens] of Object.entries(linies)) {
    const d = (dia.fgc[linia] ??= {});
    for (const [id, h] of Object.entries(trens)) d[id] = pitjor(d[id], h);
  }
  for (const { id, ...a } of foto.avisos_rodalies.avisos) {
    const d = dia.avisos_rodalies[id];
    dia.avisos_rodalies[id] = { ...a, primer: d?.primer ?? foto.consultat, darrer: foto.consultat };
  }
  const avisos = [
    ...foto.tmb.metro.map((a) => ({
      clau: `metro-${a.id}`,
      xarxa: 'metro' as const,
      linies: a.linies,
      text: a.textos.join(' '),
    })),
    ...foto.tmb.bus.map((a) => ({
      clau: `bus-${a.id}`,
      xarxa: 'bus' as const,
      linies: a.linies,
      text: a.text,
    })),
  ];
  for (const { clau, ...a } of avisos) {
    const d = dia.tmb[clau];
    dia.tmb[clau] = { ...a, primer: d?.primer ?? foto.consultat, darrer: foto.consultat };
  }
  return dia;
}

// --- El resum que llegeix la web ---

/** El llindar és una tria del projecte, no de Renfe: per això va al nom de cada camp. */
export const LLINDAR_RETARD_S = 5 * 60;

const perLinia = <T, R>(linies: Record<string, T>, f: (l: T) => R) =>
  Object.fromEntries(
    Object.keys(linies)
      .sort((a, b) => a.localeCompare(b, 'ca', { numeric: true }))
      .map((k) => [k, f(linies[k] as T)]),
  );

const compta = <T>(xs: T[], f: (x: T) => boolean) => xs.filter(f).length;

/**
 * Els trens d'una línia de Rodalies. `trens` només compta els que tenen el retard publicat: un tren
 * sense dada no pot sumar a la part amb retard, i si comptés al total faria semblar la línia més
 * puntual. Els que no en tenen es donen a part.
 */
function liniaRodalies(l: { retards: Record<string, number | null>; cancellats: string[] }) {
  const retards = Object.values(l.retards);
  const coneguts = retards.filter((r) => r !== null);
  return {
    trens: coneguts.length,
    amb_retard_de_5_min_o_mes: compta(coneguts, (r) => r >= LLINDAR_RETARD_S),
    // Cada tram inclou els següents: un tren amb 40 minuts de retard compta a tots tres.
    amb_retard_de_15_min_o_mes: compta(coneguts, (r) => r >= 15 * 60),
    amb_retard_de_30_min_o_mes: compta(coneguts, (r) => r >= 30 * 60),
    sense_retard_publicat: retards.length - coneguts.length,
    cancellats: l.cancellats.length,
  };
}

/** El mateix per a FGC: `trens` només compta els que FGC diu si van en hora o no. */
function liniaFgc(trens: Record<string, boolean | null>) {
  const h = Object.values(trens);
  const coneguts = h.filter((x) => x !== null);
  return {
    trens: coneguts.length,
    fora_d_hora: compta(coneguts, (x) => x === false),
    sense_dada: h.length - coneguts.length,
  };
}

/** Quants trens s'han vist un dia per línia, i quants han anat amb retard, comptats un sol cop. */
export function resumDia(d: DiaDesat) {
  const xarxes = (xarxa: 'metro' | 'bus') => {
    const perL: Record<string, number> = {};
    for (const a of Object.values(d.tmb))
      if (a.xarxa === xarxa) for (const l of a.linies) perL[l] = (perL[l] ?? 0) + 1;
    return perLinia(perL, (n) => n);
  };
  return {
    dia: d.dia,
    fotos: d.fotos.length,
    primera: d.fotos[0],
    darrera: d.fotos.at(-1),
    rodalies: perLinia(d.rodalies, liniaRodalies),
    fgc: perLinia(d.fgc, liniaFgc),
    tmb: { metro: xarxes('metro'), bus: xarxes('bus') },
  };
}

/** Com anava tot a l'última foto: el que la web mostra com a «ara». */
export function resumFoto(f: Foto) {
  return {
    consultat: f.consultat,
    rodalies: { dades_de: f.rodalies.dades_de, linies: perLinia(f.rodalies.linies, liniaRodalies) },
    fgc:
      'linies' in f.fgc
        ? { dades_de: f.fgc.dades_de, linies: perLinia(f.fgc.linies, liniaFgc) }
        : f.fgc,
    avisos_rodalies: f.avisos_rodalies,
    tmb: f.tmb,
  };
}

export type Resum = {
  actualitzat: string;
  ara: ReturnType<typeof resumFoto>;
  dies: ReturnType<typeof resumDia>[];
};

/** La web en mostra com a molt 30 dies; tots són als CSV i a dies/, que es guarden per sempre. */
export const DIES_RESUM = 30;

/** El resum dels últims dies, amb el d'avui posat al dia. Van del més recent al més antic. */
export function actualitzaResum(anterior: Resum | null, dia: DiaDesat, foto: Foto): Resum {
  const dies = (anterior?.dies ?? []).filter((d) => d.dia !== dia.dia);
  dies.push(resumDia(dia));
  dies.sort((a, b) => b.dia.localeCompare(a.dia));
  return { actualitzat: foto.consultat, ara: resumFoto(foto), dies: dies.slice(0, DIES_RESUM) };
}

// --- L'històric complet, per baixar ---

/**
 * Un CSV per operador amb tots els dies, línia a línia: el resum de la web només en té 30. Rodalies
 * i FGC van separats perquè no compten el mateix i no s'han de llegir com si es poguessin comparar.
 */
export const COLUMNES_CSV = {
  rodalies: [
    'trens',
    'amb_retard_de_5_min_o_mes',
    'amb_retard_de_15_min_o_mes',
    'amb_retard_de_30_min_o_mes',
    'sense_retard_publicat',
    'cancellats',
  ],
  fgc: ['trens', 'fora_d_hora', 'sense_dada'],
} as const;
export type Operador = keyof typeof COLUMNES_CSV;

const capcaleraCsv = (operador: Operador) =>
  ['dia', 'fotos', 'linia', ...COLUMNES_CSV[operador]].join(',');

/**
 * El CSV d'un operador amb les files del dia posades al dia. Les dels altres dies es deixen tal com
 * són. Les files van del dia més antic al més recent. `fotos` és a cada fila perquè un dia amb poques
 * fotos té menys trens vistos, i qui llegeix una sola fila ho ha de poder saber.
 */
export function actualitzaCsv(
  operador: Operador,
  anterior: string | null,
  dia: ReturnType<typeof resumDia>,
) {
  const capcalera = capcaleraCsv(operador);
  const [primera, ...files] = (anterior ?? capcalera).trimEnd().split('\n');
  // Un CSV amb unes altres columnes és d'un altre format: afegir-hi files el deixaria a mitges.
  if (primera !== capcalera)
    throw new SourceError(
      `${operador}.csv no té les columnes d'ara. Cal refer-lo a partir de dies/.`,
    );
  const linies: Record<string, Record<string, number>> = dia[operador];
  const noves = Object.entries(linies).map(([linia, xifres]) =>
    [dia.dia, dia.fotos, linia, ...COLUMNES_CSV[operador].map((c) => xifres[c])].join(','),
  );
  const totes = [...files.filter((f) => !f.startsWith(`${dia.dia},`)), ...noves];
  // L'ordenació és estable: dins de cada dia, les línies queden en l'ordre del resum.
  totes.sort((a, b) => a.slice(0, 10).localeCompare(b.slice(0, 10)));
  return [capcalera, ...totes].join('\n') + '\n';
}

/** El que llegeix la web i el que es pot baixar: el resum dels últims dies i un CSV per operador. */
export type Publicat = { resum: Resum; csv: Record<Operador, string> };

/**
 * El resum i els CSV amb aquests dies posats al dia. A cada foto només hi ha el dia d'avui. Per
 * refer-los de zero (sense resum ni CSV anteriors) hi van tots els dies publicats, en qualsevol
 * ordre: surt el mateix que s'hauria anat fent foto a foto, perquè es fa amb les mateixes funcions.
 */
export function actualitzaPublicat(
  anterior: { resum: Resum | null; csv: Record<Operador, string | null> },
  [primer, ...resta]: [DiaDesat, ...DiaDesat[]],
  foto: Foto,
): Publicat {
  const afegeix = (p: typeof anterior, d: DiaDesat): Publicat => ({
    resum: actualitzaResum(p.resum, d, foto),
    csv: {
      rodalies: actualitzaCsv('rodalies', p.csv.rodalies, resumDia(d)),
      fgc: actualitzaCsv('fgc', p.csv.fgc, resumDia(d)),
    },
  });
  return resta.reduce(afegeix, afegeix(anterior, primer));
}
