// Els ajuntaments de tots els municipis de Catalunya, qui forma el seu ple i qui n'és l'alcalde o
// l'alcaldessa, del registre d'ens locals de la Generalitat (Municat). No és un servidor MCP: src/dades.ts ho desa a la branca
// `dades`. Totes dues fonts són de la Secretaria de Governs Locals, a Dades obertes de Catalunya.
// Tots els municipis i totes les persones tenen els mateixos camps: el que la font no dona és null.
import {
  camp,
  codiMunicipi,
  dia,
  filesSocrata as files,
  fold,
  metadades,
  numero,
  obligatori,
  SOCRATA,
  SourceError,
  type Fetch,
  type Fila,
} from './comun.ts';

export const PLENS = 'nm3n-3vbj';
export const ENS_LOCALS = '6nei-4b44';

// Totes dues fonts posen de vegades al camp del nom l'estat del seient i no una persona: «PENDENT»,
// «VACANT», «Pendent d'acreditacio Junta Electoral Central». El text es publica tal com és, marcat.
const senseNom = (nom: string | null) => nom !== null && /^(pendent|vacant)\b/.test(fold(nom));

// La composició dels plens escriu «RICARD TOMÀS I PUIG (Ind.)» i el registre, «Ricard Tomàs Puig».
// Per saber si totes dues fonts diuen el mateix nom es compara sense majúscules, accents, signes,
// parèntesis ni la «i» entre cognoms, i amb les paraules en qualsevol ordre. Només serveix per decidir
// si es mostren tots dos noms: el nom es publica tal com l'escriu cada font.
const paraules = (nom: string) =>
  fold(nom.replace(/\([^)]*\)/g, ' '))
    .split(/[^a-z]+/)
    .filter((p) => p !== '' && p !== 'i')
    .sort()
    .join(' ');

function persona(fila: Fila) {
  const data = camp(fila, 'data_nomenament');
  const nom = camp(fila, 'nom');
  return {
    nom,
    sense_persona: senseNom(nom),
    carrec: camp(fila, 'carrec'),
    area: camp(fila, 'area'),
    partit: camp(fila, 'partit_politic'),
    ordre: numero(obligatori(fila, 'ordre', PLENS), 'L’ordre'),
    data_nomenament: data === null ? null : data.slice(0, 10),
  };
}

