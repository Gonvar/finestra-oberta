// Les iniciatives legislatives de la legislatura, tal com src/iniciatives.ts les desa a
// dades/iniciatives.json, per a /parlament/iniciatives/. La web es pot construir amb una versió de les
// dades publicada abans que existís aquest fitxer: aleshores no n'hi ha, i la pàgina ho diu.
import type { construirIniciatives, Iniciativa } from '../../../src/iniciatives.ts';
import { parlament } from './institucions.ts';

export type Iniciatives = Awaited<ReturnType<typeof construirIniciatives>>;
export type { Iniciativa };

const FITXER = '../../../dades/iniciatives.json';
const fitxers = import.meta.glob<Iniciatives>('../../../dades/iniciatives.json', {
  import: 'default',
  eager: true,
});

export const iniciatives: Iniciatives | undefined = fitxers[FITXER];

/** La sigla del grup a parlament.json, la mateixa font. Un grup que ja no hi és surt amb el nom sencer. */
export function sigla(grup: string) {
  return parlament.grups.find((g) => g.nom === grup)?.sigla ?? grup;
}

/**
 * Quantes proposicions de llei ha signat cada grup i quantes ja són llei, de més a menys i, si
 * empaten, per ordre alfabètic. Una proposició de diversos grups compta per a cadascun.
 */
export function perGrup(llista: readonly Iniciativa[]) {
  const grups = new Map<string, { presentades: number; lleis: number }>();
  for (const i of llista)
    if (i.tipus === 'proposicio')
      for (const g of i.grups) {
        const compte = grups.get(g) ?? { presentades: 0, lleis: 0 };
        compte.presentades++;
        if (i.estat === 'llei') compte.lleis++;
        grups.set(g, compte);
      }
  return [...grups]
    .map(([grup, compte]) => ({ grup, ...compte }))
    .sort((a, b) => b.presentades - a.presentades || a.grup.localeCompare(b.grup, 'ca'));
}

/** Qui presenta la iniciativa, en una línia: el Govern, una ILP, els grups o, si no n'hi ha cap, la font. */
export function qui(i: Iniciativa) {
  if (i.tipus === 'projecte') return 'Govern';
  if (i.tipus === 'ilp') return 'Iniciativa legislativa popular';
  return (i.grups.length > 0 ? i.grups.map(sigla) : i.proponents).join(', ');
}

export const ESTATS = [
  { estat: 'en tràmit', titol: 'En tràmit' },
  { estat: 'llei', titol: 'Ja són llei' },
  { estat: 'tancada', titol: 'Tancades sense llei' },
] as const;
