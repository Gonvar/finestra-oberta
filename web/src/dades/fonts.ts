// Les fonts de cada pàgina, per a «D'on surten les dades». El nom, l'enllaç i la data surten dels JSON
// que publica el workflow, i així la pàgina no pot dir una font o una data diferent de la que fa servir.
import adjudicataris from '../../../dades/adjudicataris.json' with { type: 'json' };
import agenda from '../../../dades/agenda.json' with { type: 'json' };
import { acordsGovern } from './acords.ts';
import { activitat } from './activitat.ts';
import { contractes } from './contractes.ts';
import { diputats } from './diputats.ts';
import { govern, parlament, transparencia } from './institucions.ts';
import { ajuntaments, eleccions, indicadors, mapa } from './municipis.ts';
import { pressupost } from './pressupost.ts';

/**
 * - `dades`: la data en què la font va actualitzar les dades, segons la font.
 * - `consulta`: la font no publica cap data, i és el dia en què el workflow la va llegir.
 * - `copia`: el dia en què algú la va copiar a mà (només les fitxes de govern.cat).
 */
export type Data = { tipus: 'dades' | 'consulta' | 'copia'; dia: string };

export type Font = { que: string; nom: string; url: string; data: Data };

export type Seccio = { titol: string; ruta: string; fonts: Font[] };

export const seccions: Seccio[] = [
  {
    titol: 'Govern',
    ruta: '/govern/',
    fonts: [
      {
        que: 'Qui forma el Govern, quin departament porta cadascú i què cobra',
        nom: govern.font,
        url: govern.url,
        data: { tipus: 'dades', dia: govern.data_dades },
      },
      {
        que: 'El nom de cada persona amb majúscules i accents',
        nom: govern.font_noms,
        url: govern.url_noms,
        data: { tipus: 'dades', dia: govern.data_noms },
      },
      {
        que: 'La foto i el currículum',
        // font_perfils explica com es copia, amb la ruta del repositori; aquí només cal d'on surt.
        nom: 'govern.cat: el Consell Executiu',
        url: govern.url_perfils,
        data: { tipus: 'copia', dia: govern.data_perfils },
      },
      {
        que: 'Les declaracions d’activitats',
        nom: transparencia.declaracions.font,
        url: transparencia.declaracions.url,
        data: { tipus: 'dades', dia: transparencia.declaracions.data_dades },
      },
      {
        que: 'Les reunions amb grups d’interès',
        nom: transparencia.agenda.font,
        url: transparencia.agenda.url,
        data: { tipus: 'dades', dia: transparencia.agenda.data_dades },
      },
      {
        que: 'Els viatges a l’estranger',
        nom: transparencia.viatges.font,
        url: transparencia.viatges.url,
        data: { tipus: 'dades', dia: transparencia.viatges.data_dades },
      },
    ],
  },
  {
    titol: 'Què ha aprovat el Govern',
    ruta: '/govern/acords/',
    fonts: [
      {
        que: 'Els acords de cada sessió del Govern, amb el títol, el departament i els documents',
        nom: acordsGovern.font,
        url: acordsGovern.url,
        data: { tipus: 'dades', dia: acordsGovern.data_dades },
      },
    ],
  },
  {
    titol: 'Parlament',
    ruta: '/parlament/',
    fonts: [
      {
        que: 'Els grups, els escons, les persones diputades i les seves fotos',
        nom: parlament.font,
        url: parlament.url,
        data: { tipus: 'consulta', dia: parlament.data_consulta },
      },
      {
        que: 'El que diu la fitxa de cada persona diputada: on treballa, què ha cobrat, què declara, la biografia i l’agenda',
        nom: diputats.font,
        url: parlament.url,
        data: { tipus: 'consulta', dia: diputats.data_consulta },
      },
    ],
  },
  {
    titol: 'Què s’ha decidit al Ple',
    ruta: '/parlament/ple/',
    fonts: [
      {
        que: 'Les sessions del Ple i què s’hi va acordar',
        nom: activitat.font,
        url: activitat.url,
        data: { tipus: 'consulta', dia: activitat.data_consulta },
      },
    ],
  },
  {
    titol: 'Les lleis del Parlament',
    ruta: '/parlament/lleis/',
    fonts: [
      {
        que: 'Les lleis i els decrets llei publicats',
        nom: activitat.normes.font,
        url: activitat.normes.url,
        data: { tipus: 'dades', dia: activitat.normes.data_dades },
      },
    ],
  },
  {
    titol: 'Agenda',
    ruta: '/agenda/',
    fonts: [
      {
        que: 'Els actes del Govern',
        nom: agenda.govern.font,
        url: agenda.govern.url,
        data: { tipus: 'dades', dia: agenda.govern.data_dades },
      },
      {
        que: 'Els actes del Parlament',
        nom: agenda.parlament.font,
        url: agenda.parlament.url,
        data: { tipus: 'consulta', dia: agenda.parlament.data_consulta },
      },
    ],
  },
  {
    titol: 'On van els diners de la Generalitat',
    ruta: '/pressupost/',
    fonts: [
      {
        que: 'Quant pot gastar la Generalitat i a què ho dedica',
        nom: pressupost.font_despeses,
        url: pressupost.url_despeses,
        data: { tipus: 'dades', dia: pressupost.data_despeses },
      },
      {
        que: 'D’on surten els diners',
        nom: pressupost.font_ingressos,
        url: pressupost.url_ingressos,
        data: { tipus: 'dades', dia: pressupost.data_ingressos },
      },
    ],
  },
  {
    titol: 'Com contracten les administracions',
    ruta: '/contractes/',
    fonts: [
      {
        que: 'Quants contractes han donat a empreses les administracions, per quants diners i com han triat l’empresa',
        nom: contractes.font,
        url: contractes.url,
        data: { tipus: 'dades', dia: contractes.data_dades },
      },
      {
        que: 'A qui ha adjudicat contractes cada organisme',
        nom: adjudicataris.font,
        url: adjudicataris.url,
        data: { tipus: 'dades', dia: adjudicataris.data_dades },
      },
    ],
  },
  {
    titol: 'Municipis',
    ruta: '/municipis/',
    fonts: [
      {
        que: 'Les xifres de cada municipi, com la població, i el nom a la llista dels municipis',
        nom: indicadors.font,
        url: indicadors.url,
        // Cada indicador té la seva data; la de la secció és la de l'últim que s'ha actualitzat.
        data: {
          tipus: 'dades',
          dia: indicadors.indicadors.map((i) => i.actualitzat).reduce((a, b) => (a > b ? a : b)),
        },
      },
      {
        que: 'Qui forma el ple de cada ajuntament',
        nom: ajuntaments.font,
        url: ajuntaments.url,
        data: { tipus: 'dades', dia: ajuntaments.data_dades },
      },
      {
        que: 'La comarca, la província i el web de l’ajuntament',
        nom: ajuntaments.font_municipis,
        url: ajuntaments.url_municipis,
        data: { tipus: 'dades', dia: ajuntaments.data_municipis },
      },
      {
        que: `Els vots de les eleccions municipals del ${eleccions.any}`,
        nom: eleccions.font,
        url: eleccions.url,
        data: { tipus: 'dades', dia: eleccions.data_dades },
      },
      {
        que: 'El nom de cada fitxa i els límits del mapa',
        nom: mapa.font,
        // L'enllaç és el servei d'on es llegeixen les dades. Les condicions d'ús de l'ICGC són en http.
        url: mapa.url,
        data: { tipus: 'consulta', dia: mapa.data_consulta },
      },
    ],
  },
];
