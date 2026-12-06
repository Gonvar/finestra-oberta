// El recompte de cada votació del Ple, tal com src/votacions.ts el desa a dades/votacions.json, per a
// /parlament/ple/. La web es pot construir amb una versió de les dades publicada abans que
// existís aquest fitxer: aleshores no n'hi ha, i els acords surten sense vots.
import type { construirVotacions } from '../../../src/votacions.ts';

export type Votacions = Awaited<ReturnType<typeof construirVotacions>>;

const FITXER = '../../../dades/votacions.json';
const fitxers = import.meta.glob<Votacions>('../../../dades/votacions.json', {
  import: 'default',
  eager: true,
});

export const votacions: Votacions | undefined = fitxers[FITXER];
