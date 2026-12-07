// La procedència de les dades publicades: cada resposta de les fonts oficials es desa tal com va
// arribar, amb l'URL, l'hora i l'empremta SHA-256. Amb aquestes còpies qualsevol persona pot tornar
// a generar els JSON i comprovar que surten idèntics, sense haver de confiar en qui els publica.
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { esTall, FontNoRespon, SourceError, TEMPS_LIMIT_MS, type Fetch } from './comun.ts';

/**
 * Una resposta d'una font oficial, tal com va arribar. El cos és a captures/<sha256>. `url` és
 * l'adreça demanada i `url_resposta`, la que va servir els bytes després de les redireccions.
 */
export type Captura = {
  url: string;
  /**
   * Només a les peticions que no són un GET sense cos, com els POST dels cercadors fets amb Oracle
   * APEX: el mètode i el cos exactes, perquè la reproducció demani el mateix.
   */
  peticio?: { metode: string; cos: string };
  url_resposta: string;
  consultat: string;
  estat: number;
  tipus: string | null;
  sha256: string;
  /**
   * Només a les còpies d'una font que dona dades personals que no es poden publicar: la còpia no són
   * els bytes que van arribar, sinó el que en deixa la neteja del grup (vegeu `Neteja`).
   */
  netejada?: true;
};

/**
 * Les dades d'una font: l'empremta de cada JSON que en surt i les còpies de les respostes, en
 * l'ordre en què es van demanar. Si l'última execució no en va poder publicar dades noves (no va
 * respondre, o va respondre amb dades que no quadraven), `fallada` en diu des de quin dia i el
 * missatge, i el grup és el de l'última vegada que sí que es va poder publicar.
 */
export type Grup = {
  data_consulta: string;
  /** L'ordre dels grups depèn de les dades ICU de cada versió: per reproduir-ho, la mateixa. */
  node: string;
  fitxers: Record<string, string>;
  captures: Captura[];
  fallada: { data: string; missatge: string } | null;
};

/**
 * Un grup per font. L'atestació signa aquest fitxer, de manera que lliga els JSON i les còpies de
 * cada font: no se'n poden barrejar de dues execucions.
 */
export type Procedencia = { grups: Record<string, Grup> };

// Sense zod: la tasca de dades no instal·la cap dependència (vegeu .github/workflows/dades.yml).
const esEmpremta = (x: unknown) => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x);

const esCaptura = (c: Record<string, unknown>) =>
  typeof c.url === 'string' &&
  typeof c.url_resposta === 'string' &&
  typeof c.consultat === 'string' &&
  // Només es publica a partir de respostes 2xx; qualsevol altre codi és una còpia manipulada.
  Number.isInteger(c.estat) &&
  (c.estat as number) >= 200 &&
  (c.estat as number) < 300 &&
  (typeof c.tipus === 'string' || c.tipus === null) &&
  esEmpremta(c.sha256) &&
  (c.netejada === undefined || c.netejada === true) &&
  (c.peticio === undefined ||
    (esObjecte(c.peticio) &&
      typeof c.peticio.metode === 'string' &&
      typeof c.peticio.cos === 'string'));

const esObjecte = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

const esGrup = (g: unknown): g is Grup =>
  esObjecte(g) &&
  typeof g.data_consulta === 'string' &&
  typeof g.node === 'string' &&
  esObjecte(g.fitxers) &&
  Object.values(g.fitxers).every(esEmpremta) &&
  Array.isArray(g.captures) &&
  g.captures.every((c) => esObjecte(c) && esCaptura(c)) &&
  (g.fallada === null ||
    (esObjecte(g.fallada) &&
      typeof g.fallada.data === 'string' &&
      typeof g.fallada.missatge === 'string'));

const esProcedencia = (p: unknown): p is Procedencia =>
  esObjecte(p) && esObjecte(p.grups) && Object.values(p.grups).every(esGrup);

/** Llegeix les fonts amb `fetchImpl` i torna cada fitxer JSON que s'ha de publicar, pel seu nom. */
export type Construeix<T extends Record<string, unknown> = Record<string, unknown>> = (
  fetchImpl: Fetch,
  data: string,
  pausaMs: number,
) => Promise<T>;

