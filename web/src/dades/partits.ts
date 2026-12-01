// Els resultats de les eleccions per institució i les subvencions als partits, tal com src/partits.ts
// els desa a dades/partits.json, per a /eleccions/. La web es pot construir amb una versió de les
// dades publicada abans que existís aquest fitxer, o abans que les institucions portessin `provisional`
// i el color de cada candidatura: aleshores no se'n mostra res, i la pàgina diu que no s'han publicat.
import type { construirPartits } from '../../../src/partits.ts';

export type Partits = Awaited<ReturnType<typeof construirPartits>>;

const FITXER = '../../../dades/partits.json';
const fitxers = import.meta.glob<Partits>('../../../dades/partits.json', {
  import: 'default',
  eager: true,
});

const fitxer = fitxers[FITXER];

export const partits: Partits | undefined =
  fitxer !== undefined && fitxer.eleccions.institucions.every((i) => 'provisional' in i)
    ? fitxer
    : undefined;
