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
    id: 'alcalde',
    nom: 'Alcalde o alcaldessa',
    definicio:
      'Qui presideix l’ajuntament i en dirigeix el govern. El trien els regidors i les regidores al ple.',
  },
  {
    id: 'circumscripcio',
    nom: 'Circumscripció',
    definicio: `La zona on es reparteixen els escons. Per al Parlament n’hi ha ${parlamentAra.circumscripcions.length}: ${llista(parlamentAra.circumscripcions.map((c) => c.nom))}.`,
  },
  {
    id: 'competencia',
    nom: 'Competència',
    definicio:
      'Una matèria de què s’encarrega una administració, com l’educació o l’urbanisme. Moltes es comparteixen entre administracions.',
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
    id: 'esco',
    nom: 'Escó',
    definicio: 'El lloc de cada diputat o diputada al Parlament. Cada escó és un vot.',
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
    id: 'grup-parlamentari',
    nom: 'Grup parlamentari',
    definicio:
      'Els diputats i les diputades d’un mateix partit o coalició. Els que no poden formar un grup propi van al Grup Mixt.',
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
    id: 'majoria-absoluta',
    nom: 'Majoria absoluta',
    definicio: `La meitat dels escons més un. Al Parlament, ${nombre(parlamentAra.majoria)} dels ${nombre(parlamentAra.escons)}.`,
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
    id: 'ple',
    nom: 'Ple',
    definicio:
      'La reunió de tots els diputats i les diputades del Parlament, o de tots els regidors i les regidores de l’ajuntament.',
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
    id: 'regidor',
    nom: 'Regidor o regidora',
    definicio:
      'Una persona escollida a les eleccions municipals per formar part del ple de l’ajuntament. Els regidors i les regidores trien l’alcalde o l’alcaldessa.',
  },
];

export function terme(id: string): Terme {
  const trobat = termes.find((t) => t.id === id);
  if (trobat === undefined) throw new Error(`El glossari no té el terme ${id}.`);
  return trobat;
}
