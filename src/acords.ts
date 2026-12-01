// Els acords del Govern de la legislatura en curs, del conjunt «Acords del Govern» de Dades obertes
// de Catalunya, agrupats per sessió del Consell Executiu. No és un servidor MCP: src/dades.ts ho desa a
// la branca `dades`.
import {
  dia,
  filesSocrata,
  metadades,
  obligatori,
  SOCRATA,
  SourceError,
  type Fetch,
  type Fila,
} from './comun.ts';
import { DECLARACIONS, diaIso, metadadesAmbColumnes } from './institucions.ts';

export const ACORDS = 'ub8p-uqwj';

const CONJUNT = 'els acords del Govern';
const PRESIDENCIA = [
  'President de la Generalitat de Catalunya',
  'Presidenta de la Generalitat de Catalunya',
];

/**
 * El dia del nomenament de qui presideix ara la Generalitat, de les declaracions d'activitats dels
 * alts càrrecs: els acords d'aquest dia o posteriors són els del Govern d'ara.
 */
async function inici(fetchImpl: Fetch) {
  const files = await filesSocrata(fetchImpl, DECLARACIONS, {
    $select: 'carrec, data_nomenament',
    // Els valors són constants del codi, sense cap cometa.
    $where: `carrec in (${PRESIDENCIA.map((c) => `'${c}'`).join(', ')}) and situaci_carrec = 'Actiu'`,
  });
  if (files.length !== 1)
    throw new SourceError(
      `Les declaracions d'activitats tenen ${files.length} presidents de la Generalitat en actiu, no un.`,
    );
  return diaIso(obligatori(files[0]!, 'data_nomenament', 'les declaracions d’activitats'));
}

// Els títols comencen per «Acord del Govern» o per «Acord GOV/291/2026, de 17 de novembre,», i
// després diuen l'objecte de l'acord. Només es marquen els que l'objecte és, just després, un
// nomenament, un cessament o una designació. «Pel qual es designa» no compta: a vegades designa un
// departament o un organisme. «Pel qual es proposa el nomenament» tampoc: el nomenament el fa un altre.
const NOMENAMENT =
  /^acord (?:del govern|gov\/\d+\/\d{4}, [^,]+,) (?:de (?:cessament|nomenament|designació)|pel qual es (?:nomena|nomenen))(?=[ ,.]|$)/;

/** «nomenament o cessament» si el títol segueix la regla de NOMENAMENT; si no, null. */
export function tipus(titol: string) {
  const net = titol.toLowerCase().replaceAll('’', "'").replace(/\s+/g, ' ').trim();
  return NOMENAMENT.test(net) ? ('nomenament o cessament' as const) : null;
}

/** Socrata dona el dia de la sessió com «2026-11-17T00:00:00.000». */
function diaSessio(text: string, codi: string) {
  const m = /^(\d{4}-\d{2}-\d{2})T00:00:00\.000$/.exec(text);
  if (m === null) throw new SourceError(`La data de l'acord ${codi} no és un dia: ${text}.`);
  return m[1]!;
}

/** El moment en què Socrata va crear o modificar la fila, com «2026-11-24T18:00:12.674Z». */
function moment(fila: Fila, nom: string, codi: string) {
  const valor = obligatori(fila, nom, CONJUNT);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(valor))
    throw new SourceError(`El camp ${nom} de l'acord ${codi} no és un moment: ${valor}.`);
  return valor;
}

/** Les columnes d'URL de Socrata arriben com {"url": "…"}. */
function document(fila: Fila, nom: string, codi: string) {
  const valor = fila[nom];
  if (valor === undefined) return [];
  const url = typeof valor === 'object' && valor !== null && 'url' in valor ? valor.url : null;
  if (typeof url !== 'string')
    throw new SourceError(`El camp ${nom} de l'acord ${codi} no és un enllaç.`);
  if (!URL.canParse(url) || new URL(url).protocol !== 'https:')
    throw new SourceError(`L'enllaç ${nom} de l'acord ${codi} no és una adreça https: ${url}.`);
  return [url];
}

