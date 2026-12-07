// El que mostra la portada. Cada xifra es calcula a partir dels fitxers de dades/ i porta la font i
// la data: una xifra sense totes dues no es publica.

import { acordsGovern } from './acords.ts';
import { activitat } from './activitat.ts';
import { alDia } from './contractes.ts';
import { fetsRecents, type Entrades } from './cronologia.ts';
import { perfils, presentacio } from './diputats.ts';
import { dia, govern, membres, nombre, parlament, slug } from './institucions.ts';
import { ajuntaments, municipis } from './municipis.ts';
import { despesa, finsA, percentatge, pressupost, seccionsGeneralitat } from './pressupost.ts';

export type Institucio = 'gov' | 'par' | 'dad';

/** El color de cada peça de la web: una institució, els diners o la ciutadania. */
export type Color = 'gov' | 'par' | 'mun' | 'dad' | 'ciu';

export type Font = { nom: string; url: string };

/**
 * - `dades`: la data en què la font va actualitzar les dades.
 * - `consulta`: la font no publica cap data, i és el dia en què el workflow la va llegir.
 */
export type FontDatada = Font & { tipus: 'dades' | 'consulta'; dia: string };

export type Fet = {
  data: string;
  institucio: Institucio;
  /** El nom del tipus, perquè el color no sigui l'únic indicador. */
  tipus: string;
  frase: string;
  qui: string;
  font: Font;
};

export const REPO = 'https://github.com/Gonvar/finestra-oberta';


/** Els departaments diferents: el president i un conseller poden portar el mateix. */
export const departaments = (persones: { departament: string }[]) =>
  new Set(persones.map((p) => p.departament)).size;

/** Totes les persones dels plens: l'alcalde o l'alcaldessa també és regidor o regidora. */
export const regidors = (llista: { ple: unknown[] }[]) =>
  llista.reduce((total, m) => total + m.ple.length, 0);

export function quanFont(font: FontDatada): string {
  return font.tipus === 'dades'
    ? `actualitzades el ${dia(font.dia)}`
    : `consultades el ${dia(font.dia)}`;
}

/** Una peça del mapa de qui decideix què. */
export type Peca = {
  id: 'par' | 'gov' | 'mun' | 'din';
  color: Color;
  titol: string;
  href: string;
  /** Qui la tria o l'aprova. El color és el de qui ho fa, i el text ho diu igualment. */
  relacio: { text: string; color: Color };
  xifra: { valor: string; unitat: string };
  context: string;
  /** Una part del total que es pinta com a barra. El percentatge va a part perquè compta amb la barra. */
  part?: { proporcio: number; percentatge: string; finsA: string };
  que: string;
  font: FontDatada;
};

const despesaGeneralitat = despesa(seccionsGeneralitat(pressupost.despeses.seccions));

export const pressupostGeneralitat = {
  total: despesaGeneralitat.total,
  partGastada: despesaGeneralitat.partGastada,
  exercici: pressupost.despeses.exercici,
  finsA: finsA(pressupost.despeses.exercici, pressupost.despeses.mes),
};

/**
 * «Què ha passat»: la regla és a cronologia.ts. Les iniciatives arriben de la pàgina, perquè
 * iniciatives.ts només es pot llegir dins del build (fa servir import.meta.glob).
 */
export const cronologia = (iniciatives: Entrades['iniciatives']): Fet[] =>
  fetsRecents({
    normes: activitat.normes.normes,
    sessionsPle: activitat.sessions,
    sessionsGovern: { sessions: acordsGovern.sessions, url: acordsGovern.url },
    iniciatives,
    pressupost: {
      data: pressupost.data_despeses,
      frase: `Fins ${alDia(dia(pressupostGeneralitat.finsA))}, la Generalitat havia gastat el ${percentatge(pressupostGeneralitat.partGastada)} del pressupost del ${pressupostGeneralitat.exercici}.`,
      url: pressupost.url_despeses,
      font: 'Execució del pressupost',
    },
  });

// L'ordre és el del camí que fa el vot: tu tries el Parlament, el Parlament tria qui presideix el
// Govern i el Govern gasta el pressupost. Els ajuntaments també els tries tu. La relació de cada
// peça és la que dibuixa la línia que hi arriba.
export const peces: Peca[] = [
  {
    id: 'par',
    color: 'par',
    titol: 'Parlament',
    href: '/parlament/',
    relacio: { text: 'El votes tu', color: 'ciu' },
    xifra: { valor: nombre(parlament.escons), unitat: 'escons' },
    context: `Cada escó és un diputat o una diputada. Es reparteixen en ${parlament.grups.length} grups.`,
    que: 'Fa les lleis, aprova el pressupost i tria el president o la presidenta de la Generalitat.',
    font: {
      nom: parlament.font,
      url: parlament.url,
      tipus: 'consulta',
      dia: parlament.data_consulta,
    },
  },
  {
    id: 'gov',
    color: 'gov',
    titol: 'Govern',
    href: '/govern/',
    relacio: { text: 'El Parlament tria qui el presideix', color: 'par' },
    xifra: { valor: nombre(departaments(membres)), unitat: 'departaments' },
    context: `${govern.president.carrec}: ${govern.president.nom}. Cada departament el porta un conseller o una consellera.`,
    que: 'Dirigeix l’Administració de la Generalitat i aplica les lleis.',
    font: { nom: govern.font, url: govern.url, tipus: 'dades', dia: govern.data_dades },
  },
  {
    id: 'din',
    color: 'dad',
    titol: 'Diners',
    href: '/pressupost/',
    relacio: { text: 'El gasta el Govern', color: 'gov' },
    // La xifra i la unitat van a part, com a les altres peces, perquè «milions» no faci la xifra
    // tan llarga que la unitat salti de línia al mòbil.
    xifra: {
      valor: nombre(Math.round(pressupostGeneralitat.total / 1e6)),
      unitat: 'milions d’euros',
    },
    context: `És el que pot gastar la Generalitat el ${pressupostGeneralitat.exercici}.`,
    part: {
      proporcio: pressupostGeneralitat.partGastada,
      percentatge: percentatge(pressupostGeneralitat.partGastada),
      finsA: dia(pressupostGeneralitat.finsA),
    },
    que: 'El Govern prepara el pressupost i el Parlament l’aprova.',
    font: {
      nom: pressupost.font_despeses,
      url: pressupost.url_despeses,
      tipus: 'dades',
      dia: pressupost.data_despeses,
    },
  },
  {
    id: 'mun',
    color: 'mun',
    titol: 'Municipis',
    href: '/municipis/',
    relacio: { text: 'L’ajuntament el votes tu', color: 'ciu' },
    xifra: { valor: nombre(municipis.length), unitat: 'municipis' },
    // Compta qui seu avui als plens, que no és el mateix que qui va sortir elegit el 2023 (la xifra de
    // «Com funciona» i de «Municipis»): per això el text diu «avui, als plens».
    context: `Cada un té el seu ajuntament. Avui, als plens, hi ha ${nombre(regidors(ajuntaments.municipis))} regidors i regidores.`,
    que: 'Els regidors i regidores formen el ple, l’assemblea de l’ajuntament. El ple tria l’alcalde o l’alcaldessa.',
    font: {
      nom: ajuntaments.font,
      url: ajuntaments.url,
      tipus: 'dades',
      dia: ajuntaments.data_dades,
    },
  },
];