const empremta = (cos: Uint8Array) => createHash('sha256').update(cos).digest('hex');

export const serialitza = (dades: unknown) => `${JSON.stringify(dades, null, 2)}\n`;

const INTENTS = 3;

/**
 * Un fitxer gran, com el GTFS de Renfe (16 MB), pot tardar més a baixar que TEMPS_LIMIT_MS sense que
 * la font estigui caiguda. TEMPS_LIMIT_MS limita l'espera de la resposta, i aquest, la del cos.
 */
const TEMPS_DESCARREGA_MS = 120_000;

/**
 * El motiu del tall, amb el codi de la causa quan n'hi ha: «fetch failed» sol no distingeix un
 * servidor que no accepta la connexió d'un que la talla a mitges.
 */
function motiuDelTall(error: Error) {
  const { cause } = error;
  if (!(cause instanceof Error)) return error.message;
  const codi = (cause as NodeJS.ErrnoException).code;
  return `${error.message}: ${codi === undefined ? '' : `${codi} `}${cause.message}`;
}

/**
 * Les fonts oficials de tant en tant tallen una connexió, o responen 429 o 5xx, quan s'hi fan desenes
 * de consultes seguides. En aquests casos es torna a provar, i només es desa l'última resposta, amb
 * el cos sencer. L'URL i el motiu van a stderr perquè el registre de la tasca digui quina font ha
 * fallat i com. La pausa entre intents és de mig minut i d'un minut perquè una font que no accepta
 * connexions sol trigar més d'uns segons a tornar.
 */
async function consultaAmbReintents(
  fetchImpl: Fetch,
  input: Parameters<Fetch>[0],
  init: RequestInit | undefined,
  pausaMs: number,
) {
  // Una URL mal formada és un error del codi, no de la font: no es torna a provar.
  new URL(String(input));
  for (let intent = 1; ; intent++) {
    // Cada intent té els seus temps límit: els del primer ja poden haver vençut.
    const control = new AbortController();
    const limit = (ms: number, que: string) =>
      setTimeout(
        () => control.abort(new DOMException(`${que} en ${ms / 1000} s.`, 'TimeoutError')),
        ms,
      );
    let temporitzador = limit(TEMPS_LIMIT_MS, 'La font no ha respost');
    try {
      const resposta = await fetchImpl(input, { ...init, signal: control.signal });
      clearTimeout(temporitzador);
      temporitzador = limit(TEMPS_DESCARREGA_MS, "La font no ha acabat d'enviar la resposta");
      const cos = new Uint8Array(await resposta.arrayBuffer());
      const transitori = resposta.status === 429 || resposta.status >= 500;
      if (!transitori || intent === INTENTS) return { resposta, cos };
      console.error(
        `${String(input)} ha respost ${resposta.status} (intent ${intent} de ${INTENTS}).`,
      );
    } catch (error) {
      if (!esTall(error)) throw error;
      console.error(
        `${String(input)} no ha respost (intent ${intent} de ${INTENTS}): ${motiuDelTall(error as Error)}`,
      );
      if (intent === INTENTS) throw error;
    } finally {
      clearTimeout(temporitzador);
    }
    await new Promise((resol) => setTimeout(resol, pausaMs * 100 * intent));
  }
}

/** Cada font, pel seu nom, amb la funció que en construeix els JSON. */
export type Fonts = Record<string, Construeix>;

/**
 * Treu d'una resposta 2xx les dades personals que no es poden publicar. El que en surt és el que es
 * desa a `captures/` i també el que rep la font, de manera que les dades es tornen a generar
 * idèntiques a partir de la còpia. Ha de ser determinista: la mateixa resposta, els mateixos bytes.
 * Davant d'una resposta que no sap llegir, ha de llançar SourceError, com una font: així es mantenen
 * les dades publicades d'aquella font en lloc d'aturar la tasca.
 */
export type Neteja = (url: string, cos: Uint8Array) => Uint8Array<ArrayBuffer>;

