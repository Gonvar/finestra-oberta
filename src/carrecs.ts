// Els alts càrrecs de la Generalitat i el que cobren, de quatre conjunts de Dades obertes de
// Catalunya: els alts càrrecs dels departaments, el personal directiu del sector públic, els llocs del
// personal eventual i els càrrecs amb obligacions de transparència. Cada conjunt és un grup a part,
// perquè un que no quadri no aturi els altres. No és un servidor MCP: src/dades.ts ho desa a la
// branca `dades`.
import {
  dia,
  filesSocrata,
  euros,
  metadades,
  obligatori,
  SOCRATA,
  SourceError,
  type Fetch,
  type Fila,
} from './comun.ts';
import { ALTS_CARRECS } from './institucions.ts';

export const DIRECTIUS = '62n8-i8x7';
export const EVENTUALS = 'pgq8-2pgt';
export const TRANSPARENCIA = '37y5-gzur';

/** Un import com el dona Socrata en una columna numèrica: «99345.92» o «0». */
function import_(fila: Fila, nom: string, conjunt: string) {
  const valor = obligatori(fila, nom, conjunt);
  if (!/^\d+(\.\d+)?$/.test(valor))
    throw new SourceError(`${nom} de ${conjunt} no és un import: ${valor}.`);
  return Number(valor);
}

/** Socrata dona les dates com «2026-03-13T00:00:00.000». */
function diaSocrata(fila: Fila, nom: string, conjunt: string) {
  const valor = obligatori(fila, nom, conjunt);
  const m = /^(\d{4}-\d{2}-\d{2})T00:00:00\.000$/.exec(valor);
  if (m === null) throw new SourceError(`${nom} de ${conjunt} no és un dia: ${valor}.`);
  return m[1]!;
}

/** El conjunt 37y5-gzur escriu el text «null» on no hi ha valor. */
const nul = (valor: string) => (valor === 'null' ? null : valor);

async function llegeix(fetchImpl: Fetch, id: string, conjunt: string, columnes: string[]) {
  const meta = await metadades(fetchImpl, id);
  // L'ordre és el de la font: el de les files tal com les ha carregat.
  const files = await filesSocrata(fetchImpl, id, { $select: columnes.join(', '), $order: ':id' });
  // Totes aquestes relacions tenen centenars de files: una de buida vol dir que la consulta falla.
  if (files.length === 0) throw new SourceError(`${conjunt} no té cap fila.`);
  return {
    capcalera: {
      font: `Dades obertes de Catalunya: ${meta.name} (${meta.attribution})`,
      url: `${SOCRATA}/d/${id}`,
      data_dades: dia(meta),
    },
    files,
  };
}

export async function construirAltsCarrecs(fetchImpl: Fetch) {
  const ALTS = 'la relació d’alts càrrecs';
  const alts = await llegeix(fetchImpl, ALTS_CARRECS, ALTS, [
    'cognoms_nom',
    'sexe',
    'denominacio_lloc',
    'departament',
    'retribucio_anual_prevista',
  ]);

  return {
    ...alts.capcalera,
    nota: 'Els alts càrrecs i el personal directiu assimilat dels departaments de la Generalitat, amb la retribució anual prevista, en euros. El nom, el sexe, el lloc i el departament són tal com els escriu la font, en l’ordre de la font. Un lloc sense ningú hi surt amb el nom i el sexe «N/A». La font no hi inclou el personal directiu del sector públic, que és a directius.json.',
    persones: alts.files.map((f) => ({
      nom: obligatori(f, 'cognoms_nom', ALTS),
      sexe: obligatori(f, 'sexe', ALTS),
      lloc: obligatori(f, 'denominacio_lloc', ALTS),
      departament: obligatori(f, 'departament', ALTS),
      retribucio_anual: euros(obligatori(f, 'retribucio_anual_prevista', ALTS)),
    })),
  };
}

