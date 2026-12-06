// Les subvencions de l'Estat a Catalunya, tal com src/subvencions-estat.ts les desa a
// dades/subvencions-estat.json, per a /subvencions-estat/. La web es pot construir amb una versió de
// les dades publicada abans que existís aquest fitxer: aleshores no n'hi ha, i la pàgina ho diu.
import type { construirSubvencionsEstat } from '../../../src/subvencions-estat.ts';

export type SubvencionsEstat = Awaited<ReturnType<typeof construirSubvencionsEstat>>;

const FITXER = '../../../dades/subvencions-estat.json';
const fitxers = import.meta.glob<SubvencionsEstat>('../../../dades/subvencions-estat.json', {
  import: 'default',
  eager: true,
});

export const subvencions: SubvencionsEstat | undefined = fitxers[FITXER];

export const concessionsEnText = (n: number, nombre: (n: number) => string) =>
  `${nombre(n)} ${n === 1 ? 'concessió' : 'concessions'}`;
