// Comprova que una foto del transport, o l'horari de Rodalies d'un dia, surt sense cap retoc de les
// còpies de les respostes:
//   node src/verifica-foto.ts <carpeta> <fotos/AAAA-MM-DD/HHMMSS.json>
//   node src/verifica-foto.ts <carpeta> <horaris/AAAA-MM-DD.json>
// <carpeta> és on hi ha la foto i les còpies, amb la mateixa estructura que a historic.finestraoberta.cat.
import { isDeepStrictEqual } from 'node:util';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { GTFS_RENFE } from './colors-linies.ts';
import { SourceError } from './comun.ts';
import {
  construeixFoto,
  decodifica,
  empremta,
  FONTS,
  horariRodalies,
  type Font,
  type Foto,
  type Horari,
} from './historic.ts';

/** El commit amb què es comproven les fotos d'abans que la foto llegís l'horari de Rodalies. */
const COMMIT_SENSE_HORARI = '828e28c';

// Es compara tal com quedaria escrit: el JSON no guarda els camps sense valor.
const comJson = (valor: unknown) => JSON.parse(JSON.stringify(valor)) as unknown;

export async function verificaFoto(carpeta: string, fitxer: string) {
  const foto = JSON.parse(await readFile(join(carpeta, fitxer), 'utf8')) as Omit<
    Foto,
    'horari_rodalies'
  > &
    Partial<Pick<Foto, 'horari_rodalies'>>;
  if (foto.horari_rodalies === undefined)
    throw new SourceError(
      `${fitxer} és d'abans que la foto llegís l'horari de Rodalies: es comprova amb el commit ${COMMIT_SENSE_HORARI}.`,
    );
  const respostes: Partial<Record<Font, string>> = {};
  for (const c of foto.captures) {
    if (c.url !== FONTS[c.font])
      throw new SourceError(`La còpia de ${c.font} diu una adreça que no és la seva.`);
    const bytes = gunzipSync(await readFile(join(carpeta, c.fitxer)));
    if (empremta(bytes) !== c.sha256)
      throw new SourceError(`${c.fitxer} no té l'empremta que diu la foto.`);
    respostes[c.font] = decodifica(bytes, c.font);
  }
  const bytesHorari = await readFile(join(carpeta, foto.horari_rodalies.fitxer));
  if (empremta(bytesHorari) !== foto.horari_rodalies.sha256)
    throw new SourceError(`${foto.horari_rodalies.fitxer} no té l'empremta que diu la foto.`);
  const horari = JSON.parse(decodifica(bytesHorari, foto.horari_rodalies.fitxer)) as Horari;
  const { captures, horari_rodalies, ...resta } = foto;
  const refeta = comJson(
    construeixFoto(
      respostes,
      horari,
      foto.consultat,
      'no_ha_respost' in foto.fgc ? foto.fgc.no_ha_respost : null,
    ),
  );
  if (!isDeepStrictEqual(refeta, resta))
    throw new SourceError(`${fitxer} no surt de les seves còpies.`);
  return foto;
}

/** Torna a treure l'horari de la còpia del GTFS de Renfe i comprova que surt igual. */
export async function verificaHorari(carpeta: string, fitxer: string) {
  const horari = JSON.parse(await readFile(join(carpeta, fitxer), 'utf8')) as Horari;
  if (horari.url !== GTFS_RENFE)
    throw new SourceError(`${fitxer} diu una adreça del GTFS que no és la seva.`);
  const zip = await readFile(join(carpeta, horari.fitxer));
  if (empremta(zip) !== horari.sha256)
    throw new SourceError(`${horari.fitxer} no té l'empremta que diu l'horari.`);
  if (!isDeepStrictEqual(comJson(horariRodalies(zip, horari.consultat, horari.fitxer)), horari))
    throw new SourceError(`${fitxer} no surt de la seva còpia del GTFS.`);
  return horari;
}

if (import.meta.main) {
  const [carpeta, fitxer] = process.argv.slice(2);
  if (!carpeta || !fitxer) {
    console.error(
      'Indica la carpeta i la foto o l’horari: node src/verifica-foto.ts <carpeta> <fotos/…json | horaris/…json>',
    );
    process.exit(1);
  }
  try {
    if (fitxer.startsWith('horaris/')) {
      const horari = await verificaHorari(carpeta, fitxer);
      console.log(
        `${fitxer} surt de la còpia del GTFS de Renfe, amb ${Object.keys(horari.sortides).length} viatges.`,
      );
    } else {
      const foto = await verificaFoto(carpeta, fitxer);
      console.log(
        `${fitxer} surt de les ${foto.captures.length} còpies i de l'horari de Rodalies, i cada fitxer té la seva empremta.`,
      );
    }
  } catch (error) {
    if (!(error instanceof SourceError)) throw error;
    console.error(`No quadra: ${error.message}`);
    process.exitCode = 1;
  }
}
