// El que la pàgina del Ple calcula de votacions.json i activitat.json. Les funcions reben les dades com
// a paràmetre perquè les proves hi puguin passar dades sintètiques.
import type { Votacions } from './votacions.ts';

export type Diari = Votacions['diaris'][number];
export type Votacio = Diari['votacions'][number];

/** Els escons del Parlament: l'amplada sencera de cada barra del recompte. */
export const ESCONS = 135;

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

const EN_PLURAL = { aprovat: 'aprovades', rebutjat: 'rebutjades', convalidat: 'convalidades' };
const EN_SINGULAR = { aprovat: 'aprovada', rebutjat: 'rebutjada', convalidat: 'convalidada' };

/**
 * Com van acabar les votacions d'un acord votat per parts: «4 aprovades i 2 rebutjades». Si el Diari
 * no diu el resultat d'alguna, null: un repartiment que no sumés el total semblaria un error.
 */
export function resultatsEnText(
  votacions: { resultat: 'aprovat' | 'rebutjat' | 'convalidat' | null }[],
) {
  if (votacions.some((v) => v.resultat === null)) return null;
  // Sempre en el mateix ordre, com el recompte de cada sessió, i no en el de la primera que surt.
  const parts = (['aprovat', 'convalidat', 'rebutjat'] as const)
    .map((r) => ({ r, n: votacions.filter((v) => v.resultat === r).length }))
    .filter(({ n }) => n > 0)
    .map(({ r, n }) => `${n} ${n === 1 ? EN_SINGULAR[r] : EN_PLURAL[r]}`);
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} i ${parts.at(-1)}`;
}

/** La sessió d'un dia del Diari: «56.2» és el segon dia de la sessió 56. */
const sessioDelDia = (numero: string) => Number(numero.split('.')[0]);

/**
 * Cada sessió del Ple amb el recompte de cada acord, unit per l'expedient: el Diari de Sessions no
 * diu de quin punt de l'ordre del dia és cada votació, només sota quin expedient es vota. Un
 * expedient pot tornar al Ple en una altra sessió, com una llei que passa el debat de totalitat i
 * després s'aprova, i per això només es miren els Diaris de la mateixa sessió.
 *
 * - `diaris`: els Diaris de la sessió amb alguna votació, del primer dia a l'últim.
 * - `altresVotacions`: les votacions d'aquests Diaris que no són de cap acord, com les propostes de
 *   resolució d'un debat general.
 * - `senseDiari`: la sessió és posterior a l'últim Diari, que encara no s'ha publicat.
 */
export function ambVotacions<
  F extends { expedient: string },
  S extends { numero: number; data: string; fetes: F[] },
  V extends { expedient: string },
  D extends { data: string; sessions: { numero: string }[]; votacions: V[] },
>(sessions: S[], diaris: D[]) {
  const acords = new Map(sessions.map((s) => [s.numero, new Set(s.fetes.map((f) => f.expedient))]));
  // Un Diari pot recollir l'últim dia d'una sessió i el primer de la següent: una votació és d'un
  // acord si ho és de qualsevol de les sessions del Diari.
  const dUnAcord = (d: D, v: V) =>
    d.sessions.some((x) => {
      const expedients = acords.get(sessioDelDia(x.numero));
      return expedients !== undefined && expedients.has(v.expedient);
    });
  const darrer = diaris.reduce((max, d) => (d.data > max ? d.data : max), '');
  return sessions.map((s) => {
    const seus = diaris
      .filter((d) => d.sessions.some((x) => sessioDelDia(x.numero) === s.numero))
      .sort((a, b) => a.data.localeCompare(b.data));
    const ambVots = seus.filter((d) => d.votacions.length > 0);
    const votacions = ambVots.flatMap((d) => d.votacions);
    return {
      ...s,
      // Si dos acords de la sessió comparteixen expedient, els vots van només al primer: repetits a
      // tots dos, semblaria que s'ha votat el doble.
      fetes: s.fetes.map((f, i) => ({
        ...f,
        votacions:
          s.fetes.findIndex((g) => g.expedient === f.expedient) === i
            ? votacions.filter((v) => v.expedient === f.expedient)
            : [],
      })),
      diaris: ambVots,
      altresVotacions: ambVots.reduce(
        (n, d) => n + d.votacions.filter((v) => !dUnAcord(d, v)).length,
        0,
      ),
      senseDiari: seus.length === 0 && darrer !== '' && s.data > darrer,
    };
  });
}
