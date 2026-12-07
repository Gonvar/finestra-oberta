// El pressupost de cada ajuntament, tal com src/pressupost-municipal.ts el desa a
// dades/pressupost-municipal.json, per a la fitxa de cada municipi. La web es pot construir amb una
// versió de les dades publicada abans que existís aquest fitxer: aleshores no n'hi ha, i la fitxa ho diu.
import type { construirPressupostMunicipal } from '../../../src/pressupost-municipal.ts';

export type PressupostMunicipal = Awaited<ReturnType<typeof construirPressupostMunicipal>>;
export type Liquidacio = PressupostMunicipal['municipis'][number];

const FITXER = '../../../dades/pressupost-municipal.json';
const fitxers = import.meta.glob<PressupostMunicipal>('../../../dades/pressupost-municipal.json', {
  import: 'default',
  eager: true,
});

export const pressupostMunicipal: PressupostMunicipal | undefined = fitxers[FITXER];

const perCodi = new Map(
  (pressupostMunicipal === undefined ? [] : pressupostMunicipal.municipis).map((m) => [m.codi, m]),
);

/** La liquidació de l'ajuntament, o undefined si no n'ha presentat cap dels dos últims exercicis. */
export const liquidacioDe = (codi: string): Liquidacio | undefined => perCodi.get(codi);