export async function construirDirectius(fetchImpl: Fetch) {
  const DIR = 'la relació del personal directiu';
  const directius = await llegeix(fetchImpl, DIRECTIUS, DIR, [
    'cognoms_i_nom',
    'denominaci_del_lloc',
    'entitat',
    'departament',
    'retribuci_fixa_anual_prevista',
    'lloc_del_c_rrec_acumulat',
    'data_d_actualitzaci_',
  ]);

  return {
    ...directius.capcalera,
    nota: 'El personal directiu de les entitats del sector públic de la Generalitat (empreses, consorcis, fundacions i autoritats independents), amb la retribució fixa anual prevista, en euros, tal com la dona la font. carrec_acumulat és el que la font diu del càrrec acumulat, i «N/A» quan no n’hi ha cap. data_actualitzacio és el dia en què la font va actualitzar l’import de la fila.',
    persones: directius.files.map((f) => ({
      nom: obligatori(f, 'cognoms_i_nom', DIR),
      lloc: obligatori(f, 'denominaci_del_lloc', DIR),
      entitat: obligatori(f, 'entitat', DIR),
      departament: obligatori(f, 'departament', DIR),
      retribucio_fixa_anual: import_(f, 'retribuci_fixa_anual_prevista', DIR),
      carrec_acumulat: obligatori(f, 'lloc_del_c_rrec_acumulat', DIR),
      data_actualitzacio: diaSocrata(f, 'data_d_actualitzaci_', DIR),
    })),
  };
}

export async function construirEventuals(fetchImpl: Fetch) {
  const EV = 'la relació de llocs del personal eventual';
  const eventuals = await llegeix(fetchImpl, EVENTUALS, EV, [
    'any',
    'departament',
    'unitat_directiva',
    'codi',
    'nom_lloc',
    'condicio',
    'grup',
    'nivell',
    'complement_espec_fic',
  ]);
  // Cada lloc surt una vegada a la relació de cada any.
  const codis = new Set(
    eventuals.files.map((f) => `${obligatori(f, 'any', EV)} ${obligatori(f, 'codi', EV)}`),
  );
  if (codis.size !== eventuals.files.length)
    throw new SourceError('Un codi de lloc surt dues vegades a la relació del personal eventual.');

  return {
    ...eventuals.capcalera,
    nota: 'Els llocs de treball del personal eventual (de confiança) dels departaments. La Generalitat no publica qui els ocupa: aquí només hi ha els llocs. condicio és el codi de la font: ES, lloc estructural; AE, d’assessorament especial; PS, de polítiques sectorials; PT, de polítiques transversals. complement_especific és el complement específic anual del lloc, en euros, i no tota la retribució: el sou base depèn del grup i del nivell. Els textos són tal com els escriu la font, «NA» inclòs.',
    llocs: eventuals.files.map((f) => ({
      any: obligatori(f, 'any', EV),
      departament: obligatori(f, 'departament', EV),
      unitat: obligatori(f, 'unitat_directiva', EV),
      codi: obligatori(f, 'codi', EV),
      lloc: obligatori(f, 'nom_lloc', EV),
      condicio: obligatori(f, 'condicio', EV),
      grup: obligatori(f, 'grup', EV),
      nivell: obligatori(f, 'nivell', EV),
      complement_especific: import_(f, 'complement_espec_fic', EV),
    })),
  };
}

export async function construirCarrecsTransparencia(fetchImpl: Fetch) {
  const TR = 'la relació de càrrecs amb obligacions de transparència';
  const transparencia = await llegeix(fetchImpl, TRANSPARENCIA, TR, [
    'codi_d_informaci',
    'dep',
    'nom',
    'resp',
    'tractament_responsable',
    'carrec',
    'tipologia',
  ]);

  return {
    ...transparencia.capcalera,
    nota: 'Els càrrecs i llocs de la Generalitat que han de publicar l’agenda, els obsequis i els viatges, amb qui els ocupa, sense retribució. tipologia és la de la font: «ALT CARREC» o «SUBDIRECCIO O ASSIMILATS_AGENDA PUBLICA». Quan la font escriu el text «null», aquí és null.',
    carrecs: transparencia.files.map((f) => ({
      codi: obligatori(f, 'codi_d_informaci', TR),
      departament: obligatori(f, 'dep', TR),
      unitat: obligatori(f, 'nom', TR),
      responsable: nul(obligatori(f, 'resp', TR)),
      tractament: obligatori(f, 'tractament_responsable', TR),
      carrec: nul(obligatori(f, 'carrec', TR)),
      tipologia: obligatori(f, 'tipologia', TR),
    })),
  };
}