/** Les netejes de les fonts que en tenen, pel nom de la font. */
export type Netejes<F extends Fonts = Fonts> = Partial<Record<keyof F, Neteja>>;

type UnioAInterseccio<U> = (U extends unknown ? (x: U) => void : never) extends (x: infer I) => void
  ? I
  : never;

/** Tots els JSON de totes les fonts, pel seu nom. */
export type Fitxers<F extends Fonts> = UnioAInterseccio<Awaited<ReturnType<F[keyof F]>>>;

/**
 * El mètode i el cos d'una petició que no és un GET sense cos, o null si ho és. Els cossos només poden
 * ser text (els formularis d'APEX es fan amb URLSearchParams): un altre tipus no es podria desar.
 */
function peticio(init: RequestInit | undefined) {
  if (init === undefined) return null;
  const metode = init.method ?? 'GET';
  if (init.body === undefined || init.body === null)
    return metode === 'GET' ? null : { metode, cos: '' };
  if (typeof init.body !== 'string' && !(init.body instanceof URLSearchParams))
    throw new Error(`Les còpies no poden desar un cos de petició ${typeof init.body}.`);
  return { metode, cos: String(init.body) };
}

const mateixaPeticio = (captura: Captura, init: RequestInit | undefined) =>
  JSON.stringify(captura.peticio ?? null) === JSON.stringify(peticio(init));

/** Una carpeta de dades que no es correspon amb les seves còpies de les fonts. */
export class DesquadreError extends Error {}

async function llegeixCarpeta(carpeta: string) {
  const llegeix = async (...cami: string[]) => {
    try {
      return await readFile(join(carpeta, ...cami));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      throw new DesquadreError(`Falta ${join(carpeta, ...cami)}.`);
    }
  };
  let procedencia: unknown;
  try {
    procedencia = JSON.parse(String(await llegeix('procedencia.json')));
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new DesquadreError('procedencia.json no és JSON vàlid.');
  }
  if (!esProcedencia(procedencia))
    throw new DesquadreError('procedencia.json no té la forma esperada.');
  return { procedencia, llegeix };
}

type Llegeix = Awaited<ReturnType<typeof llegeixCarpeta>>['llegeix'];

/**
 * Construeix les dades d'una font a partir de les seves còpies en lloc de la font: cada crida rep
 * la còpia següent, en el mateix ordre en què es va demanar. Falla amb DesquadreError si les còpies
 * no tenen l'empremta que diu procedencia.json, o si `construeix` no demana exactament aquestes URL.
 */
async function reprodueixGrup(
  llegeix: Llegeix,
  grup: Grup,
  ambNeteja: boolean,
  construeix: (fetchImpl: Fetch, data: string) => Promise<Record<string, unknown>>,
) {
  // Una còpia sense netejar d'una font que en té neteja publicaria les dades personals, i la marca
  // d'una que no ho està diria una cosa falsa: les dues fan les mateixes dades i cal mirar la marca.
  for (const captura of grup.captures)
    if ((captura.netejada === true) !== ambNeteja)
      throw new DesquadreError(
        ambNeteja
          ? `La còpia de ${captura.url} no està netejada, i la font en treu dades personals.`
          : `La còpia de ${captura.url} diu que està netejada, i la font no en neteja cap.`,
      );
  const cossos = await Promise.all(
    grup.captures.map(async (captura) => {
      const cos = new Uint8Array(await llegeix('captures', captura.sha256));
      if (empremta(cos) !== captura.sha256)
        throw new DesquadreError(
          `La còpia de ${captura.url} no té l'empremta que diu procedencia.json.`,
        );
      return cos;
    }),
  );

  let seguent = 0;
  let desquadre: DesquadreError | undefined;
  // Cada petició ha de ser la mateixa que la de la còpia: l'URL, i el mètode i el cos si no és un GET.
  const reproduit: Fetch = async (input, init) => {
    const captura = grup.captures[seguent];
    if (captura !== undefined && !mateixaPeticio(captura, init)) {
      desquadre = new DesquadreError(
        `Les dades fan una petició ${JSON.stringify(peticio(init))} a ${String(input)}, i la còpia és de ${JSON.stringify(captura.peticio ?? null)}.`,
      );
      throw desquadre;
    }
    if (captura === undefined || captura.url !== String(input)) {
      desquadre = new DesquadreError(
        `Les dades demanen ${String(input)}, però la còpia següent és ${captura === undefined ? 'cap' : `de ${captura.url}`}.`,
      );
      throw desquadre;
    }
    return new Response(cossos[seguent++], { status: captura.estat });
  };
  let fitxers;
  try {
    fitxers = await construeix(reproduit, grup.data_consulta);
  } catch (error) {
    // comun.ts converteix qualsevol error de fetch en «la font no respon», que aquí no és la causa.
    if (desquadre) throw desquadre;
    throw error;
  }
  if (seguent !== grup.captures.length)
    throw new DesquadreError(
      `procedencia.json té ${grup.captures.length} còpies, però les dades només en fan servir ${seguent}.`,
    );
  return { fitxers, cossos };
}

