// Les xifres de la pàgina «Com funciona». Totes es calculen dels fitxers de dades/ en compilar la web
// i cap no s'escriu a mà (NEUTRALITAT.md §2). Les funcions reben les dades com a paràmetre perquè les
// proves hi puguin passar dades sintètiques; al final del fitxer s'apliquen a les dades de veritat.
import ajuts from '../../../dades/ajuts.json' with { type: 'json' };
import oposicions from '../../../dades/oposicions.json' with { type: 'json' };
import { activitat, decretsLlei, lleis } from './activitat.ts';
import { govern, parlament } from './institucions.ts';
import { ajuntaments, eleccions } from './municipis.ts';
import { despesa, milions, pressupost, seccionsGeneralitat } from './pressupost.ts';

/** Més de la meitat dels escons: la meitat arrodonida cap avall, més un. */
export const majoriaAbsoluta = (escons: number) => Math.floor(escons / 2) + 1;

/** Quants escons tria cada circumscripció, comptats de les persones diputades, per ordre alfabètic. */
export function circumscripcions(diputats: { circumscripcio: string }[]) {
  const compte = new Map<string, number>();
  for (const d of diputats) compte.set(d.circumscripcio, (compte.get(d.circumscripcio) ?? 0) + 1);
  return [...compte]
    .map(([nom, escons]) => ({ nom, escons }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'ca'));
}

type Grup = { nom: string; sigla: string; color: string; escons: number };
type Diputat = { nom: string; grup: string; esco: number; posicio: { x: number; y: number } };

/**
 * Cada escó on el situa el mapa del Parlament, amb el color del grup que dona la font. Van per l'ordre
 * dels grups de la font i, dins de cada grup, pel número d'escó, perquè l'hemicicle els agrupa per grup.
 * `ordre` és la posició de l'escó al mapa de la font: l'hemicicle s'omple en aquest ordre, que no posa
 * cap grup davant dels altres.
 */
export function seients(diputats: Diputat[], grups: Grup[]) {
  for (const d of diputats)
    if (!grups.some((g) => g.nom === d.grup))
      throw new Error(`${d.nom} és del grup «${d.grup}», que no és a la llista de grups.`);
  return grups.flatMap((g, grup) =>
    diputats
      .filter((d) => d.grup === g.nom)
      .sort((a, b) => a.esco - b.esco)
      .map((d) => ({
        x: d.posicio.x,
        y: d.posicio.y,
        color: g.color,
        grup,
        nom: d.nom,
        ordre: diputats.indexOf(d),
      })),
  );
}

/** El requadre de l'SVG que conté tots els escons, amb un marge del radi del punt. */
export function marc(punts: { x: number; y: number }[], radi: number) {
  const xs = punts.map((p) => p.x);
  const ys = punts.map((p) => p.y);
  const x = Math.min(...xs) - radi - 1;
  const y = Math.min(...ys) - radi - 1;
  const ample = Math.max(...xs) - Math.min(...xs) + 2 * radi + 2;
  const alt = Math.max(...ys) - Math.min(...ys) + 2 * radi + 2;
  return { viewBox: `${x} ${y} ${ample} ${alt}`, ample, alt };
}

/** «Departament d'Economia i Finances» → «Economia i Finances». Només treu el prefix comú a tots. */
export function nomDepartament(departament: string) {
  const sense = departament.replace(/^Departament (de la |de l'|de l’|d'|d’|de )/, '');
  if (sense === departament)
    throw new Error(`«${departament}» no comença com els altres noms de departament.`);
  return sense;
}

/** Els departaments del Govern, sense repetir-ne cap, en l'ordre de la font. */
export const departaments = (membres: { departament: string }[]) => [
  ...new Set(membres.map((m) => m.departament)),
];

type PuntDelPle = { titol: string; expedient: string; resultat: string | null };

