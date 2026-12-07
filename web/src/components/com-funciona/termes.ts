// El glossari de tot el web: cada terme oficial, explicat una sola vegada amb paraules de cada dia. El fan
// servir els «Què vol dir…?» de «Com funciona», el glossari del final d'aquesta pàgina i les altres
// seccions, perquè una paraula no vulgui dir una cosa a una pàgina i una altra a la del costat.
// Les xifres que hi surten es calculen de les dades, com a la resta de la pàgina.
import { parlamentAra } from '../../dades/com-funciona.ts';
import { nombre } from '../../dades/institucions.ts';

/** L'Estatut d'autonomia, en l'edició del Parlament, que és d'on surten la majoria de definicions. */
export const ESTATUT = 'https://www.parlament.cat/document/cataleg/48089.pdf';
/** La llei electoral, al Portal Jurídic de Catalunya: diu com es tria l'alcalde (article 196). */
export const LOREG = 'https://portaljuridic.gencat.cat/eli/es/lo/1985/06/19/5';
/** Les preguntes freqüents sobre eleccions de la Generalitat. */
export const ELECCIONS = 'https://eleccions.gencat.cat/ca/informacio-electoral/preguntes-frequents';

const llista = (noms: string[]) =>
  noms.length === 1 ? noms[0]! : `${noms.slice(0, -1).join(', ')} i ${noms.at(-1)!}`;

export type Terme = { id: string; nom: string; definicio: string };

