// El format de les llistes de serveis. Aquest mòdul no importa cap fitxer de dades perquè el fan servir
// també els scripts del navegador, i així no s'hi empaqueta cap JSON.

const dataLlarga = new Intl.DateTimeFormat('ca', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** «2026-12-31» → «31 de desembre de 2026». */
export const dia = (iso: string) => dataLlarga.format(new Date(iso));

const dataSenseAny = new Intl.DateTimeFormat('ca', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** Com «dia», però sense l'any quan és el d'avui: a cada fila de la llista l'any només fa nosa. */
export const diaCurt = (iso: string, avui: string) =>
  iso.slice(0, 4) === avui.slice(0, 4) ? dataSenseAny.format(new Date(iso)) : dia(iso);

const eurosSenseCentims = new Intl.NumberFormat('ca', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});
const eurosAmbCentims = new Intl.NumberFormat('ca', { style: 'currency', currency: 'EUR' });

/** L'import com el dona la font: amb cèntims només si en té. */
export const importEuros = (n: number) =>
  (Number.isInteger(n) ? eurosSenseCentims : eurosAmbCentims).format(n);

export const nombre = (n: number) => new Intl.NumberFormat('ca').format(n);

/** «1 plaça», «0 places», «1.200 places». */
export const quantesPlaces = (n: number) => `${nombre(n)} ${n === 1 ? 'plaça' : 'places'}`;

/** Com es diu que la font no dona un valor, igual per a tots els camps i totes les files. */
export const SENSE_VALOR = 'La font no ho diu';

const DIA_MS = 86_400_000;

/** Els dies que van d'«avui» a «fi», tots dos en la forma AAAA-MM-DD. */
export const diesFins = (fi: string, avui: string) =>
  Math.round((Date.parse(fi) - Date.parse(avui)) / DIA_MS);

/** El dia d'avui al navegador, en la forma AAAA-MM-DD i a l'hora local. */
export function avuiLocal(ara = new Date()) {
  const dosXifres = (n: number) => String(n).padStart(2, '0');
  return `${ara.getFullYear()}-${dosXifres(ara.getMonth() + 1)}-${dosXifres(ara.getDate())}`;
}

/** Fins a quants dies abans del final el termini es mostra com a proper. */
export const DIES_PROPERS = 7;

/** Més enllà d'aquests dies, «quant falta» ja no es diu en dies: la data n'hi ha prou. */
export const DIES_MES = 31;

/**
 * Quant falta perquè acabi el termini, en paraules. Més enllà d'un mes no diu res: la data ja n'hi ha
 * prou.
 */
export function quantFalta(fi: string, avui: string): string | null {
  const dies = diesFins(fi, avui);
  if (dies < 0) return 'El termini ja ha acabat';
  if (dies === 0) return 'Acaba avui';
  if (dies === 1) return 'Acaba demà';
  if (dies <= DIES_MES) return `Queden ${dies} dies`;
  return null;
}

/** Sense accents ni majúscules, perquè «lleida» trobi «LLEIDA» i «habitatge» trobi «Habitatge». */
export const pla = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('ca');

/**
 * On porta un camp de la font que hauria de ser una adreça. Sense href, és un text i no s'enllaça. Si
 * l'adreça s'ha tret d'un text més llarg, «original» és aquest text, que es mostra al costat.
 */
export type Enllac = { href: string | null; text: string; original: string | null };

// Un domini sol, com «www.alcoletge.cat»: la font l'escriu sense «https://».
const DOMINI = /^[\p{L}\d-]+(\.[\p{L}\d-]+)+(\/\S*)?$/u;
// Una adreça web dins d'un text: s'acaba a l'espai, al parèntesi o a les cometes.
const ADRECA = /https?:\/\/[^\s()<>"«»]+/gi;

/**
 * La font escriu les adreces de moltes maneres: «https://…», «www.alcoletge.cat», «(https://…)»,
 * «chrome-extension://…/https://…», «JGL», «Instància genèrica - Ajuntament de Montmeló»… La regla és
 * la mateixa per a totes les files:
 * - Si el camp no té cap espai i hi ha una sola adreça que comença per «http://» o «https://», s'enllaça
 *   aquesta adreça. Si el camp hi té més coses, com uns parèntesis, el text original va al costat.
 * - Si és un domini sol, s'enllaça amb «https://» al davant.
 * - Si no, es mostra tal com és, sense enllaç. Un camp amb espais no s'enllaça mai: o hi ha text a més de
 *   l'adreça, o l'adreça està partida per un espai i l'enllaç no portaria enlloc.
 */
export function enllac(valor: string): Enllac {
  const net = valor.trim();
  const text = { href: null, text: net, original: null };
  if (/\s/.test(net)) return text;
  const adreces = net.match(ADRECA) ?? [];
  if (adreces.length === 1) {
    const url = URL.parse(adreces[0]!);
    if (url !== null && url.hostname.includes('.'))
      return {
        href: url.href,
        text: url.hostname.replace(/^www\./, ''),
        original: adreces[0] === net ? null : net,
      };
  }
  if (adreces.length === 0 && DOMINI.test(net))
    return { href: `https://${net}`, text: net.replace(/^www\./, ''), original: null };
  return text;
}

/** Una adreça de la font que pot faltar: si falta, es diu igual que qualsevol altre camp buit. */
export const adreca = (valor: string | null): Enllac =>
  valor === null ? { href: null, text: SENSE_VALOR, original: null } : enllac(valor);
