// El que la pàgina de les votacions calcula de votacions.json i activitat.json. Les funcions reben les
// dades com a paràmetre perquè les proves hi puguin passar dades sintètiques.
import type { Votacions } from './votacions.ts';

export type Diari = Votacions['diaris'][number];
export type Votacio = Diari['votacions'][number];
type Punt = { expedient: string; titol: string; url_expedient: string };

/** Els escons del Parlament: l'amplada sencera de cada barra del recompte. */
export const ESCONS = 135;

/**
 * Les votacions d'un Diari agrupades per l'assumpte que es vota, en l'ordre del Diari: una moció que
 * es vota per punts té una votació per punt. Dos trossos separats del mateix expedient, com el debat i
 * la votació d'una moció en dies diferents, són dos grups.
 */
export function perAssumpte<V extends { expedient: string }>(votacions: V[]) {
  const grups: { expedient: string; votacions: V[] }[] = [];
  for (const v of votacions) {
    const darrer = grups.at(-1);
    if (darrer !== undefined && darrer.expedient === v.expedient) darrer.votacions.push(v);
    else grups.push({ expedient: v.expedient, votacions: [v] });
  }
  return grups;
}

/**
 * El títol oficial i l'enllaç de cada expedient, dels punts de l'ordre del dia de les sessions del Ple.
 * Un expedient que no hi és (el Diari pot votar coses que no són punts de l'ordre del dia, com una
 * esmena) es mostra només amb el seu número.
 */
export function titols(punts: Punt[]) {
  const mapa = new Map<string, { titol: string; url: string }>();
  for (const p of punts) mapa.set(p.expedient, { titol: p.titol, url: p.url_expedient });
  return mapa;
}

/** Els Diaris agrupats per any del Diari, del més nou al més antic, com els dona la font. */
export function perAny<D extends { data: string }>(diaris: D[]) {
  const anys: { any: string; diaris: D[] }[] = [];
  for (const d of diaris) {
    const any = d.data.slice(0, 4);
    const darrer = anys.at(-1);
    if (darrer !== undefined && darrer.any === any) darrer.diaris.push(d);
    else anys.push({ any, diaris: [d] });
  }
  return anys;
}

/** «Aprovat», «Rebutjat» o «Convalidat», o null si la frase del Diari diu un altre verb. */
export const resultatEnText = (r: string | null) =>
  r === null ? null : `${r.charAt(0).toUpperCase()}${r.slice(1)}`;

/**
 * El recompte en text, amb només el que diu la frase del Diari: «74 a favor · 35 en contra» si no diu
 * les abstencions. Si no se'n pot dir res, null.
 */
export function recompteEnText(
  v: { a_favor: number | null; en_contra: number | null; abstencions: number | null },
  nombre: (n: number) => string,
) {
  const parts = [
    v.a_favor === null ? null : `${nombre(v.a_favor)} a favor`,
    v.en_contra === null ? null : `${nombre(v.en_contra)} en contra`,
    v.abstencions === null
      ? null
      : `${nombre(v.abstencions)} ${v.abstencions === 1 ? 'abstenció' : 'abstencions'}`,
  ].filter((p) => p !== null);
  return parts.length === 0 ? null : parts.join(' · ');
}
