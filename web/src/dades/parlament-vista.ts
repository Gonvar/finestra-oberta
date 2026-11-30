// El que la pàgina del Parlament calcula de parlament.json i activitat.json. Cap xifra no s'escriu a
// mà (NEUTRALITAT.md §2). Les funcions reben les dades com a paràmetre perquè les proves hi puguin
// passar dades sintètiques; al final del fitxer s'apliquen a les dades de veritat.
import { activitat, decisions, type Resultat, type Sessio } from './activitat.ts';
import { parlament } from './institucions.ts';

/** L'Estatut d'autonomia de Catalunya, en l'edició del Parlament. */
export const ESTATUT = 'https://www.parlament.cat/document/cataleg/48089.pdf';
/** La llei de la presidència de la Generalitat i del Govern, al Portal Jurídic de Catalunya. */
export const LLEI_PRESIDENCIA = 'https://portaljuridic.gencat.cat/eli/es-ct/l/2008/11/05/13';

/** Més de la meitat dels escons: la meitat arrodonida cap avall, més un. */
export const majoriaAbsoluta = (escons: number) => Math.floor(escons / 2) + 1;

/** Quants escons tria cada circumscripció, comptats de les persones diputades, per ordre alfabètic. */
export function circumscripcions(diputats: { circumscripcio: string }[]) {
  const compte = new Map<string, number>();
  for (const d of diputats) compte.set(d.circumscripcio, (compte.get(d.circumscripcio) ?? 0) + 1);
  return [...compte]
    .map(([nom, escons]) => ({ nom, escons }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'ca'));
}

type GrupFont = { nom: string; sigla: string; color: string; escons: number };
type DiputatFont = { nom: string; grup: string; posicio: { x: number; y: number } };

/**
 * Els grups en l'ordre de la font, cadascun amb les seves persones per ordre alfabètic. Una persona
 * d'un grup que no és a la llista vol dir que la font ha canviat: millor aturar el build que perdre-la.
 */
export function grupsAmbDiputats<G extends GrupFont, D extends DiputatFont>(
  grups: G[],
  diputats: D[],
) {
  for (const d of diputats)
    if (!grups.some((g) => g.nom === d.grup))
      throw new Error(`${d.nom} és del grup «${d.grup}», que no és a la llista de grups.`);
  return grups.map((g, i) => ({
    ...g,
    i,
    diputats: diputats
      .filter((d) => d.grup === g.nom)
      .sort((a, b) => a.nom.localeCompare(b.nom, 'ca')),
  }));
}

/**
 * Els escons en l'ordre en què els dona el mapa de la font, cadascun amb el seu grup. És l'ordre en què
 * s'omple l'hemicicle: no l'escollim nosaltres i no posa cap grup davant dels altres.
 */
export function seientsDeLaFont<G extends { nom: string }, D extends { grup: string; nom: string }>(
  grups: G[],
  diputats: D[],
) {
  return diputats.map((diputat) => {
    const grup = grups.find((g) => g.nom === diputat.grup);
    if (grup === undefined)
      throw new Error(
        `${diputat.nom} és del grup «${diputat.grup}», que no és a la llista de grups.`,
      );
    return { grup, diputat };
  });
}

/**
 * Quan comença cada element d'una seqüència de `n`, en mil·lisegons, de 0 a `total`. Els intervals es
 * van escurçant: una cadència igual per a tots es llegeix com un metrònom i no com una onada.
 */
export function retards(n: number, total: number) {
  if (n === 1) return [0];
  return Array.from({ length: n }, (_, i) =>
    Math.round(total * (1 - Math.pow(1 - i / (n - 1), 1.6))),
  );
}

/** El requadre de l'SVG que conté tots els escons, amb un marge del radi del punt. */
export function marc(punts: { x: number; y: number }[], radi: number) {
  const xs = punts.map((p) => p.x);
  const ys = punts.map((p) => p.y);
  const x = Math.min(...xs) - radi - 2;
  const y = Math.min(...ys) - radi - 2;
  return [x, y, Math.max(...xs) - x + radi + 2, Math.max(...ys) - y + radi + 2].join(' ');
}

const RESULTATS: Resultat[] = ['aprovat', 'convalidat', 'derogat', 'rebutjat'];

/**
 * Quants punts d'una sessió han acabat amb cada resultat, sempre en el mateix ordre i sense els que
 * no en tenen cap. Així cada sessió es resumeix igual, en tingui pocs o molts.
 */
export function recompte(fetes: { resultat: Resultat }[]) {
  return RESULTATS.map((resultat) => ({
    resultat,
    quants: fetes.filter((p) => p.resultat === resultat).length,
  })).filter((r) => r.quants > 0);
}

/** «3 aprovats», «1 convalidat». */
export const resultatEnPlural = (r: { resultat: Resultat; quants: number }) =>
  `${r.quants} ${r.quants === 1 ? r.resultat : `${r.resultat}s`}`;

/** Les sessions agrupades per any, de la més nova a la més antiga, com les dona la font. */
export function perAny<S extends { data: string }>(sessions: S[]) {
  const anys = new Map<string, S[]>();
  for (const s of sessions) {
    const any = s.data.slice(0, 4);
    anys.set(any, [...(anys.get(any) ?? []), s]);
  }
  return [...anys].map(([any, llista]) => ({ any, sessions: llista }));
}

// Les dades de veritat.
// Si la font perd la sessió constitutiva, totes les xifres «des del…» serien falses: millor aturar el build.
const constitutiva = activitat.sessions.find((s) => s.caracter === 'constitutiva');
if (constitutiva === undefined) throw new Error('activitat.json no té la sessió constitutiva.');
/** El dia de la primera sessió de la legislatura, que és des d'on compten les xifres. */
export const inici = constitutiva.data;
export const majoria = majoriaAbsoluta(parlament.escons);
export const perCircumscripcio = circumscripcions(parlament.diputats);
export const grups = grupsAmbDiputats(parlament.grups, parlament.diputats);
export const sessionsAmbDecisions = activitat.sessions.map((s: Sessio) => {
  const fetes = decisions(s);
  return { ...s, fetes, altres: s.punts.length - fetes.length };
});
export const seients = seientsDeLaFont(grups, parlament.diputats);
