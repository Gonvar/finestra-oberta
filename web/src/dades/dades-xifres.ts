// Una xifra de cada pàgina de dades, per a la pàgina /dades/. Totes surten dels fitxers de dades/
// i porten la font i la data, com a la portada: una xifra sense totes dues no es publica.
// Els trens no hi són: l'històric es llegeix al navegador, i la pàgina /dades/ ho fa igual.
import ajuts from '../../../dades/ajuts.json' with { type: 'json' };
import oposicions from '../../../dades/oposicions.json' with { type: 'json' };
import { contractes, resum } from './contractes.ts';
import { nombre } from './institucions.ts';
import { ajuntaments, municipis } from './municipis.ts';
import { pressupostGeneralitat, type Color, type FontDatada } from './portada.ts';
import { milions, pressupost } from './pressupost.ts';

export type Xifra = {
  valor: string;
  /** El que vol dir el valor, en una frase que el continua: «12 | convocatòries…». */
  que: string;
  color: Color;
  font: FontDatada;
};

const totalContractes = resum(contractes.files).total.contractes;

export const xifres: Record<string, Xifra> = {
  '/pressupost/': {
    valor: milions(pressupostGeneralitat.total),
    que: `d’euros pot gastar la Generalitat el ${pressupostGeneralitat.exercici}`,
    color: 'dad',
    font: {
      nom: pressupost.font_despeses,
      url: pressupost.url_despeses,
      tipus: 'dades',
      dia: pressupost.data_despeses,
    },
  },
  '/contractes/': {
    valor: nombre(totalContractes),
    que: `${totalContractes === 1 ? 'contracte adjudicat' : 'contractes adjudicats'} el ${contractes.any}`,
    color: 'dad',
    font: { nom: contractes.font, url: contractes.url, tipus: 'dades', dia: contractes.data_dades },
  },
  '/municipis/': {
    valor: nombre(municipis.length),
    que: 'municipis, cadascun amb el seu ajuntament',
    color: 'mun',
    font: { nom: ajuntaments.font, url: ajuntaments.url, tipus: 'dades', dia: ajuntaments.data_dades },
  },
  '/ajuts/': {
    valor: nombre(ajuts.convocatories.length),
    que: `${ajuts.convocatories.length === 1 ? 'convocatòria d’ajuts' : 'convocatòries d’ajuts'} amb el termini obert`,
    color: 'dad',
    font: { nom: ajuts.font, url: ajuts.url, tipus: 'consulta', dia: ajuts.data_consulta },
  },
  '/feina-publica/': {
    valor: nombre(oposicions.processos.length),
    que: `${oposicions.processos.length === 1 ? 'procés de selecció' : 'processos de selecció'} amb el termini obert`,
    color: 'dad',
    font: {
      nom: oposicions.font,
      url: oposicions.url,
      tipus: 'consulta',
      dia: oposicions.data_consulta,
    },
  },
};