/**
 * Comprova un grup publicat: tornant a construir-lo amb el codi d'ara a partir de les seves còpies,
 * els JSON surten idèntics, byte a byte, als publicats i a les empremtes de procedencia.json.
 */
async function verificaGrup(
  llegeix: Llegeix,
  nom: string,
  grup: Grup,
  construeix: Construeix,
  ambNeteja: boolean,
) {
  const resultat = await reprodueixGrup(llegeix, grup, ambNeteja, (fetchImpl, data) =>
    construeix(fetchImpl, data, 0),
  );
  const noms = Object.keys(resultat.fitxers);
  if (JSON.stringify(Object.keys(grup.fitxers).sort()) !== JSON.stringify([...noms].sort()))
    throw new DesquadreError(
      `procedencia.json no dona l'empremta de ${noms.join(' i ')} a la font ${nom}.`,
    );
  for (const [fitxer, dades] of Object.entries(resultat.fitxers)) {
    const publicat = await llegeix(fitxer);
    if (String(publicat) !== serialitza(dades)) {
      // Una altra versió de Node pot ordenar els noms d'una altra manera: no vol dir que s'hagin tocat.
      const versio =
        grup.node === process.version
          ? ''
          : ` Les dades es van generar amb Node ${grup.node} i ara és ${process.version}: torna-ho a provar amb la mateixa versió.`;
      throw new DesquadreError(`${fitxer} no és el que surt de les còpies de les fonts.${versio}`);
    }
    if (empremta(publicat) !== grup.fitxers[fitxer])
      throw new DesquadreError(`${fitxer} no té l'empremta que diu procedencia.json.`);
  }
  return resultat;
}

/**
 * Quan una font es divideix en diverses (com `institucions`, que el 2026-12 es va dividir en `govern`,
 * `parlament`, `agenda` i `municipis`), el que hi ha publicat encara té el grup antic. Les còpies del
 * grup antic són, en ordre, les de cada font nova que no hi és: es reparteixen tornant a construir
 * cada font nova a partir de les còpies següents. Cada fitxer ha de sortir amb l'empremta publicada,
 * o no es reparteix res (DesquadreError). Així una font que falla just després de dividir-se encara
 * té una versió publicada que es pot mantenir.
 */
