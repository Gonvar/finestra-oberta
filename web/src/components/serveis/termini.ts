// El termini d'un procés de selecció en paraules, igual al servidor i al navegador.
import { DIES_PROPERS, dia, diesFins, quantFalta } from './format.ts';

/** Com es diu que la font no dona un valor, igual per a tots els camps i totes les files. */
export const SENSE_VALOR = 'La font no ho diu';

export function termini(
  fi: string | null,
  horaFi: string | null,
  observacions: string | null,
  avui: string,
): { falta: string | null; aviat: boolean; text: string } {
  if (fi === null)
    return { falta: null, aviat: false, text: observacions ?? 'La font no dona la data final' };
  const hora = horaFi === null ? '' : ` a les ${horaFi}`;
  return {
    falta: quantFalta(fi, avui),
    aviat: diesFins(fi, avui) <= DIES_PROPERS,
    text: `Fins al ${dia(fi)}${hora}`,
  };
}
