// Els fitxers de la versió de les dades amb què es compila la web, tal com són, byte a byte, i
// comprovats: cadascun ha de tenir l'empremta que en diu procedencia.json, o el build falla. El
// prebuild els baixa de dades.finestraoberta.cat (src/dades/baixa.ts); la CI d'una pull request els
// genera amb el seu codi.
import { DADES, signats, versioDe, type Procedencia } from '../mcp/dades.ts';
import { comprovaEmpremtes } from '../mcp/versio.ts';
import { quanEsVanConsultar } from './consulta.ts';

const fitxers = import.meta.glob<string>('../../../dades/*.json', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export function contingut(fitxer: string) {
  const text = fitxers[`../../../dades/${fitxer}`];
  if (text === undefined) throw new Error(`procedencia.json signa ${fitxer}, però no hi és.`);
  return text;
}

export const procedencia = JSON.parse(contingut('procedencia.json')) as Procedencia;

comprovaEmpremtes(procedencia, contingut);

/** La versió de les dades d'aquesta compilació, com la publica el workflow de dades. */
export const versio = versioDe(JSON.parse(contingut('procedencia.json')));

/** On és publicada aquesta versió, que no es mou: hi enllaça la verificació de /mcp. */
export const adrecaVersio = `${DADES}/versions/${versio}`;

/** Cloudflare no serveix fitxers de més de 25 MiB; la CI falla si a dist n'hi ha cap de més de 20. */
const MIDA_MAXIMA = 20 * 1024 * 1024;

/**
 * Els fitxers que es publiquen a /dades/: els que signa procedencia.json, i ell mateix. Els que no hi
 * caben (adjudicataris.json) es descarreguen de dades.finestraoberta.cat, i el servidor MCP els llegeix en
 * trossos des de /conjunts/.
 */
export const publicats = ['procedencia.json', ...signats(procedencia).map((s) => s.fitxer)].filter(
  (fitxer) => Buffer.byteLength(contingut(fitxer)) <= MIDA_MAXIMA,
);

export const consultaFonts = quanEsVanConsultar(signats(procedencia).map((s) => s.data_consulta));
