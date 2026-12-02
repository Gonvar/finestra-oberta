import { dia } from './institucions.ts';

/**
 * Quan es van llegir les fonts d'aquesta versió. Si una font no respon, se'n mantenen les dades d'un
 * dia anterior: per això, amb dates diferents, la frase diu la primera i l'última.
 */
export function quanEsVanConsultar(dates: string[]): string {
  if (dates.length === 0) throw new Error('procedencia.json no diu cap data de consulta.');
  const ordenades = [...dates].sort();
  const primer = ordenades[0];
  const darrer = ordenades[ordenades.length - 1];
  return primer === darrer
    ? `Dades llegides de les fonts oficials el ${dia(primer)}.`
    : `Dades llegides de les fonts oficials entre el ${dia(primer)} i el ${dia(darrer)}.`;
}
