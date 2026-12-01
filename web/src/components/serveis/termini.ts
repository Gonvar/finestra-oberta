// El termini d'un procés de selecció en paraules, igual al servidor i al navegador, i els trams de temps
// del gràfic «Quan s'acaben els terminis».
import { DIES_MES, DIES_PROPERS, diaCurt, diesFins, nombre, quantFalta } from './format.ts';

export { SENSE_VALOR } from './format.ts';

/**
 * «fins» diu si el text és una data, que a la fila va després de «Fins al»; si no, és el que diu la font
 * del termini.
 */
export function termini(
  fi: string | null,
  horaFi: string | null,
  observacions: string | null,
  avui: string,
): { falta: string | null; aviat: boolean; fins: boolean; text: string } {
  if (fi === null)
    return {
      falta: null,
      aviat: false,
      fins: false,
      text: observacions ?? 'La font no dona la data final',
    };
  const hora = horaFi === null ? '' : ` a les ${horaFi}`;
  return {
    falta: quantFalta(fi, avui),
    aviat: diesFins(fi, avui) <= DIES_PROPERS,
    fins: true,
    text: `${diaCurt(fi, avui)}${hora}`,
  };
}

export type Tram = { nom: string; n: number };

/**
 * Quantes files acaben en cada tram de dies, comptats des d'«avui». Els quatre trams hi són sempre, encara
 * que algun sigui zero. Les files sense data o amb una data que ja ha passat (al CIDO l'estat no depèn de
 * la data) van en trams a part, al final, només si n'hi ha.
 */
export function trams(finals: readonly (string | null)[], avui: string): Tram[] {
  const quants = { avui: 0, setmana: 0, mes: 0, mesEnlla: 0, passat: 0, senseData: 0 };
  for (const fi of finals) {
    if (fi === null) {
      quants.senseData++;
      continue;
    }
    const dies = diesFins(fi, avui);
    if (dies < 0) quants.passat++;
    else if (dies === 0) quants.avui++;
    else if (dies <= DIES_PROPERS) quants.setmana++;
    else if (dies <= DIES_MES) quants.mes++;
    else quants.mesEnlla++;
  }
  return [
    { nom: 'Avui', n: quants.avui },
    { nom: `D’1 a ${nombre(DIES_PROPERS)} dies`, n: quants.setmana },
    { nom: `De ${nombre(DIES_PROPERS + 1)} a ${nombre(DIES_MES)} dies`, n: quants.mes },
    { nom: `Més de ${nombre(DIES_MES)} dies`, n: quants.mesEnlla },
    { nom: 'La data ja ha passat', n: quants.passat },
    { nom: 'La font no dona la data final', n: quants.senseData },
  ].filter((t, i) => i < 4 || t.n > 0);
}
