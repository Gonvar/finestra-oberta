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

/**
 * Quant falta perquè acabi el termini, en paraules. Més enllà d'un mes no diu res: la data ja n'hi ha
 * prou.
 */
export function quantFalta(fi: string, avui: string): string | null {
  const dies = diesFins(fi, avui);
  if (dies < 0) return 'El termini ja ha acabat';
  if (dies === 0) return 'Acaba avui';
  if (dies === 1) return 'Acaba demà';
  if (dies <= 31) return `Queden ${dies} dies`;
  return null;
}

/** Sense accents ni majúscules, perquè «lleida» trobi «LLEIDA» i «habitatge» trobi «Habitatge». */
export const pla = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('ca');

/** On porta un camp de la font que hauria de ser una adreça. Sense href, és un text i no s'enllaça. */
export type Enllac = { href: string | null; text: string };

// Un domini sol, com «www.alcoletge.cat»: la font l'escriu sense «https://».
const DOMINI = /^[\p{L}\d-]+(\.[\p{L}\d-]+)+(\/\S*)?$/u;

/**
 * La font escriu les adreces de moltes maneres: «https://…», «www.alcoletge.cat», «JGL», «Instància
 * genèrica - Ajuntament de Montmeló»… Només s'enllaça el que és una adreça web; a un domini sol se li
 * posa «https://» davant. La resta es mostra tal com és, sense enllaç.
 */
export function enllac(valor: string): Enllac {
  const net = valor.trim();
  if (/^https?:\/\/\S+$/i.test(net)) {
    const url = URL.parse(net);
    if (url !== null) return { href: url.href, text: url.hostname.replace(/^www\./, '') };
  }
  if (DOMINI.test(net)) return { href: `https://${net}`, text: net.replace(/^www\./, '') };
  return { href: null, text: net };
}
