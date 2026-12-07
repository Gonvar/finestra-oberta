// Cada pàgina del web, amb el que en veu qui rep l'enllaç: el títol, la descripció i la imatge.
// La plantilla Pagina.astro i les imatges de /previsualitzacions surten d'aquesta llista, i una
// pàgina que no hi és no es pot construir.
import type { Previsualitzacio } from '../previsualitzacio/pinta.ts';
import { acordsGovern, totalAcords } from './acords.ts';
import { activitat, decretsLlei, lleis } from './activitat.ts';
import { alts, directius } from './carrecs.ts';
import { perfils, presentacio } from './diputats.ts';
import { govern, membres, nombre, parlament, slug } from './institucions.ts';
import { contractes, resum } from './contractes.ts';
import { municipis } from './municipis.ts';
import { despesa, milions, pressupost, seccionsGeneralitat } from './pressupost.ts';

export type Pagina = {
  /** Comença i acaba amb barra, com les rutes que genera Astro: «/», «/parlament/». */
  ruta: string;
  /** Va al <title> i a l'Open Graph. */
  titol: string;
  descripcio: string;
  previsualitzacio: Previsualitzacio;
};

const ENTRADETA =
  'El Parlament, el Govern, els ajuntaments i els diners públics, explicats amb dades oficials. Cada xifra porta la font i la data.';