async function divideix(procedencia: Procedencia, llegeix: Llegeix, fonts: Fonts) {
  const noves = Object.keys(fonts).filter((nom) => !Object.hasOwn(procedencia.grups, nom));
  const antics = Object.keys(procedencia.grups).filter((nom) => !Object.hasOwn(fonts, nom));
  if (noves.length === 0 || antics.length !== 1) return procedencia;
  const nomAntic = antics[0]!;
  const antic = procedencia.grups[nomAntic]!;
  const grups = Object.fromEntries(
    Object.entries(procedencia.grups).filter(([nom]) => nom !== nomAntic),
  );
  let seguent = 0;
  for (const nom of noves) {
    // Les fonts noves que queden quan ja s'han repartit totes les còpies no venen del grup antic:
    // no tenen cap versió publicada.
    if (seguent === antic.captures.length) break;
    const inici = seguent;
    let desquadre: DesquadreError | undefined;
    const reproduit: Fetch = async (input, init) => {
      const captura = antic.captures[seguent];
      if (
        captura === undefined ||
        captura.url !== String(input) ||
        !mateixaPeticio(captura, init)
      ) {
        desquadre = new DesquadreError(
          `No es pot repartir ${nomAntic}: ${nom} demana ${String(input)}, i la còpia següent és ${captura === undefined ? 'cap' : `de ${captura.url}`}.`,
        );
        throw desquadre;
      }
      const cos = new Uint8Array(await llegeix('captures', captura.sha256));
      if (empremta(cos) !== captura.sha256)
        throw (desquadre = new DesquadreError(
          `La còpia de ${captura.url} no té l'empremta que diu procedencia.json.`,
        ));
      seguent++;
      return new Response(cos, { status: captura.estat });
    };
    let dades;
    try {
      dades = await fonts[nom]!(reproduit, antic.data_consulta, 0);
    } catch (error) {
      if (desquadre) throw desquadre;
      if (error instanceof SourceError)
        throw new DesquadreError(`No es pot repartir ${nomAntic}: ${nom}: ${error.message}`);
      throw error;
    }
    const fitxers = Object.fromEntries(
      Object.entries(dades).map(([fitxer, d]) => [
        fitxer,
        empremta(new TextEncoder().encode(serialitza(d))),
      ]),
    );
    for (const [fitxer, sha256] of Object.entries(fitxers))
      if (antic.fitxers[fitxer] !== sha256)
        throw new DesquadreError(
          `No es pot repartir ${nomAntic}: ${fitxer} no surt com el publicat.`,
        );
    grups[nom] = { ...antic, fitxers, captures: antic.captures.slice(inici, seguent) };
  }
  if (seguent !== antic.captures.length)
    throw new DesquadreError(
      `No es pot repartir ${nomAntic}: en sobren ${antic.captures.length - seguent} còpies.`,
    );
  return { grups };
}

const mateixesFonts = (procedencia: Procedencia, fonts: Fonts) =>
  JSON.stringify(Object.keys(procedencia.grups).sort()) ===
  JSON.stringify(Object.keys(fonts).sort());

/**
 * Genera les dades de cada font i les desa a `carpeta` amb la còpia de cada resposta. Si una font no
 * respon, o respon amb dades que no quadren, es manté el que se'n va publicar l'última vegada, amb el
 * dia i el missatge de la fallada: així una font no deixa sense actualitzar les altres. `fallades`
 * les diu totes, i `incoherencies`, les que no són perquè la font no respon: aquestes no es
 * resolen soles i algú les ha de mirar. Si no se'n té cap versió anterior que es pugui reproduir, o
 * no se'n pot actualitzar cap, no s'escriu res.
 */