/**
 * Les eines amb què el Parlament controla el Govern, pel començament del títol del punt de l'ordre del
 * dia, que és com el Parlament en diu el tipus. Cada iniciativa es compta una vegada pel número
 * d'expedient, perquè la que s'ajorna torna a sortir en una altra sessió. De les mocions, només les
 * que el Ple ha votat: amb el mateix títol, l'ordre del dia porta un altre expedient que diu quina
 * comissió en controlarà el compliment, i no és cap moció nova.
 */
export function einesDeControl(sessions: { punts: PuntDelPle[] }[]) {
  const punts = sessions.flatMap((s) => s.punts);
  const expedients = (compta: (p: PuntDelPle) => boolean) =>
    new Set(punts.filter(compta).map((p) => p.expedient)).size;
  const comenca =
    (...inicis: string[]) =>
    (p: PuntDelPle) =>
      inicis.some((i) => p.titol.startsWith(i));
  const mocio = comenca('Moció subsegüent a la interpel·lació');
  return {
    preguntes: expedients(comenca('Pregunta al Govern', 'Pregunta al president de la Generalitat')),
    interpellacions: expedients(comenca('Interpel·lació al Govern')),
    mocions: expedients((p) => mocio(p) && p.resultat !== null),
  };
}

/** Quants municipis trien cada nombre de regidors, de menys a més regidors. */
export function regidorsPerMunicipi(municipis: { candidatures: { regidors: number }[] }[]) {
  const compte = new Map<number, number>();
  for (const m of municipis) {
    const regidors = m.candidatures.reduce((n, c) => n + c.regidors, 0);
    compte.set(regidors, (compte.get(regidors) ?? 0) + 1);
  }
  return [...compte]
    .map(([regidors, municipis]) => ({ regidors, municipis }))
    .sort((a, b) => a.regidors - b.regidors);
}

// Les dades de veritat -----------------------------------------------------------------------

const membresGovern = [govern.president, ...govern.consellers];
const distribucio = regidorsPerMunicipi(eleccions.municipis);
const datesSessions = activitat.sessions.map((s) => s.data).sort();
if (datesSessions.length === 0) throw new Error('activitat.json no té cap sessió del Ple.');
const despesaGeneralitat = despesa(seccionsGeneralitat(pressupost.despeses.seccions));

export const parlamentAra = {
  escons: parlament.escons,
  majoria: majoriaAbsoluta(parlament.escons),
  grups: parlament.grups,
  seients: seients(parlament.diputats, parlament.grups),
  circumscripcions: circumscripcions(parlament.diputats),
  legislatura: parlament.legislatura.numero,
  font: { url: parlament.url, dia: parlament.data_consulta },
};

export const governAra = {
  president: govern.president,
  consellers: govern.consellers.length,
  departaments: departaments(membresGovern).map(nomDepartament),
  font: { url: govern.url, dia: govern.data_dades },
};

export const control = {
  ...einesDeControl(activitat.sessions),
  sessions: activitat.sessions.length,
  desDe: datesSessions[0]!,
  lleis: lleis.length,
  decretsLlei: decretsLlei.length,
  font: { url: activitat.url, dia: activitat.data_consulta },
  fontNormes: { url: activitat.normes.url, dia: activitat.normes.data_dades },
};

export const diners = {
  despesa: `${milions(despesaGeneralitat.total)} d’euros`,
  exercici: pressupost.despeses.exercici,
  font: { url: pressupost.url_despeses, dia: pressupost.data_despeses },
};

export const municipal = {
  municipis: ajuntaments.municipis.length,
  regidors: distribucio.reduce((n, d) => n + d.regidors * d.municipis, 0),
  any: eleccions.any,
  font: { url: eleccions.url, dia: eleccions.data_dades },
};

export const serveis = {
  ajuts: { convocatories: ajuts.convocatories.length, url: ajuts.url, dia: ajuts.data_consulta },
  feina: {
    processos: oposicions.processos.length,
    url: oposicions.url,
    dia: oposicions.data_consulta,
  },
};