export async function construirAcords(fetchImpl: Fetch) {
  const meta = await metadadesAmbColumnes(fetchImpl, ACORDS);
  const metaInici = await metadades(fetchImpl, DECLARACIONS);
  const desDe = await inici(fetchImpl);

  // Els documents són a les columnes document1, document2…: es llegeixen totes les que hi hagi.
  const documents = meta.columns
    .map((c) => c.fieldName)
    .filter((nom) => /^document\d+$/.test(nom))
    .sort((a, b) => Number(a.slice(8)) - Number(b.slice(8)));
  if (documents[0] !== 'document1')
    throw new SourceError('Els acords del Govern no tenen la columna document1.');

  const files = await filesSocrata(fetchImpl, ACORDS, {
    $select: [
      'codi',
      'titol',
      'departament',
      'any',
      'datasessio',
      'tipus_document',
      ...documents,
      ':created_at',
      ':updated_at',
    ].join(', '),
    $where: `datasessio >= '${desDe}'`,
    $order: 'datasessio DESC, codi',
  });
  // Cada setmana hi ha sessió del Govern: una llista buida voldria dir que la consulta no troba res.
  if (files.length === 0)
    throw new SourceError(`Els acords del Govern no en tenen cap des del ${desDe}.`);

  const vistos = new Set<string>();
  const sessions = new Map<string, ReturnType<typeof acord>[]>();
  function acord(fila: Fila) {
    const codi = obligatori(fila, 'codi', CONJUNT);
    if (!/^SIG\d{2}[A-Z]{3}\d+$/.test(codi))
      throw new SourceError(`Codi d'acord del Govern inesperat: ${codi}.`);
    if (vistos.has(codi)) throw new SourceError(`L'acord ${codi} surt dues vegades.`);
    vistos.add(codi);
    const tipusDocument = obligatori(fila, 'tipus_document', CONJUNT);
    if (tipusDocument !== 'Acord del Govern')
      throw new SourceError(`L'acord ${codi} és d'un altre tipus: ${tipusDocument}.`);
    if (fila.document1 === undefined) throw new SourceError(`L'acord ${codi} no té document1.`);
    const titol = obligatori(fila, 'titol', CONJUNT);
    return {
      codi,
      titol,
      departament: obligatori(fila, 'departament', CONJUNT),
      tipus: tipus(titol),
      documents: documents.flatMap((nom) => document(fila, nom, codi)),
      creat: moment(fila, ':created_at', codi),
      modificat: moment(fila, ':updated_at', codi),
    };
  }
  for (const fila of files) {
    const a = acord(fila);
    const data = diaSessio(obligatori(fila, 'datasessio', CONJUNT), a.codi);
    if (obligatori(fila, 'any', CONJUNT) !== data.slice(0, 4))
      throw new SourceError(`L'any de l'acord ${a.codi} no és el de la sessió.`);
    if (data < desDe) throw new SourceError(`L'acord ${a.codi} és d'abans del ${desDe}.`);
    const delDia = sessions.get(data);
    if (delDia === undefined) sessions.set(data, [a]);
    else delDia.push(a);
  }

  return {
    font: `Dades obertes de Catalunya: ${meta.name} (${meta.attribution})`,
    url: `${SOCRATA}/d/${ACORDS}`,
    data_dades: dia(meta),
    font_inici: `Dades obertes de Catalunya: ${metaInici.name} (${metaInici.attribution})`,
    url_inici: `${SOCRATA}/d/${DECLARACIONS}`,
    inici: desDe,
    nota: 'Els acords del Govern de les sessions des del nomenament de qui presideix ara la Generalitat (inici), segons la seva declaració d’activitats. Una sessió és un dia de la font, de la més recent a la més antiga; dins de cada sessió, els acords van pel codi. El títol i el departament són tal com els escriu la font, i documents són els enllaços que en dona (al DOGC o al PDF de l’acord). creat i modificat són els moments en què la font va crear i modificar la fila, no els de l’acord: la font publica cada sessió uns dies després, i no diu què s’ha modificat. tipus és «nomenament o cessament» si el títol, just després de «Acord del Govern» o del número GOV, diu «de nomenament», «de cessament», «de designació», «pel qual es nomena» o «pel qual es nomenen». Si és null, el títol no comença així, però l’acord pot tractar igualment de càrrecs: per exemple, els que diuen «pel qual es designa» o «pel qual es proposa el nomenament».',
    sessions: [...sessions]
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .map(([data, acords]) => ({
        data,
        acords: acords.sort((a, b) => (a.codi < b.codi ? -1 : 1)),
      })),
  };
}