export const pagines: Pagina[] = [
  {
    ruta: '/',
    titol: 'Finestra Oberta',
    descripcio: ENTRADETA,
    previsualitzacio: {
      titol: 'Com es governa Catalunya,',
      destacat: 'i qui decideix què.',
      frase: ENTRADETA,
    },
  },
  {
    ruta: '/parlament/',
    titol: 'Parlament · Finestra Oberta',
    descripcio:
      'Qui seu al Parlament de Catalunya, què fa i com es tria el president o la presidenta de la Generalitat.',
    previsualitzacio: {
      titol: 'Qui seu al Parlament',
      frase: `${parlament.escons} escons en ${parlament.grups.length} grups.`,
      institucio: 'par',
    },
  },
  {
    ruta: '/parlament/ple/',
    titol: 'Què s’ha decidit al Ple · Finestra Oberta',
    descripcio:
      'Què s’ha aprovat i què s’ha rebutjat a cada sessió del Ple del Parlament, i amb quants vots.',
    previsualitzacio: {
      titol: 'Què s’ha decidit al Ple',
      frase: `${nombre(activitat.sessions.length)} ${activitat.sessions.length === 1 ? 'sessió' : 'sessions'} del Ple en aquesta legislatura: què s’hi ha aprovat i amb quants vots.`,
      institucio: 'par',
    },
  },
  {
    ruta: '/parlament/lleis/',
    titol: 'Les lleis del Parlament · Finestra Oberta',
    descripcio:
      'Les lleis i els decrets llei publicats en aquesta legislatura, les lleis proposades, qui les proposa i com es fa una llei.',
    previsualitzacio: {
      titol: 'Les lleis del Parlament',
      frase: `${lleis.length} ${lleis.length === 1 ? 'llei del Parlament' : 'lleis del Parlament'} i ${decretsLlei.length} ${decretsLlei.length === 1 ? 'decret llei' : 'decrets llei'} del Govern en aquesta legislatura.`,
      institucio: 'par',
    },
  },
  {
    ruta: '/govern/',
    titol: 'Govern · Finestra Oberta',
    descripcio:
      'Qui forma el Govern de la Generalitat, què porta cadascú, quant pressupost té cada departament i què cobren.',
    previsualitzacio: {
      titol: 'Qui forma el Govern i què porta cadascú',
      frase: `El president i ${govern.consellers.length} consellers i conselleres, un per departament.`,
      institucio: 'gov',
    },
  },
  {
    ruta: '/govern/acords/',
    titol: 'Què ha aprovat el Govern · Finestra Oberta',
    descripcio:
      'Tots els acords del Govern de la Generalitat d’aquesta legislatura, sessió a sessió, amb el títol oficial i l’enllaç al text.',
    previsualitzacio: {
      titol: 'Què ha aprovat el Govern',
      frase: `${nombre(totalAcords(acordsGovern.sessions))} acords en ${nombre(acordsGovern.sessions.length)} sessions d’aquesta legislatura.`,
      institucio: 'gov',
    },
  },
  {
    ruta: '/govern/carrecs/',
    titol: 'Qui dirigeix la Generalitat i quant cobra · Finestra Oberta',
    descripcio:
      'Els alts càrrecs dels departaments, qui dirigeix les empreses i els organismes de la Generalitat i el seu sou, i els llocs de personal de confiança.',
    previsualitzacio: {
      titol: 'Qui dirigeix la Generalitat i quant cobra',
      frase: `${nombre(alts.persones.length)} alts càrrecs i ${nombre(directius.persones.length)} directius del sector públic, amb el sou.`,
      institucio: 'gov',
    },
  },
  {
    ruta: '/com-funciona/',
    titol: 'Com funciona · Finestra Oberta',
    descripcio: 'Qui tria qui, qui decideix què i com arribes als serveis públics a Catalunya.',
    previsualitzacio: {
      titol: 'Com funciona',
      frase: 'Qui tria qui, qui controla qui i com arribes als serveis públics.',
      institucio: 'ciu',
    },
  },
  {
    ruta: '/ajuts/',
    titol: 'Ajuts oberts · Finestra Oberta',
    descripcio:
      'Els ajuts i les subvencions de totes les administracions catalanes que encara accepten sol·licituds, amb el termini i l’enllaç a les bases.',
    previsualitzacio: {
      titol: 'Quins ajuts pots demanar ara',
      frase: 'Les convocatòries obertes, primer les que tanquen abans.',
      institucio: 'ciu',
    },
  },
  {
    ruta: '/feina-publica/',
    titol: 'Feina pública · Finestra Oberta',
    descripcio:
      'Les oposicions, els concursos i les borses de treball de les administracions, a Catalunya, amb el termini obert.',
    previsualitzacio: {
      titol: 'Oposicions i borses obertes',
      frase: 'Els processos per treballar a l’administració, primer els que tanquen abans.',
      institucio: 'ciu',
    },
  },
  {
    ruta: '/agenda/',
    titol: 'Agenda · Finestra Oberta',
    descripcio: 'Els actes públics del Govern i del Parlament de Catalunya, dia a dia.',
    previsualitzacio: {
      titol: 'Què fan el Govern i el Parlament',
      frase: 'Els actes públics de totes dues institucions, dia a dia.',
    },
  },
  {
    ruta: '/dades/',
    titol: 'Dades · Finestra Oberta',
    descripcio: 'Els diners de la Generalitat, els contractes públics, els trens i els municipis.',
    previsualitzacio: {
      titol: 'Les xifres públiques, d’un cop d’ull',
      frase: 'Les dades oficials, amb la font de cadascuna.',
      institucio: 'dad',
    },
  },
  {
    ruta: '/pressupost/',
    titol: 'On van els diners de la Generalitat · Finestra Oberta',
    descripcio: `Quant pot gastar la Generalitat el ${pressupost.despeses.exercici}, a què ho dedica i d’on surten els diners.`,
    previsualitzacio: {
      titol: 'On van els diners de la Generalitat',
      frase: `${milions(despesa(seccionsGeneralitat(pressupost.despeses.seccions)).total)} d’euros el ${pressupost.despeses.exercici}.`,
      institucio: 'dad',
    },
  },
  {
    ruta: '/contractes/',
    titol: 'Com contracten les administracions · Finestra Oberta',
    descripcio: `Quants contractes han donat a empreses les administracions de Catalunya el ${contractes.any}, per quants diners i com han triat l’empresa.`,
    previsualitzacio: {
      titol: 'Com contracten les administracions',
      frase: `${nombre(resum(contractes.files).total.contractes)} contractes el ${contractes.any}.`,
      institucio: 'dad',
    },
  },
  {
    ruta: '/subvencions/',
    titol: 'A qui donen subvencions les administracions · Finestra Oberta',
    descripcio:
      'Quantes subvencions i ajuts han concedit aquest any les administracions de Catalunya, per quants diners i qui els ha rebut.',
    previsualitzacio: {
      titol: 'A qui donen subvencions les administracions',
      frase: 'Les subvencions i els ajuts concedits aquest any, i qui els ha rebut.',
      institucio: 'dad',
    },
  },
  {
    ruta: '/subvencions-estat/',
    titol: 'Subvencions de l’Estat a Catalunya · Finestra Oberta',
    descripcio:
      'Quants ajuts han donat els ministeris a Catalunya aquest any, per quants diners i a qui.',
    previsualitzacio: {
      titol: 'Quines subvencions dona l’Estat a Catalunya',
      frase: 'Els ministeris, les convocatòries i les entitats que n’han rebut més.',
      institucio: 'dad',
    },
  },
  {
    ruta: '/transport/',
    titol: 'Com van els trens · Finestra Oberta',
    descripcio:
      'Quants trens de Rodalies i d’FGC van amb retard, línia a línia, i els avisos del metro de TMB.',
    previsualitzacio: {
      titol: 'Com van els trens',
      frase: 'Rodalies, FGC i TMB, línia a línia, amb una foto cada mitja hora.',
      institucio: 'ciu',
    },
  },
  {
    ruta: '/metodologia/',
    titol: 'D’on surten les dades · Finestra Oberta',
    descripcio:
      'D’on surt cada dada, cada quant s’actualitza, com es pot comprovar i què no publiquem.',
    previsualitzacio: {
      titol: 'D’on surten les dades',
      frase: 'Totes les dades les publiquen organismes públics. No n’inventem ni en corregim cap.',
    },
  },
  {
    ruta: '/eleccions/',
    titol: 'Eleccions · Finestra Oberta',
    descripcio:
      'Els resultats a Catalunya de les últimes eleccions al Parlament, al Congrés, al Senat i al Parlament Europeu, i què paga la Generalitat als partits.',
    previsualitzacio: {
      titol: 'Resultats de les últimes eleccions',
      frase: 'Parlament, Congrés, Senat i Parlament Europeu, amb dades oficials.',
    },
  },
  {
    ruta: '/bustia/',
    titol: 'Bústia de suggeriments · Finestra Oberta',
    descripcio: 'Digues-nos què hi trobes a faltar o què no s’entén, sense cap compte.',
    previsualitzacio: {
      titol: 'Bústia de suggeriments',
      frase: 'Una dada, una pàgina o una cosa que no s’entén.',
    },
  },
  {
    ruta: '/correccions/',
    titol: 'Avisa d’un error · Finestra Oberta',
    descripcio: 'Com avisar d’una dada equivocada i què en fem.',
    previsualitzacio: {
      titol: 'Avisa d’un error',
      frase: 'Si una dada és equivocada, és antiga o no s’entén, digues-nos-ho.',
    },
  },
  {
    ruta: '/privadesa/',
    titol: 'Privadesa · Finestra Oberta',
    descripcio: 'No et demanem cap dada ni et seguim. Qui veu la teva visita i per què.',
    previsualitzacio: {
      titol: 'Privadesa',
      frase: 'Sense galetes i sense comptes.',
    },
  },
  {
    ruta: '/avis-legal/',
    titol: 'Avís legal · Finestra Oberta',
    descripcio:
      'Qui és responsable del web, d’on surten les dades i amb quina llicència es publica el codi.',
    previsualitzacio: {
      titol: 'Avís legal',
      frase: 'Un projecte independent, amb dades públiques i codi obert.',
    },
  },
  {
    ruta: '/municipis/',
    titol: 'Municipis · Finestra Oberta',
    descripcio: 'Qui hi viu, qui governa l’ajuntament i com s’hi va votar, municipi a municipi.',
    previsualitzacio: {
      titol: 'Qui governa el teu municipi',
      frase: `Els ${nombre(municipis.length)} municipis de Catalunya, amb dades oficials.`,
      institucio: 'mun',
    },
  },
  ...municipis.map((m) => ({
    ruta: m.ruta,
    titol: `${m.nom} · Finestra Oberta`,
    descripcio: `${m.nom}: qui té l’alcaldia, com es reparteix el ple, com s’hi va votar i qui hi viu.`,
    previsualitzacio: {
      titol: m.nom,
      frase: `${m.comarca}, província de ${m.provincia}.`,
      institucio: 'mun' as const,
    },
  })),
  ...perfils.map(({ composicio: d, ruta }) => ({
    ruta,
    titol: `${d.nom} · Finestra Oberta`,
    descripcio: `${presentacio(d)}. On treballa, què ha cobrat, què declara i la seva agenda.`,
    previsualitzacio: {
      titol: d.nom,
      frase: `${presentacio(d)}.`,
      institucio: 'par' as const,
    },
  })),
  ...membres.map((m) => ({
    ruta: `/govern/${slug(m.nom)}/`,
    titol: `${m.nom} · Finestra Oberta`,
    descripcio: `${m.carrec}: sou, pressupost del departament, activitats, agenda i viatges.`,
    previsualitzacio: { titol: m.nom, frase: m.carrec, institucio: 'gov' as const },
  })),
];

/**
 * Astro dona la ruta codificada (accents en %C3%B3) i, a `astro dev`, tant amb barra final com sense.
 * Totes dues formes són la mateixa pàgina.
 */
export function pagina(rutaDemanada: string): Pagina {
  const ruta = decodeURI(rutaDemanada).replace(/\/?$/, '/');
  const trobada = pagines.find((p) => p.ruta === ruta);
  if (!trobada) throw new Error(`La ruta ${ruta} no és a src/dades/pagines.ts`);
  return trobada;
}

// El nom de la imatge segueix la ruta perquè es pugui trobar a dist/ sense consultar la llista.
export function nomImatge(ruta: string): string {
  return ruta === '/' ? 'portada' : ruta.slice(1, -1);
}
