// Els escons de cada candidatura per institució i les subvencions als partits, tal com src/partits.ts
// els desa a dades/partits.json, per a /eleccions/. La web es pot construir amb una versió de les
// dades publicada abans que existís aquest fitxer: aleshores no n'hi ha, i la pàgina ho diu.
import type { construirPartits } from '../../../src/partits.ts';

export type Partits = Awaited<ReturnType<typeof construirPartits>>;
export type Institucio = Partits['eleccions']['institucions'][number];

const FITXER = '../../../dades/partits.json';
const fitxers = import.meta.glob<Partits>('../../../dades/partits.json', {
  import: 'default',
  eager: true,
});

export const partits: Partits | undefined = fitxers[FITXER];
