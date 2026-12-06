// Quant tenia per gastar cada ajuntament i quant en va gastar, per política de despesa, de la
// liquidació del pressupost que els ens locals envien al Consorci AOC. No és un servidor MCP:
// src/dades.ts ho desa a la branca `dades`.
import {
  codiMunicipi,
  dia,
  filesSocrata,
  getJson,
  metadades,
  obligatori as text,
  SOCRATA,
  SourceError,
  type Fetch,
  type Fila,
} from './comun.ts';
import { euros } from './pressupost.ts';

export const LIQUIDACIONS = '8squ-bk4r';

// Només els ajuntaments: el conjunt també té consells comarcals, diputacions, mancomunitats i
// entitats municipals descentralitzades, amb el seu propi pressupost.
const AJUNTAMENTS = "starts_with(nom_complert, 'Ajuntament ')";

/**
 * Els dos últims exercicis amb liquidacions d'ajuntaments. Cada ajuntament la presenta quan l'aprova,
 * i durant mesos l'últim exercici no els té tots: el que encara no l'ha presentada surt amb l'anterior.
 */
async function exercicis(fetchImpl: Fetch) {
  const files = await getJson<Fila[]>(
    fetchImpl,
    `${SOCRATA}/resource/${LIQUIDACIONS}.json?${new URLSearchParams({
      $select: 'any_exercici',
      $where: `${AJUNTAMENTS} AND any_exercici IS NOT NULL`,
      $group: 'any_exercici',
      $order: 'any_exercici DESC',
      $limit: '2',
    })}`,
  );
  const anys = files.map((f) => text(f, 'any_exercici', LIQUIDACIONS));
  if (anys.length !== 2 || !anys.every((a) => /^\d{4}$/.test(a)))
    throw new SourceError(`Exercicis inesperats a ${LIQUIDACIONS}: ${anys.join(', ')}.`);
  return anys;
}

/** La font escriu el codi INE10 de l'ens com a nombre, i perd el zero de davant: «801930008». */
function codiEns(fila: Fila) {
  const codi = text(fila, 'codi_ens', LIQUIDACIONS);
  if (!/^\d{9,10}$/.test(codi)) throw new SourceError(`Codi d'ens inesperat: ${codi}.`);
  return codi.padStart(10, '0');
}

export async function construirPressupostMunicipal(fetchImpl: Fetch) {
  const meta = await metadades(fetchImpl, LIQUIDACIONS);
  const anys = await exercicis(fetchImpl);
  const files = await filesSocrata(fetchImpl, LIQUIDACIONS, {
    $select:
      'codi_ens, nom_complert, any_exercici, codi_pantalla, descripcio, import_prev_cred, import_dret_oblig, import_rec_pag',
    // Classificació per programes (F), nivell 2: les polítiques de despesa, com «Educació».
    $where: `${AJUNTAMENTS} AND tipus_partida = 'D' AND tipus_classif = 'F' AND nivell = 2 AND any_exercici IN ('${anys[0]}', '${anys[1]}')`,
    $order: 'codi_ens, any_exercici, codi_pantalla',
  });
  if (files.length === 0) throw new SourceError(`El conjunt ${LIQUIDACIONS} no té cap fila.`);

  type Liquidacio = {
    codi: string;
    ens: string;
    exercici: number;
    politiques: {
      codi: string;
      politica: string;
      credits_definitius: number;
      obligacions_reconegudes: number;
      pagaments: number;
    }[];
  };
  // De cada ajuntament, l'últim exercici que ha presentat.
  const perEns = new Map<string, Liquidacio>();
  for (const f of files) {
    const ens = codiEns(f);
    const exercici = Number(text(f, 'any_exercici', LIQUIDACIONS));
    const codi = text(f, 'codi_pantalla', LIQUIDACIONS);
    if (!/^\d{2}$/.test(codi)) throw new SourceError(`Política de despesa inesperada: ${codi}.`);
    const actual = perEns.get(ens);
    if (actual !== undefined && actual.exercici > exercici) continue;
    const liquidacio =
      actual === undefined || actual.exercici < exercici
        ? {
            codi: codiMunicipi(ens),
            ens: text(f, 'nom_complert', LIQUIDACIONS),
            exercici,
            politiques: [],
          }
        : actual;
    if (liquidacio.politiques.some((p) => p.codi === codi))
      throw new SourceError(`${liquidacio.ens} repeteix la política ${codi} el ${exercici}.`);
    liquidacio.politiques.push({
      codi,
      politica: text(f, 'descripcio', LIQUIDACIONS),
      credits_definitius: euros(f, 'import_prev_cred', LIQUIDACIONS),
      obligacions_reconegudes: euros(f, 'import_dret_oblig', LIQUIDACIONS),
      pagaments: euros(f, 'import_rec_pag', LIQUIDACIONS),
    });
    perEns.set(ens, liquidacio);
  }

  const municipis = [...perEns.values()].sort((a, b) => a.codi.localeCompare(b.codi));
  // Dos ens amb el mateix municipi barrejarien dos pressupostos en una fitxa.
  for (let i = 1; i < municipis.length; i++)
    if (municipis[i]!.codi === municipis[i - 1]!.codi)
      throw new SourceError(`Hi ha dos ajuntaments amb el codi de municipi ${municipis[i]!.codi}.`);
  for (const m of municipis) m.politiques.sort((a, b) => a.codi.localeCompare(b.codi));

  return {
    font: `Dades obertes de Catalunya: ${meta.name} (${meta.attribution})`,
    url: `${SOCRATA}/d/${LIQUIDACIONS}`,
    data_dades: dia(meta),
    nota: `La liquidació del pressupost de cada ajuntament, tal com la presenta al Consorci AOC: el que tenia per gastar a final d’any per a cada política de despesa (\`credits_definitius\`, amb els canvis fets durant l’any), el que va gastar (\`obligacions_reconegudes\`) i el que ja va pagar (\`pagaments\`). De cada ajuntament hi ha l’últim exercici que ha presentat, ${anys[0]} o ${anys[1]}: el diu \`exercici\`. Un ajuntament que no n’ha presentat cap dels dos no hi surt. \`codi\` és el codi del municipi de l’INE amb el dígit de control, el mateix que a ajuntaments.json. Els noms són tal com els escriu la font, i els imports són en euros.`,
    exercicis: anys.map(Number),
    municipis,
  };
}
