// Els acords del Govern tal com els desa src/acords.ts a dades/: les sessions del Consell
// Executiu de la legislatura, de la més recent a la més antiga, i els acords de cada sessió pel codi.
// Aquí no es tria ni es reordena cap acord: la pàgina, el canal RSS i la portada els mostren en
// l'ordre del fitxer.
import acordsGovern from '../../../dades/acords-govern.json' with { type: 'json' };

export { acordsGovern };

export type SessioGovern = (typeof acordsGovern.sessions)[number];
export type Acord = SessioGovern['acords'][number];

/**
 * Com es diu cada document d'un acord, segons on és: el DOGC per als que tenen número GOV, o el PDF
 * de l'acord a documents.dadesobertes.gencat.cat. Un altre lloc atura el build, perquè l'etiqueta
 * no digui una cosa que no és.
 */
export function nomDocument(url: string): 'DOGC' | 'PDF' {
  const { hostname, pathname } = new URL(url);
  if (hostname === 'dogc.gencat.cat') return 'DOGC';
  if (hostname === 'documents.dadesobertes.gencat.cat' && pathname.endsWith('.pdf')) return 'PDF';
  throw new Error(`acords-govern.json té un document en un lloc desconegut: ${url}.`);
}

export const totalAcords = (sessions: readonly { acords: readonly unknown[] }[]) =>
  sessions.reduce((total, s) => total + s.acords.length, 0);

export const acordsEnText = (n: number, nombre: (n: number) => string) =>
  `${nombre(n)} ${n === 1 ? 'acord' : 'acords'}`;
