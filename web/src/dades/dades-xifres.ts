// Una xifra de cada pàgina amb dades, per a la pàgina /dades/. Totes surten dels fitxers de dades/
// i porten la font i la data, com a la portada: una xifra sense totes dues no es publica.
// Els trens no hi són: l'històric es llegeix al navegador, i la pàgina /dades/ ho fa igual. La de les
// subvencions l'afegeix GraellaDades.astro des de subvencions.ts, perquè concessions.json pot no ser-hi.
import agenda from '../../../dades/agenda.json' with { type: 'json' };
import ajuts from '../../../dades/ajuts.json' with { type: 'json' };
import oposicions from '../../../dades/oposicions.json' with { type: 'json' };
import { acordsGovern, totalAcords } from './acords.ts';
import { activitat, lleis } from './activitat.ts';
import { dilluns, interval, ordena, recompteSetmana, setmanaDe } from './agenda.ts';
import { alts } from './carrecs.ts';
import { alDia, contractes, resum } from './contractes.ts';
import { dia, govern, nombre, parlament } from './institucions.ts';
import { ajuntaments, municipis } from './municipis.ts';
import { pressupostGeneralitat, type Color, type FontDatada } from './portada.ts';
import { milions, percentatge, pressupost } from './pressupost.ts';

export type Xifra = {
  valor: string;
  /** El que vol dir el valor, en una frase que el continua: «12 | convocatòries…». */
  que: string;
  /** L'agenda és del Govern i del Parlament alhora: la xifra va en tinta, sense el color de cap. */
  color: Color | 'tinta';
  fonts: FontDatada[];
  /** Una part del valor, per dibuixar-la com a barra. El text diu el mateix que la barra. */
  part?: { proporcio: number; text: string };
};

/** L'ordre del menú: les institucions, els municipis, els diners, els serveis i l'agenda. */
export const ordre = [
  '/govern/',
  '/govern/carrecs/',
  '/govern/acords/',
  '/parlament/',
  '/parlament/lleis/',
  '/municipis/',
  '/pressupost/',
  '/contractes/',
  '/subvencions/',
  '/ajuts/',
  '/feina-publica/',
  '/transport/',
  '/agenda/',
];

const totalContractes = resum(contractes.files).total.contractes;

/**
 * Els actes de la setmana sencera anterior a la consulta: la d'ara encara no s'ha acabat, i del
 * Govern només se'n saben els actes fets. Els desconvocats no es compten, com a la pàgina.
 */
function setmanaAnterior() {
  const avui = agenda.parlament.data_consulta;
  const dia = 24 * 60 * 60 * 1000;
  const diumenge = new Date(Date.parse(`${dilluns(avui)}T00:00:00Z`) - dia)
    .toISOString()
    .slice(0, 10);
  const dies = setmanaDe(diumenge);
  for (const des of [agenda.govern.des_de, agenda.parlament.des_de])
    if (dies[0]! < des)
      throw new Error(`agenda.json comença el ${des}: no té la setmana sencera del ${dies[0]}.`);
  const { propers, fets } = ordena(agenda, avui);
  const actes = recompteSetmana([...propers, ...fets], diumenge).reduce(
    (n, d) => n + d.gov + d.par,
    0,
  );
  return { actes, dies: interval(dies[0]!, dies[6]!) };
}

const setmana = setmanaAnterior();

