// Els elements dels canals RSS, a partir dels fitxers de dades tal com són: el títol i l'enllaç de la
// font, el seu identificador i el dia que diu la font. Cap element no es tria ni es reordena.
import { adreca } from '../components/serveis/format.ts';
import type { ElementRss } from './xml.ts';

/** Quantes sessions del Govern porta el canal: totes senceres, de la més recent enrere. */
export const SESSIONS_CANAL = 4;

type Acord = { codi: string; titol: string; departament: string; documents: readonly string[] };

/** Cada acord de les últimes sessions, amb el dia de la sessió i l'enllaç al seu primer document. */
export const elementsAcords = (
  sessions: readonly { data: string; acords: readonly Acord[] }[],
): ElementRss[] =>
  sessions.slice(0, SESSIONS_CANAL).flatMap((s) =>
    s.acords.map((a) => ({
      titol: a.titol,
      enllac: a.documents[0]!,
      guid: a.codi,
      data: s.data,
      descripcio: a.departament,
    })),
  );

const finsAl = (dia: (iso: string) => string, fi: string) => {
  const d = dia(fi);
  return /^1?1 /.test(d) ? `fins a l’${d}` : `fins al ${d}`;
};

type Convocatoria = {
  codi_raisc: string;
  titol: string;
  organisme: string;
  inici: string | null;
  fi: string;
  seu_electronica: string | null;
  bases_reguladores: string | null;
};

/**
 * Cada convocatòria oberta. L'enllaç és la seu electrònica o, si no n'hi ha, les bases reguladores; si
 * la font no en dona cap d'útil, la pàgina dels ajuts.
 */
export const elementsAjuts = (
  convocatories: readonly Convocatoria[],
  dia: (iso: string) => string,
  pagina: string,
): ElementRss[] =>
  convocatories.map((c) => ({
    titol: c.titol,
    enllac:
      adreca(c.seu_electronica).href ?? adreca(c.bases_reguladores).href ?? pagina,
    guid: c.codi_raisc,
    data: c.inici,
    descripcio: `${c.organisme}. Es pot demanar ${finsAl(dia, c.fi)}.`,
  }));

type Proces = {
  id: string;
  titol: string;
  institucio: string;
  inici: string | null;
  fi: string | null;
  observacions_termini: string | null;
  url: string;
};

/** Cada procés de selecció obert, amb l'enllaç a la seva fitxa del CIDO. */
export const elementsOposicions = (
  processos: readonly Proces[],
  dia: (iso: string) => string,
): ElementRss[] =>
  processos.map((p) => ({
    titol: p.titol,
    enllac: p.url,
    guid: p.id,
    data: p.inici,
    descripcio: [
      `${p.institucio}.`,
      p.fi === null ? p.observacions_termini : `Termini ${finsAl(dia, p.fi)}.`,
    ]
      .filter((t) => t !== null)
      .join(' '),
  }));