export async function genera<F extends Fonts>(
  carpeta: string,
  fetchImpl: Fetch,
  data: string,
  fonts: F,
  pausaMs = 300,
  netejes: Netejes<F> = {},
) {
  let anterior: Awaited<ReturnType<typeof llegeixCarpeta>> | null = null;
  try {
    const publicada = await llegeixCarpeta(carpeta);
    anterior = {
      ...publicada,
      procedencia: await divideix(publicada.procedencia, publicada.llegeix, fonts),
    };
  } catch (error) {
    // La primera vegada no hi ha res publicat, i el que no es pot llegir no es pot mantenir.
    if (!(error instanceof DesquadreError)) throw error;
  }

  const grups: Record<string, Grup> = {};
  const cossos = new Map<string, Uint8Array>();
  const fitxers: Record<string, unknown> = {};
  const fallades: Record<string, string> = {};
  const incoherencies: Record<string, string> = {};
  for (const [nom, construeix] of Object.entries(fonts)) {
    const captures: Captura[] = [];
    const delGrup = new Map<string, Uint8Array>();
    const neteja = netejes[nom];
    const enregistrat: Fetch = async (input, init) => {
      const consulta = await consultaAmbReintents(fetchImpl, input, init, pausaMs);
      const { resposta } = consulta;
      // Una resposta que no és 2xx no es publica mai (vegeu esCaptura): no cal netejar-la.
      const netejada = neteja !== undefined && resposta.ok;
      const cos = netejada ? neteja(String(input), consulta.cos) : consulta.cos;
      const sha256 = empremta(cos);
      const demanat = peticio(init);
      captures.push({
        url: String(input),
        ...(demanat === null ? {} : { peticio: demanat }),
        url_resposta: resposta.url,
        consultat: new Date().toISOString(),
        estat: resposta.status,
        tipus: resposta.headers.get('content-type'),
        sha256,
        ...(netejada ? { netejada: true as const } : {}),
      });
      delGrup.set(sha256, cos);
      return new Response(cos, { status: resposta.status, headers: resposta.headers });
    };
    let delaFont: Record<string, unknown>;
    try {
      delaFont = await construeix(enregistrat, data, pausaMs);
      grups[nom] = {
        data_consulta: data,
        node: process.version,
        fitxers: Object.fromEntries(
          Object.entries(delaFont).map(([fitxer, dades]) => [
            fitxer,
            empremta(new TextEncoder().encode(serialitza(dades))),
          ]),
        ),
        captures,
        fallada: null,
      };
      for (const [sha256, cos] of delGrup) cossos.set(sha256, cos);
    } catch (error) {
      // Un SourceError és la font que no respon o que diu una cosa que el codi no sap llegir. Qualsevol
      // altre error és del codi, i atura la tasca.
      if (!(error instanceof SourceError)) throw error;
      const publicat =
        anterior !== null && Object.hasOwn(anterior.procedencia.grups, nom)
          ? anterior.procedencia.grups[nom]!
          : null;
      if (publicat === null)
        throw new SourceError(`${nom}: ${error.message} I no se'n té cap versió publicada.`);
      let mantingut;
      try {
        mantingut = await verificaGrup(
          anterior!.llegeix,
          nom,
          publicat,
          construeix,
          neteja !== undefined,
        );
      } catch (desquadre) {
        if (!(desquadre instanceof DesquadreError || desquadre instanceof SourceError))
          throw desquadre;
        throw new SourceError(
          `${error.message} I el que se'n va publicar no es pot mantenir: ${desquadre.message}`,
        );
      }
      delaFont = mantingut.fitxers;
      grups[nom] = {
        ...publicat,
        // Es manté el primer dia que va fallar: diu des de quan les dades d'aquesta font no són d'avui.
        fallada: {
          data: publicat.fallada === null ? data : publicat.fallada.data,
          missatge: error.message,
        },
      };
      publicat.captures.forEach((captura, i) => cossos.set(captura.sha256, mantingut.cossos[i]!));
      fallades[nom] = error.message;
      if (!(error instanceof FontNoRespon)) incoherencies[nom] = error.message;
    }
    for (const [fitxer, dades] of Object.entries(delaFont)) {
      if (Object.hasOwn(fitxers, fitxer)) throw new Error(`Dues fonts generen ${fitxer}.`);
      fitxers[fitxer] = dades;
    }
  }
  if (Object.keys(fallades).length === Object.keys(fonts).length)
    throw new SourceError(
      `No s'ha pogut actualitzar cap font: ${Object.values(fallades).join(' ')}`,
    );

  // Les còpies i els JSON d'una actualització anterior ja no corresponen a aquestes dades. Abans
  // d'esborrar-los, es comprova que la carpeta només té dades: una altra carpeta perdria fitxers.
  // `.git` és el de la branca `dades` quan la carpeta n'és un worktree.
  await mkdir(carpeta, { recursive: true });
  const aliens = (await readdir(carpeta)).filter(
    (nom) => nom !== '.git' && nom !== 'captures' && !nom.endsWith('.json'),
  );
  if (aliens.length > 0) {
    throw new Error(`${carpeta} no és una carpeta de dades: hi ha ${aliens.join(', ')}.`);
  }
  await rm(join(carpeta, 'captures'), { recursive: true, force: true });
  await mkdir(join(carpeta, 'captures'), { recursive: true });
  for (const nom of await readdir(carpeta)) if (nom.endsWith('.json')) await rm(join(carpeta, nom));
  for (const [sha256, cos] of cossos) await writeFile(join(carpeta, 'captures', sha256), cos);
  for (const [nom, dades] of Object.entries(fitxers))
    await writeFile(join(carpeta, nom), serialitza(dades));
  const procedencia: Procedencia = { grups };
  await writeFile(join(carpeta, 'procedencia.json'), serialitza(procedencia));
  return { fitxers: fitxers as Fitxers<F>, fallades, incoherencies };
}

