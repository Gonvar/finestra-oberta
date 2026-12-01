// Les convocatòries d'ajuts amb el termini obert, tal com src/ les desa a dades/ajuts.json, preparades
// per a /ajuts/. L'ordre és el de la font: per final de termini i després pel codi RAISC.
import ajuts from '../../../dades/ajuts.json' with { type: 'json' };
import { DIES_PROPERS, diesFins } from '../components/serveis/format.ts';
import { diccionari, indexador, opcionsDe, type Opcio } from '../components/serveis/filtre.ts';

export { ajuts };
export { enllac, type Enllac } from '../components/serveis/format.ts';
export type Convocatoria = (typeof ajuts.convocatories)[number];

/** «Persones físiques…; Gran empresa» → les dues categories, en l'ordre de la font. */
export const beneficiarisDe = (c: Pick<Convocatoria, 'beneficiaris'>) =>
  c.beneficiaris.split(';').map((b) => b.trim());

/** Quantes convocatòries acaben en els propers dies, comptant des del dia de la consulta. */
export const acabenAviat = (
  convocatories: readonly Pick<Convocatoria, 'fi'>[],
  consulta: string,
  dies = DIES_PROPERS,
) => convocatories.filter((c) => diesFins(c.fi, consulta) <= dies).length;

/** Quantes convocatòries no hi són perquè la font no en dona el final com una data. */
export const senseFinalLlegible = (finals: readonly { convocatories: number }[]) =>
  finals.reduce((suma, f) => suma + f.convocatories, 0);

export const organismes = (convocatories: readonly Pick<Convocatoria, 'organisme'>[]) =>
  new Set(convocatories.map((c) => c.organisme)).size;

/**
 * Una convocatòria tal com la llegeix el navegador. Els textos que es repeteixen (organismes,
 * administracions i adreces) hi són com a índexs d'una llista, perquè el JSON de la pàgina sigui la
 * meitat de petit; les facetes, com a índexs de les opcions.
 */
export type FilaAjut = [
  titol: string,
  organisme: number,
  administracio: number,
  beneficiaris: number[],
  finalitat: number,
  tipus: number,
  importTotal: number,
  fi: string,
  seu: number | null,
  bases: number,
  codi: string,
];

export type Facetes = { beneficiaris: Opcio[]; finalitat: Opcio[]; tipus: Opcio[] };

/** Les tres facetes del filtre, amb les opcions ordenades de més a menys convocatòries. */
export function facetes(convocatories: readonly Convocatoria[]): Facetes {
  return {
    beneficiaris: opcionsDe(convocatories, beneficiarisDe),
    finalitat: opcionsDe(convocatories, (c) => [c.finalitat]),
    tipus: opcionsDe(convocatories, (c) => [c.tipus]),
  };
}

export type Compactes = {
  files: FilaAjut[];
  organismes: string[];
  administracions: string[];
  adreces: string[];
};

export function compacta(convocatories: readonly Convocatoria[], f: Facetes): Compactes {
  const beneficiari = indexador(f.beneficiaris);
  const finalitat = indexador(f.finalitat);
  const tipus = indexador(f.tipus);
  const organismes = diccionari();
  const administracions = diccionari();
  const adreces = diccionari();
  const files = convocatories.map((c): FilaAjut => [
    c.titol,
    organismes.de(c.organisme),
    administracions.de(c.administracio),
    beneficiarisDe(c).map(beneficiari),
    finalitat(c.finalitat),
    tipus(c.tipus),
    c.import_total,
    c.fi,
    c.seu_electronica === null ? null : adreces.de(c.seu_electronica),
    adreces.de(c.bases_reguladores),
    c.codi_raisc,
  ]);
  return {
    files,
    organismes: organismes.valors,
    administracions: administracions.valors,
    adreces: adreces.valors,
  };
}
