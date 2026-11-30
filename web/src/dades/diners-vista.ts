// Les peces que fan entenedores les pàgines del pressupost i dels contractes. Tot surt de les files
// de la font: aquí només es reparteix, s'ordena i s'agrupa, sense canviar cap xifra.
import { contractes } from './contractes.ts';

type Fila = (typeof contractes.files)[number];

export type Part = { clau: string; nom: string; euros: number; descripcio?: string };

/** `dins` són les parts que s'han ajuntat en «la resta»; per a les altres, és buit. */
export type Grup = Part & { quadres: number; dins: Part[] };

export const RESTA = 'resta';

/**
 * «De cada 100 euros…»: reparteix 100 quadres entre les parts segons els euros de cadascuna. Les parts
 * que tenen almenys `minim` del total surten soles, de més a menys; les altres, juntes al final.
 * Els quadres es reparteixen pel mètode del residu més gran, perquè sumin sempre 100 i cap part no
 * en tingui un de més o de menys per l'arrodoniment.
 */
export function deCada100(
  parts: Part[],
  minim: number,
  nomResta: (quantes: number) => string,
): Grup[] {
  const total = parts.reduce((s, p) => s + p.euros, 0);
  if (!(total > 0))
    throw new Error('No es pot repartir de cada 100 euros un total que no és positiu.');
  const ordenades = parts.filter((p) => p.euros > 0).sort((a, b) => b.euros - a.euros);
  const soles = ordenades.filter((p) => p.euros / total >= minim);
  const altres = ordenades.filter((p) => p.euros / total < minim);
  const grups: Part[] = [...soles];
  // Una sola part petita surt amb el seu nom: «la resta» d'una sola cosa no diria res.
  if (altres.length === 1) grups.push(altres[0]!);
  if (altres.length > 1)
    grups.push({
      clau: RESTA,
      nom: nomResta(altres.length),
      euros: altres.reduce((s, p) => s + p.euros, 0),
    });
  const exactes = grups.map((g) => (g.euros / total) * 100);
  const quadres = exactes.map(Math.floor);
  const falten = 100 - quadres.reduce((s, q) => s + q, 0);
  const perResidu = exactes
    .map((e, i) => ({ i, residu: e - Math.floor(e) }))
    .sort((a, b) => b.residu - a.residu || a.i - b.i);
  for (const { i } of perResidu.slice(0, falten)) quadres[i] = quadres[i]! + 1;
  return grups.map((g, i) => ({
    ...g,
    quadres: quadres[i]!,
    dins: g.clau === RESTA ? altres : [],
  }));
}

export type Organisme = {
  codi: string;
  nom: string;
  ambit: string;
  contractes: number;
  import: number;
};

/**
 * Quants contractes ha adjudicat cada organisme i per quant, de més a menys import. Un organisme és
 * el codi i el nom tal com els dona la font: si un organisme canvia de nom durant l'any, la font en
 * fa una fila per a cada nom, i aquí també en surten dues.
 */
export function organismes(files: Fila[]): Organisme[] {
  const per = new Map<string, Organisme>();
  for (const f of files) {
    const clau = `${f.ambit}\u0000${f.organisme_codi}\u0000${f.organisme}`;
    let o = per.get(clau);
    if (o === undefined) {
      o = { codi: f.organisme_codi, nom: f.organisme, ambit: f.ambit, contractes: 0, import: 0 };
      per.set(clau, o);
    }
    o.contractes += f.inscripcions;
    o.import += f.import;
  }
  return [...per.values()].sort((a, b) => b.import - a.import || a.nom.localeCompare(b.nom, 'ca'));
}

/**
 * Si la font escriu el nom amb alguna paraula escurçada amb un punt, com «Particip.». La pàgina ho
 * avisa una vegada, perquè el nom no s'allarga: no hi ha cap regla publicada per fer-ho.
 */
export const teAbreviatura = (nom: string) => /\p{L}\.(?=\s|,|$)/u.test(nom);
