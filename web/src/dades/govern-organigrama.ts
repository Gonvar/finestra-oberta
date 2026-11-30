// L'organigrama del Govern: qui porta cada departament i quant pressupost té. Tot surt de dades/ en
// compilar la web (NEUTRALITAT.md §2). Les funcions reben les dades com a paràmetre perquè les proves
// hi puguin passar dades sintètiques; al final del fitxer s'apliquen a les dades de veritat.
import { departaments, nomDepartament } from './com-funciona.ts';
import { govern, membres, slug, type Membre } from './institucions.ts';
import { despesa, finsA, pressupost, seccionsGeneralitat } from './pressupost.ts';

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

export type FilaPressupost<T> = {
  departament: string;
  /** Qui el porta: la primera persona del departament en l'ordre de la font. */
  persona: T;
  pressupost: PressupostDepartament | undefined;
  /** La llargada de la barra: el pressupost respecte del departament que en té més. */
  partDelMaxim: number;
};

/**
 * Un departament per fila, de més a menys pressupost, que és el criteri que diu la pàgina. Si dos en
 * tenen el mateix, queden en l'ordre de la font. Els que no tenen secció al pressupost van al final,
 * també en l'ordre de la font, perquè no tenen cap xifra per ordenar-los.
 */
export function perPressupost<T extends { departament: string }>(
  persones: T[],
  seccions: Seccio[],
): FilaPressupost<T>[] {
  const files = departaments(persones).map((departament) => ({
    departament,
    persona: persones.find((p) => p.departament === departament)!,
    pressupost: pressupostDe(departament, seccions),
  }));
  const amb = files.flatMap((f) => (f.pressupost === undefined ? [] : [f.pressupost.definitiu]));
  const maxim = Math.max(...amb);
  return files
    .map((f) => ({
      ...f,
      partDelMaxim: f.pressupost === undefined || maxim <= 0 ? 0 : f.pressupost.definitiu / maxim,
    }))
    .sort((a, b) => {
      if (a.pressupost === undefined || b.pressupost === undefined)
        return Number(a.pressupost === undefined) - Number(b.pressupost === undefined);
      return b.pressupost.definitiu - a.pressupost.definitiu;
    });
}

/**
 * Una part petita amb un decimal, perquè «0 %» diria que no en té cap: «0,2 %», «16 %». Per sota de
 * l'1 per mil, el decimal ja no n'hi ha prou i es diu amb paraules.
 */
export function percentatgeFi(part: number): string {
  if (part > 0 && part < 0.001) return 'menys del 0,1\u00a0%';
  return new Intl.NumberFormat('ca', {
    style: 'percent',
    maximumFractionDigits: part < 0.1 ? 1 : 0,
  }).format(part);
}

/** «el 80 %», però «l'11 %» i «l'1,6 %»: l'article segueix com es llegeix el número. */
export function ambArticle(xifra: string): string {
  if (xifra.startsWith('menys')) return xifra;
  return /^1?1(?![\d.])/.test(xifra) ? `l'${xifra}` : `el ${xifra}`;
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
const totalGeneralitat = despesa(seccions).total;
const files = perPressupost(govern.consellers, seccions);
const sumaDepartaments = files.reduce(
  (s, f) => s + (f.pressupost === undefined ? 0 : f.pressupost.definitiu),
  0,
);

export const organigrama = {
  president: govern.president,
  departaments: departaments(govern.consellers).length,
  sous: { president: govern.president.retribucio_anual, consellers: forquilla(govern.consellers) },
  consellers: govern.consellers.map((membre, i) => ({ membre, pressupost: pressupostos[i] })),
  perPressupost: files,
  pressupost: {
    total: totalGeneralitat,
    departaments: sumaDepartaments,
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
  const p = pressupostDe(membre.departament, seccions);
  return {
    pressupost: p,
    partDelTotal: p === undefined ? undefined : p.definitiu / totalGeneralitat,
    companys: companys(membre, membres),
    anterior,
    seguent,
    ruta: (m: Membre) => `/govern/${slug(m.nom)}/`,
  };
}
