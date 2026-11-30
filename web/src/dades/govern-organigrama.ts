// L'organigrama del Govern: qui porta cada departament i quant pressupost té. Tot surt de dades/ en
// compilar la web (NEUTRALITAT.md §2). Les funcions reben les dades com a paràmetre perquè les proves
// hi puguin passar dades sintètiques; al final del fitxer s'apliquen a les dades de veritat.
import { departaments, nomDepartament } from './com-funciona.ts';
import { govern, membres, slug, type Membre } from './institucions.ts';
import { finsA, pressupost, seccionsGeneralitat } from './pressupost.ts';

type Seccio = {
  seccio_codi: string;
  seccio: string;
  pressupost_definitiu: number;
  obligacions_reconegudes: number;
};

const paraules = (nom: string) => nom.split(/[\s,]+/).filter(Boolean);

/**
 * La font del pressupost escurça alguns noms de secció («Agricultura, Ramad., Pesca i Alim.»). Una
 * secció és d'un departament si té les mateixes paraules en el mateix ordre i cada paraula acabada
 * en punt és el començament de la del departament. No hi ha cap taula escrita a mà.
 */
export function esLaSeccio(seccio: string, departament: string): boolean {
  const curt = paraules(seccio);
  const llarg = paraules(nomDepartament(departament));
  return (
    curt.length === llarg.length &&
    curt.every((p, i) =>
      p.endsWith('.') ? llarg[i]!.startsWith(p.slice(0, -1)) && p.length > 1 : p === llarg[i],
    )
  );
}

export type PressupostDepartament = {
  codi: string;
  definitiu: number;
  gastat: number;
  /** No n'hi ha si el pressupost és zero: no es pot dir quina part se n'ha gastat. */
  partGastada: number | undefined;
};

/**
 * El pressupost de la secció que porta el nom del departament. Si un departament nou encara no té
 * secció al pressupost, no en té: es diu a la pàgina. Si en tingués dues, no se sabria quina és.
 */
export function pressupostDe(
  departament: string,
  seccions: Seccio[],
): PressupostDepartament | undefined {
  const trobades = seccions.filter((s) => esLaSeccio(s.seccio, departament));
  if (trobades.length > 1)
    throw new Error(`«${departament}» coincideix amb ${trobades.length} seccions del pressupost.`);
  const s = trobades[0];
  if (s === undefined) return undefined;
  return {
    codi: s.seccio_codi,
    definitiu: s.pressupost_definitiu,
    gastat: s.obligacions_reconegudes,
    partGastada:
      s.pressupost_definitiu > 0 ? s.obligacions_reconegudes / s.pressupost_definitiu : undefined,
  };
}

/** El sou més baix i el més alt d'un grup de persones: si són iguals, n'hi ha prou de dir-lo una vegada. */
export function forquilla(persones: { retribucio_anual: number }[]) {
  if (persones.length === 0) throw new Error('No hi ha cap persona per calcular-ne el sou.');
  const sous = persones.map((p) => p.retribucio_anual);
  return { min: Math.min(...sous), max: Math.max(...sous) };
}

/** Qui més porta el mateix departament que aquesta persona, en l'ordre de la font. */
export function companys<T extends { nom: string; departament: string }>(persona: T, totes: T[]) {
  return totes.filter((p) => p.departament === persona.departament && p.nom !== persona.nom);
}

/** L'anterior i el següent en l'ordre de la font, per anar d'una fitxa a l'altra sense tornar enrere. */
export function veins<T>(llista: T[], i: number) {
  return { anterior: llista[i - 1], seguent: llista[i + 1] };
}

/** «Salvador Illa Roca» → «SI»: el que es veu mentre la foto no arriba, o si no arriba. */
export function inicials(nom: string): string {
  const parts = nom.split(' ').filter((p) => p.length > 1 && p[0] === p[0]!.toUpperCase());
  return (parts[0]![0]! + (parts[1]?.[0] ?? '')).toUpperCase();
}

/** «President de la Generalitat» → «el president»; «Presidenta…» → «la presidenta». */
export const elPresident = (carrec: string) =>
  carrec.startsWith('Presidenta') ? 'la presidenta' : 'el president';

/** El mateix després de «de»: «del president», «de la presidenta». */
export const delPresident = (carrec: string) =>
  carrec.startsWith('Presidenta') ? 'de la presidenta' : 'del president';

// Les dades de veritat -----------------------------------------------------------------------

const seccions = seccionsGeneralitat(pressupost.despeses.seccions);
const pressupostos = govern.consellers.map((c) => pressupostDe(c.departament, seccions));
const definitius = pressupostos.flatMap((p) => (p === undefined ? [] : [p.definitiu]));
const maxim = Math.max(...definitius);

export const organigrama = {
  president: govern.president,
  departaments: departaments(govern.consellers).length,
  sous: { president: govern.president.retribucio_anual, consellers: forquilla(govern.consellers) },
  consellers: govern.consellers.map((membre, i) => {
    const p = pressupostos[i];
    return { membre, pressupost: p, partDelMaxim: p === undefined ? 0 : p.definitiu / maxim };
  }),
  pressupost: {
    exercici: pressupost.despeses.exercici,
    finsA: finsA(pressupost.despeses.exercici, pressupost.despeses.mes),
    url: pressupost.url_despeses,
    dia: pressupost.data_despeses,
  },
};

export function fitxa(membre: Membre) {
  const i = membres.indexOf(membre);
  if (i === -1) throw new Error(`${membre.nom} no és a la llista del Govern.`);
  const { anterior, seguent } = veins(membres, i);
  return {
    pressupost: pressupostDe(membre.departament, seccions),
    companys: companys(membre, membres),
    anterior,
    seguent,
    ruta: (m: Membre) => `/govern/${slug(m.nom)}/`,
  };
}
