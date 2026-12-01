// El color de cada línia de Rodalies i d'FGC, tal com el publiquen els operadors al seu GTFS
// (`route_color` de routes.txt). La web el fa servir als distintius de les línies de la pàgina del
// transport. Els logotips de Rodalies i d'FGC són marques dels operadors i no es reprodueixen: el
// distintiu és el codi de la línia sobre el seu color oficial.
import { inflateRawSync } from 'node:zlib';
import { getBytes, getJson, SourceError, type Fetch } from './comun.ts';
import { FGC, NUCLI_RODALIES } from './operadors.ts';

/** El GTFS de rodalies de tot l'Estat que publica Renfe a data.renfe.com. */
export const GTFS_RENFE = 'https://ssl.renfe.com/ftransit/Fichero_CER_FOMENTO/fomento_transit.zip';

/** Un fitxer d'un ZIP, pel seu nom, a partir del directori central. */
export function fitxerZip(zip: Uint8Array, nom: string) {
  const dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let fi = zip.length - 22;
  while (fi >= 0 && dv.getUint32(fi, true) !== 0x06054b50) fi--;
  if (fi < 0) throw new SourceError('El GTFS de Renfe no és un ZIP.');
  let p = dv.getUint32(fi + 16, true);
  for (let i = dv.getUint16(fi + 10, true); i > 0; i--) {
    const metode = dv.getUint16(p + 10, true);
    const mida = dv.getUint32(p + 20, true);
    const llargNom = dv.getUint16(p + 28, true);
    const extra = dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    if (new TextDecoder().decode(zip.subarray(p + 46, p + 46 + llargNom)) === nom) {
      const inici = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
      const dades = zip.subarray(inici, inici + mida);
      if (metode === 0) return dades;
      if (metode === 8) return new Uint8Array(inflateRawSync(dades));
      throw new SourceError(
        `El GTFS de Renfe comprimeix ${nom} amb un mètode desconegut: ${metode}.`,
      );
    }
    p += 46 + llargNom + extra;
  }
  throw new SourceError(`El GTFS de Renfe no té ${nom}.`);
}

const COLOR = /^[0-9A-Fa-f]{6}$/;

/**
 * Afegeix el color d'una línia. GTFS permet deixar el color buit: la línia no en té, i el distintiu va
 * en tinta. Dues rutes de la mateixa línia amb colors diferents són un error.
 */
function afegeix(colors: Record<string, string>, linia: string, color: string, operador: string) {
  if (color.trim() === '') return;
  if (!COLOR.test(color))
    throw new SourceError(
      `${operador} publica un color que no s'entén per a la ${linia}: ${color}.`,
    );
  const hex = `#${color.toUpperCase()}`;
  if (colors[linia] !== undefined && colors[linia] !== hex)
    throw new SourceError(
      `${operador} publica dos colors per a la ${linia}: ${colors[linia]} i ${hex}.`,
    );
  colors[linia] = hex;
}

/**
 * Les línies del nucli de Barcelona (els dos primers dígits del route_id). Renfe omple els camps
 * amb espais fins a una amplada fixa, i cap camp no porta comes.
 */
export function colorsRodalies(routes: string) {
  const [capcalera = '', ...files] = routes.split(/\r?\n/).filter((l) => l.trim() !== '');
  const camps = capcalera.split(',').map((c) => c.trim());
  const id = camps.indexOf('route_id');
  const nom = camps.indexOf('route_short_name');
  const color = camps.indexOf('route_color');
  if (id < 0 || nom < 0 || color < 0)
    throw new SourceError(`El routes.txt de Renfe no té les columnes esperades: ${capcalera}`);
  const colors: Record<string, string> = {};
  for (const fila of files) {
    const valors = fila.split(',').map((v) => v.trim());
    if (valors.length !== camps.length)
      throw new SourceError(
        `Una fila del routes.txt de Renfe no té ${camps.length} camps: ${fila}`,
      );
    if (valors[id]!.slice(0, 2) !== NUCLI_RODALIES) continue;
    afegeix(colors, valors[nom]!, valors[color]!, 'Renfe');
  }
  if (Object.keys(colors).length === 0)
    throw new SourceError('El GTFS de Renfe no té cap línia de Rodalies de Catalunya.');
  return colors;
}

type RutaFgc = { route_short_name: string; route_color: string | null };

export async function construirColorsLinies(fetchImpl: Fetch) {
  // Una consulta darrere l'altra: les còpies es desen en l'ordre de les respostes, i verifica-dades les
  // torna a llegir en l'ordre de les consultes.
  const zip = await getBytes(fetchImpl, GTFS_RENFE);
  // No es fa servir exportFgc de transport.ts, que porta el servidor MCP i les seves dependències:
  // la CI de la web genera les dades sense instal·lar les dependències de l'arrel.
  const rutesFgc = await getJson<RutaFgc[]>(
    fetchImpl,
    `${FGC}/gtfs_routes/exports/json?${new URLSearchParams({ select: 'route_short_name,route_color' })}`,
  );
  const routes = new TextDecoder('utf-8', { fatal: true }).decode(fitxerZip(zip, 'routes.txt'));
  const fgc: Record<string, string> = {};
  for (const r of rutesFgc)
    if (r.route_color !== null) afegeix(fgc, r.route_short_name, r.route_color, 'FGC');
  return {
    font: 'Renfe (GTFS de rodalies, data.renfe.com) i FGC (gtfs_routes, dadesobertes.fgc.cat)',
    url_rodalies: GTFS_RENFE,
    url_fgc: `${FGC}/gtfs_routes`,
    rodalies: colorsRodalies(routes),
    fgc,
  };
}