export async function construirAjuntaments(fetchImpl: Fetch) {
  const metaEns = await metadades(fetchImpl, ENS_LOCALS);
  const municipis = await files(fetchImpl, ENS_LOCALS, {
    $select:
      'codi_ens, nom_complert, comarca, provincia, cens, any_cens, web, president, carrec_president, partitpol, data_actualitzacio',
    $where: "nomtipus = 'Municipis'",
    $order: 'codi_ens',
  });
  const metaPlens = await metadades(fetchImpl, PLENS);
  const electes = await files(fetchImpl, PLENS, {
    $select: 'codi_10, nom_ens, nom, carrec, area, partit_politic, ordre, data_nomenament',
    $where: "codi_tipus_ens = '2'",
    $order: 'codi_10, ordre',
  });
  if (municipis.length === 0 || electes.length === 0)
    throw new SourceError('El registre d’ens locals o la composició dels plens són buits.');

  const plens = new Map<string, { ajuntament: string; ple: ReturnType<typeof persona>[] }>();
  for (const fila of electes) {
    const codi = codiMunicipi(obligatori(fila, 'codi_10', PLENS));
    const ajuntament = obligatori(fila, 'nom_ens', PLENS);
    const ple = plens.get(codi) ?? { ajuntament, ple: [] };
    if (ple.ajuntament !== ajuntament)
      throw new SourceError(`El codi ${codi} correspon a ${ple.ajuntament} i a ${ajuntament}.`);
    ple.ple.push(persona(fila));
    plens.set(codi, ple);
  }
  // L'ordre al ple és el de la font. Es posa aquí i no a la consulta: un municipi pot tenir diversos
  // codi_10, i Socrata ordena primer per codi.
  for (const { ajuntament, ple } of plens.values()) {
    ple.sort((a, b) => a.ordre - b.ordre);
    if (new Set(ple.map((p) => p.ordre)).size !== ple.length)
      throw new SourceError(`El ple de ${ajuntament} té dues persones amb el mateix ordre.`);
  }

  const vistos = new Set<string>();
  const resultat = municipis.map((fila) => {
    const codi = codiMunicipi(obligatori(fila, 'codi_ens', ENS_LOCALS));
    const nom = obligatori(fila, 'nom_complert', ENS_LOCALS);
    if (vistos.has(codi)) throw new SourceError(`El municipi ${codi} surt dues vegades.`);
    vistos.add(codi);
    const ple = plens.get(codi);
    if (ple === undefined)
      throw new SourceError(`${nom} (${codi}) no té ple a la composició dels plens.`);
    const cens = camp(fila, 'cens');
    const anyCens = camp(fila, 'any_cens');
    const president = camp(fila, 'president');
    const actualitzacio = camp(fila, 'data_actualitzacio');
    // L'alcalde del ple és qui hi té un càrrec que comença per «Alcald»: «Tinent d'Alcalde» no ho és.
    const alcaldesPle = ple.ple.filter((p) => p.carrec !== null && /^alcald/.test(fold(p.carrec)));
    // Uns habitants sense l'any, o un any sense habitants, no es poden mostrar bé.
    if ((cens === null) !== (anyCens === null))
      throw new SourceError(`${nom} té els habitants o l’any del padró, però no tots dos.`);
    return {
      codi,
      nom,
      ajuntament: ple.ajuntament,
      comarca: obligatori(fila, 'comarca', ENS_LOCALS),
      provincia: obligatori(fila, 'provincia', ENS_LOCALS),
      habitants: cens === null ? null : numero(cens, 'El cens'),
      any_habitants: anyCens === null ? null : numero(anyCens, 'L’any del cens'),
      web: camp(fila, 'web'),
      alcalde: {
        nom: president,
        sense_persona: senseNom(president),
        carrec: camp(fila, 'carrec_president'),
        partit: camp(fila, 'partitpol'),
        data_actualitzacio: actualitzacio === null ? null : actualitzacio.slice(0, 10),
        // null si ningú del ple no té càrrec d'alcalde; si n'hi ha més d'un, n'hi ha prou que un coincideixi.
        coincideix_amb_ple:
          alcaldesPle.length === 0
            ? null
            : president !== null &&
              alcaldesPle.some((p) => p.nom !== null && paraules(p.nom) === paraules(president)),
      },
      ple: ple.ple,
    };
  });
  const sensMunicipi = [...plens.keys()].filter((codi) => !vistos.has(codi));
  if (sensMunicipi.length > 0)
    throw new SourceError(
      `La composició dels plens té ajuntaments que no són al registre: ${sensMunicipi.join(', ')}.`,
    );

  return {
    font: `Dades obertes de Catalunya: ${metaPlens.name} (${metaPlens.attribution})`,
    url: `${SOCRATA}/d/${PLENS}`,
    data_dades: dia(metaPlens),
    font_municipis: `Dades obertes de Catalunya: ${metaEns.name} (${metaEns.attribution})`,
    url_municipis: `${SOCRATA}/d/${ENS_LOCALS}`,
    data_municipis: dia(metaEns),
    nota: 'Qui forma cada ple, amb el càrrec, l’àrea i el partit, surt de la composició dels plens. El nom del municipi, la comarca, la província, els habitants, la web i l’alcalde o l’alcaldessa (`alcalde`, amb la data de la fila, `data_actualitzacio`) surten del registre d’ens locals (Municat). Les dues fonts no sempre diuen el mateix: `coincideix_amb_ple` diu si el nom del registre és el de qui té un càrrec d’alcalde al ple, i és null si ningú del ple no en té. Els noms, els càrrecs i els partits es publiquen tal com els escriu cada font. `sense_persona` marca un nom que és l’estat del seient («PENDENT», «VACANT»). `habitants` és el cens que dona el registre d’ens locals per a l’any `any_habitants`, i pot no coincidir amb la població de l’Idescat (`f171` de municipis.json) encara que sigui del mateix any: són dues fonts i cada una publica la seva xifra. Un camp que la font no dona és null, igual per a tothom.',
    municipis: resultat.sort((a, b) => a.nom.localeCompare(b.nom, 'ca')),
  };
}