// Per ordre alfabètic, que és com es busca en un glossari.
export const termes: Terme[] = [
  {
    id: 'acord-govern',
    nom: 'Acord del Govern',
    definicio:
      'Una decisió que pren el Govern a la seva reunió de cada setmana: per exemple, nomenar una persona, donar una subvenció o aprovar un pla.',
  },
  {
    id: 'adjudicar',
    nom: 'Adjudicar',
    definicio: 'Donar un contracte públic a una empresa: dir quina el farà i per quin preu.',
  },
  {
    id: 'adjudicatari',
    nom: 'Adjudicatari',
    definicio: 'L’empresa o la persona a qui s’ha adjudicat un contracte públic.',
  },
  {
    id: 'alcalde',
    nom: 'Alcalde o alcaldessa',
    definicio:
      'Qui presideix l’ajuntament i en dirigeix el govern. El trien els regidors i les regidores al ple.',
  },
  {
    id: 'alt-carrec',
    nom: 'Alt càrrec',
    definicio:
      'Qui dirigeix un departament de la Generalitat o una part d’un departament: els consellers i les conselleres, els secretaris generals, els directors generals i els càrrecs que s’hi assimilen. Els nomena el Govern.',
  },
  {
    id: 'bases-reguladores',
    nom: 'Bases reguladores',
    definicio:
      'Les normes d’un ajut: qui el pot demanar, quins requisits cal complir, com es valoren les sol·licituds i què cal fer si te’l donen. Es publiquen al butlletí oficial o al web de l’organisme.',
  },
  {
    id: 'borsa-de-treball',
    nom: 'Borsa de treball',
    definicio:
      'Una llista de persones ordenada pel resultat d’un procés de selecció. L’administració hi crida quan ha de cobrir una feina per un temps, per exemple una baixa.',
  },
  {
    id: 'cap-de-llista',
    nom: 'Cap de llista',
    definicio: 'La primera persona d’una llista electoral.',
  },
  {
    id: 'capitol',
    nom: 'Capítol d’ingressos',
    definicio:
      'Cada grup en què es classifiquen els ingressos del pressupost segons d’on vénen: impostos, diners d’altres administracions, préstecs i altres.',
  },
  {
    id: 'circumscripcio',
    nom: 'Circumscripció',
    definicio: `La zona on es reparteixen els escons. Per al Parlament n’hi ha ${parlamentAra.circumscripcions.length}: ${llista(parlamentAra.circumscripcions.map((c) => c.nom))}.`,
  },
  {
    id: 'comissio',
    nom: 'Comissió',
    definicio:
      'Un grup de diputats i diputades de tots els grups parlamentaris que s’ocupa d’una matèria. S’hi preparen les lleis abans que les voti el Ple.',
  },
  {
    id: 'competencia',
    nom: 'Competència',
    definicio:
      'Una matèria de què s’encarrega una administració, com l’educació o l’urbanisme. Moltes es comparteixen entre administracions.',
  },
  {
    id: 'concurrencia',
    nom: 'Concurrència competitiva',
    definicio:
      'Quan les sol·licituds d’un ajut es comparen amb els criteris de les bases. L’ajut va a les que en treuen més punts, fins que s’acaba l’import.',
  },
  {
    id: 'concurs',
    nom: 'Concurs',
    definicio:
      'Un procés de selecció en què es valoren els mèrits: l’experiència, la formació, els idiomes. El concurs oposició combina els mèrits i les proves de l’oposició.',
  },
  {
    id: 'consell-obert',
    nom: 'Consell obert',
    definicio:
      'En alguns municipis molt petits, els veïns i les veïnes trien directament l’alcalde o l’alcaldessa.',
  },
  {
    id: 'conseller',
    nom: 'Conseller o consellera',
    definicio:
      'Qui dirigeix un departament del Govern. El nomena el president o la presidenta de la Generalitat.',
  },
  {
    id: 'convalidar',
    nom: 'Convalidar',
    definicio:
      'Quan el Parlament vota un decret llei i el dona per bo. Ho ha de fer en poc temps: si no el convalida, el decret llei deixa de valer.',
  },
  {
    id: 'convocatoria',
    nom: 'Convocatòria',
    definicio:
      'L’anunci oficial que obre un ajut. Diu qui el convoca, per a què és, l’import total i el termini per demanar-lo. L’import total es reparteix entre tots els qui el reben.',
  },
  {
    id: 'declaracio-activitats',
    nom: 'Declaració d’activitats',
    definicio:
      'Els alts càrrecs, com els membres del Govern, han de declarar qualsevol altra activitat que facin a més del càrrec, pública o privada.',
  },
  {
    id: 'decret-llei',
    nom: 'Decret llei',
    definicio:
      'Una norma que fa el Govern quan hi ha una necessitat extraordinària i urgent. Val com una llei, però el Parlament l’ha de convalidar o deixa de valer.',
  },
  {
    id: 'departament',
    nom: 'Departament',
    definicio:
      'Cada una de les àrees en què s’organitza el Govern, amb un conseller o una consellera al capdavant.',
  },
  {
    id: 'dogc',
    nom: 'DOGC',
    definicio:
      'El Diari Oficial de la Generalitat de Catalunya. Hi surten les lleis, els decrets i els acords que s’han de fer públics.',
  },
  {
    id: 'esco',
    nom: 'Escó',
    definicio: 'El lloc de cada diputat o diputada al Parlament. Cada escó és un vot.',
  },
  {
    id: 'funcionari',
    nom: 'Funcionari o funcionària',
    definicio: 'Una persona nomenada per l’administració, amb una feina que es regula per llei.',
  },
  {
    id: 'galetes',
    nom: 'Galetes',
    definicio:
      'Petits fitxers que un web desa al teu navegador, per exemple per reconèixer-te quan hi tornes.',
  },
  {
    id: 'gastat',
    nom: 'Gastat (pressupost executat)',
    definicio:
      'El que la Generalitat ja s’ha compromès a pagar: una feina feta, una compra rebuda, una ajuda concedida o una quota del deute. La font en diu «obligacions reconegudes».',
  },
  {
    id: 'generalitat',
    nom: 'Generalitat',
    definicio:
      'El conjunt d’institucions amb què Catalunya s’organitza: el Parlament, la Presidència, el Govern i altres.',
  },
  {
    id: 'grup-interes',
    nom: 'Grup d’interès',
    definicio:
      'Una organització o una persona que vol influir en les decisions públiques, com una empresa, una entitat o una associació.',
  },
  {
    id: 'grup-titulacio',
    nom: 'Grup de titulació',
    definicio:
      'El grup d’una plaça segons la titulació mínima que demana, com A1, A2 o C1. Les agrupacions professionals no demanen cap titulació concreta.',
  },
  {
    id: 'grup-parlamentari',
    nom: 'Grup parlamentari',
    definicio:
      'Els diputats i les diputades d’un mateix partit o coalició. Els que no poden formar un grup propi van al Grup Mixt.',
  },
  {
    id: 'import-contracte',
    nom: 'Import d’un contracte',
    definicio: 'El preu pel qual s’adjudica un contracte públic.',
  },
  {
    id: 'ingressat',
    nom: 'Ingressat',
    definicio:
      'Els diners que la Generalitat ja té dret a cobrar. La font en diu «drets reconeguts nets».',
  },
  {
    id: 'interi',
    nom: 'Interí o temporal',
    definicio:
      'Una feina per un temps, per exemple mentre la plaça no es cobreix de manera definitiva.',
  },
  {
    id: 'interpellacio',
    nom: 'Interpel·lació',
    definicio:
      'Una pregunta al Govern sobre la seva política en un tema, que es debat al Ple. Després, el grup que l’ha feta pot presentar una moció.',
  },
  {
    id: 'investidura',
    nom: 'Investidura',
    definicio:
      'La votació en què el Parlament tria el president o la presidenta de la Generalitat.',
  },
  {
    id: 'lectura-unica',
    nom: 'Lectura única',
    definicio:
      'Una manera més ràpida de fer una llei. Si el Ple ho acorda, no hi ha fase d’esmenes en comissió: el Ple debat i vota el text sencer en una sola sessió.',
  },
  {
    id: 'legislatura',
    nom: 'Legislatura',
    definicio: `El temps que va d’unes eleccions al Parlament a les següents. Ara és la ${parlamentAra.legislatura}.`,
  },
  {
    id: 'llei',
    nom: 'Llei',
    definicio: 'Una norma que aprova el Parlament i que tothom ha de complir.',
  },
  {
    id: 'llistes-obertes',
    nom: 'Llistes obertes',
    definicio:
      'Als municipis amb menys regidors, pots triar candidats de llistes diferents, en lloc de votar una llista sencera.',
  },
  {
    id: 'lliure-designacio',
    nom: 'Lliure designació',
    definicio:
      'Una manera de cobrir una plaça en què l’òrgan que convoca tria la persona entre les que compleixen els requisits.',
  },
  {
    id: 'majoria-absoluta',
    nom: 'Majoria absoluta',
    definicio: `Més de la meitat dels escons. Al Parlament, ${nombre(parlamentAra.majoria)} dels ${nombre(parlamentAra.escons)}.`,
  },
  {
    id: 'mocio',
    nom: 'Moció',
    definicio:
      'Una proposta que es vota al Ple després d’una interpel·lació. Si s’aprova, demana al Govern que faci alguna cosa.',
  },
  {
    id: 'mocio-de-censura',
    nom: 'Moció de censura',
    definicio:
      'La votació amb què el Parlament pot fer cessar el president o la presidenta de la Generalitat.',
  },
  {
    id: 'municipi-del-mig',
    nom: 'Municipi del mig',
    definicio:
      'Si ordenes els municipis d’un grup de menys a més habitants, és el que queda al mig. La meitat en tenen menys, i l’altra meitat, més.',
  },
  {
    id: 'oposicio',
    nom: 'Oposició',
    definicio:
      'Un procés de selecció en què les persones aspirants fan proves, com exàmens o exercicis pràctics.',
  },
  {
    id: 'persona-juridica',
    nom: 'Persona jurídica',
    definicio:
      'Una entitat, com una associació, una fundació o una empresa. Una persona física, en canvi, és una persona.',
  },
  {
    id: 'personal-eventual',
    nom: 'Personal eventual',
    definicio:
      'Les persones nomenades per a feines de confiança o d’assessorament especial. Qui les nomena les tria i les cessa lliurement, i deixen el lloc quan aquesta persona deixa el seu.',
  },
  {
    id: 'personal-laboral',
    nom: 'Personal laboral',
    definicio:
      'Les persones que treballen per a l’administració amb un contracte de treball, com a qualsevol empresa.',
  },
  {
    id: 'ple',
    nom: 'Ple',
    definicio:
      'La reunió de tots els diputats i les diputades del Parlament, o de tots els regidors i les regidores de l’ajuntament.',
  },
  {
    id: 'ponencia',
    nom: 'Ponència',
    definicio:
      'Un grup de diputats i diputades d’una comissió que estudia un text de llei i els canvis que s’hi proposen. En prepara un informe per a la comissió.',
  },
  {
    id: 'pregunta',
    nom: 'Pregunta',
    definicio:
      'Un diputat o una diputada fa una pregunta al Govern o al president o la presidenta. Al Ple, la responen de viva veu.',
  },
  {
    id: 'pressupost',
    nom: 'Pressupost',
    definicio:
      'El que la Generalitat preveu ingressar i gastar en un any. El prepara el Govern i l’aprova el Parlament.',
  },
  {
    id: 'pressupost-definitiu',
    nom: 'Pressupost definitiu',
    definicio: 'El que es pot gastar durant l’any, amb els canvis aprovats fins ara.',
  },
  {
    id: 'regidor',
    nom: 'Regidor o regidora',
    definicio:
      'Una persona escollida a les eleccions municipals per formar part del ple de l’ajuntament. Els regidors i les regidores trien l’alcalde o l’alcaldessa.',
  },
  {
    id: 'resolucio',
    nom: 'Resolució',
    definicio:
      'El que decideix el Parlament sobre un tema, per exemple després d’una comissió d’investigació.',
  },
  {
    id: 'seccio',
    nom: 'Secció del pressupost',
    definicio:
      'Cada part del pressupost amb diners propis. La majoria són departaments del Govern. D’altres són institucions, com el Parlament, o despeses comunes, com el deute.',
  },
  {
    id: 'sector-public',
    nom: 'Sector públic de la Generalitat',
    definicio:
      'Els departaments i les empreses, els consorcis, les fundacions i els altres organismes que depenen de la Generalitat.',
  },
  {
    id: 'sessio',
    nom: 'Sessió del Ple',
    definicio:
      'Cada reunió del Ple. La constitutiva és la primera de la legislatura. L’ordinària és la del calendari habitual. L’específica tracta un sol tema, com el debat de política general. L’extraordinària es fa fora dels períodes de sessions.',
  },
  {
    id: 'sessions-organs',
    nom: 'Sessions dels òrgans',
    definicio:
      'Les reunions dels òrgans del Parlament. Al Ple hi ha tots els diputats i diputades. Els altres òrgans són més petits: les comissions, les ponències, la Mesa i la Junta de Portaveus, on hi ha el portaveu de cada grup parlamentari.',
  },
  {
    id: 'seu-electronica',
    nom: 'Seu electrònica',
    definicio:
      'El web oficial on un organisme fa els tràmits. Per presentar-hi una sol·licitud cal identificar-se digitalment, per exemple amb l’idCAT Mòbil o un certificat digital.',
  },
  {
    id: 'tinent-alcalde',
    nom: 'Tinent d’alcalde',
    definicio:
      'Un regidor o una regidora que l’alcalde o l’alcaldessa nomena. Ajuda a governar i fa la substitució quan cal.',
  },
];

export function terme(id: string): Terme {
  const trobat = termes.find((t) => t.id === id);
  if (trobat === undefined) throw new Error(`El glossari no té el terme ${id}.`);
  return trobat;
}
