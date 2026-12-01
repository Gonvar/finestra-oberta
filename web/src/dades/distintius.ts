// El text dels distintius de les línies del transport, que va sobre el color oficial de cada línia.

const lineal = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** La lluminositat relativa d'un color #RRGGBB, segons WCAG 2. */
export function lluminositat(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => lineal(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** La tinta de la web, --ink a global.css. */
const TINTA = '#14161f';

/**
 * El text del distintiu: blanc o tinta, el que contrasti més amb el color de la línia. El color de
 * text que publiquen els operadors és sempre blanc, i sobre colors clars com el de la R1 no arriba al
 * 4,5:1 de WCAG.
 */
export function textSobre(fons: string) {
  const l = lluminositat(fons);
  return contrast(l, 1) >= contrast(l, lluminositat(TINTA)) ? '#ffffff' : TINTA;
}