/**
 * Comprova que les còpies de cada font tenen l'empremta que diu procedencia.json i que, tornant a
 * construir les dades a partir d'aquestes còpies, els JSON publicats surten idèntics, byte a byte.
 */
export async function verifica<F extends Fonts>(
  carpeta: string,
  fonts: F,
  netejes: Netejes<F> = {},
) {
  const { procedencia, llegeix } = await llegeixCarpeta(carpeta);
  if (!mateixesFonts(procedencia, fonts))
    throw new DesquadreError(
      `procedencia.json té les fonts ${Object.keys(procedencia.grups).join(', ')}, i el codi, ${Object.keys(fonts).join(', ')}.`,
    );
  const noms: string[] = [];
  for (const [nom, construeix] of Object.entries(fonts))
    noms.push(
      ...Object.keys(
        (
          await verificaGrup(
            llegeix,
            nom,
            procedencia.grups[nom]!,
            construeix,
            Object.hasOwn(netejes, nom),
          )
        ).fitxers,
      ),
    );
  return { procedencia, fitxers: noms };
}

/**
 * Genera a `desti` les dades que surten de les còpies publicades a `origen`, amb el codi d'ara. La CI
 * ho fa servir per construir la web amb les dades d'una pull request sense tornar a consultar les
 * fonts. Falla amb DesquadreError si el codi d'ara no demana les mateixes URL que les còpies.
 */
export async function reprodueix<F extends Fonts>(
  origen: string,
  desti: string,
  fonts: F,
  netejes: Netejes<F> = {},
) {
  const publicada = await llegeixCarpeta(origen);
  const llegeix = publicada.llegeix;
  const procedencia = await divideix(publicada.procedencia, llegeix, fonts);
  if (!mateixesFonts(procedencia, fonts))
    throw new DesquadreError(
      `Les còpies publicades són de les fonts ${Object.keys(procedencia.grups).join(', ')}, i el codi en té ${Object.keys(fonts).join(', ')}.`,
    );
  // Primer es construeix tot, sense escriure res: una reproducció que no quadra no ha de deixar
  // `desti` a mitges. La web llegeix de procedencia.json el dia de cada font i l'empremta de cada
  // fitxer: s'hi desa la publicada amb les empremtes dels fitxers nous. `captures` hi continua
  // dient les còpies de la carpeta publicada, que no es copien a `desti`.
  const fitxers: Record<string, unknown> = {};
  const grups: Record<string, Grup> = {};
  for (const [nom, construeix] of Object.entries(fonts)) {
    const grup = procedencia.grups[nom]!;
    const delGrup = (
      await reprodueixGrup(llegeix, grup, Object.hasOwn(netejes, nom), (fetchImpl, data) =>
        construeix(fetchImpl, data, 0),
      )
    ).fitxers;
    Object.assign(fitxers, delGrup);
    grups[nom] = {
      ...grup,
      fitxers: Object.fromEntries(
        Object.entries(delGrup).map(([fitxer, dades]) => [
          fitxer,
          empremta(new TextEncoder().encode(serialitza(dades))),
        ]),
      ),
    };
  }
  await mkdir(desti, { recursive: true });
  for (const [nom, dades] of Object.entries(fitxers))
    await writeFile(join(desti, nom), serialitza(dades));
  await writeFile(join(desti, 'procedencia.json'), serialitza({ grups }));
}
