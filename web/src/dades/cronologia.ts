// «Què ha passat», a la portada: el més recent de cada font oficial, amb una regla fixa i igual per a
// tothom. Ningú no tria quins fets hi surten.
//
// La regla: de cada tipus de fet, tots els del dia més recent que en té algun, i cap més. Un dia no es
// parteix mai: si aquell dia es van presentar tres proposicions de llei, hi surten les tres, en l'ordre
// de la font. Els tipus són:
//   1. Les lleis i els decrets llei publicats al DOGC (activitat.json), pel dia de publicació.
//   2. Les sessions del Ple del Parlament (activitat.json), pel dia de la sessió, amb els punts de
//      l'ordre del dia.
//   3. Les sessions del Govern (acords-govern.json), pel dia de la sessió, amb quants acords hi va
//      aprovar. No se'n destaca cap acord.
//   4. Les iniciatives legislatives presentades al Parlament (iniciatives.json), pel dia en què es van
//      presentar.
//   5. La despesa del pressupost de la Generalitat (pressupost.json), pel dia en què la font la va
//      actualitzar.
// Després tots els fets van del dia més recent al més antic. Si dos són del mateix dia, en l'ordre de
// la llista d'aquí dalt. La frase de cada fet és el títol oficial o un recompte de la font.
import type { Fet } from './portada.ts';

/** Els elements del dia més recent, en l'ordre en què arriben. Sense elements, cap. */
export function delDarrerDia<T>(elements: readonly T[], data: (e: T) => string): T[] {
  if (elements.length === 0) return [];
  const darrer = elements.map(data).reduce((a, b) => (b > a ? b : a));
  return elements.filter((e) => data(e) === darrer);
}

type Norma = { titol: string; rang: string; data_publicacio: string; url: string };
type SessioPle = { data: string; caracter: string; punts: readonly unknown[]; url: string };
type SessioGovern = { data: string; acords: readonly unknown[] };
type Iniciativa = { titol: string; presentada: string; url: string };

export type Entrades = {
  normes: readonly Norma[];
  sessionsPle: readonly SessioPle[];
  sessionsGovern: { sessions: readonly SessioGovern[]; url: string };
  /** `null` si la versió de les dades encara no té iniciatives.json. */
  iniciatives: { llista: readonly Iniciativa[]; qui: (i: Iniciativa) => string } | null;
  pressupost: { data: string; frase: string; url: string; font: string };
};

const nombreEnText = (n: number, singular: string, plural: string) =>
  `${new Intl.NumberFormat('ca').format(n)} ${n === 1 ? singular : plural}`;

function norma(n: Norma): Fet {
  const base = { data: n.data_publicacio, frase: n.titol, font: { nom: 'DOGC', url: n.url } };
  if (n.rang === 'Llei')
    return { ...base, institucio: 'par', tipus: 'Llei publicada', qui: 'Parlament de Catalunya' };
  if (n.rang === 'Decret llei')
    return {
      ...base,
      institucio: 'gov',
      tipus: 'Decret llei publicat',
      qui: 'Govern de la Generalitat',
    };
  throw new Error(`activitat.json té una norma d'un rang que la portada no coneix: ${n.rang}.`);
}

export function fetsRecents(e: Entrades): Fet[] {
  const { iniciatives } = e;
  const grups: Fet[][] = [
    delDarrerDia(e.normes, (n) => n.data_publicacio).map(norma),
    delDarrerDia(e.sessionsPle, (s) => s.data).map(
      (s): Fet => ({
      data: s.data,
      institucio: 'par',
      tipus: 'Sessió del Ple',
      frase: `Sessió ${s.caracter}, amb ${nombreEnText(s.punts.length, 'punt', 'punts')} a l’ordre del dia.`,
      qui: 'Parlament de Catalunya',
      font: { nom: 'Parlament de Catalunya', url: s.url },
    })),
    delDarrerDia(e.sessionsGovern.sessions, (s) => s.data).map(
      (s): Fet => ({
      data: s.data,
      institucio: 'gov',
      tipus: 'Sessió del Govern',
      frase: `El Govern va aprovar ${nombreEnText(s.acords.length, 'acord', 'acords')}.`,
      qui: 'Govern de la Generalitat',
      font: { nom: 'Acords del Govern', url: e.sessionsGovern.url },
    })),
    iniciatives === null
      ? []
      : delDarrerDia(iniciatives.llista, (i) => i.presentada).map(
          (i): Fet => ({
          data: i.presentada,
          institucio: 'par',
          tipus: 'Iniciativa legislativa presentada',
          frase: i.titol,
          qui: iniciatives.qui(i),
          font: { nom: 'Parlament de Catalunya', url: i.url },
        })),
    [
      {
        data: e.pressupost.data,
        institucio: 'dad',
        tipus: 'Pressupost de la Generalitat',
        frase: e.pressupost.frase,
        qui: 'Generalitat de Catalunya',
        font: { nom: e.pressupost.font, url: e.pressupost.url },
      },
    ],
  ];
  // sort és estable: els fets del mateix dia queden en l'ordre dels grups.
  return grups.flat().sort((a, b) => (a.data === b.data ? 0 : a.data > b.data ? -1 : 1));
}
