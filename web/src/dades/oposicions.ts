// Els processos de selecció de personal amb el termini obert segons el CIDO, tal com src/ els desa a
// dades/oposicions.json, preparats per a /feina-publica/. L'ordre és el de la font: per data de
// finalització, els que no en tenen al final, i després per l'identificador del CIDO.
import oposicions from '../../../dades/oposicions.json' with { type: 'json' };
import { diccionari, indexador, opcionsDe, type Opcio } from '../components/serveis/filtre.ts';
import { DIES_PROPERS, diesFins } from '../components/serveis/format.ts';

export { oposicions };
export type Proces = (typeof oposicions.processos)[number];

export const places = (processos: readonly Pick<Proces, 'places'>[]) =>
  processos.reduce((suma, p) => suma + p.places, 0);

export const borses = (processos: readonly Pick<Proces, 'borsa_treball'>[]) =>
  processos.filter((p) => p.borsa_treball).length;

/** Quantes borses de treball diuen 0 places: a la llista surten així, tal com les dona la font. */
export const borsesSensePlaces = (processos: readonly Pick<Proces, 'borsa_treball' | 'places'>[]) =>
  processos.filter((p) => p.borsa_treball && p.places === 0).length;

/**
 * Les places i els processos de cada àmbit, de més a menys places i, si empaten, per ordre alfabètic.
 * Responen a quina administració convoca les places: unes poques convocatòries de l'Estat en poden tenir
 * milers.
 */
export function placesPerAmbit(processos: readonly Pick<Proces, 'ambit' | 'places'>[]) {
  const suma = new Map<string, { places: number; processos: number }>();
  for (const p of processos) {
    const s = suma.get(p.ambit) ?? { places: 0, processos: 0 };
    s.places += p.places;
    s.processos++;
    suma.set(p.ambit, s);
  }
  return [...suma]
    .map(([ambit, s]) => ({ ambit, ...s }))
    .sort((x, y) => y.places - x.places || x.ambit.localeCompare(y.ambit, 'ca'));
}

/** Quants processos acaben en els propers dies. Els que no tenen data de final no hi compten. */
export const acabenAviat = (
  processos: readonly Pick<Proces, 'fi'>[],
  consulta: string,
  dies = DIES_PROPERS,
) => processos.filter((p) => p.fi !== null && diesFins(p.fi, consulta) <= dies).length;

// «A1 - Grau universitari (…)» → «A1». Els grups de l'Estatut bàsic de l'empleat públic.
const codiGrup = (grup: string) => /^([A-C]\d?) - /.exec(grup)?.[1] ?? null;

/**
 * Els grups de titulació, per ordre de codi (A, A1, A2, B, C1, C2), després els que no en tenen, com
 * les agrupacions professionals, i al final els processos en què la font no en diu el grup.
 */
export function ordenaGrups(a: Opcio, b: Opcio): number {
  if (a.valor === null || b.valor === null)
    return Number(a.valor === null) - Number(b.valor === null);
  const ca = codiGrup(a.valor);
  const cb = codiGrup(b.valor);
  if (ca !== null && cb !== null) return ca.localeCompare(cb, 'ca');
  if (ca !== null || cb !== null) return ca === null ? 1 : -1;
  return a.valor.localeCompare(b.valor, 'ca');
}

/**
 * Un procés tal com el llegeix el navegador. Les institucions i els sistemes de selecció, que es
 * repeteixen, hi són com a índexs d'una llista; les facetes, com a índexs de les opcions.
 */
export type FilaProces = [
  titol: string,
  institucio: number,
  ambit: number,
  grup: number,
  personal: number,
  sistema: number | null,
  borsa: boolean,
  places: number,
  fi: string | null,
  horaFi: string | null,
  observacions: string | null,
  url: string,
];

export type Facetes = { grup: Opcio[]; personal: Opcio[]; ambit: Opcio[] };

/** El grup per ordre de codi; el tipus de personal i l'àmbit, de més a menys processos. */
export function facetes(processos: readonly Proces[]): Facetes {
  return {
    grup: opcionsDe(processos, (p) => [p.grup_titulacio], ordenaGrups),
    personal: opcionsDe(processos, (p) => [p.tipus_personal]),
    ambit: opcionsDe(processos, (p) => [p.ambit]),
  };
}

export type Compactes = { files: FilaProces[]; institucions: string[]; sistemes: string[] };

export function compacta(processos: readonly Proces[], f: Facetes): Compactes {
  const grup = indexador(f.grup);
  const personal = indexador(f.personal);
  const ambit = indexador(f.ambit);
  const institucions = diccionari();
  const sistemes = diccionari();
  const files = processos.map((p): FilaProces => [
    p.titol,
    institucions.de(p.institucio),
    ambit(p.ambit),
    grup(p.grup_titulacio),
    personal(p.tipus_personal),
    p.sistema_seleccio === null ? null : sistemes.de(p.sistema_seleccio),
    p.borsa_treball,
    p.places,
    p.fi,
    p.hora_fi,
    p.observacions_termini,
    p.url,
  ]);
  return { files, institucions: institucions.valors, sistemes: sistemes.valors };
}
