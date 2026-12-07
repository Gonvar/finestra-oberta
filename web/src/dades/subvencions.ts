// Les subvencions i els ajuts concedits aquest any, tal com src/concessions.ts els desa a
// dades/concessions.json, per a /subvencions/. La web es pot construir amb una versió de les dades
// publicada abans que existís aquest fitxer: aleshores no n'hi ha, i la pàgina ho diu.
// import.meta.glob només funciona dins d'Astro: les proves fan servir subvencions-vista.ts.
import type { Xifra } from './dades-xifres.ts';
import { milions } from './pressupost.ts';
import { resum, type Concessions } from './subvencions-vista.ts';

const FITXER = '../../../dades/concessions.json';
const fitxers = import.meta.glob<Concessions>('../../../dades/concessions.json', {
  import: 'default',
  eager: true,
});

export const concessions: Concessions | undefined = fitxers[FITXER];

/** La xifra de la targeta de /subvencions/ a la portada i a /dades/, si hi ha dades. */
export const xifra: Xifra | undefined = concessions && {
  valor: milions(resum(concessions.files).total.import),
  que: `d’euros en subvencions i ajuts concedits el ${concessions.any}`,
  color: 'dad',
  fonts: [
    {
      nom: concessions.font,
      url: concessions.url,
      tipus: 'consulta',
      dia: concessions.data_consulta,
    },
  ],
};