export const xifres: Record<string, Xifra> = {
  '/govern/': {
    valor: nombre(govern.consellers.length),
    que: 'consellers i conselleres, un per departament',
    color: 'gov',
    fonts: [{ nom: govern.font, url: govern.url, tipus: 'dades', dia: govern.data_dades }],
  },
  '/govern/acords/': {
    valor: nombre(totalAcords(acordsGovern.sessions)),
    que: `acords del Govern en ${nombre(acordsGovern.sessions.length)} sessions d’aquesta legislatura`,
    color: 'gov',
    fonts: [
      { nom: acordsGovern.font, url: acordsGovern.url, tipus: 'dades', dia: acordsGovern.data_dades },
    ],
  },
  '/parlament/': {
    valor: nombre(parlament.escons),
    que: `escons, repartits en ${parlament.grups.length} grups parlamentaris`,
    color: 'par',
    fonts: [
      { nom: parlament.font, url: parlament.url, tipus: 'consulta', dia: parlament.data_consulta },
    ],
  },
  '/parlament/lleis/': {
    valor: nombre(lleis.length),
    que: `${lleis.length === 1 ? 'llei del Parlament publicada' : 'lleis del Parlament publicades'} en aquesta legislatura`,
    color: 'par',
    fonts: [
      {
        nom: activitat.normes.font,
        url: activitat.normes.url,
        tipus: 'dades',
        dia: activitat.normes.data_dades,
      },
    ],
  },
  '/municipis/': {
    valor: nombre(municipis.length),
    que: 'municipis, cadascun amb el seu ajuntament',
    color: 'mun',
    fonts: [
      { nom: ajuntaments.font, url: ajuntaments.url, tipus: 'dades', dia: ajuntaments.data_dades },
    ],
  },
  '/pressupost/': {
    valor: milions(pressupostGeneralitat.total),
    que: `d’euros pot gastar la Generalitat el ${pressupostGeneralitat.exercici}`,
    color: 'dad',
    fonts: [
      {
        nom: pressupost.font_despeses,
        url: pressupost.url_despeses,
        tipus: 'dades',
        dia: pressupost.data_despeses,
      },
    ],
    part: {
      proporcio: pressupostGeneralitat.partGastada,
      text: `${percentatge(pressupostGeneralitat.partGastada)} gastat fins ${alDia(dia(pressupostGeneralitat.finsA))}`,
    },
  },
  '/contractes/': {
    valor: nombre(totalContractes),
    que: `${totalContractes === 1 ? 'contracte adjudicat' : 'contractes adjudicats'} el ${contractes.any}`,
    color: 'dad',
    fonts: [
      { nom: contractes.font, url: contractes.url, tipus: 'dades', dia: contractes.data_dades },
    ],
  },
  '/govern/carrecs/': {
    valor: nombre(alts.persones.length),
    que: 'alts càrrecs als departaments, amb el sou anual previst',
    color: 'gov',
    fonts: [{ nom: alts.font, url: alts.url, tipus: 'dades', dia: alts.data_dades }],
  },
  '/ajuts/': {
    valor: nombre(ajuts.convocatories.length),
    que: `${ajuts.convocatories.length === 1 ? 'convocatòria d’ajuts' : 'convocatòries d’ajuts'} amb el termini obert`,
    color: 'ciu',
    fonts: [{ nom: ajuts.font, url: ajuts.url, tipus: 'consulta', dia: ajuts.data_consulta }],
  },
  '/feina-publica/': {
    valor: nombre(oposicions.processos.length),
    que: `${oposicions.processos.length === 1 ? 'procés de selecció' : 'processos de selecció'} amb el termini obert`,
    color: 'ciu',
    fonts: [
      {
        nom: oposicions.font,
        url: oposicions.url,
        tipus: 'consulta',
        dia: oposicions.data_consulta,
      },
    ],
  },
  '/agenda/': {
    valor: nombre(setmana.actes),
    que: `${setmana.actes === 1 ? 'acte públic' : 'actes públics'} del Govern i del Parlament ${setmana.dies.charAt(0).toLowerCase()}${setmana.dies.slice(1)}`,
    color: 'tinta',
    fonts: [
      {
        nom: agenda.govern.font,
        url: agenda.govern.url,
        tipus: 'dades',
        dia: agenda.govern.data_dades,
      },
      {
        nom: agenda.parlament.font,
        url: agenda.parlament.url,
        tipus: 'consulta',
        dia: agenda.parlament.data_consulta,
      },
    ],
  },
};