/** Les preguntes que es fa la gent, amb la pàgina que les respon. */
export const preguntes: { text: string; href: string; color: Color }[] = [
  { text: 'Qui governa el meu municipi?', href: '/municipis/', color: 'mun' },
  { text: 'Qui són els diputats?', href: '/parlament/', color: 'par' },
  { text: 'Què ha aprovat el Govern?', href: '/govern/acords/', color: 'gov' },
  { text: 'Què ha aprovat el Parlament?', href: '/parlament/ple/', color: 'par' },
  { text: 'Quants vots ha tingut cada votació?', href: '/parlament/ple/', color: 'par' },
  { text: 'Quines lleis proposa cada grup?', href: '/parlament/lleis/', color: 'par' },
  { text: 'Com van anar les últimes eleccions?', href: '/eleccions/', color: 'par' },
  { text: 'On van els diners?', href: '/pressupost/', color: 'dad' },
  { text: 'A qui donen subvencions les administracions?', href: '/subvencions/', color: 'dad' },
  { text: 'Quines subvencions dona l’Estat?', href: '/subvencions-estat/', color: 'dad' },
  { text: 'Quins ajuts hi ha oberts?', href: '/ajuts/', color: 'ciu' },
  { text: 'Hi ha oposicions obertes?', href: '/feina-publica/', color: 'ciu' },
];

export type Enllac = { nom: string; href: string; detall?: string };

/** El que troba el cercador: les seccions, cada municipi i cada persona del Govern i del Parlament. */
export const cercables = {
  seccions: [
    { nom: 'Com funciona', href: '/com-funciona/' },
    { nom: 'Govern', href: '/govern/' },
    { nom: 'Alts càrrecs i sous', href: '/govern/carrecs/' },
    { nom: 'Què ha aprovat el Govern', href: '/govern/acords/' },
    { nom: 'Parlament', href: '/parlament/' },
    { nom: 'Què s’ha decidit al Ple', href: '/parlament/ple/' },
    { nom: 'Les lleis del Parlament', href: '/parlament/lleis/' },
    { nom: 'Municipis', href: '/municipis/' },
    { nom: 'Eleccions', href: '/eleccions/' },
    { nom: 'Pressupost de la Generalitat', href: '/pressupost/' },
    { nom: 'Contractes públics', href: '/contractes/' },
    { nom: 'Subvencions concedides', href: '/subvencions/' },
    { nom: 'Subvencions de l’Estat', href: '/subvencions-estat/' },
    { nom: 'Ajuts oberts', href: '/ajuts/' },
    { nom: 'Feina pública', href: '/feina-publica/' },
    { nom: 'Agenda', href: '/agenda/' },
    { nom: 'Com van els trens', href: '/transport/' },
  ] satisfies Enllac[],
  // L'ordre és el de les fonts: el cercador només hi afegeix el de la coincidència amb el que s'escriu.
  municipis: municipis.map((m) => ({ nom: m.nom, href: m.ruta, detall: m.comarca })),
  persones: [
    ...membres.map((m) => ({ nom: m.nom, href: `/govern/${slug(m.nom)}/`, detall: m.carrec })),
    ...perfils.map((p) => ({
      nom: p.composicio.nom,
      href: p.ruta,
      detall: presentacio(p.composicio),
    })),
  ] satisfies Enllac[],
};

const osona: Enllac = {
  nom: "Quantes dones vivien a Osona l'1 de gener de 2025?",
  href: `${REPO}/blob/main/docs/exemples.md#quantes-dones-vivien-a-osona-l1-de-gener-de-2025`,
};

const transit: Enllac = {
  nom: 'Quina comarca va tenir més morts en accidents de trànsit el 2023?',
  href: `${REPO}/blob/main/docs/exemples.md#quina-comarca-va-tenir-més-morts-en-accidents-de-trànsit-el-2023`,
};

/** Preguntes amb la resposta real, obtinguda dels servidors, a docs/exemples.md. */
export const respostes: Enllac[] = [osona, transit];
